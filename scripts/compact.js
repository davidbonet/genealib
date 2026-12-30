const compactRail = 20, compactStep = 28, compactGap = 14;
const compactAspect = 1.65;

function compactForkGap(groups, span) {
  return groups.some(group => group.children.length > 1)
    ? 44 + Math.min(64, Math.max(0, Math.round((span - 400) / 15))) : 28;
}

// A profile records a branch's horizontal extent at each generation. Fit
// neighboring branches together wherever one generation leaves space.
function compactSeparation(left, right, gap) {
  let distance = 0;
  for (let i = 0; i < Math.min(left.length, right.length); i++) {
    distance = Math.max(distance, left[i].right + gap - right[i].left);
  }
  return distance;
}

function mergeCompactProfile(profile, spans, x) {
  for (const [i, {left, right}] of spans.entries()) {
    const row = profile[i];
    if (row) {
      row.left = Math.min(row.left, x + left);
      row.right = Math.max(row.right, x + right);
    } else profile.push({left:x+left, right:x+right});
  }
}

// Keep households with descendants side by side. Only siblings without
// children can wrap, in their original order, into balanced columns.
function alignedSiblings(group, maxRows) {
  const {children} = group;
  const profile = [];
  group.columns = [];
  function add(items, spans) {
    const x = compactSeparation(profile, spans, compactGap);
    mergeCompactProfile(profile, spans, x);
    group.columns.push({items, x, width:spans[0].right - spans[0].left});
    for (const [index, child] of items.entries()) {
      child.rowIndex = index;
      child.profile = null;
    }
  }
  for (let i = 0; i < children.length;) {
    const child = children[i];
    if (child.groups.length) {
      add([child], child.profile);
      i++;
      continue;
    }
    let end = i + 1;
    while (end < children.length && !children[end].groups.length) end++;
    const length = end - i;
    const rows = length <= 3 ? 1 : Math.min(maxRows, Math.round(Math.sqrt(length)));
    for (let count = Math.ceil(length / rows); count > 0; count--) {
      const size = Math.ceil((end - i) / count);
      const items = children.slice(i, i+size);
      const width = Math.max(...items.map(c => c.width)) + (size > 1 ? compactRail : 0);
      add(items, [{left:-width/2, right:width/2}]);
      i += size;
    }
  }
  return profile;
}

function packAlignedBlock(block, maxRows) {
  const {groups, width} = block;
  const profile = [];
  if (groups.length) {
    groups.sort((a,b) => a.port-b.port);
    const [left, right] = groups.map(group => alignedSiblings(group, maxRows));
    if (right) {
      // Keep the two forks on opposite sides of the gap between unions.
      const split = (groups[0].port + groups[1].port)/2;
      const distance = compactSeparation(left, right, 20);
      const midpoint = (left[0].right + distance + right[0].left)/2;
      groups[0].x = split - midpoint;
      groups[1].x = groups[0].x + distance;
      mergeCompactProfile(profile, right, groups[1].x);
    } else {
      const [group] = groups;
      // Wide names and partners make the two outer boxes asymmetric.
      // Center on the children themselves when the row is not folded.
      const entries = group.columns.map(({x,items}) => x + items[0].offsets.get(items[0].entry));
      group.x = group.columns.every(c => c.items.length === 1)
        ? group.port-branchCenter(entries) : -(left[0].left + left[0].right)/2;
    }
    mergeCompactProfile(profile, left, groups[0].x);
    // Include the entire fork so adjacent families can use the same track.
    for (const {port} of groups) {
      profile[0].left = Math.min(profile[0].left, port);
      profile[0].right = Math.max(profile[0].right, port);
    }
    const span = profile[0].right - profile[0].left;
    block.gap = compactForkGap(groups, span);
  }
  profile.unshift({left:-width/2, right:width/2});
  block.profile = profile;
}

function compactTree(people, edges, cards, partners, familyCards, padding, options = {}) {
  const rank = comparisonRanks(people, edges, partners);
  // A single-root tree can use the contour and folding algorithms unchanged.
  // For a network, plan whole households and route the shared branches once.
  if (!options.ancestry && !options.horizontalGap && !options.verticalGap && edges.every(([a,b,n]) => (n === 0 || n === 1) && rank.get(b) === rank.get(a)+n)) {
    const tree = packSingleTree(edges, cards, rank, partners, familyCards, padding, options);
    if (tree) return tree;
  }
  return packFamilyColumns([{people,edges,rank}], cards, partners, familyCards, padding, options);
}

