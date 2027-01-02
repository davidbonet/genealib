'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const read = name => fs.readFileSync(path.join(__dirname, '../scripts', name), 'utf8');

function loadAlbumContext() {
  const ctx = vm.createContext({
    console, Map, Set, Uint8Array, TextDecoder, URL, URLSearchParams, Intl
  });
  for (const file of [
    'language_es', 'language_ca', 'language_ru', 'language_el', 'language',
    'gedcom', 'kinship_es_ca', 'kinship_ru', 'kinship_el', 'tree_kinship', 'cards', 'album'
  ]) {
    vm.runInContext(read(file + '.js'), ctx);
  }
  return ctx;
}

const ctx = loadAlbumContext();

function makeLazyItem(props, counter) {
  const item = {...props};
  Object.defineProperty(item, 'url', {
    configurable: true,
    enumerable: true,
    get() {
      counter.reads++;
      return 'blob:' + (props.mediaKey || props.path);
    }
  });
  return item;
}

test('hasAnyAlbumMedia and catalog collection never trigger lazy local url getters', () => {
  const counter = {reads: 0};
  const emptyModel = {people: [{id: 'p1', name: 'A', media: [{path: 'missing.jpg'}], notes: []}], families: [], collections: []};
  assert.equal(ctx.hasAnyAlbumMedia(emptyModel), false);

  const photo = makeLazyItem({mediaKey: 'file-1', path: 'photos/one.jpg', title: 'Portrait 1920', refs: []}, counter);
  const model = {
    people: [{id: 'p1', name: 'Ada', media: [photo], notes: []}],
    families: [],
    collections: [],
    archive: {events: []}
  };
  assert.equal(ctx.hasAnyAlbumMedia(model), true);
  const catalog = ctx.buildAlbumCatalog(model);
  const entries = ctx.collectAlbumEntries(catalog, {
    people: new Set(['p1']), families: new Set(), includeCollections: false
  }, {scope: 'person', peopleById: new Map([['p1', model.people[0]]])});
  assert.equal(entries.length, 1);
  assert.equal(counter.reads, 0, 'lazy url getter should not be called until render');
});

