import sharp from 'file:///C:/Users/user/node_modules/sharp/lib/index.js';
import { access, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const art = new URL('../art/fusivel/idle-v3/', import.meta.url);
const file = name => fileURLToPath(new URL(name, art));

const ALL_VIEWS = ['down', 'right', 'left', 'up'];
const COLS = 4;
const ROWS = 3;
const TOTAL = COLS * ROWS; // 12 frames = 1.0s at 12 FPS
const FPS = 12;
const SIZE = 512;
const GROUND_Y = 480;
const TARGET_H = 420;
const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };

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
    if (isBgColor(data[p], data[p + 1], data[p + 2], 195, 42)) {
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

  // Clear enclosed pure white pockets (between arms, wires, tail, legs) without touching pale-yellow eyes/teeth
  for (let i = 0; i < w * h; i++) {
    if (visited[i]) continue;
    const p = i * 4;
    if (isBgColor(data[p], data[p + 1], data[p + 2], 218, 24)) {
      visited[i] = 1;
      data[p + 3] = 0;
    }
  }

  // Smooth anti-aliased white-background un-matting (no white halo, no jagged edges)
  // Pass 1: compute distance-1 and distance-2 border pixels from transparent background
  const borderDist = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (data[idx * 4 + 3] === 0) continue;
      if (
        data[(idx - 1) * 4 + 3] === 0 ||
        data[(idx + 1) * 4 + 3] === 0 ||
        data[(idx - w) * 4 + 3] === 0 ||
        data[(idx + w) * 4 + 3] === 0
      ) {
        borderDist[idx] = 1;
      }
    }
  }
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (data[idx * 4 + 3] === 0 || borderDist[idx]) continue;
      if (
        borderDist[idx - 1] === 1 ||
        borderDist[idx + 1] === 1 ||
        borderDist[idx - w] === 1 ||
        borderDist[idx + w] === 1
      ) {
        borderDist[idx] = 2;
      }
    }
  }

  for (let idx = 0; idx < w * h; idx++) {
    const dist = borderDist[idx];
    if (!dist) continue;
    const p = idx * 4;
    const r = data[p], g = data[p + 1], b = data[p + 2];
    const lum = (r + g + b) / 3;
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    if (chroma <= 55 && lum > 30) {
      // Smooth alpha from white (235 -> 0) to dark outline (30 -> 255)
      const t = Math.max(0, Math.min(1, (225 - lum) / 195));
      const smoothAlpha = Math.round(t * t * 255);
      data[p] = 22;
      data[p + 1] = 18;
      data[p + 2] = 16;
      data[p + 3] = smoothAlpha;
    }
  }
}

function splitByMinSeam(data, w, h) {
  const findMinY = targetY => {
    let bestY = targetY, bestCount = Infinity;
    for (let y = Math.max(10, targetY - 36); y <= Math.min(h - 10, targetY + 36); y++) {
      let count = 0;
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] > 24) count++;
      }
      if (count < bestCount) { bestCount = count; bestY = y; }
    }
    return bestY;
  };
  const findMinX = (targetX, rTop, rBottom) => {
    let bestX = targetX, bestCount = Infinity;
    for (let x = Math.max(10, targetX - 36); x <= Math.min(w - 10, targetX + 36); x++) {
      let count = 0;
      for (let y = rTop; y < rBottom; y++) {
        if (data[(y * w + x) * 4 + 3] > 24) count++;
      }
      if (count < bestCount) { bestCount = count; bestX = x; }
    }
    return bestX;
  };

  const yCuts = [0];
  for (let r = 1; r < ROWS; r++) yCuts.push(findMinY(Math.round((r * h) / ROWS)));
  yCuts.push(h);

  const cells = [];
  for (let r = 0; r < ROWS; r++) {
    const rTop = yCuts[r], rBottom = yCuts[r + 1];
    const xCuts = [0];
    for (let c = 1; c < COLS; c++) xCuts.push(findMinX(Math.round((c * w) / COLS), rTop, rBottom));
    xCuts.push(w);
    for (let c = 0; c < COLS; c++) {
      cells.push({ left: xCuts[c], top: rTop, right: xCuts[c + 1], bottom: rBottom });
    }
  }
  return { yCuts, cells };
}

