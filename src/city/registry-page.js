import { t, isFrench } from '../i18n.js';
import { componentName, coverageNote, displayName, storeLabel, term } from './catalog-language.js';
import { openFeedback } from './feedback.js';
import {
  ArrowLeft, ArrowRight, ArrowUpRight, Bike, Building2, CarFront, Check, ChevronDown, Church,
  ClipboardList, Copy, Fuel, Hospital, Info, LampFloor, Landmark, Layers, LayoutGrid, LibraryBig,
  Link2, MapPin, MessageSquarePlus, Milestone, Palette, RefreshCw, Route, Scan, Signpost, Store, TrafficCone,
  TrainFront, TrainTrack, TramFront, TreeDeciduous, Trees, Volleyball, X,
} from 'lucide';
import { icon } from '../icons.js';
import { browseIcons } from './browse-icons.js';
import { startPreview, vehicleFacts } from './vehicle-details.js';
import { choose } from './choose.js';
import { dimensions, gameState, starter, statuses } from './registry-filters.js';

const categoryIcons = {
  BIXI:Bike, 'Building leads':ClipboardList, Buildings:Building2, Churches:Church,
  Crossings:TrafficCone, 'Cycling segments':Route, Footprints:Scan, 'Fuel stations':Fuel,
  Hospitals:Hospital, Landmarks:Landmark, Métro:TrainFront, Museums:Palette,
  'Outdoor sites':TreeDeciduous, Parks:Trees, 'Public libraries':LibraryBig, 'Railway tracks':TrainTrack,
  REM:TramFront, 'Road surfaces':Layers, Signs:Signpost, Sports:Volleyball, Storefronts:Store,
  'Street furniture':LampFloor, Streets:Milestone, Vehicles:CarFront,
};

const repo = 'https://github.com/ubermuda/montreal-drift';
const tracker = repo + '/blob/main/docs/landmarks/registry.md';
const $ = id => document.getElementById(id);
const dialog = document.querySelector('dialog');
$('report').onclick = () => openFeedback({ page:'compendium' });
const number = n => n.toLocaleString(t('en-CA', 'fr-CA'));

for (const link of document.querySelectorAll('.game')) link.href = import.meta.env.DEV ? './city.html' : './';

browseIcons();
$('about').prepend(icon(Info));
$('share').prepend(icon(Link2,18));
$('prev').prepend(icon(ArrowLeft));
$('next').append(icon(ArrowRight));
dialog.querySelector('.close').append(icon(X,21));
for (const a of document.querySelectorAll('.guide, footer a')) a.append(icon(ArrowUpRight,14));
document.querySelector('.advanced summary').prepend(icon(ChevronDown));

function element(tag, text, cls) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function button(text, click, cls, glyph) {
  const b = element('button',text,cls);
  if (glyph) b.prepend(icon(glyph));
  b.onclick = click;
  return b;
}
function link(text, url, cls, glyph) {
  const a = element('a',text,cls);
  if (glyph) a.prepend(icon(glyph));
  a.href = url;
  return a;
}
function driveAction(row) {
  const { href } = row.drive;
  const label = term(row.drive.label), hint = term(row.drive.hint);
  if (!href) return element('span',label,'no-drive');
  const action = link(label,href,'drive-link');
  action.prepend(icon(href.includes('?find=') ? MapPin : CarFront));
  action.title = hint;
  action.setAttribute('aria-label',label+' · '+displayName(row)+'. '+hint);
  return action;
}
function badge(row) {
  const state = gameState(row);
  const label = element('span',term(state),'badge');
  label.dataset.state = state;
  label.prepend(element('i','','dot'));
  return label;
}
function disclosure(title,...children) {
  const node = element('details','','more');
  const summary = element('summary',title);
  summary.prepend(icon(ChevronDown));
  node.append(summary,...children);
  return node;
}
async function copy(trigger,text) {
  const original = [...trigger.childNodes];
  try {
    await navigator.clipboard.writeText(text);
    trigger.replaceChildren(icon(Check), t('Copied!', 'Copié !'));
    trigger.disabled = true;
    setTimeout(() => { trigger.replaceChildren(...original); trigger.disabled = false; },1600);
  } catch {
    window.prompt(t('Copy this text', 'Copie ce texte'),text);
  }
}

