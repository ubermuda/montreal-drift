// Only a bounded set of numbers and game events can cross the capture boundary.
// Never accept console text, DOM events, timestamps, key names or device data.
const codes = new Set(['restart','teleport','collision','launch','land','error','rejection','contextlost']);
const between = (value,min,max) => Number.isFinite(value) && value >= min && value <= max;
const coordinate = value => between(value,-100000,100000);
const direction = value => between(value,-3.142,3.142);
const age = value => Number.isInteger(value) && between(value,0,15000);

export function validPosition(p) {
  return p && Object.keys(p).length === 3 && coordinate(p.x) && coordinate(p.z) && direction(p.heading);
}

function sample(row) {
  if (!Array.isArray(row) || row.length !== 10) return false;
  const [ms,x,z,heading,speed,elevation,steer,throttle,brake,flags] = row;
  return age(ms) && coordinate(x) && coordinate(z) && direction(heading) &&
    between(speed,-2000,2000) && between(elevation,-1000,5000) &&
    between(steer,-1,1) && between(throttle,0,1) && between(brake,0,1) &&
    Number.isInteger(flags) && between(flags,0,31);
}

export function gameTrace(value) {
  if (!value || Object.keys(value).length !== 2) throw Error();
  const {samples,events} = value;
  if (!Array.isArray(samples) || samples.length > 150 || !samples.every(sample) ||
      !Array.isArray(events) || events.length > 32 || !events.every(row =>
        Array.isArray(row) && row.length === 2 && age(row[0]) && codes.has(row[1]))) throw Error();
  const trace = JSON.stringify({samples,events}); // All permitted data is ASCII.
  if (trace.length > 16 * 1024) throw Error();
  return trace;
}

// Inspect JPEG framing without decompressing untrusted image data. The publisher
// must re-encode pixels without metadata before making the image public.
// This is a size and structure check, not a guarantee that all pixels decode.
export function screenshotBlob(data) {
  const prefix = 'data:image/jpeg;base64,';
  if (typeof data !== 'string' || !data.startsWith(prefix)) throw Error();
  const encoded = data.slice(prefix.length);
  if (encoded.length > 128 * 1024 || encoded.length % 4 || /[^A-Za-z0-9+/=]/.test(encoded)) throw Error();
  const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  if (view.getUint16(0) !== 0xffd8) throw Error();
  let i = 2, frame = false, scan = false;
  while (i < bytes.length) {
    if (bytes[i++] !== 0xff) throw Error();
    while (bytes[i] === 0xff) i++;
    const marker = bytes[i++];
    if (marker === 0xd9 && scan && i === bytes.length) {
      return bytes.buffer;
    }
    const size = view.getUint16(i);
    if (size < 2 || i + size > bytes.length) throw Error();
    if (marker === 0xfe || (marker >= 0xe0 && marker <= 0xef)) {
      i += size;
      continue;
    }
    if (marker === 0xc0 || marker === 0xc2) {
      const height = view.getUint16(i+3), width = view.getUint16(i+5);
      if (frame || size < 11 || size !== 8 + 3*bytes[i+7] || bytes[i+2] !== 8 ||
          !height || !width || Math.max(height,width) > 960 || Math.min(height,width) > 540) throw Error();
      frame = true;
    } else if (marker === 0xda) {
      if (!frame || size < 8 || size !== 6 + 2*bytes[i+2]) throw Error();
      scan = true;
    } else if (![0xdb,0xc4,0xdd].includes(marker)) throw Error();
    i += size;
    if (marker === 0xda) {
      const pixels = i;
      while (i < bytes.length) {
        if (bytes[i] !== 0xff) i++;
        else if (bytes[i+1] === 0 || between(bytes[i+1],0xd0,0xd7)) i += 2;
        else break;
      }
      if (i === pixels) throw Error();
    }
  }
  throw Error();
}
