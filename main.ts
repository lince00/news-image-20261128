// news-image-20261128 — "The World Today": one-page newspaper front page
// summing up Saturday 28 November 2026's world news.
// Draws everything in code (pixel buffer + hand-rolled PNG encoder + 5x7
// bitmap font + continent polygons). Node 22 stdlib only, no network,
// no clock, no randomness: two runs write byte-identical output.
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

// ---------------------------------------------------------------- PNG out
const W = 1024, H = 1024;
const px = new Uint8Array(W * H * 3);
function rgb(hex: number): [number, number, number] {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}
const PAPER = rgb(0xf7f3ea), INK = rgb(0x1a1a1a), RED = rgb(0xa8231a);
const MUTED = rgb(0x5a544a), OCEAN = rgb(0xd9e6ee), LAND = rgb(0xd3c8a6);
const LANDLINE = rgb(0x9a8f74), RULE = rgb(0x8a8272), PANEL = rgb(0xefe9da);
function fill(c: [number, number, number]) {
  for (let i = 0; i < W * H; i++) { px[i * 3] = c[0]; px[i * 3 + 1] = c[1]; px[i * 3 + 2] = c[2]; }
}
function set(x: number, y: number, c: [number, number, number]) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: [number, number, number]) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(i, j, c);
}
function hline(x: number, y: number, w: number, c: [number, number, number], t = 1) {
  rect(x, y, w, t, c);
}
function circle(cx: number, cy: number, r: number, c: [number, number, number]) {
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) set(x, y, c);
  }
}
function circleRing(cx: number, cy: number, r: number, c: [number, number, number]) {
  for (let a = 0; a < 360; a += 1) {
    const t = (a * Math.PI) / 180;
    set(Math.round(cx + r * Math.cos(t)), Math.round(cy + r * Math.sin(t)), c);
  }
}

