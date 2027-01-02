'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const {readGedcom} = require('../scripts/gedcom.js');
const api = vm.createContext({});
for (const name of ['language_es','language_ca','language_ru','language_el','language','kinship_es_ca','kinship_ru','kinship_el','tree_kinship','tree_search','share_paths']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../scripts', name + '.js'),'utf8'), api);
}

// Use real GEDCOM imports, including the JSON round trip for a preloaded page.
function fixture(people, families = [], filtered = false) {
  const records = new Map(Object.entries(people).map(([key, text]) =>
    [key, ['0 @'+key+'@ INDI', '1 NAME '+key, text]]));
  const groups = [];
  for (const [index, [husb, wife, children, events]] of families.entries()) {
    const key = '@F'+index+'@';
    groups.push('0 '+key+' FAM');
    for (const [tag, id] of [['HUSB',husb], ['WIFE',wife]]) {
      if (!id) continue;
      groups.push('1 '+tag+' @'+id+'@');
      records.get(id).push('1 FAMS '+key);
    }
    if (events) groups.push(events);
    for (const item of children) {
      const [id, pedigree] = Array.isArray(item) ? item : [item];
      groups.push('1 CHIL @'+id+'@');
      records.get(id).push('1 FAMC '+key, pedigree);
    }
  }
  const text = ['0 HEAD','1 GEDC','2 VERS 7.0',...[...records.values()].flat(),...groups,'0 TRLR'].join('\n');
  const tree = JSON.parse(JSON.stringify(readGedcom(text, {strict:true, filtered})));
  const graph = api.treeKinshipGraph(tree);
  const byName = new Map(tree.people.map(p => [p.name,p]));
  const id = name => byName.get(name).id;
  const name = key => tree.people.find(p => p.id === key)?.name;
  const compare = (a,b,scope) => api.compareKinship(id(a),id(b),graph,byName.get(b).sex,scope,name);
  const terms = (a,b) => Array.from(new Set(compare(a,b).labels.map(r => r.term)));
  function pair(a, b, forward, reverse) {
    assert.deepEqual(terms(a,b),[forward],a+' to '+b);
    assert.deepEqual(terms(b,a),[reverse],b+' to '+a);
  }
  return {tree,graph,id,terms,compare,pair};
}

const M = '1 SEX M', F = '1 SEX F', U = '1 SEX U';
const wedding = '1 MARR\n2 DATE 1980';
const divorced = wedding+'\n1 DIV Y';

test('graphic width is available only where there are horizontal gaps', () => {
  const canSpread = (people,edges) => api.shareHasBranches({people:new Set(people),edges});
  assert.equal(canSpread('a',[]),false);
  assert.equal(canSpread('abc',[['a','b',1],['b','c',2]]),false);
  assert.equal(canSpread('ab',[['a','b',0]]),true);
  assert.equal(canSpread('ab',[]),true);
  assert.equal(canSpread('abc',[['a','b',1],['a','c',1]]),true);
  assert.equal(canSpread('abc',[['a','c',1],['b','c',1]]),true);
});

test('generation graphics show the other parent of each child, including a third line', () => {
  const {graph,id} = fixture({A:M,B:F,P:M,Q:F,R:F,S:F,T:M,X:F,Y:M,Z:M,Child:F},[
    ['A','B',['P','Q']],['P','R',['X']],['P','S',['Y']],['T','Q',['Z']],['Y',null,['Child']]
  ]);
  const {routes} = api.shareConnections(id('Y'),id('Z'),graph);
  const bare = api.shareGenerations(routes[0],graph,null,null,false);
  assert.deepEqual(new Set(bare.people),new Set(['A','B','P','Q','Y','Z'].map(id)));
  const pair = api.shareGenerations(routes[0],graph,null,id('Child'),true);
  assert.equal(pair.partners[0][0],id('S'));
  assert.equal(pair.partners[1][0],id('T'));
  assert.equal(pair.people.has(id('R')),false);
  assert.equal(pair.lines[0].at(-1),id('Child'));
  const network = api.shareNetwork(routes,graph,false,true);
  assert.equal(network.people.has(id('S')),true);
  assert.equal(network.people.has(id('T')),true);
  assert.equal(network.people.has(id('R')),false);
  assert.equal(api.shareGenerations(routes[0],graph,id('R'),null,true),null);
  const third = api.shareGenerations(routes[0],graph,id('X'),null,true);
  assert.equal(third.partners[2][0],id('R'));
  const direct = api.shareConnections(id('A'),id('Y'),graph);
  assert.deepEqual(new Set(api.shareGenerations(direct.routes[0],graph,null,null,true).roots),new Set([id('A'),id('B')]));
  const labels = api.shareAliases(id('Child'),2,graph,person => graph.parentRoles(person)?.sex);
  assert.deepEqual(new Set(labels.values()),new Set(['Me','My dad','My grandpa','My grandma']));
  assert.equal(labels.has(id('T')),false);
});

test('a repeated couple gives four distinct paths, including after folding linear stretches', () => {
  const {graph,id} = fixture({A:M,B:F,C:M,D:F,E:M,F:F,G:M,H:M,I:M,J:M,K:F,L:F},[
    ['A','B',['C','D','E','F']],['C','D',['G']],['E','F',['H']],
    ['G',null,['I']],['H',null,['J']],['I',null,['K']],['J',null,['L']]
  ]);
  const {routes,groups} = api.shareConnections(id('K'),id('L'),graph);
  assert.equal(groups.length,1);
  assert.deepEqual(new Set(groups[0].roots),new Set([id('A'),id('B')]));
  assert.equal(api.sharePathCount(routes),'2 × 2 = 4 paths');
  assert.equal(api.sharePathCount(routes.slice(1)),'');
  const all = api.shareNetwork(routes,graph,false), short = api.shareNetwork(routes,graph,true);
  assert.equal(all.people.size,12);
  assert.equal(short.people.size,10);
  assert.equal(short.edges.filter(([, ,steps]) => steps === 2).length,2);
  assert.throws(() => api.kinshipRoutes(id('K'),id('L'),graph,undefined,undefined,false,undefined,2),/Too many/);
});

const role = (p, type) => '\n1 _GENEALIB_PARENT @'+p+'@\n2 ROLE '+type;

test('two mothers or two fathers are spouses and parents without assumed genetic roles', () => {
  for (const [sex,spouse,parent] of [[F,'wife','mother'],[M,'husband','father']]) {
    const {tree,graph,id,pair,compare} = fixture({a:sex,b:sex,c:M,d:F},[['a','b',['c','d'],wedding]]);
    pair('a','b',spouse,spouse);
    pair('c','d','sister','brother');
    for (const adult of ['a','b']) {
      pair('c',adult,parent,'son');
      assert.equal(graph.expected(id('c'),id(adult)),0);
      assert.equal(api.kinshipHighlights(id('c'),graph).has(id(adult)),false);
      assert.equal(compare('c',adult,'all-paths').edges.length,1);
    }
    assert.equal(graph.expected(id('c'),id('d')),0);
    assert.equal(compare('c','d','all-paths').edges.length,4);
    assert.ok(tree.people.every(p => !p.mother && !p.father));
  }
});

test('each child can have a different genetic parent, donor and gestational carrier', () => {
  for (const [sex,genetic,donorType,donorName,parent] of [
    [F,'EGG','SPERM_DONOR','sperm donor','mother'], [M,'SPERM','EGG_DONOR','egg donor','father']
  ]) {
    const {tree,id,graph,pair,compare} = fixture({
      a:sex,b:sex,donor:sex===M ? F : M,carrier:F,
      c:M+role('a',genetic)+role('b','PARENT')+role('donor',donorType)+role('carrier','SURROGATE'),
      d:F+role('b',genetic)
    },[['a','b',['c','d'],wedding]]);
    pair('c','a',parent,'son');
    pair('c','b',parent,'son');
    pair('c','donor',donorName,'donor-conceived child');
    pair('c','carrier','gestational carrier','child carried by surrogate');
    assert.equal(compare('c','carrier').edges.length,1);
    assert.equal(graph.expected(id('c'),id('a')),0.5);
    assert.equal(graph.expected(id('c'),id('b')),0);
    assert.equal(graph.expected(id('d'),id('b')),0.5);
    assert.equal(graph.expected(id('d'),id('a')),0);
    assert.equal(graph.expected(id('c'),id('carrier')),0);
    assert.equal(graph.expected(id('c'),id('donor')),0.5);
    assert.equal(graph.partners.has(id('donor')),false);
    const birth = api.lineageDiagram(tree,graph);
    assert.deepEqual(new Set(birth.parentGroups.get(id('c')).flat()),new Set([id('a'),id('donor')]));
    const full = api.diagramFamilies(tree);
    assert.deepEqual(new Set(full.parentGroups.get(id('c')).flat()),new Set(['a','b','carrier','donor'].map(id)));
  }
});