function extract12Components(data, w, h) {
  const { cells } = splitByMinSeam(data, w, h);
  for (const cell of cells) {
    if (cell.top > 0) {
      for (let x = cell.left; x < cell.right; x++) data[(cell.top * w + x) * 4 + 3] = 0;
    }
    if (cell.left > 0) {
      for (let y = cell.top; y < cell.bottom; y++) data[(y * w + cell.left) * 4 + 3] = 0;
    }
  }
  const labels = new Int32Array(w * h);
  const comps = [];
  const stack = [];

  for (let i = 0; i < w * h; i++) {
    if (labels[i] || data[i * 4 + 3] <= 24) continue;
    const id = comps.length + 1;
    labels[i] = id;
    stack.push(i);
    let area = 0, sumX = 0, sumY = 0;
    let minX = w, minY = h, maxX = 0, maxY = 0;

    while (stack.length) {
      const cur = stack.pop();
      const x = cur % w;
      const y = (cur / w) | 0;
      area++;
      sumX += x;
      sumY += y;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      const neighbors = [
        x > 0 ? cur - 1 : -1,
        x < w - 1 ? cur + 1 : -1,
        y > 0 ? cur - w : -1,
        y < h - 1 ? cur + w : -1,
      ];
      for (const n of neighbors) {
        if (n >= 0 && !labels[n] && data[n * 4 + 3] > 24) {
          labels[n] = id;
          stack.push(n);
        }
      }
    }
    comps.push({
      id, area,
      cx: sumX / area,
      cy: sumY / area,
      minX, minY, maxX, maxY,
    });
  }

  // Pick the 12 largest silhouettes as the 12 frames
  const main = [...comps].sort((a, b) => b.area - a.area).slice(0, TOTAL);
  if (main.length !== TOTAL || main.some(c => c.area < 4000)) {
    throw new Error(`Esperado ${TOTAL} silhuetas principais, encontrado ${main.length}`);
  }

  // Sort into 3 rows (by cy) x 4 columns (by cx)
  main.sort((a, b) => a.cy - b.cy);
  const ordered = [];
  for (let r = 0; r < ROWS; r++) {
    const rowSlice = main.slice(r * COLS, (r + 1) * COLS).sort((a, b) => a.cx - b.cx);
    ordered.push(...rowSlice);
  }

  // Map every component (including small detached whiskers/sparks) to nearest main frame
  const ownerOfComp = new Int32Array(comps.length + 1).fill(-1);
  ordered.forEach((m, idx) => { ownerOfComp[m.id] = idx; });
  for (const c of comps) {
    if (ownerOfComp[c.id] !== -1) continue;
    // Ignore tiny stray fragments far from body centers (e.g. clipped hair tips from adjacent row)
    if (c.area < 40) continue;
    let bestIdx = 0, bestDist = Infinity;
    for (let idx = 0; idx < ordered.length; idx++) {
      const m = ordered[idx];
      const dx = c.cx - m.cx;
      const dy = c.cy - m.cy;
      const d = dx * dx + dy * dy;
      if (d < bestDist) {
        bestDist = d;
        bestIdx = idx;
      }
    }
    const m = ordered[bestIdx];
    // Skip fragments that sit at the bottom/top seam (clipped hair tip or toe from adjacent row)
    if (c.area < 400 && (c.minY > m.maxY - 25 || c.maxY < m.minY + 15)) continue;
    // Skip detached motion-arc squiggles behind the hair/tail
    if (c.area < 260 && c.cy < m.cy - 20 && Math.abs(c.cx - m.cx) > 65) continue;
    ownerOfComp[c.id] = bestIdx;
    // Expand main bounds to include attached whisker/spark
    m.minX = Math.min(m.minX, c.minX);
    m.minY = Math.min(m.minY, c.minY);
    m.maxX = Math.max(m.maxX, c.maxX);
    m.maxY = Math.max(m.maxY, c.maxY);
  }

  return { labels, ownerOfComp, ordered };
}

async function processView(view) {
  const sheetPath = file(`${view}-prancha.jpg`);
  try {
    await access(sheetPath);
  } catch {
    return null;
  }

  const { data, info } = await sharp(sheetPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  removeWhiteBg(data, info.width, info.height);
  const { labels, ownerOfComp, ordered } = extract12Components(data, info.width, info.height);

  // Compute footX per frame
  for (let idx = 0; idx < TOTAL; idx++) {
    const m = ordered[idx];
    const h = m.maxY - m.minY + 1;
    const footBandTop = Math.max(m.minY, m.maxY - Math.round(h * 0.08));
    let footSum = 0, footCount = 0;
    for (let y = footBandTop; y <= m.maxY; y++) {
      for (let x = m.minX; x <= m.maxX; x++) {
        const pIdx = y * info.width + x;
        if (ownerOfComp[labels[pIdx]] === idx && data[pIdx * 4 + 3] > 24) {
          footSum += x;
          footCount++;
        }
      }
    }
    m.footX = footCount ? footSum / footCount : (m.minX + m.maxX) / 2;
    m.width = m.maxX - m.minX + 1;
    m.height = m.maxY - m.minY + 1;
  }

  const sortedHeights = ordered.map(m => m.height).sort((a, b) => a - b);
  const medianH = (sortedHeights[5] + sortedHeights[6]) / 2;
  const scale = TARGET_H / medianH;
  const centerFootX = 256;

  const framePaths = [];
  for (let idx = 0; idx < TOTAL; idx++) {
    const m = ordered[idx];
    const pad = 4;
    const left = Math.max(0, m.minX - pad);
    const top = Math.max(0, m.minY - pad);
    const right = Math.min(info.width, m.maxX + 1 + pad);
    const bottom = Math.min(info.height, m.maxY + 1 + pad);
    const w = right - left;
    const h = bottom - top;

    const cropBuf = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const srcIdx = (top + y) * info.width + (left + x);
        if (ownerOfComp[labels[srcIdx]] === idx) {
          const s = srcIdx * 4;
          const d = (y * w + x) * 4;
          cropBuf[d] = data[s];
          cropBuf[d + 1] = data[s + 1];
          cropBuf[d + 2] = data[s + 2];
          cropBuf[d + 3] = data[s + 3];
        }
      }
    }

    const rw = Math.max(1, Math.round(w * scale));
    const rh = Math.max(1, Math.round(h * scale));
    const resized = await sharp(cropBuf, { raw: { width: w, height: h, channels: 4 } })
      .resize(rw, rh, { kernel: 'lanczos3' })
      .png()
      .toBuffer();

    let x = Math.round(centerFootX - (m.footX - left) * scale);
    let y = Math.round(GROUND_Y - (m.maxY + 1 - top) * scale);
    x = Math.max(0, Math.min(SIZE - rw, x));
    y = Math.max(0, Math.min(SIZE - rh, y));

    const outPath = file(`quadros/${view}-${String(idx).padStart(2, '0')}.png`);
    await sharp({ create: { width: SIZE, height: SIZE, channels: 4, background: TRANSPARENT } })
      .composite([{ input: resized, left: x, top: y }])
      .png()
      .toFile(outPath);
    framePaths.push(outPath);
  }

  console.log(`${view}: ${framePaths.length} quadros 512x512 limpos gerados.`);
  return framePaths;
}