test('albumScopeMembers separates person, immediate family, direct line, branch, view and all', () => {
  const gedcom = `0 HEAD
1 GEDC
2 VERS 7.0
0 @GP1@ INDI
1 NAME Grand /Father/
1 SEX M
1 FAMS @FGP@
0 @GP2@ INDI
1 NAME Grand /Mother/
1 SEX F
1 FAMS @FGP@
0 @P1@ INDI
1 NAME Dad /Line/
1 SEX M
1 FAMC @FGP@
1 FAMS @FP@
0 @P2@ INDI
1 NAME Mom /Line/
1 SEX F
1 FAMS @FP@
0 @AUNT@ INDI
1 NAME Aunt /Line/
1 SEX F
1 FAMC @FGP@
1 FAMS @FA@
0 @COUSIN@ INDI
1 NAME Cousin /Line/
1 SEX M
1 FAMC @FA@
0 @ME@ INDI
1 NAME Self /Line/
1 SEX M
1 FAMC @FP@
1 FAMS @FM@
0 @SIB@ INDI
1 NAME Sibling /Line/
1 SEX F
1 FAMC @FP@
0 @SPOUSE@ INDI
1 NAME Partner /Other/
1 SEX F
1 FAMS @FM@
0 @KID@ INDI
1 NAME Child /Line/
1 SEX F
1 FAMC @FM@
0 @OUT@ INDI
1 NAME Unrelated /Person/
1 SEX M
0 @FGP@ FAM
1 HUSB @GP1@
1 WIFE @GP2@
1 CHIL @P1@
1 CHIL @AUNT@
0 @FP@ FAM
1 HUSB @P1@
1 WIFE @P2@
1 CHIL @ME@
1 CHIL @SIB@
0 @FA@ FAM
1 WIFE @AUNT@
1 CHIL @COUSIN@
0 @FM@ FAM
1 HUSB @ME@
1 WIFE @SPOUSE@
1 CHIL @KID@
0 TRLR
`;
  const tree = ctx.readGedcom(gedcom);
  ctx.formatGedcomFacts(tree);
  const byName = new Map(tree.people.map(p => [p.name, p.id]));
  const fullGraph = ctx.treeKinshipGraph(tree);
  const {families: familiesList} = ctx.diagramFamilies(tree);
  const allPersonIds = new Set(tree.people.map(p => p.id));
  const me = byName.get('Self Line');

  const scope = (mode, extra = {}) => ctx.albumScopeMembers(mode, me, {
    model: tree, fullGraph, familiesList, allPersonIds, ...extra
  });

  const personScope = scope('person');
  assert.deepEqual([...personScope.people], [me]);
  assert.equal(personScope.families.size, 1);

  const familyScope = scope('family');
  assert.deepEqual(
    [...familyScope.people].sort(),
    ['Dad Line', 'Mom Line', 'Self Line', 'Partner Other', 'Child Line'].map(n => byName.get(n)).sort()
  );
  assert.equal(familyScope.families.size, 2);

  const directScope = scope('direct');
  assert.ok(directScope.people.has(byName.get('Grand Father')));
  assert.ok(directScope.people.has(byName.get('Child Line')));
  assert.ok(!directScope.people.has(byName.get('Cousin Line')));
  assert.ok(!directScope.people.has(byName.get('Unrelated Person')));

  const branchScope = scope('branch');
  assert.ok(branchScope.people.has(byName.get('Cousin Line')));
  assert.ok(branchScope.people.has(byName.get('Sibling Line')));
  assert.ok(!branchScope.people.has(byName.get('Unrelated Person')));

  const viewScope = scope('view', {visiblePeople: new Set([me, byName.get('Unrelated Person')])});
  assert.equal(viewScope.people.size, 2);
  assert.equal(viewScope.includeCollections, false);

  const allScope = scope('all');
  assert.equal(allScope.people.size, tree.people.length);
  assert.equal(allScope.includeCollections, true);
});

