'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const {readGedcom, formatGedcomFacts} = require('../scripts/gedcom.js');
const read = name => fs.readFileSync(path.join(__dirname,'../scripts', name), 'utf8');
function locale(language) {
  const context = vm.createContext({URL, URLSearchParams});
  for (const file of ['language_es', 'language_ca', 'language_ru', 'language_el', 'language']) {
    vm.runInContext(read(file + '.js'), context);
  }
  vm.runInContext('viewerLanguage = ' + JSON.stringify(language), context);
  return context;
}
const el = locale('el'), ru = locale('ru'), es = locale('es'), ca = locale('ca');

test('startup follows browser preference order, including regional variants and the single-language fallback', () => {
  const page = locale('en');
  const supported = ['en','es','ca','el','ru'];
  for (const [browser, expected] of [
    [{languages:['fr-FR','ca-ES-valencia','es-ES']}, 'ca'],
    [{languages:['es-MX','en-US']}, 'es'],
    [{languages:['en-GB','ru-RU']}, 'en'],
    [{languages:[], language:'ru-RU'}, 'ru'],
    [{language:'es-AR'}, 'es'],
    [{languages:['el-GR','es-ES']}, 'el'],
    [{language:'el-CY'}, 'el'],
    [{languages:['de','it-IT']}, 'en'],
    [undefined, 'en']
  ]) {
    page.navigator = browser;
    assert.equal(page.startingLanguage(undefined, supported), expected);
  }
});

test('a shared view takes precedence over a saved choice, then the browser', () => {
  const page = locale('en');
  const supported = ['en','es','ca','el','ru'];
  page.navigator = {languages:['es-ES']};
  page.localStorage = {getItem:() => 'ru'};
  assert.equal(page.startingLanguage('ca', supported), 'ca');
  assert.equal(page.startingLanguage(undefined, supported), 'ru');
  page.localStorage = {getItem:() => 'unknown'};
  assert.equal(page.startingLanguage('unknown', supported), 'es');
  page.localStorage = {getItem() { throw Error('Storage blocked'); }};
  assert.equal(page.startingLanguage(undefined, supported), 'es');
});

test('language links override saved and browser preferences for this visit only', () => {
  const page = locale('en');
  const supported = ['en','es','ca','el','ru'];
  page.navigator = {languages:['en-US']};
  assert.equal(page.startingLanguage(undefined, supported, '?lang=ca'), 'ca');
  assert.equal(page.startingLanguage(undefined, supported), 'en');
  page.localStorage = {getItem:() => 'ru'};
  for (const code of supported) {
    assert.equal(page.startingLanguage('es', supported, '?from=mail&lang='+code), code);
    assert.equal(page.startingLanguage(undefined, supported, '', '/'+code+'/'), code);
    assert.equal(page.startingLanguage(undefined, supported, '?from=mail', '/'+code+'/index.html'), code);
  }
  assert.equal(page.startingLanguage(undefined, supported, '', '/'), 'ru');
  assert.equal(page.startingLanguage(undefined, supported, '', '/fr/'), 'ru');
  assert.equal(page.startingLanguage(undefined, supported, '?lang=CA'), 'ca');
  for (const query of ['?lang=', '?lang=invalid', '?lang=constructor', '?other=ca']) {
    assert.equal(page.startingLanguage('es', supported, query), 'es');
    assert.equal(page.startingLanguage(undefined, supported, query), 'ru');
  }
});

test('language selection updates the shareable URL without losing the current page or fragment', () => {
  const page = locale('en');
  const saved = {id:1};
  page.location = new URL('https://genealib.com/?from=mail#open');
  page.history = {state:saved, replaceState(state, title, url) {
    assert.equal(state, saved);
    page.location = url;
  }};
  page.updateLanguageLink('ca');
  assert.equal(page.location.href, 'https://genealib.com/?from=mail&lang=ca#open');
  page.updateLanguageLink('en');
  assert.equal(page.location.href, 'https://genealib.com/?from=mail&lang=en#open');
  const publicUrl = {content:'https://genealib.com/'};
  page.updateLanguageLink('ca', publicUrl);
  assert.equal(page.location.href, 'https://genealib.com/ca/?from=mail#open');
  assert.equal(publicUrl.content, 'https://genealib.com/ca/');
  page.updateLanguageLink('ru', publicUrl);
  assert.equal(page.location.href, 'https://genealib.com/ru/?from=mail#open');
  assert.equal(publicUrl.content, 'https://genealib.com/ru/');
  page.updateLanguageLink('el', publicUrl, 'mythology');
  assert.equal(page.location.href, 'https://genealib.com/el/?from=mail&demo=mythology');
  page.updateLanguageLink('es', publicUrl);
  assert.equal(page.location.href, 'https://genealib.com/es/?from=mail&demo=mythology');
  page.location = new URL('file:///family.html');
  page.updateLanguageLink('es');
  assert.equal(page.location.href, 'file:///family.html');
});

