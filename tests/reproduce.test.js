'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const api = vm.createContext({});
for (const name of ['tree_search','kinship_es_ca','kinship_ru','kinship_el','tree_kinship','reproduce']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../scripts',name+'.js'),'utf8'),api);
}

test('directional limits count a recorded grandparent as two steps and never cross to siblings', () => {
  const [a,b,c,d,e] = [0,1,2,3,4].map(n => 'person-'+n);
  const graph = api.makeKinshipGraph([[a,b,2],[b,c,1],[b,d,1],[e,c,1]]);
  const families = [[[b],[c,d]],[[e],[c]]];
  const select = (id,mode,generations,expand) =>
    api.branchKinshipScope(id,graph,families,{mode,generations,expand});
  const first = select(c,'ancestors',2);
  assert.deepEqual([...first.people],[c,b,e]);
  assert.deepEqual([...first.direction.frontier],[b]);
  assert.equal(first.direction.depth,3);
  assert.deepEqual([...select(c,'ancestors',2,[b]).people],[c,b,e,a]);
  assert.deepEqual([...select(a,'descendants',1).people],[a]);
  assert.deepEqual([...select(a,'descendants',2).people],[a,b]);
  assert.deepEqual([...select(a,'descendants','all').people],[a,b,c,d]);
});

test('a shared ancestor occurs once and a cycle terminates', () => {
  const [a,b,c,d] = [0,1,2,3].map(n => 'person-'+n);
  const families = [[[b,c],[a]],[[d],[b,c]],[[a],[d]]];
  const selection = api.branchKinshipScope(a,api.makeKinshipGraph([]),families,{mode:'ancestors',generations:'all'});
  assert.deepEqual([...selection.people],[a,b,c,d]);
  assert.equal(selection.direction.depth,2);
  assert.equal(selection.direction.frontier.size,0);
});

test('copy code uses IDs for ambiguous names and repeats reviewed matches and expansions', () => {
  const name = api.commandNames(['Jo García','Jo Garcia','Avery','?'].map((name,i) => ({name,id:'person-'+i})));
  assert.equal(name('person-0'),'person-0');
  assert.equal(name('person-2'),'Avery');
  assert.equal(name('person-3'),'person-3');
  const flags = api.selectionFlags({language:'ca',scope:'ancestors',anchor:'person-0',
    generations:1,expand:['person-1','person-2'],partners:true},name);
  const source = {files:['a tree.ged','-b.ged'],matches:[['1:A','2:Z'],['1:B','2:Y']]};
  const {cli,python} = api.exportCode('tree',source,flags,'selection');
  assert.match(cli,/'a tree.ged' \.\/-b.ged/);
  assert.match(cli,/--focus person-0 --scope ancestors --partners --generations 1 --expand person-1 --expand Avery/);
  assert.match(cli,/--selection-only --match 1:A 2:Z --match 1:B 2:Y/);
  assert.match(python,/partners=True/);
  assert.match(python,/expand=\["person-1","Avery"\]/);
  assert.match(python,/selection_only=True/);
});

test('copy code preserves a text-only appendix but omits it for print', () => {
  const preset = {language:'en',scope:'full',appendix:true,appendix_images:false};
  const flags = print => api.treeFlags({privateEdition:true},preset,null,print);
  const {cli,python} = api.exportCode('tree',{files:['tree.ged']},flags(),'svg');
  assert.match(cli,/--appendix --no-appendix-images/);
  assert.match(python,/appendix=True,\s+appendix_images=False/);
  assert.equal(flags({print_mode:'book'}).appendix_images,undefined);
});

test('copy code quotes file names, keywords and map titles as literals', () => {
  const title = "O'Brien $(example) ; & \"family\"";
  const {cli,python} = api.exportCode('map',{files:['a b.ged']},{
    bounds:[[35,-10],[44,5]],title,detailed:false,person:['person-0','person-1'],generation:-2},'svg');
  assert.ok(cli.includes("--title 'O'\\''Brien $(example) ; & \"family\"'"));
  assert.match(cli,/--bounds 35 -10 44 5/);
  assert.match(cli,/--no-detailed --person person-0 --person person-1 --generation=-2/);
  assert.ok(python.includes('title='+JSON.stringify(title)));
  assert.match(python,/detailed=False/);
  const settings = {search:'--help',compare:['Kai','Alex'],through:'Cam'};
  const command = api.exportCode('tree',{files:['demo.ged']},settings,'pdf').cli;
  assert.match(command,/--search=--help --compare Kai Alex --through Cam/);
  assert.doesNotMatch(api.exportCode('tree',{files:['demo.ged']},settings,'selection').cli,/--search/);
});

test('copied commands preserve each file’s confirmed encoding in order', () => {
  const source = {files:['new.ged','old.ged'],encoding:['auto','windows-1252']};
  for (const kind of ['tree','map']) {
    const {cli,python} = api.exportCode(kind,source,{},'html');
    assert.match(cli,/--encoding auto --encoding windows-1252/);
    assert.match(python,/encoding=\["auto","windows-1252"\]/);
  }
});

test('copy code emits concise Fan flags and omits rectangular defaults', () => {
  const name = api.commandNames([{id:'person-0',name:'Felipe VI of Spain'}]);
  const preset = {
    language:'en', anchor:'person-0', scope:'ancestors', layout:'fan', generations:'all', expand:[],
    partners:false, recent:false, view:'basic', content:'tree', compact:false, width:150,
    kinship_colors:true, rounded:true, diagonal:true, align_tips:true, oldest_at_bottom:false,
    mirror:true, white_background:true, junction_dots:true, all_relationships:true, appendix:false,
    search:'', search_scope:'all'
  };
  const flags = api.treeFlags({privateEdition:true}, preset, name);
  assert.deepEqual({...flags}, {focus:'Felipe VI of Spain', layout:'fan', mirror:true, white_background:true});
  const limited = api.treeFlags({privateEdition:true}, {...preset, generations:6}, name);
  assert.equal(limited.generations, 6);
  const {cli, python} = api.exportCode('tree', {files:['spain.ged']}, limited, 'pdf');
  assert.match(cli, /--focus 'Felipe VI of Spain' --generations 6 --layout fan --mirror --white-background/);
  assert.match(python, /layout="fan"/);
});

test('copy code omits default thumbnails record links and emits icons or off', () => {
  const base = {language:'en', scope:'full', record_links:'thumbnails'};
  assert.equal(api.treeFlags({privateEdition:true}, base).record_links, undefined);
  assert.equal(api.treeFlags({privateEdition:true}, {...base, record_links:'icons'}).record_links, 'icons');
  assert.equal(api.treeFlags({privateEdition:true}, {...base, record_links:'off'}).record_links, 'off');
});
