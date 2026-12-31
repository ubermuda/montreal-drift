// Two independent slots: a blocked restart must never erase the preceding loss.
// Rebuild from an allowlist on read as well as write. Never copy raw storage.
const prefix = 'drift-graphics-v1-';
const lifetime = 7 * 86400000;
const phases = ['loss','blocked'];
const limit = 2048;

export function environment(ua) {
  const browser = /Edg(?:A|iOS)?\/(\d+)/.exec(ua) || /(?:Chrome|CriOS)\/(\d+)/.exec(ua)
    || /(?:Firefox|FxiOS)\/(\d+)/.exec(ua) || /Version\/(\d+).*Safari/.exec(ua);
  return {
    browser: !browser ? 'other' : /Edg/.test(browser[0]) ? 'Edge' : /Chrome|CriOS/.test(browser[0]) ? 'Chrome'
      : /Firefox|FxiOS/.test(browser[0]) ? 'Firefox' : 'Safari',
    major: browser ? Number(browser[1]) : 0,
    os: /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iOS'
      : /Macintosh/.test(ua) ? 'macOS' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : 'other',
  };
}

export function creationReason(message) {
  if (/too many|quota|context limit/i.test(message)) return 'context-limit';
  if (/out of memory|allocation failed/i.test(message)) return 'memory';
  if (/blocked|blocklist|denied|disabled|policy/i.test(message)) return 'blocked';
  if (/unsupported|not supported|unavailable/i.test(message)) return 'unsupported';
  return 'unknown';
}

const numbers = ['major','uptimeSec','viewportWidth','viewportHeight','canvasWidth','canvasHeight','dots',
  'maxTextureSize','maxRenderbufferSize','calls','triangles','geometries','textures','programs','tiles','viewMetres',
  'resizeCount','lossCount','restoreDelaySec'];
const enums = {
  browser:['Chrome','Safari','Firefox','Edge','other'],
  os:['Windows','macOS','iOS','Android','ChromeOS','Linux','other'],
  reason:['context-limit','memory','blocked','unsupported','unknown'],
  restoration:['unconfirmed','restored','failed'],
};
function clean(record, phase, now) {
  if (!Number.isSafeInteger(record?.time) || record.time > now || now-record.time >= lifetime) return null;
  const data = {phase, time:record.time};
  if (typeof record.build === 'string' && /^(?:dev|city-[\w-]{8}\.js)$/.test(record.build)) data.build = record.build;
  for (const [key,options] of Object.entries(enums)) if (options.includes(record[key])) data[key] = record[key];
  for (const key of numbers) {
    const n = record[key];
    if (Number.isFinite(n) && n >= 0 && n < 1e10) data[key] = key === 'dots' ? Math.round(n*100)/100 : Math.round(n);
  }
  for (const key of ['visible','low','antialias','gpsOpen','radioOpen']) {
    if (typeof record[key] === 'boolean') data[key] = record[key];
  }
  if (record.webgl === 2) data.webgl = 2;
  if (Array.isArray(record.frameMs)) data.frameMs = record.frameMs.slice(-12).filter(Number.isFinite)
    .map(n => Math.max(0,Math.min(5000,Math.round(n/5)*5)));
  return data;
}

export function graphicsHistory(storage, now = Date.now) {
  const memory = new Map();
  function remove(phase) {
    memory.delete(phase);
    try { storage?.removeItem(prefix+phase); } catch { /* inaccessible storage */ }
  }
  function read(phase) {
    let item = memory.get(phase);
    if (!item && storage) {
      try {
        const value = storage.getItem(prefix+phase);
        if (value && value.length <= limit) item = JSON.parse(value);
        else if (!value) return null;
      } catch { /* unavailable or malformed */ }
    }
    const data = clean(item,phase,now());
    if (!data && (storage || item)) remove(phase);
    return data;
  }
  function save(phase, record) {
    const data = clean(record,phase,now());
    if (!data) return;
    if (storage) {
      try {
        storage.setItem(prefix+phase,JSON.stringify(data));
        memory.delete(phase);
        return;
      } catch { /* The current tab can still review and copy. */ }
    }
    memory.set(phase,data);
  }
  return {
    loss(data) {
      const time = now();
      save('loss',{...data,time,restoration:'unconfirmed'});
      return time;
    },
    restored(time, success) {
      const loss = read('loss');
      if (loss && loss.time === time)
        save('loss',{...loss, restoration:success ? 'restored' : 'failed', restoreDelaySec:(now()-time)/1000});
    },
    blocked(data) { save('blocked',{...data,time:now()}); },
    entries: () => phases.map(read).filter(Boolean).sort((a,b) => b.time-a.time),
    temporary: () => memory.size > 0,
    clear: () => phases.forEach(remove),
  };
}