test('explicit family roles take priority over partner slots, and ambiguous contributions stay out of DNA', () => {
  const {id,graph,pair,tree} = fixture({
    a:M,b:F,donor:M,c:F+role('a','PARENT')+role('b','EGG')+role('donor','SPERM_DONOR')
  },[['a','b',['c']]]);
  pair('c','a','father','daughter');
  assert.equal(graph.expected(id('c'),id('a')),0);
  assert.equal(tree.people.find(p=>p.id===id('c')).father,id('donor'));
  const conflict = fixture({a:F,b:F,c:M+role('a','EGG')+role('b','EGG_DONOR')});
  assert.equal(conflict.graph.conflicts.length,2);
  assert.equal(conflict.tree.people.at(-1).mother,undefined);
  for (const invalid of [role('c','EGG'),role('a','UNKNOWN'),role('a','EGG')+'\n2 ROLE SPERM']) {
    assert.throws(()=>fixture({a:F,c:M+invalid}),/_GENEALIB_PARENT/);
  }
});

test('a sole partner can supply the displayed family without changing ancestry', () => {
  const {tree,graph,id,terms} = fixture({parent:F,son:M,sister:F,spouse:F}, [
    [null,'parent',['son','sister']], ['son','spouse',[],wedding]
  ]);
  const families = tree.families.map(f => [f.partners,f.children]);
  const roots = api.partnerBranchRoots(graph,families);
  assert.deepEqual([...roots.keys()],[id('spouse')]);
  assert.equal(roots.get(id('spouse')),id('son'));
  const direct = anchor => api.branchKinshipScope(anchor,graph,families,{mode:'direct'});
  const shown = api.withDocumentedPartners(direct(roots.get(id('spouse'))),families);
  assert.deepEqual([...shown.people].sort(),tree.people.map(p => p.id).sort());
  assert.ok(shown.edges.some(([a,b,n]) => a === id('son') && b === id('spouse') && n === 0));
  assert.deepEqual([...direct(id('spouse')).people],[id('spouse')]);
  assert.deepEqual(terms('spouse','parent'),['mother-in-law']);
  assert.equal(graph.expected(id('spouse'),id('parent')),0);
});

test('partner expansion does not switch between a lone couple or choose between partners', () => {
  const {tree,graph,id} = fixture({a:M,b:F,c:M,d:F,e:F,f:U,g:U}, [
    ['a','b',[]], ['c','d',[]], ['c','e',[]], ['f','d',[]], [null,'g',[['f','1 PEDI ADOPTED']]]
  ]);
  const roots = api.partnerBranchRoots(graph,tree.families.map(f => [f.partners,f.children]));
  assert.deepEqual(Array.from(roots, pair => [...pair]),[[id('e'),id('c')]]);
});

test('spouses, former spouses and engagements require corresponding events', () => {
  for (const [events, forward, reverse] of [
    [wedding,'wife','husband'], [divorced,'former wife','former husband'],
    ['1 ANUL Y','former wife','former husband'], ['1 ENGA Y','fiancée','fiancé'],
    [wedding+'\n1 DIVF Y','wife','husband'], [wedding+'\n1 DIV N','wife','husband'],
    [wedding+'\n1 DIV\n2 DATE 1990\n1 MARR\n2 DATE 2001','wife','husband'],
    ['1 MARR N','partner','partner'], [undefined,'partner','partner']
  ]) {
    fixture({a:M,b:F},[['a','b',[],events]]).pair('a','b',forward,reverse);
  }
  fixture({a:'1 SEX X',b:U},[['a','b',[],divorced]]).pair('a','b','former spouse','former spouse');
});

test('survivorship follows documented chronology and divorce takes precedence', () => {
  const a = M+'\n1 DEAT\n2 DATE 1 MAR 2001', b = F+'\n1 DEAT\n2 DATE 2 MAR 2001';
  fixture({a,b},[['a','b',[],wedding]]).pair('a','b','widow','late husband');
  fixture({a,b},[['b','a',[],wedding]]).pair('b','a','late husband','widow');
  fixture({a:M+'\n1 DEAT\n2 DATE 2002',b},[['a','b',[],wedding]]).pair('a','b','late wife','widower');
  // Ancestry exports dates as they were typed.
  fixture({a:M+'\n1 DEAT\n2 DATE 1 Mar 2001',b:F+'\n1 DEAT\n2 DATE March 2, 2001'},[['a','b',[],wedding]])
    .pair('a','b','widow','late husband');
  fixture({a,b},[['a','b',[],divorced]]).pair('a','b','former wife','former husband');
  for (const details of ['','\n1 DEAT Y','\n1 DEAT\n2 DATE 2001','\n1 DEAT\n2 DATE ABT 2005']) {
    fixture({a,b:F+details},[['a','b',[],wedding]]).pair('a','b','wife','husband');
  }
});

test('a recorded partnership precedes kinship without changing ancestor-specific paths', () => {
  for (const [events,forward,reverse] of [
    [wedding,'wife','husband'], [divorced,'former wife','former husband'],
    ['1 ENGA Y','fiancée','fiancé'], [undefined,'partner','partner']
  ]) {
    const {compare,id,terms} = fixture({root:M,left:M,right:F,a:M,b:F},[
      ['root',null,['left','right']], ['left',null,['a']], [null,'right',['b']], ['a','b',[],events]
    ]);
    assert.deepEqual(terms('a','b'),[forward,'paternal first cousin']);
    assert.deepEqual(terms('b','a'),[reverse,'maternal first cousin']);
    const full = compare('a','b','all-paths');
    assert.equal(full.description,forward+' – paternal first cousin (2 up, 2 down) via root');
    const focused = compare('a','b','via-'+id('root'));
    assert.deepEqual(Array.from(focused.labels,r => r.term),['paternal first cousin']);
  }
});

test('maternal and paternal roles follow the reference person, with neutral forms for unknown sex', () => {
  const {pair,terms} = fixture({a:M,b:F,c:U,d:F,e:U,f:M,g:F,h:U},[
    ['a','b',['c','d']],['c','e',['f']],['g','e',['h']]
  ]);
  pair('f','a','paternal grandfather','grandson');
  pair('f','d','paternal aunt','nephew');
  pair('f','h','maternal half-sibling','maternal half-brother');
  pair('h','e','parent','child');
  assert.deepEqual(terms('c','f'),['son']);
  const partial = fixture({p:M,a:U,b:U,c:U},[['p',null,['a','b']],['a',null,['c']]]);
  partial.pair('a','b','sibling','sibling');
  partial.pair('c','b','father’s sibling','sibling’s child');
});

test('double cousins retain each separate shared couple and every comparison path', () => {
  const people = {a:M,b:F,c:M,d:F,e:M,f:F,g:M,h:F,i:F,j:M,k:U,l:U,m:F};
  const families = [['a','b',['e','f']],['c','d',['g','h']],['e','h',['i']],['g','f',['j']],
    ['i',null,['k']],['j',null,['l']],['l',null,['m']]];
  const {pair,compare,graph,id} = fixture(people,families);
  pair('i','j','double first cousin','double first cousin');
  pair('k','l','double second cousin','double second cousin');
  pair('k','m','double second cousin once removed','double second cousin once removed');
  const all = compare('i','j','all-paths');
  assert.equal(all.common.size,4);
  assert.equal(all.labels.length,2);
  assert.equal(all.edges.length,12);
  assert.equal(graph.expected(id('i'),id('j')),0.25);
  assert.match(all.description,/via a and b/);
  assert.match(all.description,/via c and d/);
  const focused = compare('i','j','via-'+id('a'));
  assert.deepEqual(new Set(focused.ancestors),new Set(all.common));
  assert.deepEqual([...focused.common],[id('a')]);
  assert.deepEqual(new Set(focused.people),new Set(['a','e','f','i','j'].map(id)));
  assert.deepEqual([...focused.pathCounts],[1,1]);
  assert.equal(focused.labels[0].term,'paternal first cousin');
  assert.equal(focused.description,'paternal first cousin (2 up, 2 down) via a');
  assert.equal(focused.relationships.length,1);
  const stale = compare('i','j','via-'+id('m'));
  assert.equal(stale.through,null);
  assert.deepEqual(stale.edges,all.edges);
  const collapse = fixture(people,[['a','b',['e','f','g','h']],...families.slice(2)]);
  assert.ok(collapse.terms('i','j').every(term => !term.includes('double')));
});

test('rejoining paths keep every diagram link without a record per route', () => {
  const links = [];
  for (const branch of ['a','b']) {
    for (const parent of ['p','q']) links.push([parent,branch,1]);
    let parents = [branch];
    for (let level = 1; level <= 3; level++) {
      const children = [branch+'X'+level,branch+'Y'+level];
      for (const parent of parents) for (const child of children) links.push([parent,child,1]);
      parents = children;
    }
    for (const parent of parents) links.push([parent,branch+'4',1]);
    links.push([branch+'4',branch+'5',1]);
  }
  // Eight routes on each side meet at the same couple. The ancestor above
  // that meeting, an unrelated branch and a step link must stay out.
  const graph = api.makeKinshipGraph([...links,['older','p',1],['other','a5',1]], [['p','a5']]);
  const key = edge => edge.join(',');
  const expected = new Set(links.map(key));
  for (const [a,b] of [['a5','b5'],['b5','a5']]) {
    const all = api.compareKinship(a,b,graph,'M','all-paths',id=>id);
    assert.equal(all.relationships.length,1);
    assert.equal(all.labels.length,1);
    assert.deepEqual(new Set(all.common),new Set(['p','q']));
    assert.deepEqual(new Set(all.edges.map(key)),expected);
    for (const id of all.people) {
      assert.equal(all.sides.get(id),all.common.has(id) ? 3 : id[0] === a[0] ? 1 : 2);
    }
    for (const scope of ['nearest','shared-direct-1']) {
      const comparison = api.compareKinship(a,b,graph,'M',scope,id=>id);
      assert.equal(comparison.relationships.length,1);
      assert.equal(comparison.description,all.description);
    }
  }
});

