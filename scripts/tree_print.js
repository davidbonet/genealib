// All measurements are in PDF points.
function printPageSize(paper,orientation) {
  const [w,h] = paper==='a3' ? [841.89,1190.55] : [595.28,841.89];
  return orientation==='landscape' ? {width:h,height:w} : {width:w,height:h};
}

function fitTreePage(view,paper) {
  const margin = 18;
  const orientation = view.width >= view.height ? 'landscape' : 'portrait';
  const {width,height} = printPageSize(paper,orientation);
  const scale = Math.min((width-2*margin)/view.width,(height-2*margin)/view.height);
  const w = view.width*scale, h = view.height*scale;
  return {orientation,scale,box:{x:(width-w)/2,y:(height-h)/2,width:w,height:h}};
}

function printFamilies(ids, families) {
  const selected = new Set(ids), unused = new Set(ids), groups = [];
  for (const [index,[partners,children]] of families.entries()) {
    const adults = partners.filter(id=>selected.has(id)), kids = children.filter(id=>selected.has(id));
    if (adults.length+kids.length<2) continue;
    groups.push({adults,kids,index,complete:adults.length===partners.length});
    for (const id of [...adults,...kids]) unused.delete(id);
  }
  for (const id of unused) groups.push({adults:[id],kids:[],complete:false});
  return groups;
}

function pdfText(pdf, family, size, color) {
  return pdf.setFont(family,'normal').setFontSize(size).setTextColor(color);
}

function writePhoto(pdf, image, x, y, width, height) {
  const ratio = Math.min(width/image.width,height/image.height);
  const w = image.width*ratio, h = image.height*ratio;
  pdf.addImage(image.data,x+(width-w)/2,y+(height-h)/2,w,h);
}

function fitPdfLine(pdf, text, x, y, width, size, align='left') {
  pdf.setFontSize(size);
  const measured = pdf.getTextWidth(text);
  if (measured>width) pdf.setFontSize(size*width/measured);
  pdf.text(text,x,y,{align});
}

