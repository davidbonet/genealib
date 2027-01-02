'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {readGedcom} = require('../scripts/gedcom.js');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

function makeElement(tag) {
  const attrs = new Map();
  const children = [];
  const dataset = new Proxy({}, {
    get(_, prop) {
      const attr = 'data-' + String(prop).replace(/[A-Z]/g, c => '-' + c.toLowerCase());
      return attrs.get(attr);
    },
    set(_, prop, value) {
      const attr = 'data-' + String(prop).replace(/[A-Z]/g, c => '-' + c.toLowerCase());
      attrs.set(attr, String(value));
      return true;
    },
    deleteProperty(_, prop) {
      const attr = 'data-' + String(prop).replace(/[A-Z]/g, c => '-' + c.toLowerCase());
      attrs.delete(attr);
      return true;
    }
  });
  const classList = {
    contains: name => (attrs.get('class') || '').split(/\s+/).includes(name),
    add: name => {
      const set = new Set((attrs.get('class') || '').split(/\s+/).filter(Boolean));
      set.add(name);
      attrs.set('class', [...set].join(' '));
    },
    remove: name => {
      const set = new Set((attrs.get('class') || '').split(/\s+/).filter(Boolean));
      set.delete(name);
      attrs.set('class', [...set].join(' '));
    }
  };
  const el = {
    localName: tag,
    tagName: tag,
    attributes: attrs,
    children,
    dataset,
    classList,
    textContent: '',
    style: {},
    setAttribute(key, value) { attrs.set(key, String(value)); },
    getAttribute(key) { return attrs.has(key) ? attrs.get(key) : null; },
    hasAttribute(key) { return attrs.has(key); },
    removeAttribute(key) { attrs.delete(key); },
    append(...items) {
      for (const item of items) {
        if (typeof item === 'string') el.textContent += item;
        else { item.parentNode = el; children.push(item); }
      }
    },
    get viewBox() {
      const [x = 0, y = 0, width = 0, height = 0] = (attrs.get('viewBox') || '').split(/\s+/).map(Number);
      return {baseVal: {x, y, width, height}};
    },
    querySelectorAll(selector) {
      const matches = [];
      const check = node => {
        if (selector === '.person' && node.classList.contains('person')) return true;
        if (selector === '.fan-cell' && node.classList.contains('fan-cell')) return true;
        if (selector === '.fan-cells' && node.classList.contains('fan-cells')) return true;
        if (selector === '.fan-ray' && node.classList.contains('fan-ray')) return true;
        if (selector === '.fan-ring-label' && node.classList.contains('fan-ring-label')) return true;
        if (selector === '.fan-ring-bg' && node.classList.contains('fan-ring-bg')) return true;
        if (selector === 'text' && node.localName === 'text') return true;
        if (selector === 'rect' && node.localName === 'rect') return true;
        if (selector === 'g' && node.localName === 'g') return true;
        return false;
      };
      const walk = node => {
        for (const child of node.children) {
          if (check(child)) matches.push(child);
          walk(child);
        }
      };
      walk(el);
      return matches;
    },
    querySelector(selector) {
      return el.querySelectorAll(selector)[0] || null;
    }
  };
  return el;
}

const api = vm.createContext({
  document: {createElementNS: (_, tag) => makeElement(tag)}
});
for (const name of [
  'language_es', 'language_ca', 'language_ru', 'language_el', 'language',
  'gedcom_ansel', 'gedcom_merge', 'gedcom',
  'kinship_es_ca', 'kinship_ru', 'kinship_el', 'tree_kinship', 'tree_export', 'fan'
]) {
  vm.runInContext(read('scripts/' + name + '.js'), api);
}
const globals = vm.runInContext('({FAN_ARC_DEGREES, FAN_MAX_SLOTS, treeVectorAttributes, translations})', api);

function loadDemo(relPath) {
  const tree = readGedcom(read(relPath), {strict: true});
  api.formatGedcomFacts(tree, api.ui, 'en');
  const families = tree.families.map(f => [f.partners, f.children]);
  const byName = name => tree.people.find(p => p.name === name);
  return {tree, families, byName};
}

