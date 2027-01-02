'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const api = vm.createContext({TextDecoder});
for (const name of ['language_es','language_ca','language_ru','language_el','language','tree_search','gedcom_ansel','gedcom_merge',
  'gedcom','gedcom_matches','kinship_es_ca','kinship_ru','kinship_el','tree_kinship','compact','wildwood','pedigree','lineage','open']) {
  vm.runInContext(read('scripts/'+name+'.js').replace(/startImporter\(\);\s*$/,''),api);
}
const ged = body => '0 HEAD\n1 GEDC\n2 VERS 7.0\n'+body+'\n0 TRLR\n';
const input = (name,data) => ({name, arrayBuffer:async () => Buffer.from(data)});
const single = (name,details='') => ged('0 @I1@ INDI\n1 NAME '+name+'\n'+details);

test('search-only names and translations match privately without alias labels, records or notes', () => {
  const source = single('Former /Example/', '2 _GENEALIB_SEARCH_ONLY Y\n2 TRAN Secret /Test/\n3 LANG es\n2 NOTE Invisible\n1 NAME Jo /Example/\n1 DEAT Y');
  const model = api.readGedcom(source,{strict:true});
  const person = model.people[0];
  assert.equal(person.name,'Jo Example');
  const index = api.personPickerIndex([{value:person.id,dataset:person,searchNames:person.searchNames}],model.archive);
  for (const query of ['former','secret','jo']) {
    const [match] = api.personPickerMatches(index,api.searchWords(query),()=>false);
    assert.equal(match.option.value,person.id);
    assert.equal(match.alias,undefined);
  }
  delete person.searchNames;
  assert.doesNotMatch(JSON.stringify(model),/Former|Secret|Invisible/);
  const review = api.gedcomMatchReview(api.prepareGedcom([source,single('Other')]).merge);
  assert.doesNotMatch(JSON.stringify(review.people.map(p=>p.names)),/Former|Secret/);
  for (const options of [{filtered:true},{anonymize:true}]) {
    assert.doesNotMatch(JSON.stringify(api.readGedcom(source,options)),/Former|Secret|Invisible/);
  }
  assert.throws(()=>api.readGedcom(source.replace('2 _GENEALIB_SEARCH_ONLY','1 _GENEALIB_SEARCH_ONLY')),/SEARCH_ONLY/);
});

test('anonymized imports skip private match review and use the most restrictive death evidence', async () => {
  const live = single('Living /Test/','1 UID shared\n1 NOTE Sensitive\n1 OBJE\n2 FILE secret.jpg');
  const dead = single('Also /Hidden/','1 UID shared\n1 DEAT Y');
  for (const order of [[live,dead],[dead,live]]) {
    const files = order.map((data,i)=>input(i+'.ged',data));
    const model = await api.openGedcomFiles(files,false,()=>assert.fail('Review must stay closed'),true);
    assert.equal(model.people.length,1);
    assert.equal(model.people[0].name,'Private 1');
    assert.doesNotMatch(JSON.stringify(model),/Living|Hidden|Sensitive|secret|Test/);
  }
});
const side = (role,parent,child,extra='') => ged(`0 @I1@ INDI
1 NAME ${child}
1 FAMC @F@
1 NOTE ${role}
${extra}
0 @I2@ INDI
1 NAME ${parent}
1 FAMS @F@
0 @F@ FAM
1 ${role} @I2@
1 CHIL @I1@`);
function prepare(...texts) {
  const plan = api.prepareGedcom(texts,{strict:true});
  const review = api.gedcomMatchReview(plan.merge);
  return {review, plan, finish:() => plan.read(review.pairs())};
}

