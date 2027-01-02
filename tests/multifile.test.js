'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {readGedcom,formatGedcomFacts} = require('../scripts/gedcom.js');
const {decodeAnsel,declaresAnsel} = require('../scripts/gedcom_ansel.js');

const ged = records => '0 HEAD\n1 GEDC\n2 VERS 7.0\n' + records + '\n0 TRLR\n';
const file = (name, origin, extra = '') => ged(`0 @I1@ INDI
1 NAME ${name}
1 FAMS @F1@
1 NOTE @N1@
1 OBJE @O1@
${extra ? extra+'\n' : ''}0 @I2@ INDI
1 NAME Child of ${name}
1 FAMC @F1@
0 @F1@ FAM
1 HUSB @I1@
1 CHIL @I2@
0 @N1@ SNOTE ${origin}
1 SOUR @S1@
0 @S1@ SOUR
1 TITL Source ${origin}
0 @O1@ OBJE
1 FILE media/portrait.png
2 TITL ${origin}`);
const person = (name,fields='') => ged('0 @I1@ INDI\n1 NAME '+name+'\n'+fields);
const known = '1 EXID A\n2 TYPE https://example.org/records';
const tree = inputs => readGedcom(inputs,{strict:true});

test('local IDs, names, dates, media and sources are scoped to the original input', () => {
  const a = file('Taylor','A','1 BIRT\n2 DATE 1980');
  const b = file('Taylor','B','1 BIRT\n2 DATE 1980');
  const result = tree([a,b]);
  assert.equal(result.people.length,4);
  assert.equal(result.families.length,2);
  assert.deepEqual(result.matched,{people:0,families:0});
  for (let i=0; i<2; i++) {
    const [parent,child] = result.people.slice(2*i);
    assert.equal(child.father,parent.id);
    assert.deepEqual(result.families[i].children,[child.id]);
    assert.deepEqual(parent.notes[0].refs,['Source '+['A','B'][i]]);
    assert.equal(parent.media[0].fileIndex,i);
  }
  assert.deepEqual(tree([a]),tree(a));
  assert.throws(()=>tree([a,b.replace('1 HUSB @I1@','1 HUSB @missing@')]),
    e=>e.fileIndex === 1 && /Unresolved pointer/.test(e.message));
  assert.throws(()=>tree([a,b.replace('0 @S1@ SOUR','0 @S2@ SOUR')]),/Unresolved pointer/);
});

test('matching uses stable identifiers and their authority, with no guesses for ambiguous records', () => {
  const a = person('A',known);
  const b = person('B',known+'\n1 UID linked');
  const c = person('C','1 UID linked');
  const joined = tree([a,b,c]);
  assert.equal(joined.people.length,1);
  assert.deepEqual(joined.matched,{people:1,families:0});
  assert.equal(joined.people[0].name,'A');
  assert.ok(joined.people[0].facts.some(f=>f.endsWith('B')));
  assert.ok(joined.people[0].facts.some(f=>f.endsWith('C')));
  assert.equal(tree([a,person('A',known.replace('.org','.com'))]).people.length,2);
  assert.equal(tree([c,person('C','1 UID LINKED')]).people.length,2);
  assert.equal(tree([person('A','1 EXID A'),person('A','1 EXID A')]).people.length,2);
  const local = person('A','1 EXID A\n2 TYPE Local number');
  assert.equal(tree([local,local]).people.length,2);
  const duplicate = ged('0 @A@ INDI\n1 NAME A\n'+known+'\n0 @B@ INDI\n1 NAME B\n'+known);
  assert.equal(tree([duplicate,a]).people.length,3);
});

test('shared primary names can contribute translations without turning each spelling into an alias', () => {
  const russian = ged(`1 LANG ru
0 @A@ INDI
1 NAME Анастасия
2 TRAN Anastasia
3 LANG en
3 NICK Ana
2 SOUR @S@
${known}
0 @S@ SOUR
1 TITL Russian source`);
  const spanish = ged(`1 LANG es
0 @B@ INDI
1 NAME Anastasia
2 TRAN Anastasia
3 NICK Ana
3 LANG en
2 TRAN Anastàsia
3 LANG ca
2 SOUR @S@
${known}
0 @S@ SOUR
1 TITL Spanish source`);
  for (const inputs of [[russian,spanish],[spanish,russian]]) {
    const joined = tree(inputs);
    assert.equal(joined.archive.events.length,1);
    assert.deepEqual(joined.archive.events[0].refs.sort(),['Russian source','Spanish source']);
    for (const [lang,expected] of Object.entries({ru:'Анастасия',es:'Anastasia',ca:'Anastàsia',en:'Anastasia (Ana)'})) {
      formatGedcomFacts(joined,undefined,lang);
      assert.equal(joined.people[0].name,expected);
      assert.deepEqual(joined.people[0].facts,[]);
    }
  }
  const conflict = russian.replace('NICK Ana','NICK Ann');
  const two = readGedcom([russian,conflict],{language:'en'});
  assert.equal(two.archive.events.length,2);
  assert.equal(two.archive.events[1].value,'Anastasia (Ann)');
});

