let treePdfFonts;

function loadTreePdfFonts() {
  treePdfFonts ??= Promise.all(Object.entries(JSON.parse(document.getElementById('tree-pdf-fonts').textContent))
    .map(async ([family, encoded]) => {
      const data = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
      const font = await new FontFace(family, data).load();
      document.fonts.add(font);
      return {family, encoded};
    })).catch(error => {
    treePdfFonts = null;
    throw error;
  });
  return treePdfFonts;
}

// A browser can draw an installed font without exposing the font file to
// the offline viewer. Keep the diagram vector-based and paint only its
// labels at print resolution when the user chose a local typeface.
function paintTreePdfLabels(chart) {
  const canvas = document.createElement('canvas');
  const pen = canvas.getContext('2d');
  const scale = 4;
  const replacements = [];
  const labels = [];
  for (const text of chart.querySelectorAll('text')) {
    // Profile spans are positioned lines. Card spans are inline colors.
    const lines = text.firstElementChild?.hasAttribute('y') ? text.children : [text];
    const transform = text.getCTM();
    const ctmScale = Math.hypot(transform.a, transform.b) || 1;
    const angle = -Math.atan2(transform.b, transform.a) * 180 / Math.PI;
    const rasterScale = Math.max(1, Math.min(scale, Math.ceil(scale * ctmScale)));
    const images = [];
    for (const line of lines) {
      const value = line.textContent;
      if (!value.trim()) continue;
      const {fontWeight,fontSize,fontFamily,fill,textAnchor} = getComputedStyle(line);
      const font = fontWeight+' '+fontSize+' '+fontFamily;
      pen.font = font;
      const metrics = pen.measureText(value);
      const left = Math.ceil(metrics.actualBoundingBoxLeft)+1;
      const top = Math.ceil(metrics.actualBoundingBoxAscent)+1;
      const width = Math.max(1, left+Math.ceil(metrics.actualBoundingBoxRight)+1);
      const height = Math.max(1, top+Math.ceil(metrics.actualBoundingBoxDescent)+1);
      canvas.width = width*rasterScale;
      canvas.height = height*rasterScale;
      pen.scale(rasterScale,rasterScale);
      pen.font = font;
      pen.fillStyle = fill;
      if (line.children.length) {
        let prefix = '';
        for (const part of line.childNodes) {
          pen.fillStyle = part.nodeType === Node.TEXT_NODE ? fill : getComputedStyle(part).fill;
          pen.fillText(part.textContent,left + pen.measureText(prefix).width,top);
          prefix += part.textContent;
        }
      } else pen.fillText(value,left,top);
      const offset = textAnchor === 'middle' ? metrics.width/2 : textAnchor === 'end' ? metrics.width : 0;
      const x = Number(line.getAttribute('x')) - offset, y = Number(line.getAttribute('y'));
      images.push(treeSvgElement('image',{x:x-left, y:y-top, width,height,href:canvas.toDataURL()}));
      // Keep the baseline in chart coordinates before replacing the SVG text.
      const origin = new DOMPoint(x,y).matrixTransform(transform);
      labels.push({value, x:origin.x, y:origin.y, size:parseFloat(fontSize)*ctmScale, width:metrics.width*ctmScale, angle});
    }
    replacements.push([text,images]);
  }
  for (const [text,images] of replacements) text.replaceWith(...images);
  return labels;
}

function styleTreePdf(chart, font) {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-10000px;top:0;visibility:hidden;pointer-events:none';
  host.append(chart);
  document.body.append(host);
  try {
    for (const name of chart.querySelectorAll('.name')) name.style.fontFamily = font || 'tree-serif';
    joinVectorNames(chart, font || 'tree-serif');
    const labels = font ? paintTreePdfLabels(chart) : [];
    if (!font) fitTreePdfCardText(chart);
    // Capture the same colors and strokes the viewer uses, including
    // kinship highlights and monochrome, before handing off the SVG.
    const properties = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-dasharray', 'text-anchor', 'font-family', 'font-size'];
    const captured = [];
    for (const element of chart.querySelectorAll('path,line,rect,circle,text,tspan')) {
      const style = getComputedStyle(element);
      const pairs = [];
      for (const property of properties) {
        const value = style.getPropertyValue(property);
        if (value) pairs.push([property, value]);
      }
      if (pairs.length) captured.push([element, pairs]);
    }
    for (const [element, pairs] of captured) {
      for (const [property, value] of pairs) element.setAttribute(property, value);
    }
    return labels;
  } finally {
    host.remove();
  }
}

