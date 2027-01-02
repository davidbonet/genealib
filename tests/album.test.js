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

test('probeImageHeaderDimensions reads PNG, GIF, WebP and JPEG dimensions with EXIF orientation', () => {
  const dimsOf = bytes => ({...ctx.probeImageHeaderDimensions(bytes)});
  // PNG 640x480
  const png = new Uint8Array(24);
  png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  png[18] = 0x02; png[19] = 0x80; // 640
  png[22] = 0x01; png[23] = 0xe0; // 480
  assert.deepEqual(dimsOf(png), {width: 640, height: 480});

  // GIF 320x200
  const gif = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x40, 0x01, 0xc8, 0x00]);
  assert.deepEqual(dimsOf(gif), {width: 320, height: 200});

  // WebP VP8 lossy 132x164
  const webpVp8 = new Uint8Array(30);
  webpVp8.set([0x52, 0x49, 0x46, 0x46], 0);
  webpVp8.set([0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20], 8);
  webpVp8.set([0x9d, 0x01, 0x2a, 132, 0, 164, 0], 23);
  assert.deepEqual(dimsOf(webpVp8), {width: 132, height: 164});

  // WebP VP8X extended 1200x800 (stored minus 1 as 24-bit little-endian)
  const webpVp8x = new Uint8Array(30);
  webpVp8x.set([0x52, 0x49, 0x46, 0x46], 0);
  webpVp8x.set([0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x58], 8);
  webpVp8x.set([0xaf, 0x04, 0x00, 0x1f, 0x03, 0x00], 24);
  assert.deepEqual(dimsOf(webpVp8x), {width: 1200, height: 800});

  // JPEG SOF0 1600x900 with EXIF Orientation 6 (90 deg rotation -> 900x1600)
  const exifJpeg = new Uint8Array([
    0xff, 0xd8,
    0xff, 0xe1, 0x00, 0x22, // APP1 len 34
    0x45, 0x78, 0x69, 0x66, 0x00, 0x00, // Exif\0\0
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, // II TIFF header, IFD0 at 8
    0x01, 0x00, // 1 entry
    0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, 0x06, 0x00, 0x00, 0x00, // tag 0x0112 = 6
    0x00, 0x00, 0x00, 0x00,
    0xff, 0xc0, 0x00, 0x0b, 0x08,
    0x03, 0x84, // height 900
    0x06, 0x40, // width 1600
    0x01, 0x00, 0x00, 0x00
  ]);
  assert.deepEqual(dimsOf(exifJpeg), {width: 900, height: 1600});

  // Real bundled demo WebP portrait
  const realWebp = fs.readFileSync(path.join(__dirname, '../examples/kennedy/portraits/503155.webp'));
  const dims = dimsOf(new Uint8Array(realWebp));
  assert.ok(dims && dims.width > 0 && dims.width <= 132 && dims.height > 0 && dims.height <= 164);
});

