const pedigreeSize = 44;

// Reserve a whole branch before positioning its ancestors. A block represents
// one person or adjacent partners. Its origin is the middle of the symbols,
// while the space its descendants need may extend farther on either side.
function measurePedigreeBlock(block, gap) {
  const groups = block.forks.filter(f => f.branches.length).sort((a,b) => a.port()-b.port());
  for (const group of groups) {
    let next = 0;
    for (const branch of group.branches) {
      branch.dx = next - branch.block.left;
      next = branch.dx + branch.block.right + gap;
    }
    const entry = child => child.dx + child.block.offsets.get(child.id);
    group.center = (entry(group.branches[0]) + entry(group.branches.at(-1))) / 2;
    group.width = next-gap;
  }

  // A person with a partner on either side can spread the two unions
  // apart, keeping both drops centered over their respective children.
  if (groups.length === 2 && block.offsets.size === 3 && groups.every(f => f.parents.length === 2)) {
    const [a,b] = groups;
    const extra = a.width-a.center + gap + b.center - (b.port()-a.port());
    const middle = a.parents.find(id => b.parents.includes(id));
    if (extra > 0 && middle && a.port() < block.offsets.get(middle) && b.port() > block.offsets.get(middle)) {
      for (const [id,dx] of block.offsets) {
        if (id !== middle) block.offsets.set(id,dx + (a.parents.includes(id) ? -extra : extra)/2);
      }
      block.width += extra;
      a.shift = -extra/4;
      b.shift = extra/4;
    }
  }

  block.left = -block.width/2;
  block.right = block.width/2;
  const preferred = new Map(groups.map(group => [group, group.port() + (group.shift || 0) + group.width/2 - group.center]));
  fitComparisonRow(groups,preferred,gap);
  for (const group of groups) {
    const left = group.x-group.width/2;
    block.left = Math.min(block.left,left);
    block.right = Math.max(block.right,left+group.width);
    for (const branch of group.branches) branch.dx += left;
  }
  block.bias = (block.left+block.right)/2;
  block.width = block.right-block.left;
}

function placePedigreeRows(rows, routes, cards, gap) {
  const blocks = new Map();
  for (const row of rows) for (const block of row) {
    block.forks = [];
    block.entries = [];
    for (const id of block.offsets.keys()) blocks.set(id,block);
  }
  const x = id => blocks.get(id).x + blocks.get(id).offsets.get(id);
  for (const {parents,children} of routes) {
    const [a,b] = parents;
    const source = blocks.get(a);
    if (!source) continue; // Sibling group without a recorded parent.
    const port = () => {
      if (!b) return source.offsets.get(a);
      const delta = Math.sign(x(b)-x(a));
      return (x(a)+x(b) + delta*(cards.get(a).width-cards.get(b).width)/2)/2 - source.x;
    };
    const fork = {source,parents,children,port,branches:[]};
    source.forks.push(fork);
    for (const id of children) {
      const block = blocks.get(id);
      const entry = {fork,block,id};
      block.entries.push(entry);
      fork.branches.push(entry);
    }
  }

  // Descendants of several families (including partners with their own
  // parents) get one independent position. Never duplicate their subtrees.
  for (const block of new Set(blocks.values())) {
    for (const fork of block.forks) {
      fork.branches = fork.branches.filter(entry => entry.block.entries.length === 1 &&
        fork.parents.every(id => blocks.get(id) === block));
      for (const entry of fork.branches) entry.block.owner = entry;
    }
    // Prefer the recorded family order for two unions sharing a partner.
    const [a,b] = block.forks;
    if (block.offsets.size === 3 && block.forks.length === 2 && a.parents.length === 2 &&
        b.parents.length === 2 && a.port() > b.port()) {
      for (const [id,dx] of block.offsets) block.offsets.set(id,-dx);
    }
  }
  function fit(row, desired) {
    const targets = new Map(row.map(b => [b,desired(b)+b.bias]));
    fitComparisonRow(row,targets,gap);
    for (const b of row) b.x -= b.bias;
  }
  for (const row of rows.slice().reverse()) {
    row.sort((a,b) => a.x-b.x);
    for (const block of row) measurePedigreeBlock(block,gap);
    fit(row, block => {
      if (!block.forks.length) return block.x;
      // Center the upstream part of a network over its shared children.
      return block.forks.reduce((sum,f) => {
        const points = f.children.map(x);
        return sum + (Math.min(...points)+Math.max(...points))/2 - f.port();
      },0)/block.forks.length;
    });
  }
  for (const row of rows) {
    const desired = b => b.owner ? b.owner.fork.source.x+b.owner.dx : b.x;
    row.sort((a,b) => desired(a)-desired(b));
    fit(row,desired);
  }
  return blocks;
}

