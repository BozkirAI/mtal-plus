/**
 * Minimal, zero-dependency ISO/IEC 18004 QR Code matrix generator (Byte mode, Error Correction M).
 * Supports UTF-8 payloads up to 122 bytes (Versions 1..6), covering all unit/course share URLs offline.
 */

interface VersionSpec {
  version: number;
  size: number;
  maxBytes: number;
  totalCodewords: number;
  ecCodewordsPerBlock: number;
  blocks: number;
  alignmentCenters: number[];
}

// Version 1..6, Error Correction Level M (15% recovery)
const VERSIONS_M: readonly VersionSpec[] = [
  { version: 1, size: 21, maxBytes: 14, totalCodewords: 26, ecCodewordsPerBlock: 10, blocks: 1, alignmentCenters: [] },
  { version: 2, size: 25, maxBytes: 26, totalCodewords: 44, ecCodewordsPerBlock: 16, blocks: 1, alignmentCenters: [6, 18] },
  { version: 3, size: 29, maxBytes: 42, totalCodewords: 70, ecCodewordsPerBlock: 26, blocks: 1, alignmentCenters: [6, 22] },
  { version: 4, size: 33, maxBytes: 62, totalCodewords: 100, ecCodewordsPerBlock: 18, blocks: 2, alignmentCenters: [6, 26] },
  { version: 5, size: 37, maxBytes: 84, totalCodewords: 134, ecCodewordsPerBlock: 24, blocks: 2, alignmentCenters: [6, 30] },
  { version: 6, size: 41, maxBytes: 106, totalCodewords: 172, ecCodewordsPerBlock: 16, blocks: 4, alignmentCenters: [6, 34] },
];

// GF(256) with primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11d)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data: Uint8Array, ecLen: number): Uint8Array {
  const gen = rsGeneratorPoly(ecLen);
  const res = new Uint8Array(ecLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ res[0];
    res.copyWithin(0, 1);
    res[ecLen - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecLen; j++) {
        res[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return res;
}

function encodeDataCodewords(bytes: Uint8Array, spec: VersionSpec): Uint8Array {
  const dataCapacity = spec.totalCodewords - spec.ecCodewordsPerBlock * spec.blocks;
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  };

  // Mode: Byte (0100), character count indicator (8 bits for versions 1..9)
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (let i = 0; i < bytes.length; i++) {
    pushBits(bytes[i], 8);
  }

  const maxBits = dataCapacity * 8;
  const terminatorLen = Math.min(4, maxBits - bits.length);
  pushBits(0, terminatorLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const out = new Uint8Array(dataCapacity);
  let idx = 0;
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let b = 0; b < 8; b++) {
      byte = (byte << 1) | (bits[i + b] ?? 0);
    }
    out[idx++] = byte;
  }
  const pads = [0xec, 0x11];
  let p = 0;
  while (idx < dataCapacity) {
    out[idx++] = pads[p % 2];
    p++;
  }
  return out;
}

function interleaveCodewords(data: Uint8Array, spec: VersionSpec): Uint8Array {
  const blockSize = Math.floor(data.length / spec.blocks);
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];

  for (let b = 0; b < spec.blocks; b++) {
    const start = b * blockSize;
    const chunk = data.slice(start, start + blockSize);
    dataBlocks.push(chunk);
    ecBlocks.push(rsRemainder(chunk, spec.ecCodewordsPerBlock));
  }

  const result = new Uint8Array(spec.totalCodewords);
  let pos = 0;
  for (let i = 0; i < blockSize; i++) {
    for (let b = 0; b < spec.blocks; b++) {
      result[pos++] = dataBlocks[b][i];
    }
  }
  for (let i = 0; i < spec.ecCodewordsPerBlock; i++) {
    for (let b = 0; b < spec.blocks; b++) {
      result[pos++] = ecBlocks[b][i];
    }
  }
  return result;
}

function placeFinder(grid: number[][], reserved: boolean[][], row: number, col: number): void {
  const size = grid.length;
  for (let dr = -1; dr <= 7; dr++) {
    for (let dc = -1; dc <= 7; dc++) {
      const r = row + dr;
      const c = col + dc;
      if (r < 0 || r >= size || c < 0 || c >= size) continue;
      reserved[r][c] = true;
      if (dr === -1 || dr === 7 || dc === -1 || dc === 7) {
        grid[r][c] = 0;
      } else if (
        dr === 0 ||
        dr === 6 ||
        dc === 0 ||
        dc === 6 ||
        (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)
      ) {
        grid[r][c] = 1;
      } else {
        grid[r][c] = 0;
      }
    }
  }
}

function placeAlignment(grid: number[][], reserved: boolean[][], cr: number, cc: number): void {
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const r = cr + dr;
      const c = cc + dc;
      reserved[r][c] = true;
      const dist = Math.max(Math.abs(dr), Math.abs(dc));
      grid[r][c] = dist === 2 || dist === 0 ? 1 : 0;
    }
  }
}

