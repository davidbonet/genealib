function cardTopExtent(card) {
  return card ? card.height/2 + (card.ancestorHeight || 0) : 8;
}

function canTraceY(person) {
  const {chrY, sex} = person.dataset;
  return chrY ? chrY === 'Y' : sex === 'M';
}

function traceLineage(anchor, scope, people) {
  // A person search can carry a Y view over from a different reference.
  if (!canTraceY(people.get(anchor))) scope = 'chrMT';
  function ancestors(role) {
    const path = [];
    const seen = new Set([anchor]);
    for (let id = people.get(anchor).dataset[role]; id && !seen.has(id); id = people.get(id).dataset[role]) {
      if (role === 'father' && !canTraceY(people.get(id))) break;
      path.push(id);
      seen.add(id);
    }
    return path;
  }
  return {
    anchor, scope, combined: scope === 'chrY-chrMT',
    paternal: scope === 'chrMT' ? [] : ancestors('father'),
    maternal: scope === 'chrY' ? [] : ancestors('mother')
  };
}

function lineageGraph(lineage) {
  const edges = [lineage.paternal, lineage.maternal].flatMap(path =>
    path.map((parent, i) => [parent, i ? path[i - 1] : lineage.anchor, 1]));
  return {people: new Set([lineage.anchor, ...lineage.paternal, ...lineage.maternal]),edges,common:new Set()};
}

// Keep the annotation upright and its connector on the edge facing the person.
function positionAncestors(group, extent, inverted) {
  const gap = Number(group.dataset.gap);
  const height = Number(group.querySelector('rect').getAttribute('height'));
  const y = inverted ? extent + gap : -extent - gap - height;
  group.setAttribute('transform', 'translate(0 ' + y + ')');
  const line = group.querySelector('line');
  const record = group.classList.contains('child-record');
  line.setAttribute('y1', record ? (inverted ? height : 0) : (inverted ? 0 : height));
  line.setAttribute('y2', inverted ? -gap : height + gap);
}

function copyTreeCard(source, size, inverted = false) {
  const card = source.cloneNode(true);
  card.classList.remove('selected');
  if (card.dataset.pedigreeWidth) {
    const labelHeight = Number(card.dataset.labelHeight);
    if (inverted && labelHeight) {
      for (const text of card.querySelectorAll('text')) {
        text.setAttribute('y', Number(text.getAttribute('y'))-labelHeight-pedigreeSize);
      }
    }
    return {card, width:Number(card.dataset.pedigreeWidth), height:pedigreeSize,
      shape:card.dataset.pedigreeShape, labelHeight, ancestorHeight:0};
  }
  const rect = card.querySelector('rect');
  if (size) {
    rect.setAttribute('height', size.height);
    rect.setAttribute('y', -size.height / 2);
    const body = card.querySelector('foreignObject');
    body.setAttribute('height', size.summaryHeight);
    body.firstElementChild.open = false;
    body.parentElement.removeAttribute('transform');
  }
  const height = Number(rect.getAttribute('height'));
  if (card.dataset.ancestorHeight) positionAncestors(card.querySelector('.ancestor-group'), height/2, inverted);
  return {card, width:Number(rect.getAttribute('width')), height,
    recordHeight:card.dataset.ancestorHeight && card.querySelector('.child-record') ? Number(card.dataset.ancestorHeight) : 0,
    ancestorHeight:Number(card.dataset.ancestorHeight || 0)};
}

// Retain only the visible family IDs behind each stroke. Branches can
// share a stem or pass over one another without joining. Coordinates alone
// cannot tell which person a stroke belongs to. Keep the IDs out of exports.
const treeConnections = new WeakMap();
function treeConnection(node, route, children, fork, joint) {
  if (!route) return node;
  const family = route.family || route;
  const parents = family.parents || (Array.isArray(route) ? route.slice(2) : [route.a,route.b]);
  treeConnections.set(node,{parents,children:children || family.children || [],fork,joint});
  return node;
}

// A stem or a sibling bar can serve several children. Only style
// segments used exclusively by the challenged parent-child links.
function markChallengedLinks(panel, challenged) {
  if (!challenged?.size) return;
  for (const stroke of panel.querySelectorAll('.link.descent')) {
    const link = treeConnections.get(stroke);
    if (!link?.children.length || !link.parents.length) continue;
    if (link.children.every(child => link.parents.every(parent => challenged.get(child)?.has(parent)))) {
      stroke.classList.add('challenged');
    }
  }
}

function highlightTreeConnections(drawing, id, partners) {
  if (drawing.classList.contains('tracing')) {
    drawing.classList.remove('tracing');
    for (const node of drawing.querySelectorAll('[data-connected]')) {
      node.removeAttribute('data-connected');
      node.style.removeProperty('--trace-mask');
    }
  }
  if (!id) return;
  const people = new Set([id]), unions = new Set(), shared = new Map();
  const links = drawing.querySelectorAll('.link, .joint, .family');
  const pair = parents => parents.slice().sort().join(',');
  for (const node of links) {
    const family = treeConnections.get(node);
    if (!family) continue;
    const {parents, children} = family;
    if (parents.includes(id)) {
      for (const child of children) people.add(child);
      for (const parent of parents) {
        if (parent === id || (children.length && !partners.get(id)?.has(parent))) continue;
        people.add(parent);
        if (!shared.has(parent)) shared.set(parent,new Set());
        for (const child of children) shared.get(parent).add(child);
      }
    } else if (children.includes(id)) {
      for (const parent of parents) people.add(parent);
      if (parents.length === 2) unions.add(pair(parents));
    }
  }
  if (people.size < 2) return;
  // The partner line can be separate from the descent. Parents on
  // different rows may also have individual stems up to their join.
  for (const node of links) {
    const family = treeConnections.get(node);
    if (!family) continue;
    const {parents, children, fork, joint} = family;
    const fromParent = parents.includes(id);
    const otherChildren = shared.get(parents[0]);
    const child = children.includes(id) ? id : otherChildren && children.find(c => otherChildren.has(c));
    if (!fromParent && !child && (children.length || !unions.has(pair(parents)))) continue;
    // Keep just the part of a shared sibling bar between this child's
    // drop and the parent stem, including any crossing bridges along it.
    if (!fromParent && child && fork?.ends.has(child)) {
      const end = fork.ends.get(child);
      const left = Math.min(fork.x,end)-2, right = Math.max(fork.x,end)+2;
      if (joint !== undefined) {
        if (joint < left || joint > right) continue;
      } else {
        const dim = 'rgba(0,0,0,.12)';
        node.style.setProperty('--trace-mask','linear-gradient(to right,'+dim+' '+left+'px,black '+left+
          'px,black '+right+'px,'+dim+' '+right+'px)');
      }
    }
    node.setAttribute('data-connected','');
  }
  for (const card of drawing.querySelectorAll('.person')) {
    if (people.has(card.dataset.person || card.id)) card.setAttribute('data-connected','');
  }
  drawing.classList.add('tracing');
}

function renderLineage(lineage, sourceCards, disclosureSizes, label, {compact, rounded, diagonal, inverted, mirrored, pedigree, treeWidth = 100, horizontalGap = 0, verticalGap = 0} = {}) {
  const element = treeSvgElement;
  const {anchor, paternal, maternal, combined} = lineage;
  const ids = new Set([anchor, ...paternal, ...maternal]);
  const cards = new Map(Array.from(ids, id => [id, copyTreeCard(sourceCards.get(id),
    disclosureSizes?.get(id), inverted)]));
  const widest = Math.max(...Array.from(cards.values(), card => card.width));
  const tallest = Math.max(...Array.from(cards.values(), card => card.height + 2*(card.labelHeight || 0)));
  const rowStep = tallest + Math.max(...Array.from(cards.values(),card => card.recordHeight || 0))
    + verticalGap + (compact ? 24 : 38);
  const adjustable = pedigree && combined && (paternal.length || maternal.length);
  let spread = combined ? Math.ceil((widest + horizontalGap + (compact ? 16 : 28)) / 2) : 0;
  if (adjustable) {
    const minimum = widest/2+4;
    spread = treeWidth < 100 ? minimum+(spread-minimum)*(treeWidth-60)/40 : spread*treeWidth/100;
  }
  const padding = 18;
  const depth = Math.max(paternal.length, maternal.length);
  const extent = path => (compact ? Math.min(1, path.length) : path.length) * spread;
  const originX = padding + widest / 2 + extent(mirrored ? maternal : paternal);
  const extra = Math.max(...Array.from(cards.values(), card => card.ancestorHeight));
  const descent = inverted ? -1 : 1;
  const originY = padding + tallest / 2 + (inverted ? 0 : extra + depth * rowStep);
  const width = 2 * padding + widest + extent(paternal) + extent(maternal);
  const height = 2 * padding + extra + tallest + depth * rowStep;
  const drawing = element('svg', {role: disclosureSizes ? 'group' : 'img', 'aria-label': label,
    width, height, viewBox: '0 0 ' + width + ' ' + height});
  const panel = element('g', {transform: 'translate(0 0)'});
  if (adjustable) panel.setAttribute('data-adjustable-width', '');
  if (inverted) drawing.setAttribute('data-inverted', '');
  drawing.append(panel);

  const placements = [[anchor, originX, originY]];
  for (const [path, direction, className] of [[paternal, -1, 'paternal'], [maternal, 1, 'maternal']]) {
    let x = originX, y = originY, child = anchor;
    for (const id of path) {
      const nextX = (compact ? originX : x) + direction * (mirrored ? -spread : spread);
      const nextY = y - descent * rowStep;
      const y1 = nextY + descent * (cards.get(id).height/2 + (cards.get(id).labelHeight || 0));
      const y2 = y - descent * (cards.get(child).height/2 + (cards.get(child).recordHeight || 0));
      panel.append(treeConnection(rounded && !diagonal && x !== nextX
        ? branchCurve(className, nextX, y1, x, y2)
        : element('line', {class:'link ' + className, x1:nextX, y1, x2:x, y2}), {parents:[id],children:[child]}));
      placements.push([id, nextX, nextY]);
      x = nextX;
      y = nextY;
      child = id;
    }
  }
  const placed = new Set();
  for (const [id, x, y] of placements) {
    let {card} = cards.get(id);
    if (placed.has(id)) {
      card = card.cloneNode(true);
      card.removeAttribute('id');
      card.dataset.person = id;
    }
    placed.add(id);
    card.setAttribute('transform', 'translate(' + x + ' ' + y + ')');
    card.dataset.rowEdge = y - descent * tallest / 2;
    panel.append(card);
  }
  return drawing;
}

// Identify unrelated groups before assigning each its own horizontal space.
function connectedPanels(people, edges) {
  const neighbors = new Map(Array.from(people, id => [id, []]));
  for (const [a,b] of edges) {
    neighbors.get(a).push(b);
    neighbors.get(b).push(a);
  }
  const owner = new Map(), panels = [];
  for (const start of people) {
    if (owner.has(start)) continue;
    const panel = {people:new Set([start]),edges:[]};
    panels.push(panel);
    for (const id of panel.people) {
      owner.set(id,panel);
      for (const neighbor of neighbors.get(id)) panel.people.add(neighbor);
    }
  }
  for (const edge of edges) owner.get(edge[0]).edges.push(edge);
  return panels.sort((a,b) => b.people.size - a.people.size);
}

// A sibling fork takes one connection however many children it has.
// Partners joined at the sides need no room under the card.
function fitConnectionWidths(cards, widths) {
  let changed = false;
  for (const [id,width] of widths || []) {
    const item = cards.get(id);
    if (!item || item.width >= width) continue;
    item.width = width;
    changed = true;
    if (item.card.dataset.pedigreeWidth) {
      item.card.dataset.pedigreeWidth = width;
      continue;
    }
    const rect = item.card.querySelector('rect');
    rect.setAttribute('x',-width/2);
    rect.setAttribute('width',width);
    for (const hit of item.card.querySelectorAll('.kinship-hit')) {
      hit.setAttribute('x',6-width/2);
      hit.setAttribute('width',width-12);
    }
  }
  return changed;
}

function renderComparison(comparison, first, second, sourceCards, disclosureSizes, label, partners, familyCards = null, options = {}) {
  const {people, edges, common, connectors} = comparison;
  const {inverted} = options;
  if (!people.size) {
    const empty = treeSvgElement('svg', {width: 360, height: 52, viewBox: '0 0 360 52', 'aria-label': label});
    empty.append(treeSvgElement('text', {x: 180, y: 31, 'text-anchor': 'middle', fill: '#526659', 'font-size': 15},
      ui('No people without a recorded death.')));
    return empty;
  }
  const cards = new Map(Array.from(people).filter(id => sourceCards.has(id))
    .map(id => [id, copyTreeCard(sourceCards.get(id), disclosureSizes?.get(id), inverted)]));
  // Only the clones for this drawing grow. Repack the rows with their
  // new widths, since a different wrap can change which unions need rails.
  let layout;
  do {
    layout = layoutComparison(people, edges, cards, partners, familyCards, options);
  } while (fitConnectionWidths(cards,layout.connectionWidths));
  const {position, width, height, wires, joints, couples, adjustable, questions} = layout;
  const drawing = treeSvgElement('svg', {role: disclosureSizes ? 'group' : 'img', 'aria-label': label,
    width, height, viewBox: '0 0 ' + width + ' ' + height});
  const panel = treeSvgElement('g', {transform: 'translate(0 0)'});
  if (adjustable) panel.setAttribute('data-adjustable-width', '');
  const bridgedUnions = drawComparisonWires(panel, wires, joints, options.rounded, inverted, options);
  markChallengedLinks(panel, options.challenged);
  for (const {x,y} of questions || []) {
    panel.append(treeSvgElement('text',{class:'family-question',x,y:y+7,'text-anchor':'middle'},'?'));
  }
  if (inverted) drawing.setAttribute('data-inverted', '');
  drawing.append(panel);
  for (const [id, {x, y, rowEdge}] of position) {
    const entry = cards.get(id);
    if (!entry) {
      // SVG positions upright text by its baseline. Reflect the caption's
      // center (about 3.5px above the baseline) with the branch.
      const baseline = inverted ? y+7 : y;
      panel.append(treeSvgElement('text', {class: 'kinship-label', x, y:baseline, 'text-anchor': 'middle'}, ui('Siblings')));
      continue;
    }
    const {card} = entry;
    card.classList.toggle('compare-endpoint', id === first || id === second);
    card.classList.toggle('compare-common', common.has(id));
    if (connectors?.has(id)) card.setAttribute('data-connector', 'death');
    else card.removeAttribute?.('data-connector');
    card.setAttribute('transform', 'translate(' + x + ' ' + y + ')');
    card.dataset.rowEdge = rowEdge;
    panel.append(card);
  }
  if ((familyCards || options.rounded) && couples?.length) {
    for (const [a, b, unionY, labelX] of couples) {
      const fam = familyCards?.get([a, b].sort().join(','));
      const ax = position.get(a).x, bx = position.get(b).x;
      const aw = cards.get(a)?.width || 0, bw = cards.get(b)?.width || 0;
      const leftEdge = ax < bx ? ax + aw / 2 : bx + bw / 2;
      const rightEdge = ax < bx ? bx - bw / 2 : ax - aw / 2;
      const midX = labelX ?? (options.pedigree ? (ax+bx)/2 : (leftEdge+rightEdge)/2);
      // A routed or bridged union already connects the two card edges.
      if (options.rounded && !fam?.gaps && labelX === undefined && !bridgedUnions.has(unionSpanKey(ax,bx,unionY))) {
        const joint = joints.find(p => p.cy === unionY && leftEdge < p.cx && p.cx < rightEdge);
        const apex = joint?.cx ?? midX;
        const bend = (inverted ? -1 : 1) * Math.min(14, (rightEdge-leftEdge) / 3,
          (cards.get(a)?.height || 16)/3, (cards.get(b)?.height || 16)/3);
        const arm = dx => 'M' + apex + ' ' + unionY + 'q' + dx*0.7 + ' 0 ' + dx + ' ' + bend;
        panel.prepend(treeConnection(treeSvgElement('path', {class:'link union rounded', d:arm(leftEdge-apex) + arm(rightEdge-apex)}), {a,b}));
      }
      if (!fam) continue;
      const node = fam.node.cloneNode(true);
      node.dataset.unionY = unionY;
      const y = inverted ? unionY + 4 : unionY - 4 - fam.height;
      const hit = node.querySelector('.family-hit');
      if (inverted && hit) hit.setAttribute('y', fam.height - Number(hit.getAttribute('height')));
      if (fam.register) {
        const marker = fam.register.node.cloneNode(true);
        // A routed union occupies a separate lane. Keep its document with
        // the caption, away from other couples' passing branches.
        const below = (labelX === undefined) !== Boolean(inverted);
        const base = labelX === undefined ? unionY : inverted ? y+fam.height : y;
        const top = below ? base+10 : base-10-fam.register.height;
        marker.setAttribute('transform','translate(0 '+(top-y)+')');
        node.append(marker);
      }
      node.setAttribute('transform', 'translate(' + midX + ' ' + y + ')');
      panel.append(treeConnection(node,{a,b}));
    }
  }
  if (options.generations && options.generationLabels) {
    addGenerationLabels(drawing,panel,position,options.reference,inverted);
  }
  return drawing;
}

