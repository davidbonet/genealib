// Index the event an image belongs to, never the names in its caption.
// eventIndex is local to the owner, including after a selection export.
function treeRecordIndex(tree) {
  const events = new Map(), candidates = new Map();
  if (!tree.archive?.events) return candidates;
  for (const event of tree.archive.events) {
    if (!events.has(event.owner)) events.set(event.owner,[]);
    events.get(event.owner).push(event);
  }
  function collect(record, familyIndex) {
    for (const item of record.media) {
      if (!item.id || !(item.mediaKey || item.url) || item.pdf || item.downloadOnly || item.story || item.role === 'story' || item.crop ||
          item.profileOnly || item.role === 'arms') continue;
      const event = item.branchLabel ? undefined : events.get(record.id)?.[item.eventIndex];
      let slot;
      if (item.branchLabel) slot = record.partners ? 'family' : 'child';
      else if (record.partners) {
        if (event?.tag === 'CENS' || (item.role === 'document' && (!event || event.tag === 'EVEN'))) slot = 'family';
      } else if (event?.tag === 'DEAT') slot = 'death';
      else if (['BIRT','CHR','BAPM','ADOP'].includes(event?.tag)) slot = 'child';
      if (slot) candidates.set(item.id,{slot,record,item,event,familyIndex});
    }
  }
  for (const person of tree.people) collect(person);
  tree.families.forEach(collect);
  return candidates;
}

// Choose one home per scan on this diagram. Other citations stay available
// in the biographies. Never attach a record to an ambiguous or disputed fork.
function visibleTreeRecords(candidates, graph, diagram, mode) {
  const parents = new Map(), byFile = new Map();
  for (const [parent,child,steps] of graph.edges) {
    if (steps !== 1) continue;
    if (!parents.has(child)) parents.set(child,new Set());
    parents.get(child).add(parent);
  }
  const {challenged,graph:kinship} = diagram;
  // Choose the caption before dropping duplicate scans. Direct links take
  // precedence over citations, then family and death records over child links.
  // On a child's branch, prefer the actual event to a supporting document.
  function preferRecord(candidate, previous) {
    if (!previous) return true;
    if (Boolean(candidate.item.cited) !== Boolean(previous.item.cited)) return !candidate.item.cited;
    if (previous.slot !== 'child') return false;
    return candidate.slot !== 'child' || (Boolean(candidate.event) && !previous.event);
  }
  for (const candidate of candidates.values()) {
    const {slot,record,event,item} = candidate;
    const id = record.id;
    if (slot === 'family') {
      if (graph.unions && !graph.unions.has(candidate.familyIndex)) continue;
      if (record.partners.length !== 2 || !record.children.some(child =>
        record.partners.every(parent => parents.get(child)?.has(parent) && !challenged.get(child)?.has(parent)))) continue;
    } else {
      if (!graph.people.has(id)) continue;
      if (slot === 'child') {
        const visible = Array.from(parents.get(id) || []);
        if (!visible.length || visible.length > 2 || visible.some(p => challenged.get(id)?.has(p))) continue;
        const groups = diagram.parentGroups.get(id) || [];
        if (!groups.some(group => visible.every(p => group.includes(p)))) continue;
        if (event?.tag === 'ADOP') {
          if (visible.some(p => kinship.familyParents.get(id)?.get(p) !== 'adoptive' ||
            (event.adopters && !event.adopters.includes(p)))) continue;
        } else if (visible.some(p => !kinship.birthParents.get(id)?.includes(p))) continue;
      }
    }
    const fileKey = item.mediaKey || item.url;
    if (preferRecord(candidate,byFile.get(fileKey))) byFile.set(fileKey,candidate);
  }
  const result = {child:new Map(),family:new Map(),death:new Map(),placed:new Set(),mode};
  // A scan first encountered on a child may have been reassigned to the
  // couple. Use the winning owner's document order for the gallery cover.
  for (const candidate of candidates.values()) {
    const {slot,record,item,event} = candidate;
    if (byFile.get(item.mediaKey || item.url) !== candidate) continue;
    const key = slot === 'family' ? record.partners.slice().sort().join(',') : record.id;
    const groups = result[slot];
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push({item,event});
    result.placed.add(item);
  }
  // Keep a child's own register ahead of later supporting documents.
  for (const entries of result.child.values()) {
    entries.sort((a,b) => Number(!!a.item.branchLabel) - Number(!!b.item.branchLabel));
  }
  return result;
}

// Measure before routing, so even long translations have their own space.
function treeRecordMarker(entries, mode, context, death = false) {
  const {item,event} = entries[0];
  const dated = item.branchLabel?.match(/^(.+?)\s+(\d{4})$/);
  const label = dated?.[1] || item.branchLabel ||
    (event && event.tag !== 'EVEN' ? ui(eventNames[event.tag]) : ui('Family record'));
  const count = entries.length > 1 ? '+' + (entries.length-1) : '';
  const year = dated?.[2] || (event?.rawDate && dateParts(event.rawDate)[0]);
  const caption = [label,year].filter(Boolean).join(' ');
  const ids = entries.map(({item}) => item.id).join(' ');
  const title = [caption,item.title,count].filter(Boolean).join(' – ');
  const preview = !death && mode === 'thumbnails';
  const h = death ? 18 : preview ? 50 : 30;
  const icon = preview ? 34 : 14;
  const text = death ? count : [label,count].filter(Boolean).join(' ');
  const yearText = preview && year ? String(year) : '';
  context.font = '12px Inter, sans-serif';
  const textWidth = Math.max(context.measureText(text).width, yearText ? context.measureText(yearText).width : 0);
  const w = icon + (death ? 6 : 16) + (textWidth ? 6 + Math.ceil(textWidth) : 0);
  const node = treeSvgElement('g',{class:'record-link',role:'button',tabindex:0,
    'aria-haspopup':'dialog','aria-label':title,'data-photo':item.id,'data-records':ids,
    'data-caption':[caption,...(event?.refs || [])].join(' – ')});
  node.append(treeSvgElement('title',{},title),
    treeSvgElement('rect',{class:'record-box',x:-w/2,y:0,width:w,height:h,rx:death ? 4 : 7}));
  const left = -w/2+(death ? 3 : 8);
  if (preview) {
    node.append(treeSvgElement('image',{href:item.preview || item.url,x:left,y:4,width:icon,height:h-8}));
  } else {
    const symbol = treeSvgElement('g',{transform:'translate('+left+' '+(h/2-8)+')'});
    symbol.append(treeSvgElement('path',{class:'record-icon',d:'M2 1H8L12 5V15H2Z M8 1V5H12 M4 8H10 M4 11H9'}));
    node.append(symbol);
  }
  const x = left+icon+6;
  if (text) node.append(treeSvgElement('text',{class:'record-label',x,y:h/2+(yearText ? -4 : 4)},text));
  if (yearText) node.append(treeSvgElement('text',{class:'record-year',x,y:h/2+12},yearText));
  return {node,width:w,height:h};
}
