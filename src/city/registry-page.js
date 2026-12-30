import { startPreview, vehicleFacts } from './vehicle-details.js';
import { choose } from './choose.js';
import { dimensions, starter, statuses } from './registry-filters.js';

const repo = 'https://github.com/ubermuda/montreal-drift';
const tracker = repo + '/blob/main/docs/landmarks/registry.md';
const $ = id => document.getElementById(id);
const dialog = document.querySelector('dialog');
const number = n => n.toLocaleString('en-CA');

for (const link of document.querySelectorAll('.game')) link.href = import.meta.env.DEV ? './city.html' : './';

function element(tag, text, cls) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function button(text, click, cls) {
  const b = element('button',text,cls);
  b.onclick = click;
  return b;
}
function link(text, url, cls) {
  const a = element('a',text,cls);
  a.href = url;
  return a;
}
function driveAction(row) {
  const { label, href, hint } = row.drive;
  if (!href) return element('span',label,'no-drive');
  const action = link(label,href,'drive-link');
  action.title = hint;
  action.setAttribute('aria-label',label+' · '+(row.tenant || row.name)+'. '+hint);
  return action;
}
function badge(status) {
  const label = element('span',status,'badge');
  label.style.setProperty('--tone',statuses[status][0]);
  label.prepend(element('i','','dot'));
  return label;
}
async function copy(trigger,text) {
  const last = trigger.lastChild;
  const label = last.textContent;
  try {
    await navigator.clipboard.writeText(text);
    last.textContent = 'Copied!';
    trigger.disabled = true;
    setTimeout(() => { last.textContent = label; trigger.disabled = false; },1600);
  } catch {
    window.prompt('Copy this text',text);
  }
}