test('360-degree fan divides grandparents into four 90-degree colored quadrants', () => {
  assert.equal(globals.FAN_ARC_DEGREES, 360);
  const {tree, families, byName} = loadDemo('examples/royals/spain.ged');
  const felipe = byName('Felipe VI of Spain');
  const built = api.buildFanSlots(felipe.id, tree.people, families, {generations: 6});
  assert.equal(built.maxGen, 6);
  assert.equal(built.slots.length, 51);
  assert.equal(built.uniquePeople.size, 43);
  assert.deepEqual([...built.branchDepths], [6, 2, 5, 6]);
  assert.equal(built.budgetCapped, false);
  assert.equal(built.truncated, true);

  const rootSlot = built.slots[0];
  assert.equal(rootSlot.deg0, -90);
  assert.equal(rootSlot.deg1, 270);
  const parents = [...built.slots].filter(s => s.gen === 1);
  assert.deepEqual(parents.map(p => [p.deg0, p.deg1]), [[-90, 90], [90, 270]]);
  const grandparents = [...built.slots].filter(s => s.gen === 2);
  assert.deepEqual(grandparents.map(g => [g.branch, g.deg0, g.deg1]), [
    [0, -90, 0], [1, 0, 90], [2, 90, 180], [3, 180, 270]
  ]);

  const victoria = byName('Queen Victoria');
  assert.equal(built.occurrences.get(victoria.id), 3);
  const victoriaBranches = [...built.slots].filter(s => s.id === victoria.id).map(s => s.branch).sort();
  assert.deepEqual(victoriaBranches, [0, 2, 3]);
});

