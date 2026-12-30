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

// Validate JPEG framing without decoding pixels. The archival publisher also
// decodes and re-encodes the pixels before committing them to GitHub.
export function screenshotBlob(data, instant = false) {
  const prefix = 'data:image/jpeg;base64,';
  if (typeof data !== 'string' || !data.startsWith(prefix)) throw Error();
  const encoded = data.slice(prefix.length);
  if (encoded.length > 128 * 1024 || encoded.length % 4 || /[^A-Za-z0-9+/=]/.test(encoded)) throw Error();
  const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
  inspect(bytes, instant ? new Uint8Array(bytes.length) : null);
  return bytes.buffer;
}

// Temporary signed link: allow only baseline single-scan canvas JPEGs. Never
// serve the original upload. Copy only the permitted image segments and scan,
// excluding every APP block (EXIF, ICC, XMP, thumbnails) and comment.
export function publicJpeg(bytes) {
  if (bytes.byteLength > 96 * 1024) throw Error();
  return inspect(bytes, new Uint8Array(bytes.length));
}

function inspect(bytes, clean) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint16(0) !== 0xffd8) throw Error();
  let i = 2, frame = false, scan = false, written = 2;
  let channels, quant = false, huffman = false;
  clean?.set([0xff,0xd8]);
  while (i < bytes.length) {
    const start = i;
    if (bytes[i++] !== 0xff) throw Error();
    while (bytes[i] === 0xff) i++;
    const marker = bytes[i++];
    if (marker === 0xd9 && scan && i === bytes.length) {
      if (clean) {
        clean.set([0xff,0xd9], written);
        return clean.subarray(0,written+2);
      }
      return;
    }
    if (clean && scan) throw Error();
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
      channels = bytes[i+7];
      if (clean && (marker !== 0xc0 || ![1,3].includes(channels))) throw Error();
      frame = true;
    } else if (marker === 0xda) {
      if (!frame || size < 8 || size !== 6 + 2*bytes[i+2]) throw Error();
      if (clean && (!quant || !huffman || bytes[i+2] !== channels ||
          bytes[i+size-3] !== 0 || bytes[i+size-2] !== 63 || bytes[i+size-1] !== 0)) throw Error();
      scan = true;
    } else if (![0xdb,0xc4,0xdd].includes(marker)) throw Error();
    if (clean && marker === 0xdb) {
      for (let j = i+2; j < i+size; j += 65) {
        if (bytes[j] > 3 || j+65 > i+size) throw Error();
        quant = true;
      }
    }
    if (clean && marker === 0xc4) {
      for (let j = i+2; j < i+size;) {
        if (j+17 > i+size || (bytes[j++] & 0xec)) throw Error();
        let count = 0;
        for (let k = 0; k < 16; k++) count += bytes[j++];
        if (!count || count > 256 || j+count > i+size) throw Error();
        j += count;
        huffman = true;
      }
    }
    if (clean && marker === 0xdd && size !== 4) throw Error();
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
    if (clean) {
      clean.set(bytes.subarray(start,i),written);
      written += i-start;
    }
  }
  throw Error();
}
