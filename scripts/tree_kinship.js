function treeKinshipGraph(tree) {
  const people = new Map(tree.people.map(p => [p.id, p]));
  // Names-only trees keep anonymous connections for drawings and path
  // finding. A missing relationship type must never become a DNA path.
  const relations = tree.relations ?? {parents:tree.families.flatMap(({partners,children,parentSets}) =>
    children.flatMap(child => (parentSets?.[child] || partners).map(parent => [parent,child,'unspecified'])))};
  return makeKinshipGraph(tree.links, tree.stepLinks, id => tree.privateEdition ? people.get(id) : undefined, relations);
}

// Chromosome lineages and paths through one shared birth ancestor use
// the same birth links for labels, partners and printed family groups.
function lineageDiagram(tree, graph) {
  const birthGraph = {...graph, familyParents:new Map(), familyChildren:new Map(), conflicts:[]};
  return {graph:birthGraph, ...diagramFamilies(tree, birthGraph)};
}

function diagramFamilies(tree, birthGraph = null, includeChallenged = !birthGraph) {
  // Preserve family indices for union facts. A child linked to just one
  // partner gets a separate descent from that adult, even with partners on.
  const singles = new Map(), parentGroups = new Map();
  function connect(child, parents, partners, members) {
    if (!parentGroups.has(child)) parentGroups.set(child,[]);
    parentGroups.get(child).push(parents);
    if (parents.length === partners.length) members.push(child);
    else {
      const [parent] = parents;
      if (!singles.has(parent)) singles.set(parent,new Set());
      singles.get(parent).add(child);
    }
  }
  const families = tree.families.map(({partners,children,parentSets}, index) => {
    const members = [];
    for (const child of children) {
      if (!partners.length) {
        if (!birthGraph || birthGraph.parents.get(child)?.some(([id]) => id === 'siblings-' + index)) members.push(child);
        continue;
      }
      let parents = parentSets?.[child] || partners;
      if (birthGraph) parents = parents.filter(id => birthGraph.birthParents.get(child)?.includes(id));
      if (!parents.length) continue;
      connect(child,parents,partners,members);
    }
    return [partners,members];
  });
  // The drawing can follow a challenged FAMC. Never add it to the
  // relationship graph used for kinship, comparisons or DNA paths.
  const challenged = new Map();
  if (includeChallenged) for (const [index, family] of tree.families.entries()) {
    if (!family.challenged) continue;
    const [partners, members] = families[index];
    for (const child of family.challenged) {
      // An alternative couple can share one already established parent.
      // Draw just the new link in that case, preserving the proven stroke.
      const groups = parentGroups.get(child) || [];
      const parents = partners.filter(id => !groups.some(group => group.includes(id)));
      if (partners.length && !parents.length) continue;
      if (!challenged.has(child)) challenged.set(child,new Set());
      const links = challenged.get(child);
      if (!partners.length) {
        links.add('siblings-' + index);
        members.push(child);
        continue;
      }
      for (const parent of parents) links.add(parent);
      connect(child,parents,partners,members);
    }
  }
  for (const [parent,children] of singles) families.push([[parent],[...children]]);
  // Two one-parent records can supply complementary birth links. Join
  // their descents only in the drawing. The original families still
  // determine partnerships, facts, and the entries in the family list.
  for (const {id,father,mother} of tree.people) {
    if (!father || !mother || father === mother) continue;
    const groups = parentGroups.get(id);
    if (!groups || groups.length < 2) continue;
    const single = parent => groups.some(group => group.length === 1 && group[0] === parent);
    if (!single(father) || !single(mother)) continue;
    const rest = groups.filter(group => group.length !== 1 || ![father,mother].includes(group[0]));
    parentGroups.set(id,[[father,mother],...rest]);
  }
  return {families, parentGroups, challenged};
}

function makeKinshipGraph(links, stepParentLinks = [], parentRoles = () => undefined, relations = null) {
  const parents = new Map(), children = new Map(), partners = new Map();
  for (const [parent, child, steps] of links) {
    if (steps === 0) {
      if (!partners.has(parent)) partners.set(parent, new Set());
      if (!partners.has(child)) partners.set(child, new Set());
      partners.get(parent).add(child);
      partners.get(child).add(parent);
      continue;
    }
    if (!parents.has(child)) parents.set(child, []);
    if (!children.has(parent)) children.set(parent, []);
    parents.get(child).push([parent, steps]);
    children.get(parent).push([child, steps]);
  }
  const people = new Set([...parents.keys(), ...children.keys()].filter(id => id.startsWith('person-')));
  const birthParents = new Map(Array.from(people, id => [id, (parents.get(id) || [])
    .filter(([parent, steps]) => steps === 1 && people.has(parent)).map(([parent]) => parent)]));
  const remaining = new Map(Array.from(birthParents, ([id, known]) => [id, known.length]));
  const order = Array.from(people).filter(id => remaining.get(id) === 0);
  for (const id of order) {
    for (const [child, steps] of children.get(id) || []) {
      if (steps !== 1) continue;
      const count = remaining.get(child) - 1;
      remaining.set(child, count);
      if (count === 0) order.push(child);
    }
  }

  // Evaluate additive relationships using Colleau's O(N) upward-downward pass
  // over topological order, caching diagonal self-coefficients on the graph.
  const index = new Map(order.map((id, i) => [id, i]));
  const parentIndices = order.map(id => birthParents.get(id).map(parent => index.get(parent)));
  const selfA = new Float64Array(order.length);
  const selfMemo = new Map();
  function pairCoeff(a, b) {
    if (a === undefined || b === undefined) return 0;
    if (a === b) return selfVal(a);
    if (a < b) { const t = a; a = b; b = t; }
    const key = a * order.length + b;
    let value = selfMemo.get(key);
    if (value === undefined) {
      const [left, right] = parentIndices[a];
      value = (pairCoeff(left, b) + pairCoeff(right, b)) / 2;
      selfMemo.set(key, value);
    }
    return value;
  }
  function selfVal(i) {
    let value = selfA[i];
    if (value !== 0) return value;
    const [left, right] = parentIndices[i];
    value = left !== undefined && right !== undefined ? 1 + pairCoeff(left, right) / 2 : 1;
    selfA[i] = value;
    return value;
  }
  let anchor, anchorColumn = null;
  function expected(a, b) {
    const u = index.get(a), j = index.get(b);
    if (u === undefined || j === undefined) return 0;
    if (a !== anchor) {
      anchor = a;
      const w = new Float64Array(u + 1);
      w[u] = 1;
      for (let i = u; i >= 0; i--) {
        const wi = w[i];
        if (wi === 0) continue;
        const [left, right] = parentIndices[i];
        if (left !== undefined) w[left] += 0.5 * wi;
        if (right !== undefined) w[right] += 0.5 * wi;
      }
      const v = new Float64Array(order.length);
      for (let i = 0; i < order.length; i++) {
        const [left, right] = parentIndices[i];
        let d = 0;
        if (i <= u && w[i] !== 0) {
          const fl = left !== undefined ? selfVal(left) : 0;
          const fr = right !== undefined ? selfVal(right) : 0;
          d = (1 - 0.25 * (fl + fr)) * w[i];
        }
        v[i] = d + 0.5 * ((left !== undefined ? v[left] : 0) + (right !== undefined ? v[right] : 0));
      }
      anchorColumn = v;
    }
    return anchorColumn[j];
  }
  // Separate indexes keep family and social ties out of the ancestry and DNA calculations.
  const familyParents = new Map(), familyChildren = new Map(), unions = new Map(), roles = new Map();
  function addParent(parent, child, kind) {
    if (parent === child || birthParents.get(child)?.includes(parent)) return;
    if (!familyParents.has(child)) familyParents.set(child, new Map());
    if (!familyChildren.has(parent)) familyChildren.set(parent, new Set());
    familyParents.get(child).set(parent, kind);
    familyChildren.get(parent).add(child);
  }
  for (const [parent, child] of stepParentLinks) addParent(parent, child, 'step');
  for (const [parent, child, kind] of relations?.parents || []) addParent(parent, child, kind);
  for (const [parent, child] of relations?.conflicts || []) addParent(parent, child, 'unspecified');
  function addUnion(a, b, status) {
    const key = a + ',' + b;
    // Different family records may describe different unions of the same two people.
    unions.set(key, unions.has(key) && unions.get(key) !== status ? 'partner' : status);
  }
  for (const [a, b, status] of relations?.unions || []) {
    if (status === 'first died' || status === 'second died') {
      const [earlier, later] = status === 'first died' ? [a,b] : [b,a];
      addUnion(earlier, later, 'survivor');
      addUnion(later, earlier, 'late');
    } else {
      addUnion(a, b, status);
      addUnion(b, a, status);
    }
  }
  function addRole(a, b, role) {
    const key = a + ',' + b;
    if (!roles.has(key)) roles.set(key, new Set());
    roles.get(key).add(role);
  }
  for (const [a, b, label, code] of relations?.associations || []) {
    const role = label.toLowerCase().trim().replace(/[-_ ]+/g, ' ').replace(/^god /, 'god');
    const pair = associationRoles(role, code);
    if (pair) {
      addRole(a, b, pair[0]);
      addRole(b, a, pair[1]);
    }
  }
  const donors = new Map((relations?.donors || []).map(([parent,child,type]) => [parent+','+child,type]));
  return {parents, children, partners, birthParents, birthOrder:order, parentRoles, expected, donors,
    familyParents, familyChildren, unions, roles, conflicts:relations?.conflicts || []};
}

function associationRoles(role, code) {
  const multiple = /^(?:(identical|fraternal) )?(twin|triplet|quadruplet|quintuplet|sextuplet)(?: sibling| brother| sister)?$/.exec(role);
  if (multiple) {
    const term = [multiple[1], multiple[2]].filter(Boolean).join(' ');
    return [term, term];
  }
  if (code === 'MULTIPLE' || role === 'multiple') return ['multiple-birth sibling', 'multiple-birth sibling'];
  if (['godchild','godson','goddaughter'].includes(role)) return ['godchild','godparent'];
  if (code === 'GODP' || ['godp','godparent','godfather','godmother'].includes(role)) {
    return ['godparent','godchild'];
  }
  if (['guardian','legal guardian'].includes(role)) return ['guardian','ward'];
  if (role === 'ward') return ['ward','guardian'];
  if (['friend','neighbor','nghbr'].includes(role)) {
    const term = role === 'nghbr' ? 'neighbor' : role;
    return [term, term];
  }
}

function kinshipDistances(start, links) {
  const shortest = new Map(start);
  const pending = Array.from(shortest.keys());
  for (const person of pending) {
    const distance = shortest.get(person);
    for (const [relative, steps] of links.get(person) || []) {
      const total = distance + steps;
      if (total >= (shortest.get(relative) ?? Infinity)) continue;
      shortest.set(relative, total);
      pending.push(relative);
    }
  }
  return shortest;
}

function kinshipHighlights(anchor, graph) {
  const ancestors = kinshipDistances([[anchor, 0]], graph.parents);
  const descendants = kinshipDistances([[anchor, 0]], graph.children);
  const highlights = new Map();
  for (const [person, distance] of kinshipDistances(ancestors, graph.children)) {
    if (person === anchor || !person.startsWith('person-')) continue;
    // A recorded grandparent or sibship can give a documented path even
    // when the intermediate parent is unknown. Count at least that path.
    const expected = Math.max(graph.expected(anchor, person), 2 ** -distance);
    const kind = ancestors.has(person) ? 'ancestor' : descendants.has(person) ? 'descendant' : 'blood';
    highlights.set(person, {expected, kind});
  }
  return highlights;
}

function sharedKinship(anchor, person, graph) {
  const first = kinshipDistances([[anchor, 0]], graph.parents);
  const second = kinshipDistances([[person, 0]], graph.parents);
  let shortest = Infinity;
  const common = [];
  for (const [id, a] of first) {
    const b = second.get(id);
    if (b === undefined || a + b > shortest) continue;
    if (a + b < shortest) common.length = 0;
    shortest = a + b;
    common.push({id, a, b});
  }
  return {first, second, common};
}

function numericOrdinal(n) {
  const ending = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['', 'st', 'nd', 'rd'][n % 10] || 'th';
  return n + ending;
}