function comparisonRanks(people, edges, partners) {
  const connections = new Map(Array.from(people, id => [id, []]));
  for (const [parent, child, steps] of edges) {
    connections.get(parent).push([child, steps]);
    connections.get(child).push([parent, -steps]);
  }
  const rank = new Map();
  for (const start of people) {
    if (rank.has(start)) continue;
    rank.set(start, 0);
    const pending = [start];
    for (const id of pending) {
      for (const [relative, steps] of connections.get(id)) {
        if (rank.has(relative)) continue;
        rank.set(relative, rank.get(id) + steps);
        pending.push(relative);
      }
    }
  }
  if (edges.some(([a, b, steps]) => rank.get(b) - rank.get(a) !== steps)) {
    const aligned = householdRanks(rank, edges, partners);
    if (aligned) return aligned;
  }
  // Paths of different lengths may disagree on a generation. Keep each
  // documented child below its parents whenever the links permit it.
  if (edges.some(([parent, child, steps]) => steps > 0 && rank.get(child) <= rank.get(parent))) {
    const pendingParents = new Map(Array.from(people, id => [id, 0]));
    for (const [, child, steps] of edges) {
      if (steps > 0) pendingParents.set(child, pendingParents.get(child) + 1);
    }
    const queue = Array.from(people).filter(id => pendingParents.get(id) === 0);
    for (const id of queue) {
      for (const [child, steps] of connections.get(id)) {
        if (steps <= 0) continue;
        rank.set(child, Math.max(rank.get(child), rank.get(id) + steps));
        pendingParents.set(child, pendingParents.get(child) - 1);
        if (pendingParents.get(child) === 0) queue.push(child);
      }
    }
  }
  return rank;
}

// A person can belong to several couples, including pairs represented
// only by links to their shared children.
function partnerGroups(rank, edges, partners, sameRow = false) {
  const mates = new Map(Array.from(rank.keys(), id => [id, new Set()]));
  function pair(a, b) {
    if (sameRow && rank.get(a) !== rank.get(b)) return;
    mates.get(a).add(b);
    mates.get(b).add(a);
  }
  const parents = new Map();
  for (const [a, b, steps] of edges) {
    if (!steps) pair(a, b);
    if (steps !== 1) continue;
    if (!parents.has(b)) parents.set(b, []);
    for (const other of parents.get(b)) {
      if (partners?.get(a)?.has(other)) pair(a, other);
    }
    parents.get(b).push(a);
  }
  const household = new Map(), groups = [];
  for (const id of rank.keys()) {
    if (household.has(id)) continue;
    const members = new Set([id]);
    const group = {level: rank.get(id), ids:members};
    groups.push(group);
    for (const member of members) {
      household.set(member, group);
      group.level = Math.max(group.level, rank.get(member));
      for (const mate of mates.get(member)) members.add(mate);
    }
  }
  return {household, groups};
}

// Unequal paths to a shared ancestor can put a couple on different rows.
// Assign generations to whole households while keeping each child below both parents.
function householdRanks(rank, edges, partners) {
  const {household,groups} = partnerGroups(rank, edges, partners);
  for (const group of groups) {
    group.children = [];
    group.incoming = 0;
  }
  for (const [a, b, steps] of edges) {
    if (!steps) continue;
    const child = household.get(b);
    household.get(a).children.push([child, steps]);
    child.incoming++;
  }
  const order = groups.filter(group => !group.incoming);
  for (const group of order) {
    for (const [child, steps] of group.children) {
      child.level = Math.max(child.level, group.level + steps);
      if (--child.incoming === 0) order.push(child);
    }
  }
  // A household containing two different ancestral generations cannot share a row.
  if (order.length !== groups.length) return null;
  for (const group of order.reverse()) {
    if (group.children.length) group.level = Math.min(...group.children.map(([child, steps]) => child.level - steps));
  }
  return new Map(Array.from(rank.keys(), id => [id, household.get(id).level]));
}

// Only shorten the ink at the indicated partner's end. The full union is
// already in the layout, so its children, junction and other partner stay put.
function cutPartnerLines(layout, cards, familyCards, pedigree) {
  const {position, wires, joints, couples} = layout;
  const spans = new Map();
  for (const [a,b,y,labelX] of couples) {
    const gaps = familyCards.get([a,b].sort().join(','))?.gaps;
    if (!gaps || labelX !== undefined) continue;
    const ax = position.get(a).x, bx = position.get(b).x;
    spans.set(unionSpanKey(ax,bx,y),{gaps, left:ax < bx ? a : b, right:ax < bx ? b : a});
  }
  const questions = layout.questions = [];
  for (const wire of wires) {
    if (wire.kind !== 'union') continue;
    const {x1,x2,y1,y2} = wire;
    if (x1 === x2) {
      // Non-adjacent partners leave their symbols vertically.
      const flag = wire.gap;
      if (!flag) continue;
      const length = Math.min(flag === '?' ? 34 : 20, (y2-y1)/2);
      wire.y1 += length;
      if (flag === '?') questions.push({x:x1,y:y1+length/2});
      continue;
    }
    const span = spans.get(unionSpanKey(x1,x2,y1));
    if (!span) continue;
    wire.cut = true;
    const left = Math.min(x1,x2), right = Math.max(x1,x2);
    const joint = joints.find(j => j.cy === y1 && left < j.cx && j.cx < right);
    const half = id => (pedigree ? cards.get(id).height : cards.get(id).width)/2;
    const anchor = joint?.cx ?? (left+half(span.left)+right-half(span.right))/2;
    for (const id of [span.left,span.right]) {
      const flag = span.gaps[id];
      if (!flag) continue;
      const side = id === span.left ? 1 : -1;
      const edge = position.get(id).x + side*half(id);
      const length = Math.min(flag === '?' ? 128 : 48, (anchor-edge)*side*0.72);
      const end = edge + side*length;
      wire[x1 === position.get(id).x ? 'x1' : 'x2'] = end;
      if (flag === '?') questions.push({x:end-side*Math.min(20,length/2),y:y1});
    }
  }
}

// Reflect the finished geometry across the full canvas, including separate
// trees. Only the card centers move, so text and portraits stay readable.
function mirrorTreeLayout({width, position, wires, joints, couples, questions = []}) {
  const reflect = x => width-x;
  for (const point of position.values()) point.x = reflect(point.x);
  const routes = new Set();
  for (const wire of wires) {
    wire.x1 = reflect(wire.x1);
    wire.x2 = reflect(wire.x2);
    // Wildwood stores the horizontal control points of its curves.
    if (wire.ax !== undefined) {
      wire.ax = reflect(wire.ax);
      wire.bx = reflect(wire.bx);
    }
    if (wire.route) routes.add(wire.route);
  }
  // Rounded forks and routed partner lines share a route across segments.
  for (const route of routes) {
    if (route.fan) route.x = reflect(route.x);
    if (route.bend) [route.left,route.right] = [reflect(route.right),reflect(route.left)];
  }
  for (const joint of joints) joint.cx = reflect(joint.cx);
  for (const marker of questions) marker.x = reflect(marker.x);
  for (const pair of couples) if (pair[3] !== undefined) pair[3] = reflect(pair[3]);
}

// For a crowded household, try keeping additional partners close as well
// as the usual child-centered order. Compare actual routed crossings, since
// a shorter marriage line can send the children across another branch.
function partnerLayoutCost({wires}) {
  let crossings = 0, span = 0;
  for (const cuts of comparisonCrossings(wires).values()) crossings += cuts.length;
  for (const w of wires) if (w.kind === 'union') span += Math.abs(w.x2-w.x1);
  return {crossings,span};
}

function layoutComparison(people, edges, cards, partners, familyCards = null, options = {}) {
  const arrange = settings => routeComparison(people, edges, cards, partners, familyCards, settings);
  let layout = arrange(options);
  // Only re-route trees with non-adjacent partners. Bound the additional
  // work on larger diagrams, where crossing detection gets expensive.
  if (people.size <= 1000 && layout.couples?.some(pair => pair[3] !== undefined)) {
    let best = partnerLayoutCost(layout);
    const alternatives = [{partnerWeight:2}];
    if (people.size <= 180) alternatives.push({partnerWeight:2,balancePartners:true},{partnerWeight:1},{partnerWeight:4});
    for (const variant of alternatives) {
      const candidate = arrange({...options,...variant});
      const cost = partnerLayoutCost(candidate);
      if (cost.crossings < best.crossings || (cost.crossings === best.crossings && cost.span < best.span)) {
        layout = candidate;
        best = cost;
      }
    }
  }
  if (familyCards && [...familyCards.values()].some(card => card.gaps)) {
    cutPartnerLines(layout,cards,familyCards,options.pedigree);
  }
  if (options.diagonal && !layout.wires.some(w => w.flow)) {
    slantComparisonBranches(layout,cards,familyCards,options.pedigree);
  }
  if (options.mirrored) mirrorTreeLayout(layout);
  if (!options.inverted) return layout;
  const {height, position, wires, joints, couples} = layout;
  for (const point of position.values()) {
    point.y = height - point.y;
    point.rowEdge = height - point.rowEdge;
  }
  for (const wire of wires) {
    wire.y1 = height - wire.y1;
    wire.y2 = height - wire.y2;
    if (wire.joins) for (const [route, y] of wire.joins) wire.joins.set(route, height - y);
  }
  for (const joint of joints) joint.cy = height - joint.cy;
  for (const marker of layout.questions || []) marker.y = height - marker.y;
  for (const pair of couples) pair[2] = height - pair[2];
  return layout;
}

// Two lines leading to the same parents should meet on their inner edges.
// Keep the order at the fork where the paths diverge and turn only pairs
// along those paths. An earlier, nearer reunion takes precedence.
function faceSharedAncestors(forks, anchor, outgoing) {
  const fixed = new Set();
  function path(id) {
    const ids = [];
    while (outgoing.has(id)) {
      ids.push(id);
      id = anchor.get(outgoing.get(id));
    }
    return ids.reverse();
  }
  for (const children of forks) {
    if (children.length !== 2) continue;
    const paths = children.map(path);
    const fork = paths[0].findIndex((id,i) => id !== paths[1][i]);
    if (fork < 0) continue;
    const split = outgoing.get(paths[0][fork]);
    fixed.add(split);
    for (const ids of paths) {
      const inner = split.parents[0] === ids[fork] ? 1 : 0;
      for (const id of ids.slice(fork+1)) {
        const route = outgoing.get(id);
        if (fixed.has(route) || route.parents.length !== 2) continue;
        if (route.parents[inner] !== id) route.parents.reverse();
        fixed.add(route);
      }
    }
  }
}

// The shared family was measured above one child. Slide its entire branch
// toward the middle of the sibling bar, stopping at the first occupied
// column in any generation. The rest of the diagram stays in place.
function centerSharedAncestors(shared, {anchor, incoming, outgoing, mates, upper, rank, cards, gap, scale}) {
  const rows = new Map(), index = new Map();
  for (const id of upper.keys()) {
    const level = rank.get(id);
    if (!rows.has(level)) rows.set(level,[]);
    rows.get(level).push(id);
  }
  const x = id => upper.get(id);
  for (const row of rows.values()) {
    row.sort((a,b) => x(a)-x(b));
    row.forEach((id,i) => index.set(id,i));
  }
  for (const route of shared) {
    const delta = branchCenter(route.children.map(x))-x(anchor.get(route));
    if (!delta) continue;
    const branch = new Set(route.parents.filter(id => outgoing.get(id) === route));
    for (const id of branch) {
      for (const mate of mates.get(id) || []) branch.add(mate);
      const next = incoming.get(id);
      if (next && anchor.get(next) === id) {
        for (const parent of next.parents) if (outgoing.get(parent) === next) branch.add(parent);
      }
    }
    const sign = Math.sign(delta);
    let room = Math.abs(delta);
    for (const id of branch) {
      const peer = rows.get(rank.get(id))[index.get(id)+sign];
      if (!peer || branch.has(peer)) continue;
      const space = sign*(x(peer)-x(id)) - (gap+(cards.get(id).width+cards.get(peer).width)/2)*scale;
      room = Math.min(room,Math.max(0,space));
    }
    for (const id of branch) upper.set(id,x(id)+sign*room);
  }
}