// For an independent tree, pack the contours of sibling branches while
// keeping each parent exactly over its children. A wide label higher up
// can require more space between branches than their tips do.
function tightPedigree(rows, sizes, position, left, right, percent) {
  const [root] = rows[0];
  if (rows[0].length !== 1 || !rows.some(row => row.length > 1) ||
      rows.some(row => row.some(block => block.forks.length > 1 ||
        (block !== root && !block.owner) || block.forks.some(f => f.branches.length !== f.children.length)))) return;
  for (const row of rows.slice().reverse()) for (const block of row) {
    const profile = [];
    const fork = block.forks[0];
    if (fork) {
      const entries = [];
      for (const {block:child,id} of fork.branches) {
        child.tight = compactSeparation(profile,child.profile,8);
        mergeCompactProfile(profile,child.profile,child.tight);
        entries.push(child.tight+child.offsets.get(id));
        child.profile = null;
      }
      const shift = fork.port()-branchCenter(entries);
      for (const {block:child} of fork.branches) child.tight += shift;
      for (const span of profile) {
        span.left += shift;
        span.right += shift;
      }
    }
    const ids = [...block.offsets.keys()];
    profile.unshift({
      left:Math.min(...ids.map(id => block.offsets.get(id)-sizes.get(id).width/2)),
      right:Math.max(...ids.map(id => block.offsets.get(id)+sizes.get(id).width/2))
    });
    block.profile = profile;
  }
  const lo = Math.min(...root.profile.map(p => p.left));
  const hi = Math.max(...root.profile.map(p => p.right));
  // Interpolation preserves midpoint constraints at every slider step.
  const span = right-left, saved = span-(hi-lo);
  const t = (100-percent)/40 * (saved > 0.4*span ? 0.4*span/saved : 1);
  root.tight = 0;
  for (const row of rows) for (const block of row) {
    if (block.owner) block.tight += block.owner.fork.source.tight;
    for (const [id,dx] of block.offsets) {
      const point = position.get(id);
      point.x += t*(block.tight+dx-point.x);
    }
  }
  return [left+t*(lo-left),right+t*(hi-right)];
}

