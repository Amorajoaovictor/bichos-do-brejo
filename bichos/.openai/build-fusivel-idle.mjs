import sharp from 'file:///C:/Users/user/node_modules/sharp/lib/index.js';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const art = new URL('../art/fusivel/idle-v2/', import.meta.url);
const file = name => fileURLToPath(new URL(name, art));
const VIEWS = ['down', 'right', 'left', 'up'];
const SHEET_POSES = 8;
const OUTPUT_POSES = 8;
const SIZE = 512;
const GROUND_Y = 480;
const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };

// Select only clean, unaltered original poses from each 2x4 sheet (excluding distorted blink/grin frames)
const CLEAN_SEQUENCE = {
  down: [0, 1, 2, 1, 0, 6, 7, 0],
  right: [0, 1, 2, 1, 5, 6, 7, 0],
  left: [0, 1, 2, 3, 2, 6, 7, 0],
  up: [0, 1, 2, 3, 4, 5, 6, 7],
};

await mkdir(file('keyframes'), { recursive: true });
await mkdir(file('quadros'), { recursive: true });

function isBgColor(r, g, b, minVal, maxChroma) {
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  return minC >= minVal && (maxC - minC) <= maxChroma;
}

function removeWhiteBg(data, w, h) {
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0, tail = 0;

  const enqueue = (x, y) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const idx = y * w + x;
    if (visited[idx]) return;
    const p = idx * 4;
    if (isBgColor(data[p], data[p + 1], data[p + 2], 224, 30)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) { enqueue(x, 0); enqueue(x, h - 1); }
  for (let y = 0; y < h; y++) { enqueue(0, y); enqueue(w - 1, y); }

  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % w, cy = (cur / w) | 0;
    data[cur * 4 + 3] = 0;
    enqueue(cx - 1, cy);
    enqueue(cx + 1, cy);
    enqueue(cx, cy - 1);
    enqueue(cx, cy + 1);
  }

  for (let i = 0; i < w * h; i++) {
    if (visited[i]) continue;
    const p = i * 4;
    if (isBgColor(data[p], data[p + 1], data[p + 2], 235, 15)) {
      visited[i] = 1;
      data[p + 3] = 0;
    }
  }

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (visited[idx]) continue;
      const p = idx * 4;
      const r = data[p], g = data[p + 1], b = data[p + 2];
      if (!isBgColor(r, g, b, 175, 34)) continue;
      if (visited[idx - 1] || visited[idx + 1] || visited[idx - w] || visited[idx + w]) {
        const lum = (r + g + b) / 3;
        data[p + 3] = Math.max(0, Math.min(255, Math.round((242 - lum) * 3)));
      }
    }
  }
}

function cellBounds(data, w, h, left, top, right, bottom) {
  let minX = right, maxX = left, minY = bottom, maxY = top, count = 0;
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      if (data[(y * w + x) * 4 + 3] >= 48) {
        if (x < minX) minX = x;
        if (x + 1 > maxX) maxX = x + 1;
        if (y < minY) minY = y;
        if (y + 1 > maxY) maxY = y + 1;
        count++;
      }
    }
  }
  if (!count) throw new Error(`Célula vazia em [${left},${top},${right},${bottom}]`);
  let footSum = 0, footCount = 0;
  const footTop = Math.max(minY, maxY - Math.round((maxY - minY) * 0.12));
  for (let y = footTop; y < maxY; y++) {
    for (let x = minX; x < maxX; x++) {
      if (data[(y * w + x) * 4 + 3] >= 100) {
        footSum += x;
        footCount++;
      }
    }
  }
  return {
    left: minX, top: minY, right: maxX, bottom: maxY,
    width: maxX - minX, height: maxY - minY,
    footX: footCount ? footSum / footCount : (minX + maxX) / 2,
  };
}

function cleanStrayTicks(data, w, h, region) {
  const seen = new Uint8Array(w * h);
  for (let y = region.top; y < region.bottom; y++) {
    for (let x = region.left; x < region.right; x++) {
      const start = y * w + x;
      if (seen[start] || data[start * 4 + 3] < 24) continue;
      const comp = [];
      const q = [start];
      seen[start] = 1;
      while (q.length) {
        const cur = q.pop();
        comp.push(cur);
        const cx = cur % w, cy = (cur / w) | 0;
        for (const [nx, ny] of [[cx - 1, cy], [cx + 1, cy], [cx, cy - 1], [cx, cy + 1]]) {
          if (nx < region.left || nx >= region.right || ny < region.top || ny >= region.bottom) continue;
          const ni = ny * w + nx;
          if (!seen[ni] && data[ni * 4 + 3] >= 24) {
            seen[ni] = 1;
            q.push(ni);
          }
        }
      }
      if (comp.length < 180) {
        for (const idx of comp) data[idx * 4 + 3] = 0;
      }
    }
  }
}

