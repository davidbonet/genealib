// Reorder display lists only. Keep the recorded family order for the tree.
function namedPeopleFirst(items, name, compare = () => 0) {
  return Array.from(items).sort((a,b) =>
    Number(name(a) === '?') - Number(name(b) === '?') || compare(a,b));
}

const pickerCollators = new Map();
function pickerPeople(people) {
  let collator = pickerCollators.get(viewerLanguage);
  if (!collator) {
    collator = new Intl.Collator(viewerLanguage, {sensitivity:'base'});
    pickerCollators.set(viewerLanguage, collator);
  }
  return namedPeopleFirst(people, person => person.name,
    (a,b) => collator.compare(a.pickerName, b.pickerName));
}

function searchWords(text) {
  return foldTreeText(text).replace(/['·]/gu, '')
    .match(/[\p{L}\p{N}]+/gu) ?? [];
}

function personPickerIndex(options, archive) {
  const index = new Map(options.map(option => [option.value, {
    option, names:[{words:searchWords(option.dataset.pickerName)},
      ...(option.nameForms || []).map(form => ({words:searchWords(form.name)})),
      ...(option.searchNames || []).map(name => ({words:searchWords(name)}))]
  }]));
  // The result label stays in the selected language, even if the query was
  // in another script. Only full trees expose additional NAME records.
  for (const event of archive?.events || []) {
    if (event.tag === 'NAME' && event.alias) {
      const entry = index.get(event.owner);
      if (!entry) continue;
      const alias = event.value === entry.option.dataset.name ? undefined : event.value;
      for (const form of event.nameForms || [{name:event.value}]) {
        entry.names.push({alias,words:searchWords(form.name)});
      }
    }
  }
  return Array.from(index.values());
}

function personPickerMatches(index, terms, included) {
  const matches = [];
  for (const {option, names} of index) {
    if (!terms.length && !included(option)) continue;
    const match = names.find(({words}) => terms.every(term => words.some(word => word.includes(term))));
    if (match) matches.push({option, alias:match.alias});
  }
  return matches;
}

// Search the text already published in this edition. The original cards keep
// their full facts and gallery links even when the active drawing is compact.
function foldTreeText(text) {
  if (!/[^\x00-\x7f]/.test(text)) return text.toLowerCase();
  // Greek sigma changes shape at the end of a word. Match partial names
  // and aliases across all languages, preserving offsets for highlights.
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ς/g, 'σ').replace(/[‘’]/g, "'");
}

function treeSearchField(source) {
  if (source.localName === 'figcaption') {
    const caption = document.createElement('div');
    caption.className = 'word-caption';
    caption.append(...source.cloneNode(true).childNodes);
    source = caption;
  }
  const text = typeof source === 'string' ? source : source.textContent;
  return {source, text, folded: foldTreeText(text)};
}

function treeMatchRanges({text, folded}, query) {
  if (!query || !folded.includes(query)) return [];
  // A decomposed accent takes up space in the original, but not in the index.
  let offsets;
  if (folded.length !== text.length) {
    offsets = [];
    for (const part of text.matchAll(/\P{M}\p{M}*/gu)) {
      const length = foldTreeText(part[0]).length;
      for (let i = 0; i < length; i++) offsets.push(part.index);
    }
    offsets.push(text.length);
  }
  const ranges = [];
  for (let i = folded.indexOf(query); i !== -1; i = folded.indexOf(query, i + query.length)) {
    const end = i + query.length;
    ranges.push(offsets ? [offsets[i], offsets[end]] : [i, end]);
  }
  return ranges;
}

// Work on a copy so links and citations survive, including when a phrase
// straddles a place link. Never parse the query or archive text as HTML.
function markedTreeField(field, query, tag = 'p') {
  const fromText = typeof field.source === 'string';
  const block = fromText ? document.createElement(tag)
    : typeof field.source === 'function' ? field.source() : field.source.cloneNode(true);
  if (fromText) block.textContent = field.text;
  const ranges = treeMatchRanges(field, query);
  if (!ranges.length) return block;
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  let offset = 0, index = 0;
  for (const node of nodes) {
    const end = offset + node.length;
    const fragment = document.createDocumentFragment();
    let cursor = 0;
    while (index < ranges.length && ranges[index][0] < end) {
      const [start, stop] = ranges[index];
      const mark = document.createElement('mark');
      const left = Math.max(0, start - offset);
      fragment.append(node.data.slice(cursor, left));
      cursor = Math.min(stop, end) - offset;
      mark.textContent = node.data.slice(left, cursor);
      fragment.append(mark);
      if (stop > end) break;
      index++;
    }
    if (cursor) {
      fragment.append(node.data.slice(cursor));
      node.replaceWith(fragment);
    }
    offset = end;
  }
  return block;
}

function treeSearchFacts(card) {
  const facts = [];
  for (const line of card.querySelectorAll('text.fact')) {
    if (line.classList.contains('continuation')) facts[facts.length - 1] += ' ' + line.textContent;
    else facts.push(line.textContent);
  }
  return facts.map(treeSearchField);
}

function lazyNoteField(note, prepareNode, fold = foldTreeText) {
  const refs = note.refs.length ? note.refs.join(' – ') : '';
  const text = note.text + refs;
  return {
    text, folded: fold(text),
    source() {
      const p = htmlElement('p', note.text, 'description');
      if (note.eventFact) p.classList.add('event-fact');
      if (refs) p.append(htmlElement('small', refs));
      prepareNode?.(p);
      return p;
    }
  };
}

function lazyCaptionField(item, inline, prepareNode, fold = foldTreeText) {
  const text = photoCaptionText(item, inline);
  return {
    text, folded: fold(text),
    source() {
      const caption = document.createElement('div');
      caption.className = 'word-caption';
      const fig = photoFigure(item, false, inline).querySelector('figcaption');
      caption.append(...fig.childNodes);
      prepareNode?.(caption);
      return caption;
    }
  };
}

function lazyParagraphField(text, prepareNode, fold = foldTreeText) {
  return {
    text, folded: fold(text),
    source() {
      const p = htmlElement('p', text);
      prepareNode?.(p);
      return p;
    }
  };
}

function treeSearchIndex(options, originalCards, archive, model = null, prepareNode = null) {
  const foldCache = new Map(), stringFields = new Map();
  function fold(text) {
    let value = foldCache.get(text);
    if (value === undefined) {
      value = foldTreeText(text);
      foldCache.set(text, value);
    }
    return value;
  }
  function textField(text) {
    let field = stringFields.get(text);
    if (!field) {
      field = {source: text, text, folded: fold(text)};
      stringFields.set(text, field);
    }
    return field;
  }
  const byPerson = new Map(), aliases = new Map();
  for (const event of archive?.events || []) {
    if (event.alias && event.nameForms) {
      if (!aliases.has(event.owner)) aliases.set(event.owner,[]);
      aliases.get(event.owner).push(...event.nameForms);
    }
    if (!event.refs.length) continue;
    const citation = {facts: event.lines.map(textField), refs: event.refs.map(textField)};
    for (const id of event.ids) {
      if (!byPerson.has(id)) byPerson.set(id, []);
      byPerson.get(id).push(citation);
    }
  }
  const families = new Map();
  if (model?.biographies && model.families) {
    const names = new Map(options.map(option => [option.value, option.dataset.name]));
    for (const family of model.families) {
      if (!family.partners.length) continue;
      const profile = model.biographies.get(family.id);
      const factLines = typeof profileFacts === 'function' ? profileFacts(family, profile) : family.facts;
      const highlights = profile?.summary?.highlights || [];
      const fields = [...factLines, ...highlights].map(fact => lazyParagraphField(fact, prepareNode, fold));
      for (const item of profile?.portraits || []) fields.push(lazyCaptionField(item, false, prepareNode, fold));
      for (const note of profile?.notes || []) {
        fields.push(lazyNoteField(note, prepareNode, fold));
        for (const item of note.media) fields.push(lazyCaptionField(item, true, prepareNode, fold));
      }
      if (!fields.length) continue;
      const partners = namedPeopleFirst(family.partners, id => names.get(id));
      const title = profile?.groupTitle || uiNames(partners.map(id => names.get(id)));
      for (const id of partners) {
        if (!families.has(id)) families.set(id, []);
        families.get(id).push({title, fields});
      }
    }
  } else {
    for (const group of document.querySelectorAll('details[data-partners]')) {
      const fields = Array.from(group.querySelectorAll(':scope > div > p, .illustrated-note p.description, figcaption'),
        treeSearchField);
      if (!fields.length) continue;
      const title = group.querySelector('summary').textContent;
      for (const id of group.dataset.partners.split(' ')) {
        if (!families.has(id)) families.set(id, []);
        families.get(id).push({title, fields});
      }
    }
  }
  return options.map(option => {
    const id = option.value, card = originalCards?.get(id);
    const person = model?.peopleById?.get(id) || model?.people?.find(p => p.id === id);
    const name = textField(option.dataset.name);
    let facts, notes, captions;
    if (model?.biographies && person && !card) {
      const profile = model.biographies.get(id);
      const baseFacts = profile?.summary?.facts || person.facts || [];
      const ancestorFacts = person.ancestorGroups
        ? (model.incoming?.has(id)
          ? person.ancestorGroups.map(text => ui('Ancestors') + ' – ' + text.replaceAll('\n', ' '))
          : person.ancestorGroups.flatMap(text => text.split('\n')))
        : [];
      facts = [...baseFacts, ...ancestorFacts].map(textField);
      notes = (profile?.notes || []).map(note => lazyNoteField(note, prepareNode, fold));
      captions = [];
      for (const item of profile?.portraits || []) captions.push(lazyCaptionField(item, false, prepareNode, fold));
      for (const note of profile?.notes || []) {
        for (const item of note.media) captions.push(lazyCaptionField(item, true, prepareNode, fold));
      }
      if (typeof cardImages === 'function' && person.media?.length &&
          (!profile || person.media.some(m => m.profileOnly || m.role === 'arms'))) {
        for (const photo of cardImages(person, true, true)) {
          const title = photo.title || (photo.role === 'arms' ? ui('Coat of arms') : person.name || ui('Photograph'));
          if (!captions.some(caption => caption.text.includes(title))) {
            captions.push(textField(title));
          }
        }
      }
    } else {
      facts = treeSearchFacts(card);
      if (model?.biographies) {
        const profile = card.querySelector('.gallery-link') ? model.biographies.get(id) : null;
        notes = (profile?.notes || []).map(note => lazyNoteField(note, prepareNode, fold));
        captions = [];
        for (const item of profile?.portraits || []) captions.push(lazyCaptionField(item, false, prepareNode, fold));
        for (const note of profile?.notes || []) {
          for (const item of note.media) captions.push(lazyCaptionField(item, true, prepareNode, fold));
        }
      } else {
        const gallery = card.querySelector('.gallery-link')?.getAttribute('href');
        const profile = gallery && document.getElementById(gallery.slice(1));
        notes = Array.from(profile?.querySelectorAll('p.description') || [], treeSearchField);
        captions = Array.from(profile?.querySelectorAll('figcaption') || [], treeSearchField);
      }
      for (const title of card.querySelectorAll('image title')) {
        if (!captions.some(caption => caption.text.includes(title.textContent))) {
          captions.push(textField(title.textContent));
        }
      }
    }
    const groups = families.get(id) || [];
    const citations = byPerson.get(id) || [];
    const otherNames = [...(option.nameForms || []),...(aliases.get(id) || [])]
      .filter(form => form.name !== name.text).map(form => textField(form.name));
    const fields = [name, ...otherNames, ...facts, ...notes, ...captions, ...groups.flatMap(group => group.fields),
      ...citations.flatMap(c => [...c.facts, ...c.refs])];
    const folded = fields.map(field => field.folded).join('\0');
    return {id, name, facts, notes, captions, groups, fields, folded, citations, dates: archive?.years[id]};
  });
}

function treeSearchResult(person, query, onSelect, inView, relationship) {
  const matches = field => field.folded.includes(query);
  const article = document.createElement('article');
  article.className = inView ? 'word-result' : 'word-result outside-view';
  const heading = document.createElement('h3');
  const button = document.createElement('button');
  button.type = 'button';
  const action = document.createElement('small');
  action.textContent = ui(inView ? 'Show in tree ↑' : 'Outside view – Show in tree ↑');
  button.append(markedTreeField(person.name, query, 'span'), action);
  button.onclick = onSelect;
  heading.append(button);
  article.append(heading);
  const meta = document.createElement('div');
  meta.className = 'result-meta';
  const facts = person.facts.filter(field => matches(field) || /^[✳†].*, /u.test(field.text));
  if (person.dates) {
    const {BIRT, DEAT} = person.dates;
    // A matching fact or a date with a place already gives the date below.
    const years = [BIRT && '✳ ' + BIRT, DEAT && '† ' + DEAT]
      .filter(date => date && !facts.some(({text}) => text === date || text.startsWith(date + ', ')))
      .join('   ');
    if (years) meta.append(years);
  }
  if (relationship) {
    if (relationship.text) meta.append(markedTreeField(treeSearchField(relationship.text), query, 'span'));
    if (relationship.more) meta.append(relationship.more);
    const compare = document.createElement('button');
    compare.type = 'button';
    compare.textContent = ui('Compare people');
    compare.onclick = relationship.compare;
    meta.append(compare);
  }
  if (meta.childNodes.length) article.append(meta);
  for (const field of facts) {
    const fact = markedTreeField(field, query);
    fact.className = 'word-facts';
    article.append(fact);
  }
  const passages = person.notes.filter(matches);
  if (!passages.length && person.notes.length) passages.push(person.notes[0]);
  for (const note of passages) article.append(markedTreeField(note, query));
  for (const field of person.captions.filter(matches)) {
    const caption = markedTreeField(field, query);
    caption.className = 'word-caption';
    article.append(caption);
  }
  for (const group of person.groups) {
    const found = group.fields.filter(matches);
    if (!found.length) continue;
    const title = document.createElement('h4');
    title.textContent = ui('Family group – ') + group.title;
    article.append(title);
    for (const field of found) article.append(markedTreeField(field, query));
  }
  for (const citation of person.citations) {
    if (!citation.facts.some(matches) && !citation.refs.some(matches)) continue;
    const source = document.createElement('details');
    source.className = 'result-source';
    const summary = document.createElement('summary');
    const claim = citation.facts.find(matches) || citation.facts[0];
    summary.append(ui('Source – '), markedTreeField(claim,query,'span'));
    source.append(summary);
    for (const ref of citation.refs) source.append(markedTreeField(ref, query));
    source.open = citation.refs.some(matches);
    article.append(source);
  }
  if (passages.length < person.notes.length) {
    const rest = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = ui('More from this biography');
    rest.append(summary);
    for (const note of person.notes) {
      if (!passages.includes(note)) {
        rest.append(typeof note.source === 'function' ? note.source() : note.source.cloneNode(true));
      }
    }
    article.append(rest);
  }
  return article;
}

function treeSearchMatches(person, query, termsFor, checkTerms = typeof canMatchKinshipQuery !== 'function' || canMatchKinshipQuery(query)) {
  return (person.folded !== undefined ? person.folded.includes(query) : person.fields.some(field => field.folded.includes(query)))
    || (checkTerms && termsFor(person.id).some(term => foldTreeText(term).includes(query)));
}

function wireTreeSearch(options, originalCards, viewport, focusPerson, showAll, openPerson, archive, relative, termsFor, model = null, prepareNode = null) {
  const input = document.getElementById('word-search');
  const examples = document.getElementById('word-examples');
  const visibleOnly = document.getElementById('word-visible');
  const status = document.getElementById('word-status');
  const jump = document.getElementById('word-jump');
  const all = document.getElementById('word-all');
  const section = document.getElementById('word-results');
  const heading = document.getElementById('word-heading');
  const list = document.getElementById('word-list');
  const more = document.getElementById('word-more');
  let index, cards, query, results, shown, matchedCards = [], initialized = false;

  function select(id) {
    if (cards.has(id)) {
      focusPerson(cards.get(id)[0]);
      viewport.focus({preventScroll: true});
      viewport.scrollIntoView({block: 'center'});
      return;
    }
    if (openPerson) {
      Promise.resolve(openPerson(id)).then(() => {
        if (cards.has(id)) focusPerson(cards.get(id)[0]);
        viewport.focus({preventScroll: true});
        viewport.scrollIntoView({block: 'center'});
      });
    } else if (showAll) {
      Promise.resolve(showAll()).then(() => {
        if (cards.has(id)) focusPerson(cards.get(id)[0]);
        viewport.focus({preventScroll: true});
        viewport.scrollIntoView({block: 'center'});
      });
    }
  }
  function appendResults() {
    const batch = results.slice(shown, shown + 12);
    for (const person of batch) {
      list.append(treeSearchResult(person, query, () => select(person.id), cards.has(person.id), relative(person.id, query)));
    }
    shown += batch.length;
    more.hidden = shown === results.length;
  }
  function update() {
    query = foldTreeText(input.value.trim());
    if (query) index ??= treeSearchIndex(options, originalCards, archive, model, prepareNode);
    const checkTerms = query ? (typeof canMatchKinshipQuery !== 'function' || canMatchKinshipQuery(query)) : false;
    const found = query ? index.filter(person => (!visibleOnly.checked || cards.has(person.id))
      && treeSearchMatches(person, query, termsFor, checkTerms)) : [];
    const matching = new Set(found.filter(person => cards.has(person.id)).map(person => person.id));
    const hasOutside = matching.size < found.length;
    results = namedPeopleFirst(found, person => person.name.text,
      (a,b) => Number(matching.has(b.id)) - Number(matching.has(a.id)));
    for (const card of matchedCards) card.removeAttribute('data-word-match');
    matchedCards = [];
    for (const id of matching) {
      for (const card of cards.get(id) || []) {
        card.setAttribute('data-word-match', '');
        matchedCards.push(card);
      }
    }
    status.parentElement.hidden = !query && examples.hidden;
    status.hidden = !query;
    if (!examples.hidden) {
      for (const button of examples.querySelectorAll('button')) {
        button.setAttribute('aria-pressed', String(query === foldTreeText(button.textContent)));
      }
    }
    status.classList.toggle('has-matches', results.length > 0);
    const totalLabel = countLabel(results.length, 'person');
    status.textContent = !query ? '' : !results.length ? ui('No matches')
      : hasOutside ? totalLabel + ' (' + uiMessage('{0} in this view', matching.size) + ')' : totalLabel;
    jump.hidden = section.hidden = !results.length;
    all.hidden = !hasOutside;
    heading.textContent = uiMessage('Results for “{0}”', input.value.trim())
      + ' – ' + status.textContent;
    list.replaceChildren();
    shown = 0;
    appendResults();
  }
  input.oninput = update;
  visibleOnly.onchange = update;
  input.onkeydown = event => {
    if (event.isComposing) return;
    if (event.key === 'Escape') {
      input.value = '';
      update();
    } else if (event.key === 'Enter' && results.length) {
      event.preventDefault();
      if (results.length === 1) select(results[0].id);
      else jump.click();
    }
  };
  all.onclick = showAll;
  jump.onclick = () => {
    heading.focus({preventScroll: true});
    section.scrollIntoView({block: 'start'});
  };
  more.onclick = () => {
    const first = shown;
    appendResults();
    list.children[first].querySelector('button').focus();
  };
  document.getElementById('word-back').onclick = () => {
    input.focus();
    input.select();
  };
  return {
    select,
    resetIndex(cards) {
      originalCards = cards;
      index = null;
    },
    refresh(drawing) {
      cards = new Map();
      matchedCards = [];
      for (const card of drawing.querySelectorAll('.person')) {
        const id = card.dataset.person || card.id;
        if (!cards.has(id)) cards.set(id, []);
        cards.get(id).push(card);
      }
      visibleOnly.parentElement.hidden = cards.size >= options.length;
      if (!initialized || query || input.value.trim()) {
        initialized = true;
        update();
      }
    }
  };
}
