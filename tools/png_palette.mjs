// png_palette.mjs: makes a screenshot PNG small: at most 256 colours (median cut, half-strength Floyd-Steinberg dithering), stored as a palette PNG.
//   node tools/png_palette.mjs IN.png [OUT.png]      (OUT left out: IN is rewritten; a picture that would grow is left alone)
// docs_shots.mjs runs `palettePng` on every picture it takes. Reads the PNGs Chrome writes: 8 bits, RGB or RGBA, not interlaced.
import { inflateSync, deflateSync } from 'node:zlib';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
/** The CRC-32 of a PNG chunk (its type and data). */
function crc32(buffer) { let c = 0xffffffff; for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
/** One PNG chunk: length, type, data, CRC. */
function chunk(type, data) {
  const head = Buffer.alloc(4); head.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const tail = Buffer.alloc(4); tail.writeUInt32BE(crc32(body));
  return Buffer.concat([head, body, tail]);
}

/** The pixels of an 8-bit RGB or RGBA PNG as { width, height, rgb } (alpha dropped); null for any other kind. */
export function decodePng(png) {
  if (!png.subarray(0, 8).equals(SIGNATURE)) return null;
  let at = 8, width = 0, height = 0, depth = 0, type = 0, interlace = 0;
  const data = [];
  while (at < png.length) {
    const length = png.readUInt32BE(at), name = png.toString('latin1', at + 4, at + 8), body = png.subarray(at + 8, at + 8 + length);
    if (name === 'IHDR') { width = body.readUInt32BE(0); height = body.readUInt32BE(4); depth = body[8]; type = body[9]; interlace = body[12]; }
    else if (name === 'IDAT') data.push(body);
    at += 12 + length;
  }
  if (depth !== 8 || (type !== 2 && type !== 6) || interlace) return null;
  const channels = type === 6 ? 4 : 3, stride = width * channels, raw = inflateSync(Buffer.concat(data));
  const rows = Buffer.alloc(stride * height), rgb = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) {   // undo the row filters (none, sub, up, average, Paeth)
    const filter = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), out = y * stride;
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? rows[out + x - channels] : 0, up = y ? rows[out - stride + x] : 0, corner = y && x >= channels ? rows[out - stride + x - channels] : 0;
      let value = line[x];
      if (filter === 1) value += left;
      else if (filter === 2) value += up;
      else if (filter === 3) value += (left + up) >> 1;
      else if (filter === 4) { const p = left + up - corner, pa = Math.abs(p - left), pb = Math.abs(p - up), pc = Math.abs(p - corner); value += pa <= pb && pa <= pc ? left : pb <= pc ? up : corner; }
      rows[out + x] = value & 255;
    }
  }
  for (let i = 0, j = 0; i < rows.length; i += channels, j += 3) { rgb[j] = rows[i]; rgb[j + 1] = rows[i + 1]; rgb[j + 2] = rows[i + 2]; }
  return { width, height, rgb };
}

/** At most `size` colours for the pixels `rgb` (median cut over the colours used, weighted by how often): [[r, g, b], …]. */
export function paletteOf(rgb, size = 256) {
  const counts = new Map();
  for (let i = 0; i < rgb.length; i += 3) { const key = (rgb[i] << 16) | (rgb[i + 1] << 8) | rgb[i + 2]; counts.set(key, (counts.get(key) || 0) + 1); }
  const colours = Array.from(counts, ([key, count]) => [key >> 16, (key >> 8) & 255, key & 255, count]);
  if (colours.length <= size) return colours.map(c => c.slice(0, 3));
  const boxOf = list => {   // a box: its colours, its widest channel and how much it is worth splitting
    let weight = 0; const low = [255, 255, 255], high = [0, 0, 0];
    list.forEach(c => { weight += c[3]; for (let k = 0; k < 3; k++) { if (c[k] < low[k]) low[k] = c[k]; if (c[k] > high[k]) high[k] = c[k]; } });
    const ranges = high.map((h, k) => h - low[k]), channel = ranges.indexOf(Math.max(...ranges));
    return { list, channel, score: list.length > 1 ? ranges[channel] * Math.sqrt(weight) : -1 };
  };
  const boxes = [boxOf(colours)];
  while (boxes.length < size) {
    const box = boxes.reduce((best, b) => (b.score > best.score ? b : best));
    if (box.score <= 0) break;
    const { list, channel } = box;
    list.sort((a, b) => a[channel] - b[channel]);
    let half = 0, total = list.reduce((sum, c) => sum + c[3], 0), cut = list.length - 1;   // (a heavy colour at the end: it goes alone)
    for (let i = 0; i < list.length - 1; i++) { half += list[i][3]; if (half >= total / 2) { cut = i + 1; break; } }
    boxes.splice(boxes.indexOf(box), 1, boxOf(list.slice(0, cut)), boxOf(list.slice(cut)));
  }
  return boxes.map(({ list }) => {   // each box's colour: the weighted mean
    let r = 0, g = 0, b = 0, w = 0;
    list.forEach(c => { r += c[0] * c[3]; g += c[1] * c[3]; b += c[2] * c[3]; w += c[3]; });
    return [Math.round(r / w), Math.round(g / w), Math.round(b / w)];
  });
}