test('paginateAlbumEntries packs wide text crops cleanly, isolates PDFs to full pages and fills portrait grids', () => {
  // Two wide text crops followed by a portrait should stack the two crops full-width, not squeeze the portrait in.
  const wideAndPortrait = [
    {id: 'crop1', ar: 2.8, item: {}},
    {id: 'crop2', ar: 2.6, item: {}},
    {id: 'port1', ar: 0.75, item: {}}
  ];
  const wpPages = Array.from(ctx.paginateAlbumEntries(wideAndPortrait, 0.74));
  assert.equal(wpPages.length, 2);
  assert.equal(wpPages[0].layout, 'stack-2');
  assert.deepEqual(Array.from(wpPages[0].entries, e => e.id), ['crop1', 'crop2']);
  assert.equal(wpPages[1].layout, 'single');
  assert.deepEqual(Array.from(wpPages[1].entries, e => e.id), ['port1']);

  // Three very wide strips stack cleanly into stack-3.
  const threeWide = [
    {id: 'w1', ar: 3.1, item: {}},
    {id: 'w2', ar: 3.0, item: {}},
    {id: 'w3', ar: 2.9, item: {}}
  ];
  const twPages = Array.from(ctx.paginateAlbumEntries(threeWide, 0.74));
  assert.equal(twPages.length, 1);
  assert.equal(twPages[0].layout, 'stack-3');

  // Four portraits fill a single 2x2 grid page cleanly.
  const fourPortraits = [0, 1, 2, 3].map(i => ({id: 'p' + i, ar: 0.76, item: {}}));
  const fpPages = Array.from(ctx.paginateAlbumEntries(fourPortraits, 0.74));
  assert.equal(fpPages.length, 1);
  assert.equal(fpPages[0].layout, 'grid-2x2');

  // Four landscapes split into two high-fill stack-2 pages instead of a low-fill 2x2 grid.
  const fourLandscapes = [0, 1, 2, 3].map(i => ({id: 'l' + i, ar: 1.5, item: {}}));
  const flPages = Array.from(ctx.paginateAlbumEntries(fourLandscapes, 0.74));
  assert.equal(flPages.length, 2);
  assert.equal(flPages[0].layout, 'stack-2');
  assert.equal(flPages[1].layout, 'stack-2');

  // Every PDF always occupies its own dedicated full single page.
  const withPdf = [
    {id: 'a', ar: 0.75, item: {}},
    {id: 'b', ar: 0.75, item: {}},
    {id: 'doc', ar: 0.71, item: {pdf: true}},
    {id: 'c', ar: 1.5, item: {}},
    {id: 'd', ar: 1.5, item: {}}
  ];
  const pdfPages = Array.from(ctx.paginateAlbumEntries(withPdf, 0.74));
  const pdfPage = pdfPages.find(p => Array.from(p.entries).some(e => e.id === 'doc'));
  assert.equal(pdfPage.layout, 'single');
  assert.equal(pdfPage.entries.length, 1);

  // Exact item preservation across mixed album sizes.
  for (const total of [0, 1, 2, 3, 4, 5, 7, 12, 42, 127]) {
    const items = Array.from({length: total}, (_, i) => ({id: i, ar: i % 3 === 0 ? 1.45 : 0.76, item: {}}));
    const pages = Array.from(ctx.paginateAlbumEntries(items, 0.74));
    const flat = pages.flatMap(p => Array.from(p.entries));
    assert.deepEqual(flat.map(x => x.id), Array.from({length: total}, (_, i) => i));
    for (const page of pages) {
      assert.ok(page.entries.length >= 1 && page.entries.length <= 4);
    }
  }
});

test('parseStoryMarkdown extracts title, subtitle, drop-cap lead, subheadings, spaced figure paths and numbered footnotes', () => {
  const md = `# The tithe men
*County Armagh, 1632 to 1671*

Valentine Hollingsworth was born in 1632.[^first]

The family were *newcomers* with **strong** roots.[^second]

## Surviving records

![Copy of the printed book of 1683](media/documents/Armagh Folder/book 1683.jpg)

Every farmer in Ireland owed a tenth.[^first]

[^first]: Parish register of Seagoe, 1632.
[^second]: William Stockdale, *Great Cry of Oppression*, 1683.
`;
  const parsed = ctx.parseStoryMarkdown(md, 'Fallback');
  assert.equal(parsed.title, 'The tithe men');
  assert.equal(parsed.subtitle, 'County Armagh, 1632 to 1671');
  assert.equal(parsed.blocks.length, 5);
  assert.equal(parsed.blocks[0].type, 'paragraph');
  assert.equal(parsed.blocks[0].isLead, true);
  assert.equal(parsed.blocks[1].isLead, false);
  assert.equal(parsed.blocks[2].type, 'heading');
  assert.equal(parsed.blocks[3].type, 'figure');
  assert.equal(parsed.blocks[3].src, 'media/documents/Armagh Folder/book 1683.jpg');
  assert.equal(parsed.blocks[3].caption, 'Copy of the printed book of 1683');
  assert.equal(parsed.blocks[4].type, 'paragraph');
  assert.equal(parsed.footnotes.length, 2);
  assert.equal(parsed.footnotes[0].num, 1);
  assert.equal(parsed.footnotes[0].plainText, 'Parish register of Seagoe, 1632.');
  assert.equal(parsed.footnotes[1].num, 2);
  assert.match(parsed.footnotes[1].plainText, /Great Cry of Oppression/);

  // Footnotes stay attached to the preceding word token so they never strand alone across a line break.
  const tokens = Array.from(ctx.tokenizeStoryRuns(parsed.blocks[0].runs));
  const lastToken = tokens[tokens.length - 1];
  assert.equal(lastToken.text, '1632.');
  assert.equal(lastToken.fns.length, 1);
  assert.equal(lastToken.fns[0].num, 1);
});