// Pack lines of ancestors starting at the oldest generation.
// Each branch is measured relative to the child below it. The two parent
// branches must clear each other at every depth, not just at their roots.
function ancestorColumns(people, edges, cards, partners, familyCards, options) {
  if (people.size < 4 || edges.some(([a,b,n]) => n > 1 || !cards.has(a) || !cards.has(b))) return;
  const rank = comparisonRanks(people,edges,partners);
  const level = options.ancestorRoot ? rank.get(options.ancestorRoot) : Math.max(...rank.values());
  if (level === undefined || level-Math.min(...rank.values()) < 2) return;
  const relays = [];
  if (edges.some(([a,b,n]) => rank.get(b) !== rank.get(a)+n)) {
    // Paths to one family can have different lengths. Keep the parents
    // on the older row and give the longer stem a slot in each row below.
    if (!options.ancestorRoot || edges.some(([a,b,n]) =>
      n ? rank.get(b) <= rank.get(a) : rank.get(b) !== rank.get(a))) return;
    const {routes} = comparisonFamilies(edges,cards,rank,true,options.parentGroups,partners);
    if (routes.some(r => r.parents.some(id => rank.get(id) !== r.level))) return;
    cards = new Map(cards);
    edges = edges.filter(([,,steps]) => !steps);
    continueBranches(routes,null,rank,cards,null,edges,relays);
  }
  const families = comparisonFamilies(edges,cards,rank,false,options.parentGroups);
  const incoming = new Map(), outgoing = new Map(), pairs = new Set();
  for (const route of families.routes) {
    if (route.level >= level) continue;
    for (const id of route.children) {
      if (incoming.has(id)) return;
      incoming.set(id,route);
    }
    if (route.parents.length === 2) pairs.add(route.parents.slice().sort().join(','));
  }
  const base = options.ancestorRoot ? incoming.get(options.ancestorRoot)
    : families.routes.find(route => route.level === level-1);
  if (!base) return;
  const {children} = base;
  const upper = new Map(), queue = [base], anchor = new Map([[base,children[0]]]);
  const shared = [], forks = [];
  let split = false;
  for (const route of queue) {
    if (route !== base && route.children.length > 1) {
      if (!options.ancestorRoot) return;
      shared.push(route);
      forks.push(route.children);
    }
    if (route.parents.length === 2 && (options.ancestorRoot || route.parents.every(id => incoming.has(id)))) split = true;
    for (const id of route.parents) {
      // The same person can also occur in two different unions. Only the
      // first supplies their position, but both keep their family links.
      if (outgoing.has(id)) {
        if (!options.ancestorRoot) return;
        forks.push([anchor.get(outgoing.get(id)),anchor.get(route)]);
        continue;
      }
      outgoing.set(id,route);
      upper.set(id,0);
      const next = incoming.get(id);
      if (next && !anchor.has(next)) {
        anchor.set(next,id);
        queue.push(next);
      }
    }
  }
  if (!split) return;
  // A partner with no other visible links can sit outside the pair.
  // Unions crossing branches without a shared descent still need the network layout.
  const mates = new Map(), extra = new Set();
  for (const [a,b,n] of edges) {
    if (n || rank.get(a) >= level) continue;
    if (upper.has(a) && upper.has(b) && pairs.has([a,b].sort().join(','))) continue;
    const [parent,mate] = upper.has(a) ? [a,b] : [b,a];
    if (!upper.has(parent) || upper.has(mate) || incoming.has(mate) || outgoing.has(mate) || extra.has(mate)) return;
    if (!mates.has(parent)) mates.set(parent,[]);
    mates.get(parent).push(mate);
    extra.add(mate);
  }
  if ([...rank].some(([id,row]) => row < level && !upper.has(id) && !extra.has(id))) return;
  if ((!options.ancestorRoot || relays.length) && upper.size+extra.size+children.length !== rank.size) return;
  faceSharedAncestors(forks,anchor,outgoing);

  const percent = options.treeWidth ?? 100;
  const normal = options.pedigree ? 22 : options.compact ? 26 : 52;
  const scale = Math.max(1,percent/100);
  const gap = (percent < 100 ? 10+(normal-10)*(percent-60)/40 : normal) + (options.horizontalGap || 0);
  function pairSpace(a,b) {
    const facts = familyCards?.get([a,b].sort().join(','));
    return Math.max(gap, (facts?.width || 0)+8, facts?.gaps ? 96 : 16);
  }
  const profiles = new Map(), shifts = new Map();
  for (let i=queue.length-1; i>=0; i--) {
    const route = queue[i], [a,b] = route.parents;
    const arms = route.parents.map((id,index) => {
      // Above 100% scale the entire column pitch, including the space
      // between two branches whose widest rows are several levels up.
      const half = cards.get(id).width*scale/2;
      if (outgoing.get(id) !== route) return [{left:-half,right:half}];
      let extent = half;
      for (const mate of mates.get(id) || []) {
        const width = cards.get(mate).width*scale;
        extent += pairSpace(id,mate)*scale;
        shifts.set(mate,(index ? 1 : -1)*(extent+width/2));
        extent += width;
      }
      const spans = profiles.get(id) || [];
      spans.unshift(index ? {left:-half,right:extent} : {left:-extent,right:half});
      profiles.delete(id);
      return spans;
    });
    let profile = arms[0], extraSpace = 0;
    if (!b && outgoing.get(a) === route) shifts.set(a,0);
    if (b) {
      const pair = partners.get(a)?.has(b);
      const wa = cards.get(a).width, wb = cards.get(b).width;
      const span = options.pedigree ? Math.max(wa,wb) : (wa+wb)/2;
      const minimum = (span + pairSpace(a,b))*scale;
      const separation = Math.max(compactSeparation(arms[0],arms[1],gap*scale),minimum);
      extraSpace = (separation-minimum)/2;
      // Aim at the middle of the gap between cards. Pedigree symbols
      // have equal widths even when the names beneath them differ.
      const offset = pair && !options.pedigree ? (wb-wa)/4 : 0;
      const left = offset-separation/2, right = offset+separation/2;
      if (outgoing.get(a) === route) shifts.set(a,left);
      if (outgoing.get(b) === route) shifts.set(b,right);
      profile = [];
      mergeCompactProfile(profile,arms[0],left);
      mergeCompactProfile(profile,arms[1],right);
    }
    profiles.set(anchor.get(route),profile);
    // Reserve a family-sized opening on every other path. Copying the
    // whole subtree here can double the width at every repeated generation.
    if (route !== base) for (const child of route.children) {
      if (child !== anchor.get(route)) {
        profiles.set(child,[{left:profile[0].left+extraSpace,right:profile[0].right-extraSpace}]);
      }
    }
  }
  for (const route of queue) {
    const center = upper.get(anchor.get(route)) ?? 0;
    for (const id of route.parents) {
      if (outgoing.get(id) !== route) continue;
      upper.set(id,center+shifts.get(id));
      for (const mate of mates.get(id) || []) upper.set(mate,upper.get(id)+shifts.get(mate));
    }
  }
  if (shared.length) centerSharedAncestors(shared,{anchor,incoming,outgoing,mates,upper,rank,cards,gap,scale});
  return {upper,children,level,rank,families,gap:gap*scale,edges,cards,relays};
}

function routeComparison(people, edges, cards, partners, familyCards, options = {}) {
  const {compact, wildwood} = options;
  const padding = compact ? 12 : 18;
  const panels = connectedPanels(people, edges);
  if (!wildwood && !options.generations && panels.length === 1 &&
      (options.ancestorRoot || (!options.horizontalGap && !options.verticalGap))) {
    const ancestry = ancestorColumns(people,edges,cards,partners,familyCards,options);
    if (ancestry) {
      // A plain ancestor tree needs no row ordering or wrapping pass.
      if (ancestry.upper.size + ancestry.children.length === ancestry.rank.size) {
        const {rank,children,upper} = ancestry;
        const position = new Map();
        let x = 0;
        for (const id of children) {
          const half = cards.get(id).width/2;
          position.set(id,{x:x+half});
          x += 2*half + ancestry.gap;
        }
        for (const id of upper.keys()) position.set(id,{});
        const routed = routeComparisonLinks(ancestry.edges,ancestry.cards,position,rank,partners,{
          padding,min:Math.min(...rank.values()),max:rank.get(children[0]),compact,
          pedigree:options.pedigree,diagonal:options.diagonal,verticalGap:options.verticalGap,ancestry
        },ancestry.families,familyCards);
        for (const id of ancestry.relays) position.delete(id);
        return {...routed,position,adjustable:true};
      }
      // Direct line can also include partners and descendants. Let the
      // normal layout position those rows before centering the ancestors.
      options = {...options,ancestry};
    }
  }
  if (options.pedigree) return pedigreeLayout(panels,cards,partners,familyCards,options);
  if (panels.length > 1) {
    return packFamilyColumns(panels, cards, partners, familyCards, padding, options);
  }
  if (compact || wildwood) return compactTree(people, edges, cards, partners, familyCards, padding, options);
  // Try several repeatable orders. A different initial order can keep a
  // family together even when successive layout sweeps settle in a local optimum.
  const attempts = options.partnerWeight || people.size > 700 ? 1 : people.size > 350 ? 2 : people.size > 180 ? 8 : 36;
  let best, bestCrossings = Infinity, bestLength = Infinity;
  for (let attempt = 0; attempt < attempts; attempt++) {
    let seed = attempt;
    const shuffle = values => {
      const order = [...values];
      for (let i = order.length - 1; i > 0; i--) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const j = seed % (i + 1);
        [order[i], order[j]] = [order[j], order[i]];
      }
      return order;
    };
    const orderedPeople = attempt ? shuffle(people) : people;
    const orderedEdges = attempt ? shuffle(edges) : edges;
    const rank = comparisonRanks(orderedPeople, orderedEdges, partners);
    // Use continuations when one of several parents is on an earlier row.
    if (!attempt && edges.some(([a,b,n]) => n === 1 && rank.get(b) > rank.get(a)+1 &&
      edges.some(([p,c,steps]) => steps === 1 && c === b && p !== a))) {
      return packFamilyColumns([{people,edges,rank}], cards, partners, familyCards, padding, options);
    }
    // Anchor an unparented sibling group at its first visible generation.
    const firstChild = new Map();
    for (const [parent,child,steps] of orderedEdges) {
      if (steps === 1 && !cards.has(parent)) {
        firstChild.set(parent, Math.min(firstChild.get(parent) ?? Infinity, rank.get(child)));
      }
    }
    for (const [id,level] of firstChild) rank.set(id,level-1);
    const min = Math.min(...rank.values()), max = Math.max(...rank.values());
    const families = comparisonFamilies(orderedEdges, cards, rank, false, options.parentGroups);
    const {position, width, household} = placeComparisonCards(orderedEdges, cards, rank, partners, families, padding, familyCards, compact, options);
    const rows = Array.from({length:max-min+1},()=>[]);
    for (const block of new Set(household.values())) {
      if (cards.has(block.offsets.keys().next().value)) rows[block.level-min].push(block);
    }
    for (const row of rows) row.sort((a,b) => a.x-b.x);
    centerFamilyRows(rows,families.routes,position,cards,familyCards,padding,width-padding,options);
    const routed = routeComparisonLinks(orderedEdges, cards, position, rank, partners,
      {width, padding, min, max, compact, ancestry:options.ancestry, spacing:options.spacing, verticalGap:options.verticalGap}, families, familyCards);
    const candidate = {...routed, position};
    const crossings = options.generations || people.size > 700 || options.ancestry ? 0 : liftComparisonLeaves(candidate, cards, orderedEdges);
    const length = candidate.wires.reduce((total, {x1, y1, x2, y2}) => total + Math.abs(x1 - x2) + Math.abs(y1 - y2), 0);
    if (crossings < bestCrossings || (crossings === bestCrossings && length < bestLength)) {
      best = candidate;
      bestCrossings = crossings;
      bestLength = length;
    }
    if (attempt === 0 && !crossings && candidate.height === routed.height) break;
  }
  return best;
}

function comparisonFamilies(edges, cards, rank, spanRows = false, parentGroups, partners) {
  const parentsByChild = new Map();
  for (const [parent, child, steps] of edges) {
    if (steps !== 1 || (!spanRows && rank.get(parent) + 1 !== rank.get(child))) continue;
    if (!parentsByChild.has(child)) parentsByChild.set(child, []);
    parentsByChild.get(child).push(parent);
  }

  const families = new Map();
  for (const [child, parents] of parentsByChild) {
    // Keep each recorded couple together. In a partial diagram the two
    // visible parents might belong to entirely different families.
    const recorded = parentGroups?.get(child);
    const candidates = recorded?.length > 1 ? recorded.map(group =>
      group.map(id => parents.find(p => cards.get(p)?.origin === id) ?? id)) : [parents];
    const groups = [], single = new Set(parents);
    for (const pair of candidates) {
      if (pair.length !== 2 || !pair.every(id => cards.has(id) && parents.includes(id))
          || (rank.get(pair[0]) !== rank.get(pair[1]) &&
            (!spanRows || !partners || partners.get(pair[0])?.has(pair[1])))) continue;
      if (pair.some(id => single.has(id))) groups.push(pair);
      for (const id of pair) single.delete(id);
    }
    for (const id of single) groups.push([id]);
    for (const group of groups) {
      const key = group.slice().sort().join(',');
      if (!families.has(key)) families.set(key, {parents: group, children: [], level: Math.max(...group.map(id => rank.get(id)))});
      families.get(key).children.push(child);
    }
  }

  return {routes: [...families.values()], parentsByChild};
}

function comparisonHouseholds(edges, cards, rank, partners, routes, familyCards = null, compact = false, spacing = 1, horizontalGap = 0) {
  const neighbours = new Map(Array.from(rank.keys(), id => [id, new Set()]));
  const pairs = routes.filter(({parents: [a, b]}) => b && partners.get(a)?.has(b))
    .sort((a, b) => b.children.length - a.children.length).map(route => route.parents);
  for (const [a, b, steps] of edges) {
    if (!steps && cards.has(a) && cards.has(b) && rank.get(a) === rank.get(b)) pairs.push([a, b]);
  }
  for (const [a, b] of pairs) {
    if (neighbours.get(a).size >= 2 || neighbours.get(b).size >= 2) continue;
    const chain = new Set([a]);
    for (const id of chain) neighbours.get(id).forEach(peer => chain.add(peer));
    if (chain.has(b)) continue;
    neighbours.get(a).add(b);
    neighbours.get(b).add(a);
  }
  const rows = new Map(), household = new Map();
  for (const [start, peers] of neighbours) {
    if (household.has(start) || peers.size > 1) continue;
    const level = rank.get(start), offsets = new Map();
    const block = {x: 0, width: 0, level, offsets, links: []};
    let prev = null;
    for (let id = start; id; id = Array.from(neighbours.get(id)).find(peer => !household.has(peer))) {
      const width = cards.get(id)?.width ?? 48;
      if (offsets.size) {
        const famW = prev && familyCards ? (familyCards.get([prev, id].sort().join(','))?.width || 0) : 0;
        block.width += horizontalGap + (compact ? Math.max(26, famW + 8) : Math.max(44*spacing, famW + 16));
      }
      offsets.set(id, block.width + width / 2);
      block.width += width;
      household.set(id, block);
      prev = id;
    }
    for (const [id, offset] of offsets) offsets.set(id, offset - block.width / 2);
    if (!rows.has(level)) rows.set(level, []);
    rows.get(level).push(block);
  }
  return {rows, household, pairs};
}

function fitComparisonRow(row, preferred, gap, width) {
  // Shift contiguous runs by their average displacement. This keeps each
  // family's preferred position wherever there is room, even in a sparse row.
  let next = 0;
  const runs = [];
  row.forEach((block, i) => {
    const packed = next + block.width / 2;
    next += block.width + gap;
    block.x = packed;
    let run = {start: i, end: i + 1, shift: preferred.get(block) - packed};
    while (runs.length && runs.at(-1).shift > run.shift) {
      const previous = runs.pop();
      const shift = (previous.shift * (previous.end - previous.start)
        + run.shift * (run.end - run.start)) / (run.end - previous.start);
      run = {start: previous.start, end: run.end, shift};
    }
    runs.push(run);
  });
  for (const {start, end, shift} of runs) {
    const offset = width === undefined ? shift : Math.max(0, Math.min(width - next + gap, shift));
    for (let i = start; i < end; i++) row[i].x += offset;
  }
}

