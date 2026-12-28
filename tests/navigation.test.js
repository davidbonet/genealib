const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const engine = vm.createContext({});
for (const file of ['tree_navigation','branch_book']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../scripts/'+file+'.js'),'utf8'),engine);
}

test('independent cuts preserve shared relatives, comparisons and disconnected people',()=>{
  const people=new Set('abcdefghijk');
  const edges=['ab','ac','bd','cd','be','ef','cg','gh','gi','jk'].map(pair=>[...pair,1]);
  const graph={people,edges};
  const index=engine.branchIndex(graph,'a',people);
  assert.equal(index.ranges.get('b').count,2);
  assert.equal(index.ranges.get('c').count,3);
  assert.deepEqual([...index.route('a','d',people)],['a','b','d']);
  assert.equal(index.route('a','k',people).length,0);
  const disputed=new Map([['d',new Set(['b'])]]);
  const known=engine.branchIndex(graph,'a',people,[],disputed);
  assert.deepEqual([...known.route('d','a',people)],['d','c','a']);
  const shown=index.fold(new Set(['b','e','c']));
  assert.deepEqual([...shown.people],['a','b','c','d','j','k']);
  assert.equal(shown.edges.length,5);
  assert.equal(graph.edges.length,10);
  assert.equal(index.fold(new Set(['e'])).people.size,10);
  const pinned=engine.branchIndex(graph,'a',people,['a','h']).fold(new Set(['g','b']));
  assert.ok(pinned.people.has('h') && !pinned.people.has('i') && !pinned.people.has('f'));
});

test('a deep tree uses no recursive traversal and handles nested folds in a single pass',()=>{
  const ids=Array.from({length:30000},(_,i)=>'p'+i);
  const graph={people:new Set(ids),edges:ids.slice(1).map((id,i)=>[ids[i],id,1])};
  const index=engine.branchIndex(graph,'p0',graph.people);
  assert.equal(index.ranges.get('p25').count,29974);
  assert.equal(index.route('p0','p29999',graph.people).length,30000);
  assert.equal(index.fold(new Set(ids.slice(25))).people.size,26);
});

test('branch book covers every person and edge including parents, shared paths, sibling hubs and islands',()=>{
  const people=new Set(['a','b','c','d','e','f','siblings','alone']);
  const real=new Set([...people].filter(id=>id!=='siblings'));
  const edges=[['a','b',0],['c','a',1],['d','a',1],['e','d',1],['e','c',1],['e','f',2],['siblings','b',1],['siblings','f',1]];
  for (let i=0;i<1800;i++) {
    people.add('kid'+i);
    real.add('kid'+i);
    edges.push(['a','kid'+i,1],['b','kid'+i,1]);
  }
  const sizes=[];
  for (const paper of ['a4','a3']) {
    const pages=engine.planBranchPages({people,edges},'a',real,paper);
    sizes.push(pages.length);
    assert.equal(pages[0].title,'Direct line');
    assert.equal(pages[1].title,'Close family');
    assert.deepEqual(new Set(pages.flatMap(p=>[...p.ids])),people);
    assert.deepEqual(new Set(pages.flatMap(p=>p.links)),new Set(edges));
    pages.forEach((page,i)=>{
      assert.ok(real.has(page.root));
      if (page.from!==undefined) assert.ok(page.from<i && [...page.ids].some(id=>pages[page.from].ids.has(id)));
      assert.ok(page.ids.size<=(paper==='a3'?24:15));
      for (const [a,b] of page.links) assert.ok(page.ids.has(a) && page.ids.has(b));
    });
  }
  assert.ok(sizes[1]<sizes[0]);
});