function kinshipOrdinal(n) {
  const words = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
  return words[n - 1] || numericOrdinal(n);
}

// The ordinal counts the "great" prefixes. Five generations back is a 3rd great-grandparent.
function greatPrefix(count, half = false) {
  if (count <= 2) return (half ? 'half-' : '') + 'great-'.repeat(count);
  return (half ? 'half ' : '') + numericOrdinal(count) + ' great-';
}

// Prefer two known parent links to an explicit grandparent shortcut.
function hasIntermediateParent(graph,grandparent,child) {
  return graph.birthParents.get(child)?.some(parent => graph.birthParents.get(parent)?.includes(grandparent));
}

// Index each reachable person once, even if many lines of descent lead to them.
// A parent's height is always lower than their child's in an acyclic pedigree.
function ancestryPaths(person, graph, includeFamily = false) {
  const nodes = new Map();
  function node(id) {
    if (!nodes.has(id)) nodes.set(id, {id, order:nodes.size, height:0, parents:[], children:[]});
    return nodes.get(id);
  }
  const start = node(person);
  let rejoins = false;
  const roots = [];
  for (const child of nodes.values()) {
    function add(id, steps, kind) {
      const parent = node(id);
      if (parent.children.length) rejoins = true;
      parent.children.push(child);
      child.parents.push({parent, steps, kind, order:String.fromCharCode(child.parents.length)});
    }
    for (const [parent, steps] of graph.parents.get(child.id) || []) {
      if (steps === 2 && hasIntermediateParent(graph,parent,child.id)) continue;
      add(parent, steps);
    }
    if (includeFamily) {
      for (const [parent, kind] of graph.familyParents.get(child.id) || []) {
        if (kind !== 'unspecified' && kind !== 'surrogate') add(parent, 1, kind);
      }
    }
    child.remaining = child.parents.length;
    if (!child.remaining) roots.push(child);
  }
  for (const parent of roots) {
    for (const child of parent.children) {
      child.height = Math.max(child.height, parent.height + 1);
      if (!--child.remaining) roots.push(child);
    }
  }
  return {start, rejoins, cyclic:roots.length !== nodes.size};
}

// These are family paths, with ordinary kinship terms for recorded parents.
// Neither kind contributes to genetic distances or shared DNA.
function familyLine(kind) {
  return kind === 'parent' || kind === 'adoptive';
}

function parentPaths(path) {
  const next = [];
  const trail = [...path.trail, path.node.id];
  for (const {parent, steps, kind, order} of path.node.parents) {
    // At most one change of parentage on each side of a relationship.
    if (kind && path.kind && !(familyLine(kind) && familyLine(path.kind))) continue;
    if (trail.includes(parent.id)) continue;
    next.push({node:parent, order:path.order + order, trail, depth:path.depth + steps, lastStep:steps,
      kind:kind === 'adoptive' ? kind : path.kind || kind});
  }
  return next;
}

function* sharedAncestryPaths(first, second, graph, labelsOnly, excluded, limit = Infinity) {
  if (first.cyclic || second.cyclic) {
    const start = node => ({node, order:'', trail:[], depth:0, lastStep:0});
    // Inconsistent or circular family records have no topological order.
    function expand(index) {
      const paths = new Map(), pending = [start(index.start)];
      let count = 0;
      for (const path of pending) {
        const id = path.node.id;
        if (!paths.has(id)) paths.set(id, []);
        paths.get(id).push(path);
        if (++count > limit && Number.isFinite(limit)) throw new RangeError('Too many ancestry paths');
        pending.push(...parentPaths(path));
      }
      return paths;
    }
    const a = expand(first), b = expand(second);
    if (first.start.id !== second.start.id && a.get(second.start.id)?.some(p => !p.kind)
      && b.get(first.start.id)?.some(p => !p.kind)) return;
    let yielded = 0;
    for (const [id, paths] of a) {
      for (const left of paths) for (const right of b.get(id) || []) {
        if (!left.trail.some(p => right.trail.includes(p))) {
          if (yielded++ >= limit) throw new RangeError('Too many ancestry paths');
          yield [id, left, right];
        }
      }
    }
    return;
  }

  const lang = viewerLanguage;
  const checkSex = labelsOnly && (lang === 'es' || lang === 'ca' || lang === 'el');
  const ZERO = 1n << 64n;
  const SELF_MEET = {
    min:0, max:0, minA:Infinity, maxA:-Infinity, minB:Infinity, maxB:-Infinity,
    mask:ZERO, maskA:0n, maskB:0n, stayA:true, stayB:true
  };

  // Cache which pairs can meet before expanding paths. This avoids traversing
  // the same unrelated branch thousands of times after repeated intermarriages.
  const reachable = new Map();
  function meeting(a, b) {
    if (a.id === b.id) return SELF_MEET;
    if (!a.height && !b.height) return null;
    let known = reachable.get(a);
    if (!known) reachable.set(a, known = new Map());
    let res = known.get(b);
    if (res !== undefined) return res;
    const left = a.height >= b.height;
    let min = Infinity, max = -Infinity;
    let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity;
    let mask = 0n, maskA = 0n, maskB = 0n;
    let stayA = false, stayB = false;
    for (const {parent,steps} of (left ? a : b).parents) {
      const r = left ? meeting(parent,b) : meeting(a,parent);
      if (!r) continue;
      if (!labelsOnly) {
        known.set(b, SELF_MEET);
        return SELF_MEET;
      }
      const shift = left ? steps : -steps;
      if (r.min + shift < min) min = r.min + shift;
      if (r.max + shift > max) max = r.max + shift;
      const canMask = checkSex && min > -60 && max < 60;
      const bigSteps = canMask ? BigInt(steps) : 0n;
      if (left) {
        if (r.stayB) stayB = true;
        if (r.min + shift < minA) minA = r.min + shift;
        if (r.max + shift > maxA) maxA = r.max + shift;
        if (r.minB < Infinity) {
          if (r.minB + shift < minB) minB = r.minB + shift;
          if (r.maxB + shift > maxB) maxB = r.maxB + shift;
        }
        if (canMask) {
          const shifted = r.mask << bigSteps;
          mask |= shifted;
          maskA |= shifted;
          if (r.maskB) maskB |= r.maskB << bigSteps;
        }
      } else {
        if (r.stayA) stayA = true;
        if (r.min + shift < minB) minB = r.min + shift;
        if (r.max + shift > maxB) maxB = r.max + shift;
        if (r.minA < Infinity) {
          if (r.minA + shift < minA) minA = r.minA + shift;
          if (r.maxA + shift > maxA) maxA = r.maxA + shift;
        }
        if (canMask) {
          const shifted = r.mask >> bigSteps;
          mask |= shifted;
          maskB |= shifted;
          if (r.maskA) maskA |= r.maskA >> bigSteps;
        }
      }
    }
    res = min === Infinity ? null : {min, max, minA, maxA, minB, maxB, mask, maskA, maskB, stayA, stayB};
    known.set(b, res);
    return res;
  }

  const sexCache = new Map();
  function sexBit(id) {
    let bit = sexCache.get(id);
    if (bit === undefined) {
      const sex = graph.parentRoles(id)?.sex;
      bit = sex === 'M' ? 1 : sex === 'F' ? 2 : 4;
      sexCache.set(id, bit);
    }
    return bit;
  }

  const secondIds = new Map([['', 0]]);
  const waitIds = new Map([['', 0]]);
  const kindIds = {undefined:0, '':0, parent:1, adoptive:2, step:3, foster:4};
  function idCode(map, value) {
    let code = map.get(value);
    if (code === undefined) {
      code = map.size;
      map.set(value, code);
    }
    return code;
  }

  // Labels depend on where the paths meet, depths, the reference
  // person's parental side and the children immediately below the meeting.
  // Cache equivalent pairs even after both paths start moving.
  const prefixes = new Map();
  const nodeStride = Math.max(second.start.order + 1, 65536);
  function repeated(left, right, advanceLeft, r) {
    const waiting = advanceLeft ? right : left;
    const canStay = advanceLeft ? r.stayB : r.stayA;
    const waitId = canStay ? waiting.lastId : '';
    const waitStep = canStay ? waiting.lastStep : 0;
    const sId = idCode(secondIds, left.secondId);
    const wId = canStay ? idCode(waitIds, waitId) : 0;
    const pairKey = left.node.order * nodeStride + right.node.order;
    let bucket = prefixes.get(pairKey);
    if (!bucket) prefixes.set(pairKey, bucket = new Map());
    const hasExcl = excluded && (left.hasExcluded || right.hasExcluded) ? 1 : 0;
    let stateKey;
    if (left.depth < 128 && right.depth < 128 && sId < 256 && wId < 4096) {
      const flags = left.depth | (right.depth << 7) | ((left.depth === left.len ? 1 : 0) << 14) |
        ((right.depth === right.len ? 1 : 0) << 15) | ((kindIds[left.kind] || 0) << 16) |
        ((kindIds[right.kind] || 0) << 19) | (waitStep << 22) | (hasExcl << 24);
      stateKey = flags + (sId + wId * 256) * 33554432;
    } else {
      stateKey = [left.depth, right.depth, left.len, right.len, left.secondId,
        left.kind, right.kind, waitId, waitStep, hasExcl].join(',');
    }
    if (!checkSex) {
      if (bucket.has(stateKey)) return true;
      bucket.set(stateKey, true);
      return false;
    }
    let seen = bucket.get(stateKey);
    let changed = !seen;
    if (!seen) bucket.set(stateKey, seen = []);
    // A Spanish, Catalan or Greek label can depend on the sex of one intermediate
    // relative. Keep an example of each possible sex at every generation.
    const lo = !left.depth ? r.minA : !right.depth ? r.minB : r.min;
    const hi = !left.depth ? r.maxA : !right.depth ? r.maxB : r.max;
    if (lo <= hi) {
      const diff = left.depth - right.depth;
      const useMask = r.min > -60 && r.max < 60;
      const shiftMask = useMask ? (!left.depth ? r.maskA : !right.depth ? r.maskB : r.mask) : 0n;
      for (let s = lo; s <= hi; s++) {
        if (useMask && !((shiftMask >> BigInt(s + 64)) & 1n)) continue;
        const gap = diff + s;
        if (!gap) continue;
        const path = gap > 0 ? left : right, i = gap > 0 ? gap : -gap;
        if (path.depth !== path.len || i >= path.len) continue;
        const slot = 2*i + Number(gap < 0);
        const bit = path.sexBits[i];
        if (!(seen[slot] & bit)) {
          seen[slot] |= bit;
          changed = true;
        }
      }
    }
    return !changed;
  }

  function toTrail(path) {
    const trail = new Array(path.len);
    let cur = path;
    for (let i = path.len - 1; i >= 0; i--) {
      trail[i] = cur.lastId;
      cur = cur.prev;
    }
    return trail;
  }
  function toOrder(path) {
    const chars = new Array(path.len);
    let cur = path;
    for (let i = path.len - 1; i >= 0; i--) {
      chars[i] = cur.stepOrder;
      cur = cur.prev;
    }
    return chars.join('');
  }
  const makeStart = node => ({
    node, prev:null, stepOrder:'', lastId:'', secondId:'',
    len:0, depth:0, lastStep:0, kind:undefined, hasExcluded:false,
    sexBits:checkSex ? [] : null
  });
  function stepPaths(path) {
    const next = [];
    const curId = path.node.id;
    const nextLen = path.len + 1;
    const secondId = path.len === 1 ? curId : path.secondId;
    const hasExcluded = path.hasExcluded || (excluded !== undefined && curId === excluded);
    const sexBits = checkSex ? [...path.sexBits, sexBit(curId)] : null;
    for (const {parent, steps, kind, order} of path.node.parents) {
      if (kind && path.kind && !(familyLine(kind) && familyLine(path.kind))) continue;
      next.push({
        node:parent, prev:path, stepOrder:order, lastId:curId, secondId,
        len:nextLen, depth:path.depth + steps, lastStep:steps,
        kind:kind === 'adoptive' ? kind : path.kind || kind,
        hasExcluded, sexBits
      });
    }
    return next;
  }

  // Advance only the higher side. Once two paths meet, every older ancestor
  // would repeat that meeting. Other branches can still meet independently.
  const rawMatches = [];
  const pending = [[makeStart(first.start), makeStart(second.start)]];
  while (pending.length) {
    const [left, right] = pending.pop();
    if (left.node.id === right.node.id) {
      if (rawMatches.length >= limit) throw new RangeError('Too many ancestry paths');
      rawMatches.push([left.node.id, left, right]);
      continue;
    }
    const range = meeting(left.node, right.node);
    if (!range) continue;
    const advanceLeft = left.node.height >= right.node.height;
    if (labelsOnly && repeated(left,right,advanceLeft,range)) continue;
    const next = stepPaths(advanceLeft ? left : right);
    for (let i = next.length - 1; i >= 0; i--) {
      pending.push(advanceLeft ? [next[i], right] : [left, next[i]]);
    }
  }

  const matches = rawMatches.map(([id, l, r]) => [id,
    {node:l.node, order:toOrder(l), trail:toTrail(l), depth:l.depth, lastStep:l.lastStep, kind:l.kind},
    {node:r.node, order:toOrder(r), trail:toTrail(r), depth:r.depth, lastStep:r.lastStep, kind:r.kind}
  ]);
  // Match the original breadth-first order for equally close relationships:
  // first common ancestor, then the order of parent links on either side.
  const compare = (a, b) => a.order.length - b.order.length || (a.order < b.order ? -1 : a.order > b.order ? 1 : 0);
  matches.sort(([,a,b],[,c,d]) => a.node.order - c.node.order || compare(a,c) || compare(b,d));
  yield* matches;
}