test('shared family membership survives different annotations without repeating parents or children', () => {
  const first = file('Ada','a',known).replace('1 FAMC','1 UID child\n1 FAMC')
    .replace('1 HUSB','1 UID family\n1 HUSB');
  const second = first.replace('1 CHIL @I2@','1 CHIL @I2@\n2 NOTE Child record')
    .replace('1 HUSB @I1@','1 HUSB @I1@\n2 NOTE Parent record');
  const result = tree([first,second]);
  const [parent,child] = result.people;
  assert.deepEqual(result.matched,{people:2,families:1});
  assert.equal(result.families.length,1);
  assert.deepEqual(result.families[0].partners,[parent.id]);
  assert.deepEqual(result.families[0].children,[child.id]);
  assert.deepEqual(result.links,[[parent.id,child.id,1]]);
});

test('shared people retain complementary information and all distinct citations', () => {
  const entries = ['A','B'].map(source=>ged(`0 @one@ INDI
1 NAME First /Last/
${known}
1 BIRT
2 DATE 1900
2 PLAC City
2 SOUR @S1@
1 NOTE Common
2 SOUR @S1@
1 NOTE Only ${source}
0 @S1@ SOUR
1 TITL Source ${source}`));
  const result = tree(entries);
  const [p] = result.people;
  assert.equal(result.people.length,1);
  assert.equal(result.archive.events.length,2);
  assert.deepEqual(result.archive.events[1].refs,['Source A','Source B']);
  assert.deepEqual(p.notes.map(n=>n.text),['Common','Only A','Only B']);
  assert.deepEqual(p.notes[0].refs,['Source A','Source B']);
  assert.equal(result.links.length,0);
});

test('a known couple and wedding date can join family records without conflating a remarriage', () => {
  const family = (child,year) => ged(`0 @A@ INDI
1 NAME Ada
1 UID first
1 FAMS @F@
0 @B@ INDI
1 NAME Bea
1 UID second
1 FAMS @F@
0 @C@ INDI
1 NAME ${child}
1 FAMC @F@
0 @F@ FAM
1 HUSB @A@
1 WIFE @B@
1 MARR
2 DATE ${year}
1 CHIL @C@`);
  const result = tree([family('First',1960),family('Second',1960),family('Third',1980)]);
  assert.deepEqual(result.matched,{people:2,families:1});
  assert.equal(result.people.length,5);
  assert.equal(result.families.length,2);
  assert.deepEqual(result.families.map(f=>f.children.length),[2,1]);
  for (const child of result.people.slice(2)) {
    assert.equal(child.father,result.people[0].id);
    assert.equal(child.mother,result.people[1].id);
  }
  // One shared parent alone cannot establish a shared union.
  const uncertain = tree([file('A','first',known),file('A','second',known)]);
  assert.equal(uncertain.people.length,3);
  assert.equal(uncertain.families.length,2);
});

test('privacy is decided across every copy before exporting translations or relationships', () => {
  const deceased = file('Private','private note',known+'\n1 DEAT Y');
  const visible = person('Public','1 DEAT Y');
  for (const restriction of ['','1 DEAT Y\n1 RESN PRIVACY','1 NO DEAT','1 DEAT N']) {
    const hidden = person('Alternate',known+'\n'+restriction);
    for (const inputs of [[deceased,hidden,visible],[visible,hidden,deceased]]) {
      const result = readGedcom(inputs,{strict:true,filtered:true});
      assert.equal(result.matched,undefined);
      assert.deepEqual(result.people.map(p=>p.name),['Public']);
      assert.doesNotMatch(JSON.stringify(result),/Private|Alternate|private note|media\/|https:|example.org|records|EXID/);
      assert.deepEqual(result.links,[]);
    }
  }
});

function importer() {
  const source = fs.readFileSync(path.join(__dirname,'../scripts/open.js'),'utf8');
  const context = vm.createContext({readGedcom, decodeAnsel, declaresAnsel, TextDecoder, URL:{createObjectURL:f=>'blob:'+f.webkitRelativePath}});
  vm.runInContext(source.slice(0,source.lastIndexOf('startImporter();')),context);
  return context;
}
const input = (where, text, type='') => ({
  name:where.split('/').at(-1), webkitRelativePath:where, type, arrayBuffer:async()=>Buffer.from(text)
});

