// English is the source language of the offline page. Only interface strings
// and labels from the verified demos use this table. Imported text never does.
let viewerLanguage = 'en';
const translations = {es:spanishText, ca:catalanText, ru:russianText, el:greekText};
for (const table of Object.values(translations)) {
  for (const label of ['Direct line', 'Shared line']) {
    for (let n = 1; n <= 5; n++) table[label + ' + ' + n] = table[label] + ' + ' + n;
  }
}

function ui(source, context) {
  const table = translations[viewerLanguage];
  if (!table || !Object.hasOwn(table, source)) return source;
  const word = table[source];
  if (context?.following) {
    const next = context.following;
    if (viewerLanguage === 'ca' && /^h?[aeiouàèéíïòóúü]/iu.test(next)) return word.replace(/de ?$/, 'd’');
    if (viewerLanguage === 'el' && context.date && /^(before|after|FROM|until)$/.test(source)
        && /^\p{Script=Greek}/u.test(next)) return word + ' τον';
    if (context.date && /^\d{1,2} /.test(next)) {
      if (viewerLanguage === 'es' && (source === 'FROM' || source === 'until')) return word + ' el';
      return word.replace(/ (de|a)$/, ' $1l');
    }
  }
  if (!context?.month) return word;
  if (viewerLanguage === 'ru') return context.genitive ? genitiveMonths[source] : word;
  if (viewerLanguage === 'el') {
    if (context.day || context.between) return greekGenitiveMonths[source];
    return context.genitive ? word.slice(0,-1) : word;
  }
  const before = !context.day ? '' : viewerLanguage === 'ca' && /^[aeio]/.test(word) ? 'd’' : 'de ';
  return before + word + (context.year ? ' de' : '');
}

const nameLists = Object.fromEntries(['en',...Object.keys(translations)].map(lang => [lang,new Intl.ListFormat(lang)]));
function uiNames(names) {
  return nameLists[viewerLanguage].format(names);
}

function uiBeforeName(prefix, name) {
  return ui(prefix, {following:name}) + name;
}

function centuryLabel(n) {
  if ((viewerLanguage === 'es' || viewerLanguage === 'ca') && n > 0 && n <= 100) {
    const tens = ['', 'X', 'XX', 'XXX', 'XL', 'L', 'LX', 'LXX', 'LXXX', 'XC', 'C'];
    const units = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
    return uiMessage('Century {0}', tens[Math.floor(n/10)] + units[n%10]);
  }
  return uiMessage('Century {0}', n);
}

// Substitute values only after translation so names, queries and other file
// content cannot be mistaken for translation keys or replacement patterns.
function uiMessage(template, ...values) {
  return ui(template).replace(/\{(\d+)\}/g, (_, index) => values[index]);
}