// Move whole columns together, including the invisible points that carry
// a descent through intervening rows. Scaling the SVG would also scale text.
function resizePedigreeColumns(rows, position, sizes, familyCards, left, right, percent) {
  const tight = percent < 100 && tightPedigree(rows,sizes,position,left,right,percent);
  if (tight) return tight;
  const columns = new Map();
  for (const row of rows) {
    const ids = row.flatMap(block => [...block.offsets.keys()]);
    ids.sort((a,b) => position.get(a).x-position.get(b).x);
    let previous;
    for (const id of ids) {
      const point = position.get(id), half = sizes.get(id).width/2;
      const key = Math.round(point.x*1000);
      if (!columns.has(key)) columns.set(key,{x:point.x-left,half,points:[],before:[]});
      const column = columns.get(key);
      column.half = Math.max(column.half,half);
      column.points.push(point);
      if (previous) {
        const family = familyCards?.get([previous.id,id].sort().join(','));
        // The family button sits between the symbols. Longer names below
        // them can use that same space, leaving room for the child line.
        const gap = !family ? 8 : family.gaps ? family.width+5
          : Math.max(12, family.width+5+pedigreeSize-previous.half-half);
        // A couple already routed below the row needs no extra label space.
        const distance = Math.min(previous.half+half+gap,column.x-previous.column.x);
        column.before.push({other:previous.column,distance});
      }
      previous = {id,half,column};
    }
  }
  const ordered = [...columns.values()].sort((a,b) => a.x-b.x);
  const span = right-left;
  if (percent < 100) {
    // Find each column's permissible range at the tightest setting. Gaps
    // in different rows may overlap, but neighbors in one row never do.
    let low = 0, width = span*0.6;
    for (const c of ordered) {
      low = Math.max(low,c.half);
      for (const {other,distance} of c.before) low = Math.max(low,other.low+distance);
      c.low = low;
      width = Math.max(width,low+c.half);
    }
    let high = width;
    for (let i = ordered.length-1; i >= 0; i--) {
      const c = ordered[i];
      high = c.high = Math.min(high,width-c.half,c.high ?? Infinity);
      for (const {other,distance} of c.before) other.high = Math.min(other.high ?? Infinity,high-distance);
    }
    // Interpolate between columns fixed by a full row. In particular, keep
    // the stem above two tightly packed siblings midway between them.
    const fixed = ordered.filter(c => c.high-c.low < 1e-6);
    fixed.push({x:span,low:width});
    let start = {x:0,low:0}, next = 0, previous = 0;
    for (const c of ordered) {
      if (c.x > fixed[next].x) start = fixed[next++];
      const end = fixed[next];
      const target = start.low+(end.low-start.low)*(c.x-start.x)/(end.x-start.x);
      let x = Math.max(c.low,previous,Math.min(c.high,target));
      for (const {other,distance} of c.before) x = Math.max(x,other.tight+distance);
      previous = c.tight = x;
    }
  }
  let min = Infinity, max = -Infinity;
  for (const c of ordered) {
    const x = percent < 100 ? c.x+(c.tight-c.x)*(100-percent)/40 : c.x*percent/100;
    for (const point of c.points) point.x = x;
    min = Math.min(min,x-c.half);
    max = Math.max(max,x+c.half);
  }
  return [min,max];
}

// The open end of a broken line can use spare space along the edge of
// the row. Let its one child descend vertically if the partner can move
// out without widening the tree or displacing any other family.
function alignPedigreeGaps(rows, routes, position, sizes, familyCards, partners, left, right) {
  for (const {parents,children,level} of routes) {
    if (parents.length !== 2 || children.length !== 1) continue;
    const gaps = familyCards?.get(parents.slice().sort().join(','))?.gaps;
    if (!gaps) continue;
    const id = parents.find(id => !gaps[id]);
    if (!id || partners.get(id)?.size !== 1) continue;
    const x = key => position.get(key).x;
    const side = Math.sign(x(id)-x(parents.find(p => p !== id)));
    const half = sizes.get(id).width/2;
    const target = x(children[0])+side*(half+22);
    if ((target-x(id))*side <= 0 || target-half < left || target+half > right) continue;
    const outer = side > 0 ? rows[level].at(-1) : rows[level][0];
    if (!outer.offsets.has(id) || outer.entries.some(e => e.id === id)) continue;
    if ([...outer.offsets.keys()].some(p => (x(p)-x(id))*side > 0)) continue;
    position.get(id).x = target;
  }
}