test('Charles III and Queen Sofía have the same relationships in every viewer language', () => {
  const files = ['spain','britain'].map(key =>
    fs.readFileSync(path.join(__dirname,'../examples/royals',key+'.ged'),'utf8'));
  let charles, sofia, expected;
  for (const language of ['en','ca','es','ru','el']) inLanguage(language, () => {
    const tree = readGedcom(files,{strict:true,language});
    const graph = api.treeKinshipGraph(tree);
    charles ??= tree.people.find(p => p.name === 'Charles III').id;
    sofia ??= tree.people.find(p => p.name === 'Queen Sofía of Spain').id;
    const name = id => tree.people.find(p => p.id === id).name;
    const comparison = api.compareKinship(charles,sofia,graph,'F','nearest',name);
    const cards = api.distinctKinshipLabels(api.kinshipLabels(charles,sofia,graph,'F',name,undefined,true));
    assert.equal(comparison.labels.length,78,language);
    assert.deepEqual(cards.map(r => r.description),comparison.labels.map(r => r.description));
    const routes = comparison.labels.map(r => [r.up,r.down,r.side,r.double,[...r.ancestors].sort()]);
    expected ??= routes;
    assert.deepEqual(routes,expected,language);
    if (language === 'ca') {
      assert.ok(cards.some(r => r.term.includes('del pare') && r.term.includes('de la mare')));
    }
  });
});

test('different ancestors with the same display name retain separate relationships', () => {
  const {tree,id} = fixture({a:M,b:M,c:M,d:F,e:M,f:F,g:M,h:F},[
    ['a',null,['c','e']],['b',null,['d','f']],['c','d',['g']],['e','f',['h']]
  ]);
  const graph = api.makeKinshipGraph(tree.links);
  const view = api.compareKinship(id('g'),id('h'),graph,'F','nearest',() => 'Alex');
  assert.equal(view.labels[0].description,view.labels[1].description);
  assert.equal(view.labels.length,2);
  assert.deepEqual(new Set(view.labels.flatMap(r => [...r.ancestors])),new Set([id('a'),id('b')]));
});

test('in-law wording through different spouses does not change the count', () => {
  const {compare} = fixture({parent:M,son:M,daughter:F,partner:F},[
    ['parent',null,['son','daughter']],['son','partner',[],wedding],['partner','daughter',[],wedding]
  ]);
  for (const language of ['en','ca','es','ru','el']) inLanguage(language, () => {
    const {labels} = compare('partner','parent');
    assert.equal(labels.length,1);
    if (language === 'ru') assert.equal(labels[0].term,'свёкор / тесть');
  });
});

test('equally short in-law paths keep both half-sisters and their own parents in either order', () => {
  const families = [
    ['father','mother1',['one','other']], ['father','mother2',['two']],
    ['partner','one',['child']], ['partner','two',[]]
  ];
  for (const records of [families,[...families].reverse()]) {
    const {compare,tree,id} = fixture({
      father:M,mother1:F,mother2:F,one:F,two:F,partner:M,other:U,child:U
    },records);
    const {families:groups} = api.diagramFamilies(tree);
    for (const [a,b,term] of [['partner','father','father-in-law'],['father','partner','son-in-law']]) {
      const all = compare(a,b,'all-paths');
      assert.equal(all.description,term);
      assert.equal(all.common.size,0);
      assert.deepEqual(new Set(all.people),new Set(['father','partner','one','two'].map(id)));
      assert.equal(all.edges.length,4);
      for (const daughter of ['one','two']) {
        assert.ok(all.edges.some(([p,c,n]) => !n && [p,c].includes(id(daughter)) && [p,c].includes(id('partner'))));
      }
      const nearest = compare(a,b,'nearest');
      assert.equal(nearest.edges.length,2);
      for (const base of [all,nearest]) {
        const shown = api.withDocumentedPartners(base,groups);
        assert.equal(shown.people.size,6);
        assert.equal(shown.edges.length,8);
        for (const [daughter,mother] of [['one','mother1'],['two','mother2']]) {
          const parents = shown.edges.filter(([,c,n]) => n === 1 && c === id(daughter)).map(([p]) => p);
          assert.deepEqual(new Set(parents),new Set([id('father'),id(mother)]));
        }
      }
    }
  }
});

test('connecting newly visible partners respects single adopters and a selected ancestor', () => {
  const {compare,tree,id} = fixture({
    parent:M,adopter:F,son:M,partner:F+'\n1 ADOP\n2 FAMC @F0@\n3 ADOP WIFE'
  },[['parent','adopter',[['partner','2 PEDI ADOPTED']]],['parent',null,['son']],['son','partner',[]]]);
  const {families} = api.diagramFamilies(tree);
  const parents = scope => {
    const base = compare('son','parent',scope);
    const shown = api.withDocumentedPartners(base,families);
    assert.equal(shown.people.size,4);
    return Array.from(shown.edges.filter(([,c,n]) => n && c === id('partner')),([p]) => p);
  };
  assert.deepEqual(parents('all-paths'),[id('adopter')]);
  assert.deepEqual(parents('via-'+id('parent')),[]);
});

test('shortest family paths share their common segments and omit longer detours', () => {
  // Each generation doubles the route count. The drawing only needs the links.
  const links = [['start','p0',0]];
  for (let i = 0; i < 30; i++) {
    for (const child of ['a'+i,'b'+i]) {
      links.push(['p'+i,child,1],[child,'p'+(i+1),1]);
    }
  }
  const graph = api.makeKinshipGraph([...links,['start','extra',0],['extra','p0',0]]);
  const edges = [];
  const couples = api.shortestFamilyPaths('start','p30',graph,true,(...edge) => edges.push(edge));
  assert.equal(edges.length,links.length);
  assert.deepEqual(new Set(edges.map(String)),new Set(links.map(String)));
  assert.deepEqual(Array.from(couples,String),['start,p0']);
});

test('condensed comparisons keep distinct intermediate relatives in each language', () => {
  const {graph,id,compare,tree} = fixture({
    root:M,older:F,other:M,uncle:M,aunt:F,cousin1:M,cousin2:F,parent:M,otherParent:F,a:F,b:M
  },[
    ['root',null,['older','other']],[null,'older',['uncle','aunt']],
    ['uncle',null,['cousin1']],[null,'aunt',['cousin2']],
    ['cousin1','cousin2',['parent']],['parent',null,['a']],
    ['other',null,['otherParent']],[null,'otherParent',['b']]
  ]);
  const name = key => tree.people.find(person=>person.id===key).name;
  for (const lang of ['en','es','ca','el','ru']) inLanguage(lang, () => {
    for (const [a,b,sex] of [['a','b','M'],['b','a','F']]) {
      const full = api.kinshipLabels(id(a),id(b),graph,sex,name);
      const result = compare(a,b,'all-paths');
      assert.deepEqual(result.labels.map(r=>r.description),api.distinctKinshipLabels(full).map(r=>r.description));
      assert.equal(result.labels.length,1);
      assert.equal(result.labels[0].term.split(' / ').length,['ca','es','el'].includes(lang) ? 2 : 1);
      assert.equal(result.edges.length,11);
    }
  });
});

test('earlier generations follow only the selected meeting points and deduplicate rejoining lines', () => {
  const id = name => 'person-'+name;
  const graph = api.makeKinshipGraph([
    ['top','left',1],['top','right',1],['left','a',1],['right','a',1],['top','a',2],
    ['older','b',2],['a','one',1],['b','one',1],['a','two',1],['b','two',1],
    ['unrelated','one',1],['a','sibling',1]
  ].map(([parent,child,n]) => [id(parent),id(child),n]).concat([['siblings-0',id('top'),1]]));
  const compare = (scope,extend) => api.compareKinship(id('one'),id('two'),graph,'U',scope,id => id,extend);
  const via = 'via-'+id('a');
  for (const scope of ['all-paths','nearest',via]) {
    const base = compare(scope,false), extended = compare(scope,true);
    assert.ok(base.canExtendAncestors && !base.extendedAncestors);
    assert.ok(extended.extendedAncestors);
    assert.deepEqual([...base.common],[...extended.common]);
    assert.deepEqual([...base.ancestors],[...extended.ancestors]);
    assert.deepEqual(base.pathCounts,extended.pathCounts);
    assert.equal(base.description,extended.description);
    const earlier = scope === via ? ['left','right','top'] : ['left','right','older','top'];
    assert.deepEqual(new Set(extended.people),new Set([...base.people,...earlier.map(id)]));
    assert.equal(extended.edges.length,base.edges.length+(scope === via ? 4 : 5));
    assert.ok(!extended.edges.some(([a,b]) => a === id('top') && b === id('a')));
  }
  assert.ok(!compare('shared-direct',true).canExtendAncestors);
  assert.ok(!api.compareKinship(id('one'),id('absent'),graph,'U','all-paths',undefined,true).canExtendAncestors);
});