function kinshipRoutes(anchor, person, graph, first = ancestryPaths(anchor, graph), second = ancestryPaths(person, graph), labelsOnly = false, excluded, limit = Infinity) {
  const routes = new Map();
  function labelKey(left,right,kind) {
    // Equivalent prefixes may reach the two members of one ancestral
    // couple via different representative trails. Reunite them using the
    // children below that couple and every input to the displayed term.
    const gap = Math.abs(left.depth - right.depth);
    const path = left.depth > right.depth ? left : right;
    const intermediate = (gap > 0 && gap < path.trail.length && path.depth === path.trail.length
      && graph.parentRoles(path.trail[gap])?.sex) || '';
    const hasExcl = excluded ? Number(left.trail.includes(excluded) || right.trail.includes(excluded)) : 0;
    return left.depth + '|' + right.depth + '|' + (kind || '') + '|' + (left.trail[1] || '') + '|' +
      (left.trail.at(-1) || '') + '|' + (right.trail.at(-1) || '') + '|' +
      left.lastStep + '|' + right.lastStep + '|' + intermediate + '|' + hasExcl;
  }
  for (const [id, left, right] of sharedAncestryPaths(first, second, graph, labelsOnly, excluded, limit)) {
    const family = familyLine(left.kind) && familyLine(right.kind);
    if (!family && left.kind && right.kind && (left.kind !== right.kind || left.kind === 'step')) continue;
    const kind = right.kind === 'adoptive' ? right.kind : left.kind || right.kind;
    const up = left.depth, down = right.depth;
    const key = labelsOnly && !first.cyclic && !second.cyclic ? labelKey(left,right,kind)
      : JSON.stringify([up, down, left.trail, right.trail, kind]);
    if (!routes.has(key)) {
      const generationDifference = down - up;
      const cousin = up >= 2 && down >= 2;
      const leftParents = left.lastStep === 1 ? graph.birthParents.get(left.trail.at(-1)) : null;
      const rightParents = right.lastStep === 1 ? graph.birthParents.get(right.trail.at(-1)) : null;
      const half = !kind && leftParents?.length === 2 && rightParents?.length === 2
        && leftParents.filter(parent => rightParents.includes(parent)).length === 1;
      let sharedRole;
      if (half && up === 1 && down === 1) {
        const roles = graph.parentRoles(anchor), other = graph.parentRoles(person);
        sharedRole = ['father', 'mother'].find(role => roles?.[role] === id && other?.[role] === id);
      }
      routes.set(key, {up, down, generationDifference, distance: up + down, half, sharedRole, kind,
        degree: cousin ? Math.min(up, down) - 1 : null,
        removals: cousin ? Math.abs(generationDifference) : null,
        first: left.trail, second: right.trail, ancestors: new Set()});
    }
    routes.get(key).ancestors.add(id);
  }
  const ordered = Array.from(routes.values()).sort((a, b) => a.distance - b.distance || a.up - b.up);
  const birth = ordered.filter(route => !route.kind);
  if (!birth.length) return ordered.filter(route => familyLine(route.kind) || route.distance === ordered[0].distance);
  // Both couples must be documented and distinct. Two paths to the same
  // grandparents (pedigree collapse) do not make two people double cousins.
  const cousins = birth.filter(route => route.degree && route.ancestors.size === 2);
  // Repeated paths through one couple are equivalent for the double-cousin test.
  const groups = new Map();
  for (const route of cousins) {
    const key = route.up + ',' + route.down;
    if (!groups.has(key)) groups.set(key, new Map());
    const pair = route.first.at(-1) + '|' + route.second.at(-1);
    groups.get(key).set(pair,route);
  }
  for (const route of cousins) {
    const candidates = groups.get(route.up + ',' + route.down);
    route.double = false;
    for (const other of candidates.values()) {
      if (route.first.at(-1) === other.first.at(-1) || route.second.at(-1) === other.second.at(-1)) continue;
      if ([...route.ancestors].some(id => other.ancestors.has(id))) continue;
      route.double = true;
      break;
    }
  }
  // Birth and adoptive paths can describe different relationships to the same person.
  return ordered.filter(route => !route.kind || familyLine(route.kind) || route.distance === 1);
}

function kinshipForm(sex, male, female, neutral) {
  return sex === 'M' ? male : sex === 'F' ? female : neutral;
}

// Each language names the same routes. IDs, common ancestors and DNA
// estimates are independent of the language used for display.
const kinshipLanguages = {
  es: spanishKinship,
  ca: catalanKinship,
  el: greekKinship,
  ru: {
    term: (route,sex) => russianKinshipTerm(route,sex),
    partner: russianPartnerTerm, affinity: russianAffinity, association: russianAssociation,
    coParent: sex => kinshipForm(sex,'сват','сватья','сват или сватья'), coInLaw: russianCoInLaw
  }
};

function kinshipTerm(route, sex, graph) {
  if (route.kind === 'parent') route = {...route,kind:undefined};
  const language = kinshipLanguages[viewerLanguage];
  if (language) return language.term(route, sex, graph);
  const {up, down, half, degree, removals, double, side, kind} = route;
  const form = (male, female, neutral) => kinshipForm(sex, male, female, neutral);
  const step = kind === 'step' ? 'step' : '';
  const family = kind === 'adoptive' ? (up ? 'adoptive ' : 'adopted ') : kind === 'foster' ? 'foster ' : '';
  const prefix = (side ? side + ' ' : '') + family;
  const sibling = half ? 'half-' : step;
  if (!up && !down) return 'Same person';
  if (!down) return prefix + (up === 1 ? step + form('father', 'mother', 'parent')
    : greatPrefix(up - 2) + step + form('grandfather', 'grandmother', 'grandparent'));
  if (!up) return prefix + (down === 1 ? step + form('son', 'daughter', 'child')
    : greatPrefix(down - 2) + step + form('grandson', 'granddaughter', 'grandchild'));
  if (up === 1 && down === 1) return prefix + sibling + form('brother', 'sister', 'sibling');
  if (down === 1 || up === 1) {
    const elder = down === 1;
    const depth = Math.max(up, down) - 2;
    const term = elder ? form('uncle','aunt','') : form('nephew','niece','');
    if (term) return prefix + greatPrefix(depth, half) + step + term;
    if (elder && !depth && side) return (side === 'maternal' ? 'mother’s ' : 'father’s ') + sibling + 'sibling';
    const generation = depth ? greatPrefix(depth - 1) + 'grand' : '';
    return prefix + (elder ? generation + 'parent’s ' + sibling + 'sibling'
      : sibling + 'sibling’s ' + generation + 'child');
  }
  const removal = ['once', 'twice', 'three times'][removals - 1] || removals + ' times';
  const qualifier = double ? 'double ' : half ? 'half ' : step ? 'step ' : '';
  return prefix + qualifier + kinshipOrdinal(degree) + ' cousin' + (removals ? ' ' + removal + ' removed' : '');
}

function kinshipSide(route, anchor, graph) {
  if (route.double || route.kind) return;
  const roles = graph.parentRoles(anchor);
  const parent = route.up > 1 && route.first[1];
  if (route.sharedRole === 'father' || (parent && parent === roles?.father)) return 'paternal';
  if (route.sharedRole === 'mother' || (parent && parent === roles?.mother)) return 'maternal';
}

function partnerTerm(status, sex) {
  const language = kinshipLanguages[viewerLanguage];
  if (language) return language.partner(status, sex);
  const spouse = kinshipForm(sex, 'husband', 'wife', 'spouse');
  switch (status) {
    case 'married': return spouse;
    case 'former': return 'former ' + spouse;
    case 'late': return 'late ' + spouse;
    case 'survivor': return kinshipForm(sex, 'widower', 'widow', 'surviving spouse');
    case 'engaged': return kinshipForm(sex, 'fiancé', 'fiancée', 'engaged partner');
    default: return 'partner';
  }
}

// Translations can distinguish intermediate relatives within one relationship.
// Keep every wording, but count the relationship once in every language.
function relationshipKey(route) {
  return [route.up, route.down, route.kind, !!route.half, !!route.double, route.side];
}

