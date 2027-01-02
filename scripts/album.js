// Nostalgic physical photo and document album for browsing family memories.
// Checks mediaKey before url so lazy local object URLs are never created until
// an item is rendered on the active or immediate next spread.
function hasAlbumMediaFile(item) {
  return Boolean(item && (item.mediaKey || item.url));
}

function albumFileKey(item) {
  return item.mediaKey || item.path || item.url || '';
}

function hasAnyAlbumMedia(model) {
  if (!model) return false;
  for (const list of [model.people, model.families, model.collections]) {
    for (const record of list || []) {
      for (const item of record.media || []) {
        if (hasAlbumMediaFile(item)) return true;
      }
      for (const note of record.notes || []) {
        for (const item of note.media || []) {
          if (hasAlbumMediaFile(item)) return true;
        }
      }
    }
  }
  return false;
}

function buildAlbumCatalog(model) {
  const eventsByOwner = new Map();
  for (const event of model.archive?.events || []) {
    let list = eventsByOwner.get(event.owner);
    if (!list) eventsByOwner.set(event.owner, list = []);
    list.push(event);
  }
  const personRecords = new Map();
  const familyRecords = new Map();
  const collectionRecords = [];
  const filePeople = new Map();
  const partnerFamilies = new Map();
  const childFamilies = new Map();
  let order = 0;

  function linkPersonFile(key, personId) {
    if (!key || !personId) return;
    let set = filePeople.get(key);
    if (!set) filePeople.set(key, set = new Set());
    set.add(personId);
  }

  function pushAttachment(target, item, ownerType, ownerId, noteText, ownerEvents, partners) {
    if (!hasAlbumMediaFile(item)) return;
    const key = albumFileKey(item);
    if (!key) return;
    const event = item.eventIndex != null ? ownerEvents?.[item.eventIndex] || null : null;
    target.push({item, fileKey: key, ownerType, ownerId, noteText: noteText || '', event, order: order++, partners});
    if (ownerType === 'person') linkPersonFile(key, ownerId);
    else if (partners) {
      for (const pid of partners) linkPersonFile(key, pid);
    }
  }

  for (const person of model.people || []) {
    const ownerEvents = eventsByOwner.get(person.id);
    const list = [];
    for (const item of person.media || []) {
      pushAttachment(list, item, 'person', person.id, '', ownerEvents, null);
    }
    for (const note of person.notes || []) {
      for (const item of note.media || []) {
        pushAttachment(list, item, 'person', person.id, note.text, ownerEvents, null);
      }
    }
    if (list.length) personRecords.set(person.id, list);
  }

  for (const family of model.families || []) {
    for (const pid of family.partners || []) {
      let set = partnerFamilies.get(pid);
      if (!set) partnerFamilies.set(pid, set = new Set());
      set.add(family.id);
    }
    for (const cid of family.children || []) {
      let set = childFamilies.get(cid);
      if (!set) childFamilies.set(cid, set = new Set());
      set.add(family.id);
    }
    const ownerEvents = eventsByOwner.get(family.id);
    const list = [];
    for (const item of family.media || []) {
      pushAttachment(list, item, 'family', family.id, '', ownerEvents, family.partners);
    }
    for (const note of family.notes || []) {
      for (const item of note.media || []) {
        pushAttachment(list, item, 'family', family.id, note.text, ownerEvents, family.partners);
      }
    }
    if (list.length) familyRecords.set(family.id, list);
  }

  for (const collection of model.collections || []) {
    for (const item of collection.media || []) {
      pushAttachment(collectionRecords, item, 'collection', collection.id || '', collection.title || '', null, null);
    }
    for (const note of collection.notes || []) {
      for (const item of note.media || []) {
        pushAttachment(collectionRecords, item, 'collection', collection.id || '', note.text, null, null);
      }
    }
  }

  return {
    model, eventsByOwner, personRecords, familyRecords, collectionRecords,
    filePeople, partnerFamilies, childFamilies
  };
}

function immediateFamilyIds(anchorId, familiesList) {
  const people = new Set();
  if (!anchorId) return people;
  people.add(anchorId);
  for (const [partners, children] of familiesList || []) {
    if (children.includes(anchorId)) {
      for (const parent of partners) people.add(parent);
    }
    if (partners.includes(anchorId)) {
      for (const partner of partners) people.add(partner);
      for (const child of children) people.add(child);
    }
  }
  return people;
}

