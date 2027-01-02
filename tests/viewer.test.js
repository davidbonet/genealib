'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {readGedcom} = require('../scripts/gedcom.js');
const root = path.join(__dirname,'..');
const read = file => fs.readFileSync(path.join(root,file),'utf8');
const historical = key => read('examples/'+(key === 'kennedy' ? 'kennedy' : 'royals')+'/'+key+'.ged');
// These parser and layout tests edit specific records in a seven-person tree.
const sample = `0 HEAD
1 GEDC
2 VERS 7.0
1 SOUR Genealib
0 @PINE@ INDI
1 NAME Pine /Cloudsprig/
1 SEX M
1 BIRT
2 DATE 12 MAR 1860
2 PLAC Lantern Island
3 MAP
4 LATI N0
4 LONG E0
1 DEAT
2 DATE 1937
1 OCCU Clockmaker
1 NOTE Pine built a clock that chimed only on rainy days.
1 FAMS @HOUSE_A@
0 @WREN@ INDI
1 NAME Wren /Starpetal/
1 SEX F
1 BIRT
2 DATE ABT 1863
1 DEAT Y
1 FAMS @HOUSE_A@
0 @REED@ INDI
1 NAME Reed /Cloudsprig/
1 SEX M
1 BIRT
2 DATE 1892
2 PLAC Lantern Island
1 DEAT
2 DATE 1970
1 FAMC @HOUSE_A@
1 FAMS @HOUSE_B@
0 @FERN@ INDI
1 NAME Fern /Cloudsprig/
1 SEX F
1 BIRT
2 DATE 1897
1 DEAT Y
1 FAMC @HOUSE_A@
1 FAMS @HOUSE_C@
0 @LARK@ INDI
1 NAME Lark /Dewbell/
1 SEX F
1 BIRT
2 DATE 1895
1 DEAT Y
1 FAMS @HOUSE_B@
0 @KITE@ INDI
1 NAME Kite /Cloudsprig/
1 SEX M
1 BIRT
2 DATE 1928
1 NOTE Kite designed the island’s first floating library.
1 FAMC @HOUSE_B@
0 @MOSS@ INDI
1 NAME Moss /Cloudsprig/
1 SEX F
1 BIRT
2 DATE 1931
1 FAMC @HOUSE_C@
0 @HOUSE_A@ FAM
1 HUSB @PINE@
1 WIFE @WREN@
1 MARR
2 DATE 1888
2 PLAC Lantern Island
1 CHIL @REED@
1 CHIL @FERN@
0 @HOUSE_B@ FAM
1 HUSB @REED@
1 WIFE @LARK@
1 MARR
2 DATE 1923
1 CHIL @KITE@
0 @HOUSE_C@ FAM
1 WIFE @FERN@
1 CHIL @MOSS@
0 TRLR
`;
const tree = readGedcom(sample,{strict:true});
const api = vm.createContext({});
for (const name of ['language_es','language_ca','language_ru','language_el','language','kinship_es_ca','kinship_ru','kinship_el','tree_kinship','compact','wildwood','pedigree','lineage','tree_export','family_sheet','tree_print','tree_search','map_core','map']) {
  vm.runInContext(read('scripts/'+name+'.js'),api);
}
const graph = api.makeKinshipGraph(tree.links);
const families = tree.families.map(f => [f.partners,f.children]);
const [pine,wren,reed,fern,lark,kite,moss] = tree.people.map(p => p.id);

test('the bundled page has no preload or remote dependencies', () => {
  const page = read('index.html');
  assert.match(page, /<script id="preload" type="application\/json">null<\/script>/);
  assert.match(page, /default-src 'none'/);
  assert.doesNotMatch(page, /id="parentage"|Adoptive ancestry only|Biological ancestry only/);
  assert.match(page, /id="compact-layout"[^>]* checked/);
  assert.match(page, /<input type="checkbox" id="show-records" aria-controls="tree" checked> Show record links/);
  assert.match(page, /id="rounded-branches" aria-controls="tree"> Rounded branches/);
  assert.match(page, /id="diagonal-branches" aria-controls="tree"> Diagonal branches/);
  assert.match(page, /<input type="checkbox" id="junction-dots" aria-controls="tree"> Junction dots/);
  assert.match(page, /<input type="checkbox" id="white-background" aria-controls="tree"> White background/);
  assert.match(page, /<input type="checkbox" id="flip-horizontal" aria-controls="tree"> Flip horizontally/);
  const layout = page.match(/<select id="tree-layout"[^>]*>([^]*?)<\/select>/)[1];
  assert.match(layout, /value="standard" selected>Standard</);
  assert.match(layout, /value="pedigree">Pedigree</);
  assert.match(layout, /value="fan"[^>]*disabled>Fan</);
  assert.match(layout, /value="wildwood"[^>]*>Wildwood tree</);
  assert.match(page, /id="align-tips"[^>]*> Align branch tips</);
  assert.match(page, /<label for="tree-width">Tree width<\/label>/);
  assert.match(page, /type="range" id="tree-width" min="60" max="500" step="5" value="100"/);
  const fonts = page.match(/<select id="tree-font"[^>]*>([^]*?)<\/select>/)[1];
  assert.match(fonts, /value="" selected>Default</);
  for (const family of ['Arial', 'Georgia', 'Times New Roman', 'Verdana']) {
    assert.ok(fonts.includes('value="' + family + ', '));
  }
  assert.doesNotMatch(page, /<(?:script|iframe|img|link) [^>]*(?:src|href)="https?:/i);
  const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length,2);
  for (const [,code] of scripts) new vm.Script(code);
});

test('every Kennedy tour stop has live examples and instructions in all five languages', () => {
  const script = read('index.html').match(/<script id="kennedy-tour">([\s\S]*?)<\/script>/)[1];
  const people = readGedcom(historical('kennedy')).people;
  const byName = new Map(people.map(p => [p.name,p.id]));
  const {steps,lessons} = vm.runInNewContext(script + '\n({steps:kennedySteps(byName),lessons:kennedyLessons})',{byName});
  const keys = Array.from(steps,s => s.key);
  assert.equal(keys.length,new Set(keys).size);
  assert.equal(lessons.en.wildwood[1],'Birth years help position each person when dates are available.');
  for (const lang of ['en','es','ca','el','ru']) {
    assert.deepEqual(Object.keys(lessons[lang]),keys);
    assert.equal(lessons[lang].wildwood[0],'Wildwood');
    for (const key of keys) {
      const copy = lessons[lang][key];
      assert.equal(copy.length,3);
      assert.ok(copy.every(text => text.trim()),lang+' '+key);
    }
  }
});

test('comparison starts with all shared paths and still offers the closest ancestors', () => {
  const scope = read('index.html').match(/<select id="compare-scope"[^>]*>([\s\S]*?)<\/select>/)[1];
  assert.match(scope,/^\s*<option value="all-paths" selected>/);
  assert.match(scope,/<option value="nearest">/);
});

test('the offline Bellmere demo is text-only and its three generations are searchable in each language', () => {
  const ged = read('examples/demo.ged');
  const embedded = read('index.html').match(/<script id="sample" type="application\/json">(.*?)<\/script>/);
  assert.equal(JSON.parse(embedded[1]),ged);
  assert.doesNotMatch(ged,/^\d+ (?:@\S+@ )?(?:OBJE|FILE|BLOB)\b/im);
  const demo = readGedcom(ged,{strict:true});
  assert.equal(demo.people.length,8);
  assert.equal(demo.families.length,3);
  const find = name => demo.people.find(p => p.name === name);
  const leo = find('Leo Bellmere'), ruth = find('Ruth Mercer');
  const comparison = api.compareKinship(leo.id,ruth.id,api.treeKinshipGraph(demo),ruth.sex);
  assert.equal(comparison.labels[0].term,'paternal first cousin');
  assert.ok(leo.notes.some(n => n.refs.some(ref => ref.includes('births, 1936 (fictional)'))));
  assert.ok(demo.families.some(f => f.notes.some(n => n.refs.some(ref => ref.includes('marriages, 1906 (fictional)')))));
  const notes = [...demo.people,...demo.families].map(record => {
    assert.ok(record.notes.length);
    return record.notes[0];
  });
  const keywords = {en:'military',es:'militar',ca:'militar',ru:'армии',el:'στρατό'};
  for (const [language,query] of Object.entries({en:'blue ledger',es:'libro de cuentas azul',ca:'llibre de comptes blau',ru:'счетов',el:'μπλε κατάστιχο'})) {
    const localized = readGedcom(ged,{language});
    const keyword = keywords[language];
    const jobs = localized.people.filter(p => p.facts.some(f => f.toLowerCase().includes(keyword)));
    const stories = localized.people.filter(p => p.notes.some(n => n.text.includes(keyword)));
    assert.deepEqual(jobs.map(p => p.id), [leo.id]);
    assert.deepEqual(stories.map(p => p.id), [ruth.id]);
    const hits = localized.people.filter(p => p.notes.some(n => n.text.includes(query)));
    assert.deepEqual(hits.map(p => p.id),[find('Arthur Bellmere'),find('Edith Harrow'),leo,ruth].map(p => p.id));
    if (language !== 'en') {
      [...localized.people,...localized.families].forEach((record,i) => assert.notEqual(record.notes[0].text,notes[i].text));
    }
  }
});

test('public demo buttons use the same titles in the viewer', () => {
  const page = read('scripts/viewer.html.in');
  for (const [key,title] of [['britain','British monarchy'],['spain','Spanish monarchy'],
    ['romanov','Romanov dynasty'],['kennedy','Kennedy family'],['mythology','Greek Mythology']]) {
    const button = page.split('id="demo-'+key+'">')[1].split('</button>')[0];
    assert.equal(button.replace(/<[^>]*>/g,'').trim(),title);
    assert.ok(read('scripts/open.js').includes("source:'"+key+"', label:'"+title+"'"));
  }
});

test('public demos use the shared importer, local portraits and traceable sources', () => {
  const page = read('index.html');
  const credits = read('examples/royals/CREDITS.md');
  function asset(id) {
    const tag = '<script id="' + id + '" type="application/json">';
    const start = page.indexOf(tag) + tag.length;
    return JSON.parse(page.slice(start, page.indexOf('</script>', start)));
  }
  const portraits = asset('portraits');
  const referenced = new Set();
  for (const [path, encoded] of Object.entries(portraits)) {
    assert.match(path, /^(?:portraits|documents)\/\d+\.webp$/);
    const image = Buffer.from(encoded,'base64');
    assert.equal(image.toString('ascii',0,4),'RIFF');
    assert.equal(image.toString('ascii',8,12),'WEBP');
  }
  const covers = Array.from(page.matchAll(/data-cover="(\d+)"/g), match => 'portraits/'+match[1]+'.webp');
  assert.equal(covers.length,15);
  for (const path of covers) assert.ok(portraits[path]);
  const unpictured = {
    britain:[
        'Peter of Cantabria','Fruela of Cantabria','Constance of Castile, Queen of France',
        'Urraca of Castile, Queen of Portugal','Manuel of Castile','Violant of Aragon',
        'Ferdinand de la Cerda, Infante of Castile','Beatrice of Castile, wife of Afonso IV',
        'Fadrique Alfonso, Lord of Haro','Sancho Alfonso, 1st Count of Alburquerque',
        'Eleanor of Aragon, Queen of Castile','Eleanor of Aragon, Queen of Portugal',
        'Sancho Garcés, son of García Íñiguez','Oneca Fortúnez','Aznar Sánchez de Larraún','Galindo Aznárez I',
        'Aznar Galíndez II','Galindo Aznárez II','Andregoto Galíndez','Jimena Fernández','Muniadona of Castile',
        'Sunifred, Count of Barcelona','Dulce of Aragon','Violant of Hungary','Elizabeth of Aragon',
        'Frederick III of Sicily',"Teresa d'Entença",'Charles I of Naples','Margaret of Provence',
        'Blanche of France, Infanta of Castile','Beatrice of Burgundy, Lady of Bourbon','Louis I, Duke of Bourbon',
        'Mary of Avesnes','Peter I, Duke of Bourbon','Maud of Savoy','Sancho I of Portugal','Edward I of Portugal',
        'Isabella of Portugal, Duchess of Burgundy','Isabella of Barcelos','Beatrice of Portugal, Duchess of Viseu',
        'Gonzalo Fernández of Burgos','Beatrice of Provence','Charles of Valois','Afonso II of Portugal',
        'Afonso III of Portugal','Mayor Guillén de Guzmán','Beatrice of Castile, wife of Afonso III',
        'Denis I of Portugal','Afonso IV of Portugal','Peter I of Portugal','Teresa Lourenço','Inês de Castro',
        'Beatrice, Countess of Alburquerque','Alfonso Enríquez','Juana de Mendoza y Ayala',
        'Fadrique Enríquez de Mendoza','Marina Fernández de Córdoba y Ayala','Eleanor of Anjou, Queen of Sicily',
        'Peter II of Sicily','Elizabeth of Carinthia, Queen of Sicily','Beatrice of Savoy, Lady of Villena',
        'Don Juan Manuel','Fernando de la Cerda, Lord of Lara','Juana Núñez de Lara','Blanca de La Cerda y Lara',
        'Inês Pires','Afonso I, Duke of Braganza','Beatriz Pereira de Alvim','Ferdinand of Portugal, Duke of Viseu',
        'Eleanor of Portugal, Holy Roman Empress','Frederick III, Holy Roman Emperor','Philip the Bold',
        'Margaret III, Countess of Flanders','John the Fearless','Margaret of Bavaria','Philip the Good',
        'Agnes of Burgundy','Charles the Bold','Charles I of Bourbon','Isabella of Bourbon, Countess of Charolais',
        'John II of France','Bonne de Luxembourg','Charles V of France','John, Duke of Berry','Joanna of Bourbon',
        'Charles VI of France','Louis I, Duke of Orléans','Isabeau of Bavaria','Margaret, Countess of Anjou',
        'Philip VI of France','Joan of Valois, Countess of Hainaut','Joan of Burgundy','Charles II of Naples',
        'Mary of Hungary, Queen of Naples','William I, Count of Hainaut','Ernest, Duke of Austria',
        'Cymburgis of Masovia','Leopold III, Duke of Austria','Viridis Visconti','Siemowit IV, Duke of Masovia',
        'Alexandra of Lithuania','John I, Duke of Bourbon','Marie of Berry, Duchess of Auvergne',
        'Louis II, Duke of Bourbon','Anne of Auvergne','Joan of Armagnac','Isabella of Valois, Duchess of Bourbon',
        'Nuno Álvares Pereira','Leonor de Alvim','Diego Fernández de Córdoba, first Lord of Baena',
        'Inés de Ayala y Toledo','Richard Woodville, 1st Earl Rivers','Jacquetta of Luxembourg','Richard Wydeville',
        'Joan Bedlisgate','Peter I, Count of Saint-Pol','Margaret of Baux','Maredudd ap Tudur','Margaret Fychan',
        'John Beauchamp of Bletso','Edith Stourton','Mahaut of Châtillon','John of Avesnes, Count of Hainaut',
        'Philippa of Luxembourg','Fulk V, Count of Anjou','Ermengarde, Countess of Maine',
        'William X, Duke of Aquitaine','Aenor de Châtellerault','Edmund of Woodstock, 1st Earl of Kent',
        'Margaret Wake','Elizabeth of Rhuddlan','Humphrey de Bohun, 4th Earl of Hereford',
        'William de Bohun, 1st Earl of Northampton','Elizabeth de Badlesmere, Countess of Northampton',
        'Humphrey de Bohun, 7th Earl of Hereford','Edmund Mortimer of Wigmore','Roger Mortimer, 2nd Earl of March',
        'Philippa de Montagu','Maud Chaworth','Maud of Lancaster, Countess of Ulster','Eleanor of Lancaster',
        'Isabel of Beaumont','William Donn de Burgh','Richard FitzAlan, Earl of Arundel',
        'Alice FitzAlan, Countess of Kent','Joan FitzAlan, Countess of Hereford','Thomas Holland, 1st Earl of Kent',
        'Thomas Holland, 2nd Earl of Kent','Eleanor Holland, Countess of Salisbury',
        'Thomas Montagu, 4th Earl of Salisbury','Alice Montagu, Countess of Salisbury',
        'Richard Neville, 5th Earl of Salisbury','Richard Neville, Earl of Warwick','Alice Neville',
        'Anne Beauchamp, 16th Countess of Warwick','Richard de Beauchamp, 13th Earl of Warwick',
        'Isabel le Despenser, Countess of Warwick','Edward of Middleham, Prince of Wales',
        'Mary Tudor, Queen of France','Louis XII of France','Charles Brandon, 1st Duke of Suffolk',
        'Frances Brandon, Duchess of Suffolk','Henry Brandon, 1st Earl of Lincoln','Eleanor Brandon',
        'Henry Grey, 1st Duke of Suffolk','Lady Jane Grey','Katherine Grey','Mary Grey','Lord Guildford Dudley',
        'Thomas Howard, 2nd Duke of Norfolk','Elizabeth Tilney','Elizabeth Howard, Countess of Wiltshire',
        'Lord Edmund Howard','Thomas Boleyn, 1st Earl of Wiltshire','Joyce Culpeper','John Seymour',
        'Margery Wentworth','Thomas Seymour, 1st Baron Seymour of Sudeley','Mary Seymour',
        'John III, Duke of Cleves','Maria of Jülich-Berg','Sir Thomas Parr','Maud Green, Lady Parr',
        'William Parr of Kendal','Elizabeth FitzHugh','Henry FitzHugh, 5th Baron FitzHugh',
        'Joan Beaufort, Queen of Scots','James I of Scotland','James II of Scotland','Mary of Guelders',
        'James III of Scotland','Christian I of Denmark','Dorothea of Brandenburg',
        'Margaret of Denmark, Queen of Scotland','Frederick I of Denmark','Archibald Douglas, 6th Earl of Angus',
        'Margaret Douglas','Matthew Stewart, 4th Earl of Lennox','John Stewart, 3rd Earl of Lennox',
        'Elizabeth Stewart','John Stewart, 1st Earl of Atholl','Eleanor Sinclair','James Stewart of Lorn',
        'John IV of Portugal','Luisa de Guzmán','Anna of Brandenburg','Christian III of Denmark',
        'Dorothea of Saxe-Lauenburg','Frederick II of Denmark','Sophie of Mecklenburg-Güstrow',
        'Christian IV of Denmark','Anne Catherine of Brandenburg','Frederick III of Denmark','Frederick Tilney',
        'Elizabeth Cheney, Lady Say','John Say','Anne Say','Henry Wentworth',
        'Valentina Visconti, Duchess of Orléans','Charles I, Duke of Orléans','Maria of Cleves','Louis I of Anjou',
        'Marie of Blois, Duchess of Anjou','Louis II of Naples','John I of Aragon','Violant of Bar',
        'Yolande of Aragon, Duchess of Anjou','René of Anjou','Isabella, Duchess of Lorraine',
        'Frederick Henry of Orange-Nassau','Amalia of Solms-Braunfels','Sophie Amalie of Brunswick-Lüneburg',
        'Christian V of Denmark','Princess Mary of Great Britain','Louise of Great Britain',
        'Frederick II, Landgrave of Hesse-Kassel','Prince Charles of Hesse-Kassel',
        'Prince Frederick of Hesse-Kassel','Frederick V of Denmark','Princess Louise of Denmark',
        'Juliana Maria of Brunswick-Wolfenbüttel','Frederick, Hereditary Prince of Denmark',
        'Princess Louise Caroline of Hesse-Kassel','Caroline of Nassau-Usingen','Prince William of Hesse-Kassel',
        'Princess Augusta of Hesse-Kassel','Duchess Sophia Frederica of Mecklenburg-Schwerin',
        'Princess Louise Charlotte of Denmark','Friedrich Wilhelm, Duke of Glücksburg',
        'Francis, Duke of Saxe-Coburg-Saalfeld','Countess Augusta Reuss of Ebersdorf',
        'Ernest I, Duke of Saxe-Coburg and Gotha','Princess Louise of Saxe-Gotha-Altenburg',
        'Louis IX of Hesse-Darmstadt','Countess Palatine Caroline of Zweibrücken',
        'Frederika Louisa of Hesse-Darmstadt','Landgravine Amalie of Hesse-Darmstadt',
        'Louis I, Grand Duke of Hesse','Prince Karl Ludwig, Hereditary Prince of Baden',
        'Princess Wilhelmine of Baden','Prince Georg Wilhelm of Hesse-Darmstadt',
        'Maria Louise Albertine of Leiningen','Landgravine Friederike of Hesse-Darmstadt',
        'Princess Louise of Hesse-Darmstadt','Louis II, Grand Duke of Hesse','Prince Charles of Hesse and by Rhine',
        'Frederick William II of Prussia','Frederick William III of Prussia','Prince William of Prussia',
        'Duke Charles Louis Frederick of Mecklenburg','Princess Elizabeth Albertine of Saxe-Hildburghausen',
        'Karl II, Grand Duke of Mecklenburg-Strelitz','Louise of Mecklenburg-Strelitz','Wilhelm I, German Emperor',
        'Princess Maria Anna of Hesse-Homburg','Princess Elisabeth of Prussia',
        'Carl Friedrich I, Grand Duke of Saxe-Weimar-Eisenach','Augusta of Saxe-Weimar-Eisenach',
        'Charlotte Amalie of Hesse-Kassel','Frederick IV of Denmark','Louise of Mecklenburg-Güstrow',
        'Christian VI of Denmark','Sophia Magdalene of Brandenburg-Kulmbach','Sophia Dorothea of Hanover',
        'Frederick William I of Prussia','Prince Augustus William of Prussia',
        'Princess Philippine Charlotte of Prussia','Louise Amalie of Brunswick-Wolfenbüttel',
        'Ferdinand Albert II, Duke of Brunswick-Wolfenbüttel','Princess Antoinette of Brunswick-Wolfenbüttel',
        'Charles I, Duke of Brunswick-Wolfenbüttel','Charles William Ferdinand, Duke of Brunswick-Wolfenbüttel',
        'Louis VIII, Landgrave of Hesse-Darmstadt','Charlotte of Hanau-Lichtenberg',
        'Frederick II Eugene, Duke of Württemberg','Margravine Friederike of Brandenburg-Schwedt',
        'Duke Ludwig of Württemberg','Henriette of Nassau-Weilburg, Duchess of Württemberg',
        'Duke Alexander of Württemberg','Duchess Amelia of Württemberg','Joseph, Duke of Saxe-Altenburg',
        'George, Duke of Brunswick-Lüneburg','Anne Eleonore of Hesse-Darmstadt',
        'George William of Brunswick-Lüneburg-Celle','Éléonore Desmier d’Olbreuse',
        'Princess Augusta of Great Britain','Prince Adolphus, Duke of Cambridge',
        'Princess Mary Adelaide of Cambridge','Francis, Duke of Teck','Countess Claudine Rhédey',
        'Constantine I of Scotland','Prince Albert Victor',
        'Cecily Neville, Duchess of York','Antony Armstrong-Jones','Joan of Dammartin','Beatrice of Savoy',
        'Bertrada of Prüm','Charibert of Laon','Imma of Alemannia','Nebi of Alemannia','Alpín',
        'Elizabeth de Burgh, Countess of Ulster','Katherine Swynford','Philippa of Clarence',
        'Edmund Mortimer, 3rd Earl of March','Roger Mortimer, 4th Earl of March','Anne Mortimer',
        'Owen Tudor','Margaret Beauchamp of Bletso','Isabella of Castile, Duchess of York',
        'Itta of Nivelles','Rotrude','Adela of Vermandois','Herleva of Falaise','Ealhswith',
        'Ælfgifu of Shaftesbury','Ealdgyth','Agatha','Gytha Thorkelsdóttir','Bethóc of Scotland',
        'Crínán of Dunkeld','Sancha of Castile, Queen of Navarre','Henry, 3rd Earl of Lancaster',
        'Margaret of England','Edmund Crouchback','Alexander III of Scotland','Henry of Grosmont, Duke of Lancaster'
      ],
    spain:[
        'Federico Guillermo de Nassau-Weilburg','Luisa Isabel de Kirchberg',
        'Luis de Wurtemberg','Enriqueta de Nassau-Weilburg, duquesa de Wurtemberg',
        'Luis I de Borbón','Constantino I de Escocia','Juan Manuel de Portugal','Margarita de Provenza',
        'Beatriz de Borgoña, señora de Borbón','Juan I de La Marche','Catalina de Vendôme','Luis I de Vendôme',
        'Juana III de Navarra','Gastón IV de Foix','Pilar de Borbón','Margarita de Borbón','Elena de Borbón',
        'Cristina de Borbón','Leonor, princesa de Asturias','Sofía de Borbón','Jaime de Marichalar','Iñaki Urdangarin',
        'Felipe Juan Froilán de Marichalar y Borbón','Victoria Federica de Marichalar y Borbón',
        'Juana de Dammartin','Beatriz de Saboya','Carlos III de Navarra',
        'Bertrada de Prüm','Cariberto de Laon','Imma de Alamania','Nebi de Alamania','Alpín',
        'Gonzalo Fernández de Burgos','Sancho Garcés, hijo de García Íñiguez',
        ...['Juan Valentín','Pablo Nicolás','Miguel','Irene'].map(name => name+' Urdangarin y Borbón'),
        'Pedro de Cantabria','Fruela de Cantabria','Munia de Álava',
        'Violante de Aragón','Leonor de Aragón, reina de Castilla','Oneca Fortúnez',
        'Aznar Sánchez de Larraún','Galindo I Aznárez de Aragón','Aznar II Galíndez',
        'Galindo II Aznárez de Aragón','Andregoto Galíndez','Jimena Fernández',
        'Muniadona Sánchez de Castilla','Sunifredo I de Barcelona','Violante de Hungría',
        'Teresa de Entenza','Juan VIII de Vendôme','Leonor I de Navarra',
        'Gastón de Foix, príncipe de Viana','Ita de Nivelles','Rotruda',
        'Adela de Vermandois','Arlette de Falaise','Ealhswith',
        'Ælfgifu de Shaftesbury','Ealdgyth','Ágata',
        'Bethóc de Escocia','Crínán de Dunkeld','Sancha de Castilla, reina de Navarra','Isabel Pérez de Castilla',
        'Constanza de Castilla, reina de Francia','Leonor de Castilla, reina de Navarra',
        'Isabel de Burgh, condesa del Úlster','Catalina de Roet-Swynford','Philippa de Clarence',
        'Edmund Mortimer, III conde de March','Roger Mortimer, IV conde de March','Ana Mortimer','Owen Tudor',
        'Margarita Beauchamp de Bletso','Cecilia Neville, duquesa de York','Edmundo de Lancaster, el Jorobado',
        'Enrique, tercer conde de Lancaster','Enrique de Grosmont, duque de Lancaster','Mafalda de Saboya',
        'Sancho I de Portugal','Dulce de Barcelona','Alfonso II de Portugal',
        'Urraca de Castilla, reina de Portugal','Alfonso III de Portugal','Mayor Guillén de Guzmán',
        'Beatriz de Castilla, esposa de Alfonso III','Dionisio I de Portugal',
        'Federico de Aragón, rey de Sicilia','Santa Isabel de Portugal','Alfonso IV de Portugal',
        'Beatriz de Castilla, esposa de Alfonso IV','Pedro I de Portugal','Teresa Lourenço','Inés de Castro',
        'Beatriz de Portugal, condesa de Alburquerque','Fadrique Alfonso de Castilla',
        'Sancho de Castilla, conde de Alburquerque','Alfonso Enríquez de Castilla','Juana de Mendoza y Ayala',
        'Fadrique Enríquez de Mendoza','Marina Fernández de Córdoba y Ayala','Leonor de Anjou',
        'Pedro II de Sicilia','Isabel de Carintia','Manuel de Castilla','Beatriz de Saboya, señora de Villena',
        'Don Juan Manuel','Fernando de la Cerda, infante de Castilla','Blanca de Francia',
        'Fernando de la Cerda, señor de Lara','Juana Núñez de Lara, la Palomilla','Blanca Núñez de Lara',
        'Inés Pires','Alfonso I de Braganza','Beatriz Pereira de Alvim','Isabel de Barcelos',
        'Duarte I de Portugal','Pedro de Portugal, duque de Coímbra','Isabel de Portugal, duquesa de Borgoña',
        'Beatriz de Portugal, duquesa de Viseu','Leonor de Aragón, reina de Portugal',
        'María de Aragón, reina de Castilla','Alfonso V de Portugal','Fernando de Portugal, duque de Viseu',
        'Leonor de Portugal, emperatriz','Juana de Portugal','Isabel de Urgel, duquesa de Coímbra',
        'Isabel de Coímbra','Juan II de Portugal','Leonor de Viseu','Alfonso, príncipe de Portugal',
        'Miguel de la Paz','Beatriz de Portugal, duquesa de Saboya','Luis de Portugal',
        'Fernando de Portugal, duque de Guarda','Alfonso de Portugal, cardenal',
        'María de Portugal, hija de Manuel I','Enrique I de Portugal',
        'Eduardo de Portugal, IV duque de Guimarães','María de Portugal, duquesa de Viseu',
        'Enrique IV de Castilla','Alfonso de Castilla, príncipe de Asturias','Blanca II de Navarra',
        'Federico III de Habsburgo','Cunegunda de Habsburgo','Felipe II de Borgoña','Margarita III de Flandes',
        'Juan I de Borgoña','Margarita de Baviera-Straubing','Felipe III de Borgoña','Inés de Borgoña',
        'Carlos el Temerario','Carlos I de Borbón','Isabel de Borbón, condesa de Charolais',
        'Juan II de Francia','Bona de Luxemburgo','Carlos V de Francia','Juana de Borbón',
        'Carlos VI de Francia','Luis I de Orleans, hijo de Carlos V de Francia','Isabel de Baviera-Ingolstadt',
        'Valentina Visconti','Juan de Orleans','Margarita de Rohan','Carlos de Orleans, conde de Angulema',
        'Luisa de Saboya','Francisco I de Francia','Claudia de Francia','Enrique II de Francia',
        'Margarita de Francia, duquesa de Saboya','Catalina de Médici','Carlos de Saboya, esposo de Beatriz',
        'Manuel Filiberto de Saboya','Víctor Amadeo I de Saboya','Catalina de Foix','Gastón II de Foix-Candale',
        'Ana de Foix-Candale','Casimiro IV Jagellón','Isabel de Habsburgo, reina de Polonia',
        'Vladislao II de Bohemia y Hungría','Luis II de Hungría','Ana de Austria, duquesa de Baviera',
        'Carlos II de Austria-Estiria','Juana de Austria, gran duquesa de Toscana','Francisco I de Médici',
        'Alberto IV de Baviera','Guillermo IV de Baviera','María Jacoba de Baden-Sponheim',
        'Alberto V de Baviera','Guillermo V de Baviera','María Ana de Baviera, archiduquesa de Austria',
        'Fernando II de Habsburgo','Cristián II de Dinamarca','Cristina de Dinamarca','Francisco I de Lorena',
        'Renata de Lorena','Maximiliano I de Baviera','María Ana de Baviera, esposa de Fernando II',
        'Magdalena de Baviera','María Ana de Austria, electora de Baviera','Fernando María Elector de Baviera',
        'Cristina de Francia','Enriqueta Adelaida de Saboya','Wolfgang Guillermo del Palatinado-Neoburgo',
        'Felipe Guillermo de Neoburgo','Isabel Amalia de Hesse-Darmstadt',
        'Leonor Magdalena de Palatinado-Neoburgo','María Sofía de Palatinado-Neoburgo',
        'Dorotea Sofía de Neoburgo','María Ana de Austria, reina de Portugal',
        'Carlos VI del Sacro Imperio Romano Germánico','Isabel Cristina de Brunswick-Wolfenbüttel',
        'María Teresa de Austria, emperatriz','Francisco I del Sacro Imperio Romano Germánico',
        'Juan IV de Portugal','Luisa María Francisca de Guzmán y Sandoval','Pedro II de Portugal',
        'Juan V de Portugal','Eduardo II Farnesio','Carlos de Valois','Margarita de Anjou, condesa de Valois',
        'Felipe VI de Francia','Juana de Borgoña','Carlos II de Nápoles','María de Hungría, reina de Nápoles',
        'Sibila de Fortiá','Isabel de Aragón y de Fortiá','Jaime II de Urgel','Isabel de Braganza',
        'Catalina de Portugal','Juan I de Braganza','Teodosio II de Braganza','Ana de Velasco y Girón',
        'Fernando I de Braganza','Isabel de Viseu','Fernando II de Braganza','Jaime I de Braganza',
        'Teodosio I de Braganza','Isabel de Lemos','José I de Habsburgo',
        'Guillermina Amalia de Brunswick-Luneburgo','María Josefa de Austria','Augusto III de Polonia',
        'Federico Cristian de Sajonia','María Antonia Walpurgis de Baviera','Maximiliano de Sajonia',
        'Carolina de Borbón-Parma','Fernando I de Parma','María Amalia de Austria, duquesa de Parma',
        'Ana María de Orleans','Isabel Carlota del Palatinado','Felipe II de Orleans',
        'Isabel Carlota de Borbón-Orleans','Madame de Montespan','Francisca María de Borbón',
        'Leopoldo I de Lorena','Carlos Manuel II de Saboya','María Juana Bautista de Saboya-Nemours',
        'Víctor Amadeo II de Saboya','María Adelaida de Saboya','Luis de Francia, duque de Borgoña',
        'Luis XV de Francia','María Leszczynska','Carlos de Austria-Teschen','José Antonio de Austria',
        'Enriqueta de Nassau-Weilburg','Carlos Fernando de Austria','María Dorotea de Wurtemberg',
        'Isabel Francisca de Austria','María Amalia de Borbón-Dos Sicilias','Luis Felipe I de Francia',
        'Juana de Castro','Dionisio de Braganza, conde de Lemos','Beatriz de Castro, condesa de Lemos',
        'Juana de Valois, condesa de Henao','Guillermo I de Henao','Carlos I de Nápoles','Beatriz de Provenza',
        'Leonor Gonzaga-Nevers','Leonor María Josefa de Habsburgo','Carlos V de Lorena',
        'Maximiliano II Emanuel de Baviera','María Antonia de Austria','José Fernando de Baviera',
        'Teresa Cunegunda Sobieska','Carlos VII del Sacro Imperio Romano','María Amalia de Austria, emperatriz',
        'Luis de Orleans, hijo del regente','Augusta de Baden-Baden','Luis Felipe I de Orleans',
        'Luisa Enriqueta de Borbón-Conti','Luis Felipe II de Orleans','María Adelaida de Borbón',
        'Luis Alejandro de Borbón','María Victoria de Noailles','Luis Juan María de Borbón',
        'Carlota Aglaé de Orleans','Francisco III de Este','María Teresa de Este','Ernesto I de Austria',
        'Cimburgia de Masovia','Leopoldo III de Austria','Viridis Visconti','Siemowit IV de Masovia',
        'Alejandra de Lituania','Juan I de Borbón','María de Berry','Luis II de Borbón','Ana de Auvernia',
        'Juan I de Berry','Juana de Armagnac','Pedro I de Borbón','Isabel de Valois, duquesa de Borbón',
        'Nuno Álvares Pereira','Leonor de Alvim','Diego Fernández de Córdoba','Inés de Ayala y Toledo',
        'Ricardo Woodville','Jacquetta de Luxemburgo','Richard Wydeville','Joan Bedlisgate',
        'Pedro de Luxemburgo, conde de Saint-Pol','Margarita de Baux','Maredudd ap Tudur','Margaret Fychan',
        'John Beauchamp de Bletso','Edith Stourton','María de Avesnes','Mahaut de Châtillon-Saint Pol',
        'Juan de Avesnes, conde de Henao','Felipa de Luxemburgo'
      ],
    romanov:[
        'Мария Великобританская','Луиза Великобританская','Фридрих II Гессен-Кассельский','Карл Гессен-Кассельский',
        'Фридрих Гессен-Кассельский','Фредерик V','Луиза Датская','Юлиана Мария Брауншвейг-Вольфенбюттельская',
        'Фредерик','Луиза Каролина Гессен-Кассельская','Каролина Нассау-Узингенская','Вильгельм Гессен-Кассельский',
        'Августа Гессен-Кассельская','София Фридерика Мекленбургская','Луиза Шарлотта Датская',
        'Фридрих Вильгельм Шлезвиг-Гольштейн-Зондербург-Глюксбургский',
        'Франц Фридрих Антон Саксен-Кобург-Заальфельдский','Августа Каролина София Рейсс-Эберсдорфская',
        'Эрнст I Саксен-Кобург-Готский','Луиза Саксен-Гота-Альтенбургская','Людвиг IX Гессен-Дармштадтский',
        'Генриетта Каролина Пфальц-Биркенфельдская','Фридерика Луиза Гессен-Дармштадтская',
        'Амалия Гессен-Дармштадтская','Людвиг I Гессенский','Карл Людвиг Баденский','Вильгельмина Баденская',
        'Георг Вильгельм Гессен-Дармштадтский','Мария Луиза Альбертина Лейнинген-Дагсбург-Фалькенбургская',
        'Фридерика Гессен-Дармштадтская','Луиза Гессен-Дармштадтская','Людвиг II Гессен-Дармштадтский',
        'Карл Гессенский','Фридрих Вильгельм II','Фридрих Вильгельм III','Вильгельм Прусский',
        'Карл Мекленбург-Стрелицкий','Елизавета Альбертина Саксен-Гильдбурггаузенская',
        'Карл II Мекленбург-Стрелицкий','Луиза Прусская','Вильгельм I','Мария Анна Амалия Гессен-Гомбургская',
        'Елизавета Прусская','Карл Фридрих Саксен-Веймар-Эйзенахский','Августа Саксен-Веймар-Эйзенахская',
        'Фредерик III','София Амалия Брауншвейг-Люнебургская','Кристиан V','Шарлотта Амалия Гессен-Кассельская',
        'Фредерик IV','Луиза Мекленбургская','Кристиан VI','София Магдалена Бранденбург-Кульмбахская',
        'София Доротея Ганноверская','Фридрих Вильгельм I Прусский','Август Вильгельм Прусский',
        'Филиппина Шарлотта Прусская','Луиза Амалия Брауншвейг-Вольфенбюттельская',
        'Фердинанд Альбрехт II Брауншвейг-Вольфенбюттельский','Антуанетта Амалия Брауншвейг-Вольфенбюттельская',
        'Карл I Брауншвейг-Вольфенбюттельский','Карл Вильгельм Фердинанд Брауншвейгский',
        'Людвиг VIII Гессен-Дармштадтский','Шарлотта Кристина Ганау-Лихтенбергская',
        'Фридрих II Евгений Вюртембергский','Фридерика Доротея София Бранденбург-Шведтская','Людвиг Вюртембергский',
        'Генриетта Нассау-Вейльбургская','Александр Вюртембергский','Амалия Вюртембергская',
        'Иосиф Саксен-Альтенбургский','Георг Брауншвейг-Люнебургский','Анна Элеонора Гессен-Дармштадтская',
        'Георг Вильгельм Брауншвейг-Люнебургский','Элеонора Десмье де Ольбрёз','Августа Великобританская',
        'Адольф Фредерик','Мария Аделаида Кембриджская','Франц Текский','Клаудия Редеи','Георгий Александрович','Мария Николаевна','Георгий Константинович Романов',
      'Пётр Николаевич','Андрей Кобыла','Фёдор Андреевич Кошка','Иван Фёдорович Кошкин','Захарий Иванович Кошкин',
      'Юрий Захарьевич Кошкин','Роман Юрьевич Захарьин-Кошкин','Никита Романович Захарьин-Юрьев','Александр Александрович',
      'Ирина Феликсовна Юсупова','Александр Владимирович','Мария Владимировна Романова',
      'Франц Вильгельм Прусский','Георгий Михайлович Романов',
      'Михаил Фёдорович Романов, сын Фёдора Александровича','Елизавета Сассо-Руффо',
      'Ксения Андреевна Романова','Михаил Андреевич Романов','Андрей Андреевич Романов',
      'София Петровна Романова','Прасковья Дмитриевна Шереметева','Николай Романович Романов',
      'Димитрий Романович Романов','Наталия Константиновна Романова','Всеволод Иоаннович Романов',
      'Екатерина Иоанновна Романова']
  };
  for (const [key,people,groups,living] of [['britain',759,419,'Charles III'],['spain',745,410,'Felipe VI'],['romanov',292,118,'Карл III']]) {
    const raw = asset(key);
    assert.equal(raw,read('examples/royals/'+key+'.ged'));
    const royal = readGedcom(raw,{strict:true});
    assert.equal(royal.people.length,people);
    assert.equal(royal.families.length,groups);
    assert.ok(royal.archive.events.some(e => e.coord));
    assert.ok(royal.people.some(person => person.notes.length));
    assert.deepEqual(royal.people.filter(p => !p.media.length).map(p => p.name).sort(),(unpictured[key] || []).sort());
    const sharedPhotos = new Map();
    for (const record of [...royal.people,...royal.families]) {
      const media = [...record.media,...record.notes.flatMap(note => note.media)];
      for (const {path,refs,crop,title} of media) {
        assert.ok(portraits[path],title);
        referenced.add(path);
        if (path.startsWith('documents/')) {
          const preview = path.replace('documents/', 'portraits/');
          referenced.add(preview);
          const scan = Buffer.from(portraits[path],'base64');
          const thumb = Buffer.from(portraits[preview],'base64');
          assert.equal(scan.toString('ascii',12,16),'VP8 ');
          assert.ok(scan.readUInt16LE(26) >= 800 && scan.readUInt16LE(28) >= 800);
          assert.ok(thumb.readUInt16LE(26) <= 132 && thumb.readUInt16LE(28) <= 164);
          assert.match(refs[0],/WebP document$/);
        }
        const id = path.match(/(\d+)\.webp$/)[1];
        if (crop) {
          if (!sharedPhotos.has(id)) sharedPhotos.set(id,[]);
          sharedPhotos.get(id).push(record.name);
          const bytes = Buffer.from(portraits[path],'base64');
          assert.equal(bytes.toString('ascii',12,16),'VP8 ');
          const [left,top,width,height] = crop;
          assert.ok(left >= 0 && top >= 0 && width > 0 && height > 0);
          assert.ok(left + width <= bytes.readUInt16LE(26) && top + height <= bytes.readUInt16LE(28));
        }
        assert.ok(refs[0].includes('https://commons.wikimedia.org/?curid='+id));
        assert.ok(credits.includes(']('+path+')'),title);
        assert.match(refs[0],/ \/ Public domain(?: \(CC0\) \/ https:\/\/creativecommons\.org\/publicdomain\/zero\/1\.0\/)? \/ (?:Cropped )?WebP (?:thumbnail|document)$/);
      }
    }
    assert.deepEqual(Object.fromEntries(sharedPhotos),{
      britain:{190992241:['Charles III','Queen Camilla'],130918004:['William, Prince of Wales','Catherine, Princess of Wales']},
      spain:{193515841:['Felipe VI','Letizia Ortiz']},romanov:{}
    }[key]);
    const filtered = readGedcom(raw,{strict:true,filtered:true});
    assert.ok(royal.people.some(p => p.name === living));
    assert.ok(!filtered.people.some(p => p.name === living));
    if (key === 'romanov') {
      const visible = new Set(filtered.people.map(p => p.name));
      assert.deepEqual(royal.people.map(p => p.name).filter(name => !visible.has(name)),[
        'Карл III','Мария Владимировна Романова','Франц Вильгельм Прусский','Георгий Михайлович Романов'
      ]);
    }
    assert.equal(filtered.archive,null);
    assert.doesNotMatch(JSON.stringify(filtered),/wikidata\.org|\.webp|commons\.wikimedia/);
  }
  const thumbnails = [...referenced].filter(path => path.startsWith('portraits/'));
  const size = thumbnails.reduce((sum,path) => sum + Buffer.byteLength(portraits[path],'base64'),0);
  assert.equal(thumbnails.length,672);
  assert.equal(referenced.size,676);
  assert.ok(size < 750000);
  assert.ok(size / thumbnails.length < 1075,'average size per royal portrait');

  const raw = asset('kennedy');
  assert.equal(raw,historical('kennedy'));
  assert.match(raw,/^1 LANG en$/m);
  assert.doesNotMatch(raw,/^\d+ _?TRAN /m);
  const kennedy = readGedcom(raw,{strict:true});
  const sources = read('examples/kennedy/CREDITS.md');
  const images = kennedy.people.flatMap(p => p.media);
  let bytes = 0;
  for (const {path,title,refs} of images) {
    assert.ok(!referenced.has(path),title);
    referenced.add(path);
    const image = Buffer.from(portraits[path],'base64');
    assert.deepEqual(image,fs.readFileSync(root+'/examples/kennedy/'+path));
    // Each thumbnail is a single lossy VP8 frame with no extra metadata chunks.
    assert.equal(image.toString('ascii',12,16),'VP8 ');
    assert.equal(image.readUInt32LE(16)+20,image.length);
    assert.ok(image.readUInt16LE(26)<=132 && image.readUInt16LE(28)<=164,title);
    assert.ok(image.length<=1000,title);
    bytes += image.length;
    const source = 'https://commons.wikimedia.org/?curid='+path.match(/\d+/)[0];
    assert.ok(refs[0].includes(source) && sources.includes(']('+source+')'),title);
    assert.ok(sources.includes('['+title+']('+path+')'),title);
    assert.match(refs[0],/ \/ Public domain \/ Cropped WebP thumbnail$/);
  }
  assert.equal(images.length,42);
  assert.ok(bytes<45000);
  assert.deepEqual(covers.slice(9,12).map(path=>images.find(m=>m.path===path)?.title),
    ['Robert F. Kennedy','John F. Kennedy','Ted Kennedy']);
  const myths = asset('mythology');
  assert.equal(myths,read('examples/mythology/mythology.ged'));
  const mythImages = readGedcom(myths,{strict:true}).people.flatMap(p=>p.media);
  assert.equal(mythImages.length,14);
  assert.deepEqual(covers.slice(12).map(path=>mythImages.find(m=>m.path===path)?.title),
    ['Athena','Zeus','Poseidon']);
  for (const {path,title,refs} of mythImages) {
    assert.ok(!referenced.has(path),title);
    referenced.add(path);
    const image = Buffer.from(portraits[path],'base64');
    assert.deepEqual(image,fs.readFileSync(root+'/examples/mythology/'+path));
    assert.equal(image.toString('ascii',12,16),'VP8 ');
    assert.equal(image.readUInt32LE(16)+20,image.length);
    assert.ok(image.readUInt16LE(26)<=132 && image.readUInt16LE(28)<=164,title);
    assert.ok(image.length<=1000,title);
    assert.ok(refs[0].includes('https://commons.wikimedia.org/?curid='+path.match(/\d+/)[0]));
    assert.ok(refs[0].includes('Public domain (CC0) / https://creativecommons.org/publicdomain/zero/1.0/'));
  }
  assert.deepEqual(referenced,new Set(Object.keys(portraits)));
  const filtered = readGedcom(raw,{strict:true,filtered:true});
  assert.ok(filtered.people.some(p=>p.name==='Ted Kennedy'));
  assert.doesNotMatch(JSON.stringify(filtered),/Robert F\. Kennedy Jr\.|wikidata\.org|\.webp|commons\.wikimedia/);
});