async function printBranches(print) {
  const {paper,groups,name,dates,images,cards,families,progress,drawing} = print;
  // One file can be a portrait on one link and a shield on another.
  const shields = new Set(Array.from(drawing.querySelectorAll('.family image[data-arms]'), image => image.dataset.photo));
  const pdf = await treePdfDocument(paper,'landscape',images);
  const w=pdf.internal.pageSize.getWidth(), h=pdf.internal.pageSize.getHeight();
  const ink='#284338', green='#426b57';
  function card(id, x, y, width, height, adult) {
    const pictures = ['image:not([data-arms])','image[data-arms]'].map(selector =>
      images?.get(cards.get(id).querySelector(selector)?.getAttribute('href'))).filter(Boolean);
    const radius = Math.min(5,width/4,height/4);
    pdf.setDrawColor('#95ad9b').setFillColor(adult?'#eaf2eb':'#fffdf6').roundedRect(x,y,width,height,radius,radius,'FD');
    const pad = Math.min(9,width*.08,height*.12);
    const photoWidth = Math.min(height-2*pad,width*(pictures.length > 1 ? .17 : .27));
    pictures.forEach((picture,i) => writePhoto(pdf,picture,x+pad+i*photoWidth,y+pad,photoWidth,height-2*pad));
    const left = x+pad+(pictures.length ? photoWidth*pictures.length+pad : 0), available = width-(left-x)-pad;
    const size = Math.min(16, height*.23);
    const {BIRT,DEAT} = dates[id] || {};
    const lines = [BIRT && '✳ '+BIRT,DEAT && '† '+DEAT].filter(Boolean);
    const yName = y+height/2+size*.32-lines.length*size*.46;
    pdfText(pdf,'tree-serif',size,ink);
    fitPdfLine(pdf,name(id),left,yName,available,size);
    pdfText(pdf,'tree-sans',10,green);
    lines.forEach((line,i)=>fitPdfLine(pdf,line,left,yName+size*(1.1+i*.9),available,size*.7));
  }
  for (const [i,group] of groups.entries()) {
    if (i) pdf.addPage();
    const {index,complete} = group;
    const adults = namedPeopleFirst(group.adults, name);
    const kids = namedPeopleFirst(group.kids, name);
    const pad=35, gap=12, body=w-2*pad;
    pdfText(pdf,'tree-sans',10,green).text(ui('FAMILY TREE    /    GROUP ')+(i+1),pad,32);
    pdf.text((i+1)+' / '+groups.length,w-pad,32,{align:'right'});
    const label = families[index]?.contribution ||
      (adults.length === 2 ? 'Partners' : adults.length ? (kids.length?'Parent':'Person') : 'Siblings');
    pdfText(pdf,'tree-serif',21,ink).text(ui(label),pad,66);
    const shield = complete && families[index]?.media.find(item => shields.has(item.id));
    const arms = shield && images?.get(shield.preview || shield.url);
    if (arms) writePhoto(pdf,arms,w/2-32,14,64,64);
    let top = 84;
    if (adults.length) {
      const cw=(body-gap*(adults.length-1))/adults.length;
      adults.forEach((id,j)=>card(id,pad+j*(cw+gap),top,cw,98,true));
      top+=122;
      const marriage = complete && families[index]?.marriages?.join(' – ');
      if (marriage) {
        pdfText(pdf,'tree-sans',11,green);
        fitPdfLine(pdf,marriage,pad,top,body,11);
        top+=23;
      }
    }
    if (kids.length) {
      if (adults.length) {
        pdfText(pdf,'tree-serif',19,ink).text(ui('Children'),pad,top+15);
        top+=31;
      }
      const room=h-top-pad;
      const columns=Math.min(kids.length,Math.max(2,Math.ceil(Math.sqrt(kids.length*body/(room*4)))));
      const rows=Math.ceil(kids.length/columns);
      const gutter=Math.min(gap,room/(rows*5),body/(columns*5));
      const cw=(body-gutter*(columns-1))/columns, ch=Math.min(98,(room-gutter*(rows-1))/rows);
      kids.forEach((id,j)=>card(id,pad+j%columns*(cw+gutter),top+Math.floor(j/columns)*(ch+gutter),cw,ch,false));
    }
    if (i%12===0) await progress(i+1,groups.length);
  }
  return pdf.output('blob');
}