function albumScopeMembers(scope, anchorId, {
  model, fullGraph, familiesList, visiblePeople, allPersonIds, excludeInLaws = false
}) {
  const allIds = allPersonIds || new Set((model.people || []).map(p => p.id));
  const empty = {people: new Set(), families: new Set(), includeCollections: false};
  if (scope === 'all') {
    return {
      people: new Set(allIds),
      families: new Set((model.families || []).map(f => f.id)),
      includeCollections: true
    };
  }
  if (scope === 'view') {
    const people = new Set(visiblePeople || allIds);
    const families = new Set();
    for (const family of model.families || []) {
      const match = family.partners.length
        ? family.partners.every(p => people.has(p))
        : family.children.some(c => people.has(c));
      if (match) families.add(family.id);
    }
    return {people, families, includeCollections: !visiblePeople};
  }
  if (!anchorId) return empty;
  if (scope === 'person') {
    const people = new Set([anchorId]);
    const families = new Set();
    for (const family of model.families || []) {
      if (family.partners.includes(anchorId)) families.add(family.id);
    }
    return {people, families, includeCollections: false};
  }
  if (scope === 'family') {
    const people = immediateFamilyIds(anchorId, familiesList);
    const families = new Set();
    for (const family of model.families || []) {
      if (family.partners.includes(anchorId) ||
          (family.children.includes(anchorId) && family.partners.some(p => people.has(p)))) {
        families.add(family.id);
      }
    }
    return {people, families, includeCollections: false};
  }
  if (scope === 'direct' || scope === 'branch') {
    const mode = scope === 'direct' ? 'direct' : 'branch';
    const result = branchKinshipScope(anchorId, fullGraph, familiesList, {
      mode,
      excludeInLaws: scope === 'branch' ? excludeInLaws : false,
      allPeople: allIds
    });
    const people = result.people;
    const families = new Set();
    for (const family of model.families || []) {
      const match = family.partners.length
        ? family.partners.every(p => people.has(p))
        : family.children.some(c => people.has(c));
      if (match || (scope === 'direct' && !excludeInLaws && family.partners.includes(anchorId))) {
        families.add(family.id);
      }
    }
    return {people, families, includeCollections: false};
  }
  return empty;
}

function albumItemRank(item) {
  if (item.downloadOnly) return 5;
  if (item.pdf) return 4;
  if (item.profileOnly) return item.crop ? 3 : 2;
  return item.crop ? 1 : 0;
}

function albumTitleScore(item, title) {
  if (!title) return -1;
  return (item.profileOnly ? 0 : 4) + (item.crop ? 0 : 2);
}

function extractTextYear(text) {
  if (!text) return null;
  let best = null;
  for (const match of text.matchAll(/\b(1[1-9]\d{2}|20\d{2})\b/g)) {
    const year = Number(match[1]);
    if (best === null || year < best) best = year;
  }
  return best;
}

function albumEventLine(att) {
  if (att.item.branchLabel) return att.item.branchLabel.trim();
  if (!att.event) return '';
  return [att.event.type, att.event.date, att.event.place].filter(Boolean).join(' – ');
}

function albumStemKey(path) {
  if (!path) return '';
  return path.replaceAll('\\', '/').replace(/\.[^/.]+$/, '').toLowerCase();
}

