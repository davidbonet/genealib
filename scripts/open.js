// Resolve media only against the user's selection. Never fetch a GEDCOM path.
function selectedMedia(files, gedcoms) {
  const directories = gedcoms.map(file => (file.webkitRelativePath || '').split('/').slice(0,-1).join('/'));
  const index = new Map();
  for (const file of files) {
    const path = (file.webkitRelativePath || file.name).normalize('NFC');
    index.set(path, index.has(path) ? null : file);
  }
  return (raw,fileIndex = 0) => {
    const directory = directories[fileIndex];
    const path = raw.replaceAll('\\','/').replace(/^(\.\/)+/,'');
    if (/^(?:\/|[a-z][a-z\d+.-]*:)/i.test(path) || path.split('/').includes('..')) return null;
    return index.get((directory ? directory+'/'+path : path.split('/').at(-1)).normalize('NFC'));
  };
}

async function cropPhoto(item, loadedImage = null) {
  let image = loadedImage;
  if (!image) {
    image = new Image();
    image.src = item.url;
    await image.decode();
  }
  const [x,y,w,h] = item.crop;
  const width = w || image.naturalWidth-x, height = h || image.naturalHeight-y;
  if (![x,y,width,height].every(n => Number.isInteger(n) && n >= 0) || !width || !height
      || x+width > image.naturalWidth || y+height > image.naturalHeight) return;
  const canvas = document.createElement('canvas');
  const ratio = Math.min(1,768/Math.max(width,height));
  canvas.width = Math.max(1,Math.round(width*ratio));
  canvas.height = Math.max(1,Math.round(height*ratio));
  canvas.getContext('2d').drawImage(image,x,y,width,height,0,0,canvas.width,canvas.height);
  if (!item.demo && typeof canvas.toBlob === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const type = attachmentFiles.get(item)?.type;
    const mime = type === 'image/png' || type === 'image/gif' ? 'image/png' : 'image/jpeg';
    const blob = await new Promise(resolve => canvas.toBlob(resolve, mime, 0.86));
    if (blob) {
      item.preview = URL.createObjectURL(blob);
      return;
    }
  }
  item.preview = canvas.toDataURL('image/png');
}

async function registerPhoto(tree, item) {
  if (item.crop) {
    try { await cropPhoto(item); } catch { /* Keep the original available. */ }
  }
  item.id = 'photo-' + tree.photos.size;
  tree.photos.set(item.id, item);
}

function* mediaGroups(tree) {
  for (const record of [...tree.people,...tree.families,...tree.collections]) {
    yield record;
    yield* (record.notes || []);
  }
}

const attachmentFiles = new WeakMap();
async function attachMedia(tree, lookup) {
  const urls = new Map();
  tree.photos = new Map();
  // Separate folders can contain different photos with the same inline path.
  // Keep one attachment per selected file, or one placeholder if all are missing.
  function inlineCopies(item) {
    if (!item.inlineFiles) return [item];
    const {inlineFiles,...base} = item;
    const copies = new Map();
    for (const fileIndex of [item.fileIndex,...inlineFiles]) {
      const file = lookup(item.path,fileIndex);
      if (file) copies.set(file,{...base,fileIndex});
    }
    return copies.size ? [...copies.values()] : [base];
  }
  const cropsByUrl = new Map();
  for (const group of mediaGroups(tree)) {
    group.media = group.media.flatMap(inlineCopies);
    for (const item of group.media) {
      let file = lookup(item.path,item.fileIndex);
      for (const index of item.otherFiles || []) file ||= lookup(item.path,index);
      if (!file) continue;
      // These originals can accompany a display copy. Never interpret their contents
      // as a web page or offer an active URL with a user-supplied content type.
      const download = /\.(docx?|xlsx?|heic|jp2|json|zip)$/i.exec(file.name);
      if (!download && !/^(image\/(jpeg|png|gif|webp)|application\/pdf)$/.test(file.type)) continue;
      if (download) item.downloadOnly = download[1].toLowerCase();
      if (!urls.has(file)) urls.set(file,URL.createObjectURL(download
        ? file.slice(0,file.size,'application/octet-stream') : file));
      attachmentFiles.set(item,file);
      item.url = urls.get(file);
      item.filename = file.name;
      item.pdf = !download && file.type === 'application/pdf';
      if (item.pdf || item.downloadOnly) continue;
      item.id = 'photo-' + tree.photos.size;
      tree.photos.set(item.id, item);
      if (item.crop) {
        if (!cropsByUrl.has(item.url)) cropsByUrl.set(item.url, []);
        cropsByUrl.get(item.url).push(item);
      }
    }
  }
  if (cropsByUrl.size) {
    const previews = new Map();
    const entries = [...cropsByUrl.entries()];
    let next = 0;
    async function worker() {
      while (next < entries.length) {
        const [url, items] = entries[next++];
        let image;
        try {
          image = new Image();
          image.src = url;
          await image.decode();
        } catch {
          continue;
        }
        for (const item of items) {
          const key = url + '|' + item.crop.join(',');
          if (previews.has(key)) {
            item.preview = previews.get(key);
            continue;
          }
          try {
            await cropPhoto(item, image);
            if (item.preview) previews.set(key, item.preview);
          } catch { /* Keep the original available. */ }
        }
      }
    }
    await Promise.all(Array.from({length:Math.min(4, entries.length)}, worker));
  }
}

