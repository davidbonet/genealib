'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {readGedcom} = require('../scripts/gedcom.js');

const api = vm.createContext({});
for (const name of ['kinship_es_ca','kinship_ru','kinship_el','tree_kinship','tree_records']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../scripts/'+name+'.js'),'utf8'),api);
}

function fixture(child, family = '', options = {}) {
  const tree = readGedcom(`0 HEAD
1 GEDC
2 VERS 7.0
0 @P@ INDI
1 NAME Parent
1 FAMS @F@
0 @Q@ INDI
1 NAME Partner
1 FAMS @F@
0 @C@ INDI
1 NAME Child
1 FAMC @F@
${child}
0 @F@ FAM
1 HUSB @P@
1 WIFE @Q@
1 CHIL @C@
${family}1 MARR
2 OBJE @M@
0 @M@ OBJE
1 FILE marriage.jpg
0 @S@ SOUR
1 TITL Register
1 OBJE @R@
0 @R@ OBJE
1 FILE record.jpg
0 TRLR`,options);
  let photo = 0;
  for (const owner of [...tree.people,...tree.families]) {
    for (const item of owner.media) Object.assign(item,{id:'photo-'+photo++,url:item.path});
  }
  const diagram = {graph:api.treeKinshipGraph(tree),...api.diagramFamilies(tree)};
  const [a,b,c] = tree.people.map(p=>p.id);
  function markers(parents = [a,b]) {
    const graph = {people:new Set([c,...parents]),edges:parents.map(id=>[id,c,1])};
    return api.visibleTreeRecords(api.treeRecordIndex(tree),graph,diagram,'thumbnails');
  }
  return {tree,markers,a,b,c};
}

test('a citation can supply a child image only on a visible, supported parent link', () => {
  for (const tag of ['BIRT','CHR','BAPM']) {
    const {markers,a,c} = fixture('1 '+tag+'\n2 SOUR @S@');
    assert.equal(markers().child.get(c)[0].event.tag,tag);
    assert.equal(markers([a]).child.size,1);
    assert.equal(markers([]).child.size,0);
    assert.equal(markers().family.size,0);
  }
  for (const detail of ['2 STAT CHALLENGED','2 PEDI ADOPTED','2 PEDI FOSTER']) {
    assert.equal(fixture(detail+'\n1 BIRT\n2 OBJE @R@').markers().child.size,0);
  }
});

test('adoption images follow the recorded adopter, never the other partner', () => {
  const {markers,a,b} = fixture('1 ADOP\n2 FAMC @F@\n3 ADOP HUSB\n2 OBJE @R@');
  assert.equal(markers([a]).child.size,1);
  assert.equal(markers([b]).child.size,0);
  assert.equal(markers().child.size,0);
});

test('a shared register appears once and leaves the child citation and marriage image intact', () => {
  for (const family of ['1 OBJE @R@\n2 _GENEALIB_ROLE DOCUMENT\n','1 CENS\n2 OBJE @R@\n',
    '1 EVEN\n2 SOUR @S@\n']) {
    const {tree,markers,a} = fixture('1 BIRT\n2 SOUR @S@',family);
    const result = markers();
    assert.equal(result.child.size,0);
    assert.equal(result.family.size,1);
    assert.equal([...result.placed].some(item=>item.path === 'marriage.jpg'),false);
    assert.equal(tree.people[2].media.length,1);
    assert.equal(markers([a]).family.size,0);
    assert.equal(markers([a]).child.size,1);
  }
});

test('a direct event link wins when someone else cites the same scan first', () => {
  const {markers,tree,c} = fixture('1 CHR\n2 OBJE @R@');
  const parent = tree.people[0];
  const index = tree.archive.events.filter(event => event.owner === parent.id).length;
  tree.archive.events.push({tag:'DEAT',owner:parent.id});
  parent.media.push({id:'extra',eventIndex:index,url:'record.jpg',cited:true});
  assert.equal(markers().child.get(c)[0].event.tag,'CHR');
  assert.equal(markers().death.size,0);
});

