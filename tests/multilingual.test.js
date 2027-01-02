'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {readGedcom,formatGedcomFacts} = require('../scripts/gedcom.js');
const root = path.join(__dirname,'..');
const read = file => fs.readFileSync(path.join(root,file),'utf8');
const scripts = ['language_es','language_ca','language_ru','language_el','language','tree_search','gedcom_merge','gedcom','cards'];
function runtime(extra = {}) {
  const context = vm.createContext(extra);
  for (const script of scripts) vm.runInContext(read('scripts/'+script+'.js'),context);
  return context;
}
const demos = ['britain','spain','romanov'].map(key => read('examples/royals/'+key+'.ged'));
const languages = ['ca','el','en','es','ru'];
test('hiding addresses covers personal and family events through language changes and saved selections', () => {
  const c = runtime();
  vm.runInContext(read('scripts/tree_selection.js'),c);
  const tree = c.readGedcom(`0 HEAD
0 @A@ INDI
1 NAME Robin /Example/
1 RESI
2 DATE 1955
2 PLAC Cedar Vale
2 ADDR 42 Raven Street
2 SOUR Local register
3 PAGE House forty-two
1 NOTE Lived at 42 Raven Street.
2 TRAN Vivia a 42 Raven Street.
3 LANG ca
1 OBJE
2 FILE scan.jpg
3 TITL Home at 42 Raven Street
1 FAMS @M@
0 @B@ INDI
1 NAME Lee /Example/
1 BIRT
2 PLAC Cedar Vale
2 SOUR Birth register
2 SOUR Census
3 PAGE Domicili al carrer de la Prova, 12
1 FAMS @M@
0 @M@ FAM
1 HUSB @A@
1 WIFE @B@
1 MARR
2 PLAC Cedar Vale
2 ADDR 76 Fox Avenue
0 @C@ _COLLECTION
1 TITL Local history
1 OBJE
2 FILE house.jpg
3 TITL 22 Birch Avenue
0 TRLR`);
  const filter = c.gedcomAddressFilter(tree);
  const original = JSON.stringify(tree);
  assert.match(original,/Raven Street/);
  assert.match(original,/Fox Avenue/);
  assert.match(original,/Birch Avenue/);
  for (const language of ['ca','en']) {
    filter(true);
    c.formatGedcomFacts(tree,c.ui,language);
    const saved = c.selectionTree(tree,new Set(tree.people.map(p => p.id)));
    for (const copy of [tree,saved]) {
      assert.doesNotMatch(JSON.stringify(copy),/Raven|Fox|Birch|forty-two|Prova/);
      assert.match(copy.people[0].facts[0],/1955, Cedar Vale/);
      assert.match(copy.families[0].facts[0],/Cedar Vale/);
      assert.deepEqual([...copy.archive.events.find(e => e.tag === 'BIRT').refs],['Birth register']);
    }
    filter(false);
    c.formatGedcomFacts(tree,undefined,language);
    assert.match(tree.people[0].notes[0].text,language === 'ca' ? /Vivia a 42 Raven/ : /Lived at 42 Raven/);
  }
  assert.equal(JSON.stringify(tree),original);
  assert.equal(c.gedcomAddressFilter({archive:null}),null);
});