function packSingleTree(edges, cards, rank, partners, familyCards, padding, options) {
  const {routes} = comparisonFamilies(edges, cards, rank, false, options.parentGroups);
  const {household} = comparisonHouseholds(edges, cards, rank, partners, routes, familyCards, options.compact ?? true);
  const blocks = [...new Set(household.values())];
  for (const block of blocks) {
    block.groups = [];
    block.pairs = [];
    block.below = Math.max(...Array.from(block.offsets.keys(), id => (cards.get(id)?.height || 16)/2));
    block.above = Math.max(...Array.from(block.offsets.keys(), id => cardTopExtent(cards.get(id))));
    let prev;
    for (const [id,offset] of block.offsets) {
      if (prev) {
        const name = [prev,id].sort().join(',');
        const left = block.offsets.get(prev) + cards.get(prev).width/2;
        const right = offset - cards.get(id).width/2;
        block.pairs.push({a:prev, b:id, name, x:(left+right)/2});
        block.above = Math.max(block.above, (familyCards?.get(name)?.height || 0)+6);
        const register = familyCards?.get(name)?.register;
        if (register) block.below = Math.max(block.below,register.height+14);
      }
      prev = id;
    }
  }
  const pair = (a,b) => household.get(a).pairs.find(p => p.name === [a,b].sort().join(','));
  if (edges.some(([a,b,n]) => !n && !pair(a,b))) return null;
  for (const {parents,children} of routes) {
    const [a,b] = parents, block = household.get(a);
    const port = b ? pair(a,b)?.x : block.offsets.get(a);
    if (port === undefined || block.groups.length >= 2) return null;
    const group = {port, children:[], family:{parents,children}, partner:Boolean(b), label:!cards.has(a)};
    block.groups.push(group);
    for (const id of children) {
      const child = household.get(id);
      if (child.entry) return null;
      child.entry = id;
      child.incoming = group.family;
      group.children.push(child);
    }
  }
  const roots = blocks.filter(block => !block.entry);
  if (roots.length !== 1) return null;
  // Process children first so each parent can use their measured profiles.
  blocks.sort((a,b) => b.level-a.level);
  const root = roots[0];
  const adjustable = options.wildwood ? blocks.length > 1 :
    blocks.some(b => b.groups.length > 1 || b.groups[0]?.children.length > 1);
  const percent = adjustable ? (options.treeWidth ?? 100) : 100;
  const layout = options.wildwood
    ? wildwoodTree(blocks, root, padding, options, percent)
    : sizeCompactTree(blocks, root, cards, padding, percent);
  layout.adjustable = adjustable;
  return layout;
}

function alignedCompactPlan(blocks, root, padding, maxRows) {
  for (const block of blocks) packAlignedBlock(block, maxRows);
  const height = compactRows(blocks, root.level, padding);
  const left = Math.min(...root.profile.map(p => p.left));
  const right = Math.max(...root.profile.map(p => p.right));
  return {center:-left, width:right-left, height};
}

function sizeCompactTree(blocks, root, cards, padding, percent) {
  // Measure the automatic layout first. Every slider position is relative
  // to that same drawing, independent of the previous slider value.
  let aligned = alignedCompactPlan(blocks, root, padding, 8);
  const margin = 2*padding;
  let natural = aligned;
  let folded;
  // The default only folds when it saves at least 10% in a landscape view.
  if (aligned.width + margin > 2 * (aligned.height + margin)) {
    folded = foldedTreePlans(blocks, root);
    const score = p => Math.max(p.width, compactAspect * p.height) + 0.12*(p.width + p.height);
    const best = folded.reduce((a,b) => score(a) <= score(b) ? a : b);
    if (Math.max(best.width + margin, compactAspect * (best.height + margin)) <= (aligned.width + margin) * 0.9) {
      natural = best;
    }
  }
  const target = (natural.width + margin) * percent/100;
  const budget = target - margin;
  let plan = natural;
  if (percent !== 100 && budget < aligned.width) {
    // Plans are sorted from narrowest to shortest. A column has a minimum
    // width set by its households and the space for their connecting stem.
    folded ??= foldedTreePlans(blocks, root);
    plan = folded.findLast(p => p.width <= budget) ?? folded[0];
    if (plan.width >= aligned.width) plan = aligned;
    if (percent > 100 && root.deepest - root.level >= 3) {
      // Prefer side-by-side branches that reach the last generation if
      // they fit without making the tree taller than the automatic layout.
      const sideBySide = foldedTreePlans(blocks, root, root.deepest).findLast(p => p.width <= budget);
      if (sideBySide && sideBySide.height <= natural.height) plan = sideBySide;
    }
  } else if (percent > 100) {
    // When all branches fit side by side, unwrap leaf columns too.
    let rows = Math.max(...blocks.map(b => b.rowIndex || 0)) + 1;
    while (rows > 1) {
      const wider = alignedCompactPlan(blocks, root, padding, rows-1);
      if (wider.width > budget) {
        // Measuring changes the columns in place. Restore the last fit.
        aligned = alignedCompactPlan(blocks, root, padding, rows);
        break;
      }
      aligned = wider;
      rows--;
    }
    plan = aligned;
  }
  if (plan.bands) applyFoldedPlan(plan, padding, percent > 100);
  return placeCompactTree(root, cards, padding + plan.center, plan.width + margin, plan.height + margin, target);
}

// Align the centers of households in each row regardless of card height.
// Reserve the whole generation (including wrapped rows) before its children.
function compactRows(blocks, firstLevel, padding) {
  const levels = [];
  for (const block of blocks) {
    const depth = block.level - firstLevel;
    const level = levels[depth] ??= {gap:0, rows:[]};
    const row = level.rows[block.rowIndex ?? 0] ??= {above:0, below:0};
    block.row = row;
    row.above = Math.max(row.above, block.above);
    row.below = Math.max(row.below, block.below);
    if (block.groups.length) {
      const next = levels[depth+1];
      next.gap = Math.max(next.gap, block.gap);
    }
  }
  let y = padding;
  for (const {rows, gap} of levels) {
    y += gap;
    for (const [index, row] of rows.entries()) {
      if (index) y += compactStep;
      row.top = y;
      row.gap = gap;
      row.y = y + row.above;
      y = row.y + row.below;
    }
  }
  return y - padding;
}

// Keep a bounded set of ways to draw a subtree. A wider plan is useful only
// when it is shorter. The parent can then choose a shape that fits its siblings.
function compactPlans(plans) {
  plans.sort((a,b) => a.width - b.width || a.height - b.height);
  const choices = [];
  for (const plan of plans) {
    if (!choices.length || plan.height < choices.at(-1).height) choices.push(plan);
  }
  const limit = 20;
  return choices.length <= limit ? choices : Array.from({length:limit}, (_,i) =>
    choices[Math.round(i * (choices.length - 1) / (limit - 1))]);
}

