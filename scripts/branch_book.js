// A page grows outwards from a shared card. Consume each edge once,
// retaining both endpoints at page boundaries. Synthetic sibling hubs
// participate in layout but never become headings or index entries.
function planBranchPages(graph, anchor, real, paper) {
  const {people,edges}=graph, limit=paper==='a3' ? 24 : 15;
  const rows=paper==='a3' ? 7 : 5, across=paper==='a3' ? 7 : 5;
  const incident=new Map(Array.from(people,id=>[id,[]]));
  for (const edge of edges) {
    incident.get(edge[0]).push(edge);
    incident.get(edge[1]).push(edge);
  }
  const pages=[], used=new Set(), seen=new Set();
  const root=people.has(anchor) ? anchor : [...people].find(id=>real.has(id));
  // Take the closest ancestors and descendants first. A partner edge
  // alone must not turn a collateral line into a direct ancestor.
  function overview(direct) {
    const levels=new Map([[root,0]]), counts=new Map([[0,1]]);
    let low=0,high=0;
    for (const [id,level] of levels) {
      if (levels.size>=limit) break;
      for (const [a,b,n] of incident.get(id)) {
        const other=id===a ? b : a, shift=id===a ? n : -n;
        if (levels.has(other) || (direct && (!n || level*shift<0))) continue;
        const next=level+shift;
        if (!direct && Math.abs(next)>1) continue;
        if (Math.max(high,next)-Math.min(low,next)>=rows || counts.get(next)>=across) continue;
        levels.set(other,next);
        counts.set(next,(counts.get(next)||0)+1);
        low=Math.min(low,next);
        high=Math.max(high,next);
        if (levels.size>=limit) break;
      }
    }
    const links=edges.filter(([a,b])=>levels.has(a) && levels.has(b));
    if (pages.length && links.every(e=>used.has(e))) return;
    if (!links.length && people.size>1) return;
    const ids=new Set(levels.keys());
    pages.push({ids,links,root,title:direct ? 'Direct line' : 'Close family'});
    for (const edge of links) used.add(edge);
    for (const id of ids) seen.add(id);
  }
  if (!root) return [];
  overview(true);
  overview(false);

  // Maintain one cursor per person. Even a family with thousands of
  // children can continue on another sheet without rescanning its prefix.
  const cursors=new Map(), pending=new Set(), towards=new Map();
  // Visit relatives in distance order and remember a breadcrumb to the
  // reference. Disconnected trees get independent starting points.
  for (const origin of [root,...people]) {
    if (pending.has(origin)) continue;
    const queue=[origin];
    pending.add(origin);
    for (const id of queue) {
      for (const [a,b,n] of incident.get(id)) {
        const next=id===a ? b : a;
        if (pending.has(next)) continue;
        pending.add(next);
        queue.push(next);
        towards.set(next,[id,id===a ? -n : n]);
      }
    }
  }
  for (const start of pending) {
    const list=incident.get(start);
    if (!list.length && !seen.has(start) && real.has(start)) pages.push({ids:new Set([start]),links:[],root:start});
    while ((cursors.get(start)||0)<list.length) {
      const ids=new Set([start]), links=[], levels=new Map([[start,0]]), counts=new Map([[0,1]]);
      let low=0,high=0;
      for (const id of ids) {
        const entries=incident.get(id), level=levels.get(id);
        let cursor=cursors.get(id)||0;
        while (cursor<entries.length) {
          const edge=entries[cursor], [a,b,n]=edge;
          if (used.has(edge)) {cursor++;continue;}
          const other=a===id ? b : a, next=level+(id===a ? n : -n);
          if (!ids.has(other)) {
            if (ids.size>=limit || counts.get(next)>=across || Math.max(high,next)-Math.min(low,next)>=rows) break;
            ids.add(other);
            levels.set(other,next);
            counts.set(next,(counts.get(next)||0)+1);
            low=Math.min(low,next);
            high=Math.max(high,next);
          }
          links.push(edge);
          used.add(edge);
          cursor++;
        }
        cursors.set(id,cursor);
      }
      if (!links.length) break;
      // Repeat the short connecting path where it fits. This keeps a
      // small side family in context without shrinking an entire dynasty.
      let at=start;
      while (towards.has(at) && ids.size<limit) {
        const [next,delta]=towards.get(at), level=levels.get(at)+delta;
        if (!ids.has(next)) {
          if (counts.get(level)>=across || Math.max(high,level)-Math.min(low,level)>=rows) break;
          ids.add(next);
          levels.set(next,level);
          counts.set(level,(counts.get(level)||0)+1);
          low=Math.min(low,level);
          high=Math.max(high,level);
        }
        at=next;
      }
      pages.push({ids,links,root:[...ids].find(id=>real.has(id))});
    }
  }
  // Restore unions and shared stems already seen on a previous sheet.
  // Enumerate pairs only within the bounded page, never the whole graph.
  const outgoing=new Map();
  for (const edge of edges) {
    const [a,b]=edge;
    if (!outgoing.has(a)) outgoing.set(a,new Map());
    outgoing.get(a).set(b,edge);
  }
  const firstPage=new Map();
  for (const [index,page] of pages.entries()) {
    page.links=[];
    for (const a of page.ids) {
      if (real.has(a) && firstPage.has(a) && page.from===undefined) page.from=firstPage.get(a);
      if (!firstPage.has(a)) firstPage.set(a,index);
      const targets=outgoing.get(a);
      if (targets) for (const b of page.ids) if (targets.has(b)) page.links.push(targets.get(b));
    }
  }
  return pages.filter(page=>page.root);
}