// Only verified, built-in samples use these assets. Imported paths never reach this lookup.
async function attachDemoMedia(tree, portraits) {
  tree.photos = new Map();
  tree.portraitCredits = new Map();
  tree.documentImages = new Map();
  for (const group of mediaGroups(tree)) {
    for (const item of group.media) {
      item.url = 'data:image/webp;base64,' + portraits[item.path];
      item.demo = true;
      if (item.path.startsWith('documents/')) {
        const preview = item.path.replace('documents/','portraits/');
        item.preview = 'data:image/webp;base64,' + portraits[preview];
        tree.documentImages.set(item.preview,item.url);
      }
      await registerPhoto(tree, item);
    }
  }
}

function encodingExamples(text) {
  // Until records are matched, a private alias may also appear unmarked.
  if (/_GENEALIB_SEARCH_ONLY/i.test(text)) return '';
  const examples = new Set();
  for (const line of text.matchAll(/^[ \t]*\d+[ \t]+(?:NAME|PLAC)[ \t]+([^\r\n]+)/gim)) {
    const value = line[1].replaceAll('/','').trim();
    if (/[^\x00-\x7f]/.test(value)) examples.add(value.slice(0,100));
    if (examples.size === 3) break;
  }
  return [...examples].join(' / ');
}

function chooseGedcomEncoding(filename, choices) {
  const dialog = htmlElement('dialog','','encoding-panel');
  const heading = htmlElement('h2',ui('Check the text encoding'));
  heading.id = 'encoding-title';
  heading.tabIndex = -1;
  heading.autofocus = true;
  dialog.setAttribute('aria-labelledby',heading.id);
  dialog.append(heading,htmlElement('strong',filename),
    htmlElement('p',ui('This file says ANSEL. Choose the encoding that shows the text correctly, or cancel if unsure.')));
  for (const {encoding,example} of choices) {
    const button = htmlElement('button');
    button.append(htmlElement('b',encoding === 'windows-1252' ? 'Windows-1252' : encoding.toUpperCase()));
    if (example) button.append(htmlElement('span',example));
    button.onclick = () => dialog.close(encoding);
    dialog.append(button);
  }
  const cancel = htmlElement('button',ui('Cancel'));
  cancel.onclick = () => dialog.close();
  dialog.append(cancel);
  document.body.append(dialog);
  return new Promise(resolve => {
    dialog.onclose = () => {
      dialog.remove();
      resolve(dialog.returnValue || null);
    };
    dialog.showModal();
  });
}

