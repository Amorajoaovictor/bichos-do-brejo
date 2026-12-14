import sharp from 'file:///C:/Users/user/node_modules/sharp/lib/index.js';
import { access, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const BICHOS_DIR = path.resolve(SCRIPT_DIR, '..');

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const tok = argv[i];
    if (!tok.startsWith('--')) continue;
    const key = tok.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) {
      args[key] = true;
    } else {
      args[key] = next;
      i++;
    }
  }
  return args;
}

const cli = parseArgs(process.argv.slice(2));
if (!cli.dir) {
  console.error(
    'Uso: node .openai/build-fusivel-sheet.mjs --dir art/fusivel/curto-v1 [--action curto] [--title "Curto-Circuito"] [--view down] [--cols 4] [--rows 3] [--fps 12] [--target-h 410] [--keep-enclosed-white]'
  );
  process.exit(1);
}

const ART_DIR = path.resolve(BICHOS_DIR, cli.dir);
const ACTION = String(cli.action || path.basename(ART_DIR));
const TITLE = String(cli.title || ACTION);
const ALL_VIEWS = cli.view ? [String(cli.view)] : ['down', 'right', 'left', 'up'];
const COLS = Number(cli.cols || 4);
const ROWS = Number(cli.rows || 3);
const TOTAL = COLS * ROWS;
const FPS = Number(cli.fps || 12);
const SIZE = Number(cli.size || 512);
const GROUND_Y = Number(cli.groundY || 480);
const TARGET_H = Number(cli['target-h'] || 410);
const KEEP_ENCLOSED_WHITE = Boolean(cli['keep-enclosed-white']);
const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };

const file = (rel) => path.join(ART_DIR, rel);
await mkdir(file('quadros'), { recursive: true });

function isBgColor(r, g, b, minVal, maxChroma) {
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  return minC >= minVal && maxC - minC <= maxChroma;
}

function hasTransparentBackground(data, w, h) {
  const sampleCoords = [
    [0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1],
    [Math.floor(w / 2), 0], [Math.floor(w / 2), h - 1],
    [0, Math.floor(h / 2)], [w - 1, Math.floor(h / 2)],
  ];
  let transparentSamples = 0;
  for (const [x, y] of sampleCoords) {
    if (data[(y * w + x) * 4 + 3] < 24) transparentSamples++;
  }
  return transparentSamples >= 6;
}

function removeWhiteBg(data, w, h, keepEnclosedWhite) {
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const enqueue = (x, y) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const idx = y * w + x;
    if (visited[idx]) return;
    const p = idx * 4;
    if (isBgColor(data[p], data[p + 1], data[p + 2], 198, 40)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    enqueue(x, 0);
    enqueue(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    enqueue(0, y);
    enqueue(w - 1, y);
  }

  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % w;
    const cy = (cur / w) | 0;
    data[cur * 4 + 3] = 0;
    enqueue(cx - 1, cy);
    enqueue(cx + 1, cy);
    enqueue(cx, cy - 1);
    enqueue(cx, cy + 1);
  }

  if (!keepEnclosedWhite) {
    for (let i = 0; i < w * h; i++) {
      if (visited[i]) continue;
      const p = i * 4;
      if (isBgColor(data[p], data[p + 1], data[p + 2], 224, 22)) {
        visited[i] = 1;
        data[p + 3] = 0;
      }
    }
  }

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
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const lum = (r + g + b) / 3;
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    if (chroma <= 52 && lum > 35) {
      const t = Math.max(0, Math.min(1, (228 - lum) / 193));
      const smoothAlpha = Math.round(t * t * 255);
      data[p] = 22;
      data[p + 1] = 18;
      data[p + 2] = 16;
      data[p + 3] = smoothAlpha;
    }
  }
}