// Pack adjacent sibling subtrees into columns. A stacked column reserves a
// clear strip for the shared branch, outside every descendant's rectangle.
function foldedSiblings(children, separateLevel) {
  const prefixes = [[{width:0, height:0}]];
  for (let end = 1; end <= children.length; end++) {
    let stacks = [{width:0, height:0, items:[]}];
    const options = [];
    let deepBranches = 0;
    for (let i = end-1; i >= Math.max(0, end-8); i--) {
      // A small family can share a column. Two branches with grandchildren
      // at the deepest level need separate columns to reach the same row.
      const child = children[i];
      if (child.deepest === separateLevel && child.level + 2 <= separateLevel) {
        if (++deepBranches > 1) break;
      }
      stacks = compactPlans(stacks.flatMap(stack => children[i].plans.map(plan => ({
        width: Math.max(stack.width, plan.width),
        height: plan.height + (stack.height ? compactStep + stack.height : 0),
        items: [plan, ...stack.items]
      }))));
      for (const stack of stacks) {
        const width = stack.width + (stack.items.length > 1 ? compactRail : 0);
        for (const prefix of prefixes[i]) {
          const left = prefix.width + (i ? compactGap : 0);
          options.push({width:left + width, height:Math.max(prefix.height, stack.height),
            previous:prefix, column:{items:stack.items, width, x:left + width/2}});
        }
      }
    }
    prefixes.push(compactPlans(options));
  }
  return prefixes.at(-1).map(plan => {
    const columns = [];
    for (let p = plan; p.column; p = p.previous) columns.push(p.column);
    return {width:plan.width, height:plan.height, columns:columns.reverse()};
  });
}

function foldedTreePlans(blocks, root, separateLevel) {
  for (const block of blocks) {
    const header = block.above + block.below;
    const groups = block.groups;
    block.deepest ??= Math.max(block.level, ...groups.flatMap(g => g.children.map(c => c.deepest)));
    if (!groups.length) {
      block.plans = [{block, width:block.width, height:header, center:block.width/2, bands:[]}];
      continue;
    }
    const [left, right] = groups.map(group => foldedSiblings(group.children, separateLevel));
    // At a second union, put the boundary between the two parent ports.
    // Each branch then has its own clear space all the way to its children.
    const plans = [];
    for (const a of left) for (const b of right || [null]) {
      const split = b ? (groups[0].port + groups[1].port)/2 : 0;
      const center = b ? Math.max(block.width/2, a.width + 10 - split) : Math.max(block.width, a.width)/2;
      const bands = b ? [{...a, left:center + split - 10 - a.width}, {...b, left:center + split + 10}]
        : [{...a, left:center - a.width/2}];
      const width = Math.max(center + block.width/2, bands.at(-1).left + bands.at(-1).width);
      const gap = compactForkGap(groups, width);
      plans.push({block, width, height:header + gap + Math.max(a.height, b?.height || 0),
        center, bands, gap});
    }
    block.plans = compactPlans(plans);
  }

  return root.plans;
}

// A short outer column can sit alongside the top of a wide subtree,
// before its first fork. Never move it across the parent or into a
// sibling column that will stretch down to the last row.
function tuckCompactSide(side, sign, origin, alignedLevel) {
  let height = 0;
  for (const [i,column] of side.entries()) {
    const last = column.items.at(-1);
    if (i) {
      const prior = side[i-1];
      const distance = sign * (prior.x - origin) - prior.width/2;
      const room = (column.width - column.headWidth)/2 - compactGap;
      const shift = Math.min(room,distance);
      const extra = Math.max(0,height - column.headHeight);
      // Delay the first fork only when the horizontal saving is much
      // greater than the vertical space this adds.
      if (shift > Math.max(2*compactGap,6*extra) && extra <= 120) {
        for (let k = 0; k < i; k++) side[k].x -= sign*shift;
        last.clearance = (last.clearance || 0) + extra;
        last.height += extra;
        column.height += extra;
        column.headHeight += extra;
        return;
      }
    }
    if (last.block.deepest === alignedLevel) break;
    height = Math.max(height,column.height);
  }
}

// Measure just the selected plan, from the leaves back up.
function tuckCompactColumns(root, alignTips) {
  const alignedLevel = alignTips ? root.block.deepest : null;
  const plans = [root];
  for (const plan of plans) for (const band of plan.bands) {
    for (const column of band.columns) plans.push(...column.items);
  }
  for (const plan of plans.reverse()) {
    const {block, bands, center, gap} = plan;
    if (!bands.length) continue;
    let deepest = 0;
    for (const [i,{columns,left}] of bands.entries()) {
      const origin = center + block.groups[i].port - left;
      for (const column of columns) {
        // Put the tallest subtree last so the shared stem only needs to
        // clear the smaller subtrees above it. Preserve leaf order.
        column.items.sort((a,b) => (a.block.groups.length ? a.height : 0)
          - (b.block.groups.length ? b.height : 0));
        const last = column.items.at(-1);
        const above = column.items.slice(0,-1);
        const upperWidth = Math.max(0,...above.map(child => child.width));
        column.railWidth = upperWidth + compactRail;
        column.height = above.reduce((h,child) => h + child.height + compactStep, last.height);
        column.headHeight = column.height - last.height + last.block.above + last.block.below;
        const head = last.block.width + Math.abs(2*last.center - last.width);
        column.headWidth = Math.max(upperWidth,head) + (above.length ? compactRail : 0);
      }
      tuckCompactSide(columns,-1,origin,alignedLevel);
      tuckCompactSide(columns.slice().reverse(),1,origin,alignedLevel);
      for (const column of columns) deepest = Math.max(deepest, column.height);
    }
    plan.height = block.above + block.below + gap + deepest;
  }
}