// A collapsed card needs the nearest relationship and a count. In an
// intermarried pedigree many cards share the same pairs of ancestors. Cache
// their first meetings once, without building trails or translated strings
// for every generation on every card.
function kinshipCardIndex(anchor, graph) {
  // Use the same parent-before-child order as the DNA calculation. A
  // cycle leaves part of the graph unordered.
  const siblingGroups = [];
  const siblingSeen = new Set();
  for (const links of graph.parents.values()) {
    for (const [p, n] of links) {
      if (n === 1 && p.startsWith('siblings-') && !siblingSeen.has(p)) {
        siblingSeen.add(p);
        siblingGroups.push(p);
      }
    }
  }
  const ids = [null, ...siblingGroups, ...graph.birthOrder];
  const index = new Map(ids.map((id,i) => [id,i]));
  const parents = ids.map(id => {
    if (!id || id.startsWith('siblings-')) return [];
    const bp = graph.birthParents.get(id) || [];
    if (bp.length) return bp.map(p => index.get(p));
    const raw = graph.parents.get(id) || [];
    if (raw.length === 1 && raw[0][1] === 1 && raw[0][0].startsWith('siblings-')) return [index.get(raw[0][0])];
    return [];
  });
  // Shortcuts and mixed parentage need the full path rules. Limit that
  // fallback to the affected lines, even when several trees are combined.
  // Step paths are discarded when a birth route exists, except for
  // immediate step-parents and stepchildren (handled below).
  const complex = new Set(), hasStep = new Set();
  for (const id of graph.birthParents.keys()) {
    if (!index.has(id)) complex.add(id);
  }
  for (const [id,links] of graph.parents) {
    const mapped = parents[index.get(id)];
    if (!mapped || links.length !== mapped.length || links.length > 2
      || links.some(([p,n]) => n !== 1 || !mapped.includes(index.get(p)))) complex.add(id);
  }
  for (const [id,links] of graph.familyParents) {
    for (const kind of links.values()) {
      if (kind !== 'step') complex.add(id);
      else hasStep.add(id);
    }
  }
  for (const id of complex) {
    for (const [child] of graph.children.get(id) || []) complex.add(child);
    for (const child of graph.familyChildren.get(id) || []) complex.add(child);
  }
  for (const id of hasStep) {
    for (const [child] of graph.children.get(id) || []) hasStep.add(child);
    for (const child of graph.familyChildren.get(id) || []) hasStep.add(child);
  }
  const heights = [0];
  const sigLo = new Uint32Array(ids.length), sigHi = new Uint32Array(ids.length);
  for (let i = 1; i < ids.length; i++) {
    const group = parents[i];
    if (!group.length) {
      heights.push(0);
      const bit = i & 63;
      if (bit < 32) sigLo[i] = 1 << bit;
      else sigHi[i] = 1 << (bit - 32);
    } else {
      let h = 0, lo = 0, hi = 0;
      for (const p of group) {
        if (heights[p] + 1 > h) h = heights[p] + 1;
        lo |= sigLo[p];
        hi |= sigHi[p];
      }
      heights.push(h);
      sigLo[i] = lo;
      sigHi[i] = hi;
    }
  }
  // Index full-graph ancestors and exact per-anchor reachability so
  // unrelated pairs and non-matching step branches prune with zero collisions.
  const allIds = [null], allIndex = new Map();
  const birthParentsAll = [[]], famParentsAll = [[]];
  const birthChildrenAll = [[]], famChildrenAll = [[]];
  function ensureAllNode(id) {
    let idx = allIndex.get(id);
    if (idx === undefined) {
      idx = allIds.length;
      allIds.push(id);
      allIndex.set(id, idx);
      birthParentsAll.push([]);
      famParentsAll.push([]);
      birthChildrenAll.push([]);
      famChildrenAll.push([]);
    }
    return idx;
  }
  for (const [childId, links] of graph.parents) {
    const c = ensureAllNode(childId);
    for (const [parentId, steps] of links) {
      if (steps === 2 && hasIntermediateParent(graph, parentId, childId)) continue;
      const p = ensureAllNode(parentId);
      birthParentsAll[c].push(p);
      birthChildrenAll[p].push(c);
    }
  }
  for (const [childId, links] of graph.familyParents) {
    const c = ensureAllNode(childId);
    for (const [parentId, kind] of links) {
      if (kind === 'unspecified' || kind === 'surrogate') continue;
      const p = ensureAllNode(parentId);
      famParentsAll[c].push(p);
      famChildrenAll[p].push(c);
    }
  }
  const remAll = new Int32Array(allIds.length);
  const topoAll = [];
  for (let i = 1; i < allIds.length; i++) {
    remAll[i] = birthParentsAll[i].length + famParentsAll[i].length;
    if (!remAll[i]) topoAll.push(i);
  }
  const fullHeights = new Int32Array(allIds.length);
  for (let head = 0; head < topoAll.length; head++) {
    const p = topoAll[head], nextH = fullHeights[p] + 1;
    for (const list of [birthChildrenAll[p], famChildrenAll[p]]) {
      for (let k = 0; k < list.length; k++) {
        const c = list[k];
        if (nextH > fullHeights[c]) fullHeights[c] = nextH;
        if (--remAll[c] === 0) topoAll.push(c);
      }
    }
  }
  const allAcyclic = topoAll.length === allIds.length - 1;
  const reachCache = new Map();
  function reachFor(a) {
    let state = reachCache.get(a);
    if (state !== undefined) return state;
    const ai = allIndex.get(a);
    if (!ai) {
      reachCache.set(a, null);
      return null;
    }
    const anc = new Uint8Array(allIds.length);
    anc[ai] = 1;
    const upQueue = [ai];
    for (let head = 0; head < upQueue.length; head++) {
      const u = upQueue[head], bits = anc[u];
      const bps = birthParentsAll[u];
      for (let k = 0; k < bps.length; k++) {
        const p = bps[k], next = anc[p] | bits;
        if (next !== anc[p]) { anc[p] = next; upQueue.push(p); }
      }
      const fps = famParentsAll[u];
      for (let k = 0; k < fps.length; k++) {
        const p = fps[k], next = anc[p] | 2;
        if (next !== anc[p]) { anc[p] = next; upQueue.push(p); }
      }
    }
    state = new Uint8Array(allIds.length);
    const downQueue = [];
    for (let i = 0; i < upQueue.length; i++) {
      const u = upQueue[i];
      state[u] = anc[u];
      downQueue.push(u);
    }
    for (let head = 0; head < downQueue.length; head++) {
      const u = downQueue[head], bits = state[u];
      const bcs = birthChildrenAll[u];
      for (let k = 0; k < bcs.length; k++) {
        const c = bcs[k], next = state[c] | bits;
        if (next !== state[c]) { state[c] = next; downQueue.push(c); }
      }
      const fcs = famChildrenAll[u];
      for (let k = 0; k < fcs.length; k++) {
        const c = fcs[k], next = state[c] | 2;
        if (next !== state[c]) { state[c] = next; downQueue.push(c); }
      }
    }
    reachCache.set(a, state);
    return state;
  }
  // Collapse the two children below a meeting into their shared ancestral
  // couple as soon as both sides have stepped at least once.
  const forks = [null];
  const forkByPair = new Map(), forkIdByShape = new Map();
  function forkFor(leftIdx, rightIdx) {
    const pair = leftIdx * ids.length + rightIdx;
    let id = forkByPair.get(pair);
    if (id !== undefined) return id;
    const left = parents[leftIdx], right = parents[rightIdx];
    const [x,y] = left.filter(p => right.includes(p)).sort((a,b) => a-b);
    const half = !y && left.length === 2 && right.length === 2;
    const shapeKey = (x * ids.length + (y || 0)) * 2 + Number(half);
    id = forkIdByShape.get(shapeKey);
    if (id === undefined) {
      id = forks.length;
      forks.push({x, y, half, id});
      forkIdByShape.set(shapeKey, id);
    }
    forkByPair.set(pair, id);
    return id;
  }
  // Pack each result into one exact integer. The low two digits in base H
  // are the generation counts. Above them keep the active child or fork ID,
  // then the reference person's parental side.
  const N = ids.length, H = 1 + heights.reduce((a,b) => Math.max(a,b),0);
  const stride = H*H, maxPayload = 4*N, sideStride = maxPayload*stride;
  if (!Number.isSafeInteger(3*sideStride)) return;
  const root = index.get(anchor), roles = graph.parentRoles(anchor);
  const fatherIdx = roles?.father ? index.get(roles.father) : -1;
  const motherIdx = roles?.mother ? index.get(roles.mother) : -1;
  const EMPTY = [];
  const memo = new Map();
  function meetings(a,b) {
    if (!a || !b) return EMPTY;
    if (a === b) return [0];
    if (((sigLo[a] & sigLo[b]) | (sigHi[a] & sigHi[b])) === 0) return EMPTY;
    const pair = a*N+b;
    const cached = memo.get(pair);
    if (cached !== undefined) return cached;
    const advance = heights[a] >= heights[b];
    const ps = parents[advance ? a : b];
    let found = null;
    for (let k = 0; k < ps.length; k++) {
      const p = ps[k];
      const sub = advance ? meetings(p,b) : meetings(a,p);
      if (!sub.length) continue;
      found ??= new Set();
      const sideAdd = advance && a === root ? (p === fatherIdx ? sideStride : p === motherIdx ? 2*sideStride : 0) : 0;
      for (let j = 0; j < sub.length; j++) {
        const code = sub[j];
        const depths = code % stride, up = depths % H, down = (depths-up)/H;
        let next;
        if (advance) {
          if (!up) {
            const payload = down ? N + forkFor(a, Math.floor(code/stride) % maxPayload) : a;
            next = depths + 1 + payload*stride;
          } else {
            next = code + 1 + sideAdd;
          }
        } else {
          if (!down) {
            const sidePart = Math.floor(code/sideStride) * sideStride;
            const oldPayload = Math.floor((code % sideStride)/stride);
            const payload = up ? N + forkFor(oldPayload, b) : b;
            next = sidePart + payload*stride + depths + H;
          } else {
            next = code + H;
          }
        }
        found.add(next);
      }
    }
    const result = found ? Array.from(found) : EMPTY;
    memo.set(pair,result);
    return result;
  }

  function summarize(a,b,affinity) {
    const reachBits = a === b ? 1 : (allAcyclic ? (reachFor(a)?.[allIndex.get(b) || 0] || 0) : 3);
    if (!reachBits) return {count:0,targets:null};
    if (complex.has(a) || complex.has(b)) return;
    if (graph.familyParents.get(a)?.has(b) || graph.familyParents.get(b)?.has(a)) return;
    const codes = meetings(index.get(a),index.get(b));
    if (!codes.length) {
      return (reachBits & 2) === 0 ? {count:0,targets:null} : undefined;
    }
    let distance = Infinity, bestUp = Infinity;
    const targets = new Set(), couples = new Map();
    const groups = new Map();
    for (let i = 0; i < codes.length; i++) {
      const code = codes[i];
      const depths = code % stride, up = depths % H, down = (depths-up)/H;
      if (affinity && (affinity.fromAnchor ? !up : !down)) continue;
      const side = Math.floor(code/sideStride);
      const payload = Math.floor((code % sideStride)/stride);
      const family = up && down ? forks[payload - N] : null;
      if (up+down < distance || (up+down === distance && up < bestUp)) {
        distance = up+down;
        bestUp = up;
        targets.clear();
      }
      if (up+down === distance && up === bestUp) {
        targets.add(family ? ids[family.x] : up ? b : a);
        if (family?.y) targets.add(ids[family.y]);
      }
      const group = (family ? family.id : 0)*stride + depths;
      let entry = groups.get(group);
      if (!entry) {
        const half = !!family?.half;
        entry = {up,down,depths,family,half,sideMask:0,sideCount:0};
        groups.set(group,entry);
        if (family?.y && up >= 2 && down >= 2) {
          let list = couples.get(depths);
          if (!list) couples.set(depths, list = []);
          list.push(family);
        }
      }
      const bit = 1 << side;
      if (!(entry.sideMask & bit)) {
        entry.sideMask |= bit;
        entry.sideCount++;
      }
    }
    let count = 0;
    for (const {up,down,depths,family,half,sideCount} of groups.values()) {
      // As in kinshipRoutes, two independent couples make double cousins.
      // Only those labels omit the reference person's parental side.
      const double = Boolean(family?.y && couples.get(depths)?.some(({x,y}) =>
        x !== family.x && x !== family.y && y !== family.x && y !== family.y));
      if (affinity) affinity.record({up,down,half,double});
      count += double ? 1 : sideCount;
    }
    const bestDown = count ? distance - bestUp : 0;
    return {count,targets,bestUp,bestDown};
  }
  function nearestBirthPaths(person, targets, maxDepth) {
    if (!allAcyclic) return null;
    const makeNode = (id, order) => ({
      id, order, height:fullHeights[allIndex.get(id)] || 0, parents:[]
    });
    if (!maxDepth) return {start:makeNode(person, 0), rejoins:false, cyclic:false};
    const nodes = new Map([[person, makeNode(person, 0)]]);
    let frontier = [nodes.get(person)];
    for (let depth = 0; depth < maxDepth && frontier.length; depth++) {
      const lastStep = depth + 1 === maxDepth;
      const next = [];
      for (let i = 0; i < frontier.length; i++) {
        const child = frontier[i];
        const links = graph.parents.get(child.id) || [];
        for (let k = 0; k < links.length; k++) {
          const [parentId, steps] = links[k];
          if (lastStep && !targets.has(parentId)) continue;
          let parent = nodes.get(parentId);
          if (!parent) {
            parent = makeNode(parentId, nodes.size);
            nodes.set(parentId, parent);
            if (!lastStep) next.push(parent);
          }
          child.parents.push({parent, steps, kind:undefined, order:String.fromCharCode(k)});
        }
      }
      frontier = next;
    }
    return nearestAncestry({start:nodes.get(person), rejoins:false, cyclic:false}, targets);
  }
  const pathsCache = new Map();
  const anchorNearestCache = new Map();
  function nearestAnchorPaths(anchorPaths, targets) {
    const key = targets.size === 1 ? targets.values().next().value : [...targets].join(',');
    let cached = anchorNearestCache.get(key);
    if (!cached) {
      cached = nearestAncestry(anchorPaths, targets);
      anchorNearestCache.set(key, cached);
    }
    return cached;
  }
  function preview(person,sex,nameFor,paths) {
    if (paths && !pathsCache.has(anchor)) pathsCache.set(anchor, paths);
    const counts = {summarize,nearestBirthPaths,nearestAnchorPaths,pathsCache,extra:0};
    const labels = distinctKinshipLabels(kinshipLabels(anchor,person,graph,sex,nameFor,paths,true,undefined,counts));
    if (!labels.length) return [];
    const {term,description} = labels[0];
    return [{term,description,more:labels.length-1+counts.extra}];
  }
  return {preview, summarize, clear() { memo.clear(); pathsCache.clear(); anchorNearestCache.clear(); reachCache.clear(); }};
}