test('Greek Mythology keeps alternative genealogies visible without merging their parents', () => {
  const c = runtime();
  const source = read('examples/mythology/mythology.ged');
  const tree = readGedcom(source,{strict:true});
  const person = name => tree.people.find(p => p.name === name);
  assert.equal(tree.people.length,109);
  assert.equal(tree.families.length,50);
  assert.ok(tree.people.every(p => !p.unnamed && p.nameForms.length === languages.length));
  assert.equal(source.match(/^2 STAT CHALLENGED$/gm).length,11);
  for (const lang of languages) {
    formatGedcomFacts(tree,c.ui,lang);
    assert.equal(new Set(tree.people.map(p => p.name)).size,tree.people.length,lang);
  }
  vm.runInContext("viewerLanguage='el'",c);
  formatGedcomFacts(tree,c.ui,'el');
  for (const p of tree.people) {
    assert.match(p.name,/\p{Script=Greek}/u);
    for (const note of p.notes) assert.doesNotMatch(note.text,/[A-Za-z]/,p.name);
  }
  const zeus = person('Δίας'), hera = person('Ήρα'), aphrodite = person('Αφροδίτη');
  assert.equal(zeus.father,person('Κρόνος').id);
  assert.equal(zeus.mother,person('Ρέα').id);
  assert.deepEqual([hera.father,hera.mother],[zeus.father,zeus.mother]);
  assert.equal(aphrodite.father,person('Ουρανός').id);
  assert.equal(aphrodite.mother,undefined);
  assert.ok(aphrodite.facts.includes('Πατέρας σε άλλη εκδοχή – Δίας'));
  const amphitrite = person('Αμφιτρίτη'), doris = person('Δωρίδα');
  assert.deepEqual([amphitrite.father,amphitrite.mother],[person('Νηρέας').id,doris.id]);
  assert.deepEqual([doris.father,doris.mother],[person('Ωκεανός').id,person('Τηθύς').id]);
  assert.ok(amphitrite.facts.includes('Πατέρας σε άλλη εκδοχή – Ωκεανός'));
  assert.ok(amphitrite.facts.includes('Μητέρα σε άλλη εκδοχή – Τηθύς'));
  assert.equal(tree.families.filter(f => f.children.includes(amphitrite.id)).length,1);
  assert.ok(tree.families.some(f => f.partners.includes(amphitrite.id) && f.partners.includes(person('Ποσειδώνας').id)));
  assert.ok(person('Άρτεμη').facts.includes('Δίδυμος αδελφός – Απόλλων'));
  // The nine sisters share a single searchable card.
  const muses = person('Μούσες');
  assert.equal(muses.father,zeus.id);
  assert.equal(muses.mother,person('Μνημοσύνη').id);
  assert.ok(muses.searchNames.includes('Calliope'));
  assert.ok(muses.searchNames.includes('Καλλιόπη'));
  assert.equal(person('Καλλιόπη'),undefined);
});

test('the Labyrinth connects two maternal half-siblings and distinguishes a promise from a marriage', () => {
  const tree = readGedcom(read('examples/mythology/mythology.ged'),{strict:true});
  const person = name => tree.people.find(p => p.name === name);
  for (const [name,father,mother] of [
    ['Perseis','Oceanus','Tethys'], ['Pasiphaë','Helios','Perseis'],
    ['Minos','Zeus','Europa'], ['Ariadne','Minos','Pasiphaë'],
    ['Minotaur','Cretan Bull','Pasiphaë']
  ]) {
    assert.equal(person(name).father,person(father).id,name);
    assert.equal(person(name).mother,person(mother).id,name);
  }
  assert.equal(person('Theseus').father,person('Poseidon').id);
  assert.ok(person('Theseus').notes.some(n => n.text.includes('Aegeus') && n.text.includes('Aethra')));
  const withAriadne = name => tree.families.find(f => f.partners.includes(person('Ariadne').id)
    && f.partners.includes(person(name).id));
  assert.deepEqual(withAriadne('Theseus').facts,['Engagement']);
  assert.deepEqual(withAriadne('Dionysus').facts,['Marriage']);
});

const original = `0 HEAD
1 GEDC
2 VERS 7.0
1 LANG ru
0 @one@ INDI
1 NAME Елена /Мирова/
2 NICK Лёля
2 TRAN Elena /Mirova/
3 LANG en-US
3 NICK Helen
2 TRAN Helena /Mírova/
3 LANG ca
2 TRAN Elena /Mírova/
3 LANG ES
1 NAME Former /Name/
2 TRAN Nombre /Anterior/
3 LANG es
1 BIRT
2 PLAC Москва
3 TRAN Moscow
4 LANG en
3 TRAN Moscú
4 LANG es
2 DATE 23 APR 1894
1 DEAT Y
1 NOTE Запись
2 TRAN Note
3 LANG en
2 TRAN Apunte
3 LANG es
1 EVEN
2 TYPE Юбилей
3 _TRAN Aniversario
4 LANG es
1 OBJE @photo@
0 @photo@ OBJE
1 FILE image.webp
2 TITL Елена (Лёля) Мирова
1 NOTE Фотография
2 TRAN Retrato
3 LANG es
0 @two@ INDI
1 NAME Always /Original/
0 TRLR`;