// Give the chosen columns the same coordinates the aligned layout uses,
// so both layouts share the connector and card placement code.
function applyFoldedPlan(root, padding, alignTips) {
  tuckCompactColumns(root, alignTips);
  const pending = [{plan:root, top:padding, bottom:padding + root.height, gap:0}];
  for (const {plan, top, bottom, gap} of pending) {
    const {block, bands, center} = plan;
    block.row = {top, y:top + block.above, gap};
    if (!bands.length) continue;
    // Keep the fork above all columns even when the first one moves down.
    block.forkY = block.row.y + block.below + (plan.clearance || 0) + plan.gap/2;
    for (const [i, band] of bands.entries()) {
      const group = block.groups[i];
      group.x = band.left - center;
      group.columns = band.columns.map(({items, height, width, x, railWidth}) => {
        let next = block.forkY + plan.gap/2;
        // Distribute spare height along the last deep branch in each
        // column. No stem can pass through the next stacked household.
        const levels = root.block.deepest - block.level;
        let extra = 0;
        if (alignTips && items.at(-1).block.deepest === root.block.deepest) {
          extra = Math.max(0, bottom - next - height) / levels;
        }
        if (levels === 1) next += extra;
        for (const child of items) {
          const last = child === items.at(-1);
          if (last && levels > 1) next += extra;
          child.block.centerOffset = child.center - child.width/2;
          pending.push({plan:child, top:next, bottom:last ? bottom : next + child.height, gap:plan.gap});
          next += child.height + compactStep;
        }
        return {items:items.map(child => child.block), width, x, railWidth};
      });
    }
  }
}

function placeCompactTree(root, cards, rootX, width, height, target) {
  // Spend the space between discrete column breaks on the gaps between
  // households. Keep partners together and the two sides of a fork apart.
  const stretch = Math.max(1, target/width);
  function spread(block, x) {
    const [first,second] = block.groups;
    const split = second ? (first.port+second.port)/2 : first?.port ?? 0;
    return x + (stretch-1)*(x + split);
  }
  const position = new Map(), wires = [], joints = [], couples = [];
  const pending = [{block:root, x:rootX}];
  function line(route, x1, y1, x2, y2, kind = 'descent') {
    if (x1 !== x2 || y1 !== y2) wires.push({route,kind,x1,y1,x2,y2});
  }
  function fork(family, x, start, y, ends, radius, forkClearance) {
    const route = {family, x, fan:radius, forkClearance};
    const ports = [x, ...ends.map(end => end.x)];
    const left = Math.min(...ports), right = Math.max(...ports);
    if (left === right) {
      line(route,x,start,x,ends[0].y);
      return;
    }
    line(route,x,start,x,y);
    line(route,left,y,right,y);
    for (const end of ends) {
      line(route,end.x,y,end.x,end.y);
      if (end.y !== y) wires.at(-1).children = end.children;
    }
    for (const cx of new Set(ports)) {
      if ((left < cx && cx < right) || (cx === x && ends.some(end => end.x === x))) joints.push({cx,cy:y,route});
    }
  }
  for (const {block,x:original} of pending) {
    const x = spread(block, original);
    const {y,top} = block.row;
    for (const [id, offset] of block.offsets) position.set(id,{x:x+offset, y, rowEdge:top});
    for (const pair of block.pairs) {
      couples.push([pair.a, pair.b, y]);
      line(pair, position.get(pair.a).x, y, position.get(pair.b).x, y, 'union');
    }
    for (const {port, partner, label, columns, family, x:offset} of block.groups) {
      const source = x + port, start = label ? y + 8 : y;
      if (partner) joints.push({cx:source, cy:y, route:family});
      const ends = [];
      const first = columns[0].items[0].row;
      for (const column of columns) {
        const {items, railWidth = column.width} = column;
        const middle = original + offset + column.x;
        // Favor the side closest to the later cards. Their incoming
        // turns have less vertical room than the main fork.
        let direction = middle >= original + port ? 1 : -1;
        if (items.length > 1) {
          const turns = items.slice(1).reduce((sum,b) =>
            sum + (b.centerOffset || 0) + b.offsets.get(b.entry), 0);
          if (Math.abs(turns) > compactRail) direction = -Math.sign(turns);
        }
        const spine = (middle - direction * railWidth/2)*stretch;
        const center = items.length > 1 ? middle + direction * compactRail/2 : middle;
        for (const [index,child] of items.entries()) {
          const {entry,offsets,row} = child;
          const childX = center + (child.centerOffset || 0);
          const end = {x:spread(child,childX)+offsets.get(entry), y:row.y, children:[entry]};
          const reach = cards.get(entry)?.recordHeight ? 0 : (cards.get(entry)?.width || 0)/2 - 12;
          if (items.length === 1 && columns.length === 1 && Math.abs(source - end.x) <= reach) end.x = source;
          if (index && Math.abs(spine - end.x) <= reach) end.x = spine;
          pending.push({block:child, x:childX});
          if (!index) ends.push(end);
          else {
            const turn = row.top - compactStep + 6;
            if (index === 1) ends.push({x:spine, y:turn, children:items.slice(1).map(b => b.entry)});
            if (index < items.length-1) {
              joints.push({cx:spine, cy:turn, route:family});
              line({family}, spine, turn, spine, items[index+1].row.top - compactStep + 6);
            }
            fork({parents:family.parents,children:[entry]},spine,turn,turn,[end],compactStep-12);
          }
        }
      }
      fork(family,source,start,block.forkY ?? first.top - first.gap/2,ends,first.gap/2 - 7,first.gap/2);
    }
  }
  return {width:width*stretch, height, position, wires, joints, couples};
}