test('folder and flat multi-file selection resolve media per input and fail clearly on invalid files', async () => {
  const api = importer();
  const files = ['a','b'].flatMap(k=>[
    input('folder/'+k+'/tree.ged',''+file(k,k)),
    input('folder/'+k+'/media/portrait.png','image','image/png')
  ]);
  const result = await api.openGedcomFiles(files,false);
  assert.equal(result.people.length,4);
  assert.deepEqual(Array.from(result.photos.values(),p=>p.url),
    ['blob:folder/a/media/portrait.png','blob:folder/b/media/portrait.png']);
  const flat = files.map(f=>({...f,webkitRelativePath:''}));
  assert.equal((await api.openGedcomFiles(flat,false)).photos.size,0);
  const lookup = api.selectedMedia(files,[files[0],files[2]]);
  assert.equal(lookup('https://example.org/media/portrait.png',0),null);
  assert.equal(lookup('../b/media/portrait.png',0),null);
  await assert.rejects(api.openGedcomFiles([files[1]],false),/at least one/);
  await assert.rejects(api.openGedcomFiles([...files,input('broken.gedcom','bad')],false),
    e=>e.filename==='broken.gedcom' && /Line 1/.test(e.message));
  await assert.rejects(api.openGedcomFiles([...files,input('invalid.GED',[255])],false),
    e=>e.filename==='invalid.GED' && /UTF-8/.test(e.message));
});

test('selected ANSEL and UTF-16 files open', async () => {
  const api = importer();
  const text = label => person('Zoë /Müller/').replace('0 HEAD','0 HEAD\n1 CHAR '+label);
  const wide = Buffer.from('\ufeff'+text('UNICODE'),'utf16le');
  const files = {
    ansel:Buffer.from(text('ANSEL').replace('ë','\xe8e').replace('ü','\xe8u'),'latin1'),
    little:wide, big:Buffer.from(wide).swap16()
  };
  for (const [name,data] of Object.entries(files)) {
    const result = await api.openGedcomFiles([input(name+'.ged',data)],false,null,false,{},() => {
      assert.equal(name,'ansel');
      return 'ansel';
    });
    assert.equal(result.people[0].name,'Zoë Müller',name);
  }
});

test('review ambiguous spellings per file before matching, and suppress private previews', async () => {
  const api = importer();
  const data = person('Anna /Muñoz/').replace('0 HEAD','\r\n  0 HEAD\n1 CHAR ANSEL');
  assert.equal(api.encodingExamples(data.replace('1 NAME Anna /Muñoz/', '1 NAME Anna /Muñoz/\n2 _GENEALIB_SEARCH_ONLY Y')),'');
  const windows = input('old.ged',Buffer.from(data,'latin1'));
  const files = [input('new.ged',person('Jo')),windows];
  const source = {};
  const result = await api.openGedcomFiles(files,false,null,false,source,(filename,choices) => {
    assert.equal(filename,'old.ged');
    assert.deepEqual(Array.from(choices,c => [c.encoding,c.example]),
      [['ansel','Anna Muǫz'],['windows-1252','Anna Muñoz']]);
    return 'windows-1252';
  });
  assert.equal(result.people[1].name,'Anna Muñoz');
  assert.deepEqual([...source.encoding],['auto','windows-1252']);
  for (const [filtered,anonymize] of [[false,false],[true,false],[false,true]]) {
    assert.equal(await api.openGedcomFiles(files,filtered,assert.fail,anonymize,{},(_,choices) => {
      if (filtered || anonymize) assert.ok(choices.every(c => !c.example));
      return null;
    }),null);
  }
  const hidden = input('current.ged',person('Jordan /Vale/','1 NAME Anna /Muñoz/\n2 _GENEALIB_SEARCH_ONLY Y'));
  for (const order of [[hidden,windows],[windows,hidden]]) {
    assert.equal(await api.openGedcomFiles(order,false,assert.fail,false,{},(_,choices) => {
      assert.ok(choices.every(c => !c.example));
      return null;
    }),null);
  }
});

test('encoding choices exclude invalid readings and respect ASCII and Unicode signatures', async () => {
  const api = importer();
  const file = (name,encoding) => input('tree.ged',Buffer.from(
    person(name).replace('0 HEAD','0 HEAD\n1 CHAR ANSEL'),encoding));
  const load = (file,choose) => api.openGedcomFiles([file],false,null,false,{},choose);
  const auto = [file('Jo'),input('utf8.ged',Buffer.concat([Buffer.from('\ufeff'),await file('Muñoz').arrayBuffer()]))];
  for (const entry of auto) assert.equal((await load(entry,assert.fail)).people.length,1);
  const windows = await load(file('José','latin1'),(_,choices) => {
    assert.deepEqual(Array.from(choices,c => c.encoding),['windows-1252']);
    return 'windows-1252';
  });
  assert.equal(windows.people[0].name,'José');
  const unicode = await load(file('Muñoz'),(_,choices) => {
    assert.ok(choices.some(c => c.encoding === 'utf-8' && c.example === 'Muñoz'));
    return 'utf-8';
  });
  assert.equal(unicode.people[0].name,'Muñoz');
  await assert.rejects(load(file('Jo\x81','latin1'),assert.fail),/UTF-8/);
  const damaged = Buffer.concat([Buffer.from('\ufeff'),await file('José','latin1').arrayBuffer()]);
  await assert.rejects(load(input('damaged.ged',damaged),assert.fail),/UTF-8/);
});