test('the full local importer can skip, cancel or join paternal and maternal branches without inventing a marriage', async () => {
  const dad = input('dad.ged',side('HUSB','Rafael','Sam /River/','1 BIRT\n2 DATE 8 MAR 1990'));
  const mom = input('mom.gedcom',side('WIFE','Gloria','Sám /River/','1 BIRT\n2 DATE 8 MAR 1990'));
  const skip = await api.openGedcomFiles([dad,mom],false,() => []);
  assert.equal(skip.people.length,4);
  assert.equal(await api.openGedcomFiles([dad,mom],false,() => null),null);
  for (const files of [[dad,mom],[mom,dad]]) {
    const tree = await api.openGedcomFiles(files,false,async (merge,names) => {
      assert.deepEqual(Array.from(names),files.map(f => f.name));
      const review = api.gedcomMatchReview(merge);
      const pairs = review.suggestions();
      assert.equal(pairs.length,1);
      assert.equal(pairs[0].confidence,'Very high');
      assert.equal(review.pairs().length,0);
      assert.equal(review.select(pairs[0]),'');
      return review.pairs();
    });
    assert.equal(tree.people.length,3);
    assert.equal(tree.matched.people,1);
    assert.equal(tree.matched.families,0);
    const child = tree.people.find(p => p.father && p.mother);
    assert.equal(tree.people.find(p => p.id === child.father).name,'Rafael');
    assert.equal(tree.people.find(p => p.id === child.mother).name,'Gloria');
    assert.deepEqual(Array.from(child.notes,n => n.text).sort(),['HUSB','WIFE']);
    assert.equal(tree.relations.unions.length,0);
    const diagram = api.diagramFamilies(tree);
    assert.equal(diagram.families.length,2);
    assert.deepEqual(Array.from(diagram.parentGroups.get(child.id),group => [...group]),[[child.father,child.mother]]);
    assert.equal(api.treeKinshipGraph(tree).birthParents.get(child.id).length,2);
  }
});

test('separately recorded parents join below both cards with one centered stem in every layout', () => {
  const {review,finish} = prepare(side('HUSB','Al','Sam /River/'),side('WIFE','Bea','Sam /River/'));
  review.select(review.suggestions()[0]);
  const model = finish();
  const {families,parentGroups} = api.diagramFamilies(model);
  const graph = api.treeKinshipGraph(model);
  const {people,edges} = api.branchKinshipScope('',graph,families,{allPeople:model.people.map(p => p.id)});
  const {id:child,father,mother} = model.people.find(p => p.father && p.mother);
  for (const mode of [{},{compact:true},{wildwood:true},{wildwood:true,compact:true},{pedigree:true,alignTips:true}]) {
    const cards = new Map([[father,{width:165,height:44}],[mother,{width:184,height:44}],[child,{width:77,height:44}]]);
    if (mode.pedigree) for (const card of cards.values()) card.labelHeight = 40;
    for (const treeWidth of [60,100,250]) for (const inverted of [false,true]) {
      const birthYears = new Map([[father,inverted ? 1977 : 1951],[mother,inverted ? 1951 : 1977],[child,2001]]);
      const options = {...mode,treeWidth,inverted,diagonal:inverted,parentGroups,birthYears};
      const {wires,position,couples} = api.layoutComparison(people,edges,cards,graph.partners,null,options);
      assert.equal(couples.length,0);
      assert.ok(wires.every(w => w.kind === 'descent'));
      const a = position.get(father), b = position.get(mother), c = position.get(child);
      const close = (a,b) => Math.abs(a-b) < 1e-6;
      assert.ok(close(c.x,(a.x+b.x)/2),JSON.stringify(options));
      const dir = inverted ? -1 : 1;
      const end = c.y - dir*(mode.pedigree ? 0 : 22);
      const stems = wires.filter(w => close(w.y2,end));
      assert.equal(stems.length,1);
      const [stem] = stems;
      assert.ok(close(stem.x1,c.x) && close(stem.x2,c.x));
      const bar = wires.find(w => w.y1 === stem.y1 && w.y1 === w.y2);
      assert.ok(bar && close(Math.abs(bar.x2-bar.x1),Math.abs(b.x-a.x)));
      for (const p of [a,b]) {
        assert.ok(dir*(bar.y1-p.y) > (mode.pedigree ? 62 : 22));
        assert.ok(wires.some(w => close(w.x1,p.x) && w.x1 === w.x2 && w.y2 === bar.y1));
      }
    }
  }
});

