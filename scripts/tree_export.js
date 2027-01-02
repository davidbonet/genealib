function canAppendProfiles(content, view) {
  return (content === 'tree' || content === 'shown') && view === 'detailed';
}

function treeExportOptions(format, content, view, append = false) {
  const inCards = content === 'profiles';
  return {
    inCards,
    portraitMode: content === 'portraits' || content === 'shown' || inCards,
    appendix: append && ['PDF','SVG','PNG'].includes(format) && canAppendProfiles(content, view)
  };
}

function treeExportFilename({people, scope, through, degree, partners, recent, excludeInLaws, view, edition, monochrome, content, appendix}, format) {
  const nameLimit = 120 / Math.max(1, people.length + (through ? 1 : 0));
  function shortName({dataset, value}) {
    const slug = dataset.name.toLowerCase().normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+/, '')
      .slice(0, nameLimit)
      .replace(/-+$/, '');
    return slug || value;
  }
  const names = people.map(shortName);
  if (through) scope = 'via-' + shortName(through);
  const range = people.length ? [scope, degree, excludeInLaws && 'no-in-laws', recent && 'recent'].filter(Boolean).join('-')
    : recent ? 'recent' : 'full';
  const vectorPdf = format === 'pdf-vector';
  const contents = {shown: 'shown', portraits: 'portraits', profiles: 'profiles'};
  const parts = ['family-tree', names.join('_and_'), range, partners && 'partners', view, contents[content], appendix && 'notes', edition,
    monochrome && 'mono', vectorPdf && 'vector'];
  return parts.filter(Boolean).join('_') + '.' + (vectorPdf ? 'pdf' : format);
}

function downloadTree(file, filename) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(file);
  link.href = url;
  link.download = filename;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
}

// A family can be represented by a descent without a clickable partner line.
// For a selection, require the family relationship itself, not just two names
// that happen to be visible on separate paths.
function treeProfileFamilies(families, graph) {
  if (!graph) return families;
  const edges = new Set(graph.edges.map(edge => edge.join(',')));
  return families.filter(({partners, children, challenged}, index) => {
    const members = challenged ? children.concat(challenged) : children;
    if (!partners.length) {
      // These headings name every sibling. Don't expose an omitted child.
      return graph.people.has('siblings-' + index) && members.every(id => graph.people.has(id));
    }
    if (partners.length === 2) {
      if (graph.unions) return graph.unions.has(index);
      const [a,b] = partners;
      if (edges.has([a,b,0].join(',')) || edges.has([b,a,0].join(','))) return true;
    }
    return members.some(child => partners.every(parent => edges.has([parent,child,1].join(','))));
  });
}

// Resolve only the people and relationships in the exported drawing.
function selectedBiographies(drawing, model, graph) {
  const ids = new Set(Array.from(drawing.querySelectorAll('.person[id] .gallery-link'),
    link => link.hash.slice('#profile-'.length)));
  for (const family of treeProfileFamilies(model.families,graph)) ids.add(family.id);
  return Array.from(ids,id => model.biographies.get(id)).filter(profile => profile?.notes.length);
}

function treeProfiles(selected, includeImages) {
  const profiles = [];
  for (const profile of selected) {
    const blocks = [];
    for (const note of profile.notes) {
      const figures = [];
      if (includeImages) for (const item of note.media) {
        if (!item.url) continue;
        const url = item.pdf || item.downloadOnly || item.story || item.role === 'story' ? null : item.preview || item.url;
        const caption = [photoTitle(item),item.caption,!item.demo && item.refs.join(' – ')].filter(Boolean).join('\n');
        const jpeg = url === item.url && attachmentFiles.get(item)?.type === 'image/jpeg';
        figures.push({url,caption,jpeg});
      }
      if (note.attachment && !figures.length) continue;
      blocks.push({text:note.text,references:note.refs.join(' – '),figures});
    }
    if (blocks.length) profiles.push({name:profile.title,blocks});
  }
  return namedPeopleFirst(profiles, profile => profile.name);
}

