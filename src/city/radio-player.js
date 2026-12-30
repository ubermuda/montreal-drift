// Only File objects from the local picker. Never interpret playlist text or file names as URLs.
export const formats = '.mp3,.wav,.m4a,.ogg,.oga,.aac,.flac,.opus,.webm';

// Published third-party player URLs from https://oldforge.tech/radio/
const live = [
  { name: 'Old Forge Global', genre: 'Classical, opera & vintage 78s', genreFr: 'Classique, opéra et anciens 78 tours', stream: 'https://radio.oldforge.tech/listen/global/radio.mp3' },
  { name: 'Old Forge Piano', genre: 'Solo classical piano', genreFr: 'Piano classique en solo', stream: 'https://radio.oldforge.tech/listen/piano/radio.mp3' },
  { name: 'Old Forge Sound System', genre: 'Instrumental dub & drum and bass', genreFr: 'Dub instrumental et drum and bass', stream: 'https://radio.oldforge.tech/listen/dub/radio.mp3' },
  { name: 'Old Forge Minimal', genre: 'Microhouse & minimal techno', genreFr: 'Microhouse et techno minimale', stream: 'https://radio.oldforge.tech/listen/minimal/radio.mp3' },
];

const extensions = new Set(formats.split(','));

export function applyVolume(audio, level, muted) {
  audio.volume = level / 100;
  // Some mobile browsers reserve volume for hardware controls but honour mute.
  audio.muted = muted || level === 0;
}

// Plain media playback exposes MediaError codes and play() rejections, not
// HTTP status or the listener's location. Never infer a regional block here.
function playbackError(t, live, mediaError, rejection) {
  const retry = live ? t('Retry or choose another station.', 'Réessaie ou choisis une autre station.') : t('Try another track or format.', 'Essaie une autre piste ou un autre format.');
  if (rejection?.name === 'NotAllowedError') return t('Your browser blocked playback. Allow audio for this site and try again.', 'Ton navigateur a bloqué la lecture. Autorise le son pour ce site et réessaie.');
  if (rejection?.name === 'AbortError' || mediaError?.code === 1) return t('Playback was interrupted. Try again.', 'La lecture a été interrompue. Réessaie.');
  if (live && mediaError?.code === 2) return t('Network error. Check your connection and retry.', 'Erreur réseau. Vérifie ta connexion et réessaie.');
  if (mediaError?.code === 3) return t('Your browser couldn’t decode the audio. ', 'Ton navigateur n’a pas pu décoder le son. ') + retry;
  if (mediaError?.code === 4 || rejection?.name === 'NotSupportedError') return t('Your browser couldn’t play this source. ', 'Ton navigateur n’a pas pu lire cette source. ') + retry;
  return (live ? t('Couldn’t play this stream. ', 'Impossible de lire ce flux. ') : t('Playback failed. ', 'La lecture a échoué. ')) + retry;
}

export function createPlayer(audio, render, urls = URL, t = en => en) {
  const stations = [...live];
  let station = stations[0], order = [], index = 0, shuffle = false, serial = 0;
  let url, playing = false, errorMessage = null, attempt = 0;

  let timeout;
  audio.preload = 'none';
  // Keep crossorigin absent on the fresh Audio element. Plain playback needs
  // no CORS access and Old Forge sends conflicting allow-origin headers.

  function release() {
    clearTimeout(timeout);
    timeout = null;
    ++attempt;
    playing = false;
    errorMessage = null;
    if (!url) return;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    if (!station.stream) urls.revokeObjectURL(url);
    url = null;
  }

  function failed(message) {
    release();
    // Resolve on render so switching language never restarts a stream.
    errorMessage = message;
    render();
  }

  function play() {
    if (!station) return;
    errorMessage = null;
    const request = ++attempt;
    if (!url) {
      url = station.stream || urls.createObjectURL(station.files[order[index]]);
      audio.src = url;
    }
    playing = true;
    if (station.stream) buffering();
    audio.play().catch(reason => {
      const mediaError = audio.error;
      if (request === attempt) failed(() => playbackError(t, !!station.stream, mediaError, reason));
    });
    render();
  }

  function buffering() {
    if (!playing || !station.stream || timeout != null) return;
    timeout = setTimeout(() => failed(() => t('No audio after 15 seconds. Retry or choose another station.', 'Aucun son après 15 secondes. Réessaie ou choisis une autre station.')), 15000);
    render();
  }

  function pause() {
    if (station?.stream) {
      release();
      render();
      return;
    }
    ++attempt;
    playing = false;
    audio.pause();
    render();
  }

  function reorder(first) {
    order = station.files.map((_, i) => i);
    if (shuffle) {
      // Keep the current track when toggling shuffle. Back follows the same permutation.
      if (first != null) [order[first], order[0]] = [order[0], order[first]];
      const start = first == null ? 0 : 1;
      for (let i = order.length - 1; i > start; i--) {
        const j = start + Math.floor(Math.random() * (i - start + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
    }
    index = first == null ? 0 : order.indexOf(first);
  }

  function tune(next, resume = playing) {
    release();
    station = next;
    if (station?.files) reorder();
    if (resume && station) play();
    else render();
  }

  function step(delta, resume = playing) {
    if (!station) return;
    if (station.stream) {
      tune(live[(live.indexOf(station) + delta + live.length) % live.length], resume);
      return;
    }
    release();
    index = (index + delta + order.length) % order.length;
    if (resume) play();
    else render();
  }

  audio.onwaiting = buffering;
  audio.onplaying = () => {
    if (!playing || !station.stream || audio.paused || audio.readyState < 3) return;
    clearTimeout(timeout);
    timeout = null;
    render();
  };
  audio.onended = () => {
    if (!audio.ended || !playing) return;
    if (station.stream) failed(() => t('The stream ended. Retry or choose another station.', 'La diffusion est terminée. Réessaie ou choisis une autre station.'));
    else step(1);
  };
  audio.onerror = () => { const mediaError = audio.error; if (url && mediaError) failed(() => playbackError(t, !!station.stream, mediaError)); };
  audio.onpause = () => { if (playing && audio.paused && !audio.ended && !audio.error) pause(); };

  return {
    stations,
    get station() { return station; },
    get track() { return station?.files?.[order[index]]; },
    get connecting() { return timeout != null; },
    get playing() { return playing; },
    get shuffle() { return shuffle; },
    get error() { return errorMessage?.() ?? ''; },
    add(name, selection) {
      const files = Array.from(selection).filter(f => f instanceof File &&
        extensions.has(f.name.slice(f.name.lastIndexOf('.')).toLowerCase()));
      if (!files.length) return false;
      const id = ++serial;
      const next = { name: name.trim() || 'Station ' + id, files };
      stations.push(next);
      tune(next, false);
      return true;
    },
    select(i) {
      const next = stations[i];
      if (next) tune(next, playing && !!station.stream === !!next.stream);
    },
    remove() {
      if (!station?.files) return;
      stations.splice(stations.indexOf(station), 1);
      tune(stations[0], false);
    },
    toggle() { if (playing) pause(); else play(); },
    pause, step,
    choose(i) { if (station?.files) step(order.indexOf(i) - index, true); },
    mix() {
      if (!station?.files) return;
      shuffle = !shuffle;
      reorder(order[index]);
      render();
    },
    dispose() {
      audio.onwaiting = audio.onplaying = null;
      audio.onended = audio.onerror = audio.onpause = null;
      release();
      stations.length = 0;
      station = null;
    },
  };
}
