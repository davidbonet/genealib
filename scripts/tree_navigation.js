// The diagram can include synthetic sibling hubs, disconnected households,
// shared ancestors and cycles. Index it once, without enumerating paths.
function branchIndex(graph, anchor, real, protectedIds = [], challenged) {
  const adjacent = new Map(Array.from(graph.people,id=>[id,[]]));
  for (const [a,b] of graph.edges) {
    adjacent.get(a).push(b);
    adjacent.get(b).push(a);
  }
  const order = [], start = new Map(), low = new Map(), ranges = new Map();
  const keep = new Set(protectedIds);
  const prefix = [0], pins = [0];
  // Iterative articulation search. Each interval behind a cut belongs
  // exclusively to that card. Back edges protect relatives reached elsewhere.
  function visit(id, parent) {
    start.set(id,order.length);
    low.set(id,order.length);
    order.push(id);
    prefix.push(prefix.at(-1)+Number(real.has(id)));
    pins.push(pins.at(-1)+Number(keep.has(id)));
    return {id,parent,next:0};
  }
  for (const root of [anchor,...graph.people]) {
    if (!adjacent.has(root) || start.has(root)) continue;
    const stack = [visit(root)];
    while (stack.length) {
      const frame = stack.at(-1), {id,parent} = frame;
      const links = adjacent.get(id);
      if (frame.next < links.length) {
        const other = links[frame.next++];
        if (!start.has(other)) stack.push(visit(other,id));
        else if (other !== parent) low.set(id,Math.min(low.get(id),start.get(other)));
        continue;
      }
      stack.pop();
      if (parent === undefined) continue;
      low.set(parent,Math.min(low.get(parent),low.get(id)));
      const from = start.get(id), end = order.length;
      if (low.get(id)<start.get(parent) || pins[end]!==pins[from] || prefix[end]===prefix[from]) continue;
      if (!ranges.has(parent)) ranges.set(parent,{count:0,intervals:[]});
      const cut = ranges.get(parent);
      cut.count += prefix[end]-prefix[from];
      cut.intervals.push([from,end]);
    }
  }
  function fold(ids) {
    if (!ids.size) return graph;
    // Use a difference array so folding nested branches stays linear.
    const delta = new Int32Array(order.length+1);
    for (const id of ids) {
      for (const [from,end] of ranges.get(id)?.intervals || []) {
        delta[from]++;
        delta[end]--;
      }
    }
    let depth=0;
    const hidden = new Set(order.filter((id,i)=>(depth+=delta[i])>0));
    const people = new Set([...graph.people].filter(id=>!hidden.has(id)));
    const edges = graph.edges.filter(([a,b])=>people.has(a) && people.has(b));
    return {...graph,people,edges};
  }
  function route(from,to,visible) {
    if (!from || from===to || !visible.has(from) || !visible.has(to)) return [];
    const previous = new Map([[from,null]]), queue = [from];
    for (const id of queue) {
      if (id===to) break;
      for (const other of adjacent.get(id)) {
        if (challenged?.get(id)?.has(other) || challenged?.get(other)?.has(id)) continue;
        if (visible.has(other) && !previous.has(other)) {
          previous.set(other,id);
          queue.push(other);
        }
      }
    }
    const path = [];
    if (previous.has(to)) for (let id=to; id; id=previous.get(id)) path.push(id);
    return path.reverse();
  }
  return {ranges,fold,route};
}

// Follow just the chosen path through shared descent stems and unions.
function markReferencePath(drawing, path) {
  const members = new Set(path), neighbors = new Map();
  for (let i=0;i<path.length;i++) neighbors.set(path[i],new Set([path[i-1],path[i+1]].filter(Boolean)));
  for (const card of drawing.querySelectorAll('.person')) {
    if (members.has(card.dataset.person || card.id)) card.setAttribute('data-connected','');
  }
  const unions = new Set(), links = drawing.querySelectorAll('.link, .joint, .family');
  for (const node of links) {
    const data = treeConnections.get(node);
    if (!data) continue;
    const {parents,children,fork,joint} = data;
    const relevant = parents.filter(p=>neighbors.has(p));
    if (!relevant.length) continue;
    if (!children.length) {
      if (!relevant.some(p=>parents.some(q=>neighbors.get(p).has(q)))) continue;
    } else {
      const via = children.filter(c=>relevant.some(p=>neighbors.get(p).has(c)));
      if (!via.length) continue;
      if (parents.length===2) unions.add(parents.slice().sort().join(','));
      if (fork && joint!==undefined) {
        if (!via.some(c=>joint>=Math.min(fork.x,fork.ends.get(c))-2 &&
          joint<=Math.max(fork.x,fork.ends.get(c))+2)) continue;
      }
    }
    node.setAttribute('data-connected','');
  }
  for (const node of links) {
    const data = treeConnections.get(node);
    if (data && !data.children.length && unions.has(data.parents.slice().sort().join(','))) {
      node.setAttribute('data-connected','');
    }
  }
  drawing.classList.add('tracing','reference-path');
}

