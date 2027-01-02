// Construct a new archive, never serialize the live viewer. Rebuild generated
// text after filtering, as facts can name relatives who are outside the view.
function selectionTree(tree, ids, media = item => item) {
  if (!ids.size) throw new Error('No people to export.');
  const kept = id => ids.has(id);
  const pair = ([a,b]) => kept(a) && kept(b);
  const attachments = items => items.map(media).filter(Boolean);
  function record(source) {
    const {basic,places,facts,marriages,ancestorGroups,searchNames,...copy} = source;
    return {...copy,basic:[],places:[],facts:[],media:attachments(source.media),
      notes:source.notes.map(note => ({...note,media:attachments(note.media)}))};
  }
  const people = tree.people.filter(person => kept(person.id)).map(person => {
    const copy = record(person);
    for (const key of ['father','mother']) if (!kept(copy[key])) delete copy[key];
    return copy;
  });
  const families = [], familyEvents = new Set(), siblings = new Map();
  for (const [index,f] of tree.families.entries()) {
    const partners = f.partners.filter(kept);
    const children = f.children.filter(id => kept(id) && (!f.parentSets?.[id] || f.parentSets[id].some(kept)));
    const challenged = (f.challenged || []).filter(kept);
    if (partners.length + children.length + challenged.length < 2) continue;
    // A parent's removal must not leave the couple's marriage details,
    // photos or partner-specific notes in a single-parent record.
    const complete = partners.length === f.partners.length && partners.length > 0;
    const family = complete ? record(f) : {id:f.id,notes:[],media:[],basic:[],places:[],facts:[]};
    if (complete) familyEvents.add(f.id);
    if (challenged.length) family.challenged = challenged;
    else delete family.challenged;
    if (!partners.length && !f.partners.length) siblings.set('siblings-'+index,'siblings-'+families.length);
    const sets = children.filter(id => f.parentSets?.[id]);
    if (sets.length) family.parentSets = Object.fromEntries(sets.map(id => [id,f.parentSets[id].filter(kept)]));
    else delete family.parentSets;
    families.push({...family,partners,children});
  }
  const links = [];
  for (const [a,b,n] of tree.links) {
    if (kept(b) && (kept(a) || siblings.has(a))) links.push([siblings.get(a) || a,b,n]);
  }
  const relations = tree.relations && Object.fromEntries(
    Object.entries(tree.relations).map(([key,rows]) => [key,rows.filter(pair)]));
  const events = tree.archive?.events.filter(e => e.family ? familyEvents.has(e.owner) : kept(e.owner))
    .map(({lines,...event}) => {
      if (event.adopters) event.adopters = event.adopters.filter(kept);
      return {...event,ids:event.ids.filter(kept)};
    });
  const result = {people,families,links,stepLinks:tree.stepLinks.filter(pair),relations,collections:[],
    archive:events ? {events} : null,privateEdition:tree.privateEdition,selectionOnly:true};
  if (tree.anonymized) result.anonymized = true;
  formatGedcomFacts(result,ui,viewerLanguage);
  return result;
}

function selectionPreset(preset, ids) {
  const copy = {...preset};
  // A query can contain a private name even when it returned no matches.
  delete copy.search;
  // An extracted tree already omits the folded relatives.
  delete copy.collapse;
  if (ids && !ids.has(copy.highlight)) delete copy.highlight;
  if (ids && copy.anchor && !ids.has(copy.anchor)) {
    delete copy.anchor;
    delete copy.exclude_in_laws;
    copy.scope = 'full';
    copy.recent = false;
    if (copy.layout === 'fan') copy.layout = 'standard';
  }
  return copy;
}
