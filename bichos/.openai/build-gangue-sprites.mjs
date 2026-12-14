import sharp from 'file:///C:/Users/user/node_modules/sharp/lib/index.js';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../art/gangue-do-barril-furado/', import.meta.url);
const views = ['right', 'left', 'down', 'up'];
const size = 512;

function splitRow(data, width, top, bottom, columns, character, action, row) {
  const height = bottom - top, labels = new Int32Array(width * height), components = [];
  const alpha = index => data[((top + Math.floor(index / width)) * width + index % width) * 4 + 3];
  for (let index = 0; index < labels.length; index++) {
    if (labels[index] || alpha(index) <= 32) continue;
    const id = components.length + 1, stack = [index];
    labels[index] = id;
    const component = { id, area: 0, minX: width, maxX: 0 };
    while (stack.length) {
      const current = stack.pop(), x = current % width, y = Math.floor(current / width);
      component.area++; component.minX = Math.min(component.minX, x); component.maxX = Math.max(component.maxX, x);
      for (const next of [x > 0 ? current - 1 : -1, x < width - 1 ? current + 1 : -1,
        y > 0 ? current - width : -1, y < height - 1 ? current + width : -1]) {
        if (next >= 0 && !labels[next] && alpha(next) > 32) { labels[next] = id; stack.push(next); }
      }
    }
    components.push(component);
  }
  const main = [...components].sort((a, b) => b.area - a.area).slice(0, columns).sort((a, b) => a.minX - b.minX);
  if (main.length !== columns || main.some(component => component.area < 5000))
    throw new Error(`${character}/${action} linha ${row}: não encontrei ${columns} silhuetas completas`);
  const owners = new Int8Array(components.length + 1);
  main.forEach((component, col) => { owners[component.id] = col + 1; });
  for (const component of components) {
    if (owners[component.id]) continue;
    let col = Math.max(0, Math.min(columns - 1, Math.floor(((component.minX + component.maxX) / 2) * columns / width)));
    // The airborne jar in the supplied Gole Seco sheet crosses into the next grid cell.
    if (character === 'gole-seco' && action === 'arremesso' && row === 0 && component.area > 1000 && component.minX > 700 && component.maxX < 830) col = 2;
    owners[component.id] = col + 1;
  }
  const assigned = new Int8Array(labels.length);
  for (let i = 0; i < labels.length; i++) if (labels[i]) assigned[i] = owners[labels[i]];
  // Recover antialiased edge pixels while leaving isolated background specks transparent.
  for (let i = 0; i < labels.length; i++) {
    if (assigned[i] || !alpha(i)) continue;
    const x = i % width, y = Math.floor(i / width);
    outer: for (let radius = 1; radius <= 2; radius++) for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && nx < width && ny >= 0 && ny < height && labels[ny * width + nx]) {
        assigned[i] = owners[labels[ny * width + nx]]; break outer;
      }
    }
  }
  return assigned;
}