// A branch is centered on the span of its outer children. An extra child
// close to one end of the bar must not pull the stem in that direction.
function branchCenter(points) {
  return (Math.min(...points) + Math.max(...points))/2;
}

// Subtract the tightly packed positions so that the remaining offsets
// only have to be nondecreasing. A fork fixes an offset, or an interval
// when the stem can slide between partners. Reserve sibling centers first,
// then align single-child lines within the space that remains.
function centerBranchRow(slots, left, right) {
  let cursor = left;
  for (const slot of slots) {
    slot.packed = cursor+slot.width/2;
    cursor += slot.width;
  }
  const free = Math.max(0,right-cursor);
  const clamp = (x,low,high) => Math.max(low,Math.min(x,high));
  for (const slot of slots) {
    slot.low = 0;
    slot.high = free;
  }
  for (const priority of [2,1]) {
    let low = 0, high = free;
    for (const slot of slots) {
      const target = slot.priority === priority ? slot.min-slot.packed : slot.low;
      low = Math.max(low,clamp(target,slot.low,slot.high));
      slot.floor = low;
    }
    for (let i=slots.length-1; i>=0; i--) {
      const slot = slots[i];
      const target = slot.priority === priority ? slot.max-slot.packed : slot.high;
      high = Math.min(high,clamp(target,slot.low,slot.high));
      // Incompatible centers (e.g. interleaved cousins) leave a range
      // between the requests. Preserve the existing order in that range.
      slot.low = Math.min(slot.floor,high);
      slot.high = Math.max(slot.floor,high);
    }
  }
  for (const slot of slots) slot.x = clamp(slot.x,slot.packed+slot.low,slot.packed+slot.high);
}

function partnerInset(flag) {
  return flag === '?' ? 48 : flag ? 30 : 6;
}

function comparisonTrackCrossings(upper, lower) {
  const ul = upper.left, ur = upper.right, ll = lower.left, lr = lower.right;
  if (ur <= ll || lr <= ul) return 0;
  let count = 0;
  for (let i = 0; i < lower.sources.length; i++) {
    const x = lower.sources[i];
    if (ul < x && x < ur) count++;
  }
  for (let i = 0; i < upper.targets.length; i++) {
    const x = upper.targets[i];
    if (ll < x && x < lr) count++;
  }
  return count;
}

function comparisonDetour(exit, entry, blocked) {
  // A skipped generation may have a clear corridor between its households.
  // Choose the closest free point to the midpoint of the two endpoints.
  const midpoint = (exit + entry) / 2;
  if (!blocked.length) return Math.max(8, midpoint);
  const sorted = blocked.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  // Merge strictly overlapping open intervals so touching boundaries stay free.
  const merged = [];
  for (let i = 0; i < sorted.length; i++) {
    const [left, right] = sorted[i];
    if (left >= right) continue;
    const last = merged[merged.length - 1];
    if (last && left < last[1]) {
      if (right > last[1]) last[1] = right;
    } else {
      merged.push([left, right]);
    }
  }
  function isFree(x) {
    if (x < 8) return false;
    let lo = 0, hi = merged.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const [left, right] = merged[mid];
      if (x <= left) hi = mid - 1;
      else if (x >= right) lo = mid + 1;
      else return false;
    }
    return true;
  }
  let nearest = Infinity;
  function consider(x) {
    if (isFree(x) && Math.abs(x - midpoint) < Math.abs(nearest - midpoint)) nearest = x;
  }
  consider(midpoint);
  consider(8);
  for (let i = 0; i < merged.length; i++) {
    consider(merged[i][0]);
    consider(merged[i][1]);
  }
  return nearest;
}

function placeComparisonCards(edges, cards, rank, partners, {routes}, padding, familyCards = null, compact = false,
  {partnerWeight = 0, balancePartners, spacing = 1, horizontalGap = 0} = {}) {
  const gap = horizontalGap + (compact ? 18 : 64*spacing);
  const {rows, household, pairs} = comparisonHouseholds(edges, cards, rank, partners, routes, familyCards, compact, spacing, horizontalGap);
  const blocks = Array.from(rows.values()).flat();
  const cardX = id => household.get(id).x + household.get(id).offsets.get(id);
  // A card has room for only two adjacent partners. Count each additional
  // union once, including marriages without children and implicit couples.
  const separatePairs = new Map();
  if (partnerWeight) for (const [a,b] of pairs) {
    if (household.get(a) !== household.get(b)) separatePairs.set([a,b].sort().join(','),[a,b]);
  }
  for (const [a, b, steps] of edges) {
    const first = household.get(a), second = household.get(b);
    if (first === second || (partnerWeight && !steps && first.level === second.level)) continue;
    first.links.push({here: a, there: b, peer: second, weight: steps === 1 ? 1 : 0.35});
    second.links.push({here: b, there: a, peer: first, weight: steps === 1 ? 1 : 0.35});
  }
  for (const [a,b] of separatePairs.values()) {
    const first = household.get(a), second = household.get(b);
    first.links.push({here:a, there:b, peer:second, weight:partnerWeight, partner:true});
    second.links.push({here:b, there:a, peer:first, weight:partnerWeight, partner:true});
  }
  const centers = new Map();
  if (balancePartners) for (const block of blocks) {
    const peers = new Set(block.links.filter(link => link.partner).map(link => link.peer));
    if (peers.size < 2) continue;
    if (!centers.has(block.level)) centers.set(block.level,[]);
    centers.get(block.level).push({block,peers});
  }
  const levels = [...rows.keys()].sort((a, b) => a - b);
  const byLevel = new Map(levels.map(level => [level, routes.filter(route => route.level === level)]));
  const widths = Array.from(rank.keys(), id => cards.get(id)?.width).filter(Number.isFinite);
  const meanWidth = widths.reduce((sum, width) => sum + width, 0) / (widths.length || 1);
  function cost() {
    let score = 0;
    for (const [a,b] of separatePairs.values()) score += partnerWeight * Math.abs(cardX(a)-cardX(b));
    for (const group of byLevel.values()) {
      const tracks = group.map(({parents, children}) => {
        const origins = parents.map(cardX), targets = children.map(cardX);
        const origin = (Math.min(...origins) + Math.max(...origins)) / 2;
        const left = Math.min(origin, ...targets), right = Math.max(origin, ...targets);
        const span = right - left;
        const separate = parents.length === 2 && household.get(parents[0]) !== household.get(parents[1]);
        score += span + span * span / 1400 + Math.abs(origins[0] - origins.at(-1)) * Number(separate);
        for (const port of targets) score += Math.abs(port - origin) * 0.25 + 65 * Number(Math.abs(port - origin) > 12);
        return {sources: [origin], targets, left, right};
      });
      for (let i = 0; i < tracks.length; i++) {
        const first = tracks[i];
        for (let j = i + 1; j < tracks.length; j++) {
          const second = tracks[j];
          if (first.right <= second.left || second.right <= first.left) continue;
          score += Math.min(comparisonTrackCrossings(first, second), comparisonTrackCrossings(second, first))
            * (meanWidth + gap) * 4;
        }
      }
    }
    return score;
  }
  for (const row of rows.values()) fitComparisonRow(row, new Map(row.map(block => [block, 0])), gap);
  let best = [], bestCost = Infinity;
  const maxSweeps = cards.size > 700 ? 10 : 18;
  for (let sweep = 0; sweep <= maxSweeps; sweep++) {
    const order = sweep % 2 ? levels : levels.slice().reverse();
    for (const level of order) {
      const row = rows.get(level), preferred = new Map();
      for (const block of row) {
        const primary = block.links.filter(({peer}) => sweep % 2 ? peer.level < level : peer.level > level);
        const links = sweep >= 9 || !primary.length ? block.links :
          partnerWeight ? primary.concat(block.links.filter(link => link.partner)) : primary;
        if (!links.length) {
          preferred.set(block, block.x);
          continue;
        }
        let sum = 0, offset = 0, weight = 0, product = 0;
        for (const link of links) {
          const importance = primary.includes(link) ? 1.35 * link.weight : link.weight;
          const target = cardX(link.there), port = block.offsets.get(link.here);
          sum += target * importance;
          offset += port * importance;
          weight += importance;
          product += target * port * importance;
        }
        if (product - sum * offset / weight < -1e-6) {
          for (const [id, value] of block.offsets) block.offsets.set(id, -value);
          offset = -offset;
        }
        preferred.set(block, (sum - offset) / weight);
      }
      row.sort((a, b) => preferred.get(a) - preferred.get(b));
      // Tied preferences (especially childless partners) otherwise put
      // everyone on one side. Preserve the order between partners.
      for (const {block,peers} of centers.get(level) || []) {
        const rest = row.filter(other => peers.has(other));
        row.splice(row.indexOf(block),1);
        const middle = Math.floor((rest.length+sweep%2)/2);
        row.splice(row.indexOf(rest[middle]),0,block);
      }
      fitComparisonRow(row, preferred, gap);
    }
    const score = cost();
    if (score < bestCost) {
      bestCost = score;
      best = blocks.map(({x, offsets}) => ({x, offsets: new Map(offsets)}));
    }
  }
  blocks.forEach((block, i) => Object.assign(block, best[i]));
  const left = Math.min(...blocks.map(block => block.x - block.width / 2));
  const right = Math.max(...blocks.map(block => block.x + block.width / 2));
  const position = new Map(Array.from(rank.keys(), id => [id, {x: Math.round((cardX(id) - left + padding) * 2) / 2}]));
  return {position, width: Math.ceil(right - left + 2 * padding), household};
}

const bridgeRadius = 10;
const minimumExitGap = 2*bridgeRadius + 4;
const connectionGap = minimumExitGap + 2;

// Reserve a card's partner exits together so avoiding a busy column
// cannot reverse their order. First leave room for the remaining exits
// on the right, then fit each one as close to its preferred x as possible.
function unionExits(center, width, count, occupied) {
  const inset = Math.max(0, width/2 - 8);
  const span = Math.min((count-1)*connectionGap, 2*inset);
  const columns = Array.from(occupied?.keys() || [])
    .filter(x => Math.abs(x-center) < inset+minimumExitGap).sort((a,b) => a-b);
  const reverse = columns.slice().reverse();
  function clear(x, step) {
    for (const column of step < 0 ? reverse : columns) {
      if (Math.abs(x-column) < Math.abs(step)) x = column+step;
    }
    return x;
  }
  // A passing column can move an exit, but must not compress a whole
  // row of arches to the clearance available beside that one column.
  const fits = 2*inset >= (count-1)*connectionGap;
  for (const gap of [minimumExitGap, 16, 12, 8, 6, 4, 2, 1, 0]) {
    const pitch = fits ? minimumExitGap : gap;
    const exits = [];
    let right = center + inset;
    for (let i=count-1; i>=0; i--) {
      exits[i] = clear(right, -gap);
      right = exits[i]-pitch;
    }
    if (exits[0] < center-inset) continue;
    let left = center - inset;
    for (let i=0; i<count; i++) {
      const preferred = center + (count === 1 ? 0 : span*(i/(count-1)-.5));
      const target = Math.max(left, Math.min(preferred, exits[i]));
      const a = clear(target, -gap), b = clear(target, gap);
      exits[i] = a >= left && target-a <= b-target ? a : b;
      left = exits[i]+pitch;
    }
    return exits;
  }
}

// Nest short unions inside long ones. At a shared card the nearest partner
// leaves from the outside edge, so the longer lines can pass underneath.
function placeUnionRails(rails, position, cards, occupied, ports) {
  const rows = new Map(), ends = new Map();
  const x = id => position.get(id).x;
  for (const rail of rails) {
    if (x(rail.a) > x(rail.b)) [rail.a,rail.b] = [rail.b,rail.a];
    for (const id of [rail.a,rail.b]) {
      if (!ends.has(id)) ends.set(id, []);
      ends.get(id).push(rail);
    }
    if (!rows.has(rail.level)) rows.set(rail.level,{rails:[],height:0});
    rows.get(rail.level).rails.push(rail);
  }
  for (const [id, list] of ends) {
    const other = rail => id === rail.a ? rail.b : rail.a;
    list.sort((a,b) => Number(a.a === id) - Number(b.a === id) || x(other(b))-x(other(a)));
    const card = cards.get(id);
    const exits = ports.get(id) || unionExits(x(id), card?.labelHeight ? card.height : card?.width ?? 48,
      list.length, occupied.get(list[0].level));
    for (const [i,rail] of list.entries()) {
      rail[id === rail.a ? 'left' : 'right'] = exits[i];
    }
  }
  for (const rail of rails) {
    const count = ends.get(rail.a).length - ends.get(rail.b).length;
    rail.labelEnd = Math.sign(count);
  }
  for (const row of rows.values()) {
    const lanes = [];
    for (const rail of row.rails.sort((a,b) => (a.right-a.left)-(b.right-b.left))) {
      let lane = 0;
      for (const [i, peers] of lanes.entries()) {
        if (peers.some(p => p.right+10 > rail.left && rail.right+10 > p.left)) lane = i+1;
      }
      (lanes[lane] ??= []).push(rail);
    }
    for (const lane of lanes) {
      row.height += Math.max(...lane.map(({facts}) => Math.max((facts?.height || 0) +
        (facts?.register ? facts.register.height+10 : 0), facts?.gaps ? 50 : 0))) + 18;
      for (const rail of lane) rail.y = row.height;
    }
  }
  return rows;
}

// Keep the family text above its own line, clear of descending stems and bridges.
function unionLabelX(rail, wires, verticalSorted = false) {
  const {left,right,y,facts,labelEnd} = rail;
  const mid = (left+right)/2;
  const cuts = [left,right];
  if (verticalSorted) {
    let lo = 0, hi = wires.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (wires[m].x1 <= left) lo = m + 1;
      else hi = m;
    }
    for (let i = lo; i < wires.length; i++) {
      const wire = wires[i];
      if (wire.x1 >= right) break;
      if (Math.min(wire.y1,wire.y2) < y && Math.max(wire.y1,wire.y2) >= y) cuts.push(wire.x1);
    }
  } else {
    for (const wire of wires) {
      if (wire.x1 === wire.x2 && left < wire.x1 && wire.x1 < right &&
          Math.min(wire.y1,wire.y2) < y && Math.max(wire.y1,wire.y2) >= y) cuts.push(wire.x1);
    }
  }
  cuts.sort((a,b) => a-b);
  // Leave a short straight segment between the corner and the nearest arch.
  const clearance = Math.min(cuts[1]-left, right-cuts.at(-2));
  rail.bend = Math.min(14, (right-left)/2, Math.max(0, clearance-bridgeRadius-1));
  if (!facts) return mid;
  // In nested lines put each date near the partner at the outer end.
  const inset = facts.width/2 + bridgeRadius + 3;
  const target = labelEnd < 0 ? left+inset+6 : labelEnd > 0 ? right-inset-6 : mid;
  return clearLabelX(cuts, target, inset);
}

function clearLabelX(cuts, target, inset) {
  let best = (cuts[0]+cuts.at(-1))/2, distance = Infinity;
  for (let i=1; i<cuts.length; i++) {
    const lo = cuts[i-1]+inset, hi = cuts[i]-inset;
    if (lo > hi) continue;
    const x = Math.max(lo, Math.min(hi,target));
    if (Math.abs(x-target) < distance) {
      best = x;
      distance = Math.abs(x-target);
    }
  }
  return best;
}