function findWavyHorizontalSeam(data, w, h, targetY) {
  const halfBand = Math.max(24, Math.round(h * 0.06));
  const yMin = Math.max(4, targetY - halfBand);
  const yMax = Math.min(h - 5, targetY + halfBand);
  const bandH = yMax - yMin + 1;
  const dp = new Float64Array(w * bandH);
  const prev = new Int8Array(w * bandH);

  for (let by = 0; by < bandH; by++) {
    const y = yMin + by;
    const solid = data[(y * w) * 4 + 3] > 24 ? 1000 : 0;
    dp[by] = solid + Math.abs(y - targetY) * 0.01;
  }

  for (let x = 1; x < w; x++) {
    for (let by = 0; by < bandH; by++) {
      const y = yMin + by;
      const solid = data[(y * w + x) * 4 + 3] > 24 ? 1000 : 0;
      let bestCost = Infinity;
      let bestStep = 0;
      for (let step = -2; step <= 2; step++) {
        const pby = by + step;
        if (pby < 0 || pby >= bandH) continue;
        const cost = dp[(x - 1) * bandH + pby] + Math.abs(step) * 0.5;
        if (cost < bestCost) {
          bestCost = cost;
          bestStep = step;
        }
      }
      dp[x * bandH + by] = bestCost + solid + Math.abs(y - targetY) * 0.01;
      prev[x * bandH + by] = bestStep;
    }
  }

  let bestBy = 0;
  let bestEnd = Infinity;
  for (let by = 0; by < bandH; by++) {
    const c = dp[(w - 1) * bandH + by];
    if (c < bestEnd) {
      bestEnd = c;
      bestBy = by;
    }
  }

  const seam = new Int32Array(w);
  let cur = bestBy;
  for (let x = w - 1; x >= 0; x--) {
    seam[x] = yMin + cur;
    cur += prev[x * bandH + cur];
  }
  return seam;
}

function findWavyVerticalSeam(data, w, topSeam, bottomSeam, targetX, h) {
  const halfBand = Math.max(36, Math.round(w * 0.09));
  const xMin = Math.max(4, targetX - halfBand);
  const xMax = Math.min(w - 5, targetX + halfBand);
  const bandW = xMax - xMin + 1;
  const dp = new Float64Array(h * bandW);
  const prev = new Int8Array(h * bandW);

  const yStart = Math.max(0, Math.min(...topSeam));
  const yEnd = Math.min(h - 1, Math.max(...bottomSeam));

  for (let bx = 0; bx < bandW; bx++) {
    const x = xMin + bx;
    const solid = data[(yStart * w + x) * 4 + 3] > 24 ? 1000 : 0;
    dp[yStart * bandW + bx] = solid + Math.abs(x - targetX) * 0.01;
  }

  for (let y = yStart + 1; y <= yEnd; y++) {
    for (let bx = 0; bx < bandW; bx++) {
      const x = xMin + bx;
      const inRow = y >= topSeam[x] && y <= bottomSeam[x];
      const solid = inRow && data[(y * w + x) * 4 + 3] > 24 ? 1000 : 0;
      let bestCost = Infinity;
      let bestStep = 0;
      for (let step = -3; step <= 3; step++) {
        const pbx = bx + step;
        if (pbx < 0 || pbx >= bandW) continue;
        const cost = dp[(y - 1) * bandW + pbx] + Math.abs(step) * 0.35;
        if (cost < bestCost) {
          bestCost = cost;
          bestStep = step;
        }
      }
      dp[y * bandW + bx] = bestCost + solid + Math.abs(x - targetX) * 0.01;
      prev[y * bandW + bx] = bestStep;
    }
  }

  let bestBx = 0;
  let bestEnd = Infinity;
  for (let bx = 0; bx < bandW; bx++) {
    const c = dp[yEnd * bandW + bx];
    if (c < bestEnd) {
      bestEnd = c;
      bestBx = bx;
    }
  }

  const seam = new Int32Array(h).fill(targetX);
  let cur = bestBx;
  for (let y = yEnd; y >= yStart; y--) {
    seam[y] = xMin + cur;
    cur += prev[y * bandW + cur];
  }
  return seam;
}