// Retain the original parent and ancestor order for ties and all trails
// to the nearest common ancestors, including translated wording variants.
function nearestAncestry(paths, targets, excluded) {
  const memo = new Map();
  function visit(node) {
    if (memo.has(node)) return memo.get(node);
    const copy = {...node, parents:[]};
    let distance = targets.has(node.id) ? 0 : Infinity;
    if (distance) for (const link of node.parents) {
      if (link.kind || link.parent.id === excluded) continue;
      const parent = visit(link.parent);
      if (!parent || parent.distance + 1 > distance) continue;
      if (parent.distance + 1 < distance) copy.parents.length = 0;
      distance = parent.distance + 1;
      copy.parents.push({...link,parent:parent.node});
    }
    const result = distance === Infinity ? null : {node:copy,distance};
    memo.set(node,result);
    return result;
  }
  return {...paths,start:visit(paths.start).node};
}

// Follow a partner link on either end of an ordinary kinship path. A partner's
// descendant or an ancestor's partner requires independent stepfamily evidence.
function affinityTerms(anchor, person, graph, sex, paths, preview) {
  const partners = id => graph.partners.get(id) || [];
  const parents = id => graph.birthParents.get(id) || [];
  const children = id => (graph.children.get(id) || []).filter(([, depth]) => depth === 1).map(([child]) => child);
  const siblings = id => (graph.parents.get(id) || []).filter(([, depth]) => depth === 1)
    .flatMap(([parent]) => children(parent)).filter(other => other !== id);
  const language = kinshipLanguages[viewerLanguage];
  const terms = new Map(), keys = preview && new Set();
  function record(key, term, distance = 0) {
    const id = JSON.stringify(key);
    keys?.add(id);
    if (!terms.has(id)) terms.set(id, {distance, variants:new Set()});
    terms.get(id).variants.add(term);
  }
  function orderedTerms() {
    if (preview) preview.extra += keys.size - terms.size;
    return [...terms.values()].sort((a,b) => a.distance - b.distance)
      .map(entry => [...entry.variants].join(' / '));
  }
  function through(spouse, fromAnchor) {
    const a = fromAnchor ? spouse : anchor, b = fromAnchor ? person : spouse;
    const union = graph.unions.get((fromAnchor ? anchor : person) + ',' + spouse);
    if (union === 'engaged') return;
    // In-law labels ignore paths through the other spouse. Keep those
    // paths distinguishable when condensing otherwise equivalent routes.
    const excluded = fromAnchor ? anchor : person;
    const former = union === 'former';
    // Affinity is only reached when the endpoints have no shared ancestry.
    // A birth route via the excluded spouse would itself imply shared ancestry.
    const summary = preview?.summarize(a,b,{fromAnchor,record(route) {
      keys.add(JSON.stringify([former, ...relationshipKey(route)]));
    }});
    if (summary && !summary.count) return;
    // A partner can also be a direct ancestor. Exclude that direct path
    // before choosing the shortest remaining path on each side.
    const routes = summary ? kinshipRoutes(a,b,graph,
      nearestAncestry(paths(a),summary.targets,fromAnchor ? undefined : b),
      nearestAncestry(paths(b),summary.targets,fromAnchor ? a : undefined),true,excluded)
      : kinshipRoutes(a, b, graph, paths(a), paths(b), true, excluded);
    const prefix = former ? 'former ' : '';
    for (const route of routes) {
      const {up, down} = route;
      if (fromAnchor ? !up : !down) continue;
      if (route.first.includes(excluded) || route.second.includes(excluded) || route.ancestors.has(excluded)) continue;
      const suffix = !up || !down || (up === 1 && down === 1) ? '-in-law' : ' by marriage';
      const term = language ? language.affinity(route, sex, graph.parentRoles(spouse)?.sex, fromAnchor, union, graph)
        : prefix + kinshipTerm(route, sex) + suffix;
      record([former, ...relationshipKey(route)], term, route.distance);
    }
  }
  for (const spouse of partners(anchor)) through(spouse, true);
  for (const spouse of partners(person)) through(spouse, false);
  // The closest in-law may be connected through a later partner record.
  if (terms.size) return orderedTerms();
  if (children(anchor).some(child => [...partners(child)].some(spouse => parents(spouse).includes(person)))) {
    record(['coParent'], language ? language.coParent(sex)
      : kinshipForm(sex,'father','mother','parent') + ' of child’s partner');
  }
  // Two siblings' partners, or the siblings of two partners.
  function coInLaw(a, b, partnersOfSiblings) {
    if (new Set([anchor, person, a, b]).size < 4) return;
    const former = graph.unions.get(anchor + ',' + a) === 'former' || graph.unions.get(person + ',' + b) === 'former'
      || graph.unions.get(a + ',' + b) === 'former';
    record(['coInLaw', former], language ? language.coInLaw(sex, former, partnersOfSiblings, graph.parentRoles(a)?.sex, graph.parentRoles(b)?.sex)
      : (former ? 'former ' : '') + kinshipForm(sex,'co-brother-in-law','co-sister-in-law','co-sibling-in-law'));
  }
  for (const a of partners(anchor)) {
    for (const b of partners(person)) if (siblings(a).includes(b)) coInLaw(a, b, true);
  }
  for (const a of siblings(anchor)) {
    for (const b of partners(a)) if (siblings(b).includes(person)) coInLaw(a, b, false);
  }
  return orderedTerms();
}

function contributionTerm(graph, parent, child, reverse = false) {
  const donor = graph.donors?.get(parent+','+child);
  if (donor) return reverse ? 'donor-conceived child' : donor;
  if (graph.familyParents.get(child)?.get(parent) === 'surrogate') {
    return reverse ? 'child carried by surrogate' : 'gestational carrier';
  }
}

function describeKinship(route, anchor, graph, sex, nameFor = () => '') {
  const via = route.up && route.down ? Array.from(route.ancestors, nameFor).filter(Boolean) : [];
  const suffix = via.length ? uiBeforeName(' via ', uiNames(via)) : '';
  const side = kinshipSide(route, anchor, graph);
  const role = route.distance === 1 && (route.up
    ? contributionTerm(graph,route.ancestors.values().next().value,anchor)
    : contributionTerm(graph,anchor,route.second[0],true));
  const term = role ? ui(role) : kinshipTerm({...route, side}, sex, graph);
  const description = term + ' (' + route.up + ui(' up') + ', ' + route.down + ui(' down') + ')' + suffix;
  return {...route, side, term, via, description};
}

// Follow only the selected paths for labels, keeping both recorded parents
// for half-sibling tests even when a parent is outside this diagram.
function focusedKinshipGraph(graph,edges) {
  const {parentRoles,birthParents,unions,roles,donors} = graph;
  return {...makeKinshipGraph(edges,[],parentRoles),birthParents,unions,roles,donors};
}

function kinshipLabels(anchor, person, graph, sex, nameFor = () => '', anchorPaths, labelsOnly = false, personPaths, preview) {
  const cache = preview?.pathsCache || new Map();
  if (anchorPaths) cache.set(anchor, anchorPaths);
  if (personPaths) cache.set(person, personPaths);
  function paths(id) {
    if (!cache.has(id)) cache.set(id, ancestryPaths(id, graph, true));
    return cache.get(id);
  }
  const partners = graph.partners.get(anchor)?.has(person);
  const summary = preview?.summarize(anchor,person);
  const routes = summary ? (summary.count ? kinshipRoutes(anchor,person,graph,
    preview?.nearestAnchorPaths ? preview.nearestAnchorPaths(paths(anchor),summary.targets)
      : nearestAncestry(paths(anchor),summary.targets),
    (!personPaths && preview?.nearestBirthPaths?.(person,summary.targets,summary.bestDown))
      || nearestAncestry(paths(person),summary.targets),true) : [])
    : kinshipRoutes(anchor, person, graph, paths(anchor), paths(person), labelsOnly);
  const labels = routes.filter(route => !partners || !route.kind || familyLine(route.kind))
    .map(route => describeKinship(route, anchor, graph, sex, nameFor));
  if (summary) preview.extra += summary.count - distinctKinshipLabels(labels).length;
  if (anchor === person) return labels;
  const key = anchor + ',' + person;
  const add = term => labels.push({term, description:term});
  if (graph.familyParents.get(anchor)?.get(person) === 'surrogate') add(ui(contributionTerm(graph,person,anchor)));
  if (graph.familyParents.get(person)?.get(anchor) === 'surrogate') add(ui(contributionTerm(graph,anchor,person,true)));
  if (graph.conflicts.some(([a,b]) => (a === anchor && b === person) || (b === anchor && a === person))) {
    add(ui('Conflicting parentage'));
  }
  // Keep the recorded partnership first, even when the same two people
  // are related through many ancestors. The routes retain their distance order.
  if (partners) {
    const term = partnerTerm(graph.unions.get(key), sex);
    labels.unshift({term, description:term});
  } else if (!labels.length) {
    for (const term of affinityTerms(anchor, person, graph, sex, paths, preview)) add(term);
  }
  const language = kinshipLanguages[viewerLanguage];
  for (const role of graph.roles.get(key) || []) {
    if (language) add(language.association(role, sex));
    else if (role === 'godparent') add(kinshipForm(sex,'godfather','godmother','godparent'));
    else if (role === 'godchild') add(kinshipForm(sex,'godson','goddaughter','godchild'));
    else if (/\b(twin|triplet|quadruplet|quintuplet|sextuplet)$/.test(role)) {
      add(role + kinshipForm(sex, ' brother',' sister',''));
    } else add(role);
  }
  return labels;
}

function distinctKinshipLabels(relationships) {
  const groups = new Map();
  for (const label of relationships) {
    // Partners, associations and in-laws are already grouped by their records.
    const key = label.ancestors
      ? JSON.stringify([...relationshipKey(label), [...label.ancestors].sort()])
      : label;
    if (!groups.has(key)) groups.set(key, {label, variants:new Set()});
    groups.get(key).variants.add(label.term);
  }
  return Array.from(groups.values(), ({label, variants}) => {
    if (variants.size === 1) return label;
    const term = [...variants].join(' / ');
    return {...label, term, description:term + label.description.slice(label.term.length)};
  });
}

function addFirstDegreeRelatives(direct, graph, addEdge, placeRelative) {
  function* childrenOf(parent) {
    for (const [child, steps] of graph.children.get(parent) || []) if (steps === 1) yield child;
    for (const child of graph.familyChildren.get(parent) || []) {
      if (familyLine(graph.familyParents.get(child).get(parent))) yield child;
    }
  }
  for (const id of direct) {
    if (!id.startsWith('person-')) continue;
    const parents = [...(graph.birthParents.get(id) || [])];
    for (const [parent, kind] of graph.familyParents.get(id) || []) {
      if (familyLine(kind)) parents.push(parent);
    }
    // A full sibling shares two parents, including those in an adoptive family.
    const shared = new Map();
    for (const parent of parents) {
      addEdge(parent, id, 1);
      placeRelative(parent, id);
      if (parents.length < 2) continue;
      for (const sibling of childrenOf(parent)) {
        if (sibling === id) continue;
        if (!shared.has(sibling)) shared.set(sibling,[]);
        shared.get(sibling).push(parent);
      }
    }
    for (const [sibling, common] of shared) {
      if (common.length < 2) continue;
      for (const parent of common) addEdge(parent, sibling, 1);
      placeRelative(sibling, id);
    }
    for (const child of childrenOf(id)) {
      addEdge(id, child, 1);
      placeRelative(child, id);
    }
  }
}

function kinshipLayers(direct, graph, degree, addEdge = () => {}, placeRelative = () => {}) {
  const reached = new Set(direct);
  const layers = [];
  let frontier = reached;
  for (let step = 0; step < degree; step++) {
    const next = new Set();
    addFirstDegreeRelatives(frontier, graph, addEdge, (id, origin) => {
      if (reached.has(id)) return;
      next.add(id);
      placeRelative(id, origin);
    });
    layers.push(next);
    for (const id of next) reached.add(id);
    frontier = next;
  }
  return layers;
}