// Only stems crossing the space immediately above the fork can obscure
// the caption. Earlier lanes have already turned toward their children.
function siblingLabelX(track, peers, bypasses) {
  const {left,right,level,lane} = track;
  const cuts = [left,right];
  for (const peer of peers) {
    if (peer.lane === lane) continue;
    const stems = peer.lane < lane ? peer.targets : peer.sources;
    for (const x of stems) if (left < x && x < right) cuts.push(x);
  }
  for (const {firstGap,lastGap,side} of bypasses) {
    if (firstGap < level && level < lastGap && left < side && side < right) cuts.push(side);
  }
  cuts.sort((a,b) => a-b);
  // Allow room for the longest translation. On a very narrow fork use
  // the widest opening instead of centering the text on another stem.
  const widest = Math.max(...cuts.slice(1).map((x,i) => x-cuts[i]));
  return clearLabelX(cuts, (left+right)/2, Math.min(66, widest/2));
}

// Parents with no recorded partnership occupy separate households. Once
// rows are packed, center their shared descent on the two card centers.
// Keep partners and their descendants together wherever the row allows.
function centerParentJoins(routes, rows, order, position, rank, cards, partners, gap, width, padding) {
  const joins = routes.filter(({parents:[a,b]}) => b && !partners.get(a)?.has(b));
  if (!joins.length) return width;
  const x = id => position.get(id).x;
  const half = id => cards.get(id).width/2;
  const outgoing = new Map();
  for (const route of routes) for (const id of route.parents) {
    if (!outgoing.has(id)) outgoing.set(id,[]);
    outgoing.get(id).push(route);
  }
  function move(ids, dx, descendants = false) {
    if (Math.abs(dx) < 1e-6) return;
    const sign = Math.sign(dx);
    const shifts = new Map(), pending = [];
    function push(id, distance) {
      if (distance <= (shifts.get(id) || 0)) return;
      shifts.set(id,distance);
      pending.push(id);
    }
    for (const id of ids) push(id,Math.abs(dx));
    for (const id of pending) {
      const distance = shifts.get(id);
      for (const peer of partners.get(id) || []) {
        if (order.has(peer) && rank.get(peer) === rank.get(id)) push(peer,distance);
      }
      if (descendants) for (const {parents,children} of outgoing.get(id) || []) {
        const shift = Math.min(...parents.map(p => shifts.get(p) || 0));
        if (shift) for (const child of children) push(child,shift);
      }
      // Pass only the excess to a neighbor. This preserves the row order
      // even when a child's column is already packed against another.
      const next = rows.get(rank.get(id))[order.get(id)+sign];
      if (!next) continue;
      const margin = !cards.get(id).height || !cards.get(next).height ? 12 : gap;
      const space = sign*(x(next)-x(id)) - half(id) - half(next) - margin;
      push(next,distance-Math.max(0,space));
    }
    for (const [id,distance] of shifts) position.get(id).x += sign*distance;
  }
  for (const {parents,children} of joins.sort((a,b) => a.level-b.level)) {
    // If the parents occupy different rows, line up the earlier card
    // and its continuation without moving it through intervening cards.
    for (const id of parents) {
      const origin = cards.get(id).origin;
      if (!origin) continue;
      move([id],x(origin)-x(id));
    }
    const center = branchCenter(parents.map(x));
    let targets = children;
    // The first fork or child may be several rows below the join.
    while (targets.length === 1 && !cards.get(targets[0]).height) {
      const id = targets[0], next = outgoing.get(id)?.[0];
      if (!next || next.parents.length !== 1) break;
      move([id],center-x(id));
      targets = next.children;
    }
    move(targets,center-branchCenter(targets.map(x)),true);
  }
  let left = padding, right = width-padding;
  for (const row of rows.values()) {
    left = Math.min(left,x(row[0])-half(row[0]));
    right = Math.max(right,x(row.at(-1))+half(row.at(-1)));
  }
  if (left < padding) for (const point of position.values()) point.x += padding-left;
  return right-left+2*padding;
}

