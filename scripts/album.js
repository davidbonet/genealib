// Nostalgic physical photo and document album for browsing family memories.
// Checks mediaKey before url so lazy local object URLs are never created until
// an item is rendered on the active or immediate next spread.
function hasAlbumMediaFile(item) {
  return Boolean(item && (item.mediaKey || item.url));
}

function isStoryMediaItem(item) {
  return Boolean(item && (item.story || item.role === 'story' || /\.md$/i.test(item.path || item.filename || '')));
}

function normalizeMediaPath(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const clean = raw.replaceAll('\\', '/').replace(/^(\.\/)+/, '').trim();
  return /[^\x00-\x7f]/.test(clean) ? clean.normalize('NFC') : clean;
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
  const personStories = new Map();
  const familyStories = new Map();
  const collectionStories = [];
  const filePeople = new Map();
  const storyPeople = new Map();
  const visualByPath = new Map();
  const partnerFamilies = new Map();
  const childFamilies = new Map();
  let order = 0;

  function linkPersonKey(map, key, personId) {
    if (!key || !personId) return;
    let set = map.get(key);
    if (!set) map.set(key, set = new Set());
    set.add(personId);
  }

  function pushAttachment(visualTarget, storyTarget, item, ownerType, ownerId, noteText, ownerEvents, partners) {
    if (!hasAlbumMediaFile(item)) return;
    const key = albumFileKey(item);
    if (!key) return;
    const event = item.eventIndex != null ? ownerEvents?.[item.eventIndex] || null : null;
    const att = {item, fileKey: key, ownerType, ownerId, noteText: noteText || '', event, order: order++, partners};
    if (isStoryMediaItem(item)) {
      storyTarget.push(att);
      if (ownerType === 'person') linkPersonKey(storyPeople, key, ownerId);
      else if (partners) {
        for (const pid of partners) linkPersonKey(storyPeople, key, pid);
      }
      return;
    }
    visualTarget.push(att);
    if (ownerType === 'person') linkPersonKey(filePeople, key, ownerId);
    else if (partners) {
      for (const pid of partners) linkPersonKey(filePeople, key, pid);
    }
    const norm = normalizeMediaPath(item.path);
    if (norm && !item.pdf && !item.downloadOnly) {
      const prev = visualByPath.get(norm);
      if (!prev || albumItemRank(item) < albumItemRank(prev.item)) {
        visualByPath.set(norm, att);
      }
    }
  }

  for (const person of model.people || []) {
    const ownerEvents = eventsByOwner.get(person.id);
    const list = [];
    const stories = [];
    for (const item of person.media || []) {
      pushAttachment(list, stories, item, 'person', person.id, '', ownerEvents, null);
    }
    for (const note of person.notes || []) {
      for (const item of note.media || []) {
        pushAttachment(list, stories, item, 'person', person.id, note.text, ownerEvents, null);
      }
    }
    if (list.length) personRecords.set(person.id, list);
    if (stories.length) personStories.set(person.id, stories);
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
    const stories = [];
    for (const item of family.media || []) {
      pushAttachment(list, stories, item, 'family', family.id, '', ownerEvents, family.partners);
    }
    for (const note of family.notes || []) {
      for (const item of note.media || []) {
        pushAttachment(list, stories, item, 'family', family.id, note.text, ownerEvents, family.partners);
      }
    }
    if (list.length) familyRecords.set(family.id, list);
    if (stories.length) familyStories.set(family.id, stories);
  }

  for (const collection of model.collections || []) {
    for (const item of collection.media || []) {
      pushAttachment(collectionRecords, collectionStories, item, 'collection', collection.id || '', collection.title || '', null, null);
    }
    for (const note of collection.notes || []) {
      for (const item of note.media || []) {
        pushAttachment(collectionRecords, collectionStories, item, 'collection', collection.id || '', note.text, null, null);
      }
    }
  }

  return {
    model, eventsByOwner, personRecords, familyRecords, collectionRecords,
    personStories, familyStories, collectionStories,
    filePeople, storyPeople, visualByPath, partnerFamilies, childFamilies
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

function probeImageHeaderDimensions(bytes) {
  if (!bytes || bytes.length < 10) return null;
  // PNG: 8-byte signature + IHDR chunk (width at 16..19, height at 20..23).
  if (bytes.length >= 24 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    const width = ((bytes[16] << 24) | (bytes[17] << 16) | (bytes[18] << 8) | bytes[19]) >>> 0;
    const height = ((bytes[20] << 24) | (bytes[21] << 16) | (bytes[22] << 8) | bytes[23]) >>> 0;
    return width > 0 && height > 0 ? {width, height} : null;
  }
  // GIF: GIF87a / GIF89a logical screen width & height (little-endian uint16).
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) {
    const width = bytes[6] | (bytes[7] << 8);
    const height = bytes[8] | (bytes[9] << 8);
    return width > 0 && height > 0 ? {width, height} : null;
  }
  // WebP: RIFF....WEBP followed by VP8 , VP8L or VP8X chunk.
  if (bytes.length >= 30 &&
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) {
    const c0 = bytes[12], c1 = bytes[13], c2 = bytes[14], c3 = bytes[15];
    if (c0 === 0x56 && c1 === 0x50 && c2 === 0x38) {
      if (c3 === 0x20 && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
        const width = (bytes[26] | (bytes[27] << 8)) & 0x3fff;
        const height = (bytes[28] | (bytes[29] << 8)) & 0x3fff;
        return width > 0 && height > 0 ? {width, height} : null;
      }
      if (c3 === 0x4c && bytes[20] === 0x2f) {
        const b0 = bytes[21], b1 = bytes[22], b2 = bytes[23], b3 = bytes[24];
        const width = 1 + (b0 | ((b1 & 0x3f) << 8));
        const height = 1 + (((b1 & 0xc0) >> 6) | (b2 << 2) | ((b3 & 0x0f) << 10));
        return width > 0 && height > 0 ? {width, height} : null;
      }
      if (c3 === 0x58) {
        const width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
        const height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
        return width > 0 && height > 0 ? {width, height} : null;
      }
    }
    return null;
  }
  // JPEG: scan segments for APP1 EXIF Orientation (0x0112) and SOF0..SOF15.
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let pos = 2;
    let orientation = 1;
    while (pos + 1 < bytes.length) {
      if (bytes[pos] !== 0xff) break;
      while (pos < bytes.length && bytes[pos] === 0xff) pos++;
      if (pos >= bytes.length) break;
      const marker = bytes[pos++];
      if (marker === 0xd9 || marker === 0xda) break;
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) continue;
      if (pos + 2 > bytes.length) break;
      const segLen = (bytes[pos] << 8) | bytes[pos + 1];
      if (segLen < 2 || pos + segLen > bytes.length) break;
      if (marker === 0xe1 && segLen >= 16 &&
          bytes[pos + 2] === 0x45 && bytes[pos + 3] === 0x78 &&
          bytes[pos + 4] === 0x69 && bytes[pos + 5] === 0x66 &&
          bytes[pos + 6] === 0x00 && bytes[pos + 7] === 0x00) {
        const tiff = pos + 8;
        const end = pos + segLen;
        const le = bytes[tiff] === 0x49 && bytes[tiff + 1] === 0x49;
        const be = bytes[tiff] === 0x4d && bytes[tiff + 1] === 0x4d;
        if (le || be) {
          const u16 = off => le ? (bytes[off] | (bytes[off + 1] << 8)) : ((bytes[off] << 8) | bytes[off + 1]);
          const u32 = off => le
            ? ((bytes[off] | (bytes[off + 1] << 8) | (bytes[off + 2] << 16) | (bytes[off + 3] << 24)) >>> 0)
            : (((bytes[off] << 24) | (bytes[off + 1] << 16) | (bytes[off + 2] << 8) | bytes[off + 3]) >>> 0);
          const ifdOffset = u32(tiff + 4);
          const ifd = tiff + ifdOffset;
          if (ifd >= tiff && ifd + 2 <= end) {
            const count = u16(ifd);
            for (let i = 0; i < count; i++) {
              const entry = ifd + 2 + i * 12;
              if (entry + 12 > end) break;
              if (u16(entry) === 0x0112) {
                orientation = u16(entry + 8);
                break;
              }
            }
          }
        }
      } else if ((marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) ||
                 (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf)) {
        if (pos + 7 < bytes.length) {
          let height = (bytes[pos + 3] << 8) | bytes[pos + 4];
          let width = (bytes[pos + 5] << 8) | bytes[pos + 6];
          if (orientation >= 5 && orientation <= 8) [width, height] = [height, width];
          return width > 0 && height > 0 ? {width, height} : null;
        }
        return null;
      }
      pos += segLen;
    }
  }
  return null;
}

function decodeBase64Prefix(url, maxChars = 96) {
  if (typeof url !== 'string' || !url.startsWith('data:') || typeof atob !== 'function') return null;
  const comma = url.indexOf(',');
  if (comma < 0) return null;
  const raw = url.slice(comma + 1, comma + 1 + maxChars);
  const usable = raw.slice(0, raw.length - (raw.length % 4));
  if (!usable.length) return null;
  try {
    const bin = atob(usable);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

function isFullPageAlbumEntry(entry) {
  return Boolean(entry?.item?.pdf || entry?.item?.downloadOnly);
}

function clampAlbumAspect(ar) {
  if (!Number.isFinite(ar) || ar <= 0) return 0.78;
  return Math.max(0.24, Math.min(5.5, ar));
}

function evaluateAlbumLayout(layout, ars, pageAspect) {
  let layoutAr = 0.78;
  let gx = 0, gy = 0;
  let weights = null;
  let boxes = null;

  if (layout === 'single') {
    layoutAr = ars[0];
    boxes = [[1, 1]];
  } else if (layout === 'stack-2') {
    const h0 = 1 / ars[0], h1 = 1 / ars[1], H = h0 + h1;
    layoutAr = 1 / H;
    gy = 1;
    weights = {rows: [h0, h1]};
    boxes = [[1, h0 / H], [1, h1 / H]];
  } else if (layout === 'cols-2') {
    const W = ars[0] + ars[1];
    layoutAr = W;
    gx = 1;
    weights = {cols: [ars[0], ars[1]]};
    boxes = [[ars[0] / W, 1], [ars[1] / W, 1]];
  } else if (layout === 'stack-3') {
    const h0 = 1 / ars[0], h1 = 1 / ars[1], h2 = 1 / ars[2], H = h0 + h1 + h2;
    layoutAr = 1 / H;
    gy = 2;
    weights = {rows: [h0, h1, h2]};
    boxes = [[1, h0 / H], [1, h1 / H], [1, h2 / H]];
  } else if (layout === 'top1-bot2') {
    const hTop = 1 / ars[0], rBot = ars[1] + ars[2], hBot = 1 / rBot, H = hTop + hBot;
    layoutAr = 1 / H;
    gx = 1; gy = 1;
    weights = {rows: [hTop, hBot], bot: [ars[1], ars[2]]};
    boxes = [[1, hTop / H], [ars[1] / rBot, hBot / H], [ars[2] / rBot, hBot / H]];
  } else if (layout === 'top2-bot1') {
    const rTop = ars[0] + ars[1], hTop = 1 / rTop, hBot = 1 / ars[2], H = hTop + hBot;
    layoutAr = 1 / H;
    gx = 1; gy = 1;
    weights = {rows: [hTop, hBot], top: [ars[0], ars[1]]};
    boxes = [[ars[0] / rTop, hTop / H], [ars[1] / rTop, hTop / H], [1, hBot / H]];
  } else if (layout === 'left1-right2') {
    const wLeft = ars[0], invR = 1 / ars[1] + 1 / ars[2], wRight = 1 / invR, W = wLeft + wRight;
    layoutAr = W;
    gx = 1; gy = 1;
    weights = {cols: [wLeft, wRight], right: [1 / ars[1], 1 / ars[2]]};
    boxes = [[wLeft / W, 1], [wRight / W, (1 / ars[1]) / invR], [wRight / W, (1 / ars[2]) / invR]];
  } else if (layout === 'left2-right1') {
    const invL = 1 / ars[0] + 1 / ars[1], wLeft = 1 / invL, wRight = ars[2], W = wLeft + wRight;
    layoutAr = W;
    gx = 1; gy = 1;
    weights = {cols: [wLeft, wRight], left: [1 / ars[0], 1 / ars[1]]};
    boxes = [[wLeft / W, (1 / ars[0]) / invL], [wLeft / W, (1 / ars[1]) / invL], [wRight / W, 1]];
  } else if (layout === 'grid-2x2') {
    const rTop = ars[0] + ars[1], rBot = ars[2] + ars[3];
    const hTop = 1 / rTop, hBot = 1 / rBot, H = hTop + hBot;
    layoutAr = 1 / H;
    gx = 1; gy = 1;
    weights = {rows: [hTop, hBot], top: [ars[0], ars[1]], bot: [ars[2], ars[3]]};
    boxes = [
      [ars[0] / rTop, hTop / H], [ars[1] / rTop, hTop / H],
      [ars[2] / rBot, hBot / H], [ars[3] / rBot, hBot / H]
    ];
  }

  const relW = Math.min(1, layoutAr / pageAspect);
  const relH = Math.min(1, pageAspect / layoutAr);
  const fill = relW * relH;
  let minShare = 1, minW = 1, minH = 1;
  for (const [wf, hf] of boxes) {
    const share = wf * hf;
    if (share < minShare) minShare = share;
    const iw = relW * wf, ih = relH * hf;
    if (iw < minW) minW = iw;
    if (ih < minH) minH = ih;
  }
  return {layout, layoutAr, gx, gy, weights, fill, minShare, minItemArea: fill * minShare, minW, minH};
}

function bestAlbumPageLayout(slice, pageAspect) {
  const k = slice.length;
  const ars = slice.map(e => clampAlbumAspect(e.ar));
  const candidates = k === 1 ? ['single']
    : k === 2 ? ['stack-2', 'cols-2']
    : k === 3 ? ['top1-bot2', 'top2-bot1', 'stack-3', 'left1-right2', 'left2-right1']
    : ['grid-2x2'];

  let best = null;
  for (const name of candidates) {
    const ev = evaluateAlbumLayout(name, ars, pageAspect);
    if (k === 2 && ev.minShare < 0.18) continue;
    if (k === 3 && (ev.minShare < 0.14 || ev.minItemArea < 0.11 || ev.minW < 0.25 || ev.minH < 0.18)) continue;
    if (k === 4 && (ev.minShare < 0.14 || ev.minItemArea < 0.11 || ev.minW < 0.28 || ev.minH < 0.24)) continue;
    const waste = 1 - ev.fill;
    const score = 0.34 + k * (0.85 * waste + 1.6 * waste * waste);
    if (!best || score < best.cost) {
      best = {...ev, cost: score};
    }
  }
  return best;
}

function packImageRun(run, pageAspect) {
  const n = run.length;
  if (!n) return [];
  const dp = new Array(n + 1).fill(Infinity);
  const choice = new Array(n + 1).fill(null);
  dp[0] = 0;

  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(dp[i])) continue;
    const maxK = Math.min(4, n - i);
    for (let k = 1; k <= maxK; k++) {
      const slice = run.slice(i, i + k);
      const cand = bestAlbumPageLayout(slice, pageAspect);
      if (!cand) continue;
      const total = dp[i] + cand.cost;
      if (total < dp[i + k]) {
        dp[i + k] = total;
        choice[i + k] = {prev: i, slice, cand};
      }
    }
  }

  const pages = [];
  let cursor = n;
  while (cursor > 0 && choice[cursor]) {
    const {prev, slice, cand} = choice[cursor];
    pages.push({
      entries: slice,
      layout: cand.layout,
      layoutAr: cand.layoutAr,
      gx: cand.gx,
      gy: cand.gy,
      weights: cand.weights
    });
    cursor = prev;
  }
  pages.reverse();
  return pages;
}