test('language menu follows Forward in the requested order and every locale covers the template', () => {
  const page = read('viewer.html.in').split('<script')[0].replace(/<style[^>]*>[\s\S]*?<\/style>/g,'');
  assert.match(page,/id="tree-forward"[^]*?<\/button>\s*<div id="language">\s*<button[^>]*aria-haspopup="menu"/);
  assert.match(page,/<svg[^>]+aria-hidden="true">\s*<circle[^>]*\/><ellipse/);
  const choices = Array.from(page.matchAll(/role="menuitemradio" lang="(\w+)"[^>]*>([^<]+)<\/button>/g),
    ([,code,label]) => [code,label]);
  assert.deepEqual(choices, [['en','English'],['es','Español'],['ca','Català'],['ru','Русский'],['el','Ελληνικά']]);
  assert.doesNotMatch(page,/\p{Regional_Indicator}/u);
  const labels = Array.from(page.matchAll(/>([^<>]+)<|(?:placeholder|title|aria-label|label)="([^"]+)"/g),
    match => (match[1] || match[2]).trim());
  const shared = ['Genealib', 'GitHub', 'index.html', '{{page_head}}', '{{license}}', ...choices.map(([,label]) => label), 'chrY &amp; chrMT', 'chrY', 'chrMT',
    'Arial', 'Georgia', 'Times New Roman', 'Verdana', 'A4', 'A3', 'PDF', 'SVG', 'HTML', 'CLI', 'Python',
    'Enable JavaScript to open a tree.'];
  const tables = vm.runInContext('translations', ru);
  for (const table of Object.values(tables)) {
    assert.deepEqual(Object.keys(table).sort(), Object.keys(tables.ru).sort());
    assert.deepEqual(labels.filter(text => /[a-z]/i.test(text) && !shared.includes(text) && !table[text]), []);
    for (const [label, translation] of Object.entries(table)) {
      const slots = value => (value.match(/\{\d+\}/g) || []).sort();
      assert.deepEqual(slots(translation), slots(label), label);
    }
  }
});

test('the home page and all READMEs link to the manual and each README opens its own language', () => {
  const tools = read('viewer.html.in').match(/<div class="welcome-tools">([^]*?)<\/div>/)[1];
  const links = Array.from(tools.matchAll(/<a [^>]*href="([^"]+)"[^>]*>\s*([^<]+)/g),
    ([,url,label]) => [url,label.trim()]);
  const manual = 'https://genealib.com/docs/';
  assert.deepEqual(links.slice(0,2), [
    ['https://github.com/davidbonet/genealib','GitHub'], [manual,'Documentation']
  ]);
  for (const language of ['en', ...Object.keys(vm.runInContext('translations', ru))]) {
    const file = language === 'en' ? 'README.md' : `docs/README.${language}.md`;
    const guideText = read('../' + file);
    const intro = guideText.split('<details>')[0];
    assert.ok(intro.includes('](' + manual + ')'), file);
    assert.ok(intro.includes('](https://genealib.com/' + language + '/)'), file);
    for (const demo of ['britain','spain','romanov','kennedy','mythology','sample']) {
      assert.ok(guideText.includes('](https://genealib.com/' + language + '/?demo=' + demo + ')'), file);
    }
  }
});