function routeComparisonLinks(edges, cards, position, rank, partners, {width, padding, min, max, compact, wildwood, offsets, pedigree, diagonal, tipSpacing, ancestry, spacing:branchSpacing = 1, verticalGap = 0},
  {routes, parentsByChild} = comparisonFamilies(edges, cards, rank), familyCards = null) {
  const tracks = new Map(), occupied = new Map(), occupiedBuckets = new Map();
  const connectionWidths = new Map(), railPorts = new Map(), cardPorts = new Map();
  const upperFans = new Map(), lowerFans = new Map();
  function allowSpace(id, count, fans) {
    if (count < 3) return;
    const width = (count-1)*connectionGap + 24;
    if (width > Math.max(cards.get(id).width,connectionWidths.get(id) || 0)) connectionWidths.set(id,width);
    // A pedigree symbol keeps its standard dimensions. Fan the lines out
    // within its column before the first crossing, outside the name.
    if (pedigree) fans.set(id,Math.ceil(width/4));
  }
  function addBucketPoint(buckets, x, owner) {
    const b = Math.floor(x / 24);
    let list = buckets.get(b);
    if (!list) buckets.set(b, list = []);
    for (let i = 0; i < list.length; i++) {
      if (list[i][0] === x) { list[i][1] = owner; return; }
    }
    list.push([x, owner]);
  }
  function hasNearby(buckets, x, clearance, route) {
    if (!buckets) return false;
    const b = Math.floor(x / 24);
    for (let k = b - 1; k <= b + 1; k++) {
      const list = buckets.get(k);
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const entry = list[i];
        if (entry[1] !== route && Math.abs(x - entry[0]) < clearance) return true;
      }
    }
    return false;
  }
  function reserve(level, x, route) {
    if (!occupied.has(level)) {
      occupied.set(level, new Map());
      occupiedBuckets.set(level, new Map());
    }
    const uses = occupied.get(level);
    const owner = uses.has(x) && uses.get(x) !== route ? null : route;
    uses.set(x, owner);
    addBucketPoint(occupiedBuckets.get(level), x, owner);
  }
  function reserveX(level, x, inset, route, preferred = x) {
    if (!occupied.has(level)) {
      occupied.set(level, new Map());
      occupiedBuckets.set(level, new Map());
    }
    const uses = occupied.get(level);
    const buckets = occupiedBuckets.get(level);
    // Preserve already aligned stems, but leave room for a bridge between
    // different families that use the same column in consecutive rows.
    preferred = Math.max(x - inset, Math.min(x + inset, preferred));
    for (const clearance of [24, 12, 4]) {
      for (let offset = 0; offset <= inset; offset += 2) {
        for (const candidate of offset ? [preferred - offset, preferred + offset] : [preferred, x]) {
          if (Math.abs(candidate - x) > inset) continue;
          if (hasNearby(buckets, candidate, clearance, route)) continue;
          uses.set(candidate, route);
          addBucketPoint(buckets, candidate, route);
          return candidate;
        }
      }
    }
    return x;
  }
  function port(id, level, route, preferred) {
    // An invisible continuation has no card to cover a change of column.
    // Both segments must meet at the exact point reserved for this row.
    if (cards.get(id)?.height === 0) return position.get(id).x;
    const point = cardPorts.get(id)?.get(route);
    if (point !== undefined) return point;
    if (pedigree) return reserveX(level,position.get(id).x,8,route);
    const inset = Math.max(0, (cards.get(id)?.width || 48) / 2 - 8);
    return reserveX(level, position.get(id).x, inset, route, preferred);
  }
  function addTrack(level, sources, targets) {
    if (!tracks.has(level)) tracks.set(level, []);
    const xs = [...sources, ...targets];
    const track = {level, sources, targets, left: Math.min(...xs), right: Math.max(...xs)};
    tracks.get(level).push(track);
    return track;
  }

  if (ancestry) {
    const {upper,children} = ancestry;
    const center = branchCenter(children.map(id => position.get(id).x));
    for (const [id,dx] of upper) position.get(id).x = center + dx;
    let left = Infinity, right = -Infinity;
    for (const [id,point] of position) {
      const half = cards.get(id).width/2;
      left = Math.min(left,point.x-half);
      right = Math.max(right,point.x+half);
    }
    for (const point of position.values()) point.x += padding-left;
    width = right-left+2*padding;
  }
  const rows = new Map();
  for (const id of position.keys()) {
    if (!cards.has(id)) continue;
    const level = rank.get(id);
    if (!rows.has(level)) rows.set(level, []);
    rows.get(level).push(id);
  }
  const order = new Map();
  for (const row of rows.values()) {
    row.sort((a, b) => position.get(a).x - position.get(b).x);
    row.forEach((id, index) => order.set(id, index));
  }
  if (wildwood) alignWildwoodRelays(routes, rows, order, position, cards, partners);
  // The ancestor pass already centered these joins. Moving their children
  // again can pull an unrelated branch out of its column.
  const joins = ancestry ? routes.filter(r => !ancestry.upper.has(r.parents[0])) : routes;
  width = centerParentJoins(joins,rows,order,position,rank,cards,partners,pedigree ? 8 : compact ? 18 : 64*branchSpacing,width,padding);
  // Only household neighbors are guaranteed a gap wide enough for the facts.
  // Other partners get a separate connector below the row, with its own label.
  const rails = [], joined = new Set();
  function registerUnion(a, b) {
    const key = [a, b].sort().join(',');
    joined.add(key);
    const facts = familyCards?.get(key);
    const gap = Math.abs(position.get(a).x - position.get(b).x)
      - (pedigree ? pedigreeSize : ((cards.get(a)?.width ?? 48) + (cards.get(b)?.width ?? 48))/2);
    if (Math.abs(order.get(a) - order.get(b)) === 1 && gap >= (facts?.width || 0) + 4) return null;
    const rail = {a, b, level:rank.get(a), facts, steps:0};
    rails.push(rail);
    return rail;
  }
  // A zero-height slot carries a stem straight through a crowded row.
  // Reserve its fixed x first. A nearby child can take its line a little
  // off center to leave room for a bridge at the end of the fork.
  for (const route of routes) {
    for (const parent of route.parents) {
      if (cards.get(parent)?.height === 0) reserve(route.level, position.get(parent).x, route);
    }
  }
  // Give separate families equal space on the child's card. Order the
  // entry points by the origins above, including stems from earlier rows.
  const entries = new Map();
  for (const route of routes) {
    for (const id of route.children) {
      if (parentsByChild.get(id).length <= route.parents.length || !cards.has(id)) continue;
      if (!entries.has(id)) entries.set(id, []);
      entries.get(id).push(route);
    }
  }
  for (const [id, branches] of entries) {
    allowSpace(id,branches.length,upperFans);
    const origin = route => route.parents.reduce((sum, parent) =>
      sum + (position.get(parent)?.x ?? position.get(id).x), 0)/route.parents.length;
    branches.sort((a,b) => origin(a) - origin(b));
  }
  const fixedBuckets = new Map();
  for (const [level, buckets] of occupiedBuckets) {
    const copy = new Map();
    for (const [b, list] of buckets) copy.set(b, list.map(entry => [entry[0], entry[1]]));
    fixedBuckets.set(level, copy);
  }
  for (const route of routes) {
    const {level, parents} = route;
    route.targets = route.children.map(id => {
      const x = position.get(id).x;
      const branches = entries.get(id);
      if (branches?.length > 1) {
        const span = pedigree && !upperFans.has(id) ? 36 : cards.get(id).width;
        const gap = Math.min(32, Math.max(0,span-16)/(branches.length-1));
        return x + gap * (branches.indexOf(route) - (branches.length - 1)/2);
      }
      if (!hasNearby(fixedBuckets.get(level), x, bridgeRadius+2, route)) return x;
      const inset = Math.min(12, (cards.get(id)?.width ?? 0)/2 - 8);
      return inset > 0 ? reserveX(level, x, inset, route) : x;
    });
    for (const x of route.targets) reserve(level, x, route);
  }
  const skipped = edges.filter(([parent, child, steps]) => steps !== 1 || !parentsByChild.get(child)?.includes(parent))
    .map(([parent, child, steps]) => ({parent, child, steps}));
  for (const route of skipped) {
    if (route.steps) reserve(rank.get(route.child) - 1, position.get(route.child).x, route);
  }
  for (const route of routes) {
    const [first, second] = route.parents;
    if (!second) continue;
    const a = position.get(first).x, b = position.get(second).x;
    route.couple = partners.get(first)?.has(second);
    if (route.couple) route.rail = registerUnion(first, second);
    const delta = Math.sign(b - a);
    const midpoint = (a + b + (route.couple ? delta * (cards.get(first).width - cards.get(second).width) / 2 : 0)) / 2;
    const inset = Math.abs(a - b) / 4;
    const halfGap = (Math.abs(a - b) - (cards.get(first).width + cards.get(second).width) / 2) / 2;
    // Aim for the center of the sibling bar or a clear drop onto the
    // child. A card that only partly overlaps the gap can use its edge.
    let preferred = midpoint, room = Math.min(route.couple ? 12 : 24, inset);
    const clear = Math.abs(route.targets[0]-midpoint) <= halfGap-6;
    if ((pedigree || route.targets.length > 1 || clear) && route.couple && !route.rail) {
      preferred = branchCenter(route.targets);
      room = Math.max(0,halfGap-6)+1e-6;
      // If a vertical drop is impossible, leave the diagonal room to depart
      // between the two parents instead of hugging the nearer symbol.
      if (diagonal && route.targets.length === 1 && Math.abs(preferred-midpoint) > room) preferred = midpoint;
    } else if (route.couple && !route.rail && halfGap >= 5 && route.targets.length === 1) {
      const child = route.children[0], center = position.get(child).x;
      const reach = Math.max(0, (cards.get(child)?.width ?? 0)/2 - 8);
      const nearest = Math.max(center - reach, Math.min(center + reach, midpoint));
      if (Math.abs(nearest - midpoint) <= halfGap - 5) {
        preferred = nearest;
        room = halfGap - 5;
      }
    }
    const facts = !route.rail && familyCards?.get([first,second].sort().join(','));
    if (facts?.register) {
      route.x = reserveX(route.level,midpoint,0,route,midpoint);
      continue;
    }
    const gaps = facts?.gaps;
    if (gaps) {
      const low = midpoint-halfGap+partnerInset(gaps[a < b ? first : second]);
      const high = midpoint+halfGap-partnerInset(gaps[a < b ? second : first]);
      route.x = reserveX(route.level,(low+high)/2,Math.max(0,(high-low)/2),route,preferred);
    } else route.x = reserveX(route.level, midpoint, room, route, preferred);
  }
  // Allocate all exits of a busy card together. Otherwise the first
  // descents take the middle and leave the last unions a sliver at one end.
  const unions = [], bypasses = [], exits = new Map();
  function addExit(id,route) {
    if (!cards.get(id)?.height) return;
    if (!exits.has(id)) exits.set(id,[]);
    exits.get(id).push(route);
  }
  for (const route of routes) {
    if (!route.couple) for (const id of route.parents) addExit(id,route);
  }
  for (const route of skipped) {
    const {parent,child,steps} = route;
    if (!steps && rank.get(parent) === rank.get(child)) {
      if (!joined.has([parent,child].sort().join(',')) && !registerUnion(parent,child)) {
        unions.push([position.get(parent),position.get(child),parent,child]);
      }
      continue;
    }
    addExit(parent,route);
    if (!steps) addExit(child,route);
  }
  for (const rail of rails) {
    addExit(rail.a,rail);
    addExit(rail.b,rail);
  }
  for (const [id,list] of exits) {
    if (list.length < 3) continue;
    allowSpace(id,list.length,lowerFans);
    const center = position.get(id).x, level = rank.get(id);
    const points = unionExits(center,cards.get(id).width,list.length,occupied.get(level));
    const middle = list.filter(route => route.a === undefined);
    const left = list.filter(r => r.a !== undefined && position.get(r.a === id ? r.b : r.a).x < center).length;
    // Keep left and right union rails nested around the other descents.
    const targets = route => route.targets ? branchCenter(route.targets) :
      position.get(route.parent === id ? route.child : route.parent).x;
    middle.sort((a,b) => targets(a)-targets(b));
    const ports = new Map();
    for (const [i,route] of middle.entries()) ports.set(route,points[left+i]);
    cardPorts.set(id,ports);
    railPorts.set(id,points.slice(0,left).concat(points.slice(left+middle.length)));
    for (const x of points) reserve(level,x,null);
  }
  const siblingForks = new Map();
  for (const route of routes) {
    const {parents, children, level, couple} = route;
    if (!cards.has(parents[0])) {
      // A sibling group has no incoming line from the preceding row.
      route.track = addTrack(level, [], route.targets);
      route.track.siblings = true;
      siblingForks.set(parents[0],route);
      continue;
    }
    const single = children.length === 1;
    const preferred = single && parents.length === 1 ? position.get(children[0]).x : undefined;
    const origins = parents.map(id => couple ? position.get(id).x : port(id, level, route, preferred));
    route.origins = origins;
    route.x ??= origins[0];
    if (single && !pedigree) {
      const child = children[0], centre = route.targets[0];
      const uses = occupied.get(level);
      if (!entries.has(child) && cards.has(child) && uses.get(centre) === route
          && Math.abs(route.x - position.get(child).x) <= cards.get(child).width / 2 - 8
          && !hasNearby(occupiedBuckets.get(level), route.x, 12, route)) {
        route.targets[0] = route.x;
      }
    }
    // After scaling, a vertical stem's ends can be a few floating-point
    // steps apart. A tiny turn here would make the stem take the bridge
    // from a horizontal bar in diagonal mode.
    if (single && Math.abs(route.x-route.targets[0]) < 1e-6) route.x = route.targets[0];
    route.track = addTrack(level, [route.x], route.targets);
    if (parents.length === 2 && !couple) route.track.upper = [Math.min(...origins), Math.max(...origins)];
  }

  for (const route of skipped) {
    const {parent, child, steps} = route;
    const b = position.get(child);
    const from = rank.get(parent), to = rank.get(child);
    if (steps === 0) route.family = {parents:[parent,child]};
    if (steps === 1) route.family = {parents:[parent],children:[child]};
    if (!steps && from === to) continue;
    if (!steps) route.facts = familyCards?.get([parent,child].sort().join(','));
    const targetGap = steps === 0 ? to : to - 1;
    const fork = siblingForks.get(parent);
    const exitX = fork ? (fork.track.left + fork.track.right)/2 : port(parent, from, route, b.x);
    const entryX = steps ? b.x : port(child, targetGap, route);
    const firstGap = Math.min(from, targetGap), lastGap = Math.max(from, targetGap);
    const blocked = [];
    for (let level = firstGap; level <= lastGap; level++) {
      if (level > firstGap) {
        for (const id of rows.get(level) || []) {
          const x = position.get(id).x, half = (cards.get(id)?.width || 48) / 2 + 12;
          blocked.push([x - half, x + half]);
        }
      }
      for (const [x, owner] of occupied.get(level) || []) {
        if (owner !== route) blocked.push([x - 12, x + 12]);
      }
    }
    for (const previous of bypasses) {
      if (previous.firstGap < previous.lastGap && previous.firstGap < lastGap && firstGap < previous.lastGap) {
        blocked.push([previous.side - 16, previous.side + 16]);
      }
    }
    const side = from === targetGap ? 0 : comparisonDetour(exitX, entryX, blocked);
    // A sibling on a later row leaves the same fork as the others.
    // A separate exit would draw a second line from the caption.
    const track = fork ? fork.track : addTrack(from, [exitX], [from === targetGap ? entryX : side]);
    if (fork) {
      track.targets.push(side);
      track.left = Math.min(track.left,side);
      track.right = Math.max(track.right,side);
    }
    const entry = from === targetGap ? track : addTrack(targetGap, [side], [entryX]);
    bypasses.push({...route, fork, exitX, entryX, side, track, entry, firstGap, lastGap});
  }

  const spacing = compact ? 22 : 28;
  const clearance = verticalGap/2 + (wildwood ? 44 : pedigree ? 16 : compact ? 20 : 28);
  const trackSpace = new Map();
  for (const [level, group] of tracks) {
    const lanes = [];
    // When a column changes families between rows, turn the first
    // stem away before another branch enters it. Otherwise two unrelated
    // stems can overlap and look like a parent-child connection.
    const pending = new Set(group.sort((a,b) => (b.right-b.left) - (a.right-a.left)));
    const sourceBuckets = new Map();
    for (const peer of group) {
      peer.lane = -1;
      for (const x of peer.sources) {
        const b = Math.floor(x / 8);
        let list = sourceBuckets.get(b);
        if (!list) sourceBuckets.set(b, list = []);
        list.push(peer);
      }
    }
    const before = new Map();
    for (const track of group) {
      const deps = [];
      const seen = new Set([track]);
      for (const y of track.targets) {
        const b = Math.floor(y / 8);
        for (let k = b - 1; k <= b + 1; k++) {
          const list = sourceBuckets.get(k);
          if (!list) continue;
          for (let i = 0; i < list.length; i++) {
            const peer = list[i];
            if (seen.has(peer)) continue;
            if (peer.sources.some(x => Math.abs(x - y) < 8)) {
              seen.add(peer);
              deps.push(peer);
            }
          }
        }
      }
      before.set(track, deps);
    }
    const placed = [];
    while (pending.size) {
      // If branches exchange columns in a cycle, break the tie by span.
      let track = pending.values().next().value;
      for (const candidate of pending) {
        if (before.get(candidate).some(peer => pending.has(peer))) continue;
        track = candidate;
        break;
      }
      pending.delete(track);
      let first = 0;
      for (const peer of before.get(track)) if (peer.lane >= first) first = peer.lane + 1;
      let best = {index: -1, insert: true, crossings: Infinity};
      let crossings = 0;
      for (let i = 0; i < placed.length; i++) crossings += comparisonTrackCrossings(track, placed[i]);
      for (let i = 0; i <= lanes.length; i++) {
        const lane = lanes[i] || [];
        const insert = !lane.length || lane.some(peer => {
          const lowerOverlap = track.left <= peer.right + 8 && peer.left <= track.right + 8;
          const upperOverlap = track.upper && peer.upper && track.upper[0] <= peer.upper[1] + 8
            && peer.upper[0] <= track.upper[1] + 8;
          return lowerOverlap || upperOverlap;
        });
        if (i >= first && (crossings < best.crossings || (crossings === best.crossings && best.insert && !insert))) {
          best = {index: i, insert, crossings};
        }
        for (const peer of lane) crossings += comparisonTrackCrossings(peer, track) - comparisonTrackCrossings(track, peer);
      }
      if (best.insert) {
        lanes.splice(best.index, 0, []);
        for (let k = best.index + 1; k < lanes.length; k++) {
          for (const peer of lanes[k]) peer.lane = k;
        }
      }
      track.lane = best.index;
      lanes[best.index].push(track);
      placed.push(track);
    }
    let offset = -spacing;
    for (const [index,lane] of lanes.entries()) {
      offset += spacing;
      // Keep a short stem and its caption clear of the preceding lane.
      if (lane.some(track => track.siblings)) offset += 44;
      for (const track of lane) {
        track.lane = index;
        track.offset = offset;
      }
    }
    trackSpace.set(level, offset);
  }
  const upperSpace = new Map();
  for (const {parent,child,facts} of bypasses) {
    if (!facts?.gaps) continue;
    for (const id of [parent,child]) if (facts.gaps[id]) upperSpace.set(rank.get(id),48);
  }
  for (const {level, parents, couple, track} of routes) {
    if (parents.length === 2 && !couple) {
      upperSpace.set(level, Math.max(upperSpace.get(level) || 0, (track.lane + 1) * spacing));
    }
  }
  const railSpace = placeUnionRails(rails, position, cards, occupied, railPorts);
  const gaps = new Map([[min - 1, padding]]), tops = new Map();
  let nextTop = padding + (trackSpace.has(min - 1) ? trackSpace.get(min - 1) + 22 : 0);
  for (let level = min; level <= max; level++) {
    const row = rows.get(level) || [];
    let maxFamAbove = 0;
    if (familyCards && row.length > 1) {
      for (let i = 0; i + 1 < row.length; i++) {
        const fam = familyCards.get([row[i], row[i + 1]].sort().join(','));
        if (fam) maxFamAbove = Math.max(maxFamAbove, fam.height + 6, fam.register ? fam.register.height+14 : 0);
      }
    }
    const tallest = Math.max(16, ...row.map(id => cards.get(id)?.height || 16), maxFamAbove * 2);
    const above = Math.max(tallest/2, ...row.map(id => cardTopExtent(cards.get(id)) + (upperFans.get(id) || 0)));
    tops.set(level, nextTop);
    const stagger = offsets ? Math.max(0, ...row.map(id => offsets.get(id) || 0)) : 0;
    for (const id of row) position.get(id).y = nextTop + above + (offsets?.get(id) || 0);
    const labels = pedigree ? Math.max(0,...row.map(id => (cards.get(id).labelHeight || 0) + (lowerFans.get(id) || 0))) : 0;
    const rowBottom = nextTop + above + stagger + tallest/2 + labels;
    for (const rail of railSpace.get(level)?.rails || []) rail.y += rowBottom;
    gaps.set(level, rowBottom + (railSpace.get(level)?.height || 0) + clearance + (upperSpace.get(level) || 0));
    nextTop = gaps.get(level) + clearance + (trackSpace.get(level) || 0);
  }
  const height = (pedigree ? gaps.get(max)-clearance : nextTop) + padding;
  for (const [id, point] of position) point.rowEdge = tops.get(rank.get(id));
  const trackY = track => gaps.get(track.level) + track.offset;
  const bottom = id => position.get(id).y + (cards.get(id)?.height ?? 16) / 2 + (cards.get(id)?.labelHeight || 0) + (lowerFans.get(id) || 0);
  const top = id => position.get(id).y - (cards.get(id)?.height ?? 16) / 2
    - (cards.get(id)?.recordHeight || 0) - (upperFans.get(id) || 0);
  if (tipSpacing) distributePedigreeTips(tipSpacing,{routes,rails,bypasses,position,cards,bottom,top,trackY});
  const wires = [], joints = [], childEntries = new Map(), couples = [];
  // Aligning pedigree tips can put a continuation inside another one.
  // Resolve both layers before the temporary cards leave the layout.
  function endpoints(ids, side) {
    return ids.flatMap(id => {
      const family = cards.get(id)?.family;
      return family ? endpoints(family[side],side) : [id];
    });
  }
  function wire(route, kind, x1, y1, x2, y2) {
    if (x1 !== x2 || y1 !== y2) wires.push({route, kind, x1, y1, x2, y2});
  }
  function fanX(id,x) {
    const center = position.get(id).x;
    return center + (x-center)*(pedigreeSize-8)/(cards.get(id).width-16);
  }
  function fanOut(route,id,x,kind) {
    if (!lowerFans.has(id)) return;
    const y = cards.get(id).labelHeight ? bottom(id)-lowerFans.get(id) : position.get(id).y;
    wire(route,kind,fanX(id,x),y,x,bottom(id));
  }
  function unionEnd(route, id, x, y) {
    fanOut(route,id,x,'union');
    wire(route, 'union', x, bottom(id), x, y);
    if (route.facts?.gaps?.[id]) wires.at(-1).gap = route.facts.gaps[id];
  }
  function finish(route, child, x, y) {
    const end = pedigree && !upperFans.has(child) ? position.get(child).y : top(child);
    if (upperFans.has(child)) {
      wire(route,'descent',x,end,fanX(child,x),position.get(child).y);
      wires.at(-1).children = [child];
    }
    wire(route, 'descent', x, y, x, end);
    if (y !== end) wires.at(-1).children = endpoints([child],'children');
    if (y >= end) return;
    const key = child + ',' + x;
    if (!childEntries.has(key)) childEntries.set(key, []);
    childEntries.get(key).push(wires.at(-1));
  }

  for (const route of routes) {
    const {parents, children, origins, targets, couple, track} = route;
    route.family = {parents:endpoints(parents,'parents'),children:endpoints(children,'children')};
    const y = trackY(track);
    if (track.siblings) {
      route.x = siblingLabelX(track, tracks.get(track.level), bypasses);
      position.set(parents[0], {x:route.x, y:y-32, rowEdge:y-46});
    }
    const {x} = route;
    if (!couple && !track.siblings) parents.forEach((id,i) => fanOut(route,id,origins[i],'descent'));
    let start = bottom(parents[0]);
    if (parents.length === 2) {
      if (route.rail) {
        start = route.rail.y;
      } else {
        start = couple ? position.get(parents[0]).y : gaps.get(track.level) - 18 - track.lane * spacing;
        if (couple) couples.push([parents[0], parents[1], start]);
        else parents.forEach((id, i) => wire(route, 'descent', origins[i], bottom(id), origins[i], start));
        wire(route, couple ? 'union' : 'descent', origins[0], start, origins[1], start);
      }
      joints.push({cx: x, cy: start, route});
    }
    if (targets.length === 1 && x === targets[0]) {
      finish(route, children[0], x, start);
      continue;
    }
    if (couple || parents.length === 1) {
      route.fan = clearance - 3;
      route.forkClearance = clearance;
      if (track.siblings) route.fanAbove = 5;
      // Rounding must preserve the lane order chosen above. Split the
      // space between overlapping tracks, leaving a 12px clear strip.
      // The opposite side can still use the full bend into the row.
      for (const peer of tracks.get(track.level)) {
        if (peer === track || peer.right <= track.left || track.right <= peer.left) continue;
        const distance = (peer.lane - track.lane) * spacing;
        const side = distance < 0 ? 'fanAbove' : 'fanBelow';
        route[side] = Math.min(route[side] ?? route.fan, (Math.abs(distance) - 12)/2);
      }
    }
    if (compact && !wildwood) route.corner = spacing/2;
    wire(route, 'descent', x, start, x, y);
    const left = Math.min(x, ...targets), right = Math.max(x, ...targets);
    wire(route, 'descent', left, y, right, y);
    children.forEach((id, i) => finish(route, id, targets[i], y));
    if (left < right) {
      for (const port of new Set([x, ...targets])) {
        if ((left < port && port < right) || (port === x && targets.includes(port))) {
          joints.push({cx: port, cy: y, route});
        }
      }
    }
  }
  for (const pair of unions) {
    const [a, b, idA, idB] = pair;
    wire(pair, 'union', a.x, a.y, b.x, b.y);
    if (idA && idB) couples.push([idA, idB, a.y]);
  }
  for (const route of bypasses) {
    const {parent, child, steps, exitX, entryX, side, track, entry} = route;
    const kind = steps === 2 ? 'grandparent' : steps === 0 ? 'union' : 'descent';
    const a = trackY(track), b = trackY(entry);
    if (!route.fork) {
      if (steps) {
        fanOut(route,parent,exitX,kind);
        wire(route, kind, exitX, bottom(parent), exitX, a);
      } else unionEnd(route,parent,exitX,a);
      wire(route, kind, exitX, a, track === entry ? entryX : side, a);
    }
    if (track !== entry) {
      wire(route.fork || route, kind, side, a, side, b);
      wire(route, kind, side, b, entryX, b);
    }
    if (steps === 1) finish(route, child, entryX, b);
    else if (!steps) unionEnd(route,child,entryX,b);
    else wire(route, kind, entryX, b, entryX, top(child));
  }

  for (const rail of rails) {
    const {a,b,left,right,y} = rail;
    unionEnd(rail,a,left,y);
    wire(rail, 'union', left, y, right, y);
    unionEnd(rail,b,right,y);
  }
  if (rails.length) {
    const verticalWires = wires.filter(w => w.x1 === w.x2).sort((a, b) => a.x1 - b.x1);
    for (const rail of rails) {
      couples.push([rail.a, rail.b, rail.y, unionLabelX(rail, verticalWires, true)]);
    }
  }

  // Only merge routes that actually share an entry point.
  const absorbed = new Set();
  for (const stems of childEntries.values()) {
    if (stems.length < 2) continue;
    const [main, ...rest] = stems.sort((a, b) => a.y1 - b.y1);
    main.joins = new Map();
    for (const stem of rest) {
      main.joins.set(stem.route, stem.y1);
      if (!joints.some(joint => joint.cx === stem.x1 && joint.cy === stem.y1)) {
        joints.push({cx: stem.x1, cy: stem.y1, route:stem.route});
      }
      absorbed.add(stem);
    }
  }
  return {width: Math.max(width, ...bypasses.map(({side}) => side + padding)), height,
    adjustable:Boolean(ancestry),
    wires: absorbed.size ? wires.filter(wire => !absorbed.has(wire)) : wires, joints, couples, connectionWidths};
}

