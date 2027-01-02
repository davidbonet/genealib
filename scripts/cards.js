// All file-supplied text goes through text nodes. Imported links use only
// local fragments or object URLs for files selected in the same import.
function htmlElement(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function localLink(label, target, className) {
  const link = htmlElement('a',label,className);
  link.href = '#' + target;
  return link;
}

// Only the verified samples use these credit labels. Keep the source title,
// artist, licence links and original export attribution intact.
function demoCredit(ref) {
  if (viewerLanguage === 'en') return ref;
  return ref.split(' / ').map(part => {
    const dated = /^(.+), (\d+)th century$/.exec(part);
    if (!dated) return ui(part);
    return ui(dated[1]) + ', ' + centuryLabel(Number(dated[2])).replace(/^./,c => c.toLowerCase());
  }).join(' / ');
}

function photoTitle(item) {
  return item.title || ui(item.story || item.role === 'story' ? 'Stories'
    : item.pdf || item.downloadOnly || item.role === 'document' ? 'Document'
    : item.role === 'arms' ? 'Coat of arms' : 'Photograph');
}

function photoCaptionText(item, inline = false) {
  const documentFile = item.pdf || item.downloadOnly;
  let text = photoTitle(item);
  if (item.caption) text += item.caption;
  if (item.demo && !inline) {
    for (const part of item.refs.map(demoCredit).join(' – ').split(/(https:\/\/\S+)/)) {
      text += part.startsWith('https://commons.wikimedia.org/')
        ? ui('View original on Wikimedia Commons') : part;
    }
  } else if (!item.demo && item.refs.length) {
    text += item.refs.join(' – ');
  }
  if (!(item.mediaKey || item.url)) text += ui(' – File unavailable');
  else if (!item.demo && documentFile) {
    if (item.pdf) text += ' – PDF';
    text += ' – ' + ui('Download original') + (item.downloadOnly ? ' (' + item.downloadOnly.toUpperCase() + ')' : '');
  }
  return text;
}

function photoFigure(item, original = false, inline = false) {
  const figure = htmlElement('figure'), caption = htmlElement('figcaption');
  const documentFile = item.pdf || item.downloadOnly;
  const title = photoTitle(item);
  if ((item.mediaKey || item.url) && !documentFile) {
    const image = htmlElement('img');
    image.alt = title;
    if (!original) image.loading = 'lazy';
    image.src = !original && item.preview && (inline || !item.crop) ? item.preview : item.url;
    if (!original && inline && item.crop && !item.preview && !item.cropFailed && typeof ensurePhotoCrops === 'function') {
      if (item.id) image.dataset.cropPending = item.id;
      ensurePhotoCrops([item]).then(() => {
        if (item.preview) image.src = item.preview;
        image.removeAttribute('data-crop-pending');
      });
    }
    if (original) figure.append(image);
    else {
      const link = localLink('',item.id);
      link.dataset.photo = item.id;
      link.append(image);
      figure.append(link);
    }
  }
  if (original) caption.append(htmlElement('h2',title),htmlElement('p','','photo-context'));
  else caption.append(title);
  if (item.caption) caption.append(htmlElement('p',item.caption));
  // Keep long archive credits in the photo dialog and in export metadata.
  if (item.demo && !inline) {
    figure.classList.add('demo-portrait');
    const credits = htmlElement('p','','photo-sources');
    for (const part of item.refs.map(demoCredit).join(' – ').split(/(https:\/\/\S+)/)) {
      if (part.startsWith('https://')) {
        const link = htmlElement('a',part.startsWith('https://commons.wikimedia.org/')
          ? ui('View original on Wikimedia Commons') : part);
        link.href = part;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        credits.append(link);
      } else credits.append(part);
    }
    caption.append(credits);
  } else if (!item.demo && item.refs.length) caption.append(htmlElement('p',item.refs.join(' – '),'photo-sources'));
  if (!(item.mediaKey || item.url)) caption.append(htmlElement('small',ui(' – File unavailable')));
  else if (!item.demo && (documentFile || original)) {
    if (item.pdf) {
      const pdf = htmlElement('a','PDF');
      pdf.href = item.url;
      pdf.target = '_blank';
      pdf.rel = 'noopener noreferrer';
      caption.append(' – ',pdf);
    }
    const download = htmlElement('a',ui('Download original') + (item.downloadOnly ? ' ('+item.downloadOnly.toUpperCase()+')' : ''));
    download.href = item.url;
    download.download = item.filename;
    const action = htmlElement('span',' – ','card-action');
    action.append(download);
    caption.append(action);
  }
  figure.append(caption);
  return figure;
}

// A scan may illustrate several claims. Keep every citation and display the
// same scan once per panel. A different crop, caption or file is a new figure.
function uniqueFigures() {
  const shown = new Set();
  return item => {
    const file = item.mediaKey || item.url || [item.fileIndex,item.path];
    const key = JSON.stringify([file,item.crop,item.title,item.caption,item.refs]);
    if (shown.has(key)) return false;
    shown.add(key);
    return true;
  };
}

function hasBiography(record) {
  return record.notes.length || record.media.some(item => !item.profileOnly && !item.story && item.role !== 'story');
}

// A change of house number isn't evidence of a change of street. Keep named
// houses and different streets. Compare addresses only within the same town.
function cardStreets(visits) {
  const unique = new Map();
  for (const event of visits) {
    let address = (event.address || '').trim();
    if (!address) continue;
    if (visits.length > 1 && event.place) {
      const house = /^n[uú]mero \d+ \((.+)\)$/i.exec(address);
      address = house?.[1] || address.replace(/\s+\(n[uú]mero \d+\)$/i,'')
        .replace(/,\s*\d+\w?(?: [iy] \d+)?(?:,.*|\s+\(.*\))?$/u,'');
      if (/^n[uú]mero \d+$/i.test(address) && event.place) continue;
    }
    const key = foldTreeText(address).replace(/^(?:calle|carrer) (?:de[l]? )?/,'')
      .replace(/[. -]+/g,' ');
    if (!unique.has(key) || unique.get(key).length > address.length) unique.set(key,address);
  }
  const streets = [...unique.values()];
  // With long lists of variants, keep the town and any named houses.
  // Street-level observations remain together under Records and sources.
  const houses = streets.filter(x => /^(?:cal |ca |casa |mas |torre |house )/i.test(x));
  return (streets.length > 2 && visits[0].place ? houses : streets).join(' / ');
}

// Only shorten exact dates to a year. Keep the qualifier on estimates and
// limits, and show a range only if the record explicitly gives one.
function residenceDate({rawDate = '', date}) {
  const [year] = dateParts(rawDate);
  if (year) return String(year);
  if (/^FROM \d{3,4}$/.test(rawDate)) return rawDate.slice(5)+'-';
  const span = /^FROM (.+) TO (.+)$/.exec(rawDate);
  if (span) {
    const [a] = dateParts(span[1]), [b] = dateParts(span[2]);
    if (a && b && a !== b) return a+'–'+b;
  }
  return date;
}

// Sort observations, without turning the first and last census into a period
// of continuous residence. A documented return gets its own line.
function cardResidences(events, addresses) {
  const multiple = new Set(events.map(e => e.place).filter(Boolean)).size > 1;
  const visits = [];
  const start = e => dateParts((e.rawDate || '').replace(/^(?:FROM|BET) (.+?)(?: (?:TO|AND) .+)?$/,'$1'));
  const order = e => {
    const [year,month=0,day=0] = start(e);
    return year ? year*10000+month*100+day : Infinity;
  };
  for (const e of [...events].sort((a,b) => order(a)-order(b))) {
    if (!addresses && !e.place) continue;
    // Don't infer a later move from an entry without a usable start date.
    const previous = !start(e).length ? visits.find(v => v[0].place === e.place) : visits.at(-1);
    if (previous && previous[0].place === e.place) previous.push(e);
    else visits.push([e]);
  }
  return visits.map(group => {
    const [first] = group;
    const street = addresses && cardStreets(group);
    const place = [street,first.place].filter(Boolean).join(', ');
    const dates = [...new Set(group.map(residenceDate).filter(Boolean))];
    if (dates.length === 1 && (multiple || !addresses || !/^\d+$/.test(dates[0]))) return dates[0]+' '+place;
    const label = street || multiple && dates.length ? place : first.type+' – '+place;
    return dates.length ? label+' ('+dates.join(', ')+')' : label;
  });
}

// Group equivalent spellings only for display, using a form actually recorded
// on this person. Never merge a day labourer, a landowner or a compound trade.
function cardTrades(group) {
  const names = new Map();
  for (const {value} of group) {
    const word = foldTreeText(value);
    const key = /^(?:pages|llaurador|labrador|agricultor)$/.test(word) ? 'llaurador' : word;
    if (!names.has(key) || word === key) names.set(key,value);
  }
  return [...names.values()].filter(s => !/^(?:jubilat|jubilada|jubilado)$/i.test(s));
}

const yearAgeFormats = new Map();
function formatAgeYears(years) {
  let formatter = yearAgeFormats.get(viewerLanguage);
  if (!formatter) {
    formatter = new Intl.NumberFormat(viewerLanguage,{style:'unit',unit:'year',unitDisplay:'long'});
    yearAgeFormats.set(viewerLanguage, formatter);
  }
  return formatter.format(years);
}

// Keep the full event, including its citations and media, whenever its
// description is condensed on the diagram. Work only with localized,
// privacy-filtered events. Never store these summaries on the GEDCOM model.
function detailedCardSummary(record, events, indexes, placeIndexes = new Map()) {
  const changes = new Map(), places = new Map(), details = new Map();
  const jobs = new Map(), positions = new Map(), homes = [];
  const busy = record.facts.length >= 4;
  const originals = new Set(), highlights = [];
  function replace(event, lines = [], evidence = false) {
    const index = indexes.get(event);
    changes.set(index,lines);
    details.set(event,record.facts[index]);
    if (evidence) originals.add(event);
  }
  function group(map,key,e) {
    if (!map.has(key)) map.set(key,[]);
    map.get(key).push(e);
    replace(e,[],true);
  }
  function display(first,lines) {
    changes.set(indexes.get(first),lines);
    highlights.push(...lines);
  }
  for (const event of events) {
    if (!indexes.has(event)) continue;
    const {tag,type,value,place,date,family} = event;
    const line = record.facts[indexes.get(event)];
    if (tag === 'DEAT' && event.ages?.length === 1 && /^\d+y$/.test(event.ages[0])) {
      const years = +event.ages[0].slice(0,-1);
      const age = formatAgeYears(years);
      const index = indexes.get(event);
      changes.set(index,[line+' ('+age+')']);
      changes.set(index+1,[]);
    } else if (tag === 'NAME') {
      const name = foldTreeText(record.name);
      const alias = foldTreeText(value);
      const parts = name.split(/\s+/), other = alias.split(/\s+/);
      const shorter = other.every(word => parts.includes(word));
      const variant = other.length <= parts.length && other.some(word => parts.includes(word));
      const distinctive = /[«(]/.test(value) || /^(?:MARRIED|BIRTH|IMMIGRANT)$/i.test(event.customType);
      if (shorter || busy || line.length > 38 || !distinctive && (variant || other.length === 1 && parts.length > 1)) {
        replace(event,[],true);
        if (distinctive && !shorter) highlights.push(line);
      }
    } else if (tag === 'OCCU' && value) {
      // A dated office has a different meaning from repeated observations
      // of a trade. Keep separate terms and their actual dates.
      if (event.customType) {
        group(positions,JSON.stringify([type,value,place]),event);
      } else group(jobs,type,event);
    } else if (tag === 'RESI' && (place || event.address) && !value && !event.customType) {
      homes.push(event);
      replace(event,[],true);
    } else if (tag === 'BIRT' && !value && !place && !date && !event.address) {
      // An undated family link can carry a document without a birth label.
      changes.set(indexes.get(event),[]);
    } else if (tag === 'FACT' && /^casa$/i.test(type) && /^(?:cal |ca |casa |pubilla |hereu )/i.test(value) && !date && !place) {
      replace(event,[value],true);
      highlights.push(value);
    } else if (tag === 'EVEN' && !family && /^(?:servei militar|servicio militar|military service|mobilització|mobilization|mobilisation)(?: |$)/i.test(type)) {
      const label = value && foldTreeText(value).startsWith(foldTreeText(type)) ? value : [type,value].filter(Boolean).join(' – ');
      if (line.length > 30 || !value) {
        const text = [label,date,place].filter(Boolean).join(' – ');
        replace(event,[text],true);
        highlights.push(text);
      }
    } else if ((tag === 'EVEN' && line.length > (busy ? 30 : 42)) || (tag === 'FACT' && line.length > 54)) {
      if (family && !record.marriages?.length) replace(event,[[type,date,place].filter(Boolean).join(', ')]);
      else replace(event,[],tag === 'EVEN' && (/^inscripció al cens/i.test(type) ||
        (/^presència$/i.test(type) && events.some(e => e.tag === 'RESI' && e.place === place))));
    }
  }
  for (const [type,entries] of jobs) {
    const names = cardTrades(entries);
    const [e] = entries;
    if (entries.length === 1 && names.length && !e.date && !e.place && !e.address && !e.refs.length) {
      changes.delete(indexes.get(e));
      details.delete(e);
      originals.delete(e);
      continue;
    }
    display(entries[0],names.length ? [type+' – '+names.join(', ')] : []);
  }
  for (const entries of positions.values()) {
    const [first] = entries;
    const place = first.place && !foldTreeText(first.value).replace(/'/g,' ').endsWith(' '+foldTreeText(first.place)) ? first.place : '';
    const plain = entries.length > 1 && entries.every(e => dateParts(e.rawDate || '').length);
    const dates = [...new Set(entries.map(e => plain ? dateParts(e.rawDate)[0] : e.date).filter(Boolean))];
    if (plain) dates.sort((a,b) => a-b);
    display(first,[[first.value,place,dates.join(', ')].filter(Boolean).join(' – ')]);
  }
  if (homes.length) {
    const [first] = homes;
    if (first.family && record.marriages?.length) highlights.push(...cardResidences(homes,true));
    else display(first,cardResidences(homes,true));
    const rows = homes.filter(e => placeIndexes.has(e));
    for (const e of rows) places.set(placeIndexes.get(e),[]);
    if (rows.length) places.set(placeIndexes.get(rows[0]),cardResidences(rows,false));
  }
  if (!changes.size) return null;
  function update(field,replacements) {
    const lines = [], dates = {};
    for (const [index,text] of record[field].entries()) {
      const next = replacements.get(index) || [text];
      const date = record.dateOnly?.[field]?.[index];
      if (date && next[0]?.includes(date)) dates[lines.length] = date;
      lines.push(...next);
    }
    return [lines,dates];
  }
  const [facts,dateOnly] = update('facts',changes);
  const [placeLines,placeDates] = update('places',places);
  return {facts,dateOnly,details,originals,highlights,places:placeLines,placeDates};
}

// The same passages feed the cards, full biographies, print and appendix.
// Prefer a cited passage over an event and an event over a loose attachment.
// Build them after localization and address filtering, never in the saved data.
function biography(record, events = [], summary = null) {
  const include = uniqueFigures();
  const visible = item => !item.profileOnly && !item.story && item.role !== 'story' && include(item);
  const notes = record.notes.map(note => ({...note,media:note.media.filter(visible)}));
  // Keep independent stories in the main text. Repetitive transcription
  // series can be expanded together with the dated facts they document.
  const series = new Map();
  for (const note of notes) {
    if (!/transcrip(?:tion|ció|ción):/i.test(note.text)) continue;
    const key = foldTreeText(note.text).split(/\s+/).slice(0,2).join(' ');
    if (!series.has(key)) series.set(key,[]);
    series.get(key).push(note);
  }
  for (const rows of series.values()) {
    if (rows.length > 1) for (const row of rows) row.evidence = true;
  }
  const portraits = cardImages(record,true,true).filter(visible);
  const byEvent = new Map();
  for (const item of record.media) {
    const event = events[item.eventIndex];
    if (!event || !visible(item)) continue;
    if (!byEvent.has(event)) byEvent.set(event,[]);
    byEvent.get(event).push(item);
  }
  const passages = new Map();
  for (const event of events) {
    const detail = summary?.details.get(event);
    if (!detail && !byEvent.has(event)) continue;
    const text = detail || event.lines.join(' – ');
    if (!passages.has(text)) {
      const note = {text,refs:[],media:[],attachment:!detail,eventFact:true};
      passages.set(text,note);
      notes.push(note);
    }
    const note = passages.get(text);
    if (summary?.originals.has(event) || (event.tag === 'NAME' && !event.alias)) note.evidence = true;
    note.refs = [...new Set([...note.refs,...event.refs])];
    note.media.push(...(byEvent.get(event) || []));
  }
  const photos = [], documents = [];
  for (const item of record.media) {
    if (!visible(item)) continue;
    const documentFile = item.role === 'document' || item.pdf || item.downloadOnly;
    (documentFile ? documents : photos).push(item);
  }
  if (photos.length) notes.push({text:ui('Photographs'),refs:[],media:photos,attachment:true});
  if (documents.length) notes.push({text:ui('Other documents'),refs:[],media:documents,attachment:true});
  const compact = summary && {facts:summary.facts,dateOnly:summary.dateOnly,
    places:summary.places,placeDates:summary.placeDates,highlights:summary.highlights};
  return {notes,portraits,summary:compact};
}

// The full person and family dialogs also render the notes with their sources.
function profileFacts(record, profile) {
  const inNotes = new Set(profile?.notes.filter(note => note.eventFact).map(note => note.text));
  return record.facts.filter(fact => !inNotes.has(fact));
}

function toggleBiographyPhotos(button, folded) {
  const row = button.closest('.illustrated-note');
  const rest = row.querySelectorAll('figure').length - 4;
  row.classList.toggle('folded',folded);
  button.setAttribute('aria-expanded',String(!folded));
  button.textContent = folded ? ui('Show more') + ' (+' + rest + ')' : ui('Show fewer');
}

function addNotes(container, notes, compact = false) {
  const sources = notes.filter(n => n.evidence);
  let disclosure;
  if (sources.length) {
    disclosure = htmlElement('details','','record-sources');
    disclosure.append(htmlElement('summary',ui('Records and sources')+' ('+sources.length+')','card-action'));
  }
  // The full biography opens every story. In the narrow inline card
  // allow longer accounts to unfold without displacing the whole tree.
  const count = notes.length - sources.length;
  let stories, visible = 0;
  if (compact && count > 4) {
    stories = htmlElement('details','','record-stories');
    stories.append(htmlElement('summary',ui('Show more')+' (+'+(count-3)+')','card-action'));
  }
  for (const note of notes) {
    const target = note.evidence ? disclosure : stories && ++visible > 3 ? stories : container;
    const p = htmlElement('p',note.text,'description');
    if (note.eventFact) p.classList.add('event-fact');
    if (note.refs.length) p.append(htmlElement('small',note.refs.join(' – ')));
    const figures = note.media;
    if (!figures.length) { target.append(p); continue; }
    const row = htmlElement('div','','illustrated-note'), images = htmlElement('div','','note-photos');
    if (note.attachment) row.classList.add('attachment');
    for (const item of figures) images.append(photoFigure(item,false,true));
    row.append(p,images);
    if (compact && figures.length > 4) {
      const more = htmlElement('button','','more-photos card-action');
      more.type = 'button';
      row.append(more);
      toggleBiographyPhotos(more,true);
    }
    target.append(row);
  }
  if (stories) container.append(stories);
  if (disclosure) container.append(disclosure);
}

function populateCardDisclosure(details, biographies, onPopulate) {
  const id = details.getAttribute?.('data-deferred-notes') || details.dataset?.deferredNotes;
  if (!id) return false;
  if (details.removeAttribute) details.removeAttribute('data-deferred-notes');
  else if (details.dataset) delete details.dataset.deferredNotes;
  const profile = biographies?.get(id);
  if (!profile?.notes.length) return false;
  const fragment = document.createDocumentFragment();
  addNotes(fragment, profile.notes, true);
  details.insertBefore(fragment, details.lastElementChild);
  onPopulate?.(details);
  return true;
}

function populateCardDisclosures(root, biographies, onPopulate) {
  for (const details of root.querySelectorAll('.card-info[data-deferred-notes]')) {
    populateCardDisclosure(details, biographies, onPopulate);
  }
}

function addDetails(profile, title, body, id) {
  const {notes,portraits} = profile;
  profile.title = id.startsWith('family-') ? uiBeforeName('Family group of ',title) : title;
  const group = htmlElement('details');
  group.id = id;
  if (portraits.length) {
    const gallery = htmlElement('div','','photos');
    for (const item of portraits) gallery.append(photoFigure(item));
    body.append(gallery);
  }
  for (const line of profile.summary?.highlights || []) body.append(htmlElement('p',line));
  addNotes(body,notes);
  group.append(htmlElement('summary',title),body);
  return group;
}

function renderGroups(tree, biographies) {
  const people = namedPeopleFirst(tree.people, person => person.name);
  const names = new Map(people.map(person => [person.id,person.name]));
  const profiles = document.getElementById('biographies');
  const groups = document.getElementById('groups');
  const expanded = new Set(Array.from(document.querySelectorAll('#archive-details details[open][id]'), node => node.id));
  profiles.replaceChildren(profiles.querySelector('summary'));
  groups.replaceChildren(groups.querySelector('summary'));
  document.getElementById('collections').replaceChildren();
  const profilePeople = people.filter(person => biographies.has(person.id));
  tree.personProfileIds = new Set(profilePeople.map(person => 'profile-' + person.id));
  for (const family of tree.families) {
    const profile = biographies.get(family.id);
    if (!profile) continue;
    const partners = namedPeopleFirst(family.partners, id => names.get(id));
    const children = namedPeopleFirst(family.children, id => names.get(id));
    const possible = namedPeopleFirst(family.challenged || [], id => names.get(id));
    const title = uiNames((partners.length ? partners : children.concat(possible)).map(id => names.get(id)));
    profile.groupTitle = title;
    profile.title = uiBeforeName('Family group of ', title);
  }
  for (const person of profilePeople) {
    const profile = biographies.get(person.id);
    if (profile) profile.title = person.name;
  }
  function buildFamilyEntry(family, unlinked) {
    const partners = namedPeopleFirst(family.partners, id => names.get(id));
    const children = namedPeopleFirst(family.children, id => names.get(id));
    const possible = namedPeopleFirst(family.challenged || [], id => names.get(id));
    const title = biographies.get(family.id)?.groupTitle
      || uiNames((partners.length ? partners : children.concat(possible)).map(id => names.get(id)));
    const body = htmlElement('div');
    for (const fact of profileFacts(family,biographies.get(family.id))) body.append(htmlElement('p',fact));
    for (const [label, ids] of [[family.contribution || 'Partners',partners],['Children',children],
        ['Possible children',possible]]) {
      if (!ids.length) continue;
      const list = htmlElement('ul');
      for (const id of ids) {
        const parents = family.parentSets?.[id];
        const suffix = parents ? ' (' + uiNames(parents.map(parent => names.get(parent))) + ')' : '';
        list.append(htmlElement('li',names.get(id) + suffix));
        unlinked?.delete(id);
      }
      body.append(htmlElement('h3',ui(label)),list);
    }
    const group = addDetails(biographies.get(family.id),title,body,family.id);
    if (partners.length) group.dataset.partners = partners.join(' ');
    return group;
  }
  tree.renderProfileBody = (personId, prepare) => {
    const profile = biographies.get(personId);
    if (!profile) return null;
    const body = htmlElement('div');
    if (profile.portraits.length) {
      const gallery = htmlElement('div','','photos');
      for (const item of profile.portraits) gallery.append(photoFigure(item));
      body.append(gallery);
    }
    for (const line of profile.summary?.highlights || []) body.append(htmlElement('p',line));
    addNotes(body,profile.notes);
    prepare?.(body);
    return body;
  };
  tree.renderFamilyGroup = (familyId, prepare) => {
    const family = tree.familiesById ? tree.familiesById.get(familyId) : tree.families.find(item => item.id === familyId);
    if (!family) return null;
    const group = buildFamilyEntry(family);
    prepare?.(group);
    return group;
  };
  let biographiesReady = false, groupsReady = false;
  tree.ensureBiographies = prepare => {
    if (!biographiesReady) {
      biographiesReady = true;
      const fragment = document.createDocumentFragment();
      for (const person of profilePeople) {
        const profile = addDetails(biographies.get(person.id),person.name,htmlElement('div'),'profile-'+person.id);
        profile.dataset.person = person.id;
        if (expanded.has(profile.id)) profile.open = true;
        fragment.append(profile);
      }
      profiles.append(fragment);
      (prepare || tree.onPopulateArchive)?.(profiles);
    }
    return Array.from(profiles.querySelectorAll(':scope > details'));
  };
  tree.ensureGroups = prepare => {
    if (!groupsReady) {
      groupsReady = true;
      const unlinked = new Set(names.keys());
      const fragment = document.createDocumentFragment();
      for (const family of tree.families) {
        const group = buildFamilyEntry(family, unlinked);
        if (expanded.has(group.id)) group.open = true;
        fragment.append(group);
      }
      if (unlinked.size) {
        const list = htmlElement('ul');
        for (const id of unlinked) list.append(htmlElement('li',names.get(id)));
        fragment.append(htmlElement('h3',ui('Other people')),list);
      }
      groups.append(fragment);
      (prepare || tree.onPopulateArchive)?.(groups);
    }
  };
  profiles.ontoggle = () => { if (profiles.open) tree.ensureBiographies(); };
  groups.ontoggle = () => { if (groups.open) tree.ensureGroups(); };
  const eager = people.length + tree.families.length <= 40;
  if (eager || expanded.has('biographies')) tree.ensureBiographies();
  if (eager || expanded.has('groups')) tree.ensureGroups();
  const nav = document.querySelector('.collection-nav');
  nav.replaceChildren();
  for (const [index, collection] of tree.collections.entries()) {
    const section = htmlElement('section','','collection');
    section.id = 'collection-' + index;
    section.tabIndex = -1;
    if (collection.place) section.dataset.place = collection.place;
    const grid = htmlElement('div','','collection-grid');
    for (const item of collection.media) grid.append(photoFigure(item));
    section.append(htmlElement('h2',collection.title));
    addNotes(section,collection.notes || []);
    section.append(grid,localLink(ui('Back to tree'),'tree','back-to-tree'));
    document.getElementById('collections').append(section);
    nav.append(localLink(collection.title,section.id,'collection-jump'));
    nav.hidden = false;
  }
  if (expanded.has('biographies')) profiles.open = true;
  if (expanded.has('groups')) groups.open = true;
}

// Keep the whole relationship, including any distinguishing path, on one line.
function kinshipCardLabels(labels, context, showAll, font) {
  if (!labels?.length) return [];
  context.font = '13px ' + (font || 'Inter, sans-serif');
  const more = showAll ? 0 : labels[0].more ?? labels.length - 1;
  const visible = showAll ? labels : labels.slice(0, 1);
  const counts = new Map();
  for (const {term} of visible) counts.set(term, (counts.get(term) || 0) + 1);
  return visible.map(({term, description}) => {
    // Two paths can have the same term but different shared ancestors.
    const text = counts.get(term) > 1 ? description || term : term;
    const width = context.measureText(text).width + (more ? 8 + context.measureText('+' + more).width : 0);
    return {style:'kinship-label', text, more, width:Math.ceil(width), height:more ? 24 : 18};
  });
}

function kinshipCardRow(label, name, width, y) {
  const term = treeSvgElement('text', {class:'kinship-label', y:y + label.height/2 + 2,
    'text-anchor':'middle'}, label.text);
  if (!label.more) return term;
  const action = treeSvgElement('g', {class:'kinship-button', role:'button', tabindex:0,
    'aria-haspopup':'dialog', 'aria-label':name + ' – ' + label.text + ' – '
      + uiMessage('All relationships ({0})', label.more + 1)});
  term.append(treeSvgElement('tspan', {class:'kinship-more', dx:6}, '+' + label.more));
  action.append(treeSvgElement('rect', {class:'kinship-hit', x:6-width/2, y:y-2,
    width:width-12, height:label.height, rx:4}), term);
  return action;
}

function pedigreeCard(person, context, font) {
  context.font = '17px ' + (font || 'Georgia, serif');
  const name = person.unnamed ? '?' : person.name;
  const shape = person.sex === 'M' ? 'square' : person.sex === 'F' ? 'circle' : 'diamond';
  const diamond = shape === 'diamond';
  const inside = name === '?' || (/^[\p{L}\d_-]*\d[\p{L}\d_-]*$/u.test(name)
    && context.measureText(name).width <= (diamond ? 28 : 34));
  const rows = treeCardLines(name,context,82,true);
  const size = diamond ? pedigreeSize/Math.SQRT2 : pedigreeSize;
  const width = Math.max(pedigreeSize,...rows.map(row => row.width+12));
  const labelHeight = inside ? 0 : rows.length*19+8;
  const node = treeSvgElement('g',{class:'person compact pedigree', id:person.id,
    role:'button', tabindex:0, 'aria-haspopup':'dialog', 'aria-label':person.name,
    'data-pedigree-width':width, 'data-label-height':labelHeight, 'data-pedigree-shape':shape});
  const symbol = treeSvgElement('rect',{x:-size/2,y:-size/2,width:size,height:size,
    rx:shape === 'circle' ? size/2 : 0});
  if (diamond) symbol.setAttribute('transform','rotate(45)');
  node.append(symbol);
  for (const [i,row] of rows.entries()) {
    node.append(treeSvgElement('text',{class:'name',y:inside ? 6 : pedigreeSize/2+19*(i+1),
      'text-anchor':'middle'},row.text));
  }
  return {node,width,height:pedigreeSize};
}

// A shield has its own slot. Attaching arms never displaces a third photograph.
function cardImages(record, portraits, arms, maximum = 3) {
  if ((!portraits && !arms) || !record.media?.length) return [];
  const include = uniqueFigures();
  for (const note of record.notes || []) for (const item of note.media) if (!item.profileOnly) include(item);
  // Couple cards have no disclosure. Keep direct family event images on the
  // connector, as well as explicit shields and portrait crops on either card.
  const available = record.media.filter(item => (item.mediaKey || item.url) && !item.pdf && !item.downloadOnly &&
    !item.story && item.role !== 'story' && item.role !== 'document' &&
    (item.eventIndex === undefined || record.partners || item.role === 'arms' || item.crop || item.profileOnly) &&
    include(item));
  const photos = portraits ? available.filter(item => item.role !== 'arms').slice(0,maximum) : [];
  const shield = arms && available.find(item => item.role === 'arms');
  if (shield) photos.push(shield);
  return photos;
}

let sharedMeasureContext = null;
function cardFactory(incoming, font, images, biographies) {
  const context = sharedMeasureContext ??= document.createElement('canvas').getContext('2d');
  const scale = (images?.textSize || 100)/100;
  const factFont = (12*scale)+'px ' + (font || 'Inter, sans-serif');
  function lines(text, name, limit, dateOnly) {
    context.font = name ? (15*scale)+'px ' + (font || 'Georgia, serif') : factFont;
    if (name) return treeCardLines(text, context, limit, true).map(row => ({...row, style:'name'}));
    const wrap = width => wrapTreeSvgText(text, line => context.measureText(line).width <= width);
    let wrapped = wrap(limit);
    // Avoid a house number, year or other short fragment on a line by itself.
    if (wrapped.length === 2 && context.measureText(wrapped[1]).width < limit / 3) {
      const balanced = wrap(limit * 0.75);
      if (balanced.length === 2) wrapped = balanced;
    }
    const approximate = !dateOnly && text.includes('≈');
    // Use the wrapped text so even a multi-line date keeps its own color.
    const date = dateOnly?.replace(/\s+/g,' ');
    let start = date ? wrapped.join(' ').indexOf(date) : -1;
    let end = start < 0 ? 0 : start + date.length;
    return wrapped.map((line, i) => {
      const row = {text:line, width:Math.ceil(context.measureText(line).width),
        style:'fact' + (i ? ' continuation' : '') + (approximate ? ' approximate' : '')};
      if (end > 0 && start < line.length) row.dateRange = [Math.max(0,start), Math.min(end,line.length)];
      start -= line.length + 1;
      end -= line.length + 1;
      return row;
    });
  }
  return function makeCard(record, view, compact = false, labels, endpoint = false, showAll = false) {
    const person = Boolean(record.name);
    if (view === 'pedigree' && person) return pedigreeCard(record,context,font);
    const detailed = view === 'detailed';
    const field = view === 'basic' ? 'basic' : view === 'dates-places' ? 'places' : 'facts';
    const profile = biographies?.get(record.id);
    // The static vector view uses the same text without interactive controls.
    const summary = profile?.summary;
    let facts = summary?.[field] || record[field];
    const dates = (field === 'facts' ? summary?.dateOnly : field === 'places' ? summary?.placeDates : null)
      || record.dateOnly?.[field];
    const terms = kinshipCardLabels(labels, context, showAll, font);
    const folded = images?.folded?.get(record.id);
    if (folded) {
      const text = '+ '+countLabel(folded, 'person');
      context.font = '13px '+(font || 'Inter, sans-serif');
      terms.push({text, width:Math.ceil(context.measureText(text).width)+8, height:24, style:'fold-count'});
    }
    for (const row of terms) {
      row.width = Math.ceil(row.width*scale);
      row.height = Math.ceil(row.height*scale);
    }
    const preferred = person && images?.cardWidth;
    const descriptive = view === 'dates-places' || detailed || view === 'svg';
    const compactLimit = descriptive ? (person ? 214 : 150) : (person ? 112 : 88);
    let limit = Math.max(preferred ? preferred - 26 : compact ? compactLimit : (descriptive ? 270 : 230), ...terms.map(row => row.width));
    // Aliases and named relationships use “label – name” in every language.
    // Reserve their width before wrapping the person's name and other facts.
    if (!preferred && person && field === 'facts') {
      context.font = factFont;
      for (const fact of facts) {
        if (fact.includes(' – ')) limit = Math.max(limit, Math.min(290,Math.ceil(context.measureText(fact).width)));
      }
    }
    const ancestors = [];
    if (record.ancestorGroups) {
      // An existing parent line must never run through an annotation.
      if (incoming.has(record.id)) {
        facts = [...facts, ...record.ancestorGroups.map(text => ui('Ancestors') + ' – ' + text)];
      } else {
        for (const text of record.ancestorGroups) {
          for (const part of text.split('\n')) ancestors.push(...lines(part, false, limit));
        }
      }
    }
    const records = images?.records;
    const branch = records?.child.get(record.id), deaths = records?.death.get(record.id);
    const marker = branch && treeRecordMarker(branch,records.mode,context);
    const family = records && !person && records.family.get(record.partners.slice().sort().join(','));
    const register = family && treeRecordMarker(family,records.mode,context);
    const death = deaths && treeRecordMarker(deaths,records.mode,context,true);
    const rows = person ? lines(record.name, true, endpoint ? Math.max(limit, 230) : limit) : [];
    const factLimit = terms.length || endpoint ? Math.max(limit, ...rows.map(row => row.width)) : limit;
    rows.push(...terms);
    let deathRow;
    for (const [i,fact] of facts.entries()) {
      const wrapped = lines(fact, false, factLimit, dates?.[i]);
      if (death && !deathRow && (fact === deaths[0].event.lines[0] ||
          fact.startsWith(deaths[0].event.lines[0]+' ('))) {
        deathRow = wrapped[0];
        deathRow.width += death.width+6;
        deathRow.height = Math.max(22,Math.ceil(17*scale));
      }
      rows.push(...wrapped);
    }
    const gallery = register ? {...record,media:record.media.filter(item => !records.placed.has(item))} : record;
    const photos = view === 'pedigree' ? [] : cardImages(gallery, images?.portraits ?? detailed, images?.arms ?? detailed, images?.maxPhotos);
    const photoHeight = photos.length ? 76 : 0;
    const info = detailed && person && (Boolean(profile) || hasBiography(record));
    const personWidth = descriptive && facts.length ? 164 : 82;
    const minimum = preferred || (compact ? (person ? personWidth : 32) : (person ? 152 : 70));
    const width = Math.max(minimum, marker?.width || 0, register ? register.width+8 : 0,
      ...[...ancestors, ...rows].map(row => row.width + (compact ? 16 : 26)),
      info ? (preferred || compact ? 138 : 250) : 0, photos.length * 76);
    const step = Math.ceil((person ? 17 : 15)*scale);
    const inset = compact ? 6 : 10;
    const height = (person ? inset * 2 : 4) + rows.reduce((sum,row) => sum + (row.height || step), 0)
      + photoHeight + (info ? 25 : 0);
    const node = treeSvgElement('g',{class:person ? 'person' : 'family'});
    let y = 0, content = node;
    if (person) {
      node.id = record.id;
      node.setAttribute('aria-label', record.name);
      if (compact) node.classList.add('compact');
      content = treeSvgElement('g',{class:'card-content'});
      node.append(treeSvgElement('rect',{x:-width/2,y:-height/2,width,height,rx:9}),content);
      if (marker) {
        const gap = 14;
        node.dataset.ancestorHeight = marker.height + gap;
        const group = treeSvgElement('g',{class:'ancestor-group child-record','data-gap':gap});
        group.append(treeSvgElement('line',{class:'record-stem',x1:0,x2:0}),marker.node);
        node.append(group);
      } else if (ancestors.length) {
        const gap = compact ? 22 : 30, box = 30 + ancestors.length * 16;
        node.dataset.ancestorHeight = box + gap;
        const group = treeSvgElement('g', {class:'ancestor-group', 'data-gap':gap});
        group.append(treeSvgElement('rect', {class:'ancestor-box', x:-width/2, y:0, width, height:box, rx:9}),
          treeSvgElement('line', {class:'link ancestor-link', x1:0, x2:0}),
          treeSvgElement('text', {class:'ancestor-title', y:17, 'text-anchor':'middle'}, ui('Ancestors')));
        for (const [i,row] of ancestors.entries()) {
          group.append(treeSvgElement('text', {class:row.style, y:34+i*16, 'text-anchor':'middle'}, row.text));
        }
        node.append(group);
      }
      y = -height/2 + inset - 1;
    } else if (detailed || view === 'pedigree') {
      // The marriage text and the photograph open different dialogs.
      node.append(treeSvgElement('rect',{class:'family-hit',x:-width/2,y:photoHeight,width,height:height-photoHeight+10,
        'data-family':record.id,role:'button',tabindex:0,'aria-label':ui('Family details')}));
    }
    if (photos.length) {
      const cell = (width-10)/photos.length;
      for (const [index, photo] of photos.entries()) {
        const title = photo.title || (photo.role === 'arms' ? ui('Coat of arms') : record.name || ui('Photograph'));
        const pendingCrop = Boolean(photo.crop && !photo.preview && !photo.cropFailed && typeof ensurePhotoCrops === 'function');
        const attrs = {x:-width/2+7+index*cell, y, width:cell-4, height:70,
          'data-photo':photo.id, role:'button', tabindex:0, 'aria-label':title};
        if (pendingCrop) attrs['data-crop-pending'] = photo.id;
        else attrs.href = photo.preview || photo.url;
        const image = treeSvgElement('image', attrs);
        if (photo.role === 'arms') image.setAttribute('data-arms','');
        image.append(treeSvgElement('title',{},title));
        content.append(image);
      }
      y += photoHeight;
    }
    for (const row of rows) {
      const label = row.style === 'kinship-label' ? kinshipCardRow(row, record.name, width, y)
        : treeSvgElement('text',{class:row.style, y:y+step-4, 'text-anchor':'middle'},row.text);
      if (row === deathRow) {
        label.setAttribute('x',-(death.width+6)/2);
        death.node.setAttribute('transform','translate('+((row.width-death.width)/2)+' '+(y+step/2-death.height/2)+')');
        content.append(death.node);
      }
      if (row.style === 'fold-count') {
        label.setAttribute('role','button');
        label.setAttribute('tabindex',0);
        label.setAttribute('aria-label',ui('Unfold branch')+' – '+row.text);
      }
      if (scale !== 1) {
        const text = label.localName === 'text' ? label : label.querySelector('text');
        text.style.fontSize = ((row.style === 'name' ? 15 : 12)*scale)+'px';
      }
      if (row.dateRange) {
        const [start,end] = row.dateRange;
        label.replaceChildren(row.text.slice(0,start),
          treeSvgElement('tspan',{class:'approximate'},row.text.slice(start,end)), row.text.slice(end));
      }
      content.append(label);
      y += row.height || step;
    }
    if (info) {
      const body = treeSvgElement('foreignObject',{x:10-width/2,y,width:width-20,height:25});
      const details = htmlElement('details','','card-info');
      if (biographies?.get(record.id)?.notes.length) {
        if (details.setAttribute) details.setAttribute('data-deferred-notes', record.id);
        else if (details.dataset) details.dataset.deferredNotes = record.id;
      }
      details.append(htmlElement('summary',ui('Details'),'card-action'));
      const gallery = htmlElement('p','','description card-action');
      gallery.append(localLink(ui('Full biography'),'profile-'+record.id,'gallery-link'));
      details.append(gallery);
      body.append(details);
      content.append(body);
    }
    return {node,width,height,register};
  };
}

function viewerModel(tree) {
  const options = [];
  const byId = new Map(), biographies = new Map();
  function refreshLanguage() {
    const indexes = new Map(), placeIndexes = new Map();
    formatGedcomFacts(tree,ui,viewerLanguage,indexes,placeIndexes);
    const events = new Map();
    for (const event of tree.archive?.events || []) {
      if (!events.has(event.owner)) events.set(event.owner,[]);
      events.get(event.owner).push(event);
    }
    biographies.clear();
    for (const record of [...tree.people,...tree.families]) {
      const entries = events.get(record.id) || [];
      const summary = detailedCardSummary(record,entries,indexes,placeIndexes);
      if (summary || hasBiography(record) || record.partners) {
        biographies.set(record.id,biography(record,entries,summary));
      }
    }
    renderGroups(tree,biographies);
    options.length = 0;
    for (const person of pickerPeople(tree.people)) {
      const summary = (biographies.get(person.id)?.summary?.facts || person.facts).slice(0,2).join(' – ');
      // Keep the same option objects for the active selection and comparison.
      const option = byId.get(person.id) || {value: person.id, textContent: '', dataset: {}};
      option.nameForms = person.nameForms;
      option.searchNames = person.searchNames;
      option.textContent = person.pickerName + (summary ? ' | ' + summary : '');
      option.dataset = {};
      for (const key of ['name','pickerName','sex','chrY','father','mother']) if (person[key]) option.dataset[key] = person[key];
      if (person.withoutDeath) option.dataset.withoutDeath = '1';
      options.push(option);
      byId.set(person.id, option);
    }
  }
  refreshLanguage();
  const incoming = new Set(tree.families.flatMap(f => f.children.concat(f.challenged || [])));
  for (const [,child,steps] of tree.links) if (steps) incoming.add(child);
  const peopleById = new Map(tree.people.map(person => [person.id, person]));
  const familiesById = new Map(tree.families.map(family => [family.id, family]));
  function cards(view, compact, {visible, labelsFor, endpoints = [], showAll = false, font, images} = {}) {
    const makeCard = cardFactory(incoming,font,images,biographies);
    const result = new Map();
    if (visible) {
      for (const id of visible) {
        const person = peopleById.get(id);
        if (!person) continue;
        const card = makeCard(person, view, compact, labelsFor?.(id), endpoints.includes(id), showAll);
        result.set(id, card.node);
      }
      return result;
    }
    for (const person of tree.people) {
      const card = makeCard(person, view, compact, labelsFor?.(person.id), endpoints.includes(person.id), showAll);
      result.set(person.id, card.node);
    }
    return result;
  }
  function familyCards(graph, view, compact, font, images) {
    const makeCard = cardFactory(incoming,font,images,biographies);
    const result = new Map();
    for (const [index, family] of tree.families.entries()) {
      if (family.partners.length !== 2 || (graph.unions && !graph.unions.has(index))) continue;
      const card = makeCard(view === 'pedigree' ? {id:family.id,facts:[]} : family,view,compact);
      const key = family.partners.slice().sort().join(',');
      // Multiple records for the same pair share one line in the diagram.
      const previous = result.get(key);
      if (family.gaps || previous?.gaps) {
        card.gaps = {...previous?.gaps};
        for (const [id,flag] of Object.entries(family.gaps || {})) {
          if (card.gaps[id] !== '?') card.gaps[id] = flag;
        }
        // Keep a visible stretch of line for the child junction.
        card.width = Math.max(card.width, 32 + Object.values(card.gaps)
          .reduce((sum,flag) => sum + (flag === '?' ? 48 : 28),0));
      }
      result.set(key,card);
    }
    return result;
  }
  return Object.assign(tree, {options,cards,refreshLanguage,familyCards,biographies,incoming,peopleById,familiesById});
}