test('matching events keep each nested note’s citations in either file order', () => {
  const exportFor = label => person('Ada', [
    '1 UID person','1 BIRT','2 DATE 1900','2 NOTE Register','3 SOUR @S@',
    '2 NOTE Other note','3 SOUR @T@','0 @S@ SOUR','1 TITL Register '+label,
    '0 @T@ SOUR','1 TITL Other '+label
  ].join('\n'));
  const a = exportFor('A'), b = exportFor('B');
  for (const order of [[a,b],[b,a]]) {
    const merged = tree(order);
    assert.equal(merged.archive.events.filter(event=>event.tag === 'BIRT').length,1);
    const notes = merged.people[0].notes;
    assert.equal(notes.length,2);
    assert.deepEqual(notes[0].refs.sort(),['Register A','Register B']);
    assert.deepEqual(notes[1].refs.sort(),['Other A','Other B']);
  }
});

test('primary translations can be joined by a third export in any order without absorbing aliases', () => {
  const entry = (lang,name,other='') => ged('1 LANG '+lang+'\n0 @P@ INDI\n1 UID shared\n1 DEAT Y\n1 NAME '+name+other);
  const a = entry('en','John','\n1 NAME Johnny');
  const b = entry('es','Juan','\n2 TRAN Иван\n3 LANG ru');
  const c = entry('es','Juan','\n2 TRAN John\n3 LANG en');
  for (const order of [[a,b,c],[a,c,b],[b,a,c],[b,c,a],[c,a,b],[c,b,a]]) {
    const merged = tree(order);
    assert.deepEqual(merged.archive.events.filter(e=>e.alias).map(e=>e.value),['Johnny']);
    for (const [lang,expected] of [['en','John'],['es','Juan'],['ru','Иван']]) {
      formatGedcomFacts(merged,undefined,lang);
      assert.equal(merged.people[0].name,expected);
    }
    const filtered = readGedcom(order,{strict:true,filtered:true,language:'ru'});
    assert.equal(filtered.people[0].name,'Иван');
    assert.doesNotMatch(JSON.stringify(filtered),/Johnny/);
  }
});

test('merged sex values ignore unknowns and keep conflicting records neutral', () => {
  const entry = sex => person('Sam','1 UID shared\n1 SEX '+sex);
  for (const [values,expected] of [[['U','M'],'M'],[['F','U'],'F'],[['U','X'],'X'],
      [['U','U'],'U'],[['M','F'],'U'],[['M','F','M'],'U'],[['M','X'],'U']]) {
    const inputs = values.map(entry);
    for (const order of [inputs,inputs.slice().reverse()]) assert.equal(tree(order).people[0].sex,expected);
  }
});

test('merged searches respect a hidden previous name in either file order', () => {
  const current = person('Jordan /Vale/','1 UID shared\n1 DEAT Y\n1 NAME Former /Vale/\n2 _GENEALIB_SEARCH_ONLY Y');
  const old = person('Former /Vale/','1 UID shared\n1 DEAT Y');
  for (const order of [[current,old],[old,current]]) {
    const model = tree(order);
    const [p] = model.people;
    assert.equal(p.name,'Jordan Vale');
    assert.deepEqual(p.searchNames,['Former Vale']);
    delete p.searchNames;
    assert.doesNotMatch(JSON.stringify(model),/Former/);
    assert.doesNotMatch(JSON.stringify(readGedcom(order,{anonymize:true})),/Former/);
  }
});

test('two co-parents in separate files stay connected without a partnership or inferred DNA', () => {
  const part = (name,slot,extra='') => ged('0 @A@ INDI\n1 NAME '+name+'\n1 SEX F\n1 FAMS @F@\n'+
    '0 @C@ INDI\n1 NAME Jo\n1 UID shared\n1 FAMC @F@\n'+extra+
    '0 @F@ FAM\n1 '+slot+' @A@\n1 CHIL @C@');
  for (const explicit of [true,false]) {
    const a = part('A','HUSB',explicit?'1 _GENEALIB_PARENT @A@\n2 ROLE EGG\n':'');
    const b = part('B','WIFE');
    for (const order of [[a,b],[b,a]]) {
      const model = tree(order);
      const id = name => model.people.find(p=>p.name===name).id;
      const child = model.people.find(p=>p.name==='Jo');
      assert.equal(child.father,undefined);
      assert.equal(child.mother,explicit ? id('A') : undefined);
      assert.equal(model.relations.unions.length,0);
      assert.equal(model.relations.parents.length,explicit?1:2);
    }
  }
});