function branchX({x1,y1,x2,y2}, y) {
  return x1 === x2 ? x1 : x1 + (x2-x1)*(y-y1)/(y2-y1);
}

// A shared entry must keep its original shape on every participating route.
function branchForks(wires, blocked) {
  const forks = new Map();
  for (const wire of wires) {
    const {route,kind,joins} = wire;
    if (joins) {
      blocked.add(route);
      for (const peer of joins.keys()) blocked.add(peer);
    }
    if (kind !== 'descent' || !route.fan) continue;
    if (!forks.has(route)) forks.set(route,[]);
    forks.get(route).push(wire);
  }
  return forks;
}

// Straighten the two turns of a descent after the cards have been placed.
// Keep the horizontal span between siblings and the original entry points
// at both ends. Relays, shared entries and routed partner lines stay intact.
function slantComparisonBranches(layout, cards, familyCards, pedigree) {
  const {position, wires, couples} = layout;
  const boxes = [], padding = 4;
  function protect(x, width, top, bottom, id, shape) {
    boxes.push({id, shape, left:x-width/2-padding, right:x+width/2+padding, top:top-padding, bottom:bottom+padding});
  }
  for (const {x,y} of layout.questions || []) protect(x,16,y-11,y+11);
  for (const [id,{x,y}] of position) {
    const card = cards.get(id);
    if (!card) {
      protect(x,80,y-14,y+4);
      continue;
    }
    const bottom = y+card.height/2;
    protect(x,pedigree ? card.height : card.width,y-cardTopExtent(card),bottom,id,card.shape);
    if (card.labelHeight) protect(x,card.width,bottom,bottom+card.labelHeight);
  }
  if (familyCards) for (const [a,b,y,x] of couples) {
    const facts = familyCards.get([a,b].sort().join(','));
    if (facts && x !== undefined) protect(x,facts.width,y-4-facts.height,y-4);
  }

  const boxStrips = new Map(), wireStrips = new Map(), jointsByY = new Map();
  function indexStrip(map, y0, y1, value) {
    const a = Math.floor(Math.min(y0, y1) / 64), b = Math.floor(Math.max(y0, y1) / 64);
    for (let s = a; s <= b; s++) {
      let list = map.get(s);
      if (!list) map.set(s, list = []);
      list.push(value);
    }
  }
  for (const box of boxes) indexStrip(boxStrips, box.top, box.bottom, box);
  for (const wire of wires) indexStrip(wireStrips, wire.y1, wire.y2, wire);
  for (const joint of layout.joints) {
    let list = jointsByY.get(joint.cy);
    if (!list) jointsByY.set(joint.cy, list = []);
    list.push(joint);
  }
  const blocked = new Set(), removed = new Set(), removedJoints = new Set();
  // Project each obstacle onto the normal of the proposed diagonal. A
  // circle or diamond leaves the corners of its bounding square empty.
  function touches(line, box) {
    const dx = line.x2-line.x1, dy = line.y2-line.y1;
    const x = (box.left+box.right)/2-line.x1, y = (box.top+box.bottom)/2-line.y1;
    const distance = Math.abs(x*dy-y*dx);
    const half = (box.right-box.left)/2;
    if (box.shape === 'circle') return distance < half*Math.hypot(dx,dy);
    if (box.shape === 'diamond') {
      return distance < (half-padding)*Math.max(Math.abs(dx),dy) + padding*Math.hypot(dx,dy);
    }
    return distance < half*dy + (box.bottom-box.top)/2*Math.abs(dx);
  }
  // A sloping stem can cross a horizontal bar with a bridge. It cannot
  // safely cross a second stem, a joint or an unmarked partner line.
  function clear(line, start, end, crowded) {
    const dy = line.y2-line.y1;
    // The ends of the arch must clear the bar by at least the combined
    // half-widths of the strokes. A shallow slope needs a larger radius.
    const radius = Math.max(5,3*Math.hypot(line.x2-line.x1,dy)/dy);
    const seen = new Set();
    const firstStrip = Math.floor(line.y1 / 64), lastStrip = Math.floor(line.y2 / 64);
    for (let s = firstStrip; s <= lastStrip; s++) {
      const strip = wireStrips.get(s);
      if (!strip) continue;
      for (let i = 0; i < strip.length; i++) {
        const other = strip[i];
        if (seen.has(other) || other.route === line.route || removed.has(other)) continue;
        seen.add(other);
        const low = Math.max(line.y1,Math.min(other.y1,other.y2));
        const high = Math.min(line.y2,Math.max(other.y1,other.y2));
        if (high < low) continue;
        if (other.y1 === other.y2) {
          if (low === start || low === end) continue;
          const x = branchX(line,low);
          const margin = Math.min(x-Math.min(other.x1,other.x2),Math.max(other.x1,other.x2)-x);
          if (margin < -4) continue;
          const rowJoints = jointsByY.get(low);
          if (low === line.y1 || low === line.y2 || margin < bridgeRadius+2 || other.kind === 'union' ||
              rowJoints?.some(j => !removedJoints.has(j) && Math.abs(j.cx-x) < bridgeRadius+5)) return false;
          // Adjacent crossings share the available space. Keep the original
          // vertical segment through this bar if the arches would run together.
          const crossStrip = wireStrips.get(Math.floor(low / 64));
          if (radius > bridgeRadius || low-line.y1 < 3 || line.y2-low < 3 ||
              crossStrip?.some(w => w.route !== line.route && w.route !== other.route && !removed.has(w) &&
                w.y1 < low && low < w.y2 && Math.abs(branchX(w,low)-x) < 2*radius)) {
            if (!crowded) return false;
            crowded.push(low);
          }
        } else if (high > low) {
          const a = branchX(line,low)-branchX(other,low);
          const b = branchX(line,high)-branchX(other,high);
          if (a*b <= 0 || Math.min(Math.abs(a),Math.abs(b)) < 4) return false;
        }
      }
    }
    return !crowded?.length;
  }
  for (const [route,links] of branchForks(wires,blocked)) {
    if (blocked.has(route) || route.track?.siblings) continue;
    const bar = links.find(w => w.y1 === w.y2);
    if (!bar) continue;
    const y = bar.y1;
    const stem = links.find(w => w.x1 === w.x2 && w.y2 === y);
    const drops = links.filter(w => w.x1 === w.x2 && w.y1 === y);
    if (!stem || !drops.length || links.length !== drops.length+2) continue;
    const left = Math.min(...drops.map(w => w.x1)), right = Math.max(...drops.map(w => w.x1));
    const x1 = stem.x1, x2 = (left+right)/2;
    if (left <= x1 && x1 <= right) continue;
    const single = drops.length === 1, end = single ? drops[0].y2 : y;
    // Try a single segment first. Its last few pixels are covered by the
    // child's symbol in a pedigree. The child's name is still protected.
    const line = {route,kind:'descent',x1,y1:stem.y1,x2,y2:end};
    const minX = Math.min(x1, x2), maxX = Math.max(x1, x2);
    const nearby = [], seenBoxes = new Set();
    const firstBoxStrip = Math.floor(stem.y1 / 64), lastBoxStrip = Math.floor(end / 64);
    for (let s = firstBoxStrip; s <= lastBoxStrip; s++) {
      const strip = boxStrips.get(s);
      if (!strip) continue;
      for (let i = 0; i < strip.length; i++) {
        const b = strip[i];
        if (seenBoxes.has(b)) continue;
        seenBoxes.add(b);
        if (b.left < maxX && b.right > minX && b.bottom > stem.y1 && b.top < end
            && !(pedigree && single && b.id && b.id === route.children?.[0])) nearby.push(b);
      }
    }
    const crowded = [];
    const direct = !nearby.some(box => touches(line,box)) && clear(line,stem.y1,end,crowded);
    if (!direct) {
      // Retain short vertical ends only when the full slope is obstructed.
      for (const barY of crowded) {
        if (barY < y) line.y1 = Math.max(line.y1,barY+bridgeRadius+2);
        else line.y2 = Math.min(line.y2,barY-bridgeRadius-2);
      }
      for (const box of nearby) {
        if (box.top >= y) line.y2 = Math.min(line.y2,box.top);
      }
      for (const box of nearby) {
        if (box.top >= y) continue;
        const t = Math.max(0, ((x2 > x1 ? box.left : box.right)-x1)/(x2-x1));
        // At the near side of this box the line must already be below it.
        line.y1 = Math.max(line.y1,(box.bottom-t*line.y2)/(1-t));
      }
    }
    // A shallow approach would almost coincide with the sibling bar.
    const {y1,y2} = line;
    if (y1 > y || y2-y1 < 10 || (!single && Math.abs(x2-x1) > 2.5*(y2-y1))) continue;
    if (!direct && !clear(line,stem.y1,end)) continue;
    if (y1 === stem.y1) removed.add(stem);
    else stem.y2 = y1;
    if (single) {
      removed.add(bar);
      if (y2 === end) removed.add(drops[0]);
      else drops[0].y1 = y2;
    } else {
      bar.x1 = left;
      bar.x2 = right;
      route.x = x2;
      for (const j of jointsByY.get(y) || []) {
        if (j.route === route && !(left < j.cx && j.cx < right)) removedJoints.add(j);
      }
      if (!drops.some(w => w.x1 === x2)) {
        const added = {route,cx:x2,cy:y};
        layout.joints.push(added);
        let list = jointsByY.get(y);
        if (!list) jointsByY.set(y, list = []);
        list.push(added);
      }
    }
    wires.push(line);
    indexStrip(wireStrips, line.y1, line.y2, line);
  }
  if (removedJoints.size) layout.joints = layout.joints.filter(j => !removedJoints.has(j));
  layout.wires = wires.filter(w => !removed.has(w));
}

function comparisonCrossings(wires) {
  const stems = [];
  let maxSpan = 0;
  for (let i = 0; i < wires.length; i++) {
    const stem = wires[i];
    if (stem.y1 === stem.y2) continue;
    const minX = Math.min(stem.x1, stem.x2), maxX = Math.max(stem.x1, stem.x2);
    if (maxX - minX > maxSpan) maxSpan = maxX - minX;
    stems.push({
      stem, index:stems.length,
      minX, maxX,
      minY:Math.min(stem.y1, stem.y2), maxY:Math.max(stem.y1, stem.y2)
    });
  }
  stems.sort((a, b) => a.minX - b.minX);
  const crossings = new Map();
  for (const rail of wires) {
    if (rail.y1 !== rail.y2) continue;
    const y = rail.y1;
    const left = Math.min(rail.x1, rail.x2), right = Math.max(rail.x1, rail.x2);
    const minStart = left - maxSpan;
    let lo = 0, hi = stems.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (stems[m].minX <= minStart) lo = m + 1;
      else hi = m;
    }
    let hits = null;
    for (let i = lo; i < stems.length; i++) {
      const entry = stems[i];
      if (entry.minX >= right) break;
      if (entry.maxX <= left || entry.minY >= y || y >= entry.maxY) continue;
      const {stem} = entry;
      if (rail.route === stem.route || stem.joins?.get(rail.route) === y) continue;
      const x = branchX(stem, y);
      if (left < x && x < right) (hits ??= []).push(entry);
    }
    if (hits) {
      if (hits.length > 1) hits.sort((a, b) => a.index - b.index);
      crossings.set(rail, hits.map(entry => entry.stem));
    }
  }
  return crossings;
}

function liftComparisonLeaves(layout, cards, edges) {
  const {position, wires, joints} = layout;
  const outgoing = new Set(), incoming = new Map();
  for (const [parent, child, steps] of edges) {
    outgoing.add(parent);
    if (!steps) outgoing.add(child);
    incoming.set(child, (incoming.get(child) || 0) + 1);
  }
  const margin = 22;
  let crossings = comparisonCrossings(wires);
  const lifted = new Set();
  while (crossings.size) {
    let move;
    for (const [rail, stems] of crossings) {
      // Inserting a row here would separate the caption from its fork.
      if (rail.kind === 'union' || rail.route.track?.siblings) continue;
      for (const stem of stems) {
        if (stem.kind !== 'descent' || stem.y1 >= stem.y2) continue;
        const {children, parents} = stem.route;
        const child = children?.find(id => {
          const point = position.get(id), size = cards.get(id);
          return size && !outgoing.has(id) && !lifted.has(id) && incoming.get(id) === parents.length
            && point.x === stem.x2 && point.y - size.height / 2 === stem.y2;
        });
        if (!child) continue;
        const cut = rail.y1, half = cards.get(child).width / 2 + 12;
        const acrossCard = Array.from(position).some(([id, point]) => Math.abs(point.y - cut) < (cards.get(id)?.height || 16) / 2);
        const acrossStem = wires.some(other => other !== stem && other.x1 === other.x2 && Math.abs(other.x1 - stem.x1) < half
          && Math.min(other.y1, other.y2) < cut && cut <= Math.max(other.y1, other.y2));
        if (acrossCard || acrossStem) continue;
        if (!move || cut < move.cut) move = {child, cut, stem};
      }
    }
    if (!move) break;
    const {child, cut, stem} = move;
    const height = cards.get(child).height, extra = height + 2 * margin;
    const shift = y => y >= cut ? y + extra : y;
    for (const point of position.values()) {
      point.y = shift(point.y);
      point.rowEdge = shift(point.rowEdge);
    }
    const childTop = cut + margin;
    Object.assign(position.get(child), {y: childTop + height / 2, rowEdge: childTop});
    for (const wire of wires) {
      wire.y1 = shift(wire.y1);
      wire.y2 = wire === stem ? childTop : shift(wire.y2);
      if (wire.joins) for (const [route, y] of wire.joins) wire.joins.set(route, shift(y));
    }
    for (const joint of joints) joint.cy = shift(joint.cy);
    for (const pair of layout.couples) pair[2] = shift(pair[2]);
    layout.height += extra;
    lifted.add(child);
    crossings = comparisonCrossings(wires);
  }
  return Array.from(crossings.values()).reduce((count, stems) => count + stems.length, 0);
}

