// Generates the PNG PWA icons (and apple-touch-icon) from simple vector
// shapes. Dependency-free: a tiny PNG encoder plus a 4x4 supersampled
// rasterizer. Usage: npm run generate:icons
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public", "icons");
mkdirSync(outDir, { recursive: true });

/* ----------------------------- PNG encoding ----------------------------- */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuffer = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  ]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type: RGBA
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0; // filter type: none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", deflateSync(raw, { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

/* ------------------------------ Rasterizing ------------------------------ */

const BG = [9, 9, 11]; // #09090b
const FG = [250, 250, 250]; // #fafafa
const ACCENT = [245, 158, 11]; // #f59e0b

const inRect = (x, y, rx, ry, w, h) =>
  x >= rx && y >= ry && x <= rx + w && y <= ry + h;

const inCircle = (x, y, cx, cy, r) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;

function inRoundRect(x, y, w, h, radius) {
  if (x < 0 || y < 0 || x > w || y > h) return false;
  const cx = Math.min(Math.max(x, radius), w - radius);
  const cy = Math.min(Math.max(y, radius), h - radius);
  return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2;
}

// Design variants in a 512x512 space (mirrors public/icons/icon.svg)
const VARIANTS = {
  rounded: {
    rounded: true,
    mark: [
      [168, 128, 48, 256],
      [168, 336, 176, 48],
    ],
    dot: [352, 160, 36],
  },
  maskable: {
    rounded: false,
    mark: [
      [192, 152, 44, 232],
      [192, 340, 160, 44],
    ],
    dot: [344, 184, 32],
  },
};

function colorAt(x, y, variant) {
  if (variant.rounded && !inRoundRect(x, y, 512, 512, 112)) return null;
  for (const rect of variant.mark) {
    if (inRect(x, y, ...rect)) return FG;
  }
  const [cx, cy, r] = variant.dot;
  if (inCircle(x, y, cx, cy, r)) return ACCENT;
  return BG;
}

function renderIcon(size, variant) {
  const buffer = Buffer.alloc(size * size * 4);
  const samples = 4;
  const scale = 512 / size;
  const total = samples * samples;

  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let hits = 0;
      for (let sy = 0; sy < samples; sy += 1) {
        for (let sx = 0; sx < samples; sx += 1) {
          const x = (px + (sx + 0.5) / samples) * scale;
          const y = (py + (sy + 0.5) / samples) * scale;
          const color = colorAt(x, y, variant);
          if (color) {
            r += color[0];
            g += color[1];
            b += color[2];
            hits += 1;
          }
        }
      }
      const index = (py * size + px) * 4;
      if (hits > 0) {
        buffer[index] = Math.round(r / hits);
        buffer[index + 1] = Math.round(g / hits);
        buffer[index + 2] = Math.round(b / hits);
      }
      buffer[index + 3] = Math.round((hits / total) * 255);
    }
  }
  return buffer;
}

/* --------------------------------- Output -------------------------------- */

const targets = [
  { file: "icon-192.png", size: 192, variant: VARIANTS.rounded },
  { file: "icon-512.png", size: 512, variant: VARIANTS.rounded },
  { file: "icon-maskable-512.png", size: 512, variant: VARIANTS.maskable },
  { file: "apple-touch-icon.png", size: 180, variant: VARIANTS.maskable },
];

for (const target of targets) {
  const rgba = renderIcon(target.size, target.variant);
  const png = encodePng(target.size, target.size, rgba);
  writeFileSync(join(outDir, target.file), png);
  console.log(
    `✓ ${target.file} (${target.size}x${target.size}, ${png.length} bytes)`
  );
}
