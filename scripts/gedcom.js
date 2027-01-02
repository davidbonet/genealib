// This module is shared by the browser importer and the command-line tools.
// Only generated IDs are used in the DOM and in the graph.
const eventNames = {
  NAME: 'Name', BIRT: 'Birth', DEAT: 'Death', MARR: 'Marriage', DIV: 'Divorce',
  MARC: 'Marriage contract', RESI: 'Residence', ENGA: 'Engagement', OCCU: 'Occupation',
  EDUC: 'Education', GRAD: 'Graduation', BURI: 'Burial', CREM: 'Cremation', ADOP: 'Adoption',
  BAPM: 'Baptism', CHR: 'Christening', CHRA: 'Adult christening', CONF: 'Confirmation',
  IMMI: 'Immigration', EMIG: 'Emigration', CENS: 'Census', NATU: 'Naturalization',
  EVEN: 'Event', FACT: 'Fact', RETI: 'Retirement', PROB: 'Probate', WILL: 'Will',
  BARM: 'Bar mitzvah', BASM: 'Bat mitzvah', BLES: 'Blessing', FCOM: 'First communion',
  ORDN: 'Ordination', MARB: 'Marriage banns', MARL: 'Marriage license', MARS: 'Marriage settlement',
  ANUL: 'Annulment', DIVF: 'Divorce filing', RELI: 'Religion', NATI: 'Nationality'
};

const associationNames = new Map([
  ['CHIL','Child'], ['CLERGY','Clergy'], ['FATH','Father'], ['FRIEND','Friend'],
  ['GODP','Godparent'], ['HUSB','Husband'], ['MOTH','Mother'], ['MULTIPLE','Multiple-birth sibling'],
  ['NGHBR','Neighbor'], ['OFFICIATOR','Officiator'], ['PARENT','Parent'], ['SPOU','Spouse'],
  ['WIFE','Wife'], ['WITN','Witness']
]);

const tagged = (node, tag) => node?.children.filter(n => n.tag === tag) || [];
const first = (node, tag) => node?.children.find(n => n.tag === tag);
const valueOfTag = (node, tag) => first(node, tag)?.value || '';
const pointer = /^@[^@\s]+@$/;
const parentContributions = new Map([
  ['SPERM','father'], ['SPERM_DONOR','father'], ['EGG','mother'], ['EGG_DONOR','mother'],
  ['PARENT',null], ['SURROGATE',null]
]);
const contributionLabels = new Map([
  ['SPERM_DONOR','sperm donor'], ['EGG_DONOR','egg donor'], ['SURROGATE','gestational carrier']
]);

// Ancestry exports dates as people typed them. Read plain English ones such as
// "14 May 1839" or "Abt. July 1850" like GEDCOM dates and leave other text alone.
const dateWords = new Map([
  ['ABOUT','ABT'], ['CA','ABT'], ['CIRCA','ABT'], ['BEFORE','BEF'], ['AFTER','AFT'], ['BETWEEN','BET'],
  ['JANUARY','JAN'], ['FEBRUARY','FEB'], ['MARCH','MAR'], ['APRIL','APR'], ['JUNE','JUN'], ['JULY','JUL'],
  ['AUGUST','AUG'], ['SEPT','SEP'], ['SEPTEMBER','SEP'], ['OCTOBER','OCT'], ['NOVEMBER','NOV'], ['DECEMBER','DEC']
]);
const dateMonths = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ');

// Use the same calendar checks for typed dates and for evidence from GEDCOM.
function dateParts(value) {
  const match = /^(?:(?:(\d{1,2}) )?([A-Z]{3}) )?(\d{3,4})$/.exec(value);
  if (!match) return [];
  const year = +match[3];
  if (!match[2]) return [year];
  const month = dateMonths.indexOf(match[2]) + 1;
  if (!month) return [];
  if (!match[1]) return [year,month];
  const day = +match[1];
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31,leap ? 29 : 28,31,30,31,30,31,31,30,31,30,31];
  return day >= 1 && day <= days[month-1] ? [year,month,day] : [];
}

function readDate(text) {
  const stripped = /^(?:ABT|CAL|EST|BEF|AFT|FROM|TO) /.test(text) ? text.slice(text.indexOf(' ') + 1) : text;
  if (dateParts(stripped).length) return text;
  // Only consume punctuation in abbreviations and month-first dates. A dot
  // next to a year can stand for a missing digit or an open end.
  const date = text.toUpperCase().replace(/[ \t]+/g,' ')
    .replace(/\b(ABT|CA|CAL|EST|BEF|AFT|BET|JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEPT?|OCT|NOV|DEC)\. */g,'$1 ')
    .replace(/[A-Z]+/g, word => dateWords.get(word) || word)
    .replace(/\b([A-Z]{3}) (\d{1,2})(?:,? (?=\d{3,4}\b)|,(?=\d{4}\b))/g,'$2 $1 ');
  const range = /^FROM (.+) TO (.+)$/.exec(date) || /^BET (.+) AND (.+)$/.exec(date);
  const parts = range ? range.slice(1) : [date.replace(/^(?:ABT|CAL|EST|BEF|AFT|FROM|TO) /,'')];
  return parts.every(part => dateParts(part).length) ? date : text;
}

