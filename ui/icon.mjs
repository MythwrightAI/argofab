// The panel's icon, the PNG the desktop window shows (`argofab serve --window`): drawn here with node's own zlib, so it
// needs nothing installed and the same script always gives the same picture. Run it after changing the drawing:
//
//   node ui/icon.mjs      writes ui/icon.png
//
// An "A" of two strokes and a bar in the panel's accent, on its dark ground: the letter's apex a small square node,
// for the editor's canvas and the factory's graph alike. Square corners, as everything of the panel's own.

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const SIZE = 256;
const GROUND = [19, 20, 22];
const INK = [138, 180, 248];
const NODE = [232, 163, 61];

/** How far a point is from a segment. */
function distance(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

const STROKES = [
  [[128, 58], [62, 206]],
  [[128, 58], [194, 206]],
  [[90, 150], [166, 150]],
];
const WIDTH = 13;

/** The colour at a point: the node over the strokes over the ground. */
function colour(x, y) {
  if (Math.abs(x - 128) <= 17 && Math.abs(y - 58) <= 17) return NODE;
  if (STROKES.some((one) => distance(x, y, one[0], one[1]) <= WIDTH)) return INK;
  return GROUND;
}

// Four samples a side for each pixel, so the strokes' edges are smooth.
const rows = [];
for (let y = 0; y < SIZE; y++) {
  const row = Buffer.alloc(1 + SIZE * 3);
  for (let x = 0; x < SIZE; x++) {
    const sum = [0, 0, 0];
    for (let sy = 0; sy < 4; sy++)
      for (let sx = 0; sx < 4; sx++) {
        const one = colour(x + (sx + 0.5) / 4, y + (sy + 0.5) / 4);
        for (let c = 0; c < 3; c++) sum[c] += one[c];
      }
    for (let c = 0; c < 3; c++) row[1 + x * 3 + c] = Math.round(sum[c] / 16);
  }
  rows.push(row);
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (bytes) => {
  let c = 0xffffffff;
  for (const byte of bytes) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const sum = Buffer.alloc(4);
  sum.writeUInt32BE(crc(body));
  return Buffer.concat([length, body, sum]);
};
const header = Buffer.alloc(13);
header.writeUInt32BE(SIZE, 0);
header.writeUInt32BE(SIZE, 4);
header[8] = 8; // bits a channel
header[9] = 2; // RGB
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]);
writeFileSync(join(dirname(fileURLToPath(import.meta.url)), 'icon.png'), png);