test('Kennedy siblings, marriages, adoptions and later generations retain their relationships', () => {
  const demo = readGedcom(historical('kennedy'),{strict:true});
  const people = new Map(demo.people.map(p=>[p.name,p]));
  const graph = api.treeKinshipGraph(demo);
  function children(a,b) {
    const family = demo.families.find(f=>[a,b].every(n=>f.partners.includes(people.get(n).id)));
    return family.children.map(id=>demo.people.find(p=>p.id===id).name);
  }
  assert.equal(people.size,166);
  assert.equal(demo.families.length,63);
  assert.ok(demo.archive.events.some(e=>e.coord && e.place==='County Wexford, Ireland'));
  assert.deepEqual(children('Joseph P. Kennedy Sr.','Rose Fitzgerald Kennedy'),[
    'Joseph P. Kennedy Jr.','John F. Kennedy','Rosemary Kennedy','Kathleen Kennedy','Eunice Kennedy Shriver',
    'Patricia Kennedy Lawford','Robert F. Kennedy','Jean Kennedy Smith','Ted Kennedy'
  ]);
  assert.deepEqual(children('Kathleen Kennedy','William Cavendish, Marquess of Hartington'),[]);
  assert.equal(children('Robert F. Kennedy','Ethel Kennedy').length,11);
  assert.deepEqual(children('Ted Kennedy','Joan Bennett Kennedy'),
    ['Kara Kennedy','Edward M. Kennedy Jr.','Patrick J. Kennedy']);
  assert.deepEqual(children('Ted Kennedy','Victoria Reggie Kennedy'),[]);
  assert.deepEqual(children('Robert F. Kennedy Jr.','Emily Black'),['Robert F. Kennedy III','Kathleen Alexandra Kennedy']);
  assert.deepEqual(children('Robert F. Kennedy Jr.','Mary Richardson Kennedy'),
    ['Conor Kennedy','Kyra Kennedy','William Finbar Kennedy','Aidan Kennedy']);
  assert.deepEqual(children('Robert F. Kennedy Jr.','Cheryl Hines'),[]);
  assert.equal(children('Maria Shriver','Arnold Schwarzenegger').length,4);
  for (const [a,b,term] of [
    ['Caroline Kennedy','Robert F. Kennedy Jr.','paternal first cousin'],
    ['Ted Kennedy','Robert F. Kennedy Jr.','nephew'],
    ['Robert F. Kennedy III','Conor Kennedy','paternal half-brother'],
    ['Jean Kennedy Smith','Amanda Smith','adopted daughter'],
    ['Joe Kennedy III','Matthew Rauch Kennedy','twin brother']
  ]) {
    const left = people.get(a), right = people.get(b);
    const result = api.compareKinship(left.id,right.id,graph,right.sex);
    assert.ok(result.labels.some(l=>l.term===term),a+' to '+b);
  }
});

test('Kennedy comparisons include adoptive relatives in every language without assigning shared DNA', () => {
  const {tree,id} = historicalFamilies('kennedy');
  const amanda = id('Amanda Smith'), kym = id('Kym Smith'), uncle = id('Robert F. Kennedy');
  const graph = api.treeKinshipGraph(tree);
  assert.equal(api.kinshipHighlights(amanda,graph).size,0);
  const {families} = api.diagramFamilies(tree);
  const branch = api.branchKinshipScope(amanda,graph,families);
  assert.ok(branch.people.has(uncle));
  for (const lang of ['en','ca','es','ru']) {
    vm.runInContext('viewerLanguage = '+JSON.stringify(lang),api);
    try {
      for (const [person,sex,term] of [[kym,'F','adoptive sister'],[uncle,'M','adoptive uncle']]) {
        const result = api.compareKinship(amanda,person,graph,sex,'all-paths');
        assert.equal(result.labels.length,1);
        assert.equal(result.edges.length,person === kym ? 4 : 5);
        assert.equal(result.common.size,0);
        assert.equal(result.ancestors.size,0);
        assert.equal(result.labels[0].kind,'adoptive');
        if (lang === 'en') assert.equal(result.labels[0].term,term);
        else assert.notEqual(result.labels[0].term,term);
      }
    } finally {
      vm.runInContext("viewerLanguage = 'en'",api);
    }
  }
});

test('both Fitzgerald paths meet at one James in the Kennedy demo and combined trees', () => {
  for (const keys of [['kennedy'],['britain','spain','romanov','kennedy']]) {
    const {tree,people,id,compare,descent} = historicalFamilies(...keys);
    const james = 'James Fitzgerald', rose = 'Rose Fitzgerald Kennedy', jfk = 'John F. Kennedy';
    const john = 'John Francis Fitzgerald', mary = 'Mary Josephine Hannon';
    assert.equal(tree.people.filter(p=>p.name===james).length,1);
    descent(james,'Michael Fitzgerald','Thomas Fitzgerald',john,rose,jfk);
    descent(james,'Edmund Fitzgerald','Mary Ann Fitzgerald',mary,rose,jfk);
    descent('Ellen Wilmouth','Thomas Fitzgerald');
    descent('Mary Linnehan','Mary Ann Fitzgerald');
    const result = compare(jfk,james,james);
    assert.deepEqual([...result.pathCounts],[2,1]);
    assert.deepEqual([...result.common],[id(james)]);
    assert.equal(result.people.size,9);
    assert.ok(compare(john,mary).labels.some(l=>l.term==='paternal second cousin'));
    assert.ok(people.get('Michael Fitzgerald').notes.some(n=>n.text.includes('tentative')));
    assert.ok(people.get(james).notes.some(n=>n.text.includes('If Michael')));
  }
});

test('earlier Irish families stop at the documented parents and leave uncertain details open', () => {
  const {tree,id} = historicalFamilies('kennedy');
  const graph = api.treeKinshipGraph(tree);
  for (const [child,...parents] of [
    ['James Hickey','Michael Hickey','Catherine Hassett'],
    ['Margaret M. Field','Patrick Field','Mary Sheehy'],
    ['Rosanna Cox','Philip Cox','Mary'],
    ['Michael Hannon','John Hannon','Ellen Noonan'],
    ['Ellen Wilmouth','Thomas Wilmouth','Bridget'],
    ['Ellen Noonan','Daniel Noonan'],
    ['Catherine Hassett'],['Patrick Kennedy'],['Bridget Murphy']
  ]) {
    assert.deepEqual(new Set(graph.birthParents.get(id(child))),new Set(parents.map(id)),child);
  }
  const fitzgerald = tree.families.filter(f=>f.partners.includes(id('James Fitzgerald')));
  assert.deepEqual(fitzgerald.map(f=>f.partners),[[id('James Fitzgerald')]]);
  assert.ok(tree.archive.events.some(e=>e.owner===id('Catherine Hassett') && e.alias && e.value==='Catherine Hasset'));
  const dates = name => tree.archive.events.filter(e=>e.owner===id(name) && (e.tag==='BIRT' || e.tag==='DEAT'))
    .map(e=>e.rawDate);
  assert.deepEqual(dates('Ellen Noonan'),['ABT 1793','1877']);
  for (const name of ['Michael Hickey','Catherine Hassett','Mary','Bridget','Daniel Noonan']) {
    assert.deepEqual(dates(name),[],name);
  }
});

test('Sargent Shriver descends from Andrew and Elizabeth through two different sons', () => {
  const {tree,people,id,marriage,descent,compare} = historicalFamilies('kennedy');
  const andrew = 'Andrew Shriver', elizabeth = 'Elizabeth Schultz', sargent = 'Sargent Shriver';
  const father = 'Robert Sargent Shriver Sr.', mother = 'Hilda Shriver';
  descent('Andreas Schreiber','David Shriver',andrew);
  assert.deepEqual(marriage(1786,andrew,elizabeth),['William Shriver','Joseph Shriver']);
  descent('William Shriver','Thomas Herbert Shriver',mother,sargent);
  descent('Joseph Shriver','Henry Shriver',father,sargent);
  assert.ok(compare(father,mother).labels.some(l=>l.term==='paternal second cousin'));
  for (const ancestor of [andrew,elizabeth,'Andreas Schreiber']) {
    const result = compare(sargent,ancestor,ancestor);
    assert.deepEqual([...result.pathCounts],[2,1]);
    assert.deepEqual([...result.common],[id(ancestor)]);
  }
  assert.ok(people.get('David Shriver').facts.some(f=>f.includes('Maryland Constitutional Convention 1776')));
  for (const [name,tag,year] of [['Joseph Shriver','BIRT','1806'],[mother,'BIRT','1882'],
    ['Thomas Herbert Shriver','DEAT','1916']]) {
    const event = tree.archive.events.find(e=>e.owner===id(name) && e.tag===tag);
    assert.equal(event.rawDate,year);
    assert.ok(event.refs.length);
  }
});

test('the Cavendish and Radziwill families connect through Kathleen and Jacqueline', () => {
  const {tree,id,marriage,compare} = historicalFamilies('kennedy');
  const william = 'William Cavendish, Marquess of Hartington', andrew = 'Andrew Cavendish, 11th Duke of Devonshire';
  assert.deepEqual(marriage(1917,'Edward Cavendish, 10th Duke of Devonshire','Mary Cavendish, Duchess of Devonshire'),
    [william,andrew]);
  assert.deepEqual(marriage(1941,andrew,'Deborah Mitford'),[]);
  const lee = 'Lee Radziwill', prince = 'Prince Stanisław Radziwiłł';
  const children = ['Anthony Radziwill','Anna Christina Radziwill'];
  assert.deepEqual(marriage(1959,lee,prince),children);
  const family = tree.families.find(f=>f.partners.includes(id(prince)));
  assert.ok(family.facts.includes('Divorce 1974'));
  for (const child of children) {
    assert.ok(compare('Caroline Kennedy',child).labels.some(l=>l.term==='maternal first cousin'));
  }
  const birth = tree.archive.events.find(e=>e.owner===id('Anna Christina Radziwill') && e.tag==='BIRT');
  assert.ok(!birth.place && !birth.coord);
});

test('combining sample trees displays a single separate Kennedy group in either order', () => {
  const kennedy = historical('kennedy');
  const royals = ['britain','spain','romanov'].map(historical);
  for (const inputs of [[kennedy,...royals],[...royals,kennedy]]) {
    const demo = readGedcom(inputs,{strict:true,language:'en'});
    assert.deepEqual(demo.matched,{people:559,families:325});
    assert.equal(demo.families.length,676);
    const families = demo.families.map(f=>[f.partners,f.children]);
    const graph = api.treeKinshipGraph(demo);
    const scope = api.branchKinshipScope('',graph,families,{allPeople:new Set(demo.people.map(p=>p.id))});
    const panels = api.connectedPanels(scope.people,scope.edges);
    assert.deepEqual(Array.from(panels,p=>p.people.size),[1216,166]);
    const id = name => demo.people.find(p=>p.name===name).id;
    assert.ok(panels[0].people.has(id('Queen Victoria')));
    assert.ok(panels[1].people.has(id('John F. Kennedy')));
    for (const name of ['William Cavendish, Marquess of Hartington','Andrew Cavendish, 11th Duke of Devonshire',
      'Deborah Mitford','Prince Stanisław Radziwiłł','Andreas Schreiber','Daniel Noonan']) {
      assert.ok(panels[1].people.has(id(name)),name);
    }
  }
});

test('person pickers search every translation but show only the selected language', () => {
  const raw = read('examples/royals/romanov.ged');
  function picker(filtered,language) {
    const {people,archive} = readGedcom(raw,{strict:true,filtered,language});
    const options = people.map(p => ({value:p.id, nameForms:p.nameForms, dataset:{pickerName:p.pickerName}}));
    const index = api.personPickerIndex(options,archive);
    return query => Array.from(api.personPickerMatches(index,api.searchWords(query),() => false),
      ({option,alias}) => [option.dataset.pickerName,alias]);
  }
  const find = picker(false,'ru');
  assert.deepEqual(find(''),[]);
  assert.equal(find('Nicholas').length,6);
  assert.deepEqual(find('nicholas II'),[['Николай II',undefined]]);
  assert.deepEqual(find('Николай II'),[['Николай II',undefined]]);
  assert.deepEqual(find('great peter'),[['Пётр I Великий',undefined]]);
  assert.deepEqual(find('1917'),[]);
  const limited = picker(true,'en');
  assert.deepEqual(limited('Николай II'),[['Nicholas II of Russia',undefined]]);
  assert.deepEqual(limited('Nicolás II'),[['Nicholas II of Russia',undefined]]);
  assert.deepEqual(picker(false,'es')('Nicolau II'),[['Nicolás II de Rusia',undefined]]);
  assert.deepEqual(picker(false,'ca')('nicholas II'),[['Nicolau II de Rússia',undefined]]);
});

test('the Romanov line stops at Kobyla and continues through Anna Petrovna to the last imperial family', () => {
  const demo = readGedcom(read('examples/royals/romanov.ged'),{strict:true});
  const byId = new Map(demo.people.map(p => [p.id,p]));
  const person = name => demo.people.find(p => p.name === name);
  const nicholas = person('Николай II');
  const line = [];
  for (let p = nicholas; p; p = byId.get(p.name === 'Пётр III' ? p.mother : p.father)) {
    line.push(p.name);
    assert.ok(line.length <= demo.people.length);
  }
  assert.deepEqual(line,[
    'Николай II','Александр III','Александр II','Николай I','Павел I','Пётр III','Анна Петровна',
    'Пётр I Великий','Алексей Михайлович','Михаил Фёдорович Романов','Фёдор Никитич Романов (патриарх Филарет)',
    'Никита Романович Захарьин-Юрьев','Роман Юрьевич Захарьин-Кошкин','Юрий Захарьевич Кошкин',
    'Захарий Иванович Кошкин','Иван Фёдорович Кошкин','Фёдор Андреевич Кошка','Андрей Кобыла'
  ]);
  assert.ok(nicholas.nameForms.some(form => form.name === 'Nicholas II of Russia'));
  assert.ok(nicholas.facts.every(fact => !fact.includes('Nicholas II')));
  const children = demo.people.filter(p => p.father === nicholas.id);
  assert.deepEqual(children.map(p => p.name),[
    'Ольга Николаевна','Татьяна Николаевна','Мария Николаевна','Анастасия Николаевна','Алексей Николаевич'
  ]);
  assert.ok(children.every(p => p.mother === person('Александра Фёдоровна (Алиса Гессенская)').id));
});

test('the expanded Romanov families link the siblings and the branches in exile', () => {
  const demo = readGedcom(read('examples/royals/romanov.ged'),{strict:true,language:'en'});
  const byId = new Map(demo.people.map(person => [person.id,person]));
  function children(father,mother) {
    return demo.people.filter(p => byId.get(p.father)?.name === father && byId.get(p.mother)?.name === mother);
  }
  const imperial = children('Alexander II of Russia','Maria Alexandrovna of Russia (Marie of Hesse)');
  assert.deepEqual(new Set(imperial.map(p => p.name)),new Set([
    'Grand Duchess Alexandra Alexandrovna of Russia','Nicholas Alexandrovich, Tsarevich of Russia',
    'Alexander III of Russia','Grand Duke Vladimir Alexandrovich of Russia',
    'Grand Duke Alexei Alexandrovich of Russia','Grand Duchess Maria Alexandrovna of Russia',
    'Grand Duke Sergei Alexandrovich of Russia','Grand Duke Paul Alexandrovich of Russia'
  ]));
  const xenia = children('Grand Duke Alexander Mikhailovich of Russia','Grand Duchess Xenia Alexandrovna of Russia');
  assert.deepEqual(new Set(xenia.map(p => p.name)),new Set([
    'Princess Irina Alexandrovna of Russia','Prince Andrei Alexandrovich of Russia',
    'Prince Feodor Alexandrovich of Russia','Prince Nikita Alexandrovich of Russia',
    'Prince Dmitri Alexandrovich of Russia','Prince Rostislav Alexandrovich of Russia',
    'Prince Vasili Alexandrovich of Russia'
  ]));
  assert.ok([...imperial,...xenia].every(p => p.media.length === 1));
  assert.equal(children('Prince Andrei Alexandrovich of Russia','Elisabetta di Sasso Ruffo').length,3);
  assert.equal(children('Prince Roman Petrovich of Russia','Countess Praskovya Sheremeteva').length,2);
  assert.equal(children('Prince Ioann Konstantinovich of Russia','Princess Helen of Serbia').length,2);
  assert.deepEqual(children('Prince Franz Wilhelm of Prussia','Maria Vladimirovna Romanova').map(p => p.name),
    ['George Mikhailovich Romanov']);
  assert.equal(children('Grand Duke Paul Alexandrovich of Russia','Princess Alexandra of Greece and Denmark').length,2);
  assert.equal(children('Grand Duke Paul Alexandrovich of Russia','Princess Olga Paley').length,3);
});

test('Prince Alfred merges once and both lines from Alexander II to Vladimir Kirillovich survive', () => {
  const romanov = read('examples/royals/romanov.ged'), britain = read('examples/royals/britain.ged');
  for (const files of [romanov,[romanov,britain],[britain,romanov]]) {
    const demo = readGedcom(files,{strict:true,language:'en'});
    const graph = api.treeKinshipGraph(demo);
    function id(name) {
      const matches = demo.people.filter(p => p.name === name);
      assert.equal(matches.length,1,name);
      return matches[0].id;
    }
    const alfred = id('Prince Alfred'), maria = id('Grand Duchess Maria Alexandrovna of Russia');
    const melita = id('Victoria Melita of Saxe-Coburg and Gotha');
    assert.deepEqual(new Set(graph.birthParents.get(alfred)), new Set([id('Queen Victoria'),id('Prince Albert')]));
    const weddings = demo.families.filter(f => f.partners.includes(alfred) && f.partners.includes(maria));
    assert.equal(weddings.length,1);
    assert.deepEqual(weddings[0].marriages,['Marriage 1874']);
    assert.equal(weddings[0].children.length,5);
    assert.ok(weddings[0].children.includes(melita));
    const alexander = id('Alexander II of Russia'), vladimir = id('Vladimir Kirillovich of Russia');
    const all = api.compareKinship(vladimir,alexander,graph,'M','all-paths');
    assert.ok(all.labels.some(row => row.up && row.down));
    const result = api.compareKinship(vladimir,alexander,graph,'M','via-'+alexander);
    assert.deepEqual([...result.pathCounts],[2,1]);
    assert.deepEqual(new Set(result.labels.map(row => row.term)),
      new Set(['paternal great-grandfather','maternal great-grandfather']));
    assert.deepEqual(new Set(result.people),new Set([alexander,vladimir,maria,melita,
      id('Grand Duke Vladimir Alexandrovich of Russia'),id('Grand Duke Kirill Vladimirovich of Russia')]));
    assert.equal(result.edges.length,6);
  }
});


test('Romanov dates distinguish reigns, regencies and the 1917 succession', () => {
  const demo = readGedcom(read('examples/royals/romanov.ged'),{strict:true});
  const byId = new Map(demo.people.map(p => [p.id,p.name]));
  const terms = type => demo.archive.events.filter(e => e.customType === type);
  const reigns = terms('Правление в России');
  assert.equal(reigns.length,18);
  assert.ok(reigns.every(e => e.rawDate.startsWith('FROM ') && e.refs.length));
  const dates = new Map(reigns.map(e => [byId.get(e.owner),e.rawDate]));
  assert.equal(dates.get('Иван V'),'FROM 1682 TO 1696');
  assert.equal(dates.get('Пётр I Великий'),'FROM 1682 TO 1725');
  assert.equal(dates.get('Пётр III'),'FROM JAN 1762 TO JUL 1762');
  assert.equal(dates.get('Николай II'),'FROM 1894 TO 1917');
  assert.deepEqual(terms('Регентство').map(e => byId.get(e.owner)).sort(),['Анна Леопольдовна','Софья Алексеевна']);
  assert.ok(!dates.has('Михаил Александрович'));
  const michael = demo.people.find(p => p.name === 'Михаил Александрович');
  assert.ok(michael.notes.some(n => n.text.includes('Учредительное собрание')));
});

test('the six medieval extensions have documented parents and cited biographies', () => {
  const credits = read('examples/royals/CREDITS.md');
  for (const key of ['britain','spain']) {
    const demo = readGedcom(read('examples/royals/'+key+'.ged'),{strict:true});
    const graph = api.treeKinshipGraph(demo);
    const es = key === 'spain';
    const byName = new Map(demo.people.map(p => [p.name,p]));
    const id = name => byName.get(name).id;
    function parents(child, ...names) {
      assert.deepEqual(new Set(graph.birthParents.get(id(child))),new Set(names.map(id)),child);
    }
    function cited(name, source) {
      const refs = byName.get(name).notes.flatMap(note => note.refs);
      const url = refs.flatMap(ref => ref.match(/https:\/\/\S+/g) || []).find(url => url.includes(source));
      assert.ok(url,name);
      assert.ok(credits.includes(url),url);
    }
    const bertrada = es ? 'Bertrada de Prüm' : 'Bertrada of Prüm';
    const charibert = es ? 'Cariberto de Laon' : 'Charibert of Laon';
    const nebi = es ? 'Nebi de Alamania' : 'Nebi of Alemannia';
    const imma = es ? 'Imma de Alamania' : 'Imma of Alemannia';
    parents(es ? 'Bertrada de Laon' : 'Bertrada of Laon',charibert);
    parents(charibert,bertrada);
    parents(es ? 'Hildegarda de Vintzgau' : 'Hildegard of the Vinzgau',imma);
    parents(imma,nebi);
    parents(es ? 'Kenneth I de Escocia' : 'Kenneth I of Scotland','Alpín');
    for (const name of [bertrada,nebi,'Alpín']) parents(name);
    for (const name of [bertrada,charibert]) cited(name,'rheinische-geschichte.lvr.de');
    cited(imma,'imma0000.htm');
    cited(nebi,'nebi0000.htm');
    cited('Alpín','dib.ie/node/17216');
    if (es) {
      const sancho = 'Sancho Garcés, hijo de García Íñiguez';
      parents('Urraca Fernández','Fernán González de Castilla');
      parents('Fernán González de Castilla','Gonzalo Fernández de Burgos');
      parents('Aznar Sánchez de Larraún',sancho);
      parents(sancho,'García Íñiguez de Pamplona');
      const cousins = api.compareKinship(id('Aznar Sánchez de Larraún'),id('Oneca Fortúnez'),graph,'F','all-paths');
      assert.ok(cousins.labels.some(label => label.term.endsWith('first cousin')));
      cited('Gonzalo Fernández de Burgos','biografias/15774');
      cited('Fernán González de Castilla','biografias/43768-');
      cited(sancho,'biografias/41435-');
    } else {
      parents('Sweyn Forkbeard','Harald Bluetooth');
      parents('Harald Bluetooth','Gorm the Old','Thyra of Denmark');
      for (const name of ['Gorm the Old','Thyra of Denmark','Harald Bluetooth']) cited(name,'the-jelling-stone/');
      cited('Harald Bluetooth','gorm-the-old-harald-bluetooth-and-svein-forkbeard/');
    }
  }
});

test('the British demo connects the Norman, Scottish, West Saxon and Frankish lines', () => {
  const demo = readGedcom(read('examples/royals/britain.ged'),{strict:true});
  const graph = api.treeKinshipGraph(demo);
  const person = name => demo.people.find(p => p.name === name);
  const ancestor = (child,name) => Array.from(api.compareKinship(
    person(child).id,person(name).id,graph,person(name).sex,'all-paths').labels,label => label.term);
  for (const name of ['Rollo','Kenneth I of Scotland','Egbert of Wessex','Arnulf of Metz','Pepin of Landen']) {
    const p = person(name);
    assert.equal(graph.birthParents.get(p.id).length,name === 'Kenneth I of Scotland' ? 1 : 0,name);
    assert.match(p.media[0].refs[0],/Public domain/);
    assert.ok(p.media[0].caption,name);
    assert.ok(ancestor('Charles III',name).some(term => term.endsWith('grandfather')),name);
  }
  assert.ok(!demo.people.some(p => /Ealhmund|Cerdic|Fergus Mór/i.test(p.name)));
  assert.ok(ancestor('William the Conqueror','Rollo').includes('paternal 3rd great-grandfather'));
  assert.ok(ancestor('Henry II','Kenneth I of Scotland').includes('maternal 9th great-grandfather'));
  assert.ok(ancestor('Charlemagne','Arnulf of Metz').includes('paternal 3rd great-grandfather'));
  assert.ok(ancestor('Henry I','Charlemagne').includes('maternal 9th great-grandfather'));
  assert.ok(ancestor('Alfred the Great','Egbert of Wessex').includes('paternal grandfather'));
  assert.deepEqual(new Set(ancestor('Empress Matilda','Alfred the Great')),
    new Set(['paternal 7th great-grandfather','maternal 7th great-grandfather']));
  assert.equal(demo.people.filter(p => p.name === 'Alfred the Great').length,1);
});

test('three-digit years work in the map, Wildwood, family sheets and marriage chronology', () => {
  const demo = readGedcom(read('examples/royals/britain.ged'),{strict:true});
  const id = name => demo.people.find(p => p.name === name).id;
  const arnulf = id('Arnulf of Metz');
  const {archive} = demo;
  const death = archive.events.find(e => e.owner === arnulf && e.tag === 'DEAT');
  assert.ok(death.coord);
  assert.deepEqual([...api.eventCenturies(death.rawDate)],[7]);
  assert.deepEqual([...api.mapYears('BET 999 AND 1002')],[999,1002]);
  assert.equal(api.mapYears('AFT 870'),null);
  assert.equal(api.wildwoodBirthYears(archive).get(arnulf),582);
  const groups = api.familySheetGroups([{adults:[arnulf],kids:[id('Ansegisel')]}],p=>p,archive);
  assert.equal(groups[0].rows[0].dates,'≈582–≈640');
  assert.ok(demo.relations.unions.some(([a,b,state]) =>
    a === id('Pepin of Landen') && b === id('Itta of Nivelles') && state === 'first died'));
});

test('the British demo traces both parents of Henry VIII back to William the Conqueror', () => {
  const demo = readGedcom(read('examples/royals/britain.ged'),{strict:true});
  const graph = api.treeKinshipGraph(demo);
  const person = name => demo.people.find(p => p.name === name);
  const william = person('William the Conqueror');
  assert.equal(william.basic[0],'✳ ≈ 1028');
  assert.match(william.media[0].refs[0],/Bayeux Tapestry/);
  const kings = ['William the Conqueror','William II','Henry I','Stephen','Henry II','Richard I',
    'John','Henry III','Edward I','Edward II','Edward III','Richard II','Henry IV','Henry V',
    'Henry VI','Edward IV','Edward V','Richard III'];
  for (const name of kings) {
    const [image] = person(name).media;
    assert.ok(image.caption,name);
    assert.match(image.refs[0],/Public domain/);
  }
  // Stephen and Matilda were cousins. Henry II was the son of Matilda.
  const parents = name => graph.birthParents.get(person(name).id);
  assert.ok(parents('Stephen').includes(person('Adela of Normandy').id));
  assert.ok(parents('Empress Matilda').includes(person('Henry I').id));
  assert.ok(parents('Henry II').includes(person('Empress Matilda').id));
  const terms = name => api.compareKinship(person(name).id,william.id,graph,william.sex,'all-paths')
    .labels.map(label => label.term);
  assert.ok(terms('Henry VII').includes('maternal 11th great-grandfather'));
  assert.ok(terms('Elizabeth of York').includes('paternal 13th great-grandfather'));
  const henry = terms('Henry VIII');
  assert.ok(henry.includes('paternal 12th great-grandfather'));
  assert.ok(henry.includes('maternal 12th great-grandfather'));
  assert.ok(henry.includes('maternal 14th great-grandfather'));
  for (const name of ['Edward V','Richard of Shrewsbury, Duke of York']) {
    assert.deepEqual(parents(name),parents('Elizabeth of York'));
    assert.equal(person(name).withoutDeath,false);
    assert.ok(!person(name).basic.some(line => line.startsWith('†')));
  }
});