test('unavailable files, portraits and private editions have no record markers', () => {
  const {tree,markers} = fixture('1 BIRT\n2 OBJE @R@');
  const item = tree.people[2].media[0];
  for (const change of [{url:''},{pdf:true},{downloadOnly:'docx'},{crop:[0,0,1,1]},
    {role:'arms'},{profileOnly:true}]) {
    tree.people[2].media[0] = {...item,...change};
    assert.equal(markers().child.size,0);
  }
  const privateTree = fixture('1 BIRT\n2 OBJE @R@','',{anonymize:true,filtered:true}).tree;
  assert.equal(api.treeRecordIndex(privateTree).size,0);
});

test('parentage documents retain their label without creating or borrowing a birth', () => {
  const deed = '1 OBJE @R@\n2 _GENEALIB_ROLE DOCUMENT\n2 _GENEALIB_BRANCH Deed 1894';
  const {tree,markers,c} = fixture(deed);
  const entry = markers().child.get(c)[0];
  assert.equal(entry.item.branchLabel,'Deed 1894');
  assert.equal(entry.event,undefined);
  assert.equal(tree.archive.events.some(e=>e.owner === c && e.tag === 'BIRT'),false);
  tree.archive.events = [];
  assert.equal(markers().child.get(c)[0].item.branchLabel,'Deed 1894');
  const cited = fixture(deed+'\n1 BIRT\n2 DATE 1860\n2 SOUR @S@');
  assert.equal(cited.markers().child.get(cited.c)[0].event,undefined);
  assert.equal(cited.tree.people[2].media[0].cited,undefined);
  for (const detail of ['2 STAT CHALLENGED','2 STAT DISPROVEN','2 PEDI ADOPTED','2 PEDI FOSTER']) {
    assert.equal(fixture(detail+'\n'+deed).markers().child.size,0);
  }
  assert.equal(fixture('1 OBJE @R@\n2 _GENEALIB_BRANCH Ignore').markers().child.size,0);
  assert.equal(fixture(deed+'\n2 _PROFILE_ONLY Y').markers().child.size,0);
  assert.equal(fixture(deed,'',{filtered:true,anonymize:true}).markers().child.size,0);
});

test('a direct child event wins over a supporting label for the same scan in either order', () => {
  const deed = '1 OBJE @R@\n2 _GENEALIB_ROLE DOCUMENT\n2 _GENEALIB_BRANCH Deed 1894';
  for (const tag of ['BIRT','BAPM','CHR']) {
    const event = '1 '+tag+'\n2 DATE 1860\n2 OBJE @R@';
    const {tree,markers,c} = fixture(deed+'\n'+event);
    for (const reverse of [false,true]) {
      if (reverse) tree.people[2].media.reverse();
      const entries = markers().child.get(c);
      assert.equal(entries.length,1);
      assert.equal(entries[0].event?.tag,tag);
      assert.equal(entries[0].event.rawDate,'1860');
      assert.equal(entries[0].item.branchLabel,undefined);
    }
    const family = fixture(deed+'\n'+event,deed+'\n').markers();
    assert.equal(family.child.size,0);
    assert.equal(family.family.size,1);
  }
});

test('family link order wins over the order of repeated child scans', () => {
  const doc = id => '1 OBJE @'+id+'@\n2 _GENEALIB_ROLE DOCUMENT\n2 _GENEALIB_BRANCH Deed 1894\n';
  const {markers,c,a} = fixture(doc('R').trim(),doc('M')+doc('R'));
  const displayed = markers();
  assert.equal(displayed.child.size,0);
  const entries = [...displayed.family.values()][0];
  assert.deepEqual(Array.from(entries,e=>e.item.path),['marriage.jpg','record.jpg']);
  assert.equal(markers([a]).child.get(c)[0].item.path,'record.jpg');
  const personal = fixture(doc('R')+'1 BAPM\n2 OBJE @M@');
  assert.equal(personal.markers().child.get(personal.c)[0].event.tag,'BAPM');
  assert.equal(fixture('2 STAT CHALLENGED',doc('R')).markers().family.size,0);
});