test('identical inline paths resolve in every contributing directory, including event attachments', async () => {
  const api = importer();
  const make = (folder,body) => input('folder/'+folder+'/tree.ged',person('Ada','1 UID shared\n'+body));
  const photo = folder => input('folder/'+folder+'/photos/a.jpg','img','image/jpeg');
  for (const body of ['1 OBJE\n2 FILE photos/a.jpg','1 BIRT\n2 OBJE\n3 FILE photos/a.jpg']) {
    const a = make('a',body), b = make('b',body);
    for (const order of [[a,b],[b,a]]) {
      const single = await api.openGedcomFiles([...order,photo('b')],false);
      assert.equal(single.people[0].media.length,1);
      assert.equal(single.people[0].media[0].url,'blob:folder/b/photos/a.jpg');
      assert.equal(single.people[0].media[0].fileIndex,order.indexOf(b));
      const missing = await api.openGedcomFiles(order,false);
      assert.equal(missing.photos.size,0);
      assert.equal(missing.people[0].media.length,1);
      const flat = [...order,photo('a')].map(f=>({...f,webkitRelativePath:''}));
      assert.equal((await api.openGedcomFiles(flat,false)).photos.size,1);
      const both = await api.openGedcomFiles([...order,photo('a'),photo('b')],false);
      assert.deepEqual(Array.from(both.photos.values(),item=>item.url).sort(),
        ['blob:folder/a/photos/a.jpg','blob:folder/b/photos/a.jpg']);
    }
  }
});

test('folder paths accept canonically equivalent accents and reject ambiguous matches', () => {
  const api = importer();
  const tree = input('Données/test.ged','');
  const photo = input('Données/média/été.jpg'.normalize('NFD'),'','image/jpeg');
  const second = input(photo.webkitRelativePath.normalize('NFC'),'','image/jpeg');
  assert.equal(api.selectedMedia([tree,photo],[tree])('média/été.jpg'),photo);
  assert.equal(api.selectedMedia([tree,photo,second],[tree])('média/été.jpg'),null);
});

test('a citation selects its sheet, retains the collection notes and keeps scans out of portraits', async () => {
  const api = importer();
  const source = ged(`0 @I@ INDI
1 NAME Ada
1 DEAT Y
1 BIRT
2 SOUR @S@
3 OBJE @A@
1 RESI
2 SOUR @S@
3 OBJE @A@
1 OBJE @B@
2 _PROFILE_ONLY Y
2 CROP
3 LEFT 10
3 TOP 20
3 HEIGHT 60
3 WIDTH 40
0 @A@ OBJE
1 FILE a.jpg
0 @B@ OBJE
1 _GENEALIB_ROLE DOCUMENT
1 FILE b.jpg
0 @S@ SOUR
1 TITL Register
1 OBJE @A@
1 OBJE @B@
0 @G@ _COLLECTION
1 TITL Research
1 NOTE Compare both sheets.
2 SOUR @S@
3 OBJE @B@`);
  const files = [input('tree.ged',source),input('a.jpg','','image/jpeg'),input('b.jpg','','image/jpeg')];
  const opened = await api.openGedcomFiles(files,false);
  const [person] = opened.people;
  assert.equal(person.media.length,2);
  const [face,sheet] = person.media;
  assert.equal(face.profileOnly,true);
  assert.equal(face.role,undefined);
  assert.equal(sheet.path,'a.jpg');
  assert.equal(sheet.role,'document');
  const [note] = opened.collections[0].notes;
  assert.equal(note.text,'Compare both sheets.');
  assert.equal(note.media[0].url,'blob:b.jpg');
  assert.equal((await api.openGedcomFiles(files,true)).collections.length,0);
  const cards = fs.readFileSync(path.join(__dirname,'../scripts/cards.js'),'utf8');
  const {cardImages,uniqueFigures,hasBiography} = vm.runInNewContext(cards+'\n;({cardImages,uniqueFigures,hasBiography})');
  assert.deepEqual(Array.from(cardImages(person,true,false),m=>m.path),['b.jpg']);
  assert.equal(hasBiography({notes:[],media:[face]}),false);
  assert.equal([sheet,{...sheet},face,{...face,title:'Second'},{...face,crop:[0,0,1,1]}].filter(uniqueFigures()).length,4);
});