test('the Spanish demo traces all 16 great-great-grandparent positions for Alfonso XII and XIII', () => {
  const demo = readGedcom(historical('spain'),{strict:true});
  const {birthParents} = api.treeKinshipGraph(demo);
  for (const [name,counts] of [['Alfonso XII',[2,4,4,8]],['Alfonso XIII',[2,4,8,10]]]) {
    let generation = [demo.people.find(p => p.name === name).id];
    for (const [depth,distinct] of counts.entries()) {
      // Keep each path through a shared ancestor until we count distinct people.
      generation = generation.flatMap(id => [...(birthParents.get(id) || [])]);
      assert.equal(generation.length,2 ** (depth+1),name);
      assert.equal(new Set(generation).size,distinct,name);
    }
  }
});

test('the Spanish demo distinguishes Pelayo’s descendants from the reigning line', () => {
  const demo = readGedcom(read('examples/royals/spain.ged'),{strict:true});
  const graph = api.treeKinshipGraph(demo);
  const person = name => demo.people.find(p => p.name === name);
  const id = name => person(name).id;
  const parents = (child,...names) =>
    assert.deepEqual(new Set(graph.birthParents.get(id(child))),new Set(names.map(id)),child);
  const ermesinda = 'Ermesinda de Asturias', alfonso = 'Alfonso I de Asturias, el Católico';
  const fruela = 'Fruela I de Asturias', casto = 'Alfonso II de Asturias, el Casto';
  const duke = 'Pedro de Cantabria', brother = 'Fruela de Cantabria';
  parents('Pelayo');
  parents('Favila de Asturias','Pelayo');
  parents(ermesinda,'Pelayo');
  parents(alfonso,duke);
  parents(brother,duke);
  for (const child of [fruela,'Vimarano','Adosinda']) parents(child,alfonso,ermesinda);
  parents(casto,fruela,'Munia de Álava');
  parents('Mauregato de Asturias',alfonso);
  parents('Bermudo I de Asturias',brother);
  parents('Ramiro I de Asturias','Bermudo I de Asturias');
  parents('Bermudo II de León','Ordoño III de León');
  assert.equal(graph.children.has(id(casto)),false);
  const line = api.compareKinship(id(casto),id('Pelayo'),graph,'M','all-paths');
  assert.equal(line.labels[0].term,'paternal great-grandfather');
  assert.deepEqual(new Set(line.people),new Set([casto,fruela,ermesinda,'Pelayo'].map(id)));
  const ancestors = api.kinshipDistances([[id('Felipe VI'),0]],graph.parents);
  assert.ok(!ancestors.has(id('Pelayo')));
  const nameFor = key => demo.people.find(p => p.id === key).name;
  for (const [a,b] of [['Pelayo','Felipe VI'],['Felipe VI','Pelayo']]) {
    const path = api.compareKinship(id(a),id(b),graph,'M','nearest',nameFor);
    assert.equal(path.common.size,0);
    assert.equal(path.labels.length,0);
    assert.match(path.description,/Indirect family connection via .*\. No recorded common ancestor/);
    assert.ok(path.description.includes(ermesinda) && path.description.includes(alfonso));
    assert.equal(api.connectedPanels(path.people,path.edges).length,1);
    assert.equal(path.edges.length,path.people.size-1);
    for (const name of ['Pelayo',ermesinda,alfonso,duke,brother,'Bermudo I de Asturias','Felipe VI']) {
      assert.ok(path.people.has(id(name)),name);
    }
    assert.ok(!path.people.has(id(fruela)));
    const couples = path.edges.filter(([, , steps]) => steps === 0);
    assert.equal(couples.length,1);
    assert.deepEqual(new Set(couples[0].slice(0,2)),new Set([id(ermesinda),id(alfonso)]));

    // All shortest routes pass through the same couple.
    const all = api.compareKinship(id(a),id(b),graph,'M','all-paths',nameFor);
    assert.equal(all.description,path.description);
    assert.equal(all.common.size,0);
    assert.equal(all.labels.length,0);
    assert.equal(all.people.size,67);
    assert.equal(all.edges.length,70);
    assert.equal(api.connectedPanels(all.people,all.edges).length,1);
    assert.ok(!all.people.has(id(fruela)));
    const keys = new Set(all.edges.map(String));
    for (const edge of path.edges) assert.ok(keys.has(String(edge)));
  }
  for (const name of [duke,'Íñigo Arista','Aznar I Galíndez','Sunifredo I de Barcelona',
    'Roberto el Fuerte','Arnulfo de Metz']) {
    parents(name);
    assert.ok(ancestors.has(id(name)),name);
  }
  const deep = api.compareKinship(id('Felipe VI'),id('Arnulfo de Metz'),graph,'M','all-paths');
  assert.ok(deep.labels.some(label => label.term.endsWith('great-grandfather')));
  for (const name of ['Carlomagno','Matilde de Flandes','Enrique II de Inglaterra','Leonor Plantagenet']) {
    assert.ok(deep.people.has(id(name)),name);
  }
  for (const name of ['Pelayo',ermesinda,fruela,casto]) {
    const [image] = person(name).media;
    assert.match(image.refs[0],/Public domain/);
    assert.match(image.caption,/posterior/);
  }
});

test('both royal demos share the same files for common ancestors', () => {
  const trees = ['spain','britain'].map(key => readGedcom(read('examples/royals/'+key+'.ged'),{strict:true}));
  for (const names of [['Arnulfo de Metz','Arnulf of Metz'],['Carlomagno','Charlemagne'],
    ['Matilde de Flandes','Matilda of Flanders'],['Enrique II de Inglaterra','Henry II'],
    ['Juan de Gante','John of Gaunt']]) {
    const [es,gb] = names.map((n,i) => trees[i].people.find(p => p.name === n).media[0]);
    assert.equal(es.path,gb.path);
    assert.deepEqual(es.refs,gb.refs);
    assert.notEqual(es.caption,gb.caption);
  }
});

test('a meeting stops only its own pair of paths in a deeply intermarried pedigree', () => {
  const links = [];
  for (let i = 1; i <= 24; i++) {
    for (const a of ['a','b']) for (const b of ['a','b']) links.push([a+(i-1),b+i,1]);
  }
  // Two full siblings share one parent with millions of trails to the oldest pair.
  // Every one of those trails has already met at that parent.
  for (const child of ['left','right']) links.push(['a24',child,1],['other',child,1]);
  const graph = api.makeKinshipGraph(links);
  const routes = api.kinshipRoutes('left','right',graph);
  assert.equal(routes.length,1);
  assert.deepEqual(new Set(routes[0].ancestors),new Set(['a24','other']));
  const cycle = api.makeKinshipGraph([['a','b',1],['b','a',1]]);
  assert.equal(api.kinshipRoutes('a','b',cycle).length,0);
});

test('condensing repeated ancestry on cards preserves every distinct relationship in each language', () => {
  const demo = readGedcom(read('examples/royals/spain.ged'),{strict:true});
  const graph = api.treeKinshipGraph(demo);
  const people = new Map(demo.people.map(p => [p.id,p.name]));
  const id = name => demo.people.find(p => p.name === name).id;
  // Use a pair with thousands of trails for the exhaustive reference calculation.
  // Felipe VI to Ferdinand II alone now has over 42 million pairs of paths.
  const anchor = id('Felipe II'), ancestor = id('Juan I de Portugal');
  const paths = api.ancestryPaths(anchor,graph,true);
  const index = api.kinshipCardIndex(anchor,graph);
  const labels = labelsOnly => api.kinshipLabels(anchor,ancestor,graph,'M',p => people.get(p),paths,labelsOnly);
  const distinct = routes => Array.from(api.distinctKinshipLabels(routes),r => r.description);
  const previous = vm.runInContext('viewerLanguage',api);
  try {
    for (const language of ['en','es','ca','el','ru']) {
      vm.runInContext('viewerLanguage = '+JSON.stringify(language),api);
      const all = labels(false), cards = labels(true);
      assert.ok(cards.length < all.length);
      const expected = distinct(all);
      assert.deepEqual(distinct(cards),expected,language);
      const [preview] = index.preview(ancestor,'M',p => people.get(p),paths);
      assert.equal(preview.description,expected[0],language);
      assert.equal(preview.more,expected.length-1,language);
    }
  } finally {
    vm.runInContext('viewerLanguage = '+JSON.stringify(previous),api);
  }
});

test('opening Philip II counts the complete direct line while formatting only the nearest labels', () => {
  const demo = readGedcom(historical('spain'),{strict:true});
  const graph = api.treeKinshipGraph(demo);
  const anchor = demo.people.find(p => p.name === 'Felipe II').id;
  const {families} = api.diagramFamilies(demo);
  const direct = api.branchKinshipScope(anchor,graph,families,{mode:'direct'});
  const visible = api.withDocumentedPartners(direct,families).people;
  const paths = api.ancestryPaths(anchor,graph,true);
  const index = api.kinshipCardIndex(anchor,graph);
  const cards = new Map();
  let formatted = 0, total = 0;
  const names = new Map(demo.people.map(p => [p.id,p.name]));
  // Count formatting work rather than relying on timing on the test machine.
  function nameFor(id) { formatted++; return names.get(id); }
  for (const {id,sex,name} of demo.people) {
    if (id === anchor || !visible.has(id)) continue;
    const [card] = index.preview(id,sex,nameFor,paths);
    if (card) total += 1+card.more;
    cards.set(name,card);
  }
  assert.equal(cards.size,532);
  assert.equal(total,215116);
  assert.ok(formatted < 10*cards.size);
  for (const [name,term,more] of [
    ['María I de Inglaterra','late wife',732],
    ['Leonor, princesa de Asturias','12th great-granddaughter',1594],
    ['Letizia Ortiz','11th great-granddaughter-in-law',366],
    ['María Manuela de Portugal','late wife',710]
  ]) {
    assert.equal(cards.get(name).term,term,name);
    assert.equal(cards.get(name).more,more,name);
  }
});

test('card previews keep indirect in-laws when a partner is also a direct ancestor', () => {
  const [anchor,partner,child,parent,other] = ['a','b','c','d','e'].map(id => 'person-'+id);
  const graph = api.makeKinshipGraph([[anchor,partner,0],[partner,child,1],[parent,child,1],
    [other,parent,1],[other,partner,1]]);
  const paths = api.ancestryPaths(anchor,graph,true);
  const all = api.distinctKinshipLabels(api.kinshipLabels(anchor,child,graph,'F',String,paths,true));
  assert.equal(all.length,1);
  const [preview] = api.kinshipCardIndex(anchor,graph).preview(child,'F',String,paths);
  assert.equal(preview.description,all[0].description);
  assert.equal(preview.more,0);
});

test('card previews keep both adoptive and birth relationships for descendants', () => {
  const [root,anchor,sibling,child,grandchild] = ['a','b','c','d','e'].map(id => 'person-'+id);
  const graph = api.makeKinshipGraph([[root,anchor,1],[root,sibling,1],[sibling,child,1],[child,grandchild,1]],
    [],undefined,{parents:[[anchor,child,'adoptive']]});
  const paths = api.ancestryPaths(anchor,graph,true);
  const index = api.kinshipCardIndex(anchor,graph);
  for (const id of [child,grandchild]) {
    const all = api.distinctKinshipLabels(api.kinshipLabels(anchor,id,graph,'F',String,paths,true));
    assert.equal(all.length,2);
    const [preview] = index.preview(id,'F',String,paths);
    assert.equal(preview.description,all[0].description);
    assert.equal(preview.more,1);
  }
});

test('Spain and the Romanovs trace Felipe VI back to Nicholas I through Queen Sofía', () => {
  const files = ['spain','romanov'].map(key => read('examples/royals/'+key+'.ged'));
  for (const inputs of [files,files.slice().reverse()]) {
    const demo = readGedcom(inputs,{strict:true,language:'en'});
    assert.equal(demo.people.length,1014);
    assert.equal(demo.families.length,517);
    const graph = api.treeKinshipGraph(demo);
    const id = name => {
      const matches = demo.people.filter(p => p.name === name);
      assert.equal(matches.length,1,name);
      return matches[0].id;
    };
    const line = ['Nicholas I of Russia','Grand Duke Konstantin Nikolayevich of Russia',
      'Olga Constantinovna of Russia','Constantine I of Greece','Paul I of Greece',
      'Queen Sofía of Spain','Felipe VI of Spain'].map(id);
    const all = api.compareKinship(line.at(-1),line[0],graph,'M','all-paths');
    assert.ok(all.people.has(id('Grand Duchess Maria Pavlovna of Russia')));
    assert.ok(all.people.has(id('Duke Ludwig of Württemberg')));
    const comparison = api.compareKinship(line.at(-1),line[0],graph,'M','via-'+line[0]);
    assert.equal(comparison.labels[0].term,'maternal 4th great-grandfather');
    assert.deepEqual(new Set(comparison.people),new Set(line));
    assert.equal(comparison.edges.length,6);
    for (let i=1; i<line.length; i++) {
      assert.ok(comparison.edges.some(([a,b,n]) => a === line[i-1] && b === line[i] && n === 1));
    }
    function checkCouple(a,b,year,...children) {
      const parents = [id(a),id(b)];
      const families = demo.families.filter(f => parents.every(p => f.partners.includes(p)));
      assert.equal(families.length,1,a);
      assert.deepEqual(families[0].marriages,['Marriage '+year]);
      assert.deepEqual(families[0].children.sort(),children.map(id).sort());
      for (const child of children) assert.deepEqual(new Set(graph.birthParents.get(id(child))),new Set(parents));
    }
    checkCouple('George I of Greece','Olga Constantinovna of Russia',1867,
      'Constantine I of Greece','Princess Alexandra of Greece and Denmark','Prince Andrew of Greece and Denmark');
    checkCouple('Constantine I of Greece','Sophia of Prussia',1889,'Paul I of Greece');
    checkCouple('Paul I of Greece','Frederica of Hanover',1938,'Queen Sofía of Spain');
    checkCouple('Prince Andrew of Greece and Denmark','Princess Alice of Battenberg',1903,'Prince Philip');
    checkCouple('Prince Philip','Elizabeth II',1947,'Charles III');
    const cousins = api.compareKinship(line.at(-1),id('Charles III'),graph,'M','all-paths');
    assert.equal(cousins.labels[0].term,'maternal second cousin once removed');
    assert.deepEqual(new Set(cousins.labels[0].ancestors),new Set([line[2],id('George I of Greece')]));
  }
});

test('combined royal trees retain each distinct relationship through both sides of a shared couple', () => {
  const files = ['britain','spain','romanov'].map(key => read('examples/royals/'+key+'.ged'));
  const demo = readGedcom(files,{strict:true,language:'en'});
  const graph = api.treeKinshipGraph(demo);
  const find = name => demo.people.find(person => person.name === name);
  const names = new Map(demo.people.map(p => [p.id,p.name]));
  const anchor = find('Felipe VI of Spain').id;
  const paths = api.ancestryPaths(anchor,graph,true);
  const labels = (person,condense) => api.kinshipLabels(anchor,person.id,graph,person.sex,
    id => names.get(id),paths,condense);
  const distinct = rows => Array.from(api.distinctKinshipLabels(rows),row => row.description);
  const previous = vm.runInContext('viewerLanguage',api);
  try {
    vm.runInContext("viewerLanguage = 'en'",api);
    const charles = find('Charles III'), alexei = find('Alexei Nikolaevich, Tsarevich of Russia');
    const cards = labels(charles,true);
    assert.equal(cards[0].term,'maternal second cousin once removed');
    assert.deepEqual(new Set(cards[0].via),new Set(['George I of Greece','Olga Constantinovna of Russia']));
    for (const [rows,term] of [[cards,'double fourth cousin'],[labels(alexei,true),'double second cousin twice removed']]) {
      const couples = rows.filter(row => row.term === term);
      assert.deepEqual(new Set(couples.flatMap(row => row.via)),new Set([
        'Queen Victoria','Prince Albert','Christian IX of Denmark','Louise of Hesse-Kassel'
      ]));
    }
    assert.equal(labels(alexei,true)[0].term,'double second cousin twice removed');
    assert.equal(distinct(cards).length,1650);
    // Keep the full pedigree for the card tests. Compare against exhaustive
    // expansion on smaller pairs with repeated English and Iberian ancestors.
    const routes = (first,second,condense) => api.kinshipLabels(first.id,second.id,graph,
      second.sex,id => names.get(id),undefined,condense);
    const philip = find('Philip II of Spain'), edward = find('Edward III');
    const all = routes(philip,edward,false), condensed = routes(philip,edward,true);
    assert.ok(condensed.length * 10 < all.length);
    assert.deepEqual(distinct(condensed),distinct(all));
    // Different trails through the same couple can depend on the sex of
    // an intermediate relative in Spanish and Catalan.
    const henry = find('Henry VIII'), catherine = find('Catherine of Aragon');
    for (const language of ['es','ca']) {
      vm.runInContext('viewerLanguage = '+JSON.stringify(language),api);
      const variants = distinct(routes(catherine,henry,true));
      assert.ok(variants.some(label => label.includes(' / ')));
      assert.deepEqual(variants,distinct(routes(catherine,henry,false)));
      // In the other direction equally distant paths can tie in a different order.
      assert.deepEqual(distinct(routes(henry,catherine,true)).sort(),distinct(routes(henry,catherine,false)).sort());
    }
  } finally {
    vm.runInContext('viewerLanguage = '+JSON.stringify(previous),api);
  }
});

function historicalFamilies(...keys) {
  const tree = readGedcom(keys.map(historical),{strict:true,language:'en'});
  const graph = api.treeKinshipGraph(tree);
  const names = new Map(tree.people.map(p => [p.id,p.name]));
  const people = new Map(tree.people.map(p => [p.name,p]));
  const id = name => {
    assert.ok(people.has(name),name);
    return people.get(name).id;
  };
  const compare = (a,b,via) => api.compareKinship(id(a),id(b),graph,people.get(b).sex,
    via ? 'via-'+id(via) : 'all-paths', key => names.get(key));
  function marriage(year,a,b) {
    const group = tree.families.filter(f => f.partners.includes(id(a)) && f.partners.includes(id(b)));
    assert.equal(group.length,1,a+' and '+b);
    assert.deepEqual(group[0].marriages,['Marriage '+year]);
    return group[0].children.map(key => names.get(key));
  }
  function descent(...line) {
    for (let i = 1; i < line.length; i++) {
      assert.ok(graph.birthParents.get(id(line[i])).includes(id(line[i-1])),line[i-1]+' → '+line[i]);
    }
  }
  return {tree, people, id, compare, marriage, descent};
}

test('the Holland sisters, Tudor cousins and both branches of Margaret Tudor remain distinct', () => {
  const {tree,id,descent,compare} = historicalFamilies('britain');
  const graph = api.treeKinshipGraph(tree);
  const kent = ['Thomas Holland, 2nd Earl of Kent','Alice FitzAlan, Countess of Kent'];
  for (const sister of ['Eleanor Holland, Countess of March','Margaret Holland','Eleanor Holland, Countess of Salisbury']) {
    assert.deepEqual(new Set(graph.birthParents.get(id(sister))),new Set(kent.map(id)));
  }
  descent('Eleanor Holland, Countess of Salisbury','Alice Montagu, Countess of Salisbury',
    'Richard Neville, Earl of Warwick','Anne Neville');
  const boleyn = 'Anne Boleyn', howard = 'Catherine Howard';
  assert.equal(graph.expected(id(boleyn),id(howard)),1/8);
  assert.deepEqual(new Set(compare(boleyn,howard).common),
    new Set(['Thomas Howard, 2nd Duke of Norfolk','Elizabeth Tilney'].map(id)));
  descent('Margaret Tudor','James V of Scotland','Mary, Queen of Scots','James VI and I');
  descent('Margaret Tudor','Margaret Douglas','Henry Stuart, Lord Darnley','James VI and I');
  assert.deepEqual([...compare('James VI and I','Margaret Tudor','Margaret Tudor').pathCounts],[2,1]);
  assert.ok(compare('Catherine of Aragon','Henry VII').common.has(id('John of Gaunt')));
});

test('Coburg, Hesse and Prussian lines survive either import order without assuming disputed paternity', () => {
  for (const keys of [['britain'],['romanov'],['britain','romanov'],['romanov','britain']]) {
    const {tree,id,descent,compare} = historicalFamilies(...keys);
    const graph = api.treeKinshipGraph(tree);
    for (const grandparent of ['Francis, Duke of Saxe-Coburg-Saalfeld','Countess Augusta Reuss of Ebersdorf']) {
      descent(grandparent,'Victoria of Saxe-Coburg-Saalfeld','Queen Victoria');
      descent(grandparent,'Ernest I, Duke of Saxe-Coburg and Gotha','Prince Albert');
    }
    assert.equal(graph.expected(id('Queen Victoria'),id('Prince Albert')),1/8);
    descent('Princess Mary of Great Britain','Prince Charles of Hesse-Kassel',
      'Princess Louise Caroline of Hesse-Kassel','Christian IX of Denmark','Alexandra of Denmark','George V');
    descent('Princess Mary of Great Britain','Prince Frederick of Hesse-Kassel',
      'Prince William of Hesse-Kassel','Louise of Hesse-Kassel','Maria Feodorovna (Dagmar of Denmark)','Nicholas II of Russia');
    const cousins = compare('George V','Nicholas II of Russia');
    assert.equal(cousins.labels[0].term,'maternal first cousin');
    assert.equal(graph.expected(id('George V'),id('Nicholas II of Russia')),
      keys.includes('britain') ? 36228491/268435456 : 17689/131072);
    descent('Frederick William III of Prussia','Alexandra Feodorovna (Charlotte of Prussia)','Alexander II of Russia');
    descent('Frederick William III of Prussia','Wilhelm I, German Emperor','Frederick III, German Emperor');
    descent('Louis II, Grand Duke of Hesse','Prince Charles of Hesse and by Rhine');
    for (const child of ['Prince Alexander of Hesse','Maria Alexandrovna of Russia (Marie of Hesse)']) {
      assert.deepEqual([...graph.birthParents.get(id(child))],[id('Princess Wilhelmine of Baden')]);
    }
  }
});

test('both monarchies record the twelve marriages once, individually and in either import order', () => {
  for (const keys of [['britain'],['spain'],['britain','spain'],['spain','britain']]) {
    const {tree,people,marriage,compare} = historicalFamilies(...keys);
    assert.equal(people.size,tree.people.length);
    assert.deepEqual(tree.matched,keys.length === 2 ? {people:430,families:258} : undefined);
    marriage(1170,'Eleanor of England','Alfonso VIII of Castile');
    marriage(1191,'Richard I','Berengaria of Navarre');
    assert.deepEqual(marriage(1254,'Edward I','Eleanor of Castile').sort(),
      keys.includes('britain') ? ['Edward II','Elizabeth of Rhuddlan'] : ['Edward II']);
    marriage(1371,'John of Gaunt','Constance of Castile');
    marriage(1372,'Edmund of Langley, Duke of York','Isabella of Castile, Duchess of York');
    marriage(1388,'Catherine of Lancaster','Henry III of Castile');
    marriage(1403,'Henry IV','Joan of Navarre, Queen of England');
    marriage(1501,'Arthur, Prince of Wales','Catherine of Aragon');
    marriage(1509,'Henry VIII','Catherine of Aragon');
    assert.deepEqual(marriage(1554,'Philip II of Spain','Mary I'),[]);
    assert.ok(people.get('Philip II of Spain').facts.includes('King of England and Ireland 1554–1558'));
    marriage(1906,'Victoria Eugenie of Battenberg','Alfonso XIII');
    marriage(1909,'Princess Beatrice of Saxe-Coburg and Gotha','Alfonso de Orleans y Borbón');
    for (const [key,child,count] of [['britain','Charles III',2],['spain','Felipe VI of Spain',3]]) {
      if (keys.includes(key)) assert.equal(compare(child,'Queen Victoria','Queen Victoria').pathCounts[0],count);
    }
  }
});

test('all shortest in-law routes survive in each historical tree', () => {
  for (const [key,a,b,via] of [
    ['britain','Henry VIII','Charles Brandon, 1st Duke of Suffolk',
      ['Mary Tudor, Queen of France','Henry VII','Elizabeth of York']],
    ['spain','Christian II of Denmark','Charles V, Holy Roman Emperor',
      ['Isabella of Austria, Queen of Denmark','Philip I of Castile (Philip the Handsome)',
        'Joanna I of Castile (Joanna the Mad)']],
    ['kennedy','Mary L. Kennedy','Mary Augusta Hickey',['Patrick Kennedy','Bridget Murphy','P. J. Kennedy']],
    ['romanov','Charles Frederick, Duke of Schleswig-Holstein-Gottorp','Elizabeth I of Russia',
      ['Anna Petrovna of Russia','Peter the Great','Catherine I of Russia']]
  ]) {
    const {id,compare} = historicalFamilies(key);
    for (const view of [compare(a,b),compare(b,a)]) {
      assert.equal(view.common.size,0);
      assert.deepEqual(new Set(view.people),new Set([a,b,...via].map(id)));
      assert.equal(view.edges.length,via.length+2);
      assert.equal(view.edges.filter(([,,n]) => n === 1).length,via.length === 2 ? 2 : 4);
    }
  }
});

test('the merged pedigree connects the Greek, Prussian, Danish, Battenberg and Hanoverian lines', () => {
  const {tree,id,compare,descent} = historicalFamilies('spain','britain');
  const a = 'Felipe VI of Spain', b = 'Charles III';
  const all = compare(a,b);
  assert.equal(all.ancestors.size,118);
  assert.equal(all.people.size,480);
  assert.equal(all.edges.length,735);
  assert.ok(all.people.has(id('Duchess Maria Dorothea of Württemberg')));
  const {families} = api.diagramFamilies(tree);
  const shown = api.withDocumentedPartners(all,families);
  const addedChildren = shown.edges.filter(([,child,n]) => n === 1 && !all.people.has(child));
  assert.equal(addedChildren.length,18);
  for (const child of ['Maria Antonia of Naples and Sicily','Constance of Castile, Queen of France',
    'Mariana of Austria','Margaret Theresa of Spain','Isabella of Aragon, Queen of Portugal',
    'Eleanor of Austria','Maria of Aragon, Queen of Castile','Maria Luisa of Savoy',
    'Edward, the Black Prince']) {
    const parents = edges => new Set(edges.filter(([,c,n]) => n === 1 && c === id(child)).map(([p]) => p));
    assert.deepEqual(parents(addedChildren),parents(tree.links));
  }
  for (const ancestor of ['Queen Victoria','Prince Albert']) {
    const focus = compare(a,b,ancestor);
    assert.deepEqual([...focus.pathCounts],[3,2]);
    assert.deepEqual([...focus.common],[id(ancestor)]);
    assert.equal(focus.labels.length,3);
    for (const label of focus.labels) {
      assert.deepEqual([...label.ancestors],[id(ancestor)]);
      assert.deepEqual([...label.via],[ancestor]);
      assert.ok(label.description.endsWith(' via ' + ancestor));
    }
    assert.equal(focus.people.size,22);
    assert.equal(focus.edges.length,24);
    const contextual = api.withDocumentedPartners(focus,families);
    assert.deepEqual([...contextual.pathCounts],[3,2]);
    assert.ok(contextual.edges.every(([,child,n]) => !n || focus.people.has(child)));
  }
  for (const [ancestor,term] of [['George I of Greece','maternal second cousin once removed'],
    ['Prince Alexander of Hesse','paternal third cousin once removed'],['George III','paternal fifth cousin once removed']]) {
    assert.equal(compare(a,b,ancestor).labels[0].term,term);
  }
  assert.deepEqual([...compare(a,b,'George III').pathCounts],[4,3]);
  assert.ok(compare(a,b,'George III').labels.some(label => label.term === 'maternal sixth cousin'));
  assert.deepEqual([...compare(a,b,'Christian IX of Denmark').pathCounts],[2,2]);
  descent('Victoria, Princess Royal','Sophia of Prussia','Paul I of Greece','Queen Sofía of Spain',a);
  descent('Victoria, Princess Royal','Wilhelm II','Victoria Louise of Prussia','Frederica of Hanover','Queen Sofía of Spain');
  descent('George III','Ernest Augustus I of Hanover','George V of Hanover','Ernest Augustus, Crown Prince of Hanover',
    'Ernest Augustus, Duke of Brunswick','Frederica of Hanover');
  descent('Louise of Hesse-Kassel','Princess Thyra of Denmark','Ernest Augustus, Duke of Brunswick');
  descent('Christian IX of Denmark','Alexandra of Denmark','George V','George VI','Elizabeth II',b);
  descent('Olga Constantinovna of Russia','Prince Andrew of Greece and Denmark','Prince Philip',b);
  descent('George I of Greece','Constantine I of Greece','Paul I of Greece');
  descent('Julia Hauke','Prince Louis of Battenberg','Princess Alice of Battenberg','Prince Philip');
  descent('Julia Hauke','Prince Henry of Battenberg','Victoria Eugenie of Battenberg','Infante Juan, Count of Barcelona',
    'Juan Carlos I of Spain',a);
  descent('Isabella II of Spain','Infanta Eulalia, Duchess of Galliera','Alfonso de Orleans y Borbón');
  descent('Queen Victoria','Prince Alfred','Princess Beatrice of Saxe-Coburg and Gotha');
});

test('medieval reconnections keep namesakes, successive spouses and distinct mothers separate', () => {
  const {compare,marriage,descent} = historicalFamilies('britain','spain');
  const catholic = 'Isabella I of Castile, the Catholic';
  assert.equal(compare('Edward I','Eleanor of Castile','Henry II').labels[0].term,'paternal second cousin once removed');
  assert.deepEqual(marriage(1237,'Ferdinand III of Castile','Joan of Dammartin'),['Eleanor of Castile']);
  assert.deepEqual(marriage(1219,'Ferdinand III of Castile','Elisabeth of Swabia'),['Alfonso X of Castile, the Wise','Manuel of Castile']);
  descent('Peter of Castile','Constance of Castile','Catherine of Lancaster','John II of Castile',catholic);
  descent('María de Padilla','Isabella of Castile, Duchess of York','Richard of Conisburgh, Earl of Cambridge',
    'Richard, Duke of York','Edward IV','Elizabeth of York');
  descent('John of Gaunt','Philippa of Lancaster','John, Constable of Portugal','Isabella of Portugal, Queen of Castile',catholic);
  assert.equal(compare(catholic,'John of Gaunt','John of Gaunt').pathCounts[0],2);
  assert.deepEqual([...compare('Philip II of Spain','Mary I',catholic).pathCounts],[2,1]);
  descent('Ramon Berenguer IV, Count of Barcelona','Alfonso II of Aragon','Alfonso II, Count of Provence',
    'Ramon Berenguer V, Count of Provence','Eleanor of Provence','Edward I');
  marriage(1243,'Richard of Cornwall','Sancha of Provence');
  marriage(1251,'Margaret of England','Alexander III of Scotland');
  descent('García Ramírez of Navarre','Sancho VI of Navarre','Blanche of Navarre, Countess of Champagne',
    'Theobald I of Navarre','Henry I of Navarre','Joan I of Navarre','Louis X of France','Joan II of Navarre',
    'Charles II of Navarre','Joan of Navarre, Queen of England');
  descent('Sancha of Castile, Queen of Navarre','Berengaria of Navarre');
  marriage(1276,'Edmund Crouchback','Blanche of Artois');
  descent('Blanche of Artois','Henry, 3rd Earl of Lancaster','Henry of Grosmont, Duke of Lancaster','Blanche of Lancaster');
  const older = 'Margaret of France, wife of Henry the Young King', younger = 'Margaret of France, wife of Edward I';
  descent('Alfonso VII of León and Castile','Constance of Castile, Queen of France',older);
  marriage(1160,'Henry the Young King',older);
  assert.deepEqual(marriage(1274,'Philip III of France','Marie of Brabant'),[younger]);
  marriage(1299,'Edward I',younger);
  descent('James I of Aragon, the Conqueror','Isabella of Aragon, Queen of France','Philip IV of France',
    'Isabella of France','Edward III');
});

test('the Reyes Católicos appear on both sides of Felipe II’s family', () => {
  const demo = readGedcom(read('examples/royals/spain.ged'),{strict:true});
  const graph = api.treeKinshipGraph(demo);
  const id = name => demo.people.find(p => p.name === name).id;
  const isabel = id('Isabel I de Castilla, la Católica');
  const fernando = id('Fernando II de Aragón, el Católico');
  const juana = id('Juana I de Castilla (Juana la Loca)');
  const felipe = id('Felipe I de Castilla (Felipe el Hermoso)');
  const carlos = id('Carlos I de España (Carlos V)');
  const children = (a,b) => demo.families.find(f => f.partners.includes(a) && f.partners.includes(b)).children;
  const royalChildren = children(isabel,fernando);
  assert.equal(royalChildren.length,5);
  assert.ok(royalChildren.includes(juana));
  assert.ok(royalChildren.includes(id('Catalina de Aragón')));
  const siblings = children(juana,felipe);
  assert.equal(siblings.length,6);
  assert.ok(siblings.includes(carlos));
  assert.ok(children(carlos,id('Isabel de Portugal')).includes(id('Felipe II')));
  assert.ok(children(id('Enrique VIII de Inglaterra'),id('Catalina de Aragón')).includes(id('María I de Inglaterra')));
  for (const [ancestor,sex,relation] of [[isabel,'F','great-grandmother'],[fernando,'M','great-grandfather']]) {
    const paths = api.compareKinship(id('Felipe II'),ancestor,graph,sex,'all-paths');
    assert.deepEqual(new Set(paths.labels.filter(l => !l.down).map(l => l.term)),
      new Set(['paternal '+relation,'maternal '+relation]));
  }
});

test('Philip and Mary retain their close ancestry and gain the more distant British paths in either order', () => {
  for (const keys of [['spain'],['britain'],['spain','britain'],['britain','spain']]) {
    const {tree,id,descent,marriage} = historicalFamilies(...keys);
    const graph = api.treeKinshipGraph(tree);
    const philip = 'Philip II of Spain', mary = 'Mary I';
    const manuel = 'Manuel I of Portugal', beatrice = 'Beatrice of Portugal, Duchess of Viseu';
    const isabella = 'Isabella of Portugal, Queen of Castile';
    assert.deepEqual(marriage(1424,'John, Constable of Portugal','Isabella of Barcelos'),[isabella,beatrice]);
    descent(beatrice,manuel,'Isabella of Portugal',philip);
    descent(isabella,'Isabella I of Castile, the Catholic','Catherine of Aragon',mary);
    descent('Henry VII','Henry VIII',mary);
    descent('Elizabeth of York','Henry VIII',mary);
    descent('John the Fearless','Philip the Good','Charles the Bold','Mary of Burgundy');
    descent('John the Fearless','Agnes of Burgundy','Isabella of Bourbon, Countess of Charolais','Mary of Burgundy');
    // Count positions before deduplication so a collapsed branch cannot hide a missing parent.
    for (const [person,depth] of [[philip,6],[mary,5]]) {
      let generation = [id(person)];
      for (let i = 1; i <= depth; i++) {
        generation = generation.flatMap(child => graph.birthParents.get(child) || []);
        assert.equal(generation.length,2 ** i,person);
      }
      assert.equal(new Set(generation).size,30);
    }
    // Independent calculation on the recorded parents using exact rational arithmetic.
    const numerator = keys.includes('britain') ? 1484919454103 : 1481184701199;
    assert.equal(graph.expected(id(philip),id(mary)),numerator / 8796093022208);
  }
});

test('the Austrian and Portuguese siblings reconnect later Spanish generations', () => {
  const {descent,marriage} = historicalFamilies('spain');
  descent('Charles II of Inner Austria','Margaret of Austria, Queen of Spain','Philip IV of Spain','Charles II of Spain');
  descent('Charles II of Inner Austria','Ferdinand II, Holy Roman Emperor','Ferdinand III, Holy Roman Emperor',
    'Mariana of Austria','Charles II of Spain');
  assert.deepEqual(marriage(1708,'John V of Portugal','Maria Anna of Austria, Queen of Portugal'),
    ['Barbara of Portugal, Queen of Spain','Joseph I of Portugal','Pedro III of Portugal']);
});