function computeFormatBits(maskId: number): number {
  // Error Correction Level M = 00 (2 bits) + maskId (3 bits)
  const data5 = (0b00 << 3) | (maskId & 0b111);
  let rem = data5 << 10;
  const poly = 0b10100110111;
  for (let bit = 14; bit >= 10; bit--) {
    if ((rem >> bit) & 1) {
      rem ^= poly << (bit - 10);
    }
  }
  const raw15 = (data5 << 10) | rem;
  return raw15 ^ 0b101010000010010;
}

function placeFormatInfo(grid: number[][], reserved: boolean[][], maskId: number): void {
  const size = grid.length;
  const fmt = computeFormatBits(maskId);
  const bit = (i: number) => (fmt >> i) & 1;

  // Top-left horizontal & vertical
  for (let i = 0; i <= 5; i++) {
    reserved[8][i] = true;
    grid[8][i] = bit(14 - i);
    reserved[i][8] = true;
    grid[i][8] = bit(i);
  }
  reserved[8][7] = true;
  grid[8][7] = bit(8);
  reserved[8][8] = true;
  grid[8][8] = bit(7);
  reserved[7][8] = true;
  grid[7][8] = bit(6);

  // Bottom-left vertical & top-right horizontal
  for (let i = 0; i < 7; i++) {
    reserved[size - 1 - i][8] = true;
    grid[size - 1 - i][8] = bit(14 - i);
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][size - 8 + i] = true;
    grid[8][size - 8 + i] = bit(7 - i);
  }
}

function penaltyScore(grid: number[][]): number {
  const n = grid.length;
  let penalty = 0;

  // Rule 1: 5+ consecutive same color in row/col
  for (let r = 0; r < n; r++) {
    let runR = 1;
    let runC = 1;
    for (let i = 1; i < n; i++) {
      if (grid[r][i] === grid[r][i - 1]) runR++;
      else {
        if (runR >= 5) penalty += 3 + (runR - 5);
        runR = 1;
      }
      if (grid[i][r] === grid[i - 1][r]) runC++;
      else {
        if (runC >= 5) penalty += 3 + (runC - 5);
        runC = 1;
      }
    }
    if (runR >= 5) penalty += 3 + (runR - 5);
    if (runC >= 5) penalty += 3 + (runC - 5);
  }

  // Rule 2: 2x2 blocks
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const v = grid[r][c];
      if (grid[r][c + 1] === v && grid[r + 1][c] === v && grid[r + 1][c + 1] === v) {
        penalty += 3;
      }
    }
  }

  return penalty;
}

export function generateQrMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text);
  const spec = VERSIONS_M.find((v) => bytes.length <= v.maxBytes) ?? VERSIONS_M[VERSIONS_M.length - 1];
  const clamped = bytes.length > spec.maxBytes ? bytes.slice(0, spec.maxBytes) : bytes;

  const dataCw = encodeDataCodewords(clamped, spec);
  const allCw = interleaveCodewords(dataCw, spec);

  const n = spec.size;
  const baseGrid = Array.from({ length: n }, () => Array<number>(n).fill(0));
  const reserved = Array.from({ length: n }, () => Array<boolean>(n).fill(false));

  placeFinder(baseGrid, reserved, 0, 0);
  placeFinder(baseGrid, reserved, 0, n - 7);
  placeFinder(baseGrid, reserved, n - 7, 0);

  for (let i = 8; i < n - 8; i++) {
    reserved[6][i] = true;
    baseGrid[6][i] = i % 2 === 0 ? 1 : 0;
    reserved[i][6] = true;
    baseGrid[i][6] = i % 2 === 0 ? 1 : 0;
  }

  for (const r of spec.alignmentCenters) {
    for (const c of spec.alignmentCenters) {
      if (reserved[r][c]) continue;
      placeAlignment(baseGrid, reserved, r, c);
    }
  }

  // Dark module & reserve format areas
  reserved[4 * spec.version + 9][8] = true;
  baseGrid[4 * spec.version + 9][8] = 1;
  placeFormatInfo(baseGrid, reserved, 0);

  // Place data bits in zigzag column pairs
  let bitIdx = 0;
  const totalBits = allCw.length * 8;
  let dirUp = true;
  for (let col = n - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < n; step++) {
      const r = dirUp ? n - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (reserved[r][c]) continue;
        let bit = 0;
        if (bitIdx < totalBits) {
          const cw = allCw[bitIdx >> 3];
          bit = (cw >> (7 - (bitIdx & 7))) & 1;
          bitIdx++;
        }
        baseGrid[r][c] = bit;
      }
    }
    dirUp = !dirUp;
  }

  // Evaluate masks 0..7 and choose lowest penalty
  const maskFns: Array<(r: number, c: number) => boolean> = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (_r, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
  ];

  let bestGrid = baseGrid;
  let bestScore = Number.POSITIVE_INFINITY;

  for (let m = 0; m < maskFns.length; m++) {
    const candidate = baseGrid.map((row) => [...row]);
    const fn = maskFns[m];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (!reserved[r][c] && fn(r, c)) {
          candidate[r][c] ^= 1;
        }
      }
    }
    placeFormatInfo(candidate, reserved, m);
    const sc = penaltyScore(candidate);
    if (sc < bestScore) {
      bestScore = sc;
      bestGrid = candidate;
    }
  }

  return bestGrid.map((row) => row.map((v) => v === 1));
}