async function printBook(print) {
  const {paper,ids,archive,cards,name,images,progress,title}=print;
  const pdf = await treePdfDocument(paper,'portrait',images);
  const w=pdf.internal.pageSize.getWidth(), h=pdf.internal.pageSize.getHeight(), pad=47, body=w-pad*2;
  const ink='#273e32', green='#436855', muted='#53655f';
  let y, page=0, heading='';
  const index=[];
  function newPage() {
    if (page++) pdf.addPage();
    pdfText(pdf,'tree-sans',9,green);
    fitPdfLine(pdf,heading,pad,32,body-50,9);
    pdf.setDrawColor('#aac0b0').line(pad,42,w-pad,42);
    pdf.text(String(page),w-pad,h-24,{align:'right'});
    y=68;
  }
  function space(amount) { if (y+amount > h-46) newPage(); }
  function paragraph(text,size=11,color=ink,font='tree-sans',indent=0) {
    if (!text) return;
    pdfText(pdf,font,size,color);
    const lines=pdf.splitTextToSize(text,body-indent-3);
    const leading=size*1.46;
    space(leading*Math.min(lines.length,2));
    for (const line of lines) {
      space(leading);
      pdfText(pdf,font,size,color).text(line,pad+indent,y);
      y+=leading;
    }
    y+=5;
  }
  function photos(elements,inline) {
    for (const element of elements) {
      const url=element.getAttribute(inline?'src':'href');
      const photo=images.get(url);
      if (!photo) continue;
      const height=Math.min(inline?205:146,body*photo.height/photo.width);
      space(height+28);
      writePhoto(pdf,photo,pad,y,body,height);
      y+=height+13;
      const caption=element.closest('figure')?.querySelector('figcaption')?.innerText ||
        element.querySelector('title')?.textContent || element.getAttribute('alt');
      paragraph(caption,9,muted);
      const key=element.closest('[data-photo]')?.dataset.photo;
      const credit=print.photos?.get(key)?.refs.join(' – ');
      if (credit) paragraph(ui('Image credit – ')+credit,9,muted);
    }
  }
  const events=new Map(ids.map(id=>[id,[]]));
  for (const event of archive.events) {
    if (event.family && !event.ids.every(id=>events.has(id))) continue;
    for (const id of event.ids) events.get(id)?.push(event);
  }
  heading=ui('FAMILY TREE    /    BIOGRAPHIES');
  newPage();
  y=137;
  paragraph(ui('Book of biographies'),28,ink,'tree-serif');
  paragraph(title,14,green);
  paragraph(countLabel(ids.length, 'person')+' – '+ui('Private family tree'),10,muted);
  paragraph(ui('Alphabetical index at the end'),10,muted);
  for (const [i,id] of ids.entries()) {
    heading=ui('BIOGRAPHIES    /    ')+(i+1)+'    /    '+name(id);
    newPage();
    index.push({label:(i+1)+'. '+name(id),page});
    paragraph((i+1)+'. '+name(id),21,ink,'tree-serif');
    const card=cards.get(id);
    photos(card.querySelectorAll('image'),false);
    for (const event of events.get(id)) {
      const others=event.family?event.ids.filter(p=>p!==id).map(name):[];
      const label=event.lines.join(' – ')+(others.length?' – '+others.join(', '):'');
      if (event.tag!=='NAME' || event.refs.length || label!==name(id)) {
        space(event.refs.length?50:20);
        paragraph(label,11,ink);
        for (const ref of event.refs) paragraph(ui('Source – ')+ref,9,muted,'tree-sans',12);
      }
    }
    for (const note of card.querySelectorAll('.card-info p.description')) {
      if (note.querySelector('.gallery-link')) continue;
      // The book already prints each event and its sources above.
      if (note.classList.contains('event-fact')) {
        const row=note.closest('.illustrated-note');
        if (row) photos(row.querySelectorAll('img'),true);
        continue;
      }
      const copy=note.cloneNode(true);
      const refs=copy.querySelector('small');
      refs?.remove();
      paragraph(copy.textContent.trim());
      if (refs) paragraph(ui('Source – ')+refs.textContent.trim(),9,muted,'tree-sans',12);
      const illustration=note.closest('.illustrated-note');
      if (illustration) photos(illustration.querySelectorAll('img'),true);
    }
    if (i%5===0) await progress(i+1,ids.length);
  }
  heading=ui('ALPHABETICAL INDEX');
  newPage();
  paragraph(ui('Alphabetical index'),21,ink,'tree-serif');
  for (const entry of index) {
    space(20);
    pdfText(pdf,'tree-sans',10,green);
    fitPdfLine(pdf,entry.label,pad,y,body-55,10);
    pdf.setFontSize(10).text(String(entry.page),w-pad,y,{align:'right'});
    pdf.link(pad,y-12,body,18,{pageNumber:entry.page});
    y+=20;
  }
  return pdf.output('blob');
}

function makeFamilySheet(context,paper,years) {
  const {people,families,name,archive,title}=context;
  const ruler=document.createElement('canvas').getContext('2d');
  ruler.font='100px '+(context.font || 'tree-sans');
  ruler.fontKerning='none';
  const widths=new Map();
  const measure=text=>{
    if (!widths.has(text)) widths.set(text,ruler.measureText(text).width/100);
    return widths.get(text);
  };
  const groups=familySheetGroups(printFamilies(people,families),name,years ? archive : null,context.records);
  const plan=planFamilySheet(groups,paper,measure);
  const orientation=plan.orientation;
  const sheet=drawFamilySheet(plan,title,people.size,measure);
  if (context.font) sheet.setAttribute('font-family',context.font);
  return {sheet,orientation,size:plan.size};
}

