import puppeteer from 'file:///C:/Users/user/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
import sharp from 'file:///C:/Users/user/node_modules/sharp/lib/index.js';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../art/gangue-do-barril-furado/', import.meta.url);
const report = new URL('gangue-sprites-review/', import.meta.url);
await mkdir(report, { recursive: true });
const manifests = await Promise.all(['pavio', 'brutus', 'gole-seco'].map(async key =>
  JSON.parse(await readFile(new URL(`${key}/png-v1/manifest.json`, root), 'utf8'))));
let frames = 0;
for (const [index, manifest] of manifests.entries()) {
  const key = ['pavio', 'brutus', 'gole-seco'][index];
  for (const action of Object.values(manifest.actions)) for (const frame of action.frames) {
    const image = new URL(`${key}/png-v1/${frame.file}`, root);
    const { data, info } = await sharp(fileURLToPath(image)).raw().toBuffer({ resolveWithObject: true });
    assert.equal(info.width, 512); assert.equal(info.height, 512); assert.equal(info.channels, 4);
    let opaque = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 128) opaque++;
    assert.ok(opaque > 2000, `${key}: quadro vazio ${frame.file}`);
    for (let x = 0; x < 512; x++) {
      assert.equal(data[x * 4 + 3], 0, `${key}: topo cortado ${frame.file}`);
      assert.equal(data[((511 * 512) + x) * 4 + 3], 0, `${key}: base cortada ${frame.file}`);
    }
    for (let y = 0; y < 512; y++) {
      assert.equal(data[(y * 512) * 4 + 3], 0, `${key}: lado esquerdo cortado ${frame.file}`);
      assert.equal(data[(y * 512 + 511) * 4 + 3], 0, `${key}: lado direito cortado ${frame.file}`);
    }
    frames++;
  }
}
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--allow-file-access-from-files'] });
try {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewport({ width: 1100, height: 900 });
  await page.goto(new URL('index.html', root).href, { waitUntil: 'networkidle0' });
  await page.select('#character', 'gole-seco');
  await page.select('#action', 'arremesso');
  await page.select('#view', 'up');
  await page.$eval('#frame', element => { element.value = '5'; element.dispatchEvent(new Event('input')); });
  assert.ok((await page.$eval('#sprite', image => image.src)).endsWith('/gole-seco/png-v1/quadros/arremesso/up-5.png'));
  assert.equal(await page.$eval('#sprite', image => image.naturalWidth), 512);
  await page.screenshot({ path: fileURLToPath(new URL('visualizador-gole-seco.png', report)), fullPage: true });
  await page.select('#character', 'pavio');
  await page.select('#action', 'rajada');
  await page.$eval('#frame', element => { element.value = '7'; element.dispatchEvent(new Event('input')); });
  assert.ok((await page.$eval('#sprite', image => image.src)).endsWith('/pavio/png-v1/quadros/rajada/right-disparo-3.png'));
  await page.select('#character', 'brutus');
  await page.select('#action', 'tacada');
  await page.select('#view', 'left');
  await page.$eval('#frame', element => { element.value = '3'; element.dispatchEvent(new Event('input')); });
  assert.ok((await page.$eval('#sprite', image => image.src)).endsWith('/brutus/png-v1/quadros/tacada/left-3.png'));
  assert.equal(await page.$eval('#sprite', image => image.naturalWidth), 512);
  await page.screenshot({ path: fileURLToPath(new URL('visualizador-brutus.png', report)), fullPage: true });
  assert.deepEqual(errors, []);
  await writeFile(new URL('report.json', report), JSON.stringify({ passed: true, frames, characters: 3, checks: ['all frames load', 'transparent PNGs', 'Gole Seco new throw', 'Pavio burst', 'Brutus 6-frame tacada', 'viewer controls'] }, null, 2));
  console.log(`Gangue: ${frames} PNGs e visualizador verificados.`);
} finally { await browser.close(); }