test('a birth parent and a separate adoptive parent keep independent descents', () => {
  const adopt = side('WIFE','Bea','Sam /River/').replace('1 FAMC @F@','1 FAMC @F@\n2 PEDI ADOPTED');
  const {review,finish} = prepare(side('HUSB','Al','Sam /River/'),adopt);
  review.select(review.suggestions()[0]);
  const model = finish();
  const {parentGroups} = api.diagramFamilies(model);
  const child = model.people.find(p => p.father);
  assert.deepEqual(Array.from(parentGroups.get(child.id),group => group.length),[1,1]);
  assert.equal(api.lineageDiagram(model,api.treeKinshipGraph(model)).parentGroups.get(child.id).length,1);
});

test('a single file and names-only imports never enter review, including restricted duplicates', async () => {
  const files = ['1 RESN PRIVACY',''].map((extra,i) => input(i+'.ged',ged(`0 @I@ INDI
1 NAME Secret
1 UID same
1 DEAT Y
${extra}
0 @B@ INDI
1 NAME Public
1 DEAT Y`)));
  const never = () => assert.fail('These records must never reach review');
  const filtered = await api.openGedcomFiles(files,true,never);
  assert.doesNotMatch(JSON.stringify(filtered),/Secret/);
  assert.equal(filtered.people.length,2);
  assert.equal((await api.openGedcomFiles([files[0]],false,never)).people.length,2);
});

test('ranking handles alternate names, accents, word order, spelling, places and contradictory dates', () => {
  const compare = (a,b,one='',two='') => prepare(single(a,one),single(b,two)).review.suggestions()[0];
  assert.equal(compare('Anna /Díaz/','Diaz Anna').confidence,'Possible');
  assert.equal(compare('Lucia','Mary','1 NAME Mary').confidence,'Possible');
  assert.equal(compare('Lucia','Lucy','2 TRAN Lucy\n3 LANG en').confidence,'Possible');
  const year = '1 BIRT\n2 DATE 1974', full = year+'\n2 PLAC Barcelona';
  assert.equal(compare('Anna /Díaz/','Ana /Diaz/',year,year).confidence,'Possible');
  assert.equal(compare('Anna /Díaz/','Anna /Diaz/',year,year).confidence,'High');
  assert.equal(compare('Anna /Díaz/','Anna /Diaz/',full,full).confidence,'Very high');
  const clash = compare('Anna /Díaz/','Anna /Diaz/',full,full.replace('1974','1874'));
  assert.equal(clash.conflict,true);
  assert.equal(clash.confidence,'Possible');
  assert.equal(compare('Unknown name','Unknown name'),undefined);
  assert.equal(compare('?','?',full,full),undefined);
  assert.equal(compare('María de Castro','Juana de Lara',year,year),undefined);
  assert.equal(compare('Maria /River/','Maria /Snow/',year,year),undefined);
});

test('only clear English birth dates supply evidence when selecting all matches', () => {
  const birth = (name,date) => single(name,'1 BIRT\n2 DATE '+date);
  for (const [typed,recorded,count] of [
    ['May 14, 1839','14 MAY 1839',1], ['...1850','1850',2], ['185.','185',2],
    ['14 May 1839...','14 MAY 1839',2], ['Abt. July 1843','JUL 1843',2],
    ['30 February 1850','1850',2], ['30 FEB 1850','1850',2]
  ]) {
    const {review,finish} = prepare(birth('John /Smith/',typed),birth('Jon /Smith/',recorded));
    review.selectAll(review.suggestions());
    assert.equal(finish().people.length,count,typed);
  }
});

test('new linked relatives supply evidence only while the corresponding pair is selected', () => {
  const {review,finish} = prepare(side('HUSB','Alex /River/','Sam /River/'),side('HUSB','Alex /Lane/','Sam /River/'));
  const [child] = review.suggestions();
  assert.equal(review.suggestions().length,1);
  assert.equal(review.select(child),'');
  const [parent] = review.suggestions();
  assert.ok(parent.reasons.includes('Linked child'));
  assert.equal(review.pairs().length,1);
  review.remove(child);
  assert.equal(review.suggestions()[0].a,child.a);
  assert.equal(review.suggestions().length,1);
  assert.equal(finish().people.length,4);
});