function collectAlbumEntries(catalog, members, {
  scope = 'all', filter = 'all', peopleById = null, personName = null, birthYears = null
} = {}) {
  const raw = [];
  for (const pid of members.people || []) {
    const list = catalog.personRecords.get(pid);
    if (list) raw.push(...list);
  }
  for (const fid of members.families || []) {
    const list = catalog.familyRecords.get(fid);
    if (list) raw.push(...list);
  }
  if (members.includeCollections && catalog.collectionRecords.length) {
    raw.push(...catalog.collectionRecords);
  }
  if (!raw.length) return [];

  const groups = new Map();
  for (const att of raw) {
    let group = groups.get(att.fileKey);
    if (!group) {
      group = {
        fileKey: att.fileKey,
        item: att.item,
        rank: albumItemRank(att.item),
        order: att.order,
        isDocument: false,
        allArms: true,
        title: '',
        titleScore: -1,
        eventLines: [],
        eventSet: new Set(),
        itemCaptions: [],
        itemCaptionSet: new Set(),
        noteFallbacks: [],
        noteFallbackSet: new Set(),
        refs: [],
        refSet: new Set(),
        inScopePeople: new Set(),
        eventDate: null,
        titleYear: null
      };
      groups.set(att.fileKey, group);
    }
    const item = att.item;
    const rank = albumItemRank(item);
    if (rank < group.rank) {
      group.rank = rank;
      group.item = item;
    }
    const docFlag = item.role === 'document' || Boolean(item.pdf) ||
      (Boolean(item.downloadOnly) && item.downloadOnly !== 'heic' && item.downloadOnly !== 'jp2') ||
      Boolean(item.demo && typeof item.path === 'string' && item.path.startsWith('documents/'));
    if (docFlag) group.isDocument = true;
    if (item.role !== 'arms') group.allArms = false;

    const cleanTitle = (item.title || '').trim();
    const score = albumTitleScore(item, cleanTitle);
    if (score > group.titleScore) {
      group.title = cleanTitle;
      group.titleScore = score;
    }

    const evLine = albumEventLine(att);
    if (evLine && !group.eventSet.has(evLine)) {
      group.eventSet.add(evLine);
      group.eventLines.push(evLine);
    }
    if (att.event?.rawDate && typeof dateParts === 'function') {
      const parts = dateParts(att.event.rawDate);
      if (parts.length && (!group.eventDate || parts[0] < group.eventDate[0])) {
        group.eventDate = [parts[0], parts[1] || 0, parts[2] || 0];
      }
    }
    const evYear = extractTextYear(evLine) ?? extractTextYear(cleanTitle);
    if (evYear !== null && (group.titleYear === null || evYear < group.titleYear)) {
      group.titleYear = evYear;
    }

    const cap = (item.caption || '').trim();
    if (cap && !group.itemCaptionSet.has(cap)) {
      group.itemCaptionSet.add(cap);
      group.itemCaptions.push(cap);
    }
    const note = (att.noteText || '').trim();
    if (note && !group.noteFallbackSet.has(note)) {
      group.noteFallbackSet.add(note);
      group.noteFallbacks.push(note);
    }

    for (const ref of item.refs || []) {
      const cleanRef = (ref || '').trim();
      if (cleanRef && !group.refSet.has(cleanRef)) {
        group.refSet.add(cleanRef);
        group.refs.push(cleanRef);
      }
    }
    if (att.ownerType === 'person') group.inScopePeople.add(att.ownerId);
    else if (att.partners) {
      for (const pid of att.partners) {
        if (members.people?.has(pid)) group.inScopePeople.add(pid);
      }
    }
  }

  const nameOf = id => (personName && personName(id)) || peopleById?.get(id)?.name || '';
  const rasterStems = new Set();
  for (const group of groups.values()) {
    if (group.item.pdf || group.item.downloadOnly) continue;
    const stem = albumStemKey(group.item.path);
    if (stem) rasterStems.add(stem);
  }

  const entries = [];
  for (const group of groups.values()) {
    const ext = group.item.downloadOnly;
    if (ext === 'heic' || ext === 'jp2') {
      const stem = albumStemKey(group.item.path);
      if (stem && rasterStems.has(stem)) continue;
    }
    const kind = group.isDocument ? 'document' : group.allArms ? 'arms' : 'photo';
    if (filter === 'photos' && kind !== 'photo') continue;
    if (filter === 'documents' && kind !== 'document') continue;

    const peopleIds = [...group.inScopePeople];
    for (const pid of catalog.filePeople.get(group.fileKey) || []) {
      if (!group.inScopePeople.has(pid)) peopleIds.push(pid);
    }
    const people = [];
    const seenNames = new Set();
    for (const pid of peopleIds) {
      const name = nameOf(pid);
      if (name && !seenNames.has(name)) {
        seenNames.add(name);
        people.push({id: pid, name});
      }
    }
    const ownCaptions = group.itemCaptions.filter(text => text !== group.title);
    const captions = ownCaptions.length
      ? ownCaptions
      : group.noteFallbacks.filter(text => text !== group.title).slice(0, 1);
    const refs = group.item.demo && typeof demoCredit === 'function'
      ? group.refs.map(demoCredit) : group.refs;

    const ownDate = group.eventDate || (group.titleYear !== null ? [group.titleYear, 0, 0] : null);
    let fallbackYear = Infinity;
    if (!ownDate && scope !== 'person' && birthYears) {
      const sourceIds = group.inScopePeople.size ? group.inScopePeople : peopleIds;
      for (const pid of sourceIds) {
        const y = birthYears.get(pid);
        if (typeof y === 'number' && y < fallbackYear) fallbackYear = y;
      }
    }

    const hasMetadata = Boolean(group.title || group.eventLines.length || captions.length || refs.length || people.length);
    entries.push({
      fileKey: group.fileKey,
      item: group.item,
      kind,
      title: group.title,
      eventLine: group.eventLines[0] || '',
      eventLines: group.eventLines,
      captions,
      refs,
      people,
      hasMetadata,
      sortGroup: ownDate ? 0 : fallbackYear < Infinity ? 1 : 2,
      sortYear: ownDate ? ownDate[0] : fallbackYear,
      sortMonth: ownDate ? ownDate[1] : 0,
      sortDay: ownDate ? ownDate[2] : 0,
      order: group.order
    });
  }

  entries.sort((a, b) =>
    (a.sortGroup - b.sortGroup) ||
    (a.sortYear - b.sortYear) ||
    (a.sortMonth - b.sortMonth) ||
    (a.sortDay - b.sortDay) ||
    (a.order - b.order)
  );
  return entries;
}

function paginateAlbumEntries(entries) {
  const n = entries.length;
  if (!n) return [];
  if (n === 1) return [[entries[0]]];
  if (n === 2) return [[entries[0]], [entries[1]]];
  if (n <= 6) {
    const pages = [];
    for (let i = 0; i < n; i += 2) pages.push(entries.slice(i, i + 2));
    return pages;
  }
  const pattern = [3, 4, 4, 3];
  const pages = [];
  let index = 0, step = 0;
  while (index < n) {
    const size = pattern[step % pattern.length];
    pages.push(entries.slice(index, index + size));
    index += size;
    step++;
  }
  if (pages.length >= 2 && pages.at(-1).length === 1 && pages.at(-2).length >= 3) {
    const moved = pages.at(-2).pop();
    pages.at(-1).unshift(moved);
  }
  return pages;
}