function treeImageData(image, url, demo, scan = false, jpeg = false) {
  // Preserve compressed originals when possible. Very large data URLs can
  // overflow svg2pdf's parser, especially after flattening a cropped photo.
  if (!demo && /^data:image\/(?:jpeg|png);base64,/i.test(url) && url.length <= 2 * 1024 * 1024) return url;
  const {naturalWidth: width, naturalHeight: height} = image;
  // Keep larger, readable JPEGs for local appendix pages. Re-encode them
  // without metadata and keep the alpha channel of transparent illustrations.
  const scale = scan ? 1 : Math.min(1, (jpeg ? 1440 : 768) / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  // Use small JPEGs for the opaque demo portraits. PDF has no native WebP encoding.
  if (demo) return canvas.toDataURL('image/jpeg', scan ? 0.92 : 0.85);
  return jpeg || url.startsWith('data:image/jpeg') ? canvas.toDataURL('image/jpeg', 0.87) : canvas.toDataURL('image/png');
}

async function prepareTreeImages(drawing, includeDescriptions, credits, documents, profiles = []) {
  const urls = new Set(Array.from(drawing.querySelectorAll('image'), image => image.getAttribute('href')));
  const arms = new Set(Array.from(drawing.querySelectorAll('image[data-arms]'), image => image.getAttribute('href')));
  if (includeDescriptions) {
    for (const image of drawing.querySelectorAll('.card-info img')) urls.add(image.getAttribute('src'));
  }
  const jpegs = new Set();
  for (const profile of profiles) for (const block of profile.blocks) {
    for (const figure of block.figures) {
      if (figure.url) urls.add(figure.url);
      if (figure.jpeg) jpegs.add(figure.url);
    }
  }
  const images = new Map();
  for (const url of urls) {
    if (!url) throw new Error('Missing tree image');
    const image = new Image();
    const scan = documents?.get(url);
    // The headless renderer can finish its virtual clock before a large
    // async decode resolves. Loading first lets drawImage decode on demand.
    await new Promise((resolve,reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error('Could not load tree image'));
      image.src = scan || url;
    });
    // Heraldry needs transparency around the shield in both PDF and SVG.
    const format = arms.has(url) ? 'PNG' : 'JPEG';
    const credit = credits?.get(url)?.replace(/WebP (thumbnail|document)$/, '$& to ' + format);
    const data = treeImageData(image, url, Boolean(credit) && !arms.has(url), Boolean(scan), jpegs.has(url));
    images.set(url, {data, credit, width: image.naturalWidth, height: image.naturalHeight});
  }
  return images;
}

// Include credits for just the exported portraits, even without a biography appendix.
function treeImageCredits(images) {
  const credits = new Set();
  for (const image of images?.values() || []) if (image.credit) credits.add(image.credit);
  return [...credits].join('\n');
}

const treeSvgNamespace = 'http://www.w3.org/2000/svg';