// ------------------------------------------------------------- 5x7 font
// Each glyph: 7 rows of 5 bits, "#" = on.
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  a: ["00000", "00000", "01110", "00001", "01111", "10001", "01111"],
  b: ["10000", "10000", "11110", "10001", "10001", "10001", "11110"],
  c: ["00000", "00000", "01110", "10000", "10000", "10001", "01110"],
  d: ["00001", "00001", "01111", "10001", "10001", "10001", "01111"],
  e: ["00000", "00000", "01110", "10001", "11111", "10000", "01110"],
  f: ["00110", "01001", "01000", "11110", "01000", "01000", "01000"],
  g: ["00000", "01111", "10001", "10001", "01111", "00001", "01110"],
  h: ["10000", "10000", "11110", "10001", "10001", "10001", "10001"],
  i: ["00100", "00000", "01100", "00100", "00100", "00100", "01110"],
  j: ["00010", "00000", "00110", "00010", "00010", "00010", "00110"],
  k: ["10000", "10000", "10010", "10100", "11000", "10100", "10010"],
  l: ["01100", "00100", "00100", "00100", "00100", "00100", "01110"],
  m: ["00000", "00000", "11010", "10101", "10101", "10101", "10101"],
  n: ["00000", "00000", "11110", "10001", "10001", "10001", "10001"],
  o: ["00000", "00000", "01110", "10001", "10001", "10001", "01110"],
  p: ["00000", "00000", "11110", "10001", "10001", "11110", "10000"],
  q: ["00000", "00000", "01111", "10001", "10001", "01111", "00001"],
  r: ["00000", "00000", "10110", "11001", "10000", "10000", "10000"],
  s: ["00000", "00000", "01111", "10000", "01110", "00001", "11110"],
  t: ["01000", "01000", "11110", "01000", "01000", "01000", "00110"],
  u: ["00000", "00000", "10001", "10001", "10001", "10001", "01111"],
  v: ["00000", "00000", "10001", "10001", "10001", "01010", "00100"],
  w: ["00000", "00000", "10001", "10101", "10101", "10101", "01010"],
  x: ["00000", "00000", "10001", "01010", "00100", "01010", "10001"],
  y: ["00000", "00000", "10001", "10001", "01111", "00001", "01110"],
  z: ["00000", "00000", "11111", "00010", "00100", "01000", "11111"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  $: ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "+": ["00000", "00100", "00100", "01110", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  '"': ["01010", "01010", "01010", "00000", "00000", "00000", "00000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  _: ["00000", "00000", "00000", "00000", "00000", "00000", "11111"],
  "*": ["00000", "10101", "01110", "10101", "00000", "00000", "00000"],
};
function textWidth(s: string, sc: number): number {
  return s.length === 0 ? 0 : s.length * 6 * sc - sc;
}
function drawText(x: number, y: number, s: string, sc: number, c: [number, number, number], bold = false) {
  for (let ci = 0; ci < s.length; ci++) {
    const g = FONT[s[ci]] ?? FONT["?"];
    for (let r = 0; r < 7; r++) for (let col = 0; col < 5; col++) {
      if (g[r][col] === "1") {
        const ox = x + ci * 6 * sc + col * sc, oy = y + r * sc;
        rect(ox, oy, sc, sc, c);
        if (bold) rect(ox + 1, oy, sc, sc, c);
      }
    }
  }
}
function wrap(s: string, maxW: number, sc: number): string[] {
  const words = s.split(" "), lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? cur + " " + w : w;
    if (textWidth(t, sc) <= maxW || cur === "") cur = t;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}
// Overflow guards: fail loudly (exit 1) instead of shipping clipped text.
function mustFit(lines: string[], maxLines: number, what: string) {
  if (lines.length > maxLines) { console.error(`OVERFLOW ${what}: ${lines.length} lines > ${maxLines}`); process.exit(1); }
}

// ---------------------------------------------------------- PNG encoder
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}
function encodePNG(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) { raw[y * (1 + W * 3)] = 0; raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1); }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------------------- world map
// Rough continent outlines in [lon, lat], drawn equirectangular.
const MAP = { x0: 24, y0: 96, w: 976, h: 220, lon0: -180, lon1: 180, lat0: 85, lat1: -60 };
function mx(lon: number): number { return Math.round(MAP.x0 + ((lon - MAP.lon0) / (MAP.lon1 - MAP.lon0)) * MAP.w); }
function my(lat: number): number { return Math.round(MAP.y0 + ((MAP.lat0 - lat) / (MAP.lat0 - MAP.lat1)) * MAP.h); }
const CONTINENTS: number[][][] = [
  [[-168, 66], [-150, 71], [-128, 71], [-110, 68], [-95, 69], [-85, 66], [-78, 62], [-70, 62], [-65, 60], [-60, 55], [-55, 47], [-60, 44], [-65, 44], [-70, 42], [-74, 39], [-76, 35], [-81, 31], [-81, 26], [-84, 30], [-90, 21], [-91, 19], [-97, 16], [-92, 15], [-87, 13], [-83, 9], [-79, 9], [-82, 14], [-87, 15], [-92, 15], [-97, 16], [-105, 20], [-110, 23], [-114, 28], [-117, 33], [-122, 37], [-124, 42], [-124, 48], [-130, 55], [-140, 60], [-152, 58], [-158, 58], [-162, 55], [-168, 66]],
  [[-58, 64], [-52, 60], [-43, 60], [-40, 64], [-32, 68], [-25, 70], [-20, 70], [-22, 74], [-30, 76], [-45, 76], [-55, 74], [-58, 70], [-58, 64]],
  [[-80, 9], [-77, 7], [-72, 11], [-64, 10], [-60, 8], [-54, 6], [-51, 4], [-50, 0], [-44, -3], [-38, -5], [-35, -8], [-37, -13], [-40, -20], [-48, -26], [-52, -32], [-58, -35], [-62, -39], [-65, -41], [-66, -45], [-68, -50], [-70, -54], [-73, -50], [-73, -44], [-73, -37], [-72, -30], [-71, -20], [-75, -15], [-80, -6], [-81, 1], [-80, 9]],
  [[-17, 15], [-16, 21], [-13, 27], [-10, 31], [-6, 34], [-1, 35], [6, 37], [10, 37], [11, 34], [15, 32], [20, 32], [25, 32], [30, 31], [32, 31], [34, 28], [35, 28], [37, 22], [39, 21], [39, 15], [43, 12], [44, 11], [48, 11], [51, 12], [51, 11], [46, 5], [41, 1], [40, -4], [40, -10], [36, -18], [35, -22], [32, -26], [30, -29], [27, -33], [20, -35], [18, -33], [16, -29], [14, -22], [12, -18], [13, -12], [9, -1], [9, 4], [4, 6], [-2, 5], [-8, 4], [-13, 8], [-17, 15]],
  [[-10, 36], [-9, 43], [-4, 44], [-2, 47], [-1, 50], [2, 51], [4, 53], [7, 54], [8, 57], [10, 59], [13, 57], [18, 56], [21, 55], [24, 58], [26, 60], [28, 65], [30, 70], [32, 70], [40, 68], [48, 68], [55, 69], [62, 70], [70, 72], [78, 73], [85, 75], [95, 76], [105, 77], [113, 74], [120, 73], [130, 72], [140, 72], [150, 70], [158, 69], [162, 66], [170, 66], [178, 65], [175, 62], [170, 60], [163, 60], [158, 56], [156, 51], [150, 59], [142, 54], [141, 50], [140, 45], [138, 38], [135, 35], [132, 33], [130, 34], [128, 35], [127, 37], [126, 38], [124, 40], [122, 38], [120, 35], [122, 31], [121, 28], [120, 24], [118, 25], [114, 22], [110, 20], [109, 18], [109, 12], [107, 11], [105, 9], [103, 7], [101, 6], [100, 7], [99, 10], [98, 13], [97, 16], [95, 16], [93, 17], [91, 22], [89, 22], [88, 22], [86, 20], [84, 18], [82, 16], [80, 15], [80, 10], [77, 8], [76, 10], [74, 15], [73, 19], [72, 20], [70, 21], [68, 23], [66, 25], [62, 25], [58, 26], [56, 26], [54, 26], [52, 27], [50, 29], [49, 30], [48, 29], [46, 29], [44, 29], [42, 29], [40, 31], [39, 32], [37, 33], [36, 36], [34, 36], [32, 36], [30, 36], [28, 37], [27, 37], [26, 38], [24, 38], [23, 37], [22, 37], [21, 38], [20, 39], [19, 41], [18, 42], [16, 43], [14, 44], [13, 44], [12, 44], [10, 44], [8, 44], [7, 44], [6, 43], [3, 43], [1, 42], [0, 40], [-1, 38], [-2, 37], [-4, 36], [-6, 36], [-9, 37], [-10, 36]],
  [[-5, 50], [-4, 53], [-5, 56], [-3, 58], [-2, 58], [-1, 57], [0, 53], [1, 51], [-1, 50], [-5, 50]],
  [[130, 31], [132, 33], [134, 34], [136, 35], [138, 35], [140, 36], [140, 39], [141, 41], [143, 42], [144, 44], [142, 45], [141, 43], [140, 40], [139, 38], [137, 37], [135, 35], [133, 34], [131, 33], [130, 31]],
  [[95, 5], [98, 4], [100, 0], [102, -2], [105, -5], [108, -7], [111, -7], [114, -8], [117, -9], [120, -10], [123, -10], [126, -9], [129, -6], [131, -3], [135, -4], [138, -5], [140, -8], [139, -6], [136, -2], [133, -1], [130, 0], [127, 1], [124, 0], [121, 0], [119, 0], [116, 1], [113, 1], [110, 1], [107, 2], [104, 1], [101, 3], [98, 5], [95, 5]],
  [[113, -22], [114, -28], [115, -32], [115, -35], [118, -35], [122, -34], [125, -33], [129, -32], [132, -32], [135, -35], [137, -35], [139, -37], [142, -38], [145, -38], [148, -38], [150, -37], [153, -32], [153, -28], [151, -24], [149, -20], [146, -19], [144, -15], [142, -11], [142, -13], [139, -15], [136, -12], [135, -15], [132, -12], [130, -13], [127, -14], [124, -15], [121, -17], [117, -20], [114, -22], [113, -22]],
  [[167, -45], [169, -44], [171, -43], [173, -41], [174, -39], [176, -38], [178, -38], [177, -40], [175, -41], [173, -41], [171, -42], [169, -44], [167, -45]],
];
function fillPolygon(pts: number[][], c: [number, number, number]) {
  const P = pts.map(([lo, la]) => [mx(lo), my(la)] as [number, number]);
  let minY = 1e9, maxY = -1e9;
  for (const [, y] of P) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    for (let i = 0; i < P.length; i++) {
      const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length];
      if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
        xs.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.ceil(xs[k]); x <= Math.floor(xs[k + 1]); x++) set(x, y, c);
    }
  }
  // outline
  for (let i = 0; i < P.length; i++) {
    const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length];
    const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
    for (let s = 0; s <= n; s++) set(Math.round(x1 + ((x2 - x1) * s) / n), Math.round(y1 + ((y2 - y1) * s) / n), LANDLINE);
  }
}