test('GEDCOM translations, genuine aliases and untranslated names survive language switches and preloads', () => {
  const view = runtime();
  const tree = JSON.parse(JSON.stringify(readGedcom(original,{strict:true})));
  const [person,other] = tree.people;
  const [portrait] = person.media;
  const show = language => {
    vm.runInContext('viewerLanguage='+JSON.stringify(language),view);
    formatGedcomFacts(tree,view.ui,language);
    assert.equal(other.name,'Always Original');
    assert.equal(portrait.title,person.name);
  };
  show('es');
  assert.equal(person.name,'Elena Mírova');
  assert.equal(person.pickerName,'Mírova, Elena');
  assert.equal(portrait.caption,'Retrato');
  assert.equal(person.notes[0].text,'Apunte');
  assert.ok(person.facts.some(f => f.includes('Nombre Anterior')));
  assert.ok(person.facts.some(f => f.includes('Moscú') && f.includes('abril')));
  assert.ok(person.facts.includes('Aniversario'));
  assert.doesNotMatch(person.facts.join(' '),/Елена|Former|Лёля|Москва|Helen/);
  assert.equal(tree.archive.events[0].value,person.name);
  show('en');
  assert.equal(person.name,'Elena (Helen) Mirova');
  assert.equal(person.notes[0].text,'Note');
  assert.ok(person.facts.some(f => f.includes('Moscow')));
  assert.equal(portrait.caption,'Фотография');
  show('ca');
  assert.equal(person.name,'Helena Mírova');
  assert.equal(person.notes[0].text,'Запись');
  show('ru');
  assert.equal(person.name,'Елена (Лёля) Мирова');
  show('es');
  assert.equal(person.name,'Elena Mírova');
  assert.equal(readGedcom(original,{language:'es-MX'}).people[0].name,person.name);
  assert.equal(readGedcom(original,{language:'de'}).people[0].name,'Елена (Лёля) Мирова');
});

test('the names-only edition retains only the eligible primary name and its translations', () => {
  const tree = readGedcom(original,{strict:true,filtered:true,language:'en'});
  assert.equal(tree.people.length,1);
  assert.equal(tree.archive,null);
  assert.equal(tree.people[0].name,'Elena Mirova');
  formatGedcomFacts(tree,undefined,'ru');
  assert.equal(tree.people[0].name,'Елена Мирова');
  assert.doesNotMatch(JSON.stringify(tree),/Helen\)|Лёля|Former|Anterior|Москва|Moscow|image.webp|Original|Apunte|Retrato|1894/);
});

test('keyword and person searches find translated aliases without displaying the other language', () => {
  const view = runtime({document:{querySelectorAll:()=>[]}});
  const card = {querySelector:()=>null,querySelectorAll:()=>[]};
  const tree = readGedcom(original,{language:'es'});
  const [person] = tree.people;
  const option = {value:person.id,nameForms:person.nameForms,dataset:person};
  const picker = view.personPickerIndex([option],tree.archive);
  const hit = view.personPickerMatches(picker,view.searchWords('Former Name'),()=>true)[0];
  assert.equal(hit.alias,'Nombre Anterior');
  assert.equal(hit.option.dataset.name,'Elena Mírova');
  const [entry] = view.treeSearchIndex([option],new Map([[person.id,card]]),tree.archive);
  assert.ok(entry.fields.some(f=>f.folded==='former name'));
  assert.equal(entry.name.text,'Elena Mírova');
  assert.doesNotMatch(person.facts.join(' '),/Former Name/);
  // Searching directly from the model without eager SVG cards finds the same text.
  const model = {...tree, peopleById:new Map([[person.id, person]]), biographies:new Map([[person.id, {notes:person.notes, portraits:[]}]]), incoming:new Set()};
  const [directEntry] = view.treeSearchIndex([option], null, tree.archive, model);
  assert.ok(directEntry.fields.some(f=>f.folded==='former name'));
  assert.equal(directEntry.name.text,'Elena Mírova');
});

