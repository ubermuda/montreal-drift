// Only File objects from the local picker. Never interpret playlist text or file names as URLs.
export const formats = '.mp3,.wav,.m4a,.ogg,.oga,.aac,.flac,.opus,.webm';

// Published third-party player URLs from https://oldforge.tech/radio/
const live = [
  { name: 'Old Forge Global', genre: 'Classical, opera & vintage 78s', stream: 'https://radio.oldforge.tech/listen/global/radio.mp3' },
  { name: 'Old Forge Piano', genre: 'Solo classical piano', stream: 'https://radio.oldforge.tech/listen/piano/radio.mp3' },
  { name: 'Old Forge Sound System', genre: 'Instrumental dub & drum and bass', stream: 'https://radio.oldforge.tech/listen/dub/radio.mp3' },
  { name: 'Old Forge Minimal', genre: 'Microhouse & minimal techno', stream: 'https://radio.oldforge.tech/listen/minimal/radio.mp3' },
];

const extensions = new Set(formats.split(','));

export function applyVolume(audio, level, muted) {
  audio.volume = level / 100;
  // Some mobile browsers reserve volume for hardware controls but honour mute.
  audio.muted = muted || level === 0;
}

// Plain media playback exposes MediaError codes and play() rejections, not
// HTTP status or the listener's location. Never infer a regional block here.
function playbackError(live, mediaError, rejection) {
  const retry = live ? 'Retry or choose another station.' : 'Try another track or format.';
  if (rejection?.name === 'NotAllowedError') return 'Your browser blocked playback. Allow audio for this site and try again.';
  if (rejection?.name === 'AbortError' || mediaError?.code === 1) return 'Playback was interrupted. Try again.';
  if (live && mediaError?.code === 2) return 'Network error. Check your connection and retry.';
  if (mediaError?.code === 3) return 'Your browser couldn’t decode the audio. ' + retry;
  if (mediaError?.code === 4 || rejection?.name === 'NotSupportedError') return 'Your browser couldn’t play this source. ' + retry;
  return (live ? 'Couldn’t play this stream. ' : 'Playback failed. ') + retry;
}

export function createPlayer(audio, render, urls = URL) {
  const stations = [...live];
  let station = stations[0], order = [], index = 0, shuffle = false, serial = 0;
  let url, playing = false, error = '', attempt = 0;

  let timeout;
  audio.preload = 'none';
  // Keep crossorigin absent on the fresh Audio element. Plain playback needs
  // no CORS access and Old Forge sends conflicting allow-origin headers.

  function release() {
    clearTimeout(timeout);
    timeout = null;
    ++attempt;
    playing = false;
    error = '';
    if (!url) return;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    if (!station.stream) urls.revokeObjectURL(url);
    url = null;
  }

  function failed(message) {
    release();
    error = message;
    render();
  }

  function play() {
    if (!station) return;
    error = '';
    const request = ++attempt;
    if (!url) {
      url = station.stream || urls.createObjectURL(station.files[order[index]]);
      audio.src = url;
    }
    playing = true;
    if (station.stream) buffering();
    audio.play().catch(reason => {
      if (request === attempt) failed(playbackError(!!station.stream, audio.error, reason));
    });
    render();
  }

  function buffering() {
    if (!playing || !station.stream || timeout != null) return;
    timeout = setTimeout(() => failed('No audio after 15 seconds. Retry or choose another station.'), 15000);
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
    if (station.stream) failed('The stream ended. Retry or choose another station.');
    else step(1);
  };
  audio.onerror = () => { if (url && audio.error) failed(playbackError(!!station.stream, audio.error)); };
  audio.onpause = () => { if (playing && audio.paused && !audio.ended && !audio.error) pause(); };

  return {
    stations,
    get station() { return station; },
    get track() { return station?.files?.[order[index]]; },
    get connecting() { return timeout != null; },
    get playing() { return playing; },
    get shuffle() { return shuffle; },
    get error() { return error; },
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
