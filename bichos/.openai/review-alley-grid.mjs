import sharp from 'file:///C:/Users/user/node_modules/sharp/lib/index.js';
import { fileURLToPath } from 'node:url';
import {alleyCenter,alleyQuad} from '../dist/alley-grid.js';

const art=new URL('../art/cenario/beco-noir-v7/beco-malha-regular.png',import.meta.url);
const output=new URL('./alley-grid-review.png',import.meta.url);
const width=1678,height=937;
const lines=[];
for(let row=0;row<7;row++)for(let col=0;col<9;col++){
  if((col===0||col===8)&&(row===0||row===6))continue;
  const points=alleyQuad(col,row),center=alleyCenter(col,row);
  lines.push(`<polygon points="${points.map(p=>`${p.x},${p.y}`).join(' ')}" fill="none" stroke="#ffe200" stroke-width="2" opacity=".75"/><circle cx="${center.x}" cy="${center.y}" r="5" fill="#ff3220"/><text x="${center.x+7}" y="${center.y-5}" fill="white" stroke="#14202b" stroke-width="3" paint-order="stroke" font-size="14">${col},${row}</text>`);
}
const overlay=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${lines.join('')}</svg>`);
await sharp(fileURLToPath(art)).composite([{input:overlay}]).png().toFile(fileURLToPath(output));
console.log(fileURLToPath(output));