function parseGedcom(text, strict = false) {
  const roots = [], stack = [], records = new Map(), pointers = [], dates = [];
  let headLang = '';
  const fail = (line, reason) => { throw new Error('Line ' + line + ' – ' + reason); };
  const hasControl = /[\x00-\x08\x0B-\x1F\x7F]/.test(text);
  const lines = text.replace(/^\uFEFF/, '').split(/\r\n?|\n/);
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (!raw.trim()) continue;
    // GEDCOM 5.5.1 asks readers to ignore white space before a line.
    const match = /^\s*(\d+)\s+(?:(@[^@\s]+@)\s+)?([_\w]+)(?:[ \t]([^]*))?$/.exec(raw);
    const line = i + 1;
    if (!match || (hasControl && /[\x00-\x08\x0B-\x1F\x7F]/.test(raw))) fail(line, 'Invalid GEDCOM line.');
    const [, level, key, name, payload = ''] = match;
    const depth = Number(level), tag = name.toUpperCase();
    if (depth > stack.length) fail(line, 'Missing parent level.');
    stack.length = depth;
    const parent = stack.at(-1);
    if (key && (depth || key === '@VOID@' || records.has(key))) fail(line, 'Duplicate or misplaced identifier.');
    if (depth && ['HEAD','TRLR','INDI','FAM'].includes(tag)) {
      // Family Tree Maker lists record types under _SCHEMA. My Family Tree counts them under _STS.
      const headerType = depth === 2 && stack[0].tag === 'HEAD' && ['INDI','FAM'].includes(tag) &&
        ((parent.tag === '_SCHEMA' && !payload.trim()) || (parent.tag === '_STS' && /^\d+$/.test(payload.trim())));
      if (!headerType) fail(line, 'Invalid nested record.');
    }
    if (tag === 'CONT' || tag === 'CONC') {
      if (!parent) fail(line, 'Missing text to continue.');
      parent.value += (tag === 'CONT' ? '\n' : '') + (payload.includes('@@') ? payload.replace(/@@/g, '@') : payload);
      continue;
    }
    const trimmed = payload.trim();
    const value = trimmed.includes('@@') ? trimmed.replace(/@@/g, '@') : trimmed;
    if (tag === '_GENEALIB_PARENT' && (depth !== 1 || parent.tag !== 'INDI')) {
      fail(line, 'Use _GENEALIB_PARENT with another person’s ID and one valid ROLE.');
    }
    if (tag === '_GENEALIB_SEARCH_ONLY' && (depth !== 2 || stack[0].tag !== 'INDI' ||
        parent.tag !== 'NAME' || !/^Y$/i.test(value))) {
      fail(line, 'Use _GENEALIB_SEARCH_ONLY Y directly under a person’s NAME.');
    }
    if (strict && tag === '_GENEALIB_CHRY' &&
        (depth !== 1 || parent.tag !== 'INDI' || !/^[YN]$/i.test(value))) {
      fail(line, 'Use _GENEALIB_CHRY Y or _GENEALIB_CHRY N directly under INDI.');
    }
    if (strict && tag === '_GENEALIB_GAP' &&
        (depth !== 2 || stack[0].tag !== 'FAM' || !['HUSB','WIFE'].includes(parent.tag) || !/^(Y|\?)$/i.test(value))) {
      fail(line, 'Use _GENEALIB_GAP Y or _GENEALIB_GAP ? under HUSB or WIFE in a family.');
    }
    if (!depth && ['INDI','FAM'].includes(tag) && !key) fail(line, 'Missing record identifier.');
    const node = {key, tag, value, line, children: []};
    if (tag === 'DATE') dates.push(node);
    // Keep a translated field's own source language even if a merge moves
    // the field onto a person whose other records came from another file.
    if (tag === 'NAME') node.language = headLang;
    if (parent && (tag === 'TRAN' || tag === '_TRAN')) parent.language = headLang;
    if (!headLang && depth === 1 && stack[0]?.tag === 'HEAD' && tag === 'LANG') headLang = value;
    if (key) records.set(key, node);
    if (parent) parent.children.push(node);
    else roots.push(node);
    if (trimmed.charCodeAt(0) === 64 && pointer.test(trimmed) && value !== '@VOID@') {
      node.reference = true;
      pointers.push(node);
    }
    stack.push(node);
  }
  if (roots[0]?.tag !== 'HEAD' || roots.at(-1)?.tag !== 'TRLR'
      || roots.slice(1,-1).some(n => n.tag === 'HEAD' || n.tag === 'TRLR')) {
    throw new Error('Expected a GEDCOM file starting with HEAD and ending with TRLR.');
  }
  const version = valueOfTag(first(roots[0], 'GEDC'), 'VERS');
  const rootKey = valueOfTag(roots[0], '_ROOT');
  if (rootKey && pointer.test(rootKey) && records.get(rootKey)?.tag === 'INDI') records.rootKey = rootKey;
  if ((version || strict) && !/^(?:5\.5|7\.0)(?:\.\d+)?$/.test(version)) {
    throw new Error('Expected GEDCOM 5.5, 5.5.1 or 7.0.');
  }
  if (strict) {
    for (const node of pointers) {
      if (!records.has(node.value)) fail(node.line, 'Unresolved pointer.');
    }
  }
  for (const record of records.values()) {
    const family = record.tag === 'FAM';
    if (!family && record.tag !== 'INDI') continue;
    const slots = new Set(), members = new Set();
    for (const link of record.children) {
      if (link.tag === '_GENEALIB_PARENT') {
        if (family || link.value === record.key || records.get(link.value)?.tag !== 'INDI' ||
            tagged(link,'ROLE').length !== 1 || !parentContributions.has(valueOfTag(link,'ROLE').toUpperCase())) {
          fail(link.line, 'Use _GENEALIB_PARENT with another person’s ID and one valid ROLE.');
        }
      }
      if (!(family ? ['HUSB','WIFE','CHIL'] : ['FAMC','FAMS']).includes(link.tag)) continue;
      // Some programs write an empty line for a partner who isn't recorded.
      if (!strict && !link.value && ['HUSB','WIFE'].includes(link.tag)) link.value = '@VOID@';
      if (link.value === '@VOID@') continue;
      const target = records.get(link.value);
      if (target?.tag !== (family ? 'INDI' : 'FAM')) fail(link.line, 'Unresolved family relationship.');
      if (family) {
        if (members.has(link.value) || (slots.has(link.tag) && link.tag !== 'CHIL')) {
          fail(link.line, 'Duplicate family member or partner slot.');
        }
        members.add(link.value);
        slots.add(link.tag);
      }
      if (!strict || (link.tag === 'FAMC' && disputed(link))) continue;
      const reverse = {FAMC:['CHIL'], FAMS:['HUSB','WIFE'], CHIL:['FAMC'], HUSB:['FAMS'], WIFE:['FAMS']};
      if (!target.children.some(other => reverse[link.tag].includes(other.tag) && other.value === record.key)) {
        fail(link.line, 'Missing reciprocal family relationship.');
      }
    }
  }
  // Wait for any CONC or CONT lines before interpreting the whole field.
  for (const date of dates) date.value = readDate(date.value);
  return records;
}

function disputed(link) {
  return tagged(link,'STAT').some(stat => stat.value.toUpperCase() !== 'PROVEN');
}

function restricted(node) {
  return node.tag === 'RESN' || node.children.some(restricted);
}

function confirmedDeath(record) {
  return !tagged(record,'NO').some(item => item.value.toUpperCase() === 'DEAT')
    && !tagged(record,'DEAT').some(item => item.value.toUpperCase() === 'N')
    && tagged(record,'DEAT').some(item => item.value.toUpperCase() === 'Y'
      || valueOfTag(item, 'DATE'));
}

function recordedSex(record) {
  // Conflicting explicit values must not let input order determine terms.
  const sexes = tagged(record,'SEX').map(node => node.value.toUpperCase()).filter(Boolean);
  const known = new Set(sexes.filter(value => value !== 'U'));
  return known.size === 1 ? [...known][0] : sexes.length ? 'U' : '';
}