test('a focused comparison counts separate trails even when they have the same label', () => {
  const {compare,id} = fixture({a:M,b:F,c:M,d:F,e:M,f:M,g:F,h:M,i:F,j:M},[
    ['a','b',['c','d','e']],['c',null,['f']], [null,'d',['g']], ['f','g',['h']],
    ['h',null,['i']], ['e',null,['j']]
  ]);
  const view = compare('i','j','via-'+id('a'));
  assert.deepEqual([...view.pathCounts],[2,1]);
  assert.equal(view.labels.length,1);
  assert.equal(view.relationships.length,2);
  assert.equal(view.edges.length,9);
  assert.deepEqual(new Set(view.people),new Set(['a','c','d','e','f','g','h','i','j'].map(id)));
  assert.deepEqual([...compare('j','i','via-'+id('b')).pathCounts],[1,2]);
  assert.deepEqual([...compare('i','a','via-'+id('a')).pathCounts],[2,1]);
});

test('a shared junction cannot splice two valid paths into a third that meets too early', () => {
  const links = [['T','P'],['T','Q'],['T','R'],['P','M'],['Q','M'],['M','U'],['R','U'],
    ['U','A'],['M','A'],['U','B'],['P','B']];
  const graph = api.makeKinshipGraph(links.map(([parent,child]) => [parent,child,1]));
  const view = api.compareKinship('A','B',graph,'M','via-T');
  // A-U-M-P-T is visible link by link, but every route from B meets it at
  // U or P first. A-U-M-Q-T and A-M-P-T can both meet B at T.
  assert.equal(view.edges.length,links.length);
  assert.equal(view.relationships.length,5);
  assert.deepEqual([...view.pathCounts],[4,2]);
  assert.deepEqual([...api.compareKinship('B','A',graph,'M','via-T').pathCounts],[2,4]);
});

test('a comparison draws and counts millions of repeated paths without expanding each trail', () => {
  const links = [['root','other',1]];
  let parents = ['root'];
  for (let i = 0; i < 24; ++i) {
    const children = ['a'+i,'b'+i];
    for (const parent of parents) for (const child of children) links.push([parent,child,1]);
    parents = children;
  }
  for (const parent of parents) links.push([parent,'end',1]);
  const graph = api.makeKinshipGraph(links);
  const all = api.compareKinship('end','other',graph,'M','all-paths');
  const focused = api.compareKinship('end','other',graph,'M','via-root');
  assert.deepEqual([...focused.pathCounts],[2**24,1]);
  assert.equal(all.edges.length,links.length);
  assert.deepEqual(focused.edges,all.edges);
  assert.equal(focused.labels.length,1);
});

test('half cousins with removals and remote ancestors keep their direction', () => {
  const {pair} = fixture({a:M,b:F,c:F,d:M,e:F,f:U,g:M,h:U,i:F},[
    ['a','b',['d']],['a','c',['e']],['d',null,['f']],[null,'e',['g']],['g',null,['h']],['h',null,['i']]
  ]);
  pair('f','i','paternal half first cousin twice removed','paternal half first cousin twice removed');
  pair('i','c','paternal great-great-grandmother','great-great-granddaughter');
  pair('d','e','paternal half-sister','paternal half-brother');
  pair('g','d','maternal half-uncle','half-nephew');
});

test('English switches at three greats in both directions, including comparisons and search', () => {
  const {pair,terms,compare} = fixture({a:M,b:F,c:M,d:M,e:M,f:M,g:F,h:M,x:F,y:M,j:M}, [
    ['a','b',['c','x','y']], ['c',null,['d']], ['d',null,['e']], ['e',null,['f']],
    ['f',null,['g']], [null,'g',['h']], ['j','g',[],wedding]
  ]);
  pair('f','a','paternal great-great-grandfather','great-great-grandson');
  pair('g','a','paternal 3rd great-grandfather','3rd great-granddaughter');
  pair('h','b','maternal 4th great-grandmother','4th great-grandson');
  pair('f','x','paternal great-great-aunt','great-great-nephew');
  pair('g','x','paternal 3rd great-aunt','3rd great-niece');
  pair('h','y','maternal 4th great-uncle','4th great-nephew');
  pair('j','a','3rd great-grandfather-in-law','3rd great-grandson-in-law');
  pair('j','x','3rd great-aunt by marriage','3rd great-nephew by marriage');
  assert.match(compare('g','a','all-paths').description,/3rd great-grandfather \(5 up, 0 down\)/);
  assert.ok(api.treeSearchMatches({fields:[]},'3rd great-aunt',() => terms('g','x')));
});

test('English counts greats within neutral and qualified terms and preserves cousin ordinals', () => {
  const term = api.kinshipTerm;
  assert.equal(term({up:5,down:0},'U'),'3rd great-grandparent');
  assert.equal(term({up:0,down:5},'U'),'3rd great-grandchild');
  assert.equal(term({up:5,down:1},'U'),'great-great-grandparent’s sibling');
  assert.equal(term({up:6,down:1},'U'),'3rd great-grandparent’s sibling');
  assert.equal(term({up:1,down:6},'U'),'sibling’s 3rd great-grandchild');
  assert.equal(term({up:5,down:1,half:true},'F'),'half 3rd great-aunt');
  assert.equal(term({up:5,down:0,kind:'step'},'M'),'3rd great-stepgrandfather');
  assert.equal(term({up:0,down:6,kind:'adoptive'},'F'),'adopted 4th great-granddaughter');
  assert.equal(term({up:6,down:0,kind:'foster'},'U'),'foster 4th great-grandparent');
  for (const ordinal of ['10th','11th','12th','13th','21st','22nd','23rd','111th']) {
    const up = parseInt(ordinal,10) + 2;
    assert.equal(term({up,down:0},'F'),ordinal + ' great-grandmother');
  }
  for (const [degree,word] of [[3,'third'],[10,'tenth'],[11,'11th'],[23,'23rd']]) {
    assert.equal(term({up:degree+1,down:degree+1,degree},'U'),word + ' cousin');
  }
});

test('marriage extends through generations, cousins, siblings and former unions', () => {
  const people = {a:M,b:F,c:F,d:M,e:F,f:M,g:F,h:U,i:F,j:M};
  const families = [['a','b',['c','d']],['f','c',['g'],wedding],['d',null,['h']],['j','g',[],wedding],
    ['d','e',[],divorced]];
  const {pair,terms} = fixture(people,families);
  pair('j','a','grandfather-in-law','grandson-in-law');
  pair('j','b','grandmother-in-law','grandson-in-law');
  pair('j','h','first cousin by marriage','first cousin by marriage');
  pair('h','f','uncle by marriage','sibling’s child by marriage');
  pair('c','e','former sister-in-law','former sister-in-law');
  pair('g','e','former aunt by marriage','former niece by marriage');
  assert.deepEqual(terms('j','c'),['mother-in-law']);
});

test('the closest in-law term comes first across different partner records', () => {
  const {terms} = fixture({a:M,b:F,c:M,d:F,e:M}, [
    ['a',null,['b','c']], ['c',null,['d']], ['e','d',[],divorced], ['e','b',[],wedding]
  ]);
  assert.deepEqual(terms('e','a'),['father-in-law','former grandfather-in-law']);
  assert.deepEqual(terms('a','e'),['son-in-law','former grandson-in-law']);
});

test('stepfamilies use dated remarriages and keep step ancestry out of DNA', () => {
  const people = {a:M,b:F,c:M,d:F,e:M+'\n1 BIRT\n2 DATE 3 MAY 1990',f:F+'\n1 BIRT\n2 DATE 1991',
    g:F,h:M,i:U,j:U};
  const families = [['a','b',['e']],['c','d',['f']],['a','d',[],'1 MARR\n2 DATE 7 JUN 1995'],
    ['h','g',['d']],['i',null,['g']],['e','j',[],wedding]];
  const {pair,graph,id,compare} = fixture(people,families);
  pair('e','d','stepmother','stepson');
  pair('e','f','stepsister','stepbrother');
  pair('e','g','stepgrandmother','stepgrandson');
  pair('e','i','great-stepgrandparent','great-stepgrandson');
  pair('j','d','stepmother-in-law','stepchild-in-law');
  assert.ok(compare('e','d').people.has(id('a')));
  assert.equal(graph.expected(id('e'),id('d')),0);
  assert.ok(!api.kinshipHighlights(id('e'),graph).has(id('f')));
  for (const date of ['1990','ABT 1998','1 MAY 1990']) {
    const early = fixture(people,[families[0],['a','d',[],'1 MARR\n2 DATE '+date]]);
    assert.deepEqual(early.terms('e','d'),[]);
  }
});

