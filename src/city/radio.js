import { ChevronRight, ExternalLink, FileAudio, FolderOpen, LockKeyhole, Pause, Play, Radio, RotateCw, Shuffle, SkipBack, SkipForward, Square, Trash2, Volume2, VolumeX, X } from 'lucide';
import { icon } from '../icons.js';
import { applyVolume, createPlayer, formats } from './radio-player.js';
import template from './radio.html?raw';
import './city-dialog.css';
import './radio.css';

export function createRadio(params, panel) {
  document.body.insertAdjacentHTML('beforeend', template);
  const el = key => document.getElementById('radio-' + key);
  const dialog = document.getElementById('radio');
  const trigger = el('open'), stations = el('stations'), tracks = el('tracks');
  const files = el('files'), volume = el('volume'), progress = dialog.querySelector('progress');
  const external = el('external');
  const summary = external.querySelector('summary');
  summary.prepend(icon(LockKeyhole, 15));
  summary.append(icon(ChevronRight));
  trigger.prepend(icon(Radio, 18));
  el('uk').append(' ', icon(ExternalLink, 14));
  for (const [id, glyph] of [['close', X], ['prev', SkipBack], ['next', SkipForward]]) el(id).append(icon(glyph, 19));
  for (const [id, glyph] of [['new', FolderOpen], ['pick', FileAudio], ['mix', Shuffle], ['remove', Trash2]]) el(id).prepend(icon(glyph));
  function playButton(label, glyph) {
    el('play').replaceChildren(icon(glyph), label);
  }
  const audio = new Audio();
  const player = createPlayer(audio, render);
  let previous, level, muted = false, audible = params.radioVolume || 60;

  function syncVolume(force = false) {
    if (!force && level === params.radioVolume) return;
    level = params.radioVolume;
    if (level) audible = level;
    applyVolume(audio, level, muted);
    volume.value = level;
    dialog.querySelector('output').textContent = level + '%';
    el('mute').replaceChildren(icon(audio.muted ? VolumeX : Volume2), audio.muted ? 'Unmute' : 'Mute');
  }
  function setVolume(value) {
    params.radioVolume = value;
    panel.refresh('radioVolume');
    syncVolume(true);
  }
  volume.oninput = () => {
    muted = false;
    setVolume(volume.valueAsNumber);
  };
  el('mute').onclick = () => {
    muted = !audio.muted;
    if (!level) setVolume(audible);
    else syncVolume(true);
  };
  syncVolume();

  function addStation(show) {
    el('player').hidden = show;
    el('add').hidden = !show;
    el('cancel').hidden = !player.station;
    external.open = false;
    el('file-error').textContent = '';
  }

  function render() {
    const { station, track, playing, connecting, shuffle, error } = player;
    if (previous !== station) {
      previous = station;
      stations.replaceChildren(...player.stations.map(s => new Option(s.name)));
      stations.selectedIndex = player.stations.indexOf(station);
      tracks.replaceChildren(...(station?.files || []).map(f => new Option(f.name)));
      const live = !!station.stream;
      el('library').hidden = el('remove').hidden = progress.hidden = live;
      external.hidden = !live;
      for (const [id, direction, key] of [['prev','Previous','['], ['next','Next',']']]) {
        const text = direction + (live ? ' station' : ' track');
        el(id).setAttribute('aria-label', text);
        el(id).title = text + ' (' + key + ')';
      }
      dialog.querySelector('.shortcuts').textContent = live ?
        'K play / stop · [ ] stations · J close' : 'K play / pause · [ ] tracks · J close';
      addStation(false);
    }
    const label = trigger.querySelector('span');
    label.textContent = error ? 'Radio error' : connecting ? 'Connecting…' : playing ? track?.name ?? station.name : 'Radio';
    trigger.title = track ? station.name + ' · ' + track.name : station.name + ' (J)';
    trigger.classList.toggle('playing', playing);
    el('error').textContent = error;
    if (station.stream) {
      el('state').textContent = connecting ? 'Connecting…' : playing ? 'Live' : 'Worldwide station';
      el('title-track').textContent = station.genre;
      if (playing) playButton('Stop', Square);
      else if (error) playButton('Retry', RotateCw);
      else playButton('Play', Play);
      return;
    }
    tracks.selectedIndex = station.files.indexOf(track);
    el('state').textContent = (playing ? 'NOW PLAYING' : 'PAUSED') + ' · ' +
      (tracks.selectedIndex + 1) + ' / ' + station.files.length;
    el('title-track').textContent = track.name;
    playButton(playing ? 'Pause' : 'Play', playing ? Pause : Play);
    el('mix').setAttribute('aria-pressed', shuffle);
    audio.ontimeupdate();
  }

  audio.ontimeupdate = () => {
    progress.value = audio.duration ? audio.currentTime / audio.duration : 0;
  };
  files.accept = formats;
  files.onchange = () => {
    if (!files.files.length) return;
    if (player.add(el('name').value, files.files)) {
      el('name').value = '';
      el('play').focus();
    } else el('file-error').textContent = 'Choose audio files such as MP3, WAV or M4A.';
    files.value = '';
  };
  el('pick').onclick = () => files.click();
  el('new').onclick = () => { addStation(true); el('name').focus(); };
  el('cancel').onclick = () => { addStation(false); stations.focus(); };
  el('remove').onclick = () => {
    player.remove();
    (player.station ? stations : el('name')).focus();
  };
  stations.onchange = () => player.select(stations.selectedIndex);
  tracks.onchange = () => player.choose(tracks.selectedIndex);
  el('prev').onclick = () => player.step(-1);
  el('next').onclick = () => player.step(1);
  el('play').onclick = player.toggle;
  el('mix').onclick = player.mix;
  el('uk').onclick = () => {
    external.open = false;
    summary.focus();
    player.pause();
    window.open('https://radio.oldforge.tech/uk', '_blank', 'noopener,noreferrer');
  };
  render();

  trigger.onclick = () => dialog.showModal();
  trigger.onkeydown = event => {
    if (event.code === 'Space' || event.code === 'Enter') event.stopPropagation();
  };
  el('close').onclick = () => dialog.close();
  dialog.onclose = () => {
    addStation(!player.station);
  };
  dialog.onclick = event => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
  };
  function shortcut(event) {
    if (event.repeat || event.isComposing || event.metaKey || event.altKey || event.ctrlKey ||
      event.target.isContentEditable || event.target.closest?.('input:not([type=range]),textarea,#panel,#gps-find,dialog:not(#radio)')) return;
    switch (event.code) {
      case 'KeyJ': if (dialog.open) dialog.close(); else dialog.showModal(); break;
      case 'KeyK': player.toggle(); break;
      case 'BracketLeft': player.step(-1); break;
      case 'BracketRight': player.step(1); break;
      default: return;
    }
    event.preventDefault();
  }
  // Keep keyup bubbling so held driving keys released in the dialog don't stick.
  dialog.onkeydown = event => { event.stopPropagation(); shortcut(event); };
  window.addEventListener('keydown', shortcut);
  window.addEventListener('pagehide', event => {
    if (event.persisted) player.pause();
    else player.dispose();
  });
  return { syncVolume, get open() { return dialog.open; } };
}