function splitByWavySeams(data, w, h) {
  const rowSeams = [new Int32Array(w).fill(0)];
  for (let r = 1; r < ROWS; r++) {
    rowSeams.push(findWavyHorizontalSeam(data, w, h, Math.round((r * h) / ROWS)));
  }
  rowSeams.push(new Int32Array(w).fill(h));

  const colSeams = [];
  for (let r = 0; r < ROWS; r++) {
    const topSeam = rowSeams[r];
    const bottomSeam = rowSeams[r + 1];
    const seams = [new Int32Array(h).fill(0)];
    for (let c = 1; c < COLS; c++) {
      seams.push(findWavyVerticalSeam(data, w, topSeam, bottomSeam, Math.round((c * w) / COLS), h));
    }
    seams.push(new Int32Array(h).fill(w));
    colSeams.push(seams);
  }
  return { rowSeams, colSeams };
}

function findConnectedComponents(data, w, h, cellGrid = null) {
  const labels = new Int32Array(w * h);
  const comps = [];
  const stack = [];

  for (let i = 0; i < w * h; i++) {
    if (labels[i] || data[i * 4 + 3] <= 24) continue;
    const id = comps.length + 1;
    const cellId = cellGrid ? cellGrid[i] : -1;
    labels[i] = id;
    stack.push(i);
    let area = 0;
    let sumX = 0;
    let sumY = 0;
    let minX = w;
    let minY = h;
    let maxX = 0;
    let maxY = 0;
    const samples = [];

    while (stack.length) {
      const cur = stack.pop();
      const x = cur % w;
      const y = (cur / w) | 0;
      if (area === 0 || area % 12 === 0) samples.push([x, y]);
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
        if (n >= 0 && !labels[n] && data[n * 4 + 3] > 24 && (!cellGrid || cellGrid[n] === cellId)) {
          labels[n] = id;
          stack.push(n);
        }
      }
    }
    comps.push({
      id,
      cellId,
      area,
      cx: sumX / area,
      cy: sumY / area,
      minX,
      minY,
      maxX,
      maxY,
      samples,
    });
  }
  return { labels, comps };
}

function buildCellGrid(w, h, rowSeams, colSeams) {
  const cellGrid = new Int16Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = ROWS - 1;
      for (let rr = 0; rr < ROWS - 1; rr++) {
        if (y < rowSeams[rr + 1][x]) {
          r = rr;
          break;
        }
      }
      let c = COLS - 1;
      for (let cc = 0; cc < COLS - 1; cc++) {
        if (x < colSeams[r][cc + 1][y]) {
          c = cc;
          break;
        }
      }
      cellGrid[y * w + x] = r * COLS + c;
    }
  }
  return cellGrid;
}