test('adoptive and foster links are named in either direction without birth ancestry', () => {
  for (const [p, parent, child] of [['ADOPTED','adoptive','adopted'],['FOSTER','foster','foster']]) {
    const {pair,compare,graph,id} = fixture({a:M,b:F,c:F,d:U,e:F},[
      ['a','b',[['c','2 PEDI '+p],'d']],[null,'e',['a']]
    ]);
    pair('c','a',parent+' father',child+' daughter');
    pair('c','b',parent+' mother',child+' daughter');
    pair('c','d',parent+' sibling',parent+' sister');
    pair('c','e',parent+' grandmother',child+' granddaughter');
    const all = compare('c','a','all-paths');
    assert.equal(all.common.size,0);
    assert.equal(all.edges.length,1);
    assert.ok(!api.kinshipHighlights(id('c'),graph).has(id('e')));
    assert.equal(graph.expected(id('a'),id('c')),0);
  }
});

test('an adoption event identifying one adult and a disputed placement do not label the other parent', () => {
  const {pair,terms,graph,id} = fixture({a:M,b:F,c:U+'\n1 ADOP\n2 FAMC @F0@\n3 ADOP WIFE',d:M},[
    ['a','b',[['c','2 PEDI ADOPTED'],['d','2 PEDI FOSTER\n2 STAT CHALLENGED']]]
  ]);
  pair('c','b','adoptive mother','adopted child');
  assert.deepEqual(terms('c','a'),[]);
  assert.deepEqual(terms('d','a'),[]);
  assert.ok(!graph.birthParents.get(id('c'))?.length);
});

test('an event-only adoption preserves a separate shared ancestry path', () => {
  const {compare,terms,graph,id} = fixture({
    aunt:F, mother:F, grandparent:U, child:M+'\n1 ADOP\n2 FAMC @F0@\n3 ADOP WIFE'
  },[[null,'aunt',[]],['grandparent',null,['aunt','mother']],[null,'mother',['child']]]);
  assert.deepEqual(terms('child','aunt'),['adoptive mother','maternal aunt']);
  assert.deepEqual(terms('aunt','child'),['adopted son','nephew']);
  const all = compare('child','aunt','all-paths');
  assert.equal(all.common.size,1);
  assert.ok(all.common.has(id('grandparent')));
  assert.equal(all.edges.length,4);
  assert.ok(all.edges.some(([a,b]) => a === id('aunt') && b === id('child')));
  const via = compare('child','aunt','via-' + id('grandparent'));
  assert.equal(via.edges.length,3);
  assert.deepEqual([...via.labels].map(l => l.term),['maternal aunt']);
  assert.equal(graph.expected(id('child'),id('aunt')),0.125);
});

test('successive adoptions retain each family, event and biological lineage', () => {
  const adopted = '2 PEDI ADOPTED';
  const {tree,id,graph,pair,compare} = fixture({
    child:F+'\n1 ADOP\n2 DATE 1992\n2 PLAC A\n2 FAMC @F1@\n1 ADOP\n2 DATE 1997\n2 PLAC B\n2 FAMC @F2@',
    birth:M,first:F,second:M,grandma:F,older:M,sibling:M
  },[
    ['birth',null,[['child','2 PEDI BIRTH']]], [null,'first',[]], ['second',null,['sibling']],
    [null,'grandma',[['first',adopted]]], ['older',null,['grandma']]
  ]);
  pair('child','first','adoptive mother','adopted daughter');
  pair('child','second','adoptive father','adopted daughter');
  pair('child','grandma','adoptive grandmother','adopted granddaughter');
  pair('child','older','adoptive great-grandfather','adopted great-granddaughter');
  pair('child','sibling','adoptive brother','adoptive sister');
  const path = compare('child','older','all-paths');
  assert.equal(path.edges.length,3);
  assert.equal(path.common.size,0);
  assert.equal(path.ancestors.size,0);
  const highlights = api.kinshipHighlights(id('child'),graph);
  assert.deepEqual([...highlights.keys()],[id('birth')]);
  assert.equal(highlights.get(id('birth')).expected,0.5);
  assert.deepEqual(tree.people[0].facts,['Adoption 1992, A – first','Adoption 1997, B – second']);
  const {families} = api.diagramFamilies(tree);
  const direct = api.branchKinshipScope(id('child'),graph,families,{mode:'direct'});
  const links = direct.edges.filter(([,c]) => c === id('child'));
  assert.deepEqual(Array.from(links,([p]) => p).sort(),['birth','first','second'].map(id).sort());
  assert.ok(direct.people.has(id('older')));
  assert.ok(api.directKinshipScopes(id('child'),graph,families)[0].people.has(id('older')));
  const lineage = api.lineageDiagram(tree,graph);
  assert.deepEqual([...lineage.parentGroups.get(id('child'))].flat(),[id('birth')]);
  assert.equal(api.compareKinship(id('child'),id('older'),lineage.graph,'U','all-paths').edges.length,0);
});

test('filtering in-laws keeps a partner with a shared ancestor and honours the partner switch', () => {
  const {tree,id,graph} = fixture({
    elder:M, parent:M, aunt:F, focus:M, cousin:F, partner:F, inLaw:M, first:U, second:U
  },[
    ['elder',null,['parent','aunt']], ['parent',null,['focus']], [null,'aunt',['cousin']],
    ['inLaw',null,['partner']], ['focus','cousin',['first']], ['focus','partner',['second']]
  ]);
  const {families} = api.diagramFamilies(tree);
  const scopes = api.directKinshipScopes(id('focus'),graph,families,true);
  const direct = api.branchKinshipScope(id('focus'),graph,families,{mode:'direct',excludeInLaws:true});
  assert.ok(api.directKinshipScopes(id('focus'),graph,families)[2].people.has(id('inLaw')));
  for (const selection of [direct,...scopes]) {
    assert.ok(selection.people.has(id('cousin')));
    assert.ok(selection.people.has(id('second')));
    assert.ok(!selection.people.has(id('partner')));
    assert.ok(!selection.people.has(id('inLaw')));
    const shown = api.withDocumentedPartners(selection,families);
    assert.ok(shown.people.has(id('partner')));
    assert.ok(!shown.people.has(id('inLaw')));
  }
});

test('a single adopter stays separate from the partner in every branch and the names-only tree', () => {
  const dead = '\n1 DEAT Y';
  for (const filtered of [false,true]) {
    const {tree,id,graph} = fixture({a:M+dead,b:F+dead,c:U+dead+'\n1 ADOP\n2 DATE 1981\n2 PLAC Hidden\n2 FAMC @F0@\n3 ADOP WIFE',
      sibling:F+dead},[['a','b',['sibling']]],filtered);
    const {families} = api.diagramFamilies(tree);
    for (const mode of ['branch','direct','blood-branch']) {
      const branch = api.withDocumentedPartners(api.branchKinshipScope(id('c'),graph,families,{mode}),families);
      assert.ok(branch.people.has(id('a')));
      assert.deepEqual(Array.from(branch.edges.filter(([,child,n]) => child === id('c') && n),([parent]) => parent),[id('b')]);
    }
    assert.equal(graph.expected(id('c'),id('b')),0);
    assert.equal(graph.expected(id('c'),id('a')),0);
    if (filtered) {
      const path = api.compareKinship(id('c'),id('b'),graph,'U','all-paths');
      assert.equal(path.description,'Family connection');
      assert.equal(path.edges.length,1);
      assert.equal(path.labels.length,0);
      assert.equal(tree.relations,null);
      assert.doesNotMatch(JSON.stringify(tree),/adopt|Hidden|1981|conflict/i);
    }
  }
});

test('a shared adult with conflicting explicit pedigrees is flagged independently of merge order', () => {
  function source(pedigree, sameFamily) {
    return ['0 HEAD','1 GEDC','2 VERS 7.0','0 @p@ INDI','1 UID adult','1 NAME Pat','1 DEAT Y','1 FAMS @f@',
      '0 @c@ INDI','1 UID child','1 NAME Kit','1 DEAT Y','1 FAMC @f@',pedigree && '2 PEDI '+pedigree,
      '0 @f@ FAM',sameFamily && '1 UID family','1 HUSB @p@','1 CHIL @c@','0 TRLR'].filter(Boolean).join('\n');
  }
  for (const sameFamily of [true,false]) for (const other of ['BIRTH',null,'ADOPTED']) {
    const a = source('ADOPTED',sameFamily), b = source(other,sameFamily);
    for (const input of [[a,b],[b,a]]) {
      const tree = readGedcom(input,{strict:true});
      const [p,c] = tree.people;
      const graph = api.treeKinshipGraph(tree);
      assert.equal(c.father,undefined);
      assert.equal(graph.expected(p.id,c.id),0);
      assert.deepEqual([...graph.conflicts],other === 'BIRTH' ? [[p.id,c.id]] : []);
      const comparison = api.compareKinship(c.id,p.id,graph,'U','all-paths');
      assert.equal(comparison.labels[0].term,other === 'BIRTH' ? 'Conflicting parentage' : 'adoptive parent');
      assert.equal(comparison.edges.length,1);
      assert.equal(c.facts.includes('Conflicting parentage – Pat'),other === 'BIRTH');
      const limited = readGedcom(input,{filtered:true});
      assert.doesNotMatch(JSON.stringify(limited),/conflict|adopt|pedigree/i);
      assert.equal(limited.people[1].father,undefined);
    }
  }
});

