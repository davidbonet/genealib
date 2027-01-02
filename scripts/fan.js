// 360-degree Fan (abanico / ventall) ancestor layout. Places one person at the
// center hub and divides the circle into four 90-degree colored grandparent
// quadrants so differences in branch depth stand out immediately.
// Repeated ancestors appear in every slot without cross-links, with no fixed
// generation cap (only a safety wedge budget for extreme pedigree collapse).
const FAN_ARC_DEGREES = 360;
const FAN_MAX_SLOTS = 6000;

// Four editorial tones matching Genealib's palette: paternal grandfather,
// paternal grandmother, maternal grandfather, maternal grandmother.
const fanBranches = [
  {base:[207,228,247], outer:[234,244,253], stroke:'#5a84ab', swatch:'#6a99c4', label:'Paternal grandfather'},
  {base:[205,235,216], outer:[233,247,238], stroke:'#528c68', swatch:'#5da077', label:'Paternal grandmother'},
  {base:[248,225,176], outer:[252,242,218], stroke:'#b38232', swatch:'#c8943e', label:'Maternal grandfather'},
  {base:[243,210,222], outer:[250,234,240], stroke:'#a85e79', swatch:'#bd708c', label:'Maternal grandmother'}
];

function fanParentLookup(people, families = [], challenged = null) {
  const byId = new Map(people.map(person => [person.id, person]));
  const fallback = new Map();
  for (const [partners, children] of families) {
    if (!partners.length) continue;
    for (const child of children) {
      if (fallback.has(child)) continue;
      const blocked = challenged?.get(child);
      const parents = partners.filter(id => byId.has(id) && !blocked?.has(id));
      if (!parents.length) continue;
      if (parents.length === 2) {
        const sexes = parents.map(id => byId.get(id)?.sex);
        if (sexes[0] === 'F' && sexes[1] === 'M') parents.reverse();
      }
      fallback.set(child, [parents[0] || null, parents[1] || null]);
    }
  }
  return id => {
    const person = byId.get(id);
    if (!person) return [null, null];
    if (person.father || person.mother) return [person.father || null, person.mother || null];
    return fallback.get(id) || [null, null];
  };
}

// Compute the deepest recorded ancestor distance without expanding repeated
// slots, so extreme pedigree-collapse trees report their true total depth fast.
function fanFullDepth(rootId, byId, parentsOf) {
  const memo = new Map();
  const active = new Set();
  function depthOf(id) {
    if (!id || !byId.has(id) || active.has(id)) return -1;
    if (memo.has(id)) return memo.get(id);
    active.add(id);
    let best = 0;
    for (const parent of parentsOf(id)) {
      if (!parent || !byId.has(parent) || active.has(parent)) continue;
      const sub = depthOf(parent);
      if (sub >= 0 && sub + 1 > best) best = sub + 1;
    }
    active.delete(id);
    memo.set(id, best);
    return best;
  }
  return Math.max(0, depthOf(rootId));
}