function paginateAlbumEntries(entries, pageAspect = 0.74) {
  if (!entries || !entries.length) return [];
  const aspect = Math.max(0.55, Math.min(1.05, Number.isFinite(pageAspect) ? pageAspect : 0.74));
  const pages = [];
  let run = [];

  const flushRun = () => {
    if (!run.length) return;
    pages.push(...packImageRun(run, aspect));
    run = [];
  };

  for (const entry of entries) {
    if (isFullPageAlbumEntry(entry)) {
      flushRun();
      pages.push({
        entries: [entry],
        layout: 'single',
        layoutAr: clampAlbumAspect(entry.ar || 0.71),
        gx: 0,
        gy: 0,
        weights: null
      });
    } else {
      run.push(entry);
    }
  }
  flushRun();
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

function albumDocSheet(label) {
  const wrap = htmlElement('span', '', 'album-doc-sheet');
  wrap.setAttribute('aria-hidden', 'true');
  wrap.append(
    htmlElement('span', '', 'album-doc-lines'),
    htmlElement('span', label, 'album-doc-ext')
  );
  return wrap;
}

async function readAlbumPdfBytes(item) {
  if (typeof attachmentFiles !== 'undefined') {
    const file = attachmentFiles.get(item);
    if (file && typeof file.arrayBuffer === 'function') {
      return new Uint8Array(await file.arrayBuffer());
    }
  }
  const url = item?.url;
  if (typeof url === 'string' && url.startsWith('data:')) {
    const comma = url.indexOf(',');
    if (comma >= 0 && typeof atob === 'function') {
      const bin = atob(url.slice(comma + 1));
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
  }
  return null;
}

async function readStoryText(item) {
  if (!item) return '';
  if (typeof item.storyText === 'string') return item.storyText;
  if (typeof attachmentFiles !== 'undefined') {
    const file = attachmentFiles.get(item);
    if (file && typeof file.text === 'function') {
      try { return await file.text(); } catch { /* fall through */ }
    }
  }
  const url = item.url;
  if (typeof url === 'string' && url.startsWith('data:')) {
    const comma = url.indexOf(',');
    if (comma >= 0) {
      const header = url.slice(5, comma);
      const payload = url.slice(comma + 1);
      try {
        if (/;base64/i.test(header) && typeof atob === 'function') {
          const bin = atob(payload);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          return new TextDecoder('utf-8').decode(bytes);
        }
        return decodeURIComponent(payload);
      } catch {
        return '';
      }
    }
  }
  return '';
}

function parseStoryInline(text, fnState = null, allowNewFn = true) {
  const runs = [];
  if (!text) return runs;
  const pattern = /\[\^([^\]]+)\]|`([^`]+)`|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g;
  let last = 0;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) runs.push({type: 'text', text: text.slice(last, match.index)});
    if (match[1] !== undefined) {
      const id = match[1].trim();
      if (fnState && allowNewFn && id) {
        let num = fnState.numbers.get(id);
        if (!num) {
          num = fnState.order.length + 1;
          fnState.numbers.set(id, num);
          fnState.order.push(id);
        }
        runs.push({type: 'fn', id, num});
      } else {
        runs.push({type: 'text', text: match[0]});
      }
    } else if (match[2] !== undefined) {
      runs.push({type: 'code', text: match[2]});
    } else if (match[3] !== undefined) {
      runs.push({type: 'strong', text: match[3]});
    } else if (match[4] !== undefined) {
      runs.push({type: 'em', text: match[4]});
    } else if (match[5] !== undefined && match[6] !== undefined) {
      runs.push({type: 'link', text: match[5], href: match[6]});
    }
    last = match.index + match[0].length;
  }
  if (last < text.length) runs.push({type: 'text', text: text.slice(last)});
  return runs;
}

function storyPlainRunsText(runs) {
  return (runs || []).map(r => (r.type === 'fn' ? '' : r.text || '')).join('').replace(/\s+/g, ' ').trim();
}

function parseStoryMarkdown(markdown, fallbackTitle = '') {
  const normalized = String(markdown || '').replace(/\r\n?/g, '\n');
  const rawLines = normalized.split('\n');
  const rawDefs = new Map();
  const bodyLines = [];
  let activeDef = null;

  for (const line of rawLines) {
    const defMatch = /^\[\^([^\]]+)\]:[ \t]*(.*)$/.exec(line);
    if (defMatch) {
      activeDef = defMatch[1].trim();
      rawDefs.set(activeDef, defMatch[2].trim());
      continue;
    }
    if (activeDef !== null) {
      const contMatch = /^(?: {2,}|\t)(.+)$/.exec(line);
      if (contMatch) {
        const prev = rawDefs.get(activeDef);
        rawDefs.set(activeDef, prev ? prev + ' ' + contMatch[1].trim() : contMatch[1].trim());
        continue;
      }
      if (!line.trim()) {
        activeDef = null;
        continue;
      }
      activeDef = null;
    }
    bodyLines.push(line);
  }

  const rawBlocks = [];
  let paraBuf = [];
  let quoteBuf = [];
  const flushPara = () => {
    if (paraBuf.length) {
      rawBlocks.push({kind: 'para', lines: paraBuf});
      paraBuf = [];
    }
  };
  const flushQuote = () => {
    if (quoteBuf.length) {
      rawBlocks.push({kind: 'quote', lines: quoteBuf});
      quoteBuf = [];
    }
  };

  for (const rawLine of bodyLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushPara();
      flushQuote();
      continue;
    }
    if (/^(?:---+|\*\*\*+)$/.test(trimmed)) {
      flushPara();
      flushQuote();
      rawBlocks.push({kind: 'rule'});
      continue;
    }
    const headingMatch = /^(#{1,3})[ \t]+(.+?)[ \t]*#*$/.exec(trimmed);
    if (headingMatch) {
      flushPara();
      flushQuote();
      rawBlocks.push({kind: 'heading', level: headingMatch[1].length, text: headingMatch[2].trim()});
      continue;
    }
    const imgMatch = /^!\[([^\]]*)\]\((?:<([^>]+)>|([^)"]+?))(?:\s+"([^"]*)")?\)$/.exec(trimmed);
    if (imgMatch) {
      flushPara();
      flushQuote();
      const rawSrc = (imgMatch[2] || imgMatch[3] || '').trim();
      rawBlocks.push({kind: 'figure', alt: imgMatch[1].trim(), src: rawSrc, title: (imgMatch[4] || '').trim()});
      continue;
    }
    if (trimmed.startsWith('>')) {
      flushPara();
      quoteBuf.push(trimmed.replace(/^>[ \t]?/, ''));
      continue;
    }
    flushQuote();
    paraBuf.push(trimmed);
  }
  flushPara();
  flushQuote();

  let title = '';
  let subtitle = '';
  let sawTitle = false;
  let expectingSubtitle = false;
  let afterBreak = false;
  let hasLeadPara = false;
  const fnState = {numbers: new Map(), order: []};
  const blocks = [];

  for (const block of rawBlocks) {
    if (block.kind === 'heading' && block.level === 1 && !sawTitle && !blocks.length) {
      title = block.text;
      sawTitle = true;
      expectingSubtitle = true;
      continue;
    }
    if (expectingSubtitle) {
      expectingSubtitle = false;
      if (block.kind === 'para' && block.lines.length === 1) {
        const subMatch = /^\*([^*\n]+)\*$|^_([^_\n]+)_$/.exec(block.lines[0]);
        if (subMatch) {
          subtitle = (subMatch[1] || subMatch[2]).trim();
          continue;
        }
      }
    }
    if (block.kind === 'heading') {
      blocks.push({type: 'heading', level: Math.max(2, block.level), runs: parseStoryInline(block.text, fnState)});
      afterBreak = true;
    } else if (block.kind === 'rule') {
      blocks.push({type: 'rule'});
      afterBreak = true;
    } else if (block.kind === 'figure') {
      const caption = block.alt || block.title;
      blocks.push({
        type: 'figure',
        src: block.src,
        caption,
        captionRuns: parseStoryInline(caption, fnState)
      });
    } else if (block.kind === 'quote') {
      const text = block.lines.join(' ').replace(/\s+/g, ' ').trim();
      blocks.push({type: 'blockquote', runs: parseStoryInline(text, fnState)});
      afterBreak = false;
    } else if (block.kind === 'para') {
      const text = block.lines.join(' ').replace(/\s+/g, ' ').trim();
      if (!text) continue;
      const runs = parseStoryInline(text, fnState);
      const firstText = storyPlainRunsText(runs);
      const canDropCap = !hasLeadPara && /^\p{L}/u.test(firstText);
      const isLead = canDropCap;
      if (!hasLeadPara) hasLeadPara = true;
      blocks.push({type: 'paragraph', runs, isLead, afterBreak: !isLead && afterBreak});
      afterBreak = false;
    }
  }

  const footnotes = [];
  for (let i = 0; i < fnState.order.length; i++) {
    const id = fnState.order[i];
    const defText = rawDefs.get(id) || '';
    const runs = parseStoryInline(defText, null, false);
    footnotes.push({num: i + 1, id, runs, plainText: storyPlainRunsText(runs) || defText});
  }

  return {
    title: title || fallbackTitle || '',
    subtitle,
    blocks,
    footnotes
  };
}

function tokenizeStoryRuns(runs) {
  const tokens = [];
  for (const run of runs || []) {
    if (run.type === 'fn') {
      if (tokens.length) {
        if (!tokens[tokens.length - 1].fns) tokens[tokens.length - 1].fns = [];
        tokens[tokens.length - 1].fns.push({num: run.num, id: run.id});
      } else {
        tokens.push({type: 'text', text: '', space: '', fns: [{num: run.num, id: run.id}]});
      }
      continue;
    }
    const raw = run.text || '';
    if (!raw) continue;
    const parts = raw.match(/\S+\s*|\s+/g) || [raw];
    for (const part of parts) {
      if (/^\s+$/.test(part)) {
        if (tokens.length) tokens[tokens.length - 1].space += part;
        continue;
      }
      const m = /^(\S+)(\s*)$/.exec(part);
      const word = m ? m[1] : part;
      const space = m ? m[2] : '';
      tokens.push({type: run.type, text: word, space, href: run.href || '', fns: null});
    }
  }
  return tokens;
}

function isNarrativeBiographyNote(text, minLength = 60) {
  if (!text || typeof text !== 'string') return false;
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length < minLength) return false;
  if (/^(?:SHA-256|Pàgines originals|Procedència|Nota tècnica):/i.test(clean)) return false;
  return true;
}

function buildSynthesizedStory(person, catalog, {peopleById, personName, birthYears} = {}) {
  const model = catalog.model;
  const rawNotes = [];
  const seenText = new Set();
  const pushNote = note => {
    const clean = (note?.text || '').trim();
    if (!isNarrativeBiographyNote(clean, 60) || seenText.has(clean)) return;
    seenText.add(clean);
    rawNotes.push(note);
  };
  for (const note of person.notes || []) pushNote(note);
  for (const fid of catalog.partnerFamilies.get(person.id) || []) {
    const fam = model.familiesById?.get(fid) || (model.families || []).find(f => f.id === fid);
    for (const note of fam?.notes || []) pushNote(note);
  }
  if (!rawNotes.length) return null;

  const events = catalog.eventsByOwner.get(person.id) || [];
  const birt = events.find(e => e.tag === 'BIRT');
  const deat = events.find(e => e.tag === 'DEAT');
  const life = model.archive?.years?.[person.id];
  const yearsText = life ? [life.BIRT, life.DEAT].filter(Boolean).join('–') : '';
  const placeText = [birt?.place, deat?.place].filter((p, idx, arr) => p && arr.indexOf(p) === idx).slice(0, 2).join(', ');
  const subtitle = [placeText, yearsText].filter(Boolean).join(', ');

  const footnotes = [];
  const fnIndex = new Map();
  const addRef = ref => {
    const clean = (ref || '').trim();
    if (!clean) return null;
    if (fnIndex.has(clean)) return fnIndex.get(clean);
    const num = footnotes.length + 1;
    fnIndex.set(clean, num);
    footnotes.push({num, id: String(num), runs: [{type: 'text', text: clean}], plainText: clean});
    return num;
  };

  const paraBlocks = [];
  for (const note of rawNotes) {
    const chunks = note.text.split(/\n+/).map(s => s.trim()).filter(Boolean);
    const noteRefs = (note.refs || []).map(addRef).filter(Boolean);
    for (let i = 0; i < chunks.length; i++) {
      const runs = [{type: 'text', text: chunks[i]}];
      if (i === chunks.length - 1) {
        for (const num of noteRefs) runs.push({type: 'fn', id: String(num), num});
      }
      const isLead = !paraBlocks.length && /^\p{L}/u.test(chunks[i]);
      paraBlocks.push({type: 'paragraph', runs, isLead, afterBreak: false});
    }
  }

  const visualEntries = collectAlbumEntries(catalog, {
    people: new Set([person.id]),
    families: new Set(catalog.partnerFamilies.get(person.id) || []),
    includeCollections: false
  }, {scope: 'person', filter: 'all', peopleById, personName, birthYears})
    .filter(e => !e.item.pdf && !e.item.downloadOnly && e.kind !== 'arms');

  const blocks = [];
  const illustrations = visualEntries.slice(0, 2);
  let illusIdx = 0;
  for (let i = 0; i < paraBlocks.length; i++) {
    blocks.push(paraBlocks[i]);
    if (illusIdx < illustrations.length && ((i === 0 && paraBlocks.length >= 2) || (i === 2 && illusIdx === 1))) {
      const entry = illustrations[illusIdx++];
      const cap = [entry.title, entry.eventLine && entry.eventLine !== entry.title ? entry.eventLine : '']
        .filter(Boolean).join('. ');
      blocks.push({
        type: 'figure',
        src: entry.item.path || '',
        caption: cap,
        captionRuns: [{type: 'text', text: cap}],
        entry
      });
    }
  }
  if (illusIdx === 0 && illustrations.length) {
    const entry = illustrations[0];
    const cap = [entry.title, entry.eventLine && entry.eventLine !== entry.title ? entry.eventLine : '']
      .filter(Boolean).join('. ');
    blocks.push({
      type: 'figure',
      src: entry.item.path || '',
      caption: cap,
      captionRuns: [{type: 'text', text: cap}],
      entry
    });
  }

  const year = (typeof birthYears?.get === 'function' ? birthYears.get(person.id) : null) ??
    extractTextYear(subtitle) ?? Infinity;
  return {
    fileKey: 'bio-story:' + person.id,
    kind: 'synthesized',
    item: null,
    title: person.name,
    people: [{id: person.id, name: person.name}],
    directAnchor: true,
    sortYear: year,
    order: 0,
    parsed: {title: person.name, subtitle, blocks, footnotes}
  };
}

function collectAlbumStories(catalog, members, {
  scope = 'all', anchorId = '', peopleById = null, personName = null, birthYears = null,
  includeSynthesized = true
} = {}) {
  const raw = [];
  for (const pid of members.people || []) {
    const list = catalog.personStories?.get(pid);
    if (list) raw.push(...list);
  }
  for (const fid of members.families || []) {
    const list = catalog.familyStories?.get(fid);
    if (list) raw.push(...list);
  }
  if (members.includeCollections && catalog.collectionStories?.length) {
    raw.push(...catalog.collectionStories);
  }

  const nameOf = id => (personName && personName(id)) || peopleById?.get(id)?.name || '';
  if (raw.length) {
    const groups = new Map();
    const anchorFamilies = anchorId ? (catalog.partnerFamilies.get(anchorId) || new Set()) : new Set();
    for (const att of raw) {
      let group = groups.get(att.fileKey);
      if (!group) {
        group = {
          fileKey: att.fileKey,
          kind: 'markdown',
          item: att.item,
          title: (att.item.title || '').trim(),
          order: att.order,
          inScopePeople: new Set(),
          directAnchor: false,
          titleYear: extractTextYear(att.item.title || '')
        };
        groups.set(att.fileKey, group);
      }
      if (!group.title && att.item.title) group.title = att.item.title.trim();
      const y = extractTextYear(att.item.title || '');
      if (y !== null && (group.titleYear === null || y < group.titleYear)) group.titleYear = y;
      if (att.ownerType === 'person') {
        group.inScopePeople.add(att.ownerId);
        if (anchorId && att.ownerId === anchorId) group.directAnchor = true;
      } else if (att.partners) {
        if (anchorId && anchorFamilies.has(att.ownerId)) group.directAnchor = true;
        for (const pid of att.partners) {
          if (members.people?.has(pid)) group.inScopePeople.add(pid);
        }
      }
    }

    const stories = [];
    for (const group of groups.values()) {
      const peopleIds = [...group.inScopePeople];
      for (const pid of catalog.storyPeople?.get(group.fileKey) || []) {
        if (!group.inScopePeople.has(pid)) peopleIds.push(pid);
      }
      const people = [];
      const seen = new Set();
      for (const pid of peopleIds) {
        const name = nameOf(pid);
        if (name && !seen.has(name)) {
          seen.add(name);
          people.push({id: pid, name});
        }
      }
      let sortYear = group.titleYear;
      if (sortYear === null && birthYears) {
        let minBirth = Infinity;
        for (const pid of peopleIds) {
          const y = birthYears.get(pid);
          if (typeof y === 'number' && y < minBirth) minBirth = y;
        }
        if (minBirth < Infinity) sortYear = minBirth;
      }
      stories.push({
        fileKey: group.fileKey,
        kind: 'markdown',
        item: group.item,
        title: group.title || group.item.filename || '',
        people,
        directAnchor: group.directAnchor,
        sortYear: sortYear ?? Infinity,
        order: group.order,
        parsed: null
      });
    }

    stories.sort((a, b) => {
      if (scope === 'person' && anchorId && a.directAnchor !== b.directAnchor) {
        return a.directAnchor ? -1 : 1;
      }
      return (a.sortYear - b.sortYear) || (a.order - b.order);
    });
    return stories;
  }

  if (!includeSynthesized) return [];

  // Fallback when no linked Markdown stories exist in the current scope:
  // synthesize printed-book biography chapters from substantive GEDCOM notes.
  const orderedIds = [];
  if (anchorId && members.people?.has(anchorId)) orderedIds.push(anchorId);
  for (const pid of members.people || []) {
    if (pid !== anchorId) orderedIds.push(pid);
  }
  const limit = scope === 'person' ? 1 : scope === 'family' ? 6 : 12;
  const synthesized = [];
  for (const pid of orderedIds) {
    const person = peopleById?.get(pid) || (catalog.model?.people || []).find(p => p.id === pid);
    if (!person) continue;
    const chapter = buildSynthesizedStory(person, catalog, {peopleById, personName, birthYears});
    if (chapter) {
      chapter.order = synthesized.length;
      synthesized.push(chapter);
      if (synthesized.length >= limit) break;
    }
  }
  if (scope !== 'person') {
    synthesized.sort((a, b) => (a.sortYear - b.sortYear) || (a.order - b.order));
  }
  return synthesized;
}

function wireAlbum({
  model, fullGraph, getDiagramView, getSelected, getBranchOption, getScope,
  isComparison, isLineage, currentPeople, allPersonIds, getExcludeInLaws,
  peopleOptions, peopleById, personName, birthYears, wirePersonPicker,
  photoViewer, photoBody, enableScanZoom, linkPlaces,
  toggleFullscreen, syncFullscreenState
}) {
  const openButton = document.getElementById('open-album');
  const panel = document.getElementById('album-panel');
  if (!openButton || !panel) {
    return {
      open() {}, refreshLanguage() {}, invalidate() {},
      hasPersonMedia: () => false, hasFamilyMedia: () => false, hasCoupleMedia: () => false,
      hasPersonStory: () => false, hasFamilyStory: () => false, hasCoupleStory: () => false
    };
  }
  const available = Boolean(model.privateEdition && hasAnyAlbumMedia(model));
  openButton.hidden = !available;

  const summaryEl = document.getElementById('album-summary');
  const personGroup = document.getElementById('album-person-group');
  const scopeSelect = document.getElementById('album-scope');
  const filterSelect = document.getElementById('album-filter');
  const fullscreenBtn = document.getElementById('album-fullscreen');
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

  const dimensionCache = new Map();
  const pdfPageCache = new Map();
  const pdfRenderInflight = new Map();
  const storyTextCache = new Map();
  const storyParsedCache = new Map();
  const storyInlineCache = new Map();

  let catalog = null;
  let anchorId = '';
  let albumScope = 'all';
  let albumFilter = 'all';
  let entries = [];
  let stories = [];
  let pages = [];
  let currentSpread = 0;
  let hoveredButton = null;
  let flipRaf = 0;
  let flipTimer = 0;
  let idleHandle = 0;
  let resizeTimer = 0;
  let lastBookSize = '';
  let touchStart = null;
  let buildToken = 0;
  const spreadMedia = typeof window.matchMedia === 'function'
    ? window.matchMedia('(min-width: 52rem)') : {matches: true};
  const reducedMotionMedia = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)') : {matches: false};
  const isTwoPage = () => Boolean(spreadMedia.matches);

  function ensureCatalog() {
    if (!catalog) catalog = buildAlbumCatalog(model);
    return catalog;
  }

  function currentLeafAspect() {
    const bw = book.clientWidth;
    const bh = book.clientHeight;
    if (bw > 80 && bh > 80) {
      const innerW = isTwoPage() ? (bw - 22) / 2 - 24 : (bw - 22) - 24;
      const innerH = bh - 16 - 32;
      if (innerW > 40 && innerH > 40) {
        return Math.max(0.55, Math.min(1.05, innerW / innerH));
      }
    }
    return 0.74;
  }

  function probeEntrySync(entry) {
    const cached = dimensionCache.get(entry.fileKey);
    if (cached) {
      entry.ar = cached.ar;
      return true;
    }
    if (isFullPageAlbumEntry(entry)) {
      entry.ar = 0.71;
      return true;
    }
    const item = entry.item;
    if (item.demo && typeof item.url === 'string' && item.url.startsWith('data:')) {
      const bytes = decodeBase64Prefix(item.url, 96);
      const dims = probeImageHeaderDimensions(bytes);
      if (dims) {
        const info = {width: dims.width, height: dims.height, ar: dims.width / dims.height};
        dimensionCache.set(entry.fileKey, info);
        entry.ar = info.ar;
        return true;
      }
    }
    if (typeof attachmentFiles === 'undefined' || !attachmentFiles.get(item)) {
      const url = typeof item.url === 'string' ? item.url : '';
      if (url.startsWith('data:')) {
        const bytes = decodeBase64Prefix(url, 8192);
        const dims = probeImageHeaderDimensions(bytes);
        if (dims) {
          const info = {width: dims.width, height: dims.height, ar: dims.width / dims.height};
          dimensionCache.set(entry.fileKey, info);
          entry.ar = info.ar;
          return true;
        }
      }
      entry.ar = 0.78;
      return true;
    }
    return false;
  }

  async function probeEntryFile(entry) {
    const file = typeof attachmentFiles !== 'undefined' ? attachmentFiles.get(entry.item) : null;
    if (!file || typeof file.slice !== 'function') {
      entry.ar = 0.78;
      return;
    }
    try {
      let bytes = new Uint8Array(await file.slice(0, 65536).arrayBuffer());
      let dims = probeImageHeaderDimensions(bytes);
      if (!dims && file.size > 65536 && bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xd8) {
        bytes = new Uint8Array(await file.slice(0, 524288).arrayBuffer());
        dims = probeImageHeaderDimensions(bytes);
      }
      if (dims) {
        const info = {width: dims.width, height: dims.height, ar: dims.width / dims.height};
        dimensionCache.set(entry.fileKey, info);
        entry.ar = info.ar;
        return;
      }
    } catch { /* Fall back to default aspect ratio if file read fails. */ }
    entry.ar = 0.78;
  }

  async function ensureEntryDimensions(list) {
    const pending = [];
    for (const entry of list) {
      if (!probeEntrySync(entry)) pending.push(entry);
    }
    if (!pending.length) return;
    let cursor = 0;
    const workers = Math.min(24, pending.length);
    async function worker() {
      while (cursor < pending.length) {
        const entry = pending[cursor++];
        if (!dimensionCache.has(entry.fileKey)) {
          await probeEntryFile(entry);
        } else {
          entry.ar = dimensionCache.get(entry.fileKey).ar;
        }
      }
    }
    await Promise.all(Array.from({length: workers}, worker));
  }

  async function renderPdfPageImage(item, pageNum = 1, targetMax = 1400) {
    if (!item?.pdf || typeof pdfjsLib === 'undefined') return null;
    const key = albumFileKey(item) + '|' + pageNum + '|' + targetMax;
    if (pdfPageCache.has(key)) return pdfPageCache.get(key);
    if (pdfRenderInflight.has(key)) return pdfRenderInflight.get(key);

    const promise = (async () => {
      let doc = null;
      try {
        const bytes = await readAlbumPdfBytes(item);
        if (!bytes || !bytes.length) return null;
        const loadingTask = pdfjsLib.getDocument({
          data: bytes,
          isEvalSupported: false,
          disableFontFace: true,
          useSystemFonts: true
        });
        doc = await loadingTask.promise;
        const numPages = doc.numPages || 1;
        const safePage = Math.max(1, Math.min(numPages, pageNum));
        const page = await doc.getPage(safePage);
        const base = page.getViewport({scale: 1});
        const longest = Math.max(base.width, base.height, 1);
        const scale = Math.min(3, Math.max(0.5, targetMax / longest));
        const viewport = page.getViewport({scale});
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(viewport.width));
        canvas.height = Math.max(1, Math.round(viewport.height));
        const ctx = canvas.getContext('2d', {alpha: false});
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({canvasContext: ctx, viewport}).promise;
        page.cleanup?.();

        let url = '';
        if (typeof canvas.toBlob === 'function' && typeof createTrackedObjectUrl === 'function') {
          const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
          if (blob) url = createTrackedObjectUrl(blob);
        }
        if (!url) url = canvas.toDataURL('image/png');
        const rendered = {
          url,
          width: canvas.width,
          height: canvas.height,
          ar: canvas.width / canvas.height,
          numPages,
          pageNum: safePage
        };
        pdfPageCache.set(key, rendered);
        return rendered;
      } catch {
        return null;
      } finally {
        try { await doc?.destroy(); } catch { /* ignore */ }
        pdfRenderInflight.delete(key);
      }
    })();

    pdfRenderInflight.set(key, promise);
    return promise;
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
    if (filter === 'stories') {
      return collectAlbumStories(cat, members, {
        scope, anchorId: personId, peopleById, personName, birthYears, includeSynthesized: true
      });
    }
    return collectAlbumEntries(cat, members, {
      scope, filter, peopleById, personName, birthYears
    });
  }

  function storiesFor(scope, personId, includeSynthesized = true) {
    const cat = ensureCatalog();
    const members = albumScopeMembers(scope, personId, scopeContext());
    return collectAlbumStories(cat, members, {
      scope, anchorId: personId, peopleById, personName, birthYears, includeSynthesized
    });
  }

  function scopeItemCount(scope, personId, filter) {
    if (filter === 'stories') return storiesFor(scope, personId, true).length;
    if (filter === 'all') {
      return storiesFor(scope, personId, false).length + entriesFor(scope, personId, 'all').length;
    }
    return entriesFor(scope, personId, filter).length;
  }

  function hasNarrativeBio(id) {
    const person = peopleById?.get(id);
    if (!person) return false;
    return (person.notes || []).some(n => isNarrativeBiographyNote(n.text, 220));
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

  function hasPersonStory(id) {
    if (!available || !id) return false;
    const cat = ensureCatalog();
    if (cat.personStories.has(id)) return true;
    for (const fid of cat.partnerFamilies.get(id) || []) {
      if (cat.familyStories.has(fid)) return true;
    }
    return hasNarrativeBio(id);
  }

  function hasFamilyStory(id) {
    if (!available || !id) return false;
    const cat = ensureCatalog();
    const view = getDiagramView();
    const members = albumScopeMembers('family', id, {
      model, fullGraph, familiesList: view.families, allPersonIds
    });
    for (const pid of members.people) if (cat.personStories.has(pid)) return true;
    for (const fid of members.families) if (cat.familyStories.has(fid)) return true;
    return false;
  }

  function hasCoupleStory(family) {
    if (!available || !family) return false;
    const cat = ensureCatalog();
    if (cat.familyStories.has(family.id)) return true;
    for (const pid of family.partners || []) {
      if (cat.personStories.has(pid)) return true;
    }
    return (family.notes || []).some(n => isNarrativeBiographyNote(n.text, 220));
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
      const count = needsPerson && !anchorId ? 0 : scopeItemCount(value, anchorId, albumFilter);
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
      return scopeItemCount('view', anchorId, albumFilter) ? 'view' : 'all';
    }
    if (treeBranch && (!treeSelected || treeSelected === treeBranch.value)) {
      if (treeScope === 'branch' && scopeItemCount('branch', anchorId, albumFilter)) return 'branch';
      if ((treeScope === 'direct' || treeScope === 'direct-expanded') &&
          scopeItemCount('direct', anchorId, albumFilter)) return 'direct';
      if ((treeScope === 'ancestors' || treeScope === 'descendants') &&
          scopeItemCount('view', anchorId, albumFilter)) return 'view';
    }
    if (anchorId) {
      const personCount = scopeItemCount('person', anchorId, albumFilter);
      if (personCount >= 2) return 'person';
      const familyCount = scopeItemCount('family', anchorId, albumFilter);
      if (familyCount >= 2) return 'family';
      if (personCount >= 1) return 'person';
      if (familyCount >= 1) return 'family';
      if (scopeItemCount('direct', anchorId, albumFilter)) return 'direct';
      if (scopeItemCount('branch', anchorId, albumFilter)) return 'branch';
      return 'all';
    }
    return scopeItemCount('view', '', albumFilter) ? 'view' : 'all';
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
    if (entry.item.pdf) {
      sourceBits.push(entry.pdfNumPages > 1
        ? 'PDF (' + countLabel(entry.pdfNumPages, 'page') + ')'
        : 'PDF');
    } else if (entry.item.downloadOnly) {
      sourceBits.push(entry.item.downloadOnly.toUpperCase());
    }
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

    let pdfSlot = null;
    if (item.pdf) {
      pdfSlot = htmlElement('div', '', 'album-pdf-modal-stage');
      const placeholder = htmlElement('span', '', 'album-pdf-loading album-doc-preview');
      placeholder.setAttribute('aria-hidden', 'true');
      pdfSlot.append(placeholder);
      figure.prepend(pdfSlot);
    } else if (item.downloadOnly) {
      const sheet = albumDocSheet(item.downloadOnly.toUpperCase());
      sheet.classList.add('album-doc-preview');
      figure.prepend(sheet);
    }

    photoBody.replaceChildren(figure);
    linkPlaces(photoBody);
    trigger?.focus({preventScroll: true});
    photoViewer.showModal();
    photoViewer.scrollTop = 0;

    if (item.pdf && pdfSlot) {
      let currentPage = 1;
      let totalPages = entry.pdfNumPages || 1;
      let modalToken = 0;
      const nav = htmlElement('div', '', 'album-pdf-nav');
      const prevBtn = htmlElement('button', ui('Previous page'));
      prevBtn.type = 'button';
      const pageOut = htmlElement('output');
      const nextBtn = htmlElement('button', ui('Next page'));
      nextBtn.type = 'button';
      nav.append(prevBtn, pageOut, nextBtn);

      const loadPdfModalPage = async pageNum => {
        const reqToken = ++modalToken;
        currentPage = pageNum;
        prevBtn.disabled = currentPage <= 1;
        nextBtn.disabled = currentPage >= totalPages;
        pageOut.value = uiMessage('Page {0} of {1}', currentPage, totalPages);

        const rendered = await renderPdfPageImage(item, currentPage, 2000);
        if (reqToken !== modalToken || !pdfSlot.isConnected || !photoViewer.open) return;
        if (!rendered) {
          const fallback = albumDocSheet('PDF');
          fallback.classList.add('album-doc-preview');
          pdfSlot.replaceChildren(fallback);
          return;
        }
        totalPages = rendered.numPages;
        entry.pdfNumPages = totalPages;
        prevBtn.disabled = currentPage <= 1;
        nextBtn.disabled = currentPage >= totalPages;
        pageOut.value = uiMessage('Page {0} of {1}', currentPage, totalPages);

        const img = htmlElement('img');
        img.alt = heading.textContent || 'PDF';
        img.src = rendered.url;
        const nodes = totalPages > 1 ? [nav, img] : [img];
        pdfSlot.replaceChildren(...nodes);
        const activateZoom = () => {
          if (img.isConnected && (img.naturalWidth > img.width || img.naturalHeight > img.height)) {
            enableScanZoom(img);
          }
        };
        if (img.complete) activateZoom();
        else img.addEventListener('load', activateZoom, {once: true});
      };

      prevBtn.onclick = () => { if (currentPage > 1) loadPdfModalPage(currentPage - 1); };
      nextBtn.onclick = () => { if (currentPage < totalPages) loadPdfModalPage(currentPage + 1); };
      loadPdfModalPage(1);
      return;
    }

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

  function mountNode(entry, pageDescriptor, grid) {
    const slot = htmlElement('div', '', 'album-slot');
    const button = htmlElement('button', '', 'album-mount');
    button.type = 'button';
    button.dataset.kind = entry.kind;
    const ar = clampAlbumAspect(entry.ar || (isFullPageAlbumEntry(entry) ? 0.71 : 0.78));
    button.style.setProperty('--ar', String(ar));
    if (pageDescriptor.layout === 'single' && entry.item.demo && !entry.item.path?.startsWith('documents/')) {
      button.classList.add('album-demo-single');
    }

    const labelParts = [];
    labelParts.push(entry.title || photoTitle(entry.item));
    if (entry.eventLine && entry.eventLine !== labelParts[0]) labelParts.push(entry.eventLine);
    if (entry.people.length) labelParts.push(albumPeopleSummary(entry.people, 3));
    button.setAttribute('aria-label', labelParts.join(' – '));
    button._albumEntry = entry;

    const frame = htmlElement('span', '', 'album-frame');
    if (entry.item.pdf) {
      const cacheKey = albumFileKey(entry.item) + '|1|1400';
      const cached = pdfPageCache.get(cacheKey);
      if (cached) {
        button.style.setProperty('--ar', String(cached.ar));
        if (pageDescriptor.layout === 'single') grid.style.setProperty('--layout-ar', String(cached.ar));
        const img = htmlElement('img');
        img.alt = '';
        img.draggable = false;
        img.src = cached.url;
        frame.append(img);
      } else {
        const loading = htmlElement('span', '', 'album-pdf-loading');
        loading.setAttribute('aria-hidden', 'true');
        frame.append(loading);
        renderPdfPageImage(entry.item, 1, 1400).then(rendered => {
          if (!frame.isConnected || !panel.open) return;
          if (!rendered) {
            frame.replaceChildren(albumDocSheet('PDF'));
            return;
          }
          entry.ar = rendered.ar;
          entry.pdfNumPages = rendered.numPages;
          dimensionCache.set(entry.fileKey, {width: rendered.width, height: rendered.height, ar: rendered.ar});
          button.style.setProperty('--ar', String(rendered.ar));
          if (pageDescriptor.layout === 'single') {
            grid.style.setProperty('--layout-ar', String(rendered.ar));
          }
          const img = htmlElement('img');
          img.alt = '';
          img.draggable = false;
          img.src = rendered.url;
          frame.replaceChildren(img);
        });
      }
    } else if (entry.item.downloadOnly) {
      frame.append(albumDocSheet(entry.item.downloadOnly.toUpperCase()));
    } else {
      const img = htmlElement('img');
      img.alt = '';
      img.draggable = false;
      img.src = entry.item.url;
      img.addEventListener('load', () => {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          const realAr = clampAlbumAspect(img.naturalWidth / img.naturalHeight);
          if (!entry.ar || Math.abs(realAr - entry.ar) / realAr > 0.02) {
            entry.ar = realAr;
            dimensionCache.set(entry.fileKey, {width: img.naturalWidth, height: img.naturalHeight, ar: realAr});
            button.style.setProperty('--ar', String(realAr));
            if (pageDescriptor.layout === 'single') {
              grid.style.setProperty('--layout-ar', String(realAr));
            }
          }
        }
      }, {once: true});
      frame.append(img);
    }

    button.append(frame);
    button.addEventListener('click', () => openEntryModal(entry, button));
    slot.append(button);
    return slot;
  }

  function weighted(node, weight) {
    if (Number.isFinite(weight) && weight > 0) node.style.setProperty('--w', String(weight * 100));
    return node;
  }

  function fillFootnoteTooltip(footnote) {
    const fragment = document.createDocumentFragment();
    fragment.append(
      htmlElement('strong', ui('Note') + ' ' + footnote.num, 'tooltip-name'),
      htmlElement('span', footnote.plainText, 'tooltip-line')
    );
    tooltip.replaceChildren(fragment);
  }

  function resolveStoryFigureEntry(block, chapter) {
    if (block.entry) return block.entry;
    const norm = normalizeMediaPath(block.src);
    if (!norm) return null;
    const cat = ensureCatalog();
    const matched = cat.visualByPath?.get(norm);
    if (matched) {
      const item = matched.item;
      const people = [];
      const seenNames = new Set();
      for (const pid of cat.filePeople.get(matched.fileKey) || []) {
        const name = personName(pid);
        if (name && !seenNames.has(name)) {
          seenNames.add(name);
          people.push({id: pid, name});
        }
      }
      const evLine = albumEventLine(matched);
      const title = (item.title || block.caption || '').trim();
      const captions = [];
      if (block.caption && block.caption !== title) captions.push(block.caption);
      if (item.caption && item.caption !== title && !captions.includes(item.caption)) captions.push(item.caption);
      const refs = item.demo && typeof demoCredit === 'function' ? (item.refs || []).map(demoCredit) : (item.refs || []);
      return {
        fileKey: matched.fileKey,
        item,
        kind: item.role === 'document' ? 'document' : 'photo',
        title,
        eventLine: evLine,
        eventLines: evLine ? [evLine] : [],
        captions,
        refs,
        people,
        hasMetadata: Boolean(title || evLine || captions.length || refs.length || people.length)
      };
    }
    if (storyInlineCache.has(norm)) return storyInlineCache.get(norm);
    const lookup = model.mediaLookup;
    const file = typeof lookup === 'function' ? (lookup(block.src) || lookup(norm)) : null;
    if (!file) return null;
    const url = typeof createTrackedObjectUrl === 'function' ? createTrackedObjectUrl(file) : '';
    if (!url) return null;
    const item = {
      path: norm,
      filename: file.name || norm.split('/').at(-1),
      title: block.caption || chapter.title || '',
      caption: '',
      refs: [],
      url,
      mediaKey: 'story-img:' + norm
    };
    if (typeof attachmentFiles !== 'undefined') attachmentFiles.set(item, file);
    const entry = {
      fileKey: item.mediaKey,
      item,
      kind: 'photo',
      title: item.title,
      eventLine: '',
      eventLines: [],
      captions: [],
      refs: [],
      people: chapter.people || [],
      hasMetadata: Boolean(item.title)
    };
    storyInlineCache.set(norm, entry);
    return entry;
  }

  async function prepareStoryChapters(storyList) {
    const figureEntries = [];
    for (const story of storyList) {
      if (story.kind === 'markdown') {
        if (!storyParsedCache.has(story.fileKey)) {
          let text = storyTextCache.get(story.fileKey);
          if (text === undefined) {
            text = await readStoryText(story.item);
            storyTextCache.set(story.fileKey, text);
          }
          storyParsedCache.set(story.fileKey, parseStoryMarkdown(text, story.title));
        }
        story.parsed = storyParsedCache.get(story.fileKey);
      }
      if (!story.parsed) continue;
      for (const block of story.parsed.blocks) {
        if (block.type !== 'figure') continue;
        const entry = resolveStoryFigureEntry(block, story);
        block.resolvedEntry = entry;
        if (entry) figureEntries.push({block, entry});
      }
    }
    if (figureEntries.length) {
      await ensureEntryDimensions(figureEntries.map(f => f.entry));
      for (const {block, entry} of figureEntries) {
        if (!block._decodedImg && entry.item?.url && typeof document !== 'undefined') {
          const img = htmlElement('img');
          img.alt = '';
          img.draggable = false;
          img.decoding = 'sync';
          img.src = entry.item.url;
          block._decodedImg = img;
          img.decode?.().catch(() => {});
        }
      }
    }
  }

  function makeStoryFootnoteSup(num, footnotes, interactive) {
    const sup = htmlElement('sup', '', 'story-fn-sup');
    const note = footnotes.find(f => f.num === num);
    if (interactive && note) {
      const btn = htmlElement('button', String(num), 'story-fn-ref');
      btn.type = 'button';
      btn.setAttribute('aria-label', ui('Note') + ' ' + num + ': ' + note.plainText);
      btn._storyFootnote = note;
      sup.append(btn);
    } else {
      sup.append(htmlElement('span', String(num), 'story-fn-ref'));
    }
    return sup;
  }

  function appendStoryRuns(parent, runs, footnotes, interactive) {
    for (const run of runs || []) {
      if (run.type === 'fn') {
        parent.append(makeStoryFootnoteSup(run.num, footnotes, interactive));
      } else if (run.type === 'strong') {
        parent.append(htmlElement('strong', run.text));
      } else if (run.type === 'em') {
        parent.append(htmlElement('em', run.text));
      } else if (run.type === 'code') {
        parent.append(htmlElement('code', run.text, 'story-code'));
      } else if (run.type === 'link') {
        if (interactive) {
          const a = htmlElement('a', run.text, 'story-link');
          a.href = run.href;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          parent.append(a);
        } else {
          parent.append(htmlElement('span', run.text, 'story-link'));
        }
      } else {
        parent.append(document.createTextNode(run.text || ''));
      }
    }
  }

  function appendStoryTokens(parent, tokens, footnotes, {dropCap = false, interactive = true} = {}) {
    let usedDropCap = false;
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const isLast = i === tokens.length - 1;
      const tailSpace = isLast ? '' : (tok.space || '');
      let word = tok.text || '';
      if (dropCap && !usedDropCap && word) {
        const chars = Array.from(word);
        const firstChar = chars[0];
        if (/^\p{L}/u.test(firstChar)) {
          usedDropCap = true;
          parent.append(htmlElement('span', firstChar, 'story-dropcap'));
          word = chars.slice(1).join('');
        }
      }
      if (word) {
        if (tok.type === 'strong') parent.append(htmlElement('strong', word));
        else if (tok.type === 'em') parent.append(htmlElement('em', word));
        else if (tok.type === 'code') parent.append(htmlElement('code', word, 'story-code'));
        else if (tok.type === 'link') {
          if (interactive) {
            const a = htmlElement('a', word, 'story-link');
            a.href = tok.href;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            parent.append(a);
          } else {
            parent.append(htmlElement('span', word, 'story-link'));
          }
        } else {
          parent.append(document.createTextNode(word));
        }
      }
      if (tok.fns) {
        for (const fn of tok.fns) parent.append(makeStoryFootnoteSup(fn.num, footnotes, interactive));
      }
      if (tailSpace) parent.append(document.createTextNode(tailSpace));
    }
  }

  function buildStoryItemElement(item, footnotes, interactive) {
    if (item.kind === 'header') {
      const header = htmlElement('header', '', 'story-header');
      header.append(htmlElement('h3', item.title, 'story-title'));
      if (item.subtitle) header.append(htmlElement('p', item.subtitle, 'story-subtitle'));
      return header;
    }
    if (item.kind === 'heading') {
      const h = htmlElement('h4', '', 'story-subheading');
      appendStoryRuns(h, item.runs, footnotes, interactive);
      return h;
    }
    if (item.kind === 'rule') {
      return htmlElement('hr', '', 'story-rule');
    }
    if (item.kind === 'blockquote') {
      const q = htmlElement('blockquote', '', 'story-blockquote');
      appendStoryTokens(q, item.tokens, footnotes, {dropCap: false, interactive});
      return q;
    }
    if (item.kind === 'paragraph') {
      const classes = ['story-para'];
      if (item.isLead) classes.push('story-para-lead');
      if (item.isContinuation) classes.push('story-para-cont');
      if (item.afterBreak) classes.push('story-para-after-break');
      if (item.splitEnd) classes.push('story-para-split');
      const p = htmlElement('p', '', classes.join(' '));
      appendStoryTokens(p, item.tokens, footnotes, {dropCap: Boolean(item.isLead), interactive});
      return p;
    }
    if (item.kind === 'figure') {
      const fig = htmlElement('figure', '', 'story-figure');
      const btn = htmlElement('button', '', 'story-figure-button');
      btn.type = 'button';
      btn.style.height = item.frameH + 'px';
      btn.setAttribute('aria-label', item.caption || item.entry.title || ui('Photograph'));
      if (interactive) {
        btn._albumEntry = item.entry;
        let img = item.decodedImg;
        if (!img) {
          img = htmlElement('img');
          img.alt = '';
          img.draggable = false;
          img.decoding = 'sync';
          img.src = item.entry.item.url;
        }
        btn.append(img);
        btn.addEventListener('click', () => openEntryModal(item.entry, btn));
      }
      fig.append(btn);
      if (item.captionRuns?.length) {
        const cap = htmlElement('figcaption', '', 'story-figcaption');
        appendStoryRuns(cap, item.captionRuns, footnotes, interactive);
        fig.append(cap);
      }
      return fig;
    }
    if (item.kind === 'endnotes') {
      const section = htmlElement('section', '', 'story-endnotes');
      if (item.showHeading) section.append(htmlElement('h4', ui('Notes'), 'story-endnotes-heading'));
      const ol = htmlElement('ol', '', 'story-endnotes-list');
      if (item.items.length && item.items[0].num > 1) ol.start = item.items[0].num;
      for (const note of item.items) {
        const li = htmlElement('li');
        appendStoryRuns(li, note.runs, footnotes, interactive);
        ol.append(li);
      }
      section.append(ol);
      return section;
    }
    return htmlElement('div');
  }

  function paginateStoryChapters(storyList) {
    if (!storyList.length) return [];
    const twoPage = isTwoPage();
    let sw = spread.clientWidth;
    let sh = spread.clientHeight;
    if (sw < 120 || sh < 120) {
      sw = Math.max(320, Math.min(1320, Math.round(window.innerWidth * 0.88)));
      sh = Math.max(420, Math.min(860, Math.round(window.innerHeight * 0.78)));
    }
    const leafW = twoPage ? Math.floor(sw / 2) : sw;
    const leafH = sh;

    const measurer = htmlElement('section', '', 'album-leaf album-leaf-story story-measurer ' + (twoPage ? 'leaf-left' : 'leaf-single'));
    measurer.style.width = leafW + 'px';
    measurer.style.height = leafH + 'px';
    const flow = htmlElement('div', '', 'story-page-flow');
    measurer.append(flow);
    panel.append(measurer);

    const cs = getComputedStyle(measurer);
    const padTop = parseFloat(cs.paddingTop) || 28;
    const padBot = parseFloat(cs.paddingBottom) || 30;
    const padLeft = parseFloat(cs.paddingLeft) || 32;
    const padRight = parseFloat(cs.paddingRight) || 36;
    const maxH = Math.max(180, Math.floor(leafH - padTop - padBot - 2));
    const flowW = Math.max(160, Math.floor(leafW - padLeft - padRight));
    flow.style.width = flowW + 'px';
    const lineH = parseFloat(getComputedStyle(flow).lineHeight) || 22;
    const maxFigH = Math.max(130, Math.round(maxH * 0.45));

    const resultPages = [];
    for (let chapterIndex = 0; chapterIndex < storyList.length; chapterIndex++) {
      const story = storyList[chapterIndex];
      const parsed = story.parsed;
      if (!parsed || (!parsed.blocks.length && !parsed.title)) continue;
      const footnotes = parsed.footnotes || [];
      let pageItems = [];
      let pageInChapter = 0;

      const flushPage = () => {
        if (!pageItems.length) return;
        resultPages.push({
          kind: 'story',
          chapterKey: story.fileKey,
          chapterIndex,
          pageInChapter: pageInChapter++,
          story,
          footnotes,
          items: pageItems
        });
        pageItems = [];
        flow.replaceChildren();
      };

      const fits = () => flow.scrollHeight <= maxH + 0.5;

      const pushSimple = item => {
        const node = buildStoryItemElement(item, footnotes, false);
        flow.append(node);
        if (fits() || !pageItems.length) {
          pageItems.push(item);
          return true;
        }
        node.remove();
        flushPage();
        const retry = buildStoryItemElement(item, footnotes, false);
        flow.append(retry);
        pageItems.push(item);
        return true;
      };

      if (parsed.title) {
        pushSimple({kind: 'header', title: parsed.title, subtitle: parsed.subtitle || ''});
      }

      for (let bi = 0; bi < parsed.blocks.length; bi++) {
        const block = parsed.blocks[bi];
        if (block.type === 'rule') {
          pushSimple({kind: 'rule'});
          continue;
        }
        if (block.type === 'heading') {
          const item = {kind: 'heading', level: block.level, runs: block.runs};
          const node = buildStoryItemElement(item, footnotes, false);
          flow.append(node);
          // Avoid leaving a subheading stranded at the bottom without room for prose.
          const roomAfter = maxH - flow.scrollHeight;
          if ((roomAfter < lineH * 2.6 || !fits()) && pageItems.length) {
            node.remove();
            flushPage();
            flow.append(buildStoryItemElement(item, footnotes, false));
          }
          pageItems.push(item);
          continue;
        }
        if (block.type === 'figure') {
          const entry = block.resolvedEntry;
          if (!entry) continue;
          const ar = clampAlbumAspect(entry.ar || 1.25);
          const naturalH = Math.round((flowW - 2) / ar);
          const frameH = Math.max(96, Math.min(naturalH, maxFigH));
          pushSimple({
            kind: 'figure',
            entry,
            decodedImg: block._decodedImg || null,
            caption: block.caption || '',
            captionRuns: block.captionRuns || [],
            frameH
          });
          continue;
        }
        if (block.type === 'paragraph' || block.type === 'blockquote') {
          let tokens = tokenizeStoryRuns(block.runs);
          if (!tokens.length) continue;
          let isLead = Boolean(block.isLead);
          let isContinuation = false;
          let afterBreak = Boolean(block.afterBreak);

          while (tokens.length) {
            const fullItem = {
              kind: block.type,
              tokens,
              isLead,
              isContinuation,
              afterBreak,
              splitEnd: false
            };
            const fullNode = buildStoryItemElement(fullItem, footnotes, false);
            flow.append(fullNode);
            if (fits()) {
              pageItems.push(fullItem);
              break;
            }
            fullNode.remove();

            // Binary search for largest word prefix that fits on the current leaf.
            let lo = 1;
            let hi = tokens.length - 1;
            let best = 0;
            while (lo <= hi) {
              const mid = (lo + hi) >> 1;
              const cand = {
                kind: block.type,
                tokens: tokens.slice(0, mid),
                isLead,
                isContinuation,
                afterBreak,
                splitEnd: true
              };
              const probe = buildStoryItemElement(cand, footnotes, false);
              flow.append(probe);
              if (fits()) {
                best = mid;
                lo = mid + 1;
              } else {
                hi = mid - 1;
              }
              probe.remove();
            }

            if (best > 0) {
              const probeItem = {
                kind: block.type,
                tokens: tokens.slice(0, best),
                isLead,
                isContinuation,
                afterBreak,
                splitEnd: true
              };
              const probeNode = buildStoryItemElement(probeItem, footnotes, false);
              flow.append(probeNode);
              const minLines = isLead ? 3 : 1.75;
              const tooShort = probeNode.offsetHeight < lineH * minLines && pageItems.length > 0;
              if (tooShort) {
                probeNode.remove();
                flushPage();
                continue;
              }
              pageItems.push(probeItem);
              flushPage();
              tokens = tokens.slice(best);
              isLead = false;
              isContinuation = true;
              afterBreak = false;
            } else if (pageItems.length) {
              flushPage();
            } else {
              // Single unbreakable chunk taller than a leaf: place it so pagination always finishes.
              flow.append(fullNode);
              pageItems.push(fullItem);
              flushPage();
              break;
            }
          }
        }
      }

      if (footnotes.length) {
        let cursor = 0;
        let showHeading = true;
        while (cursor < footnotes.length) {
          let lo = 1;
          let hi = footnotes.length - cursor;
          let best = 0;
          while (lo <= hi) {
            const mid = (lo + hi) >> 1;
            const cand = {kind: 'endnotes', showHeading, items: footnotes.slice(cursor, cursor + mid)};
            const probe = buildStoryItemElement(cand, footnotes, false);
            flow.append(probe);
            if (fits()) {
              best = mid;
              lo = mid + 1;
            } else {
              hi = mid - 1;
            }
            probe.remove();
          }
          if (best > 0) {
            const item = {kind: 'endnotes', showHeading, items: footnotes.slice(cursor, cursor + best)};
            flow.append(buildStoryItemElement(item, footnotes, false));
            pageItems.push(item);
            cursor += best;
            showHeading = false;
            if (cursor < footnotes.length) flushPage();
          } else if (pageItems.length) {
            flushPage();
          } else {
            const item = {kind: 'endnotes', showHeading, items: footnotes.slice(cursor, cursor + 1)};
            flow.append(buildStoryItemElement(item, footnotes, false));
            pageItems.push(item);
            cursor += 1;
            showHeading = false;
            if (cursor < footnotes.length) flushPage();
          }
        }
      }

      flushPage();
    }

    measurer.remove();
    return resultPages;
  }

  function buildStoryLeaf(pageDescriptor, pageNumber, side) {
    const leaf = htmlElement('section', '', 'album-leaf album-leaf-story leaf-' + side);
    const flow = htmlElement('div', '', 'story-page-flow');
    for (const item of pageDescriptor.items) {
      flow.append(buildStoryItemElement(item, pageDescriptor.footnotes, true));
    }
    leaf.append(flow, htmlElement('span', String(pageNumber), 'album-folio-number'));
    return leaf;
  }

  function buildLeaf(pageDescriptor, pageNumber, side) {
    if (pageDescriptor?.kind === 'story') {
      return buildStoryLeaf(pageDescriptor, pageNumber, side);
    }
    const leaf = htmlElement('section', '', 'album-leaf leaf-' + side);
    if (!pageDescriptor) {
      leaf.classList.add('album-leaf-blank');
      if (pages.at(-1)?.kind === 'story') leaf.classList.add('album-leaf-story');
      return leaf;
    }
    const body = htmlElement('div', '', 'album-leaf-body');
    const {entries: pageEntries, layout, layoutAr, gx, gy, weights} = pageDescriptor;
    const isRowRoot = layout === 'cols-2' || layout === 'left1-right2' || layout === 'left2-right1';
    const grid = htmlElement('div', '', 'album-page-grid ' + (isRowRoot ? 'album-row' : 'album-col'));
    grid.dataset.layout = layout;
    grid.dataset.count = String(pageEntries.length);
    grid.dataset.side = side;
    grid.style.setProperty('--layout-ar', String(layoutAr));
    grid.style.setProperty('--gx', gx ? 'calc(' + gx + ' * var(--album-gap))' : '0px');
    grid.style.setProperty('--gy', gy ? 'calc(' + gy + ' * var(--album-gap))' : '0px');

    const slot = idx => mountNode(pageEntries[idx], pageDescriptor, grid);

    if (layout === 'single') {
      grid.append(weighted(slot(0), 1));
    } else if (layout === 'stack-2') {
      grid.append(weighted(slot(0), weights.rows[0]), weighted(slot(1), weights.rows[1]));
    } else if (layout === 'cols-2') {
      grid.append(weighted(slot(0), weights.cols[0]), weighted(slot(1), weights.cols[1]));
    } else if (layout === 'stack-3') {
      grid.append(
        weighted(slot(0), weights.rows[0]),
        weighted(slot(1), weights.rows[1]),
        weighted(slot(2), weights.rows[2])
      );
    } else if (layout === 'top1-bot2') {
      const bot = weighted(htmlElement('div', '', 'album-row'), weights.rows[1]);
      bot.append(weighted(slot(1), weights.bot[0]), weighted(slot(2), weights.bot[1]));
      grid.append(weighted(slot(0), weights.rows[0]), bot);
    } else if (layout === 'top2-bot1') {
      const top = weighted(htmlElement('div', '', 'album-row'), weights.rows[0]);
      top.append(weighted(slot(0), weights.top[0]), weighted(slot(1), weights.top[1]));
      grid.append(top, weighted(slot(2), weights.rows[1]));
    } else if (layout === 'left1-right2') {
      const right = weighted(htmlElement('div', '', 'album-col'), weights.cols[1]);
      right.append(weighted(slot(1), weights.right[0]), weighted(slot(2), weights.right[1]));
      grid.append(weighted(slot(0), weights.cols[0]), right);
    } else if (layout === 'left2-right1') {
      const left = weighted(htmlElement('div', '', 'album-col'), weights.cols[0]);
      left.append(weighted(slot(0), weights.left[0]), weighted(slot(1), weights.left[1]));
      grid.append(left, weighted(slot(2), weights.cols[1]));
    } else {
      const top = weighted(htmlElement('div', '', 'album-row'), weights.rows[0]);
      top.append(weighted(slot(0), weights.top[0]), weighted(slot(1), weights.top[1]));
      const bot = weighted(htmlElement('div', '', 'album-row'), weights.rows[1]);
      bot.append(weighted(slot(2), weights.bot[0]), weighted(slot(3), weights.bot[1]));
      grid.append(top, bot);
    }

    body.append(grid);
    leaf.append(body, htmlElement('span', String(pageNumber), 'album-folio-number'));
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

  function clearFlipOverlay() {
    if (flipRaf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(flipRaf);
    flipRaf = 0;
    clearTimeout(flipTimer);
    flipTimer = 0;
    spread.querySelector('.album-flip-stage')?.remove();
  }

  function inertSnapshot(node) {
    const clone = node.cloneNode(true);
    for (const el of clone.querySelectorAll('[id]')) el.removeAttribute('id');
    for (const btn of clone.querySelectorAll('button')) btn.tabIndex = -1;
    return clone;
  }

  function smoothFlipProgress(t) {
    // C-infinity smootherstep with slightly quicker finger pickup and soft air-cushioned settle.
    const x = Math.pow(Math.max(0, Math.min(1, t)), 0.86);
    return x * x * x * (x * (x * 6 - 15) + 10);
  }

  function runPageFlip(oldLeaves, newLeaves, direction, twoPage) {
    if (!direction || reducedMotionMedia.matches || !oldLeaves.length || !newLeaves.length) return;
    const spreadW = spread.clientWidth;
    const spreadH = spread.clientHeight;
    if (spreadW < 60 || spreadH < 60) return;

    const isSpreadTurn = twoPage && oldLeaves.length >= 2 && newLeaves.length >= 2;
    const leafW = isSpreadTurn ? spreadW / 2 : spreadW;
    const leafH = spreadH;
    const N = 9;
    const stripW = leafW / N;
    const overlap = 0.85;

    const stage = htmlElement('div', '', 'album-flip-stage');
    stage.setAttribute('aria-hidden', 'true');
    stage.inert = true;

    let frontSource = null;
    let backSource = null;
    let hingeSide = 'left';
    const chain = htmlElement('div', '', 'album-flip-chain');
    chain.style.height = leafH + 'px';

    let liftShadow = null;
    let landShadow = null;

    if (isSpreadTurn) {
      if (direction > 0) {
        const mask = htmlElement('div', '', 'album-flip-mask album-flip-mask-left');
        mask.append(inertSnapshot(oldLeaves[0]));
        stage.append(mask);
        liftShadow = htmlElement('div', '', 'album-cast-shadow album-cast-right');
        landShadow = htmlElement('div', '', 'album-cast-shadow album-cast-left');
        stage.append(liftShadow, landShadow);
        frontSource = oldLeaves[1];
        backSource = newLeaves[0];
        hingeSide = 'left';
        chain.style.left = '50%';
        chain.style.width = leafW + 'px';
      } else {
        const mask = htmlElement('div', '', 'album-flip-mask album-flip-mask-right');
        mask.append(inertSnapshot(oldLeaves[1]));
        stage.append(mask);
        liftShadow = htmlElement('div', '', 'album-cast-shadow album-cast-left');
        landShadow = htmlElement('div', '', 'album-cast-shadow album-cast-right');
        stage.append(liftShadow, landShadow);
        frontSource = oldLeaves[0];
        backSource = newLeaves[1];
        hingeSide = 'right';
        chain.style.left = '0';
        chain.style.width = leafW + 'px';
      }
    } else {
      hingeSide = 'left';
      chain.style.left = '0';
      chain.style.width = leafW + 'px';
      if (direction > 0) {
        liftShadow = htmlElement('div', '', 'album-cast-shadow album-cast-full');
        stage.append(liftShadow);
        frontSource = oldLeaves[0];
      } else {
        const mask = htmlElement('div', '', 'album-flip-mask album-flip-mask-full');
        mask.append(inertSnapshot(oldLeaves[0]));
        stage.append(mask);
        landShadow = htmlElement('div', '', 'album-cast-shadow album-cast-full');
        stage.append(landShadow);
        frontSource = newLeaves[0];
      }
    }

    function makeSliceFace(sourceLeaf, sliceIndex, isBack, stripIndex) {
      const face = htmlElement('div', '', 'album-flip-face ' + (isBack ? 'album-flip-back' : 'album-flip-front'));
      const hasOuterSeam = stripIndex < N - 1;
      const extra = hasOuterSeam ? overlap : 0;
      face.style.width = (stripW + extra) + 'px';
      if (hasOuterSeam && hingeSide === 'right') {
        face.style.left = (-extra) + 'px';
      }
      const slice = inertSnapshot(sourceLeaf);
      slice.classList.add('album-flip-slice');
      slice.style.width = leafW + 'px';
      slice.style.height = leafH + 'px';
      const shiftX = -sliceIndex * stripW + (hasOuterSeam && hingeSide === 'right' && !isBack ? extra : 0);
      slice.style.transform = 'translateX(' + shiftX + 'px)';
      const shade = htmlElement('span', '', 'album-strip-shade');
      face.append(slice, shade);
      return {face, shade};
    }

    const strips = [];
    let parent = chain;
    for (let i = 0; i < N; i++) {
      const strip = htmlElement('div', '',
        'album-flip-strip hinge-' + hingeSide + (i === 0 ? ' strip-root' : ''));
      strip.style.width = stripW + 'px';

      const frontSliceIdx = hingeSide === 'left' ? i : (N - 1 - i);
      const frontObj = makeSliceFace(frontSource, frontSliceIdx, false, i);
      strip.append(frontObj.face);

      let backObj = null;
      if (backSource) {
        const backSliceIdx = hingeSide === 'left' ? (N - 1 - i) : i;
        backObj = makeSliceFace(backSource, backSliceIdx, true, i);
        strip.append(backObj.face);
      } else {
        const blankBack = htmlElement('div', '', 'album-flip-face album-flip-back');
        blankBack.style.width = (i < N - 1 ? stripW + overlap : stripW) + 'px';
        blankBack.style.background = '#efe6d2';
        const shade = htmlElement('span', '', 'album-strip-shade');
        blankBack.append(shade);
        strip.append(blankBack);
        backObj = {face: blankBack, shade};
      }

      parent.append(strip);
      parent = strip;
      strips.push({el: strip, frontShade: frontObj.shade, backShade: backObj.shade, s: i / (N - 1)});
    }

    stage.append(chain);
    spread.append(stage);

    const duration = isSpreadTurn ? 780 : 640;
    const sign = isSpreadTurn ? (direction > 0 ? -1 : 1) : -1;
    const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

    const cleanup = () => {
      if (flipRaf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(flipRaf);
      flipRaf = 0;
      clearTimeout(flipTimer);
      flipTimer = 0;
      stage.remove();
    };

    function renderFrame(rawU) {
      const u = Math.max(0, Math.min(1, rawU));
      const p = isSpreadTurn
        ? Math.max(0, Math.min(1, smoothFlipProgress(u)))
        : (direction > 0 ? smoothFlipProgress(u) : 1 - smoothFlipProgress(u));
      const maxDeg = isSpreadTurn ? 180 : 148;
      const base = maxDeg * p;
      const bell = Math.sin(Math.PI * p);
      // Outer edge lifts and curls up first (wave > 0), then arches backward as it glides over the spine (wave < 0).
      const wave = Math.cos(Math.PI * Math.pow(p, 0.74));
      const curlAmp = (isSpreadTurn ? 56 : 46) * bell * wave;

      const phis = new Array(N);
      for (let i = 0; i < N; i++) {
        const s = strips[i].s;
        const flex = Math.pow(s, 1.28);
        // Add a soft middle billow so the sheet holds a rounded belly across the turn.
        const belly = 11 * bell * Math.sin(Math.PI * s);
        phis[i] = Math.max(0, Math.min(maxDeg, base + curlAmp * flex + belly * (0.45 - p)));
      }

      const diagonalTilt = (isSpreadTurn ? -1.6 : -1.2) * sign * bell;
      for (let i = 0; i < N; i++) {
        const phi = phis[i];
        const prevPhi = i === 0 ? 0 : phis[i - 1];
        const localDeg = sign * (phi - prevPhi);
        const bend = i === 0 ? (phis[1] - phi) : (phi - prevPhi);

        if (i === 0) {
          strips[i].el.style.transform =
            'rotateZ(' + diagonalTilt.toFixed(3) + 'deg) rotateY(' + localDeg.toFixed(3) + 'deg)';
        } else {
          strips[i].el.style.transform = 'rotateY(' + localDeg.toFixed(3) + 'deg)';
        }

        // Cylindrical lighting across curved paper: specular ivory sheen on the rounded crest, warm shadow in concave fold.
        const rad = (phi * Math.PI) / 180;
        const grazing = Math.pow(Math.sin(rad), 1.35);
        const spineAO = (1 - strips[i].s) * 0.18 * bell;
        const curvatureLight = Math.max(-0.22, Math.min(0.24, bend * 0.022));

        const frontDark = Math.min(0.42, grazing * 0.24 + spineAO + Math.max(0, -curvatureLight));
        const frontSheen = Math.min(0.28, Math.sin(rad * 1.1) * 0.12 * bell + Math.max(0, curvatureLight));
        strips[i].frontShade.style.background = frontSheen > frontDark * 0.85
          ? 'rgba(255,252,243,' + (frontSheen * bell).toFixed(3) + ')'
          : 'rgba(34,22,12,' + (frontDark * bell).toFixed(3) + ')';

        const backDark = Math.min(0.42, grazing * 0.22 + spineAO + Math.max(0, curvatureLight));
        const backSheen = Math.min(0.3, Math.sin((Math.PI - rad) * 1.15) * 0.14 * bell + Math.max(0, -curvatureLight));
        strips[i].backShade.style.background = backSheen > backDark * 0.85
          ? 'rgba(255,252,243,' + (backSheen * bell).toFixed(3) + ')'
          : 'rgba(34,22,12,' + (backDark * bell).toFixed(3) + ')';
      }

      if (!isSpreadTurn) {
        const fade = direction > 0
          ? (u > 0.78 ? 1 - (u - 0.78) / 0.22 : 1)
          : (u < 0.22 ? u / 0.22 : 1);
        chain.style.opacity = fade.toFixed(3);
      }

      const tipRad = (phis[N - 1] * Math.PI) / 180;
      const spineRad = (phis[0] * Math.PI) / 180;
      if (liftShadow) {
        const liftFade = Math.max(0, 1 - p * 1.48);
        const reach = Math.max(18, Math.min(100, Math.cos(Math.min(Math.PI / 2, spineRad * 0.85)) * 100));
        const alpha = (0.36 * liftFade * Math.pow(Math.min(1, p * 5.5), 0.6)).toFixed(3);
        const dirGrad = hingeSide === 'left' ? '90deg' : '270deg';
        liftShadow.style.background =
          'linear-gradient(' + dirGrad + ',rgba(20,12,6,' + alpha + ') 0%,rgba(20,12,6,' +
          (Number(alpha) * 0.42).toFixed(3) + ') ' + (reach * 0.55).toFixed(1) + '%,transparent ' +
          reach.toFixed(1) + '%)';
      }
      if (landShadow) {
        const landProgress = Math.max(0, (p - 0.34) / 0.66);
        if (landProgress <= 0) {
          landShadow.style.background = 'none';
        } else {
          const settleFade = Math.sin(Math.PI * Math.pow(landProgress, 0.78));
          const proj = Math.max(12, Math.min(104, -Math.cos(Math.max(Math.PI / 2, tipRad)) * 104));
          const alpha = (0.38 * settleFade).toFixed(3);
          const dirGrad = hingeSide === 'left' ? '270deg' : '90deg';
          landShadow.style.background =
            'linear-gradient(' + dirGrad + ',rgba(18,11,5,' + alpha + ') 0%,rgba(18,11,5,' +
            (Number(alpha) * 0.48).toFixed(3) + ') ' + (proj * 0.72).toFixed(1) + '%,transparent ' +
            Math.min(100, proj + 14).toFixed(1) + '%)';
        }
      }
    }

    renderFrame(0.01);
    if (typeof requestAnimationFrame === 'function') {
      const tick = now => {
        const elapsed = now - startTime;
        if (elapsed >= duration) {
          cleanup();
          return;
        }
        renderFrame(elapsed / duration);
        flipRaf = requestAnimationFrame(tick);
      };
      flipRaf = requestAnimationFrame(tick);
    }
    flipTimer = setTimeout(cleanup, duration + 140);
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
    const items = nextPages.flatMap(p => {
      if (p.kind === 'story') {
        return p.items.filter(it => it.kind === 'figure' && it.entry?.item).map(it => it.entry.item);
      }
      return (p.entries || []).map(e => e.item);
    });
    if (!items.length) return;
    const run = () => {
      idleHandle = 0;
      if (!panel.open) return;
      for (const item of items) {
        if (item.pdf) renderPdfPageImage(item, 1, 1400);
        else if (!item.downloadOnly) {
          const pre = new Image();
          pre.src = item.url;
        }
      }
    };
    idleHandle = typeof requestIdleCallback === 'function'
      ? requestIdleCallback(run, {timeout: 600}) : setTimeout(run, 120);
  }

  function renderSpread(direction = 0) {
    hideTooltip();
    clearFlipOverlay();
    const oldLeaves = direction ? Array.from(spread.querySelectorAll(':scope > .album-leaf')) : [];

    const count = totalSpreads();
    currentSpread = count ? Math.max(0, Math.min(count - 1, currentSpread)) : 0;
    const twoPage = isTwoPage();
    spread.classList.toggle('single-leaf', !twoPage);

    if (!pages.length) {
      const empty = htmlElement('div', '', 'album-empty');
      const needsPerson = albumScope !== 'all' && albumScope !== 'view' && !anchorId;
      const emptyMsg = needsPerson
        ? 'Select a person to view their album, or switch to Entire archive.'
        : albumFilter === 'stories'
          ? 'No stories match this selection.'
          : 'No photos or documents match this selection.';
      empty.append(htmlElement('p', ui(emptyMsg)));
      spread.replaceChildren(empty);
      summaryEl.textContent = countLabel(0, albumFilter === 'stories' ? 'story' : 'memory');
      pageLabel.value = '';
      slider.max = '0';
      slider.value = '0';
      slider.disabled = true;
      prevSide.disabled = nextSide.disabled = prevFoot.disabled = nextFoot.disabled = true;
      return;
    }

    const newLeaves = [];
    let labelText = '';
    if (twoPage) {
      if (pages.length === 1) {
        newLeaves.push(buildFlyleaf(), buildLeaf(pages[0], 1, 'right'));
        labelText = uiMessage('Page {0} of {1}', 1, 1);
      } else {
        const leftIndex = currentSpread * 2;
        const rightIndex = leftIndex + 1;
        newLeaves.push(
          buildLeaf(pages[leftIndex], leftIndex + 1, 'left'),
          buildLeaf(pages[rightIndex] || null, rightIndex + 1, 'right')
        );
        labelText = rightIndex < pages.length
          ? uiMessage('Pages {0}–{1} of {2}', leftIndex + 1, rightIndex + 1, pages.length)
          : uiMessage('Page {0} of {1}', leftIndex + 1, pages.length);
      }
    } else {
      newLeaves.push(buildLeaf(pages[currentSpread], currentSpread + 1, 'single'));
      labelText = uiMessage('Page {0} of {1}', currentSpread + 1, pages.length);
    }
    spread.replaceChildren(...newLeaves);

    const subject = (albumScope !== 'all' && albumScope !== 'view' && anchorId) ? personName(anchorId) : '';
    const countParts = [];
    if (stories.length) countParts.push(countLabel(stories.length, 'story'));
    if (entries.length || !stories.length) countParts.push(countLabel(entries.length, 'memory'));
    const countText = albumFilter === 'stories'
      ? countLabel(stories.length, 'story')
      : countParts.join(', ');
    summaryEl.textContent = [subject, countText].filter(Boolean).join(' – ');
    pageLabel.value = labelText;
    slider.max = String(Math.max(0, count - 1));
    slider.value = String(currentSpread);
    slider.disabled = count <= 1;
    const atStart = currentSpread <= 0;
    const atEnd = currentSpread >= count - 1;
    prevSide.disabled = prevFoot.disabled = atStart;
    nextSide.disabled = nextFoot.disabled = atEnd;

    if (direction) runPageFlip(oldLeaves, newLeaves, direction, twoPage);
    prewarmNextSpread();
  }

  function currentPageAnchor() {
    const firstPage = isTwoPage() ? currentSpread * 2 : currentSpread;
    const p = pages[firstPage];
    if (!p) return {firstPage, anchorKey: ''};
    if (p.kind === 'story') return {firstPage, anchorKey: p.chapterKey, pageInChapter: p.pageInChapter};
    return {firstPage, anchorKey: p.entries?.[0]?.fileKey || ''};
  }

  function finishRebuild(preservePage, anchorKey, pageInChapter = 0) {
    const storyPages = stories.length ? paginateStoryChapters(stories) : [];
    const visualPages = entries.length ? paginateAlbumEntries(entries, currentLeafAspect()) : [];
    pages = [...storyPages, ...visualPages];
    let targetPage = preservePage;
    if (anchorKey) {
      const storyIdx = pages.findIndex(p => p.kind === 'story' && p.chapterKey === anchorKey);
      if (storyIdx >= 0) {
        let chapterLen = 0;
        while (storyIdx + chapterLen < pages.length && pages[storyIdx + chapterLen].chapterKey === anchorKey) {
          chapterLen++;
        }
        targetPage = storyIdx + Math.min(pageInChapter || 0, Math.max(0, chapterLen - 1));
      } else {
        const visualIdx = pages.findIndex(p => p.entries?.some(e => e.fileKey === anchorKey));
        if (visualIdx >= 0) targetPage = visualIdx;
      }
    }
    currentSpread = isTwoPage() ? Math.floor(targetPage / 2) : targetPage;
    renderSpread(0);
  }

  function rebuildAlbum(preservePage = 0, anchorKey = '', pageInChapter = 0) {
    const token = ++buildToken;
    albumPicker.sync();
    updateScopeOptionLabels();
    scopeSelect.value = albumScope;
    filterSelect.value = albumFilter;

    if (albumFilter === 'stories') {
      entries = [];
      stories = storiesFor(albumScope, anchorId, true);
    } else if (albumFilter === 'all') {
      stories = storiesFor(albumScope, anchorId, false);
      entries = entriesFor(albumScope, anchorId, 'all');
    } else {
      stories = [];
      entries = entriesFor(albumScope, anchorId, albumFilter);
    }

    if (!stories.length) {
      let allReady = true;
      for (const entry of entries) {
        if (!probeEntrySync(entry)) allReady = false;
      }
      if (allReady) {
        finishRebuild(preservePage, anchorKey, pageInChapter);
        return;
      }
      ensureEntryDimensions(entries).then(() => {
        if (token !== buildToken || !panel.open) return;
        finishRebuild(preservePage, anchorKey, pageInChapter);
      });
      return;
    }

    Promise.all([
      prepareStoryChapters(stories),
      entries.length ? ensureEntryDimensions(entries) : Promise.resolve()
    ]).then(() => {
      if (token !== buildToken || !panel.open) return;
      finishRebuild(preservePage, anchorKey, pageInChapter);
    });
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
    syncFullscreenState?.();
    rebuildAlbum(0);
  }

  openButton.onclick = () => open({trigger: openButton});
  if (fullscreenBtn && toggleFullscreen) {
    fullscreenBtn.onclick = () => toggleFullscreen();
  }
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
  // Instant update with no page-turn animation while scrubbing the slider.
  slider.oninput = () => {
    const target = slider.valueAsNumber;
    if (target !== currentSpread) {
      currentSpread = target;
      renderSpread(0);
    }
  };

  book.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || event.buttons) return;
    const fnBtn = event.target.closest('.story-fn-ref');
    if (fnBtn && fnBtn._storyFootnote) {
      if (fnBtn !== hoveredButton) {
        hoveredButton = fnBtn;
        fillFootnoteTooltip(fnBtn._storyFootnote);
        tooltip.hidden = false;
      }
      placeTooltip(event.clientX, event.clientY);
      return;
    }
    const button = event.target.closest('.album-mount, .story-figure-button');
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
  book.addEventListener('click', event => {
    const fnBtn = event.target.closest('.story-fn-ref');
    if (!fnBtn || !fnBtn._storyFootnote) return;
    hoveredButton = fnBtn;
    fillFootnoteTooltip(fnBtn._storyFootnote);
    tooltip.hidden = false;
    const box = fnBtn.getBoundingClientRect();
    placeTooltip(box.left + box.width / 2, box.bottom);
  });
  book.addEventListener('focusin', event => {
    const fnBtn = event.target.closest('.story-fn-ref');
    if (fnBtn && fnBtn._storyFootnote && fnBtn.matches(':focus-visible')) {
      hoveredButton = fnBtn;
      fillFootnoteTooltip(fnBtn._storyFootnote);
      tooltip.hidden = false;
      const box = fnBtn.getBoundingClientRect();
      placeTooltip(box.left + box.width / 2, box.bottom);
      return;
    }
    const button = event.target.closest('.album-mount, .story-figure-button');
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
    buildToken++;
    hideTooltip();
    albumPicker.close();
    clearFlipOverlay();
    panel.classList.remove('album-maximized');
    syncFullscreenState?.();
    if (idleHandle) {
      if (typeof cancelIdleCallback === 'function') cancelIdleCallback(idleHandle);
      else clearTimeout(idleHandle);
      idleHandle = 0;
    }
    if (resizeTimer) {
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(resizeTimer);
      else clearTimeout(resizeTimer);
      resizeTimer = 0;
    }
    lastBookSize = '';
    for (const parsed of storyParsedCache.values()) {
      for (const block of parsed.blocks || []) block._decodedImg = null;
    }
    spread.replaceChildren();
  });

  const onLayoutChange = () => {
    if (!panel.open || !pages.length) return;
    const {firstPage, anchorKey, pageInChapter} = currentPageAnchor();
    finishRebuild(firstPage, anchorKey, pageInChapter);
  };
  spreadMedia.addEventListener?.('change', onLayoutChange);
  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(() => {
      if (!panel.open || !pages.length) return;
      const sizeKey = Math.round(spread.clientWidth / 4) + 'x' + Math.round(spread.clientHeight / 4);
      if (!spread.clientWidth || !spread.clientHeight || sizeKey === lastBookSize) return;
      lastBookSize = sizeKey;
      if (resizeTimer) {
        if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(resizeTimer);
        else clearTimeout(resizeTimer);
      }
      const run = () => {
        resizeTimer = 0;
        if (panel.open && pages.length) onLayoutChange();
      };
      resizeTimer = typeof requestAnimationFrame === 'function'
        ? requestAnimationFrame(run) : setTimeout(run, 16);
    });
    ro.observe(book);
  }

  return {
    open,
    hasPersonMedia,
    hasFamilyMedia,
    hasCoupleMedia,
    hasPersonStory,
    hasFamilyStory,
    hasCoupleStory,
    invalidate() {
      catalog = null;
      storyParsedCache.clear();
      if (panel.open) {
        const {firstPage, anchorKey, pageInChapter} = currentPageAnchor();
        rebuildAlbum(firstPage, anchorKey, pageInChapter);
      }
    },
    refreshLanguage() {
      catalog = null;
      albumPicker.sync();
      syncFullscreenState?.();
      if (panel.open) {
        const {firstPage, anchorKey, pageInChapter} = currentPageAnchor();
        rebuildAlbum(firstPage, anchorKey, pageInChapter);
      }
    }
  };
}

if (typeof module !== 'undefined') {
  module.exports = {
    hasAlbumMediaFile, isStoryMediaItem, normalizeMediaPath, albumFileKey, hasAnyAlbumMedia,
    buildAlbumCatalog, immediateFamilyIds, albumScopeMembers, collectAlbumEntries,
    parseStoryInline, parseStoryMarkdown, tokenizeStoryRuns, collectAlbumStories,
    probeImageHeaderDimensions, paginateAlbumEntries, wireAlbum
  };
}