// A connected set of partners stays on one row. Only adjacent pairs share
// a card gap. Other pairs use the labeled lines below that row.
function networkHouseholds(edges, rank, partners, plan, gap, routes) {
  const {household,groups} = partnerGroups(rank,edges,partners,true);
  for (const group of groups) {
    const ids = [...group.ids];
    group.parts = [...new Set(ids.map(id => plan.household.get(id)))];
    group.width = group.parts.reduce((sum,b) => sum + b.width + gap, -gap);
    group.x = ids.reduce((sum,id) => sum + plan.position.get(id).x, 0)/ids.length;
    group.parents = new Set();
    group.children = new Set();
    group.coparents = new Set();
  }
  // Avoid a width break between adjacent parents of the same child.
  // They still have their own households, dates and partner links.
  for (const {parents:[a,b]} of routes) {
    if (!b || household.get(a) === household.get(b)) continue;
    household.get(a).coparents.add(household.get(b));
    household.get(b).coparents.add(household.get(a));
  }
  for (const [a,b,steps] of edges) {
    const parent = household.get(a), child = household.get(b);
    if (!steps || parent.level >= child.level) continue;
    parent.children.add(child);
    child.parents.add(parent);
    child.entry ??= b;
  }
  return groups.sort((a,b) => a.level-b.level || a.x-b.x);
}

function branchRelay(x, level, rows, rank, cards, relays) {
  const id = 'relay-' + relays.length;
  if (rows) (rows[level] ??= []).push({width:8, offsets:new Map([[id,0]]), x, through:true});
  cards.set(id,{width:8,height:0});
  rank.set(id,level);
  relays.push(id);
  return id;
}

// Each family has one continuing stem, even if both parents and several
// children span rows. Reserve space for it between real cards on every
// intervening row. The intermediate points never become people or labels.
function continueBranches(routes, rows, rank, cards, position, edges, relays) {
  // Ancestor columns measure the continuing stems before assigning any x.
  const xOf = id => position?.get(id).x ?? 0;
  for (const {parents,children} of routes) {
    // A sibling label starts at the first split. Only later siblings
    // need a continuing stem through the intervening rows.
    const siblings = !rank.has(parents[0]);
    if (siblings) rank.set(parents[0], Math.min(...children.map(id => rank.get(id))) - 1);
    const start = Math.max(...parents.map(id => rank.get(id)));
    const origins = siblings ? children : parents;
    const from = origins.reduce((sum,id) => sum + xOf(id), 0)/origins.length;
    // Parents without a union can occupy different rows or decades.
    // Carry the earlier descent down to the later parent before joining.
    let sources = parents.map(parent => {
      let source = parent;
      for (let i=rank.get(parent)+1; i<=start; i++) {
        const id = branchRelay(xOf(parent),i,rows,rank,cards,relays);
        cards.get(id).origin = parent;
        cards.get(id).family = {parents:[parent],children};
        edges.push([source,id,1]);
        source = id;
      }
      return source;
    });
    let pending = children;
    for (let i=start+1; pending.length; i++) {
      const further = [];
      for (const child of pending) {
        if (rank.get(child) > i) further.push(child);
        else for (const parent of sources) edges.push([parent,child,1]);
      }
      if (!further.length) break;
      const x = further.reduce((sum,child) =>
        sum + from + (xOf(child)-from)*(i-start)/(rank.get(child)-start), 0)/further.length;
      const id = branchRelay(x,i,rows,rank,cards,relays);
      cards.get(id).family = {parents,children:further};
      for (const parent of sources) edges.push([parent,id,1]);
      sources = [id];
      pending = further;
    }
  }
}

// Keep neighboring households in roughly the same column when a generation
// wraps. Filling a whole row left to right can send every continuing branch
// back across the diagram. Keep the original packing if balancing won't fit.
function balanceCompactRows(band, rows, limit, gap) {
  const balanced = rows.map(() => ({groups:new Set(), width:-gap}));
  for (const group of band) {
    const row = balanced.reduce((a,b) => a.width <= b.width ? a : b);
    if (row.width + gap + group.width > limit) return rows;
    row.groups.add(group);
    row.width += gap + group.width;
  }
  return balanced;
}

