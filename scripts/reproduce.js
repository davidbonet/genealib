// Keep the original application shell separate from all records, including
// the public examples. Never save the DOM of an already opened family.
function selectionTemplate() {
  const shell = document.documentElement.cloneNode(true);
  for (const meta of shell.querySelectorAll('meta[property^="og:"],meta[name="description"]')) meta.remove();
  shell.querySelector('#kennedy-tour')?.remove();
  for (const id of ['sample','britain','spain','romanov','kennedy','mythology','portraits','preload']) {
    shell.querySelector('#'+id).textContent = 'null';
  }
  // Defer serializing the bundled fonts, map and scripts until a save.
  return () => '<!doctype html>\n'+shell.outerHTML;
}

async function selectionPage(template, model, ids, settings) {
  const files = new Map(), portraits = {};
  function attachment(item) {
    const {url,preview,filename,id,pdf,demo,inlineFiles,otherFiles,fileIndex,...copy} = item;
    if (demo) {
      portraits[item.path] = url.split(',')[1];
      if (item.path.startsWith('documents/')) {
        portraits[item.path.replace('documents/','portraits/')] = preview.split(',')[1];
      }
    } else {
      const file = attachmentFiles.get(item);
      if (!file) return null;
      if (!files.has(file)) files.set(file,'media/'+files.size+'.'+(item.downloadOnly || (item.story ? 'md' : file.type.split('/')[1])));
      copy.path = files.get(file);
    }
    return copy;
  }
  const tree = selectionTree(model,ids,attachment);
  const preset = tree.preset = selectionPreset(settings,ids);
  if (Object.keys(portraits).length) preset.demo = true;
  if (files.size) {
    preset.files = {};
    for (const [file,path] of files) {
      const encoded = await new Promise((resolve,reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      preset.files[path] = [file.type,encoded];
    }
  }
  return template().replace(/(<script id="(preload|portraits)" type="application\/json">)null/g,
    (_,tag,id) => tag+JSON.stringify(id === 'preload' ? tree : portraits).replaceAll('<','\\u003c'));
}

function wireSelection(model, template, ids, settings, filename) {
  const get = id => document.getElementById(id);
  const dialog = get('selection-panel'), save = get('selection-go'), status = get('selection-status');
  get('save-selection').onclick = () => {
    get('selection-count').textContent = countLabel(ids().size,'person');
    status.textContent = '';
    dialog.showModal();
  };
  save.onclick = async () => {
    save.disabled = true;
    try {
      const page = await selectionPage(template,model,ids(),settings());
      downloadTree(new Blob([page],{type:'text/html;charset=utf-8'}),filename());
      dialog.close();
    } catch (error) {
      status.textContent = ui('Could not save this selection.');
      console.error(error);
    } finally {
      save.disabled = false;
    }
  };
}

// Treat all file names, record text and map titles as data in both languages.
function shellArgument(value) {
  const text = String(value);
  return /^[a-zA-Z0-9_./,:+-]+$/.test(text) ? text : "'" + text.replaceAll("'","'\\''") + "'";
}

function exportCode(kind, source, settings, format) {
  const files = source.files.map(path => path.startsWith('-') ? './'+path : path);
  const selection = format === 'selection';
  const output = 'genealib-'+kind+'.'+(selection ? 'html' : format);
  const args = ['genealib',kind,...files.map(shellArgument),'-o',output];
  const py = [JSON.stringify(files.length === 1 ? files[0] : files),JSON.stringify(output)];
  const flags = {...settings};
  if (selection) {
    flags.selection_only = true;
    delete flags.search;
  }
  if (source.encoding) flags.encoding = source.encoding;
  if (source.matches?.length) flags.matches = source.matches;
  if (kind === 'tree' && source.media) flags.media = source.media;
  for (const [key,value] of Object.entries(flags)) {
    if (value == null || value === '' || (Array.isArray(value) && !value.length)) continue;
    const flag = '--'+key.replaceAll('_','-');
    if (typeof value === 'boolean') args.push(value ? flag : '--no-'+flag.slice(2));
    else if (key === 'matches') {
      if (value === 'all') args.push('--match-all');
      else for (const pair of value) args.push('--match',...pair.map(shellArgument));
    } else if (key === 'compare' || key === 'compare_descendants' || key === 'bounds') args.push(flag,...value.flat().map(shellArgument));
    else for (const item of [].concat(value)) {
      if (String(item).startsWith('-')) args.push(flag+'='+shellArgument(item));
      else args.push(flag,shellArgument(item));
    }
    py.push(key+'='+(typeof value === 'boolean' ? value ? 'True' : 'False' : JSON.stringify(value)));
  }
  return {cli:args.join(' '),python:'import genealib\n\ngenealib.export_'+kind+'(\n    '+py.join(',\n    ')+'\n)'};
}

// Prefer the displayed name when it resolves to exactly one person. The
// internal ID also works for unnamed people, duplicate names and merged files.
function commandNames(people) {
  const ids = new Map(), names = new Map();
  for (const p of people) {
    names.set(p.id,p.name);
    for (const spelling of [p.name,p.pickerName,...(p.nameForms || []).map(f => f.name)]) {
      if (!spelling) continue;
      const key = foldTreeText(spelling);
      if (!ids.has(key)) ids.set(key,p.id);
      else if (ids.get(key) !== p.id) ids.set(key,null);
    }
  }
  return id => {
    const name = names.get(id);
    return name && !/^(-|\?|person-\d+$)/.test(name) && ids.get(foldTreeText(name)) === id ? name : id;
  };
}

function selectionFlags(preset, name) {
  const flags = {};
  const fan = preset.layout === 'fan';
  if (preset.language !== 'en') flags.language = preset.language;
  if (preset.compare) flags.compare = preset.compare.map(name);
  else if (preset.anchor) flags.focus = name(preset.anchor);
  if (preset.compare_ancestors) flags.compare_ancestors = true;
  if (preset.compare_descendants) flags.compare_descendants = preset.compare_descendants;
  if (preset.scope.startsWith('via-')) flags.through = name(preset.scope.slice(4));
  else if (preset.anchor && !(fan && preset.scope === 'ancestors')) flags.scope = preset.scope;
  if (preset.recent) flags.recent = true;
  if (preset.exclude_in_laws) flags.exclude_in_laws = true;
  const defaultPartners = !fan && !directionalScope(preset.scope) && !preset.scope.startsWith('chr');
  if ((preset.anchor || preset.recent) && preset.partners !== defaultPartners) flags.partners = preset.partners;
  if (directionalScope(preset.scope)) {
    if (!fan || (preset.generations !== 'all' && preset.generations != null)) flags.generations = preset.generations;
    if (!fan) flags.expand = (preset.expand || []).map(name);
  }
  return flags;
}

function treeFlags(model, preset, name, print) {
  const flags = selectionFlags(preset,name);
  const fan = preset.layout === 'fan';
  if (!model.privateEdition) flags[model.anonymized ? 'anonymize' : 'filtered'] = true;
  const defaults = {layout:'standard',view:'detailed',content:fan ? 'tree' : 'shown',portraits:null,arms:true,width:100,compact:true,
    kinship_colors:true,rounded:false,diagonal:false,align_tips:false,oldest_at_bottom:false,
    mirror:false,white_background:false,junction_dots:false,all_relationships:false,appendix:false,
    search:'',search_scope:'all'};
  for (const [key,value] of Object.entries(defaults)) if (preset[key] !== value) flags[key] = preset[key];
  if (preset.collapse?.length) flags.collapse = preset.collapse.map(name);
  if (preset.highlight) flags.highlight = name(preset.highlight);
  const display = {card_width:0,horizontal_gap:0,vertical_gap:0,text_size:100,max_photos:3,record_links:'thumbnails',
    generation_labels:true,auto_detail:false,minimap:true};
  for (const [key,value] of Object.entries(display)) {
    if (preset[key] != null && preset[key] !== value) flags[key] = preset[key];
  }
  if (fan) {
    for (const key of ['view','portraits','arms','width','compact','rounded','diagonal','align_tips',
      'junction_dots','all_relationships','appendix','appendix_images','card_width','horizontal_gap',
      'vertical_gap','text_size','max_photos','record_links','generation_labels','auto_detail',
      'collapse','highlight']) delete flags[key];
  }
  if (!print && !fan && preset.appendix && preset.appendix_images === false) flags.appendix_images = false;
  if (preset.font) flags.font = preset.font.split(',')[0];
  if (print) {
    delete flags.appendix;
    Object.assign(flags,print);
  }
  return flags;
}

function wireExportCode(model, source, settings) {
  const get = id => document.getElementById(id);
  const dialog = get('code-panel'), format = get('code-format'), status = get('code-status');
  const coordinates = get('code-coordinates');
  for (const target of ['cli','python']) {
    get('copy-'+target).onclick = async () => {
      const box = get('code-'+target);
      try {
        await navigator.clipboard.writeText(box.value);
        status.textContent = ui('Code copied.');
      } catch {
        box.focus();
        box.select();
        status.textContent = ui('Copy the selected text manually.');
      }
    };
  }
  function open(map, print) {
    const preset = settings(), name = commandNames(model.people);
    const flags = map ? {...selectionFlags(map.current ? preset : {scope:'full',language:viewerLanguage},name),
      ...map.filters} : treeFlags(model,preset,name,print);
    if (preset.hide_addresses) flags.hide_addresses = true;
    if (map?.people.length) flags.person = map.people.map(name);
    if (map?.reference) flags.reference = name(map.reference);
    coordinates.hidden = !map?.imported.size;
    if (!coordinates.hidden) {
      flags.coordinates = 'coordinates.json';
      coordinates.onclick = () => {
        const rows = Array.from(map.imported,([place,[latitude,longitude]]) => ({place,latitude,longitude}));
        downloadTree(new Blob([JSON.stringify(rows,null,2)],{type:'application/json'}),'coordinates.json');
      };
    }
    format.value = 'pdf';
    format.disabled = Boolean(print);
    format.options[3].hidden = Boolean(map);
    get('code-source').textContent = ui(source.demo ? 'Run from the Genealib repository folder.'
      : 'Check the input paths. Browsers only provide relative file names.');
    format.onchange = () => {
      const code = exportCode(map ? 'map' : 'tree',source,flags,format.value);
      get('code-cli').value = code.cli;
      get('code-python').value = code.python;
      get('code-privacy').hidden = format.value !== 'html';
      status.textContent = '';
    };
    format.onchange();
    dialog.showModal();
  }
  for (const id of ['copy-tree','copy-print','copy-map']) get(id).hidden = !source.files?.length;
  get('copy-tree').onclick = () => open();
  get('copy-print').onclick = () => {
    const mode = get('print-layout').value;
    const print = {print_mode:mode,paper:get('print-paper').value,content:get('print-content').value};
    if (!model.privateEdition || mode === 'groups' || (mode === 'diagram' && ['pedigree','fan'].includes(settings().layout))) print.content = 'tree';
    if (model.privateEdition && mode === 'groups' && get('print-years').checked) print.years = true;
    open(null,print);
  };
  return map => open(map);
}