const processed = {};
for (const view of ALL_VIEWS) {
  const res = await processView(view);
  if (res) processed[view] = res;
}

const activeViews = Object.keys(processed);
if (activeViews.length === 1) {
  const view = activeViews[0];
  const gifSize = 360;
  const panelBg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${gifSize}" height="${gifSize}">` +
    `<rect width="${gifSize}" height="${gifSize}" fill="#252d28"/>` +
    `<rect x="14" y="14" width="${gifSize - 28}" height="${gifSize - 28}" rx="12" fill="#3a453b"/>` +
    `<ellipse cx="${gifSize / 2}" cy="316" rx="78" ry="11" fill="#181f1a" opacity="0.45"/>` +
    `<text x="26" y="40" font-family="sans-serif" font-size="16" fill="#e9e1c9">Fusível — ${view} (12 FPS)</text>` +
    `</svg>`
  );
  const gifFrames = await Promise.all(processed[view].map(async p => {
    const sprite = await sharp(p).resize(300, 300).png().toBuffer();
    return sharp(panelBg).composite([{ input: sprite, left: 30, top: 36 }]).ensureAlpha().raw().toBuffer();
  }));
  const delays = Array.from({ length: TOTAL }, () => Math.round(1000 / FPS));
  await sharp(Buffer.concat(gifFrames), {
    raw: { width: gifSize, height: gifSize * TOTAL, channels: 4, pageHeight: gifSize },
  }).gif({ loop: 0, delay: delays, dither: 0.45 }).toFile(file(`${view}-12fps.gif`));
} else if (activeViews.length > 1) {
  const tileW = 292, tileH = 216, frameWidth = tileW * 2, frameHeight = tileH * 2;
  const labelMap = { down: 'Frente', right: 'Direita', left: 'Esquerda', up: 'Costas' };
  const panel = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${frameWidth}" height="${frameHeight}"><path fill="#252d28" d="M0 0h${frameWidth}v${frameHeight}H0z"/>${activeViews.map((v, i) => {
    const x = (i % 2) * tileW, y = Math.floor(i / 2) * tileH;
    return `<rect x="${x + 7}" y="${y + 7}" width="278" height="202" rx="7" fill="#3a453b"/><ellipse cx="${x + 146}" cy="${y + 185}" rx="51" ry="6" fill="#181f1a" opacity=".45"/><text x="${x + 20}" y="${y + 30}" font-family="sans-serif" font-size="14" fill="#e9e1c9">${labelMap[v] || v}</text>`;
  }).join('')}</svg>`);

  const gifFrames = await Promise.all(Array.from({ length: TOTAL }, async (_, i) => {
    const layers = await Promise.all(activeViews.map(async (v, j) => ({
      input: await sharp(processed[v][i]).resize(200, 200).png().toBuffer(),
      left: (j % 2) * tileW + 46,
      top: Math.floor(j / 2) * tileH + 10,
    })));
    return sharp(panel).composite(layers).ensureAlpha().raw().toBuffer();
  }));
  const delays = Array.from({ length: TOTAL }, () => Math.round(1000 / FPS));
  await sharp(Buffer.concat(gifFrames), {
    raw: { width: frameWidth, height: frameHeight * TOTAL, channels: 4, pageHeight: frameHeight },
  }).gif({ loop: 0, delay: delays, dither: 0.45 }).toFile(file('repouso-quatro-vistas-12fps.gif'));
}

await writeFile(file('manifest.json'), JSON.stringify({
  character: 'Fusível Eletricista (Novo Design)',
  action: 'idle',
  fps: FPS,
  durationSeconds: TOTAL / FPS,
  framesPerView: TOTAL,
  totalFrames: TOTAL * activeViews.length,
  views: activeViews,
  frameSize: SIZE,
  groundY: GROUND_Y,
  generator: '.openai/build-fusivel-idle-v3.mjs',
}, null, 2) + '\n');