// Align the actual connection points after wrapping and scaling. A household
// moves as a unit, so the space for partners and marriage labels stays fixed.
function alignCompactRows(rows, routes, width) {
  const slots = new Map();
  for (const row of rows) for (const slot of row) {
    slot.anchor = slot.x;
    slot.linksToFit = [];
    for (const id of slot.offsets.keys()) slots.set(id,slot);
  }
  const x = id => slots.get(id).x + slots.get(id).offsets.get(id);
  const center = ids => ids.reduce((sum,id) => sum+x(id),0)/ids.length;
  for (const {parents,children} of routes) {
    // A caption follows the fork and has no card to align with the children.
    if (!slots.has(parents[0])) continue;
    const single = children.length === 1;
    for (const id of children) {
      const slot = slots.get(id);
      slot.linksToFit.push({single, shift:() => center(parents)-x(id)});
    }
    for (const slot of new Set(parents.map(id => slots.get(id)))) {
      slot.linksToFit.push({single, shift:() => center(children)-center(parents)});
    }
  }

  // Work from both ends so intervening stems can follow their neighbors.
  // Give the original spacing more weight near the edges of a wide tree.
  const upward = rows.slice().reverse();
  for (let pass = 0; pass < 6; pass++) {
    for (const row of pass % 2 ? upward : rows) {
      const preferred = new Map();
      for (const slot of row) {
        const links = slot.linksToFit;
        const shift = links.reduce((sum,link) => sum+link.shift(),0)/(links.length || 1);
        const weight = slot.through ? 0 : (2*slot.anchor/width-1)**4;
        preferred.set(slot, (slot.x+shift)*(1-weight) + slot.anchor*weight + row.left);
      }
      fitComparisonRow(row,preferred,0,width+row.left+row.right);
      for (const slot of row) slot.x -= row.left;
    }
  }

  // An average can leave a small jog on both sides. Straighten the nearest
  // single drop within the clear space between its two neighbors.
  for (const row of rows) {
    for (const [i,slot] of row.entries()) {
      let shift = Infinity;
      for (const link of slot.linksToFit) {
        if (!link.single) continue;
        const dx = link.shift();
        if (Math.abs(dx) < Math.abs(shift)) shift = dx;
      }
      if (!Number.isFinite(shift)) continue;
      const left = i ? row[i-1].x + row[i-1].width/2 : -row.left;
      const right = i+1 < row.length ? row[i+1].x - row[i+1].width/2 : width+row.right;
      slot.x = Math.max(left+slot.width/2, Math.min(right-slot.width/2, slot.x+shift));
    }
  }
}

// Work back from the final child positions, after wrapping and horizontal
// spacing. Keep a household together and move its connecting point over
// the children. When two unions share a person, favor the sibling fork.
function centerFamilyRows(rows, routes, position, cards, familyCards, left, right, {pedigree, wildwood, spacing = 1, horizontalGap = 0}) {
  const outgoing = new Map();
  for (const route of routes) {
    const id = route.parents[0];
    if (!outgoing.has(id)) outgoing.set(id,[]);
    outgoing.get(id).push(route);
  }
  const x = id => position.get(id).x;
  const half = id => cards.get(id).width/2;
  for (let i=rows.length-1; i>=0; i--) {
    const row = rows[i];
    const gap = pedigree ? 8 : 64*spacing + horizontalGap;
    const slots = row.map(block => {
      const ids = [...block.offsets.keys()];
      const lo = Math.min(...ids.map(id => x(id)-half(id)));
      const hi = Math.max(...ids.map(id => x(id)+half(id)));
      const slot = {ids,x:(lo+hi)/2,width:row.left === undefined ? hi-lo+gap : block.width};
      slot.original = slot.x;
      const goals = [];
      for (const id of ids) for (const {parents,children} of outgoing.get(id) || []) {
        const [a,b] = parents;
        if (b && !block.offsets.has(b)) continue;
        // Compact has already balanced passing stems from both ends.
        // A bend through a wrapped row is not a child's final position.
        if (!pedigree && !wildwood && (block.through || children.some(c => !cards.get(c).height))) continue;
        const center = branchCenter(children.map(x));
        let low = x(a), high = low;
        if (b) {
          const [first,last] = x(a) < x(b) ? [a,b] : [b,a];
          const gaps = familyCards?.get([a,b].sort().join(','))?.gaps;
          low = x(first)+half(first)+partnerInset(gaps?.[first]);
          high = x(last)-half(last)-partnerInset(gaps?.[last]);
          if (low > high || (!pedigree && children.length === 1)) low = high = (low+high)/2;
        }
        goals.push({parents,min:slot.x+center-high,max:slot.x+center-low,priority:children.length>1 ? 2 : 1});
      }
      const forks = goals.filter(g => g.priority === 2);
      const chosen = forks.length ? forks : goals;
      if (chosen.length === 1) Object.assign(slot,chosen[0]);
      if (wildwood && ids.length === 3 && goals.length === 2 && goals.every(g => g.parents.length === 2)) {
        slot.unions = goals;
      }
      return slot;
    });
    const before = row.left ?? gap/2, after = row.right ?? gap/2;
    // At the edge a wide parent label can overhang both children.
    // Include that overhang in the panel instead of bending the stem.
    if ((pedigree || wildwood) && slots.length) {
      const first = slots[0], last = slots.at(-1);
      // Single lines in Wildwood can pass through several wrapped rows.
      // Only a sibling fork needs to extend a calendar column.
      const extend = slot => slot.priority === 2 || (pedigree && slot.priority === 1);
      if (extend(first)) left = Math.min(left,first.max-first.width/2+before);
      if (extend(last)) right = Math.max(right,last.min+last.width/2-after);
    }
    centerBranchRow(slots,left-before,right+after);
    for (const slot of slots) {
      const shift = slot.x-slot.original;
      if (shift) for (const id of slot.ids) position.get(id).x += shift;
    }
    // A shared partner can stay between two widely separated branches.
    // Open the two gaps together only if the adjacent cards still fit.
    for (const [j,slot] of slots.entries()) {
      if (!slot.unions) continue;
      const [a,b,c] = slot.ids.sort((a,b) => x(a)-x(b));
      const first = slot.unions.find(g => g.parents.includes(a) && g.parents.includes(b));
      const last = slot.unions.find(g => g.parents.includes(c) && g.parents.includes(b));
      if (!first || !last) continue;
      const dx = (first.min+first.max)/2-slot.x, dy = (last.min+last.max)/2-slot.x;
      if (dx >= dy) continue;
      const lo = j ? slots[j-1].x+slots[j-1].width/2 : left-before;
      const hi = j+1 < slots.length ? slots[j+1].x-slots[j+1].width/2 : right+after;
      // With neither drop reachable, preserve the original diagonals.
      const leftRoom = lo-slot.x+slot.width/2, rightRoom = hi-slot.x-slot.width/2;
      if (dx < leftRoom && dy > rightRoom) continue;
      const start = Math.max(dx,leftRoom), end = Math.min(dy,rightRoom);
      if (start >= end) continue;
      position.get(a).x += start;
      position.get(b).x += (start+end)/2;
      position.get(c).x += end;
      slot.x += (start+end)/2;
      slot.width += end-start;
    }
  }
  return [left,right];
}