const worker = new Worker(new URL('./registry-worker.js',import.meta.url), { type:'module' });
function init({summary:{states,categories,areas,businesses,pilot},notes}) {
  for (const note of notes.filter(note => note.includes('unavailable') || note.startsWith('Could not load'))) {
    $('workspace').before(element('p',coverageNote(note),'notice'));
  }
  const groups = [...categories].sort(([a],[b]) => term(a).localeCompare(term(b),'fr'));
  const categoryButtons = new Map(), renderButtons = new Map(), statusButtons = new Map();
  let state, request = 0, timer, focusResults = false;
  $('totals').textContent = number(states.Modelled || 0)+t(' modelled · ', ' modélisés · ')+number(states.Procedural || 0)+t(' procedural', ' procéduraux');
  for (const key of ['', 'Modelled','Procedural']) {
    const b = button(term(key) || t('All', 'Tous'),() => change({render:key}));
    renderButtons.set(key,b);
    $('render').append(b);
  }
  const labels = { Ready:t('Ready to model', 'Prêt à modéliser'), Claimed:t('Claimed', 'Réservé'), Site:t('Other places', 'Autres lieux'), Research:t('Needs research', 'À vérifier') };
  $('statuses').append(element('span',t('For contributors', 'Pour les bénévoles')));
  for (const status of ['Ready','Claimed']) {
    const b = button(labels[status],() => change({status:state.status === status ? '' : status}));
    statusButtons.set(status,b);
    $('statuses').append(b);
  }
  for (const [category,stats] of [['',null],...groups]) {
    const b = button('',() => change({category}));
    categoryButtons.set(category,b);
    $('categories').append(b);
    const line = element('span','','line');
    line.append(icon(categoryIcons[category] ?? LayoutGrid),element('span',term(category) || t('All categories', 'Toutes les catégories')));
    if (stats) line.append(element('small',number(stats.total)));
    b.append(line);
  }
  const categorySelect = choose($('category'),t('Category', 'Catégorie'),[['',t('All categories', 'Catégories')],...groups.map(([k]) => [k,term(k)])],'',category => change({category}));
  const areaSelect = choose($('area'),t('Area', 'Secteur'),[['',t('All areas', 'Tous les secteurs')],...areas.map(k => [k,k])],'',area => change({area}));

  const selectors = {};
  const optionsByKey = {...dimensions};
  if (businesses.length) {
    $('business').hidden = false;
    const label = t('Business type', 'Type de commerce');
    optionsByKey.business = [label,...businesses];
    const choices = [['',label],...businesses.map(value => [value,term(value)])];
    selectors.business = choose($('business'),label,choices,'',business => change({business}));
  }

  const pilotButtons = new Map();
  const pilotLabels = { all:t('Saint-Denis pilot', 'Projet pilote Saint-Denis'), object:t('Objects', 'Objets'), segment:'Segments' };
  for (const [key,label] of Object.entries(pilotLabels)) {
    const title = key === 'all' ? label + (pilot.segment ? '' : ' · '+number(pilot.object)+t(' objects', ' objets'))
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
    return { ...filters, q:params.get('q') || '', render:valid('render',renderButtons), status:valid('status',new Set(Object.keys(statuses))), area:valid('area',new Set(areas)),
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
    place.append(button(displayName(row),open));
    const address = row.address === row.name ? '' : row.address;
    const sign = row.tenant && row.tenant!==row.name ? t('Game sign · ', 'Enseigne du jeu · ')+row.name : '';
    const subtitle = [!isFrench() && row.french !== row.name && row.french,term(row.role),row.pilot && 'Saint-Denis · '+term(row.kind),address,sign,term(row.businessType)].filter(Boolean).join(' · ');
    if (subtitle) place.append(element('p',subtitle,'location'));
    const area = element('span',[term(row.category),term(row.churchUse),row.area].filter(Boolean).join(' · '),'area');
    const action = row.slug ? link(t('Preview', 'Aperçu'),'./preview.html?building='+encodeURIComponent(row.slug),'action',ArrowUpRight)
      : button(t('Details', 'Détails'),open,'action',ArrowRight);
    action.setAttribute('aria-label',action.textContent + ' ' + (displayName(row)));
    const meta = element('div','','meta');
    meta.append(badge(row));
    const links = element('div','','row-links');
    links.append(action);
    if (row.drive.label !== gameState(row)) links.append(driveAction(row));
    item.append(place,area,meta,links);
    return item;
  }
  function show(method='replaceState') {
    $('search').value = state.q;
    for (const [key,select] of Object.entries(selectors)) {
      if (select.value !== state[key]) select.set(state[key]);
      $(key).classList.toggle('active',!!state[key]);
    }
    for (const [key,b] of renderButtons) b.setAttribute('aria-pressed',String(key===state.render));
    // Older shared URLs still apply their original inventory filters.
    const applied = [labels[state.status] || state.status, pilotLabels[state.pilot]];
    for (const key of Object.keys(optionsByKey)) {
      if (state[key]) applied.push(term(optionsByKey[key][0]) + ' · ' + term(state[key]));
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
      modal(t('Entry unavailable', 'Fiche indisponible'),element('p',t('This entry is missing from the loaded inventory. Check the ID or retry when connected.', 'Cette fiche est absente du répertoire chargé. Vérifie l’identifiant ou réessaie une fois en ligne.')),
        element('code',state.id),button(t('Retry', 'Réessayer'),() => location.reload(),'primary',RefreshCw));
    }
    save('replaceState');
    const label = term(state.business) || term(state.category) || pilotLabels[state.pilot] || t('All categories', 'Toutes les catégories');
    $('count').textContent = label + ' · ' + number(count) + (count===1 ? t(' result', ' résultat') : t(' results', ' résultats'));
    $('hint').textContent = state.status==='Ready' ? t('Open Details, then Contribute for the starter command.', 'Ouvre Détails, puis Contribuer pour obtenir la commande de départ.') :
      state.status==='Claimed' ? t('Open Details, then Contribute to see who claimed the work.', 'Ouvre Détails, puis Contribuer pour voir qui a réservé cette tâche.') :
      state.business==='Banks and ATMs' ? t('Search by institution or game sign.', 'Recherche par institution ou par enseigne du jeu.') : '';
    $('clear').hidden = !state.render && !state.pilot && !state.q && !state.status && !state.category && !state.area && !Object.keys(optionsByKey).some(k=>state[k]);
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
    list.setAttribute('aria-label',t(scope+' contributors',scope==='component' ? 'Contributions à cet élément' : 'Contributions à cet objet'));
    for (const {role,name} of people || []) list.append(element('dt',componentName(role)),element('dd',name));
    return list.childElementCount ? list : element('p',t('No contributors recorded for this '+scope+'.','Aucune contribution indiquée.'),'quiet');
  }
  function references(lines) {
    if (!lines?.length) return element('p',t('No sources recorded.', 'Aucune source indiquée.'),'quiet');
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
  function components(row) {
    const parts = disclosure(t('Sources and details', 'Sources et détails'),references(row.sources));
    parts.classList.add('parts');
    if (Number.isFinite(row.x) && Number.isFinite(row.z) && (row.x || row.z) && !row.address.startsWith('x ')) {
      parts.append(element('p',t('Game coordinates · x ', 'Coordonnées dans le jeu · x ') + row.x + ', z ' + row.z));
    }
    for (const part of row.components || []) {
      const article = element('article');
      article.dataset.component = part.id;
      const share = button(t('Copy component link', 'Copier le lien de l’élément'),e => {
        const url = new URL(location.href);
        url.searchParams.set('component',part.id);
        copy(e.currentTarget,url.href);
      },'',Link2);
      const footer = element('div','','part-links');
      footer.append(element('small',t('Component ID · ', 'Identifiant de l’élément · ')+part.id),share);
      const tag = element('span',term(part.confidence),'confidence');
      tag.dataset.confidence = part.confidence;
      const title = element('div','','line');
      title.append(element('h4',componentName(part.name)),tag);
      article.append(title,references(part.evidence));
      if (part.contributors?.length) article.append(attribution(part.contributors,'component'));
      article.append(footer);
      parts.append(article);
    }
    parts.append(element('p',t('Entry ID · ', 'Identifiant de la fiche · ')+row.id,'quiet'));
    return parts;
  }
  function dateText(value) {
    const date = new Date(value);
    return isNaN(date) ? String(value) : date.toLocaleDateString(t('en-CA', 'fr-CA'),{dateStyle:'medium',timeZone:'UTC'});
  }
  function stationInfo(row) {
    const source = row.provenance;
    const station = element('section','','station');
    const season = isFrench() ? term(source.season)?.replace(' to ', ' au ') : source.season;
    station.append(element('h3','BIXI · Station '+source.short_name),
      element('p',[season,source.capacity+t(' docks reported', ' bornes déclarées')].filter(Boolean).join(' · ')),
      element('p',t('Snapshot · ', 'Relevé du ')+dateText(source.observed)+' · '+source.bikes+t(' bikes reported. Availability and service may have changed.', ' vélos déclarés. La disponibilité et le service peuvent avoir changé.'),'quiet'));
    const report = element('p','','quiet');
    report.setAttribute('role','status');
    const check = button(t('Check live availability', 'Vérifier la disponibilité en direct'),() => {
      check.disabled = true;
      report.textContent = t('Checking BIXI…', 'Vérification auprès de BIXI…');
      const {port1,port2} = new MessageChannel();
      const finish = text => {
        clearTimeout(timeout);
        port1.close();
        report.textContent = text;
        check.disabled = false;
      };
      const fallback = t('Live availability unavailable. Showing the dated snapshot above.', 'Données en direct indisponibles. Consulte le relevé daté ci-dessus.');
      const timeout = setTimeout(() => finish(fallback),12000);
      port1.onmessage = ({data}) => {
        if (!['live','cached'].includes(data?.mode) || !Number.isFinite(data.bikes)) return finish(fallback);
        const bikes = data.renting ? data.bikes+t(' bikes', ' vélos') : t('Rentals paused', 'Locations suspendues');
        const docks = data.returning ? data.docks+t(' free docks', ' bornes libres') : t('Returns paused', 'Retours suspendus');
        const stamp = new Date(data.reported).toLocaleString(t('en-CA', 'fr-CA'),{timeZone:'America/Toronto'});
        finish([data.mode==='live' ? t('Live feed', 'En direct') : t('Cached report', 'Relevé en cache'),bikes,docks,stamp+t(' Montréal time', ' (heure de Montréal)')].join(' · '));
      };
      worker.postMessage({station:row.id},[port2]);
    });
    check.prepend(icon(RefreshCw));
    station.append(check,report);
    return station;
  }
  function vehicleDetails(row,body) {
    const viewer = element('section',t('Loading 3D preview…', 'Chargement de l’aperçu 3D…'),'vehicle-view');
    viewer.setAttribute('aria-label',t(row.name+' preview', 'Aperçu du véhicule · '+displayName(row)));
    const facts = element('dl','','vehicle-stats');
    for (const [label,value] of vehicleFacts(row.stats)) {
      const pair = element('div');
      pair.append(element('dt',term(label)),element('dd',isFrench() ? value.replace('.', ',') : value));
      facts.append(pair);
    }
    const note = row.kind==='player'
      ? t('Player defaults before tuning. Grip and sturdiness use the default settings as 1×.', 'Valeurs par défaut avant réglage. Pour l’adhérence et la robustesse, 1× correspond aux réglages de base.')
      : t('Grip and sturdiness use the sedan as 1×. Traffic may drive below its top speed.', 'Pour l’adhérence et la robustesse, 1× correspond à la berline. Les véhicules peuvent rouler sous leur vitesse maximale.');
    body.push(element('p',[!isFrench() && row.french!==row.name && row.french,term(row.role)].filter(Boolean).join(' · ')),
      viewer,element('h3',t('Gameplay estimates', 'Estimations pour le jeu')),facts,element('p',note,'quiet'));
    return viewer;
  }
  function details(row) {
    const body = [badge(row)];
    const viewer = row.category === 'Vehicles' && vehicleDetails(row,body);
    if (!viewer) body.push(element('p',[term(row.category),row.area,row.address!==row.name && row.address].filter(Boolean).join(' · ')));
    const destination = element('div','','destination');
    destination.append(driveAction(row));
    if (row.drive.hint) destination.append(element('small',term(row.drive.hint)));
    if (row.drive.label !== gameState(row)) body.push(destination);
    const source = row.provenance;
    if (row.relatedSites || row.sportsCount) {
      const related = element('div','','actions');
      for (const {id,name} of row.relatedSites || []) {
        related.append(button(componentName(name), () => change({ id, component:'' })));
      }
      if (row.sportsCount) related.append(button('Sports · ' + number(row.sportsCount), () => {
        dialog.close();
        state = Object.fromEntries(Object.keys(state).map(key => [key,'']));
        change({ category:'Sports', q:row.name });
        $('browse').scrollIntoView({block:'start'});
      }));
      body.push(element('h3',t('Related sites', 'Lieux associés')),related);
    }
    if (row.pilot) {
      body.push(element('p',t('Saint-Denis pilot · ', 'Projet pilote Saint-Denis · ')+(row.kind==='segment' ? t('Street segment', 'Tronçon de rue') : t('Individual object', 'Objet individuel'))));
      if (source?.placement || source?.reason) {
        body.push(element('p',source.placement ? componentName(source.placement) : t('Unplaced · ', 'Non placé · ')+term(source.reason),'quiet'));
      }
      else if (row.presence !== 'In game') body.push(element('p',row.presence==='Absent'
        ? t('Unplaced. This record documents a feature outside the rendered layer.', 'Non placé. Cette fiche décrit un élément hors de la couche affichée.')
        : t('Placement in the game has not been confirmed.', 'L’emplacement dans le jeu reste à confirmer.'),'quiet'));
    }
    if (row.tenant) {
      if (row.tenant!==row.name) body.push(element('p',t('In-game sign · ', 'Enseigne du jeu · ')+row.name));
      body.push(element('p',[!row.bankKind && term(row.businessType),storeLabel(row.storeType),row.brand!==row.tenant && row.brand,
        source?.snapshot && t('Map snapshot · ', 'Relevé cartographique du ')+dateText(source.snapshot)].filter(Boolean).join(' · ')));
      body.push(element('p',term(row.occupancyNote) || (row.bankKind ? t('Entrance position and current services are unverified.', 'L’emplacement de l’entrée et les services actuels restent à vérifier.') :
        t('Current occupancy and entrance location need verification.', 'L’occupant actuel et l’emplacement de l’entrée restent à vérifier.')),'quiet'));
      if (source?.position) body.push(element('p',t('Location · ', 'Emplacement · ')+term(source.position)+(source.areaEstimated ? t(' · Approximate area', ' · Secteur approximatif') : ''),'quiet'));
      if (source?.addressSource && source.addressSource!==source.url) {
        body.push(element('h4',t('Address source', 'Source de l’adresse')),references([source.addressSource]));
      }
    }
    if (row.category === 'Railway tracks') {
      const coverage = {
        'In game':t('The game includes this line in its surface track layer. Gaps are possible.', 'Le jeu inclut cette ligne dans les voies de surface. Des sections peuvent manquer.'),
        Absent:t('The track is mapped but omitted from the game.', 'La voie figure sur la carte, mais pas dans le jeu.'),
        Unknown:t('Rendering coverage has not been confirmed.', 'La présence dans le jeu reste à confirmer.'),
      };
      body.push(element('p',[t('About ', 'Environ ')+number(Math.round(source.metres))+t(' m mapped', ' m cartographiés'),
        source.layer != null && t('Map layer ', 'Couche de la carte ')+source.layer].filter(Boolean).join(' · ')),
        element('p',coverage[row.presence]+t(' Map layers indicate stacking order. Layer 0 is the default.', ' Les couches indiquent l’ordre de superposition. La couche par défaut est 0.'),'quiet'));
    }
    if (row.category === 'Cycling segments') {
      const season = source.winter === null ? t('Four-season status unknown', 'Statut quatre saisons inconnu') :
        source.winter ? t('Four-season designation', 'Quatre saisons') : t('Seasonal designation', 'Saisonnier');
      const drawn = {
        'In game':t('Parts of the segment appear in the game. Gaps are possible.', 'Le tronçon apparaît au moins en partie dans le jeu.'),
        Absent:t('No cycling strip was generated here.', 'Aucune bande cyclable n’a été générée ici.'), Unknown:t('Rendering coverage unknown.', 'Présence dans le jeu inconnue.'),
      };
      body.push(element('p',[source.typeLabel !== row.name && source.typeLabel, season,
        t('About ', 'Environ ')+number(Math.round(source.metres))+' m'].filter(Boolean).join(' · ')),
        element('p',drawn[row.presence]+t(' Coordinates mark the approximate midpoint.', ' Les coordonnées indiquent le milieu approximatif.'),'quiet'));
      if (row.presence==='In game' && source.winter!==true) {
        body.push(element('p',t('Markings are hidden under winter snow.', 'La neige recouvre le marquage en hiver.'),'quiet'));
      }
    }
    if (source?.station_id != null) {
      body.push(stationInfo(row));
    }
    const contribute = disclosure(t('Contribute', 'Contribuer'));
    const actions = element('div','','actions');
    if (row.slug) {
      actions.append(link(t('Open in 3D', 'Voir en 3D'),'./preview.html?building='+encodeURIComponent(row.slug),'primary',ArrowUpRight));
    } else if (viewer) {
      actions.append(link(t('Open game', 'Ouvrir le jeu'),document.querySelector('.game').href,'primary',ArrowUpRight));
    } else if (row.status!=='In game') {
      if (row.status==='Claimed') contribute.append(element('p',t('Claimed by ', 'Réservé par ')+row.owner));
      const site = (row.pilot && !row.query) || row.status==='Site' || /^(bixi|store):/.test(row.id);
      const query = new URLSearchParams({ q:'is:open "' + (row.tenant || row.name) + '"' });
      contribute.append(link(t('Check open issues and pull requests', 'Voir les tickets et les demandes de fusion en cours'),repo+'/issues?'+query,'',ArrowUpRight));
      if (!site && row.query && (row.status==='Ready' || row.query.startsWith('fp:'))) {
        const command = starter(row.query);
        contribute.append(element('p',t('Run this from the project folder after npm ci. Check the footprint and survey stairs, ramps and changes in level.', 'Exécute cette commande dans le dossier du projet après npm ci. Vérifie l’empreinte au sol et repère les escaliers, les rampes et les dénivelés.')),element('code',command));
        contribute.append(button(t('Copy command', 'Copier la commande'),e => copy(e.currentTarget,command),'',Copy));
      }
      if (row.status!=='Claimed') {
        const address = [...new Set([row.tenant || row.name,row.address].filter(Boolean))].join(' — ');
        const reference = 'Compendium entry ' + row.id + '\nhttps://montreal-drift.pages.dev/compendium?id=' + encodeURIComponent(row.id);
        const issue = site ? { title:'Site: '+(row.tenant || row.name), body:address+'\n\n'+reference+'\n\nProposed scope and site references:\n' }
          : { template:'building.yml', title:'Building: '+row.name, address, why:reference+'\n\nSite details and references:\n' };
        if (row.category==='Streets') contribute.append(element('p',t('Include both cross streets and the sides you plan to cover.', 'Indique les deux rues transversales et les côtés que tu comptes modéliser.')));
        contribute.append(link(site ? t('Discuss site', 'Discuter du lieu') : t('Claim on GitHub', 'Réserver sur GitHub'),repo+'/issues/new?'+new URLSearchParams(issue),'primary',ArrowUpRight),
          link(t('How to record a claim', 'Comment réserver une tâche'),tracker+'#reserve-work','',ArrowUpRight));
      }
    }
    const report = button(t('Feedback', 'Commenter'), () => openFeedback({
      page:'compendium', siteId: row.id, name: row.tenant || row.name, address: row.address,
    }),'',MessageSquarePlus);
    report.setAttribute('aria-haspopup','dialog');
    actions.append(report);
    actions.append(button(t('Copy link', 'Copier le lien'),e => copy(e.currentTarget,location.href),'',Link2));
    body.push(actions);
    if (row.contributors?.length) body.push(element('h3',t('Contributors', 'Contributions')),attribution(row.contributors,'object'));
    body.push(components(row));
    if (contribute.childElementCount>1) body.push(contribute);
    dialog.dataset.entry = row.id;
    modal(displayName(row),...body);
    if (viewer) stopPreview = startPreview(viewer,row.kind);
    if (state.component) {
      const target = [...dialog.querySelectorAll('[data-component]')].find(node => node.dataset.component===state.component);
      if (target) {
        target.closest('details').open = true;
        target.classList.add('selected');
        target.scrollIntoView({block:'nearest'});
      } else $('details').prepend(element('p',t('The linked component is unavailable. Showing its object.', 'L’élément demandé est indisponible. Voici sa fiche principale.'),'notice'));
    }
  }
  $('about').onclick = () => {
    delete dialog.dataset.entry;
    modal(t('How we count', 'Méthode de calcul'),
      element('p',t('Modelled places have individually designed features. Procedural places use shared rules to generate their appearance. Both can include estimates.', 'Les lieux modélisés ont des éléments conçus sur mesure. L’apparence des lieux procéduraux suit des règles communes. Dans les deux cas, certains détails peuvent être estimés.')),
      element('p',t('A modelled shopfront can sit on a procedural building. Each entrance, shop or vehicle type can have its own entry.', 'Une devanture modélisée peut faire partie d’un bâtiment procédural. Chaque entrée, commerce ou type de véhicule peut avoir sa propre fiche.')),
      element('p',t('Preview only means the model is in the gallery. Not in game means the feature is absent. Unconfirmed means we cannot verify whether it appears.', '« Aperçu seulement » indique un modèle visible dans la galerie. « Hors jeu » indique un élément absent. « Non confirmé » signifie que sa présence reste à vérifier.')),
      disclosure(t('Coverage and sources', 'Couverture et sources'),...notes.map(note=>element('p',coverageNote(note)))),
      link(t('Data sources and credits', 'Sources des données et crédits'),tracker,'',ArrowUpRight));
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
  $('clear').onclick = () => { change({q:'',render:'',pilot:'',status:'',category:'',area:'',presence:'',fidelity:'',confidence:'',business:''}); $('search').focus(); };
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
  $('totals').textContent = t('Could not load the inventory.', 'Impossible de charger le répertoire.');
  $('about').replaceChildren(icon(RefreshCw), t('Retry', 'Réessayer'));
  $('about').onclick = () => location.reload();
}
worker.onerror = failed;
worker.onmessage = ({data}) => data.failed ? failed() : init(data);