test('archive originals are download-only, with their PDF alongside and no HTML preview', async () => {
  const api = importer();
  const source = ged(`0 @I@ INDI
1 NAME Ada
1 OBJE @O@
0 @O@ OBJE
1 FILE book.docx
1 FILE book.pdf
1 FILE book.html`);
  const doc = input('book.docx','book','');
  doc.slice = (start,end,type) => {
    assert.equal(type,'application/octet-stream');
    return {webkitRelativePath:'download'};
  };
  const opened = await api.openGedcomFiles([input('tree.ged',source),doc,
    input('book.pdf','pdf','application/pdf'),input('book.html','html','text/html')],false);
  const [original,pdf,html] = opened.people[0].media;
  assert.equal(original.downloadOnly,'docx');
  assert.equal(original.url,'blob:download');
  assert.equal(pdf.pdf,true);
  assert.equal(html.url,undefined);
  assert.equal(opened.photos.size,0);
});

test('reference sheets stay at their source until a citation selects them', () => {
  const result = tree([ged(`0 @I@ INDI
1 NAME Ada
1 BIRT
2 SOUR @S@
1 NOTE Residence
2 SOUR @S@
3 OBJE @A@
0 @A@ OBJE
1 FILE sheet.jpg
0 @B@ OBJE
1 FILE index.jpg
0 @S@ SOUR
1 TITL Register
1 OBJE @A@
2 _GENEALIB_ROLE REFERENCE
1 OBJE @B@`)]);
  assert.deepEqual(result.people[0].media.map(m=>m.path),['index.jpg']);
  assert.deepEqual(result.people[0].notes[0].media.map(m=>m.path),['sheet.jpg']);
});

test('biographies prefer the cited passage, then the event, then other attachments in any folder', async () => {
  const api = importer();
  api.ui = text => text;
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../scripts/cards.js'),'utf8'),api);
  const source = ged(`0 @P@ INDI
1 NAME Test
1 OBJE @A@
1 OBJE @B@
1 OBJE @C@
1 OBJE @D@
2 _PROFILE_ONLY Y
1 BIRT
2 DATE 1881
2 SOUR @S@
3 OBJE @A@
3 OBJE @B@
1 EDUC Medical school
2 OBJE
3 FILE class.jpg
1 NOTE Graduation
2 SOUR @S@
3 OBJE @A@
1 DEAT Y
2 SOUR @S@
3 OBJE @B@
0 @S@ SOUR
1 TITL Register
0 @A@ OBJE
1 FILE scans/a.jpg
1 _GENEALIB_ROLE DOCUMENT
0 @B@ OBJE
1 FILE scans/b.jpg
1 _GENEALIB_ROLE DOCUMENT
0 @C@ OBJE
1 FILE loose.jpg
1 _GENEALIB_ROLE DOCUMENT
0 @D@ OBJE
1 FILE head.jpg`);
  const files = [input('folder/test.ged',source),...['scans/a','scans/b','loose','class','head']
    .map(x => input('folder/'+x+'.jpg','image','image/jpeg'))];
  const tree = await api.openGedcomFiles(files,false);
  const person = tree.people[0];
  const profile = api.biography(person,tree.archive.events);
  assert.deepEqual(Array.from(profile.notes,n=>[n.text,Array.from(n.media,m=>m.path)]),[
    ['Graduation',['scans/a.jpg']],['✳ 1881',['scans/b.jpg']],
    ['Education Medical school',['class.jpg']],['Other documents',['loose.jpg']]]);
  assert.deepEqual(Array.from(profile.notes[1].refs),['Register']);
  assert.equal(profile.portraits.length,0);
  assert.deepEqual(Array.from(api.cardImages(person,true,true),m=>m.path),['head.jpg']);
  assert.equal(person.notes.length,1);
  const filtered = await api.openGedcomFiles(files,true);
  assert.equal(api.hasBiography(filtered.people[0]),false);
});