async function inspectGedcom(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const decode = encoding => new TextDecoder(encoding,{fatal:true}).decode(bytes);
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return {text:decode('utf-16le')};
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return {text:decode('utf-16be')};
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return {text:decode('utf-8')};
  let utf8;
  try { utf8 = decode('utf-8'); } catch { /* Check for a legacy export below. */ }
  if (utf8 !== undefined && (!/[^\x00-\x7f]/.test(utf8) || !declaresAnsel(utf8))) return {text:utf8};

  // A Windows export can claim ANSEL and pass every ANSEL byte check.
  // Never choose between different spellings on the user's behalf.
  let raw = '';
  for (let i=0; i<bytes.length; i+=8192) raw += String.fromCharCode(...bytes.subarray(i,i+8192));
  if (!declaresAnsel(raw)) throw new Error();
  const options = new Map();
  if (utf8 !== undefined) options.set('utf-8',utf8);
  try { options.set('ansel',decodeAnsel(raw)); } catch { /* Invalid ANSEL. */ }
  // TextDecoder accepts undefined Windows bytes as controls. Match strict Python decoding.
  if (!/[\x81\x8d\x8f\x90\x9d]/.test(raw)) options.set('windows-1252',decode('windows-1252'));
  if (!options.size) throw new Error();
  return {file,options};
}

async function openGedcomFiles(files, filtered, review, anonymize = false, source = {}, choose = chooseGedcomEncoding) {
  filtered = filtered || anonymize;
  const candidates = files.filter(f => /\.(ged|gedcom)$/i.test(f.name));
  source.files = candidates.map(f => f.webkitRelativePath || f.name);
  if (!candidates.length) throw new Error('Choose at least one .ged or .gedcom file.');
  const prepared = [];
  for (const file of candidates) {
    try {
      prepared.push(await inspectGedcom(file));
    } catch {
      const error = new Error('Unable to open this file. Try a UTF-8 GEDCOM export.');
      error.filename = file.name;
      throw error;
    }
  }
  const hidePreviews = filtered || prepared.some(item => item.text !== undefined
    ? /_GENEALIB_SEARCH_ONLY/i.test(item.text)
    : [...item.options.values()].some(text => /_GENEALIB_SEARCH_ONLY/i.test(text)));
  const inputs = [], encodings = [];
  for (const item of prepared) {
    if (item.text !== undefined) {
      inputs.push(item.text);
      encodings.push('auto');
      continue;
    }
    const choices = Array.from(item.options, ([encoding,text]) =>
      ({encoding,example:hidePreviews ? '' : encodingExamples(text)}));
    const encoding = await choose(item.file.webkitRelativePath || item.file.name,choices);
    if (!encoding) return null;
    if (!item.options.has(encoding)) {
      const error = new Error('Unable to open this file. Try a UTF-8 GEDCOM export.');
      error.filename = item.file.name;
      throw error;
    }
    inputs.push(item.options.get(encoding));
    encodings.push(encoding);
  }
  if (encodings.some(value => value !== 'auto')) source.encoding = encodings;
  let tree;
  try {
    // Never show dates, relatives or excluded people in a names-only import.
    if (review && !filtered && inputs.length > 1) {
      const prepared = prepareGedcom(inputs);
      const pairs = await review(prepared.merge,candidates.map(file => file.webkitRelativePath || file.name));
      if (pairs === null) return null;
      source.matches = pairs.map(pair => pair.map(record =>
        (record.fileIndex+1) + ':' + record.key.replace(/^@\d+:/,'').slice(0,-1)));
      tree = prepared.read(pairs);
    } else tree = readGedcom(inputs,{filtered,anonymize});
  } catch (error) {
    error.filename = candidates[error.fileIndex]?.name;
    throw error;
  }
  if (!filtered) {
    await attachMedia(tree,selectedMedia(files,candidates));
    if ([...mediaGroups(tree)].some(group => group.media.some(item => item.url))) {
      const directory = source.files[0].split('/').slice(0,-1);
      while (directory.length && !source.files.every(path => path.startsWith(directory.join('/')+'/'))) directory.pop();
      source.media = directory.join('/') || '.';
    }
  }
  return tree;
}