test('renumbering the Spanish file leaves the bilingual matches and merged families intact', () => {
  // Give every local pointer a new value while preserving the external IDs.
  const pointers = new Map();
  const spanish = demos[1].replace(/@[A-Z0-9_]+@/g, key => {
    if (!pointers.has(key)) pointers.set(key,'@R'+pointers.size+'@');
    return pointers.get(key);
  });
  const tree = readGedcom([demos[0],spanish],{strict:true,language:'en'});
  assert.deepEqual(tree.matched,{people:430,families:258});
  const [victoria] = tree.people.filter(p=>p.name==='Queen Victoria');
  assert.ok(victoria.nameForms.some(form=>form.name==='Victoria del Reino Unido'));
  const names = new Map(tree.people.map(p=>[p.id,p.name]));
  const greek = tree.families.filter(f=>f.partners.some(id=>names.get(id)==='George I of Greece'));
  assert.equal(greek.length,1);
  assert.deepEqual(greek[0].children.map(id=>names.get(id)).sort(),
    ['Constantine I of Greece','Prince Andrew of Greece and Denmark']);
});

test('links open only bundled demos and never override an embedded tree or the home screen', async () => {
  const sources = ['britain','spain','romanov','kennedy','mythology','sample'];
  const script = read('scripts/open.js');
  async function visit(path, preload = null) {
    const nodes = {preload:{textContent:JSON.stringify(preload)},portraits:{textContent:'{}'},
      welcome:{querySelectorAll:()=>[]}, combine:{querySelectorAll:()=>[]}, 'tree-forward':{after(){}}};
    for (const key of sources) nodes[key] = {textContent:JSON.stringify(key)};
    let opened;
    const context = vm.createContext({
      location:new URL(path,'https://genealib.com'), URLSearchParams,
      document:{getElementById:id => nodes[id] ??= {}, querySelectorAll:()=>[], querySelector:()=>({})},
      window:{addEventListener(){},scrollTo(){}}, wireLanguage(){}, ui:s=>s,
      readGedcom:([key])=>({key,people:[],families:[],collections:[]}), viewerModel:tree=>tree,
      mountViewer:async tree=>{opened=tree.key;}
    });
    await vm.runInContext(script,context);
    return opened;
  }
  for (const lang of languages) {
    for (const source of sources) assert.equal(await visit('/'+lang+'/?demo='+source),source);
  }
  assert.equal(await visit('/?demo=constructor'),undefined);
  assert.equal(await visit('/?demo=mythology#open'),undefined);
  assert.equal(await visit('/?demo=mythology',{key:'export'}),'export');
});

