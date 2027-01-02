// Each stop describes a reproducible view of the bundled Kennedy example.
// Back and Jump work even after the visitor tries a different person or layout.
function kennedySteps(byName) {
  const id = name => {
    const key = byName.get(name);
    if (!key) throw new Error('Missing tour example: '+name);
    return key;
  };
  const jfk = 'John F. Kennedy', junior = 'Robert F. Kennedy Jr.';
  const ancestors = {id:id(jfk),scope:'ancestors',generations:3,partners:false};
  const direct = {id:id(junior),scope:'direct'};
  const compare = (a,b) => ({compare:[id(a),id(b)],compareScope:'all-paths',partners:false});
  const lineage = {id:id('Bobby Shriver'),scope:'chrY-chrMT',partners:false,compact:false};
  const map = {id:id(jfk),scope:'direct'};
  return [
    {key:'overview',tools:['focus']},
    {key:'search',state:{view:'detailed'},zoom:id(jfk),tools:['search']},
    {key:'line',state:direct,tools:['degrees','scope']},
    {key:'wider',state:{...direct,scope:'direct-expanded',directDegree:3},
      tools:['scope','degrees','show-partners']},
    {key:'generations',state:{...ancestors,generations:2},tools:['directions','generation-control','show-partners']},
    {key:'compact',state:ancestors,tools:['layout','compact-layout','tree-width-control']},
    {key:'explore',state:{...ancestors,layout:'generations',view:'detailed',auto_detail:true},zoom:id('John Francis Fitzgerald'),
      tools:['layout','generation-labels','fold-actions','reading-options']},
    {key:'branchBook',state:{id:id(jfk),scope:'branch',view:'basic',portraits:true},tools:['open-print']},
    {key:'wildwood',state:{...ancestors,layout:'wildwood'},tools:['layout','tree-width-control','flip-horizontal']},
    {key:'pedigree',state:{...ancestors,layout:'pedigree',diagonal:true},tools:['layout','diagonal-branches','oldest-at-bottom']},
    {key:'fan',state:{id:id('Bobby Shriver'),scope:'ancestors',layout:'fan',generations:'all',partners:false},
      tools:['layout','generation-control','kinship-colors']},
    {key:'nephew',state:compare(jfk,junior),tools:['swap','pair']},
    {key:'arnold',state:compare(junior,'Arnold Schwarzenegger'),tools:['show-partners','pair']},
    {key:'pratt',state:compare(jfk,'Chris Pratt'),tools:['pair','swap']},
    {key:'grandfather',state:compare(jfk,'John Francis Fitzgerald'),tools:['compare-scope']},
    {key:'paths',state:compare('Sargent Shriver','Andrew Shriver'),tools:['all-card-relationships','compare-scope']},
    {key:'lineage',state:lineage,tools:['lines','compact-layout','flip-horizontal']},
    {key:'map',state:map,map:true},
    {key:'decades',state:map,map:true,decade:1960},
    {key:'mapExport',state:map,map:true,decade:1960},
    {key:'graphic',state:{...compare(junior,'Maria Shriver'),view:'detailed'},tools:['open-share']},
    {key:'save',state:{...compare(jfk,'Robert F. Kennedy'),partners:true,compact:false,view:'detailed'},
      tools:['export-content','tree-save','pdf-status','svg-status']},
    {key:'finish',state:{...ancestors,view:'detailed'},tools:[]}
  ];
}

