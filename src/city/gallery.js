import { openFeedback } from './feedback.js';
import { ArrowUpRight, Box, CarFront, DoorOpen, Footprints, MessageSquarePlus } from 'lucide';
import { browseIcons } from './browse-icons.js';
import { icon } from '../icons.js';
import { choose } from './choose.js';
import { driveURL } from './drive.js';
import { PREVIEWS } from './registry.js';
import { catalog, readLandmarks } from './catalog.js';
import { createGalleryRenderer } from './gallery-renderer.js';

const $ = selector => document.querySelector(selector);
for (const link of document.querySelectorAll('.game')) link.href = import.meta.env.DEV ? './city.html' : './';
browseIcons();
const template = $('template').content;
template.querySelector('.open').append(icon(ArrowUpRight, 14));
template.querySelector('.drive').prepend(icon(CarFront, 15));
template.querySelector('.report').prepend(icon(MessageSquarePlus, 15));
const search = $('input');
$('#report').onclick = () => openFeedback({ page:'gallery' });
const fold = text => text.toLowerCase().normalize('NFD').replaceAll('œ','oe').replace(/[^a-z0-9]/g,'');
const labels = { inset:'Integrated entrance', isolated:'Preview only', replace:'Station building', addition:'Surface structure' };

async function start() {
  const landmarks = await readLandmarks();
  const entries = catalog(landmarks, PREVIEWS);
  const categories = [...new Set(entries.map(b => b.kind))];
  const kind = choose($('#kind'), 'Category', [['','All categories'], ...categories.map(k => [k,k])], '', filter);
  const area = choose($('#area'), 'Map coverage', [['','All sites'],['city','In game'],['studio','Preview only']], '', filter);
  const render = createGalleryRenderer(landmarks);
  const cards = new Map();
  // Draw only near the viewport. Replacing a queued view drops stale requests.
  const queue = new Set();
  let busy = false;
  async function drawNext() {
    const card = queue.values().next().value;
    if (!card) { busy = false; return; }
    busy = true;
    queue.delete(card);
    const { entry, view } = card;
    try {
      const url = await render(entry, view);
      if (card.view === view) card.image.src = url;
    } catch (error) {
      console.error(entry.slug, error);
      card.node.querySelector('span').textContent = 'Could not draw this model';
    }
    requestAnimationFrame(drawNext);
  }
  function request(card) {
    queue.add(card);
    if (!busy) drawNext();
  }
  const observer = new IntersectionObserver(changes => {
    for (const change of changes) {
      const card = cards.get(change.target);
      if (!change.isIntersecting) queue.delete(card);
      else if (!card.image.hasAttribute('src')) request(card);
    }
  }, { rootMargin: '300px 0px' });

  for (const entry of entries) {
    const { info, slug, kind: category, aliases = [] } = entry;
    const node = template.firstElementChild.cloneNode(true);
    const image = node.querySelector('img');
    const link = node.querySelector('.open');
    const picture = node.querySelector('.picture');
    link.setAttribute('aria-label', 'Open in 3D · ' + info.name);
    const report = node.querySelector('.report');
    report.setAttribute('aria-label', 'Feedback · ' + info.name);
    report.onclick = () => openFeedback({ page:'gallery', siteId: 'model:' + slug, name: info.name, address: info.address });
    const drive = node.querySelector('.drive');
    drive.setAttribute('aria-label', 'Drive there · ' + info.name);
    const views = node.querySelector('.views');
    const card = { entry, node, image, view:0, area:info.mode === 'isolated' ? 'studio' : 'city',
      text:fold([info.name, info.address, ...aliases].join(' ')) };
    cards.set(node, card);
    node.id = slug;
    node.querySelector('h2').textContent = info.name;
    node.querySelector('small').textContent = [category, labels[info.mode]].filter(Boolean).join(' · ');
    const buttons = ['Model', ...(info.doors ? info.doors.map((_,i) => 'Entrance ' + (i+1)) : ['Street'])];
    function select(index) {
      card.view = index;
      image.alt = info.name + ' · ' + buttons[index];
      image.removeAttribute('src');
      const url = driveURL(info, Math.max(0,index-1));
      if (url) drive.href = url;
      else {
        drive.setAttribute('aria-disabled','true');
        drive.title = 'Outside the driving map';
      }
      picture.href = link.href = 'preview.html?building=' + encodeURIComponent(slug) + (index ? '&entrance=' + index : '');
      Array.from(views.children).forEach((b,i) => b.setAttribute('aria-pressed', String(i === index)));
    }
    buttons.forEach((label,i) => {
      const button = document.createElement('button');
      button.append(icon(i === 0 ? Box : info.doors ? DoorOpen : Footprints, 14), label);
      button.onclick = () => { if (i !== card.view) { select(i); request(card); } };
      views.append(button);
    });
    select(0);
    $('main').append(node);
    observer.observe(node);
  }

  function filter() {
    const needle = fold(search.value);
    let shown = 0;
    for (const card of cards.values()) {
      card.node.hidden = !card.text.includes(needle) || (kind.value && kind.value !== card.entry.kind) ||
        (area.value && area.value !== card.area);
      if (!card.node.hidden) shown++;
    }
    $('output').textContent = shown + (shown === 1 ? ' model' : ' models');
    $('#empty').hidden = shown !== 0;
  }
  search.oninput = filter;
  $('#empty button').onclick = () => { search.value = ''; kind.set(''); area.set(''); filter(); search.focus(); };
  filter();
  // The browser may look for a fragment before the asynchronous catalogue exists.
  const target = document.getElementById(location.hash.slice(1));
  if (target?.matches('article')) target.scrollIntoView();
}
start().catch(error => {
  console.error(error);
  $('output').textContent = 'Gallery unavailable. Check the map and WebGL.';
});