test('an explicit disagreement affects only the parent named in the adoption event', () => {
  const {tree,id,pair,graph,compare} = fixture({
    a:M,b:F,c:F+'\n1 BIRT\n2 FAMC @F0@\n1 ADOP\n2 FAMC @F1@\n3 ADOP HUSB',d:F
  },[['a','b',[]],['a','d',[]]]);
  assert.deepEqual(graph.conflicts,[[id('a'),id('c')]]);
  assert.equal(graph.expected(id('a'),id('c')),0);
  assert.equal(graph.expected(id('b'),id('c')),0.5);
  pair('c','b','mother','daughter');
  assert.equal(compare('c','a').description,'Conflicting parentage');
  assert.ok(!graph.familyParents.get(id('c')).has(id('d')));
  const bio = api.lineageDiagram(tree,graph);
  const direct = api.branchKinshipScope(id('c'),bio.graph,bio.families,{mode:'direct'});
  assert.deepEqual([...direct.people].sort(),[id('b'),id('c')].sort());
});

test('adoptive association evidence also prevents a default biological claim', () => {
  const {pair,id,graph,tree} = fixture({a:M,b:F,c:F+'\n1 ASSO @a@\n2 RELA Adoptive father'},[['a','b',['c']]]);
  pair('c','a','adoptive father','adopted daughter');
  pair('c','b','mother','daughter');
  assert.equal(graph.expected(id('a'),id('c')),0);
  assert.equal(graph.expected(id('b'),id('c')),0.5);
  const {families} = api.diagramFamilies(tree);
  const branch = api.withDocumentedPartners(api.branchKinshipScope(id('c'),graph,families),families);
  const parents = Array.from(branch.edges.filter(([,c]) => c === id('c')),([p]) => p);
  assert.deepEqual(parents.sort(),[id('a'),id('b')].sort());
  const lineage = api.lineageDiagram(tree,graph);
  assert.deepEqual([...lineage.parentGroups.get(id('c'))].flat(),[id('b')]);
});

test('a shared birth parent takes precedence over a step-sibling path', () => {
  const {pair} = fixture({a:M,b:F,c:F,d:M+'\n1 BIRT\n2 DATE 1975',e:F},[
    ['a','b',['d']],['a','c',['e'],wedding]
  ]);
  pair('d','c','stepmother','stepson');
  pair('d','e','paternal half-sister','paternal half-brother');
});

test('a documented triplet can also have a sibling path, without duplicating the association', () => {
  const {terms,compare} = fixture({a:M+'\n1 ASSO @b@\n2 RELA triplet',b:F+'\n1 BIRT\n2 ASSO @a@\n3 ROLE MULTIPLE\n4 PHRASE Triplet',
    p:U},[['p',null,['a','b']]]);
  assert.deepEqual(terms('a','b'),['sister','triplet sister']);
  assert.deepEqual(terms('b','a'),['brother','triplet brother']);
  assert.match(compare('a','b','all-paths').description,/triplet sister/);
});

test('explicit association roles include event-level links, reverse roles and legacy descriptions', () => {
  const {pair,graph,id,tree} = fixture({
    a:M+'\n1 BAPM\n2 ASSO @b@\n3 ROLE GODP\n1 ASSO @c@\n2 RELA Guardian\n1 ASSO @d@\n2 ROLE MULTIPLE\n3 PHRASE Twin',
    b:F,c:U,d:F,e:U+'\n1 ASSO @d@\n2 ROLE MULTIPLE',f:U+'\n1 ASSO @a@\n2 RELA Step-father'
  });
  pair('a','b','godmother','godson');
  pair('a','c','guardian','ward');
  pair('a','d','twin sister','twin brother');
  pair('e','d','multiple-birth sibling','multiple-birth sibling');
  pair('a','f','stepchild','stepfather');
  assert.ok(tree.people[0].facts.includes('Godparent – b'));
  assert.equal(graph.expected(id('a'),id('d')),0);
});

test('unnamed connections follow the shortest family path without assigning a kinship term', () => {
  const {compare,id} = fixture({a:F,b:M,c:F,d:M,e:M}, [
    ['d','a',[]],['d',null,['e']],['e','c',[]],['b','a',[]],['b','c',[]]
  ]);
  for (const scope of ['all-paths','nearest']) {
    const result = compare('a','c',scope);
    assert.equal(result.edges.length,2);
    assert.equal(result.labels.length,0);
    assert.equal(result.common.size,0);
    assert.ok(result.people.has(id('b')));
    assert.equal(result.description,'Indirect family connection. No recorded common ancestor');
  }
});

test('identical birthdays alone do not imply twins, and unrelated people stay unconnected', () => {
  const {pair,compare} = fixture({a:M+'\n1 BIRT\n2 DATE 1985',b:F+'\n1 BIRT\n2 DATE 1985',p:U,c:U},
    [['p',null,['a','b']]]);
  pair('a','b','sister','brother');
  assert.equal(compare('a','c').description,'No recorded connection');
});

test('filtered imports omit private relationship evidence and association labels', () => {
  const {tree,pair,terms} = fixture({a:M+'\n1 DEAT Y\n1 ASSO @c@\n2 RELA Guardian',
    b:F+'\n1 DEAT Y',c:U+'\n1 DEAT Y'},[['a','b',[['c','2 PEDI ADOPTED']],divorced]],true);
  assert.equal(tree.relations,null);
  assert.doesNotMatch(JSON.stringify(tree),/Guardian|ADOPTED|DIV|1980|former/);
  pair('a','b','partner','partner');
  assert.deepEqual(terms('c','a'),[]);
});

test('relationship keyword matches track the selected reference without changing the search index', () => {
  const person = {id:'a',fields:[api.treeSearchField('Sky')]};
  assert.ok(api.treeSearchMatches(person,'cousin',() => ['double first cousin']));
  assert.ok(api.treeSearchMatches(person,'sky',() => []));
  assert.ok(!api.treeSearchMatches(person,'cousin',() => []));
});

function inLanguage(language, check) {
  vm.runInContext("viewerLanguage = " + JSON.stringify(language), api);
  try { check(); } finally { vm.runInContext("viewerLanguage = 'en'", api); }
}

test('Russian cousin names track degree, direction, side and sex on the same imported tree', () => {
  const {terms, pair, compare, graph, id} = fixture({a:M,b:F,c:M,d:F,e:M,f:F,g:M,h:F,i:M,j:F}, [
    ['a','b',['c','d']], ['c',null,['e']], [null,'d',['f']], ['e',null,['g']], [null,'f',['h']],
    ['g',null,['i']], [null,'h',['j']]
  ]);
  const before = compare('e','h','all-paths');
  assert.deepEqual(terms('e','h'),['paternal first cousin once removed']);
  inLanguage('ru', () => {
    pair('e','f','двоюродная сестра по отцовской линии','двоюродный брат по материнской линии');
    pair('e','h','двоюродная племянница по отцовской линии','двоюродный дядя по материнской линии');
    pair('f','g','двоюродный племянник по материнской линии','двоюродная тётя по отцовской линии');
    pair('g','h','троюродная сестра по отцовской линии','троюродный брат по материнской линии');
    pair('i','j','четвероюродная сестра по отцовской линии','четвероюродный брат по материнской линии');
    pair('i','b','прапрабабушка по отцовской линии','праправнук');
    pair('d','g','внучатый племянник','двоюродная бабушка по отцовской линии');
    pair('e','j','троюродная внучка по отцовской линии','троюродный дедушка по материнской линии');
    assert.equal(api.kinshipTerm({up:5,down:5},'M'),'пятиюродный брат');
    const after = compare('e','h','all-paths');
    assert.match(after.description,/\(2 вверх, 3 вниз\) через a и b/);
    assert.deepEqual(after.edges,before.edges);
    assert.equal(graph.expected(id('e'),id('h')),1/16);
    assert.ok(api.treeSearchMatches({fields:[]},'двоюродная сестра',() => terms('e','f')));
  });
  assert.equal(compare('e','h','all-paths').description,before.description);
});

test('Russian in-laws depend on the intermediary, including the direction of marriage', () => {
  const {pair,terms} = fixture({a:M,b:F,c:M,d:F,e:M,f:F,g:M,h:F,i:M,j:F,k:M,l:F}, [
    ['a','b',['e','f','g']], ['c','d',['h','i','j']], ['e','h',[],wedding],
    ['k','j',[],wedding], ['g','l',[],wedding]
  ]);
  inLanguage('ru', () => {
    pair('e','h','жена','муж');
    pair('h','a','свёкор','невестка');
    pair('h','b','свекровь','невестка');
    pair('e','c','тесть','зять');
    pair('e','d','тёща','зять');
    pair('e','i','шурин','зять');
    pair('e','j','свояченица','зять');
    pair('h','g','деверь','невестка');
    pair('h','f','золовка','невестка');
    pair('a','d','сватья','сват');
    pair('e','k','свояк','свояк');
    pair('h','l','сношенница','сношенница');
    assert.deepEqual(terms('e','l'),['невестка']);
    fixture({p:M,m:F,c:M,s:F},[['p','m',['c']],['c','s',[],divorced]])
      .pair('s','p','бывший свёкор','бывшая невестка');
    fixture({a:M,b:F,c:M,d:F,e:M,f:F,g:M},[
      ['a','b',['c','d']], ['c',null,['e']], [null,'d',['f']], ['g','f',[],wedding]
    ]).pair('g','e','двоюродный брат жены','муж двоюродной сестры');
  });
});