// ------------------------------------------------------------ the news
// 12 featured stories: real news of Saturday 28 November 2026, verified
// against news digests dated 28 Nov (One Turn day page, Zark briefing,
// Horizon, BBC/AP/Reuters via the digests). Headline: 1 line at scale 2.
// Summary: 2 lines at scale 2 (max 40 chars/line).
type Story = { n: number; lat: number; lon: number; label: string; dx: number; dy: number; head: string; sum: string };
const FEATURED: Story[] = [
  { n: 1, lat: 34.9, lon: 71.1, label: "KUNAR", dx: 12, dy: -4, head: "BLAST BESIDE AFGHAN SCHOOL KILLS 7", sum: "Depot blast beside a Kunar school kills seven pupils; about 100 hurt." },
  { n: 2, lat: 50.45, lon: 30.5, label: "KYIV", dx: 12, dy: -4, head: "RUSSIA CLAIMS 1,246 DRONES DOWNED", sum: "Moscow claims 1,246 drones downed; Kyiv offers Black Sea ceasefire." },
  { n: 3, lat: 25.03, lon: 121.56, label: "TAIPEI", dx: 12, dy: -4, head: "TAIWAN VOTES AS CHINA SENDS JETS", sum: "KMT holds Taipei in local polls as China sends 33 warplanes around the island." },
  { n: 4, lat: -37.81, lon: 144.96, label: "MELBOURNE", dx: -62, dy: -4, head: "LABOR LOSES VICTORIA AFTER 12 YEARS", sum: "Jess Wilson to be Victoria's first elected woman premier as Labor falls." },
  { n: 5, lat: 31.5, lon: 34.47, label: "GAZA", dx: -30, dy: -14, head: "ISRAELI STRIKE KILLS TWO MSF GUARDS", sum: "Two MSF guards die at a Gaza clinic; Israel calls them Hamas, MSF disagrees." },
  { n: 6, lat: 24.71, lon: 46.68, label: "RIYADH", dx: 12, dy: -4, head: "MISSILES TRADED OVER RIYADH, SANAA", sum: "Saudi defences down a Houthi missile over Riyadh; Sanaa strikes wound 15." },
  { n: 7, lat: 4.85, lon: 31.6, label: "JUBA", dx: -14, dy: 12, head: "SOUTH SUDAN REGISTRATION CLOSES", sum: "South Sudan closes voter registration for its first elections." },
  { n: 8, lat: 21.0, lon: 96.5, label: "MYANMAR", dx: -24, dy: 12, head: "MYANMAR STRIKE HITS WEDDING, 20 DEAD", sum: "Airstrike on a wedding venue in Shan state kills about 20, witnesses say." },
  { n: 9, lat: 40.42, lon: -3.7, label: "MADRID", dx: -40, dy: 8, head: "SPAIN VOTES SUNDAY AS RIGHT LEADS", sum: "Snap vote on Sunday: polls put the People's Party ahead, Vox third." },
  { n: 10, lat: 10.5, lon: -66.9, label: "CARACAS", dx: -28, dy: 12, head: "VENEZUELA TO LET OPPOSITION RUN AGAIN", sum: "Venezuela to repeal the law barring opposition figures from office." },
  { n: 11, lat: 40.71, lon: -74.0, label: "NEW YORK", dx: -58, dy: -4, head: "STOCKS REBOUND AS AI FEARS EASE", sum: "S&P 500 gains 1.6% as AI fears ease; Shanghai jumps 3.7% and the Nikkei 2.1%." },
  { n: 12, lat: 51.5, lon: -0.12, label: "LONDON", dx: -18, dy: -21, head: "UK PENSIONS DEPARTMENT HIT BY HACK", sum: "DWP confirms a cyber-attack; benefits and pensions services stay offline." },
];
// 23 more real stories of 28 November 2026, numbered 13-35.
const ALSO: string[] = [
  "Tribunal rejects Argentina's bid to halt Falklands oil drilling",
  "Netanyahu offers rotating premiership to rival Eisenkot",
  "Zelensky calls Trump-Putin friendship 'strange'",
  "Oil near $91 as Houthi attacks tighten supply",
  "OpenAI countersues Apple over trade secrets",
  "Serbia's student movement nominates chemist for president",
  "UN warns hunger will deepen in 16 countries",
  "All Blacks beat England 20-8 in the rain at Twickenham",
  "Australian wrestler Bronson Reed dies aged 38",
  "North Korean hackers launder $6.3bn crypto haul",
  "Lula names banker Trabuco as Brazil finance minister",
  "El Nino floods hit Peru and Ecuador; 34 dead in Ecuador",
  "Peru military helicopter crash kills eight",
  "US Air Force cloud platform reportedly hacked",
  "Estonia to shut Russia border crossings on 1 December",
  "Turkey detains nine in Halk TV press probe",
  "Mexico files complaint over DEA tip lines",
  "Germany approves its largest defence spending since Cold War",
  "Two American Airlines jets clip wingtips in Washington",
  "South Korea breaks ground on major AI data centre",
  "Event Horizon Telescope images black hole jet in detail",
  "Malinin sets figure-skating short-program world record",
  "Guinea-Bissau junta delays elections to 2028",
];