function treeSvgElement(name, attributes = {}, text) {
  const element = document.createElementNS(treeSvgNamespace, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  if (text !== undefined) element.textContent = text;
  return element;
}

const treeVectorAttributes = {
  g: ['class', 'transform', 'id', 'data-connector', 'data-kinship', 'aria-label', 'data-pedigree-width', 'data-label-height', 'data-branch', 'data-fan-width', 'data-occurrences'],
  path: ['class', 'd', 'fill', 'stroke-width'],
  line: ['class', 'x1', 'y1', 'x2', 'y2'],
  rect: ['class', 'x', 'y', 'width', 'height', 'rx', 'fill', 'transform'],
  circle: ['class', 'cx', 'cy', 'r'],
  text: ['class', 'x', 'y', 'text-anchor', 'font-size', 'font-weight', 'fill'],
  tspan: ['class', 'x', 'y', 'dx', 'dy'],
  image: ['x', 'y', 'width', 'height', 'preserveAspectRatio']
};

function copyTreeVectors(source, output, images) {
  for (const child of source.childNodes) {
    if (child.nodeType === Node.TEXT_NODE && ['text', 'tspan'].includes(output.localName)) {
      output.append(child.data);
    } else if (child.namespaceURI === treeSvgNamespace) {
      // Keep the visible terms centered, without the live tree's controls.
      if (child.matches('.family-hit, .kinship-hit, .kinship-more')) continue;
      if (child.localName === 'a' || child.classList.contains('kinship-button')) {
        copyTreeVectors(child, output, images);
      } else if (Object.hasOwn(treeVectorAttributes, child.localName)) {
        const isImage = child.localName === 'image';
        const picture = isImage && images?.get(child.getAttribute('href'));
        if (isImage && !picture) continue;
        const vector = treeSvgElement(child.localName);
        for (const name of treeVectorAttributes[child.localName]) {
          if (child.hasAttribute(name)) vector.setAttribute(name, child.getAttribute(name));
        }
        if (child.localName==='text' && child.style?.fontSize) vector.style.fontSize=child.style.fontSize;
        if (child.classList.contains('tree-dim')) vector.setAttribute('opacity','.24');
        if (picture) vector.setAttribute('href', picture.data);
        copyTreeVectors(child, vector, images);
        output.append(vector);
      }
    }
  }
}

function* treeTextLines(node, range) {
  const value = node.data;
  for (let start = 0; start < value.length;) {
    if (/\s/.test(value[start])) {
      start++;
      continue;
    }
    range.setStart(node, start);
    let low = start + 1, high = value.length;
    while (low < high) {
      const next = Math.ceil((low + high) / 2);
      range.setEnd(node, next);
      if (range.getClientRects().length > 1) high = next - 1;
      else low = next;
    }
    range.setEnd(node, low);
    const bounds = range.getBoundingClientRect();
    if (bounds.width) yield {text: value.slice(start, low).trimEnd().replace(/[ \t\n\r\f]+/g, ' '), bounds};
    start = low;
  }
}

function vectorizeDisclosures(drawing, layoutDisclosures, images, fontFamily) {
  const layout = layoutDisclosures(drawing);
  if (!layout) return;
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;inset:0 auto auto 0;visibility:hidden;pointer-events:none';
  drawing.style.cssText = 'max-width:none;width:' + drawing.viewBox.baseVal.width + 'px';
  host.append(drawing);
  document.body.append(host);
  const context = document.createElement('canvas').getContext('2d');
  const range = document.createRange();
  try {
    const replacements = [];
    for (const details of layout.disclosures) {
      // Measure the export copy without viewer controls. Keep the hidden summary
      // in place so the browser doesn't create a default disclosure heading.
      for (const action of details.querySelectorAll('.card-action')) action.hidden = true;
      for (const row of details.querySelectorAll('.illustrated-note.folded')) row.classList.remove('folded');
      for (const sources of details.querySelectorAll('.record-sources, .record-stories')) sources.open = true;
      details.open = true;
      if (fontFamily) details.style.fontFamily = fontFamily;
      for (const img of details.querySelectorAll('img[src]')) {
        const picture = images.get(img.getAttribute('src'));
        if (!picture) continue;
        img.width = picture.width;
        img.height = picture.height;
        const maxHeight = parseFloat(getComputedStyle(img).maxHeight);
        img.style.width = Math.min(picture.width, maxHeight * picture.width / picture.height) + 'px';
      }
    }
    layout.update();
    for (const details of layout.disclosures) {
      const body = details.parentElement;
      const {left, top} = body.getBoundingClientRect();
      const group = treeSvgElement('g', {class: 'export-description',
        transform: 'translate(' + body.x.baseVal.value + ' ' + body.y.baseVal.value + ')'});
      const walker = document.createTreeWalker(details, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (!node.data.trim()) continue;
        const style = getComputedStyle(node.parentElement);
        context.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
        const descent = context.measureText('Mg').fontBoundingBoxDescent ?? parseFloat(style.fontSize) * 0.2;
        for (const {text, bounds} of treeTextLines(node, range)) {
          group.append(treeSvgElement('text', {x: bounds.left - left, y: bounds.bottom - top - descent,
            'font-size': style.fontSize, 'font-weight': style.fontWeight, fill: style.color}, text));
        }
      }
      for (const img of details.querySelectorAll('img[src]')) {
        const url = img.getAttribute('src');
        if (!images.has(url)) continue;
        const bounds = img.getBoundingClientRect();
        group.append(treeSvgElement('image', {href: url, x: bounds.left - left, y: bounds.top - top,
          width: bounds.width, height: bounds.height}));
      }
      replacements.push([body, group]);
    }
    for (const [body, group] of replacements) body.replaceWith(group);
  } finally {
    host.remove();
    drawing.removeAttribute('style');
  }
}

function treePersonNames(drawing) {
  return Array.from(drawing.querySelectorAll('.person'), card => {
    const lines = Array.from(card.querySelectorAll('text.name'));
    const name = card.getAttribute('aria-label') || lines.map(line => line.textContent.trim()).join(' ');
    return {card, lines, name};
  }).filter(person => person.name);
}

function joinVectorNames(drawing, family = 'Georgia,serif') {
  const context = document.createElement('canvas').getContext('2d');
  for (const {card, lines: [first, ...rest], name} of treePersonNames(drawing)) {
    const fontSize = parseFloat(first.style?.fontSize) || 15;
    context.font = fontSize + 'px ' + family;
    if (!rest.length || card.classList.contains('compact')) continue;
    const available = Number(card.querySelector('rect').getAttribute('width')) - 12;
    const width = context.measureText(name).width;
    const y = (Number(first.getAttribute('y')) + Number((rest.at(-1) || first).getAttribute('y'))) / 2;
    first.setAttribute('y', y);
    first.style.fontSize = Math.min(fontSize, fontSize * available / width) + 'px';
    first.textContent = name;
    rest.forEach(line => line.remove());
  }
}

// Only split a compound when it cannot fit on a line by itself. Keep the
// punctuation on the preceding line and avoid a very short final fragment.
function splitTreeWord(word, fits) {
  const chunks = [];
  let line = [];
  for (const part of word.match(/[^-‐/]*[-‐/]|[^-‐/]+$/gu)) {
    let units = [part];
    if (!fits(part)) {
      units = Intl.Segmenter
        ? Array.from(new Intl.Segmenter().segment(part), item => item.segment)
        : part.match(/\P{M}\p{M}*|\p{M}+/gu);
      if (units.length > 1 && /[-‐/]$/u.test(part)) {
        const separator = units.pop();
        units[units.length-1] += separator;
      }
    }
    for (const unit of units) {
      if (line.length && !fits(line.join('') + unit)) {
        chunks.push(line);
        line = [];
      }
      line.push(unit);
    }
  }
  const previous = chunks.at(-1);
  while (previous?.length > 1) {
    const tail = previous.at(-1) + line.join('');
    if (tail.length >= previous.join('').length || !fits(tail)) break;
    line.unshift(previous.pop());
  }
  chunks.push(line);
  return chunks.map(chunk => chunk.join(''));
}

function wrapTreeSvgText(text, fits, keepParentheses = false) {
  const lines = [];
  for (const paragraph of text.split(/\r?\n/)) {
    let line = '';
    // Keep a parenthetical name on one line if the card has room for it.
    const words = keepParentheses
      ? (paragraph.match(/\([^()]+\)(?=\s|$)|\S+/g) || []).flatMap(part =>
          part.includes(' ') && !fits(part) ? part.split(/\s+/) : [part])
      : paragraph.trim().split(/\s+/);
    for (const word of words) {
      const next = line ? line + ' ' + word : word;
      if (fits(next)) {
        line = next;
        continue;
      }
      if (line) lines.push(line);
      line = '';
      if (fits(word)) {
        line = word;
        continue;
      }
      const pieces = splitTreeWord(word, fits);
      line = pieces.pop();
      for (const piece of pieces) lines.push(piece);
    }
    lines.push(line);
  }
  return lines;
}

// Allow a narrow card to grow for a whole word, but keep a bounded line
// length for very long names and repeated prefixes such as "great-".
function treeCardLines(text, context, limit, keepParentheses = false) {
  const measure = value => Math.ceil(context.measureText(value).width);
  if (limit < 160) {
    for (const word of text.split(/\s+/)) limit = Math.max(limit, Math.min(160, measure(word)));
  }
  return wrapTreeSvgText(text, line => measure(line) <= limit, keepParentheses)
    .map(line => ({text:line, width:measure(line)}));
}

function appendTreeSvgProfiles(drawing, width, top, profiles, columnWidth, images) {
  const gap = 34;
  const columns = Math.min(profiles.length, Math.max(1, Math.floor((width - 22) / (columnWidth + gap))));
  const left = (width - columns * columnWidth - (columns - 1) * gap) / 2;
  drawing.append(treeSvgElement('text', {x: left, y: top, 'font-size': 23, fill: '#24392c'}, ui('Profiles and notes')));
  const bottoms = Array(columns).fill(top + 40);
  const ruler = treeSvgElement('svg', {width: 1, height: 1, 'aria-hidden': 'true',
    style: 'position:fixed;visibility:hidden;pointer-events:none'});
  const measure = treeSvgElement('text', {'font-family': drawing.getAttribute('font-family')});
  ruler.append(measure);
  document.body.append(ruler);
  try {
    for (const profile of profiles) {
      const column = bottoms.indexOf(Math.min(...bottoms));
      const x = left + column * (columnWidth + gap);
      let y = bottoms[column];
      function paragraph(value, size, leading, color) {
        if (!value) return;
        measure.setAttribute('font-size', size);
        const lines = wrapTreeSvgText(value, line => {
          measure.textContent = line;
          return measure.getComputedTextLength() <= columnWidth - 12;
        });
        const text = treeSvgElement('text', {x, y, 'font-size': size, fill: color});
        for (const line of lines) {
          text.append(treeSvgElement('tspan', {x, y}, line), '\n');
          y += leading;
        }
        drawing.append(text);
      }
      paragraph(profile.name, 17, 23, '#24392c');
      for (const block of profile.blocks) {
        paragraph(block.text, 14, 20, '#253b32');
        paragraph(block.references, 12, 17, '#526659');
        for (const figure of block.figures || []) {
          const picture = images?.get(figure.url);
          if (picture) {
            const scale = Math.min(1,(columnWidth-12)/picture.width,515/picture.height);
            const width = picture.width*scale, height = picture.height*scale;
            drawing.append(treeSvgElement('image', {x:x+(columnWidth-12-width)/2,
              y, width, height, href:picture.data}));
            y += height + 17;
          }
          paragraph(figure.caption,12,17,'#526659');
          y += 8;
        }
        y += 8;
      }
      bottoms[column] = y + 22;
    }
  } finally {
    ruler.remove();
  }
  return Math.max(...bottoms);
}

// Export drawings can be detached from the document. Read the translations
// of the panel and person, including the card's own offset from its center.
function treeLeftmostCard(source) {
  if (source.classList.contains('fan-chart')) {
    return {rect: source.querySelector('.fan-cells'), left: source.viewBox.baseVal.x + 36};
  }
  let left = Infinity, rect = null;
  for (const card of source.querySelectorAll('.person')) {
    const box = card.querySelector('rect');
    if (!box) continue;
    const x = card.parentNode.transform.baseVal.getItem(0).matrix.e
      + card.transform.baseVal.getItem(0).matrix.e + box.x.baseVal.value;
    if (x < left) {
      left = x;
      rect = box;
    }
  }
  return {rect, left: rect ? left : source.viewBox.baseVal.x};
}

function treeExportLayout(source, legend, family = 'Inter,sans-serif', minWidth = 0) {
  const view = source.viewBox.baseVal;
  let width = Math.max(view.width, minWidth);
  const diagramX = (width - view.width) / 2 - view.x;
  if (!legend) return {width, height: view.height, diagramX, diagramY: -view.y};

  const context = document.createElement('canvas').getContext('2d');
  context.font = '13px ' + family;
  const measure = text => Math.ceil(context.measureText(text).width);
  const legendX = diagramX + treeLeftmostCard(source).left;
  const pad = 20, gap = 22, swatch = 24;
  const sizes = legend.samples.map(sample => swatch + measure(sample.text));
  // Widen a very narrow page to the right, keeping both left edges aligned.
  width = Math.max(width, legendX + (sizes.length ? Math.max(...sizes) : 0) + pad);
  const available = width - legendX - pad;
  const row = sizes.length ? sizes.reduce((sum, size) => sum + size, 0) + gap * (sizes.length - 1) : 0;
  const stacked = row > available;
  const note = legend.note ? wrapTreeSvgText(legend.note, line => measure(line) <= available) : [];
  const entries = [];
  let x = 0, y = 28;
  for (const [i, sample] of legend.samples.entries()) {
    entries.push({...sample, x: x + swatch, swatchX: x, y});
    if (stacked) y += 22;
    else x += sizes[i] + gap;
  }
  if (sizes.length && !stacked) y += 22;
  for (const line of note) {
    entries.push({text: line, x: 0, y});
    y += 18;
  }
  const inverted = source.hasAttribute('data-inverted');
  return {width, height: view.height + y, diagramX, diagramY: (inverted ? 0 : y) - view.y,
    legendX, legendY: inverted ? view.height : 0, entries};
}

function treeExportDrawing(source, images, legend, family, profiles = []) {
  const columnWidth = 600;
  const {width, height, diagramX, diagramY, legendX, legendY, entries} =
    treeExportLayout(source, legend, family, profiles.length ? columnWidth + 56 : 0);
  const drawing = treeSvgElement('svg', {role: 'img', 'font-family': family,
    viewBox: '0 0 ' + width + ' ' + height, width, height});
  drawing.classList.toggle('monochrome', source.classList.contains('monochrome'));
  drawing.classList.toggle('tree-font', source.classList.contains('tree-font'));
  const white = source.classList.contains('white-background');
  drawing.classList.toggle('white-background', white);
  const background = treeSvgElement('rect', {class: 'export-background', width, height, fill: white ? '#ffffff' : '#fffdf5'});
  drawing.append(background);
  if (entries) {
    const key = treeSvgElement('g', {class: 'export-kinship-legend',
      transform: 'translate(' + legendX + ' ' + legendY + ')'});
    for (const {text, color, swatchX, x, y, dashed} of entries) {
      if (dashed) key.append(treeSvgElement('line',{x1:swatchX,x2:swatchX+17,y1:y-5,y2:y-5,
        stroke:color,'stroke-width':3,'stroke-dasharray':'4 2.5'}));
      else if (color) key.append(treeSvgElement('rect', {x: swatchX, y: y - 7, width: 17, height: 5, rx: 2, fill: color}));
      key.append(treeSvgElement('text', {x, y, 'font-size': 13, fill: color ? '#24392c' : '#526659'}, text));
    }
    drawing.append(key);
  }
  const diagram = treeSvgElement('g', {transform: 'translate(' + diagramX + ' ' + diagramY + ')'});
  copyTreeVectors(source, diagram, images);
  drawing.append(diagram);
  if (profiles.length) {
    const totalHeight = appendTreeSvgProfiles(drawing, width, height + 45, profiles, columnWidth, images);
    drawing.setAttribute('viewBox', '0 0 ' + width + ' ' + totalHeight);
    drawing.setAttribute('height', totalHeight);
    background.setAttribute('height', totalHeight);
    return {drawing, background, width, height: totalHeight};
  }
  return {drawing, background, width, height};
}

function makeTreeSvg(source, title, profiles, images, legend) {
  const font = source.getAttribute('font-family');
  const {drawing} = treeExportDrawing(source, images, legend, font || 'Inter,sans-serif', profiles);
  joinVectorNames(drawing, font || undefined);
  drawing.setAttribute('lang', viewerLanguage);
  let css = document.getElementById('tree-styles').textContent;
  if (!font) {
    const notices = JSON.parse(document.getElementById('third-party-notices').textContent);
    css += '\n/* ' + notices['inter/Inter.LICENSE'] + ' */\n' + document.getElementById('inter-font').textContent;
  }
  const style = treeSvgElement('style', {}, css);
  drawing.prepend(treeSvgElement('title', {}, title), style);
  const credits = treeImageCredits(images);
  if (credits) drawing.append(treeSvgElement('metadata', {}, credits));
  return new Blob([new XMLSerializer().serializeToString(drawing)], {type: 'image/svg+xml;charset=utf-8'});
}