// Slide a column of single children together to remove a bend above it.
// Only an interior fork can give up its midpoint. A relay leading to
// aligned tips still counts as the end of the branch.
function straightenPedigreeStems(rows, position, sizes, familyCards, partners, left, right) {
  const x = id => position.get(id).x;
  const half = id => sizes.get(id).width/2;
  const neighbors = new Map();
  for (const row of rows) {
    const ids = row.flatMap(block => [...block.offsets.keys()]).sort((a,b) => x(a)-x(b));
    ids.forEach((id,i) => neighbors.set(id,[ids[i-1],ids[i+1]]));
  }
  for (const row of rows) for (const end of row) {
    if (end.offsets.size !== 1 || end.forks.length > 1 || end.owner?.fork.children.length !== 1) continue;
    const [fork] = end.forks;
    if (fork) {
      if (fork.children.length === 1 || fork.branches.length !== fork.children.length) continue;
      if (fork.branches.some(({block}) => block.through || !block.forks.length)) continue;
    }
    // Follow the column back to the first fixed parent or couple.
    let entry = end.owner;
    const run = [entry.id];
    while (entry.fork.source.offsets.size === 1 && entry.fork.source.forks.length === 1 &&
        entry.fork.source.owner?.fork.children.length === 1) {
      entry = entry.fork.source.owner;
      run.push(entry.id);
    }
    const {parents} = entry.fork;
    let [a,b] = parents;
    let low = x(a), high = low;
    if (b) {
      if (x(a) > x(b)) [a,b] = [b,a];
      if (!partners.get(a)?.has(b) || neighbors.get(a)[1] !== b) continue;
      const gaps = familyCards?.get(parents.slice().sort().join(','))?.gaps;
      low = x(a)+half(a)+partnerInset(gaps?.[a]);
      high = x(b)-half(b)-partnerInset(gaps?.[b]);
    }
    const center = x(run[0]);
    if (center >= low && center <= high && run.every(id => x(id) === center)) continue;
    if (fork) {
      // Stay in the middle half of the bar, clear of the outside drops.
      const points = fork.children.map(x);
      const lo = Math.min(...points), hi = Math.max(...points);
      low = Math.max(low,lo+(hi-lo)/4);
      high = Math.min(high,hi-(hi-lo)/4);
    }
    for (const id of run) {
      const [prev,next] = neighbors.get(id);
      low = Math.max(low,(prev ? x(prev)+half(prev)+8 : left)+half(id));
      high = Math.min(high,(next ? x(next)-half(next)-8 : right)-half(id));
    }
    if (low > high) continue;
    const target = Math.max(low,Math.min(high,center));
    for (const id of run) position.get(id).x = target;
  }
}

