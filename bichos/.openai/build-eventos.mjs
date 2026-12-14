// Rasteriza as cenas dos eventos do mapa: art/eventos/fontes/<id>.svg -> art/eventos/<id>.png (800x450).
// Uso: node .openai/build-eventos.mjs [id ...]
import sharp from 'file:///C:/Users/user/node_modules/sharp/lib/index.js';
import { readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../art/eventos/', import.meta.url));
const ids = process.argv.slice(2).length
  ? process.argv.slice(2)
  : (await readdir(`${dir}fontes`)).filter((f) => f.endsWith('.svg')).map((f) => f.slice(0, -4));

for (const id of ids) {
  await sharp(`${dir}fontes/${id}.svg`, { density: 144 })
    .resize(800, 450)
    .png()
    .toFile(`${dir}${id}.png`);
  console.log(`art/eventos/${id}.png`);
}
