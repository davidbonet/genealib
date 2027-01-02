// Only render thumbnails that are actually in the preview. Re-encoding
// also drops EXIF, filenames and material outside the selected crop.
async function exportShareImage(preview, format, credits) {
  const drawing = preview.cloneNode(true), images = new Map();
  for (const node of drawing.querySelectorAll('[data-card-index]')) node.removeAttribute('data-card-index');
  for (const node of drawing.querySelectorAll('image')) {
    const url = node.getAttribute('href');
    if (!images.has(url)) {
      const photo = new Image();
      await new Promise((resolve,reject) => {
        photo.onload = resolve;
        photo.onerror = reject;
        photo.src = url;
      });
      const scale = Math.min(1,768/Math.max(photo.naturalWidth,photo.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1,Math.round(photo.naturalWidth*scale));
      canvas.height = Math.max(1,Math.round(photo.naturalHeight*scale));
      canvas.getContext('2d').drawImage(photo,0,0,canvas.width,canvas.height);
      images.set(url,{credit:credits?.get(url),data:canvas.toDataURL('image/png')});
    }
    node.setAttribute('href',images.get(url).data);
  }
  if (format === 'pdf') {
    const {width,height} = drawing.viewBox.baseVal;
    return treeDrawingPdf(drawing,width,height,drawing.getAttribute('font-family'),images);
  }
  const notices = JSON.parse(document.getElementById('third-party-notices').textContent);
  const css = '/* '+notices['inter/Inter.LICENSE']+' */\n'+document.getElementById('inter-font').textContent;
  drawing.prepend(treeSvgElement('title',{},drawing.getAttribute('aria-label')),treeSvgElement('style',{},css));
  const metadata = treeImageCredits(images);
  if (metadata) drawing.append(treeSvgElement('metadata',{},metadata));
  const svg = new Blob([new XMLSerializer().serializeToString(drawing)],{type:'image/svg+xml;charset=utf-8'});
  return format === 'svg' ? svg : svgToPng(svg);
}

// Keep the full picker order stable for manual choices and saved drafts.
// Only portraits attached to this person should appear automatically.
function graphicPortraitIndex(items, direct) {
  const index = items.findIndex(item => item.role !== 'document' && item.role !== 'arms' && direct.includes(item));
  return index < 0 ? '' : String(index);
}

function wireShareImages(model, graph, options, wirePersonPicker, current) {
  const get = key => document.getElementById('share-'+key);
  const panel = get('panel'), layout = get('layout'), preview = get('preview'), status = get('status');
  const route = get('route'), card = get('card'), photo = get('photo');
  const formats = ['svg','png','pdf'];
  const chosen = {}, pickers = [], edits = new Map();
  const sex = id => options.get(id)?.dataset.sex;
  const fullName = id => options.get(id)?.dataset.name || ui('Siblings');
  const media = new Map(), portraits = new Map(), drafts = new Map(), archiveImages = [];
  let records, pendingRoute;
  let snapshot, previous, comparison, aliases, saving = false;
  const fields = ['title','subtitle','summary','note'];
  function addPicker(key,host,label) {
    const group = document.querySelector('#compare-first').closest('.person-search').cloneNode(true);
    const input = group.querySelector('input'), list = group.querySelector('ul'), button = group.querySelector('button');
    group.querySelector('label').htmlFor = input.id = 'share-'+key;
    list.id = input.id+'-results';
    list.replaceChildren();
    for (const control of [input,button]) {
      control.setAttribute('aria-controls',list.id);
      control.setAttribute('aria-expanded','false');
    }
    group.querySelector('.person-suggestions').hidden = true;
    get(host).append(group);
    const picker = wirePersonPicker(group,() => options.get(chosen[key]),option => {
      chosen[key] = option.value;
      if (key === 'first' || key === 'second') {
        comparison = null;
        route.replaceChildren();
        if (layout.value === 'records') openRecords();
      }
      render();
    });
    pickers.push(() => {
      for (const control of [button,list]) control.setAttribute('aria-label',ui(label));
      group.querySelector('label').textContent = ui(label);
      picker.close();
    });
  }
  addPicker('first','pickers','Person 1');
  addPicker('second','pickers','Person 2');
  addPicker('third','extra','Person 3');
  addPicker('me','reference','Me');

  let archiveOptionsTemplate = null;
  function mediaKey(item) {
    if (!item) return '';
    const base = item.mediaKey || item.url;
    if (!base) return '';
    return item.crop ? base + '|' + item.crop.join(',') : (item.preview || base);
  }
  function indexMedia() {
    media.clear();
    portraits.clear();
    archiveImages.length = 0;
    const seen = new Map();
    for (const record of [...model.people,...model.families,...model.collections || []]) {
      const items = [...record.media || [],...(record.notes || []).flatMap(n => n.media || [])]
        .filter(item => (item.mediaKey || item.url) && !item.pdf && !item.downloadOnly && !item.story && item.role !== 'story');
      for (const item of items) {
        const key = mediaKey(item);
        // A scan can occur both in a gallery and on a citation. Keep one
        // choice and prefer the version identified as a document.
        if (!seen.has(key) || item.role === 'document') seen.set(key,item);
      }
      for (const id of record.partners || [record.id]) {
        if (!media.has(id)) media.set(id,[]);
        media.get(id).push(...items.filter(item => !record.partners || item.role === 'document'));
      }
    }
    for (const person of model.people) {
      portraits.set(person.id,graphicPortraitIndex(media.get(person.id),person.media || []));
    }
    archiveImages.push(...seen.values());
    archiveImages.sort((a,b) => Number(b.role === 'document')-Number(a.role === 'document'));
    archiveOptionsTemplate = document.createDocumentFragment();
    archiveOptionsTemplate.append(new Option(ui('No image'),''));
    archiveImages.forEach((item,i) => archiveOptionsTemplate.append(new Option(item.title || item.filename || '#'+(i+1),String(i))));
    get('photos').parentElement.hidden = !archiveImages.length;
  }
  let pendingGraphicCrops = [], cropTask = null, cropSeq = 0;
  function thumbnail(item) {
    if (item?.crop && !item.preview && !item.cropFailed && (item.mediaKey || item.url) && !item.pdf && !item.downloadOnly) {
      pendingGraphicCrops.push(item);
    }
    return item && (item.preview || item.url);
  }
  function photoOptions(select,items,value) {
    if (items === archiveImages && archiveOptionsTemplate) {
      select.replaceChildren(archiveOptionsTemplate.cloneNode(true));
    } else {
      select.replaceChildren(new Option(ui('No image'),''));
      items.forEach((item,i) => select.add(new Option(item.title || item.filename || '#'+(i+1),String(i))));
    }
    select.value = value ?? '';
  }
  function cardData(id) {
    if (aliases.has(id)) return {name:aliases.get(id)};
    const custom = edits.get(id), items = media.get(id) || [];
    const index = custom?.index ?? portraits.get(id) ?? '';
    const image = get('photos').checked && index !== '' ? thumbnail(items[index]) : null;
    return {name:custom?.name || fullName(id),detail:custom?.detail,photo:image,index};
  }
  function updateCard() {
    const id = card.value, data = cardData(id);
    const hidden = aliases.has(id);
    for (const control of [get('name'),get('caption'),photo]) control.disabled = hidden;
    get('name').value = hidden ? data.name : edits.get(id)?.name || '';
    get('name').placeholder = data.name;
    get('caption').value = data.detail || '';
    photoOptions(photo,hidden ? [] : media.get(id) || [],data.index);
    photo.parentElement.hidden = !get('photos').checked || photo.options.length < 2;
  }
  function editCard() {
    edits.set(card.value,{name:get('name').value.trim(),detail:get('caption').value.trim(),index:photo.value});
    render();
  }
  card.onchange = updateCard;
  preview.onclick = event => {
    const target = event.target.closest('[data-card-index]');
    if (!target) return;
    card.selectedIndex = Number(target.dataset.cardIndex);
    updateCard();
    get('cards').open = true;
    get('name').focus();
    get('cards').scrollIntoView({block:'nearest'});
  };
  get('caption').oninput = get('name').oninput = photo.onchange = editCard;

  function openRecords(savedRows) {
    // Never carry another pair's scans into an export, or automatically
    // reintroduce names and images that the user chose to hide.
    const ids = [...new Set([chosen.first,chosen.second].filter(Boolean))];
    const manual = get('mask').value !== '-1' || !get('photos').checked;
    const key = JSON.stringify([ids,manual]);
    if (savedRows) drafts.set(key,{linked:0,rows:savedRows});
    if (!drafts.has(key)) {
      const rows = [];
      if (!manual) {
        const docs = ids.map(id => media.get(id)?.filter(item => item.role === 'document') || []);
        // If they share a scan, leave it for the person with no alternative.
        const used = new Set();
        for (const [i,items] of docs.entries()) {
          const other = docs[1-i];
          const doc = items.find(item => !used.has(mediaKey(item)) &&
            !other?.some(peer => mediaKey(peer) === mediaKey(item)))
            || items.find(item => !used.has(mediaKey(item)));
          if (!doc) continue;
          used.add(mediaKey(doc));
          rows.push({heading:cardData(ids[i]).name, name:doc.title, images:[doc]});
        }
      }
      drafts.set(key,{linked:rows.length,rows:rows.length ? rows : [{images:[]}]});
    }
    const draft = drafts.get(key);
    records = draft.rows;
    get('record-help').textContent = savedRows ? '' : manual && archiveImages.length ? ui('Automatic document selection is off while names or images are hidden.')
      : draft.linked === 1 && ids.length === 2 ? ui('Only one document was selected. Add another manually or choose someone else.')
      : draft.linked ? ui('One linked document image per person is selected when available. You can change the images and text.')
      : ui('No document images are linked to the selected people.');
    recordEditor();
  }
  function recordEditor() {
    const rows = get('rows');
    rows.replaceChildren();
    const images = archiveImages;
    for (const [i,row] of records.entries()) {
      const group = document.createElement('fieldset');
      const legend = document.createElement('legend');
      legend.textContent = ui('Record')+' '+(i+1);
      group.append(legend);
      function field(label,control) {
        const wrapper = document.createElement('label');
        wrapper.append(ui(label),control);
        group.append(wrapper);
      }
      const inputs = {};
      if (images.length) for (const j of [0,1]) {
        const select = document.createElement('select');
        const targetKey = mediaKey(row.images[j]);
        const index = targetKey ? images.findIndex(item => mediaKey(item) === targetKey) : -1;
        photoOptions(select,images,index < 0 ? '' : index);
        select.onchange = () => {
          const previous = row.images[j];
          row.images[j] = images[select.value];
          if (!j && previous?.title && row.name === previous.title) {
            inputs.name.value = row.name = row.images[j]?.title || '';
          }
          render();
        };
        field(ui('Thumbnail')+' '+(j+1),select);
      }
      for (const [key,label] of [['heading','Person, date or type'],['name','Title'],['description','Description'],['citation','Source note']]) {
        const input = document.createElement(key === 'description' ? 'textarea' : 'input');
        inputs[key] = input;
        if (input.tagName === 'INPUT') input.type = 'text';
        input.maxLength = key === 'description' ? 500 : 160;
        input.value = row[key] || '';
        input.oninput = () => { row[key] = input.value; render(); };
        field(label,input);
      }
      const remove = document.createElement('button');
      remove.textContent = ui('Remove');
      remove.onclick = () => { records.splice(i,1); recordEditor(); render(); };
      group.append(remove);
      rows.append(group);
    }
  }
  get('add').onclick = () => {
    records.push({images:[]});
    recordEditor();
    get('rows').lastElementChild.querySelector('select, input').focus();
    render();
  };
  get('start').onclick = () => {
    if (!records.length) get('add').click();
    else get('rows').querySelector('select, input').focus();
  };

  function routesFor(mode,first,second,graph,through) {
    if (!comparison) comparison = shareConnections(first,second,graph,through);
    const {routes,groups} = comparison;
    if (!routes.length) return null;
    const generations = mode === 'generations';
    if (route.dataset.mode !== mode || !route.options.length) {
      const choices = generations ? routes.map(r => describeKinship(r,first,graph,sex(second),fullName).description)
        : groups.map(g => uiNames(g.roots.map(fullName))+' – '+countLabel(g.routes.length,'path'));
      if (mode === 'paths') choices.unshift(ui('All paths'));
      route.replaceChildren(...choices.map((s,i) => new Option((i+1)+'. '+s,String(i))));
      route.dataset.mode = mode;
      if (mode === 'branches') {
        const most = Math.max(...groups.map(group => group.routes.length));
        route.selectedIndex = groups.findIndex(group => group.routes.length === most);
      }
    }
    if (pendingRoute) route.selectedIndex = pendingRoute-1;
    pendingRoute = null;
    route.parentElement.hidden = route.options.length < 2;
    const i = route.selectedIndex;
    if (generations) return {route:routes[i]};
    if (mode === 'paths' && !i) return {groups};
    return {groups:[groups[mode === 'paths' ? i-1 : i]]};
  }

  function build() {
    const mode = layout.value, tree = mode === 'tree', evidence = mode === 'records', generations = mode === 'generations';
    const {first,second} = chosen;
    const focused = first === snapshot.first && second === snapshot.second && snapshot.selection.through;
    const paths = focused ? focusedKinshipGraph(graph,snapshot.selection.edges) : graph;
    const third = generations && get('third-on').checked ? chosen.third : null;
    const me = get('mask').value === '-1' || evidence ? null : chosen.me;
    get('pair').hidden = tree;
    get('partner').parentElement.hidden = evidence;
    route.parentElement.hidden = true;
    get('extra').hidden = !generations || !get('third-on').checked;
    get('third-on').parentElement.hidden = !generations;
    get('reference').hidden = get('mask').value === '-1';
    get('include').parentElement.hidden = !generations || !me
      || !graph.birthParents.get(me)?.some(parent => [first,second,third].includes(parent));
    get('privacy').hidden = evidence;
    get('records').hidden = !evidence;
    get('width-control').hidden = generations || evidence;
    get('width-value').value = get('width').value+'%';
    if (!evidence && !get('reference').hidden && !me) return ui('Choose who you are in the tree.');
    aliases = shareAliases(me,Number(get('mask').value),graph,sex);
    const name = id => cardData(id).name;
    const spec = {mode,graph,me,ends:[],treeWidth:get('width').valueAsNumber};
    if (tree) {
      spec.network = snapshot.selection;
      spec.ends = [snapshot.first,snapshot.second].filter(Boolean);
      spec.title = ui('Family tree');
    } else if (evidence) {
      spec.records = records.map(row => ({...row,photos:row.images.filter(Boolean).map(item =>
        item.demo && item.role === 'document' ? item.url : thumbnail(item))}))
        .filter(r => r.photos.length || [r.heading,r.name,r.description,r.citation].some(value => value?.trim()));
      spec.title = ui('Documentary evidence');
    } else {
      if (!first || !second || first === second) return ui('Choose two different people.');
      const result = routesFor(mode,first,second,paths,focused);
      if (!result) return ui('No shared ancestry found. Try the current tree layout.');
      spec.ends = [first,second];
      if (generations) {
        const path = result.route;
        if (get('third-on').checked && (!third || spec.ends.includes(third))) return ui('Choose a third descendant of the same ancestors.');
        const extension = !get('include').parentElement.hidden && get('include').checked && me;
        spec.columns = shareGenerations(path,graph,third,extension,get('partner').checked);
        if (!spec.columns) return ui('Choose a third descendant of the same ancestors.');
        if (third) {
          spec.ends.push(third);
          spec.subtitle = ui('Ancestors')+' – '+uiNames(spec.columns.roots.map(name));
        } else {
          const label = describeKinship(path,first,graph,sex(second),name);
          spec.subtitle = label.description[0].toLocaleUpperCase(viewerLanguage)+label.description.slice(1);
        }
      } else {
        const routes = result.groups.flatMap(group => group.routes);
        spec.network = shareNetwork(routes,graph,mode === 'branches',get('partner').checked);
        spec.groups = result.groups.map(group => ({...group,label:uiNames(group.roots.map(name))}));
        spec.subtitle = countLabel(routes.length,'path')+' – '+countLabel(result.groups.length,'family');
        if (mode === 'branches') spec.summary = sharePathCount(routes);
      }
      spec.title = uiNames(spec.ends.map(name));
    }
    if (spec.network) get('width-control').hidden = !shareHasBranches(spec.network);
    const ids = [...(spec.columns || spec.network)?.people || []];
    const skipped = spec.network?.edges.some(edge => edge[2] === 2)
      || spec.columns?.lines.some(line => line.some((id,i) => shareStep(graph,i ? line[i-1] : spec.columns.roots[0],id) === 2));
    spec.people = new Map(ids.map(id => [id,cardData(id)]));
    const visible = ids.filter(id => options.has(id));
    spec.editable = new Map(visible.map((id,i) => [id,i]).filter(([id]) => !aliases.has(id)));
    if (visible.length !== card.options.length || visible.some((id,i) => id !== card.options[i].value)) {
      const old = card.value;
      card.replaceChildren(...visible.map(id => new Option(fullName(id),id)));
      if (visible.includes(old)) card.value = old;
    }
    get('cards').hidden = !visible.length;
    if (visible.length && ![get('name'),get('caption'),photo].includes(document.activeElement)) updateCard();
    for (const key of fields) {
      get(key).placeholder = spec[key] || '';
      spec[key] = get(key).value.trim() || spec[key] || '';
    }
    if (skipped) spec.note = [ui('Dashed lines skip generations.'),spec.note].filter(Boolean).join(' ');
    if (evidence && !spec.records.length) {
      return archiveImages.length ? ui('Choose a thumbnail or enter record details to see the preview.')
        : ui('No images are loaded. Enter record details or open the folder containing your tree and images.');
    }
    return spec;
  }
  function buttons() {
    for (const format of formats) get(format).disabled = saving || !preview.firstElementChild;
    get('zoom').disabled = !preview.firstElementChild;
    get('start').hidden = layout.value !== 'records' || !!preview.firstElementChild;
  }
  function render() {
    if (!panel.open) return;
    preview.replaceChildren();
    status.textContent = '';
    pendingGraphicCrops = [];
    try {
      const spec = build();
      if (typeof spec === 'string') status.textContent = spec;
      else preview.append(shareDrawing(spec));
    } catch (error) {
      console.error(error);
      status.textContent = error instanceof RangeError ? ui('Choose a smaller branch or compare through one ancestor.')
        : uiMessage('Could not create {0}. Try again.',ui('Family tree'));
    }
    buttons();
    if (pendingGraphicCrops.length && typeof ensurePhotoCrops === 'function') {
      const seq = ++cropSeq;
      const batch = pendingGraphicCrops;
      pendingGraphicCrops = [];
      const task = ensurePhotoCrops(batch).then(updated => {
        if (cropTask === task) cropTask = null;
        if (seq === cropSeq && updated && panel.open) render();
      });
      cropTask = task;
    } else {
      cropSeq++;
      cropTask = null;
    }
  }
  for (const key of fields.concat('width')) get(key).oninput = render;
  for (const key of ['route','mask','photos','third-on','include']) get(key).onchange = render;
  // Keep the overview compact by default, independently of the columns.
  const partners = {generations:true,paths:false,branches:false};
  get('partner').onchange = () => {
    partners[layout.value] = get('partner').checked;
    render();
  };
  layout.onchange = () => {
    get('partner').checked = Boolean(partners[layout.value]);
    if (layout.value === 'records') openRecords();
    render();
  };
  get('zoom').onclick = () => {
    const active = preview.classList.toggle('enlarged');
    get('zoom').setAttribute('aria-pressed',String(active));
    get('zoom').textContent = ui(active ? 'Zoom out' : 'Zoom in');
  };
  function open() {
    get('feedback').textContent = '';
    const active = current();
    if (!previous || previous.first !== active.first || previous.second !== active.second || previous.context !== active.context) {
      snapshot = active;
      chosen.first = snapshot.first || model.options[0]?.value;
      chosen.second = snapshot.second;
      chosen.third = null;
      get('third-on').checked = get('include').checked = false;
      layout.value = snapshot.second && !snapshot.extendedComparison ? 'generations' : 'tree';
      get('partner').checked = Boolean(partners[layout.value]);
      get('width').value = snapshot.width;
      if (!previous) get('photos').checked = snapshot.portraits;
      route.replaceChildren();
      card.replaceChildren();
      for (const key of fields) get(key).value = '';
    } else if (previous.language !== viewerLanguage) {
      route.replaceChildren();
      card.replaceChildren();
    }
    active.language = viewerLanguage;
    previous = active;
    comparison = null;
    indexMedia();
    if (layout.value === 'records') openRecords();
    pickers.forEach(sync => sync());
    panel.showModal();
    render();
  }
  document.getElementById('open-share').onclick = document.getElementById('save-image').onclick = open;
  async function draft() {
    const mode = layout.value, evidence = mode === 'records', tree = mode === 'tree';
    const data = {format:'genealib-graphic',version:1,language:viewerLanguage,layout:mode,
      first:chosen.first || null,second:chosen.second || null,partners:get('partner').checked,
      photos:get('photos').checked,width:get('width').valueAsNumber,mask:Number(get('mask').value)};
    if (data.mask >= 0) data.me = chosen.me;
    if (mode === 'generations') {
      if (get('third-on').checked) data.third = chosen.third;
      data.include = get('include').checked;
    }
    if (!tree && !evidence && route.selectedIndex >= 0) data.route = route.selectedIndex+1;
    const {first,second,selection} = snapshot;
    if (tree || (selection.through && first === chosen.first && second === chosen.second)) {
      data.selection = {first:first || null,second:second || null,people:[...selection.people],common:[...selection.common],
        edges:selection.edges.map(([a,b,n]) => [a,b,n]),through:selection.through};
    }
    for (const key of fields) data[key] = get(key).value;
    if (evidence) {
      data.records = records.map(row => ({...row,images:Array.from(row.images,item => {
        const key = mediaKey(item);
        return key ? 1+archiveImages.findIndex(i => mediaKey(i) === key) : 0;
      })}));
    } else {
      data.cards = [];
      for (const {value:person} of card.options) {
        const edit = edits.get(person);
        if (!edit || aliases.has(person)) continue;
        const item = {person,name:edit.name,caption:edit.detail};
        if (edit.index != null && data.photos) item.image = edit.index === '' ? 0 : Number(edit.index)+1;
        data.cards.push(item);
      }
    }
    data.media = evidence ? data.records.some(r => r.images.some(Boolean)) : data.photos && !!archiveImages.length;
    data.identity = await graphicIdentity(model,data.media && archiveImages);
    return new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'});
  }
  async function applyGraphic(data,saved) {
    if (saved) {
      if (data?.format !== 'genealib-graphic' || data.version !== 1 || typeof data.media !== 'boolean'
          || data.layout === 'tree' && !data.selection || data.layout === 'records' && !Array.isArray(data.records))
        throw new Error(ui('Choose a valid Genealib graphic draft.'));
      if (data.language !== viewerLanguage || data.identity !== await graphicIdentity(model,data.media && archiveImages))
        throw new Error(ui('Open the same tree, language and media as the draft.'));
    }
    const base = current();
    if (saved && !data.selection) base.selection = {...base.selection,through:null};
    const config = graphicSettings(data,{options,media,archiveImages,snapshot:base,graph});
    snapshot = config.source;
    Object.assign(chosen,config.chosen);
    comparison = config.comparison;
    route.replaceChildren();
    pendingRoute = config.route;
    card.replaceChildren();
    edits.clear();
    for (const [id,edit] of config.edits) edits.set(id,edit);
    layout.value = config.layout;
    if (Object.hasOwn(partners,layout.value)) partners[layout.value] = config.partners;
    get('partner').checked = config.partners;
    get('third-on').checked = Boolean(chosen.third);
    get('include').checked = config.include;
    get('mask').value = String(config.mask);
    get('photos').checked = config.photos && (!saved || data.media || !archiveImages.length);
    get('width').value = config.width;
    for (const key of fields) get(key).value = config[key];
    if (config.layout === 'records') openRecords(config.rows);
    pickers.forEach(sync => sync());
    render();
  }
  const fileInput = get('file'), feedback = get('feedback');
  get('load').onclick = () => fileInput.click();
  fileInput.onchange = async () => {
    const [file] = fileInput.files;
    if (!file) return;
    fileInput.value = '';
    try {
      await applyGraphic(JSON.parse(await file.text()),true);
      feedback.textContent = ui('Draft opened.');
    } catch (error) {
      feedback.textContent = error.message === ui('Open the same tree, language and media as the draft.')
        ? error.message : ui('Choose a valid Genealib graphic draft.');
    }
  };
  get('save').onclick = async () => {
    try {
      feedback.textContent = '';
      downloadTree(await draft(),'genealib-'+layout.value+'.json');
    } catch {
      feedback.textContent = uiMessage('Could not create {0}. Try again.','JSON');
    }
  };
  async function prepareGraphicCrops() {
    while (cropTask) await cropTask;
  }
  for (const format of formats) {
    get(format).onclick = async () => {
      if (saving || !preview.firstElementChild) return;
      saving = true;
      buttons();
      status.textContent = '';
      const filename = 'genealib-'+layout.value+'.'+format;
      try {
        await prepareGraphicCrops();
        const file = await exportShareImage(preview.firstElementChild,format,model.portraitCredits);
        downloadTree(file,filename);
      } catch (error) {
        console.error(error);
        status.textContent = uiMessage('Could not create {0}. Try again.',format.toUpperCase());
      } finally {
        saving = false;
        buttons();
      }
    };
  }
  // Headless exports use exactly the same controls, drawing and image encoder.
  return async (settings,format) => {
    indexMedia();
    panel.showModal();
    await applyGraphic(settings,settings.format !== undefined);
    await prepareGraphicCrops();
    if (!preview.firstElementChild) throw new Error(status.textContent);
    if (!settings.format && settings.include && get('include').parentElement.hidden)
      throw new Error('Choose a parent at the end of one of the paths to include yourself.');
    return format === 'json' ? draft() : exportShareImage(preview.firstElementChild,format,model.portraitCredits);
  };
}