// The aligned layout reserves a column through every skipped row. Once we
// know the actual row heights, share that space among the real generations
// leading to each tip. Keep the horizontal packing and the tip row intact.
function distributePedigreeTips({blocks,years}, {routes,rails,bypasses,position,cards,bottom,top,trackY}) {
  const fixed = new Set();
  for (const {a,b} of rails) { fixed.add(a); fixed.add(b); }
  for (const {parent,child} of bypasses) { fixed.add(parent); fixed.add(child); }
  const incoming = new Map();
  for (const route of routes) {
    for (const child of route.children) incoming.set(child,route);
    if (route.parents.length > 1 && !route.couple) for (const id of route.parents) fixed.add(id);
  }
  const decade = id => Math.floor(years?.get(id)/10);
  // A tightly packed column can belong to a different family farther
  // down the tree. Include names, continuing stems and sibling bars
  // crossing the column between rows.
  const slots = [], household = new Map();
  for (const block of blocks) {
    const keys = [...block.offsets.keys()];
    for (const id of keys) household.set(id,block);
    block.box = {
      left:Math.min(...keys.map(id => position.get(id).x-cards.get(id).width/2)),
      right:Math.max(...keys.map(id => position.get(id).x+cards.get(id).width/2)),
      top:Math.min(...keys.map(top)), bottom:Math.max(...keys.map(bottom))
    };
    slots.push({block,...block.box});
  }
  for (const {parents,track} of routes) {
    const {left,right} = track;
    if (right > left) slots.push({block:household.get(parents[0]),left,right,top:trackY(track)});
  }
  const slotBuckets = new Map();
  for (const slot of slots) {
    const firstBucket = Math.floor(slot.left / 128), lastBucket = Math.floor(slot.right / 128);
    for (let b = firstBucket; b <= lastBucket; b++) {
      let bucket = slotBuckets.get(b);
      if (!bucket) slotBuckets.set(b, bucket = []);
      bucket.push(slot);
    }
  }
  let visitMark = 0;
  function obstructed(block) {
    const box = block.box;
    const mark = ++visitMark;
    const firstBucket = Math.floor((box.left - 4) / 128), lastBucket = Math.floor((box.right + 4) / 128);
    for (let b = firstBucket; b <= lastBucket; b++) {
      const bucket = slotBuckets.get(b);
      if (!bucket) continue;
      for (let i = 0; i < bucket.length; i++) {
        const slot = bucket[i];
        if (slot.mark === mark) continue;
        slot.mark = mark;
        if (slot.top <= box.top || slot.top >= box.bottom+block.room+4 ||
            slot.left >= box.right+4 || slot.right <= box.left-4) continue;
        let ancestor = slot.block;
        while (ancestor && ancestor !== block) ancestor = ancestor.owner?.fork.source;
        if (!ancestor) return true;
      }
    }
    return false;
  }
  // Work up from the tips. A shared stem can use only as much slack as
  // its longest continuation allows. Never shorten a detour around a card.
  for (let i=blocks.length-1; i>=0; i--) {
    const block = blocks[i];
    const id = block.owner?.id;
    block.room = block.depth = 0;
    block.endDecade = decade(id);
    if (!id || !block.forks.length || [...block.offsets.keys()].some(key => fixed.has(key))) continue;
    if (block.forks.some(f => f.children.length !== f.branches.length)) continue;
    const children = block.forks.flatMap(f => f.branches.map(branch => branch.block));
    if (block.through) {
      const route = incoming.get(id);
      if (children.some(c => c.through ? !c.room : c.forks.length)) continue;
      if (route.children.length === 1) {
        if (route.x !== route.targets[0]) continue;
      } else if (block.owner.fork.source.through) continue;
      const child = children[0];
      block.room = position.get(child.owner.id).y - position.get(id).y + child.room;
    } else {
      block.room = Math.min(...children.map(c => c.room));
      if (block.room && obstructed(block)) block.room = 0;
    }
    block.depth = Math.max(...children.map(c => c.depth + (c.through ? 0 : 1)));
    block.endDecade = Math.max(...children.map(c => c.endDecade));
  }

  // Leave the first children of a shared household level. Below that
  // row, split the remaining distance evenly at each step, unless the
  // birth decades of both ends and this child give a usable proportion.
  const shifts = new Map(), stems = new Set();
  for (const block of blocks) {
    if (!block.room) continue;
    const {id,fork} = block.owner;
    const parent = fork.source;
    const previous = shifts.get(fork.parents[0]) || 0;
    if (block.through) {
      // A continuing stem can start at the new parent or sibling bar.
      // Leaving a relay above that point would make the line double back.
      if (previous || stems.has(fork.parents[0])) {
        position.get(id).y = fork.children.length === 1 ? bottom(fork.parents[0])
          : trackY(incoming.get(id).track)+previous;
        stems.add(id);
      }
      continue;
    }
    if (!parent.room) continue;
    const start = decade(parent.owner.id), here = decade(id), end = block.endDecade;
    const fraction = start < here && here < end ? (here-start)/(end-start) : 1/(block.depth+1);
    const shift = previous + (block.room-previous)*fraction;
    for (const key of block.offsets.keys()) {
      const point = position.get(key);
      point.y += shift;
      point.rowEdge += shift;
      shifts.set(key,shift);
    }
  }
  for (const {parents,children,track} of routes) {
    if (stems.has(parents[0]) && !stems.has(children[0])) {
      const middle = (bottom(parents[0])+Math.min(...children.map(top)))/2;
      track.offset += middle-trackY(track);
      continue;
    }
    const shift = shifts.get(parents[0]) || 0;
    const drop = Math.min(...children.map(id => stems.has(id) ? shift : shifts.get(id) || 0));
    if (shift || drop) track.offset += (shift+drop)/2;
  }
}