test('markdown stories stay isolated from photo/document album pages and collect chronologically in story mode', () => {
  const counter = {reads: 0};
  const photo = makeLazyItem({mediaKey: 'file-photo', path: 'media/photographs/a.jpg', title: 'Portrait 1950', refs: []}, counter);
  const storyLate = makeLazyItem({
    mediaKey: 'file-s2', path: 'stories/later-harbor.md', role: 'story', story: true,
    title: 'Harbor memoir 1940', refs: []
  }, counter);
  const storyEarly = makeLazyItem({
    mediaKey: 'file-s1', path: 'stories/early-mill.md', role: 'story', story: true,
    title: 'Old mill 1890', refs: []
  }, counter);

  const model = {
    people: [
      {id: 'p1', name: 'Clara', media: [photo, storyLate], notes: []},
      {id: 'p2', name: 'Arthur', media: [storyEarly], notes: []}
    ],
    families: [],
    collections: [],
    archive: {events: []}
  };
  const peopleById = new Map(model.people.map(p => [p.id, p]));
  const catalog = ctx.buildAlbumCatalog(model);
  const allMembers = {people: new Set(['p1', 'p2']), families: new Set(), includeCollections: true};

  const visual = ctx.collectAlbumEntries(catalog, allMembers, {scope: 'all', filter: 'all', peopleById});
  assert.equal(visual.length, 1, 'markdown stories must never leak into visual album entries');
  assert.equal(visual[0].title, 'Portrait 1950');

  const stories = ctx.collectAlbumStories(catalog, allMembers, {scope: 'all', peopleById});
  assert.equal(stories.length, 2);
  assert.deepEqual(Array.from(stories, s => s.title), ['Old mill 1890', 'Harbor memoir 1940']);
  assert.equal(counter.reads, 0, 'lazy url getters must not be read while collecting stories');

  const noteOnlyModel = {
    people: [{
      id: 'p3',
      name: 'Eleanor',
      media: [],
      notes: [{text: 'Eleanor spent thirty winters keeping the harbor ledger and writing letters home to her cousins across the bay.', refs: ['Harbor ledger']}]
    }],
    families: [],
    collections: [],
    archive: {events: []}
  };
  const noteCatalog = ctx.buildAlbumCatalog(noteOnlyModel);
  const noteMembers = {people: new Set(['p3']), families: new Set(), includeCollections: false};
  assert.equal(ctx.collectAlbumStories(noteCatalog, noteMembers, {
    scope: 'person', anchorId: 'p3', peopleById: new Map([['p3', noteOnlyModel.people[0]]]), includeSynthesized: false
  }).length, 0, 'All memories only includes linked Markdown stories, not note-only fallbacks');
  assert.equal(ctx.collectAlbumStories(noteCatalog, noteMembers, {
    scope: 'person', anchorId: 'p3', peopleById: new Map([['p3', noteOnlyModel.people[0]]]), includeSynthesized: true
  }).length, 1, 'Stories filter synthesizes a readable chapter from narrative biography notes when no Markdown file is linked');
});

test('GEDCOM parser tags _GENEALIB_ROLE STORY and text/markdown files as stories and keeps them off tree cards', () => {
  const gedcom = `0 HEAD
1 GEDC
2 VERS 7.0
0 @I1@ INDI
1 NAME Clara /Bellmere/
1 SEX F
1 OBJE @O1@
0 @O1@ OBJE
1 FILE stories/harbor-house.md
2 FORM text/markdown
2 TITL Harbor house memoir
1 _GENEALIB_ROLE STORY
0 TRLR
`;
  const tree = ctx.readGedcom(gedcom);
  const item = tree.people[0].media[0];
  assert.equal(item.role, 'story');
  assert.equal(item.story, true);
  item.mediaKey = 'file-story-1';
  assert.equal(ctx.cardImages(tree.people[0], true, true).length, 0, 'story markdown must never appear as a card portrait');
  assert.equal(ctx.hasBiography(tree.people[0]), false);
});
