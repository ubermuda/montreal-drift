import { choose } from './choose.js';
import { starter, statuses } from './registry-filters.js';

const repo = 'https://github.com/ubermuda/montreal-drift';
const tracker = repo + '/tree/main/docs/landmarks';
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
function init({summary:{counts,categories,models,areas},notes}) {
  const section = stats => stats.game ? 'In game / tracked' : stats.ready ? 'Ready / tracked' : 'For review';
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

  function read() {
    const params = new URLSearchParams(location.search);
    const valid = (key,set) => set.has(params.get(key)) ? params.get(key) : '';
    return { q:params.get('q') || '', status:valid('status',statusButtons), area:valid('area',new Set(areas)),
      category:valid('category',categories), page:Math.max(1,parseInt(params.get('page'),10)||1), id:params.get('id') || '' };
  }
  function save(method) {
    const params = new URLSearchParams();
    for (const [key,value] of Object.entries(state)) if (value && !(key==='page' && value===1)) params.set(key,value);
    const url = location.pathname + (params.size ? '?' + params : '');
    if (location.pathname + location.search !== url) history[method](null,'',url);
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
    place.append(button(row.name,open));
    const address = row.address === row.name ? '' : row.address;
    const subtitle = [address, row.owner && '@'+row.owner.replace(/^@/,'')].filter(Boolean).join(' · ');
    if (subtitle) place.append(element('p',subtitle,'location'));
    const area = element('span',[row.category,row.area].filter(Boolean).join(' · '),'area');
    const action = row.slug ? link('Preview ↗','./preview.html?building='+encodeURIComponent(row.slug),'action')
      : button(row.status==='Ready' ? 'Start →' : 'Details →',open,'action');
    action.setAttribute('aria-label',action.textContent + ' ' + row.name);
    item.append(place,area,badge(row.status),action);
    return item;
  }
  function show(method='replaceState') {
    $('search').value = state.q;
    if (categorySelect.value !== state.category) categorySelect.set(state.category);
    if (areaSelect.value !== state.area) areaSelect.set(state.area);
    for (const [key,b] of statusButtons) b.setAttribute('aria-pressed',String(key===state.status));
    for (const [key,b] of categoryButtons) b.setAttribute('aria-pressed',String(key===state.category));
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
    if (!detail) state.id = '';
    save('replaceState');
    const label = state.category || 'All categories';
    $('count').textContent = label + ' · ' + number(count) + (count===1 ? ' result' : ' results');
    const hints = {
      Footprints:'Each outline is a candidate. Verify the map geometry and check adjoining parts before claiming.',
      Streets:'Records group streets by name. Describe the exact segment and both approaches in your issue.',
      'Building leads':'These leads may refer to a tenant, a shared footprint or a former building.',
      Crossings:'Check the bridge, approaches and separate road levels. A crossing can already carry traffic.',
      Storefronts:'Each entry represents one modeled shop, which may have several façades.',
    };
    $('hint').textContent = state.status ? statuses[state.status][1] : hints[state.category]
      || 'Choose Ready for a starter query. Research entries need a location check.';
    $('clear').hidden = !state.q && !state.status && !state.category && !state.area;
    $('list').replaceChildren(...rows.map(rowView));
    $('empty').hidden = count > 0;
    $('page').textContent = state.page + ' / ' + pages;
    $('prev').disabled = state.page===1;
    $('next').disabled = state.page===pages;
    document.querySelector('.pager').hidden = pages===1;
    if (focusResults) $('list').querySelector('button')?.focus({preventScroll:true});
    focusResults = false;
    if (detail) details(detail);
    else if (dialog.open && dialog.dataset.entry) dialog.close();
  }
  function modal(title,...children) {
    const h = element('h2',title);
    h.id = 'title';
    $('details').replaceChildren(h,...children);
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  function details(row) {
    const body = [element('p',[row.category,row.area,row.address].filter(Boolean).join(' · ')),badge(row.status),
      element('p',statuses[row.status][1])];
    if (row.x !== null && row.z !== null && !row.address.startsWith('x ')) {
      body.push(element('p','Game coordinates · x ' + row.x + ', z ' + row.z));
    }
    if (row.owner) body.push(element('p','Contributor · '+row.owner));
    const actions = element('div','','actions');
    if (row.slug) {
      actions.append(link('Open in 3D ↗','./preview.html?building='+encodeURIComponent(row.slug),'primary'));
    } else if (row.status==='In game') {
      body.push(element('p','This feature is part of the city scene. Look for it in the game near the listed area.'));
      actions.append(link('Open game ↗',document.querySelector('.game').href,'primary'));
    } else {
      const site = row.status==='Site';
      const query = new URLSearchParams({ q:'is:open "' + row.name + '"' });
      body.push(link('Check open issues and pull requests ↗',repo+'/issues?'+query));
      if (row.query && (row.status==='Ready' || row.query.startsWith('fp:'))) {
        const command = starter(row.query);
        body.push(element('p','Run this from the project folder after npm install. Check the footprint and survey stairs, ramps and changes in level.'),element('code',command));
        actions.append(button('Copy command',e => copy(e.currentTarget,command)));
      }
      if (row.status!=='Claimed') {
        const address = [...new Set([row.name,row.address].filter(Boolean))].join(' — ');
        const reference = 'Registry entry ' + row.id + '\nhttps://montreal-drift.pages.dev/registry.html?id=' + encodeURIComponent(row.id);
        const issue = site ? { title:'Site: '+row.name, body:address+'\n\n'+reference+'\n\nProposed scope and site references:\n' }
          : { template:'building.yml', title:'Building: '+row.name, address, why:reference+'\n\nSite details and references:\n' };
        body.push(element('p',site ? 'Describe the proposed work in a GitHub issue.' : 'Submit the issue to announce your claim. Submit the registry ID and your username in the claims table. Changes appear after a project update.'));
        body.push(link('Claims table ↗',repo+'/blob/main/docs/landmarks/claims.tsv'));
        actions.prepend(link(site ? 'Discuss site ↗' : 'Claim on GitHub ↗',repo+'/issues/new?'+new URLSearchParams(issue),'primary'));
      }
    }
    actions.append(button('Copy link',e => copy(e.currentTarget,location.href)));
    body.push(actions,element('p','Entry · '+row.id),link('Contribution guide ↗',document.querySelector('.guide').href));
    dialog.dataset.entry = row.id;
    modal(row.name,...body);
  }
  $('about').onclick = () => {
    delete dialog.dataset.entry;
    const items = groups.map(([k,v]) => element('p',k+' · '+section(v)+' · '+groupLabel(v)));
    modal('How we count',element('p','This is a working inventory. Counts describe tracked entries, including separate entrances and unverified leads. They cannot measure how much of Montréal is complete.'),
      ...notes.map(note=>element('p',note)),link('Data sources and credits ↗',tracker),element('h3','Coverage by category'),...items);
  };
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.onclose = () => { if (state.id) { state.id = ''; save('replaceState'); } };
  $('search').oninput = e => change({ q:e.target.value },'replaceState');
  $('share').onclick = e => copy(e.currentTarget,location.href);
  $('clear').onclick = () => { change({q:'',status:'',category:'',area:''}); $('search').focus(); };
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