// Build binary ancestor slots generation by generation. There is no fixed
// generation cap: expansion stops only at options.generations or when the next
// full ring would exceed maxSlots (extreme pedigree collapse).
function buildFanSlots(rootId, people, families = [], options = {}) {
  const byId = new Map(people.map(person => [person.id, person]));
  if (!byId.has(rootId)) {
    return {
      slots: [], maxGen: 0, fullDepth: 0, branchDepths: [0, 0, 0, 0],
      truncated: false, budgetCapped: false, uniquePeople: new Set(), occurrences: new Map()
    };
  }
  const parentsOf = fanParentLookup(people, families, options.challenged);
  const fullDepth = fanFullDepth(rootId, byId, parentsOf);
  const requested = options.generations === 'all' || options.generations == null
    ? Infinity : Math.max(0, Number(options.generations));
  const maxSlots = Math.max(1, Number(options.maxSlots || FAN_MAX_SLOTS));

  const root = {
    id: rootId, person: byId.get(rootId), gen: 0, branch: -1,
    deg0: -90, deg1: 270, path: new Set([rootId])
  };
  const slots = [root];
  const branchDepths = [0, 0, 0, 0];
  const uniquePeople = new Set([rootId]);
  const occurrences = new Map([[rootId, 1]]);
  let maxGen = 0, truncated = false, budgetCapped = false;
  let frontier = [root];

  while (frontier.length) {
    const nextGen = maxGen + 1;
    if (nextGen > requested) {
      truncated = frontier.some(node => {
        const [father, mother] = parentsOf(node.id);
        return (father && byId.has(father) && !node.path.has(father))
          || (mother && byId.has(mother) && !node.path.has(mother));
      });
      break;
    }
    const nextLayer = [];
    let overflow = false;
    for (const node of frontier) {
      const [father, mother] = parentsOf(node.id);
      const mid = (node.deg0 + node.deg1) / 2;
      const pairs = [
        [father, node.deg0, mid, 0],
        [mother, mid, node.deg1, 1]
      ];
      for (const [parentId, deg0, deg1, side] of pairs) {
        if (!parentId || !byId.has(parentId) || node.path.has(parentId)) continue;
        if (slots.length + nextLayer.length >= maxSlots) {
          overflow = true;
          break;
        }
        const branch = node.gen === 0 ? -1
          : node.gen === 1 ? (node.deg0 < 0 ? side : 2 + side)
          : node.branch;
        const nextPath = new Set(node.path);
        nextPath.add(parentId);
        nextLayer.push({
          id: parentId, person: byId.get(parentId), gen: nextGen, branch, deg0, deg1, path: nextPath
        });
      }
      if (overflow) break;
    }
    if (overflow) {
      truncated = true;
      budgetCapped = true;
      break;
    }
    if (!nextLayer.length) break;
    maxGen = nextGen;
    for (const node of nextLayer) {
      slots.push(node);
      uniquePeople.add(node.id);
      occurrences.set(node.id, (occurrences.get(node.id) || 0) + 1);
      if (node.branch >= 0 && nextGen > branchDepths[node.branch]) branchDepths[node.branch] = nextGen;
    }
    frontier = nextLayer;
  }

  for (const node of slots) delete node.path;
  return {slots, maxGen, fullDepth, branchDepths, truncated, budgetCapped, uniquePeople, occurrences};
}

// Keep ring spacing linear so deep sparse trees stay compact and fast, and
// outer generations act as crisp zoom-to-read rays rather than huge canvases.
function fanRadii(maxGen) {
  const radii = [maxGen <= 3 ? 84 : 74];
  for (let g = 1; g <= maxGen; g++) {
    const step = g === 1 ? 60 : g === 2 ? 66 : g === 3 ? 72 : g <= 8 ? 112 : g <= 14 ? 100 : 90;
    radii.push(radii[g - 1] + step);
  }
  return radii;
}

function fanBranchFill(branch, gen, maxGen) {
  const spec = fanBranches[branch];
  if (!spec) return '#f6f3e8';
  const span = Math.max(1, maxGen - 2);
  const t = Math.max(0, Math.min(1, (gen - 2) / span));
  const rgb = spec.base.map((c, i) => Math.round(c + (spec.outer[i] - c) * t));
  return 'rgb(' + rgb.join(',') + ')';
}

function fanUprightAngle(deg) {
  let a = ((deg + 180) % 360 + 360) % 360 - 180;
  if (a > 90) a -= 180;
  if (a <= -90) a += 180;
  return a;
}

function fanFormat(n) {
  if (n && Math.abs(n) < 0.05) return Math.round(n * 1e6) / 1e6;
  return Math.round(n * 1000) / 1000;
}

function fanCoord(n, fine) {
  return fine ? Math.round(n * 1e5) / 1e5 : Math.round(n * 1000) / 1000;
}

let sharedFanMeasureContext = null;
function fanMeasureContext() {
  if (sharedFanMeasureContext) return sharedFanMeasureContext;
  if (typeof document !== 'undefined' && document.createElement) {
    const canvas = document.createElement('canvas');
    if (canvas?.getContext) {
      sharedFanMeasureContext = canvas.getContext('2d');
      return sharedFanMeasureContext;
    }
  }
  return null;
}

function fanTextWidth(ctx, text, size, font) {
  if (ctx) {
    const spec = size + 'px ' + font;
    if (ctx.font !== spec) ctx.font = spec;
    return ctx.measureText(text).width;
  }
  return text.length * size * 0.56;
}