function extractFrames(data, w, h) {
  let { labels, comps } = findConnectedComponents(data, w, h);
  let big = comps.filter((c) => c.area >= 4000);
  let usedCellGrid = false;

  if (big.length !== TOTAL) {
    const { rowSeams, colSeams } = splitByWavySeams(data, w, h);
    const cellGrid = buildCellGrid(w, h, rowSeams, colSeams);
    ({ labels, comps } = findConnectedComponents(data, w, h, cellGrid));
    usedCellGrid = true;
  }

  let ordered;
  if (usedCellGrid) {
    ordered = Array.from({ length: TOTAL }, (_, idx) => {
      const inCell = comps.filter((c) => c.cellId === idx && c.area >= 4000).sort((a, b) => b.area - a.area);
      if (!inCell.length) {
        throw new Error(`Quadro ${idx + 1} sem silhueta principal suficiente.`);
      }
      return inCell[0];
    });
  } else {
    const main = [...big].sort((a, b) => b.area - a.area).slice(0, TOTAL);
    if (main.length !== TOTAL) {
      throw new Error(`Esperado ${TOTAL} silhuetas principais, encontrado ${main.length}.`);
    }
    main.sort((a, b) => a.cy - b.cy);
    ordered = [];
    for (let r = 0; r < ROWS; r++) {
      const rowSlice = main.slice(r * COLS, (r + 1) * COLS).sort((a, b) => a.cx - b.cx);
      ordered.push(...rowSlice);
    }
  }

  const ownerOfComp = new Int32Array(comps.length + 1).fill(-1);
  const frames = ordered.map((m, idx) => {
    ownerOfComp[m.id] = idx;
    return {
      idx,
      minX: m.minX,
      minY: m.minY,
      maxX: m.maxX,
      maxY: m.maxY,
      mainArea: m.area,
      mainMinX: m.minX,
      mainMinY: m.minY,
      mainMaxX: m.maxX,
      mainMaxY: m.maxY,
      samples: m.samples,
    };
  });

  const maxAttachDistSq = Math.round(Math.max(w, h) * 0.1) ** 2;
  for (const c of comps) {
    if (ownerOfComp[c.id] !== -1 || c.area < 16) continue;
    const candidates = usedCellGrid && c.cellId >= 0 ? [frames[c.cellId]] : frames;
    let bestIdx = -1;
    let bestDistSq = Infinity;
    for (const f of candidates) {
      for (const [sx, sy] of f.samples) {
        for (const [cx, cy] of c.samples) {
          const dx = cx - sx;
          const dy = cy - sy;
          const d = dx * dx + dy * dy;
          if (d < bestDistSq) {
            bestDistSq = d;
            bestIdx = f.idx;
          }
        }
      }
    }
    if (bestIdx >= 0 && bestDistSq <= maxAttachDistSq) {
      const f = frames[bestIdx];
      if (c.area < 400 && (c.minY > f.mainMaxY + 4 || c.maxY < f.mainMinY - 24)) continue;
      ownerOfComp[c.id] = bestIdx;
      f.minX = Math.min(f.minX, c.minX);
      f.minY = Math.min(f.minY, c.minY);
      f.maxX = Math.max(f.maxX, c.maxX);
      f.maxY = Math.max(f.maxY, c.maxY);
    }
  }

  return { labels, ownerOfComp, frames };
}

async function findSheetPaths(view) {
  const paths = [];
  const tryNames = [`${view}-prancha`, `${view}-prancha-1`];
  for (const base of tryNames) {
    for (const ext of ['png', 'jpg', 'jpeg', 'webp']) {
      const p = file(`${base}.${ext}`);
      try {
        await access(p);
        paths.push(p);
        break;
      } catch {}
    }
    if (paths.length) break;
  }
  if (!paths.length) return paths;
  for (let idx = 2; idx <= 8; idx++) {
    let found = null;
    for (const ext of ['png', 'jpg', 'jpeg', 'webp']) {
      const p = file(`${view}-prancha-${idx}.${ext}`);
      try {
        await access(p);
        found = p;
        break;
      } catch {}
    }
    if (!found) break;
    paths.push(found);
  }
  return paths;
}