test('fan mode has no fixed generation cap and renders Nicholas II through all 17 generations', () => {
  const {tree, families, byName} = loadDemo('examples/royals/romanov.ged');
  const nicholas = byName('Nicholas II of Russia');
  const built = api.buildFanSlots(nicholas.id, tree.people, families, {generations: 'all'});
  assert.equal(built.maxGen, 17);
  assert.equal(built.fullDepth, 17);
  assert.equal(built.slots.length, 147);
  assert.deepEqual([...built.branchDepths], [17, 6, 10, 10]);
  assert.equal(built.budgetCapped, false);
  assert.equal(built.truncated, false);

  const svg = api.renderFanChart(nicholas.id, tree.people, families, 'Fan of Nicholas II of Russia', {generations: 'all'});
  assert.equal(svg.dataset.fanDepth, '17');
  assert.equal(svg.dataset.fanFullDepth, '17');
  assert.equal(svg.dataset.fanSlots, '147');
  assert.equal(svg.dataset.fanBudgetCapped, undefined);
  assert.ok(Number(svg.dataset.fanMinFont) < 0.2);

  const rays = svg.querySelectorAll('.fan-ray');
  assert.ok(rays.length > 0);
  const kobyla = svg.querySelectorAll('.fan-cell').find(c => c.getAttribute('aria-label') === 'Andrei Kobyla');
  assert.ok(kobyla);
  assert.ok(kobyla.classList.contains('fan-ray'));
  const labelGroup = kobyla.querySelector('g');
  assert.match(labelGroup.getAttribute('transform'), /scale\(/);
  assert.equal(kobyla.querySelector('text').textContent, 'Andrei Kobyla');
});

test('safety wedge budget stops extreme pedigree collapse cleanly on the last complete ring', () => {
  const {tree, families, byName} = loadDemo('examples/royals/spain.ged');
  const felipe = byName('Felipe VI of Spain');
  const built = api.buildFanSlots(felipe.id, tree.people, families, {generations: 'all'});
  assert.equal(built.fullDepth, 52);
  assert.equal(built.maxGen, 16);
  assert.equal(built.slots.length, 4353);
  assert.ok(built.slots.length <= globals.FAN_MAX_SLOTS);
  assert.equal(built.budgetCapped, true);
  assert.equal(built.truncated, true);

  const smaller = api.buildFanSlots(felipe.id, tree.people, families, {generations: 'all', maxSlots: 40});
  assert.ok(smaller.slots.length <= 40);
  assert.equal(smaller.budgetCapped, true);
  assert.equal(smaller.fullDepth, 52);
});

test('repeated ancestors keep unique ids on first slot and occurrence counts on all slots', () => {
  const {tree, families, byName} = loadDemo('examples/kennedy/kennedy.ged');
  const bobby = byName('Bobby Shriver');
  const andrew = byName('Andrew Shriver');
  const built = api.buildFanSlots(bobby.id, tree.people, families, {generations: 'all'});
  assert.equal(built.maxGen, 7);
  assert.equal(built.slots.length, 48);
  assert.equal(built.uniquePeople.size, 43);
  assert.deepEqual([...built.branchDepths], [7, 7, 5, 6]);
  assert.equal(built.occurrences.get(andrew.id), 2);

  const svg = api.renderFanChart(bobby.id, tree.people, families, 'Fan of Bobby Shriver', {generations: 'all'});
  const cells = svg.querySelectorAll('.fan-cell');
  const andrewCells = cells.filter(c => c.getAttribute('data-person') === andrew.id);
  assert.equal(andrewCells.length, 2);
  assert.equal(andrewCells.filter(c => c.hasAttribute('id')).length, 1);
  assert.ok(andrewCells.every(c => c.getAttribute('data-occurrences') === '2'));
  const ids = cells.filter(c => c.hasAttribute('id')).map(c => c.getAttribute('id'));
  assert.equal(new Set(ids).size, ids.length);
});

test('cycles terminate cleanly and fallback families respect challenged exclusions', () => {
  const people = [
    {id: 'person-0', name: 'Child', sex: 'M', father: 'person-1', mother: 'person-2'},
    {id: 'person-1', name: 'Parent A', sex: 'M', father: 'person-0'},
    {id: 'person-2', name: 'Parent B', sex: 'F'}
  ];
  const cyclic = api.buildFanSlots('person-0', people, [], {generations: 'all'});
  assert.equal(cyclic.maxGen, 1);
  assert.equal(cyclic.slots.length, 3);

  const fallbackPeople = [
    {id: 'person-0', name: 'Sam'},
    {id: 'person-1', name: 'Mother', sex: 'F'},
    {id: 'person-2', name: 'Father', sex: 'M'},
    {id: 'person-3', name: 'Disputed', sex: 'M'}
  ];
  const fallbackFamilies = [[['person-1', 'person-2'], ['person-0']], [['person-3'], ['person-0']]];
  const challenged = new Map([['person-0', new Set(['person-3'])]]);
  const res = api.buildFanSlots('person-0', fallbackPeople, fallbackFamilies, {challenged});
  assert.equal(res.maxGen, 1);
  assert.deepEqual([...res.slots.filter(s => s.gen === 1).map(s => s.id)], ['person-2', 'person-1']);
});

test('all four orientations keep labels upright and support export and kinship helpers', () => {
  const {tree, families, byName} = loadDemo('examples/demo.ged');
  const leo = byName('Leo Bellmere');
  for (const inverted of [false, true]) {
    for (const mirrored of [false, true]) {
      const svg = api.renderFanChart(leo.id, tree.people, families, 'Fan of Leo Bellmere', {inverted, mirrored});
      assert.equal(svg.hasAttribute('data-inverted'), inverted);
      assert.equal(svg.querySelectorAll('.fan-ring-label').length, 4);
      assert.equal(svg.querySelectorAll('.fan-ring-bg').length, 4);
      for (const cell of svg.querySelectorAll('.fan-cell')) {
        const t = cell.querySelector('g').getAttribute('transform') || '';
        const match = t.match(/rotate\(([-0-9.]+)\)/);
        if (match) {
          const deg = Number(match[1]);
          assert.ok(deg > -90 && deg <= 90, 'Expected upright angle, got ' + deg);
        }
      }
      const left = api.treeLeftmostCard(svg);
      assert.ok(left.rect && Number.isFinite(left.left));
      assert.doesNotThrow(() => api.highlightKinship(svg, new Map([[leo.id, {kind: 'ancestor', expected: 0.5}]])));
    }
  }
  for (const attr of ['data-branch', 'data-fan-width', 'data-occurrences']) {
    assert.ok(globals.treeVectorAttributes.g.includes(attr), attr);
  }
  assert.ok(globals.treeVectorAttributes.path.includes('stroke-width'));
});

test('all five languages translate Fan mode labels and messages', () => {
  assert.equal(globals.translations.es['Fan'], 'Abanico');
  assert.equal(globals.translations.ca['Fan'], 'Ventall');
  assert.equal(globals.translations.ru['Fan'], 'Веер');
  assert.equal(globals.translations.el['Fan'], 'Βεντάλια');
  for (const [lang, table] of Object.entries(globals.translations)) {
    for (const key of ['Paternal grandfather', 'Paternal grandmother', 'Maternal grandfather',
      'Maternal grandmother', 'Fit fan', 'Center fan here', 'Appears {0} in this fan']) {
      assert.ok(table[key], lang + ' missing ' + key);
    }
  }
});

test('deep sparse fan generations keep non-degenerate wedge arc coordinates', () => {
  const people = [];
  for (let i = 0; i <= 26; i++) {
    people.push({id: 'person-' + i, name: 'Ancestor ' + i, father: i < 26 ? 'person-' + (i + 1) : undefined});
  }
  const svg = api.renderFanChart('person-0', people, [], 'Deep Fan');
  const outer = svg.querySelectorAll('.fan-cell').at(-1);
  const wedge = outer.children.find(c => c.tagName === 'path');
  const d = wedge.getAttribute('d');
  const match = /^M([^ ]+) ([^ ]+) A[^ ]+ [^ ]+ 0 [01] [01] ([^ ]+) ([^ ]+)/.exec(d);
  assert.ok(match, d);
  assert.ok(match[1] !== match[3] || match[2] !== match[4], 'Expected distinct outer arc endpoints: ' + d);
});