test('all README galleries link the twelve manual examples to local walkthroughs', () => {
  const cards = text => Array.from(text.matchAll(/\[!\[[^\]]+\]\(([^)]+\.webp)\) \*\*[^*]+\*\*\]\(([^)]+)\)/g));
  const examples = cards(read('../docs/README.md'));
  assert.equal(examples.length, 12);
  for (const language of ['en', ...Object.keys(vm.runInContext('translations', ru))]) {
    const file = language === 'en' ? 'README.md' : `docs/README.${language}.md`;
    const text = read('../' + file);
    const gallery = cards(text);
    const headings = new Set(Array.from(text.matchAll(/^##+ (.+)$/gm),
      ([, heading]) => '#' + heading.toLowerCase().replace(/[^\p{L}\p{M}\p{N} _-]/gu, '').replaceAll(' ', '-')));
    const localized = examples.map(([, image]) => {
      const original = path.basename(image);
      return language === 'en' ? original : original.replace(/(?:\.en)?\.webp$/, '.' + language + '.webp');
    });
    assert.deepEqual(gallery.map(([, image]) => path.basename(image)), localized, file);
    const photos = text.split('\n').find(line => line.includes('193515841.webp)'));
    for (const demo of ['spain', 'britain']) {
      assert.ok(photos?.includes('https://genealib.com/' + language + '/?demo=' + demo), file);
    }
    for (const [, image, target] of gallery) {
      assert.ok(fs.existsSync(path.resolve(__dirname, '..', path.dirname(file), image)), image);
      assert.ok(headings.has(target), file + target);
    }
  }
});