function albumExcerpt(text, limit = 220) {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length <= limit ? clean : clean.slice(0, limit - 1).trimEnd() + '…';
}

function albumPeopleSummary(people, limit = 5) {
  if (!people.length) return '';
  const names = people.slice(0, limit).map(p => p.name);
  const base = typeof uiNames === 'function' ? uiNames(names) : names.join(', ');
  const extra = people.length - names.length;
  return extra > 0 ? base + ' (+' + extra + ')' : base;
}

function albumFolioIcon(label) {
  const svgNS = 'http://www.w3.org/2000/svg';
  const wrap = htmlElement('span', '', 'album-folio-sheet');
  wrap.setAttribute('aria-hidden', 'true');
  const lines = htmlElement('span', '', 'album-folio-lines');
  const seal = document.createElementNS(svgNS, 'svg');
  seal.setAttribute('viewBox', '0 0 48 48');
  seal.setAttribute('class', 'album-folio-seal');
  const circle = document.createElementNS(svgNS, 'circle');
  circle.setAttribute('cx', '24');
  circle.setAttribute('cy', '20');
  circle.setAttribute('r', '10');
  const inner = document.createElementNS(svgNS, 'circle');
  inner.setAttribute('cx', '24');
  inner.setAttribute('cy', '20');
  inner.setAttribute('r', '6.5');
  const ribbon = document.createElementNS(svgNS, 'path');
  ribbon.setAttribute('d', 'M18 28 L15 41 L21 37 L24 41 L27 37 L33 41 L30 28');
  seal.append(ribbon, circle, inner);
  const stamp = htmlElement('span', label, 'album-folio-stamp');
  wrap.append(lines, seal, stamp);
  return wrap;
}