// A person whose only connection is one partner can use that partner's
// family for the drawing. Never add those relatives to the person's ancestry.
function partnerBranchRoots(graph, families) {
  const connected = new Set([...graph.parents.keys(), ...graph.children.keys()]);
  // Include placements and sibling groups missing from the birth graph.
  for (const [partners, children] of families) {
    if (!children.length || partners.length + children.length < 2) continue;
    for (const id of partners) connected.add(id);
    for (const id of children) connected.add(id);
  }
  const roots = new Map();
  for (const [id, partners] of graph.partners) {
    if (partners.size !== 1 || connected.has(id)) continue;
    const [partner] = partners;
    if (connected.has(partner) || graph.partners.get(partner).size > 1) roots.set(id, partner);
  }
  return roots;
}

function directKinshipScopes(anchor, graph, families, excludeInLaws = false) {
  const parents = new Map(), children = new Map();
  const links = [];
  function addLink(parent, child, steps) {
    if (!parents.has(child)) parents.set(child, []);
    if (!children.has(parent)) children.set(parent, []);
    parents.get(child).push([parent, steps]);
    children.get(parent).push([child, steps]);
    links.push([parent, child, steps]);
  }
  for (const [index, [partners, members]] of families.entries()) {
    const origins = partners.length ? partners : ['siblings-' + index];
    for (const child of members) {
      for (const parent of origins) addLink(parent, child, 1);
    }
  }
  for (const [parent, descendants] of graph.children) {
    for (const [child, steps] of descendants) {
      if (steps === 2) addLink(parent, child, steps);
    }
  }
  // Follow ascent and descent independently, as in the ordinary direct view.
  const ancestors = kinshipDistances([[anchor, 0]], parents);
  const direct = [...ancestors.keys(), ...kinshipDistances([[anchor, 0]], children).keys()]
    .filter(id => id.startsWith('person-'));
  const people = new Set(direct);
  for (const [partners, members] of families) {
    if (members.includes(anchor)) members.forEach(id => people.add(id));
    if (members.length && partners.includes(anchor)) partners.forEach(id => people.add(id));
  }
  const selections = [people];
  for (const layer of kinshipLayers(direct, graph, 5)) {
    selections.push(new Set([...selections.at(-1), ...layer]));
  }
  // Intersect each original degree with the reference person's family.
  // Never widen the degree or drop a partner who is also a relative.
  if (excludeInLaws) {
    const relatives = kinshipDistances(ancestors,children);
    for (const visible of selections) {
      for (const id of visible) if (!relatives.has(id)) visible.delete(id);
    }
  }
  return selections.map(visible => {
    const count = visible.size;
    let builtEdges = null;
    return {
      people: visible,
      count,
      common: new Set(),
      sides: new Map(),
      get edges() {
        if (builtEdges) return builtEdges;
        for (const [index, [partners, members]] of families.entries()) {
          if (!partners.length && members.filter(id => visible.has(id)).length >= 2) visible.add('siblings-' + index);
        }
        const edges = new Map();
        for (const [parent, child, steps] of links) {
          if (!visible.has(parent) || !visible.has(child)) continue;
          if (steps === 2 && parents.get(child).some(([id, depth]) => depth === 1 && visible.has(id)
            && parents.get(id)?.some(([elder, firstStep]) => firstStep === 1 && elder === parent))) continue;
          edges.set([parent, child, steps].join(','), [parent, child, steps]);
        }
        builtEdges = Array.from(edges.values());
        return builtEdges;
      }
    };
  });
}

function recentKinshipPeople(people, branchFamilies, associations, withoutDeath) {
  const seeds = new Set([...people].filter(id => withoutDeath.has(id)));
  if (!seeds.size) return new Set();
  const parents = new Map(), neighbours = new Map();
  const addSet = (map, key, val) => {
    if (!map.has(key)) map.set(key, new Set());
    map.get(key).add(val);
  };
  for (const [idx, partners, children] of branchFamilies) {
    const ancestors = partners.length ? partners : ['fam-' + idx];
    for (const child of children) {
      for (const anc of ancestors) addSet(parents, child, anc);
    }
    if (partners.length === 2 && seeds.has(partners[0]) && seeds.has(partners[1])) {
      addSet(neighbours, partners[0], partners[1]);
      addSet(neighbours, partners[1], partners[0]);
    }
  }
  for (const [elder, younger] of associations) addSet(parents, younger, elder);

  const pending = [...seeds], seen = new Set(seeds);
  while (pending.length) {
    const child = pending.pop();
    for (const parent of parents.get(child) || []) {
      addSet(neighbours, child, parent);
      addSet(neighbours, parent, child);
      if (!seen.has(parent)) {
        seen.add(parent);
        pending.push(parent);
      }
    }
  }

  const sortedSeeds = [...seeds].sort();
  const queue = [...sortedSeeds];
  const root = new Map(sortedSeeds.map(s => [s, s]));
  const distance = new Map(sortedSeeds.map(s => [s, 0]));
  const previous = new Map();
  const meetings = [];
  for (let head = 0; head < queue.length; head++) {
    const person = queue[head];
    const peers = [...(neighbours.get(person) || [])].sort();
    for (const other of peers) {
      if (!root.has(other)) {
        root.set(other, root.get(person));
        distance.set(other, distance.get(person) + 1);
        previous.set(other, person);
        queue.push(other);
      } else if (root.get(other) !== root.get(person)) {
        meetings.push([distance.get(person) + distance.get(other) + 1, person, other]);
      }
    }
  }
  meetings.sort((x, y) => x[0] - y[0] || (x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : (x[2] < y[2] ? -1 : x[2] > y[2] ? 1 : 0)));
  const component = new Map(sortedSeeds.map(s => [s, s]));
  function representative(p) {
    while (component.get(p) !== p) {
      component.set(p, component.get(component.get(p)));
      p = component.get(p);
    }
    return p;
  }
  const kept = new Set(seeds);
  for (const [, a, b] of meetings) {
    const left = representative(root.get(a)), right = representative(root.get(b));
    if (left === right) continue;
    component.set(right, left);
    for (let end of [a, b]) {
      while (!kept.has(end)) {
        kept.add(end);
        end = previous.get(end);
      }
    }
  }
  return new Set([...kept].filter(id => people.has(id)));
}

function directionalScope(mode) {
  return mode === 'ancestors' || mode === 'descendants';
}

// Follow only family links in the requested direction. Common ancestors count
// once, at their nearest distance. A recorded grandparent spans two steps.
function generationScope(anchor, links, grandparents, generations, expand) {
  const weighted = new Map();
  for (const [id,relatives] of links) {
    weighted.set(id,Array.from(relatives, other => [other,1]));
  }
  for (const [id,other] of grandparents) {
    if (!weighted.has(id)) weighted.set(id,[]);
    weighted.get(id).push([other,2]);
  }
  const distances = kinshipDistances([[anchor,0]],weighted);
  const visible = new Set();
  let depth = 0;
  for (const [id,n] of distances) {
    if (!id.startsWith('person-')) continue;
    depth = Math.max(depth,n);
    if (generations === 'all' || n <= generations) visible.add(id);
  }
  const next = id => (weighted.get(id) || []).map(([other]) => other)
    .filter(other => other.startsWith('person-') && !visible.has(other));
  for (const id of expand) {
    if (!visible.has(id)) throw new Error('Expand a person in the selected generations.');
    for (const other of next(id)) visible.add(other);
  }
  const frontier = new Set([...visible].filter(id => next(id).length));
  return {visible,depth,frontier};
}

function branchKinshipScope(anchor, graph, families,
    {mode = 'branch', allPeople = null, withoutDeath = null, generations = 3, expand = [], excludeInLaws = false} = {}) {
  const knownPeople = allPeople ? new Set(allPeople) : new Set();
  if (!allPeople) {
    for (const [partners, children] of families) {
      partners.forEach(p => knownPeople.add(p));
      children.forEach(c => knownPeople.add(c));
    }
    for (const p of graph.parents.keys()) if (p.startsWith('person-')) knownPeople.add(p);
    for (const p of graph.children.keys()) if (p.startsWith('person-')) knownPeople.add(p);
  }
  const parents = new Map(), descendants = new Map(), spouses = new Map(), coparents = new Map();
  const addSet = (map, key, val) => {
    if (!map.has(key)) map.set(key, new Set());
    map.get(key).add(val);
  };
  for (const [idx, [partners, children]] of families.entries()) {
    const ancestors = partners.length ? partners : ['fam-' + idx];
    for (const child of children) {
      for (const anc of ancestors) {
        addSet(parents, child, anc);
        addSet(descendants, anc, child);
      }
    }
    for (const partner of partners) {
      for (const other of partners) {
        if (other !== partner) {
          addSet(spouses, partner, other);
          if (children.length) addSet(coparents, partner, other);
        }
      }
    }
  }
  const grandparentPairs = [];
  const directParents = new Map([...parents].map(([k, v]) => [k, new Set(v)]));
  const directChildren = new Map([...descendants].map(([k, v]) => [k, new Set(v)]));
  for (const [elder, list] of graph.children) {
    for (const [younger, steps] of list) {
      if (steps === 2 && knownPeople.has(elder) && knownPeople.has(younger)) {
        grandparentPairs.push([elder, younger]);
        addSet(directParents, younger, elder);
        addSet(directChildren, elder, younger);
      }
    }
  }
  function reachable(start, links) {
    const seen = new Set(), pending = [...start];
    while (pending.length) {
      const p = pending.pop();
      if (!seen.has(p)) {
        seen.add(p);
        for (const nxt of links.get(p) || []) if (!seen.has(nxt)) pending.push(nxt);
      }
    }
    return seen;
  }

  let visible, branchFamilies = [], associations = [], direction;
  if (!anchor) {
    visible = new Set(knownPeople);
    for (const [idx, [partners, children]] of families.entries()) {
      const kp = partners.filter(p => visible.has(p)), kc = children.filter(c => visible.has(c));
      if (kp.length + kc.length >= 2) branchFamilies.push([idx, kp, kc]);
    }
    associations = grandparentPairs;
  } else if (mode === 'direct' || directionalScope(mode)) {
    if (directionalScope(mode)) {
      const up = mode === 'ancestors';
      direction = generationScope(anchor,up ? parents : descendants,
        up ? grandparentPairs.map(([a,b]) => [b,a]) : grandparentPairs,generations,expand);
      visible = direction.visible;
    } else {
      const forebears = reachable([anchor], directParents);
      visible = new Set([...forebears, ...reachable([anchor], directChildren)].filter(p => knownPeople.has(p)));
      const relatives = excludeInLaws && coparents.has(anchor) && reachable(forebears, directChildren);
      for (const cp of coparents.get(anchor) || []) {
        if (knownPeople.has(cp) && (!relatives || relatives.has(cp))) visible.add(cp);
      }
      for (const parent of parents.get(anchor) || []) {
        for (const sib of descendants.get(parent) || []) if (knownPeople.has(sib)) visible.add(sib);
      }
    }
    for (const [idx, [partners, children]] of families.entries()) {
      const kp = partners.filter(p => visible.has(p)), kc = children.filter(c => visible.has(c));
      const siblingGroup = !partners.length && kc.includes(anchor) && kc.length > 1;
      if ((kp.length && kc.length) || siblingGroup || (direction && kp.length === 2)) branchFamilies.push([idx, kp, kc]);
    }
    associations = grandparentPairs.filter(([e, y]) => visible.has(e) && visible.has(y));
  } else if (mode === 'blood-branch' || excludeInLaws) {
    const forebears = reachable([anchor], directParents);
    visible = new Set([...reachable(forebears, directChildren)].filter(p => knownPeople.has(p)));
    for (const [idx, [partners, children]] of families.entries()) {
      const kp = partners.filter(p => visible.has(p)), kc = children.filter(c => visible.has(c));
      if (kp.length + kc.length >= 2) branchFamilies.push([idx, kp, kc]);
    }
    associations = grandparentPairs.filter(([e, y]) => visible.has(e) && visible.has(y));
  } else {
    const ancestors = reachable([anchor], parents);
    const branch = new Set([...reachable(ancestors, descendants)].filter(p => knownPeople.has(p)));
    const siblingsInLaw = new Set(), partnersWithSiblings = new Set();
    const anchorSpouses = spouses.get(anchor) || new Set();
    for (const partner of anchorSpouses) {
      const sibs = new Set();
      for (const p of parents.get(partner) || []) {
        for (const s of descendants.get(p) || []) {
          if (!anchorSpouses.has(s) && knownPeople.has(s)) sibs.add(s);
        }
      }
      if (sibs.size) {
        sibs.forEach(s => siblingsInLaw.add(s));
        partnersWithSiblings.add(partner);
      }
    }
    const familyMembers = new Set([...branch, ...siblingsInLaw]);
    const relatives = new Set([...familyMembers, ...partnersWithSiblings]);
    for (const sib of siblingsInLaw) {
      for (const d of descendants.get(sib) || []) if (knownPeople.has(d)) relatives.add(d);
    }
    visible = new Set(relatives);
    for (const [idx, [partners, children]] of families.entries()) {
      const kp = partners.some(p => familyMembers.has(p)) ? partners.filter(p => knownPeople.has(p)) : [];
      const kc = children.filter(c => relatives.has(c));
      if (kp.length + kc.length >= 2) {
        branchFamilies.push([idx, kp, kc]);
        kp.forEach(p => visible.add(p));
      }
    }
    associations = grandparentPairs.filter(([e, y]) => relatives.has(e) && relatives.has(y));
  }

  let connectors = new Set();
  if (withoutDeath) {
    const kept = recentKinshipPeople(visible, branchFamilies, associations, withoutDeath);
    connectors = new Set([...kept].filter(p => !withoutDeath.has(p)));
    visible = kept;
    branchFamilies = branchFamilies
      .map(([idx, kp, kc]) => [idx, kp.filter(p => kept.has(p)), kc.filter(c => kept.has(c))])
      .filter(([, kp, kc]) => kp.length + kc.length >= 2);
    associations = associations.filter(([e, y]) => kept.has(e) && kept.has(y));
  }

  const count = visible.size;
  const nodes = new Set(visible);
  const edges = new Map();
  const childParents = new Map();
  const unions = new Set();
  for (const [idx, kp, kc] of branchFamilies) {
    // The couple's events still belong on the branch when some children are off screen.
    if (kp.length === 2) unions.add(idx);
    if (!kp.length && kc.length >= 2) nodes.add('siblings-' + idx);
    if (kc.length) {
      const origins = kp.length ? kp : ['siblings-' + idx];
      for (const child of kc) {
        for (const parent of origins) {
          edges.set([parent, child, 1].join(','), [parent, child, 1]);
          addSet(childParents, child, parent);
        }
      }
    } else if (kp.length === 2) {
      edges.set([kp[0], kp[1], 0].join(','), [kp[0], kp[1], 0]);
    }
  }
  for (const [elder, younger] of associations) {
    const hasTwoStep = [...(childParents.get(younger) || [])].some(mid => childParents.get(mid)?.has(elder));
    if (!hasTwoStep) edges.set([elder, younger, 2].join(','), [elder, younger, 2]);
  }
  return {
    people: nodes, count, common: new Set(), sides: new Map(), connectors,
    unions, direction,
    edges: Array.from(edges.values())
  };
}

