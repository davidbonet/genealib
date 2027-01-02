// Entry point for Python. Resolve identity and imported locations before
// filtering, exactly as the viewer does when a tree is opened.
function batchInput(inputs, config, report) {
  viewerLanguage = config.language;
  const prepared = prepareGedcom(inputs,{...config,format:false});
  let review, suggestions = [];
  if (config.matches.length || (report && prepared.merge && !config.filtered && !config.anonymize)) {
    if (!prepared.merge) throw new Error('A match requires multiple files.');
    review = gedcomMatchReview(prepared.merge);
    const key = person => (person.file+1)+':'+person.ref.slice(1,-1);
    if (config.matches === 'all') review.selectAll(review.suggestions());
    else if (config.matches.length) {
      const people = new Map(review.people.map(person => [key(person),person]));
      for (const [left,right] of config.matches) {
        const a = people.get(left), b = people.get(right);
        if (!a || !b) throw new Error('Unknown match. Use file number and record ID, e.g. 1:I4 2:I8.');
        const problem = review.select({a,b});
        if (problem) throw new Error(problem);
      }
    }
    if (report) suggestions = review.suggestions().map(({a,b,confidence,reasons,conflict}) => ({
      pair:[key(a),key(b)],names:[a.names[0],b.names[0]],confidence,reasons,conflict
    }));
  }
  const tree = prepared.read(review?.pairs());
  if (config.hide_addresses) gedcomAddressFilter(tree)?.(true);
  formatGedcomFacts(tree,ui,viewerLanguage);
  const names = new Map(tree.people.map(p => [p.id,p.name]));
  const byId = new Map(tree.people.map(p => [p.id,p]));
  const options = tree.people.map(p => ({value:p.id,dataset:p,nameForms:p.nameForms,searchNames:p.searchNames}));
  let picker;
  function resolve(value) {
    if (names.has(value)) return value;
    const text = foldTreeText(value);
    let people = tree.people.filter(p => [p.name,p.pickerName,...(p.nameForms || []).map(f => f.name)]
      .some(n => n && foldTreeText(n) === text));
    if (!people.length && searchWords(text).length) {
      picker ??= personPickerIndex(options,tree.archive);
      people = personPickerMatches(picker,searchWords(text)).map(match => match.option.dataset);
    }
    if (people.length === 1) return people[0].id;
    if (people.length) throw new Error('Ambiguous person. Choose an ID: '+people.map(p => p.id).join(', '));
    throw new Error('Unknown person. Use an exact name or person ID.');
  }
  const name = id => names.get(id), graph = treeKinshipGraph(tree);
  const compare = config.compare?.map(resolve);
  const anchor = compare?.[0] || (config.focus && resolve(config.focus));
  const through = config.through && resolve(config.through);
  const scope = through ? 'via-'+through : config.scope || (compare ? 'all-paths' : anchor ? 'branch' : 'full');
  const line = scope.startsWith('chr');
  const direction = directionalScope(scope);
  const recent = config.recent, partners = config.partners ?? !(line || direction);
  const excludeInLaws = config.exclude_in_laws || scope === 'blood-branch';
  const preset = {anchor,compare,scope,recent,partners,language:config.language};
  if (excludeInLaws) preset.exclude_in_laws = true;
  if (config.hide_addresses) preset.hide_addresses = true;
  if (direction) {
    preset.generations = config.generations ?? 3;
    preset.expand = (config.expand || []).map(resolve);
  }
  let visible = null, comparison, lineage, drawing, challenged, labelGraph = graph;
  if (anchor || recent) {
    const diagram = graph.familyParents.size && (line || through)
      ? lineageDiagram(tree,graph) : diagramFamilies(tree,null,!line && !compare);
    challenged = diagram.challenged;
    const {families} = diagram;
    labelGraph = diagram.graph || graph;
    const eligible = recent ? new Set(tree.people.filter(p => p.withoutDeath).map(p => p.id)) : null;
    if (compare) {
      comparison = compareKinship(...compare,graph,byId.get(compare[1]).sex,scope,name,config.compare_ancestors);
      if (through && !comparison.through) throw new Error('Choose an ancestor shared by both people.');
      if (comparison.extendedAncestors) preset.compare_ancestors = true;
      if (config.compare_descendants) preset.compare_descendants = config.compare_descendants;
      drawing = withComparisonDescendants(comparison,compare,preset.compare_descendants,labelGraph,families);
    } else if (line) {
      const people = new Map(options.map(o => [o.value,o]));
      if (scope === 'chrY' && !canTraceY(people.get(anchor))) throw new Error('Y tracing is unavailable for this person.');
      lineage = traceLineage(anchor,scope,people);
      preset.scope = lineage.scope;
      drawing = lineageGraph(lineage);
    } else {
      const partner = partners && !direction && !excludeInLaws && partnerBranchRoots(graph,families).get(anchor);
      const root = partner && (!eligible || eligible.has(partner)) ? partner : anchor;
      drawing = scope.startsWith('direct-') ? directKinshipScopes(root,graph,families,excludeInLaws)[Number(scope.at(-1))]
        : branchKinshipScope(root || '',graph,families,{mode:scope,excludeInLaws,allPeople:names.keys(),withoutDeath:eligible,
            generations:preset.generations,expand:preset.expand});
    }
    if (partners) drawing = withDocumentedPartners(drawing,families,eligible);
    visible = new Set([...drawing.people].filter(id => names.has(id)));
  }
  if (config.collapse?.length || config.highlight) {
    if (!drawing) {
      const diagram = diagramFamilies(tree);
      challenged = diagram.challenged;
      drawing = branchKinshipScope('',graph,diagram.families,{allPeople:names.keys()});
    }
    const index = branchIndex(drawing,anchor,names,compare || [],challenged);
    const cuts = new Set((config.collapse || []).map(resolve));
    for (const id of cuts) {
      if (!index.ranges.has(id)) throw new Error('No exclusive branch to fold at '+name(id));
    }
    drawing = index.fold(cuts);
    visible = new Set([...drawing.people].filter(id=>names.has(id)));
    if (cuts.size && !config.selection_only) preset.collapse = [...cuts];
    if (config.highlight) {
      const target = resolve(config.highlight);
      if (!anchor) throw new Error('Highlight requires a focus or comparison.');
      const path = index.route(anchor,target,drawing.people);
      if (!path.length) throw new Error('Choose another connected person in the visible tree.');
      preset.highlight = target;
      if (report) preset.highlight_path = path.filter(id=>names.has(id));
    }
  }
  return {tree,resolve,name,visible,suggestions,graph,labelGraph,comparison,lineage,preset,drawing,options,challenged};
}