async function processView(view) {
  const sheetPaths = await findSheetPaths(view);
  if (!sheetPaths.length) return null;

  const sheetResults = [];
  for (const sheetPath of sheetPaths) {
    const { data, info } = await sharp(sheetPath)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    if (!hasTransparentBackground(data, info.width, info.height)) {
      removeWhiteBg(data, info.width, info.height, KEEP_ENCLOSED_WHITE);
    }

    const { labels, ownerOfComp, frames } = extractFrames(data, info.width, info.height);

    for (const f of frames) {
      const h = f.mainMaxY - f.mainMinY + 1;
      const torsoTop = f.mainMinY + Math.round(h * 0.35);
      const torsoBottom = f.mainMinY + Math.round(h * 0.72);
      let torsoSum = 0;
      let torsoCount = 0;
      for (let y = torsoTop; y <= torsoBottom; y++) {
        for (let x = f.mainMinX; x <= f.mainMaxX; x++) {
          const pIdx = y * info.width + x;
          if (ownerOfComp[labels[pIdx]] === f.idx && data[pIdx * 4 + 3] > 24) {
            torsoSum += x;
            torsoCount++;
          }
        }
      }
      const bodyCx = torsoCount ? torsoSum / torsoCount : (f.mainMinX + f.mainMaxX) / 2;
      const footBandTop = Math.max(f.mainMinY, f.mainMaxY - Math.round(h * 0.08));
      const footHalfSpan = Math.round(h * 0.34);
      let footSum = 0;
      let footCount = 0;
      for (let y = footBandTop; y <= f.mainMaxY; y++) {
        for (let x = Math.max(f.mainMinX, Math.round(bodyCx - footHalfSpan)); x <= Math.min(f.mainMaxX, Math.round(bodyCx + footHalfSpan)); x++) {
          const pIdx = y * info.width + x;
          if (ownerOfComp[labels[pIdx]] === f.idx && data[pIdx * 4 + 3] > 24) {
            footSum += x;
            footCount++;
          }
        }
      }
      f.footX = footCount ? footSum / footCount : bodyCx;
      f.width = f.maxX - f.minX + 1;
      f.height = f.maxY - f.minY + 1;
      f.mainHeight = f.mainMaxY - f.mainMinY + 1;
      f.data = data;
      f.info = info;
      f.labels = labels;
      f.ownerOfComp = ownerOfComp;
    }
    sheetResults.push(...frames);
  }

  const frames = sheetResults;
  const sortedHeights = frames.map((f) => f.mainHeight).sort((a, b) => a - b);
  const mid = Math.floor(sortedHeights.length / 2);
  const medianH = sortedHeights.length % 2
    ? sortedHeights[mid]
    : (sortedHeights[mid - 1] + sortedHeights[mid]) / 2;
  const maxW = Math.max(...frames.map((f) => f.width));
  const maxH = Math.max(...frames.map((f) => f.height));
  const scale = Math.min(TARGET_H / medianH, (SIZE - 16) / maxW, (SIZE - 16) / maxH);
  const centerFootX = SIZE / 2;

  const framePaths = [];
  for (let globalIdx = 0; globalIdx < frames.length; globalIdx++) {
    const f = frames[globalIdx];
    const { data, info, labels, ownerOfComp } = f;
    const pad = 4;
    const left = Math.max(0, f.minX - pad);
    const top = Math.max(0, f.minY - pad);
    const right = Math.min(info.width, f.maxX + 1 + pad);
    const bottom = Math.min(info.height, f.maxY + 1 + pad);
    const w = right - left;
    const h = bottom - top;

    const cropBuf = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const srcIdx = (top + y) * info.width + (left + x);
        if (ownerOfComp[labels[srcIdx]] === f.idx) {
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

    let x = Math.round(centerFootX - (f.footX - left) * scale);
    let y = Math.round(GROUND_Y - (f.mainMaxY + 1 - top) * scale);
    x = Math.max(0, Math.min(SIZE - rw, x));
    y = Math.max(0, Math.min(SIZE - rh, y));

    const outPath = file(`quadros/${view}-${String(globalIdx).padStart(2, '0')}.png`);
    await sharp({ create: { width: SIZE, height: SIZE, channels: 4, background: TRANSPARENT } })
      .composite([{ input: resized, left: x, top: y }])
      .png()
      .toFile(outPath);
    framePaths.push(outPath);
  }

  console.log(`${view}: ${framePaths.length} quadros ${SIZE}x${SIZE} limpos gerados (scale=${scale.toFixed(3)}).`);
  return framePaths;
}

const processed = {};
for (const view of ALL_VIEWS) {
  const res = await processView(view);
  if (res) processed[view] = res;
}

const activeViews = Object.keys(processed);
if (!activeViews.length) {
  throw new Error(`Nenhuma prancha encontrada em ${ART_DIR}`);
}

for (const view of activeViews) {
  const frameCount = processed[view].length;
  const gifSize = 360;
  const panelBg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${gifSize}" height="${gifSize}">` +
      `<rect width="${gifSize}" height="${gifSize}" fill="#252d28"/>` +
      `<rect x="14" y="14" width="${gifSize - 28}" height="${gifSize - 28}" rx="12" fill="#3a453b"/>` +
      `<ellipse cx="${gifSize / 2}" cy="316" rx="78" ry="11" fill="#181f1a" opacity="0.45"/>` +
      `<text x="24" y="38" font-family="sans-serif" font-size="14" fill="#e9e1c9">Fusível · ${TITLE} — ${view} (${FPS} FPS)</text>` +
      `</svg>`
  );
  const gifFrames = await Promise.all(
    processed[view].map(async (p) => {
      const sprite = await sharp(p).resize(300, 300).png().toBuffer();
      return sharp(panelBg).composite([{ input: sprite, left: 30, top: 36 }]).ensureAlpha().raw().toBuffer();
    })
  );
  const delays = Array.from({ length: frameCount }, () => Math.round(1000 / FPS));
  await sharp(Buffer.concat(gifFrames), {
    raw: { width: gifSize, height: gifSize * frameCount, channels: 4, pageHeight: gifSize },
  })
    .gif({ loop: 0, delay: delays, dither: 0.45 })
    .toFile(file(`${view}-${FPS}fps.gif`));
}