function personName(name, includeNicknames) {
  const raw = name?.value || '';
  // Slashes inside a parenthetical name can separate alternatives.
  let [given, surname, suffix] = raw.split(/\/(?![^()]*\))/).map(word => word.trim());
  if (!raw) {
    given = valueOfTag(name,'GIVN');
    surname = valueOfTag(name,'SURN');
    suffix = valueOfTag(name,'NSFX');
  }
  if (includeNicknames) {
    // Preserve the spelling and placement of any form already in NAME.
    const shown = new Set();
    for (const [,text] of raw.matchAll(/\(([^()]+)\)/g)) {
      for (const part of [text, ...text.split('/')]) shown.add(part.trim().toLowerCase());
    }
    const extra = [];
    for (const node of tagged(name,'NICK')) {
      const nick = node.value.replace(/^\((.*)\)$/, '$1').trim();
      if (!nick || shown.has(nick.toLowerCase())) continue;
      shown.add(nick.toLowerCase());
      extra.push(nick);
    }
    if (extra.length) {
      const label = '(' + extra.join('/') + ')';
      given = given ? given.replace(/^\S+/, word => word + ' ' + label) : label;
    }
  }
  const display = [given, surname, suffix].filter(Boolean).join(' ');
  return {name:display, pickerName:surname
    ? [surname, [given,suffix].filter(Boolean).join(' ')].filter(Boolean).join(', ') : display};
}

// A marked name and its translations are only available to the name picker.
// Honor the restriction even when another export repeats the name unmarked.
function splitPersonNames(record, copies = [record]) {
  const names = tagged(record,'NAME');
  const hidden = copies.flatMap(copy => tagged(copy,'NAME')).filter(n => first(n,'_GENEALIB_SEARCH_ONLY'));
  if (!hidden.length) return {visible:names, display:record};
  const spellings = name => [name,...tagged(name,'TRAN'),...tagged(name,'_TRAN')]
    .flatMap(form => [personName(form,false).name, personName(form,true).name]).filter(Boolean);
  const key = text => text.normalize('NFC').toLowerCase();
  const search = [...new Set(hidden.flatMap(spellings))];
  const blocked = new Set(search.map(key));
  const visible = names.filter(n => !first(n,'_GENEALIB_SEARCH_ONLY') &&
    !spellings(n).some(value => blocked.has(key(value))));
  const children = record.children.filter(n => n.tag !== 'NAME' || visible.includes(n));
  return {visible,search,display:{...record,children}};
}

// GEDCOM 7 translations belong to a specific field. A second NAME is a
// separate name (for example a married name), not a guessed translation.
function formsOf(node, read = n => ({value:n.value})) {
  if (!node) return;
  const forms = [];
  for (const child of node.children) {
    if (child.tag !== 'TRAN' && child.tag !== '_TRAN') continue;
    const lang = valueOfTag(child,'LANG');
    const form = read(child);
    if (lang && (form.value || form.name)) forms.push({lang:lang.toLowerCase(),...form});
  }
  if (forms.length) {
    forms.unshift({lang:(valueOfTag(node,'LANG') || node.language || '').toLowerCase(),...read(node)});
    return forms;
  }
}

function formFor(forms, language) {
  const tag = language.toLowerCase(), base = tag.split('-')[0];
  return forms.find(form => form.lang === tag)
    || forms.find(form => form.lang === base)
    || forms.find(form => form.lang.split('-')[0] === base) || forms[0];
}

function translatedField(item, key, node) {
  const forms = formsOf(node);
  if (forms) (item.translations ??= {})[key] = forms;
}

function localizeFields(item, language) {
  for (const [key,forms] of Object.entries(item.translations || {})) {
    item[key] = formFor(forms,language).value;
  }
}

function dateText(raw, translate) {
  const qualifiers = {ABT:'≈', BEF:'before', AFT:'after', EST:'estimated', CAL:'calculated', TO:'until', FROM:'FROM'};
  return raw.replace(/^FROM (.+) TO (.+)$/, '$1–$2')
    .replace(/\b(?:JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)\b/g, (month, offset, text) => {
      const prefix = text.slice(0,offset);
      return translate(month, {month:true, day:/\d $/.test(prefix), year:/^ \d/.test(text.slice(offset+3)),
        between:text.startsWith('BET '), genitive:/(?:\d|BEF|AFT|TO|FROM) $/.test(prefix)});
    })
    .replace(/^(ABT|BEF|AFT|EST|CAL|TO|FROM) (.+)$/, (_,code,date) => {
      const prefix = translate(qualifiers[code], {date:true, following:date});
      return prefix + (prefix.endsWith('’') ? '' : ' ') + date;
    })
    .replace(/^BET (.+) AND (.+)$/, (_,a,b) => translate('between') + ' ' + a + translate(' and ') + b);
}