async function startKennedyTour({byName, openMap, show, focus, fit, swap, leave}) {
  const steps = kennedySteps(byName);
  const get = id => document.getElementById(id);
  const main = document.querySelector('main'), guide = get('tour-guide'), canvas = get('tour-canvas');
  const jump = get('tour-jump'), next = get('tour-next'), back = get('tour-back');
  const shortcut = get('tour-switch');
  const tools = get('tour-tools'), result = get('tour-result'), mapPanel = get('archive-panel');
  const jfk = byName.get('John F. Kennedy');
  let index = -1, busy = false, ended = false, refreshMap;
  // Use the viewer's original controls with their existing listeners, focus
  // handling, translations and export paths. Restore their exact positions.
  const fixed = [], temporary = [];
  function move(node, parent, stack = temporary) {
    const slot = document.createComment('tour');
    node.before(slot);
    parent.append(node);
    stack.push(() => slot.replaceWith(node));
  }
  function restore(stack) {
    while (stack.length) stack.pop()();
  }
  main.classList.add('touring');
  guide.hidden = canvas.hidden = false;
  move(get('tree-count'),get('tour-family'),fixed);
  move(main.querySelector('.zoom'),get('tour-zoom'),fixed);
  move(get('language'),canvas.querySelector('.tour-toolbar'),fixed);
  // The renderer puts this legend above or below the tree on every redraw.
  move(get('kinship-legend'),canvas,fixed);
  move(get('fan-legend'),canvas,fixed);
  move(get('fan-limit-note'),canvas,fixed);
  move(get('tree'),canvas,fixed);
  move(get('tree-overview'),canvas,fixed);
  move(get('lineage-legend'),canvas,fixed);
  move(mapPanel,canvas,fixed);
  const lineScope = get('filter-direct');
  const groups = {
    search:get('person-search').closest('.person-search'),
    scope:lineScope.closest('label'),
    layout:get('tree-layout').closest('label'),
    directions:main.querySelector('[data-direction]').parentElement,
    lines:main.querySelector('.lineage-actions')
  };
  function button(label, action, parent = tools) {
    const control = document.createElement('button');
    control.type = 'button';
    control.textContent = ui(label);
    control.onclick = action;
    parent.append(control);
    return control;
  }
  function syncDegrees() {
    for (const btn of tools.querySelectorAll('[data-degree]')) {
      btn.disabled = lineScope.disabled;
      btn.setAttribute('aria-pressed',String(btn.dataset.degree === lineScope.value));
    }
  }
  function addTool(key) {
    if (key === 'focus') {
      button('Zoom in on JFK', () => focus(jfk)).id = 'tour-focus';
    } else if (key === 'swap') {
      button('Swap people',swap);
    } else if (key === 'pair') {
      for (const id of ['compare-first','compare-second']) move(get(id).closest('.person-search'),tools);
    } else if (key === 'degrees') {
      const row = document.createElement('div');
      row.className = 'tour-degrees';
      tools.append(row);
      for (let n = 0; n <= 3; n++) {
        const btn = button(n ? '+'+n : 'Direct line', async () => {
          lineScope.value = String(n);
          await lineScope.onchange();
          fit();
          syncDegrees();
        }, row);
        btn.dataset.degree = String(n);
      }
      syncDegrees();
    } else {
      const node = groups[key] || get(key);
      if (key === 'compare-scope') {
        // The lesson names the common ancestors. Keep the option short
        // enough to read in the guide, then restore its full wording.
        const paths = node.querySelector('[value="all-paths"]');
        paths.label = ui('All paths');
        temporary.push(() => paths.removeAttribute('label'));
      }
      move(node.matches('select,input') ? node.closest('label') : node,tools);
    }
  }
  function resetTools() {
    restore(temporary);
    tools.replaceChildren();
  }
  // On a phone the instructions and the example stack vertically.
  function readingExample() {
    return canvas.getBoundingClientRect().top <= 8 ||
      (window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2);
  }
  function updateShortcut() {
    if (shortcut.offsetWidth === 0) return;
    const label = readingExample() ? '↑ '+ui('Guide') : '↓ '+ui(steps[index].map ? 'Map' : 'Tree');
    if (shortcut.textContent !== label) shortcut.textContent = label;
  }
  function paint() {
    const step = steps[index], lessons = kennedyLessons[viewerLanguage];
    const [title,story,hint] = lessons[step.key];
    get('tour-step').textContent = uiMessage('Step {0} of {1}',index+1,steps.length);
    guide.querySelector('.tour-progress div').style.width = (index+1)/steps.length*100+'%';
    jump.replaceChildren(new Option(ui('Jump to a step'),''),
      ...steps.map(({key},i) => new Option((i+1)+'. '+lessons[key][0],String(i))));
    jump.options[0].disabled = true;
    get('tour-title').textContent = title;
    setGedcomHelp(get('tour-story'),story);
    get('tour-hint').textContent = hint;
    back.disabled = index === 0;
    next.textContent = ui(index === steps.length-1 ? 'Back to home' : 'Next');
    if (step.state?.compare) move(get('compare-status'),result);
    if (step.map) {
      if (step.key === 'mapExport') move(get('map-options'),tools);
      else move(get('archive-scope').parentElement,tools);
    } else {
      for (const key of step.tools) addTool(key);
    }
    guide.querySelector('.tour-lesson').scrollTop = 0;
  }
  function closeMap() {
    if (mapPanel.open) mapPanel.close();
    refreshMap = null;
    get('map-options').open = false;
    canvas.classList.remove('tour-mapping');
  }
  function end() {
    if (ended) return;
    ended = true;
    closeMap();
    resetTools();
    restore(fixed);
    guide.hidden = canvas.hidden = true;
    main.classList.remove('touring');
    document.removeEventListener('keydown',escape);
    window.removeEventListener('scroll',updateShortcut);
    window.removeEventListener('resize',updateShortcut);
    leave();
    window.scrollTo(0,0);
    get('language-button').focus({preventScroll:true});
  }
  function escape(event) {
    if (event.key === 'Escape' && !event.defaultPrevented &&
        !document.querySelector('dialog:modal, [aria-expanded=true][role=combobox], #language-options:not([hidden])')) end();
  }
  function goHome() {
    get('close-tree').click();
  }
  async function go(to) {
    if (busy || ended || to < 0) return;
    if (to === steps.length) return goHome();
    busy = true;
    const step = steps[to], previous = steps[index];
    const keepMap = previous?.key === 'decades' && step.key === 'mapExport';
    try {
      guide.setAttribute('aria-busy','true');
      resetTools();
      if (!keepMap) closeMap();
      index = to;
      if (!keepMap) {
        const state = step.state || {};
        await show({view:'basic',selected:state.compare?.[1] || state.id || jfk,...state});
      }
      if (step.map) {
        canvas.classList.add('tour-mapping');
        if (!keepMap) {
          get('archive-scope').value = 'visible';
          refreshMap = openMap();
          if (step.decade) {
            const slider = get('map-decade');
            slider.value = String(step.decade);
            slider.oninput();
          }
        }
        get('map-options').open = step.key === 'mapExport';
      }
      paint();
      if (!step.map) {
        if (step.zoom) focus(step.zoom);
        else fit();
      }
      window.scrollTo(0,0);
      updateShortcut();
      if (previous && document.activeElement === document.body) next.focus({preventScroll:true});
    } finally {
      guide.removeAttribute('aria-busy');
      busy = false;
    }
  }
  function translate() {
    refreshMap?.();
    resetTools();
    paint();
    updateShortcut();
  }
  get('tour-exit').onclick = goHome;
  next.onclick = () => go(index+1);
  back.onclick = () => go(index-1);
  jump.onchange = () => go(Number(jump.value));
  shortcut.onclick = () => readingExample() ? window.scrollTo(0,0) : canvas.scrollIntoView();
  window.addEventListener('scroll',updateShortcut);
  window.addEventListener('resize',updateShortcut);
  document.addEventListener('keydown',escape);
  await go(0);
  next.focus({preventScroll:true});
  return {translate,syncDegrees,end};
}