function pedigreeLayout(panels, cards, partners, familyCards, options) {
  const padding = 18, gap = 22;
  const percent = options.treeWidth ?? 100;
  const position = new Map(), rank = new Map(), sizes = new Map(cards);
  const links = [], relays = [], aligned = [];
  let width = 0, max = 0;
  for (const {people,edges} of panels) {
    const initial = comparisonRanks(people,edges,partners);
    const families = comparisonFamilies(edges,cards,initial,true,options.parentGroups,partners);
    // Use the network's crossing-aware household order for reconnecting
    // families, then let each independent fork follow the file's child order.
    const plan = placeComparisonCards(edges,cards,initial,partners,families,padding,familyCards,true,options);
    const levels = [...people].filter(id => cards.has(id)).map(id => initial.get(id));
    const first = Math.min(...levels), last = Math.max(...levels);
    const rows = Array.from({length:last-first+1},()=>[]);
    const tips = new Set();
    if (options.alignTips) {
      const ancestors = new Set(edges.filter(([,,steps]) => steps).map(([a]) => a));
      for (const {ids} of partnerGroups(initial,edges,partners).groups) {
        if (![...ids].some(id => ancestors.has(id))) {
          for (const id of ids) tips.add(id);
        }
      }
    }
    const ordered = families.routes.find(f => cards.has(f.parents[0]) && f.children.length > 1);
    const mirror = ordered && plan.position.get(ordered.children[0]).x > plan.position.get(ordered.children.at(-1)).x;
    for (const block of new Set(plan.household.values())) {
      const id = block.offsets.keys().next().value;
      if (!cards.has(id)) continue;
      const level = (tips.has(id) ? last : initial.get(id))-first;
      rows[level].push(block);
      for (const [member,dx] of block.offsets) {
        const px = plan.position.get(member).x;
        position.set(member,{x:mirror ? plan.width-px : px});
        rank.set(member,level);
        if (mirror) block.offsets.set(member,-dx);
      }
      block.x = position.get(id).x-block.offsets.get(id);
    }
    const local = edges.filter(([,,steps]) => steps !== 1);
    // If only some siblings move down, keep a separate drop at each
    // original position. A shared stem would regroup them on one side.
    const extensions = [];
    for (const fork of families.routes) {
      if (!tips.size || fork.children.every(id => tips.has(id))) continue;
      fork.children = fork.children.map(id => {
        const level = initial.get(id)-first;
        if (level === rank.get(id)) return id;
        const point = position.get(id);
        const relay = branchRelay(point.x,level,rows,rank,sizes,relays);
        position.set(relay,point);
        sizes.get(relay).family = {parents:fork.parents,children:[id]};
        extensions.push({parents:[relay],children:[id]});
        return relay;
      });
    }
    // Pass through intervening rows when a branch is shorter or the same
    // household is reachable by paths with different generation counts.
    continueBranches([...families.routes,...extensions],rows,rank,sizes,position,local,relays);
    const {routes} = comparisonFamilies(local,sizes,rank,false,options.parentGroups);
    const blocks = placePedigreeRows(rows,routes,sizes,gap);
    let left = Infinity, right = -Infinity;
    for (const [id,block] of blocks) {
      const x = block.x + block.offsets.get(id), half = sizes.get(id).width/2;
      position.set(id,{x});
      left = Math.min(left,x-half);
      right = Math.max(right,x+half);
    }
    if (percent !== 100) {
      [left,right] = resizePedigreeColumns(rows,position,sizes,familyCards,left,right,percent);
    }
    [left,right] = centerFamilyRows(rows,routes,position,sizes,familyCards,left,right,options);
    alignPedigreeGaps(rows,routes,position,sizes,familyCards,partners,left,right);
    straightenPedigreeStems(rows,position,sizes,familyCards,partners,left,right);
    if ([...tips].some(id => initial.get(id) < last)) {
      for (const row of rows) for (const block of row) aligned.push(block);
    }
    if (width) width += 64*percent/100;
    for (const id of blocks.keys()) position.get(id).x += width+padding-left;
    width += right-left;
    max = Math.max(max,rows.length-1);
    for (const edge of local) links.push(edge);
  }
  const families = comparisonFamilies(links,sizes,rank,false,options.parentGroups);
  const tipSpacing = aligned.length ? {blocks:aligned,years:options.birthYears} : null;
  const drawing = routeComparisonLinks(links,sizes,position,rank,partners,
    {width:width+padding*2,padding,min:0,max,compact:true,pedigree:true,diagonal:options.diagonal,tipSpacing,
      ancestry:options.ancestry},families,familyCards);
  for (const id of relays) position.delete(id);
  return {...drawing,position,adjustable:position.size > 1};
}