// ------------------------------------------------------------- layout
fill(PAPER);
// Masthead
{
  const t = "THE WORLD TODAY";
  drawText(Math.round((W - textWidth(t, 5)) / 2), 12, t, 5, INK, true);
  hline(16, 54, W - 32, RED, 3);
  const sub = "SATURDAY 28 NOVEMBER 2026  -  35 STORIES FROM AROUND THE GLOBE";
  drawText(Math.round((W - textWidth(sub, 2)) / 2), 64, sub, 2, RED, true);
  hline(16, 88, W - 32, INK, 2);
}
// World map panel
rect(MAP.x0 - 8, MAP.y0 - 8, MAP.w + 16, MAP.h + 16, OCEAN);
for (let lo = -150; lo <= 150; lo += 30) {
  const x = mx(lo);
  for (let y = MAP.y0; y <= MAP.y0 + MAP.h; y += 4) set(x, y, rgb(0xc4d3dd));
}
for (let la = -45; la <= 75; la += 30) {
  const y = my(la);
  for (let x = MAP.x0; x <= MAP.x0 + MAP.w; x += 4) set(x, y, rgb(0xc4d3dd));
}
for (const c of CONTINENTS) fillPolygon(c, LAND);
rect(MAP.x0 - 8, MAP.y0 - 8, MAP.w + 16, 1, RULE);
rect(MAP.x0 - 8, MAP.y0 + MAP.h + 7, MAP.w + 16, 1, RULE);
rect(MAP.x0 - 8, MAP.y0 - 8, 1, MAP.h + 16, RULE);
rect(MAP.x0 + MAP.w + 7, MAP.y0 - 8, 1, MAP.h + 16, RULE);
// Numbered dots + labels; label-vs-dot / label-vs-label collision guard.
const placed: { x: number; y: number; w: number; h: number }[] = [];
for (const s of FEATURED) {
  const cx = mx(s.lon), cy = my(s.lat);
  circle(cx, cy, 10, RED);
  circleRing(cx, cy, 10, PAPER);
  const ns = String(s.n);
  drawText(cx - Math.round(textWidth(ns, 1) / 2), cy - 4, ns, 1, PAPER, true);
  const lx = cx + s.dx, ly = cy + s.dy;
  const lw = textWidth(s.label, 1);
  const box = { x: lx - 2, y: ly - 2, w: lw + 4, h: 11 };
  for (const p of placed) {
    if (box.x < p.x + p.w && p.x < box.x + box.w && box.y < p.y + p.h && p.y < box.y + box.h) {
      console.error(`LABEL OVERLAP: ${s.label}`);
      process.exit(1);
    }
  }
  if (Math.abs(lx + lw / 2 - cx) < 14 && Math.abs(ly + 3 - cy) < 14) {
    console.error(`LABEL COVERS DOT: ${s.label}`);
    process.exit(1);
  }
  placed.push(box);
  rect(lx - 2, ly - 2, lw + 4, 11, PAPER);
  drawText(lx, ly, s.label, 1, INK, true);
}
// Featured grid: 2 columns x 6 rows.
drawText(16, 326, "THE DAY'S TOP STORIES", 2, INK, true);
hline(16, 344, W - 32, RED, 2);
{
  const colW = 488, rowH = 57, gx = 16, gy = 352;
  FEATURED.forEach((s, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = gx + col * (colW + 16), y = gy + row * rowH;
    // number badge
    rect(x, y + 1, 18, 18, RED);
    drawText(x + 9 - Math.round(textWidth(String(s.n), 1) / 2), y + 6, String(s.n), 1, PAPER, true);
    // headline: 1 line, scale 2 bold, max 38 chars
    const hl = wrap(s.head, colW - 24, 2);
    mustFit(hl, 1, `headline ${s.n}`);
    drawText(x + 24, y + 2, hl[0], 2, INK, true);
    // summary: 2 lines, scale 2
    const sl = wrap(s.sum, colW, 2);
    mustFit(sl, 2, `summary ${s.n}`);
    drawText(x, y + 21, sl[0], 2, INK);
    if (sl[1]) drawText(x, y + 38, sl[1], 2, INK);
    if (row < 5) hline(x, y + rowH - 4, colW, rgb(0xd8d2c2), 1);
  });
}
// Also list: 23 items, 2 columns.
drawText(16, 700, "ALSO ON SATURDAY, 28 NOVEMBER", 2, INK, true);
hline(16, 718, W - 32, RED, 2);
{
  const colW = 488, rowH = 21, gy = 726;
  ALSO.forEach((t, i) => {
    const col = i < 12 ? 0 : 1, row = i < 12 ? i : i - 12;
    const x = 16 + col * (colW + 16), y = gy + row * rowH;
    const line = `${13 + i}  ${t}`;
    const wl = wrap(line, colW, 1);
    mustFit(wl, 1, `also ${13 + i}`);
    drawText(x, y, `${13 + i}`, 1, RED, true);
    drawText(x + textWidth(`${13 + i}  `, 1), y, t, 1, INK);
  });
}
// Footer: sources + markets (28 Nov closes, Horizon digest).
hline(16, 984, W - 32, INK, 2);
drawText(16, 992, "Sources: Reuters, AP, BBC, Al Jazeera, AFP, The Guardian, France 24, PBS, SCMP, Yonhap.", 1, MUTED);
drawText(16, 1003, "Markets, 28 Nov closes: S&P 500 7,297 +1.6%  -  Nikkei 58,711 +2.1%  -  Hang Seng 22,695 +2.1%  -  Shanghai +3.7%  -  Brent crude $91.", 1, MUTED);

// --------------------------------------------------------------- run
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(`${outDir}/entry.png`, encodePNG());
console.log("wrote entry.png");