function fanFitLabel(name, maxWidth, maxHeight, maxFont, minFont, font, ctx, maxLines = 3) {
  const widthOf = (value, size) => fanTextWidth(ctx, value, size, font);
  const limitFor = typeof maxWidth === 'function' ? maxWidth : () => maxWidth;
  for (let size = maxFont; size >= minFont; size -= 0.5) {
    const leading = size * 1.18;
    const allowedLines = Math.min(maxLines, Math.max(1, Math.floor(maxHeight / leading)));
    for (let target = 1; target <= allowedLines; target++) {
      const limit = Math.max(10, limitFor(target, size));
      const lines = target === 1 ? [name] : wrapTreeSvgText(name, line => widthOf(line, size) <= limit);
      if (lines.length <= target && lines.every(line => widthOf(line, size) <= limit)) {
        return {lines, size, leading, scale: 1, limit};
      }
    }
  }
  // If minimum legible size still overflows, shrink uniformly via vector scale
  // so long names stay complete and crisp when zoomed in.
  const base = 10;
  const fallbackLimit = Math.max(10, limitFor(maxLines, minFont));
  const lines = maxLines === 1 ? [name] : wrapTreeSvgText(name, line => widthOf(line, base) <= fallbackLimit * (base / Math.max(0.1, minFont)));
  const chosen = lines.length <= maxLines ? lines : [name];
  const limit = Math.max(10, limitFor(chosen.length, minFont));
  const widest = Math.max(...chosen.map(line => widthOf(line, base)), 1);
  const scale = Math.min(maxFont / base, limit / widest, maxHeight / (chosen.length * base * 1.16));
  return {lines: chosen, size: base, leading: base * 1.16, scale: Math.max(1e-5, scale), limit};
}