/** The palette PNG of the pixels { width, height, rgb } (`dither`: how much of the error goes on, 0 to 1). */
export function encodePalette({ width, height, rgb }, palette, dither = 0.5) {
  const nearest = new Map();
  const pick = (r, g, b) => {
    const key = (r << 16) | (g << 8) | b;
    let found = nearest.get(key);
    if (found === undefined) {
      let best = Infinity;
      palette.forEach(([pr, pg, pb], index) => { const d = (pr - r) ** 2 * 2 + (pg - g) ** 2 * 4 + (pb - b) ** 2 * 3; if (d < best) { best = d; found = index; } });
      nearest.set(key, found);
    }
    return found;
  };
  const exact = new Set(palette.map(([r, g, b]) => (r << 16) | (g << 8) | b));
  const error = new Float32Array((width + 2) * 3 * 2);   // two rows of the error carried on (this one and the next)
  const raw = Buffer.alloc((width + 1) * height);
  for (let y = 0; y < height; y++) {
    const row = (y & 1) * (width + 2) * 3, next = ((y + 1) & 1) * (width + 2) * 3;
    error.fill(0, next, next + (width + 2) * 3);
    raw[y * (width + 1)] = 0;   // (filter: none; it packs palette pictures best)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 3, e = row + (x + 1) * 3;
      const r0 = rgb[i], g0 = rgb[i + 1], b0 = rgb[i + 2];
      let index;
      if (exact.has((r0 << 16) | (g0 << 8) | b0)) index = pick(r0, g0, b0);   // (a colour of the palette itself, flat areas and text: never dithered)
      else {
        const r = Math.max(0, Math.min(255, Math.round(r0 + error[e]))), g = Math.max(0, Math.min(255, Math.round(g0 + error[e + 1]))), b = Math.max(0, Math.min(255, Math.round(b0 + error[e + 2])));
        index = pick(r, g, b);
        const c = palette[index], spread = [(r - c[0]) * dither, (g - c[1]) * dither, (b - c[2]) * dither];
        for (let k = 0; k < 3; k++) {
          error[e + 3 + k] += spread[k] * 7 / 16;
          error[next + x * 3 + k] += spread[k] * 3 / 16;
          error[next + (x + 1) * 3 + k] += spread[k] * 5 / 16;
          error[next + (x + 2) * 3 + k] += spread[k] / 16;
        }
      }
      raw[y * (width + 1) + 1 + x] = index;
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 3;
  return Buffer.concat([SIGNATURE, chunk('IHDR', header), chunk('PLTE', Buffer.from(palette.flat())), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/** The picture `png` as a palette PNG of at most 256 colours, or `png` itself when that is not smaller (or not a kind this reads). */
export function palettePng(png) {
  const image = decodePng(png);
  if (!image) return png;
  const small = encodePalette(image, paletteOf(image.rgb));
  return small.length < png.length ? small : png;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [input, output] = process.argv.slice(2);
  if (!input) { console.log('node tools/png_palette.mjs IN.png [OUT.png]'); process.exit(1); }
  const before = readFileSync(input), after = palettePng(before);
  writeFileSync(output || input, after);
  console.log(`${input}: ${before.length} -> ${after.length} bytes`);
}