const streetHintLatin = /(?:^|[\s(])c\/|carrer|avinguda|passeig|travess?era|travess?[íiÍI]a|passatge|calle|avenida|paseo|pla[çÇz]a|\b(?:street|st|avenue|ave|road|rd|lane|ln|drive|dr|boulevard|blvd)\b/i;
const streetHintGreekCyrillic = /[\u0370-\u052f]/;

// Free text can repeat an address using a different spelling, even on a
// different event. Recognize common street labels in the viewer languages.
function mentionsStreet(text) {
  const hasLatin = streetHintLatin.test(text);
  const hasGreekCyrillic = streetHintGreekCyrillic.test(text);
  if (!hasLatin && !hasGreekCyrillic) return false;
  return (hasLatin && (/(?:^|[\s(])c\//i.test(text)
    || /(?:^|[^\p{L}])(?:carrer|avinguda|passeig|travess?era|travess?[íi]a|passatge|calle|avenida|paseo)(?!\p{L})/iu.test(text)
    || /\b(?:plaça|plaza)\s+[^.\n;]{0,60}\d/iu.test(text)
    || (/\b(?:street|st|avenue|ave|road|rd|lane|ln|drive|dr|boulevard|blvd)\b/i.test(text)
      && /\b\d+\w?\s+[\p{L}\d .’'-]{1,60}\s(?:street|st|avenue|ave|road|rd|lane|ln|drive|dr|boulevard|blvd)\b/iu.test(text))))
    || (hasGreekCyrillic && /(?:^|[^\p{L}])(?:ул\.|улица|проспект|οδός|οδού|λεωφόρος)(?!\p{L})/iu.test(text));
}

// Apply before formatting cards, search indexes and exports. Keep originals
// in this closure, outside the tree serialized into a saved HTML file.
function gedcomAddressFilter(tree) {
  if (!tree.archive) return null;
  const changes = [], addresses = new Map(), streetCache = new Map();
  function hasStreet(text) {
    let hit = streetCache.get(text);
    if (hit === undefined) {
      hit = mentionsStreet(text);
      streetCache.set(text, hit);
    }
    return hit;
  }
  function replace(item, key, value) {
    if (value !== item[key]) changes.push([item,key,item[key],value]);
  }
  for (const event of tree.archive.events) {
    if (!event.address) continue;
    if (!addresses.has(event.owner)) addresses.set(event.owner,new Set());
    addresses.get(event.owner).add(event.address);
    replace(event,'address','');
    // A census citation can spell out the same street in a different way.
    if (event.refs.length) replace(event,'refs',[]);
  }
  // Catch literal repeats on the same record, including translated notes.
  // Don't infer addresses from place hierarchies, names or coordinates.
  function mask(item, owner, fields) {
    const values = addresses.get(owner) || [];
    function clean(text) {
      for (const address of values) {
        if (text === address) return '…';
        if (/\s/.test(address)) text = text.replaceAll(address,'…');
      }
      return hasStreet(text) ? '…' : text;
    }
    for (const key of fields) {
      if (item[key]) replace(item,key,clean(item[key]));
      for (const form of item.translations?.[key] || []) replace(form,'value',clean(form.value));
    }
    if (!item.address && item.refs?.length) {
      let changed = false;
      for (let i = 0; i < item.refs.length; i++) {
        if (clean(item.refs[i]) !== item.refs[i]) { changed = true; break; }
      }
      if (changed) replace(item,'refs',item.refs.map(clean).filter(ref => ref !== '…'));
    }
  }
  for (const event of tree.archive.events) {
    mask(event,event.owner,event.tag === 'NAME' ? [] : ['value']);
  }
  for (const record of [...tree.people,...tree.families,...tree.collections]) {
    const notes = record.notes || [];
    for (const note of notes) mask(note,record.id,['text']);
    for (const media of [...record.media,...notes.flatMap(note => note.media)]) {
      mask(media,record.id,['title','caption']);
    }
  }
  if (!changes.length) return null;
  return hidden => {
    for (const [item,key,original,masked] of changes) item[key] = hidden ? masked : original;
  };
}

// Keep the source fields separate from generated text, also across the JSON
// round trip for a preloaded tree. Only the presentation changes with language.
function formatGedcomFacts(tree, translate = text => text, language = '', factIndexes = null, placeIndexes = null) {
  for (const person of tree.people) {
    if (person.privateNumber) person.name = person.pickerName = translate('Private') + ' ' + person.privateNumber;
    if (person.nameForms) {
      const form = formFor(person.nameForms,language);
      person.name = form.name;
      person.pickerName = form.pickerName;
    }
  }
  if (!tree.archive) return;
  for (const record of [...tree.people,...tree.families,...tree.collections]) {
    localizeFields(record,language);
    for (const note of record.notes || []) localizeFields(note,language);
    for (const item of [...record.media,...(record.notes || []).flatMap(n => n.media)]) {
      localizeFields(item,language);
      if (item.namedPortrait) item.title = record.name;
      if (item.demo) {
        const credit = item.title + ' | ' + item.refs.join(' – ');
        tree.portraitCredits.set(item.url,credit);
        if (item.preview) tree.portraitCredits.set(item.preview,credit);
      }
    }
  }
  const records = new Map();
  for (const record of [...tree.people, ...tree.families]) {
    records.set(record.id, record);
    if (record.unnamed) record.name = record.pickerName = translate('Unknown name');
    record.basic = [];
    record.places = [];
    record.facts = [];
    if (record.dateOnly) delete record.dateOnly;
    if (record.ancestorGroups) delete record.ancestorGroups;
    if (record.marriages) delete record.marriages;
  }
  for (const group of tree.collections) if (group.untitled) group.title = translate('Collection');
  const years = tree.archive.years = {};
  for (const event of tree.archive.events) {
    localizeFields(event,language);
    if (event.tag === 'NAME') {
      if (event.nameForms) event.value = formFor(event.nameForms,language).name;
      else if (!event.alias) event.value = records.get(event.owner).name;
    }
    const {tag, owner, family, value, place, address, customType, rawDate, phrase} = event;
    const record = records.get(owner);
    const type = event.type = customType || translate(eventNames[tag]);
    const date = event.date = rawDate ? dateText(rawDate, translate) : phrase;
    const caption = ({BIRT:'✳', DEAT:'†'})[tag] || type;
    const vital = ['BIRT','DEAT','MARR'].includes(tag);
    // Keep card strings searchable. Index the exception by event row, as
    // two identical labels can have different evidence for the place.
    function addFact(field, ...lines) {
      // The viewer can shorten a row without parsing a translated label or
      // changing the original facts in reports and shared trees.
      if (field === 'facts') factIndexes?.set(event,record.facts.length);
      if (field === 'places') placeIndexes?.set(event,record.places.length);
      if (event.confirmedPlace && place && date?.includes('≈')) {
        const dates = record.dateOnly ??= {};
        (dates[field] ??= {})[record[field].length] = date;
      }
      record[field].push(...lines);
    }
    if (vital && date) addFact('basic', caption + ' ' + date);
    if ((vital || tag === 'MARC' || tag === 'RESI') && (date || place)) {
      const line = caption + ' ' + [date,place].filter(Boolean).join(', ');
      addFact('places', line);
      if (family && (tag === 'MARR' || tag === 'MARC')) (record.marriages ??= []).push(line);
    }
    const data = [value, date, place, address].filter(Boolean);
    const line = tag === 'NAME' ? value : [caption, data.join(', ')].filter(Boolean).join(' ');
    const adopters = event.adopters?.map(id => records.get(id).name);
    const lines = event.lines = [adopters?.length ? line + ' – ' + adopters.join(', ') : line || type];
    if (tag === 'DEAT') {
      for (const age of event.ages) lines.push(translate('Age') + ' ' + age);
      if (event.cause) lines.push(translate('Cause') + ' – ' + event.cause);
    }
    if (!family && tag === 'FACT' && /^ancestors$/i.test(customType) && data.length) {
      // A description with an unspecified number of generations is not a parent link.
      (record.ancestorGroups ??= []).push(data.join('\n'));
    } else if (tag !== 'NAME') addFact('facts', ...lines);
    else if (event.alias && line !== record.name) addFact('facts',translate('Also known as') + ' – ' + line);
    if (!family && (tag === 'BIRT' || tag === 'DEAT') && date) (years[owner] ??= {})[tag] ??= date;
  }
  for (const [parent,child] of tree.relations.conflicts || []) {
    records.get(child).facts.push(translate('Conflicting parentage') + ' – ' + records.get(parent).name);
  }
  for (const [id, other, label, code, custom, forms] of tree.relations.associations) {
    const role = forms ? formFor(forms,language).value
      : custom ? label : translate(associationNames.get(code) || (code ? label : 'Associate'));
    records.get(id).facts.push(role + ' – ' + records.get(other).name);
  }
}

// Compare only as much of two unqualified dates as both records establish.
function recordedDate(event) {
  return dateParts(valueOfTag(event,'DATE'));
}

function eventOrder(a, b) {
  const left = recordedDate(a), right = recordedDate(b);
  for (let i = 0; i < Math.min(left.length, right.length); i++) {
    if (left[i] !== right[i]) return left[i] - right[i];
  }
  return 0;
}

function assertedEvents(record, tag) {
  if (tagged(record, 'NO').some(node => node.value.toUpperCase() === tag)) return [];
  return tagged(record, tag).filter(node => node.value.toUpperCase() !== 'N');
}

function unionStatus(family, adults, marriages) {
  const ends = [...assertedEvents(family,'DIV'), ...assertedEvents(family,'ANUL')];
  if (ends.length && !marriages.some(m => ends.every(end => eventOrder(m, end) > 0))) return 'former';
  if (!marriages.length) return assertedEvents(family,'ENGA').length ? 'engaged' : 'partner';
  const deaths = adults.map(adult => tagged(adult,'DEAT'));
  if (deaths.every(list => list.length === 1) && adults.every(confirmedDeath)) {
    const order = eventOrder(deaths[0][0], deaths[1][0]);
    if (order) return order < 0 ? 'first died' : 'second died';
  }
  return 'married';
}

// A missing pedigree is not an assertion of birth. Resolve explicit
// evidence per adult and child, even across different family records.
function pedigreeKinds(matches) {
  const kinds = new Set();
  for (const node of matches.flatMap(link => tagged(link, 'PEDI'))) {
    const value = node.value.toUpperCase();
    const phrase = value === 'OTHER' ? valueOfTag(node, 'PHRASE').toUpperCase() : value;
    kinds.add(/^STEP(?:[ -]?(?:CHILD|PARENT))?$/.test(phrase) ? 'step'
      : phrase === 'ADOPTED' ? 'adoptive' : phrase === 'FOSTER' ? 'foster'
        : phrase === 'BIRTH' ? 'birth' : 'unknown');
  }
  return kinds;
}

function coordinates(place) {
  const map = first(place,'MAP');
  function parse(tag, positive, negative, limit) {
    const raw = valueOfTag(map, tag).toUpperCase();
    const match = /^([NSEW])?\s*([+-]?\d+(?:\.\d+)?)$/.exec(raw);
    if (!match || (match[1] && ![positive, negative].includes(match[1]))) return null;
    const n = Number(match[2]);
    if (Math.abs(n) > limit || (match[1] && n < 0)) return null;
    return match[1] === negative ? -n : n;
  }
  const lat = parse('LATI','N','S',90), lon = parse('LONG','E','W',180);
  return lat === null || lon === null ? null : [lat,lon];
}

function readGedcom(text, options) {
  return prepareGedcom(text, options).read();
}

function prepareGedcom(text, {filtered = false, anonymize = false, strict = false, language = '', format = true} = {}) {
  filtered = filtered || anonymize;
  const inputs = Array.isArray(text) ? text : [text];
  const files = inputs.map((input,index) => {
    try {
      const records = parseGedcom(input, strict);
      // Apply the most restrictive decision across all copies. A death or
      // missing restriction in one export cannot unhide another export.
      if (filtered) for (const record of records.values()) {
        if (record.tag === 'INDI') {
          record.mask = anonymize && !confirmedDeath(record);
          record.omit = restricted(record) || (!anonymize && !confirmedDeath(record));
        }
        if (record.tag === 'FAM') record.omit = restricted(record);
      }
      return records;
    } catch (error) {
      error.fileIndex = index;
      throw error;
    }
  });
  const merge = files.length > 1
    ? (typeof module === 'undefined' ? mergeGedcomFiles : require('./gedcom_merge.js')).plan(files) : null;
  return {
    merge,
    read(pairs = []) {
      const records = merge ? merge.finish(pairs) : files[0];
      return gedcomTree(records, filtered, language, Boolean(merge), anonymize, format);
    }
  };
}

function gedcomTree(records, filtered, language, multiple, anonymize, format = true) {
  const people = [], families = [], links = [], stepLinks = [], collections = [];
  const matched = {people:0, families:0};
  const events = [], byKey = new Map(), adoptionEvents = new Map();
  const relations = {unions:[], parents:[], associations:[]};
  const resolve = link => (link.reference && records.get(link.value)) || link;
  const sourceTitles = new Map(), objectCitations = new Map();
  function sourceTitle(source) {
    if (!source.key) return valueOfTag(source,'TITL') || source.value || valueOfTag(source,'ABBR');
    let title = sourceTitles.get(source.key);
    if (title === undefined) {
      title = valueOfTag(source,'TITL') || source.value || valueOfTag(source,'ABBR');
      sourceTitles.set(source.key, title);
    }
    return title;
  }
  function citations(node) {
    if (node.tag === 'OBJE' && node.key) {
      let cached = objectCitations.get(node.key);
      if (!cached) {
        cached = [...new Set(tagged(node,'SOUR').map(link => {
          const source = resolve(link);
          return [sourceTitle(source), valueOfTag(link,'PAGE'),
            valueOfTag(first(link,'DATA'),'TEXT')].filter(Boolean).join(', ');
        }).filter(Boolean))];
        objectCitations.set(node.key, cached);
      }
      return cached.slice();
    }
    return [...new Set(tagged(node,'SOUR').map(link => {
      const source = resolve(link);
      return [sourceTitle(source), valueOfTag(link,'PAGE'),
        valueOfTag(first(link,'DATA'),'TEXT')].filter(Boolean).join(', ');
    }).filter(Boolean))];
  }
  function media(node, includeCitations = false, gallery, eventIndex) {
    const links = tagged(node,'OBJE');
    const direct = new Set(links);
    if (includeCitations) {
      // Keep illustrations on the note or event that cites them. A merged
      // note may cite the same media record in more than one source.
      const seen = new Set(links.map(resolve));
      for (const citation of tagged(node,'SOUR')) {
        const attachments = tagged(citation,'OBJE');
        // Events also display images on the source record. Notes only show
        // the images chosen for that particular passage.
        if (!attachments.length && citation.reference && Object.hasOwn(eventNames,node.tag)) {
          // A complete volume can be catalogued at the source without
          // inserting all its sheets into every relative's biography.
          attachments.push(...tagged(resolve(citation),'OBJE').filter(link =>
            valueOfTag(link,'_GENEALIB_ROLE') !== 'REFERENCE'));
        }
        for (const link of attachments) {
          const object = resolve(link);
          if (!seen.has(object)) links.push(link);
          seen.add(object);
        }
      }
    }
    return links.flatMap(link => {
      const object = resolve(link), crop = first(link,'CROP');
      // Events often cite the same register on several facts. Deduplicate
      // inherited attachments by object identity within this record only.
      if (gallery && !crop && !direct.has(link) && gallery.has(object)) {
        // A document linked to the person as well as the citation keeps
        // the first event that explains it, even after a JSON round trip.
        for (const item of gallery.get(object)) {
          if (!item.branchLabel && item.eventIndex === undefined && eventIndex !== undefined) {
            item.eventIndex = eventIndex;
            item.cited = true;
          }
        }
        return [];
      }
      const role = valueOfTag(link,'_GENEALIB_ROLE') || valueOfTag(object,'_GENEALIB_ROLE');
      const items = tagged(object,'FILE').map(file => {
        const title = first(link,'TITL') || first(file,'TITL') || first(object,'TITL');
        const note = first(link,'NOTE') || first(link,'SNOTE') || first(object,'NOTE') || first(object,'SNOTE');
        const caption = note && resolve(note);
        const form = valueOfTag(file,'FORM')?.trim().toLowerCase();
        const isStory = role === 'STORY' || form === 'text/markdown' || /\.md$/i.test(file.value || '');
        const item = {path:file.value, title:title?.value || '', caption:caption?.value || '', refs:citations(object),
          crop:crop && ['LEFT','TOP','WIDTH','HEIGHT'].map(tag => Number(valueOfTag(crop,tag)))};
        if (eventIndex !== undefined) item.eventIndex = eventIndex;
        if (eventIndex !== undefined && !direct.has(link)) item.cited = true;
        if (isStory) {
          item.role = 'story';
          item.story = true;
        } else if (role === 'ARMS') item.role = 'arms';
        else if (!crop && (role === 'DOCUMENT' || !direct.has(link))) item.role = 'document';
        if (valueOfTag(link,'_PROFILE_ONLY') === 'Y') item.profileOnly = true;
        // Parentage evidence belongs to this particular link. A citation or
        // a different person using the same scan never inherits the label.
        if (item.role === 'document' && direct.has(link) && ['INDI','FAM'].includes(node.tag)) {
          const label = valueOfTag(link,'_GENEALIB_BRANCH')?.trim();
          if (label) item.branchLabel = label;
        }
        if (file.fileIndex !== undefined) item.fileIndex = file.fileIndex;
        if (file.otherFiles) {
          if (link.reference) item.otherFiles = file.otherFiles;
          else item.inlineFiles = file.otherFiles;
        }
        translatedField(item,'title',title);
        translatedField(item,'caption',caption);
        return item;
      });
      if (gallery && !crop && !gallery.has(object)) gallery.set(object,items);
      return items;
    });
  }
  function details(record, ids, owner = ids[0]) {
    const result = {basic:[], places:[], facts:[], notes:[], media:[]};
    if (filtered) return result;
    const gallery = new Map();
    result.media = media(record,true,gallery);
    // Count only this owner's events. A branch export can omit other owners.
    let eventIndex = 0;
    function note(item) {
      const source = resolve(item);
      if (source.value) {
        const note = {text:source.value, refs:citations(source), media:media(source,true)};
        translatedField(note,'text',source);
        result.notes.push(note);
      }
    }
    for (const node of record.children) {
      const {tag, value} = node;
      if (tag === 'NOTE' || tag === 'SNOTE') { note(node); continue; }
      if (!Object.hasOwn(eventNames, tag)) continue;
      const date = first(node,'DATE'), location = first(node,'PLAC');
      const event = {tag, ids, owner, family:record.tag === 'FAM', refs:citations(node),
        value:tag === 'NAME' ? personName(node,true).name : value === 'Y' ? '' : value,
        customType:valueOfTag(node,'TYPE'), rawDate:date?.value, phrase:valueOfTag(date,'PHRASE'),
        place:location?.value || '', coord:coordinates(location), address:valueOfTag(node,'ADDR')};
      if (tag === 'NAME') {
        event.alias = node !== first(record,'NAME');
        if (event.alias) event.nameForms = formsOf(node,n => personName(n,true));
      } else translatedField(event,'value',node);
      // Multi-file imports prefix local pointers with the file number.
      if (tagged(location,'SNOTE').some(link => link.reference &&
          (multiple ? link.value.replace(/^@\d+:/,'@') : link.value) === '@LLOC_CONFIRMAT@')) {
        event.confirmedPlace = true;
      }
      translatedField(event,'place',location);
      translatedField(event,'customType',first(node,'TYPE'));
      if (tag === 'DEAT') {
        event.ages = tagged(node,'AGE').map(age => valueOfTag(age,'PHRASE') || age.value);
        event.cause = valueOfTag(node,'CAUS');
      }
      if (tag === 'ADOP') adoptionEvents.set(node,event);
      events.push(event);
      for (const child of node.children) if (child.tag === 'NOTE' || child.tag === 'SNOTE') note(child);
      result.media.push(...media(node,true,gallery,eventIndex++));
    }
    return result;
  }

  let privateCount = 0;
  for (const record of records.values()) {
    if (record.tag !== 'INDI') continue;
    if (filtered && record.omit) continue;
    const {visible,search,display} = splitPersonNames(record);
    const primary = visible[0];
    const name = personName(primary, !filtered);
    if (filtered && !anonymize && !name.name) continue;
    const mask = anonymize && (record.mask || !name.name);
    const id = 'person-' + people.length;
    const person = {id, name:name.name || 'Unknown name', pickerName:name.pickerName || 'Unknown name',
      ...details(display,[id])};
    if (mask) person.privateNumber = ++privateCount;
    if (!filtered && search?.length) person.searchNames = search;
    const names = !mask && formsOf(primary,n => personName(n,!filtered));
    if (names && name.name) {
      person.nameForms = names;
      for (const item of person.media) {
        if (!item.translations?.title && names.some(form => form.name === item.title)) item.namedPortrait = true;
      }
    }
    if (!filtered) {
      if (!name.name) person.unnamed = true;
      person.sex = recordedSex(record);
      // Keep the tracing preference separate from SEX and all display facts.
      // An explicit opt-out wins if merged records disagree.
      const chrY = tagged(record,'_GENEALIB_CHRY').map(node => node.value.toUpperCase());
      if (chrY.includes('N')) person.chrY = 'N';
      else if (chrY.includes('Y')) person.chrY = 'Y';
      person.withoutDeath = !tagged(record,'DEAT').length || tagged(record,'NO').some(n => n.value === 'DEAT')
        || tagged(record,'DEAT').some(n => n.value === 'N');
    }
    byKey.set(record.key,person);
    people.push(person);
    if (record.matched) matched.people++;
  }
  if (!people.length) throw new Error(filtered ? 'No people meet the privacy filter.' : 'No individual records found.');

  const peopleById = new Map(people.map(person => [person.id, person]));
  const candidates = new Map(), marriages = new Map();
  function candidate(child, role, parent) {
    const key = child + ',' + role;
    if (!candidates.has(key)) candidates.set(key,new Set());
    candidates.get(key).add(parent);
  }
  // Index family pointers on the individual too. In particular, ADOP
  // can point to a family without any reciprocal CHIL entry.
  const placements = new Map(), evidence = new Map();
  function placement(family, child) {
    if (!placements.has(family)) placements.set(family,new Map());
    const members = placements.get(family);
    if (!members.has(child)) members.set(child,[]);
    return members.get(child);
  }
  for (const [key] of byKey) {
    const record = records.get(key);
    for (const link of tagged(record,'FAMC')) {
      // A disputed FAMC can stand alone, without a reciprocal CHIL.
      if (pedigreeKinds([link]).has('adoptive') || (!filtered && disputed(link))) placement(link.value,key);
    }
    for (const node of assertedEvents(record,'BIRT')) {
      for (const link of tagged(node,'FAMC')) placement(link.value,key);
    }
    for (const node of assertedEvents(record,'ADOP')) {
      for (const link of tagged(node,'FAMC')) {
        const role = valueOfTag(link,'ADOP').toUpperCase() || 'BOTH';
        placement(link.value,key).push({role,event:adoptionEvents.get(node)});
      }
    }
  }
  function claim(parent, child, kind, role) {
    const key = child + ',' + parent;
    if (!evidence.has(key)) evidence.set(key,{parent,child,kinds:new Set(),roles:new Set()});
    const pair = evidence.get(key);
    if (kind) pair.kinds.add(kind);
    if (role) pair.roles.add(role);
    return pair;
  }
  function addFamily(partners, children, record) {
    const id = 'family-' + families.length;
    families.push({id, partners, children, ...details(record,partners,id)});
    if (partners.length === 2) links.push([...partners,0]);
  }
  const singleParents = new Map();
  for (const family of records.values()) {
    if (family.tag !== 'FAM') continue;
    const hidden = filtered && family.omit;
    const parents = family.children.filter(n => ['HUSB','WIFE'].includes(n.tag) && n.value !== '@VOID@');
    const partners = parents.map(n => byKey.get(n.value)?.id).filter(Boolean);
    // HUSB and WIFE are partner slots. They don't establish a genetic
    // contribution for two mothers or two fathers, even after filtering.
    const sexes = parents.map(n => recordedSex(records.get(n.value)));
    const sameSex = sexes.length === 2 && ['M','F','X'].includes(sexes[0]) && sexes[0] === sexes[1];
    if (!filtered && partners.length === 2) {
      const weddings = assertedEvents(family, 'MARR');
      relations.unions.push([...partners, unionStatus(family, parents.map(n => records.get(n.value)), weddings)]);
      for (const event of weddings) {
        if (!recordedDate(event).length) continue;
        for (const id of partners) {
          if (!marriages.has(id)) marriages.set(id, []);
          marriages.get(id).push({event, ids:partners});
        }
      }
    }
    const children = [], challenged = [], biological = [], parentSets = {};
    const placementsHere = placements.get(family.key);
    const members = new Set(tagged(family,'CHIL').map(link => link.value));
    for (const key of placementsHere?.keys() || []) members.add(key);
    for (const key of members) {
      const person = byKey.get(key);
      if (!person || partners.includes(person.id)) continue;
      const record = records.get(key);
      const matches = tagged(record,'FAMC').filter(n => n.value === family.key);
      if (matches.some(disputed)) {
        // Keep hypotheses separate from accepted placements, even for
        // children with a second, documented set of birth parents.
        const statuses = matches.flatMap(link => tagged(link,'STAT').map(s => s.value.toUpperCase()));
        if (!filtered && statuses.includes('CHALLENGED') &&
            statuses.every(s => s === 'CHALLENGED' || s === 'PROVEN')) challenged.push(person.id);
        continue;
      }
      const kinds = pedigreeKinds(matches);
      if (assertedEvents(record,'BIRT').some(event => tagged(event,'FAMC').some(link => link.value === family.key))) {
        kinds.add('birth');
      }
      const adoptions = placementsHere?.get(key) || [];
      const birthOnly = [...kinds].every(kind => kind === 'birth');
      if (!adoptions.length && birthOnly) biological.push(person.id);
      const connected = [];
      for (const parent of parents) {
        const elder = byKey.get(parent.value);
        const role = parent.tag === 'HUSB' ? 'father' : 'mother';
        const matchingAdoptions = adoptions.filter(({role}) => role === 'BOTH' || role === parent.tag);
        // A role-specific event narrows PEDI ADOPTED. The other partner
        // needs independent evidence, not an assumed biological link.
        if (adoptions.length && !matchingAdoptions.length && !kinds.has('birth')) continue;
        if (!elder || hidden) {
          if (!matchingAdoptions.length && birthOnly) candidate(person.id,role,null);
          continue;
        }
        connected.push(elder.id);
        const pair = claim(elder.id,person.id,null,role);
        if (sameSex) pair.familyOnly = true;
        // Separate imports can describe two parents without a partnership.
        if (parents.length === 1 && birthOnly && !adoptions.length && ['M','F','X'].includes(sexes[0])) {
          const slot = person.id + ',' + sexes[0];
          const previous = singleParents.get(slot);
          if (previous && previous !== pair) previous.familyOnly = pair.familyOnly = true;
          singleParents.set(slot,pair);
        }
        for (const kind of kinds) {
          if (kind !== 'adoptive' || !adoptions.length || matchingAdoptions.length) claim(elder.id,person.id,kind);
        }
        for (const {event} of matchingAdoptions) {
          claim(elder.id,person.id,'adoptive');
          if (event) (event.adopters ??= []).push(elder.id);
        }
      }
      if (hidden || (adoptions.length && partners.length && !connected.length)) continue;
      children.push(person.id);
      if (connected.length !== partners.length) parentSets[person.id] = connected;
    }
    // A family record can describe a wedding at a known place even if
    // neither partner has an individual record. Keep it in the archive.
    if (hidden || (filtered && partners.length + children.length < 2)) continue;
    if (!partners.length && !children.length && !challenged.length && !family.children.some(
      node => Object.hasOwn(eventNames,node.tag) && valueOfTag(node,'PLAC'))) continue;
    if (!anonymize && !parents.length && biological.length > 1) {
      for (const id of biological) links.push(['siblings-' + families.length,id,1]);
    }
    addFamily(partners,children,family);
    if (challenged.length) families.at(-1).challenged = challenged;
    // Drawing hints belong to this partner in this family. Keep the ordinary
    // parent claims, family links and relationship calculations intact.
    if (partners.length === 2) for (const parent of parents) {
      const flags = tagged(parent,'_GENEALIB_GAP').map(n => n.value.toUpperCase());
      const gap = flags.includes('?') ? '?' : flags.includes('Y') ? 'Y' : null;
      if (gap) (families.at(-1).gaps ??= {})[byKey.get(parent.value).id] = gap;
    }
    if (Object.keys(parentSets).length) families.at(-1).parentSets = parentSets;
    if (family.matched) matched.families++;
  }
  // Contributions belong to this child. Siblings can have different
  // contributors. Never infer a union from a donor or carrier link.
  const explicit = new Set();
  for (const [key,child] of byKey) {
    for (const link of tagged(records.get(key),'_GENEALIB_PARENT')) {
      explicit.add(child.id);
      const parent = byKey.get(link.value);
      if (!parent || parent === child) continue;
      const pair = claim(parent.id,child.id);
      const type = valueOfTag(link,'ROLE').toUpperCase();
      (pair.contributions ??= new Set()).add(type);
    }
  }
  const associations = new Set();
  for (const record of records.values()) {
    if (!filtered && record.tag === '_COLLECTION') {
      const title = first(record,'TITL') || first(record,'NAME');
      const {media:items,notes} = details(record,[]);
      const collection = {title:title?.value || 'Collection', untitled:!title?.value,
        place:valueOfTag(record,'PLAC'), media:items, notes};
      translatedField(collection,'title',title);
      translatedField(collection,'place',first(record,'PLAC'));
      collections.push(collection);
    }
    const person = byKey.get(record.key);
    if (!person) continue;
    const eventLinks = record.children.filter(n => Object.hasOwn(eventNames, n.tag))
      .flatMap(event => tagged(event, 'ASSO'));
    for (const link of [...tagged(record,'ASSO'), ...eventLinks]) {
      const other = byKey.get(link.value);
      if (!other || other === person) continue;
      const role = first(link,'ROLE');
      const phrase = valueOfTag(role,'PHRASE') ? first(role,'PHRASE') : first(link,'RELA');
      const custom = phrase?.value;
      const label = custom || associationNames.get(role?.value) || role?.value || 'Associate';
      const placement = /^(step|adoptive|adopted|foster)[-_ ]*(parent|father|mother|child|son|daughter)$/i.exec(label.trim());
      if (placement) {
        const child = /^(child|son|daughter)$/i.test(placement[2]);
        const kind = placement[1].toLowerCase().replace('adopted','adoptive');
        claim(child ? person.id : other.id, child ? other.id : person.id, kind);
      }
      if (filtered) continue;
      // Recognize relationships from the original phrase in every language.
      // Optional translations only change the label in the person's facts.
      const association = [person.id, other.id, label, role?.value || '', Boolean(custom)];
      const forms = formsOf(phrase);
      if (forms) association.push(forms);
      relations.associations.push(association);
      const pair = [person.id,other.id];
      if (/^(sibling|brother|sister)$/i.test(label)) {
        pair.sort();
        if (!families.some(f => pair.every(id => f.children.includes(id)))) {
          for (const id of pair) links.push(['siblings-'+families.length,id,1]);
          addFamily([],pair,{children:[]});
        }
      }
      if (/^(grandparent|grandfather|grandmother)$/i.test(label)) pair.reverse();
      else if (!/^(grandchild|grandson|granddaughter)$/i.test(label)) continue;
      if (!associations.has(pair.join(','))) links.push([...pair,2]);
      associations.add(pair.join(','));
    }
  }
  for (const {parent,child,kinds,roles,familyOnly,contributions} of evidence.values()) {
    const type = contributions?.values().next().value;
    const genetic = parentContributions.get(type);
    if (type && !roles.size) addFamily([parent],[child],{children:[]});
    if (genetic) kinds.add('birth');
    const conflict = contributions?.size > 1 ||
      (genetic && (kinds.has('step') || kinds.has('foster')));
    // Keep the family link but never pick a contributor by file order.
    if (conflict || (kinds.has('birth') && kinds.has('adoptive'))) {
      if (!filtered) (relations.conflicts ??= []).push([parent,child]);
      continue;
    }
    const kind = ['adoptive','foster','step','birth','unknown'].find(value => kinds.has(value));
    if (kind === 'adoptive' && !roles.size && !type) addFamily([parent],[child],{children:[]});
    if (kind && kind !== 'birth') {
      if (!filtered && kind !== 'unknown') relations.parents.push([parent,child,kind]);
      continue;
    }
    if (anonymize) continue;
    if (!filtered && type && !roles.size && contributionLabels.has(type)) {
      families.at(-1).contribution = contributionLabels.get(type);
    }
    if (genetic) {
      candidate(child,genetic,parent);
      if (!filtered && contributionLabels.has(type)) (relations.donors ??= []).push([parent,child,contributionLabels.get(type)]);
    } else if (familyOnly || roles.size > 1 || explicit.has(child)) {
      if (!filtered) relations.parents.push([parent,child,type === 'SURROGATE' ? 'surrogate' : 'parent']);
    } else {
      for (const role of roles) candidate(child,role,parent);
    }
  }
  for (const [key, choices] of candidates) {
    const [child, role] = key.split(','), [parent] = choices;
    if (choices.size !== 1 || !parent) {
      if (explicit.has(child) && !filtered) {
        for (const id of choices) if (id) (relations.conflicts ??= []).push([id,child]);
      }
      continue;
    }
    peopleById.get(child)[role] = parent;
    links.push([parent,child,1]);
  }

  if (!filtered) {
    // Identify a later spouse only if the documented dates establish the order.
    const placed = new Set(relations.parents.map(([parent, child]) => parent + ',' + child));
    for (const [parent,child] of relations.conflicts || []) placed.add(parent + ',' + child);
    for (const [key, child] of byKey) {
      if (!child.father || !child.mother) continue;
      const record = records.get(key);
      const parents = [child.father,child.mother];
      for (const {event, ids} of parents.flatMap(id => marriages.get(id) || [])) {
        const spouses = ids.filter(id => !parents.includes(id));
        if (spouses.length !== 1 || spouses[0] === child.id || eventOrder(first(record,'BIRT'),event) >= 0) continue;
        if (first(record,'DEAT') && eventOrder(first(record,'DEAT'),event) <= 0) continue;
        if (placed.has(spouses[0] + ',' + child.id)) continue;
        stepLinks.push([spouses[0],child.id]);
        placed.add(spouses[0] + ',' + child.id);
      }
    }
  }
  const tree = {people,families,links,stepLinks,collections,relations:filtered ? null : relations,
    archive:filtered ? null : {events},privateEdition:!filtered};
  if (records.rootKey && byKey.has(records.rootKey)) tree.rootPerson = byKey.get(records.rootKey).id;
  if (anonymize) tree.anonymized = true;
  if (!filtered && multiple) tree.matched = matched;
  if (format) formatGedcomFacts(tree,undefined,language);
  return tree;
}

if (typeof module !== 'undefined') module.exports = {readGedcom, prepareGedcom, parseGedcom, coordinates, formatGedcomFacts};