test('the opening controls keep all sample trees and combinations searchable', async () => {
  const page = read('index.html');
  // Narrow windows must start with the same tools available as wide ones.
  assert.match(page,/id="demo-controls"[^>]*aria-expanded="true"/);
  const controls = page.slice(page.indexOf('<details id="combine">'),page.indexOf('<button id="demo"'));
  const inputs = Array.from(controls.matchAll(/<input type="checkbox" value="(\w+)"( checked)?>/g),
    ([,value,checked]) => ({value,checked:Boolean(checked)}));
  const choices = inputs.map(box => box.value);
  assert.deepEqual(inputs.filter(box => box.checked).map(box => box.value),['britain','spain']);
  assert.deepEqual(choices,['britain','spain','romanov','kennedy','mythology']);
  const assets = new Map(Array.from(page.matchAll(/<script id="(\w+)" type="application\/json">(.*?)<\/script>/g),
    ([,key,textContent]) => [key,{textContent}]));
  const kennedy = readGedcom(JSON.parse(assets.get('kennedy').textContent),{strict:true});
  const english = new Map(kennedy.people.map(p=>[p.name,[...p.notes.map(n=>n.text),...p.media.map(m=>m.title)]]));
  // Exercise the importer and real viewer model without drawing SVG cards.
  const historical = [
    [['britain'],759,'Elizabeth II'], [['spain'],745,'Juan Carlos I of Spain'],
    [['romanov'],292,'Nicholas II of Russia'], [['britain','spain'],1074],
    [['britain','romanov'],903], [['spain','romanov'],1014], [['britain','spain','romanov'],1216],
    [['kennedy'],166,'John F. Kennedy'], [['britain','kennedy'],925,'John F. Kennedy'],
    [['spain','kennedy'],911,'John F. Kennedy'], [['romanov','kennedy'],458,'John F. Kennedy'],
    [['britain','spain','kennedy'],1240], [['britain','romanov','kennedy'],1069],
    [['spain','romanov','kennedy'],1180], [choices.slice(0,-1),1382]
  ];
  const myths = readGedcom(JSON.parse(assets.get('mythology').textContent),{strict:true});
  const size = myths.people.length;
  for (const [keys,count,focus] of [
    ...historical, [['mythology'],size,'Zeus'],
    ...historical.map(([keys,count,focus]) => [[...keys,'mythology'],count+size,focus ? 'Zeus' : undefined])
  ]) {
    const boxes = inputs.map(box => ({...box}));
    const nodes = Object.fromEntries(assets);
    nodes.welcome = {querySelectorAll:()=>[]};
    nodes.combine = {querySelectorAll:()=>boxes};
    nodes['tree-forward'] = {after(){}};
    const main = {};
    let model,edition;
    const view = runtime({
      location:new URL('https://genealib.com/en/'), URLSearchParams,
      Option:class {constructor(_,value) {this.value=value;this.dataset={};}},
      Image:class {
        async decode() {
          const bytes = Buffer.from(this.src.split(',')[1],'base64');
          this.naturalWidth = bytes.readUInt16LE(26);
          this.naturalHeight = bytes.readUInt16LE(28);
        }
      },
      window:{addEventListener(){},scrollTo(){}},
      document:{getElementById:id => nodes[id] ??= {},querySelectorAll:()=>[],
        createElement(tag) {
          if (tag !== 'canvas') return {
            tag, dataset:{}, children:[], classList:{add(){}}, append(...nodes){this.children.push(...nodes);}
          };
          let crop;
          return {getContext:()=>({drawImage:(_,x,y,w,h)=>{crop=[x,y,w,h];}}),toDataURL:()=>crop.join(',')};
        },
        querySelector:selector => selector === 'main' ? main : {append(){}}},
      mountViewer:async (tree,title) => {model=tree;edition=title;return tree.refreshLanguage;}
    });
    vm.runInContext('renderGroups = () => {}; cardFactory = () => {}; wireLanguage = fn => {globalThis.change = fn;}',view);
    vm.runInContext(read('scripts/open.js'),view);
    const combined = nodes['open-combined'];
    assert.equal(combined.disabled,false);
    for (const box of boxes) box.checked = keys.includes(box.value);
    nodes.combine.onchange();
    assert.equal(combined.disabled,keys.length < 2);
    await (keys.length === 1 ? nodes['demo-'+keys[0]] : combined).onclick();
    assert.equal(nodes.message.textContent,'');
    assert.ok(nodes.welcome.hidden && !main.hidden);
    assert.equal(edition.length,keys.length);
    assert.equal(model.people.length,count);
    assert.equal(model.initialView?.overview,keys.length === 1 && keys[0] === 'mythology' ? true : undefined);
    const person = model.people.find(p=>p.id===model.initialPerson);
    assert.equal(person.name,focus || 'Queen Victoria');
    if (keys.includes('britain') && keys.includes('spain')) {
      assert.deepEqual(Array.from(model.demoComparison,id=>model.people.find(p=>p.id===id).name),
        ['Felipe VI of Spain','Charles III']);
    } else assert.equal(model.demoComparison,undefined);
    const option = model.options.find(o=>o.value===person.id);
    const image = person.media[0];
    assert.match(image.url,/^data:image\/webp;base64,UklGR/);
    const originalCredits = image.refs.join(' – ');
    const illustrations = [...model.people,...model.families].flatMap(r=>r.notes.flatMap(n=>n.media));
    const contracts = model.families.flatMap(f=>f.media).filter(m=>m.role !== 'arms');
    const arms = [...model.photos.values()].filter(m=>m.role === 'arms');
    assert.equal(arms.length,keys.includes('spain') ? 4 : 0);
    for (const item of arms) assert.match(model.portraitCredits.get(item.url),/Public domain/);
    assert.equal(illustrations.length,keys.includes('britain') ? 3 : keys.includes('spain') ? 2 : 0);
    assert.equal(contracts.length,keys.includes('britain') ? 1 : 0);
    for (const item of [...illustrations,...contracts]) {
      assert.equal(model.photos.get(item.id),item);
      assert.match(item.preview,/^data:image\/webp;base64,UklGR/);
      assert.ok(item.preview.length < item.url.length);
      assert.equal(model.documentImages.get(item.preview),item.url);
      assert.equal(view.photoFigure(item).children[0].children[0].src,item.preview);
      assert.equal(view.photoFigure(item,true).children[0].src,item.url);
      assert.match(item.url,/^data:image\/webp;base64,UklGR/);
      assert.ok(model.portraitCredits.get(item.url).includes('Public domain (CC0)'));
    }
    const crops = [...model.photos.values()].filter(item => item.crop);
    assert.equal(crops.length,(keys.includes('britain') ? 4 : 0) + (keys.includes('spain') ? 2 : 0));
    for (const item of crops) {
      assert.equal(item.preview,item.crop.join(','));
      const pair = crops.filter(other => other.url === item.url);
      assert.equal(pair.length,2);
      assert.notEqual(pair[0].preview,pair[1].preview);
      const [original] = view.photoFigure(model.photos.get(item.id),true).children;
      assert.equal(original.tag,'img');
      assert.equal(original.src,item.url);
      assert.match(original.src,/^data:image\/webp;base64,UklGR/);
      assert.equal(model.portraitCredits.get(item.preview),model.portraitCredits.get(item.url));
    }
    vm.runInContext("viewerLanguage = 'ru'",view);
    view.change();
    for (const item of [...crops,...illustrations,...contracts]) {
      assert.match(item.title,/\p{Script=Cyrillic}/u);
      assert.equal(model.portraitCredits.get(item.preview || item.url),item.title + ' | ' + item.refs[0]);
    }
    assert.equal(model.options.find(o=>o.value===person.id),option);
    assert.equal(option.dataset.name,person.name);
    if (focus === 'John F. Kennedy') assert.equal(person.name,focus);
    else assert.match(person.name,/\p{Script=Cyrillic}/u);
    assert.ok(model.portraitCredits.get(image.url).startsWith(person.name+' | '));
    assert.ok(model.portraitCredits.get(image.url).endsWith(originalCredits));
    const index = view.personPickerIndex(model.options,model.archive);
    const hits = view.personPickerMatches(index,view.searchWords(focus || 'Queen Victoria'),()=>true);
    assert.ok(hits.some(hit=>hit.option===option && !hit.alias));
    if (keys.includes('kennedy') && (keys.length === 1 || keys.length === choices.length)) {
      const kennedys = model.people.filter(p=>english.has(p.name));
      assert.equal(kennedys.length,english.size);
      const jfk = kennedys.find(p=>p.name==='John F. Kennedy');
      for (const lang of languages) {
        vm.runInContext('viewerLanguage='+JSON.stringify(lang),view);
        view.change();
        for (const p of kennedys) {
          assert.deepEqual([...p.notes.map(n=>n.text),...p.media.map(m=>m.title)],english.get(p.name),p.name);
        }
        assert.match(model.options.find(o=>o.value===jfk.id).textContent,/1917.*1963/);
        assert.ok(jfk.facts.some(f=>f.includes('Brookline, Massachusetts')));
        assert.ok(jfk.facts.some(f=>f.includes('President of the United States')));
        const picker = view.personPickerIndex(model.options,model.archive);
        for (const [query,name] of [['JFK','John F. Kennedy'],['RFK Jr','Robert F. Kennedy Jr.'],
          ['Edward Moore Kennedy','Ted Kennedy'],
          ['Elizabeth Shultz','Elizabeth Schultz'],['Mary Gascoyne-Cecil','Mary Cavendish, Duchess of Devonshire'],
          ['Stanislaw Radziwill','Prince Stanisław Radziwiłł'],['Anna Christina Radziwiłł','Anna Christina Radziwill']]) {
          const found = view.personPickerMatches(picker,view.searchWords(query),()=>true);
          assert.ok(found.some(hit=>hit.option.dataset.name === name && hit.alias),lang+' '+query);
        }
      }
    }
  }
});