test('collectAlbumEntries deduplicates group crops, ignores folder names, keeps image captions separate from research notes and sorts by GEDCOM dates', () => {
  const counter = {reads: 0};
  const groupCropA = makeLazyItem({
    mediaKey: 'file-group', path: 'documents/family.jpg',
    title: 'Face crop A', crop: [10, 10, 50, 50],
    caption: 'Summer reunion in the garden', refs: ['Family box']
  }, counter);
  const groupCropB = makeLazyItem({
    mediaKey: 'file-group', path: 'documents/family.jpg',
    title: 'Face crop B', crop: [80, 10, 50, 50],
    refs: ['Family box']
  }, counter);
  const groupFull = makeLazyItem({
    mediaKey: 'file-group', path: 'documents/family.jpg',
    title: 'Family reunion 2024', refs: ['Family box']
  }, counter);
  const heicCompanion = makeLazyItem({
    mediaKey: 'file-heic', path: 'documents/family.HEIC',
    title: 'Family reunion 2024', downloadOnly: 'heic', refs: []
  }, counter);
  const oldDocCrop = makeLazyItem({
    mediaKey: 'file-doc', path: 'misc/deed.jpg',
    title: 'Name snippet', profileOnly: true, crop: [0, 0, 40, 20], refs: []
  }, counter);
  const oldDocFull = makeLazyItem({
    mediaKey: 'file-doc', path: 'misc/deed.jpg',
    title: 'Property deed 1902', role: 'document', refs: ['County archive']
  }, counter);
  const pdfDoc = makeLazyItem({
    mediaKey: 'file-pdf', path: 'scans/census-1934.pdf',
    title: 'Census 1934', role: 'document', pdf: true, refs: []
  }, counter);
  const storyPhoto = makeLazyItem({
    mediaKey: 'file-story', path: 'random/harbor.png',
    title: 'Harbor postcard 1955', caption: '', refs: []
  }, counter);

  const model = {
    people: [
      {
        id: 'p1', name: 'Alice',
        media: [groupCropA, heicCompanion, oldDocCrop, oldDocFull, pdfDoc],
        notes: [
          {text: 'Internal research audit note mentioning 1810 check and file cleanup.', media: [groupFull]},
          {text: 'Postcard sent from the harbor before moving inland.', media: [storyPhoto]},
          {text: 'Second editorial note that should not pile onto the same postcard.', media: [storyPhoto]}
        ]
      },
      {
        id: 'p2', name: 'Bob',
        media: [groupCropB],
        notes: []
      }
    ],
    families: [],
    collections: [],
    archive: {events: []}
  };
  const peopleById = new Map(model.people.map(p => [p.id, p]));
  const catalog = ctx.buildAlbumCatalog(model);

  const allEntries = ctx.collectAlbumEntries(catalog, {
    people: new Set(['p1']), families: new Set(), includeCollections: false
  }, {scope: 'person', filter: 'all', peopleById});

  assert.equal(allEntries.length, 4, 'group crops and same-stem HEIC collapse cleanly');
  assert.deepEqual(
    Array.from(allEntries, e => e.title),
    ['Property deed 1902', 'Census 1934', 'Harbor postcard 1955', 'Family reunion 2024']
  );
  const groupEntry = allEntries[3];
  assert.equal(groupEntry.item, groupFull);
  assert.equal(groupEntry.kind, 'photo', 'user folder named documents/ does not override photo kind');
  assert.deepEqual(Array.from(groupEntry.people, p => p.name), ['Alice', 'Bob']);
  assert.deepEqual(Array.from(groupEntry.captions), ['Summer reunion in the garden'],
    'own OBJE caption takes precedence without pulling in person-level research notes');

  const storyEntry = allEntries[2];
  assert.deepEqual(Array.from(storyEntry.captions), ['Postcard sent from the harbor before moving inland.'],
    'uses at most one citing note fallback when OBJE has no caption of its own');

  const photosOnly = ctx.collectAlbumEntries(catalog, {
    people: new Set(['p1']), families: new Set(), includeCollections: false
  }, {scope: 'person', filter: 'photos', peopleById});
  assert.deepEqual(Array.from(photosOnly, e => e.title), ['Harbor postcard 1955', 'Family reunion 2024']);

  const docsOnly = ctx.collectAlbumEntries(catalog, {
    people: new Set(['p1']), families: new Set(), includeCollections: false
  }, {scope: 'person', filter: 'documents', peopleById});
  assert.deepEqual(Array.from(docsOnly, e => e.title), ['Property deed 1902', 'Census 1934']);
  assert.equal(counter.reads, 0);
});

test('paginateAlbumEntries produces balanced physical pages with no trailing single-item straggler on large albums', () => {
  const mk = n => Array.from({length: n}, (_, i) => ({id: i}));
  const sizes = n => Array.from(ctx.paginateAlbumEntries(mk(n)), p => p.length);
  assert.deepEqual(sizes(0), []);
  assert.deepEqual(sizes(1), [1]);
  assert.deepEqual(sizes(2), [1, 1]);
  assert.deepEqual(sizes(3), [2, 1]);
  assert.deepEqual(sizes(4), [2, 2]);
  assert.deepEqual(sizes(5), [2, 2, 1]);
  assert.deepEqual(sizes(6), [2, 2, 2]);
  assert.deepEqual(sizes(7), [3, 4]);
  assert.deepEqual(sizes(8), [3, 3, 2]);
  for (const total of [7, 8, 9, 10, 11, 12, 15, 19, 42, 127]) {
    const pages = Array.from(ctx.paginateAlbumEntries(mk(total)), p => Array.from(p));
    const flat = pages.flat();
    assert.equal(flat.length, total);
    assert.deepEqual(flat.map(x => x.id), Array.from({length: total}, (_, i) => i));
    for (const page of pages) {
      assert.ok(page.length >= 2 && page.length <= 4, `size ${page.length} out of range for total=${total}`);
    }
  }
});
