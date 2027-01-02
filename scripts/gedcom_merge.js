// Cross-references such as @I1@ are local to one file. Only persistent IDs
// can establish a match automatically. Review uses the original records
// before any family pointers, evidence or source citations are combined.
function planGedcomMerge(files) {
  const records = [];
  let rootKey = null;
  function namespace(node, index) {
    if (node.reference) node.value = '@' + index + ':' + node.value.slice(1);
    if (node.tag === 'FILE') node.fileIndex = index;
    for (const child of node.children) namespace(child,index);
  }
  files.forEach((file,index) => {
    if (!rootKey && file.rootKey) rootKey = '@' + index + ':' + file.rootKey.slice(1);
    for (const record of file.values()) {
      record.fileIndex = index;
      record.key = '@' + index + ':' + record.key.slice(1);
      namespace(record,index);
      records.push(record);
    }
  });

  function identifiers(record) {
    const ids = [];
    for (const node of record.children) {
      if (!node.value) continue;
      if (node.tag === 'UID' || node.tag === '_UID') ids.push(['uid',node.value]);
      if (node.tag === 'EXID') {
        const type = node.children.find(n => n.tag === 'TYPE')?.value;
        if (type && /^[a-z][a-z0-9+.-]*:\S+$/i.test(type)) ids.push(['exid',type,node.value]);
      }
    }
    return ids.map(id => JSON.stringify(id));
  }

  // Follow all IDs, including a record bridging two different authorities.
  // Repeated IDs within one file make the whole match ambiguous.
  function match(tag, keys, compatible = () => true) {
    const buckets = new Map(), neighbors = new Map(), matches = [];
    for (const record of records) {
      if (record.tag !== tag) continue;
      const groups = [];
      for (const id of keys(record)) {
        if (!buckets.has(id)) buckets.set(id,[]);
        const group = buckets.get(id);
        group.push(record);
        groups.push(group);
      }
      if (groups.length) neighbors.set(record,groups);
    }
    const seen = new Set();
    for (const record of neighbors.keys()) {
      if (seen.has(record)) continue;
      const group = new Set([record]);
      for (const member of group) {
        seen.add(member);
        for (const bucket of neighbors.get(member)) {
          for (const other of bucket) group.add(other);
          bucket.length = 0;
        }
      }
      if (group.size < 2 || new Set(Array.from(group,r => r.fileIndex)).size !== group.size
          || !compatible(group)) continue;
      matches.push([...group]);
    }
    return matches;
  }

  const automatic = match('INDI',identifiers);
  const individuals = records.filter(r => r.tag === 'INDI');
  // Additions affect only the two joined groups. Rebuild from the original
  // ID matches on removal to undo any transitive links across files.
  function join(groups,a,b) {
    const left = groups.get(a), right = groups.get(b);
    if (!left || !right || left === right || left.some(x => right.some(y => x.fileIndex === y.fileIndex))) {
      throw new Error('A match can include only one person from each file.');
    }
    const joined = left.concat(right).sort((a,b) => a.fileIndex-b.fileIndex);
    for (const record of joined) groups.set(record,joined);
  }

  function identities(pairs) {
    const groups = new Map(individuals.map(record => [record,[record]]));
    for (const group of automatic) for (const record of group) groups.set(record,group);
    for (const [a,b] of pairs) join(groups,a,b);
    return groups;
  }

  function finish(pairs = []) {
    const matches = pairs.length
      ? Array.from(new Set(identities(pairs).values())).filter(group => group.length > 1)
      : automatic.slice();
    const redirects = new Map();
    for (const [primary,...others] of matches) {
      for (const other of others) redirects.set(other.key,primary);
    }
    const objects = match('OBJE',record => {
      const files = record.children.filter(n => n.tag === 'FILE').map(n => n.value);
      return identifiers(record).map(id => JSON.stringify([id,files]));
    });
    const target = node => redirects.get(node.value)?.key || node.value;
    const adults = record => record.children.filter(n => ['HUSB','WIFE'].includes(n.tag) && n.value !== '@VOID@');
    const families = match('FAM',record => {
      const ids = identifiers(record);
      if (ids.length) return ids;
      // Without a family ID require the same identified couple and marriage
      // date. Never join two branches just because one parent is shared.
      const pair = adults(record).map(target).sort();
      const dates = record.children.filter(n => n.tag === 'MARR')
        .map(n => n.children.find(c => c.tag === 'DATE')?.value);
      return pair.length === 2 && dates.length === 1 && dates[0] ? [JSON.stringify([pair,dates[0]])] : [];
    }, group => {
      const slots = new Map(), children = new Set();
      for (const family of group) {
        for (const parent of adults(family)) {
          if (slots.has(parent.tag) && slots.get(parent.tag) !== target(parent)) return false;
          slots.set(parent.tag,target(parent));
        }
        for (const child of family.children) if (child.tag === 'CHIL') children.add(target(child));
      }
      const parents = new Set(slots.values());
      return parents.size === slots.size && [...parents].every(id => !children.has(id));
    });

    for (const group of [...objects,...families]) {
      matches.push(group);
      for (const other of group.slice(1)) redirects.set(other.key,group[0]);
    }
    const merged = combineGedcomRecords(records,matches,redirects);
    if (rootKey) merged.rootKey = redirects.get(rootKey)?.key || rootKey;
    return merged;
  }
  return {records,automatic,identities,join,finish};
}