test('Felipe V descends from Felipe II through both paternal grandparents and through Savoy', () => {
  const demo = readGedcom(read('examples/royals/spain.ged'),{strict:true});
  const id = name => demo.people.find(person => person.name === name).id;
  const king = id('Felipe II');
  const marriages = demo.families.filter(f => f.partners.includes(king));
  assert.equal(marriages.length,4);
  const english = marriages.find(f => f.partners.includes(id('María I de Inglaterra')));
  assert.deepEqual(english.marriages,['Marriage 1554']);
  assert.deepEqual(english.children,[]);
  const graph = api.treeKinshipGraph(demo);
  const direct = api.compareKinship(id('Felipe V'),king,graph,'M','nearest');
  assert.deepEqual(new Set(direct.people),new Set(['Felipe II','Felipe III','Felipe IV',
    'Ana de Austria, reina de Francia','Luis XIV de Francia','María Teresa de Austria',
    'Luis, el Gran Delfín','Felipe V','Catalina Micaela de Austria','Víctor Amadeo I de Saboya',
    'Enriqueta Adelaida de Saboya','María Ana Victoria de Baviera'].map(id)));
  // Felipe II’s last wife was also his niece. The full view includes her ancestors.
  const comparison = api.compareKinship(id('Felipe V'),king,graph,'M','all-paths');
  assert.equal(comparison.people.size,253);
  for (const ancestor of [...direct.people,
    ...['Ana de Austria, reina de España','María de Austria, emperatriz','Maximiliano II de Habsburgo',
      'Carlos I de España (Carlos V)','Isabel de Portugal','Fernando I de Habsburgo',
      'Felipe I de Castilla (Felipe el Hermoso)','Juana I de Castilla (Juana la Loca)',
      'María de Aragón, reina de Portugal','Isabel I de Castilla, la Católica',
      'Fernando II de Aragón, el Católico','Enrique IV de Francia','Luis XIII de Francia',
      'Isabel de Borbón','Leonor Plantagenet','Sancho III de Pamplona, el Mayor'].map(id)]) {
    assert.ok(comparison.people.has(ancestor));
  }
  assert.equal(comparison.labels[0].term,'paternal 3rd great-grandfather');
  assert.deepEqual(new Set(graph.birthParents.get(id('Carlos II'))),
    new Set([id('Felipe IV'),id('Mariana de Austria')]));
  assert.equal(graph.children.get(id('Carlos II'))?.length || 0,0);
});

test('royal trees retain multiple lines of descent and intermarriage', () => {
  function relationships(treeName, first, second) {
    const demo = readGedcom(read('examples/royals/'+treeName+'.ged'));
    const [a,b] = [first,second].map(name => demo.people.find(person => person.name === name));
    const graph = api.treeKinshipGraph(demo);
    return api.compareKinship(a.id,b.id,graph,b.sex,'all-paths').labels.map(label => label.term);
  }
  assert.ok(relationships('romanov','Николай II','Георг V').includes('maternal first cousin'));
  assert.ok(relationships('romanov','Михаил Фёдорович Романов','Фёдор I Иоаннович').includes('paternal first cousin once removed'));
  assert.ok(relationships('romanov','Ирина Феликсовна Юсупова','Николай II').includes('maternal great-uncle'));
  assert.ok(relationships('spain','Luis XIV de Francia','María Teresa de Austria').includes('double first cousin'));
  const froilan = 'Felipe Juan Froilán de Marichalar y Borbón';
  assert.ok(relationships('spain',froilan,'Victoria Federica de Marichalar y Borbón').includes('sister'));
  assert.ok(relationships('spain',froilan,'Leonor, princesa de Asturias').includes('maternal first cousin'));
  assert.ok(relationships('spain',froilan,'Irene Urdangarin y Borbón').includes('maternal first cousin'));
  assert.ok(relationships('spain','Elena de Borbón','Jaime de Marichalar').includes('former husband'));
  assert.ok(relationships('spain','Cristina de Borbón','Iñaki Urdangarin').includes('former husband'));
  const uk = relationships('britain','Charles III','Queen Victoria');
  assert.ok(uk.includes('paternal 3rd great-grandmother'));
  assert.ok(uk.includes('maternal 3rd great-grandmother'));
  assert.ok(relationships('spain','Isabel II','Francisco de Asís de Borbón').includes('double first cousin'));
  assert.ok(relationships('spain','Felipe VI','Victoria del Reino Unido').includes('paternal 3rd great-grandmother'));
});

test('royal cards fit each relationship on one row and can show the count or the full list', () => {
  const demo = readGedcom(read('examples/royals/spain.ged'), {strict:true});
  const graph = api.treeKinshipGraph(demo);
  const byName = name => demo.people.find(person => person.name === name);
  const nameFor = id => demo.people.find(person => person.id === id)?.name;
  const context = {measureText: text => ({width:text.length*7})};
  const renderer = vm.createContext({
    document:{createElement: () => ({getContext: () => context})},
    treeCardLines:api.treeCardLines, wrapTreeSvgText:api.wrapTreeSvgText, uiMessage:api.uiMessage,
    treeSvgElement:(tag, attrs, text) => ({
      tag, ...attrs, text, children:[], classList:{add() {}}, setAttribute() {},
      append(...nodes) { this.children.push(...nodes); }
    })
  });
  vm.runInContext(read('scripts/cards.js'), renderer);
  const makeCard = renderer.cardFactory(new Set());
  function cardFor(first, second, showAll = false) {
    const person = byName(second);
    const {labels} = api.compareKinship(byName(first).id, person.id, graph, person.sex, 'all-paths', nameFor);
    const anchor = byName(first).id;
    const visible = showAll ? labels : api.kinshipCardIndex(anchor,graph)
      .preview(person.id,person.sex,nameFor,api.ancestryPaths(anchor,graph,true));
    const {node,width,height} = makeCard(person, 'basic', true, visible, true, showAll);
    const rows = node.children.find(child => child.class === 'card-content').children;
    const button = rows.find(row => row.class === 'kinship-button');
    const terms = (button ? button.children : rows).filter(row => row.class === 'kinship-label');
    const expected = showAll ? labels : labels.slice(0, 1);
    const seen = new Set(), repeated = new Set();
    for (const {term} of expected) {
      if (seen.has(term)) repeated.add(term);
      seen.add(term);
    }
    assert.deepEqual(Array.from(terms, row => row.text),
      Array.from(expected, label => repeated.has(label.term) ? label.description : label.term));
    if (showAll) assert.equal(button, undefined);
    for (const row of terms) assert.ok(width >= context.measureText(row.text).width + 16);
    const [term] = terms;
    const count = term.children[0]?.text || '';
    assert.ok(width >= context.measureText(term.text + count).width + 16);
    if (button) {
      assert.equal(button.role, 'button');
      assert.equal(button.tabindex, 0);
      assert.equal(button['aria-haspopup'], 'dialog');
      assert.ok(button['aria-label'].includes('All relationships (' + labels.length + ')'));
    }
    return {labels, term:term.text, count, button, height, names:rows.filter(row => row.class === 'name'),
      routes:terms.map(row => row.text).join('\n')};
  }
  const mary = cardFor('Felipe II', 'María I de Inglaterra');
  assert.equal(mary.term, 'late wife');
  assert.equal(mary.count, '+732');
  assert.equal(mary.labels[1].term, 'paternal first cousin once removed');
  const felipe = cardFor('Juan Carlos I', 'Felipe V');
  assert.equal(felipe.term, 'paternal 6th great-grandfather');
  assert.equal(felipe.count, '+1889');
  assert.equal(felipe.labels[1].term, 'paternal 7th great-grandfather');
  const maria = cardFor('Fernando VII', 'María Luisa de Borbón y Sajonia');
  assert.equal(maria.term, 'paternal aunt');
  assert.equal(maria.names.length, 1);
  assert.equal(maria.count, '+1797');
  assert.match(maria.labels[1].description, /maternal first cousin once removed .*via Felipe V and Isabel de Farnesio/);
  const expanded = cardFor('Fernando VII', 'María Luisa de Borbón y Sajonia', true);
  assert.equal(expanded.count, '');
  assert.ok(expanded.height > maria.height);
  assert.match(expanded.routes, /via Víctor Amadeo I de Saboya and Cristina de Francia/);
  assert.equal(cardFor('Juan Carlos I', 'Isabel II').count, '+2719');
  const isabel = cardFor('Juan Carlos I', 'Isabel II', true);
  assert.equal(isabel.labels.length, 2720);
  assert.match(isabel.routes, /via Carlos IV and María Luisa de Parma/);
  assert.match(isabel.routes, /via Francisco I de las Dos Sicilias and María Isabel de Borbón/);
  const alfonso = cardFor('Juan Carlos I', 'Alfonso XIII');
  assert.equal(alfonso.button, undefined);
  assert.equal(alfonso.count, '');
});

test('a coat of arms has its own slot and belongs only to its explicit links', () => {
  const {cardImages} = vm.runInNewContext(read('scripts/cards.js') + '\n;({cardImages})');
  const ged = `0 HEAD
1 GEDC
2 VERS 7.0
0 @A@ INDI
1 NAME Ana /Vega/
1 FAMS @F@
1 OBJE @A1@
1 OBJE @P1@
1 OBJE @P2@
1 OBJE @P3@
1 OBJE @P4@
0 @B@ INDI
1 NAME Alex /Vega/
1 FAMS @F@
1 OBJE @P1@
0 @F@ FAM
1 WIFE @A@
1 HUSB @B@
1 MARR
2 OBJE @P1@
3 _GENEALIB_ROLE ARMS
0 @A1@ OBJE
1 FILE shield.png
1 _GENEALIB_ROLE ARMS
0 @P1@ OBJE
1 FILE group.png
2 TITL Coat of arms
0 @P2@ OBJE
1 FILE two.png
0 @P3@ OBJE
1 FILE three.png
0 @P4@ OBJE
1 FILE four.png
0 TRLR`;
  const {people:[a,b],families:[couple]} = readGedcom(ged,{strict:true});
  for (const record of [a,b,couple]) for (const item of record.media) item.url = item.path;
  const pictures = (...args) => Array.from(cardImages(...args),m=>m.url);
  assert.deepEqual(pictures(a,true,true),['group.png','two.png','three.png','shield.png']);
  assert.deepEqual(pictures(a,false,true),['shield.png']);
  assert.deepEqual(pictures(a,true,false),['group.png','two.png','three.png']);
  assert.deepEqual(pictures(a,false,false),[]);
  assert.deepEqual(pictures(b,false,true),[]);
  assert.deepEqual(pictures(couple,false,true),['group.png']);
  assert.deepEqual(pictures(couple,true,false),[]);
  assert.equal(api.treeExportOptions('SVG','shown','basic').portraitMode,true);
});

test('a confirmed place leaves only the approximate date highlighted on its own event', () => {
  const input = `0 HEAD
1 GEDC
2 VERS 7.0
0 @A@ INDI
1 NAME Robin
1 BIRT
2 DATE ABT 1800
2 PLAC Pine Hill
3 SNOTE @OTHER@
3 SNOTE @LLOC_CONFIRMAT@
1 DEAT
2 DATE 1870
2 PLAC Pine Hill
3 SNOTE @LLOC_CONFIRMAT@
1 RESI
2 DATE ABT 1830
2 PLAC Pine Hill
0 @OTHER@ SNOTE A different note
0 @LLOC_CONFIRMAT@ SNOTE Confirmed place
0 TRLR`;
  const context = {measureText:text => ({width:text.length*8})};
  const renderer = vm.createContext({
    document:{createElement:() => ({getContext:() => context})},
    treeCardLines:api.treeCardLines, wrapTreeSvgText:api.wrapTreeSvgText,
    treeSvgElement:(tag, attrs, text) => ({
      tag, ...attrs, text, children:[], classList:{add() {}}, setAttribute() {},
      append(...nodes) { this.children.push(...nodes); },
      replaceChildren(...nodes) { this.children = nodes; }
    })
  });
  vm.runInContext(read('scripts/cards.js'),renderer);
  const makeCard = renderer.cardFactory(new Set());
  for (const source of [input, [sample,input]]) {
    const person = readGedcom(source,{strict:true}).people.find(p => p.name === 'Robin');
    for (const view of ['basic','dates-places','detailed']) {
      for (const compact of [false,true]) {
        const {node} = makeCard(person,view,compact);
        const facts = node.children[1].children.filter(row => row.class.startsWith('fact'));
        const [prefix,date,suffix] = facts[0].children;
        assert.equal(facts[0].class,'fact');
        assert.equal(prefix,'✳ ');
        assert.equal(date.tag,'tspan');
        assert.equal(date.class,'approximate');
        assert.equal(date.text,'≈ 1800');
        assert.equal(suffix, view === 'basic' ? '' : ', Pine Hill');
        if (view === 'basic') continue;
        assert.ok(!facts.some(row => row.text === 'Hill'));
        const residence = facts.findIndex(row => row.text.startsWith('Residence'));
        assert.ok(residence > 0);
        assert.ok(facts.slice(1,residence).every(row => !row.class.includes('approximate') && !row.children.length));
        assert.ok(facts.slice(residence).every(row => row.class.includes('approximate')));
      }
    }
  }
});

test('a font change remeasures names, relationships, facts, family labels and pedigree codes', () => {
  const fonts = new Set();
  const context = {measureText(text) {
    fonts.add(this.font);
    return {width:text.length * (this.font.includes('Verdana') ? 12 : 8)};
  }};
  const renderer = vm.createContext({
    document:{createElement:() => ({getContext:() => context})},
    treeCardLines:api.treeCardLines, wrapTreeSvgText:api.wrapTreeSvgText,
    treeSvgElement:(tag, attrs, text) => ({
      tag, ...attrs, text, children:[], classList:{add() {}}, setAttribute() {},
      append(...nodes) { this.children.push(...nodes); }
    })
  });
  for (const file of ['pedigree','cards']) vm.runInContext(read('scripts/'+file+'.js'),renderer);
  const standard = renderer.cardFactory(new Set());
  const chosen = renderer.cardFactory(new Set(), 'Verdana, sans-serif');
  const person = {name:'Alex Park', basic:['1900'], sex:'F'};
  const code = {name:'A12', sex:'F'};
  const width = standard(person,'basic',true).width;
  assert.equal(standard(code,'pedigree').node['data-label-height'],0);
  assert.deepEqual([...fonts],['15px Georgia, serif','12px Inter, sans-serif','17px Georgia, serif']);
  fonts.clear();
  assert.ok(chosen(person,'basic',true,[{term:'aunt'}]).width > width);
  assert.ok(chosen(code,'pedigree').node['data-label-height'] > 0);
  assert.deepEqual([...fonts],['13px Verdana, sans-serif','15px Verdana, sans-serif',
    '12px Verdana, sans-serif','17px Verdana, sans-serif']);
  fonts.clear();
  chosen({basic:['Marriage']},'basic',true);
  assert.deepEqual([...fonts],['12px Verdana, sans-serif']);
});

test('the first PDF export waits for embedded fonts even without a legend or profiles', async () => {
  const renderer = vm.createContext({});
  vm.runInContext(read('scripts/tree_pdf.js'), renderer);
  let ready = false;
  renderer.loadTreePdfFonts = async () => {
    await Promise.resolve();
    ready = true;
  };
  renderer.treeExportDrawing = () => {
    assert.ok(ready);
    return {drawing:{}, width:400, height:300};
  };
  renderer.styleTreePdf = () => {};
  renderer.treePdfDocument = async () => ({svg:async () => {}, output:type => type});
  assert.equal(await renderer.makeTreePdf({getAttribute:() => null}, null, null, null), 'blob');
});

test('SVG and PDF pass the same font to diagram layout and label rendering', async () => {
  const font = 'Arial, sans-serif';
  const source = {getAttribute:name => name === 'font-family' ? font : null};
  const drawing = {setAttribute() {}, prepend() {}};
  const renderer = vm.createContext({Blob, viewerLanguage:'en',
    document:{getElementById:() => ({textContent:''})},
    XMLSerializer:class { serializeToString() { return '<svg/>'; } }
  });
  for (const file of ['tree_export','tree_pdf']) vm.runInContext(read('scripts/'+file+'.js'),renderer);
  const fonts = [];
  renderer.treeSvgElement = () => ({});
  renderer.treeExportDrawing = (tree, images, legend, family) => {
    fonts.push(family);
    return {drawing,width:400,height:300};
  };
  renderer.joinVectorNames = renderer.styleTreePdf = (chart, family) => fonts.push(family);
  renderer.loadTreePdfFonts = async () => {};
  renderer.treePdfDocument = async () => ({svg:async () => {}, output() {}});
  renderer.makeTreeSvg(source,'Example');
  await renderer.makeTreePdf(source);
  assert.deepEqual(fonts,[font,font,font,font]);
});

test('PDF card text fits the embedded font with padding and preserves short lines', () => {
  const name = 'María Luisa de Borbón y Sajonia';
  const widths = new Map([[name,248], ['paternal aunt',78], ['maternal first cousin once removed',240]]);
  const lines = Array.from(widths, ([textContent]) => ({textContent, style:{}}));
  const context = {
    measureText(text) {
      assert.equal(this.fontKerning, 'none');
      assert.equal(this.font, text === name ? '15px tree-serif' : '12px tree-sans');
      return {width:widths.get(text)};
    }
  };
  const renderer = vm.createContext({
    document:{createElement:() => ({getContext:() => context})},
    getComputedStyle:line => line.textContent === name
      ? {fontSize:'15px',fontFamily:'tree-serif'} : {fontSize:'12px',fontFamily:'tree-sans'}
  });
  vm.runInContext(read('scripts/tree_pdf.js'), renderer);
  const card = {
    querySelector:() => ({getAttribute:() => '232'}),
    querySelectorAll:() => lines
  };
  renderer.fitTreePdfCardText({querySelectorAll:() => [card]});
  assert.equal(parseFloat(lines[0].style.fontSize), 15 * 216 / 248);
  assert.equal(lines[1].style.fontSize, undefined);
  assert.equal(parseFloat(lines[2].style.fontSize), 12 * 216 / 240);
  // Pedigree reserves the full name width outside the smaller symbol.
  card.dataset = {pedigreeWidth:'132',labelHeight:'46'};
  renderer.fitTreePdfCardText({querySelectorAll:() => [card]});
  assert.equal(parseFloat(lines[0].style.fontSize), 15 * 124 / 248);
});

test('custom-font PDF search text follows the drawing scale and print margins', async () => {
  const renderer = vm.createContext({});
  vm.runInContext(read('scripts/tree_pdf.js'),renderer);
  const chart = {viewBox:{baseVal:{width:400}}};
  const labels = [{value:'Ποσειδώνας',x:20,y:60,width:120,size:16}];
  renderer.styleTreePdf = (_,font) => font ? labels : [];
  const written = [];
  const pdf = {
    async svg() {},
    setFont(name) { assert.equal(name,'tree-sans'); },
    setFontSize(size) { this.size = size; },
    getTextWidth() { return this.size * 6; },
    text(value,x,y,options) { written.push({value,x,y,size:this.size,...options}); }
  };
  await renderer.drawTreePdf(pdf,chart,'Verdana',{x:18,y:30,width:200,height:150});
  await renderer.drawTreePdf(pdf,chart,'Georgia');
  await renderer.drawTreePdf(pdf,chart,null);
  assert.deepEqual(written,[
    {value:'Ποσειδώνας',x:28,y:60,size:8,renderingMode:'invisible',horizontalScale:1.25},
    {value:'Ποσειδώνας',x:20,y:60,size:16,renderingMode:'invisible',horizontalScale:1.25}
  ]);
});