// Estimate how many branches a tight row will push sideways together.
// Use the same packing as the drawing, but only on temporary slots. A
// family with children on later rows needs one continuing stem in each.
function compactRowPressure(layers, limit, measured, padding, gap) {
  const levels = new Map();
  const rows = layers.map(({groups}, level) => Array.from(groups, group => {
    levels.set(group,level);
    return {group,width:group.width+gap};
  }));
  for (const [group,start] of levels) {
    let end = start;
    for (const child of group.children) end = Math.max(end,levels.get(child));
    for (let i=start+1; i<end; i++) rows[i].push({group,width:compactRail});
  }
  const width = Math.max(limit,...rows.map(row => row.reduce((sum,s) => sum+s.width,-gap)));
  let peak = 0;
  for (const row of rows) {
    if (row.length <= peak+1) continue;
    row.sort((a,b) => a.group.x-b.group.x);
    const wanted = new Map(row.map(slot => [slot,(slot.group.x-padding)*width/measured+gap/2]));
    fitComparisonRow(row,wanted,0,width+gap);
    // Preferred and fitted centers are both sorted. The difference in
    // how many have passed a given x is the number forced across it.
    let left = 0, right = 0;
    for (const [i,slot] of row.entries()) {
      while (left < i && wanted.get(row[left]) < slot.x) left++;
      while (right < i && row[right].x < wanted.get(slot)) right++;
      peak = Math.max(peak,i-left,i-right);
    }
  }
  return {width,peak};
}

// Measure each family at its own width before coordinating row breaks.
function planFamilyColumn(panel, cards, partners, familyCards, padding, options, shared) {
  const {people, edges} = panel;
  const initial = panel.rank ?? comparisonRanks(people,edges,partners);
  const {compact,wildwood} = options;
  const byYear = shared || wildwood;
  const adjustable = Boolean((compact || wildwood || options.ancestry) && people.size > 1);
  const treeWidth = adjustable ? options.treeWidth ?? 100 : 100;
  const gap = (options.horizontalGap || 0) + (compact ? 18 : 64*(options.spacing ?? 1));
  const families = comparisonFamilies(edges,cards,initial,true,options.parentGroups,partners);
  const plan = placeComparisonCards(edges,cards,initial,partners,families,padding,familyCards,compact,options);
  const groups = networkHouseholds(edges,initial,partners,plan,gap,families.routes);
  if (byYear) wildwoodFamilyYears(groups,options.birthYears);
  const bands = new Map();
  for (const group of groups) {
    // Place "Siblings" at the fork in both generation and calendar layouts.
    if (group.children.size && [...group.ids].every(id => !cards.has(id))) continue;
    const band = byYear ? Math.floor(group.year/10) : group.level;
    if (!bands.has(band)) bands.set(band,[]);
    bands.get(band).push(group);
  }
  const ordered = [...bands].sort(([a],[b]) => a-b);
  if (byYear) {
    for (const [,band] of ordered) band.sort((a,b) => a.year-b.year || a.x-b.x);
  }
  // Even with unlimited width, a parent and child in the same decade
  // need separate rows. Measure and wrap with the same rule.
  function householdRows(limit) {
    const result = [];
    for (const [decade,band] of ordered) {
      const layers = [];
      // Keep each ancestor generation intact. Descendants can still wrap.
      const canWrap = !options.generations && (!options.ancestry || decade > options.ancestry.level);
      let row;
      for (const [index,group] of band.entries()) {
        const wrap = canWrap && row && row.width + gap + group.width > limit &&
          !group.coparents.has(band[index-1]) && (!shared || group.year !== row.lastYear);
        if (!row || wrap || [...group.parents].some(p => row.groups.has(p))) {
          row = {decade,start:layers.length ? group.year : decade*10,groups:new Set(),width:-gap};
          layers.push(row);
        }
        row.groups.add(group);
        row.lastYear = group.year;
        row.width += gap + group.width;
      }
      const balance = !byYear && layers.length > 1 && !band.some(g => g.coparents.size);
      const packed = balance ? balanceCompactRows(band,layers,limit,gap) : layers;
      for (const layer of packed) result.push(layer);
    }
    return result;
  }
  const minimum = Math.max(...groups.map(g => g.width));
  const unwrapped = householdRows(Infinity);
  const widest = Math.max(...unwrapped.map(row => row.width));
  const measured = plan.width - 2*padding;
  // Avoid one extremely wide generation dictating the entire canvas.
  const area = Array.from(initial.keys()).reduce((sum,id) => sum +
    ((cards.get(id)?.width ?? 48)+gap)*((cards.get(id)?.height ?? 16)+48), 0);
  const budget = minimum + Math.sqrt(area * (wildwood ? 4.2 : compactAspect*2));
  const natural = Math.min(wildwood ? widest*1.25 : Math.min(measured,widest*1.2),
    Math.max(budget, widest/3));
  const rowsAt = width => width >= widest ? unwrapped : householdRows(width);
  let automatic = natural;
  const ceiling = Math.min(measured,widest*1.5);
  // Eight parallel tracks already cost about one detailed card in height.
  // Keep the compact width when it fits. Otherwise compare a few wider
  // row breaks, charging for both width and the busiest bundle of lines.
  const lanes = 8;
  if (compact && !wildwood && groups.length > lanes && natural < ceiling && treeWidth > 60) {
    let best = Infinity;
    for (let trial=natural;;) {
      const {width,peak} = compactRowPressure(rowsAt(trial),trial,measured,padding,gap);
      const score = width * Math.max(lanes,peak);
      if (score < best) {
        automatic = trial;
        best = score;
      }
      if (peak <= lanes || trial >= ceiling) break;
      trial = Math.min(ceiling,width*1.3);
    }
  }
  // Keep the original narrowest setting accessible even when the automatic
  // width grew. Above 100% the slider scales the new default directly.
  const extra = (automatic-natural) * (treeWidth < 100 ? (treeWidth-60)/40 : treeWidth/100);
  const limit = Math.max(minimum, (natural + 2*padding)*treeWidth/100 - 2*padding + extra);
  const layers = rowsAt(limit);
  return {layers, plan, measured, limit, families, edges, adjustable, shared};
}