function combineGedcomRecords(records,matches,redirects) {
  function rewrite(node) {
    if (node.reference) node.value = redirects.get(node.value)?.key || node.value;
    for (const child of node.children) rewrite(child);
  }
  for (const record of records) rewrite(record);

  const translation = node => node.tag === 'TRAN' || node.tag === '_TRAN';
  const language = node => (node.children.find(c => c.tag === 'LANG')?.value || node.language || '').toLowerCase();
  const namePart = n => ['NPFX','GIVN','NICK','SPFX','SURN','NSFX'].includes(n.tag);
  const evidence = node => !translation(node) && node.tag !== 'LANG' && !namePart(node);
  const metadata = node => node.children.filter(n => evidence(n) && n.tag !== 'SOUR').map(signature);

  // Compare language/value pairs, including any structured name pieces.
  // A different default language can put the same forms in a different order.
  function signature(node) {
    if (['HUSB','WIFE','CHIL'].includes(node.tag)) return [node.tag,node.value];
    const forms = [node,...node.children.filter(translation)];
    const values = forms.map(form => [language(form),form.value,form.children.filter(namePart).map(signature)]);
    return [node.tag,values.sort((a,b) => a[0].localeCompare(b[0])),metadata(node)];
  }

  // Two exports can supply complementary translations of a primary name.
  // Require a shared spelling and compatible language tags. Never infer a
  // translation from unrelated spellings, a secondary NAME, or the file order.
  function combineNames(a,b) {
    if (JSON.stringify(metadata(a)) !== JSON.stringify(metadata(b))) return false;
    const forms = name => [name,...name.children.filter(translation)].map(node => ({
      node, lang:language(node), key:JSON.stringify([node.value,node.children.filter(namePart).map(signature)])
    }));
    const left = forms(a), right = forms(b);
    if (!left.some(x => right.some(y => x.key === y.key))) return false;
    const extra = [];
    for (const {node,lang,key} of right) {
      if (left.some(f => f.key === key && (!lang || f.lang === lang))) continue;
      if (!lang || left.some(f => f.lang === lang)) return false;
      extra.push({tag:'TRAN',value:node.value,children:[
        {tag:'LANG',value:lang,children:[]},...node.children.filter(namePart)
      ]});
    }
    a.children.push(...extra);
    mergeChildren(a, b.children.filter(evidence));
    return true;
  }

  // A later export can supply the shared spelling missing from two earlier
  // ones. Retry unjoined primary names after each successful pass.
  function joinPrimaryNames(group) {
    const [primary, ...others] = group.map(record => record.children.find(n => n.tag === 'NAME')).filter(Boolean);
    const joined = new Set();
    let changed;
    do {
      changed = false;
      for (const name of others) {
        if (joined.has(name) || !combineNames(primary,name)) continue;
        joined.add(name);
        changed = true;
      }
    } while (changed && joined.size < others.length);
    return joined;
  }

  // Citations are excluded from signatures, so merge them at the depth
  // where they occur (for example, on a note inside a birth event).
  function mergeChildren(parent, incoming) {
    if (!incoming.length) return;
    const key = node => JSON.stringify(signature(node));
    const index = new Map(parent.children.map(n => [key(n),n]));
    // Identified media already matched on their ordered list of FILE paths.
    // A title or caption supplied by just one export still belongs to that file.
    const files = parent.tag === 'OBJE' && parent.key && parent.children.filter(n => n.tag === 'FILE');
    let fileIndex = 0;
    for (const node of incoming) {
      const id = key(node);
      const existing = files && node.tag === 'FILE' ? files[fileIndex++] : index.get(id);
      if (!existing || node.tag === 'SOUR') {
        index.set(id,node);
        parent.children.push(node);
        continue;
      }
      if (node.tag === 'FILE') (existing.otherFiles ??= []).push(node.fileIndex);
      // Equivalent fields can list translations under different source languages.
      // Keep their original forms together when collecting nested citations.
      mergeChildren(existing, node.children.filter(evidence));
    }
  }

  for (const group of matches) {
    const [original,...others] = group;
    // One match per group, even when three files share the same record.
    original.matched = true;
    const joined = original.tag === 'INDI' ? joinPrimaryNames(group) : new Set();
    for (const other of others) {
      if (other.omit) original.omit = true;
      if (other.mask) original.mask = true;
      mergeChildren(original,other.children.filter(node => !joined.has(node)));
    }
  }
  return new Map(records.filter(record => !redirects.has(record.key)).map(record => [record.key,record]));
}

function mergeGedcomFiles(files) {
  return planGedcomMerge(files).finish();
}

mergeGedcomFiles.plan = planGedcomMerge;
if (typeof module !== 'undefined') module.exports = mergeGedcomFiles;