test('each language has matching family tree guides in Docs and its README', () => {
  const label = read('viewer.html.in').match(/<a id="download-guide"[^>]*>([^<]+)<\/a>/)[1];
  for (const language of ['en', ...Object.keys(vm.runInContext('translations', ru))]) {
    const file = language === 'en' ? 'README.md' : `docs/README.${language}.md`;
    const readme = read('../' + file);
    const start = read(`../docs/family-tree/${language}/start.md`);
    const title = start.match(/^# (.+)$/m)[1];
    const guide = readme.split(/^## /m).find(section => section.startsWith(title + '\n'));
    assert.ok(guide?.includes('family.ged') && start.includes('family.ged'), file);
    const local = locale(language);
    assert.ok(start.includes(local.ui('Choose files')), language);
    const instructions = read(`../docs/family-tree/${language}/download.md`);
    assert.ok(instructions.includes('# ' + local.ui(label)), language);
    const download = readme.split('</details>').find(section => section.includes('<a name="download-gedcom">'));
    assert.ok(download?.includes(local.ui(label)), file);
    for (const service of ['Ancestry', 'MyHeritage', 'FamilySearch', 'Geneanet', 'Findmypast', 'Gramps']) {
      assert.ok(download.includes(`[${service}](https://`), `${file} – ${service}`);
    }
  }
});

test('the offline viewer uses no middle dot separators and preserves Catalan spelling', () => {
  const page = read('../index.html');
  assert.equal(/\s\u00b7|\u00b7\s/u.test(page),false);
  assert.equal(ca.ui('Collections'),'Col·leccions');
});

test('Russian plurals handle teen exceptions and generated import errors use Russian', () => {
  assert.deepEqual([0,1,2,5,11,12,21,22,101].map(n => ru.countLabel(n,'family')),
    ['0 семей','1 семья','2 семьи','5 семей','11 семей','12 семей','21 семья','22 семьи','101 семья']);
  assert.equal(ru.countLabel(104, 'person'), '104 человека');
  assert.equal(ru.importErrorText('Line 42 – Missing parent level.'),'Строка 42 – Пропущен родительский уровень.');
});

test('Spanish and Catalan localize numbers, names, queries and errors', () => {
  assert.equal(es.countLabel(0,'person'), '0 personas');
  assert.equal(es.countLabel(1,'sheet'), '1 hoja');
  assert.equal(ca.countLabel(1,'family'), '1 família');
  assert.equal(ca.countLabel(21,'person'), '21 persones');
  assert.equal(ca.countLabel(2,'event'), '2 esdeveniments');
  assert.equal(es.centuryLabel(19), 'Siglo XIX');
  assert.equal(ca.centuryLabel(21), 'Segle XXI');
  assert.equal(es.uiNames(['Pere', 'Isabel']), 'Pere e Isabel');
  assert.equal(ca.uiNames(['Pere', 'Isabel']), 'Pere i Isabel');
  assert.equal(ca.uiBeforeName('Family group of ', 'Àngels'), 'Família d’Àngels');
  assert.equal(ca.uiBeforeName(' of ', 'Helena'), ' d’Helena');
  assert.equal(ca.uiBeforeName(' of ', 'Pere'), ' de Pere');
  assert.equal(es.uiMessage('Results for “{0}”', '$& {1}'), 'Resultados de «$& {1}»');
  assert.equal(es.importErrorText('Line 42 – Missing parent level.'), 'Línea 42 – Falta el nivel superior.');
  assert.equal(ca.importErrorText('Line 42 – Missing parent level.'), 'Línia 42 – Falta el nivell superior.');
});

test('date qualifiers, elision and month names are formatted from the original GEDCOM', () => {
  const dates = ['4 APR 1901','BEF APR 1900','AFT 22 OCT 1900','TO 2 AUG 1918',
    'FROM MAY 1920 TO JUN 1921','BET 1 MAR 1925 AND 3 FEB 1926'];
  const tree = readGedcom(['0 HEAD','0 @person@ INDI',...dates.flatMap(d => ['1 EVEN','2 DATE '+d]),'0 TRLR'].join('\n'));
  for (const [language,expected] of [
    [es,['4 de abril de 1901','antes de abril de 1900','después del 22 de octubre de 1900','hasta el 2 de agosto de 1918',
      'mayo de 1920–junio de 1921','entre 1 de marzo de 1925 y 3 de febrero de 1926']],
    [ca,['4 d’abril de 1901','abans d’abril de 1900','després del 22 d’octubre de 1900','fins al 2 d’agost de 1918',
      'maig de 1920–juny de 1921','entre 1 de març de 1925 i 3 de febrer de 1926']]
  ]) {
    formatGedcomFacts(tree, language.ui);
    assert.deepEqual(tree.archive.events.map(e => e.date), expected);
    assert.deepEqual(tree.archive.events.map(e => e.rawDate), dates);
  }
});

test('dates typed in plain English are read like GEDCOM dates and other text is kept', () => {
  const typed = {'14 May 1839':'14 MAY 1839', '14 july 1839':'14 JUL 1839', 'Sept. 1850':'SEP 1850',
    'May 3, 1844':'3 MAY 1844', 'Abt. 1850':'ABT 1850', 'about June 1850':'ABT JUN 1850', 'ca.1860':'ABT 1860',
    'Bef 1055':'BEF 1055', 'From 1861 to Jan 1865':'FROM 1861 TO JAN 1865',
    'Between 1850 and 1 Mar 1852':'BET 1850 AND 1 MAR 1852',
    'Feb. 29, 2000':'29 FEB 2000', 'Abt. July 1843':'ABT JUL 1843', 'June 2,1850':'2 JUN 1850',
    'From May 1, 1900 to Sept. 30, 1901':'FROM 1 MAY 1900 TO 30 SEP 1901'};
  const kept = ['12.03.1950','10 Feb 1720/21','14 Mai 1839','14 May','1850 or 1851','Unknown',
    '...1850','185.','14 May 1839...','May 1,850','May 3,, 1844','Abt.. 1850',
    'May 99, 1850','0 Jan 1900','31 April 1900','29 Feb 1900','30 February 1850',
    'Between 1850 and 31 Jun 1852','From 29 Feb 1901 to 1902'];
  const dates = [...Object.keys(typed),...kept];
  const tree = readGedcom(['0 HEAD','0 @person@ INDI',...dates.flatMap(d => ['1 EVEN','2 DATE '+d]),'0 TRLR'].join('\n'));
  assert.deepEqual(tree.archive.events.map(e => e.rawDate),[...Object.values(typed),...kept]);
  formatGedcomFacts(tree, es.ui);
  assert.equal(tree.archive.events[0].date,'14 de mayo de 1839');
});

test('date recognition waits for the complete field', () => {
  const tree = readGedcom('0 HEAD\n0 @P@ INDI\n1 BIRT\n2 DATE 14 May 1839\n3 CONC ...\n1 DEAT\n2 DATE 1 Mar\n3 CONC ch 1900\n0 TRLR');
  assert.deepEqual(tree.archive.events.map(e => e.rawDate),['14 May 1839...','1 MAR 1900']);
});

test('localized display facts survive preload serialization without translating source data', () => {
  const ged = `0 HEAD
0 @1@ INDI
1 NAME Birth /Death/
1 NAME Marriage
1 BIRT
2 DATE 3 MAR 1900
2 PLAC Marriage
1 OCCU Occupation
1 GRAD
2 DATE MAY 1920
1 RESI
2 DATE BET 1910 AND 1915
2 PLAC Death
1 FACT A
2 TYPE Occupation
1 EVEN
2 DATE
3 PHRASE before MAY
1 NOTE Birth
1 DEAT
2 DATE BEF 1970
2 CAUS Death
1 ASSO @2@
2 ROLE GODP
1 ASSO @2@
2 RELA Friend
0 @2@ INDI
1 NAME Child
0 @3@ INDI
0 @F@ FAM
1 HUSB @1@
1 WIFE @2@
1 MARR
2 DATE ABT 1930
0 TRLR`;
  const tree = JSON.parse(JSON.stringify(readGedcom(ged)));
  const before = JSON.parse(JSON.stringify(tree));
  formatGedcomFacts(tree, ru.ui);
  assert.equal(tree.people[0].name,'Birth Death');
  assert.equal(tree.people[0].notes[0].text,'Birth');
  assert.deepEqual(tree.people[0].facts, [
    'Другие имена – Marriage', '✳ 3 марта 1900, Marriage', 'Род занятий Occupation', 'Окончание учёбы май 1920',
    'Место жительства между 1910 и 1915, Death', 'Occupation A', 'Событие before MAY',
    '† до 1970', 'Причина смерти – Death', 'Крёстный родитель – Child', 'Friend – Child'
  ]);
  assert.equal(tree.people[2].name,'Имя неизвестно');
  assert.deepEqual(tree.families[0].marriages, ['Брак ≈ 1930']);
  assert.equal(tree.archive.years['person-0'].DEAT,'до 1970');
  assert.equal(tree.archive.events.find(e => e.tag === 'OCCU').type, 'Род занятий');
  formatGedcomFacts(tree, es.ui);
  assert.deepEqual(tree.people[0].facts, [
    'Otros nombres – Marriage', '✳ 3 de marzo de 1900, Marriage', 'Profesión Occupation', 'Graduación mayo de 1920',
    'Residencia entre 1910 y 1915, Death', 'Occupation A', 'Evento before MAY',
    '† antes de 1970', 'Causa de la muerte – Death', 'Padrino o madrina – Child', 'Friend – Child'
  ]);
  assert.equal(tree.people[2].name,'Nombre desconocido');
  assert.deepEqual(tree.families[0].marriages, ['Matrimonio ≈ 1930']);
  formatGedcomFacts(tree, ca.ui);
  assert.deepEqual(tree.people[0].facts, [
    'Altres noms – Marriage', '✳ 3 de març de 1900, Marriage', 'Professió Occupation', 'Graduació maig de 1920',
    'Residència entre 1910 i 1915, Death', 'Occupation A', 'Esdeveniment before MAY',
    '† abans de 1970', 'Causa de la mort – Death', 'Padrí o padrina – Child', 'Friend – Child'
  ]);
  assert.equal(tree.people[2].name,'Nom desconegut');
  assert.deepEqual(tree.families[0].marriages, ['Matrimoni ≈ 1930']);
  assert.equal(tree.people[0].name,'Birth Death');
  assert.equal(tree.people[0].notes[0].text,'Birth');
  formatGedcomFacts(tree);
  assert.deepEqual(tree,before);
  const filtered = readGedcom(ged,{filtered:true});
  const serialized = JSON.stringify(filtered);
  formatGedcomFacts(filtered,ru.ui);
  assert.equal(JSON.stringify(filtered), serialized);
  assert.doesNotMatch(serialized,/Occupation|1970|Child/);
});

test('Greek dates distinguish a month, a day, a range and a preposition', () => {
  const raw = ['MAR 1911','12 MAR 1911','1 MAY 1920','BEF APR 1900','AFT 22 OCT 1900',
    'FROM MAY 1920 TO JUN 1921','BET FEB 1924 AND 3 FEB 1926'];
  const tree = readGedcom(['0 HEAD','0 @a@ INDI',...raw.flatMap(d => ['1 EVEN','2 DATE '+d]),'0 TRLR'].join('\n'));
  formatGedcomFacts(tree, el.ui, 'el');
  assert.deepEqual(tree.archive.events.map(e => e.date), ['Μάρτιος 1911','12 Μαρτίου 1911','1 Μαΐου 1920',
    'πριν από τον Απρίλιο 1900','μετά από 22 Οκτωβρίου 1900','Μάιος 1920–Ιούνιος 1921','μεταξύ Φεβρουαρίου 1924 και 3 Φεβρουαρίου 1926']);
  assert.deepEqual(tree.archive.events.map(e => e.rawDate),raw);
  assert.equal(el.uiNames(['Δίας','Ήρα']), 'Δίας και Ήρα');
  assert.equal(el.centuryLabel(19),'19ος αιώνας');
  assert.equal(el.countLabel(1,'family'),'1 οικογένεια');
  assert.equal(el.countLabel(21,'family'),'21 οικογένειες');
  assert.equal(el.importErrorText('Line 4 – Missing parent level.'),'Γραμμή 4 – Λείπει το αμέσως ανώτερο επίπεδο.');
});