function startImporter() {
  const get = id => document.getElementById(id);
  // Capture an empty, untranslated template before inserting any local data.
  const template = document.documentElement && selectionTemplate();
  const welcome = get('welcome'), main = document.querySelector('main');
  const message = get('message'), drop = get('drop');
  const preload = JSON.parse(get('preload').textContent);
  if (preload?.selectionOnly) {
    for (const item of welcome.querySelectorAll('.intro p,.intro-actions,[data-gedcom-help],.demo-trees,#demo,#combine')) item.hidden = true;
  }
  let busy = false, refreshViewer, errorMessage = '', errorFile = '';
  function showError() {
    message.textContent = (errorFile ? errorFile + ' | ' : '') + importErrorText(errorMessage);
  }
  const language = get('language'), languageButton = get('language-button');
  const publicUrl = wireLanguage(() => {
    if (refreshViewer) refreshViewer();
    else if (errorMessage) showError();
  },preload?.preset?.language || preload?.initialMap?.language);
  const portraits = JSON.parse(get('portraits').textContent);
  for (const cover of welcome.querySelectorAll('[data-cover]')) {
    if (preload?.selectionOnly) break;
    cover.src = 'data:image/webp;base64,' + portraits['portraits/' + cover.dataset.cover + '.webp'];
  }
  async function open(files, examples = null, embedded = null, tour = false) {
    if (busy || welcome.hidden) return;
    busy = true;
    languageButton.disabled = true;
    message.textContent = ui('Opening tree…');
    try {
      let tree = embedded;
      const source = embedded?.source || {};
      // The guided example uses only the bundled Kennedy records. Keep the
      // visitor's privacy choices for files they open themselves.
      const anonymize = !tour && get('anonymize').checked;
      const filtered = !tour && (get('filtered').checked || anonymize);
      if (examples) {
        source.demo = true;
        source.files = examples.map(({source,royal}) => source === 'sample' ? 'examples/demo.ged'
          : 'examples/'+(royal ? 'royals' : source)+'/'+source+'.ged');
        tree = readGedcom(examples.map(example => JSON.parse(get(example.source).textContent)), {filtered,anonymize});
        // Victoria connects the royal samples. Other trees have their own focus.
        const royal = examples.filter(d => d.royal);
        const focus = royal.length > 1 ? 'Queen Victoria' : examples.at(-1).focus;
        if (focus && !filtered) {
          await attachDemoMedia(tree, portraits);
          const findPerson = name => tree.people.find(p => p.name === name || p.nameForms?.some(form => form.name === name))?.id;
          tree.initialPerson = findPerson(focus);
          if (examples.length === 1 && examples[0].source === 'mythology') {
            tree.initialView = {view:'basic', font:'Verdana, sans-serif', width:85,
              junctionDots:true, whiteBackground:true, kinshipColors:false, overview:true};
          }
          if (examples.some(d => d.source === 'britain') && examples.some(d => d.source === 'spain')) {
            const pair = ['Felipe VI of Spain','Charles III'].map(findPerson);
            if (pair.every(Boolean)) tree.demoComparison = pair;
          }
        }
      }
      if (!tree) {
        tree = await openGedcomFiles(files,filtered,reviewGedcomMatches,anonymize,source);
        if (!tree) {
          busy = false;
          message.textContent = '';
          return;
        }
      }
      if (embedded?.privateEdition) {
        if (embedded.preset?.demo || embedded.initialMap?.demo) await attachDemoMedia(tree,portraits);
        else if (embedded.preset?.files) {
          const files = new Map(Object.entries(embedded.preset.files).map(([path,[type,bytes]]) =>
            [path,new File([Uint8Array.from(atob(bytes),c => c.charCodeAt(0))],path.split('/').at(-1),{type})]));
          await attachMedia(tree,path => files.get(path));
        }
      }
      const full = tree.privateEdition;
      get('word-examples').hidden = !(full && examples?.[0]?.source === 'sample');
      for (const item of document.querySelectorAll('[data-full]')) item.hidden = !full;
      const edition = tree.anonymized ? 'Living people hidden' :
        examples?.map(example => example.label) || (full ? 'Local tree' : 'Filtered tree');
      // Canvas measurements are cached. Load all subsets before the first
      // layout, including scripts absent from the current UI language.
      if (document.fonts) {
        const faces = [...document.fonts].filter(face => face.family === 'Inter');
        await Promise.allSettled(faces.map(face => face.load()));
      }
      const model = viewerModel(tree);
      welcome.hidden = true;
      main.hidden = false;
      get('tree-forward').after(language);
      refreshViewer = await mountViewer(model, edition, source, template, tour);
      if (publicUrl && examples?.length === 1 && !tour && !preload) {
        updateLanguageLink(viewerLanguage,publicUrl,examples[0].source);
      }
      message.textContent = '';
      window.scrollTo(0,0);
    } catch (error) {
      if (embedded?.preset?.render) {
        document.body.textContent = 'GenealibError:' + error.message;
        return;
      }
      welcome.hidden = false;
      main.hidden = true;
      document.querySelector('.welcome-tools').append(language);
      errorMessage = error.message || 'Could not open this file.';
      errorFile = error.filename;
      showError();
      busy = false;
    } finally {
      languageButton.disabled = false;
    }
  }
  function updatePrivacy() {
    get('always-review').disabled = get('filtered').checked || get('anonymize').checked;
    get('privacy-note').hidden = !get('anonymize').checked;
  }
  for (const choice of document.querySelectorAll('[name="privacy"]')) choice.onchange = updatePrivacy;
  updatePrivacy();
  for (const [button,input] of [['choose','files'],['choose-folder','folder']]) {
    get(button).onclick = () => get(input).click();
    get(input).onchange = () => {
      const files = Array.from(get(input).files);
      get(input).value = '';
      if (files.length) open(files);
    };
  }
  if (!('webkitdirectory' in get('folder'))) get('choose-folder').hidden = true;
  const demos = [
    {source:'sample', label:'Fictional example'},
    {source:'britain', label:'British monarchy', focus:'Elizabeth II', royal:true},
    {source:'spain', label:'Spanish monarchy', focus:'Juan Carlos I', royal:true},
    {source:'romanov', label:'Romanov dynasty', focus:'Николай II', royal:true},
    {source:'kennedy', label:'Kennedy family', focus:'John F. Kennedy'},
    {source:'mythology', label:'Greek Mythology', focus:'Zeus'}
  ];
  for (const demo of demos) {
    const button = get(demo.source === 'sample' ? 'demo' : 'demo-'+demo.source);
    button.onclick = () => open([], [demo]);
  }
  if (!preload?.selectionOnly) {
    get('start-tour').onclick = () => open([], [demos.find(d => d.source === 'kennedy')], null, true);
  }
  const choices = Array.from(get('combine').querySelectorAll('input'));
  const selected = () => demos.filter(demo => choices.some(box => box.checked && box.value === demo.source));
  const combined = get('open-combined');
  get('combine').onchange = () => { combined.disabled = selected().length < 2; };
  get('combine').onchange();
  combined.onclick = () => open([],selected());
  // Reloading discards all in-memory cards, object URLs and navigation history.
  get('close-tree').onclick = () => {
    const url = new URL(location.href);
    if (url.searchParams.has('demo')) {
      url.searchParams.delete('demo');
      url.hash = preload ? 'open' : '';
      location.replace(url);
    } else {
      if (preload) location.replace(location.href.split('#')[0]+'#open');
      location.reload();
    }
  };
  window.addEventListener('dragover',e => {
    e.preventDefault();
    if (!welcome.hidden) drop.classList.add('active');
  });
  window.addEventListener('dragleave',e => { if (!e.relatedTarget) drop.classList.remove('active'); });
  window.addEventListener('drop',e => {
    e.preventDefault();
    drop.classList.remove('active');
    if (e.dataTransfer.files.length) open(Array.from(e.dataTransfer.files));
  });
  if (location.hash === '#open') return;
  if (preload) return open([],null,preload);
  const requested = new URLSearchParams(location.search).get('demo');
  const demo = demos.find(item => item.source === requested);
  if (demo) return open([], [demo]);
}

startImporter();