const worker = new Worker(new URL('./registry-worker.js',import.meta.url), { type:'module' });
function init({summary:{counts,categories,models,areas,businesses,pilot},notes}) {
  for (const note of notes.filter(note => note.includes('unavailable') || note.startsWith('Could not load'))) {
    $('workspace').before(element('p',note,'notice'));
  }
  const section = stats => stats.game ? 'Status · In game / tracked' : stats.ready ? 'Status · Ready / tracked' : 'For review';
  const groups = [...categories].sort((a,b) => Number(!!b[1].game)-Number(!!a[1].game)
    || b[1].ready-a[1].ready || b[1].total-a[1].total);
  const statusButtons = new Map(), categoryButtons = new Map();
  let state, request = 0, timer, focusResults = false;
  const groupLabel = ({game,ready,total}) => (game || ready ? number(game || ready) + ' / ' : '') + number(total);
  $('totals').textContent = 'Gallery · ' + number(models.game) + ' in game · ' + number(models.preview) + ' preview only';
  $('bar').title = 'Gallery models in game and preview only';
  for (const [status,n] of [['In game',models.game],['Preview only',models.preview]]) {
    const segment = element('i');
    segment.style.flex = n;
    segment.style.setProperty('--tone',statuses[status][0]);
    if (n) $('bar').append(segment);
  }
  for (const [status,n] of Object.entries(counts)) {
    const b = button(status,() => change({status:state.status === status ? '' : status}));
    b.style.setProperty('--tone',statuses[status][0]);
    b.prepend(element('i','','dot'));
    b.append(element('b',number(n)));
    b.title = statuses[status][1];
    statusButtons.set(status,b);
    $('statuses').append(b);
  }
  let heading;
  for (const [category,stats] of [['',null],...groups]) {
    const b = button('',() => change({category}));
    categoryButtons.set(category,b);
    if (stats && heading !== section(stats)) {
      heading = section(stats);
      $('categories').append(element('h3',heading));
    }
    $('categories').append(b);
    if (!stats) { b.textContent = 'All categories'; continue; }
    const line = element('span','','line');
    line.append(element('span',category || 'All categories'),element('small',groupLabel(stats)));
    b.append(line);
    b.setAttribute('aria-label',category + ' · ' + section(stats) + ' · ' + groupLabel(stats));
    if (!stats.game && !stats.ready) continue;
    const bar = element('i','',stats.game ? '' : 'ready'), fill = element('span');
    fill.style.width = (100*(stats.game || stats.ready) / stats.total) + '%';
    bar.append(fill);
    b.append(bar);
  }
  const categorySelect = choose($('category'),'Category',[['','All categories'],...groups.map(([k]) => [k,k])],'',category => change({category}));
  const areaSelect = choose($('area'),'Area',[['','All areas'],...areas.map(k => [k,k])],'',area => change({area}));

  const selectors = {};
  const optionsByKey = {...dimensions};
  if (businesses.length) {
    $('business').hidden = false;
    optionsByKey.business = ['Business type',...businesses];
  }
  for (const [key,[label,...options]] of Object.entries(optionsByKey)) {
    const choices = [['',label],...options.map(value => [value,key==='business' ? value : label+' · '+value])];
    selectors[key] = choose($(key),label,choices,'',value => change({[key]:value}));
  }

  const pilotButtons = new Map();
  const pilotLabels = { all:'Saint-Denis pilot', object:'Objects', segment:'Segments' };
  for (const [key,label] of Object.entries(pilotLabels)) {
    const title = key === 'all' ? label + (pilot.segment ? '' : ' · '+number(pilot.object)+' objects')
      : label+' · '+number(pilot[key]);
    const control = button(title,() => change({pilot:state.pilot === key ? '' : key}));
    pilotButtons.set(key,control);
    $('pilot').append(control);
  }

  function read() {
    const params = new URLSearchParams(location.search);
    const valid = (key,set) => set.has(params.get(key)) ? params.get(key) : '';
    const filters = {};
    for (const [key,options] of Object.entries(optionsByKey)) filters[key] = valid(key,new Set(options.slice(1)));
    return { ...filters, q:params.get('q') || '', status:valid('status',statusButtons), area:valid('area',new Set(areas)),
      pilot:valid('pilot',pilotButtons), category:valid('category',categories), page:Math.max(1,parseInt(params.get('page'),10)||1), id:params.get('id') || '',
      component:params.get('id') ? params.get('component') || '' : '' };
  }
  function save(method) {
    const params = new URLSearchParams();
    for (const [key,value] of Object.entries(state)) if (value && !(key==='page' && value===1)) params.set(key,value);
    const url = './compendium' + (params.size ? '?' + params : '');
    if (new URL(url,location.href).href !== location.href) history[method](null,'',url);
  }
  function change(fields, method='pushState') {
    state = { ...state, page:1, ...fields };
    show(method);
  }
  function rowView(row) {
    const item = element('article','','row');
    const place = element('div');
    const open = () => {
      if ($('list').getAttribute('aria-busy') === 'true') return;
      state.id = row.id;
      save('pushState');
      details(row);
    };
    place.append(button(row.tenant || row.name,open));
    const address = row.address === row.name ? '' : row.address;
    const sign = row.tenant && row.tenant!==row.name ? 'Game sign · '+row.name : '';
    const subtitle = [row.french !== row.name && row.french,row.role,row.pilot && 'Saint-Denis · '+row.kind,address,sign,row.businessType,row.status==='Claimed' && row.owner && 'Claimed by '+row.owner].filter(Boolean).join(' · ');
    if (subtitle) place.append(element('p',subtitle,'location'));
    const area = element('span',[row.category,row.churchUse,row.area].filter(Boolean).join(' · '),'area');
    const action = row.slug ? link('Preview ↗','./preview.html?building='+encodeURIComponent(row.slug),'action')
      : button(row.status==='Ready' ? 'Start →' : 'Details →',open,'action');
    action.setAttribute('aria-label',action.textContent + ' ' + (row.tenant || row.name));
    const meta = element('div','','meta');
    meta.append(badge(row.status));
    if (row.fidelity) meta.append(element('span',row.fidelity === 'Unknown' ? 'Fidelity unknown' : row.fidelity));
    if (row.presence && row.presence !== row.status) area.append(element('small','Presence · '+row.presence));
    const links = element('div','','row-links');
    links.append(action,driveAction(row));
    item.append(place,area,meta,links);
    return item;
  }
  function show(method='replaceState') {
    $('search').value = state.q;
    for (const [key,select] of Object.entries(selectors)) {
      if (select.value !== state[key]) select.set(state[key]);
      $(key).classList.toggle('active',!!state[key]);
    }
    const applied = [state.status, pilotLabels[state.pilot]];
    for (const key of Object.keys(selectors)) {
      if (state[key]) applied.push(optionsByKey[key][0] + ' · ' + state[key]);
    }
    $('applied').textContent = applied.filter(Boolean).join(' / ');
    if (categorySelect.value !== state.category) categorySelect.set(state.category);
    if (areaSelect.value !== state.area) areaSelect.set(state.area);
    for (const [key,b] of statusButtons) b.setAttribute('aria-pressed',String(key===state.status));
    for (const [key,b] of categoryButtons) b.setAttribute('aria-pressed',String(key===state.category));
    $('pilot').hidden = !pilot.object && !pilot.segment && !state.pilot;
    for (const [key,b] of pilotButtons) {
      b.hidden = key !== 'all' && !pilot.segment && state.pilot !== key;
      b.setAttribute('aria-pressed',String(key===state.pilot));
    }
    save(method);
    clearTimeout(timer);
    $('list').setAttribute('aria-busy','true');
    const message = { ...state, request:++request };
    timer = setTimeout(() => worker.postMessage(message),method === 'replaceState' && state.q ? 100 : 0);
  }
  function update({data}) {
    if (data.request !== request) return;
    $('list').setAttribute('aria-busy','false');
    const { rows, pages, page, count, detail } = data;
    state.page = page;
    if (!detail && state.id) {
      dialog.dataset.entry = state.id;
      modal('Entry unavailable',element('p','This entry is missing from the loaded inventory. Check the ID or retry when connected.'),
        element('code',state.id),button('Retry',() => location.reload(),'primary'));
    }
    save('replaceState');
    const label = state.business || state.category || pilotLabels[state.pilot] || 'All categories';
    $('count').textContent = label + ' · ' + number(count) + (count===1 ? ' result' : ' results');
    const hints = {
      Vehicles:'Search in English or French. Select a vehicle to inspect its model and compare default handling estimates.',
      Footprints:'Each outline is a candidate. Verify the map geometry and check adjoining parts before claiming.',
      Streets:'Records group streets by name. Describe the exact segment and both approaches in your issue.',
      'Building leads':'These leads may refer to a tenant, a shared footprint or a former building.',
      Crossings:'Check the bridge, approaches and separate road levels. A crossing can already carry traffic.',
      Storefronts:'Business names come from source records. Game signs are fictional. Check current occupancy before starting.',
      'Railway tracks':'Search by name, operator, track ID, bridge or tunnel. Each result represents a mapped line. Use Presence to check game coverage.',
      'Cycling segments':'Each result represents one municipal segment. A route can include many segments. Search a street, REV, winter or a facility type.',
      BIXI:'Station data comes from a snapshot. Dock shapes and orientation may be estimates.',
    };
    const hint = state.pilot ? 'Sherbrooke to Jean-Talon, nearby cross streets and residential blocks. Use Presence to filter out unplaced records.'
      : state.business === 'Banks and ATMs' ? 'Search for a bank, caisse, ATM or guichet. Select In game under Presence to find fictional signs.'
      : state.business ? 'Check business records and current occupancy. One address can have several tenants.'
      : state.status ? statuses[state.status][1] : hints[state.category];
    $('hint').textContent = state.confidence
      ? 'At least one component has this accuracy rating. Other parts may differ.'
      : hint || 'Open More filters and choose Ready to find a starting point.';
    $('clear').hidden = !state.pilot && !state.q && !state.status && !state.category && !state.area && !Object.keys(selectors).some(k=>state[k]);
    $('list').replaceChildren(...rows.map(rowView));
    $('empty').hidden = count > 0;
    $('page').textContent = state.page + ' / ' + pages;
    $('prev').disabled = state.page===1;
    $('next').disabled = state.page===pages;
    document.querySelector('.pager').hidden = pages===1;
    if (focusResults) $('list').querySelector('button')?.focus({preventScroll:true});
    focusResults = false;
    if (detail) details(detail);
    else if (!state.id && dialog.open && dialog.dataset.entry) dialog.close();
  }
  let stopPreview;
  function releasePreview() {
    stopPreview?.();
    stopPreview = undefined;
  }
  dialog.addEventListener('close', () => { if (!dialog.open) releasePreview(); });
  function modal(title,...children) {
    releasePreview();
    const h = element('h2',title);
    h.id = 'title';
    $('details').replaceChildren(h,...children);
    dialog.showModal();
    $('details').scrollTop = 0;
  }
  function attribution(people, scope) {
    const list = element('dl','','credits');
    list.setAttribute('aria-label',scope+' contributors');
    for (const {role,name} of people || []) list.append(element('dt',role),element('dd',name));
    return list.childElementCount ? list : element('p','No contributors recorded for this '+scope+'.','quiet');
  }
  function references(lines) {
    if (!lines?.length) return element('p','No sources recorded.','quiet');
    const list = element('ul','','references');
    for (const line of lines) {
      const item = element('li');
      // Keep source notes intact. Only explicit web URLs and project files are links.
      for (const part of line.split(/(https?:\/\/[^\s<>"]+|\b(?:docs|src|buildings|public)\/[\w./-]+\.(?:md|json|js|tsv|csv|png|jpg)\b)/g)) {
        if (/^https?:\/\//.test(part)) {
          const text = part.replace(/[.,;]+$/,'');
          const url = text.endsWith(')') && !text.includes('(') ? text.slice(0,-1) : text;
          item.append(link(url,url),part.slice(url.length));
        } else if (/^(docs|src|buildings|public)\//.test(part) && !part.includes('..')) {
          item.append(link(part,repo+'/blob/main/'+part));
        } else item.append(part);
      }
      list.append(item);
    }
    return list;
  }
  function assessment(row) {
    const facts = element('dl','','facts');
    for (const [label,value] of [['Status',badge(row.status)],['Presence',row.presence],['Fidelity',row.fidelity]]) {
      const pair = element('div'), dd = element('dd');
      dd.append(value || 'Unknown');
      pair.append(element('dt',label),dd);
      facts.append(pair);
    }
    return facts;
  }
  function components(row) {
    const parts = element('section','','parts');
    parts.append(element('h3','Component accuracy'));
    if (!row.components?.length) parts.append(element('p','No components assessed yet.','quiet'));
    for (const part of row.components || []) {
      const article = element('article');
      article.dataset.component = part.id;
      const share = button('Copy component link',e => {
        const url = new URL(location.href);
        url.searchParams.set('component',part.id);
        copy(e.currentTarget,url.href);
      });
      const footer = element('div','','part-links');
      footer.append(element('small','Component ID · '+part.id),share);
      const tag = element('span',part.confidence,'confidence');
      tag.dataset.confidence = part.confidence;
      const title = element('div','','line');
      title.append(element('h4',part.name),tag);
      article.append(title,element('p','Fidelity · '+part.fidelity,'quiet'),references(part.evidence),
        attribution(part.contributors,'component'),footer);
      parts.append(article);
    }
    return parts;
  }
  function dateText(value) {
    const date = new Date(value);
    return isNaN(date) ? String(value) : date.toLocaleDateString('en-CA',{dateStyle:'medium',timeZone:'UTC'});
  }
  function stationInfo(row) {
    const source = row.provenance;
    const station = element('section','','station');
    const season = source.season;
    station.append(element('h3','BIXI · Station '+source.short_name),
      element('p',[season,source.capacity+' docks reported'].filter(Boolean).join(' · ')),
      element('p','Snapshot · '+dateText(source.observed)+' · '+source.bikes+' bikes reported. Availability and service may have changed.','quiet'));
    const report = element('p','','quiet');
    report.setAttribute('role','status');
    const check = button('Check live availability',() => {
      check.disabled = true;
      report.textContent = 'Checking BIXI…';
      const {port1,port2} = new MessageChannel();
      const finish = text => {
        clearTimeout(timeout);
        port1.close();
        report.textContent = text;
        check.disabled = false;
      };
      const fallback = 'Live availability unavailable. Showing the dated snapshot above.';
      const timeout = setTimeout(() => finish(fallback),12000);
      port1.onmessage = ({data}) => {
        if (!['live','cached'].includes(data?.mode) || !Number.isFinite(data.bikes)) return finish(fallback);
        const bikes = data.renting ? data.bikes+' bikes' : 'Rentals paused';
        const docks = data.returning ? data.docks+' free docks' : 'Returns paused';
        const stamp = new Date(data.reported).toLocaleString('en-CA',{timeZone:'America/Toronto'});
        finish([data.mode==='live' ? 'Live feed' : 'Cached report',bikes,docks,stamp+' Montréal time'].join(' · '));
      };
      worker.postMessage({station:row.id},[port2]);
    });
    station.append(check,report);
    return station;
  }
  function vehicleDetails(row,body) {
    const viewer = element('section','Loading 3D preview…','vehicle-view');
    viewer.setAttribute('aria-label',row.name+' preview');
    const facts = element('dl','','vehicle-stats');
    for (const [label,value] of vehicleFacts(row.stats)) {
      const pair = element('div');
      pair.append(element('dt',label),element('dd',value));
      facts.append(pair);
    }
    const note = row.kind==='player'
      ? 'Player defaults before tuning. Grip and sturdiness use the default settings as 1×.'
      : 'Grip and sturdiness use the sedan as 1×. Traffic may drive below its top speed.';
    body.push(element('p',[row.french!==row.name && row.french,row.role,row.status].filter(Boolean).join(' · ')),
      viewer,element('h3','Gameplay estimates'),facts,element('p',note,'quiet'));
    return viewer;
  }
  function details(row) {
    const body = [];
    const viewer = row.category === 'Vehicles' && vehicleDetails(row,body);
    if (!viewer) body.push(element('p',[row.category,row.area,row.address!==row.name && row.address].filter(Boolean).join(' · ')),assessment(row));
    const destination = element('div','','destination');
    destination.append(driveAction(row));
    if (row.drive.hint) destination.append(element('small',row.drive.hint));
    body.push(destination);
    const source = row.provenance;
    if (row.relatedSites || row.sportsCount) {
      const related = element('div','','actions');
      for (const {id,name} of row.relatedSites || []) {
        related.append(button(name, () => change({ id, component:'' })));
      }
      if (row.sportsCount) related.append(button('Sports · ' + number(row.sportsCount), () => {
        dialog.close();
        state = Object.fromEntries(Object.keys(state).map(key => [key,'']));
        change({ category:'Sports', q:row.name });
        $('browse').scrollIntoView({block:'start'});
      }));
      body.push(element('h3','Related sites'),related);
    }
    if (row.pilot) {
      body.push(element('p','Saint-Denis pilot · '+(row.kind==='segment' ? 'Street segment' : 'Individual object')));
      if (source?.placement || source?.reason) {
        body.push(element('p',source.placement || 'Unplaced · '+source.reason,'quiet'));
      }
      else if (row.presence !== 'In game') body.push(element('p',row.presence==='Absent'
        ? 'Unplaced. This record documents a feature outside the rendered layer.'
        : 'Placement in the game has not been confirmed.','quiet'));
    }
    if (row.tenant) {
      if (row.tenant!==row.name) body.push(element('p','In-game sign · '+row.name));
      body.push(element('p',[!row.bankKind && row.businessType,row.storeType?.replaceAll('_',' '),row.brand!==row.tenant && row.brand,
        source?.snapshot && 'Map snapshot · '+dateText(source.snapshot)].filter(Boolean).join(' · ')));
      body.push(element('p',row.occupancyNote || (row.bankKind ? 'Entrance position and current services are unverified.' :
        'Current occupancy and entrance location need verification.'),'quiet'));
      if (source?.position) body.push(element('p','Location · '+source.position+(source.areaEstimated ? ' · Approximate area' : ''),'quiet'));
      if (source?.addressSource && source.addressSource!==source.url) {
        body.push(element('h4','Address source'),references([source.addressSource]));
      }
    }
    if (row.category === 'Railway tracks') {
      const coverage = {
        'In game':'The game includes this line in its surface track layer. Gaps are possible.',
        Absent:'The track is mapped but omitted from the game.',
        Unknown:'Rendering coverage has not been confirmed.',
      };
      body.push(element('p',['About '+number(Math.round(source.metres))+' m mapped',
        source.layer != null && 'Map layer '+source.layer].filter(Boolean).join(' · ')),
        element('p',coverage[row.presence]+' Map layers indicate stacking order. Layer 0 is the default.','quiet'));
    }
    if (row.category === 'Cycling segments') {
      const season = source.winter === null ? 'Four-season status unknown' :
        source.winter ? 'Four-season designation' : 'Seasonal designation';
      const drawn = {
        'In game':'Parts of the segment appear in the game. Gaps are possible.',
        Absent:'No cycling strip was generated here.', Unknown:'Rendering coverage unknown.',
      };
      body.push(element('p',[source.typeLabel !== row.name && source.typeLabel, season,
        'About '+number(Math.round(source.metres))+' m'].filter(Boolean).join(' · ')),
        element('p',drawn[row.presence]+' Coordinates mark the approximate midpoint.','quiet'));
      if (row.presence==='In game' && source.winter!==true) {
        body.push(element('p','Markings are hidden under winter snow.','quiet'));
      }
    }
    if (source?.station_id != null) {
      body.push(stationInfo(row));
    }
    if (row.status!=='In game' && row.status!=='Preview only') body.push(element('p',statuses[row.status][1]));
    if (Number.isFinite(row.x) && Number.isFinite(row.z) && (row.x || row.z) && !row.address.startsWith('x ')) {
      body.push(element('p','Game coordinates · x ' + row.x + ', z ' + row.z));
    }
    if (row.status==='Claimed' && row.owner) body.push(element('p','Claimed by '+row.owner));
    const actions = element('div','','actions');
    if (row.slug) {
      actions.append(link('Open in 3D ↗','./preview.html?building='+encodeURIComponent(row.slug),'primary'));
    } else if (row.status==='In game') {
      if (!viewer) body.push(element('p','This feature is part of the city scene. Look for it in the game near the listed area.'));
      actions.append(link('Open game ↗',document.querySelector('.game').href,'primary'));
    } else {
      const site = (row.pilot && !row.query) || row.status==='Site' || /^(bixi|store):/.test(row.id);
      const query = new URLSearchParams({ q:'is:open "' + (row.tenant || row.name) + '"' });
      body.push(link('Check open issues and pull requests ↗',repo+'/issues?'+query));
      if (!site && row.query && (row.status==='Ready' || row.query.startsWith('fp:'))) {
        const command = starter(row.query);
        body.push(element('p','Run this from the project folder after npm install. Check the footprint and survey stairs, ramps and changes in level.'),element('code',command));
        actions.append(button('Copy command',e => copy(e.currentTarget,command)));
      }
      if (row.status!=='Claimed') {
        const address = [...new Set([row.tenant || row.name,row.address].filter(Boolean))].join(' — ');
        const reference = 'Compendium entry ' + row.id + '\nhttps://montreal-drift.pages.dev/compendium?id=' + encodeURIComponent(row.id);
        const issue = site ? { title:'Site: '+(row.tenant || row.name), body:address+'\n\n'+reference+'\n\nProposed scope and site references:\n' }
          : { template:'building.yml', title:'Building: '+row.name, address, why:reference+'\n\nSite details and references:\n' };
        body.push(element('p','Submit the issue to discuss scope. To record a claim, update the existing lead or add a generated site ID to the claims table in a pull request. Use one method per site.'));
        body.push(link('How to record a claim ↗',tracker+'#reserve-work'));
        actions.prepend(link(site ? 'Discuss site ↗' : 'Claim on GitHub ↗',repo+'/issues/new?'+new URLSearchParams(issue),'primary'));
      }
    }
    actions.append(button('Copy link',e => copy(e.currentTarget,location.href)));
    body.push(actions,components(row),element('h3','Object contributors'),attribution(row.contributors,'object'),
      element('h3','Sources'),references(row.sources),element('p','Entry ID · '+row.id,'quiet'),
      link('Contribution guide ↗',document.querySelector('.guide').href));
    dialog.dataset.entry = row.id;
    modal(row.tenant || row.name,...body);
    if (viewer) stopPreview = startPreview(viewer,row.kind);
    if (state.component) {
      const target = [...dialog.querySelectorAll('[data-component]')].find(node => node.dataset.component===state.component);
      if (target) {
        target.classList.add('selected');
        target.scrollIntoView({block:'nearest'});
      } else $('details').prepend(element('p','The linked component is unavailable. Showing its object.','notice'));
    }
  }
  $('about').onclick = () => {
    delete dialog.dataset.entry;
    const items = groups.map(([category,stats]) => {
      const item = element('article');
      item.append(element('h4',category+' · '+number(stats.total)+' tracked'),
        element('p',section(stats)+' · '+groupLabel(stats),'quiet'),
        element('p',number(stats.present)+' present in game, including '+number(stats.procedural)+' procedural','quiet'));
      return item;
    });
    modal('How we count',element('p','This is a working inventory. Counts describe tracked entries, including separate entrances and unverified leads. They cannot measure how much of Montréal is complete.'),
      element('p','Status tracks contribution work. Presence tells you where an object appears. Fidelity describes how it was modelled. A procedural storefront can be visible in the game while its business record still needs research.'),
      element('p','Component accuracy filters for any matching part. A confirmed detail does not verify the whole object. Unknown means we lack an assessment.'),
      ...notes.map(note=>element('p',note)),link('Data sources and credits ↗',tracker),element('h3','Coverage by category'),...items);
  };
  function dismiss() {
    // Clear the ID before a new search can issue a request with the old selection.
    if (state.id) { state.id = state.component = ''; save('replaceState'); }
    releasePreview();
    dialog.close();
  }
  dialog.querySelector('.close').onclick = dismiss;
  dialog.oncancel = e => { e.preventDefault(); dismiss(); };
  $('search').oninput = e => change({ q:e.target.value },'replaceState');
  $('share').onclick = e => copy(e.currentTarget,location.href);
  $('clear').onclick = () => { change({q:'',pilot:'',status:'',category:'',area:'',presence:'',fidelity:'',confidence:'',business:''}); $('search').focus(); };
  function turn(delta) {
    focusResults = true;
    change({page:state.page+delta});
    $('browse').scrollIntoView({block:'start'});
  }
  $('prev').onclick = () => turn(-1);
  $('next').onclick = () => turn(1);
  window.onpopstate = () => { state = read(); show(); };
  worker.onmessage = update;
  state = read();
  $('workspace').hidden = false;
  show();
}
function failed() {
  $('totals').textContent = 'Could not load the inventory.';
  $('about').textContent = 'Retry';
  $('about').onclick = () => location.reload();
}
worker.onerror = failed;
worker.onmessage = ({data}) => data.failed ? failed() : init(data);