async function extractKeyframes(view) {
  const sheetPath = file(`${view}-prancha.jpg`);
  const { data, info } = await sharp(sheetPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  removeWhiteBg(data, info.width, info.height);

  let altData = null, altInfo = null;
  if (view === 'left') {
    const alt = await sharp(file('left-prancha-v1.jpg')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    removeWhiteBg(alt.data, alt.info.width, alt.info.height);
    altData = alt.data;
    altInfo = alt.info;
  }

  const refRaw = await sharp(file(`../png-v1/quadros/${view}-00.png`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const ref = cellBounds(refRaw.data, refRaw.info.width, refRaw.info.height, 0, 0, refRaw.info.width, refRaw.info.height);

  const rawPoses = [];
  for (let i = 0; i < SHEET_POSES; i++) {
    const col = i % 4, row = Math.floor(i / 4);
    const useAlt = view === 'left' && (i === 4 || i === 5);
    const srcData = useAlt ? altData : data;
    const srcInfo = useAlt ? altInfo : info;
    const cw = Math.floor(srcInfo.width / 4);
    const ch = Math.floor(srcInfo.height / 2);
    const region = { left: col * cw, top: row * ch, right: (col + 1) * cw, bottom: (row + 1) * ch };
    if (view === 'down' && i === 6) {
      cleanStrayTicks(srcData, srcInfo.width, srcInfo.height, {
        left: region.left,
        top: region.top + Math.floor(ch * 0.65),
        right: region.left + Math.floor(cw * 0.35),
        bottom: region.bottom,
      });
    }
    const bounds = cellBounds(srcData, srcInfo.width, srcInfo.height, region.left, region.top, region.right, region.bottom);
    rawPoses.push({ bounds, srcData, srcInfo });
  }

  const sortedHeights = rawPoses.map(p => p.bounds.height).sort((a, b) => a - b);
  const medianH = (sortedHeights[3] + sortedHeights[4]) / 2;
  const scale = ref.height / medianH;

  const alignedPaths = [];
  for (let i = 0; i < SHEET_POSES; i++) {
    const { bounds, srcData, srcInfo } = rawPoses[i];
    const pad = 4;
    const left = Math.max(0, bounds.left - pad);
    const top = Math.max(0, bounds.top - pad);
    const right = Math.min(srcInfo.width, bounds.right + pad);
    const bottom = Math.min(srcInfo.height, bounds.bottom + pad);
    const w = right - left, h = bottom - top;

    const cleanBuf = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) {
      const srcOff = ((top + y) * srcInfo.width + left) * 4;
      srcData.copy(cleanBuf, y * w * 4, srcOff, srcOff + w * 4);
    }

    const rw = Math.max(1, Math.round(w * scale));
    const rh = Math.max(1, Math.round(h * scale));
    const resized = await sharp(cleanBuf, { raw: { width: w, height: h, channels: 4 } })
      .resize(rw, rh, { kernel: 'lanczos3' })
      .png()
      .toBuffer();

    let x = Math.round(ref.footX - (bounds.footX - left) * scale);
    let y = Math.round(GROUND_Y - (bounds.bottom - top) * scale);
    x = Math.max(0, Math.min(SIZE - rw, x));
    y = Math.max(0, Math.min(SIZE - rh, y));

    const outPath = file(`keyframes/${view}-${i}.png`);
    await sharp({ create: { width: SIZE, height: SIZE, channels: 4, background: TRANSPARENT } })
      .composite([{ input: resized, left: x, top: y }])
      .png()
      .toFile(outPath);
    alignedPaths.push(outPath);
  }
  return alignedPaths;
}

const allFrames = {};
for (const view of VIEWS) {
  const keyPaths = await extractKeyframes(view);
  const seq = CLEAN_SEQUENCE[view];
  const viewFrames = [];
  for (let i = 0; i < seq.length; i++) {
    const outPath = file(`quadros/${view}-${String(i).padStart(2, '0')}.png`);
    await sharp(keyPaths[seq[i]]).png().toFile(outPath);
    viewFrames.push(outPath);
  }
  allFrames[view] = viewFrames;
  console.log(`${view}: ${seq.length} quadros originais limpos (${seq.join(',')})`);
}

const frameWidth = 584, frameHeight = 432, tileW = 292, tileH = 216;
const labels = ['Frente', 'Direita', 'Esquerda', 'Costas'];
const panel = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="584" height="432"><path fill="#252d28" d="M0 0h584v432H0z"/>${labels.map((label, i) => {
  const x = (i % 2) * 292, y = Math.floor(i / 2) * 216;
  return `<rect x="${x + 7}" y="${y + 7}" width="278" height="202" rx="7" fill="#3a453b"/><ellipse cx="${x + 146}" cy="${y + 185}" rx="51" ry="6" fill="#181f1a" opacity=".45"/><text x="${x + 20}" y="${y + 30}" font-family="sans-serif" font-size="14" fill="#e9e1c9">${label}</text>`;
}).join('')}</svg>`);

const gifFrames = await Promise.all(Array.from({ length: OUTPUT_POSES }, async (_, i) => {
  const layers = await Promise.all(VIEWS.map(async (view, j) => ({
    input: await sharp(allFrames[view][i]).resize(200, 200).png().toBuffer(),
    left: (j % 2) * tileW + 46,
    top: Math.floor(j / 2) * tileH + 10,
  })));
  return sharp(panel).composite(layers).ensureAlpha().raw().toBuffer();
}));

const delays = Array.from({ length: OUTPUT_POSES }, () => 250);
await sharp(Buffer.concat(gifFrames), {
  raw: { width: frameWidth, height: frameHeight * OUTPUT_POSES, channels: 4, pageHeight: frameHeight },
}).gif({ loop: 0, delay: delays, dither: 0.45 }).toFile(file('repouso-quatro-vistas.gif'));

await writeFile(file('manifest.json'), JSON.stringify({
  character: 'Fusível Eletricista',
  action: 'idle',
  fps: 4,
  durationSeconds: 2,
  keyframesPerView: SHEET_POSES,
  framesPerView: OUTPUT_POSES,
  totalFrames: OUTPUT_POSES * VIEWS.length,
  cleanSequence: CLEAN_SEQUENCE,
  views: VIEWS,
  frameSize: SIZE,
  groundY: GROUND_Y,
  generator: '.openai/build-fusivel-idle.mjs',
}, null, 2) + '\n');

console.log('Pronto! Quadros originais limpos e GIF 2.0s salvos.');