test('Russian terms distinguish half siblings, stepfamilies, placement and neutral wording', () => {
  inLanguage('ru', () => {
    const {pair} = fixture({a:M,b:F,c:M,d:F,e:M,f:F,g:M},[
      ['a','b',['e']], ['a','d',['f']], ['c','b',['g']]
    ]);
    pair('e','f','единокровная сестра','единокровный брат');
    pair('e','g','единоутробный брат','единоутробный брат');
    const step = fixture({a:M,b:F,c:M,d:F,e:M+'\n1 BIRT\n2 DATE 1971',f:F+'\n1 BIRT\n2 DATE 1975'},[
      ['a','b',['e']],['c','d',['f']],['a','d',[],wedding]
    ]);
    step.pair('e','d','мачеха','пасынок');
    step.pair('f','a','отчим','падчерица');
    step.pair('e','f','сводная сестра','сводный брат');
    const family = fixture({a:M,b:F,c:F,d:M},[['a','b',[['c','2 PEDI ADOPTED'],['d','2 PEDI FOSTER']]]]);
    family.pair('c','a','усыновитель','удочерённая дочь');
    family.pair('d','b','приёмная мать','приёмный сын');
    const neutral = fixture({a:U,b:U,c:U},[['a',null,['b','c']]]);
    neutral.pair('b','a','родитель','ребёнок');
    neutral.pair('b','c','брат или сестра','брат или сестра');
    assert.equal(api.kinshipTerm({up:2,down:2,double:true},'F'),'двойная двоюродная сестра');
    assert.equal(api.kinshipTerm({up:2,down:2},'U'),'двоюродный брат или двоюродная сестра');
  });
});

test('Russian partner and association labels use recorded roles without changing the graph', () => {
  inLanguage('ru', () => {
    fixture({a:M,b:F},[['a','b',[],'1 ENGA Y']]).pair('a','b','невеста','жених');
    fixture({a:M+'\n1 DEAT\n2 DATE 2001',b:F+'\n1 DEAT\n2 DATE 2004'},[['a','b',[],wedding]])
      .pair('a','b','вдова','покойный муж');
    const {pair, compare} = fixture({a:M+'\n1 ASSO @b@\n2 ROLE GODP\n1 ASSO @c@\n2 RELA guardian\n1 ASSO @d@\n2 RELA twin',
      b:F, c:U, d:F});
    pair('a','b','крёстная мать','крестник');
    pair('a','c','опекун','подопечный');
    pair('a','d','сестра-близнец','брат-близнец');
    assert.equal(compare('b','d').description,'Связь не указана');
    assert.equal(compare('b','d','all-paths').description,'Связь не указана');
  });
});

test('Spanish and Catalan follow the same ancestry paths in both directions', () => {
  const {terms,pair,compare,graph,id} = fixture({a:M,b:F,c:M,d:F,e:M,f:F,g:M,h:F,i:M,j:F}, [
    ['a','b',['c','d']], ['c',null,['e']], [null,'d',['f']], ['e',null,['g']], [null,'f',['h']],
    ['g',null,['i']], [null,'h',['j']]
  ]);
  const before = compare('e','h','all-paths');
  inLanguage('es', () => {
    pair('i','b','tatarabuela paterna','tataranieto');
    pair('d','g','sobrino nieto','tía abuela paterna');
    pair('e','f','prima hermana por parte de padre','primo hermano por parte de madre');
    pair('e','h','sobrina segunda por parte de padre','tío segundo por parte de madre');
    pair('g','h','prima segunda por parte de padre','primo segundo por parte de madre');
    pair('e','j','nieta de la prima hermana por parte de padre','primo hermano de la abuela por parte de madre');
    assert.equal(api.kinshipTerm({up:0,down:5},'F'),'chozna');
    assert.equal(api.kinshipTerm({up:6,down:0},'U'),'ascendiente de 6.ª generación');
    const after = compare('e','h','all-paths');
    assert.match(after.description,/\(2 hacia arriba, 3 hacia abajo\) a través de a y b/);
    assert.deepEqual(after.edges,before.edges);
    assert.ok(api.treeSearchMatches({fields:[]},'tia abuela',() => terms('g','d')));
  });
  inLanguage('ca', () => {
    pair('i','b','rebesàvia paterna','rebesnet');
    pair('d','g','besnebot','bestia paterna');
    pair('e','f','cosina germana per part de pare','cosí germà per part de mare');
    pair('e','h','neboda valenciana per part de pare','oncle valencià per part de mare');
    pair('g','h','cosina segona per part de pare','cosí segon per part de mare');
    pair('e','j','neta de la cosina germana per part de pare','cosí germà de l’àvia per part de mare');
    assert.equal(api.kinshipTerm({up:0,down:6},'U'),'descendent de 6a generació');
    const after = compare('e','h','all-paths');
    assert.match(after.description,/\(2 amunt, 3 avall\) a través d’a i b/);
    assert.deepEqual(after.edges,before.edges);
    assert.ok(api.treeSearchMatches({fields:[]},'cosi germa',() => terms('f','e')));
  });
  assert.equal(graph.expected(id('e'),id('h')),1/16);
  assert.equal(compare('e','h','all-paths').description,before.description);
});

test('Spanish and Catalan distinguish half, step, adoptive and foster relationships', () => {
  const half = fixture({a:M,b:F,c:M,d:F,e:M,f:F,g:M},[
    ['a','b',['e']], ['a','d',['f']], ['c','b',['g']]
  ]);
  const step = fixture({a:M,b:F,c:M,d:F,e:M+'\n1 BIRT\n2 DATE 1971',f:F+'\n1 BIRT\n2 DATE 1975'},[
    ['a','b',['e']],['c','d',['f']],['a','d',[],wedding]
  ]);
  const family = fixture({a:M,b:F,c:F,d:M},[['a','b',[['c','2 PEDI ADOPTED'],['d','2 PEDI FOSTER']]]]);
  inLanguage('es', () => {
    half.pair('e','f','media hermana de padre','medio hermano de padre');
    half.pair('e','g','medio hermano de madre','medio hermano de madre');
    step.pair('e','d','madrastra','hijastro');
    step.pair('e','f','hermanastra','hermanastro');
    family.pair('c','a','padre adoptivo','hija adoptada');
    family.pair('d','b','madre de acogida','hijo de acogida');
    assert.equal(api.kinshipTerm({up:2,down:2,double:true},'F'),'prima hermana por partida doble');
    assert.equal(api.kinshipTerm({up:2,down:2},'U'),'primo hermano o prima hermana');
  });
  inLanguage('ca', () => {
    half.pair('e','f','mitja germana de pare','mig germà de pare');
    half.pair('e','g','mig germà de mare','mig germà de mare');
    step.pair('f','a','padrastre','fillastra');
    step.pair('e','f','germanastra','germanastre');
    family.pair('c','a','pare adoptiu','filla adoptada');
    family.pair('d','b','mare d’acollida','fill d’acollida');
    assert.equal(api.kinshipTerm({up:2,down:2,double:true},'F'),'cosina germana per partida doble');
    assert.equal(api.kinshipTerm({up:2,down:2},'U'),'cosí germà o cosina germana');
  });
});

test('Spanish and Catalan label partners, in-laws, godparents and multiple births', () => {
  const {pair} = fixture({a:M,b:F,c:M,d:F,e:M,f:F,g:F}, [
    ['a','b',['e','f']],['c','d',['g']],['e','g',[],wedding]
  ]);
  const ex = fixture({a:M,b:F},[['a','b',[],divorced]]);
  const roles = fixture({a:M+'\n1 ASSO @b@\n2 ROLE GODP\n1 ASSO @c@\n2 RELA fraternal twin',b:F,c:F});
  inLanguage('es', () => {
    pair('e','g','esposa','esposo');
    pair('g','a','suegro','nuera');
    pair('g','f','cuñada','cuñada');
    pair('a','d','consuegra','consuegro');
    ex.pair('a','b','exesposa','exesposo');
    roles.pair('a','b','madrina','ahijado');
    roles.pair('a','c','melliza','mellizo');
    assert.equal(roles.compare('b','c').description,'No consta ningún vínculo');
  });
  inLanguage('ca', () => {
    pair('e','g','muller','marit');
    pair('g','a','sogre','nora');
    pair('g','f','cunyada','cunyada');
    pair('a','d','consogra','consogre');
    ex.pair('a','b','exmuller','exmarit');
    roles.pair('a','b','padrina','fillol');
    roles.pair('a','c','bessona dizigòtica','bessó dizigòtic');
    assert.equal(roles.compare('b','c','all-paths').description,'No hi consta cap vincle');
  });
});