function addGenerationLabels(drawing,panel,positions,reference,inverted) {
  const levels = [...new Set(Array.from(positions.values(),p=>p.y))].sort((a,b)=>inverted ? b-a : a-b);
  const origin = levels.indexOf(positions.get(reference)?.y);
  const labels = ['Great-grandparents','Grandparents','Parents','Reference generation','Children','Grandchildren','Great-grandchildren'];
  const captions = levels.map((y,i)=>{
    const offset = i-origin;
    const term = origin<0 ? uiMessage('Generation {0}',i+1)
      : Math.abs(offset)<=3 ? ui(labels[offset+3]) : uiMessage('Generation {0}',(offset>0?'+':'')+offset);
    return {y,term};
  });
  const pen = document.createElement('canvas').getContext('2d');
  pen.font = '600 14px sans-serif';
  const gutter = Math.ceil(Math.max(...captions.map(({term})=>pen.measureText(term).width)))+36;
  const width = +drawing.getAttribute('width')+gutter;
  drawing.setAttribute('width',width);
  drawing.setAttribute('viewBox','0 0 '+width+' '+drawing.getAttribute('height'));
  panel.setAttribute('transform','translate('+gutter+' 0)');
  for (const {term,y} of captions) panel.append(treeSvgElement('text',
    {class:'generation-caption',x:16-gutter,y:y+5},term));
}

// The overview is painted only when geometry changes. Panning just moves
// its viewport indicator, regardless of how many cards the tree contains.
function treeOverview(viewport, control) {
  const box=document.getElementById('tree-overview'), canvas=box.querySelector('canvas');
  const frame=box.querySelector('span'), pen=canvas.getContext('2d');
  let drawing, dirty=true, pending=0, projected;
  function update() {
    pending=0;
    const w=viewport.clientWidth,h=viewport.clientHeight;
    box.hidden=!drawing || !control.checked || !w || !h ||
      (viewport.scrollWidth<=w+2 && viewport.scrollHeight<=h+2);
    if (box.hidden) return;
    const view=drawing.viewBox.baseVal;
    const bounds=drawing.getBoundingClientRect(), port=viewport.getBoundingClientRect();
    if (dirty) {
      dirty=false;
      pen.clearRect(0,0,canvas.width,canvas.height);
      pen.fillStyle='#427259';
      const sx=(canvas.width-14)/view.width, sy=(canvas.height-14)/view.height;
      if (drawing.classList.contains('fan-chart')) {
        const colors = ['#6a99c4','#5da077','#c8943e','#bd708c'];
        for (const card of drawing.querySelectorAll('.fan-cell')) {
          const cx = Number(card.dataset.cx), cy = Number(card.dataset.cy);
          const branch = Number(card.dataset.branch);
          pen.fillStyle = drawing.classList.contains('monochrome') ? '#555'
            : Number.isInteger(branch) && colors[branch] ? colors[branch] : '#365d49';
          const r = Math.max(2, Math.min(7, (Number(card.dataset.fanWidth) || 18) * sx * 0.25));
          pen.fillRect(7 + cx * sx - r / 2, 7 + cy * sy - r / 2, r, r);
        }
      } else {
        for (const card of drawing.querySelectorAll('.person')) {
          const p=card.transform.baseVal.getItem(0).matrix, panel=card.parentNode.transform.baseVal.getItem(0).matrix;
          const rect=card.querySelector('rect');
          const cw=Math.max(3,(+rect?.getAttribute('width')||18)*sx);
          const ch=Math.max(3,(+rect?.getAttribute('height')||18)*sy);
          pen.fillRect(7+(panel.e+p.e)*sx-cw/2,7+(panel.f+p.f)*sy-ch/2,cw,ch);
        }
      }
    }
    const b=canvas.getBoundingClientRect(), scale=b.width/canvas.width;
    const left=b.left+7*scale,top=b.top+7*scale;
    const x=(b.width-14*scale)/bounds.width, y=(b.height-14*scale)/bounds.height;
    projected={left,top,x,y,dx:bounds.left-port.left+viewport.scrollLeft,dy:bounds.top-port.top+viewport.scrollTop};
    const origin=box.getBoundingClientRect();
    Object.assign(frame.style,{
      left:left-origin.left+Math.max(0,port.left-bounds.left)*x+'px',
      top:top-origin.top+Math.max(0,port.top-bounds.top)*y+'px',
      width:Math.max(4,Math.min(w,bounds.width)*x)+'px',height:Math.max(4,Math.min(h,bounds.height)*y)+'px'
    });
  }
  function schedule() {if (!pending) pending=requestAnimationFrame(update);}
  function center(event) {
    if (!projected) return;
    const {left,top,x,y,dx,dy}=projected;
    viewport.scrollTo((event.clientX-left)/x+dx-viewport.clientWidth/2,
      (event.clientY-top)/y+dy-viewport.clientHeight/2);
  }
  canvas.onpointerdown=event=>{canvas.setPointerCapture(event.pointerId);update();center(event);};
  canvas.onpointermove=event=>{if (canvas.hasPointerCapture(event.pointerId)) center(event);};
  viewport.addEventListener('scroll',schedule,{passive:true});
  new ResizeObserver(schedule).observe(viewport);
  return {schedule,redraw(svg) {drawing=svg;dirty=true;schedule();}};
}