function wirePrintPanel(snapshot, content, save) {
  const get=id=>document.getElementById(id);
  const dialog=get('print-panel'), layout=get('print-layout'), paper=get('print-paper');
  const go=get('print-go'), status=get('print-status'), bar=get('print-progress');
  const years=get('print-years'), choice=get('print-content'), hint=get('print-hint');
  const summary=get('print-size'), preview=get('print-preview'), warning=get('print-warning');
  const open=get('open-print');
  let context, sheet, orientation, revision=0;
  async function update() {
    const request=++revision;
    const book=layout.value==='book', atlas=layout.value==='branches', branches=layout.value==='families' || atlas, grouped=layout.value==='groups';
    get('print-years-label').hidden=!grouped || !context.privateEdition;
    const compact = (context.pedigree || context.fan) && layout.value==='diagram';
    get('print-content-label').hidden=grouped || book || compact || !context.privateEdition;
    choice.querySelector('[value="profiles"]').disabled=branches;
    if (branches && choice.value==='profiles') choice.value='portraits';
    const {view,people,families}=context;
    preview.hidden=!grouped;
    preview.replaceChildren();
    sheet=null;
    go.disabled=!context.enabled;
    status.hidden=warning.hidden=true;
    summary.textContent='';
    if (grouped) {
      hint.textContent=ui('Each family stays together. Follow the numbers to find relatives in other groups.');
      go.disabled=true;
      if (!context.enabled) return;
      try {
        await loadTreePdfFonts();
        if (request!==revision) return;
        const plan=makeFamilySheet(context,paper.value,years.checked);
        ({sheet,orientation}=plan);
        preview.append(sheet);
        const size=plan.size.toLocaleString(viewerLanguage,{maximumFractionDigits:1});
        summary.textContent=countLabel(1,'page')+', '+uiMessage('Names up to {0} pt',size);
        warning.hidden=plan.size>=7;
        go.disabled=false;
      } catch (error) {
        if (request!==revision) return;
        console.error(error);
        status.textContent=ui('Could not prepare the preview. Try another layout.');
        status.hidden=false;
      }
    } else if (book) {
      hint.textContent=ui('Alphabetical biographies with portraits, illustrations and citations, followed by an index.');
    } else if (atlas) {
      const pages=planBranchPages(context.graph,context.reference,context.people,paper.value);
      const perIndex=Math.floor((printPageSize(paper.value,'landscape').height-122)/24);
      summary.textContent=countLabel(pages.length+Math.ceil(pages.length/perIndex),'page');
      hint.textContent=ui('Follow linked branches with one portrait per person, years and a clickable index.');
    } else if (branches) {
      summary.textContent=countLabel(printFamilies(people,families).length, 'page');
      hint.textContent=ui('One sheet per visible family group or unlinked person.');
    } else {
      summary.textContent=countLabel(1,'page');
      hint.textContent=ui('The diagram fits on one sheet. Orientation is automatic.');
      warning.hidden=fitTreePage(view,paper.value).scale*15>=7;
    }
    warning.textContent=ui('Small print. Choose a larger paper size or select a branch.');
  }
  for (const control of [layout,paper,choice,years]) control.onchange=update;
  dialog.onclose=()=>{
    if (dialog.open) return;
    revision++;
    preview.replaceChildren();
    sheet=context=null;
  };
  open.onclick=()=>{
    context=snapshot();
    choice.replaceChildren(...Array.from(content.options, option => option.cloneNode(true)));
    choice.value=content.value;
    go.disabled=!context.enabled;
    status.hidden=true;
    get('print-scope').textContent=context.title+' ('+countLabel(context.people.size, 'person')+')';
    update();
    dialog.showModal();
  };
  go.onclick=async ()=>{
    status.hidden=true;
    bar.hidden=false;
    bar.removeAttribute('value');
    const controls=Array.from(dialog.querySelectorAll('button,select,input'));
    controls.forEach(button=>button.disabled=true);
    dialog.oncancel=e=>e.preventDefault();
    try {
      await save('PDF',go,status,{
        paper:paper.value, mode:layout.value, orientation, sheet, font:context.font,
        content:layout.value==='book'?'profiles':layout.value==='groups' || ((context.pedigree || context.fan) && layout.value==='diagram')?'tree':choice.value,
        async progress(done,total) {
          bar.max=total;
          bar.value=done;
          await new Promise(resolve=>setTimeout(resolve,0));
        }
      });
      if (status.hidden) dialog.close();
    } finally {
      controls.forEach(button=>button.disabled=false);
      dialog.oncancel=null;
      bar.hidden=true;
    }
  };
}