if (activeViews.length > 1) {
  const frameCount = processed[activeViews[0]].length;
  const tileW = 292;
  const tileH = 216;
  const frameWidth = tileW * 2;
  const frameHeight = tileH * 2;
  const labelMap = { down: 'Frente', right: 'Direita', left: 'Esquerda', up: 'Costas' };
  const panel = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${frameWidth}" height="${frameHeight}"><path fill="#252d28" d="M0 0h${frameWidth}v${frameHeight}H0z"/>${activeViews
      .map((v, i) => {
        const x = (i % 2) * tileW;
        const y = Math.floor(i / 2) * tileH;
        return `<rect x="${x + 7}" y="${y + 7}" width="278" height="202" rx="7" fill="#3a453b"/><ellipse cx="${x + 146}" cy="${y + 185}" rx="51" ry="6" fill="#181f1a" opacity=".45"/><text x="${x + 20}" y="${y + 30}" font-family="sans-serif" font-size="14" fill="#e9e1c9">${labelMap[v] || v}</text>`;
      })
      .join('')}</svg>`
  );

  const gifFrames = await Promise.all(
    Array.from({ length: frameCount }, async (_, i) => {
      const layers = await Promise.all(
        activeViews.map(async (v, j) => ({
          input: await sharp(processed[v][i]).resize(200, 200).png().toBuffer(),
          left: (j % 2) * tileW + 46,
          top: Math.floor(j / 2) * tileH + 10,
        }))
      );
      return sharp(panel).composite(layers).ensureAlpha().raw().toBuffer();
    })
  );
  const delays = Array.from({ length: frameCount }, () => Math.round(1000 / FPS));
  await sharp(Buffer.concat(gifFrames), {
    raw: { width: frameWidth, height: frameHeight * frameCount, channels: 4, pageHeight: frameHeight },
  })
    .gif({ loop: 0, delay: delays, dither: 0.45 })
    .toFile(file(`${ACTION}-quatro-vistas-${FPS}fps.gif`));
}

const framesPerView = processed[activeViews[0]].length;
await writeFile(
  file('manifest.json'),
  JSON.stringify(
    {
      character: 'Fusível Eletricista (Novo Design)',
      action: ACTION,
      title: TITLE,
      fps: FPS,
      durationSeconds: framesPerView / FPS,
      framesPerView,
      totalFrames: activeViews.reduce((sum, v) => sum + processed[v].length, 0),
      views: activeViews,
      frameSize: SIZE,
      groundY: GROUND_Y,
      generator: '.openai/build-fusivel-sheet.mjs',
    },
    null,
    2
  ) + '\n'
);