// Zoom uses the existing measured boxes. A change of scale never causes
// another graph layout or moves the selected person away from the pointer.
function applyZoomDetail(drawing, zoom, enabled) {
  const level=!enabled || zoom>=.92 ? '' : zoom<.26 ? 'zoom-names' : zoom<.53 ? 'zoom-dates' : 'zoom-basic';
  if ((drawing.dataset.zoomDetail || '')===level) return;
  if (drawing.dataset.zoomDetail) drawing.classList.remove(drawing.dataset.zoomDetail);
  if (level) drawing.classList.add(level);
  drawing.dataset.zoomDetail=level;
}

function addZoomSummaries(drawing,years) {
  for (const card of drawing.querySelectorAll('.person:not(.pedigree)')) {
    const rect=card.querySelector('rect');
    if (!rect) continue;
    const names=[...card.querySelectorAll('text.name')];
    const {BIRT,DEAT}=years?.[card.id] || {};
    const span=[BIRT && '✳ '+BIRT,DEAT && '† '+DEAT].filter(Boolean).join('   ');
    const height=+rect.getAttribute('height'), width=+rect.getAttribute('width');
    const summary=treeSvgElement('g',{class:'zoom-summary'});
    const step=Math.min(23,(height-4)/(names.length+Number(Boolean(span))));
    let y=step*(.82-(names.length+Number(Boolean(span)))/2);
    for (const name of names) {
      const line=name.cloneNode(true);
      line.setAttribute('y',y);
      summary.append(line);
      y+=step;
    }
    if (span) {
      const size=Math.min(12,step*.7,(width-8)/(span.length*.63));
      const date=treeSvgElement('text',{class:'zoom-years',y,'text-anchor':'middle','font-size':size,fill:'#364c3e'},span);
      summary.append(date);
      const first=card.querySelector('.card-content .fact');
      if (first) card.querySelector('.card-content').append(treeSvgElement('text',
        {class:'zoom-basic-years',y:first.getAttribute('y'),'text-anchor':'middle','font-size':size,fill:'#364c3e'},span));
    }
    card.append(summary);
  }
}

// Never copy hidden zoom summaries into a full-detail or unrelated export.
function exportZoomDetail(drawing,level) {
  for (const node of drawing.querySelectorAll(level==='zoom-basic'
    ? '.zoom-summary,.family,.ancestor-group:not(.child-record),.record-link,.card-content .fact,.card-info'
    : level ? '.card-content,.family,.ancestor-group:not(.child-record),.record-link' : '.zoom-summary,.zoom-basic-years')) node.remove();
  if (level==='zoom-names') drawing.querySelectorAll('.zoom-years').forEach(n=>n.remove());
  drawing.querySelectorAll('.zoom-summary,.zoom-years,.zoom-basic-years').forEach(n=>n.removeAttribute('class'));
}