// The diagram selection stays fixed even when a keyword finds people outside it.
function batchTree(inputs,config,report) {
  const {tree,name,visible,suggestions,graph,labelGraph,comparison,lineage,preset,drawing,options,resolve,challenged} = batchInput(inputs,config,report);
  if (!report) {
    if (config.graphic) {
      const settings = preset.graphic = config.graphic;
      if (!settings.format) {
        settings.first = preset.anchor;
        settings.second = preset.compare?.[1];
        for (const key of ['third','me']) if (settings[key]) settings[key] = resolve(settings[key]);
        for (const card of settings.cards || []) card.person = resolve(card.person);
      }
    }
    if (!config.selection_only) return {tree,preset};
    return {tree:selectionTree(tree,visible || new Set(tree.people.map(p => p.id))),preset:selectionPreset(preset,visible)};
  }
  const inView = id => !visible || visible.has(id);
  const needle = foldTreeText(config.search || '').trim();
  const searchAll = needle && config.search_scope !== 'visible';
  // As in the viewer, only cards on the chosen paths use the focused graph.
  const focused = comparison?.through && focusedKinshipGraph(graph,drawing.edges);
  const focusedPaths = focused && ancestryPaths(preset.anchor,focused);
  const paths = preset.anchor && (!focused || searchAll) && ancestryPaths(preset.anchor,labelGraph,true);
  const hits = new Set();
  if (config.find) {
    for (const {option} of personPickerMatches(personPickerIndex(options,tree.archive),searchWords(config.find))) {
      hits.add(option.value);
    }
  }
  const events = tree.archive?.events || [];
  const describeMedia = ({title,caption,refs,role}) => ({title,refs,...(caption && {caption}),...(role && {role})});
  const info = record => ({
    id:record.id,facts:record.facts,notes:record.notes?.map(n => ({
      text:n.text,refs:n.refs,...(n.media.length && {media:n.media.map(describeMedia)})
    })),
    media:record.media?.map(describeMedia)
  });
  const extra = new Map();
  function index(ids,fields) {
    if (!needle) return;
    for (const id of ids) {
      if (!extra.has(id)) extra.set(id,[]);
      extra.get(id).push(...fields);
    }
  }
  for (const e of events) {
    if (e.alias && e.nameForms) index([e.owner],e.nameForms.map(f => f.name));
    if (e.refs.length) index(e.ids,[...e.lines,...e.refs]);
  }
  const mediaFields = m => [m.title,m.caption,...m.refs];
  const details = record => [...(record.media || []).flatMap(mediaFields),
    ...(record.notes || []).flatMap(n => [n.text,...n.refs,...(n.media || []).flatMap(mediaFields)])];
  if (needle) for (const f of tree.families) index(f.partners,[...f.facts,...details(f)]);
  const checkKinshipTerms = Boolean(needle && preset.anchor && canMatchKinshipQuery(needle));
  const cardIndex = checkKinshipTerms && !focused ? kinshipCardIndex(preset.anchor, labelGraph) : null;
  function labelsForPerson(id, sex, shown) {
    if (id === preset.anchor) return [{term:ui('Reference person')}];
    if (comparison && id === preset.compare[1]) return comparison.labels;
    if (!preset.anchor) return [];
    const onPath = focused && shown;
    if (!onPath && cardIndex) {
      const preview = cardIndex.preview(id, sex, name, paths);
      if (!preview.length) return [];
      if (!preview[0].more) return [{term:preview[0].term, description:preview[0].description}];
    }
    return distinctKinshipLabels(kinshipLabels(preset.anchor, id, onPath ? focused : labelGraph,
      sex, name, onPath ? focusedPaths : paths, true));
  }
  const people = [];
  for (const person of needle ? pickerPeople(tree.people) : tree.people) {
    const {id,sex} = person;
    const shown = inView(id);
    if ((!shown && !searchAll) || (config.find && !hits.has(id))) continue;
    const personName = name(id);
    let computedLabels = null;
    const getLabels = () => (computedLabels ??= labelsForPerson(id, sex, shown));
    if (needle) {
      // Search-only spellings belong to the name picker (find), never the keyword index.
      const fields = [personName,...(person.facts || []),
        ...(person.nameForms || []).map(f => f.name),...(extra.get(id) || []),
        ...details(person)];
      if (!treeSearchMatches({id,fields:fields.filter(Boolean).map(treeSearchField)},
          needle, () => getLabels().map(l => l.term), checkKinshipTerms)) continue;
    }
    const labels = getLabels();
    const row = {...info(person),name:personName,relationships:labels.map(({term,description}) => ({term,description}))};
    if (needle) row.in_view = shown;
    people.push(row);
  }
  const results = needle ? namedPeopleFirst(people, p => p.name,
    (a,b) => Number(b.in_view) - Number(a.in_view)) : people;
  const ids = new Set(results.map(p => p.id));
  // A visible hypothesis is not evidence for a relationship in data exports.
  const edges = (drawing?.edges || tree.links).filter(([a,b,steps]) =>
    ids.has(a) && ids.has(b) && !(steps === 1 && challenged?.get(b)?.has(a)));
  if (drawing && searchAll) {
    for (const [a,b,steps] of tree.links) {
      if (ids.has(a) && ids.has(b) && (!inView(a) || !inView(b))) edges.push([a,b,steps]);
    }
  }
  const families = [];
  for (const family of tree.families) {
    const partners = family.partners.filter(id => ids.has(id));
    const children = family.children.filter(id => ids.has(id));
    const possible = family.challenged?.filter(id => ids.has(id));
    if (!partners.length && !children.length && !possible?.length) continue;
    families.push({...info(family),partners,children,...(possible?.length && {challenged:possible})});
  }
  return {people:results,edges,families,
    ...(preset.highlight_path && {highlight_path:preset.highlight_path}),
    events:mapEventRows(events.filter(e => e.ids.some(id => ids.has(id))),e => e.coord,ids,name),
    matched:tree.matched,suggestions,scope:preset.scope,lineage,
    ...(drawing?.direction && {generations:preset.generations,max_generations:drawing.direction.depth,
      expandable:[...drawing.direction.frontier].filter(id => ids.has(id))}),
    comparison:comparison && {description:comparison.description,ancestors:[...comparison.ancestors],pathCounts:comparison.pathCounts},
    conflicts:graph.conflicts.filter(([a,b]) => ids.has(a) && ids.has(b))};
}