// Add context below either endpoint after computing the relationship. Reuse
// directional selection so parent sets and grandparent links keep their meaning.
function withComparisonDescendants(base, pair, choices, graph, families) {
  if (!choices || choices.every(mode => mode === 'none')) return base;
  const people = new Set(base.people);
  const edges = new Map(base.edges.map(edge => [edge.join(','),edge]));
  const added = new Set();
  for (const [index,mode] of choices.entries()) {
    if (mode === 'none') continue;
    const branch = branchKinshipScope(pair[index],graph,families,
      {mode:'descendants',generations:mode === 'children' ? 1 : 'all'});
    for (const edge of branch.edges) {
      const [parent,child,steps] = edge;
      if (!steps || !branch.direction.visible.has(parent)) continue;
      people.add(child);
      added.add(child);
      edges.set(edge.join(','),edge);
    }
  }
  // If the pair are co-parents, a child added on one side still belongs
  // to both parents. A one-parent family must keep its single link.
  for (const [parents,children] of families) {
    if (parents.length !== 2 || !parents.every(id => pair.includes(id))) continue;
    for (const child of children) {
      if (!added.has(child)) continue;
      for (const parent of parents) edges.set([parent,child,1].join(','),[parent,child,1]);
    }
  }
  return {...base,people,edges:[...edges.values()]};
}

function withDocumentedPartners(base, families, eligible = null) {
  const people = new Set(base.people);
  const edges = new Map(base.edges.map(edge => [edge.join(','), edge]));
  const unions = new Set(base.unions);
  function addEdge(a, b, steps) {
    const edge = [a, b, steps];
    edges.set(edge.join(','), edge);
  }
  for (const [index, [partners, children]] of families.entries()) {
    if (partners.length !== 2 || !partners.some(id => base.people.has(id))) continue;
    if (eligible && !partners.every(id => base.people.has(id) || eligible.has(id))) continue;
    const [a, b] = partners;
    people.add(a);
    people.add(b);
    unions.add(index);
    if (!edges.has([b, a, 0].join(','))) addEdge(a, b, 0);
    // Complete parent links for children already on the selected path.
    for (const child of children) {
      if (base.people.has(child) && partners.some(id => edges.has([id, child, 1].join(',')))) {
        addEdge(a, child, 1);
        addEdge(b, child, 1);
      }
    }
  }
  // A partner added by one family can be a child in an earlier family.
  // Connect newly visible partners only after the visible set is final.
  // Keep branch filters and comparisons through one ancestor narrow.
  if (base.ancestors && !base.through && people.size > base.people.size) {
    for (const [parents, children] of families) {
      for (const child of children) {
        if (!people.has(child)) continue;
        for (const parent of parents) {
          if (people.has(parent) && (!base.people.has(child) || !base.people.has(parent))) {
            addEdge(parent, child, 1);
          }
        }
      }
    }
  }
  return {...base, people, edges: Array.from(edges.values()), unions,
    count: base.count === undefined ? undefined : base.count + people.size - base.people.size};
}

function withDocumentedPartnersCount(base, families, eligible = null) {
  if (!base || base.count === undefined) return undefined;
  const added = new Set();
  for (const [partners] of families) {
    if (partners.length !== 2 || !partners.some(id => base.people.has(id))) continue;
    if (eligible && !partners.every(id => base.people.has(id) || eligible.has(id))) continue;
    for (const id of partners) if (!base.people.has(id)) added.add(id);
  }
  return base.count + added.size;
}

// Without a shared ancestor the comparison follows family links in either
// direction. Retain ties at the same breadth-first depth, then trace only
// predecessors of the target. A shared segment is processed just once even
// when exponentially many shortest paths pass through it.
function shortestFamilyPaths(first, second, graph, all, addEdge) {
  const visited = new Map([[first, {depth:0, incoming:[]}]]);
  for (const [id, {depth}] of visited) {
    // All nodes one level closer to the start have already been expanded.
    if (id === second) break;
    function follow(next, parent, child, steps) {
      const known = visited.get(next);
      if (known && (!all || known.depth !== depth+1)) return;
      const link = {id, parent, child, steps};
      if (known) known.incoming.push(link);
      else visited.set(next, {depth:depth+1, incoming:[link]});
    }
    for (const [p,n] of graph.parents.get(id) || []) follow(p,p,id,n);
    for (const [c,n] of graph.children.get(id) || []) follow(c,id,c,n);
    for (const p of graph.familyParents.get(id)?.keys() || []) follow(p,p,id,1);
    for (const c of graph.familyChildren.get(id) || []) follow(c,id,c,1);
    for (const partner of graph.partners.get(id) || []) follow(partner,id,partner,0);
  }
  if (!visited.has(second)) return [];
  const pending = new Set([second]), required = new Map();
  for (const id of pending) {
    const {depth, incoming} = visited.get(id);
    for (const link of incoming) {
      pending.add(link.id);
      const {parent, child, steps} = link;
      // Show the actual marriage behind a step relationship where available.
      const through = steps === 1 && graph.familyParents.get(child)?.get(parent) === 'step'
        && graph.birthParents.get(child)?.find(p => graph.partners.get(p)?.has(parent));
      if (through) {
        addEdge(parent, through, 0);
        addEdge(through, child, 1);
      } else addEdge(parent, child, steps);
      // Only name a couple in the summary if every route passes through it.
      const pair = !steps || through ? [parent, through || child] : null;
      required.set(depth, required.has(depth) ? null : pair);
    }
  }
  return [...required.values()].filter(Boolean);
}

// Draw the union of independent birth and adoptive paths. Two trails that reach the same
// pair of people have identical continuations, even when their lengths differ.
// Stop each pair at its first meeting, including when another ancestor is selected.
function sharedPathDiagram(a, b, view, addEdge) {
  const {through, common, sides} = view;
  if (a.cyclic || b.cyclic) return false;
  const visited = [new Map(),new Map()];
  function visit(left, right, adopted = false) {
    if (left.id === right.id) {
      if (through && left.id !== through) return false;
      if (!adopted) common.add(left.id);
      sides.set(left.id, 3);
      return true;
    }
    const paths = visited[Number(adopted)];
    if (!paths.has(left)) paths.set(left, new Map());
    const pairs = paths.get(left);
    if (pairs.has(right)) return pairs.get(right);
    const advanceLeft = left.height >= right.height;
    const child = advanceLeft ? left : right;
    let found = false;
    for (const {parent, steps, kind} of child.parents) {
      if (kind && (through || !familyLine(kind))) continue;
      const next = adopted || familyLine(kind);
      if (!(advanceLeft ? visit(parent, right, next) : visit(left, parent, next))) continue;
      addEdge(parent.id, child.id, steps);
      found = true;
    }
    if (found) sides.set(child.id, (sides.get(child.id) || 0) | (advanceLeft ? 1 : 2));
    pairs.set(right, found);
    return found;
  }
  if (!visit(a.start, b.start)) return false;

  // A route on one side may pair with several routes on the other. Count
  // it once by carrying the set of compatible positions on the other side.
  // Counting links in the finished diagram would splice together parts of
  // different routes, including pairs that already met below the selection.
  function countPaths(start, other, fromLeft) {
    const totals = new Map();
    function count(node, alternatives) {
      const pending = new Set(alternatives), ready = [];
      for (const peer of pending) {
        if (!(fromLeft ? visit(node, peer) : visit(peer, node))) continue;
        if (node.id === through) return 1;
        // Use the same order as visit(), advancing the left side on ties.
        if (node.height > peer.height || (fromLeft && node.height === peer.height)) ready.push(peer);
        else for (const {parent, kind} of peer.parents) if (!kind) pending.add(parent);
      }
      if (!ready.length) return 0;
      const key = [node.order, ...ready.map(peer => peer.order).sort()].join(',');
      if (!totals.has(key)) {
        let sum = 0;
        for (const {parent, kind} of node.parents) if (!kind) sum += count(parent, ready);
        totals.set(key, sum);
      }
      return totals.get(key);
    }
    return count(start, [other]);
  }
  if (through) view.pathCounts = [countPaths(a.start,b.start,true), countPaths(b.start,a.start,false)];
  return true;
}

function prepareComparisonPair(first, second, graph, sex, nameFor) {
  const left = ancestryPaths(first, graph, true);
  const right = first === second ? left : ancestryPaths(second, graph, true);
  const condense = (left.rejoins || right.rejoins) && !left.cyclic && !right.cyclic;
  const summaries = kinshipLabels(first, second, graph, sex, nameFor, left, condense, right);
  const ancestors = new Set();
  if (first !== second) for (const route of summaries) {
    if (route.ancestors && !route.kind) for (const id of route.ancestors) ancestors.add(id);
  }
  return {first, second, sex, left, right, summaries, ancestors};
}