test('only generic credit text changes language and credit links stay intact', () => {
  const view = runtime();
  const ref = 'Unknown artist, 14th century / https://example.org/image / Public domain / Cropped WebP thumbnail';
  assert.equal(view.demoCredit(ref),ref);
  vm.runInContext("viewerLanguage = 'ca'",view);
  assert.equal(view.demoCredit(ref),
    'Artista desconegut, segle XIV / https://example.org/image / Domini públic / Miniatura retallada en format WebP');
  vm.runInContext("viewerLanguage = 'ru'",view);
  assert.equal(view.demoCredit('A. Name / CC BY 4.0 https://example.org / WebP thumbnail'),
    'A. Name / CC BY 4.0 https://example.org / Миниатюра в формате WebP');
});

test('all royal names, notes, events and portraits switch in place in any file order', () => {
  const ui = runtime();
  const expected = new Map();
  for (const order of [[0,1,2],[1,2,0],[2,0,1],[2,1,0],[1,0,2],[0,2,1]]) {
    const tree = readGedcom(order.map(i=>demos[i]), {strict:true});
    assert.equal(tree.people.length,1216);
    assert.equal(tree.families.length,613);
    assert.deepEqual(tree.matched,{people:559,families:325});
    assert.equal(tree.archive.events.some(e => e.alias),false);
    const facts = tree.archive.events.map(e => e.owner + '/' + e.tag);
    assert.equal(new Set(facts).size,facts.length,'a shared event must appear once');
    const media = [...tree.people,...tree.families].flatMap(p=>[...p.media,...p.notes.flatMap(n=>n.media)]);
    assert.equal(media.length,675);
    assert.equal(new Set(media.map(m => m.path)).size,672);
    assert.equal(tree.families.flatMap(f=>f.media).filter(m=>m.role === 'arms').length,1);
    assert.equal(tree.people.flatMap(p=>p.media).filter(m=>m.role === 'arms').length,3);
    assert.equal(media.filter(m => m.crop).length,6);
    assert.ok(media.every(m => m.refs.length === 1));
    for (const person of tree.people) {
      assert.deepEqual(person.nameForms.map(f => f.lang).sort(),languages);
      assert.ok(person.notes.every(n => n.translations?.text?.length === languages.length));
      assert.ok(person.media.every(m => !m.caption || m.translations?.caption?.length === languages.length));
    }
    const originals = tree.people.map(p=>p.id);
    const find = name => tree.people.find(p=>p.nameForms.some(f=>f.name===name));
    const victoria = find('Queen Victoria'), albert = find('Prince Albert');
    const union = tree.families.filter(f=>f.partners.includes(victoria.id));
    assert.equal(union.length,1);
    assert.ok(union[0].partners.includes(albert.id));
    assert.equal(union[0].children.length,9);
    assert.equal(new Set(union[0].children).size,9);
    const george = find('George V');
    assert.equal(george.notes.length,2);
    assert.equal(find('Catherine of Aragon').notes.length,1);
    const nicholas = find('Николай II');
    const names = {es:'Nicolás II de Rusia',ca:'Nicolau II de Rússia',ru:'Николай II',
      el:'Νικόλαος Β΄ της Ρωσίας',en:'Nicholas II of Russia'};
    for (const lang of languages) {
      vm.runInContext('viewerLanguage='+JSON.stringify(lang),ui);
      formatGedcomFacts(tree,ui.ui,lang);
      assert.deepEqual(tree.people.map(p=>p.id),originals);
      assert.equal(nicholas.name,names[lang]);
      assert.equal(nicholas.media[0].title,names[lang]);
      assert.equal(new Set(tree.people.map(p => p.name)).size,1216);
      const text = media.flatMap(m=>[m.title,m.caption]);
      for (const p of tree.people) {
        text.push(p.name,...p.facts,...p.notes.map(n=>n.text));
      }
      if (lang === 'ru') assert.doesNotMatch(text.join(' ').replace(/\b[IVXLCDM]+\b/g,''),/[a-zA-Z]/);
      else assert.doesNotMatch(text.join(' '),/\p{Script=Cyrillic}/u);
      if (lang === 'el') assert.doesNotMatch(text.join(' '),/\p{Script=Latin}/u);
      if (lang !== 'en') assert.doesNotMatch(text.join(' '),/Grand Duke|Grand Duchess|Prince of Wales|King of /);
      const signature = text.sort().join('\n');
      if (!expected.has(lang)) expected.set(lang,signature);
      assert.equal(signature,expected.get(lang));
      for (const e of tree.archive.events) {
        if (e.place) assert.equal(e.translations.place.length,languages.length);
        if (e.customType) assert.equal(e.translations.customType.length,languages.length);
      }
    }
  }
});