async function printBranchBook(print) {
  const {paper,graph,reference,cards,dates,name,images,partners,progress}=print;
  const pages=planBranchPages(graph,reference,cards,paper);
  if (!pages.length) throw new Error('No people to export.');
  const pdf=await treePdfDocument(paper,'landscape',images);
  const {width:w,height:h}=printPageSize(paper,'landscape');
  const pad=28, line=24, perIndex=Math.floor((h-122)/line), indexCount=Math.ceil(pages.length/perIndex);
  const ink='#193c30',green='#256548',muted='#4c665b';
  const anchor=cards.has(reference) ? reference : pages[0].root;
  const titles=pages.map(page=>page.title ? ui(page.title)+' – '+name(page.root) :
    [...page.ids].filter(id=>cards.has(id)).slice(0,2).map(name).join('  /  '));
  function link(text,left,y,destination) {
    pdfText(pdf,'tree-sans',11,green).text(text,left,y);
    pdf.link(left,y-13,pdf.getTextWidth(text)+4,19,{pageNumber:destination});
  }
  function header(title,index) {
    if (index) pdf.addPage();
    pdfText(pdf,'tree-sans',10,muted);
    fitPdfLine(pdf,ui('Family tree')+'   /   '+name(anchor),pad,27,w-170,10);
    pdf.text((index+1)+' / '+(pages.length+indexCount),w-pad,27,{align:'right'});
    pdfText(pdf,'tree-serif',21,ink);
    fitPdfLine(pdf,title,pad,57,w-2*pad,21);
  }
  const indexPage=i=>pages.length+1+Math.floor(i/perIndex);
  // Reuse measured, short cards across pages. Keep one portrait and
  // years, never hidden events or addresses from a person's biography.
  const sources=new Map(), makeCard=cardFactory(new Set(),'',{portraits:true,arms:false,maxPhotos:1});
  function source(id) {
    if (!sources.has(id)) {
      const {BIRT,DEAT}=dates[id] || {};
      const basic=[BIRT && '✳ '+BIRT,DEAT && '† '+DEAT].filter(Boolean);
      const photo=cards.get(id).querySelector('image:not([data-arms])');
      const url=photo?.getAttribute('href');
      const media=images?.has(url) ? [{id:photo.dataset.photo,url}] : [];
      sources.set(id,makeCard({id,name:name(id),basic,media,notes:[]},'basic',true).node);
    }
    return sources.get(id);
  }
  await loadTreePdfFonts();
  for (const [i,page] of pages.entries()) {
    header(titles[i],i);
    const locals=new Map();
    for (const id of page.ids) if (cards.has(id)) locals.set(id,source(id));
    const sub={people:page.ids,edges:page.links,common:new Set()};
    const diagram=renderComparison(sub,null,null,locals,null,titles[i],partners,null,
      {compact:false,rounded:true,junctionDots:true,partnerWeight:2,spacing:.5,
        parentGroups:print.parentGroups,challenged:print.challenged,generations:true});
    const featured=page.ids.has(anchor) ? anchor : page.root;
    diagram.querySelector('#'+CSS.escape(featured))?.classList.add('kinship-reference');
    diagram.classList.add('white-background');
    highlightKinship(diagram,print.highlights);
    const {drawing,width,height}=treeExportDrawing(diagram,images,null,'tree-sans');
    const scale=Math.min((w-pad*2)/width,(h-120)/height,1.65);
    await drawTreePdf(pdf,drawing,'',{x:(w-width*scale)/2,y:70+(h-120-height*scale)/2,
      width:width*scale,height:height*scale});
    link(ui('Branch index'),pad,h-22,indexPage(i));
    if (page.from!==undefined) link(uiMessage('Continues from page {0}',page.from+1),w*.31,h-22,page.from+1);
    if (i) link('‹  '+ui('Previous'),w*.69,h-22,i);
    if (i+1<pages.length) link(ui('Next')+'  ›',w*.86,h-22,i+2);
    if (i%4===0 || i===pages.length-1) await progress(i+1,pages.length);
  }
  for (let i=0;i<indexCount;i++) {
    header(ui('Branch index'),pages.length+i);
    for (let j=0;j<perIndex;j++) {
      const n=i*perIndex+j;
      if (n>=pages.length) break;
      const y=91+line*j;
      pdfText(pdf,'tree-sans',12,green).text(String(n+1),pad,y);
      fitPdfLine(pdf,titles[n],pad+46,y,w-pad*2-48,12);
      pdf.link(pad,y-14,w-pad*2,line,{pageNumber:n+1});
    }
    if (i) link('‹  '+ui('Previous'),pad,h-22,pages.length+i);
    if (i+1<indexCount) link(ui('Next')+'  ›',w*.86,h-22,pages.length+i+2);
  }
  return pdf.output('blob');
}