async function cutSheet(character, sheet, columns, rows, action, viewNames = views, scale = 1.4) {
  const folder = new URL(`${character}/png-v1/`, root);
  const input = new URL(`pranchas/${sheet}.png`, folder);
  const { data, info } = await sharp(fileURLToPath(input)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const sourceWidth = info.width, sourceHeight = info.height;
  const frames = [];
  for (let row = 0; row < rows; row++) {
    const rowTop = Math.round(row * sourceHeight / rows), rowBottom = Math.round((row + 1) * sourceHeight / rows);
    const assigned = splitRow(data, sourceWidth, rowTop, rowBottom, columns, character, action, row);
    for (let col = 0; col < columns; col++) {
      let minX = sourceWidth, minY = rowBottom, maxX = -1, maxY = -1;
      for (let y = rowTop; y < rowBottom; y++) for (let x = 0; x < sourceWidth; x++) {
        if (assigned[(y - rowTop) * sourceWidth + x] !== col + 1) continue;
        minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
      if (maxX < minX) throw new Error(`${character}/${action} linha ${row}, coluna ${col}: quadro vazio`);
      const cropWidth = maxX - minX + 1, cropHeight = maxY - minY + 1;
      const pixels = Buffer.alloc(cropWidth * cropHeight * 4);
      for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
        if (assigned[(y - rowTop) * sourceWidth + x] !== col + 1) continue;
        data.copy(pixels, ((y - minY) * cropWidth + x - minX) * 4, (y * sourceWidth + x) * 4, (y * sourceWidth + x + 1) * 4);
      }
      const width = Math.round(cropWidth * scale), height = Math.round(cropHeight * scale);
      const sprite = await sharp(pixels, { raw: { width: cropWidth, height: cropHeight, channels: 4 } }).resize(width, height).png().toBuffer();
      const left = Math.round(size / 2 + (minX - (col + 0.5) * sourceWidth / columns) * scale);
      const top = Math.round(430 + (minY - (rowBottom - 10)) * scale);
      if (left < 0 || top < 0 || left + width > size || top + height > size)
        throw new Error(`${character}/${action} linha ${row}, coluna ${col}: sprite ultrapassa ${size} × ${size}`);
      const view = viewNames[row];
      const filename = `quadros/${action}/${view}-${col}.png`;
      const canvas = await sharp({ create: { width: size, height: size, channels: 4, background: '#00000000' } })
        .composite([{ input: sprite, left, top }])
        .png().toBuffer();
      await writeFile(new URL(filename, folder), canvas);
      frames.push({ view, frame: col, file: filename, width, height, left, top });
    }
  }
  return { sheet: `pranchas/${sheet}.png`, columns, rows, frames };
}

async function build(character, name, specs, sequences, notes) {
  const folder = new URL(`${character}/png-v1/`, root);
  const actions = {};
  for (const spec of specs) {
    await mkdir(new URL(`quadros/${spec.action}/`, folder), { recursive: true });
    actions[spec.action] = await cutSheet(character, spec.sheet, spec.columns, spec.rows, spec.action, spec.views, spec.scale);
  }
  const manifest = { character: name, format: 'PNG transparente, 512 × 512', integrated: false, views, actions, sequences, notes };
  await writeFile(new URL('manifest.json', folder), JSON.stringify(manifest, null, 2));
  return manifest;
}

const pavio = await build('pavio', 'Pavio', [
  ...['repouso', 'caminhada', 'manuseio', 'reacao', 'derrota', 'desarme'].map(action => ({ action, sheet: action, columns: 8, rows: 4 })),
  { action: 'rajada', sheet: 'rajada', columns: 4, rows: 3, views: ['right-preparo', 'right-disparo', 'right-recuperacao'], scale: 0.85 },
], {
  repouso: [0, 1, 2, 3, 4, 5, 6, 7],
  caminhada: [0, 1, 2, 3, 4, 5, 6, 7],
  manuseio: [0, 1, 2, 3, 4, 5, 6, 7],
  reacao: [0, 1, 2, 3, 4, 5, 6, 7],
  derrota: [0, 1, 2, 3, 4, 5, 6, 7],
  desarme: [0, 1, 2, 3, 4, 5, 6, 7],
  rajada: Array.from({ length: 12 }, (_, i) => i),
}, ['Rajada enviada somente na vista direita; as outras direções do ataque ainda precisam de arte.', 'As pranchas são estudos visuais; dano, alcance e telegráfico ainda não foram implementados.']);

const basicSpecs = [{ action: 'acoes', sheet: 'acoes', columns: 8, rows: 4 }];
const brutusSequences = { repouso: [0, 1], caminhada: [2, 3], tacada: [0, 1, 2, 3, 4, 5], dano: [6], derrota: [7] };
const brutus = await build('brutus', 'Brutus', [...basicSpecs, { action: 'tacada', sheet: 'tacada', columns: 6, rows: 4, scale: 1.3 }], brutusSequences,
  ['Tacada em arco: seis quadros por vista, atinge as três casas à frente e empurra até bater na parede, obstáculo, bicho ou final do tileset (+1 de dano na batida).']);
const goleSequences = { repouso: [0, 1], caminhada: [2, 3], arremesso: [0, 1, 2, 3, 4, 5], dano: [6], derrota: [7] };
const gole = await build('gole-seco', 'Gole Seco', [...basicSpecs, { action: 'arremesso', sheet: 'arremesso', columns: 6, rows: 4, scale: 1.3 }], goleSequences,
  ['A prancha adicional enviada pelo usuário define seis quadros de arremesso em cada vista.']);

const preview = {
  pavio: { name: pavio.character, base: 'pavio/png-v1/', actions: Object.fromEntries(Object.entries(pavio.actions).map(([key, value]) => [key, { count: value.columns * value.rows, columns: value.columns, rows: value.rows, views: key === 'rajada' ? ['right-preparo', 'right-disparo', 'right-recuperacao'] : views }])) },
  brutus: { name: brutus.character, base: 'brutus/png-v1/', actions: Object.fromEntries(Object.entries(brutusSequences).map(([key, sequence]) => [key, { frames: sequence, source: key === 'tacada' ? 'tacada' : 'acoes', views }])) },
  'gole-seco': { name: gole.character, base: 'gole-seco/png-v1/', actions: Object.fromEntries(Object.entries(goleSequences).map(([key, sequence]) => [key, { frames: sequence, source: key === 'arremesso' ? 'arremesso' : 'acoes', views }])) },
};
await writeFile(new URL('preview-data.js', root), `window.GANGUE_PREVIEW = ${JSON.stringify(preview)};\n`);

const portraits = [
  ['pavio', 'repouso/right-0.png'],
  ['brutus', 'acoes/right-0.png'],
  ['gole-seco', 'acoes/right-0.png'],
];
const composed = await Promise.all(portraits.map(async ([character, frame], i) => ({
  input: await readFile(new URL(`${character}/png-v1/quadros/${frame}`, root)), left: i * size, top: 0,
})));
await sharp({ create: { width: size * 3, height: size, channels: 4, background: '#00000000' } })
  .composite(composed).png().toFile(fileURLToPath(new URL('tres-ratos.png', root)));

async function gif(name, frames, delay, fourViews) {
  const width = fourViews ? size * 2 : size, height = fourViews ? size * 2 : size;
  const pages = [];
  for (const frame of frames) {
    const images = fourViews
      ? await Promise.all(views.map(async (view, i) => ({ input: await readFile(new URL(frame(view), root)), left: i % 2 * size, top: Math.floor(i / 2) * size })))
      : [{ input: await readFile(new URL(frame('right'), root)), left: 0, top: 0 }];
    pages.push(await sharp({ create: { width, height, channels: 4, background: '#293429' } }).composite(images).raw().toBuffer());
  }
  await sharp(Buffer.concat(pages), { raw: { width, height: height * pages.length, channels: 4, pageHeight: height } })
    .gif({ loop: 0, delay: Array(pages.length).fill(delay) }).toFile(fileURLToPath(new URL(name, root)));
}
await gif('pavio-rajada.gif', Array.from({ length: 12 }, (_, i) => view =>
  `pavio/png-v1/quadros/rajada/right-${['preparo', 'disparo', 'recuperacao'][Math.floor(i / 4)]}-${i % 4}.png`), 120, false);
await gif('brutus-tacada.gif', [0, 1, 2, 3, 4, 5].map(i => view =>
  `brutus/png-v1/quadros/tacada/${view}-${i}.png`), 170, true);
await gif('gole-seco-arremesso.gif', [0, 1, 2, 3, 4, 5].map(i => view =>
  `gole-seco/png-v1/quadros/arremesso/${view}-${i}.png`), 180, true);
console.log('Pavio: 204 quadros; Brutus: 56; Gole Seco: 56.');