test('card summaries preserve separate sources, dated residences and the full family account', () => {
  const api = vm.createContext({ui:text=>text});
  for (const file of ['gedcom','tree_search','cards']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../scripts/'+file+'.js'),'utf8'),api);
  }
  const data = tree(ged(`0 @A@ INDI
1 NAME Robin
1 OCCU Baker
2 DATE 1925
2 SOUR @S1@
1 OCCU Baker
2 DATE 1925
2 SOUR @S2@
1 OCCU Clerk
2 DATE 1940
1 RESI
2 PLAC Old Town
2 ADDR High Street, 5
1 RESI
2 PLAC Old Town
2 ADDR High Street, 5 (renumbered in 1945)
1 RESI
2 PLAC New Town
2 ADDR High Street, 5
2 DATE 1950
1 FAMS @F@
0 @B@ INDI
1 NAME Sky
1 FAMS @F@
0 @F@ FAM
1 HUSB @A@
1 WIFE @B@
1 MARR
2 DATE 1920
1 RESI
2 PLAC Old Town
2 ADDR Grove Lane, 1
0 @S1@ SOUR
1 TITL Guild list
0 @S2@ SOUR
1 TITL Census`));
  const indexes = new Map();
  formatGedcomFacts(data,undefined,'',indexes);
  const original = JSON.stringify(data);
  function profile(record) {
    const events = data.archive.events.filter(e => e.owner === record.id);
    const summary = api.detailedCardSummary(record,events,indexes);
    return api.biography(record,events,summary);
  }
  const robin = profile(data.people[0]), family = profile(data.families[0]);
  assert.deepEqual([...robin.summary.facts],['Occupation – Baker, Clerk',
    '1950 High Street, 5, New Town','High Street, Old Town']);
  assert.ok(robin.notes.some(n => n.evidence && n.text.includes('High Street, 5')));
  const entries = robin.notes.filter(note => note.text === 'Occupation Baker, 1925');
  assert.equal(entries.length,1);
  assert.deepEqual([...entries[0].refs],['Guild list','Census']);
  assert.ok(robin.notes.some(note => note.text.includes('renumbered in 1945')));
  assert.deepEqual([...family.summary.facts],['Marriage 1920']);
  assert.equal(family.notes[0].text,'Residence Old Town, Grove Lane, 1');
  assert.deepEqual([...api.profileFacts(data.families[0],family)],['Marriage 1920']);
  assert.equal(JSON.stringify(data),original);
});

test('residence summaries list distinct recorded years for a street even when house numbers change', () => {
  const api = vm.createContext({ui:text=>text});
  for (const file of ['gedcom','tree_search','cards']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../scripts/'+file+'.js'),'utf8'),api);
  }
  const visits = [['31 DEC 1972',43],['1969',33],['31 DEC 1965',33],['3 MAR 1969',33]];
  const data = tree(ged(`0 @A@ INDI
1 NAME Robin
${visits.map(([date,number]) => `1 RESI
2 DATE ${date}
2 PLAC Haven
2 ADDR Orchard, ${number}`).join('\n')}`));
  const indexes = new Map(), places = new Map();
  formatGedcomFacts(data,undefined,'',indexes,places);
  const summary = api.detailedCardSummary(data.people[0],data.archive.events,indexes,places);
  assert.deepEqual([...summary.facts],['Orchard, Haven (1965, 1969, 1972)']);
  assert.deepEqual([...summary.places],['Residence – Haven (1965, 1969, 1972)']);
  assert.deepEqual([...summary.highlights],[...summary.facts]);
  assert.equal(summary.details.size,visits.length);
});

test('condense observations, keep dated offices, named houses, returns and different trades', () => {
  const api = vm.createContext({ui:text=>text});
  for (const file of ['gedcom','tree_search','cards']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../scripts/'+file+'.js'),'utf8'),api);
  }
  const data = tree(ged(`0 @A@ INDI
1 NAME Robin /North Hill/
1 NAME Robin
1 NAME Robin /North/
1 BIRT
2 DATE 1910
2 PLAC Haven
2 ADDR The Mill
1 EVEN
2 TYPE Military service
2 PLAC Overseas
1 RESI
2 DATE 1950
2 PLAC Haven
2 ADDR Market, 9
1 RESI
2 DATE 1932
2 PLAC Haven
2 ADDR Orchard, 7
1 RESI
2 DATE 1933
2 PLAC Haven
2 ADDR Orchard, 15
1 RESI
2 DATE 1940
2 PLAC Riverside
1 OCCU Weaver
2 DATE 1932
1 OCCU Weaver
2 DATE 1933
1 OCCU Baker
1 OCCU Mayor
2 TYPE Office
2 DATE FROM 1948 TO 1952
2 PLAC Haven
1 NOTE Ran a bakery with a cousin.
1 NOTE Census of 1932. Transcription: «A»
1 NOTE Census of 1933. Transcription: «B»
0 @B@ INDI
1 NAME Sky
1 RESI
2 DATE FROM 2020
2 PLAC Lakeside`));
  const indexes = new Map(), places = new Map();
  formatGedcomFacts(data,undefined,'',indexes,places);
  const original = JSON.stringify(data);
  const profile = record => {
    const events = data.archive.events.filter(e => e.owner === record.id);
    return api.biography(record,events,api.detailedCardSummary(record,events,indexes,places));
  };
  const robin = profile(data.people[0]);
  assert.deepEqual([...robin.summary.facts],['✳ 1910, Haven, The Mill','Military service – Overseas',
    'Orchard, Haven (1932, 1933)','1940 Riverside','1950 Market, 9, Haven','Occupation – Weaver, Baker',
    'Mayor – Haven – 1948–1952']);
  assert.deepEqual([...robin.summary.places],['✳ 1910, Haven','Haven (1932, 1933)','1940 Riverside','1950 Haven']);
  assert.deepEqual([...robin.notes].filter(n => !n.evidence).map(n => n.text),['Ran a bakery with a cousin.']);
  for (const label of ['Robin North','Transcription: «B»','Weaver, 1932','Orchard, 15']) {
    assert.ok(robin.notes.some(n => n.evidence && n.text.includes(label)));
  }
  assert.deepEqual([...profile(data.people[1]).summary.facts],['2020- Lakeside']);
  assert.equal(JSON.stringify(data),original);
});


