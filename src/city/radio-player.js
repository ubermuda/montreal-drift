// Only File objects from the local picker. Never interpret playlist text or file names as URLs.
export const formats = '.mp3,.wav,.m4a,.ogg,.oga,.aac,.flac,.opus,.webm';

const extensions = new Set(formats.split(','));

export function applyVolume(audio, level, muted) {
  audio.volume = level / 100;
  // Some mobile browsers reserve volume for hardware controls but honour mute.
  audio.muted = muted || level === 0;
}

export function createPlayer(audio, render, urls = URL) {
  const stations = [];
  let station, order = [], index = 0, shuffle = false, serial = 0;
  let url, playing = false, error = '', attempt = 0;

  function release() {
    ++attempt;
    playing = false;
    error = '';
    if (!url) return;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    urls.revokeObjectURL(url);
    url = null;
  }

  function failed() {
    release();
    error = 'Playback failed. Try another track or format.';
    render();
  }

  function play() {
    if (!station) return;
    const request = ++attempt;
    if (!url) {
      url = urls.createObjectURL(station.files[order[index]]);
      audio.src = url;
    }
    playing = true;
    audio.play().catch(() => { if (request === attempt) failed(); });
    render();
  }

  function pause() {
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
    if (station) reorder();
    if (resume && station) play();
    else render();
  }

  function step(delta, resume = playing) {
    if (!station) return;
    release();
    index = (index + delta + order.length) % order.length;
    if (resume) play();
    else render();
  }

  audio.onended = () => { if (audio.ended && playing) step(1); };
  audio.onerror = () => { if (url && audio.error) failed(); };
  audio.onpause = () => { if (playing && audio.paused && !audio.ended) pause(); };

  return {
    stations,
    get station() { return station; },
    get track() { return station?.files[order[index]]; },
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
    select(i) { tune(stations[i]); },
    remove() {
      if (!station) return;
      stations.splice(stations.indexOf(station), 1);
      tune(stations[0], false);
    },
    toggle() { if (playing) pause(); else play(); },
    pause, step,
    choose(i) { step(order.indexOf(i) - index, true); },
    mix() {
      if (!station) return;
      shuffle = !shuffle;
      reorder(order[index]);
      render();
    },
    dispose() {
      audio.onended = audio.onerror = audio.onpause = null;
      release();
      stations.length = 0;
      station = null;
    },
  };
}