function wireAlbum({
  model, fullGraph, getDiagramView, getSelected, getBranchOption, getScope,
  isComparison, isLineage, currentPeople, allPersonIds, getExcludeInLaws,
  peopleOptions, peopleById, personName, birthYears, wirePersonPicker,
  photoViewer, photoBody, enableScanZoom, linkPlaces
}) {
  const openButton = document.getElementById('open-album');
  const panel = document.getElementById('album-panel');
  if (!openButton || !panel) {
    return {
      open() {}, refreshLanguage() {}, invalidate() {},
      hasPersonMedia: () => false, hasFamilyMedia: () => false, hasCoupleMedia: () => false
    };
  }
  const available = Boolean(model.privateEdition && hasAnyAlbumMedia(model));
  openButton.hidden = !available;

  const summaryEl = document.getElementById('album-summary');
  const personGroup = document.getElementById('album-person-group');
  const scopeSelect = document.getElementById('album-scope');
  const filterSelect = document.getElementById('album-filter');
  const book = document.getElementById('album-book');
  const spread = document.getElementById('album-spread');
  const prevSide = document.getElementById('album-prev');
  const nextSide = document.getElementById('album-next');
  const prevFoot = document.getElementById('album-prev-foot');
  const nextFoot = document.getElementById('album-next-foot');
  const slider = document.getElementById('album-page-slider');
  const pageLabel = document.getElementById('album-page-label');
  const tooltip = document.getElementById('album-tooltip');

  const scopeLabels = {
    person: 'Selected person',
    family: 'Immediate family',
    direct: 'Direct line',
    branch: 'Extended branch',
    view: 'Current tree view',
    all: 'Entire archive'
  };

  let catalog = null;
  let anchorId = '';
  let albumScope = 'all';
  let albumFilter = 'all';
  let entries = [];
  let pages = [];
  let currentSpread = 0;
  let hoveredButton = null;
  let turnTimer = 0;
  let idleHandle = 0;
  let touchStart = null;
  const spreadMedia = typeof window.matchMedia === 'function'
    ? window.matchMedia('(min-width: 52rem)') : {matches: true};
  const isTwoPage = () => Boolean(spreadMedia.matches);

  function ensureCatalog() {
    if (!catalog) catalog = buildAlbumCatalog(model);
    return catalog;
  }

  function scopeContext() {
    const view = getDiagramView();
    return {
      model,
      fullGraph,
      familiesList: view.families,
      visiblePeople: currentPeople ? currentPeople() : null,
      allPersonIds,
      excludeInLaws: Boolean(getExcludeInLaws?.())
    };
  }

  function entriesFor(scope, personId, filter) {
    const cat = ensureCatalog();
    const members = albumScopeMembers(scope, personId, scopeContext());
    return collectAlbumEntries(cat, members, {
      scope, filter, peopleById, personName, birthYears
    });
  }

  function hasPersonMedia(id) {
    if (!available || !id) return false;
    const cat = ensureCatalog();
    if (cat.personRecords.has(id)) return true;
    for (const fid of cat.partnerFamilies.get(id) || []) {
      if (cat.familyRecords.has(fid)) return true;
    }
    return false;
  }

  function hasFamilyMedia(id) {
    if (!available || !id) return false;
    const cat = ensureCatalog();
    const view = getDiagramView();
    const members = albumScopeMembers('family', id, {
      model, fullGraph, familiesList: view.families, allPersonIds
    });
    for (const pid of members.people) if (cat.personRecords.has(pid)) return true;
    for (const fid of members.families) if (cat.familyRecords.has(fid)) return true;
    return false;
  }

  function hasCoupleMedia(family) {
    if (!available || !family) return false;
    const cat = ensureCatalog();
    if (cat.familyRecords.has(family.id)) return true;
    const anchor = family.partners?.[0] || family.children?.[0];
    return anchor ? hasFamilyMedia(anchor) : false;
  }

  const albumPicker = wirePersonPicker(
    personGroup,
    () => peopleOptions.get(anchorId),
    option => {
      anchorId = option.value;
      if (albumScope === 'all' || albumScope === 'view') albumScope = 'person';
      rebuildAlbum(0);
    },
    () => true,
    () => true
  );

  function updateScopeOptionLabels() {
    for (const option of scopeSelect.options) {
      const value = option.value;
      const needsPerson = value !== 'all' && value !== 'view';
      const count = needsPerson && !anchorId ? 0 : entriesFor(value, anchorId, albumFilter).length;
      option.disabled = needsPerson && !anchorId;
      option.textContent = ui(scopeLabels[value]) + (needsPerson && !anchorId ? '' : ' (' + count + ')');
    }
  }

  function pickInitialScope(preferredScope) {
    if (preferredScope) return preferredScope;
    const treeBranch = getBranchOption();
    const treeSelected = getSelected();
    const treeScope = getScope();
    if (isComparison() || isLineage()) {
      return entriesFor('view', anchorId, albumFilter).length ? 'view' : 'all';
    }
    if (treeBranch && (!treeSelected || treeSelected === treeBranch.value)) {
      if (treeScope === 'branch' && entriesFor('branch', anchorId, albumFilter).length) return 'branch';
      if ((treeScope === 'direct' || treeScope === 'direct-expanded') &&
          entriesFor('direct', anchorId, albumFilter).length) return 'direct';
      if ((treeScope === 'ancestors' || treeScope === 'descendants') &&
          entriesFor('view', anchorId, albumFilter).length) return 'view';
    }
    if (anchorId) {
      const personCount = entriesFor('person', anchorId, albumFilter).length;
      if (personCount >= 2) return 'person';
      const familyCount = entriesFor('family', anchorId, albumFilter).length;
      if (familyCount >= 2) return 'family';
      if (personCount >= 1) return 'person';
      if (familyCount >= 1) return 'family';
      if (entriesFor('direct', anchorId, albumFilter).length) return 'direct';
      if (entriesFor('branch', anchorId, albumFilter).length) return 'branch';
      return 'all';
    }
    return entriesFor('view', '', albumFilter).length ? 'view' : 'all';
  }

  function totalSpreads() {
    if (!pages.length) return 0;
    return isTwoPage() ? Math.ceil(pages.length / 2) : pages.length;
  }

  function hideTooltip() {
    hoveredButton = null;
    tooltip.hidden = true;
  }

  function fillTooltip(entry) {
    const fragment = document.createDocumentFragment();
    if (entry.title) {
      fragment.append(htmlElement('strong', entry.title, 'tooltip-name'));
    }
    if (entry.eventLine && entry.eventLine !== entry.title) {
      fragment.append(htmlElement('span', entry.eventLine, 'tooltip-fact'));
    }
    if (entry.people.length) {
      fragment.append(htmlElement('span', albumPeopleSummary(entry.people), 'tooltip-line'));
    }
    if (entry.captions.length) {
      fragment.append(htmlElement('span', albumExcerpt(entry.captions[0], 220), 'tooltip-note'));
    }
    const sourceBits = [];
    if (entry.item.pdf) sourceBits.push('PDF');
    else if (entry.item.downloadOnly) sourceBits.push(entry.item.downloadOnly.toUpperCase());
    if (entry.refs.length) {
      const firstRef = entry.refs[0]
        .split(' / ')
        .map(part => part.replace(/https?:\/\/\S+/g, '').trim())
        .filter(Boolean)
        .join(' / ');
      if (firstRef) sourceBits.push(albumExcerpt(firstRef, 130));
    }
    if (sourceBits.length) {
      fragment.append(htmlElement('span', sourceBits.join(' – '), 'tooltip-fact album-tooltip-source'));
    }
    tooltip.replaceChildren(fragment);
  }

  function placeTooltip(x, y) {
    const right = window.innerWidth - tooltip.offsetWidth - 10;
    const bottom = window.innerHeight - tooltip.offsetHeight - 10;
    const left = Math.max(10, Math.min(x + 14, right));
    const top = y + 18 <= bottom ? y + 18 : Math.max(10, y - tooltip.offsetHeight - 12);
    tooltip.style.transform = 'translate(' + left + 'px,' + top + 'px)';
  }

  function openEntryModal(entry, trigger) {
    hideTooltip();
    const item = entry.item;
    const figure = photoFigure(item, true);
    const heading = figure.querySelector('h2');
    heading.id = 'photo-heading';
    if (entry.title) heading.textContent = entry.title;
    const context = figure.querySelector('.photo-context');
    const contextLines = [];
    if (entry.eventLine && entry.eventLine !== heading.textContent) contextLines.push(entry.eventLine);
    if (entry.people.length) contextLines.push(albumPeopleSummary(entry.people, 12));
    if (contextLines.length) context.textContent = contextLines.join(' – ');
    else context.remove();

    const existingTexts = new Set(Array.from(figure.querySelectorAll('figcaption h2, figcaption p'),
      el => el.textContent.trim()));
    const figcaption = figure.querySelector('figcaption');
    const sourcesEl = figcaption.querySelector('.photo-sources');
    for (const extra of entry.captions) {
      if (!existingTexts.has(extra)) {
        const p = htmlElement('p', extra);
        if (sourcesEl) figcaption.insertBefore(p, sourcesEl);
        else figcaption.append(p);
        existingTexts.add(extra);
      }
    }

    if (item.pdf || item.downloadOnly) {
      const sheet = albumFolioIcon(item.pdf ? 'PDF' : item.downloadOnly.toUpperCase());
      sheet.classList.add('album-folio-preview');
      figure.prepend(sheet);
    }

    photoBody.replaceChildren(figure);
    linkPlaces(photoBody);
    trigger?.focus({preventScroll: true});
    photoViewer.showModal();
    photoViewer.scrollTop = 0;

    const image = figure.querySelector('img');
    if (image) {
      const checkSize = () => {
        if (image.isConnected && (image.naturalWidth > image.width || image.naturalHeight > image.height)) {
          enableScanZoom(image);
        }
      };
      if (image.complete) checkSize();
      else image.addEventListener('load', checkSize, {once: true});
    }
  }

  function mountNode(entry, slotIndex) {
    const slot = htmlElement('div', '', 'album-slot');
    const button = htmlElement('button', '', 'album-mount');
    button.type = 'button';
    button.dataset.kind = entry.kind;
    button.dataset.slot = String(slotIndex % 4);
    const labelParts = [];
    labelParts.push(entry.title || photoTitle(entry.item));
    if (entry.eventLine && entry.eventLine !== labelParts[0]) labelParts.push(entry.eventLine);
    if (entry.people.length) labelParts.push(albumPeopleSummary(entry.people, 3));
    button.setAttribute('aria-label', labelParts.join(' – '));
    button._albumEntry = entry;

    const frame = htmlElement('span', '', 'album-frame');
    if (entry.item.pdf || entry.item.downloadOnly) {
      button.classList.add('album-mount-folio');
      frame.append(albumFolioIcon(entry.item.pdf ? 'PDF' : entry.item.downloadOnly.toUpperCase()));
    } else {
      const img = htmlElement('img');
      img.alt = '';
      img.decoding = 'async';
      img.draggable = false;
      img.src = entry.item.url;
      if (entry.item.demo && !entry.item.path?.startsWith('documents/')) {
        img.classList.add('album-demo-portrait');
      }
      frame.append(img);
    }
    button.append(frame);
    button.addEventListener('click', () => openEntryModal(entry, button));
    slot.append(button);
    return slot;
  }

  function buildLeaf(pageEntries, pageNumber, side) {
    const leaf = htmlElement('section', '', 'album-leaf leaf-' + side);
    if (!pageEntries) {
      leaf.classList.add('album-leaf-blank');
      return leaf;
    }
    const grid = htmlElement('div', '', 'album-page-grid');
    grid.dataset.count = String(pageEntries.length);
    grid.dataset.side = side;
    pageEntries.forEach((entry, idx) => grid.append(mountNode(entry, idx)));
    leaf.append(grid);
    leaf.append(htmlElement('span', String(pageNumber), 'album-folio-number'));
    return leaf;
  }

  function buildFlyleaf() {
    const leaf = htmlElement('section', '', 'album-leaf leaf-left album-flyleaf');
    const plate = htmlElement('div', '', 'album-flyleaf-plate');
    const subject = (albumScope !== 'all' && albumScope !== 'view' && anchorId)
      ? personName(anchorId) : ui(scopeLabels[albumScope]);
    plate.append(htmlElement('p', subject || ui('Family album'), 'album-flyleaf-title'));
    if (albumScope !== 'all' && albumScope !== 'view' && anchorId) {
      const life = model.archive?.years?.[anchorId];
      const years = life ? [life.BIRT, life.DEAT].filter(Boolean).join('–') : '';
      const subtitle = [ui(scopeLabels[albumScope]), years].filter(Boolean).join(' – ');
      plate.append(htmlElement('p', subtitle, 'album-flyleaf-sub'));
    }
    leaf.append(plate);
    return leaf;
  }

  function prewarmNextSpread() {
    if (idleHandle) {
      if (typeof cancelIdleCallback === 'function') cancelIdleCallback(idleHandle);
      else clearTimeout(idleHandle);
      idleHandle = 0;
    }
    const count = totalSpreads();
    if (!count || currentSpread + 1 >= count) return;
    const nextPages = isTwoPage()
      ? [pages[(currentSpread + 1) * 2], pages[(currentSpread + 1) * 2 + 1]].filter(Boolean)
      : [pages[currentSpread + 1]].filter(Boolean);
    const items = nextPages.flat().map(e => e.item).filter(item => !item.pdf && !item.downloadOnly);
    if (!items.length) return;
    const run = () => {
      idleHandle = 0;
      if (!panel.open) return;
      for (const item of items) {
        const pre = new Image();
        pre.src = item.url;
      }
    };
    idleHandle = typeof requestIdleCallback === 'function'
      ? requestIdleCallback(run, {timeout: 600}) : setTimeout(run, 120);
  }

  function renderSpread(direction = 0) {
    hideTooltip();
    const count = totalSpreads();
    currentSpread = count ? Math.max(0, Math.min(count - 1, currentSpread)) : 0;
    const twoPage = isTwoPage();
    spread.classList.toggle('single-leaf', !twoPage);

    if (!pages.length) {
      const empty = htmlElement('div', '', 'album-empty');
      const needsPerson = albumScope !== 'all' && albumScope !== 'view' && !anchorId;
      empty.append(htmlElement('p', ui(needsPerson
        ? 'Select a person to view their album, or switch to Entire archive.'
        : 'No photos or documents match this selection.')));
      spread.replaceChildren(empty);
      summaryEl.textContent = countLabel(0, 'memory');
      pageLabel.value = '';
      slider.max = '0';
      slider.value = '0';
      slider.disabled = true;
      prevSide.disabled = nextSide.disabled = prevFoot.disabled = nextFoot.disabled = true;
      return;
    }

    const fragment = document.createDocumentFragment();
    let labelText = '';
    if (twoPage) {
      if (pages.length === 1) {
        fragment.append(buildFlyleaf(), buildLeaf(pages[0], 1, 'right'));
        labelText = uiMessage('Page {0} of {1}', 1, 1);
      } else {
        const leftIndex = currentSpread * 2;
        const rightIndex = leftIndex + 1;
        fragment.append(
          buildLeaf(pages[leftIndex], leftIndex + 1, 'left'),
          buildLeaf(pages[rightIndex] || null, rightIndex + 1, 'right')
        );
        labelText = rightIndex < pages.length
          ? uiMessage('Pages {0}–{1} of {2}', leftIndex + 1, rightIndex + 1, pages.length)
          : uiMessage('Page {0} of {1}', leftIndex + 1, pages.length);
      }
    } else {
      fragment.append(buildLeaf(pages[currentSpread], currentSpread + 1, 'single'));
      labelText = uiMessage('Page {0} of {1}', currentSpread + 1, pages.length);
    }
    spread.replaceChildren(fragment);

    const subject = (albumScope !== 'all' && albumScope !== 'view' && anchorId) ? personName(anchorId) : '';
    summaryEl.textContent = [subject, countLabel(entries.length, 'memory')].filter(Boolean).join(' – ');
    pageLabel.value = labelText;
    slider.max = String(Math.max(0, count - 1));
    slider.value = String(currentSpread);
    slider.disabled = count <= 1;
    const atStart = currentSpread <= 0;
    const atEnd = currentSpread >= count - 1;
    prevSide.disabled = prevFoot.disabled = atStart;
    nextSide.disabled = nextFoot.disabled = atEnd;

    if (direction) {
      clearTimeout(turnTimer);
      spread.classList.remove('turn-next', 'turn-prev');
      void spread.offsetWidth;
      spread.classList.add(direction > 0 ? 'turn-next' : 'turn-prev');
      turnTimer = setTimeout(() => spread.classList.remove('turn-next', 'turn-prev'), 280);
    }
    prewarmNextSpread();
  }

  function rebuildAlbum(preservePage = 0) {
    albumPicker.sync();
    updateScopeOptionLabels();
    scopeSelect.value = albumScope;
    filterSelect.value = albumFilter;
    entries = entriesFor(albumScope, anchorId, albumFilter);
    pages = paginateAlbumEntries(entries);
    currentSpread = isTwoPage() ? Math.floor(preservePage / 2) : preservePage;
    renderSpread(0);
  }

  function stepSpread(delta) {
    const count = totalSpreads();
    if (!count) return;
    const next = Math.max(0, Math.min(count - 1, currentSpread + delta));
    if (next === currentSpread) return;
    currentSpread = next;
    renderSpread(delta);
  }

  function open({personId, scope: requestedScope, filter: requestedFilter, trigger} = {}) {
    if (!available) return;
    anchorId = personId !== undefined ? personId : (getSelected() || getBranchOption()?.value || '');
    albumFilter = requestedFilter || 'all';
    albumScope = pickInitialScope(requestedScope);
    if (!panel.open) {
      trigger?.focus?.({preventScroll: true});
      panel.showModal();
    }
    rebuildAlbum(0);
  }

  openButton.onclick = () => open({trigger: openButton});
  scopeSelect.onchange = () => {
    albumScope = scopeSelect.value;
    rebuildAlbum(0);
  };
  filterSelect.onchange = () => {
    albumFilter = filterSelect.value;
    rebuildAlbum(0);
  };
  prevSide.onclick = prevFoot.onclick = () => stepSpread(-1);
  nextSide.onclick = nextFoot.onclick = () => stepSpread(1);
  slider.oninput = () => {
    const target = slider.valueAsNumber;
    if (target !== currentSpread) {
      const delta = target > currentSpread ? 1 : -1;
      currentSpread = target;
      renderSpread(delta);
    }
  };

  book.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || event.buttons) return;
    const button = event.target.closest('.album-mount');
    if (!button || !button._albumEntry?.hasMetadata) {
      hideTooltip();
      return;
    }
    if (button !== hoveredButton) {
      hoveredButton = button;
      fillTooltip(button._albumEntry);
      tooltip.hidden = false;
    }
    placeTooltip(event.clientX, event.clientY);
  });
  book.addEventListener('pointerleave', hideTooltip);
  book.addEventListener('focusin', event => {
    const button = event.target.closest('.album-mount');
    if (!button || !button._albumEntry?.hasMetadata || !button.matches(':focus-visible')) return;
    hoveredButton = button;
    fillTooltip(button._albumEntry);
    tooltip.hidden = false;
    const box = button.getBoundingClientRect();
    placeTooltip(box.left + box.width / 2, box.bottom);
  });
  book.addEventListener('focusout', event => {
    if (!event.relatedTarget || !book.contains(event.relatedTarget)) hideTooltip();
  });

  book.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch') {
      touchStart = {x: event.clientX, y: event.clientY};
    }
  }, {passive: true});
  book.addEventListener('pointerup', event => {
    if (!touchStart || event.pointerType !== 'touch') return;
    const dx = event.clientX - touchStart.x;
    const dy = event.clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      stepSpread(dx < 0 ? 1 : -1);
    }
  }, {passive: true});

  panel.addEventListener('keydown', event => {
    if (photoViewer.open) return;
    if (event.target.closest('input, select, textarea')) return;
    if (event.key === 'ArrowRight' || event.key === 'PageDown') {
      event.preventDefault();
      stepSpread(1);
    } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
      event.preventDefault();
      stepSpread(-1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      if (currentSpread > 0) { currentSpread = 0; renderSpread(-1); }
    } else if (event.key === 'End') {
      event.preventDefault();
      const last = totalSpreads() - 1;
      if (last > currentSpread) { currentSpread = last; renderSpread(1); }
    }
  });

  panel.addEventListener('click', event => {
    if (event.target !== panel) return;
    const box = panel.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) {
      panel.close();
    }
  });

  panel.addEventListener('close', () => {
    hideTooltip();
    albumPicker.close();
    clearTimeout(turnTimer);
    if (idleHandle) {
      if (typeof cancelIdleCallback === 'function') cancelIdleCallback(idleHandle);
      else clearTimeout(idleHandle);
      idleHandle = 0;
    }
    spread.replaceChildren();
  });

  const onLayoutChange = () => {
    if (!panel.open || !pages.length) return;
    const firstVisiblePage = isTwoPage() ? currentSpread : currentSpread * 2;
    currentSpread = isTwoPage() ? Math.floor(firstVisiblePage / 2) : Math.min(pages.length - 1, firstVisiblePage);
    renderSpread(0);
  };
  spreadMedia.addEventListener?.('change', onLayoutChange);

  return {
    open,
    hasPersonMedia,
    hasFamilyMedia,
    hasCoupleMedia,
    invalidate() {
      catalog = null;
      if (panel.open) {
        const firstPage = isTwoPage() ? currentSpread * 2 : currentSpread;
        rebuildAlbum(firstPage);
      }
    },
    refreshLanguage() {
      catalog = null;
      albumPicker.sync();
      if (panel.open) {
        const firstPage = isTwoPage() ? currentSpread * 2 : currentSpread;
        rebuildAlbum(firstPage);
      }
    }
  };
}

if (typeof module !== 'undefined') {
  module.exports = {
    hasAlbumMediaFile, albumFileKey, hasAnyAlbumMedia, buildAlbumCatalog,
    immediateFamilyIds, albumScopeMembers, collectAlbumEntries, paginateAlbumEntries, wireAlbum
  };
}