function branchCurve(kind, x1, y1, x2, y2, fan = false) {
  const dx = x2-x1, dy = y2-y1;
  const a = fan ? x1 + dx*0.48 : x1;
  const b = y1 + dy*(fan ? 0.08 : 0.58);
  const d = 'M' + x1 + ' ' + y1 + 'C' + a + ' ' + b + ' ' + x2 + ' ' + (y2-dy*0.62) + ' ' + x2 + ' ' + y2;
  return treeSvgElement('path', {class:'link rounded ' + kind, d});
}

// Across a narrow row gap, a single very wide cubic looks square at
// both ends. Give each turn its own radius and join the two tangents.
function roundedBranchStep(panel, route, x, start, target, end) {
  const middle = (start + end)/2;
  const dy = middle-start, dx = Math.sign(target-x)*Math.abs(dy)*1.5;
  const arc = (x1,y1,ax,ay,bx,by,x2,y2) => panel.append(treeConnection(treeSvgElement('path', {
    class:'link rounded descent', d:'M'+x1+' '+y1+'C'+ax+' '+ay+' '+bx+' '+by+' '+x2+' '+y2
  }),route));
  // Cubic quarter ellipses, with a horizontal tangent at the midpoint.
  const k = 0.5523;
  arc(x,start,x,start+k*dy,x+(1-k)*dx,middle,x+dx,middle);
  panel.append(treeConnection(treeSvgElement('line',{class:'link descent', x1:x+dx,y1:middle,x2:target-dx,y2:middle}),route));
  arc(target-dx,middle,target-(1-k)*dx,middle,target,end-k*dy,target,end);
}

// A bridge needs its original horizontal track. Round only the two outside
// turns, stopping before the nearest joint or arch. Leave shared stems alone.
function roundCompactCorners(panel, links, rail, crossings, trimmed) {
  const {route, y1:y} = rail;
  if (!route.corner || links.some(line => line.joins) || links.length !== route.targets.length+2) return;
  const x1 = Math.min(rail.x1,rail.x2), x2 = Math.max(rail.x1,rail.x2);
  const bar = {...rail,x1,x2};
  for (const x of [x1,x2]) {
    const ends = links.filter(line => line.x1 === x && line.x2 === x);
    if (ends.length !== 1) continue;
    const [stem] = ends;
    const incoming = stem.y2 === y;
    const dy = (incoming ? stem.y1 : stem.y2) - y;
    let radius = Math.min(route.corner, Math.abs(dy), (x2-x1)/2);
    for (const line of links) {
      if (line !== stem && line !== rail) radius = Math.min(radius, Math.abs(line.x1-x)-4);
    }
    for (const cut of crossings.get(rail) || []) {
      radius = Math.min(radius, Math.abs(cut.x1-x)-bridgeRadius-1);
    }
    if (radius <= 0) continue;
    const tx = x === x1 ? x+radius : x-radius, ty = y+Math.sign(dy)*radius;
    if (x === x1) bar.x1 = tx;
    else bar.x2 = tx;
    trimmed.set(stem, incoming ? {...stem,y2:ty} : {...stem,y1:ty});
    // Keep the entire turn relative to its start so it moves with the
    // bar when a details card in an earlier row expands.
    panel.append(treeConnection(treeSvgElement('path', {class:'link rounded descent',
      d:'M'+x+' '+ty+'q0 '+(y-ty)+' '+(tx-x)+' '+(y-ty)}),route,stem.children));
  }
  trimmed.set(rail,bar);
}

// Replace a clear horizontal track and its drops with a single fan.
// Keep the original tracks wherever a bridge or a shared stem is needed.
function drawBranchForks(panel, wires, crossings, inverted, trimmed, diagonal, markJunction) {
  const direction = inverted ? -1 : 1;
  const blocked = new Set();
  for (const [track, stems] of crossings) {
    blocked.add(track.route);
    for (const stem of stems) blocked.add(stem.route);
  }
  const drawn = new Set();
  for (const [route, links] of branchForks(wires,blocked)) {
    if (links.some(w => w.x1 !== w.x2 && w.y1 !== w.y2)) continue;
    const rail = links.find(link => link.y1 === link.y2);
    if (!rail) continue;
    if (blocked.has(route)) {
      if (!diagonal) roundCompactCorners(panel,links,rail,crossings,trimmed);
      continue;
    }
    const {x, fanAbove = route.fan, fanBelow = route.fan} = route, y = rail.y1;
    const stem = links.find(link => link.x1 === link.x2 && link.y2 === y);
    const drops = links.filter(link => link.x1 === link.x2 && link.y1 === y);
    const lengths = drops.map(drop => direction * (drop.y2 - y));
    if (!lengths.length || lengths.some(length => length <= 0)) continue;
    // A wide rounded fork leaves the stem almost horizontally. Keep it
    // clear of the parent row without shortening straight diagonals.
    const reach = !diagonal && drops.length > 1 && route.forkClearance
      ? Math.min(fanAbove, route.forkClearance - 12) : fanAbove;
    const start = stem ? y - direction * Math.min(reach, direction * (y - stem.y1)) : y;
    const end = y + direction * Math.min(fanBelow, ...lengths);
    const depth = Math.abs(end-start);
    // Keep a sibling bar when a wide fan would merge into parallel strokes.
    if (diagonal && (!stem || drops.length < 2 || route.track?.siblings ||
        drops.some(w => Math.abs(w.x1-x) > 5*depth))) continue;
    const append = (node, children) => panel.append(treeConnection(node,route,children));
    const vertical = (x, y1, y2, children) => {
      if (y1 !== y2) append(treeSvgElement('line', {class:'link descent', x1:x, x2:x, y1, y2}),children);
    };
    if (stem) vertical(x, stem.y1, start);
    for (const {x1:target, y2, children} of drops) vertical(target, target === x ? start : end, y2, children);
    const byX = new Map(drops.map(drop => [drop.x1,drop.children]));
    for (const sign of [-1,1]) {
      const side = drops.map(d => (d.x1-x)*sign).filter(dx => dx > 0).sort((a,b) => a-b);
      if (diagonal) {
        for (const dx of side) append(treeSvgElement('line',
          {class:'link descent', x1:x, y1:start, x2:x+sign*dx, y2:end}),byX.get(x+sign*dx));
        continue;
      }
      const span = side.at(-1);
      if (drops.length === 1 && span > 2*depth) {
        roundedBranchStep(panel,route,x,start,x+sign*span,end);
        continue;
      }
      const shared = span > 2*depth || side.some((dx,i) => i && dx - side[i-1] < span/3);
      let px = x, py = start;
      for (const [i,dx] of side.entries()) {
        // On a broad fork, share the long part of the curve. Separate
        // near-parallel strokes would become indistinguishable at fit scale.
        if (shared) {
          const turn = dx - Math.min((dx - (side[i-1] || 0))/2, depth*1.5);
          const nextX = x + sign*turn, nextY = start + (end-start)*0.32*(turn/span)**2;
          append(treeSvgElement('line', {class:'link descent', x1:px, y1:py, x2:nextX, y2:nextY}));
          px = nextX;
          py = nextY;
          if (i < side.length-1) markJunction(px,py,route);
        }
        append(branchCurve('descent', px, py, x + dx*sign, end, drops.length > 1),byX.get(x + dx*sign));
      }
    }
    if (drops.length > 1) markJunction(x,start,route);
    drawn.add(route);
  }
  return drawn;
}

// The diameter follows the sloping branch. Measure the space between
// consecutive bars along that branch, including when the tree is flipped.
function drawDiagonalBridges(panel, wire, crossings) {
  const {x1,y1,x2,y2,kind} = wire;
  const length = Math.hypot(x2-x1,y2-y1);
  const dx = (x2-x1)/length, dy = (y2-y1)/length;
  const cuts = [...crossings].map(([y,radius]) => ({at:(y-y1)/dy,radius}))
    .sort((a,b) => a.at-b.at);
  const sweep = dx*dy < 0 ? 1 : 0;
  // Clear the bars first. Painting a gap over the incoming segment
  // clips its end. A single stroke also joins both ends of each arc.
  let path = 'M'+x1+' '+y1;
  let previous = 0;
  for (const [i,{at,radius}] of cuts.entries()) {
    const before = i ? (at-cuts[i-1].at)/2 : at;
    const after = i+1 < cuts.length ? (cuts[i+1].at-at)/2 : length-at;
    const r = Math.min(radius,before,after);
    const start = (x1+dx*(at-r))+' '+(y1+dy*(at-r));
    const arc = 'a'+r+' '+r+' 0 0 '+sweep+' '+(2*r*dx)+' '+(2*r*dy);
    panel.append(treeSvgElement('path',{class:'bridge-gap',d:'M'+start+arc}));
    if (at-r > previous+1e-6) path += 'L'+start;
    path += arc;
    previous = at+r;
  }
  if (length > previous+1e-6) path += 'L'+x2+' '+y2;
  panel.append(treeConnection(treeSvgElement('path',{class:'link '+kind,d:path}),wire.route,wire.children));
}

function unionSpanKey(x1,x2,y) {
  return [Math.min(x1,x2),Math.max(x1,x2),y].join(',');
}

function drawComparisonWires(panel, wires, joints, rounded, inverted = false, {diagonal, pedigree, junctionDots} = {}) {
  const bridgedUnions = new Set();
  // Record the final coordinates after mirroring and diagonal routing.
  const forks = new Map();
  for (const {route,kind,children,x1} of wires) {
    if (kind !== 'descent' || !children || !route?.fan) continue;
    if (!forks.has(route)) forks.set(route,{x:route.x,ends:new Map()});
    for (const id of children) forks.get(route).ends.set(id,x1);
  }
  // Crossing bridges still need the junction coordinates when dots are off.
  function markJunction(cx,cy,route) {
    if (junctionDots) panel.append(treeConnection(treeSvgElement('circle', {class:'joint', cx, cy, r:3.5}),route,undefined,forks.get(route),cx));
  }
  if (wires.some(wire => wire.flow)) {
    drawWildwoodBranches(panel, wires, rounded, diagonal);
    for (const {cx,cy,route} of joints) markJunction(cx,cy,route);
    return bridgedUnions;
  }
  const crossings = comparisonCrossings(wires);
  const trimmed = new Map();
  const drawn = !pedigree && (rounded || diagonal)
    ? drawBranchForks(panel, wires, crossings, inverted, trimmed, diagonal, markJunction) : new Set();
  if (rounded || drawn.size) wires = wires.filter(wire => {
    const {kind,route,x1,x2,y1} = wire;
    if (kind !== 'union') return !drawn.has(route);
    if (!rounded || wire.cut || route.steps === 0) return true;
    if (!crossings.has(wire)) return false;
    // A plain partner curve would hide the bridge over a passing branch.
    bridgedUnions.add(unionSpanKey(x1,x2,y1));
    return true;
  });
  const line = ({kind, x1, y1, x2, y2, route, children}) =>
    panel.append(treeConnection(treeSvgElement('line', {class: 'link ' + kind, x1, y1, x2, y2}),route,children,
      kind === 'descent' && y1 === y2 ? forks.get(route) : undefined));
  const diagonalCuts = new Map();
  for (const wire of wires) {
    const {route, x1, y1, x2, y2} = wire;
    if (x1 !== x2) {
      if (y1 !== y2) diagonalCuts.set(wire,new Map());
      continue;
    }
    if (rounded && route.bend) {
      const dy = inverted ? -route.bend : route.bend;
      const dx = x1 === route.left ? route.bend : -route.bend;
      const d = 'M'+x1+' '+y1+'V'+(y2-dy)+'q0 '+dy+' '+dx+' '+dy;
      panel.append(treeConnection(treeSvgElement('path', {class:'link union rounded', d}),route));
    } else line(trimmed.get(wire) || wire);
  }
  const jointsByY = new Map();
  for (const joint of joints) {
    let list = jointsByY.get(joint.cy);
    if (!list) jointsByY.set(joint.cy, list = []);
    list.push(joint);
  }
  for (const wire of wires) {
    const segment = trimmed.get(wire) || wire;
    const {kind, x1, y1, x2} = segment;
    if (wire.y1 !== wire.y2) continue;
    const bend = rounded ? wire.route.bend || 0 : 0;
    const left = Math.min(x1, x2)+bend, right = Math.max(x1, x2)-bend;
    if (!crossings.has(wire)) {
      line(bend ? {...wire,x1:left,x2:right} : segment);
      continue;
    }
    const stems = new Map(crossings.get(wire).map(stem => [branchX(stem,y1),stem]));
    const cuts = [...stems.keys()].sort((a,b) => a-b);
    const junctions = (jointsByY.get(y1) || []).filter(j => left < j.cx && j.cx < right);
    let path = '';
    for (const [i, x] of cuts.entries()) {
      // Only neighboring arches share space. A bend has already been
      // trimmed from the endpoint, so halving that distance clips the arch.
      const before = i ? (x-cuts[i-1])/2 : x-left;
      const after = i+1 < cuts.length ? (cuts[i+1]-x)/2 : right-x;
      let radius = Math.min(bridgeRadius, before, after);
      for (const {cx} of junctions) radius = Math.min(radius, Math.max(1, Math.abs(cx-x)-4));
      // Keep the sibling bar straight under a diagonal. Vertical crossings
      // still use a horizontal bridge, even on a bar with both kinds.
      const sloping = diagonalCuts.get(stems.get(x));
      if (sloping) {
        sloping.set(y1,radius);
        continue;
      }
      const arc = 'a' + radius + ' ' + radius + (inverted ? ' 0 0 0 ' : ' 0 0 1 ') + (2 * radius) + ' 0';
      const start = x - radius;
      panel.append(treeSvgElement('path', {class: 'bridge-gap', d: 'M' + start + ' ' + y1 + arc}));
      path += 'H' + start + arc;
    }
    if (path) panel.append(treeConnection(treeSvgElement('path', {class:'link '+kind, d:'M'+left+' '+y1+path+'H'+right}),
      wire.route,undefined,kind === 'descent' ? forks.get(wire.route) : undefined));
    else line(bend ? {...wire,x1:left,x2:right} : segment);
  }
  // Paint the clearance and the arch over the completed horizontal lines.
  for (const [wire,cuts] of diagonalCuts) {
    if (cuts.size) drawDiagonalBridges(panel,wire,cuts);
    else line(wire);
  }
  for (const {cx,cy,route} of joints) {
    if (!drawn.has(route)) markJunction(cx,cy,route);
  }
  return bridgedUnions;
}