const plurals = new Intl.PluralRules('ru');
const countForms = {
  en: {pin:['pin','pins'], person:['person','people'], family:['family','families'], match:['match','matches'], path:['path','paths'],
    'connecting ancestor':['connecting ancestor','connecting ancestors'], record:['record','records'],
    event:['event','events'], page:['page','pages'], sheet:['sheet','sheets'],
    position:['position','positions'], time:['time','times'], memory:['memory','memories'], story:['story','stories']},
  es: {pin:['marca','marcas'], person:['persona','personas'], family:['familia','familias'], match:['coincidencia','coincidencias'], path:['vía','vías'],
    'connecting ancestor':['antepasado de enlace','antepasados de enlace'], record:['registro','registros'],
    event:['evento','eventos'], page:['página','páginas'], sheet:['hoja','hojas'],
    position:['posición','posiciones'], time:['vez','veces'], memory:['recuerdo','recuerdos'], story:['historia','historias']},
  ca: {pin:['marca','marques'], person:['persona','persones'], family:['família','famílies'], match:['coincidència','coincidències'], path:['camí','camins'],
    'connecting ancestor':['avantpassat d’enllaç','avantpassats d’enllaç'], record:['registre','registres'],
    event:['esdeveniment','esdeveniments'], page:['pàgina','pàgines'], sheet:['full','fulls'],
    position:['posició','posicions'], time:['vegada','vegades'], memory:['record','records'], story:['història','històries']},
  el: {pin:['πινέζα','πινέζες'], person:['πρόσωπο','πρόσωπα'], family:['οικογένεια','οικογένειες'], match:['αποτέλεσμα','αποτελέσματα'], path:['διαδρομή','διαδρομές'],
    'connecting ancestor':['συνδετικός πρόγονος','συνδετικοί πρόγονοι'], record:['εγγραφή','εγγραφές'],
    event:['γεγονός','γεγονότα'], page:['σελίδα','σελίδες'], sheet:['φύλλο','φύλλα'],
    position:['θέση','θέσεις'], time:['φορά','φορές'], memory:['ανάμνηση','αναμνήσεις'], story:['ιστορία','ιστορίες']},
  ru: {pin:['метка','метки','меток'], person:['человек','человека','человек'], family:['семья','семьи','семей'], match:['совпадение','совпадения','совпадений'], path:['путь','пути','путей'],
    'connecting ancestor':['связующий предок','связующих предка','связующих предков'], record:['запись','записи','записей'],
    event:['событие','события','событий'], page:['страница','страницы','страниц'], sheet:['лист','листа','листов'],
    position:['позиция','позиции','позиций'], time:['раз','раза','раз'], memory:['воспоминание','воспоминания','воспоминаний'], story:['история','истории','историй']}
};
function countLabel(n, unit) {
  const forms = countForms[viewerLanguage][unit];
  const category = viewerLanguage === 'ru' ? plurals.select(n) : n === 1 ? 'one' : 'other';
  return n + ' ' + (category === 'one' ? forms[0] : category === 'few' ? forms[1] : forms.at(-1));
}

function importErrorText(message) {
  const match = /^Line (\d+) – (.+)$/.exec(message);
  return match ? uiMessage('Line {0} – {1}', match[1], ui(match[2])) : ui(message);
}

// Only link the format name in introductory text. Leave imported records alone.
const gedcomHelp = {
  en:'https://articles.familysearch.org/hc/en-us/articles/41700508794139-What-is-a-GEDCOM-file',
  es:'https://articles.familysearch.org/hc/es/articles/41700508794139--Qu%C3%A9-es-un-archivo-GEDCOM',
  ca:'https://ca.wikipedia.org/wiki/GEDCOM',
  el:'https://gedcom.io/',
  ru:'https://www.familysearch.org/ru/blog/gedcomd-file-7-ru'
};
function setGedcomHelp(element, text) {
  const index = text.indexOf('GEDCOM');
  if (index < 0) {
    element.textContent = text;
    return;
  }
  const link = document.createElement('a');
  link.textContent = 'GEDCOM';
  link.href = gedcomHelp[viewerLanguage];
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  element.replaceChildren(text.slice(0,index),link,text.slice(index+link.textContent.length));
}

// Bind the original template once, before records, notes or media are inserted.
// Keep the controls themselves in place, including selected options and inputs.
function bindPageLanguage(publicUrl) {
  const bindings = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.parentElement.matches('script, style, noscript')) continue;
    const source = node.data, label = source.trim();
    if (node.parentElement.hasAttribute('data-gedcom-help')) {
      const parent = node.parentElement;
      bindings.push(() => setGedcomHelp(parent,ui(label)));
      continue;
    }
    if (Object.values(translations).some(table => Object.hasOwn(table, label))) bindings.push(() => { node.data = source.replace(label, ui(label)); });
  }
  for (const attr of ['title', 'aria-label', 'placeholder', 'label']) {
    for (const node of document.querySelectorAll('[' + attr + ']')) {
      const source = node.getAttribute(attr);
      bindings.push(() => node.setAttribute(attr, ui(source)));
    }
  }
  const pages = JSON.parse(document.getElementById('page-info').textContent);
  const guide = document.getElementById('tree-guide');
  const downloadGuide = document.getElementById('download-guide');
  return () => {
    document.documentElement.lang = viewerLanguage;
    const page = pages[viewerLanguage];
    document.title = page.title;
    if (publicUrl) {
      document.querySelector('meta[name="description"]').content = page.description;
      for (const [key,value] of Object.entries(page)) {
        document.querySelector('meta[property="og:'+key+'"]').content = value;
      }
    }
    const guides = 'https://genealib.com/docs/family-tree/' + viewerLanguage + '/';
    guide.href = guides + 'start.html';
    downloadGuide.href = guides + 'download.html';
    for (const apply of bindings) apply();
  };
}