async function drawTreePdf(pdf, chart, font, box) {
  const labels = styleTreePdf(chart, font);
  await pdf.svg(chart, box);
  if (!labels?.length) return;

  // Local typefaces stay in the images. An invisible, embedded Unicode text
  // layer gives PDF readers searchable words at the same size and position.
  const scale = box ? box.width / chart.viewBox.baseVal.width : 1;
  const left = box?.x || 0, top = box?.y || 0;
  pdf.setFont('tree-sans', 'normal');
  for (const {value, x, y, size, width, angle} of labels) {
    if (size * scale < 0.2) continue;
    pdf.setFontSize(size * scale);
    const advance = pdf.getTextWidth(value);
    if (advance > 0) pdf.text(value, left + x * scale, top + y * scale, {
      renderingMode:'invisible', horizontalScale:width * scale / advance,
      ...(angle && Math.abs(angle) > 0.05 ? {angle} : {})
    });
  }
}

function fitTreePdfCardText(chart) {
  // The PDF uses the embedded fonts' glyph advances, without browser kerning.
  const context = document.createElement('canvas').getContext('2d');
  context.fontKerning = 'none';
  const updates = [];
  for (const card of chart.querySelectorAll('.person')) {
    const box = card.querySelector('rect');
    const available = card.dataset?.fanWidth ? Number(card.dataset.fanWidth)
      : card.dataset?.pedigreeWidth
        ? (Number(card.dataset.labelHeight) ? Number(card.dataset.pedigreeWidth)-8 : 32)
        : box ? Number(box.getAttribute('width')) - 16 : 0;
    if (!available) continue;
    for (const line of card.querySelectorAll('text[text-anchor="middle"]')) {
      const {fontSize, fontFamily} = getComputedStyle(line);
      context.font = fontSize + ' ' + fontFamily;
      const width = context.measureText(line.textContent).width;
      const scaleMatch = line.parentElement?.getAttribute('transform')?.match(/scale\(([^)\s]+)/);
      const labelScale = scaleMatch ? Number(scaleMatch[1]) : 1;
      if (width * labelScale > available) updates.push([line, (parseFloat(fontSize) * available / (width * labelScale)) + 'px']);
    }
  }
  for (const [line, size] of updates) line.style.fontSize = size;
}

// jsPDF converts Unicode metadata with one fromCharCode.apply call, which
// exceeds the argument limit on large trees. Supply the same PDF UTF-16BE
// byte string (including its byte order mark) two bytes at a time.
function treePdfSubject(credits) {
  let bytes = '\xfe\xff';
  for (let i = 0; i < credits.length; i++) {
    const code = credits.charCodeAt(i);
    bytes += String.fromCharCode(code >> 8, code & 255);
  }
  return bytes;
}

async function treePdfDocument(format, orientation, images) {
  const pdf = new jspdf.jsPDF({unit: 'pt', format, orientation, compress: true, putOnlyUsedFonts: true});
  for (const {family, encoded} of await loadTreePdfFonts()) {
    const file = family + '.ttf';
    pdf.addFileToVFS(file, encoded);
    pdf.addFont(file, family, 'normal');
  }
  const credits = treeImageCredits(images);
  if (credits) pdf.setProperties({subject: treePdfSubject(credits)});
  return pdf;
}

async function makeTreePdf(source, images, print, legend, profiles = []) {
  // Even a first export without a legend needs the actual fonts for card sizing.
  await loadTreePdfFonts();
  const font = source.getAttribute('font-family');
  const {drawing: chart, width, height} = treeExportDrawing(source, images, legend, font || 'tree-sans', profiles);
  return treeDrawingPdf(chart,width,height,font,images,print);
}

async function treeDrawingPdf(chart,width,height,font,images,print) {
  if (print) {
    // Fit the final vector drawing, including the legend and expanded content.
    const {orientation,box} = fitTreePage({width,height},print.paper);
    const pdf = await treePdfDocument(print.paper,orientation,images);
    await drawTreePdf(pdf,chart,font,box);
    return pdf.output('blob');
  }
  const scale = Math.min(0.75, 14000 / Math.max(width, height));
  const pageWidth = width * scale, pageHeight = height * scale;
  const pdf = await treePdfDocument([pageWidth,pageHeight], pageWidth >= pageHeight ? 'landscape' : 'portrait', images);
  await drawTreePdf(pdf,chart,font,{width: pageWidth, height: pageHeight});
  return pdf.output('blob');
}