test('Greek kinship names the intermediary and keeps both sides of the family distinct', () => {
  inLanguage('el', () => {
    const {pair,terms} = fixture({root:M,a:M,b:F,anna:F,nikos:M,other:F,child:F,son:M,unknown:U}, [
      ['root',null,['a','b']],['a',null,['anna']], [null,'b',['nikos']],
      ['nikos','other',['child','unknown'],wedding],['nikos','anna',['son']]
    ]);
    assert.ok(terms('anna','nikos').includes('πρώτος ξάδελφος από την πλευρά του πατέρα'));
    assert.ok(terms('nikos','anna').includes('πρώτη ξαδέλφη από την πλευρά της μητέρας'));
    assert.ok(terms('child','anna').includes('πρώτη ξαδέλφη του πατέρα'));
    assert.ok(terms('anna','child').includes('κόρη του πρώτου ξαδέλφου από την πλευρά του πατέρα'));
    assert.ok(terms('child','son').includes('ετεροθαλής αδελφός από τον ίδιο πατέρα'));
    assert.ok(terms('unknown','nikos').includes('πατέρας'));
    assert.ok(terms('nikos','unknown').includes('παιδί'));
    pair('other','b','πεθερά','νύφη');
    pair('nikos','other','σύζυγος','σύζυγος');
    assert.equal(api.kinshipTerm({up:3,down:0,side:'maternal'},'F'),'προγιαγιά από την πλευρά της μητέρας');
    assert.equal(api.kinshipTerm({up:0,down:1,kind:'adoptive'},'F'),'θετή κόρη');
    assert.equal(api.kinshipTerm({up:1,down:0,kind:'foster'},'M'),'ανάδοχος πατέρας');
    assert.equal(api.kinshipTerm({up:1,down:0,kind:'step'},'F'),'μητριά');
    assert.equal(api.greekAssociation('godparent','M'),'νονός');
    assert.equal(api.greekAssociation('twin','F'),'δίδυμη αδελφή');
    assert.equal(api.greekAssociation('identical triplet','M'),'μονοζυγωτικός τρίδυμος αδελφός');
    assert.equal(api.greekAssociation('fraternal twin','F'),'ετεροζυγωτική δίδυμη αδελφή');
    assert.equal(api.kinshipTerm({up:2,down:3},'U'),'παιδί του πρώτου ξαδέλφου ή της πρώτης ξαδέλφης');
    assert.equal(api.partnerTerm('survivor','F'),'χήρα');
  });
});

test('card index keeps fast summaries below unparented sibling ancestors and skips unrelated lines', () => {
  const {graph,id} = fixture({sib1:M,sib2:F,mate1:F,mate2:M,child1:M,child2:M,stranger:M,strangerMate:F}, [
    [null,null,['sib1','sib2']],
    ['sib1','mate1',['child1'],wedding],
    ['sib2','mate2',['child2'],wedding],
    ['stranger','strangerMate',[],wedding]
  ]);
  const anchor = id('child1');
  const paths = api.ancestryPaths(anchor,graph,true);
  const index = api.kinshipCardIndex(anchor,graph);
  assert.ok(index);
  const cousinSummary = index.summarize(anchor,id('child2'));
  assert.equal(cousinSummary?.count,1);
  const [cousinPreview] = index.preview(id('child2'),'M',String,paths);
  assert.equal(cousinPreview.term,'paternal first cousin');
  assert.equal(cousinPreview.more,0);
  const unrelatedSummary = index.summarize(anchor,id('stranger'));
  assert.equal(unrelatedSummary?.count,0);
  assert.deepEqual([...index.preview(id('stranger'),'M',String,paths)],[]);
});

test('keyword search skips relationship computation when the query cannot match any kinship term', () => {
  const checks = [
    ['en', ['cousin','3rd great-grandfather','co-sister-in-law','14th cousin'], ['arthur','leo bellmere','lantern island','1895']],
    ['es', ['primo','bisabuela','consuegro','12.º'], ['arturo','bellmere','madrid','1924']],
    ['ca', ['cosi','cosina germana','oncle valencia','rebesavi','15e'], ['arthur bellmere','ruth mercer','barcelona','1936']],
    ['ru', ['двоюродный','прапрапрапрадед','свекровь','12-юродный'], ['николай','петербург','1812']],
    ['el', ['ξαδελφος','προγιαγια','πεθερα','14ης'], [' αθηνα ','ολυμπια','1950'].map(s => s.trim())]
  ];
  for (const [lang, matching, nonMatching] of checks) {
    inLanguage(lang, () => {
      for (const query of matching) {
        const folded = api.foldTreeText(query);
        assert.equal(api.canMatchKinshipQuery(folded),true,lang + ' should match ' + query);
      }
      for (const query of nonMatching) {
        const folded = api.foldTreeText(query);
        assert.equal(api.canMatchKinshipQuery(folded),false,lang + ' should skip ' + query);
        let called = 0;
        const hit = api.treeSearchMatches({id:'p1',fields:[api.treeSearchField('Unrelated Name')]},folded,() => {
          called++;
          return ['cousin'];
        });
        assert.equal(hit,false);
        assert.equal(called,0,lang + ' must not evaluate termsFor on ' + query);
      }
    });
  }
});

test('card index prunes unrelated branches even when the reference person has step-ancestry', () => {
  const {graph,id} = fixture({
    stepGrand:F, grand:M, bioGrand:F, dad:M+'\n1 BIRT\n2 DATE 1941', mom:F, anchor:M,
    outsiderRoot:M, outsiderParent:F, outsiderChild:M, outsiderSpouse:F
  }, [
    ['grand','bioGrand',['dad'],'1 MARR\n2 DATE 1940'],
    ['grand','stepGrand',[],'1 MARR\n2 DATE 1945'],
    ['dad','mom',['anchor'],'1 MARR\n2 DATE 1970'],
    ['outsiderRoot',null,['outsiderParent']],
    [null,'outsiderParent',['outsiderChild']],
    ['outsiderChild','outsiderSpouse',[],wedding]
  ]);
  const anchor = id('anchor');
  const paths = api.ancestryPaths(anchor,graph,true);
  const index = api.kinshipCardIndex(anchor,graph);
  assert.ok(index);
  assert.equal(index.summarize(anchor,id('outsiderChild'))?.count,0);
  assert.equal(index.summarize(anchor,id('outsiderSpouse'))?.count,0);
  assert.deepEqual([...index.preview(id('outsiderChild'),'M',String,paths)],[]);
  const [stepPreview] = index.preview(id('stepGrand'),'F',String,paths);
  assert.equal(stepPreview.term,'stepgrandmother');
  assert.equal(stepPreview.more,0);
});

test('prepared comparison pairs reuse shared ancestry across scopes and earlier generations', () => {
  const {graph,id,tree} = fixture({g1:M,g2:F,p1:M,p2:F,a:M,b:F,old:M}, [
    ['old',null,['g1']],
    ['g1','g2',['p1','p2']],
    ['p1',null,['a']],
    [null,'p2',['b']]
  ]);
  const name = key => tree.people.find(p => p.id === key)?.name;
  const first = id('a'), second = id('b');
  const prepared = api.prepareComparisonPair(first,second,graph,'F',name);
  for (const scope of ['all-paths','nearest','shared-direct','via-' + id('g1')]) {
    for (const extend of [false,true]) {
      const cached = api.compareKinship(first,second,graph,'F',scope,name,extend,prepared);
      const fresh = api.compareKinship(first,second,graph,'F',scope,name,extend);
      assert.equal(cached.description,fresh.description);
      assert.deepEqual([...cached.people].sort(),[...fresh.people].sort());
      assert.equal(cached.edges.length,fresh.edges.length);
      assert.equal(cached.extendedAncestors,fresh.extendedAncestors);
    }
  }
});

test('Colleau O(N) expected DNA pass matches the recursive additive matrix under heavy endogamy', () => {
  const spain = fs.readFileSync(path.join(__dirname, '..', 'examples/royals/spain.ged'), 'utf8');
  const britain = fs.readFileSync(path.join(__dirname, '..', 'examples/royals/britain.ged'), 'utf8');
  const tree = readGedcom([spain, britain]);
  const graph = api.treeKinshipGraph(tree);
  const order = graph.birthOrder;
  const idx = new Map(order.map((id, i) => [id, i]));
  const parents = order.map(id => graph.birthParents.get(id).map(p => idx.get(p)));
  const memo = new Map();
  function refCoeff(a, b) {
    if (a === undefined || b === undefined) return 0;
    if (a < b) return refCoeff(b, a);
    const key = a * order.length + b;
    if (!memo.has(key)) {
      const [l, r] = parents[a];
      memo.set(key, a === b ? 1 + refCoeff(l, r) / 2 : (refCoeff(l, b) + refCoeff(r, b)) / 2);
    }
    return memo.get(key);
  }
  const anchors = ['Felipe VI of Spain', 'Queen Victoria', 'Charles III']
    .map(name => tree.people.find(p => p.name === name || p.nameForms?.some(f => f.name === name)).id);
  for (const anchor of anchors) {
    const u = idx.get(anchor);
    for (const other of order) {
      const got = graph.expected(anchor, other);
      const want = refCoeff(u, idx.get(other));
      assert.ok(Math.abs(got - want) < 1e-12, `${anchor} vs ${other}: ${got} !== ${want}`);
    }
  }
});