const languageKey = 'genealib.language';

function startingLanguage(initial, supported, search = '', pathname = '') {
  // Opening a link or an exported view never changes the visitor's saved preference.
  const linked = new URLSearchParams(search).get('lang')?.toLowerCase();
  if (supported.includes(linked)) return linked;
  const pathLanguage = pathname.match(/^\/([a-z]{2})\/(?:index\.html)?$/)?.[1];
  if (supported.includes(pathLanguage)) return pathLanguage;
  if (supported.includes(initial)) return initial;
  try {
    const saved = localStorage.getItem(languageKey);
    if (supported.includes(saved)) return saved;
  } catch {} // Local files may have no access to browser storage.

  const browser = globalThis.navigator;
  const preferences = browser?.languages?.length ? browser.languages : [browser?.language];
  for (const tag of preferences) {
    const code = tag?.split('-')[0].toLowerCase();
    if (supported.includes(code)) return code;
  }
  return 'en';
}

function updateLanguageLink(code, publicUrl, demo) {
  if (location.protocol !== 'https:' && location.protocol !== 'http:') return;
  const url = new URL(location.href);
  if (publicUrl) {
    url.pathname = '/'+code+'/';
    url.searchParams.delete('lang');
    if (demo) {
      url.searchParams.set('demo',demo);
      url.hash = '';
    }
    publicUrl.content = new URL(url.pathname,publicUrl.content).href;
  } else {
    url.searchParams.set('lang',code);
  }
  try { history.replaceState(history.state,'',url); } catch {} // Some embedded viewers restrict navigation.
}

function wireLanguage(onChange,initialLanguage) {
  const publicUrl = location.protocol !== 'file:' && document.querySelector('meta[property="og:url"]');
  const translatePage = bindPageLanguage(publicUrl);
  const group = document.getElementById('language');
  const button = document.getElementById('language-button');
  const menu = document.getElementById('language-options');
  const choices = Array.from(menu.querySelectorAll('button'));
  document.querySelector('.welcome-tools').append(group);
  const supported = choices.map(choice => choice.lang);
  viewerLanguage = startingLanguage(initialLanguage, supported, location.search, publicUrl ? location.pathname : '');
  // Keep earlier ?lang= links working and make the address bar ready to share.
  if (publicUrl && new URLSearchParams(location.search).has('lang')) updateLanguageLink(viewerLanguage,publicUrl);
  function apply() {
    translatePage();
    for (const choice of choices) choice.setAttribute('aria-checked', String(choice.lang === viewerLanguage));
  }
  function close(focus = false) {
    menu.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    if (focus) button.focus({preventScroll:true});
  }
  function open() {
    menu.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    choices.find(choice => choice.lang === viewerLanguage).focus({preventScroll:true});
  }
  button.onclick = () => menu.hidden ? open() : close();
  for (const choice of choices) {
    choice.onclick = () => {
      close(true);
      // Only remember an explicit choice, even if it matches the detected language.
      try { localStorage.setItem(languageKey, choice.lang); } catch {}
      updateLanguageLink(choice.lang,publicUrl);
      if (viewerLanguage === choice.lang) return;
      viewerLanguage = choice.lang;
      apply();
      onChange();
    };
  }
  group.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.hidden) close(true);
    else if (['ArrowDown','ArrowUp','Home','End'].includes(event.key)) {
      if (menu.hidden) open();
      else {
        const index = choices.indexOf(document.activeElement);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? choices.length - 1
          : (index + (event.key === 'ArrowDown' ? 1 : -1) + choices.length) % choices.length;
        choices[next].focus();
      }
    } else return;
    event.preventDefault();
  });
  for (const type of ['pointerdown','focusin']) document.addEventListener(type, event => {
    if (!menu.hidden && !group.contains(event.target)) close();
  });
  apply();
  document.getElementById('welcome').removeAttribute('aria-busy');
  return publicUrl;
}