function compareKinship(first, second, graph, sex, scope = 'nearest', nameFor, extendAncestors = false, prepared = null) {
  const people = new Set([first, second]);
  const common = new Set();
  const sides = new Map();
  const edges = new Map();
  const addEdge = (parent, child, steps) => {
    if (!steps && edges.has([child, parent, 0].join(','))) return;
    people.add(parent);
    people.add(child);
    edges.set([parent, child, steps].join(','), [parent, child, steps]);
  };
  const {left, right, summaries, ancestors} = prepared?.first === first && prepared?.second === second && prepared?.sex === sex
    ? prepared : prepareComparisonPair(first, second, graph, sex, nameFor);
  const through = scope.startsWith('via-') && ancestors.has(scope.slice(4)) ? scope.slice(4) : null;
  if (scope.startsWith('via-') && !through) scope = 'all-paths';
  function selectRoutes(routes) {
    if (!through) return routes;
    // Full routes can group a couple. Name only the selected ancestor and
    // keep the original parentage for distinguishing full and half relatives.
    return routes.filter(route => !route.kind && route.ancestors?.has(through)).map(route =>
      describeKinship({...route, ancestors:new Set([through]), double:false}, first, graph, sex, nameFor));
  }
  const relationships = selectRoutes(summaries);
  const labels = distinctKinshipLabels(relationships);
  const view = {people, common, sides, ancestors, through, relationships, labels};
  // Only extend the meeting points drawn by this scope. Keep the original
  // common set, relationship labels and route counts even when lines rejoin.
  function earlierGenerations() {
    const pending = new Set(common);
    let available = false;
    for (const child of pending) {
      for (const [parent,steps] of graph.parents.get(child) || []) {
        if (parent.startsWith('siblings-') || (steps === 2 && hasIntermediateParent(graph,parent,child))) continue;
        pending.add(parent);
        if (edges.has([parent,child,steps].join(','))) continue;
        if (!extendAncestors) return true;
        available = true;
        addEdge(parent,child,steps);
      }
    }
    return available;
  }
  function result(description = labels.map(label => label.description).join(' – ')) {
    view.canExtendAncestors = earlierGenerations();
    view.extendedAncestors = view.canExtendAncestors && extendAncestors;
    view.edges = Array.from(edges.values());
    view.description = description;
    return view;
  }
  if (first === second) {
    return result(labels[0].description);
  }

  if (!through) for (const [parent,child] of graph.conflicts) {
    if (people.has(parent) && people.has(child)) addEdge(parent,child,1);
  }
  const familyPaths = relationships.filter(route => familyLine(route.kind));
  function drawRoute(route) {
    for (const ancestor of route.ancestors) {
      if (through && ancestor !== through) continue;
      if (!route.kind) common.add(ancestor);
      for (const [trail, side] of [[route.first, 1], [route.second, 2]]) {
        let parent = ancestor;
        sides.set(parent, 3);
        for (let i = trail.length - 1; i >= 0; i--) {
          const child = trail[i];
          const steps = graph.parents.get(child)?.find(([id]) => id === parent)?.[1] ?? 1;
          addEdge(parent, child, steps);
          sides.set(child, (sides.get(child) || 0) | side);
          parent = child;
        }
      }
    }
  }
  if ((scope === 'all-paths' || through) && (ancestors.size || familyPaths.length)) {
    if (sharedPathDiagram(left, right, view, addEdge)) return result();
    // Cyclic input has no consistent ancestor ordering. The path enumerator
    // already checks each trail for cycles instead of collapsing prefixes.
    for (const route of relationships) {
      if (route.ancestors && (!route.kind || familyLine(route.kind))) drawRoute(route);
    }
    return result();
  }

  const shared = sharedKinship(first, second, graph);
  const extended = scope !== 'nearest';
  function addPaths(distances, side) {
    const pending = new Set(common);
    for (const id of pending) {
      sides.set(id, (sides.get(id) || 0) | side);
      for (const [child, steps] of graph.children.get(id) || []) {
        if (extended) {
          if (!distances.has(child)) continue;
          if (steps === 2 && hasIntermediateParent(graph,id,child)) continue;
        } else if (distances.get(child) !== distances.get(id) - steps) continue;
        addEdge(id, child, steps);
        pending.add(child);
      }
    }
  }

  if (extended) {
    for (const id of shared.first.keys()) {
      if (shared.second.has(id)) common.add(id);
    }
  } else if (shared.first.has(second)) common.add(second);
  else if (shared.second.has(first)) common.add(first);
  else for (const {id} of shared.common) common.add(id);
  if (common.size) {
    addPaths(shared.first, 1);
    addPaths(shared.second, 2);
  }
  if (familyPaths.length) {
    if (!extended || !sharedPathDiagram(left, right, view, addEdge)) {
      for (const route of familyPaths) if (extended || route.distance === familyPaths[0].distance) drawRoute(route);
    }
  }
  if (common.size || familyPaths.length) {
    const degree = scope === 'shared-direct-1' ? 1
      : Number(scope.match(/^shared-direct-([2-5])$/)?.[1] || 0);
    kinshipLayers(people, graph, degree, addEdge, (id, origin) => {
      sides.set(id, (sides.get(id) || 0) | (sides.get(origin) || 0));
    });
  }
  if (!edges.size && graph.partners.get(first)?.has(second)) addEdge(first, second, 0);
  const requiredCouples = edges.size ? []
    : shortestFamilyPaths(first, second, graph, scope === 'all-paths', addEdge);
  const links = Array.from(edges.values());
  let description = labels.map(label => label.description).join(' – ');
  if (!description && !links.length) description = ui('No recorded connection');
  if (!description && links.some(([p,c]) => graph.familyParents.get(c)?.get(p) === 'unspecified')) {
    description = ui('Family connection');
  }
  if (!description && !common.size) {
    const via = nameFor && requiredCouples.length === 1 ? requiredCouples[0].map(nameFor).filter(Boolean) : [];
    description = ui('Indirect family connection')
      + (via.length === 2 ? uiBeforeName(' via ', uiNames(via)) : '')
      + '. ' + ui('No recorded common ancestor');
  }
  return result(description);
}

function kinshipColor(expected) {
  const strength = 0.82 * Math.min(1, expected / 0.5);
  const highlight = [118, 185, 160];
  const channels = [255, 253, 246].map((base, i) => Math.round(base + (highlight[i] - base) * strength));
  return 'rgb(' + channels.join(', ') + ')';
}

function highlightKinship(drawing, highlights) {
  // The highlights map covers the entire family, even in a filtered view.
  const shown = new Set();
  for (const card of drawing.querySelectorAll('.person')) {
    const relationship = highlights.get(card.dataset.person || card.id);
    const rect = card.querySelector('rect');
    if (!rect) continue;
    if (relationship) {
      card.dataset.kinship = relationship.kind;
      shown.add(relationship.kind);
      rect.setAttribute('fill', kinshipColor(relationship.expected));
    } else {
      delete card.dataset.kinship;
      rect.removeAttribute('fill');
    }
  }
  return shown;
}

const kinshipQueryTokens = new Map();

function normalizeKinshipQueryToken(token) {
  return token.replace(/пра(?:пра)+/g, 'прапра').replace(/\d+/g, '#');
}

function kinshipVocabularyTokens() {
  const lang = viewerLanguage;
  if (kinshipQueryTokens.has(lang)) return kinshipQueryTokens.get(lang);
  const language = kinshipLanguages[lang];
  const tokens = new Set(['/']);
  function collect(phrase) {
    if (!phrase) return;
    for (const part of foldTreeText(phrase).split(/\s+/)) {
      if (part) tokens.add(normalizeKinshipQueryToken(part));
    }
  }
  for (const key of ['Reference person', 'Conflicting parentage', 'sperm donor', 'egg donor',
      'donor-conceived child', 'gestational carrier', 'child carried by surrogate']) {
    collect(ui(key));
  }
  const sexes = ['M', 'F', 'U'];
  for (const status of [undefined, 'married', 'former', 'late', 'survivor', 'engaged']) {
    for (const sex of sexes) collect(partnerTerm(status, sex));
  }
  const roles = ['godparent', 'godchild', 'guardian', 'ward', 'friend', 'neighbor', 'multiple-birth sibling'];
  for (const prefix of ['', 'identical ', 'fraternal ']) {
    for (const type of ['twin', 'triplet', 'quadruplet', 'quintuplet', 'sextuplet']) roles.push(prefix + type);
  }
  for (const role of roles) {
    for (const sex of sexes) {
      if (language) collect(language.association(role, sex));
      else if (role === 'godparent') collect(kinshipForm(sex, 'godfather', 'godmother', 'godparent'));
      else if (role === 'godchild') collect(kinshipForm(sex, 'godson', 'goddaughter', 'godchild'));
      else if (/\b(twin|triplet|quadruplet|quintuplet|sextuplet)$/.test(role)) {
        collect(role + kinshipForm(sex, ' brother', ' sister', ''));
      } else collect(role);
    }
  }
  for (const sex of sexes) {
    collect(language ? language.coParent(sex) : kinshipForm(sex, 'father', 'mother', 'parent') + ' of child’s partner');
    for (const former of [false, true]) {
      for (const partnersOfSiblings of [false, true]) {
        for (const a of sexes) for (const b of sexes) {
          collect(language ? language.coInLaw(sex, former, partnersOfSiblings, a, b)
            : (former ? 'former ' : '') + kinshipForm(sex, 'co-brother-in-law', 'co-sister-in-law', 'co-sibling-in-law'));
        }
      }
    }
  }
  function makeRoute(up, down, extra = {}) {
    const cousin = up >= 2 && down >= 2;
    const trail = len => Array.from({length:len}, () => 'mid');
    return {
      up, down, distance:up + down, generationDifference:down - up,
      degree:cousin ? Math.min(up, down) - 1 : null,
      removals:cousin ? Math.abs(down - up) : null,
      first:trail(up), second:trail(down), ...extra
    };
  }
  const mockGraph = {parentRoles:() => undefined};
  const depths = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 21, 22, 23];
  for (const up of depths) {
    for (const down of depths) {
      const route = makeRoute(up, down);
      for (const sex of sexes) collect(kinshipTerm(route, sex, mockGraph));
    }
  }
  const samplePairs = [[1,0],[0,1],[2,0],[0,2],[3,0],[0,3],[4,0],[0,4],[1,1],[2,1],[1,2],[3,1],[1,3],[2,2],[2,3],[3,2],[3,5],[5,3]];
  for (const [up, down] of samplePairs) {
    for (const sex of sexes) {
      for (const midSex of sexes) {
        const graphWithSex = {parentRoles:() => ({sex:midSex})};
        for (const side of [undefined, 'paternal', 'maternal']) {
          for (const kind of [undefined, 'step', 'adoptive', 'foster']) {
            collect(kinshipTerm(makeRoute(up, down, {side, kind}), sex, graphWithSex));
          }
          for (const half of [false, true]) {
            for (const sharedRole of half && up === 1 && down === 1 ? [undefined, 'father', 'mother'] : [undefined]) {
              collect(kinshipTerm(makeRoute(up, down, {side, half, sharedRole}), sex, graphWithSex));
            }
          }
        }
        if (up >= 2 && down >= 2) collect(kinshipTerm(makeRoute(up, down, {double:true}), sex, graphWithSex));
        const baseRoute = makeRoute(up, down);
        for (const union of ['married', 'former']) {
          const prefix = union === 'former' ? 'former ' : '';
          const suffix = !up || !down || (up === 1 && down === 1) ? '-in-law' : ' by marriage';
          for (const fromAnchor of [true, false]) {
            if (fromAnchor ? !up : !down) continue;
            collect(language ? language.affinity(baseRoute, sex, midSex, fromAnchor, union, graphWithSex)
              : prefix + kinshipTerm(baseRoute, sex, graphWithSex) + suffix);
          }
        }
      }
    }
  }
  const list = [...tokens];
  kinshipQueryTokens.set(lang, list);
  return list;
}

function canMatchKinshipQuery(query) {
  if (!query) return false;
  const parts = query.split(/\s+/).filter(Boolean);
  if (!parts.length || parts.some(part => /^\d{4,}$/.test(part))) return false;
  const tokens = kinshipVocabularyTokens();
  return parts.every(part => {
    const normalized = normalizeKinshipQueryToken(part);
    return tokens.some(token => token.includes(normalized));
  });
}