test('PDF preserves portrait and document credits when combining the four historical samples', async () => {
  const tree = readGedcom(['spain','britain','romanov','kennedy'].map(historical),{strict:true,language:'en'});
  const images = new Map();
  for (const record of [...tree.people,...tree.families]) {
    for (const item of [...record.media,...record.notes.flatMap(note => note.media)]) {
      const credit = item.title + ' | ' + item.refs.join(' – ');
      images.set(item.path, {credit:credit + (item.role === 'arms' ? ' to PNG' : ' to JPEG')});
    }
  }
  const renderer = vm.createContext({jspdf:require('../scripts/vendor/jspdf.umd.min.js'), treeImageCredits:api.treeImageCredits});
  vm.runInContext(read('scripts/tree_pdf.js'),renderer);
  renderer.loadTreePdfFonts = async () => [];
  const pdf = await renderer.treePdfDocument('a4','portrait',images);
  const output = Buffer.from(pdf.output('arraybuffer')).toString('latin1');
  const subject = output.match(/\/Subject \(([\s\S]*?)\)\n\//)[1].replace(/\\([()\\])/g,'$1');
  const credits = api.treeImageCredits(images);
  assert.equal(images.size,714);
  assert.ok(credits.includes('curid=3955930 / Public domain / Cropped WebP thumbnail to PNG'));
  assert.ok(credits.includes('Magna Carta, 1215 | British Library'));
  assert.ok(credits.includes('Marriage contract of Anne and James, 1589 | Rigsarkivet'));
  assert.ok(credits.includes('Robert F. Kennedy Jr. | '));
  assert.ok(credits.length > 65536);
  assert.equal(new TextDecoder('utf-16be').decode(Buffer.from(subject,'latin1')),credits);
});

test('portrait credits follow the exported selection only', () => {
  const images = new Map([['a',{credit:'First'}],['b',{}],['c',{credit:'Last'}],['crop',{credit:'First'}]]);
  assert.equal(api.treeImageCredits(images),'First\nLast');
  assert.equal(api.treeImageCredits(new Map([['local',{}]])),'');
  assert.equal(api.treeImageCredits(null),'');
});

test('uses the same parser for 5.5.1, BOM, CRLF and continued notes', () => {
  const input = '\uFEFF0 HEAD\r\n1 GEDC\r\n2 VERS 5.5.1\r\n0 @user-42@ INDI\r\n1 NAME /Test/\r\n1 NOTE One\r\n2 CONC two\r\n2 CONT three\r\n0 TRLR';
  const person = readGedcom(input, {strict:true}).people[0];
  assert.equal(person.notes[0].text,'Onetwo\nthree');
  assert.equal(person.name,'Test');
  assert.equal(person.id,'person-0');
});

test('nicknames stay in the name and picker with literal punctuation and no duplicates', () => {
  const text = sample
    .replace('Pine /Cloudsprig/', 'Pine /Cloudsprig/\n2 NICK Pip?')
    .replace('Wren /Starpetal/', '(Bird?) Wren /Starpetal/\n2 NICK Bird?')
    .replace('Reed /Cloudsprig/', 'Reed Leaf /Cloudsprig/ Jr.\n2 NICK Bee\n2 NICK (Bud)\n2 NICK Bee')
    .replace('Fern /Cloudsprig/', 'Fern (Fay or Fawn?) /Cloudsprig?/')
    .replace('Lark /Dewbell/', 'Lark (Lumi/Lu) /Dewbell/\n2 NICK Lu')
    .replace('Kite /Cloudsprig/', '\n2 GIVN Kite\n2 NICK Sky\n2 SURN Dewbell');
  const result = readGedcom(text,{strict:true});
  assert.deepEqual(result.people.slice(0,6).map(p => p.name), [
    'Pine (Pip?) Cloudsprig', '(Bird?) Wren Starpetal', 'Reed (Bee/Bud) Leaf Cloudsprig Jr.',
    'Fern (Fay or Fawn?) Cloudsprig?', 'Lark (Lumi/Lu) Dewbell', 'Kite (Sky) Dewbell'
  ]);
  assert.equal(result.people[0].pickerName, 'Cloudsprig, Pine (Pip?)');
  assert.equal(result.archive.events.find(e => e.tag === 'NAME').lines[0], result.people[0].name);
  assert.doesNotMatch(JSON.stringify(readGedcom(text,{filtered:true})), /Pip\?/);
});

test('person lists put only standalone question marks last and keep each card distinct', () => {
  const {people} = readGedcom(`0 HEAD
0 @I1@ INDI
1 NAME ?
1 BIRT
2 DATE 1900
0 @I2@ INDI
1 NAME Ada /Zinn/
0 @I3@ INDI
1 NAME ?
0 @I4@ INDI
1 NAME ? /Ash/
0 @I5@ INDI
1 NAME Wren /Birch?/
0 TRLR`);
  const ordered = api.pickerPeople(people);
  assert.deepEqual([...ordered].map(p => p.name), ['? Ash','Wren Birch?','Ada Zinn','?','?']);
  assert.deepEqual([...ordered].slice(-2), [people[0],people[2]]);
  assert.deepEqual(people.map(p => p.name), ['?','Ada Zinn','?','? Ash','Wren Birch?']);
  const siblings = api.namedPeopleFirst(people, p => p.name);
  assert.deepEqual([...siblings].map(p => p.name), ['Ada Zinn','? Ash','Wren Birch?','?','?']);
});

test('a parenthetical name wraps as one phrase when space permits', () => {
  const lines = api.wrapTreeSvgText('Pine (Ash or Elm?) Leaf', text => text.length <= 13, true);
  assert.deepEqual([...lines],['Pine','(Ash or Elm?)','Leaf']);
  const narrow = api.wrapTreeSvgText('Pine (Ash or Elm?)', text => text.length <= 6, true);
  assert.deepEqual([...narrow],['Pine','(Ash','or','Elm?)']);
});

test('narrow cards grow enough for a whole relationship term or surname', () => {
  const context = {measureText: text => ({width:text.length*7})};
  const rows = api.treeCardLines('child-in-law',context,66);
  assert.deepEqual(Array.from(rows, row => row.text),['child-in-law']);
  assert.equal(rows[0].width,84);
  const name = api.treeCardLines('Rose Silverbrook-Meadow',context,112,true);
  assert.deepEqual(Array.from(name, row => row.text),['Rose','Silverbrook-Meadow']);
  const compound = api.treeCardLines('great-great-grandmother-in-law',context,66);
  assert.deepEqual(Array.from(compound, row => row.text),['great-great-','grandmother-in-law']);
  assert.ok(compound.every(row => row.width <= 160));
});

test('long words wrap at separators or balanced character boundaries', () => {
  const wrap = (word,n) => [...api.wrapTreeSvgText(word,line => line.length <= n)];
  assert.deepEqual(wrap('child-in-law',11),['child-','in-law']);
  assert.deepEqual(wrap('(Ash/Meadow)',9),['(Ash/','Meadow)']);
  const word = 'Evergreenwood';
  const lines = wrap(word,12);
  assert.equal(lines.join(''),word);
  assert.ok(lines.every(line => line.length >= 6 && line.length <= 12));
  const accented = wrap('Abcde\u0301fghij',5);
  assert.equal(accented.join(''),'Abcde\u0301fghij');
  assert.ok(accented.every(line => !/^\p{M}/u.test(line)));
});

test('ancestor descriptions reserve space without creating relatives or changing kinship', () => {
  const text = sample.replace('1 OCCU Clockmaker',
    '1 FACT Earlier generations\n2 TYPE Ancestors\n2 DATE ABT 1600\n2 SOUR @BOOK@\n3 PAGE 2\n1 OCCU Clockmaker')
    .replace('0 TRLR','0 @BOOK@ SOUR\n1 TITL Family register\n0 TRLR');
  const result = readGedcom(text,{strict:true});
  assert.deepEqual(result.people[0].ancestorGroups,['Earlier generations\n≈ 1600']);
  assert.deepEqual(result.archive.events.find(e => e.tag === 'FACT').refs,['Family register, 2']);
  assert.equal(result.people.length,tree.people.length);
  assert.deepEqual(result.links,tree.links);
  assert.deepEqual(result.families,tree.families);
  assert.doesNotMatch(JSON.stringify(readGedcom(text,{filtered:true})), /ancestorGroups|Earlier generations|1600|Family register/);

  const ids = new Set([pine,reed]);
  const cards = new Map([[pine,{width:160,height:60,ancestorHeight:96}], [reed,{width:160,height:80}]]);
  for (const compact of [false,true]) {
    const layout = api.layoutComparison(ids,[[pine,reed,1]],cards,new Map(),null,{compact});
    const parent = layout.position.get(pine), child = layout.position.get(reed);
    assert.ok(parent.y - 30 - 96 > 0);
    assert.ok(child.y - 40 > parent.y + 30);
    assert.ok(child.y + 40 < layout.height);
  }
});

test('reports malformed data and supports one-sided family exports in the viewer', () => {
  assert.throws(() => readGedcom('0 HEAD\n2 VERS 7.0\n0 TRLR'),/Missing parent/);
  assert.throws(() => readGedcom(sample.replace('@WREN@ INDI','@PINE@ INDI')),/Duplicate/);
  assert.throws(() => readGedcom(sample.replace('CHIL @REED@','CHIL @missing@')),/Unresolved/);
  const partial = sample.replace('1 FAMC @HOUSE_C@\n','');
  assert.throws(() => readGedcom(partial,{strict:true}),/reciprocal/);
  assert.equal(readGedcom(partial).people.at(-1).mother,fern);
});

test('opens indented files and keeps Unicode line separators in pasted text', () => {
  const indented = sample.replace(/^\d/gm,level => '  '.repeat(level)+level);
  assert.deepEqual(readGedcom(indented,{strict:true}),tree);
  const pasted = readGedcom(sample.replace('only on rainy','only\u2028on rainy'),{strict:true});
  assert.equal(pasted.people[0].notes[0].text,'Pine built a clock that chimed only\u2028on rainy days.');
});

test('allows nested record types only in header tag lists and record counts', () => {
  // Family Tree Maker lists its own tags this way, and My Family Tree counts its records.
  const schema = '1 _SCHEMA\n2 INDI\n3 _FA1\n4 LABL Fact 1\n2 FAM\n3 _FA1\n4 LABL Fact 1\n1 _STS\n2 INDI 7\n2 FAM 3\n';
  assert.deepEqual(readGedcom(sample.replace('0 HEAD\n','$&'+schema),{strict:true}),tree);
  for (const nested of ['1 _CUSTOM\n2 INDI\n3 NAME Lost /Person/','1 _SCHEMA\n2 FAM 3',
      '1 _STS\n2 INDI','1 _STS\n2 FAM unknown','1 _CUSTOM\n2 _SCHEMA\n3 INDI','1 _SCHEMA\n2 TRLR']) {
    const text = sample.replace('0 HEAD\n','$&'+nested+'\n');
    for (const strict of [false,true]) assert.throws(() => readGedcom(text,{strict}),/nested/);
  }
  for (const nested of ['1 INDI','1 _SCHEMA\n2 INDI','1 _STS\n2 FAM 3']) {
    assert.throws(() => readGedcom(sample.replace('1 SEX M\n','$&'+nested+'\n')),/nested/);
  }
});

test('non-strict imports allow blank partner slots but require other family pointers', () => {
  for (const [known,empty] of [['WIFE','HUSB'],['HUSB','WIFE']]) {
    const single = sample.replace('1 WIFE @FERN@','1 '+known+' @FERN@');
    const blank = single.replace('0 @HOUSE_C@ FAM\n','$&1 '+empty+'\n');
    assert.deepEqual(readGedcom(blank),readGedcom(single,{strict:true}));
    assert.throws(() => readGedcom(blank,{strict:true}),/Unresolved/);
  }
  // Losing the family pointer would discard the adoption and imply a biological parent.
  for (const [line,blank] of [['1 FAMC @HOUSE_C@','1 FAMC\n2 PEDI ADOPTED'],
      ['1 CHIL @MOSS@','1 CHIL'],['1 FAMS @HOUSE_C@','1 FAMS']]) {
    assert.throws(() => readGedcom(sample.replace(line,blank)),/Unresolved/);
  }
});

test('filtered serialization contains only eligible names and links', () => {
  const text = sample.replace('1 SEX F','1 SEX F\n2 RESN PRIVACY')
    .replace('1 DEAT\n2 DATE 1970','1 NO DEAT\n1 DEAT\n2 DATE 1970')
    .replace('1 OCCU Clockmaker','1 OCCU Clockmaker\n1 OBJE\n2 FILE hidden.jpg')
    .replace('1 FAMC @HOUSE_A@\n1 FAMS @HOUSE_C@','1 FAMC @HOUSE_A@\n2 STAT CHALLENGED\n1 FAMS @HOUSE_C@');
  const filtered = readGedcom(text,{filtered:true});
  assert.deepEqual(filtered.people.map(p => p.name),['Pine Cloudsprig','Fern Cloudsprig','Lark Dewbell']);
  assert.equal(filtered.families.length,0);
  assert.equal(filtered.archive,null);
  assert.doesNotMatch(JSON.stringify(filtered), /Kite|Wren|Moss|Reed|Lantern|Clockmaker|hidden\.jpg|1937|@PINE@|rainy/);
  const restricted = readGedcom(sample.replace('1 MARR','1 MARR\n2 RESN PRIVACY'),{filtered:true});
  assert.equal(restricted.families.length,1);
  assert.ok(!restricted.people.find(p => p.name.includes('Reed')).father);
  assert.throws(() => readGedcom('0 HEAD\n0 @one@ INDI\n1 NAME Only\n0 TRLR',{filtered:true}), /privacy filter/);
});

test('numbered privacy mode keeps the family structure without private fields, media or lineage data', () => {
  const raw = sample.replace('1 NAME Kite /Cloudsprig/', '$&\n2 TRAN Secret\n3 LANG es\n1 _GENEALIB_CHRY Y\n1 OBJE\n2 FILE secret.jpg')
    .replace('1 NAME Moss /Cloudsprig/', '$&\n1 DEAT N\n2 DATE 1990');
  const masked = readGedcom(raw,{strict:true,anonymize:true});
  assert.equal(masked.privateEdition,false);
  assert.equal(masked.archive,null);
  assert.equal(masked.people.length,tree.people.length);
  assert.deepEqual(masked.people.slice(-2).map(p=>p.name),['Private 1','Private 2']);
  assert.equal(masked.people[0].name,'Pine Cloudsprig');
  const groups = t => t.families.map(f => [f.partners,f.children]);
  assert.deepEqual(groups(masked),groups(tree));
  assert.doesNotMatch(JSON.stringify(masked),/Secret|Kite|Moss|1928|1931|Clockmaker|rainy|library|\.jpg|chrY|nameForms|"sex"/i);
  assert.ok(masked.people.every(p => !p.mother && !p.father));
  const restricted = readGedcom(raw.replace('1 NAME Kite /Cloudsprig/', '1 RESN PRIVACY\n$&')
    .replace('1 MARR','1 RESN PRIVACY\n1 MARR'),{anonymize:true});
  assert.equal(restricted.people.length,tree.people.length-1);
  assert.equal(restricted.families.length,tree.families.length-1);
});

test('adoptive and challenged links do not become birth parents', () => {
  const adopted = readGedcom(sample.replace('1 FAMC @HOUSE_B@','1 FAMC @HOUSE_B@\n2 PEDI adopted'));
  assert.equal(adopted.people[5].father,undefined);
  assert.ok(adopted.families[1].children.includes(kite));
  const disputed = readGedcom(sample.replace('1 FAMC @HOUSE_B@','1 FAMC @HOUSE_B@\n2 STAT CHALLENGED'));
  assert.ok(!disputed.families[1].children.includes(kite));
});

test('challenged children are drawn separately from established parentage and never become DNA paths', () => {
  const change = status => sample.replace('1 FAMC @HOUSE_A@','1 FAMC @HOUSE_A@\n2 STAT '+status);
  const source = change('CHALLENGED');
  const model = readGedcom(source,{strict:true});
  const parents = [pine,wren];
  assert.deepEqual(model.families[0].challenged,[reed]);
  assert.deepEqual(model.families[0].children,[fern]);
  assert.equal(model.people.find(p => p.id === reed).father,undefined);
  const graph = api.treeKinshipGraph(model);
  const {families,challenged} = api.diagramFamilies(model);
  assert.deepEqual([...challenged.get(reed)],parents);
  assert.ok(!challenged.has(fern));
  assert.ok(!graph.birthParents.get(reed)?.length);
  assert.ok(!api.kinshipHighlights(pine,graph).has(reed));
  assert.ok(!api.lineageDiagram(model,graph).families[0][1].includes(reed));
  for (const mode of ['branch','blood-branch','direct','descendants']) {
    const branch = api.branchKinshipScope(pine,graph,families,{mode});
    assert.ok(branch.people.has(reed) && branch.people.has(fern),mode);
    assert.ok(branch.edges.some(([a,b,n]) => a===pine && b===reed && n===1));
  }
  assert.ok(api.branchKinshipScope(reed,graph,families,{mode:'ancestors'}).people.has(wren));
  for (const options of [{filtered:true},{anonymize:true}]) {
    const restricted = readGedcom(source,options);
    assert.ok(!restricted.families.some(f => f.challenged));
  }
  for (const s of ['DISPROVEN','UNKNOWN','CHALLENGED\n2 STAT DISPROVEN']) {
    const other = readGedcom(change(s),{strict:true});
    assert.ok(!api.diagramFamilies(other).families[0][1].includes(reed));
  }
  const oneWay = readGedcom(source.replace('1 CHIL @REED@\n',''),{strict:true});
  assert.deepEqual(oneWay.families[0].challenged,[reed]);
});

test('a possible second parent does not overwrite a known parent or expose an omitted sibling', () => {
  const model = readGedcom(sample.replace('1 FAMC @HOUSE_C@',
    '1 FAMC @HOUSE_C@\n1 FAMC @ALT@\n2 STAT CHALLENGED')
    .replace('0 TRLR','0 @ALT@ FAM\n1 HUSB @PINE@\n1 WIFE @FERN@\n1 CHIL @MOSS@\n0 TRLR'));
  const {challenged,parentGroups} = api.diagramFamilies(model);
  assert.deepEqual([...challenged.get(moss)],[pine]);
  assert.ok(parentGroups.get(moss).some(group => group.length===1 && group[0]===fern));
  assert.equal(model.people.find(p => p.id===moss).mother,fern);
  const family = {partners:[],children:[kite,reed],challenged:[moss]};
  const selection = {people:new Set(['siblings-0',kite,reed]),edges:[]};
  assert.deepEqual(api.treeProfileFamilies([family],selection),[]);
});

test('only the uncertain part of a sibling fork is red and dashed', () => {
  const strokes = [];
  const node = (parents,children,targets) => {
    const classes = new Set();
    const line = api.treeConnection({classList:classes},{parents,children},targets);
    strokes.push(line);
    return classes;
  };
  const shared = node([pine,wren],[fern,reed]);
  const solid = node([pine,wren],[fern,reed],[fern]);
  const dashed = node([pine,wren],[fern,reed],[reed]);
  const another = node([lark],[reed]);
  const single = node([pine],[reed]);
  const panel = {querySelectorAll(selector) { assert.equal(selector,'.link.descent'); return strokes; }};
  api.markChallengedLinks(panel,new Map([[reed,new Set([pine,wren])]]));
  assert.deepEqual([shared,solid,dashed,another,single].map(s=>s.has('challenged')),[false,false,true,false,true]);
});

test('resolves shared notes, event citations and media without opening a path', () => {
  const input = sample.replace('1 OCCU Clockmaker','1 OCCU Clockmaker\n2 SOUR @BOOK@\n3 PAGE 9\n1 SNOTE @TEXT@\n1 OBJE @PHOTO@')
    .replace('0 TRLR','0 @BOOK@ SOUR\n1 TITL Example\n0 @TEXT@ SNOTE Shared words\n0 @PHOTO@ OBJE\n1 FILE picture.png\n0 TRLR');
  const result = readGedcom(input,{strict:true});
  assert.equal(result.people[0].notes[0].text,'Shared words');
  assert.equal(result.people[0].media[0].path,'picture.png');
  assert.deepEqual(result.archive.events.find(e => e.tag === 'OCCU').refs,['Example, 9']);
});

test('a missing, unknown or nonbinary sex needs an explicit Y opt-in, including at intermediate generations', () => {
  for (const sex of [undefined,'','U','X','F']) {
    const options = new Map(tree.people.map(p => [p.id,{dataset:{...p}}]));
    options.get(reed).dataset.sex = sex;
    assert.equal(api.canTraceY(options.get(reed)),false);
    assert.equal(api.traceLineage(reed,'chrY',options).scope,'chrMT');
    assert.deepEqual([...api.traceLineage(kite,'chrY',options).paternal],[]);
    options.get(reed).dataset.chrY = 'Y';
    assert.deepEqual([...api.traceLineage(kite,'chrY',options).paternal],[reed,pine]);
  }
  const filtered = readGedcom(sample.replace('1 SEX F','$&\n1 _GENEALIB_CHRY N'),{filtered:true});
  assert.ok(filtered.people.every(dataset=>!api.canTraceY({dataset})));
});

test('by default a female reference only traces the maternal line, even after switching people in a Y view', () => {
  const options = new Map(tree.people.map(p => [p.id,{dataset:p}]));
  for (const scope of ['chrY','chrY-chrMT','chrMT']) {
    const line = api.traceLineage(fern,scope,options);
    assert.equal(line.scope,'chrMT');
    assert.equal(line.combined,false);
    assert.deepEqual([...line.paternal],[]);
    assert.deepEqual([...line.maternal],[wren]);
  }
  // The GEDCOM parent role alone cannot override an explicit female record.
  options.set(reed,{dataset:{sex:'F',father:pine}});
  assert.deepEqual([...api.traceLineage(kite,'chrY',options).paternal],[]);
});

test('the chrY override controls tracing without changing sex, display facts or family links', () => {
  const flagged = sample.replace('1 NAME Fern /Cloudsprig/', '$&\n1 _GENEALIB_CHRY y')
    .replace('1 NAME Reed /Cloudsprig/', '$&\n1 _GENEALIB_CHRY N');
  const model = readGedcom(flagged,{strict:true});
  const options = new Map(model.people.map(p => [p.id,{dataset:p}]));
  const both = api.traceLineage(fern,'chrY-chrMT',options);
  assert.equal(both.combined,true);
  assert.deepEqual([...both.paternal],[pine]);
  assert.deepEqual([...both.maternal],[wren]);
  assert.deepEqual([...api.traceLineage(fern,'chrY',options).paternal],[pine]);
  assert.deepEqual([...api.traceLineage(fern,'chrMT',options).paternal],[]);
  const maternal = api.traceLineage(reed,'chrY-chrMT',options);
  assert.equal(maternal.scope,'chrMT');
  assert.deepEqual([...maternal.paternal],[]);
  assert.deepEqual([...maternal.maternal],[wren]);
  // A disabled parent also stops a Y trace starting at their child.
  assert.deepEqual([...api.traceLineage(kite,'chrY',options).paternal],[]);
  for (const person of model.people) delete person.chrY;
  assert.deepEqual(model,tree);
  assert.deepEqual(readGedcom(flagged,{filtered:true}),readGedcom(sample,{filtered:true}));
});

test('the chrY override validates individual tags and honors opt-outs across merged files', () => {
  for (const raw of [
    sample.replace('1 SEX F','$&\n1 _GENEALIB_CHRY ?'),
    sample.replace('1 SEX F','$&\n2 _GENEALIB_CHRY Y'),
    sample.replace('1 MARR','1 _GENEALIB_CHRY N\n$&')
  ]) {
    assert.throws(() => readGedcom(raw,{strict:true}),/_GENEALIB_CHRY/);
    assert.deepEqual(readGedcom(raw),tree);
  }
  const identified = sample.replace(/^0 @(\w+)@ (INDI|FAM)$/gm,'$&\n1 UID $1');
  const yes = identified.replace('1 SEX F','$&\n1 _GENEALIB_CHRY Y');
  const no = identified.replace('1 SEX F','$&\n1 _GENEALIB_CHRY N');
  for (const [other,expected] of [[identified,'Y'],[no,'N']]) {
    for (const files of [[yes,other],[other,yes]]) {
      const merged = readGedcom(files,{strict:true});
      assert.equal(merged.people.length,tree.people.length);
      assert.equal(merged.people.find(p => p.name === 'Wren Starpetal').chrY,expected);
    }
  }
});

test('lineages, nearest ancestors and branch scopes are data driven', () => {
  const options = new Map(tree.people.map(p => [p.id,{dataset:p}]));
  const line = api.traceLineage(kite,'chrY-chrMT',options);
  assert.deepEqual([...line.paternal],[reed,pine]);
  assert.deepEqual([...line.maternal],[lark]);
  assert.equal(graph.expected(kite,moss),0.125);
  assert.equal(graph.expected(reed,fern),0.5);
  assert.equal(graph.expected(pine,wren),0);
  assert.match(api.compareKinship(kite,moss,graph,'F').description,/first cousin/);
  const strict = api.branchKinshipScope(fern,graph,families,{mode:'blood-branch'});
  assert.ok(strict.people.has(kite) && !strict.people.has(lark));
  assert.ok(api.withDocumentedPartners(strict,families).people.has(lark));
  const recent = api.branchKinshipScope('',graph,families,{withoutDeath:new Set([kite,moss])});
  assert.equal(recent.count,5);
  assert.equal(recent.connectors.size,3);
});

test('layout keeps disconnected groups separate and places children below parents', () => {
  const people = new Set(tree.people.map(p => p.id));
  const cards = new Map([...people].map(id => [id,{width:160,height:80}]));
  const layout = api.layoutComparison(people,tree.links,cards,graph.partners);
  assert.equal(layout.position.size,people.size);
  for (const [parent,child,steps] of tree.links) {
    if (steps) assert.ok(layout.position.get(parent).y < layout.position.get(child).y);
  }
  people.add('isolated');
  assert.equal(api.connectedPanels(people,tree.links).length,2);
});

test('GEDCOM partner gaps are per family and leave parentage, names and relationships intact', () => {
  const raw = sample.replace('1 HUSB @PINE@','1 HUSB @PINE@\n2 _GENEALIB_GAP ?')
    .replace('1 WIFE @LARK@','1 WIFE @LARK@\n2 _GENEALIB_GAP Y');
  const model = readGedcom(raw,{strict:true});
  assert.deepEqual(model.families.map(f => f.gaps),[{[pine]:'?'},{[lark]:'Y'},undefined]);
  for (const family of model.families) delete family.gaps;
  assert.deepEqual(model,tree);
  assert.throws(() => readGedcom(raw.replace('GAP Y','GAP N'),{strict:true}),/_GENEALIB_GAP/);
  assert.throws(() => readGedcom(raw.replace('2 _GENEALIB_GAP','1 _GENEALIB_GAP'),{strict:true}),/_GENEALIB_GAP/);
  assert.equal(readGedcom(raw.replace('GAP Y','GAP other')).families[1].gaps,undefined);
  const identified = file => file.replace(/^0 @(\w+)@ (INDI|FAM)$/gm,'$&\n1 UID $1');
  for (const files of [[raw,sample],[sample,raw]]) {
    const merged = readGedcom(files.map(identified),{strict:true});
    assert.equal(merged.families.length,3);
    assert.deepEqual(merged.families[0].gaps,{[merged.families[0].partners[0]]:'?'});
    assert.deepEqual(merged.families[1].gaps,{[merged.families[1].partners[1]]:'Y'});
  }
});

test('only the marked end of a partner line is cut, keeping its junction and other unions', () => {
  const edges = [['a','b',0],['b','c',0],['a','x',1],['b','x',1],['b','y',1],['c','y',1]];
  const {partners} = api.makeKinshipGraph(edges);
  const people = new Set(['a','b','c','x','y']);
  const cards = new Map([...people].map(id => [id,{width:id === 'a' ? 102 : 80,height:44}]));
  const renderer = vm.createContext({treeSvgElement:(tag,attrs) => ({tag,...attrs})});
  for (const file of ['wildwood','lineage']) vm.runInContext(read('scripts/'+file+'.js'),renderer);
  for (const mode of [{},{compact:true},{wildwood:true,compact:true},{pedigree:true,treeWidth:60}]) {
    for (const inverted of [false,true]) for (const mirrored of [false,true]) for (const [flag,id] of [['?','a'],['Y','b']]) {
      const options = {...mode,inverted,mirrored,diagonal:true};
      const facts = new Map([['a,b',{width:80,height:4,gaps:{[id]:flag}}],['b,c',{width:32,height:4}]]);
      const {couples,wires,questions,joints,position} = api.layoutComparison(people,edges,cards,partners,facts,options);
      assert.equal(couples.length,2);
      assert.equal(wires.filter(w => w.cut).length,1);
      const {x,y} = position.get(id), other = position.get(id === 'a' ? 'b' : 'a').x;
      const direction = Math.sign(other-x);
      const edge = x+direction*(mode.pedigree ? 22 : cards.get(id).width/2);
      const line = wires.find(w => w.cut);
      const end = line.x1 === other ? line.x2 : line.x1;
      assert.ok([line.x1,line.x2].includes(other));
      assert.ok((end-edge)*direction > 14);
      assert.ok(joints.some(j => j.cy === y && (j.cx-end)*direction > 0 && (other-j.cx)*direction > 0));
      assert.equal(questions.length,flag === '?' ? 1 : 0);
      if (questions.length) {
        assert.equal(questions[0].y,y);
        assert.ok((questions[0].x-edge)*direction > 7 && (end-questions[0].x)*direction > 7);
      }
      const ink = [];
      renderer.drawComparisonWires({append:n => ink.push(n)},wires,joints,!mode.pedigree,inverted,options);
      assert.ok(ink.some(n => n.class === 'link union' && [n.x1,n.x2].includes(end)));
    }
  }
});

test('two generations of open unions can keep a vertical descent in the available space', () => {
  const edges = [['a','b',0],['b','c',0],['a','x',1],['b','x',1],['b','y',1],['c','y',1],
    ['x','z',0],['z','y',0],['x','left',1],['z','left',1],['z','right',1],['y','right',1]];
  for (let i=0; i<8; i++) edges.push(['right','leaf'+i,1]);
  const people = new Set(edges.flatMap(([a,b]) => [a,b]));
  const cards = new Map([...people].map(id => [id,{width:64,height:44,labelHeight:38}]));
  const facts = new Map([['b,c',{width:80,height:4,gaps:{b:'?'}}],['y,z',{width:60,height:4,gaps:{z:'Y'}}]]);
  const {partners} = api.makeKinshipGraph(edges);
  for (const treeWidth of [60,80,100,250]) {
    const {position,wires,questions} = api.layoutComparison(people,edges,cards,partners,facts,
      {pedigree:true,treeWidth,diagonal:true});
    const x = id => position.get(id).x;
    assert.equal(wires.filter(w => w.cut).length,2);
    assert.equal(questions.length,1);
    assert.ok(x('b') < questions[0].x && questions[0].x < x('y') && x('y') < x('c'));
    assert.ok(wires.some(w => w.kind === 'descent' && w.x1 === x('y') && w.x2 === x('y') &&
      w.y1 === position.get('c').y && w.y2 === position.get('y').y));
  }
});

test('a partner on a separate rail can have a gap below the correct symbol', () => {
  const people = new Set(['a','b','c','d']);
  const edges = ['b','c','d'].map(id => ['a',id,0]);
  const cards = new Map([...people].map(id => [id,{width:60,height:44,labelHeight:30}]));
  const facts = new Map(edges.map(([a,b]) => [a+','+b,{width:80,height:4,gaps:{[b]:'?'}}]));
  const {partners} = api.makeKinshipGraph(edges);
  const {position,questions,couples,wires} = api.layoutComparison(people,edges,cards,partners,facts,{pedigree:true});
  assert.equal(questions.length,3);
  assert.ok(couples.some(pair => pair[3] !== undefined));
  for (const [a,b,,labelX] of couples) {
    if (labelX === undefined) continue;
    const {x,y} = position.get(a === 'a' ? b : a);
    const mark = questions.find(q => Math.abs(q.x-x) < 22 && q.y > y+52);
    assert.ok(mark && wires.some(w => w.x1 === mark.x && w.gap === '?' && w.y1 > mark.y+10));
  }
});

test('pedigree symbols distinguish sex, fit short codes and keep long names outside', () => {
  const renderer = vm.createContext({treeCardLines:api.treeCardLines,
    treeSvgElement:(tag,attrs,text) => ({tag,...attrs,text,children:[],
      append(child) { this.children.push(child); },setAttribute(k,v) { this[k] = v; }})});
  for (const file of ['pedigree','cards']) vm.runInContext(read('scripts/'+file+'.js'),renderer);
  const card = (sex,name) => renderer.pedigreeCard({sex,name,id:'p'}, {measureText:t => ({width:t.length*8})});
  for (const [sex,name] of [['M','A11'],['F','?'],['U','B9'],['X','?'],['','?']]) {
    const {node,height} = card(sex,name);
    const [shape,label] = node.children;
    assert.equal(node['data-pedigree-shape'],sex === 'F' ? 'circle' : sex === 'M' ? 'square' : 'diamond');
    assert.equal(shape.rx,sex==='F' ? height/2 : 0);
    assert.equal(shape.transform,['M','F'].includes(sex) ? undefined : 'rotate(45)');
    assert.equal(label.text,name);
    assert.ok(label.y < height/2);
    assert.equal(node.role,'button');
    assert.equal(node.tabindex,0);
  }
  const {node,width,height} = card('F','Alexandria Clearwater');
  assert.equal(node.children.length,3);
  for (const label of node.children.slice(1)) {
    assert.ok(label.y > height/2);
    assert.ok(label.text.length*8 < width);
  }
});

test('pedigree keeps consecutive generations in one column and optionally aligns tips per tree', () => {
  const paths = [['left','a','b','c','d'],['right','e','f'],['other','isolated']];
  const people = new Set(['parent',...paths.flat()]);
  const edges = [['parent','left',1],['parent','right',1],
    ...paths.flatMap(path => path.slice(1).map((id,i) => [path[i],id,1]))];
  const cards = new Map([...people].map((id,i) => [id,{width:i%2 ? 44 : 124,height:44,labelHeight:i%2 ? 0 : 46}]));
  for (const alignTips of [false,true]) for (const inverted of [false,true]) {
    const {position,wires,width,height} = api.layoutComparison(people,edges,cards,new Map(),null,
      {pedigree:true,alignTips,inverted,treeWidth:60});
    const x = id => position.get(id).x, y = id => position.get(id).y;
    assert.equal(position.size,people.size);
    for (const path of paths) assert.equal(new Set(path.map(x)).size,1);
    assert.ok(x('left') < x('right') && x('right') < x('other'));
    assert.equal(x('parent'),(x('left')+x('right'))/2);
    assert.equal(y('d') === y('f'),alignTips);
    assert.equal(y('isolated'),y('left'));
    assert.equal(api.comparisonCrossings(wires).size,0);
    for (const [parent,child] of edges) assert.ok((y(child)-y(parent))*(inverted?-1:1)>0);
    for (const id of people) {
      const {width:w,labelHeight} = cards.get(id);
      assert.ok(x(id)>=w/2 && x(id)+w/2<=width);
      assert.ok(y(id)>=22+(inverted?labelHeight:0) && y(id)+22+(inverted?0:labelHeight)<=height);
    }
  }
});

test('aligned pedigree shares spare rows among real steps below the first independent generation', () => {
  const paths = [
    ['long','a','b','c','d','e','f'],
    ['short','fork','left','p','q'],
    ['fork','right','r','s'],
    ['p','t'], ['other','mid','end']
  ];
  const edges = [...['long','short','other'].map(id => ['root',id,1]),
    ...paths.flatMap(path => path.slice(1).map((id,i) => [path[i],id,1]))];
  const people = new Set(edges.flatMap(([a,b]) => [a,b]));
  const cards = new Map([...people].map(id => [id,{width:44,height:44,labelHeight:id === 'short' ? 46 : 0}]));
  for (const inverted of [false,true]) for (const treeWidth of [60,100,250]) {
    const draw = alignTips => api.layoutComparison(people,edges,cards,new Map(),null,
      {pedigree:true,alignTips,inverted,treeWidth,diagonal:treeWidth !== 100});
    const natural = draw(false), aligned = draw(true);
    const y = (id,layout=aligned) => layout.position.get(id).y*(inverted ? -1 : 1);
    for (const id of ['root',...paths[0],'short','other']) assert.equal(y(id),y(id,natural));
    for (const id of ['q','s','t','end']) assert.equal(y(id),y('f'));
    assert.equal(y('left'),y('right'));
    assert.equal(y('p'),y('r'));
    for (const path of [paths[1],paths[4]]) {
      // Keep the space for the name. Divide only the added height,
      // regardless of how many invisible routing points it contains.
      const extra = (y('f')-y(path.at(-1),natural))/(path.length-1);
      assert.ok(extra > 0);
      path.forEach((id,i) => assert.equal(y(id)-y(id,natural),extra*i));
    }
    for (const w of aligned.wires) assert.ok((w.y2-w.y1)*(inverted ? -1 : 1) >= 0);
    const bar = aligned.wires.find(w => w.route.children?.includes('q') && w.y1 === w.y2);
    assert.equal(bar.y1,(aligned.position.get('p').y+aligned.position.get('q').y)/2);
  }
});

test('pedigree uses ordered birth decades for spare space and falls back to equal steps', () => {
  const edges = [['root','short',1],['short','middle',1],['middle','end',1],
    ['root','long',1],['long','a',1],['a','b',1],['b','c',1],['c','d',1]];
  const people = new Set(edges.flatMap(([a,b]) => [a,b]));
  const cards = new Map([...people].map(id => [id,{width:44,height:44}]));
  function draw(year,alignTips=true) {
    const birthYears = new Map([['short',1905],['end',1987]]);
    if (year) birthYears.set('middle',year);
    const {position} = api.layoutComparison(people,edges,cards,new Map(),null,{pedigree:true,alignTips,birthYears});
    return id => position.get(id).y;
  }
  const natural = draw(1921,false);
  const extra = natural('d')-natural('end');
  for (const [year,fraction] of [[1921,0.25],[1928,0.25],[1962,0.75],[null,0.5],[1890,0.5],[1984,0.5]]) {
    const y = draw(year);
    assert.equal(y('short'),y('long'));
    assert.equal(y('middle'),natural('middle')+extra*fraction);
    assert.equal(y('end'),y('d'));
  }
});

test('six generations of ancestors fit on six rows with a straight drop to every child', () => {
  const people = new Set(Array.from({length:127},(_,i) => String(i+1)));
  const edges = [];
  for (let i=1; i<=63; i++) {
    const [child,a,b] = [i,2*i,2*i+1].map(String);
    edges.push([a,b,0],[a,child,1],[b,child,1]);
  }
  const {partners} = api.makeKinshipGraph(edges);
  const facts = new Map([['64,65',{width:148,height:18}]]);
  for (const mode of [{compact:true},{compact:false},{pedigree:true,compact:true}]) {
    const cards = new Map([...people].map(id => [id,{
      width:60+(Number(id)*37)%127, height:mode.pedigree ? 44 : 62, labelHeight:mode.pedigree ? 18 : 0
    }]));
    let previous = 0;
    for (const treeWidth of [60,100,250,500]) {
      const {width,position,wires,adjustable} = api.layoutComparison(people,edges,cards,partners,facts,
        {...mode,treeWidth,ancestorRoot:'1',mirrored:treeWidth === 500});
      assert.ok(adjustable && width > previous);
      previous = width;
      const rows = new Map();
      for (const [id,{x,y}] of position) {
        if (!rows.has(y)) rows.set(y,[]);
        const half = cards.get(id).width/2;
        assert.ok(x >= half && x+half <= width);
        rows.get(y).push([x-half,x+half]);
      }
      const levels = [...rows.keys()].sort((a,b) => a-b);
      assert.deepEqual(levels.map(y => rows.get(y).length),[64,32,16,8,4,2,1]);
      assert.equal(position.get('1').y,levels.at(-1));
      for (const row of rows.values()) {
        row.sort(([a],[b]) => a-b);
        for (let i=1; i<row.length; i++) assert.ok(row[i-1][1] < row[i][0]);
      }
      const drops = wires.filter(w => w.kind !== 'union');
      assert.equal(drops.length,63);
      for (const {x1,x2,route} of drops) {
        const {parents:[a,b],children:[child]} = route;
        const xa = position.get(a).x, xb = position.get(b).x;
        const offset = mode.pedigree ? 0 : Math.sign(xb-xa)*(cards.get(a).width-cards.get(b).width)/4;
        assert.equal(x1,x2);
        assert.equal(x1,position.get(child).x);
        assert.equal(x1,(xa+xb)/2+offset);
      }
    }
  }
});

test('a shared couple leaves the other half of the ancestor tree centered and unwrapped', () => {
  // The two paths run through opposite sides of the right-hand branch.
  // Start with a full tree, then let two distant children share parents.
  function draw(shared,options) {
    const edges = [];
    for (let i=1; i<64; i++) {
      const parent = shared && i === 61 ? 50 : i;
      const a = String(2*parent), b = String(2*parent+1);
      if (parent === i) edges.push([a,b,0]);
      edges.push([a,String(i),1],[b,String(i),1]);
    }
    const people = new Set(edges.flatMap(([a,b]) => [a,b]));
    const {partners} = api.makeKinshipGraph(edges);
    const cards = new Map([...people].map(id => [id,{width:110,height:options.pedigree ? 44 : 72}]));
    return api.layoutComparison(people,edges,cards,partners,null,{...options,ancestorRoot:'1'});
  }
  for (const options of [{compact:true},{compact:false,mirrored:true},{compact:true,pedigree:true,treeWidth:200},
      {compact:true,treeWidth:60,inverted:true,horizontalGap:20,verticalGap:12}]) {
    const full = draw(false,options);
    const {position,wires,couples,width} = draw(true,options);
    const x = i => position.get(String(i)).x;
    assert.equal(position.size,125);
    assert.equal(width,full.width);
    assert.equal(new Set([...position.values()].map(p => p.y)).size,7);
    assert.equal(api.comparisonCrossings(wires).size,0);
    for (let i=1; i<64; i++) {
      if (i === 50 || i === 61) continue;
      assert.equal(x(i),(x(i*2)+x(i*2+1))/2);
    }
    // All the columns on the unaffected side retain their original order.
    for (let i=2; i<=127; i++) {
      if (i.toString(2).startsWith('10')) assert.equal(x(i),full.position.get(String(i)).x);
    }
    assert.equal((x(100)+x(101))/2,(x(50)+x(61))/2);
    assert.equal(couples.filter(pair => pair.includes('100') && pair.includes('101')).length,1);
    for (const child of ['50','61']) {
      assert.ok(wires.some(w => w.route.family?.parents.includes('100') && w.children?.includes(child)));
    }
  }
});

test('unequal paths to shared ancestors continue across rows without adding people', () => {
  const edges = [];
  for (const [a,b,...children] of [['left','right','focus'],['a','b','left'],['c','d','right'],
      ['e','f','c'],['g','h','b','e'],['i','j','g'],['k','l','a','h']]) {
    edges.push([a,b,0]);
    for (const child of children) edges.push([a,child,1],[b,child,1]);
  }
  const people = new Set(edges.flatMap(([a,b]) => [a,b]));
  const {partners} = api.makeKinshipGraph(edges);
  const cards = new Map([...people].map((id,i) => [id,{width:93+11*(i%5),height:68}]));
  const labels = new Map([['g,h',{width:160,height:20}]]);
  const original = JSON.stringify(edges);
  for (const compact of [true,false]) {
    const {position,wires,width} = api.layoutComparison(people,edges,cards,partners,labels,
      {compact,ancestorRoot:'focus'});
    assert.deepEqual(new Set(position.keys()),people);
    assert.equal(new Set([...position.values()].map(p => p.y)).size,6);
    assert.equal(cards.size,people.size);
    assert.equal(JSON.stringify(edges),original);
    for (const [id,p] of position) {
      const half = cards.get(id).width/2;
      assert.ok(p.x >= half && p.x+half <= width);
      for (const [other,q] of position) {
        if (id !== other && p.y === q.y) assert.ok(Math.abs(p.x-q.x) > half+cards.get(other).width/2);
      }
    }
    for (const [parent,child,step] of edges) {
      if (!step) continue;
      assert.ok(position.get(child).y > position.get(parent).y);
      assert.ok(wires.some(w => w.route.family?.parents.includes(parent) && w.children?.includes(child)));
    }
  }
});

test('one shared ancestor can have different partners on the two paths', () => {
  const edges = [];
  for (const [a,b,c] of [['left','right','root'],['a','b','left'],['c','d','right'],
      ['first','shared','b'],['shared','second','c'],['p','q','shared']]) {
    edges.push([a,b,0],[a,c,1],[b,c,1]);
  }
  const people = new Set(edges.flatMap(([a,b]) => [a,b]));
  const cards = new Map([...people].map(id => [id,{width:124,height:60}]));
  const {partners} = api.makeKinshipGraph(edges);
  const {position,couples,wires} = api.layoutComparison(people,edges,cards,partners,null,
    {compact:true,ancestorRoot:'root'});
  const x = id => position.get(id).x;
  assert.equal(position.size,people.size);
  assert.equal(new Set([...position.values()].map(p => p.y)).size,5);
  assert.equal(x('shared'),(x('p')+x('q'))/2);
  assert.ok(x('first') < x('shared') && x('shared') < x('second'));
  for (const [mate,child] of [['first','b'],['second','c']]) {
    assert.ok(couples.some(pair => pair.includes('shared') && pair.includes(mate)));
    assert.ok(wires.some(w => w.route.family?.parents.includes('shared') && w.children?.includes(child)));
  }
});

test('successive shared generations reserve space without expanding every ancestry path', () => {
  const edges = [];
  let children = ['root'];
  for (let i=0; i<30; i++) {
    const a = 'a'+i, b = 'b'+i;
    edges.push([a,b,0]);
    for (const child of children) edges.push([a,child,1],[b,child,1]);
    children = [a,b];
  }
  const people = new Set(edges.flatMap(([a,b]) => [a,b]));
  const {partners} = api.makeKinshipGraph(edges);
  const cards = new Map([...people].map(id => [id,{width:108,height:64}]));
  const {width,position} = api.layoutComparison(people,edges,cards,partners,null,{compact:true,ancestorRoot:'root'});
  assert.equal(position.size,61);
  assert.ok(width < 1000);
  for (let i=0; i<30; i++) {
    assert.ok(Math.abs(position.get('a'+i).x+position.get('b'+i).x-2*position.get('root').x)<1e-6);
  }
});

test('direct line keeps asymmetric ancestors centered with partners, siblings and descendants visible', () => {
  const edges = [['a','b',0],['a','focus',1],['b','focus',1],['a','sib',1],['b','sib',1],
    ['c','d',0],['c','a',1],['d','a',1],['e','d',1],['mate','d',0],
    ['focus','spouse',0],['focus','child',1],['spouse','child',1]];
  const people = new Set(edges.flatMap(([a,b]) => [a,b]));
  const {partners} = api.makeKinshipGraph(edges);
  const cards = new Map([...people].map(id => [id,{width:100,height:44}]));
  for (const mode of [{compact:true},{compact:false},{pedigree:true,compact:true}]) {
    const {position,adjustable} = api.layoutComparison(people,edges,cards,partners,null,
      {...mode,treeWidth:500,ancestorRoot:'focus'});
    assert.ok(adjustable);
    assert.equal(position.size,people.size);
    const x = id => position.get(id).x;
    assert.equal(x('a'),(x('c')+x('d'))/2);
    assert.equal(x('d'),x('e'));
    assert.ok(Math.abs(x('focus')+x('sib')-x('a')-x('b')) < 1e-6);
    assert.ok(x('mate') > x('d') && x('d') > x('c'));
    assert.ok(position.get('child').y > position.get('focus').y);
  }
});

test('pedigree width changes spacing continuously while preserving columns, generations and centered forks', () => {
  const edges = [['root','a',1],['root','b',1],['a','x',1],['b','y',1],['x','p',1],['x','q',1]];
  const people = new Set(edges.flatMap(([a,b]) => [a,b]));
  const cards = new Map([...people].map(id => [id,{width:44,height:44}]));
  const draw = treeWidth => api.layoutComparison(people,edges,cards,new Map(),null,
    {pedigree:true,treeWidth,alignTips:true,diagonal:true});
  const normal = draw();
  let last = 0;
  for (const percent of [60,70,80,90,100,125,175,250]) {
    const {width,position,adjustable} = draw(percent);
    assert.ok(adjustable && width > last);
    if (percent === 100) assert.equal(width,normal.width);
    last = width;
    const x = id => position.get(id).x;
    assert.equal(x('a'),x('x'));
    assert.equal(x('b'),x('y'));
    assert.ok(Math.abs(x('x')-(x('p')+x('q'))/2) < 1e-6);
    assert.ok(x('q')-x('p') >= 52 && x('y')-x('q') >= 52);
    for (const [id,point] of position) assert.equal(point.y,normal.position.get(id).y);
  }
});

test('uneven branches center on the outer children after resizing and aligning tips', () => {
  // One side ends a generation earlier. Its fork can pass through an
  // invisible row, and the labels above it are wider than the leaves.
  const families = [
    [['p','q'],['left','right']], [['left'],['a']], [['right'],['j']],
    [['a'],['b','c']], [['b'],['d']], [['c'],['f','g']], [['j'],['k']],
    [['d'],['t1','t2']], [['f'],['t3']], [['g'],['t4']], [['k'],['r1','r2']]
  ];
  const edges = [['p','q',0],...families.flatMap(([parents,children]) =>
    parents.flatMap(p => children.map(c => [p,c,1])))];
  const {partners} = api.makeKinshipGraph(edges);
  const check = ({panel,rejoin,...options}) => {
    const links = rejoin ? [...edges,['gp','p',1],['gq','q',1]] : edges;
    const people = new Set(links.flatMap(([a,b]) => [a,b]));
    // A second panel uses the same column packing as a rejoining tree.
    if (panel) people.add('extra');
    const cards = new Map([...people].map(id => {
      const symbol = ['p','q','a','left','d','g','k'].includes(id) ? 134 : 44;
      const card = /^[tr]\d/.test(id) ? 138 : id === 'p' ? 124 : 82;
      return [id,{width:options.pedigree ? symbol : card,height:44}];
    }));
    const {position,joints,wires,width} = api.layoutComparison(people,links,cards,partners,null,options);
    const x = id => position.get(id).x;
    for (const [[a,b],children] of families) {
      const y = position.get(a).y;
      const start = b ? joints.find(j => j.cy === y).cx : x(a);
      const center = (x(children[0])+x(children.at(-1)))/2;
      assert.ok(Math.abs(start-center) < 1e-6, a+' at '+options.treeWidth+'%');
      assert.ok(wires.some(w => w.kind === 'descent' && Math.abs(w.x1-center) < 1e-6 &&
        Math.abs(w.x2-center) < 1e-6 && Math.abs(w.y1-y) <= 22 && w.y1 !== w.y2));
    }
    const rows = new Map();
    for (const [id,{y}] of position) {
      const half = cards.get(id).width/2;
      assert.ok(x(id) >= half && x(id)+half <= width);
      if (!rows.has(y)) rows.set(y,[]);
      for (const other of rows.get(y)) assert.ok(Math.abs(x(id)-x(other)) >= half+cards.get(other).width/2);
      rows.get(y).push(id);
    }
  };
  for (const alignTips of [false,true]) for (let treeWidth=60; treeWidth<=250; treeWidth+=5) {
    check({pedigree:true,alignTips,diagonal:alignTips,treeWidth});
    check({pedigree:true,alignTips,diagonal:alignTips,treeWidth,rejoin:true});
  }
  for (const panel of [false,true]) for (const compact of [false,true]) for (const treeWidth of [150,200,250]) {
    check({wildwood:true,compact,treeWidth,panel});
  }
  for (const treeWidth of [100,150,250]) check({compact:true,treeWidth});
});

test('Pedigree can move an older stem to avoid bends while keeping the last forks centered', () => {
  // An adjacent family limits how far the two unions of b can slide.
  const pairs = [['a','b',0],['b','c',0],['u','v',0]];
  const facts = new Map(pairs.map(([a,b]) => [a+','+b,{width:32,height:4}]));
  const {partners} = api.makeKinshipGraph(pairs);
  for (const reverse of [false,true]) for (const tips of [false,true]) {
    const unions = [[['a','b'],['mid']],[['b','c'],['e','m']]];
    if (reverse) unions.reverse();
    const families = [...unions,[['mid'],['fork']],[['fork'],['l','r']]];
    if (!tips) families.push([['l'],['p']],[['p'],['t1','t2']],[['r'],['f','g']],
      [['f'],['t3']],[['g'],['t4']]);
    families.push([['s'],['u','a']],[['u','v'],['d0','d1']],[['m'],['x0','x1','x2']]);
    const edges = [...pairs,...families.flatMap(([parents,kids]) =>
      parents.flatMap(p => kids.map(c => [p,c,1])))];
    const people = new Set(edges.flatMap(([a,b]) => [a,b]));
    const cards = new Map([...people].map(id => [id,{height:44,labelHeight:id.length === 1 ? 42 : 0,
      width:id === 'a' ? 68 : ['b','c','mid','m','e','u','v'].includes(id) ? 82 : 44}]));
    for (const treeWidth of [60,65,80,100,250]) for (const diagonal of [false,true]) {
      const {position,wires} = api.layoutComparison(people,edges,cards,partners,facts,
        {pedigree:true,alignTips:true,treeWidth,diagonal,inverted:reverse});
      const x = id => position.get(id).x, y = id => position.get(id).y;
      const center = (a,b) => (x(a)+x(b))/2;
      if (tips || treeWidth >= 100) assert.ok(Math.abs(x('fork')-center('l','r')) < 1e-6);
      if (tips) continue;
      assert.equal(x('mid'),x('fork'));
      assert.ok(wires.some(w => w.kind === 'descent' && w.x1 === x('mid') && w.x2 === x('mid') &&
        w.y1 === y('a') && w.y2 === y('mid')));
      assert.ok(x('l') < x('fork') && x('fork') < x('r'));
      assert.ok(Math.abs(x('p')-center('t1','t2')) < 1e-6);
      assert.ok(Math.abs(x('r')-center('t3','t4')) < 1e-6);
    }
  }
});

test('Wildwood uses the space between partners to center both branches of a rejoining family', () => {
  const edges = [['a','b',0],['b','c',0],['a','x',1],['b','x',1],['b','y',1],['c','y',1],
    ['x','z',0],['z','y',0],['x','left',1],['z','left',1],['z','right',1],['y','right',1],
    ['z','tip',1],['y','tip',1]];
  for (let i=0; i<8; i++) edges.push(['right','leaf'+i,1]);
  const people = new Set(edges.flatMap(([a,b]) => [a,b]));
  const cards = new Map([...people].map(id => [id,{width:82,height:44}]));
  const {partners} = api.makeKinshipGraph(edges);
  for (const treeWidth of [150,200,250]) {
    const {position,joints} = api.layoutComparison(people,edges,cards,partners,null,
      {wildwood:true,compact:true,treeWidth});
    const x = id => position.get(id).x;
    const check = (a,b,center) => {
      assert.ok(x(a)+41 < center && center < x(b)-41);
      assert.ok(joints.some(j => j.cy === position.get(a).y && Math.abs(j.cx-center)<1e-6));
    };
    check('a','b',x('x'));
    check('b','c',x('y'));
    check('x','z',x('left'));
    check('z','y',(x('right')+x('tip'))/2);
    assert.ok(Math.abs(x('right')-(x('leaf0')+x('leaf7'))/2)<1e-6);
  }
});

test('aligning pedigree tips keeps shorter siblings on opposite sides of a longer branch', () => {
  const edges = [['root','left',1],['root','middle',1],['root','right',1],
    ['middle','child',1],['child','tip',1]];
  const people = new Set(edges.flatMap(([a,b]) => [a,b]));
  const cards = new Map([...people].map(id => [id,{width:44,height:44}]));
  const draw = alignTips => api.layoutComparison(people,edges,cards,new Map(),null,{pedigree:true,alignTips});
  const natural = draw(false), aligned = draw(true);
  for (const id of people) assert.equal(aligned.position.get(id).x,natural.position.get(id).x);
  for (const id of ['left','right']) assert.equal(aligned.position.get(id).y,aligned.position.get('tip').y);
  assert.equal(aligned.position.size,people.size);
  assert.equal(api.comparisonCrossings(aligned.wires).size,0);
});

test('pedigree draws each person once when branches reconnect and keeps the two unions distinct', () => {
  const edges = [['siblings-0','a',1],['siblings-0','b',1],['a','x',1],['b','y',1],
    ['x','first',1],['y','first',1],['y','second',1],['z','second',1],
    ['first','tip1',1],['second','tip2',1],['second','tip3',1]];
  const people = new Set(edges.flatMap(([a,b])=>[a,b]));
  const cards = new Map([...people].slice(1).map(id => [id,{width:82,height:44,labelHeight:46}]));
  const {partners} = api.makeKinshipGraph([['x','y',0],['y','z',0]]);
  const {position,couples,wires} = api.layoutComparison(people,edges,cards,partners,null,{pedigree:true});
  const x = id => position.get(id).x;
  assert.deepEqual(new Set(position.keys()),people);
  assert.equal(couples.length,2);
  assert.ok(x('x') < x('first') && x('first') < x('y') && x('y') < x('second') && x('second') < x('z'));
  assert.equal(x('first'),x('tip1'));
  assert.equal(x('second'),(x('tip2')+x('tip3'))/2);
  assert.equal(position.get('tip1').y,position.get('tip3').y);
  assert.ok(wires.every(w => [w.x1,w.x2,w.y1,w.y2].every(Number.isFinite)));
});

test('comparisons draw a separate descent from each parental couple to the correct half-sibling', () => {
  const families = [[['parent','a'],['one']],[['parent','b'],['two']],
    [['partner','one'],[]],[['partner','two'],[]]];
  const links = families.flatMap(([[a,b],kids]) => [[a,b,0],...kids.flatMap(c => [[a,c,1],[b,c,1]])]);
  const graph = api.makeKinshipGraph(links);
  const base = api.compareKinship('partner','parent',graph,'M','all-paths');
  const {people,edges} = api.withDocumentedPartners(base,families);
  const cards = new Map([...people].map(id => [id,{width:106,height:44}]));
  for (const options of [{},{compact:true},{wildwood:true},{pedigree:true}]) {
    const {wires,position} = api.layoutComparison(people,edges,cards,graph.partners,null,options);
    for (const [parents,[child]] of families.slice(0,2)) {
      const {x,y} = position.get(child);
      const entry = wires.find(w => w.kind === 'descent' && w.x1 === w.x2 && w.y1 < y-22 &&
        w.y2 >= y-22 && Math.abs(w.x2-x) < cards.get(child).width/2);
      assert.ok(entry,child);
      assert.deepEqual(new Set(entry.route.parents),new Set(parents));
    }
  }
});

test('family printouts use the same parentage as the diagram, including a single adopter', () => {
  const raw = sample.replace('1 FAMC @HOUSE_B@','1 FAMC @HOUSE_B@\n1 ADOP\n2 FAMC @HOUSE_A@\n3 ADOP WIFE');
  const model = readGedcom(raw,{strict:true});
  const birth = model.families[1].partners;
  const adopter = model.families[0].partners[1];
  const full = {graph:api.treeKinshipGraph(model), ...api.diagramFamilies(model)};
  const lineage = api.lineageDiagram(model, full.graph);
  for (const [{families,graph,parentGroups},parents] of [[full,[...birth,adopter]],[lineage,birth]]) {
    const ids = model.people.map(p => p.id);
    const branch = api.branchKinshipScope('',graph,families,{allPeople:ids});
    const printed = api.printFamilies(ids,families).filter(f => f.kids.includes(kite));
    assert.deepEqual([...printed.flatMap(f => f.adults)].sort(),[...parents].sort());
    const cards = new Map(ids.map(id => [id,{width:142,height:72}]));
    for (const options of [{},{compact:true},{wildwood:true},{pedigree:true}]) {
      // The adopter is also a grandparent, so one descent spans two rows.
      const {position,wires} = api.layoutComparison(branch.people,branch.edges,cards,graph.partners,null,
        {...options,parentGroups,birthYears:api.wildwoodBirthYears(model.archive)});
      const {x,y} = position.get(kite);
      const stems = wires.filter(w => w.kind === 'descent' && w.x1 === w.x2 && w.y1 < y-36 && w.y2 >= y-36 && Math.abs(w.x2-x) < 71);
      assert.equal(stems.length,parents.includes(adopter) ? 2 : 1,JSON.stringify(options));
    }
    assert.deepEqual([...branch.edges].filter(([,id,n]) => id === kite && n).map(([p]) => p).sort(),[...parents].sort());
  }
});

test('one GEDCOM can supply two separate parent records for the same siblings', () => {
  const model = readGedcom(`0 HEAD
1 GEDC
2 VERS 7.0
0 @A@ INDI
1 NAME Alex
1 FAMS @F1@
0 @B@ INDI
1 NAME Billie
1 FAMS @F2@
0 @C@ INDI
1 NAME Chris
1 FAMC @F1@
1 FAMC @F2@
0 @D@ INDI
1 NAME Dani
1 FAMC @F1@
1 FAMC @F2@
0 @F1@ FAM
1 HUSB @A@
1 CHIL @C@
1 CHIL @D@
0 @F2@ FAM
1 WIFE @B@
1 CHIL @C@
1 CHIL @D@
0 TRLR
`,{strict:true});
  const {families,parentGroups} = api.diagramFamilies(model);
  const graph = api.treeKinshipGraph(model);
  const ids = model.people.map(p => p.id);
  const [a,b,c,d] = ids;
  const {people,edges} = api.branchKinshipScope('',graph,families,{allPeople:ids});
  const cards = new Map(ids.map((id,i) => [id,{width:[156,163,100,173][i],height:44}]));
  assert.equal(graph.partners.size,0);
  for (const mode of [{},{compact:true},{wildwood:true},{pedigree:true}]) {
    for (const treeWidth of [60,100,250]) {
      const {position,wires} = api.layoutComparison(people,edges,cards,graph.partners,null,{...mode,treeWidth,parentGroups});
      const x = id => position.get(id).x;
      assert.ok(Math.abs(x(a)+x(b)-x(c)-x(d)) < 1e-6);
      assert.equal(position.get(a).y,position.get(b).y);
      const bars = wires.filter(w => w.y1 === w.y2);
      assert.equal(bars.length,2);
      assert.ok(wires.some(w => w.x1 === w.x2 && Math.abs(w.x1-(x(a)+x(b))/2) < 1e-6 &&
        w.y1 === bars[0].y1 && w.y2 === bars[1].y1));
    }
  }
});

test('centering through successive parent pairs makes room for neighboring families', () => {
  for (const groups of [{c:'ab',d:'ce',f:'dg'},{c:'ab',d:'ae',f:'bg'}]) {
    const parentGroups = new Map(Object.entries(groups).map(([child,pair]) => [child,[[...pair]]]));
    const edges = Object.entries(groups).flatMap(([child,pair]) => [...pair].map(p => [p,child,1]));
    const people = new Set(edges.flatMap(([a,b]) => [a,b]));
    const cards = new Map([...people].map(id => [id,{width:70+id.charCodeAt(0)%7*12,height:44}]));
    for (const mode of [{},{compact:true},{wildwood:true},{wildwood:true,compact:true},{pedigree:true}]) {
      for (const treeWidth of [60,100,250]) {
        const {position,width} = api.layoutComparison(people,edges,cards,new Map(),null,{...mode,treeWidth,parentGroups});
        for (const [child,[a,b]] of Object.entries(groups)) {
          const center = (position.get(a).x + position.get(b).x)/2;
          assert.ok(Math.abs(position.get(child).x-center) < 1e-6);
        }
        for (const [id,{x,y}] of position) {
          const half = cards.get(id).width/2;
          assert.ok(x >= half && x+half <= width);
          for (const [peer,point] of position) {
            if (peer !== id && point.y === y) assert.ok(Math.abs(x-point.x) >= half+cards.get(peer).width/2);
          }
        }
      }
    }
  }
});

test('two fathers, a donor and a carrier stay distinct in layouts, chromosome paths and print', () => {
  const model = readGedcom([
    '0 HEAD','1 GEDC','2 VERS 7.0',
    '0 @A@ INDI','1 NAME Jo','1 SEX M','1 FAMS @F@',
    '0 @B@ INDI','1 NAME Max','1 SEX M','1 FAMS @F@',
    '0 @D@ INDI','1 NAME Eva','1 SEX F',
    '0 @G@ INDI','1 NAME Ana','1 SEX F',
    '0 @C@ INDI','1 NAME Sam','1 SEX M','1 FAMC @F@',
    '1 _GENEALIB_PARENT @B@','2 ROLE SPERM',
    '1 _GENEALIB_PARENT @D@','2 ROLE EGG_DONOR',
    '1 _GENEALIB_PARENT @G@','2 ROLE SURROGATE',
    '0 @F@ FAM','1 HUSB @A@','1 WIFE @B@','1 CHIL @C@','0 TRLR'
  ].join('\n'),{strict:true});
  const ids = model.people.map(p=>p.id);
  const [a,b,donor,carrier,child] = ids;
  const options = new Map(model.people.map(p=>[p.id,{dataset:p}]));
  const line = api.traceLineage(child,'chrY-chrMT',options);
  assert.deepEqual([...line.paternal],[b]);
  assert.deepEqual([...line.maternal],[donor]);
  const graph = api.treeKinshipGraph(model);
  const {families,parentGroups} = api.diagramFamilies(model);
  const {people,edges} = api.branchKinshipScope('',graph,families);
  const cards = new Map(ids.map(id=>[id,{width:128,height:56}]));
  for (const layout of [{},{compact:true},{compact:true,wildwood:true},{pedigree:true}]) {
    const {wires,position,couples} = api.layoutComparison(people,edges,cards,graph.partners,null,{...layout,parentGroups});
    assert.equal(position.size,5);
    assert.equal(couples.length,1);
    const routes = new Set(wires.filter(w=>w.kind==='descent' && w.route?.parents)
      .map(w=>[...w.route.parents].sort().join(',')));
    assert.deepEqual(routes,new Set([[a,b].sort().join(','),donor,carrier]));
  }
  const groups = api.familySheetGroups(api.printFamilies(ids,families),id=>id,null,model.families);
  const names = groups.flatMap(group=>group.rows.map(r=>r.name));
  assert.ok(names.includes(donor+' (egg donor)'));
  assert.ok(names.includes(carrier+' (gestational carrier)'));
});

test('a child has one card and independent solid descents from both recorded couples', () => {
  const people = new Set(['a','b','c','d','child']);
  const parents = [['a','b'],['c','d']];
  const parentGroups = new Map([['child',parents]]);
  const edges = parents.flatMap(([a,b]) => [[a,b,0],[a,'child',1],[b,'child',1]]);
  const cards = new Map([...people].map(id => [id,{width:142,height:72}]));
  const partners = api.makeKinshipGraph(edges).partners;
  const renderer = vm.createContext({treeSvgElement:(tag,attrs) => ({tag,...attrs})});
  vm.runInContext(read('scripts/lineage.js'),renderer);
  for (const compact of [false,true]) for (const wildwood of [false,true]) for (const inverted of [false,true]) {
    const options = {compact,wildwood,inverted,treeWidth:250,parentGroups};
    const {position,wires,joints,couples} = api.layoutComparison(people,edges,cards,partners,null,options);
    assert.equal(position.size,people.size);
    assert.deepEqual(Array.from(couples,([a,b]) => [a,b].sort().join('')).sort(),['ab','cd']);
    const {x,y} = position.get('child');
    const stems = wires.filter(w => w.kind === 'descent' && w.x1 === w.x2 && w.y2 === y+(inverted ? 36 : -36));
    assert.deepEqual(Array.from(stems,w => w.x2-x).sort((a,b) => a-b),[-16,16]);
    assert.deepEqual(Array.from(stems,w => w.route.parents.slice().sort().join('')).sort(),['ab','cd']);
    const lines = [];
    renderer.drawComparisonWires({append:(...items) => lines.push(...items)},wires,joints,true,inverted);
    assert.ok(lines.length);
    assert.ok(lines.every(line => !line['stroke-dasharray']));
  }
  // Filtering to one parent from each couple must not manufacture a third couple.
  const rank = new Map([['a',0],['d',0],['child',1]]);
  const partial = api.comparisonFamilies([['a','child',1],['d','child',1]],cards,rank,false,parentGroups);
  assert.deepEqual(Array.from(partial.routes,r => r.parents.length),[1,1]);
});

test('disconnected families share year positions and decade wraps despite different card heights', () => {
  const birthYears = new Map([['early',1880],['later',1910],['partner',1914],['other',1910]]);
  const edges = [['early','later',1],['later','partner',0]];
  for (let i = 0; i < 10; i++) {
    for (const parent of ['later','other']) {
      const child = parent+i;
      birthYears.set(child,1940+i);
      edges.push([parent,child,1]);
      if (parent === 'later') edges.push(['partner',child,1]);
    }
  }
  // The earlier family needs several rows for the 1940s, including
  // a birth year wider than its nominal column at the narrowest setting.
  for (let i = 0; i < 12; i++) {
    birthYears.set('extra'+i,1943);
    edges.push(['later','extra'+i,1],['partner','extra'+i,1]);
  }
  const people = new Set([...birthYears.keys(),'unknown','undated']);
  edges.push(['unknown','undated',1]);
  const cards = new Map([...people].map((id,i)=>[id,{width:130,height:64+20*(i%5)}]));
  cards.get('other').ancestorHeight = 90;
  const partners = api.makeKinshipGraph(edges).partners;
  for (const wildwood of [false,true]) for (const inverted of [false,true]) {
    const {position,width,height} = api.layoutComparison(people,edges,cards,partners,null,
      {compact:true,wildwood,inverted,birthYears,treeWidth:60});
    const point = id => position.get(id);
    assert.equal(position.size,people.size);
    assert.equal(point('later').y,point('other').y);
    assert.equal(point('partner').y,point('later').y);
    assert.equal(point('later3').y,point('extra11').y);
    assert.notEqual(point('later0').rowEdge,point('later9').rowEdge);
    const direction = inverted ? -1 : 1;
    assert.ok((point('undated').y-point('unknown').y)*direction > 0);
    for (let i = 0; i < 10; i++) {
      const a = point('later'+i), b = point('other'+i);
      assert.equal(a.y,b.y);
      assert.equal(a.rowEdge,b.rowEdge);
      if (i) assert.ok((a.y-point('later'+(i-1)).y)*direction > 0);
    }
    for (const [id,{x,y}] of position) {
      const {width:w,height:h} = cards.get(id);
      assert.ok(x-w/2 >= 0 && x+w/2 <= width && y-h/2 >= 0 && y+h/2 <= height);
    }
  }
});

test('automatic compact width relieves parallel detours while keeping uncrowded rows narrow', () => {
  // Two dated families share a timeline. Keep the same cards and links,
  // but vary whether one side of the first family fills an entire decade.
  const cards = new Map(), edges = [], dates = new Map();
  function add(id,year,...parents) {
    cards.set(id,{width:110,height:90});
    dates.set(id,year);
    for (const parent of parents) edges.push([parent,id,1]);
  }
  add('root',1800);
  for (let i=0; i<8; i++) add('parent'+i,1830+i*2,'root');
  add('peer',1870);
  add('other',1900,'peer');
  const spread = new Map(dates);
  for (let i=0; i<40; i++) {
    const year = 1870+Math.floor(i*25/40);
    const a = 'a'+i, b = 'b'+i, p = 'p'+i, q = 'q'+i;
    add(a,year,'parent'+Math.floor(i/5));
    add(b,year+1);
    edges.push([a,b,0]);
    add(p,year+23,a,b);
    add(q,year+23);
    edges.push([p,q,0]);
    const family = [a,b,p,q];
    for (let j=0; j<3; j++) {
      const child = 'child'+i+'-'+j;
      add(child,year+53+j*4,p,q);
      family.push(child);
    }
    for (const id of family) spread.set(id,dates.get(id)-year+1870+(i*11%25));
  }
  const partners = api.makeKinshipGraph(edges).partners;
  const draw = (birthYears,treeWidth) => api.layoutComparison(new Set(cards.keys()),edges,cards,partners,
    null,{compact:true,birthYears,treeWidth});
  const narrow = draw(dates,60), normal = draw(dates), wide = draw(dates,150);
  assert.ok(narrow.width < normal.width && normal.width < wide.width);
  assert.ok(normal.width > draw(spread).width);
  assert.equal(normal.width,draw(dates,100).width);
  assert.equal(normal.position.size,cards.size);
  assert.equal(normal.position.get('peer').y,normal.position.get('a0').y);
  const runs = layout => layout.wires.filter(w => w.kind === 'descent' && w.x1 !== w.x2);
  const travel = layout => runs(layout).reduce((total,w) => total+Math.abs(w.x2-w.x1),0);
  assert.ok(travel(normal) < travel(narrow)/2);
  // At any horizontal position count only branches between the same two rows.
  const lines = runs(normal);
  for (const line of lines) {
    const x = Math.min(line.x1,line.x2);
    const parallel = lines.filter(w => w.route.track.level === line.route.track.level &&
      Math.min(w.x1,w.x2) <= x && x < Math.max(w.x1,w.x2));
    assert.ok(parallel.length <= 8);
  }
});

test('horizontal flip reflects the whole canvas, including forks, curves and separate trees', () => {
  for (const separate of [false,true]) {
    const ids = new Set(tree.people.map(person => person.id));
    if (separate) ids.add('unrelated');
    const cards = new Map([...ids].map((id,i) => [id,{width:90+i*7,height:44}]));
    for (const mode of [{},{compact:true},{wildwood:true},{compact:true,wildwood:true},
      {compact:true,pedigree:true,alignTips:true,diagonal:true}]) for (const inverted of [false,true]) {
      const draw = mirrored => api.layoutComparison(ids,tree.links,cards,graph.partners,null,
        {...mode,inverted,mirrored,treeWidth:135});
      const normal = draw(false), flipped = draw(true);
      const reflect = x => normal.width-x;
      assert.equal(flipped.width,normal.width);
      assert.equal(flipped.height,normal.height);
      for (const [id,point] of normal.position) {
        const moved = flipped.position.get(id);
        assert.equal(moved.x,reflect(point.x));
        assert.equal(moved.y,point.y);
      }
      assert.equal(flipped.wires.length,normal.wires.length);
      for (const [i,wire] of normal.wires.entries()) {
        const moved = flipped.wires[i];
        for (const key of ['x1','x2','ax','bx']) {
          if (wire[key] !== undefined) assert.equal(moved[key],reflect(wire[key]));
        }
        if (wire.route?.fan) assert.equal(moved.route.x,reflect(wire.route.x));
        assert.equal(moved.y1,wire.y1);
        assert.equal(moved.y2,wire.y2);
      }
      for (const [i,joint] of normal.joints.entries()) assert.equal(flipped.joints[i].cx,reflect(joint.cx));
    }
  }
});

test('horizontal flip keeps routed marriage labels and rounded ends on their lines', () => {
  const draw = mirrored => historicalLayout('britain','Henry VIII',{mirrored});
  const normal = draw(false), flipped = draw(true);
  const labels = normal.couples.filter(pair => pair[3] !== undefined);
  assert.ok(labels.length);
  for (const [a,b,y,x] of labels) {
    const pair = flipped.couples.find(p => p[0] === a && p[1] === b);
    assert.equal(pair[2],y);
    assert.equal(pair[3],normal.width-x);
  }
  for (const [i,{route}] of normal.wires.entries()) {
    if (!route.bend) continue;
    assert.equal(flipped.wires[i].route.left,normal.width-route.right);
    assert.equal(flipped.wires[i].route.right,normal.width-route.left);
  }
});

test('oldest at bottom reflects each generation, its links and the space for earlier ancestors', () => {
  const ids = new Set(tree.people.map(person => person.id));
  const cards = new Map([...ids].map((id,i) => [id,{width:150,height:60+i*8}]));
  cards.get(pine).ancestorHeight = 100;
  for (const compact of [false,true]) for (const wildwood of [false,true]) {
    const draw = inverted => api.layoutComparison(ids, tree.links, cards, graph.partners, null, {compact,wildwood,inverted});
    const normal = draw(false), flipped = draw(true);
    const {width, height, position, wires, joints, couples} = flipped;
    assert.equal(width,normal.width);
    assert.equal(height,normal.height);
    for (const [parent,child,steps] of tree.links) {
      if (steps) assert.ok(position.get(parent).y > position.get(child).y);
    }
    for (const [id,point] of position) {
      const before = normal.position.get(id);
      assert.equal(point.x,before.x);
      assert.equal(point.y,height-before.y);
      assert.equal(point.rowEdge,height-before.rowEdge);
    }
    assert.ok(position.get(pine).y + 30 + 100 < height);
    for (const [i,wire] of wires.entries()) {
      assert.equal(wire.y1,height-normal.wires[i].y1);
      assert.equal(wire.y2,height-normal.wires[i].y2);
    }
    for (const [i,joint] of joints.entries()) assert.equal(joint.cy,height-normal.joints[i].cy);
    for (const [a,b,y] of couples) {
      assert.equal(position.get(a).y,y);
      assert.equal(position.get(b).y,y);
    }
  }
});

test('compact layout aligns siblings across uneven branches and separates generations in both directions', () => {
  const levels = [
    ['root'],
    ['a','mate','b','c','d'],
    ['aa','ab','ac','ba','da','db'],
    ['aaa','aab','baa']
  ];
  const people = new Set(levels.flat());
  const edges = [['a','mate',0]];
  for (const [parent, children] of [
    ['root',['a','b','c','d']], ['a',['aa','ab','ac']], ['mate',['aa','ab','ac']],
    ['b',['ba']], ['d',['da','db']], ['aa',['aaa','aab']], ['ba',['baa']]
  ]) {
    for (const child of children) edges.push([parent,child,1]);
  }
  const partners = api.makeKinshipGraph(edges).partners;
  const cards = new Map([...people].map((id,i) => [id,{width:90+i*3,height:45+(i%5)*30}]));
  const facts = new Map([['a,mate',{width:95,height:110}]]);
  for (const inverted of [false,true]) {
    const {position,wires} = api.layoutComparison(people,edges,cards,partners,facts,{compact:true,inverted});
    assert.equal(api.comparisonCrossings(wires).size,0);
    let previousEnd = -Infinity;
    for (const level of levels) {
      assert.equal(new Set(level.map(id => position.get(id).y)).size,1);
      assert.equal(new Set(level.map(id => position.get(id).rowEdge)).size,1);
      const center = position.get(level[0]).y * (inverted ? -1 : 1);
      const half = Math.max(...level.map(id => cards.get(id).height/2));
      assert.ok(center - Math.max(half,level.includes('a') ? 110 : 0) > previousEnd);
      previousEnd = center + half;
    }
  }
});

test('compact siblings can share horizontal space with a wider generation below', () => {
  const people = new Set(['root','a','b','c','wide']);
  const edges = ['a','b','c'].map(id => ['root',id,1]);
  edges.push(['b','wide',1]);
  const cards = new Map([...people].map(id => [id,{width:id === 'wide' ? 480 : 100,height:65}]));
  const {position,width} = api.layoutComparison(people,edges,cards,new Map(),null,{compact:true});
  assert.equal(position.get('a').y,position.get('b').y);
  assert.equal(position.get('c').y,position.get('b').y);
  assert.ok(position.get('wide').y > position.get('b').y);
  assert.ok(width < 580);
});

test('compact layout wraps wide sibling groups before the next generation starts', () => {
  const children = Array.from({length:16}, (_,i) => 'child-' + i);
  const people = new Set(['a','b',...children,'grandchild']);
  const edges = children.flatMap(id => [['a',id,1],['b',id,1]]);
  edges.push([children[3],'grandchild',1]);
  const cards = new Map([...people].map((id,i) => [id,{width:100+i%3*24, height:50+i%4*17}]));
  const partners = new Map([['a',new Set(['b'])],['b',new Set(['a'])]]);
  const facts = new Map([['a,b',{width:110,height:70}]]);
  const standard = api.layoutComparison(people,edges,cards,partners,facts);
  const layout = api.layoutComparison(people,edges,cards,partners,facts,{compact:true});
  const {position, width, height, couples, wires} = layout;
  assert.ok(width < standard.width / 2);
  assert.ok(new Set(children.map(id => position.get(id).y)).size > 1);
  const siblingBottom = Math.max(...children.map(id => position.get(id).y + cards.get(id).height/2));
  assert.ok(siblingBottom < position.get('grandchild').y - cards.get('grandchild').height/2);
  assert.equal(position.size, people.size);
  assert.equal(couples.length, 1);
  assert.ok(couples[0][2] >= 70 + 4);
  assert.equal(api.comparisonCrossings(wires).size, 0);
  for (const [parent,child] of edges) assert.ok(position.get(parent).y < position.get(child).y);
  for (const [id,point] of position) {
    const card = cards.get(id);
    assert.ok(point.x >= card.width/2 && point.x + card.width/2 <= width);
    assert.ok(point.y >= card.height/2 && point.y + card.height/2 <= height);
    for (const [other,p] of position) {
      if (id === other) continue;
      const peer = cards.get(other);
      assert.ok(Math.abs(point.x-p.x) >= (card.width+peer.width)/2 ||
        Math.abs(point.y-p.y) >= (card.height+peer.height)/2);
    }
  }
});

test('compact layout folds wide branches even when every sibling has descendants', () => {
  const siblings = Array.from({length:12}, (_,i) => 'child-' + i);
  const edges = [];
  for (const id of siblings) {
    const partner = id + '-partner';
    edges.push(['root',id,1],[id,partner,0]);
    for (let i=0; i<5; i++) edges.push([id,id+'-'+i,1],[partner,id+'-'+i,1]);
  }
  const people = new Set(edges.flatMap(([a,b]) => [a,b]));
  const partners = api.makeKinshipGraph(edges).partners;
  const cards = new Map([...people].map((id,i) => [id,{width:94+i%5*8,height:50+i%3*20}]));
  const standard = api.layoutComparison(people,edges,cards,partners);
  for (const inverted of [false,true]) {
    const layout = api.layoutComparison(people,edges,cards,partners,null,{compact:true,inverted});
    const {width,height,position,wires} = layout;
    assert.ok(width < standard.width / 2);
    assert.ok(width < 2.2 * height && height < width);
    assert.equal(position.size,people.size);
    assert.equal(api.comparisonCrossings(wires).size,0);
    for (const [a,b,steps] of edges) {
      const delta = (position.get(b).y - position.get(a).y) * (inverted ? -1 : 1);
      assert.ok(steps ? delta > 0 : delta === 0);
    }
    for (const [id,{x,y}] of position) {
      const card = cards.get(id);
      assert.ok(x >= card.width/2 && x + card.width/2 <= width);
      assert.ok(y >= card.height/2 && y + card.height/2 <= height);
      for (const [other,p] of position) {
        if (other === id) continue;
        const peer = cards.get(other);
        assert.ok(Math.abs(x-p.x) >= (card.width+peer.width)/2 ||
          Math.abs(y-p.y) >= (card.height+peer.height)/2);
      }
    }
  }
});

test('a folded Compact stem only goes around the households above its destination', () => {
  const edges = [['root','short',1],['root','wide',1],['short','a',1],['short','b',1]];
  for (let i = 0; i < 5; i++) {
    const id = 'branch'+i;
    edges.push(['wide',id,1],[id,id+'a',1],[id,id+'b',1]);
  }
  const people = new Set(edges.flatMap(([a,b]) => [a,b]));
  const cards = new Map([...people].map(id => [id,{width:110,height:64}]));
  for (const inverted of [false,true]) for (const treeWidth of [60,90]) {
    const {wires,position} = api.layoutComparison(people,edges,cards,new Map(),null,
      {compact:true,treeWidth,inverted});
    const lower = position.get('wide');
    const upper = ['short','a','b'].map(id => position.get(id));
    assert.ok(upper.every(p => inverted ? p.y > lower.y : p.y < lower.y));
    const drop = wires.find(w => w.y2 === lower.y && Math.abs(w.x2-lower.x) < 55);
    const detour = Math.abs(drop.route.x - lower.x);
    // A stem can pass just outside the small family. The width of
    // the five branches below the card should have no bearing on it.
    assert.ok(detour <= Math.max(...upper.map(p => Math.abs(p.x-lower.x))) + 110);
    assert.equal(api.comparisonCrossings(wires).size,0);
  }
});

function historicalLayout(name, focus, options = {}) {
  const inputs = [name].flat().map(historical);
  const demo = readGedcom(inputs,{strict:true,language:'en'});
  const graph = api.treeKinshipGraph(demo);
  const id = focus ? demo.people.find(p => p.name === focus).id : '';
  const families = demo.families.map(f => [f.partners,f.children]);
  const scope = api.branchKinshipScope(id,graph,families,
    {mode:focus ? 'direct' : 'branch',allPeople:new Set(demo.people.map(p => p.id))});
  const {people,edges} = focus ? api.withDocumentedPartners(scope,families) : scope;
  const cards = new Map(Array.from(people,id => [id,options.pedigree
    ? {width:86,height:44,labelHeight:46} : {width:138,height:172}]));
  const key = ([a,b]) => [a,b].sort().join(',');
  const pairs = demo.families.filter(f => f.partners.length === 2);
  const facts = new Map(pairs.map(f => [key(f.partners),options.pedigree
    ? {width:32,height:4} : {width:100,height:4+17*f.facts.length}]));
  const layout = api.layoutComparison(people,edges,cards,graph.partners,facts,
    {compact:true,birthYears:api.wildwoodBirthYears(demo.archive),...options});
  return {...layout,id,families,key,facts,people,edges,cards,demo};
}

test('narrow and wide pedigrees retain every union and clear the labels in the combined historical trees', () => {
  let previous = 0;
  for (const treeWidth of [60,100,250]) {
    const {position,width,couples,key,facts,wires,cards} = historicalLayout(['britain','spain','romanov','kennedy'],'',
      {pedigree:true,treeWidth,alignTips:true,inverted:treeWidth === 60});
    assert.ok(width > previous);
    previous = width;
    assert.equal(position.size,1382);
    assert.deepEqual(Array.from(couples,key).sort(),Array.from(facts.keys()).sort());
    for (const [a,b] of couples) assert.equal(position.get(a).y,position.get(b).y);
    const boxes = [];
    for (const [id,{x,y}] of position) {
      const {width:w,height,labelHeight} = cards.get(id);
      const half = w/2;
      assert.ok(x >= half && x+half <= width);
      const top = y-height/2-(treeWidth === 60 ? labelHeight : 0);
      boxes.push({left:x-half,right:x+half,top,bottom:top+height+labelHeight});
    }
    // Aligned lines can put labels close together on different rows.
    boxes.sort((a,b) => a.left-b.left);
    for (const [i,box] of boxes.entries()) {
      for (let j=i+1; j<boxes.length && boxes[j].left <= box.right; j++) {
        assert.ok(boxes[j].top > box.bottom || boxes[j].bottom < box.top);
      }
    }
    assert.ok(wires.every(w => [w.x1,w.y1,w.x2,w.y2].every(Number.isFinite)));
  }
});

test('stretching a pedigree keeps long sibling bars clear of names in other branches', () => {
  for (const treeWidth of [60,100,250]) {
    const {position,cards,wires} = historicalLayout('romanov','',{pedigree:true,treeWidth,alignTips:true});
    const bars = wires.filter(w => w.kind === 'descent' && w.y1 === w.y2);
    for (const [id,{x,y}] of position) {
      const {width,height,labelHeight} = cards.get(id);
      for (const {x1,x2,y1} of bars) {
        if (Math.max(x1,x2) <= x-width/2 || Math.min(x1,x2) >= x+width/2) continue;
        assert.ok(y1 <= y+height/2 || y1 >= y+height/2+labelHeight);
      }
    }
  }
});

test('Kennedy and royal trees occupy separate columns on one timeline', () => {
  for (const [names,a,b] of [
    [['britain','kennedy'],'Robert F. Kennedy III','Prince Harry, Duke of Sussex'],
    [['kennedy','britain'],'Andrew Shriver','George IV'],
    [['kennedy','spain'],'Patrick Kennedy','Prince Alexander of Hesse'],
    [['romanov','kennedy'],'John F. Kennedy','Tikhon Kulikovsky'],
    [['britain','spain','romanov','kennedy'],'John F. Kennedy','Vladimir Kirillovich of Russia']
  ]) {
    for (const options of [{},{wildwood:true,treeWidth:60,inverted:true},{compact:false,treeWidth:250,wildwood:true}]) {
      const {people,edges,demo,position,cards,wires} = historicalLayout(names,'',options);
      const [royals,kennedy] = api.connectedPanels(people,edges);
      const right = Math.max(...Array.from(royals.people,id=>position.get(id).x+cards.get(id).width/2));
      const left = Math.min(...Array.from(kennedy.people,id=>position.get(id).x-cards.get(id).width/2));
      assert.ok(left-right >= 32);
      const at = name => position.get(demo.people.find(p=>p.name===name).id);
      assert.equal(at(a).y,at(b).y);
      assert.equal(at(a).rowEdge,at(b).rowEdge);
      for (const {x1,x2} of wires) assert.ok(Math.max(x1,x2)<=right || Math.min(x1,x2)>=left);
    }
  }
});

test('historical layouts draw every person once and preserve family links', () => {
  for (const [names,count] of [
    [['britain','spain'],1074], [['britain','romanov'],903], [['spain','romanov'],1014],
    [['britain','spain','romanov'],1216], [['kennedy'],166], [['britain','spain','romanov','kennedy'],1382]
  ]) {
    const {position,edges,couples,key,facts,width,height} = historicalLayout(names,'');
    assert.equal(position.size,count);
    assert.deepEqual(Array.from(couples,key).sort(),Array.from(facts.keys()).sort());
    for (const [a,b,n] of edges) {
      if (n) assert.ok(position.get(a).y < position.get(b).y);
      else assert.equal(position.get(a).y,position.get(b).y);
    }
    for (const {x,y} of position.values()) assert.ok(x>=0 && x<=width && y>=0 && y<=height);
  }
});

test('extra partners balance around a shared parent without losing childless unions', () => {
  const mates = [...'abcdefg'];
  const edges = mates.flatMap(id => [['p',id,0], ...('abcf'.includes(id) ? [['p',id+id,1],[id,id+id,1]] : [])]);
  const people = new Set(edges.flatMap(([a,b]) => [a,b]));
  const {partners} = api.makeKinshipGraph(edges);
  const cards = new Map([...people].map(id => [id,{width:90,height:40,labelHeight:16}]));
  for (const mode of [{},{wildwood:true},{pedigree:true}]) {
    const args = [people,edges,cards,partners,null,{compact:true,...mode}];
    const original = api.partnerLayoutCost(api.routeComparison(...args));
    const layout = api.layoutComparison(...args);
    const improved = api.partnerLayoutCost(layout);
    assert.ok(improved.crossings < original.crossings);
    assert.ok(improved.span < original.span);
    assert.equal(layout.couples.length,mates.length);
    const x = id => layout.position.get(id).x;
    const left = mates.filter(id => x(id) < x('p')).length;
    assert.ok(Math.abs(mates.length - 2*left) <= 1);
  }
});

test('each of Henry VIII’s marriages gets one label and one line, including when children are shown', () => {
  for (const inverted of [false,true]) {
    const {wires,couples,joints,id,families,key,facts} = historicalLayout('britain','Henry VIII',{inverted});
    const marriages = families.filter(([pair]) => pair.includes(id));
    assert.equal(marriages.length,6);
    const lines = wires.filter(w => w.kind === 'union' && w.y1 === w.y2);
    assert.equal(lines.length,couples.length);
    for (const [pair,children] of marriages) {
      const labels = couples.filter(couple => key(couple) === key(pair));
      assert.equal(labels.length,1);
      const [,,y,x] = labels[0];
      if (x !== undefined) {
        const {width,height} = facts.get(key(pair));
        assert.ok(lines.some(w => w.y1 === y && w.x1 < x-width/2 && x+width/2 < w.x2));
        const edge = y + (inverted ? 1 : -1)*(height+4);
        assert.ok(!wires.some(w => w.x1 === w.x2 && Math.abs(w.x1-x) < width/2 &&
          Math.min(w.y1,w.y2) < Math.max(y,edge) && Math.max(w.y1,w.y2) > Math.min(y,edge)));
      }
      for (const child of children) {
        const stem = wires.find(w => w.kind === 'descent' && w.y1 === y && w.route.children?.includes(child));
        assert.ok(stem && joints.some(j => j.cy === y && j.cx === stem.x1));
      }
    }
  }
});

test('independent parent groups need separate entries while a large sibling group shares one stem', () => {
  const parents = [...'abcde'], children = [...'123456789'];
  const people = new Set([...parents,'middle',...children]);
  const edges = [...parents.map(p => [p,'middle',1]),...children.map(c => ['middle',c,1])];
  const parentGroups = new Map([['middle',parents.map(id => [id])]]);
  for (const pedigree of [false,true]) {
    const cards = new Map([...people].map(id => [id,{width:82,height:44}]));
    const draw = () => api.layoutComparison(people,edges,cards,new Map(),null,{compact:true,parentGroups,pedigree});
    const {connectionWidths} = draw();
    assert.deepEqual([...connectionWidths.keys()],['middle']);
    cards.get('middle').width = connectionWidths.get('middle');
    const {position,wires,connectionWidths:remaining} = draw();
    assert.equal(remaining.size,0);
    const {x,y} = position.get('middle');
    const entries = wires.filter(w => w.kind === 'descent' && w.y2 === (pedigree ? y : y-22)
      && w.route.children.includes('middle'));
    const xs = entries.map(w => w.x1).sort((a,b) => a-b);
    assert.equal(xs.length,parents.length);
    assert.ok(xs.slice(1).every((point,i) => point-xs[i] >= 24));
    if (pedigree) assert.ok(entries.every(w => Math.abs(w.x2-x) <= 22));
  }
});

test('partner lines sharing a card nest without crossing at crowded tree widths', () => {
  for (const wildwood of [true,false]) for (const treeWidth of [60,115,155,170,210]) {
    const {wires} = historicalLayout('britain','',{wildwood,treeWidth});
    const crossings = api.comparisonCrossings(wires);
    for (const [rail,stems] of crossings) {
      if (rail.kind !== 'union') continue;
      const pair = [rail.route.a,rail.route.b];
      for (const stem of stems) {
        if (stem.kind !== 'union') continue;
        assert.ok(!pair.includes(stem.route.a) && !pair.includes(stem.route.b));
      }
    }
  }
  // Several exits competing with a descending line on a narrow card.
  const exits = api.unionExits(100,82,12,new Map([[80,null],[116,null]]));
  assert.equal(exits.length,12);
  for (const [i,x] of exits.entries()) {
    assert.ok(x >= 67 && x <= 133);
    if (i) assert.ok(x-exits[i-1] >= 4);
    assert.ok(Math.abs(x-80) >= 4 && Math.abs(x-116) >= 4);
  }
});

test('a passing stem leaves room for a bridge beside a child connection', () => {
  const points = [['pass',200,0],['parent',330,0],['first',65,1],['second',420,1],['near',196,1],['far',550,1]];
  const cards = new Map(points.map(([id]) => [id,id === 'pass' ? {width:8,height:0} : {width:100,height:70}]));
  const rank = new Map(points.map(([id,,level]) => [id,level]));
  const position = new Map(points.map(([id,x]) => [id,{x}]));
  const edges = [['pass','first',1],['pass','second',1],['parent','near',1],['parent','far',1]];
  const {wires} = api.routeComparisonLinks(edges,cards,position,rank,new Map(),
    {compact:true,padding:12,min:0,max:1,width:640});
  const near = position.get('near');
  assert.ok(wires.some(w => w.y2 === near.y-35 && Math.abs(w.x2-near.x) < 50));
  for (const [bar,stems] of api.comparisonCrossings(wires)) {
    for (const stem of stems) assert.ok(Math.min(Math.abs(stem.x1-bar.x1),Math.abs(stem.x1-bar.x2)) >= 7);
  }
});

test('passing stems stay connected when other families take their columns in the next row', () => {
  for (const pedigree of [false,true]) for (const mirror of [false,true]) {
    const cards = new Map(), rank = new Map(), position = new Map(), edges = [];
    // Three parallel lines each move one column over. The rightmost
    // one has to leave its column first, regardless of input order.
    for (const [i,id] of ['a','b','c'].entries()) {
      for (let row=0; row<4; row++) {
        const key = id+row, through = row === 1 || row === 2;
        cards.set(key,through ? {width:8,height:0} : {width:44,height:44});
        const x = 60*(i+1+(row >= 2 ? 1 : 0));
        position.set(key,{x:mirror ? 300-x : x});
        rank.set(key,row);
        if (row) edges.push([id+(row-1),key,1]);
      }
    }
    const {wires} = api.routeComparisonLinks(edges.reverse(),cards,position,rank,new Map(),
      {pedigree,compact:true,padding:18,min:0,max:3,width:300});
    const bars = [];
    for (const id of ['a','b','c']) {
      for (const row of [1,2]) {
        const {x,y} = position.get(id+row);
        assert.ok(wires.some(w => w.x2 === x && w.y2 === y));
        assert.ok(wires.some(w => w.x1 === x && w.y1 === y));
      }
      bars.push(wires.find(w => w.route.parents.includes(id+'1') && w.y1 === w.y2).y1);
    }
    assert.ok(bars[0] > bars[1] && bars[1] > bars[2]);
  }
});

test('Wildwood carries a centered stem straight through a crossing to a later fork', () => {
  const renderer = vm.createContext({treeSvgElement:(tag,attrs) => ({tag,...attrs})});
  vm.runInContext(read('scripts/lineage.js'),renderer);
  for (const mirror of [false,true]) for (const neighbor of [540,385,345]) {
    const points = [
      ['a',200,0,160],['b',440,0,120],['other',70,0,80],
      ['pass1',270,1,8],['left',70,1,80],['right',600,1,80],
      ['pass2',250,2,8],['neighbor',neighbor,2,120],
      ['child1',200,3,120],['child2',480,3,120]
    ];
    const reflect = x => mirror ? 680-x : x;
    const cards = new Map(points.map(([id,,,width]) => [id,{width,height:width === 8 ? 0 : 60}]));
    const position = new Map(points.map(([id,x]) => [id,{x:reflect(x)}]));
    const rank = new Map(points.map(([id,,level]) => [id,level]));
    const edges = [['a','b',0],['a','pass1',1],['b','pass1',1],['pass1','pass2',1],
      ['pass2','child1',1],['pass2','child2',1],['other','left',1],['other','right',1]];
    const {wires,joints} = api.routeComparisonLinks(edges,cards,position,rank,api.makeKinshipGraph(edges).partners,
      {compact:true,wildwood:true,padding:12,min:0,max:3,width:680});
    const x = position.get('pass2').x;
    assert.ok(reflect(x) <= neighbor-60-12);
    const trunk = wires.filter(w => w.kind === 'descent' && w.route.children.some(id => id.startsWith('pass')));
    if (neighbor === 345) {
      // The card blocks the entire usable part of the parents' line.
      assert.ok(trunk.some(w => w.x1 !== w.x2));
    } else {
      if (neighbor === 540) assert.equal(x,reflect(330));
      assert.equal(position.get('pass1').x,x);
      assert.equal(trunk.length,2);
      assert.ok(trunk.every(w => w.x1 === x && w.x2 === x));
      assert.ok(joints.some(j => j.cx === x && j.cy === trunk[0].y1));
    }
    const output = [];
    renderer.drawComparisonWires({append:n => output.push(n)},wires,joints,true);
    assert.equal(output.filter(n => n.class === 'bridge-gap').length,1);
  }
});

test('Wildwood keeps a long rounded turn above a neighboring sibling fork', () => {
  const renderer = vm.createContext({treeSvgElement:(tag,attrs) => ({tag,...attrs})});
  vm.runInContext(read('scripts/lineage.js'),renderer);
  for (const mirrored of [false,true]) for (const inverted of [false,true]) {
    // Two passing stems reach the same decade. The outer branch turns
    // across the full left half of a broad fork to reach its only child.
    const points = [['outer',900],['inner',920],['only',60],['a',300],['b',520],['c',740],['d',1100],['e',1400]];
    const cards = new Map(points.map(([id],i) => [id,i < 2 ? {width:8,height:0} : {width:100,height:70}]));
    const rank = new Map(points.map(([id],i) => [id,i < 2 ? 0 : 1]));
    const position = new Map(points.map(([id,x]) => [id,{x:mirrored ? 1460-x : x}]));
    const edges = points.slice(2).map(([id]) => [id === 'only' ? 'outer' : 'inner',id,1]);
    const {wires,height} = api.routeComparisonLinks(edges,cards,position,rank,new Map(),
      {compact:true,wildwood:true,padding:12,min:0,max:1,width:1460});
    assert.equal(api.comparisonCrossings(wires).size,0);
    const reflect = y => inverted ? height-y : y;
    for (const wire of wires) {
      wire.y1 = reflect(wire.y1);
      wire.y2 = reflect(wire.y2);
    }
    // Check the rendered curves, including their control points. Straight
    // tracks alone can be crossing-free while the smoothed paths intersect.
    function bend(parent) {
      const output = [];
      const links = wires.filter(w => w.route.parents.includes(parent));
      renderer.drawComparisonWires({append:n => output.push(n)},links,[],true,inverted);
      const paths = output.filter(n => n.tag === 'path');
      assert.ok(paths.length);
      return paths.flatMap(n => n.d.slice(1).split(/[ C]/).map(Number)
        .filter((_,i) => i % 2).map(reflect));
    }
    assert.ok(Math.max(...bend('outer')) + 10 <= Math.min(...bend('inner')));
  }
});

test('the diagonal carries the arch over a straight sibling bar in both orientations', () => {
  const renderer = vm.createContext({treeSvgElement:(tag,attrs) => ({tag,...attrs})});
  vm.runInContext(read('scripts/lineage.js'),renderer);
  for (const inverted of [false,true]) for (const mirror of [false,true]) {
    const route = {fan:12, x:10}, siblings = {fan:12, x:80};
    const x = n => mirror ? 120-n : n;
    const wires = [[10,0,10,60],[10,60,110,60],[110,60,110,100],
      [80,0,80,30],[0,30,120,30],[0,30,0,100],[120,30,120,100]]
      .map(([a,y1,b,y2],i) => ({kind:'descent',route:i < 3 ? route : siblings,x1:x(a),x2:x(b),y1,y2}));
    const layout = {wires,position:new Map(),joints:[{cx:x(80),cy:30,route:siblings}]};
    api.slantComparisonBranches(layout,new Map(),null,true);
    assert.equal(layout.wires.length,5);
    if (inverted) {
      for (const w of layout.wires) {
        w.y1 = 100-w.y1;
        w.y2 = 100-w.y2;
      }
      layout.joints[0].cy = 70;
    }
    const nodes = [];
    renderer.drawComparisonWires({append:n => nodes.push(n)},layout.wires,layout.joints,false,inverted,
      {diagonal:true,pedigree:true,junctionDots:true});
    const lines = nodes.filter(n => n.tag === 'line');
    const y = inverted ? 70 : 30;
    assert.ok(lines.some(n => n.x1 === x(0) && n.x2 === x(120) && n.y1 === y && n.y2 === y));
    // Clearing the bar over a separately painted diagonal cuts a notch
    // in its end. Both straight legs must share the arc's stroke.
    assert.ok(lines.every(n => n.x1 === n.x2 || n.y1 === n.y2));
    const paths = nodes.filter(n => n.tag === 'path');
    assert.deepEqual(paths.map(n => n.class),['bridge-gap','link descent']);
    const [move,bridge,end] = paths[1].d.split('L');
    assert.equal(move,'M'+x(10)+' '+(inverted ? 100 : 0));
    assert.equal(end,x(110)+' '+(inverted ? 0 : 100));
    assert.equal(paths[0].d,'M'+bridge);
    const [start,arc] = bridge.split('a');
    const [sx,sy] = start.split(' ').map(Number);
    const dx = (mirror ? -1 : 1)*Math.SQRT1_2*10;
    const dy = (inverted ? -1 : 1)*Math.SQRT1_2*10;
    assert.ok(Math.abs(sx-(x(40)-dx)) < 1e-8 && Math.abs(sy-(y-dy)) < 1e-8);
    const params = arc.split(' ').map(Number);
    assert.deepEqual(params.slice(0,5),[10,10,0,0,Number(mirror !== inverted)]);
    assert.ok(Math.abs(params[5]-2*dx) < 1e-8 && Math.abs(params[6]-2*dy) < 1e-8);
    assert.equal(nodes.filter(n => n.class === 'joint').length,1);
  }
});

test('rounding a scaled vertical column does not switch the bridge to that column', () => {
  const ids = ['parent','child','other','left','right'];
  const cards = new Map(ids.map(id => [id,{width:44,height:44}]));
  const edges = [['parent','child',1],['other','left',1],['other','right',1]];
  const rank = new Map(ids.map((id,i) => [id,[0,1,0,1,1][i]]));
  for (const delta of [-1e-12,0,1e-12]) {
    const position = new Map(ids.map((id,i) => [id,{x:[100+delta,100,230,30,300][i]}]));
    const layout = api.routeComparisonLinks(edges,cards,position,rank,new Map(),
      {compact:true,pedigree:true,padding:18,min:0,max:1,width:340});
    layout.position = position;
    api.slantComparisonBranches(layout,cards,null,true);
    const stem = layout.wires.filter(w => w.route.parents.includes('parent'));
    assert.equal(stem.length,1);
    assert.equal(stem[0].x1,stem[0].x2);
    const crossings = api.comparisonCrossings(layout.wires);
    assert.equal(crossings.size,1);
    assert.equal([...crossings.values()][0][0],stem[0]);
  }
});

test('a diagonal stays clear of the bar and neighboring arch at a tight crossing', () => {
  for (const [target,neighbor] of [[30,35],[420,null]]) {
    const route = {fan:12,children:['child']};
    const wires = [[20,0,20,80],[20,80,target,80],[target,80,target,100],[0,60,450,60]]
      .map(([x1,y1,x2,y2],i) => ({x1,y1,x2,y2,kind:'descent',route:i < 3 ? route : {}}));
    if (neighbor) wires.push({x1:neighbor,y1:0,x2:neighbor,y2:70,kind:'descent',route:{}});
    const layout = {wires,position:new Map(),joints:[]};
    api.slantComparisonBranches(layout,new Map(),null,true);
    const [stem,slope] = layout.wires.filter(w => w.route === route);
    assert.equal(stem.x1,stem.x2);
    assert.ok(stem.y2 > 60);
    assert.deepEqual([slope.x1,slope.y1,slope.x2,slope.y2],[stem.x2,stem.y2,target,100]);
    const crossings = api.comparisonCrossings(layout.wires);
    assert.ok(crossings.get(wires[3]).every(w => w.x1 === w.x2));
  }
});

test('one diagonal can bridge successive bars alongside an ordinary vertical crossing', () => {
  const renderer = vm.createContext({treeSvgElement:(tag,attrs) => ({tag,...attrs})});
  vm.runInContext(read('scripts/lineage.js'),renderer);
  const wires = [[10,0,70,80],[100,0,100,80],[0,40,120,40],[0,32,120,32]]
    .map(([x1,y1,x2,y2]) => ({kind:'descent',route:{},x1,y1,x2,y2}));
  const nodes = [];
  renderer.drawComparisonWires({append:n=>nodes.push(n)},wires,[],false,false,{diagonal:true});
  // The two cuts are ten units apart along the slope, so each arch gets five.
  const arches = nodes.filter(n => n.class === 'bridge-gap').map(n => n.d);
  assert.deepEqual(arches,['M90 40a10 10 0 0 1 20 0','M90 32a10 10 0 0 1 20 0',
    'M31 28a5 5 0 0 0 6 8','M37 36a5 5 0 0 0 6 8']);
  assert.equal(nodes.at(-1).d,'M10 0L31 28a5 5 0 0 0 6 8a5 5 0 0 0 6 8L70 80');
  assert.equal(nodes.filter(n => n.d?.includes('H90a10 10')).length,2);
});

test('rounded partner lines keep a bridge where another branch passes between the partners', () => {
  const renderer = vm.createContext({treeSvgElement:(tag,attrs) => ({tag,...attrs})});
  vm.runInContext(read('scripts/lineage.js'),renderer);
  const wires = [
    {route:{},kind:'union',x1:100,y1:40,x2:0,y2:40},
    {route:{},kind:'union',x1:100,y1:80,x2:0,y2:80},
    {route:{},kind:'descent',x1:50,y1:0,x2:50,y2:60}
  ];
  const nodes = [];
  const bridged = renderer.drawComparisonWires({append:n=>nodes.push(n)},wires,[],true);
  assert.deepEqual([...bridged],[renderer.unionSpanKey(0,100,40)]);
  const lines = nodes.filter(n => n.class === 'link union');
  assert.equal(lines.length,1);
  assert.equal(lines[0].d,'M0 40H40a10 10 0 0 1 20 0H100');
});

test('diagonals keep the parent and child endpoints in each layout, including flipped trees', () => {
  const edges = [['p','a',0],['p','b',0],['p','left',1],['a','left',1],
    ['p','right',1],['b','right',1],['left','q',0],['q','right',0]];
  const people = new Set(edges.flatMap(([a,b]) => [a,b]));
  const {partners} = api.makeKinshipGraph(edges);
  const cards = new Map([...people].map(id => [id,{width:106,height:44}]));
  for (const mode of [{compact:true},{compact:false},{pedigree:true},{wildwood:true}]) {
    for (const inverted of [false,true]) {
      const options = {...mode,inverted,diagonal:true};
      const {position,wires,joints} = api.layoutComparison(people,edges,cards,partners,null,options);
      const slopes = wires.filter(w => w.x1 !== w.x2 && w.y1 !== w.y2);
      assert.equal(slopes.length,2);
      for (const w of slopes) {
        const child = position.get(w.route.children[0]);
        assert.equal(w.x2,child.x);
        assert.equal(w.y2 < w.y1,inverted);
        assert.ok(Math.abs(w.y2-child.y) <= 26);
        assert.ok(joints.some(j => j.cx === w.x1 && j.cy === position.get('p').y));
      }
    }
  }
});

test('a full pedigree diagonal can pass the empty corner of a circle or diamond', () => {
  for (const sign of [-1,1]) {
    const x = n => 150+sign*n;
    function draw(shape, offset, labelHeight = 0) {
      const route = {x:x(0),fan:18,children:['child']};
      const wires = [[0,0,0,90],[0,90,120,90],[120,90,120,120]].map(([a,y1,b,y2]) =>
        ({route,kind:'descent',x1:x(a),y1,x2:x(b),y2}));
      const position = new Map([['parent',{x:x(offset),y:0}],['child',{x:x(120),y:120}]]);
      const cards = new Map([['parent',{shape,width:labelHeight ? 70 : 44,height:44,labelHeight}],
        ['child',{shape:'circle',width:44,height:44}]]);
      const layout = {position,wires,joints:[]};
      api.slantComparisonBranches(layout,cards,null,true);
      return layout.wires;
    }
    const straight = wires => {
      assert.equal(wires.length,1);
      const [w] = wires;
      assert.deepEqual([w.x1,w.y1,w.x2,w.y2],[x(0),0,x(120),120]);
    };
    const detour = wires => {
      assert.equal(wires.length,2);
      assert.ok(wires[0].x1 === wires[0].x2 && wires[0].y2 > 0 && wires[0].y2 === wires[1].y1);
    };
    straight(draw('circle',42));
    detour(draw('square',42));
    straight(draw('diamond',32));
    detour(draw('circle',32));
    detour(draw('diamond',27));
    detour(draw('circle',42,46));
  }
});

test('diagonal branches clear names and keep the original route around an intervening stem', () => {
  const cards = new Map([['near',{width:50,height:44,labelHeight:32}]]);
  function draw(extra = []) {
    const route = {x:0,fan:18};
    const wires = [[0,0,0,90],[0,90,100,90],[100,90,100,120]]
      .map(([x1,y1,x2,y2]) => ({kind:'descent',x1,y1,x2,y2,route}));
    const layout = {wires:[...wires,...extra],position:new Map([['near',{x:35,y:0}]]),joints:[]};
    api.slantComparisonBranches(layout,cards,null,true);
    return layout.wires.filter(w => w.route === route);
  }
  const [stem,slope] = draw();
  assert.equal(stem.y2,slope.y1);
  assert.ok(stem.y2 > 0 && stem.y2 < 90);
  assert.ok(api.branchX(slope,54) < 10);
  assert.equal(slope.x2,100);
  assert.equal(slope.y2,120);
  const guarded = draw([{route:{},kind:'descent',x1:70,x2:70,y1:0,y2:130}]);
  assert.equal(guarded.length,3);
  assert.ok(guarded.every(w => w.x1 === w.x2 || w.y1 === w.y2));
});

test('neighboring arches leave space for each other and for a nearby junction', () => {
  const renderer = vm.createContext({treeSvgElement:(tag,attrs) => ({tag,...attrs})});
  vm.runInContext(read('scripts/lineage.js'),renderer);
  const wires = [20,32,70].map(x => ({route:{},kind:'descent',x1:x,y1:0,x2:x,y2:80}));
  wires.push({route:{},kind:'descent',x1:0,y1:40,x2:100,y2:40});
  const nodes = [];
  renderer.drawComparisonWires({append:n => nodes.push(n)},wires,[{cx:78,cy:40}],false);
  assert.deepEqual(nodes.filter(n => n.class === 'bridge-gap').map(n => n.d),
    ['M14 40a6 6 0 0 1 12 0','M26 40a6 6 0 0 1 12 0','M66 40a4 4 0 0 1 8 0']);
});

test('a real crossing near either corner keeps its full arch and gap in both orientations', () => {
  const renderer = vm.createContext({treeSvgElement:(tag,attrs) => ({tag,...attrs})});
  vm.runInContext(read('scripts/lineage.js'),renderer);
  for (const x of [12,88]) for (const inverted of [false,true]) {
    const route = {left:0,right:100,y:40,steps:0};
    const wires = [
      {route,kind:'union',x1:0,y1:0,x2:0,y2:40},
      {route,kind:'union',x1:0,y1:40,x2:100,y2:40},
      {route,kind:'union',x1:100,y1:0,x2:100,y2:40},
      {route:{},kind:'descent',x1:x,y1:0,x2:x,y2:80}
    ];
    renderer.unionLabelX(route,wires);
    if (inverted) for (const w of wires) {
      w.y1 = 80-w.y1;
      w.y2 = 80-w.y2;
    }
    assert.ok(route.bend > 0 && route.bend + 10 < 12);
    for (const rounded of [true,false]) {
      const nodes = [];
      renderer.drawComparisonWires({append:n => nodes.push(n)},wires,[],rounded,inverted);
      const arc = 'a10 10 0 0 '+(inverted ? 0 : 1)+' 20 0';
      assert.equal(nodes.find(n => n.class === 'bridge-gap').d,'M'+(x-10)+' 40'+arc);
      assert.ok(nodes.some(n => n.class === 'link union' && n.d?.includes('H'+(x-10)+arc)));
    }
  }
});

test('a single descent starts midway between unequal parent cards when it can reach the child', () => {
  const cards = new Map([['a',{width:300,height:60}],['b',{width:180,height:60}],
    ['child',{width:320,height:60}]]);
  const rank = new Map([['a',0],['b',0],['child',1]]);
  // The visible gap runs from 320 to 420, with the child centered
  // close to one parent's edge. Either order of parents must work.
  for (const compact of [true,false]) for (const wildwood of [true,false]) {
    for (const [first,second,x] of [['a','b',325],['b','a',425]]) {
      const edges = [[first,second,0],[first,'child',1],[second,'child',1]];
      const position = new Map([['a',{x:170}],['b',{x:510}],['child',{x}]]);
      const {wires,joints} = api.routeComparisonLinks(edges,cards,position,rank,api.makeKinshipGraph(edges).partners,
        {compact,wildwood,padding:12,min:0,max:1,width:620});
      const drops = wires.filter(w => w.kind === 'descent');
      assert.equal(drops.length,1);
      assert.equal(drops[0].x1,370);
      assert.equal(drops[0].x2,370);
      assert.ok(joints.some(j => j.cx === 370 && j.cy === drops[0].y1));
    }
  }
});

test('Compact keeps a single descent straight when the union and child overlap off center', () => {
  const edges = [['a','b',0],['a','child',1],['b','child',1]];
  const cards = new Map(['a','b','child'].map(id => [id,{width:100,height:60}]));
  const rank = new Map([['a',0],['b',0],['child',1]]);
  const partners = api.makeKinshipGraph(edges).partners;
  for (const x of [90,210]) {
    const position = new Map([['a',{x:70}],['b',{x:230}],['child',{x}]]);
    const {wires} = api.routeComparisonLinks(edges,cards,position,rank,partners,
      {compact:true,padding:12,min:0,max:1,width:300});
    const drops = wires.filter(w => w.kind === 'descent');
    assert.equal(drops.length,1);
    const [drop] = drops;
    assert.equal(drop.x1,drop.x2);
    assert.ok(drop.x1 >= 125 && drop.x1 <= 175 && Math.abs(drop.x2-x) <= 42);
  }
});

test('Compact rounds the free ends of a crossing branch without trimming the bridge', () => {
  const renderer = vm.createContext({treeSvgElement:(tag,attrs) => ({tag,...attrs})});
  vm.runInContext(read('scripts/lineage.js'),renderer);
  for (const inverted of [false,true]) {
    const route = {x:0,fan:17,corner:11,targets:[100]};
    const wires = [[0,0,0,20],[0,20,100,20],[100,20,100,40],[12,0,12,40]]
      .map(([x1,y1,x2,y2],i) => ({x1,x2,y1:inverted ? 40-y1 : y1,y2:inverted ? 40-y2 : y2,
        kind:'descent',route:i === 3 ? {} : route}));
    for (const rounded of [true,false]) {
      const nodes = [];
      renderer.drawComparisonWires({append:n => nodes.push(n)},wires,[],rounded,inverted);
      const arc = 'a10 10 0 0 '+(inverted ? 0 : 1)+' 20 0';
      assert.equal(nodes.find(n => n.class === 'bridge-gap').d,'M2 20'+arc);
      // Expanding details above a crossing slides the start of each
      // corner. The control point and end must travel with it.
      const turns = nodes.filter(n => n.d?.includes('q')).map(n => n.d);
      const sign = inverted ? -1 : 1;
      assert.deepEqual(turns,rounded ? ['M0 '+(20-sign)+'q0 '+sign+' 1 '+sign,
        'M100 '+(20+11*sign)+'q0 '+(-11*sign)+' -11 '+(-11*sign)] : []);
      assert.ok(nodes.some(n => n.d === (rounded ? 'M1 20H2'+arc+'H89' : 'M0 20H2'+arc+'H100')));
    }
  }
});

test('Compact avoids long horizontal detours on wrapped and wide Romanov generations', () => {
  for (const treeWidth of [60,100,250]) {
    const {width,wires,position,families} = historicalLayout('romanov','',{treeWidth});
    const runs = wires.filter(w => w.kind === 'descent' && w.x1 !== w.x2);
    const travel = runs.reduce((sum,w) => sum+Math.abs(w.x2-w.x1),0);
    // The Romanov example now has twice as many families. Measure the
    // average fraction of a diagram width travelled per family.
    const budget = treeWidth === 60 ? 0.14 : treeWidth === 100 ? 0.10 : 0.06;
    assert.ok(travel / families.length < width*budget, treeWidth+'% horizontal travel '+travel);
    assert.equal(position.size,292);
  }
});

test('historical trees reflow at narrow widths and keep all marriages and crossing bridges', () => {
  const renderer = vm.createContext({treeSvgElement:(tag,attrs) => ({tag,...attrs})});
  vm.runInContext(read('scripts/lineage.js'), renderer);
  const rows = layout => new Set(Array.from(layout.position.values(),p => p.rowEdge)).size;
  for (const name of ['britain','spain','romanov','kennedy']) {
    const draw = (treeWidth,wildwood,compact=true) => historicalLayout(name,'',{treeWidth,wildwood,compact});
    const normal = draw(100,false);
    for (const wildwood of [false,true]) {
      const narrow = draw(60,wildwood), wide = draw(250,wildwood);
      assert.ok(narrow.width < normal.width && wide.width > normal.width);
      assert.ok(rows(narrow) > rows(wide));
      if (wildwood) assert.ok(rows(wide) > rows(normal));
      for (const layout of [narrow,wide]) {
        const {position,people,edges,cards,couples,key,facts,wires,joints,width,height} = layout;
        assert.equal(layout.adjustable,true);
        assert.equal(position.size,people.size);
        assert.deepEqual(Array.from(couples,key).sort(),Array.from(facts.keys()).sort());
        for (const [a,b,n] of edges) {
          if (n) assert.ok(position.get(a).y < position.get(b).y);
          else assert.equal(position.get(a).y,position.get(b).y);
        }
        const boxes = [];
        for (const [id,{x,y}] of position) {
          const w = cards.get(id).width/2, h = cards.get(id).height/2;
          assert.ok(x >= w && x+w <= width && y >= h && y+h <= height);
          for (const box of boxes) assert.ok(Math.abs(x-box.x) >= w+box.w-1e-6 || Math.abs(y-box.y) >= h+box.h);
          boxes.push({x,y,w,h});
          for (const line of wires) {
            if (line.kind === 'union') continue;
            const {x1,x2,y1,y2} = line;
            assert.ok(Math.max(x1,x2) <= x-w || Math.min(x1,x2) >= x+w ||
              Math.max(y1,y2) <= y-h || Math.min(y1,y2) >= y+h);
          }
        }
        const output = [];
        renderer.drawComparisonWires({append:node => output.push(node)},wires,joints,true);
        assert.ok(output.some(n => n.class === 'bridge-gap'));
      }
    }
    assert.equal(draw(100,true,false).adjustable,true);
  }
});

test('Wildwood dates a rejoining household once and carries both parent branches across intervening rows', () => {
  const birthYears = new Map(Object.entries({root:1900,early:1921,late:1938,mid:1942,a:1963,b:1968,child:1990}));
  const people = new Set(birthYears.keys());
  const edges = [['root','early',1],['root','late',1],['early','mid',1],['mid','a',1],
    ['late','b',1],['a','b',0],['a','child',1],['b','child',1]];
  const cards = new Map([...people].map(id => [id,{width:100,height:60}]));
  const partners = api.makeKinshipGraph(edges).partners;
  for (const inverted of [true,false]) {
    const draw = wildwood => api.layoutComparison(people,edges,cards,partners,null,
      {compact:true,wildwood,birthYears,inverted});
    const normal = draw(false), dated = draw(true);
    assert.equal(normal.adjustable,true);
    assert.equal(dated.adjustable,true);
    assert.equal(dated.couples.length,1);
    assert.equal(dated.position.size,people.size);
    assert.equal(dated.position.get('a').y,dated.position.get('b').y);
    const order = ['root','early','late','mid','a','child'];
    for (const [i,id] of order.entries()) {
      if (i) assert.ok((dated.position.get(id).y-dated.position.get(order[i-1]).y)*(inverted ? -1 : 1) > 0);
    }
    for (const id of ['a','b']) {
      const {x,y} = dated.position.get(id);
      assert.ok(dated.wires.some(w => Math.abs(w.x2-x) < 50 && w.y2 === y+(inverted ? 30 : -30)));
    }
  }
});

test('every layout keeps the siblings caption near the first split and out of the card rows', () => {
  const label = 'siblings-0';
  const birthYears = new Map(Object.entries({a:1941,b:1945,c:1961,partner:1942,parent:1914,other:1933}));
  const people = new Set([label,...birthYears.keys()]);
  const edges = [[label,'a',1],[label,'b',1],[label,'c',1],['a','partner',0],
    ['parent','partner',1],['parent','other',1]];
  const cards = new Map([...birthYears.keys()].map(id => [id,{width:160,height:id === 'parent' ? 420 : 100}]));
  const {partners} = api.makeKinshipGraph(edges);
  const layouts = [{compact:false},{compact:true},{compact:false,wildwood:true},{compact:true,wildwood:true}];
  for (const layout of layouts) for (const inverted of [false,true]) for (const treeWidth of [60,100,200]) {
    const {position,wires,height} = api.layoutComparison(people,edges,cards,partners,null,
      {...layout,birthYears,inverted,treeWidth});
    const caption = position.get(label), direction = inverted ? -1 : 1;
    const fork = wires.find(w => w.route.parents?.includes(label) && w.x1 !== w.x2);
    assert.ok(fork && fork.x1 < caption.x && caption.x < fork.x2);
    assert.ok((fork.y1-caption.y)*direction > 16 && (fork.y1-caption.y)*direction <= 40);
    assert.ok((caption.y-position.get('parent').y)*direction > cards.get('parent').height/2+24);
    for (const [id,card] of cards) assert.ok(Math.abs(position.get(id).y-caption.y) > card.height/2+24);
    assert.ok(caption.y > 12 && caption.y < height-12);
    assert.ok(wires.some(w => w.x1 === caption.x && w.x2 === caption.x && w.y2 === fork.y1));
    for (const child of ['a','b','c']) {
      const {x,y} = position.get(child);
      assert.ok(wires.some(w => w.route.children?.includes(child) && w.y2 === y-direction*50 && Math.abs(w.x2-x)<80));
    }
    assert.equal(position.size,people.size);
  }
});

test('the upright Siblings text clears its stem equally in both orientations', () => {
  const renderer = vm.createContext({ui:text => text,
    treeSvgElement:(tag,attrs,text) => ({tag,...attrs,text,children:[],
      append(child) { this.children.push(child); },setAttribute() {}})});
  for (const file of ['compact','wildwood','pedigree','lineage']) vm.runInContext(read('scripts/'+file+'.js'),renderer);
  renderer.copyTreeCard = size => ({...size,card:{classList:{toggle() {}},dataset:{},setAttribute() {}}});
  const people = new Set(['siblings-0','a','b']);
  const edges = [['siblings-0','a',1],['siblings-0','b',1]];
  const cards = new Map(['a','b'].map(id => [id,{width:80,height:44}]));
  for (const mode of [{},{compact:true},{pedigree:true},{wildwood:true,compact:true}]) {
    for (const inverted of [false,true]) {
      const drawing = renderer.renderComparison({people,edges,common:new Set()},null,null,cards,null,
        'Tree',new Map(),null,{...mode,inverted});
      const nodes = drawing.children[0].children;
      const caption = nodes.find(n => n.text === 'Siblings');
      const stem = nodes.find(n => n.tag === 'line' && n.x1 === caption.x && n.x2 === caption.x);
      // The 12px caption extends about 10px above and 3px below its baseline.
      const gap = inverted ? caption.y-10-stem.y1 : stem.y1-(caption.y+3);
      assert.equal(gap,5);
      assert.ok(caption.y >= 10 && caption.y+3 <= drawing.height);
    }
  }
});

test('a sibling on a later generation leaves the same fork without a second caption stem', () => {
  const label = 'siblings-1';
  const rank = new Map([[label,0],['a',1],['b',1],['late',2]]);
  const position = new Map([[label,{x:300}],['a',{x:120}],['b',{x:480}],['late',{x:300}]]);
  const cards = new Map(['a','b','late'].map(id => [id,{width:120,height:80}]));
  const edges = [...cards.keys()].map(id => [label,id,1]);
  const {wires} = api.routeComparisonLinks(edges,cards,position,rank,new Map(),
    {width:600,min:0,max:2,padding:18});
  const caption = position.get(label);
  const fork = wires.find(w => w.route.parents?.includes(label) && w.x1 !== w.x2);
  const lines = wires.filter(w => w.y1 < fork.y1);
  assert.equal(lines.length,1);
  assert.equal(lines[0].x1,caption.x);
  assert.equal(lines[0].y2,fork.y1);
  assert.ok(fork.y1-caption.y <= 40);
  assert.equal(wires.filter(w => w.y1 === fork.y1 && w.y2 > w.y1).length,3);
  assert.ok(wires.some(w => w.x2 === 300 && w.y2 === position.get('late').y-40));
});

test('a sibling caption clears passing stems and fits above the first dated row', () => {
  const label = 'siblings-0';
  const people = new Set([label,'a','b','other']);
  const edges = [[label,'a',1],[label,'b',1]];
  const cards = new Map(['a','b','other'].map(id => [id,{width:160,height:70}]));
  const birthYears = new Map([['a',1902],['b',1903],['other',1920]]);
  for (const inverted of [false,true]) {
    const {position,height} = api.layoutComparison(people,edges,cards,new Map(),null,
      {compact:true,wildwood:true,birthYears,inverted});
    const caption = position.get(label);
    assert.ok(caption.y > 12 && caption.y < height-12);
    assert.ok((position.get('a').y-caption.y)*(inverted ? -1 : 1) > 50);
    assert.equal(position.get('a').rowEdge,position.get('b').rowEdge);
  }
  const track = {left:100,right:700,level:2,lane:1};
  const peers = [{lane:0,targets:[400]},{lane:2,sources:[300]}];
  const x = api.siblingLabelX(track,peers,[{firstGap:1,lastGap:3,side:200}]);
  assert.ok(x > 460 && x < 640);
});

test('Compact keeps separate unions adjustable when branches rejoin', () => {
  const people = new Set(['a','b','c','d','e']);
  const edges = [['a','d',1],['b','d',1],['b','e',1],['c','e',1]];
  const partners = api.makeKinshipGraph([['a','b',0],['b','c',0]]).partners;
  const cards = new Map([...people].map(id => [id,{width:120,height:60}]));
  const layout = api.layoutComparison(people,edges,cards,partners,null,{compact:true});
  assert.equal(layout.couples.length,2);
  assert.equal(layout.joints.length,2);
  assert.equal(layout.position.get('d').y,layout.position.get('e').y);
  assert.equal(api.comparisonCrossings(layout.wires).size,0);

  edges.push(['d','e',0]);
  const shared = api.layoutComparison(people,edges,cards,partners,null,{compact:true});
  assert.equal(shared.position.size,people.size);
  assert.equal(shared.adjustable,true);
  assert.equal(shared.couples.length,3);
  assert.equal(shared.position.get('d').y,shared.position.get('e').y);
  assert.ok(shared.position.get('d').y > shared.position.get('b').y);
});

test('wider Compact trees use spare height to bring a short branch to the deepest generation', () => {
  const edges = [];
  for (let i = 0; i < 6; i++) {
    const branch = 'branch'+i;
    edges.push(['root',branch,1]);
    for (let j = 0; j < (i ? 3 : 1); j++) {
      const parent = branch+'-parent'+j;
      edges.push([branch,parent,1]);
      for (let k = 0; k < (i ? 4 : 2); k++) edges.push([parent,parent+'-leaf'+k,1]);
    }
  }
  const people = new Set(edges.flatMap(([a,b]) => [a,b]));
  const cards = new Map([...people].map(id => [id,{width:110,height:64}]));
  const draw = (treeWidth,inverted = false) => api.layoutComparison(people,edges,cards,new Map(),null,
    {compact:true,treeWidth,inverted});
  const base = draw();
  assert.ok(base.adjustable);
  assert.deepEqual(draw(100),base);
  const tip = 'branch0-parent0-leaf1';
  assert.ok(base.position.get(tip).y < base.height/2);
  for (const percent of [60,150,250]) {
    const layout = draw(percent);
    const {position,width,height,wires} = layout;
    assert.ok(Math.abs(width - base.width*percent/100) < 0.01);
    assert.equal(api.comparisonCrossings(wires).size,0);
    if (percent > 100) {
      assert.ok(height < base.height);
      assert.ok(position.get(tip).y > 0.9*height);
    }
    const inverted = draw(percent,true);
    for (const [id,{x,y}] of position) {
      assert.ok(x >= 55 && x <= width-55 && y >= 32 && y <= height-32);
      assert.equal(inverted.position.get(id).y,height-y);
      for (const [other,p] of position) {
        if (id !== other) assert.ok(Math.abs(p.x-x) >= 110 || Math.abs(p.y-y) >= 64);
      }
    }
  }
});

test('Compact width unwraps siblings, preserves partner spacing and only applies to branching trees', () => {
  const children = Array.from({length:6},(_,i) => 'child'+i);
  const edges = [['a','b',0],...children.flatMap(id => [['a',id,1],['b',id,1]])];
  const people = new Set(['a','b',...children]);
  const cards = new Map([...people].map(id => [id,{width:110,height:64}]));
  const partners = api.makeKinshipGraph(edges).partners;
  const draw = (treeWidth,compact = true) => api.layoutComparison(people,edges,cards,partners,null,{compact,treeWidth});
  const base = draw(100), wide = draw(250);
  const rows = layout => new Set(children.map(id => layout.position.get(id).y)).size;
  const spacing = layout => layout.position.get('b').x - layout.position.get('a').x;
  assert.ok(rows(base) > 1);
  assert.equal(rows(wide),1);
  assert.equal(spacing(base),spacing(wide));
  assert.deepEqual(draw(150,false),draw(100,false));
  const chain = treeWidth => api.layoutComparison(new Set(['a','b']),[['a','b',1]],
    new Map([['a',cards.get('a')],['b',cards.get('b')]]),new Map(),null,{compact:true,treeWidth});
  assert.equal(chain(100).adjustable,false);
  assert.deepEqual(chain(250),chain(100));
});

test('Wildwood brings a shorter branch to the matching birth decade', () => {
  const birthYears = api.wildwoodBirthYears({events:[
    {owner:'first', tag:'BIRT', rawDate:'ABT 2001'},
    {owner:'second', tag:'BIRT', rawDate:'BET 2005 AND 2007'},
    {owner:'third', tag:'DEAT', rawDate:'1997'},
    {owner:'fourth', tag:'BIRT', rawDate:'BEF 1900'}
  ]});
  assert.deepEqual(Object.fromEntries(birthYears),{first:2001,second:2006});
  const edges = [['root','a',1],['root','b',1],['a','first',1],['a','second',1],
    ['b','c',1],['c','d',1],['d','e',1],['e','last',1]];
  for (const [id,year] of Object.entries({root:1900,a:1950,b:1920,c:1940,d:1960,e:1982,last:2010})) {
    birthYears.set(id,year);
  }
  const people = new Set(birthYears.keys());
  const cards = new Map([...people].map(id => [id,{width:100,height:64}]));
  const draw = wildwood => api.layoutComparison(people,edges,cards,new Map(),null,{compact:true,wildwood,birthYears});
  const plain = draw(false);
  assert.ok(plain.position.get('first').y < plain.position.get('e').y);
  const {position,wires} = draw(true);
  assert.ok(wires.some(w => w.through));
  assert.equal(position.get('first').rowEdge,position.get('second').rowEdge);
  assert.ok(position.get('first').y > position.get('e').y);
  assert.ok(position.get('second').rowEdge < position.get('last').rowEdge);
  for (const [parent,child] of edges) assert.ok(position.get(parent).y < position.get(child).y);
  assert.equal(birthYears.get('first'),2001);
  assert.deepEqual(draw(false),plain);
});

test('Wildwood orders crowded rows by year within each calendar decade at the existing width', () => {
  const birthYears = new Map([['root',1930]]);
  const edges = [], groups = [];
  // The younger parents have the younger children. Ordering by the
  // shortest stem first would put those children above the older ones.
  for (let i = 0; i < 5; i++) {
    const parent = 'parent'+i, siblings = [];
    birthYears.set(parent,1960+i*5);
    edges.push(['root',parent,1]);
    for (const j of [1,0,2]) {
      const child = parent+'-child'+j;
      birthYears.set(child,1996+i*5+j);
      edges.push([parent,child,1]);
      siblings.push(child);
    }
    groups.push(siblings);
  }
  const people = new Set(birthYears.keys());
  const cards = new Map([...people].map((id,i) => [id,{width:142,height:52+i%3*20}]));
  const children = groups.flat().sort((a,b) => birthYears.get(a) - birthYears.get(b));
  for (const inverted of [false,true]) {
    const {width,position} = api.layoutComparison(people,edges,cards,new Map(),null,
      {compact:true,wildwood:true,birthYears,inverted});
    assert.ok(width <= 1350); // The original packing uses 1349.5 pixels.
    const row = id => position.get(id).rowEdge;
    assert.equal(new Set(children.map(row)).size,3);
    assert.equal(row(groups[1][0]),row(groups[2][0]));
    assert.equal(row(groups[3][0]),row(groups[4][0]));
    const ys = children.map(id => position.get(id).y * (inverted ? -1 : 1));
    for (let i = 1; i < ys.length; i++) assert.ok(ys[i] > ys[i-1]);
  }
});

test('Wildwood width spreads branches and reflows narrow decades', () => {
  const birthYears = new Map([['root',1920]]);
  const children = Array.from({length:12},(_,i) => 'child'+i);
  children.forEach((id,i) => birthYears.set(id,1950 + Math.floor(i/2)));
  const people = new Set(birthYears.keys());
  const edges = children.map(id => ['root',id,1]);
  const cards = new Map([...people].map(id => [id,{width:120,height:64}]));
  const draw = treeWidth => api.layoutComparison(people,edges,cards,new Map(),null,
    {compact:true,wildwood:true,birthYears,treeWidth});
  const base = draw();
  const rows = layout => new Set(children.map(id => layout.position.get(id).rowEdge)).size;
  const spacing = layout => layout.position.get('child1').x - layout.position.get('child0').x;
  assert.deepEqual(draw(100),base);
  const wide = new Map([['root',{width:650,height:64}],['child',{width:90,height:64}]]);
  const small = (treeWidth,single) => api.layoutComparison(
    single ? new Set(['root']) : new Set(wide.keys()), single ? [] : [['root','child',1]],
    wide,new Map(),null,{compact:true,wildwood:true,treeWidth});
  assert.ok(small(60,false).width >= 650);
  assert.equal(small(250,true).width,small(100,true).width);
  for (const percent of [60,150,250]) {
    const layout = draw(percent);
    assert.ok(Math.abs(layout.width - base.width*percent/100) < 0.01);
    if (percent < 100) assert.ok(rows(layout) > rows(base));
    else {
      assert.equal(rows(layout),rows(base));
      assert.ok(spacing(layout) > spacing(base));
    }
    let previous;
    for (const id of children) {
      const {x,y} = layout.position.get(id);
      assert.ok(x >= 60 && x <= layout.width-60);
      if (previous) {
        assert.ok(y >= previous.y);
        assert.ok(y - previous.y >= 64 || x - previous.x >= 120);
      }
      previous = {x,y};
    }
  }
});

test('Wildwood passes through open rows in a straight line and bends only at obstructing edges', () => {
  function route(min,max) {
    const points = [25,50,75,100].map(y => ({slot:{},key:'x',y,min:0,max:100}));
    Object.assign(points[1],{min,max});
    points[3].min = 100;
    api.straightenWildwoodRun({x:0,y:0},points);
    return points.map(p => p.slot.x);
  }
  assert.deepEqual(route(0,100),[25,50,75,100]);
  assert.deepEqual(route(0,30),[15,30,65,100]);
  assert.deepEqual(route(70,100),[35,70,85,100]);
});

test('Wildwood curves keep the same tangent on both sides of a passing stem', () => {
  const birthYears = new Map(Object.entries({root:1900,a:1950,b:1920,c:1940,d:1960,e:1982,tip:2000}));
  const edges = [['root','a',1],['root','b',1],['a','tip',1],['b','c',1],['c','d',1],['d','e',1]];
  const people = new Set(birthYears.keys());
  const cards = new Map([...people].map(id => [id,{width:100,height:64}]));
  for (const inverted of [false,true]) for (const treeWidth of [60,100,225]) {
    const {wires} = api.layoutComparison(people,edges,cards,new Map(),null,
      {compact:true,wildwood:true,birthYears,treeWidth,inverted});
    let diagonal = 0;
    for (const pass of wires.filter(w => w.through)) {
      const before = wires.find(w => w.x2 === pass.x1 && w.y2 === pass.y1);
      const after = wires.find(w => w.x1 === pass.x2 && w.y1 === pass.y2);
      for (const [a,b] of [[before,pass],[pass,after]]) {
        const incoming = (a.x2-a.bx)/((a.y2-a.y1)*(1/3-a.bias));
        const outgoing = (b.ax-b.x1)/((b.y2-b.y1)*(1/3+b.bias));
        assert.ok(Math.abs(incoming-outgoing) < 1e-8);
        if (Math.abs(incoming) > 1e-8) diagonal++;
      }
    }
    assert.ok(diagonal > 0);
  }
});

test('Wildwood staggers tight parallel curves in both directions and leaves isolated turns alone', () => {
  const slots = (count,dx) => Array.from({length:count},(_,i) =>
    ({source:{lower:i*18},port:0,upper:i*18 + dx}));
  for (const dx of [-500,500]) {
    const parallel = slots(5,dx), single = slots(1,dx);
    const gap = api.wildwoodForkGap(parallel);
    assert.ok(gap > api.wildwoodForkGap(single));
    assert.ok(!single[0].bias);
    // Check the actual distance between neighboring curves, including
    // where they sweep almost horizontally at different speeds.
    const points = parallel.map(({from,bias}) => Array.from({length:81},(_,i) => {
      const t = i/80;
      return [from + dx*t*t*(3-2*t), (gap-12)*(t + 3*bias*t*(1-t))];
    }));
    for (let i = 1; i < parallel.length; i++) {
      assert.ok((parallel[i-1].bias - parallel[i].bias)*dx > 0);
      for (const [x,y] of points[i-1]) {
        assert.ok(points[i].every(([u,v]) => Math.hypot(x-u,y-v) >= 5));
      }
    }
  }
  const short = slots(5,12);
  assert.equal(api.wildwoodForkGap(short),api.wildwoodForkGap(slots(1,12)));
  assert.ok(short.every(slot => !slot.bias));
});

test('Wildwood separates widely spaced siblings and groups cousins by their own birth years', () => {
  const birthYears = new Map(Object.entries({
    root:1900, a:1925, b:1927, older:1949, younger:1967, cousin:1958, peer:1961, child:1985
  }));
  const people = new Set(birthYears.keys());
  const cards = new Map([...people].map(id => [id,{width:100,height:id === 'peer' ? 130 : 52}]));
  const edges = [['root','a',1],['root','b',1],['a','younger',1],['a','older',1],
    ['b','peer',1],['b','cousin',1],['older','child',1]];
  for (const inverted of [false,true]) {
    const {position} = api.layoutComparison(people,edges,cards,new Map(),null,
      {compact:true,wildwood:true,birthYears,inverted});
    const row = id => position.get(id).rowEdge;
    assert.notEqual(row('older'),row('younger'));
    assert.notEqual(row('cousin'),row('peer'));
    assert.equal(row('peer'),row('younger'));
    const ordered = [...people].sort((a,b) => birthYears.get(a)-birthYears.get(b));
    const ys = ordered.map(id => position.get(id).y * (inverted ? -1 : 1));
    for (let i = 1; i < ys.length; i++) assert.ok(ys[i] > ys[i-1]);
  }
});

test('Wildwood groups leaves by decade even when they all fit across one row', () => {
  const birthYears = new Map([['root',1960],['late',2009],['early',1991],['middle',2000]]);
  const people = new Set(birthYears.keys());
  const edges = ['late','early','middle'].map(id => ['root',id,1]);
  const cards = new Map([...people].map(id => [id,{width:90,height:80}]));
  const {position,width} = api.layoutComparison(people,edges,cards,new Map(),null,
    {wildwood:true,birthYears});
  assert.ok(width > 3 * (90+24));
  assert.ok(position.get('early').rowEdge < position.get('middle').rowEdge);
  assert.equal(position.get('middle').rowEdge,position.get('late').rowEdge);
  assert.ok(position.get('middle').y < position.get('late').y);
});

test('Wildwood wraps an oversized sibling group oldest first even when recorded in reverse', () => {
  const children = Array.from({length:20}, (_,i) => 'child'+i);
  const people = new Set(['root',...children]);
  const cards = new Map([...people].map(id => [id,{width:130,height:60}]));
  const edges = children.map(id => ['root',id,1]).reverse();
  const birthYears = new Map(children.map((id,i) => [id,1998+i]));
  const {position,width} = api.layoutComparison(people,edges,cards,new Map(),null,
    {compact:true,wildwood:true,birthYears});
  assert.ok(width < 130*children.length);
  for (const [i,id] of children.entries()) {
    const {x,y} = position.get(id);
    assert.ok(x >= 65 && x <= width-65);
    if (i) assert.ok(y > position.get(children[i-1]).y);
  }
});

test('Wildwood bounds undated wide families and keeps rejoining branches adjustable', () => {
  const people = new Set(['root']);
  const edges = [];
  for (let i = 0; i < 24; i++) {
    const child = 'child'+i, leaf = 'leaf'+i;
    people.add(child);
    people.add(leaf);
    edges.push(['root',child,1],[child,leaf,1]);
  }
  const cards = new Map([...people].map((id,i) => [id,{width:100 + i, height:50 + i}]));
  const draw = () => api.layoutComparison(people,edges,cards,new Map(),null,{compact:true,wildwood:true});
  const {position,width,height,wires} = draw();
  assert.ok(width < 24 * 100);
  assert.equal(position.size,people.size);
  assert.ok(wires.some(w => w.through));
  const boxes = [];
  for (const [id,{x,y}] of position) {
    const hw = cards.get(id).width/2, hh = cards.get(id).height/2;
    assert.ok(x-hw >= 0 && x+hw <= width && y-hh >= 0 && y+hh <= height);
    for (const b of boxes) assert.ok(Math.abs(x-b.x) >= hw+b.hw || Math.abs(y-b.y) >= hh+b.hh);
    boxes.push({x,y,hw,hh});
  }
  edges.push(['child0','child1',0]);
  const shared = draw();
  assert.equal(shared.position.size,people.size);
  assert.equal(shared.adjustable,true);
  assert.ok(shared.couples.some(([a,b]) => [a,b].sort().join(',') === 'child0,child1'));
});

test('junction dots are optional in every layout and never change the branch geometry', () => {
  const renderer = vm.createContext({treeSvgElement:(tag,attrs) => ({tag,...attrs})});
  for (const file of ['wildwood','lineage']) vm.runInContext(read('scripts/'+file+'.js'),renderer);
  const people = new Set(['a','b','c','d','e','f']);
  const edges = [['a','b',0],...['c','d','e','f'].flatMap(id => [['a',id,1],['b',id,1]])];
  const {partners} = api.makeKinshipGraph(edges);
  const cards = new Map([...people].map(id => [id,{width:90,height:44}]));
  for (const mode of [{},{compact:true},{pedigree:true},{wildwood:true,compact:true}]) {
    for (const diagonal of [false,true]) for (const inverted of [false,true]) {
      const options = {...mode,diagonal,inverted};
      const {wires,joints} = api.layoutComparison(people,edges,cards,partners,null,options);
      const draw = settings => {
        const nodes = [];
        renderer.drawComparisonWires({append:n => nodes.push(n)},wires,joints,!mode.pedigree,inverted,settings);
        return nodes;
      };
      const plain = draw(options), marked = draw({...options,junctionDots:true});
      const dot = n => n.class === 'joint';
      assert.ok(!plain.some(dot));
      assert.ok(marked.some(dot));
      assert.deepEqual(marked.filter(n => !dot(n)),plain);
    }
  }
});

test('rounded sibling forks clear the taller parent card in either orientation', () => {
  const output = [];
  const panel = {append: node => output.push(node)};
  const renderer = vm.createContext({treeSvgElement: (tag,attrs) => ({tag,...attrs})});
  for (const file of ['wildwood','lineage']) vm.runInContext(read('scripts/'+file+'.js'),renderer);
  const people = new Set(['a','b','c','d']);
  const edges = ['c','d'].flatMap(id => [['a',id,1],['b',id,1]]);
  const cards = new Map([...people].map(id => [id,{width:180,height:id === 'b' ? 100 : 80}]));
  const partners = new Map([['a',new Set(['b'])],['b',new Set(['a'])]]);
  for (const layout of [{},{compact:true},{compact:true,wildwood:true}]) for (const inverted of [false,true]) {
    const {position,wires,joints} = api.layoutComparison(people,edges,cards,partners,null,
      {...layout,inverted,rounded:true});
    output.length = 0;
    renderer.drawComparisonWires(panel,wires,joints,true,inverted,{junctionDots:true});
    const parent = position.get('b');
    const split = output.find(n => n.class === 'joint' && n.cy !== parent.y);
    assert.ok((split.cy - parent.y)*(inverted ? -1 : 1) >= cards.get('b').height/2 + 12 - 1e-6);
  }
});

test('rounded forks reach every child, leave bridge crossings intact and keep straight mode available', () => {
  const output = [];
  const panel = {append: node => output.push(node)};
  const renderer = vm.createContext({treeSvgElement: (tag,attrs) => ({tag,...attrs})});
  vm.runInContext(read('scripts/wildwood.js'),renderer);
  vm.runInContext(read('scripts/lineage.js'),renderer);
  const people = new Set(['a','b','c','d','e','f']);
  const edges = [...people].slice(1).map(child => ['a',child,1]);
  const cards = new Map([...people].map(id => [id,{width:125,height:60}]));
  for (const layout of [{compact:false},{compact:true},{compact:true,wildwood:true}]) for (const inverted of [false,true]) {
    const {position, wires, joints} = api.layoutComparison(people,edges,cards,new Map(),null,{...layout,inverted});
    for (const rounded of [true,false]) {
      output.length = 0;
      renderer.drawComparisonWires(panel,wires,joints,rounded,inverted,{junctionDots:true});
      assert.equal(output.some(node => node.tag === 'path' && node.d.includes('C')),rounded);
      if (layout.wildwood) assert.ok(output.some(node => node.class === 'joint'));
      for (const [,child] of edges) {
        const {x,y} = position.get(child);
        assert.ok(output.some(node => {
          const distance = inverted ? node.y2-y : y-node.y2;
          return node.tag === 'line' && Math.abs(node.x2-x) < 125/2 && distance >= 0 && distance <= 30;
        }));
      }
    }
  }
  output.length = 0;
  const route = {fan:10,x:0};
  const wires = [[0,0,0,20],[0,20,100,20],[100,20,100,40],[50,0,50,40]]
    .map(([x1,y1,x2,y2],i) => ({x1,y1,x2,y2,kind:'descent',route:i===3 ? {} : route}));
  renderer.drawComparisonWires(panel,wires,[],true);
  assert.ok(output.some(n => n.class === 'bridge-gap'));
  // Without the crossing, a long step gets two rounded ends joined
  // by a straight run instead of a single, nearly square curve.
  output.length = 0;
  renderer.drawComparisonWires(panel,wires.slice(0,3),[],true);
  assert.equal(output.filter(n => n.tag === 'path').length,2);
  assert.ok(output.some(n => n.tag === 'line' && n.y1 === n.y2 && n.x1 > 0 && n.x2 < 100));
});

test('uses explicit map coordinates and bounded dates', () => {
  const birth = tree.archive.events.find(e => e.tag === 'BIRT');
  assert.deepEqual(birth.coord,[0,0]);
  assert.equal(api.mapYears('before 1900'),null);
  assert.equal(api.mapYears('FROM 1900'),null);
  assert.deepEqual([...api.mapYears('between 1900 and 1909')],[1900,1909]);
  assert.equal(api.mapDecades([{years:[1899,1910]}]).length,3);
});

test('search is accent insensitive and print layouts cover all selected people', () => {
  assert.equal(api.foldTreeText('Café'),'cafe');
  assert.equal(api.printFamilies([kite,moss],families).length,2);
});

test('family notes follow the selected relationships even without a clickable couple', () => {
  const couple = {partners:['a','b'],children:['c']};
  const single = {partners:['a'],children:['c']};
  const other = {partners:['a','b'],children:[]};
  const siblings = {partners:[],children:['d','e']};
  const records = [couple,single,other,siblings];
  const select = (edges, extra) => api.treeProfileFamilies(records,{edges,people:new Set(),...extra});
  assert.deepEqual(api.treeProfileFamilies(records,null), records);
  assert.deepEqual(select([['a','c',1]]),[single]);
  assert.deepEqual(select([['a','c',1],['b','c',1]]),[couple,single]);
  assert.deepEqual(select([['b','a',0]]),[couple,other]);
  assert.deepEqual(select([['a','c',1]],{unions:new Set([2])}),[single,other]);
  assert.deepEqual(select([],{people:new Set(['a','b','siblings-3','d'])}),[]);
  assert.deepEqual(select([],{people:new Set(['siblings-3','d','e'])}),[siblings]);
});

test('PDF, SVG and PNG share the opt-in biography appendix for detailed trees', () => {
  const page = read('index.html');
  assert.ok(page.includes('<option value="shown" selected>As shown</option>'));
  assert.ok(page.includes('<option value="tree">Tree only</option>'));
  assert.doesNotMatch(page.match(/<input[^>]*id="export-appendix"[^>]*>/)[0], /checked/);
  for (const format of ['PDF','SVG','PNG']) {
    const plain = api.treeExportOptions(format,'tree','detailed');
    assert.equal(plain.appendix,false);
    assert.equal(plain.inCards,false);
    assert.equal(plain.portraitMode,false);
    const portraits = api.treeExportOptions(format,'portraits','detailed',true);
    assert.equal(portraits.portraitMode,true);
    assert.equal(portraits.inCards,false);
    assert.equal(portraits.appendix,false);
    const profiles = api.treeExportOptions(format,'profiles','detailed',true);
    assert.equal(profiles.inCards,true);
    assert.equal(profiles.appendix,false);
    assert.equal(api.treeExportOptions(format,'tree','detailed',true).appendix,true);
    assert.equal(api.treeExportOptions(format,'shown','detailed',true).appendix,true);
    assert.equal(api.treeExportOptions(format,'shown','basic',true).appendix,false);
    assert.equal(api.treeExportOptions(format,'tree','dates-places',true).appendix,false);
    assert.equal(api.treeExportOptions(format,'tree','basic',true).appendix,false);
  }
  const spec = {people:[], content:'tree', view:'detailed'};
  assert.equal(api.treeExportFilename(spec,'svg'),'family-tree_full_detailed.svg');
  assert.equal(api.treeExportFilename(spec,'png'),'family-tree_full_detailed.png');
  assert.equal(api.treeExportFilename({...spec,appendix:true},'svg'),'family-tree_full_detailed_notes.svg');
  assert.equal(api.treeExportFilename({...spec,appendix:true},'pdf-vector'),'family-tree_full_detailed_notes_vector.pdf');
  const option = name => ({dataset:{name}});
  const focused = {...spec,people:['Felipe VI','Charles III'].map(option),scope:'via-person-4',through:option('Queen Victoria')};
  assert.equal(api.treeExportFilename(focused,'pdf-vector'),
    'family-tree_felipe-vi_and_charles-iii_via-queen-victoria_detailed_vector.pdf');
});

test('print fits the entire diagram inside one sheet, irrespective of aspect ratio', () => {
  const page = read('index.html');
  const layout = page.match(/<select id="print-layout">([\s\S]*?)<\/select>/)[1];
  const options = [...layout.matchAll(/<option value="([^"]+)"([^>]*)>/g)];
  assert.deepEqual(options.slice(0,2).map(m => m[1]), ['diagram','groups']);
  assert.deepEqual(options.filter(m => /\bselected\b/.test(m[2])).map(m => m[1]), ['diagram']);
  assert.ok(!/print-scale|mosaicPlan|printMosaic|value="mosaic"/.test(page));
  for (const paper of ['a4','a3']) {
    for (const [width,height] of [[5000,2000],[20,100000],[600,600],[120,50]]) {
      const {orientation,scale,box} = api.fitTreePage({width,height},paper);
      const sheet = api.printPageSize(paper,orientation);
      assert.equal(orientation,width>=height ? 'landscape' : 'portrait');
      assert.equal(box.width,width*scale);
      assert.equal(box.height,height*scale);
      assert.ok(Math.min(box.x,box.y)>=17.999);
      assert.ok(Math.abs(Math.min(box.x,box.y)-18)<.001);
      assert.ok(Math.abs(2*box.x+box.width-sheet.width)<.001);
      assert.ok(Math.abs(2*box.y+box.height-sheet.height)<.001);
    }
  }
});

test('family references follow the selected relatives across generations and remarriages', () => {
  const ids = ['parent','child','grandchild','partner','other','alone'];
  const families = [[['child','other'],[]],[['child','partner'],['grandchild','excluded']],
    [['parent'],['child']],[['excluded'],['alone']]];
  const selected = api.printFamilies(ids,families);
  const archive = {events:[
    {owner:'parent',tag:'BIRT',rawDate:'ABT 1910'},
    {owner:'parent',tag:'DEAT',rawDate:'3 JAN 1995'},
    {owner:'child',tag:'BIRT',rawDate:'BEF 1950'}
  ]};
  const blocks = api.familySheetGroups(selected,id=>id,archive);
  const order = Array.from(blocks,b=>b.rows.map(r=>r.name).join(' '));
  assert.deepEqual(order,['parent child','child other','child partner grandchild','alone']);
  assert.equal(blocks[0].rows[0].dates,'≈1910–1995');
  assert.equal(blocks[0].rows[1].dates,'');
  assert.equal(blocks[0].rows[1].refs,'→ 02, 03');
  assert.equal(blocks[2].rows[0].refs,'→ 01, 02');
  assert.equal(blocks[3].rows[0].refs,'');
  assert.equal(api.familySheetGroups(selected,id=>id)[0].rows[0].dates,'');
  const cycle = api.printFamilies(['a','b'],[[['a'],['b']],[['b'],['a']]]);
  assert.equal(api.familySheetGroups(cycle,id=>id).length,2);
});

test('one A4 sheet keeps 90 whole families and all 256 people inside its margins', () => {
  const families = [];
  const familyCount=90;
  let next=0;
  const person=()=>'p'+next++;
  let parent=person();
  for (let i=0;i<familyCount;i++) {
    const adults=[parent,person()], kids=[person()];
    if (i<75) kids.push(person());
    families.push([adults,kids]);
    parent=kids[0];
  }
  const ids=Array.from({length:next},(_,i)=>'p'+i);
  assert.equal(ids.length,256);
  const name=id=>id==='p47' ? 'Person with a very long compound surname' : 'Name '+id;
  const groups=api.familySheetGroups(api.printFamilies(ids,families.reverse()),name);
  const measure=t=>t.length*.55;
  const plan=api.planFamilySheet(groups,'a4',measure);
  assert.ok(plan.columns.length>1);
  const printed=plan.columns.flat();
  assert.equal(printed.length,familyCount);
  const rows=printed.flatMap(g=>g.rows);
  assert.deepEqual(new Set(rows.map(r=>r.id)),new Set(ids));
  assert.ok(rows.some(r=>r.lines.length>1));
  for (const [i,block] of printed.entries()) {
    assert.equal(block.number,i+1);
    assert.equal(block.rows.map(r=>r.id).join(),families[familyCount-1-i].flat().join());
  }
  const renderer=vm.createContext({ui:api.ui,countLabel:api.countLabel,
    treeSvgElement:(tag,attrs,text)=>({tag,...attrs,text,children:[],append(node){this.children.push(node);}})});
  vm.runInContext(read('scripts/family_sheet.js'),renderer);
  const sheet=renderer.drawFamilySheet(plan,'Test tree',ids.length,measure);
  assert.equal(sheet.tag,'svg');
  const numbers=sheet.children.filter(n=>n.tag==='text' && /^\d+$/.test(n.text));
  assert.equal(numbers.length,familyCount);
  const inside=(x,y)=>{
    assert.ok(x>=plan.margin-.001 && x<=sheet.width-plan.margin+.001);
    assert.ok(y>=plan.margin-.001 && y<=sheet.height-plan.margin+.001);
  };
  for (const node of sheet.children) {
    if (node.tag==='line') {
      inside(node.x1,node.y1);
      inside(node.x2,node.y2);
    } else {
      inside(node.x,node.y);
      if (node.tag==='rect') inside(node.x+node.width,node.y+node.height);
      else inside(node.x+measure(node.text)*node['font-size'],node.y);
    }
  }
});

test('kinship legend categories follow the cards in the drawing, including repeated people', () => {
  const highlights = new Map([['parent',{kind:'ancestor',expected:0.5}],
    ['child',{kind:'descendant',expected:0.5}], ['cousin',{kind:'blood',expected:0.125}]]);
  const card = (id, person) => ({id, dataset:{person},
    querySelector: () => ({setAttribute() {}, removeAttribute() {}})});
  const cards = [card('self'), card('parent'), card('copy','parent'), card('cousin')];
  const drawing = {querySelectorAll: () => cards};
  assert.deepEqual([...api.highlightKinship(drawing,highlights)], ['ancestor','blood']);
  cards.splice(1,3,card('child'));
  assert.deepEqual([...api.highlightKinship(drawing,highlights)], ['descendant']);
  assert.equal(api.highlightKinship(drawing,new Map()).size,0);
  assert.equal(cards[1].dataset.kinship,undefined);
  cards.pop();
  assert.equal(api.highlightKinship(drawing,highlights).size,0);
});

test('SVG and PDF size the tree, kinship legend and optional profiles together', () => {
  const measureText = text => ({width: text.length * 7});
  const renderer = vm.createContext({ui: text => text, document: {
    body: {append() {}}, createElement: () => ({getContext: () => ({measureText})})
  }});
  vm.runInContext(read('scripts/tree_export.js'), renderer);
  renderer.treeSvgElement = (tag, attrs, text) => ({
    tag, ...attrs, text, classList: {toggle(key,value) { this[key] = value; }}, children: [],
    append(child) { this.children.push(child); }, remove() {},
    getAttribute(key) { return this[key]; }, setAttribute(key, value) { this[key] = value; },
    getComputedTextLength() { return measureText(this.textContent).width; }
  });
  const translate = e => ({baseVal: {getItem: () => ({matrix: {e}})}});
  const card = (panel, center, half) => ({
    parentNode: {transform: translate(panel)}, transform: translate(center),
    querySelector: () => ({x: {baseVal: {value: -half}}})
  });
  // The widest card starts farthest left, in a translated panel.
  const cards = [card(0, 60, 26), card(8, 64, 50)];
  const profiles = [{name:'Test person', blocks:[{text:'Some notes', references:'A source'}]}];
  const source = (width, inverted) => ({
    viewBox: {baseVal: {width, height: 300, x: 0, y: 0}},
    hasAttribute: name => name === 'data-inverted' && inverted,
    querySelectorAll: () => cards,
    classList: {contains: () => false}, childNodes: []
  });
  const draw = (width, legend, inverted = false, appendix = []) =>
    renderer.treeExportDrawing(source(width, inverted), null, legend, 'tree-sans', appendix);
  const plain = draw(140, null);
  assert.equal(plain.background.fill,'#fffdf5');
  assert.equal(plain.drawing.classList['white-background'],false);
  const whiteSource = source(140,false);
  whiteSource.classList.contains = name => name === 'white-background';
  const white = renderer.treeExportDrawing(whiteSource,null,null,'tree-sans',profiles);
  assert.equal(white.drawing.classList['white-background'],true);
  assert.equal(white.drawing.classList.monochrome,false);
  assert.equal(white.background.fill,'#ffffff');
  assert.equal(white.background.height,white.height);
  assert.equal(plain.width, 140);
  assert.equal(plain.height, 300);
  assert.equal(plain.drawing.children.length, 2);

  const samples = [
    {text: 'Green – direct ancestors', color: 'green'},
    {text: 'Purple – direct descendants', color: 'purple'},
    {text: 'Blue – other blood relatives', color: 'blue'}
  ];
  const note = 'Darker green indicates more expected shared autosomal DNA';
  const descendants = draw(1200, {samples:[samples[1]], note:''});
  const key = descendants.drawing.children[1];
  assert.deepEqual(key.children.map(e => e.tag === 'rect' ? e.fill : e.text), ['purple', samples[1].text]);
  assert.equal(descendants.height + 18, draw(1200, {samples:[samples[0]], note}).height);
  for (const inverted of [false, true]) for (const [width,minWidth] of [[140,0],[140,656],[1200,0]]) {
    const {drawing, height: fullHeight, background} = draw(width, {samples, note}, inverted, minWidth ? profiles : []);
    const [, key, diagram, heading, name, notes, citation] = drawing.children;
    const {height} = renderer.treeExportLayout(source(width, inverted), {samples, note}, 'tree-sans', minWidth);
    if (minWidth) {
      assert.equal(drawing.width, minWidth);
      assert.equal(heading.text, 'Profiles and notes');
      assert.ok(heading.y > height && name.y > heading.y);
      assert.deepEqual([name, notes, citation].map(line => line.children[0].text), ['Test person','Some notes','A source']);
      assert.ok(citation.y < fullHeight);
      assert.equal(drawing.viewBox, '0 0 ' + drawing.width + ' ' + fullHeight);
    } else assert.equal(fullHeight, height);
    assert.equal(key.class, 'export-kinship-legend');
    assert.deepEqual(key.children.filter(e => e.tag === 'rect').map(e => e.fill), samples.map(s => s.color));
    const labels = key.children.filter(e => e.tag === 'text');
    assert.deepEqual(labels.slice(0, 3).map(e => e.text), samples.map(s => s.text));
    assert.equal(new Set(labels.slice(0, 3).map(e => e.y)).size, width === 140 ? 3 : 1);
    assert.equal(labels.slice(3).map(e => e.text).join(' '), note);
    const inset = Math.max(0, (minWidth - width) / 2);
    const left = inset + 22;
    assert.equal(diagram.transform, 'translate(' + inset + ' ' + (inverted ? 0 : height - 300) + ')');
    assert.equal(key.transform, 'translate(' + left + ' ' + (inverted ? 300 : 0) + ')');
    assert.equal(key.children[0].x, 0);
    assert.ok(labels.slice(3).every(e => e.x === 0));
    assert.equal(background.height, fullHeight);
    assert.ok(labels.every(e => e.y < height - 300 && left + e.x + measureText(e.text).width <= drawing.width));
  }
});

test('HEAD _ROOT resolves a valid default focus person and survives multi-file merges', () => {
  const withRoot = readGedcom(`0 HEAD\n1 GEDC\n2 VERS 7.0\n1 _ROOT @B@\n0 @A@ INDI\n1 NAME First /One/\n0 @B@ INDI\n1 NAME Root /Person/\n0 TRLR`);
  assert.equal(withRoot.rootPerson, withRoot.people[1].id);
  const missingRoot = readGedcom(`0 HEAD\n1 GEDC\n2 VERS 7.0\n1 _ROOT @MISSING@\n0 @A@ INDI\n1 NAME First /One/\n0 TRLR`);
  assert.equal(missingRoot.rootPerson, undefined);
  const nonIndiRoot = readGedcom(`0 HEAD\n1 GEDC\n2 VERS 7.0\n1 _ROOT @F1@\n0 @A@ INDI\n1 NAME First /One/\n1 FAMS @F1@\n0 @F1@ FAM\n1 HUSB @A@\n0 TRLR`);
  assert.equal(nonIndiRoot.rootPerson, undefined);
  const fileA = `0 HEAD\n1 GEDC\n2 VERS 7.0\n0 @A@ INDI\n1 NAME Root /Person/\n1 UID urn:uuid:root-merge-test\n0 TRLR`;
  const fileB = `0 HEAD\n1 GEDC\n2 VERS 7.0\n1 _ROOT @B@\n0 @B@ INDI\n1 NAME Root /Person/\n1 UID urn:uuid:root-merge-test\n0 @C@ INDI\n1 NAME Other /Person/\n0 TRLR`;
  const merged = readGedcom([fileA, fileB]);
  assert.equal(merged.people.length, 2);
  assert.equal(merged.rootPerson, merged.people.find(p => p.name === 'Root Person').id);
});