test('manual matches join an existing automatic group across three files, excluding same-file chains', () => {
  const third = ged('0 @A@ INDI\n1 NAME Robin\n0 @B@ INDI\n1 NAME Bob');
  const {review,plan,finish} = prepare(single('Alex','1 UID 123'),single('Alex','1 _UID 123'),third);
  const [a,b,c,d] = review.people;
  assert.equal(review.suggestions().length,0);
  assert.match(review.problem(a,b),/already linked/);
  assert.equal(review.select({a:b,b:c}),'');
  assert.match(review.select({a,b:d}),/one person/);
  assert.throws(() => plan.merge.identities([[a.record,c.record],[b.record,d.record]]),/one person/);
  const tree = finish();
  assert.equal(tree.matched.people,1);
  assert.equal(tree.people.length,2);
  assert.ok(tree.people[0].facts.some(f => f.endsWith('Robin')));
});

test('suggestions never collapse two candidates from one file, and undo restores alternatives', () => {
  const {review} = prepare(single('Pat'),ged('0 @A@ INDI\n1 NAME Pat\n0 @B@ INDI\n1 NAME Pat'),single('Pat'));
  const choices = review.suggestions();
  assert.equal(choices.length,5);
  assert.equal(review.select(choices[0]),'');
  assert.equal(review.suggestions().length,2);
  review.remove(choices[0]);
  assert.equal(review.suggestions().length,5);
});

test('opposite parent and child matches cannot make a person their own ancestor', () => {
  const {review} = prepare(side('HUSB','P','C'),side('HUSB','C','P'));
  const [c,p,p2,c2] = review.people;
  assert.equal(review.select({a:c,b:c2}),'');
  assert.match(review.select({a:p,b:p2}),/own ancestor/);
  assert.equal(review.pairs().length,1);
});

test('bulk choices cover all filtered pages, preserve other choices and leave ID links intact', async () => {
  const data = ged(['0 @S@ INDI\n1 NAME Shared\n1 UID stable',...Array.from({length:75},(_,i) =>
    '0 @I'+i+'@ INDI\n1 NAME Person'+i+' /'+(i < 40 ? 'North' : 'South')+'/')].join('\n'));
  const {plan} = prepare(data,data);
  function element() {
    return {children:[],value:'',setAttribute(){},
      append(...items) { this.children.push(...items); },
      replaceChildren(...items) { this.children = items; }};
  }
  const nodes = {};
  const get = id => nodes[id] ??= element();
  const dialog = get('match-panel');
  dialog.showModal = () => {};
  dialog.addEventListener = (name,fn) => {
    assert.equal(name,'close');
    dialog.close = value => { dialog.returnValue = value; fn(); };
  };
  const context = vm.createContext({gedcomMatchReview:api.gedcomMatchReview,foldTreeText:api.foldTreeText,
    ui:api.ui,uiMessage:api.uiMessage,countLabel:api.countLabel,
    document:{getElementById:get,createElement:element,createDocumentFragment:element}});
  for (const file of ['cards','match_dialog']) vm.runInContext(read('scripts/'+file+'.js'),context);
  const result = context.reviewGedcomMatches(plan.merge,['east.ged','west.ged']);
  const all = get('match-all'), none = get('match-none'), search = get('match-search');
  assert.equal(get('match-list').children[0].children.length,30);
  assert.equal(none.disabled,true);
  all.onclick();
  assert.equal(get('match-status').textContent,'Selected pairs – 75');
  assert.equal(all.disabled,true);
  search.value = 'North';
  search.oninput();
  assert.equal(get('match-count').textContent,'40 matches');
  none.onclick();
  assert.equal(none.disabled,true);
  assert.equal(get('match-status').textContent,'Selected pairs – 35');
  search.value = '';
  search.oninput();
  none.onclick();
  assert.equal(get('match-apply').disabled,true);
  search.value = 'South';
  search.oninput();
  all.onclick();
  get('match-apply').onclick();
  const tree = plan.read(await result);
  assert.equal(tree.matched.people,36);
  assert.equal(tree.people.length,116);
  assert.equal(all.onclick,null);
  assert.equal(none.onclick,null);
});