function renderFanChart(rootId, people, families, title, options = {}) {
  const inverted = Boolean(options.inverted);
  const mirrored = Boolean(options.mirrored);
  const font = options.font || 'Georgia, serif';
  const result = options.fanData || buildFanSlots(rootId, people, families, options);
  const {slots, maxGen, fullDepth, branchDepths, truncated, budgetCapped, occurrences} = result;
  const radii = fanRadii(maxGen);
  const outerR = radii[maxGen];
  const pad = 36;
  const size = Math.ceil((outerR + pad) * 2);
  const cx = size / 2;
  const cy = size / 2;

  const point = (r, deg) => {
    const rad = deg * Math.PI / 180;
    return {x: cx + r * Math.sin(rad), y: cy + (inverted ? 1 : -1) * r * Math.cos(rad)};
  };
  const arcPath = (rIn, rOut, deg0, deg1) => {
    const fine = deg1 - deg0 < 0.25;
    const p0 = point(rOut, deg0), p1 = point(rOut, deg1);
    const p2 = point(rIn, deg1), p3 = point(rIn, deg0);
    const large = deg1 - deg0 > 180 ? 1 : 0;
    const outerSweep = inverted ? 0 : 1;
    const innerSweep = inverted ? 1 : 0;
    return 'M' + fanCoord(p0.x, fine) + ' ' + fanCoord(p0.y, fine)
      + ' A' + fanFormat(rOut) + ' ' + fanFormat(rOut) + ' 0 ' + large + ' ' + outerSweep + ' ' + fanCoord(p1.x, fine) + ' ' + fanCoord(p1.y, fine)
      + ' L' + fanCoord(p2.x, fine) + ' ' + fanCoord(p2.y, fine)
      + ' A' + fanFormat(rIn) + ' ' + fanFormat(rIn) + ' 0 ' + large + ' ' + innerSweep + ' ' + fanCoord(p3.x, fine) + ' ' + fanCoord(p3.y, fine)
      + ' Z';
  };
  const circlePath = r =>
    'M' + fanFormat(cx - r) + ' ' + fanFormat(cy)
    + ' A' + fanFormat(r) + ' ' + fanFormat(r) + ' 0 1 0 ' + fanFormat(cx + r) + ' ' + fanFormat(cy)
    + ' A' + fanFormat(r) + ' ' + fanFormat(r) + ' 0 1 0 ' + fanFormat(cx - r) + ' ' + fanFormat(cy) + ' Z';

  const svg = treeSvgElement('svg', {
    class: 'fan-chart',
    viewBox: '0 0 ' + size + ' ' + size,
    width: size, height: size,
    role: 'group',
    'aria-label': title
  });
  if (inverted) svg.setAttribute('data-inverted', '');
  svg.dataset.fanDepth = String(maxGen);
  svg.dataset.fanFullDepth = String(fullDepth);
  svg.dataset.fanSlots = String(slots.length);
  svg.dataset.fanBranches = branchDepths.join(',');
  if (truncated) svg.dataset.fanTruncated = '1';
  if (budgetCapped) svg.dataset.fanBudgetCapped = '1';

  const panel = treeSvgElement('g', {transform: 'translate(0 0)'});
  svg.append(panel);

  // Full concentric generation rings and 90-degree quadrant dividers make
  // branch depth immediately visible across all four directions.
  const guideGroup = treeSvgElement('g', {class: 'fan-guides', 'aria-hidden': 'true'});
  for (let g = 1; g <= maxGen; g++) {
    guideGroup.append(treeSvgElement('circle', {
      class: 'fan-guide', cx: fanFormat(cx), cy: fanFormat(cy), r: fanFormat(radii[g])
    }));
  }
  if (maxGen >= 1) {
    // Horizontal paternal/maternal axis crosses every generation ring from r0.
    for (const deg of [-90, 90]) {
      const p0 = point(radii[0], deg), p1 = point(outerR, deg);
      guideGroup.append(treeSvgElement('line', {
        class: 'fan-divider fan-axis',
        x1: fanFormat(p0.x), y1: fanFormat(p0.y), x2: fanFormat(p1.x), y2: fanFormat(p1.y)
      }));
    }
    // Vertical quadrant divider starts at r1 so generation 1 semicircles stay whole.
    if (maxGen >= 2) {
      for (const deg of [0, 180]) {
        const p0 = point(radii[1], deg), p1 = point(outerR, deg);
        guideGroup.append(treeSvgElement('line', {
          class: 'fan-divider',
          x1: fanFormat(p0.x), y1: fanFormat(p0.y), x2: fanFormat(p1.x), y2: fanFormat(p1.y)
        }));
      }
    }
  }
  panel.append(guideGroup);

  const ctx = fanMeasureContext();
  const seenIds = new Set();
  const fittedCache = new Map();
  const cellsGroup = treeSvgElement('g', {class: 'fan-cells'});
  panel.append(cellsGroup);
  let minRenderedFont = 15;

  for (const {id, person, gen, branch, deg0: raw0, deg1: raw1} of slots) {
    const first = !seenIds.has(id);
    seenIds.add(id);
    const count = occurrences.get(id) || 1;
    const deg0 = mirrored ? -raw1 : raw0;
    const deg1 = mirrored ? -raw0 : raw1;
    const spanDeg = deg1 - deg0;
    const rIn = gen === 0 ? 0 : radii[gen - 1];
    const rOut = radii[gen];
    const spanRad = spanDeg * Math.PI / 180;
    const innerChord = gen === 0 ? radii[0] * 2 : 2 * rIn * Math.sin(spanRad / 2);
    const isRay = gen >= 4 && innerChord < 3.5;

    const attrs = {
      class: 'person compact fan-cell'
        + (gen === 0 ? ' fan-root kinship-reference' : '')
        + (isRay ? ' fan-ray' : ''),
      'data-person': id,
      'data-branch': gen === 0 ? 'root' : gen === 1 ? 'parent' : String(branch),
      tabindex: '0',
      role: 'button',
      'aria-label': person.name
    };
    if (first) attrs.id = id;
    if (count > 1) attrs['data-occurrences'] = String(count);
    const cell = treeSvgElement('g', attrs);

    let labelX = cx, labelY = cy, labelAngle = 0, maxW = radii[0] * 1.62, maxH = radii[0] * 1.5;
    let widthFn = (lineCount, size) => {
      const halfH = (lineCount * size * 1.18) / 2;
      return 2 * Math.sqrt(Math.max(16, (rOut - 8) ** 2 - halfH ** 2));
    };
    let radial = false;

    if (gen === 0) {
      cell.append(treeSvgElement('path', {class: 'fan-wedge', d: circlePath(rOut), fill: '#fffdf6'}));
    } else {
      const midDeg = (deg0 + deg1) / 2;
      const fill = gen === 1 ? '#f6f3e8' : fanBranchFill(branch, gen, maxGen);
      const wedgeAttrs = {class: 'fan-wedge', d: arcPath(rIn, rOut, deg0, deg1), fill};
      if (isRay) {
        wedgeAttrs['stroke-width'] = String(fanFormat(Math.max(0.08, Math.min(1.1, innerChord * 0.25))));
      }
      cell.append(treeSvgElement('path', wedgeAttrs));

      const midRad = midDeg * Math.PI / 180;
      const rMid = gen <= 2 ? rIn + (rOut - rIn) * 0.46 : (rIn + rOut) / 2;
      const pos = point(rMid, midDeg);
      labelX = pos.x;
      labelY = pos.y;
      const outDeg = Math.atan2((inverted ? 1 : -1) * Math.cos(midRad), Math.sin(midRad)) * 180 / Math.PI;
      radial = gen >= 4;
      if (radial) {
        labelAngle = fanUprightAngle(outDeg);
        maxW = (rOut - rIn) - 10;
        maxH = Math.max(1e-4, 2 * (rIn + 6) * Math.sin(spanRad / 2) * 0.82);
        widthFn = () => maxW;
      } else {
        labelAngle = fanUprightAngle(outDeg + 90);
        maxH = (rOut - rIn) - 10;
        widthFn = (lineCount, size) => {
          const halfH = (lineCount * size * 1.18) / 2;
          const arcBound = 2 * Math.sqrt(Math.max(16, (rOut - 6) ** 2 - (rMid + halfH) ** 2));
          if (gen === 1) return arcBound;
          const wallBound = 2 * Math.max(8, rMid - halfH) * Math.tan(spanRad / 2) - 24;
          return Math.min(arcBound, wallBound);
        };
        maxW = widthFn(1, 12);
      }
    }
    const fineCenter = spanDeg < 0.25;
    cell.dataset.cx = String(fanCoord(labelX, fineCenter));
    cell.dataset.cy = String(fanCoord(labelY, fineCenter));

    const fitKey = id + ':' + gen;
    let fitted = fittedCache.get(fitKey);
    if (!fitted) {
      if (radial && maxH < 7.2) {
        // Narrow zoom-to-read ray: render canonical 10px glyphs under an SVG scale
        // transform so browsers never hit minimum font-size quantization when zoomed in.
        const base = 10;
        const w10 = Math.max(1, fanTextWidth(ctx, person.name, base, font));
        const scale = Math.max(1e-5, Math.min((maxH * 0.86) / base, maxW / w10));
        fitted = {lines: [person.name], size: base, leading: base * 1.16, scale, limit: maxW};
      } else {
        const maxFont = gen === 0 ? 15 : gen === 1 ? 14.5 : gen === 2 ? 13.5 : gen === 3 ? 12.5
          : gen === 4 ? 12 : gen === 5 ? 11.5 : gen === 6 ? 10.5 : 9.5;
        const minFont = gen <= 3 ? 7.5 : 5;
        const maxLines = gen === 0 ? 3 : radial ? (maxH >= 36 ? 3 : maxH >= 20 ? 2 : 1) : 3;
        fitted = fanFitLabel(person.name, widthFn, maxH, Math.min(maxFont, maxH * 0.86), minFont, font, ctx, maxLines);
      }
      fittedCache.set(fitKey, fitted);
    }
    const {lines, size: textSize, leading, scale, limit: fittedWidth} = fitted;
    cell.dataset.fanWidth = String(fanFormat(fittedWidth));
    const effectiveFont = textSize * scale;
    if (effectiveFont < minRenderedFont) minRenderedFont = effectiveFont;

    const transform = 'translate(' + fanCoord(labelX, fineCenter) + ' ' + fanCoord(labelY, fineCenter) + ')'
      + (Math.abs(labelAngle) > 0.05 ? ' rotate(' + fanFormat(labelAngle) + ')' : '')
      + (Math.abs(scale - 1) > 0.001 ? ' scale(' + fanFormat(scale) + ')' : '');
    const labelGroup = treeSvgElement('g', {transform});
    const startY = -((lines.length - 1) * leading) / 2 + textSize * 0.34;
    for (const [index, line] of lines.entries()) {
      labelGroup.append(treeSvgElement('text', {
        class: 'name fan-name',
        x: 0,
        y: fanFormat(startY + index * leading),
        'text-anchor': 'middle',
        style: 'font-size:' + fanFormat(textSize) + 'px'
      }, line));
    }
    cell.append(labelGroup);
    cellsGroup.append(cell);
  }

  // Place ring generation numbers along the horizontal paternal/maternal divider
  // after cells so they stay legible on top without crossing any ancestor text.
  if (maxGen >= 2) {
    const ringLabels = treeSvgElement('g', {class: 'fan-ring-labels', 'aria-hidden': 'true'});
    for (let g = 1; g <= maxGen; g++) {
      const rMid = (radii[g - 1] + radii[g]) / 2;
      for (const side of [-1, 1]) {
        const x = fanFormat(cx + side * rMid);
        ringLabels.append(
          treeSvgElement('circle', {class: 'fan-ring-bg', cx: x, cy: fanFormat(cy), r: g >= 10 ? 9.5 : 8}),
          treeSvgElement('text', {
            class: 'fan-ring-label',
            x,
            y: fanFormat(cy + 3.5),
            'text-anchor': 'middle'
          }, String(g))
        );
      }
    }
    panel.append(ringLabels);
  }

  svg.dataset.fanMinFont = String(fanFormat(minRenderedFont));
  return svg;
}

if (typeof module !== 'undefined') {
  module.exports = {
    FAN_ARC_DEGREES, FAN_MAX_SLOTS,
    fanBranches, buildFanSlots, fanRadii, fanUprightAngle, renderFanChart
  };
}