// A wrap in any column splits the decade for all columns. Keep a whole
// birth year together, allowing a crowded year to widen its own column.
function shareFamilyYears(columns) {
  const breaks = new Set(columns.flatMap(column => column.layers.map(layer => layer.start)));
  const years = [...breaks].sort((a,b) => a-b);
  for (const {layers} of columns) {
    let row = 0;
    for (const layer of layers) for (const group of layer.groups) {
      while (row+1 < years.length && years[row+1] <= group.year) row++;
      group.row = row;
    }
  }
}

function fitFamilyColumn(rows, limit, gap) {
  let width = limit;
  for (const row of rows) {
    row.sort((a,b) => a.x-b.x);
    // Passing stems need only a narrow lane, independent of card size.
    for (const slot of row) slot.width = slot.through ? compactRail : slot.width+gap;
    row.left = row[0].through ? 0 : gap/2;
    row.right = row.at(-1).through ? 0 : gap/2;
    width = Math.max(width, row.reduce((w,slot) => w+slot.width, -row.left-row.right));
  }
  for (const row of rows) {
    const preferred = new Map(row.map(slot => [slot,slot.x*width/limit + row.left]));
    fitComparisonRow(row,preferred,0,width+row.left+row.right);
    for (const slot of row) slot.x -= row.left;
  }
  return width;
}

function packFamilyColumns(panels, cards, partners, familyCards, padding, options) {
  const {compact,wildwood,birthYears,spacing = 1} = options;
  const gap = (options.horizontalGap || 0) + (compact ? 18 : 64*spacing);
  // A wholly undated family has no calendar anchor. Keep its own row order.
  const dated = new Set();
  if (!options.generations && panels.length > 1 && birthYears?.size) {
    for (const panel of panels) {
      if ([...panel.people].some(id => birthYears.has(id))) dated.add(panel);
    }
  }
  const columns = panels.map(panel => planFamilyColumn(panel,cards,partners,familyCards,padding,
    options,dated.size > 1 && dated.has(panel)));
  if (dated.size > 1) shareFamilyYears(columns.filter(column => column.shared));

  const rank = new Map(), position = new Map(), offsets = new Map();
  const sizes = new Map(cards), links = [], relays = [];
  let width = 0, max = 0;
  for (const {layers,plan,measured,limit,families,edges} of columns) {
    const rows = [];
    for (const [i,band] of layers.entries()) {
      for (const group of band.groups) {
        const level = group.row ?? i;
        max = Math.max(max,level);
        const row = rows[level] ??= [];
        for (const block of group.parts) {
          const id = block.offsets.keys().next().value;
          const center = plan.position.get(id).x - block.offsets.get(id);
          block.x = (center-padding)*limit/measured;
          row.push(block);
          for (const [member,dx] of block.offsets) {
            position.set(member,{x:block.x+dx});
            rank.set(member,level);
            if (group.year !== undefined) offsets.set(member,(group.year - 10*band.decade)*4);
          }
        }
      }
    }
    const local = edges.filter(([,,n]) => n !== 1);
    continueBranches(families.routes,rows,rank,sizes,position,local,relays);
    for (const link of local) links.push(link);
    const occupied = rows.filter(Boolean);
    const span = fitFamilyColumn(occupied,limit,gap);
    const {routes} = comparisonFamilies(local,sizes,rank,false,options.parentGroups);
    if (!wildwood) alignCompactRows(occupied,routes,span);
    if (width) width += 2*padding+32*spacing;
    for (const row of occupied) for (const slot of row) {
      for (const [id,dx] of slot.offsets) position.set(id,{x:slot.x+dx});
    }
    const [left,right] = centerFamilyRows(occupied,routes,position,sizes,familyCards,0,span,options);
    for (const row of occupied) for (const slot of row) {
      for (const id of slot.offsets.keys()) position.get(id).x += width+padding-left;
    }
    width += right-left;
  }
  const branches = comparisonFamilies(links,sizes,rank,false,options.parentGroups);
  const routed = routeComparisonLinks(links,sizes,position,rank,partners,
    {width:width+2*padding, padding, min:0, max, compact, wildwood, offsets, ancestry:options.ancestry, spacing, verticalGap:options.verticalGap},
    branches, familyCards);
  for (const id of relays) position.delete(id);
  return {...routed,position,adjustable:columns.some(column => column.adjustable)};
}