test('match all prefers stronger evidence, leaves ties for review and checks ancestry after each link', () => {
  const options = ged('0 @A@ INDI\n1 NAME Pat\n0 @B@ INDI\n1 NAME Pat\n1 BIRT\n2 DATE 1901');
  const tied = prepare(single('Pat'),options).review;
  assert.equal(tied.selectAll(tied.suggestions()),2);
  assert.equal(tied.pairs().length,0);
  assert.equal(tied.select(tied.suggestions()[1]),'');
  assert.equal(tied.pairs().length,1);
  const dated = prepare(single('Pat','1 BIRT\n2 DATE 1901'),options).review;
  assert.equal(dated.selectAll(dated.suggestions().reverse()),1);
  assert.equal(dated.pairs()[0][1],dated.people[2].record);
  const cycle = prepare(side('HUSB','P','C'),side('HUSB','C','P')).review;
  assert.equal(cycle.selectAll(cycle.suggestions()),1);
  assert.equal(cycle.pairs().length,1);
});

test('match all only selects current suggestions and avoids redundant links across three files', () => {
  const {review} = prepare(side('HUSB','Alex /River/','Sam /River/'),side('HUSB','Alex /Lane/','Sam /River/'));
  assert.equal(review.selectAll(review.suggestions()),0);
  assert.equal(review.pairs().length,1);
  assert.equal(review.suggestions().length,1);
  review.selectAll(review.suggestions());
  assert.equal(review.pairs().length,2);
  const three = prepare(single('Pat'),single('Pat'),single('Pat'));
  assert.equal(three.review.selectAll(three.review.suggestions()),0);
  assert.equal(three.review.pairs().length,2);
  three.review.removeAll([...three.review.selected]);
  assert.equal(three.review.suggestions().length,3);
  assert.equal(three.finish().people.length,3);
});

test('reviewed partners go through the usual family matching and citation rules', () => {
  const couple = child => ged(`0 @A@ INDI
1 NAME Rowan
1 FAMS @F@
0 @B@ INDI
1 NAME Charlie
1 FAMS @F@
0 @C@ INDI
1 NAME ${child}
1 FAMC @F@
0 @F@ FAM
1 HUSB @A@
1 WIFE @B@
1 MARR
2 DATE 1997
1 CHIL @C@`);
  const {review,finish} = prepare(couple('Kai'),couple('Leo'));
  const choices = review.suggestions();
  assert.equal(choices.length,2);
  for (const pair of choices) assert.equal(review.select(pair),'');
  const tree = finish();
  assert.equal(tree.matched.families,1);
  assert.equal(tree.families.length,1);
  assert.equal(tree.families[0].children.length,2);
});

test('the royal IDs independently verify suggestions on copies without identifiers', () => {
  const sources = ['britain','spain'].map(key => read('examples/royals/'+key+'.ged'));
  const original = prepare(...sources);
  const ids = new Map(original.review.people.map(p => [p.file+p.ref,p.record.children.find(n => n.tag === 'EXID')?.value]));
  const baseline = original.finish();
  const copies = sources.map(source => source.replace(/^1 EXID .*\n2 TYPE .*\n/gm,''));
  const {review,plan,finish} = prepare(...copies);
  assert.equal(plan.merge.automatic.length,0);
  const sameID = ({a,b}) => ids.get(a.file+a.ref) && ids.get(a.file+a.ref) === ids.get(b.file+b.ref);
  const candidates = review.suggestions();
  assert.equal(candidates.filter(sameID).length,baseline.matched.people);
  assert.ok(candidates.filter(p => p.confidence !== 'Possible').every(sameID));
  assert.equal(review.pairs().length,0);
  for (const pair of candidates.filter(sameID)) assert.equal(review.select(pair),'');
  const combined = finish();
  assert.deepEqual(combined.matched,baseline.matched);
  assert.equal(combined.people.length,baseline.people.length);
  assert.equal(combined.families.length,baseline.families.length);

  const bulk = prepare(...copies);
  bulk.review.selectAll(bulk.review.suggestions());
  assert.ok([...bulk.review.selected].every(sameID));
  assert.deepEqual(bulk.finish().matched,baseline.matched);
});
