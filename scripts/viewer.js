function setupSavePicker(picker) {
  const trigger = picker.querySelector('.save-button'), options = picker.querySelector('.save-options');
  function toggle(open) {
    trigger.setAttribute('aria-expanded', String(open));
    options.hidden = !open;
    if (open) options.scrollIntoView({block:'nearest'});
  }
  function dismiss() {
    toggle(false);
    trigger.focus({preventScroll:true});
  }
  trigger.onclick = () => toggle(options.hidden);
  // Return focus before a format opens a dialog. Leave the checkbox interactive.
  options.addEventListener('click', event => {
    if (event.target.closest('button')) dismiss();
  }, true);
  picker.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !options.hidden) dismiss();
    else if (['ArrowDown','ArrowUp','Home','End'].includes(event.key)) {
      if (options.hidden) toggle(true);
      const items = Array.from(options.querySelectorAll('input,button')).filter(item => item.getClientRects().length);
      const index = items.indexOf(document.activeElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
        : event.key === 'ArrowDown' ? (index + 1) % items.length : index <= 0 ? items.length - 1 : index - 1;
      items[next].focus();
    } else return;
    event.preventDefault();
  });
  for (const type of ['pointerdown','focusin']) document.addEventListener(type, event => {
    if (!options.hidden && !picker.contains(event.target)) toggle(false);
  });
}