test('header slots stay independent of additional photos and downloadable documents', () => {
  const {biography} = vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../scripts/cards.js'),'utf8')+
    '\n;({biography})',{ui:text=>text});
  const pictures = ['a','b','c','d','d'].map(url=>({url}));
  const profile = biography({notes:[],media:[...pictures,{url:'shield',role:'arms'},
    {url:'book',pdf:true},{url:'original',downloadOnly:'docx'},{url:'private',profileOnly:true}]});
  assert.deepEqual(Array.from(profile.portraits,i=>i.url),['a','b','c','shield']);
  assert.deepEqual(Array.from(profile.notes,n=>[n.text,Array.from(n.media,i=>i.url)]),
    [['Photographs',['d']],['Other documents',['book','original']]]);
});

test('citation images stay on their own biography, marriage or family note', async () => {
  const api = importer();
  const source = ged(`0 @P@ INDI
1 NAME Ada
1 DEAT Y
1 FAMS @F@
1 NOTE An entry in the register.
2 SOUR @S@
3 OBJE @A@
3 OBJE @B@
0 @F@ FAM
1 WIFE @P@
1 MARR
2 SOUR @S@
3 OBJE @B@
2 NOTE The witnesses.
3 SOUR @S@
4 OBJE @A@
0 @A@ OBJE
1 FILE a.jpg
0 @B@ OBJE
1 FILE b.jpg
0 @S@ SOUR
1 TITL Register`);
  const files = [input('folder/test.ged',source),input('folder/a.jpg','a','image/jpeg'),input('folder/b.jpg','b','image/jpeg')];
  const opened = await api.openGedcomFiles(files,false);
  const [person] = opened.people, [family] = opened.families;
  assert.equal(person.media.length,0);
  assert.deepEqual(Array.from(person.notes[0].media,m=>m.url),['blob:folder/a.jpg','blob:folder/b.jpg']);
  assert.equal(family.media[0].url,'blob:folder/b.jpg');
  assert.equal(family.notes[0].media[0].url,'blob:folder/a.jpg');
  for (const anonymize of [true,false]) {
    const filtered = await api.openGedcomFiles(files,true,null,anonymize);
    assert.doesNotMatch(JSON.stringify(filtered),/Register|a\.jpg|b\.jpg|witnesses/);
  }
});

test('a shared media record keeps complementary file titles, captions and sources', async () => {
  const api = importer();
  const make = (dir,details) => input('folder/'+dir+'/tree.ged',person('Ada',
    '1 UID shared\n1 OBJE @O@\n0 @O@ OBJE\n1 UID photo\n1 FILE a.jpg\n'+details+
    '1 SOUR @S@\n0 @S@ SOUR\n1 TITL Source '+dir));
  const a = make('a',''), b = make('b','2 TITL Portrait\n1 NOTE Original print\n');
  for (const order of [[a,b],[b,a]]) {
    const merged = await api.openGedcomFiles([...order,input('folder/a/a.jpg','img','image/jpeg')],false);
    assert.equal(merged.people[0].media.length,1);
    const [item] = merged.people[0].media;
    assert.equal(item.url,'blob:folder/a/a.jpg');
    assert.equal(item.title,'Portrait');
    assert.equal(item.caption,'Original print');
    assert.deepEqual(item.refs.sort(),['Source a','Source b']);
  }
});

test('graphic cards default to a direct portrait and keep document choices in draft order', () => {
  const source = fs.readFileSync(path.join(__dirname,'../scripts/share_image.js'),'utf8');
  const pick = vm.runInNewContext(source+'\n;graphicPortraitIndex');
  const scan = {role:'document'}, shield = {role:'arms'}, note = {}, portrait = {crop:[1,2,3,4]};
  const choices = [scan,shield,portrait,note];
  assert.equal(pick(choices,[scan,shield,portrait]),'2');
  assert.equal(pick(choices,[scan,shield]),'');
  assert.equal(pick([scan],[scan]),'');
  assert.equal(pick([note,portrait],[portrait]),'1');
  assert.equal(pick([portrait,scan],[portrait,scan]),'0');
  assert.equal(pick([],[]),'');
  assert.deepEqual(choices,[scan,shield,portrait,note]);
});