async function mountViewer(model, edition, source, template, guided = false) {
  let tour;
  const viewport = document.querySelector('.viewport');
  const main = document.querySelector('main');
  const photoViewer = document.getElementById('photo-viewer');
  const photoBody = photoViewer.querySelector('.photo-body');
  const familyViewer = document.getElementById('family-viewer');
  const familyBody = familyViewer.querySelector('.family-body');
  const kinshipViewer = document.getElementById('kinship-viewer');
  const kinshipList = kinshipViewer.querySelector('ol');
  const albumPanel = document.getElementById('album-panel');
  let album = null;
  let galleries = [];
  function indexGalleries() {
    galleries = Array.from(document.querySelectorAll('.collection[data-place]'), section => ({
      id:section.id, place:section.dataset.place, label:section.querySelector('h2').textContent
    }));
  }
  indexGalleries();
  function linkPlaces(root) {
    if (!galleries.length) return;
    const byPlace = new Map(galleries.map(item => [item.place, item]));
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) {
      const node = walker.currentNode, text = node.data;
      if (!galleries.some(item => text.includes(item.place))) continue;
      const parent = node.parentElement;
      if (!parent || parent.closest('a, .collection, small, .photo-sources')) continue;
      if (parent.closest('text.fact, p.description, figcaption, details[id^="family-"] p, .family-body p')) {
        nodes.push(node);
      }
    }
    for (const node of nodes) {
      const fragment = document.createDocumentFragment(), text = node.data;
      let end = 0;
      for (const match of text.matchAll(/[\p{L}\p{M}]+/gu)) {
        const section = byPlace.get(match[0]);
        if (!section) continue;
        const isSvg = node.parentElement.namespaceURI === 'http://www.w3.org/2000/svg';
        const a = isSvg ? document.createElementNS('http://www.w3.org/2000/svg','a') : document.createElement('a');
        a.setAttribute('href','#'+section.id);
        a.setAttribute('class','place-link');
        a.setAttribute('aria-label',section.label);
        if (isSvg) {
          const span = document.createElementNS(a.namespaceURI,'tspan');
          span.textContent = match[0];
          a.append(span);
        } else {
          a.textContent = match[0];
        }
        fragment.append(text.slice(end,match.index),a);
        end = match.index+match[0].length;
      }
      if (end) { fragment.append(text.slice(end)); node.replaceWith(fragment); }
    }
  }
  model.onPopulateArchive = root => {
    indexGalleries();
    linkPlaces(root);
    if (root === profileList) {
      profiles = Array.from(profileList.querySelectorAll(':scope > details'));
      syncBiographyVisibility();
    }
  };
  linkPlaces(main);
  function openFamily(trigger) {
    const details = document.getElementById(trigger.dataset.family)
      || model.renderFamilyGroup?.(trigger.dataset.family, linkPlaces);
    if (!details) return;
    familyViewer.querySelector('h2').textContent = details.querySelector('summary').textContent;
    const content = details.querySelector(':scope > div').cloneNode(true);
    const family = model.familiesById?.get(trigger.dataset.family);
    const hasAlbum = Boolean(model.privateEdition && family && album?.hasCoupleMedia(family));
    const hasStory = Boolean(model.privateEdition && family && album?.hasCoupleStory?.(family));
    if (hasAlbum || hasStory) {
      const actions = htmlElement('div', '', 'album-entry-actions');
      const coupleAnchor = family.partners[0] || family.children[0] || '';
      if (hasAlbum) {
        const openAlbumButton = htmlElement('button', ui('View album'), 'album-entry-action');
        openAlbumButton.type = 'button';
        openAlbumButton.onclick = () => {
          familyViewer.close();
          album.open({personId: coupleAnchor, scope: 'family', trigger});
        };
        actions.append(openAlbumButton);
      }
      if (hasStory) {
        const openStoryButton = htmlElement('button', ui('Read story'), 'album-entry-action album-story-action');
        openStoryButton.type = 'button';
        openStoryButton.onclick = () => {
          familyViewer.close();
          album.open({personId: coupleAnchor, scope: 'family', filter: 'stories', trigger});
        };
        actions.append(openStoryButton);
      }
      familyBody.replaceChildren(actions, content);
    } else {
      familyBody.replaceChildren(content);
    }
    trigger.focus({preventScroll:true});
    familyViewer.showModal();
    familyViewer.scrollTop = 0;
  }
  async function openPedigreePerson(card) {
    const id = card.dataset.person || card.id;
    hideRelationshipTooltip();
    card = await focusPerson(card, false);
    if (card) showPersonDetails(id,card);
  }
  function showPersonDetails(id,trigger) {
    const person = peopleById.get(id);
    if (!person) return;
    familyViewer.querySelector('h2').textContent = person.name;
    familyBody.replaceChildren();
    const hasAlbum = Boolean(model.privateEdition && album && (album.hasPersonMedia(id) || album.hasFamilyMedia(id)));
    const hasStory = Boolean(model.privateEdition && album?.hasPersonStory && (album.hasPersonStory(id) || album.hasFamilyStory?.(id)));
    if (hasAlbum || hasStory) {
      const actions = htmlElement('div', '', 'album-entry-actions');
      if (hasAlbum) {
        const openAlbumButton = htmlElement('button', ui('View album'), 'album-entry-action');
        openAlbumButton.type = 'button';
        openAlbumButton.onclick = () => {
          familyViewer.close();
          album.open({personId: id, scope: album.hasPersonMedia(id) ? 'person' : 'family', trigger});
        };
        actions.append(openAlbumButton);
      }
      if (hasStory) {
        const openStoryButton = htmlElement('button', ui('Read story'), 'album-entry-action album-story-action');
        openStoryButton.type = 'button';
        openStoryButton.onclick = () => {
          familyViewer.close();
          album.open({personId: id, scope: album.hasPersonStory(id) ? 'person' : 'family', filter: 'stories', trigger});
        };
        actions.append(openStoryButton);
      }
      familyBody.append(actions);
    }
    if (trigger.classList.contains('fan-cell') && id !== branchOption?.value) {
      const recenter = htmlElement('button',ui('Center fan here'));
      recenter.type = 'button';
      recenter.onclick = () => {
        familyViewer.close();
        const option = peopleOptions.get(id);
        if (option) changeScope(option,id,'ancestors',null,0,{generations:'all',expand:[]});
      };
      familyBody.append(recenter);
    }
    if (trigger.classList.contains('fan-cell') && Number(trigger.dataset.occurrences) > 1) {
      familyBody.append(htmlElement('p',uiMessage('Appears {0} in this fan',countLabel(Number(trigger.dataset.occurrences),'time'))));
    }
    if (displayGraph?.direction?.frontier.has(id) && trigger.classList.contains('pedigree')) {
      const extend = htmlElement('button',ui('Expand here'));
      extend.onclick = () => { familyViewer.close(); expandLine.click(); };
      familyBody.append(extend);
    }
    if (trigger.classList.contains('pedigree') && selected===id && !foldButton.hidden) {
      const fold=htmlElement('button',foldButton.textContent);
      fold.onclick=()=>{familyViewer.close();toggleFold(id);};
      familyBody.append(fold);
    }
    if (branchOption) {
      for (const label of labelsFor(branchOption.value,id)) {
        familyBody.append(htmlElement('p',label.description || label.term));
      }
    }
    for (const fact of profileFacts(person,model.biographies.get(id))) familyBody.append(htmlElement('p',fact));
    for (const text of person.ancestorGroups || []) familyBody.append(htmlElement('p',ui('Ancestors')+' – '+text));
    const relatives = new Map();
    function include(label, person) {
      if (!relatives.has(label)) relatives.set(label,new Set());
      relatives.get(label).add(person);
    }
    for (const [adults,kids] of diagramView.families) {
      if (kids.includes(id)) adults.forEach(p => include(diagramView.challenged.get(id)?.has(p)
        ? 'Possible parents' : contributionTerm(fullGraph,p,id) || 'Parents',p));
      if (adults.includes(id)) {
        for (const p of adults) if (p !== id) include('Partners',p);
        kids.forEach(p => include(diagramView.challenged.get(p)?.has(id)
          ? 'Possible children' : contributionTerm(fullGraph,id,p,true) || 'Children',p));
      }
    }
    for (const [label,ids] of relatives) {
      familyBody.append(htmlElement('h3',ui(label)),htmlElement('p',uiNames([...ids].map(personName))));
    }
    const profile = document.getElementById('profile-'+id);
    const profileBody = profile ? profile.querySelector(':scope > div').cloneNode(true)
      : model.renderProfileBody?.(id, linkPlaces);
    if (profileBody) familyBody.append(profileBody);
    trigger.focus({preventScroll:true});
    familyViewer.showModal();
    familyViewer.scrollTop = 0;
  }
  function openPhoto(trigger) {
    if (trigger.dataset.records?.includes(' ')) {
      const gallery = htmlElement('div','','record-gallery');
      for (const id of trigger.dataset.records.split(' ')) {
        const item = model.photos.get(id);
        const figure = photoFigure(item);
        const event = recordIndex.get(id)?.event;
        if (event || item.branchLabel) {
          const caption = item.branchLabel || [event.type,event.date].filter(Boolean).join(' ');
          const detail = [caption,...(event?.refs || [])].join(' – ');
          figure.querySelector('[data-photo]').dataset.caption = detail;
          figure.querySelector('figcaption').append(htmlElement('p',detail));
        }
        gallery.append(figure);
      }
      familyViewer.querySelector('h2').textContent = ui('Reference documents');
      familyBody.replaceChildren(gallery);
      linkPlaces(gallery);
      trigger.focus({preventScroll:true});
      familyViewer.showModal();
      familyViewer.scrollTop = 0;
      return;
    }
    const photo = model.photos?.get(trigger.dataset.photo);
    if (!photo) return;
    const figure = photoFigure(photo, true);
    const heading = figure.querySelector('h2');
    heading.id = 'photo-heading';
    const context = figure.querySelector('.photo-context');
    const caption = trigger.dataset.caption || trigger.querySelector('title')?.textContent;
    const existingCaption = Array.from(figure.querySelectorAll('figcaption h2, figcaption p, figcaption li'))
      .some(element => element.textContent.trim() === caption);
    if (caption && !existingCaption) context.textContent = caption;
    else context.remove();
    photoBody.replaceChildren(figure);
    linkPlaces(photoBody);
    trigger.focus({preventScroll:true});
    photoViewer.showModal();
    photoViewer.scrollTop = 0;
    const image = figure.querySelector('img');
    // Offer the same controls for local scans that exceed the dialog.
    function checkSize() {
      if (image.isConnected && (image.naturalWidth > image.width || image.naturalHeight > image.height))
        enableScanZoom(image);
    }
    if (image.complete) checkSize();
    else image.addEventListener('load',checkSize,{once:true});
  }
  function enableScanZoom(image) {
    const pane = htmlElement('div','','scan-window');
    pane.tabIndex = 0;
    pane.setAttribute('aria-label',image.alt);
    const tools = htmlElement('div','','scan-tools');
    image.replaceWith(tools,pane);
    pane.append(image);
    image.draggable = false;
    let zoom = 0, fitted = true;
    function button(text, label, action) {
      const control = htmlElement('button',text);
      control.type = 'button';
      control.setAttribute('aria-label',label);
      control.addEventListener('click',() => resize(action()));
      tools.append(control);
      return control;
    }
    const less = button('−',ui('Zoom out'),() => zoom / 1.5);
    const percent = htmlElement('output');
    tools.append(percent);
    const more = button('+',ui('Zoom in'),() => zoom * 1.5);
    button('100%','100%',() => 1);
    button(ui('Fit image'),ui('Fit image'),() => 0);
    function resize(requested, point) {
      if (!image.naturalWidth || !pane.clientWidth) return;
      const fit = Math.min(1,pane.clientWidth/image.naturalWidth,pane.clientHeight/image.naturalHeight);
      // Keep the current reading position centered as the scale changes.
      const x = point ? point.offsetX : pane.scrollLeft + pane.clientWidth/2;
      const y = point ? point.offsetY : pane.scrollTop + pane.clientHeight/2;
      const fx = point || image.width > pane.clientWidth ? x/image.width : 0.5;
      const fy = point || image.height > pane.clientHeight ? y/image.height : 0.5;
      zoom = Math.min(4,Math.max(fit,requested));
      fitted = zoom === fit;
      image.style.width = image.naturalWidth * zoom + 'px';
      pane.scrollLeft = fx * image.width - pane.clientWidth/2;
      pane.scrollTop = fy * image.height - pane.clientHeight/2;
      percent.value = Math.round(zoom*100) + '%';
      less.disabled = fitted;
      more.disabled = zoom === 4;
      image.style.cursor = fitted ? 'zoom-in' : 'grab';
    }
    resize(0);
    const observer = new ResizeObserver(() => resize(fitted ? 0 : zoom));
    observer.observe(pane);
    photoViewer.addEventListener('close',() => observer.disconnect(),{once:true});
    image.addEventListener('click',event => { if (fitted) resize(Math.max(1,zoom*2),event); });
    // Touch scrolling is native. Mouse users can drag the page in either direction.
    image.addEventListener('pointerdown',event => {
      if (fitted || event.pointerType !== 'mouse' || event.button !== 0) return;
      image.setPointerCapture(event.pointerId);
      const left = pane.scrollLeft + event.clientX, top = pane.scrollTop + event.clientY;
      image.onpointermove = move => {
        pane.scrollLeft = left - move.clientX;
        pane.scrollTop = top - move.clientY;
      };
      image.onlostpointercapture = () => { image.onpointermove = null; };
    });
  }
  function relationshipRow({term, description}) {
    const row = htmlElement('li', '', 'compare-relationship');
    row.append(htmlElement('strong', term), description.slice(term.length));
    return row;
  }
  function renderRelationshipBatch(container, state, batchSize = 60) {
    const {labels} = state;
    if (state.rendered >= labels.length) return;
    const end = Math.min(labels.length, state.rendered + batchSize);
    const fragment = document.createDocumentFragment();
    for (let i = state.rendered; i < end; i++) fragment.append(relationshipRow(labels[i]));
    container.append(fragment);
    state.rendered = end;
  }
  const kinshipDialogState = {labels:[], rendered:0};
  const compareListState = {labels:[], rendered:0};
  kinshipViewer.addEventListener('scroll', () => {
    if (kinshipDialogState.rendered < kinshipDialogState.labels.length
        && kinshipViewer.scrollTop + kinshipViewer.clientHeight >= kinshipViewer.scrollHeight - 240) {
      renderRelationshipBatch(kinshipList, kinshipDialogState);
    }
  }, {passive:true});
  function openRelationships(trigger, anchor, id, labels) {
    hideRelationshipTooltip();
    kinshipViewer.querySelector('h2').textContent = uiMessage('All relationships ({0})', labels.length);
    kinshipViewer.querySelector('#kinship-pair').textContent = personName(id) + ui(' relative to ') + personName(anchor);
    kinshipList.replaceChildren();
    kinshipDialogState.labels = labels;
    kinshipDialogState.rendered = 0;
    renderRelationshipBatch(kinshipList, kinshipDialogState);
    trigger.focus({preventScroll:true});
    kinshipViewer.showModal();
    kinshipViewer.scrollTop = 0;
  }
  function relationshipsButton(anchor, id, labels) {
    const button = htmlElement('button', uiMessage('All relationships ({0})', labels.length));
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    button.onclick = () => openRelationships(button, anchor, id, labels);
    return button;
  }
  for (const [dialog,body] of [[photoViewer,photoBody],[familyViewer,familyBody],[kinshipViewer,kinshipList]]) {
    dialog.addEventListener('close', () => { if (!dialog.open) body.replaceChildren(); });
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)
        dialog.close();
    });
  }
  function openItem(trigger) {
    if (trigger.classList.contains('pedigree') || trigger.classList.contains('fan-cell')) openPedigreePerson(trigger);
    else if (trigger.classList.contains('kinship-button')) {
      const card = trigger.closest('.person');
      const id = card.dataset.person || card.id;
      openRelationships(trigger, branchOption.value, id, labelsFor(branchOption.value, id));
    } else if (trigger.hasAttribute('data-family')) openFamily(trigger);
    else openPhoto(trigger);
  }
  document.addEventListener('keydown', event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const trigger = event.target.closest('image[data-photo], .record-link, [data-family], .kinship-button, .person.pedigree, .person.fan-cell');
    if (!trigger) return;
    event.preventDefault();
    if (!event.repeat) openItem(trigger);
  });
  document.addEventListener('click', event => {
    const jump = event.target.closest('.place-link, .collection-jump');
    if (jump && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      const target = document.getElementById(jump.getAttribute('href').slice(1));
      if (!target) return;
      tour?.end();
      if (main.matches('.filtered, .compact-view')) {
        main.querySelector('.branch-collection')?.classList.remove('branch-collection');
        target.closest('.collection')?.classList.add('branch-collection');
      }
      for (const dialog of [photoViewer,familyViewer,albumPanel]) if (dialog?.open) dialog.close();
      target.focus({preventScroll:true});
      target.scrollIntoView();
      if (location.hash !== '#'+target.id) location.hash = target.id;
      event.preventDefault();
      return;
    }
    const item = event.target.closest('[data-photo], [data-family], .kinship-button');
    if (item && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      openItem(item);
      return;
    }
    const more = event.target.closest('.more-photos');
    if (more) return toggleBiographyPhotos(more, more.getAttribute('aria-expanded') === 'true');
    const link = event.target.closest('.gallery-link');
    if (!link) return;
    const targetId = link.hash.slice(1);
    if (tour) {
      if (!document.getElementById(targetId) && !model.personProfileIds?.has(targetId)) return;
      event.preventDefault();
      showPersonDetails(targetId.slice('profile-'.length),link);
      return;
    }
    ensureBiographies();
    const gallery = document.getElementById(targetId);
    if (!gallery) return;
    gallery.closest('#biographies').open = true;
    gallery.open = true;
  });
  let svg;
  const stage = viewport.querySelector('.stage');
  const {options, archive, privateEdition} = model;
  const fullGraph = treeKinshipGraph(model);
  const familyView = {graph:fullGraph, ...diagramFamilies(model)};
  const hasFamilyParents = fullGraph.familyParents.size > 0;
  let diagramView = familyView, lineageView, documentedView;
  const peopleOptions = new Map(options.map(option => [option.value, option]));
  const peopleById = model.peopleById || new Map(model.people.map(person => [person.id, person]));
  const personName = id => peopleOptions.get(id)?.dataset.name;
  const searchGroup = document.querySelector('.person-search');
  const search = searchGroup.querySelector('input');
  const suggestions = searchGroup.querySelector('.person-suggestions');
  const compareToggle = document.querySelector('#compare-toggle');
  const compareControls = document.querySelector('#compare-controls');
  const compareStatus = document.querySelector('#compare-status');
  const compareRelationships = document.querySelector('#compare-relationships');
  const compareCollapse = document.querySelector('#compare-collapse');
  const compareScope = document.querySelector('#compare-scope');
  const compareAncestors = document.getElementById('compare-ancestors');
  const compareOptions = [null, null];
  const descendantControls = ['first','second'].map(side => document.getElementById('compare-'+side+'-descendants'));
  let selected = model.initialPerson || '', visiblePeople = null, tracing = false;
  const count = document.querySelector('#tree-count');
  function fullCount() {
    return countLabel(model.people.length, 'person') + ', ' + countLabel(model.families.length, 'family');
  }
  function updateEdition() {
    document.querySelector('.viewer-edition').textContent = Array.isArray(edition)
      ? uiNames(edition.map(label => ui(label))) : ui(edition);
    if (model.matched) {
      const {people, families} = model.matched;
      document.querySelector('#matched-count').textContent = uiMessage('Shared across files – {0}',
        countLabel(people, 'person') + ', ' + countLabel(families, 'family'));
    }
    const warning = document.getElementById('parentage-warning');
    warning.hidden = !fullGraph.conflicts.length;
    warning.querySelector('ul').replaceChildren(...fullGraph.conflicts.map(([parent,child]) =>
      htmlElement('li',personName(parent) + ' → ' + personName(child))));
    if (!privateEdition) document.querySelector('.display-row .legend').textContent = ui('Names only');
  }
  updateEdition();
  count.textContent = fullCount();
  const branchStatus = document.querySelector('#branch-status');
  const filter = document.querySelector('#filter-branch'), clear = document.querySelector('#clear-branch');
  const strictFilter = document.querySelector('#filter-strict-branch');
  const directFilter = document.querySelector('#filter-direct');
  const directions = document.querySelectorAll('[data-direction]');
  const generationControl = document.getElementById('generation-control');
  const generationSlider = document.getElementById('generations');
  const expandLine = document.getElementById('expand-line');
  let generationLimit = 3, expandedLines = [];
  const directOptions = Array.from(directFilter.options).slice(1);
  const directLabel = degree => ui(degree ? 'Direct line + ' + degree : 'Direct line');
  const lineageButtons = Array.from(document.querySelectorAll('[data-lineage]'));
  const lineageLabels = new Map(lineageButtons.map(button => [button.dataset.lineage, button.textContent]));
  const lineageLegend = document.querySelector('#lineage-legend');
  const kinshipLegend = document.querySelector('#kinship-legend');
  const kinshipNote = kinshipLegend.lastElementChild;
  let legendAnchor = null;
  const showPartners = document.querySelector('#show-partners');
  const showPortraits = document.querySelector('#show-portraits');
  const showArms = document.querySelector('#show-arms');
  const showRecords = document.querySelector('#show-records');
  const recordThumbnails = document.querySelector('#record-thumbnails');
  const recordIndex = treeRecordIndex(model);
  const recordMode = () => !showRecords.checked ? 'off' : recordThumbnails.checked ? 'thumbnails' : 'icons';
  function setRecordMode(mode) {
    const value = mode ?? 'thumbnails';
    showRecords.checked = value === 'icons' || value === 'thumbnails';
    recordThumbnails.checked = value !== 'icons';
  }
  const hideAddresses = document.getElementById('hide-addresses');
  const mapHideAddresses = document.getElementById('map-hide-addresses');
  const filterAddresses = gedcomAddressFilter(model);
  for (const control of [hideAddresses,mapHideAddresses]) {
    control.parentElement.hidden = !filterAddresses;
    control.checked = Boolean(model.preset?.hide_addresses || model.initialMap?.hide_addresses);
  }
  async function setHideAddresses(hidden) {
    hideAddresses.checked = mapHideAddresses.checked = hidden;
    hideAddresses.disabled = mapHideAddresses.disabled = true;
    try {
      filterAddresses(hidden);
      await refreshViewer();
    } finally {
      hideAddresses.disabled = mapHideAddresses.disabled = false;
    }
  }
  hideAddresses.onchange = () => setHideAddresses(hideAddresses.checked);
  const imageTypes = new Set();
  for (const record of [...model.people,...model.families]) {
    for (const item of record.media) {
      if ((item.mediaKey || item.url) && !item.pdf && !item.downloadOnly && !item.story && item.role !== 'story' && item.role !== 'document') {
        imageTypes.add(item.role === 'arms' ? 'arms' : 'portraits');
      }
    }
    if (imageTypes.size === 2) break;
  }
  // Follow the view's default until the reader chooses a portrait setting.
  let portraitPreference = null;
  const visibleImages = view => ({
    portraits: portraitPreference ?? view === 'detailed',
    arms: showArms.checked,
    recordMode: view === 'detailed' && recordIndex.size ? recordMode() : 'off'
  });
  const kinshipColors = document.querySelector('#kinship-colors');
  const whiteBackground = document.querySelector('#white-background');
  const allCardRelationships = document.querySelector('#all-card-relationships');
  const roundedBranches = document.querySelector('#rounded-branches');
  const diagonalBranches = document.querySelector('#diagonal-branches');
  const junctionDots = document.querySelector('#junction-dots');
  const compactLayout = document.querySelector('#compact-layout');
  const layoutPicker = document.querySelector('#tree-layout');
  const fanOption = layoutPicker.querySelector('option[value="fan"]');
  const fontPicker = document.querySelector('#tree-font');
  const alignTips = document.querySelector('#align-tips');
  const isPedigree = () => layoutPicker.value === 'pedigree';
  const isFan = () => layoutPicker.value === 'fan';
  const fanLegend = document.getElementById('fan-legend');
  const fanLimitNote = document.getElementById('fan-limit-note');
  const fanHint = document.getElementById('fan-hint');
  let fanLimitCache = null;
  function fanLimitFor(rootId) {
    if (!rootId) return null;
    if (fanLimitCache?.id === rootId && fanLimitCache.view === diagramView) return fanLimitCache.info;
    const info = buildFanSlots(rootId, model.people, diagramView.families, {
      generations: 'all', challenged: diagramView.challenged
    });
    fanLimitCache = {id: rootId, view: diagramView, info};
    return info;
  }
  const widthControl = document.querySelector('#tree-width-control');
  const widthSlider = document.querySelector('#tree-width');
  const widthValue = document.querySelector('#tree-width-value');
  const oldestAtBottom = document.querySelector('#oldest-at-bottom');
  const flipHorizontal = document.querySelector('#flip-horizontal');
  const noHighlights = new Map();
  // Separate families share a timeline even in the default view.
  const birthYears = wildwoodBirthYears(archive);
  let highlights = new Map();
  const relationshipTooltip = document.querySelector('#relationship-tooltip');
  let relationshipAnchor = null, hoveredCard = null, hoverKinship = noHighlights;
  const percentFormat = () => new Intl.NumberFormat(viewerLanguage, {style:'percent', maximumSignificantDigits:4});
  let dnaPercent = percentFormat();
  const recent = document.querySelector('#recent-only'), recentLegend = document.querySelector('#recent-legend');
  const viewPicker = document.querySelector('#view-mode'), toggle = document.querySelector('#toggle-info');
  document.querySelectorAll('.save-picker').forEach(setupSavePicker);
  const saveAs = document.querySelector('#save-as');
  const pdfStatus = document.querySelector('#pdf-status'), svgStatus = document.querySelector('#svg-status');
  const exportContent = document.querySelector('#export-content');
  const exportAppendix = document.querySelector('#export-appendix');
  const appendixImages = document.querySelector('#appendix-images');
  function currentBiographies() {
    return selectedBiographies(svg,model,displayGraph || (lineage && lineageGraph(lineage)));
  }
  function updateExportAppendix() {
    const available = privateEdition && !isPedigree() && !isFan() && canAppendProfiles(exportContent.value, viewPicker.value);
    exportAppendix.parentElement.hidden = !available;
    if (!available) exportAppendix.checked = false;
    appendixImages.parentElement.hidden = !exportAppendix.checked ||
      !currentBiographies().some(profile => profile.notes.some(note => note.media.some(item => item.mediaKey || item.url)));
  }
  exportAppendix.onchange = exportContent.onchange = updateExportAppendix;
  const fitButton = document.querySelector('#fit');
  const minus = document.querySelector('#minus'), plus = document.querySelector('#plus');
  const scrollControl = document.querySelector('#tree-scroll');
  const horizontalScroll = document.querySelector('#tree-scroll-position');
  let branchOption = null, scope = 'branch', lineage = null, comparison = null;
  let directSelection = null, directDegree = 0, expandedDirect = null, displayGraph = null;
  let branchDrawing = null, exporting = false;
  const allPersonIds = new Set(options.map(option => option.value));
  const withoutDeathSet = new Set(options.filter(option => option.dataset.withoutDeath === '1').map(option => option.value));
  let zoom = 1, overview = true, drag = null, dragged = false;
  const control = id=>document.getElementById(id);
  const tracePath=control('trace-path'), autoDetail=control('auto-detail');
  const generationLabels=control('generation-labels'), showMinimap=control('show-minimap');
  const mini=treeOverview(viewport,showMinimap);
  const foldButton=control('fold-branch'), unfoldAll=control('unfold-all');
  const sizeDefaults={card_width:0,horizontal_gap:0,vertical_gap:0,text_size:100,max_photos:3};
  const sizeInputs=Object.keys(sizeDefaults).map(key=>[key,control(key.replaceAll('_','-'))]);
  const sizeSettings=()=>Object.fromEntries(sizeInputs.map(([key,input])=>[key,input.value==='' ? sizeDefaults[key] : input.valueAsNumber]));
  const readingSettings=()=>({...sizeSettings(),generation_labels:generationLabels.checked,
    auto_detail:autoDetail.checked,minimap:showMinimap.checked,trace_path:tracePath.checked});
  function setReading(settings={}) {
    for (const [key,input] of sizeInputs) {
      const value=settings[key] ?? sizeDefaults[key];
      input.value=key==='card_width' && !value ? '' : value;
    }
    generationLabels.checked=settings.generation_labels ?? true;
    autoDetail.checked=Boolean(settings.auto_detail && privateEdition);
    showMinimap.checked=settings.minimap ?? true;
    tracePath.checked=settings.trace_path ?? true;
  }
  let folds=new Set(), restoreFolds=null, unfoldedGraph, branchLookup, highlighted;
  function fullDiagram() {
    return unfoldedGraph ??= displayGraph || (lineage ? lineageGraph(lineage) : computeBranch(null,'branch',false));
  }
  function branchTools() {
    return branchLookup ??= branchIndex(fullDiagram(),branchOption?.value,allPersonIds,
      comparison ? compareOptions.map(o=>o.value) : [],diagramView.challenged);
  }
  function updateFoldControls() {
    if (isFan()) {
      foldButton.hidden = unfoldAll.hidden = control('fold-actions').hidden = true;
      return;
    }
    const total=selected && (folds.has(selected) || selected!==branchOption?.value) && branchTools().ranges.get(selected)?.count;
    foldButton.hidden=!total;
    foldButton.textContent=folds.has(selected) ? ui('Unfold branch')
      : ui('Fold branch')+(total ? ' ('+total+')' : '');
    unfoldAll.hidden=!folds.size;
    control('fold-actions').hidden=!total && !folds.size;
  }
  async function toggleFold(id) {
    navigation.remember();
    const card=id && svg.querySelector('#'+CSS.escape(id));
    const offset=card && cardOffset(card), scale=zoom, wasOverview=overview;
    const next=new Set(folds);
    if (!id) next.clear();
    else if (!next.delete(id)) next.add(id);
    restoreFolds=next;
    const trace=tracing;
    await changeScope(branchOption,id || selected,scope,comparison,directDegree);
    if (wasOverview) fit();
    else if (card) {
      overview=false;
      resize(scale);
      restoreCardOffset(card,offset);
    }
    if (trace) traceConnections(true);
  }
  foldButton.onclick=()=>toggleFold(selected);
  unfoldAll.onclick=()=>toggleFold(null);
  function applyReading() {
    cardCache.clear();
    return changeLayout.call(fontPicker);
  }
  for (const [key,input] of sizeInputs) input.onchange=()=>{
    if (!input.checkValidity() || (!input.value && key!=='card_width')) {
      input.value=key==='card_width' ? '' : sizeDefaults[key];
    }
    return applyReading();
  };
  generationLabels.onchange=autoDetail.onchange=applyReading;
  showMinimap.onchange=()=>{mini.schedule();navigation.save();};
  tracePath.onchange=()=>{traceConnections(Boolean(selected));navigation.save();};
  control('reset-reading').onclick=()=>{setReading();return applyReading();};
  viewport.addEventListener('keydown',event=>{
    if (event.target.closest('.fold-count') && ['Enter',' '].includes(event.key)) {
      event.preventDefault();
      toggleFold(event.target.closest('.person').id);
    }
  });
  function fitScale() {
    const {width, height} = svg.viewBox.baseVal;
    return Math.min(1, (viewport.clientWidth-10)/width, (viewport.clientHeight-10)/height);
  }
  function alignKinshipLegend() {
    if (!legendAnchor) return;
    const left = legendAnchor.getBoundingClientRect().left - viewport.getBoundingClientRect().left;
    // Leave room for labels even when zooming or panning past the first card.
    kinshipLegend.style.paddingLeft = Math.max(0, Math.min(left, viewport.clientWidth - 160)) + 'px';
  }
  function syncHorizontalScroll() {
    alignKinshipLegend();
    const overflow = viewport.scrollWidth - viewport.clientWidth;
    scrollControl.hidden = overflow <= 1;
    if (scrollControl.hidden) return;
    // Keep keyboard steps useful on both small and very wide diagrams.
    const steps = Math.ceil(overflow / 32);
    const progress = Math.max(0, Math.min(1, viewport.scrollLeft / overflow));
    horizontalScroll.max = steps;
    horizontalScroll.value = Math.round(steps * progress);
    horizontalScroll.setAttribute('aria-valuetext', Math.round(100 * progress) + ' %');
  }
  horizontalScroll.oninput = () => {
    viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth)
      * horizontalScroll.valueAsNumber / Number(horizontalScroll.max);
  };
  viewport.addEventListener('scroll', syncHorizontalScroll, {passive:true});
  function maxZoom() {
    if (!svg?.classList.contains('fan-chart')) return 3;
    const minFont = Math.max(0.04, Number(svg.dataset.fanMinFont || 8));
    return Math.max(6, Math.min(350, Math.ceil(16 / minFont)));
  }
  function resize(scale) {
    const {width, height} = svg.viewBox.baseVal;
    const limit = maxZoom();
    zoom = Math.max(fitScale()/2, Math.min(limit, scale));
    applyZoomDetail(svg,zoom,autoDetail.checked && !isPedigree() && !isFan());
    mini.schedule();
    svg.style.width = (width*zoom)+'px';
    svg.style.height = (height*zoom)+'px';
    svg.style.maxWidth = 'none';
    document.querySelector('#level').value = Math.round(zoom*100)+' %';
    minus.disabled = zoom <= fitScale()/2; plus.disabled = zoom >= limit;
    syncHorizontalScroll();
  }
  function fit() {
    overview = true;
    resize(fitScale());
    viewport.scrollTo(0,0);
  }
  const treeControls = document.getElementById('tree-controls');
  const controlsToggle = document.getElementById('demo-controls');
  controlsToggle.onclick = () => {
    // Keep the same part of a zoomed tree in view as the viewport changes height.
    const centerY = viewport.scrollTop + Math.min(viewport.clientHeight, svg.getBoundingClientRect().height) / 2;
    const collapsed = treeControls.classList.toggle('collapsed');
    controlsToggle.setAttribute('aria-expanded', String(!collapsed));
    if (overview) return fit();
    resize(zoom);
    viewport.scrollTop = centerY - viewport.clientHeight / 2;
  };
  function parseTranslate(element) {
    const raw = element?.getAttribute?.('transform');
    if (!raw) return null;
    const match = /translate\(\s*([+-]?\d*\.?\d+(?:e[+-]?\d+)?)(?:[\s,]+([+-]?\d*\.?\d+(?:e[+-]?\d+)?))?\s*\)/i.exec(raw);
    return match ? [Number(match[1]), Number(match[2] || 0)] : null;
  }
  function cardUserPosition(card, panelOffsets) {
    if (card.dataset?.cx !== undefined && card.dataset?.cy !== undefined) {
      return [Number(card.dataset.cx), Number(card.dataset.cy)];
    }
    const local = parseTranslate(card);
    if (!local) return null;
    let px = 0, py = 0;
    let ancestor = card.parentElement;
    while (ancestor && ancestor !== svg) {
      let off = panelOffsets.get(ancestor);
      if (off === undefined) {
        off = parseTranslate(ancestor) || null;
        panelOffsets.set(ancestor, off);
      }
      if (off) { px += off[0]; py += off[1]; }
      ancestor = ancestor.parentElement;
    }
    return [px + local[0], py + local[1]];
  }
  function nearestCard(box) {
    const centerX = box.left + box.width / 2, centerY = box.top + box.height / 2;
    const {clientWidth, clientHeight} = viewport;
    const svgBox = svg.getBoundingClientRect();
    const vb = svg.viewBox?.baseVal;
    const useUserSpace = Boolean(vb?.width && vb?.height && svgBox.width && svgBox.height);
    const scaleX = useUserSpace ? svgBox.width / vb.width : 1;
    const scaleY = useUserSpace ? svgBox.height / vb.height : 1;
    const targetX = useUserSpace ? vb.x + (centerX - svgBox.left) / scaleX : centerX;
    const targetY = useUserSpace ? vb.y + (centerY - svgBox.top) / scaleY : centerY;
    const normX = useUserSpace ? clientWidth / scaleX : clientWidth;
    const normY = useUserSpace ? clientHeight / scaleY : clientHeight;
    const panelOffsets = new Map();
    let closest, best = Infinity;
    for (const card of svg.querySelectorAll('.person[id]')) {
      let distance;
      const pos = useUserSpace ? cardUserPosition(card, panelOffsets) : null;
      if (pos) {
        distance = Math.hypot((pos[0] - targetX) / normX, (pos[1] - targetY) / normY);
      } else {
        const bounds = card.getBoundingClientRect();
        distance = Math.hypot((bounds.left + bounds.width / 2 - centerX) / clientWidth,
          (bounds.top + bounds.height / 2 - centerY) / clientHeight);
      }
      if (distance < best) {
        closest = card;
        best = distance;
      }
    }
    return closest;
  }
  function centerTree() {
    overview = false;
    resize(1);
    const closest = nearestCard(svg.getBoundingClientRect());
    if (closest) centerOn(closest);
    syncHorizontalScroll();
  }
  function zoomAt(scale, x, y) {
    overview = false;
    const before = svg.getBoundingClientRect();
    const px = (x-before.left)/zoom, py = (y-before.top)/zoom;
    resize(scale);
    const after = svg.getBoundingClientRect();
    viewport.scrollBy(after.left + px*zoom - x, after.top + py*zoom - y);
  }
  function step(factor) {
    const r=viewport.getBoundingClientRect();
    zoomAt(zoom*factor,r.left+viewport.clientWidth/2,r.top+viewport.clientHeight/2);
  }
  // Grow only the generations that need room. Positions are always derived
  // from the original drawing, so repeated opening and closing is reversible.
  function disclosureGeometry(drawing) {
    const disclosures = Array.from(drawing.querySelectorAll('.card-info'));
    if (!disclosures.length) return null;
    const view = drawing.viewBox.baseVal;
    const initialHeight = view.height;
    const inverted = drawing.hasAttribute('data-inverted');
    function position(group) {
      const matrix = group.transform.baseVal.getItem(0).matrix;
      return {x:matrix.e, y:matrix.f};
    }
    function move(group, x, y) {
      group.setAttribute('transform','translate('+x+' '+y+')');
    }
    let panels = null;
    function buildPanels() {
      return Array.from(drawing.children, panel => {
        const items = Array.from(panel.children, node => {
          switch (node.localName) {
            case 'g': {
              const {x,y} = position(node);
              const anchor = Number(node.dataset.unionY ?? y);
              return shift => move(node,x,y+shift(anchor));
            }
            case 'path': {
              const path = node.getAttribute('d');
              // A curved branch can span rows that expand independently.
              if (path.includes('C')) {
                const [x1,y1,ax,ay,bx,by,x2,y2] = path.slice(1).split(/[C ]/).map(Number);
                return (shift, entryOffsets) => {
                  const start = y1 + shift(y1), end = y2 + shift(y2) + (entryOffsets.get(x2+','+y2) || 0);
                  const scale = (end-start)/(y2-y1);
                  node.setAttribute('d', 'M'+x1+' '+start+'C'+ax+' '+(start+(ay-y1)*scale)
                    +' '+bx+' '+(start+(by-y1)*scale)+' '+x2+' '+end);
                };
              }
              // Move each straight segment of a bridged diagonal with its
              // row. The arcs are relative and keep their original size.
              return (shift, entryOffsets) => node.setAttribute('d',path.replace(/([ML])([^ ]+) ([-+.\de]+)|V([-+.\de]+)/g,
                (match,command,x,y,end,index) => {
                  if (end !== undefined) return 'V'+(+end+shift(+end));
                  const entry = command === 'L' && index+match.length === path.length;
                  const offset = entry ? entryOffsets.get(x+','+y) || 0 : 0;
                  return command+x+' '+(+y+shift(+y)+offset);
                }));
            }
            case 'line': {
              const y1 = Number(node.getAttribute('y1')), y2 = Number(node.getAttribute('y2'));
              const x1 = Number(node.getAttribute('x1')), x2 = Number(node.getAttribute('x2'));
              const diagonal = x1 !== x2 && y1 !== y2;
              return (shift, entryOffsets) => {
                node.setAttribute('y1', y1 + shift(y1));
                const offset = diagonal ? entryOffsets.get(x2 + ',' + y2) || 0 : 0;
                node.setAttribute('y2', y2 + shift(y2) + offset);
              };
            }
            default: {
              const attr = node.localName === 'circle' ? 'cy' : 'y';
              const y = Number(node.getAttribute(attr));
              return shift => node.setAttribute(attr,y+shift(y));
            }
          }
        });
        const entries = Array.from(panel.querySelectorAll('.card-info'), details => {
          const card = details.closest('.person'), rect = card.querySelector('rect');
          const {x, y} = position(card), height = rect.height.baseVal.value;
          return {details, rect, body:details.parentNode, content:card.querySelector('.card-content'),
                  ancestors:card.querySelector('.ancestor-group'), row:Number(card.dataset.rowEdge), height,
                  entry:x+','+(y+(inverted ? 1 : -1)*(height/2+Number(card.dataset.ancestorHeight || 0))),
                  summaryHeight:details.parentNode.height.baseVal.value};
        });
        return {panel, ...position(panel), items, entries};
      });
    }
    function update(expanded = true) {
      panels ??= buildPanels();
      const panelRows = new Map();
      for (const {y, items, entries} of panels) {
        const growth = new Map(), entryOffsets = new Map();
        for (const {details, rect, body, content, ancestors, row, height, summaryHeight, entry} of entries) {
          const extra = expanded && details.open ? Math.max(0,details.offsetHeight+2-summaryHeight) : 0;
          body.setAttribute('height',summaryHeight+extra);
          // Grow toward the ancestors, keeping the edge facing the children fixed.
          const offset = inverted ? 0 : -extra;
          rect.setAttribute('y',offset-height/2);
          rect.setAttribute('height',height+extra);
          move(content,0,offset);
          if (ancestors) positionAncestors(ancestors, height/2 + extra, inverted);
          growth.set(row,Math.max(growth.get(row) || 0,extra));
          if (extra) entryOffsets.set(entry, inverted ? extra : -extra);
        }
        function shift(at) {
          let dy = 0;
          // With ancestors below, the row ends at this edge and only later rows shift.
          for (const [edge,extra] of growth) if (inverted ? at > edge : at >= edge) dy += extra;
          return dy;
        }
        for (const update of items) update(shift, entryOffsets);
        panelRows.set(y, Math.max(panelRows.get(y) || 0,shift(Infinity)));
      }
      let total = 0;
      const offsets = new Map();
      for (const [y,extra] of panelRows) { offsets.set(y,total); total+=extra; }
      for (const {panel,x,y} of panels) move(panel,x,y+offsets.get(y));
      view.height = initialHeight+total;
      drawing.setAttribute('height',view.height);
      if (drawing===svg) mini.redraw(drawing);
    }
    return {disclosures, update};
  }
  function disclosureLayout(drawing) {
    const geometry = disclosureGeometry(drawing);
    if (!geometry) return null;
    const {disclosures, update} = geometry;
    let anchor = null, hasExpanded = false;
    function rememberAnchor(node) {
      if (overview || !node) return;
      const box = node.getBoundingClientRect(), frame = viewport.getBoundingClientRect();
      if (box.bottom >= frame.top && box.top <= frame.bottom &&
          box.right >= frame.left && box.left <= frame.right) anchor = {node, top:box.top};
    }
    const observer = new ResizeObserver(scheduleLayout);
    function syncOpenDisclosures() {
      let anyOpen = false;
      for (const details of disclosures) {
        if (details.open) {
          anyOpen = true;
          populateCardDisclosure(details, model.biographies, linkPlaces);
          observer.observe(details);
        } else {
          observer.unobserve(details);
        }
      }
      return anyOpen;
    }
    function syncToggleButton(allOpen) {
      toggle.textContent = ui(allOpen ? 'Hide details' : 'Show details');
      toggle.setAttribute('aria-expanded',String(allOpen));
    }
    function layoutInfo() {
      if (svg !== drawing) return;
      const anyOpen = syncOpenDisclosures();
      if (!anyOpen && !hasExpanded) {
        syncToggleButton(false);
        return;
      }
      hasExpanded = anyOpen;
      update();
      if (overview) fit(); else resize(zoom);
      if (anchor) {
        viewport.scrollBy(0,anchor.node.getBoundingClientRect().top-anchor.top);
        anchor = null;
      }
      syncToggleButton(anyOpen && disclosures.every(d=>d.open));
    }
    let pending = false;
    function scheduleLayout() {
      if (pending) return;
      pending = true;
      requestAnimationFrame(()=>{pending=false;layoutInfo()});
    }
    drawing.addEventListener('click', event => {
      const summary = event.target.closest('.card-info > summary');
      if (summary) rememberAnchor(summary);
    });
    drawing.addEventListener('toggle', event => {
      const details = event.target;
      if (!details.classList?.contains('card-info')) return;
      if (details.open) {
        populateCardDisclosure(details, model.biographies, linkPlaces);
        observer.observe(details);
      } else {
        observer.unobserve(details);
      }
      scheduleLayout();
    }, true);
    return {
      disclosures, layoutInfo,
      copyCollapsed() {
        if (!hasExpanded && !disclosures.some(d => d.open)) return drawing.cloneNode(true);
        update(false);
        try {
          return drawing.cloneNode(true);
        } finally {
          update();
        }
      },
      start() {
        toggle.onclick = () => {
          rememberAnchor(drawing.querySelector('.selected .name'));
          const open = !disclosures.every(d=>d.open);
          for (const details of disclosures) details.open = open;
          layoutInfo();
        };
        layoutInfo();
      },
      stop() {
        observer.disconnect();
        anchor = null;
      }
    };
  }
  const layouts = new WeakMap();
  function showDrawing(drawing, centered) {
    hideRelationshipTooltip();
    layouts.get(svg)?.stop();
    svg = drawing;
    mini.redraw(svg);
    if (stage.firstElementChild !== svg) stage.replaceChildren(svg);
    overview = !centered;
    if (!layouts.has(svg)) layouts.set(svg, disclosureLayout(svg));
    const layout = layouts.get(svg);
    toggle.hidden = !layout;
    toggle.onclick = null;
    layout?.start();
    const card = selected ? svg.querySelector('#' + CSS.escape(selected)) : null;
    selectPerson(card);
    applyBackground();
    applyKinshipColors(true);
    if (centered) centerTree();
    else {
      fit();
      if (!tour && !isFan() && branchOption && !comparison && card && fitScale() < 0.25) zoomToCard(card);
    }
  }
  function applyBackground() {
    viewport.classList.toggle('white-background', whiteBackground.checked);
    svg.classList.toggle('white-background', whiteBackground.checked);
  }
  whiteBackground.checked = whiteBackground.defaultChecked;
  whiteBackground.onchange = applyBackground;
  function applyKinshipColors(skipAlign = false) {
    main.classList.toggle('kinship-colors', kinshipColors.checked);
    svg.classList.toggle('monochrome', !kinshipColors.checked);
    if (isFan()) {
      kinshipLegend.hidden = true;
      legendAnchor = null;
      fanLegend.hidden = false;
      for (const sample of fanLegend.querySelectorAll('.kinship-sample')) sample.hidden = !kinshipColors.checked;
      return;
    }
    fanLegend.hidden = true;
    fanLimitNote.hidden = true;
    const shown = highlightKinship(svg, kinshipColors.checked ? highlights : noHighlights);
    if (diagramView.challenged.size && svg.querySelector('.link.challenged')) shown.add('challenged');
    kinshipLegend.hidden = !shown.size;
    for (const kind of ['ancestor', 'descendant', 'blood', 'challenged']) {
      kinshipLegend.querySelector('.kinship-' + kind).hidden = !shown.has(kind);
    }
    kinshipNote.hidden = !shown.has('ancestor');
    legendAnchor = kinshipLegend.hidden ? null : treeLeftmostCard(svg).rect;
    if (legendAnchor) {
      if (svg.hasAttribute('data-inverted')) scrollControl.after(kinshipLegend);
      else viewport.before(kinshipLegend);
      if (skipAlign !== true) alignKinshipLegend();
    }
  }
  kinshipColors.checked = kinshipColors.defaultChecked;
  kinshipColors.onchange = applyKinshipColors;
  function traceConnections(enabled) {
    if (isFan() || svg?.classList.contains('fan-chart')) {
      tracing = false;
      return;
    }
    tracing = enabled && Boolean(selected);
    svg.classList.remove('reference-path');
    const path=tracing && tracePath.checked && branchOption
      ? branchTools().route(branchOption.value,selected,(displayGraph || fullDiagram()).people) : [];
    highlighted=path.length ? selected : null;
    highlightTreeConnections(svg, !highlighted && tracing && selected, diagramView.graph.partners);
    if (highlighted) markReferencePath(svg,path);
  }
  let hoverKinshipAnchor = null;
  function ensureHoverKinship() {
    if (!relationshipAnchor) return noHighlights;
    if (hoverKinshipAnchor !== relationshipAnchor) {
      hoverKinshipAnchor = relationshipAnchor;
      hoverKinship = kinshipHighlights(relationshipAnchor.value, fullGraph);
    }
    return hoverKinship;
  }
  function selectPerson(card, trace = tracing) {
    for (const old of svg.querySelectorAll('.selected')) old.classList.remove('selected');
    selected = card ? card.dataset.person || card.id : '';
    if (card) {
      if (svg.classList.contains('fan-chart')) {
        for (const copy of svg.querySelectorAll('.fan-cell[data-person="' + CSS.escape(selected) + '"]')) {
          copy.classList.add('selected');
        }
      } else {
        card.classList.add('selected');
      }
    }
    traceConnections(trace);
    updateFoldControls();
    fanOption.disabled = Boolean(comparison) || !(branchOption || selected);
    const anchor = branchOption || peopleOptions.get(selected);
    if (anchor !== relationshipAnchor) {
      hideRelationshipTooltip();
      relationshipAnchor = anchor;
      hoverKinshipAnchor = null;
      hoverKinship = noHighlights;
    }
    highlights = branchOption && !comparison ? ensureHoverKinship() : noHighlights;
    if (suggestions.hidden) search.value = peopleOptions.get(selected)?.dataset.pickerName || '';
    const sameAnchor = selected === branchOption?.value;
    filter.disabled = !selected || (sameAnchor && scope === 'branch');
    strictFilter.disabled = !(branchOption || selected) || Boolean(comparison || lineage || directionalScope(scope));
    for (const button of directions) {
      const active = scope === button.dataset.direction;
      button.disabled = !selected || (sameAnchor && active);
      button.setAttribute('aria-pressed',String(active));
    }
    expandLine.disabled = !displayGraph?.direction?.frontier.has(selected);
    updateDirectOptions(selected, sameAnchor);
    tour?.syncDegrees();
    const hideY = selected && !canTraceY(peopleOptions.get(selected));
    for (const button of lineageButtons) {
      button.hidden = hideY && button.dataset.lineage !== 'chrMT';
      button.disabled = button.hidden || !selected || (sameAnchor && scope === button.dataset.lineage);
    }
  }
  async function focusPerson(card, zoom = true) {
    if (!card) return;
    const id = card.dataset.person || card.id;
    const option = peopleOptions.get(id);
    // Clear the old Y arm when the new reference only allows maternal tracing.
    if (lineage && scope !== 'chrMT' && !canTraceY(option)) {
      await changeScope(option, id, scope);
      return svg.querySelector('#' + CSS.escape(id));
    }
    navigation.remember();
    selectPerson(card, true);
    if (zoom) zoomToCard(card);
    navigation.save();
    return card;
  }
  function zoomToCard(card) {
    overview = false;
    resize(Math.max(1, zoom));
    centerOn(card);
  }
  // Start on a readable pair of cards even when the full dynasty spans many screens.
  function focusDemoFamily(card) {
    const pair = familyView.families.find(([partners]) => partners.length === 2 && partners.includes(selected))?.[0];
    const partner = pair && svg.querySelector('#' + CSS.escape(pair.find(id => id !== selected)));
    if (!partner) return zoomToCard(card);
    const a = card.getBoundingClientRect(), b = partner.getBoundingClientRect();
    const span = (Math.max(a.right, b.right) - Math.min(a.left, b.left)) / zoom;
    overview = false;
    resize(Math.min(1, Math.max(.7, (viewport.clientWidth - 20) / span)));
    centerOn(card, partner);
  }
  function centerOn(card, partner) {
    const box=card.getBoundingClientRect(), frame=viewport.getBoundingClientRect();
    const other = partner ? partner.getBoundingClientRect() : box;
    const x = (Math.min(box.left, other.left) + Math.max(box.right, other.right)) / 2;
    viewport.scrollBy(x-frame.left-viewport.clientWidth/2,
                      box.top+Math.min(box.height,viewport.clientHeight-24)/2-frame.top-viewport.clientHeight/2);
  }
  const partnerRoots = partnerBranchRoots(fullGraph, familyView.families);
  function branchRoot(option, mode, useRecent) {
    if (!option || strictFilter.checked || !showPartners.checked || !['branch', 'direct', 'direct-expanded'].includes(mode)) return option;
    const partner = partnerRoots.get(option.value);
    return partner && (!useRecent || withoutDeathSet.has(partner)) ? peopleOptions.get(partner) : option;
  }
  function computeBranch(option, mode, useRecent) {
    return branchKinshipScope(option ? option.value : '', fullGraph, familyView.families, {
      mode, excludeInLaws:strictFilter.checked, generations:generationLimit, expand:expandedLines,
      allPeople: allPersonIds,
      withoutDeath: useRecent ? withoutDeathSet : null
    });
  }
  const cardCache = new Map();
  function collectCardCrops(view, images, peopleFilter, activeGraph = null) {
    if (view === 'pedigree' || view === 'fan' || (!images.portraits && !images.arms)) return [];
    const items = [];
    const maxPhotos = images.maxPhotos ?? sizeSettings().max_photos;
    if (peopleFilter) {
      for (const id of peopleFilter) {
        const person = peopleById.get(id);
        if (!person) continue;
        for (const item of cardImages(person, images.portraits, images.arms, maxPhotos)) {
          if (item.crop && !item.preview) items.push(item);
        }
      }
    } else {
      for (const person of model.people) {
        for (const item of cardImages(person, images.portraits, images.arms, maxPhotos)) {
          if (item.crop && !item.preview) items.push(item);
        }
      }
    }
    const unions = activeGraph?.unions;
    for (const [index, family] of model.families.entries()) {
      if (family.partners.length !== 2 || (unions && !unions.has(index))) continue;
      if (peopleFilter && !family.partners.every(id => peopleFilter.has(id))) continue;
      for (const item of cardImages(family, images.portraits, images.arms, maxPhotos)) {
        if (item.crop && !item.preview) items.push(item);
      }
    }
    return items;
  }
  let cropGeneration = 0;
  function setPendingCropNode(node, url) {
    if (url) {
      if (node.tagName === 'IMG') node.src = url;
      else node.setAttribute('href', url);
    }
    node.removeAttribute('data-crop-pending');
  }
  function hydratePendingCrops(drawing, synchronous = false) {
    if (typeof ensurePhotoCrops !== 'function' || !model.photos?.size) return null;
    const nodes = Array.from(drawing.querySelectorAll('image[data-crop-pending], img[data-crop-pending]'));
    if (!nodes.length) return null;
    const byPhoto = new Map();
    const visibleItems = [], deferredItems = [], readyWrites = [];
    const live = !synchronous && drawing === svg;
    const frame = live ? viewport.getBoundingClientRect() : null;
    const svgBox = live ? svg.getBoundingClientRect() : null;
    const vb = live ? svg.viewBox?.baseVal : null;
    const useUserSpace = Boolean(live && vb?.width && vb?.height && svgBox.width && svgBox.height);
    const scaleX = useUserSpace ? svgBox.width / vb.width : 1;
    const scaleY = useUserSpace ? svgBox.height / vb.height : 1;
    const minUX = useUserSpace ? vb.x + (frame.left - 200 - svgBox.left) / scaleX : 0;
    const maxUX = useUserSpace ? vb.x + (frame.right + 200 - svgBox.left) / scaleX : 0;
    const minUY = useUserSpace ? vb.y + (frame.top - 200 - svgBox.top) / scaleY : 0;
    const maxUY = useUserSpace ? vb.y + (frame.bottom + 200 - svgBox.top) / scaleY : 0;
    const panelOffsets = new Map();
    for (const node of nodes) {
      const id = node.getAttribute('data-crop-pending');
      const item = model.photos.get(id);
      if (!item) { readyWrites.push([node, null]); continue; }
      if (item.preview || item.cropFailed) {
        readyWrites.push([node, item.preview || item.url]);
        continue;
      }
      if (!byPhoto.has(item)) {
        byPhoto.set(item, []);
        if (frame) {
          let inView = false;
          const card = useUserSpace ? node.closest('.person') : null;
          const pos = card ? cardUserPosition(card, panelOffsets) : null;
          if (pos) {
            inView = pos[0] >= minUX && pos[0] <= maxUX && pos[1] >= minUY && pos[1] <= maxUY;
          } else {
            const box = node.getBoundingClientRect();
            inView = box.bottom >= frame.top - 200 && box.top <= frame.bottom + 200 &&
              box.right >= frame.left - 200 && box.left <= frame.right + 200;
          }
          (inView ? visibleItems : deferredItems).push(item);
        } else {
          visibleItems.push(item);
        }
      }
      byPhoto.get(item).push(node);
    }
    for (const [node, url] of readyWrites) setPendingCropNode(node, url);
    const ordered = visibleItems.concat(deferredItems);
    if (!ordered.length) return null;
    const gen = ++cropGeneration;
    return ensurePhotoCrops(ordered, item => {
      const url = item.preview || item.url;
      for (const node of byPhoto.get(item) || []) setPendingCropNode(node, url);
    }, synchronous ? null : () => gen === cropGeneration && drawing === svg);
  }
  function collectBiographyCrops(profiles) {
    const items = [];
    for (const profile of profiles) {
      for (const item of profile.portraits || []) if (item.crop && !item.preview) items.push(item);
      for (const note of profile.notes || []) {
        for (const item of note.media || []) if (item.crop && !item.preview) items.push(item);
      }
    }
    return items;
  }
  let labelAnchor, labelPaths, focusedGraph, focusedPaths, cardIndex;
  const relativeLabels = new Map(), cardPreviews = new Map();
  function labelsFor(anchor, id, collapsed = false) {
    if (comparison && anchor === compareOptions[0].value && id === compareOptions[1].value && id !== anchor) {
      return comparison.labels;
    }
    if (labelAnchor !== anchor) {
      labelAnchor = anchor;
      labelPaths = ancestryPaths(anchor, diagramView.graph, true);
      cardIndex = kinshipCardIndex(anchor,diagramView.graph);
      relativeLabels.clear();
      cardPreviews.clear();
    }
    if (!relativeLabels.has(id)) {
      const sex = peopleOptions.get(id)?.dataset.sex;
      // Restrict cards to the chosen paths. Keyword search can still find
      // relatives elsewhere in the tree using the full pedigree.
      const focused = focusedGraph && displayGraph.people.has(id);
      const graph = focused ? focusedGraph : diagramView.graph;
      const paths = focused ? focusedPaths : labelPaths;
      if (cardIndex && !focused && id !== anchor) {
        if (!cardPreviews.has(id)) {
          cardPreviews.set(id,cardIndex.preview(id,sex,personName,paths));
        }
        const preview = cardPreviews.get(id);
        if (collapsed) return preview;
        if (!preview.length) {
          relativeLabels.set(id, []);
          return [];
        }
        if (!preview[0].more) {
          const single = [{term:preview[0].term, description:preview[0].description}];
          relativeLabels.set(id, single);
          return single;
        }
      }
      const labels = id === anchor ? [{term:ui('Reference person')}]
        : distinctKinshipLabels(kinshipLabels(anchor, id, graph, sex, personName, paths, true))
          .map(({term, description}) => ({term, description}));
      relativeLabels.set(id, labels);
    }
    return relativeLabels.get(id);
  }
  let currentFanData = null;
  function relationshipDrawing(view, images = visibleImages(view)) {
    if (view === 'fan') {
      const cached = currentFanData && currentFanData.id === branchOption.value
        && currentFanData.generations === generationLimit && currentFanData.view === diagramView
        ? currentFanData.data : null;
      const drawing = renderFanChart(branchOption.value, model.people, diagramView.families,
        branchStatus.hidden ? ui('Family tree') : branchStatus.textContent, {
          generations: generationLimit,
          inverted: oldestAtBottom.checked,
          mirrored: flipHorizontal.checked,
          font: fontPicker.value,
          challenged: diagramView.challenged,
          fanData: cached
        });
      if (fontPicker.value) {
        drawing.setAttribute('font-family', fontPicker.value);
        drawing.classList.add('tree-font');
      }
      return drawing;
    }
    const pedigree = view === 'pedigree';
    const font = fontPicker.value;
    const detailed = view === 'detailed';
    const generations=layoutPicker.value==='generations';
    const size=sizeSettings();
    const folded=new Map([...folds].map(id=>[id,branchTools().ranges.get(id)?.count]));
    images={...images,folded,cardWidth:size.card_width,textSize:size.text_size,maxPhotos:size.max_photos};
    const layout = {generations,generationLabels:generationLabels.checked,reference:branchOption?.value,
      horizontalGap:size.horizontal_gap,verticalGap:size.vertical_gap,
      compact:pedigree || (!generations && compactLayout.checked), rounded:!pedigree && roundedBranches.checked,
      diagonal:diagonalBranches.checked, junctionDots:junctionDots.checked,
      inverted:oldestAtBottom.checked, mirrored:flipHorizontal.checked,
      pedigree, alignTips:alignTips.checked, wildwood:layoutPicker.value === 'wildwood',
      treeWidth:widthSlider.valueAsNumber, birthYears, parentGroups:diagramView.parentGroups,
      challenged:diagramView.challenged,
      ancestorRoot: !comparison && (scope === 'direct' || scope === 'ancestors')
        ? branchRoot(branchOption,scope,recent.checked)?.value : null};
    const activeGraph = displayGraph || ((!lineage || generations) && fullDiagram());
    if (images.recordMode && images.recordMode !== 'off') {
      images.records = visibleTreeRecords(recordIndex,activeGraph || lineageGraph(lineage),diagramView,images.recordMode);
    }
    const key = view + (images.records ? '-records-'+images.recordMode : '') + (layout.compact ? '-compact' : '') +
      (images.portraits ? '' : '-no-portraits') + (images.arms ? '' : '-no-arms');
    const endpoints = comparison ? compareOptions.map(option => option.value) : [];
    if (!cardCache.has(key)) {
      cardCache.set(key, model.cards(view, layout.compact, {
        visible:visiblePeople, endpoints, showAll:allCardRelationships.checked, font, images,
        labelsFor:branchOption && !pedigree ? id => labelsFor(branchOption.value, id, !allCardRelationships.checked) : undefined
      }));
      // Keep just the formatted previews between redraws. The shared
      // ancestry calculations can be much larger than the finished tree.
      cardIndex?.clear();
    }
    const cards = cardCache.get(key);
    const sizes = detailed && privateEdition ? new Map() : null;
    let drawing;
    if (activeGraph) {
      const famCards = model.familyCards(activeGraph, view, layout.compact, font, images);
      drawing = renderComparison(activeGraph, endpoints[0], endpoints[1], cards, sizes,
        branchStatus.hidden ? ui('Family tree') : branchStatus.textContent, diagramView.graph.partners, famCards, layout);
    } else {
      drawing = renderLineage(lineage, cards, sizes, lineageLabels.get(scope), layout);
    }
    if (font) {
      drawing.setAttribute('font-family',font);
      drawing.classList.add('tree-font');
    }
    if (pedigree || ((branchOption || comparison) && drawing.querySelector('.kinship-button'))) drawing.setAttribute('role', 'group');
    // Keep the branch reference on both live and export drawings, even
    // when the user has selected a different card to inspect it.
    if (branchOption && !comparison) {
      drawing.querySelector('#' + CSS.escape(branchOption.value))?.classList.add('kinship-reference');
    }
    if (highlighted && branchOption) {
      const path=branchTools().route(branchOption.value,highlighted,(displayGraph || fullDiagram()).people);
      if (path.length) markReferencePath(drawing,path);
    }
    if (autoDetail.checked && !pedigree) addZoomSummaries(drawing,archive?.years);
    linkPlaces(drawing);
    return drawing;
  }
  const profileList = document.querySelector('#biographies');
  let profiles = Array.from(profileList?.querySelectorAll(':scope > details') || []);
  let currentVisibleProfiles = null;
  function syncBiographyVisibility() {
    if (!profiles.length) return;
    const scoped = Boolean(currentVisibleProfiles);
    for (const profile of profiles) {
      const hide = scoped && !currentVisibleProfiles.has(profile.id);
      if (profile.hidden !== hide) profile.hidden = hide;
    }
  }
  function ensureBiographies() {
    if (!profiles.length && model.ensureBiographies) {
      profiles = model.ensureBiographies();
    }
  }
  async function showView({centered = false, sliding = false, focus = false} = {}) {
    const scoped = Boolean(branchOption || recent.checked || folds.size);
    wordInput.placeholder = ui(branchOption ? 'Name or relationship, e.g. cousin…'
      : privateEdition ? 'Name, place, occupation, note…' : 'Name or part of a name…');
    const pedigree = isPedigree(), fan = isFan();
    main.classList.toggle('pedigree-view',pedigree);
    main.classList.toggle('fan-view',fan);
    const rows=layoutPicker.value==='generations';
    compactLayout.parentElement.hidden=pedigree || fan || rows;
    generationLabels.parentElement.hidden=!rows || fan;
    control('reading-options').querySelector('.reading-sizes').hidden=pedigree || fan;
    tracePath.parentElement.hidden=fan;
    autoDetail.parentElement.hidden=pedigree || fan || !privateEdition;
    roundedBranches.parentElement.hidden=pedigree || fan;
    diagonalBranches.parentElement.hidden=fan;
    junctionDots.parentElement.hidden=fan;
    for (const control of [viewPicker,exportContent]) control.parentElement.hidden = pedigree || fan || !privateEdition;
    allCardRelationships.parentElement.hidden = pedigree || fan || !branchOption;
    alignTips.parentElement.hidden = !pedigree || Boolean(lineage && !displayGraph);
    if (lineage && !lineageLegend.hidden) {
      const mirrored = flipHorizontal.checked;
      const paternal = mirrored ? 'Paternal line on the right' : 'Paternal line on the left';
      const maternal = mirrored ? 'Maternal line on the left' : 'Maternal line on the right';
      const captions = [];
      if (scope !== 'chrMT') captions.push(lineage.paternal.length ? (lineage.combined ? paternal : 'Paternal line')
        : 'No recorded paternal ancestors');
      if (scope !== 'chrY') captions.push(lineage.maternal.length ? (lineage.combined ? maternal : 'Maternal line')
        : 'No recorded maternal ancestors');
      if (mirrored) captions.reverse();
      lineageLegend.textContent = captions.map(ui).join(' – ');
    }
    document.querySelector('.display-row .legend').hidden = pedigree || fan;
    document.querySelector('#pedigree-legend').hidden = !pedigree;
    document.querySelector('#pedigree-hint').hidden = !pedigree;
    fanHint.hidden = !fan;
    for (const legend of document.querySelectorAll('.display-row .legend, #kinship-legend, #fan-legend, #fan-limit-note, #fan-hint, #recent-legend, #lineage-legend')) {
      legend.style.fontFamily = fontPicker.value;
    }
    const view = fan ? 'fan' : pedigree ? 'pedigree' : viewPicker.value;
    showPortraits.parentElement.hidden = pedigree || fan || !imageTypes.has('portraits');
    showArms.parentElement.hidden = pedigree || fan || !imageTypes.has('arms');
    showRecords.parentElement.hidden = fan || view !== 'detailed' || !recordIndex.size;
    recordThumbnails.parentElement.hidden = showRecords.parentElement.hidden || !showRecords.checked;
    const images = visibleImages(view);
    showPortraits.checked = images.portraits;
    if (model.preset?.render && typeof ensurePhotoCrops === 'function' && !pedigree && !fan) {
      await ensurePhotoCrops(collectCardCrops(view, images, visiblePeople, displayGraph));
    }
    const simplified = view !== 'detailed';
    const drawing = simplified ? relationshipDrawing(view) : (branchDrawing ??= relationshipDrawing('detailed'));
    main.querySelector('.branch-collection')?.classList.remove('branch-collection');
    main.classList.toggle('compact-view', simplified);
    currentVisibleProfiles = scoped
      ? new Set(Array.from(drawing.querySelectorAll('.gallery-link'), link => link.hash.slice(1)))
      : null;
    syncBiographyVisibility();
    const totalProfiles = model.personProfileIds ? model.personProfileIds.size : profiles.length;
    if (profileList) profileList.hidden = !totalProfiles || (scoped && !currentVisibleProfiles.size);
    const empty = !drawing.querySelector('.person[id]');
    widthControl.hidden = !drawing.querySelector(':scope > [data-adjustable-width]');
    syncWidthValue();
    saveAs.disabled = exporting || empty;
    showDrawing(drawing, centered);
    updateExportAppendix();
    if (focus && selected) focusDemoFamily(drawing.querySelector('.person.selected'));
    if (!model.preset?.render) hydratePendingCrops(drawing);
    wordSearch.refresh(drawing);
    mainPicker.refresh();
    navigation.save(sliding);
  }
  function directScopesFor(id) {
    const excludeInLaws = strictFilter.checked;
    if (directSelection?.id !== id || directSelection.excludeInLaws !== excludeInLaws) {
      directSelection = {id, excludeInLaws, scopes:directKinshipScopes(id, fullGraph, familyView.families, excludeInLaws)};
    }
    return directSelection.scopes;
  }
  function updateDirectOptions(id, sameAnchor) {
    directFilter.disabled = !id;
    directFilter.value = sameAnchor && (scope === 'direct' || expandedDirect) ? String(directDegree) : '';
    const person = peopleOptions.get(id);
    const scopes = id ? directScopesFor(branchRoot(person, 'direct-expanded', false).value) : [];
    directOptions.forEach((option, degree) => {
      const base = scopes[degree];
      const total = base && showPartners.checked
        ? withDocumentedPartnersCount(base, familyView.families) : base?.count;
      option.textContent = directLabel(degree) + (id ? ' (' + total + ')' : '');
    });
    if (id && recent.checked) {
      const g = computeBranch(branchRoot(person, 'direct', true), 'direct', true);
      const visible = showPartners.checked ? withDocumentedPartners(g, familyView.families, withoutDeathSet) : g;
      if (visible.people.has(id)) {
        directOptions[0].textContent = directLabel(0) + ' (' + visible.count + ')';
      }
    }
  }
  function setCompareVisible(visible) {
    compareControls.hidden = !visible;
    compareToggle.setAttribute('aria-expanded', String(visible));
  }
  function expandComparison(expanded) {
    compareCollapse.setAttribute('aria-expanded', String(expanded));
    compareCollapse.textContent = expanded ? ui('Closest only') : uiMessage('All relationships ({0})', comparison.labels.length);
    compareRelationships.scrollTop = 0;
  }
  compareRelationships.addEventListener('scroll', () => {
    if (compareListState.rendered < compareListState.labels.length
        && compareRelationships.scrollTop + compareRelationships.clientHeight >= compareRelationships.scrollHeight - 200) {
      renderRelationshipBatch(compareRelationships, compareListState);
    }
  }, {passive:true});
  compareCollapse.onclick = () => expandComparison(compareCollapse.getAttribute('aria-expanded') !== 'true');
  async function changeScope(option, selection = selected, nextScope = comparison ? 'branch' : scope,
    nextComparison = null, nextDegree = directDegree, direction = null) {
    navigation.remember();
    tracing = false;
    relationshipAnchor = null;
    hideRelationshipTooltip();
    if (isFan() && (!option || nextComparison || nextScope !== 'ancestors')) {
      layoutPicker.value = 'standard';
    }
    if (direction || scope !== nextScope || branchOption !== option) {
      generationLimit = direction?.generations ?? (scope === nextScope ? generationLimit : isFan() ? 'all' : 3);
      expandedLines = direction?.expand || [];
    }
    const fanMode = isFan();
    if (fanMode) {
      showPartners.checked = false;
      recent.checked = false;
      strictFilter.checked = false;
      expandedLines = [];
    }
    folds=fanMode ? new Set() : (restoreFolds ?? (branchOption===option && scope===nextScope && comparison===nextComparison ? folds : new Set()));
    restoreFolds=null;
    unfoldedGraph=branchLookup=null;
    branchOption = option;
    scope = option ? nextScope : 'branch';
    lineage = lineageLabels.has(scope) ? traceLineage(option.value, scope, peopleOptions) : null;
    if (lineage && lineage.scope !== scope) {
      scope = lineage.scope;
      showPartners.checked = false;
    }
    if (!option || nextComparison || lineage || directionalScope(scope)) strictFilter.checked = false;
    directDegree = scope === 'direct-expanded' ? nextDegree : 0;
    // Keep the searched person as the reference for labels, selection and history.
    const root = branchRoot(option, scope, recent.checked && !directDegree);
    expandedDirect = directDegree ? directScopesFor(root.value)[directDegree] : null;
    if (comparison && !nextComparison) setCompareVisible(false);
    const keepCollapsed = comparison && comparison === nextComparison && compareCollapse.getAttribute('aria-expanded') === 'false';
    comparison = nextComparison;
    compareStatus.hidden = !comparison?.description;
    compareRelationships.replaceChildren();
    compareListState.labels = [];
    compareListState.rendered = 0;
    if (comparison?.description) {
      const {labels, description} = comparison;
      if (labels.length) {
        compareListState.labels = labels;
        renderRelationshipBatch(compareRelationships, compareListState);
      } else {
        compareRelationships.append(htmlElement('li', description));
      }
      compareCollapse.hidden = labels.length < 2;
      expandComparison(!keepCollapsed);
    }
    for (const button of lineageButtons) button.setAttribute('aria-pressed', String(scope === button.dataset.lineage));
    let nextView = familyView;
    if (hasFamilyParents && (lineage || comparison?.through)) {
      nextView = lineageView ??= lineageDiagram(model, fullGraph);
    } else if ((lineage || comparison) && familyView.challenged.size) {
      nextView = documentedView ??= {graph:fullGraph, ...diagramFamilies(model,null,false)};
    }
    if (diagramView !== nextView) {
      diagramView = nextView;
      labelAnchor = labelPaths = null;
      cardIndex = null;
      cardPreviews.clear();
      relativeLabels.clear();
    }
    const disableRecent = Boolean(fanMode || lineage || comparison || expandedDirect || directionalScope(scope));
    recent.disabled = disableRecent;
    if (disableRecent) recent.checked = false;
    const scoped = Boolean(option || recent.checked);
    showPartners.disabled = !scoped || fanMode;
    let fanLimit = null, fanData = null;
    if (fanMode) {
      fanLimit = fanLimitFor(option.value);
      fanData = generationLimit === 'all' ? fanLimit
        : buildFanSlots(option.value, model.people, diagramView.families, {
          generations: generationLimit, challenged: diagramView.challenged
        });
      currentFanData = {id: option.value, generations: generationLimit, view: diagramView, data: fanData};
      displayGraph = branchKinshipScope(option.value, fullGraph, familyView.families, {
        mode: 'ancestors', excludeInLaws: false, generations: fanData.maxGen, expand: [],
        allPeople: allPersonIds, withoutDeath: null
      });
    } else {
      currentFanData = null;
      displayGraph = comparison ? withComparisonDescendants(comparison,compareOptions.map(o => o.value),
        comparison.descendants,diagramView.graph,diagramView.families) : expandedDirect;
      if (!displayGraph && scoped && !lineage) {
        displayGraph = computeBranch(root, scope, recent.checked);
      }
      if (scoped && showPartners.checked) {
        if (lineage) displayGraph = lineageGraph(lineage);
        displayGraph = withDocumentedPartners(displayGraph, diagramView.families, recent.checked ? withoutDeathSet : null);
      }
    }
    if (folds.size) {
      const index=branchTools();
      folds=new Set([...folds].filter(id=>index.ranges.has(id)));
      if (folds.size) displayGraph=index.fold(folds);
    }
    const range = displayGraph?.direction;
    if (fanMode) {
      generationControl.hidden = !fanLimit.maxGen;
      if (fanLimit.maxGen) {
        generationSlider.max = Math.max(fanLimit.maxGen, 1);
        generationSlider.disabled = fanLimit.maxGen < 2;
        const numeric = generationLimit === 'all' ? fanLimit.maxGen : Math.min(Number(generationLimit) || 1, fanLimit.maxGen);
        generationSlider.value = numeric;
        const value = generationLimit === 'all' || numeric >= fanLimit.maxGen
          ? ui(fanLimit.budgetCapped ? 'Max' : 'All') + ' (' + fanLimit.maxGen + ')' : String(numeric);
        document.getElementById('generation-value').value = value;
        generationSlider.setAttribute('aria-valuetext', value);
        document.getElementById('generation-hint').hidden = expandLine.hidden = true;
      }
      fanLimitNote.hidden = !fanData.budgetCapped;
      if (fanData.budgetCapped) {
        fanLimitNote.textContent = uiMessage(
          'Showing {0} of {1} recorded generations ({2}) to keep pedigree collapse readable. Select an outer ancestor and choose “Center fan here” to continue further back.',
          fanData.maxGen, fanData.fullDepth, countLabel(fanData.slots.length, 'position')
        );
      }
    } else {
      fanLimitNote.hidden = true;
      generationControl.hidden = !range;
      if (range) {
        generationSlider.max = Math.max(range.depth,1);
        generationSlider.disabled = range.depth < 2;
        generationSlider.value = generationLimit === 'all' ? generationSlider.max : generationLimit;
        const value = generationSlider.value === generationSlider.max ? ui('All')+' ('+range.depth+')' : generationSlider.value;
        document.getElementById('generation-value').value = value;
        generationSlider.setAttribute('aria-valuetext',value);
        document.getElementById('generation-hint').hidden = expandLine.hidden = !range.frontier.size;
      }
    }
    if (focusedGraph || comparison?.through) {
      relativeLabels.clear();
      focusedGraph = focusedPaths = null;
      if (comparison?.through) {
        focusedGraph = focusedKinshipGraph(fullGraph,displayGraph.edges);
        focusedPaths = ancestryPaths(option.value, focusedGraph);
      }
    }
    branchDrawing = null;
    // Card dimensions depend on the current reference person and comparison.
    cardCache.clear();
    saveAs.disabled = true;
    recentLegend.hidden = true;
    lineageLegend.hidden = !lineage || showPartners.checked;
    main.classList.toggle('filtered', scoped);
    main.classList.toggle('lineage-view', Boolean(lineage));
    main.classList.toggle('comparison-view', Boolean(comparison || expandedDirect));
    if (fanMode) {
      visiblePeople = fanData.uniquePeople;
      branchStatus.textContent = ui('Fan') + uiBeforeName(' of ', option.dataset.name);
      count.textContent = fanData.slots.length > fanData.uniquePeople.size
        ? countLabel(fanData.uniquePeople.size, 'person') + ' (' + countLabel(fanData.slots.length, 'position') + ')'
        : countLabel(fanData.uniquePeople.size, 'person');
    } else if (scoped || folds.size) {
      const graph = displayGraph;
      const people = new Set(graph ? Array.from(graph.people).filter(id => peopleOptions.has(id))
        : [lineage.anchor, ...lineage.paternal, ...lineage.maternal]);
      visiblePeople = people;
      const label = (lineageLabels.get(scope) || (range ? ui(scope === 'ancestors' ? 'Ancestors' : 'Descendants')
        : expandedDirect ? directLabel(directDegree)
        : ui(scope === 'direct' ? 'Direct line' : strictFilter.checked ? 'Branch without in-laws' : 'Branch')))
        + (recent.checked ? ui(' recent') : '');
      branchStatus.textContent = comparison
        ? uiNames(Array.from(new Set(compareOptions), (person, index) => {
          const paths = comparison.pathCounts?.[index];
          return person.dataset.name + (person.value !== comparison.through && Number.isSafeInteger(paths)
            ? ' (' + countLabel(paths, 'path') + ')' : '');
        })) + (comparison.through && !compareOptions.some(option => option.value === comparison.through)
          ? uiBeforeName(' through ', personName(comparison.through)) : '')
        : label + (root ? uiBeforeName(' of ', root.dataset.name) : '')
          + (root !== option ? ui(' – Relationships to ') + option.dataset.name : '');
      if (recent.checked) {
        const connectors = graph?.connectors?.size || 0;
        recentLegend.hidden = !connectors;
        const unmarked = people.size - connectors;
        count.textContent = countLabel(unmarked, 'person') + ui(' without a recorded death')
          + (connectors ? ', ' + countLabel(connectors, 'connecting ancestor') : '');
      } else {
        count.textContent = countLabel(people.size, 'person');
      }
    } else {
      visiblePeople = null;
      count.textContent = fullCount();
    }
    selected = selection;
    branchStatus.hidden = !scoped;
    clear.hidden = !scoped;
    fitButton.textContent = ui(fanMode ? 'Fit fan' : comparison ? 'Fit comparison' : lineage?.combined ? 'Fit lineages'
      : lineage || expandedDirect || scope === 'direct' ? 'Fit line' : scoped ? 'Fit branch' : 'Fit tree');
    await showView({centered: !scoped,sliding:direction?.sliding});
  }
  function showFullTree() {
    recent.checked = false;
    restoreFolds=new Set();
    return changeScope(null);
  }
  // Browsing follows the active branch. Typing searches the whole edition.
  let searchPeople = personPickerIndex(options, archive);
  function wirePersonPicker(group, getOption, onChoose, included = () => true, detailed = () => true) {
    const input = group.querySelector('input'), dropdown = group.querySelector('button');
    const popup = group.querySelector('.person-suggestions'), results = popup.querySelector('ul');
    const status = popup.querySelector('p');
    const batchSize = 80;
    let matches = [], activeResult = -1, renderedCount = 0, useDetailed = true, lastPointerType = '';
    function sync() {
      input.value = getOption()?.dataset.pickerName || '';
    }
    function close() {
      popup.hidden = true;
      sync();
      input.setAttribute('aria-expanded', 'false');
      dropdown.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
    }
    function renderUpTo(target) {
      const end = Math.min(matches.length, target);
      if (renderedCount >= end) return;
      const fragment = document.createDocumentFragment();
      for (let index = renderedCount; index < end; index++) {
        const {option, alias} = matches[index];
        const result = document.createElement('li');
        result.id = results.id + '-' + option.value;
        result.dataset.index = index;
        result.setAttribute('role', 'option');
        result.setAttribute('aria-selected', 'false');
        const label = useDetailed ? option.textContent : option.dataset.pickerName;
        result.textContent = alias && !label.includes(alias) ? label + ' | ' + alias : label;
        fragment.append(result);
      }
      results.append(fragment);
      renderedCount = end;
    }
    function update() {
      const terms = searchWords(input.value);
      const searching = terms.length > 0;
      useDetailed = detailed(searching);
      matches = personPickerMatches(searchPeople, terms, included);
      activeResult = -1;
      renderedCount = 0;
      input.removeAttribute('aria-activedescendant');
      results.replaceChildren();
      renderUpTo(batchSize);
      results.scrollTop = 0;
      popup.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      dropdown.setAttribute('aria-expanded', 'true');
      status.hidden = !searching && matches.length > 0;
      status.textContent = matches.length ? countLabel(matches.length, 'match') : ui('No matches');
    }
    results.addEventListener('scroll', () => {
      if (renderedCount < matches.length && results.scrollTop + results.clientHeight >= results.scrollHeight - 160) {
        renderUpTo(renderedCount + batchSize);
      }
    }, {passive:true});
    function open() {
      if (!popup.hidden) return;
      input.value = '';
      update();
    }
    async function choose(option) {
      const searching = searchWords(input.value).length > 0;
      const fromTouch = lastPointerType === 'touch';
      lastPointerType = '';
      if (!fromTouch) input.focus({preventScroll: true});
      else if (document.activeElement === input) input.blur();
      close();
      await onChoose(option, searching);
      if (popup.hidden) {
        sync();
        if (!fromTouch && document.activeElement === input) input.select();
      }
    }
    input.oninput = update;
    input.onfocus = input.onclick = open;
    dropdown.onmousedown = event => event.preventDefault();
    dropdown.onclick = () => {
      if (!popup.hidden) {
        close();
        if (document.activeElement === input) input.select();
      } else {
        input.focus({preventScroll: true});
        open();
      }
    };
    input.onkeydown = event => {
      if (event.isComposing) return;
      if (event.key === 'Escape' && !popup.hidden) {
        event.preventDefault();
        close();
        input.select();
      } else if (event.key === 'Enter' && popup.hidden) {
        event.preventDefault();
        open();
      } else if (event.key === 'Enter') {
        const match = matches[activeResult] || (matches.length === 1 ? matches[0] : null);
        if (match) {
          event.preventDefault();
          choose(match.option);
        }
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        if (popup.hidden) open();
        if (!matches.length) return;
        event.preventDefault();
        results.children[activeResult]?.setAttribute('aria-selected', 'false');
        activeResult = event.key === 'ArrowDown' ? Math.min(matches.length - 1, activeResult + 1)
          : activeResult < 0 ? matches.length - 1 : Math.max(0, activeResult - 1);
        if (activeResult >= renderedCount) renderUpTo(activeResult + batchSize);
        const result = results.children[activeResult];
        result.setAttribute('aria-selected', 'true');
        input.setAttribute('aria-activedescendant', result.id);
        result.scrollIntoView({block: 'nearest'});
      }
    };
    results.addEventListener('pointerdown', event => {
      if (event.target.closest('[role="option"]')) lastPointerType = event.pointerType || '';
    });
    results.onmousedown = event => {
      if (event.target.closest('[role="option"]')) event.preventDefault();
    };
    results.onclick = event => {
      const result = event.target.closest('[role="option"]');
      if (result) choose(matches[result.dataset.index].option);
    };
    for (const eventName of ['pointerdown', 'focusin']) {
      document.addEventListener(eventName, event => {
        if (!group.contains(event.target)) close();
      });
    }
    return {close, sync, refresh: () => { if (!popup.hidden) update(); }};
  }
  const mainPicker = wirePersonPicker(searchGroup, () => peopleOptions.get(selected), async (option, searching) => {
    if (!searching && !lineage && scope !== 'direct') {
      focusPerson(svg.querySelector('#' + CSS.escape(option.value)));
      return;
    }
    const targetScope = !branchOption ? 'direct' : (comparison ? 'branch' : scope);
    if (recent.checked && !computeBranch(option, targetScope, true).people.has(option.value)) recent.checked = false;
    await changeScope(option, option.value, targetScope, null, 0, isFan() ? {generations: 'all', expand: []} : null);
  }, option => !visiblePeople || visiblePeople.has(option.value),
  searching => viewPicker.value === 'detailed' && (searching || !visiblePeople));

  let comparePairCache = null;
  function currentComparison(requested = compareScope.value, descendants = descendantControls.map(control => control.value),
    extendAncestors = compareAncestors.checked) {
    const [first, second] = compareOptions;
    if (!first || !second) return null;
    if (comparePairCache?.first !== first.value || comparePairCache?.second !== second.value
        || comparePairCache?.sex !== second.dataset.sex) {
      comparePairCache = prepareComparisonPair(first.value, second.value, fullGraph, second.dataset.sex, personName);
    }
    const result = compareKinship(first.value, second.value, fullGraph, second.dataset.sex, requested, personName,
      extendAncestors, comparePairCache);
    compareAncestors.checked = result.extendedAncestors;
    compareAncestors.disabled = !result.canExtendAncestors;
    descendantControls.forEach((control,i) => {
      const id = compareOptions[i].value;
      control.value = descendants[i] || 'none';
      const hasChildren = fullGraph.children.has(id) || (!result.through && fullGraph.familyChildren.has(id));
      control.disabled = !hasChildren && control.value === 'none';
    });
    if (descendants.some(mode => mode !== 'none')) result.descendants = descendants;
    const group = document.getElementById('shared-ancestors');
    const ids = Array.from(result.ancestors).filter(id => peopleOptions.has(id));
    const names = new Map();
    for (const id of ids) names.set(personName(id), (names.get(personName(id)) || 0) + 1);
    group.replaceChildren(...ids.map(id => {
      const name = personName(id);
      // Include the picker dates for namesakes. Selection always uses the ID.
      return new Option(names.get(name) > 1 ? peopleOptions.get(id).textContent : name, 'via-' + id);
    }));
    group.hidden = !ids.length;
    // A new pair can have different ancestors. Restore the saved ID only
    // after rebuilding the choices, including on Back and language changes.
    compareScope.value = requested;
    if (!compareScope.value) compareScope.value = 'all-paths';
    return result;
  }
  function showComparison(requested, descendants, extendAncestors) {
    const result = currentComparison(requested,descendants,extendAncestors);
    if (result) return changeScope(compareOptions[0], compareOptions[1].value, 'compare', result);
  }
  const comparePickers = Array.from(compareControls.querySelectorAll('.person-search'), (group, index) =>
    wirePersonPicker(group, () => compareOptions[index], option => {
      if (compareOptions[index] !== option) {
        descendantControls[index].value = 'none';
        compareAncestors.checked = false;
      }
      compareOptions[index] = option;
      return showComparison();
    }));
  compareScope.onchange = compareAncestors.onchange = () => showComparison();
  for (const control of descendantControls) control.onchange = () => showComparison();
  if (model.demoComparison) {
    const example = document.getElementById('demo-paths');
    example.hidden = false;
    example.onclick = async () => {
      compareOptions.splice(0, 2, ...model.demoComparison.map(id => peopleOptions.get(id)));
      setCompareVisible(true);
      comparePickers.forEach(picker => picker.sync());
      showPartners.checked = false;
      viewPicker.value = 'basic';
      await showComparison('via-' + model.initialPerson,[],false);
      viewport.focus({preventScroll:true});
      branchStatus.scrollIntoView({block:'start'});
    };
  }
  compareToggle.onclick = () => {
    if (!compareControls.hidden) {
      setCompareVisible(false);
      if (comparison) showFullTree();
      return;
    }
    if (!compareOptions[0]) compareOptions[0] = peopleOptions.get(selected);
    setCompareVisible(true);
    comparePickers.forEach(picker => picker.sync());
    showComparison();
    compareControls.querySelector(compareOptions[0] ? '#compare-second' : '#compare-first').focus();
  };
  filter.onclick = () => {
    changeScope(peopleOptions.get(selected), selected, 'branch');
    (saveAs.disabled ? clear : saveAs).focus();
  };
  strictFilter.checked = false;
  strictFilter.onchange = () => {
    const anchor = branchOption || peopleOptions.get(selected);
    return changeScope(anchor,anchor.value,scope,null,directDegree);
  };
  for (const button of directions) button.onclick = () => {
    showPartners.checked = false;
    return changeScope(peopleOptions.get(selected),selected,button.dataset.direction);
  };
  let generationFrame;
  function applyGenerations() {
    generationFrame = null;
    if (!directionalScope(scope)) return;
    const generations = generationSlider.value === generationSlider.max ? 'all' : generationSlider.valueAsNumber;
    if (generationLimit === generations && !expandedLines.length) return;
    return changeScope(branchOption,branchOption.value,scope,null,0,{generations,sliding:true});
  }
  generationSlider.oninput = () => { generationFrame ??= requestAnimationFrame(applyGenerations); };
  generationSlider.onchange = () => {
    if (generationFrame) cancelAnimationFrame(generationFrame);
    applyGenerations();
    navigation.finishTyping();
  };
  expandLine.onclick = () => changeScope(branchOption,selected,scope,null,0,
    {generations:generationLimit,expand:[...expandedLines,selected]});
  directFilter.onchange = async () => {
    const option = peopleOptions.get(selected);
    const degree = Number(directFilter.value);
    if (!degree && recent.checked && !computeBranch(option, 'direct', true).people.has(option.value)) recent.checked = false;
    await changeScope(option, option.value, degree ? 'direct-expanded' : 'direct', null, degree);
  };
  for (const button of lineageButtons) {
    button.onclick = async () => {
      showPartners.checked = false;
      await changeScope(peopleOptions.get(selected), selected, button.dataset.lineage);
      clear.focus();
    };
  }
  clear.onclick = () => {
    showFullTree();
    if (filter.disabled) {
      search.focus();
      mainPicker.close();
    } else filter.focus();
  };
  showPartners.disabled = true;
  showPartners.checked = showPartners.defaultChecked;
  showPartners.onchange = () => changeScope(branchOption, selected, scope, comparison, directDegree);
  recent.checked = false;
  recent.onchange = () => changeScope(branchOption);
  viewPicker.value = 'detailed';
  viewPicker.onchange = () => {
    navigation.remember();
    return showView({centered: !overview && !branchOption && !recent.checked});
  };
  async function changeLayout() {
    navigation.remember();
    const remeasure = [allCardRelationships,fontPicker,showPortraits,showArms,showRecords,recordThumbnails].includes(this);
    if (remeasure) cardCache.clear();
    const sliding = this === widthSlider;
    const anchor = (sliding || remeasure) && !overview && nearestCard(viewport.getBoundingClientRect());
    const offset = anchor && cardOffset(anchor);
    const open = new Set(Array.from(branchDrawing?.querySelectorAll('.card-info[open]') || [],
      details => details.closest('.person').dataset.person || details.closest('.person').id));
    const scale = zoom, wasOverview = overview;
    const {scrollLeft, scrollTop} = viewport;
    branchDrawing = null;
    if (open.size) {
      branchDrawing = relationshipDrawing('detailed');
      for (const details of branchDrawing.querySelectorAll('.card-info')) {
        const card = details.closest('.person');
        details.open = open.has(card.dataset.person || card.id);
      }
    }
    await showView({sliding});
    if (wasOverview) fit();
    else {
      overview = false;
      resize(scale);
      const card = svg.querySelector('.selected');
      if (anchor) restoreCardOffset(anchor, offset);
      else if (this === flipHorizontal) viewport.scrollTo(viewport.scrollWidth-viewport.clientWidth-scrollLeft, scrollTop);
      else if (this === roundedBranches || this === diagonalBranches || this === junctionDots) viewport.scrollTo(scrollLeft, scrollTop);
      else if (card) centerOn(card);
      else if (this === oldestAtBottom) {
        // A single tree reflects across the full viewport. Separate trees flip in place.
        const top = svg.childElementCount === 1 ? viewport.scrollHeight - viewport.clientHeight - scrollTop : scrollTop;
        viewport.scrollTo(scrollLeft, Math.max(0, top));
      } else fit();
    }
  }
  layoutPicker.value = 'standard';
  layoutPicker.onchange = function () {
    if (isFan()) {
      const anchor = (!comparison && branchOption) ? branchOption : (peopleOptions.get(selected) || branchOption);
      if (!anchor) {
        layoutPicker.value = 'standard';
        return;
      }
      showPartners.checked = false;
      recent.checked = false;
      strictFilter.checked = false;
      const keepLimit = scope === 'ancestors' && branchOption === anchor ? generationLimit : 'all';
      return changeScope(anchor, anchor.value, 'ancestors', null, 0, {generations: keepLimit, expand: []});
    }
    if (svg?.classList.contains('fan-chart') && branchOption) {
      return changeScope(branchOption, selected || branchOption.value, scope, null, 0, {generations: generationLimit, expand: []});
    }
    return changeLayout.call(this);
  };
  fontPicker.value = '';
  fontPicker.onchange = changeLayout;
  showPortraits.onchange = function () {
    portraitPreference = this.checked;
    return changeLayout.call(this);
  };
  for (const control of [roundedBranches, diagonalBranches, junctionDots, compactLayout, alignTips, oldestAtBottom,
    flipHorizontal, allCardRelationships, showArms, showRecords, recordThumbnails]) {
    control.checked = control.defaultChecked;
    control.onchange = changeLayout;
  }
  // Coalesce drag events into one redraw per frame and one history entry.
  widthSlider.value = widthSlider.defaultValue;
  let widthFrame = 0, appliedWidth = widthSlider.value;
  function syncWidthValue() {
    widthValue.value = widthSlider.value + '%';
    widthSlider.setAttribute('aria-valuetext', widthValue.value);
  }
  function applyWidth() {
    widthFrame = 0;
    if (appliedWidth === widthSlider.value) return;
    appliedWidth = widthSlider.value;
    return changeLayout.call(widthSlider);
  }
  widthSlider.oninput = () => {
    syncWidthValue();
    if (!widthFrame) widthFrame = requestAnimationFrame(applyWidth);
  };
  widthSlider.onchange = async () => {
    if (widthFrame) cancelAnimationFrame(widthFrame);
    await applyWidth();
    navigation.finishTyping();
  };
  function exportFilename(format, content, appendix) {
    return treeExportFilename({
      people: comparison ? compareOptions : branchOption ? [branchOption] : [],
      scope: comparison ? compareScope.value : scope,
      through: comparison?.through && peopleOptions.get(comparison.through),
      degree: isFan() ? (generationLimit === 'all' ? '' : generationLimit)
        : directionalScope(scope) ? generationLimit : directDegree,
      partners: showPartners.checked && !showPartners.disabled,
      recent: recent.checked, excludeInLaws:strictFilter.checked,
      view: content === 'tree' || content === 'shown' ? (isFan() ? 'fan' : isPedigree() ? 'pedigree' : viewPicker.value) : 'detailed',
      edition: privateEdition ? '' : 'filtered',
      monochrome: !kinshipColors.checked,
      content, appendix
    }, format);
  }
  function exportTitle() {
    if (comparison?.description) return branchStatus.textContent + ' – ' + comparison.description;
    return branchOption || recent.checked ? branchStatus.textContent : main.querySelector('h1').textContent;
  }
  function exportWithDisplayOptions(drawing) {
    if (drawing === svg) return drawing;
    // Detailed exports may use a fresh vector drawing or a collapsed copy.
    drawing.classList.toggle('white-background', whiteBackground.checked);
    if (kinshipColors.checked && !highlights.size) return drawing;
    const copy = drawing.cloneNode(true);
    copy.classList.toggle('monochrome', !kinshipColors.checked);
    highlightKinship(copy, kinshipColors.checked ? highlights : noHighlights);
    return copy;
  }
  function exportKinshipLegend() {
    if (isFan()) {
      const note = [
        ui('Repeated ancestors appear in each branch so you can compare how far each line goes.'),
        !fanLimitNote.hidden && fanLimitNote.textContent
      ].filter(Boolean).join(' ');
      return {
        samples: kinshipColors.checked ? fanBranches.map(({label, swatch}) => ({text: ui(label), color: swatch})) : [],
        note
      };
    }
    if (kinshipLegend.hidden) return null;
    return {
      samples: Array.from(kinshipLegend.querySelectorAll('.kinship-sample:not([hidden])'), sample => ({
        text: sample.textContent, color: getComputedStyle(sample).getPropertyValue('--swatch').trim(),
        dashed: sample.classList.contains('kinship-challenged')
      })),
      note: kinshipNote.hidden ? '' : kinshipNote.textContent
    };
  }
  function drawingForExport(content, book) {
    if (isFan()) {
      if (book || content === 'profiles') return relationshipDrawing('detailed', {portraits:true, arms:true});
      if (content === 'portraits') return relationshipDrawing('svg', {portraits:true, arms:false});
      return svg;
    }
    // Size static cards without reserving a blank row for the Details button.
    if (content === 'shown') {
      if (book || isPedigree() || viewPicker.value !== 'detailed' || !svg.querySelector('.card-info')) return svg;
      return relationshipDrawing('svg',visibleImages('detailed'));
    }
    if (content === 'tree') {
      if (isPedigree() || !privateEdition) return svg;
      const view = viewPicker.value === 'detailed' ? 'svg' : viewPicker.value;
      if (view !== 'svg' && !svg.querySelector('image')) return svg;
      return relationshipDrawing(view, {portraits:false, arms:false});
    }
    // Explicit portrait and biography exports work even with portraits hidden on screen.
    if (content === 'portraits' && !book) return relationshipDrawing('svg', {portraits:true, arms:false});
    const arms = content === 'profiles';
    if (!svg.querySelector('.record-link') && !isPedigree() && viewPicker.value === 'detailed' && showPortraits.checked &&
        (!imageTypes.has('arms') || showArms.checked === arms)) return svg;
    return relationshipDrawing('detailed', {portraits:true, arms});
  }
  async function saveTree(format, button, status, print = null, deliver = downloadTree) {
    const isPdf = format === 'PDF';
    const content = privateEdition ? print?.content || (isPedigree() || isFan() ? 'tree' : exportContent.value) : 'tree';
    const {portraitMode, inCards, appendix} = treeExportOptions(format, content, viewPicker.value,
      !print && privateEdition && exportAppendix.checked);
    const base = exportFilename(isPdf ? 'pdf-vector' : format.toLowerCase(), content, appendix);
    const filename = print ? base.replace('_vector.pdf','_'+print.mode+'_'+print.paper+'.pdf') : base;
    const title = exportTitle();
    // Translation bindings point to this text node. Keep it across downloads.
    const labelNode = button.firstChild;
    const label = labelNode.data;
    svgStatus.hidden = pdfStatus.hidden = true;
    exporting = true;
    saveAs.disabled = true;
    const languageButton = document.getElementById('language-button');
    languageButton.disabled = true;
    labelNode.data = ui('Preparing ') + format + '…';
    try {
      if (print?.mode === 'groups') {
        const pdf = await treePdfDocument(print.paper,print.orientation);
        const sheet = print.font ? print.sheet.cloneNode(true) : print.sheet;
        if (print.font) await drawTreePdf(pdf,sheet,print.font);
        else await pdf.svg(sheet);
        return deliver(pdf.output('blob'),filename);
      }
      if (typeof ensurePhotoCrops === 'function' && portraitMode && !isPedigree() && !isFan()) {
        const exportImages = content === 'shown' ? visibleImages(viewPicker.value)
          : {portraits:true, arms:content === 'profiles'};
        await ensurePhotoCrops(collectCardCrops(viewPicker.value, exportImages, visiblePeople, displayGraph));
      }
      let drawing = drawingForExport(content,print?.mode === 'book');
      await hydratePendingCrops(drawing, true);
      if (print && print.mode !== 'diagram') {
        // Family sheets and books reuse portraits from cards. A branch
        // document must never become the portrait of a child.
        if (drawing.querySelector('.record-link')) {
          drawing = drawing.cloneNode(true);
          for (const link of drawing.querySelectorAll('.record-link')) link.remove();
        }
        if (print.mode === 'book') {
          if (typeof ensurePhotoCrops === 'function') {
            await ensurePhotoCrops(collectBiographyCrops(selectedBiographies(drawing,model,displayGraph || (lineage && lineageGraph(lineage)))));
          }
          populateCardDisclosures(drawing, model.biographies, linkPlaces);
        }
        const cards = new Map(Array.from(drawing.querySelectorAll('.person[id]'), card => [card.id,card]));
        const ids = options.map(option => option.value).filter(id => cards.has(id));
        let source = drawing;
        if (portraitMode && print.mode === 'branches') {
          // Only the first portrait is used on each abbreviated card.
          source = treeSvgElement('svg');
          for (const card of cards.values()) {
            const photo = card.querySelector('image:not([data-arms])');
            if (photo) source.append(photo.cloneNode(true));
          }
        }
        const images = portraitMode ? await prepareTreeImages(source, inCards, model.portraitCredits, model.documentImages) : null;
        const data = {...print, title, cards, images, ids, name:personName, archive,
          dates:archive?.years || {}, families:model.families, photos:model.photos};
        if (print.mode==='branches') {
          return deliver(await printBranchBook({...data,graph:displayGraph || fullDiagram(),
            reference:branchOption?.value,partners:diagramView.graph.partners,
            parentGroups:diagramView.parentGroups,challenged:diagramView.challenged,
            highlights:kinshipColors.checked ? highlights : noHighlights}),filename);
        }
        const file = print.mode === 'book' ? await printBook(data)
          : await printBranches({...data, drawing, groups:printFamilies(ids, diagramView.families)});
        return deliver(file,filename);
      }
      // Only profiles expand the copy.
      const copy = portraitMode ? (layouts.get(drawing)?.copyCollapsed() ?? drawing.cloneNode(true)) : drawing;
      let source = exportWithDisplayOptions(copy);
      if (autoDetail.checked || highlighted) {
        if (source===svg) source=source.cloneNode(true);
        exportZoomDetail(source,content==='shown' && !model.preset?.render ? svg.dataset.zoomDetail : '');
        if (highlighted) {
          for (const node of source.querySelectorAll('.link, .joint, .family, .person')) {
            if (!node.hasAttribute('data-connected')) node.classList.add('tree-dim');
            else if (node.classList.contains('link')) node.classList.add('tree-path');
          }
        }
      }
      const appendixBios = appendix ? currentBiographies() : [];
      const cardBios = inCards ? selectedBiographies(source,model,displayGraph || (lineage && lineageGraph(lineage))) : [];
      const cropBios = appendix && appendixImages.checked ? cardBios.concat(appendixBios) : cardBios;
      if (typeof ensurePhotoCrops === 'function' && cropBios.length) {
        await ensurePhotoCrops(collectBiographyCrops(cropBios));
      }
      if (inCards) populateCardDisclosures(source, model.biographies, linkPlaces);
      const legend = exportKinshipLegend();
      const profiles = appendix ? treeProfiles(appendixBios,appendixImages.checked) : [];
      const images = portraitMode || profiles.length
        ? await prepareTreeImages(source, inCards, model.portraitCredits, model.documentImages, profiles) : undefined;
      if (inCards) {
        if (isPdf) await loadTreePdfFonts();
        vectorizeDisclosures(source, disclosureGeometry, images, source.getAttribute('font-family') || (isPdf ? 'tree-sans' : ''));
      }
      const file = isPdf ? await makeTreePdf(source, images, print, legend, profiles)
        : makeTreeSvg(source, title, profiles, images, legend);
      return deliver(format === 'PNG' ? await svgToPng(file) : file,filename);
    } catch (error) {
      if (deliver !== downloadTree) throw error;
      console.error(error);
      status.textContent = uiMessage('Could not create {0}. Try again.', format);
      status.hidden = false;
    } finally {
      labelNode.data = label;
      languageButton.disabled = false;
      exporting = false;
      saveAs.disabled = !svg.querySelector('.person[id]');
    }
  }
  document.getElementById('save-svg').onclick = () => saveTree('SVG', saveAs, svgStatus);
  document.getElementById('save-png').onclick = () => saveTree('PNG', saveAs, svgStatus);
  document.getElementById('save-pdf').onclick = () => saveTree('PDF', saveAs, pdfStatus);
  const printSnapshot = () => ({
    graph:displayGraph || fullDiagram(),reference:branchOption?.value,
    title: exportTitle(), people:visiblePeople || allPersonIds,
    view: treeExportLayout(svg, exportKinshipLegend(), fontPicker.value || undefined), font:fontPicker.value,
    families:diagramView.families, records:model.families, name:personName, archive, enabled:!exporting && !saveAs.disabled, privateEdition,
    pedigree:isPedigree(), fan:isFan()
  });
  wirePrintPanel(printSnapshot, exportContent, saveTree);
  const renderGraphic = wireShareImages(model,fullGraph,peopleOptions,wirePersonPicker,() => ({
    first:comparison ? compareOptions[0].value : selected || branchOption?.value,
    second:comparison ? compareOptions[1].value : null,
    extendedComparison:Boolean(comparison?.descendants || comparison?.extendedAncestors),
    context:displayGraph || lineage,
    selection:displayGraph || fullDiagram(),
    width:widthSlider.value, portraits:document.getElementById('show-portraits').checked
  }));
  plus.onclick=()=>step(1.5); minus.onclick=()=>step(1/1.5);
  fitButton.onclick=fit;
  viewport.addEventListener('wheel',e=>{
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault(); zoomAt(zoom*(e.deltaY<0?1.2:1/1.2),e.clientX,e.clientY);
  },{passive:false});
  viewport.onpointerdown=e=>{
    hideRelationshipTooltip();
    dragged=false;
    if(e.target.closest('.card-info')) return;
    if(e.pointerType==='mouse' && e.button===0) drag={x:e.clientX,y:e.clientY,l:viewport.scrollLeft,t:viewport.scrollTop};
  };
  viewport.onpointermove=e=>{
    if(!drag) return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!dragged && Math.hypot(dx,dy)<4) return;
    dragged=true; viewport.setPointerCapture(e.pointerId); viewport.classList.add('dragging');
    viewport.scrollTo(drag.l-dx,drag.t-dy);
  };
  function release(){drag=null;viewport.classList.remove('dragging')}
  viewport.onpointerup=release; viewport.onpointercancel=release;
  viewport.onpointerleave=()=>{if(!dragged)release()};
  viewport.onclick=e=>{
    const card=e.target.closest('.person');
    if(e.target.closest('[data-photo], [data-family], .kinship-button, .place-link')) {
      if(dragged && e.detail) { e.preventDefault(); e.stopPropagation(); }
      return;
    }
    if(dragged) return;
    if(!card) return traceConnections(false);
    if(e.target.closest('.fold-count')) return toggleFold(card.id);
    if(card.classList.contains('pedigree') || card.classList.contains('fan-cell')) return openPedigreePerson(card);
    if(!e.target.closest('.card-info') || (overview && e.target.closest('summary'))) focusPerson(card);
  };
  let fanHovered = [];
  function clearFanHover() {
    if (!fanHovered.length) return;
    svg?.classList.remove('fan-repeat-hover');
    for (const el of fanHovered) el.classList.remove('fan-hover');
    fanHovered = [];
  }
  function highlightFanHover(id) {
    clearFanHover();
    if (!svg?.classList.contains('fan-chart') || !id) return [];
    const copies = Array.from(svg.querySelectorAll('.fan-cell[data-person="' + CSS.escape(id) + '"]'));
    for (const el of copies) el.classList.add('fan-hover');
    fanHovered = copies;
    svg.classList.toggle('fan-repeat-hover', copies.length > 1);
    return copies;
  }
  function fillFanTooltip(id, copies) {
    const person = peopleById.get(id);
    const {value: anchor, dataset} = relationshipAnchor;
    const fragment = document.createDocumentFragment();
    if (person?.name) fragment.append(htmlElement('strong', person.name, 'tooltip-name'));
    const labels = labelsFor(anchor, id, true);
    const relation = labels[0]?.description;
    let relText = '';
    if (id === anchor) {
      relText = ui('Branch reference');
    } else if (relation) {
      relText = relation[0].toLocaleUpperCase(viewerLanguage) + relation.slice(1) + ui(' relative to ') + dataset.name;
      const more = labels[0]?.more ?? labels.length - 1;
      if (more > 0) relText += ' (+' + more + ')';
      const expected = ensureHoverKinship().get(id)?.expected;
      if (expected !== undefined) relText += ui(' – Expected shared autosomal DNA – ') + dnaPercent.format(expected);
    }
    if (relText) fragment.append(htmlElement('span', relText, 'tooltip-line'));
    if (copies.length > 1) {
      fragment.append(htmlElement('span', uiMessage('Appears {0} in this fan', countLabel(copies.length, 'time')), 'tooltip-repeat'));
    }
    if (person) {
      const bio = model.biographies.get(id);
      for (const fact of person.facts.slice(0, 5)) fragment.append(htmlElement('span', fact, 'tooltip-fact'));
      const note = bio?.notes.find(n => !n.attachment && !n.eventFact && n.text?.trim());
      if (note) {
        const clean = note.text.trim().replace(/\s+/g, ' ');
        const preview = clean.length > 205 ? clean.slice(0, 204).trimEnd() + '…' : clean;
        fragment.append(htmlElement('span', preview, 'tooltip-note'));
      }
    }
    relationshipTooltip.replaceChildren(fragment);
  }
  function hideRelationshipTooltip() {
    if (!hoveredCard && relationshipTooltip.hidden && !fanHovered.length) return;
    hoveredCard = null;
    relationshipTooltip.hidden = true;
    clearFanHover();
  }
  viewport.addEventListener('pointermove', event => {
    const card = relationshipAnchor && !event.buttons && event.pointerType !== 'touch'
      ? event.target.closest('.person') : null;
    if (!card) {
      hideRelationshipTooltip();
      return;
    }
    if (card !== hoveredCard) {
      hoveredCard = card;
      const id = card.dataset.person || card.id;
      if (card.classList.contains('fan-cell')) {
        const copies = highlightFanHover(id);
        fillFanTooltip(id, copies);
        relationshipTooltip.hidden = false;
      } else {
        clearFanHover();
        const {value: anchor, dataset} = relationshipAnchor;
        const labels = labelsFor(anchor, id, true);
        const relation = labels[0]?.description;
        if (id !== anchor && !relation) {
          relationshipTooltip.hidden = true;
          return;
        }
        const name = dataset.name;
        relationshipTooltip.textContent = id === anchor ? ui(branchOption ? 'Branch reference' : 'Selected person')
          : relation[0].toLocaleUpperCase(viewerLanguage) + relation.slice(1) + ui(' relative to ') + name;
        const more = labels[0]?.more ?? labels.length - 1;
        if (more > 0) relationshipTooltip.textContent += ' (+' + more + ')';
        const expected = id === anchor ? 1 : ensureHoverKinship().get(id)?.expected;
        relationshipTooltip.textContent += expected === undefined
          ? ui(' – No recorded blood relationship')
          : ui(' – Expected shared autosomal DNA – ') + dnaPercent.format(expected);
        relationshipTooltip.hidden = false;
      }
    }
    const {clientX: x, clientY: y} = event;
    const right = window.innerWidth - relationshipTooltip.offsetWidth - 8;
    const bottom = window.innerHeight - relationshipTooltip.offsetHeight - 8;
    const left = Math.max(8, Math.min(x + 14, right));
    const top = y + 16 <= bottom ? y + 16 : Math.max(8, y - relationshipTooltip.offsetHeight - 10);
    relationshipTooltip.style.transform = 'translate(' + left + 'px,' + top + 'px)';
  });
  viewport.addEventListener('focusin', event => {
    const cell = event.target.closest('.fan-cell');
    if (cell) highlightFanHover(cell.dataset.person || cell.id);
  });
  viewport.addEventListener('focusout', event => {
    if (event.target.closest?.('.fan-cell') && !event.relatedTarget?.closest?.('.fan-cell')) {
      clearFanHover();
    }
  });
  viewport.addEventListener('pointerleave', hideRelationshipTooltip);
  viewport.addEventListener('scroll', hideRelationshipTooltip, {passive:true});
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      hideRelationshipTooltip();
      if (tracing && !document.querySelector('dialog[open]') && suggestions.hidden && !event.defaultPrevented) {
        traceConnections(false);
      }
    }
  });
  let resizeFrame = 0, lastViewportWidth = viewport.clientWidth;
  window.addEventListener('resize', () => {
    if (resizeFrame) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      const width = viewport.clientWidth;
      const widthChanged = width !== lastViewportWidth;
      lastViewportWidth = width;
      const active = document.activeElement;
      const typing = active?.matches?.('input:not([type=checkbox]):not([type=radio]):not([type=range]), textarea');
      if (typing && !widthChanged) return;
      if (overview) fit();
      else syncHorizontalScroll();
    });
  });
  viewport.classList.add('ready');
  const wordInput = document.getElementById('word-search');
  const wordVisible = document.getElementById('word-visible');
  function disclosureKey(item) {
    const card = item.closest('.person');
    return card.id || 'copy-' + card.dataset.person;
  }
  function currentFrame() {
    const open = Array.from(branchDrawing?.querySelectorAll('.card-info[open]') || [], disclosureKey);
    return {overview, zoom, tracing, x:viewport.scrollLeft, y:viewport.scrollTop, open,
      expanded:compareCollapse.getAttribute('aria-expanded') === 'true'};
  }
  function restoreFrame(frame) {
    if (frame.tracing !== tracing) traceConnections(frame.tracing);
    if (comparison) expandComparison(frame.expanded);
    if (frame.open.length && !branchDrawing) branchDrawing = relationshipDrawing('detailed');
    const open = new Set(frame.open);
    for (const item of branchDrawing?.querySelectorAll('.card-info') || []) {
      item.open = open.has(disclosureKey(item));
    }
    layouts.get(svg)?.layoutInfo();
    overview = frame.overview;
    resize(overview ? fitScale() : frame.zoom);
    viewport.scrollTo(frame.x, frame.y);
  }
  const viewState = () => ({
    ...readingSettings(),collapse:[...folds],
    id: branchOption?.value, selected, scope, directDegree, view: viewPicker.value, query: wordInput.value,
    generations:generationLimit, expand:expandedLines,
    searchVisible: wordVisible.checked,
    rounded: roundedBranches.checked, diagonal: diagonalBranches.checked, compact: compactLayout.checked,
    layout: layoutPicker.value, font:fontPicker.value, alignTips:alignTips.checked, junctionDots:junctionDots.checked,
    treeWidth: widthSlider.value, inverted: oldestAtBottom.checked, mirrored: flipHorizontal.checked,
    allCardRelationships: allCardRelationships.checked,
    portraits:portraitPreference, arms:showArms.checked, record_links:recordMode(),
    excludeInLaws:strictFilter.checked,
    recent: recent.checked, partners: showPartners.checked, compare: comparison && compareOptions.map(o => o.value),
    compareScope: comparison && compareScope.value, compareDescendants:comparison?.descendants,
    compareAncestors:comparison?.extendedAncestors
  });
  async function restoreView(state, frame) {
    mainPicker.close();
    setReading(state);
    restoreFolds=new Set(state.collapse || []);
    recent.checked = state.recent;
    strictFilter.checked = Boolean(state.excludeInLaws);
    showPartners.checked = state.partners;
    roundedBranches.checked = state.rounded;
    diagonalBranches.checked = state.diagonal;
    junctionDots.checked = state.junctionDots;
    compactLayout.checked = state.compact;
    if (state.layout === 'fan') fanOption.disabled = false;
    layoutPicker.value = state.layout;
    fontPicker.value = state.font;
    alignTips.checked = state.alignTips;
    appliedWidth = widthSlider.value = state.treeWidth;
    oldestAtBottom.checked = state.inverted;
    flipHorizontal.checked = state.mirrored;
    allCardRelationships.checked = state.allCardRelationships;
    portraitPreference = state.portraits;
    showArms.checked = state.arms;
    setRecordMode(state.record_links);
    viewPicker.value = state.view;
    wordInput.value = state.query;
    wordVisible.checked = state.searchVisible;
    setCompareVisible(Boolean(state.compare));
    if (state.compare) {
      compareOptions.splice(0, 2, ...state.compare.map(id => peopleOptions.get(id)));
      comparePickers.forEach(picker => picker.close());
      await showComparison(state.compareScope,state.compareDescendants || [],Boolean(state.compareAncestors));
      if (state.selected && state.selected !== selected) selectPerson(svg.querySelector('#' + CSS.escape(state.selected)));
    } else {
      await changeScope(peopleOptions.get(state.id), state.selected, state.scope, null, state.directDegree,state);
    }
    if (frame) restoreFrame(frame);
  }
  const navigation = treeHistory(viewState, currentFrame, restoreView,
    document.getElementById('tree-back'), document.getElementById('tree-forward'));

  function showRelative(id, query) {
    const anchor = branchOption || peopleOptions.get(selected);
    if (!anchor || anchor.value === id) return null;
    const labels = labelsFor(anchor.value, id);
    const match = labels.find(label => foldTreeText(label.term).includes(query));
    const term = (match || labels[0])?.term;
    return {
      text: term ? term + ui(' – Ref. ') + personName(anchor.value) : '',
      more: labels.length > 1 && relationshipsButton(anchor.value, id, labels),
      async compare() {
        compareOptions.splice(0, 2, anchor, peopleOptions.get(id));
        setCompareVisible(true);
        comparePickers.forEach(picker => picker.close());
        await showComparison('all-paths',[],false);
        (compareStatus.hidden ? branchStatus : compareStatus).scrollIntoView({block: 'start'});
      }
    };
  }
  const wordSearch = wireTreeSearch(options, null, viewport, focusPerson, showFullTree, id => {
    const option = peopleOptions.get(id);
    if (!option) return;
    recent.checked = false;
    return changeScope(option, option.value, 'branch');
  }, archive, showRelative, id => {
    if (!branchOption) return [];
    const preview = labelsFor(branchOption.value, id, true);
    if (!preview.length) return [];
    if (!preview[0].more) return [preview[0].term];
    const query = foldTreeText(wordInput.value.trim());
    if (query && foldTreeText(preview[0].term).includes(query)) return [preview[0].term];
    return labelsFor(branchOption.value, id, false).map(label => label.term);
  }, model, linkPlaces);
  wordInput.addEventListener('input', () => { navigation.remember(); navigation.save(true); });
  for (const button of document.querySelectorAll('#word-examples button')) {
    button.onclick = () => {
      wordInput.value = button.getAttribute('aria-pressed') === 'true' ? '' : button.textContent;
      wordInput.dispatchEvent(new Event('input', {bubbles:true}));
      navigation.finishTyping();
    };
  }
  wordVisible.addEventListener('change', () => { navigation.remember(); navigation.save(); });
  wordInput.addEventListener('blur', navigation.finishTyping);
  wordInput.addEventListener('keydown', e => {
    if (e.key === 'Escape') { navigation.remember(); navigation.save(); }
  });
  function currentSettings() {
    return {
      ...readingSettings(),collapse:[...folds],highlight:highlighted,
      language:viewerLanguage, anchor:branchOption?.value, compare:comparison && compareOptions.map(o => o.value),
      scope:comparison ? compareScope.value : expandedDirect ? 'direct-'+directDegree : branchOption ? scope : 'full',
      ...(strictFilter.checked && {exclude_in_laws:true}),
      ...(comparison?.extendedAncestors && {compare_ancestors:true}),
      ...(comparison?.descendants && {compare_descendants:comparison.descendants}),
      ...(directionalScope(scope) && {generations:generationLimit,expand:expandedLines}),
      recent:recent.checked, partners:showPartners.checked, layout:layoutPicker.value, view:viewPicker.value,
      hide_addresses:hideAddresses.checked,
      portraits:portraitPreference, arms:showArms.checked, record_links:recordMode(),
      font:fontPicker.value, width:widthSlider.valueAsNumber, compact:compactLayout.checked,
      rounded:roundedBranches.checked, diagonal:diagonalBranches.checked, junction_dots:junctionDots.checked,
      align_tips:alignTips.checked, oldest_at_bottom:oldestAtBottom.checked, mirror:flipHorizontal.checked,
      white_background:whiteBackground.checked, kinship_colors:kinshipColors.checked,
      all_relationships:allCardRelationships.checked, content:privateEdition && !isPedigree() && !isFan() ? exportContent.value : 'tree',
      appendix:exportAppendix.checked, appendix_images:appendixImages.checked,
      search:wordInput.value, search_scope:wordVisible.checked ? 'visible' : 'all'
    };
  }
  const currentPeople = () => visiblePeople || allPersonIds;
  wireSelection(model,template,currentPeople,currentSettings,() => exportFilename('html','tree',false));
  const copyMap = wireExportCode(model,source,currentSettings);
  const fullscreenButton = document.getElementById('toggle-fullscreen');
  const albumFullscreenButton = document.getElementById('album-fullscreen');
  let fallbackFullscreen = false;
  function isNativeFullscreen() {
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  }
  function isViewerFullscreen() {
    return isNativeFullscreen() || fallbackFullscreen;
  }
  function syncFullscreenState() {
    const active = isViewerFullscreen();
    document.documentElement.classList.toggle('viewer-fullscreen', active);
    const label = ui(active ? 'Exit full screen' : 'Full screen');
    if (fullscreenButton) {
      fullscreenButton.setAttribute('aria-pressed', String(active));
      fullscreenButton.setAttribute('aria-label', label);
      fullscreenButton.title = label;
    }
    if (albumFullscreenButton) {
      const albumActive = active || Boolean(albumPanel?.classList.contains('album-maximized'));
      const albumLabel = ui(albumActive ? 'Exit full screen' : 'Full screen');
      albumFullscreenButton.setAttribute('aria-pressed', String(albumActive));
      albumFullscreenButton.setAttribute('aria-label', albumLabel);
      albumFullscreenButton.title = albumLabel;
    }
    if (overview && svg) requestAnimationFrame(() => { if (overview && svg) fit(); });
  }
  async function toggleViewerFullscreen({albumMode = false} = {}) {
    const docEl = document.documentElement;
    const req = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (isNativeFullscreen()) {
      fallbackFullscreen = false;
      albumPanel?.classList.remove('album-maximized');
      try { await exit?.call(document); } catch { /* ignore */ }
      syncFullscreenState();
      return;
    }
    if (albumMode && albumPanel?.classList.contains('album-maximized')) {
      albumPanel.classList.remove('album-maximized');
      fallbackFullscreen = false;
      syncFullscreenState();
      return;
    }
    if (!albumMode && fallbackFullscreen) {
      fallbackFullscreen = false;
      syncFullscreenState();
      return;
    }
    if (req) {
      try {
        await req.call(docEl);
        if (isNativeFullscreen()) {
          if (albumMode) albumPanel?.classList.remove('album-maximized');
          syncFullscreenState();
          return;
        }
      } catch { /* Fall back to full-viewport mode when Fullscreen API is blocked. */ }
    }
    if (albumMode && albumPanel) albumPanel.classList.add('album-maximized');
    else fallbackFullscreen = true;
    syncFullscreenState();
  }
  if (fullscreenButton) fullscreenButton.onclick = () => toggleViewerFullscreen();
  const onFullscreenChange = () => {
    if (!isNativeFullscreen()) {
      fallbackFullscreen = false;
      albumPanel?.classList.remove('album-maximized');
    }
    syncFullscreenState();
  };
  document.addEventListener('fullscreenchange', onFullscreenChange);
  document.addEventListener('webkitfullscreenchange', onFullscreenChange);
  syncFullscreenState();

  album = typeof wireAlbum === 'function' ? wireAlbum({
    model, fullGraph, getDiagramView: () => diagramView, getSelected: () => selected,
    getBranchOption: () => branchOption, getScope: () => scope,
    isComparison: () => Boolean(comparison), isLineage: () => Boolean(lineage),
    currentPeople, allPersonIds, getExcludeInLaws: () => strictFilter.checked,
    peopleOptions, peopleById, personName, birthYears, wirePersonPicker,
    photoViewer, photoBody, enableScanZoom, linkPlaces,
    toggleFullscreen: () => toggleViewerFullscreen({albumMode: true}),
    syncFullscreenState
  }) : null;
  const openMap = archive && wireArchive(archive, personName, wordSearch.select, currentPeople,
    () => branchOption?.value || selected, () => diagramView.graph, () => options, copyMap, setHideAddresses);
  // A generated page starts with the same controls and rendering paths as
  // an interactive selection. All input names were resolved to internal IDs.
  // Large local trees open focused on a readable starting branch rather than
  // laying out thousands of unrelated cards at once. Show full tree stays one click away.
  const LARGE_TREE_THRESHOLD = 500;
  function largestConnectedComponent() {
    const adj = new Map();
    function link(a, b) {
      let list = adj.get(a);
      if (!list) adj.set(a, list = []);
      list.push(b);
    }
    for (const [partners, children] of familyView.families) {
      const members = partners.concat(children);
      if (members.length < 2) continue;
      for (let i = 1; i < members.length; i++) {
        link(members[0], members[i]);
        link(members[i], members[0]);
      }
    }
    for (const [parent, children] of fullGraph.children) {
      for (const [child] of children) {
        link(parent, child);
        link(child, parent);
      }
    }
    const seen = new Set();
    let best = new Set();
    for (const start of adj.keys()) {
      if (seen.has(start)) continue;
      const comp = new Set([start]);
      seen.add(start);
      const queue = [start];
      for (let i = 0; i < queue.length; i++) {
        for (const next of adj.get(queue[i]) || []) {
          if (!seen.has(next)) {
            seen.add(next);
            comp.add(next);
            queue.push(next);
          }
        }
      }
      if (comp.size > best.size) best = comp;
    }
    return best;
  }
  function largeTreeInitialStart() {
    let rootId = model.rootPerson && peopleOptions.has(model.rootPerson) ? model.rootPerson : null;
    if (!rootId) {
      const mainComponent = largestConnectedComponent();
      rootId = model.people.find(p => !p.unnamed && mainComponent.has(p.id)
          && (fullGraph.parents.has(p.id) || fullGraph.children.has(p.id)))?.id
        || model.people.find(p => !p.unnamed && mainComponent.has(p.id))?.id
        || model.people.find(p => !p.unnamed)?.id
        || model.people[0]?.id;
    }
    const option = peopleOptions.get(rootId);
    if (!option) return null;
    const root = branchRoot(option, 'direct', false);
    const direct = computeBranch(root, 'direct', false);
    const directWithPartners = showPartners.checked
      ? withDocumentedPartners(direct, familyView.families, null) : direct;
    if (directWithPartners.people.size <= 450) {
      return {option, scope: 'direct', direction: null};
    }
    const anc = branchKinshipScope(option.value, fullGraph, familyView.families, {
      mode: 'ancestors', excludeInLaws: false, generations: 3, expand: [], allPeople: allPersonIds
    });
    return {
      option,
      scope: anc.people.size > 1 ? 'ancestors' : 'descendants',
      direction: {generations: 3}
    };
  }
  const preset = model.preset;
  if (!preset) {
    const initial = model.initialView;
    if (initial) {
      viewPicker.value = initial.view;
      fontPicker.value = initial.font;
      appliedWidth = widthSlider.value = String(initial.width);
      junctionDots.checked = initial.junctionDots;
      whiteBackground.checked = initial.whiteBackground;
      kinshipColors.checked = initial.kinshipColors;
    }
    const start = !model.initialPerson && !initial?.overview && !model.initialMap && model.people.length > LARGE_TREE_THRESHOLD
      ? largeTreeInitialStart() : null;
    if (start) {
      if (directionalScope(start.scope)) showPartners.checked = false;
      await changeScope(start.option, start.option.value, start.scope, null, 0, start.direction);
    } else {
      await showView({focus: Boolean(model.initialPerson) && !initial?.overview});
    }
    if (initial?.overview && !treeControls.classList.contains('collapsed')) controlsToggle.onclick();
  } else {
    for (const [control,value] of [
      [recent,preset.recent],[showPartners,preset.partners],[compactLayout,preset.compact],
      [diagonalBranches,preset.diagonal],[roundedBranches,preset.rounded],[junctionDots,preset.junction_dots],
      [alignTips,preset.align_tips],[oldestAtBottom,preset.oldest_at_bottom],[flipHorizontal,preset.mirror],
      [kinshipColors,preset.kinship_colors],[allCardRelationships,preset.all_relationships],
      [whiteBackground,preset.white_background],[exportAppendix,preset.appendix]
    ]) control.checked = value;
    setReading(preset);
    restoreFolds=new Set(preset.collapse || []);
    strictFilter.checked = Boolean(preset.exclude_in_laws || preset.scope === 'blood-branch');
    if (preset.layout === 'fan') fanOption.disabled = false;
    layoutPicker.value = preset.layout;
    viewPicker.value = preset.view;
    portraitPreference = preset.portraits ?? null;
    showArms.checked = preset.arms ?? true;
    setRecordMode(preset.record_links);
    exportContent.value = preset.content;
    appendixImages.checked = preset.appendix_images ?? true;
    fontPicker.value = preset.font;
    appliedWidth = widthSlider.value = String(preset.width);
    if (preset.search) wordInput.value = preset.search;
    wordVisible.checked = preset.search_scope === 'visible';
    if (preset.compare) {
      setCompareVisible(true);
      compareOptions.splice(0,2,...preset.compare.map(id => peopleOptions.get(id)));
      comparePickers.forEach(picker => picker.close());
      await showComparison(preset.scope,preset.compare_descendants || [],Boolean(preset.compare_ancestors));
    } else {
      const degree = preset.scope.startsWith('direct-') ? Number(preset.scope.at(-1)) : 0;
      await changeScope(peopleOptions.get(preset.anchor),preset.anchor || '',
        degree ? 'direct-expanded' : preset.scope === 'blood-branch' ? 'branch' : preset.scope,null,degree,preset);
    }
    if (preset.highlight) selectPerson(svg.querySelector('#'+CSS.escape(preset.highlight)),true);
    if (preset.render) {
      if (saveAs.disabled) throw new Error('No people to export.');
      const format = preset.render;
      const print = preset.print_mode && {mode:preset.print_mode,paper:preset.paper,
        font:preset.font,content:preset.print_mode === 'book' ? 'profiles' : preset.content,progress:async () => {}};
      if (print?.mode === 'groups') {
        await loadTreePdfFonts();
        Object.assign(print,makeFamilySheet(printSnapshot(),print.paper,preset.years));
      }
      const blob = preset.graphic ? await renderGraphic(preset.graphic,format.toLowerCase())
        : await saveTree(format,saveAs,svgStatus,print,file => file);
      const reader = new FileReader();
      reader.onload = () => { document.body.textContent = 'GenealibFile:' + reader.result.split(',')[1]; };
      reader.readAsDataURL(blob);
    }
  }
  treeControls.inert = false;
  if (model.initialMap) openMap(model.initialMap);
  if (guided) {
    const defaults = viewState();
    const byName = new Map(options.map(o => [o.dataset.name, o.value]));
    tour = await startKennedyTour({
      byName, openMap:() => openMap(null,showPersonDetails), fit,
      swap() {
        compareOptions.reverse();
        comparePickers.forEach(picker => picker.close());
        return showComparison();
      },
      async show(state) {
        comparePickers.forEach(picker => picker.close());
        compareOptions.fill(null);
        await restoreView({...defaults, ...state});
      },
      focus(id) {
        const card = svg.querySelector('#' + CSS.escape(id));
        if (card) {
          selectPerson(card,Boolean(branchOption));
          focusDemoFamily(card);
        }
      },
      leave() {
        tour = null;
        applyKinshipColors();
        mainPicker.close();
        comparePickers.forEach(picker => picker.close());
        if (overview) fit();
        else if (svg.querySelector('.selected')) centerOn(svg.querySelector('.selected'));
      }
    });
  }
  function cardOffset(card) {
    const bounds = card.getBoundingClientRect(), box = viewport.getBoundingClientRect();
    return {x:bounds.left + bounds.width/2 - box.left, y:bounds.top + bounds.height/2 - box.top};
  }
  function restoreCardOffset(card, offset) {
    const moved = svg.querySelector('#' + CSS.escape(card.id));
    if (moved) {
      const next = cardOffset(moved);
      viewport.scrollBy(next.x - offset.x, next.y - offset.y);
    }
  }
  async function refreshViewer() {
    const frame = currentFrame();
    // Changes to fact text can move whole branches. Hold
    // the card nearest the center in place, even if the user panned away.
    const center = !frame.overview && nearestCard(viewport.getBoundingClientRect());
    const offset = center && cardOffset(center);
    const activeCollection = main.querySelector('.branch-collection')?.id;
    model.refreshLanguage();
    updateEdition();
    indexGalleries();
    profiles = Array.from(profileList.querySelectorAll(':scope > details'));
    syncBiographyVisibility();
    linkPlaces(document.getElementById('archive-details'));
    searchPeople = personPickerIndex(options, archive);
    comparePickers.forEach(picker => picker.sync());
    dnaPercent = percentFormat();
    fanLimitCache = null;
    comparePairCache = null;
    relativeLabels.clear();
    cardPreviews.clear();
    wordSearch.resetIndex(null);
    pdfStatus.hidden = svgStatus.hidden = true;
    // Redraw with the existing selection and graph. The history key contains
    // only IDs and control values, so a language change preserves Forward.
    restoreFolds=folds;
    await changeScope(branchOption, selected, scope, comparison && currentComparison(), directDegree);
    restoreFrame(frame);
    if (center) restoreCardOffset(center, offset);
    if (activeCollection) document.getElementById(activeCollection)?.classList.add('branch-collection');
    syncFullscreenState();
    album?.refreshLanguage();
    await tour?.translate();
  }
  return refreshViewer;
}
