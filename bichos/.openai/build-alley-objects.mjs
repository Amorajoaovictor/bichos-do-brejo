import sharp from 'file:///C:/Users/user/node_modules/sharp/lib/index.js';
import {fileURLToPath} from 'node:url';
import {mkdir} from 'node:fs/promises';

const art=new URL('../art/cenario/beco-noir-v7/',import.meta.url);
const review=new URL('../.openai/object-art-review/',import.meta.url);
const objects=new URL('objetos/',art);
await mkdir(objects,{recursive:true});
await mkdir(review,{recursive:true});
const source=fileURLToPath(new URL('referencia-do-usuario.png',art));
const scene=fileURLToPath(new URL('beco.png',art));

// Every object is extracted from the user's reference, not redrawn. The paths
// follow the outside ink outlines; separate placement can later drive collision.
const definitions=[
  {
    name:'caixote',region:{left:143,top:263,width:88,height:92},
    path:'M43 19 L51 20 L66 27 L75 33 L76 38 L76 55 L75 75 L69 81 L42 89 L13 79 L12 38 L16 31 L28 24 Z',
    display:{width:106,left:562,top:392},
  },
  {
    name:'papelao',region:{left:410,top:176,width:109,height:92},
    path:'M54 15 L80 26 L88 34 L93 42 L84 47 L82 68 L75 71 L52 75 L50 75 L21 67 L20 50 L10 43 L17 31 L26 25 Z',
    display:{width:123,left:783,top:479},
  },
  {
    name:'saco-de-lixo',region:{left:428,top:20,width:82,height:95},
    path:'M36 16 L42 17 L46 23 L53 24 L63 30 L70 38 L74 51 L71 58 L63 65 L48 67 L30 67 L23 62 L23 53 L28 42 L28 29 Z',
    display:{width:82,left:1054,top:558},
  },
];

const overlays=[];
for(const item of definitions){
  const {region,path}=item;
  const crop=await sharp(source).extract(region).ensureAlpha().png().toBuffer();
  if(item.name==='papelao'){
    const guide=Buffer.from(`<svg width="${region.width}" height="${region.height}"><path d="${path}" fill="none" stroke="#ff3426" stroke-width="1.5"/><path d="${Array.from({length:11},(_,i)=>`M${i*10} 0v${region.height}`).join(' ')} ${Array.from({length:10},(_,i)=>`M0 ${i*10}h${region.width}`).join(' ')}" fill="none" stroke="#f9ea17" stroke-opacity=".55" stroke-width=".35"/></svg>`);
    const annotated=await sharp(crop).composite([{input:guide,left:0,top:0}]).png().toBuffer();
    await sharp(annotated).resize(region.width*6,region.height*6,{kernel:'nearest'}).png().toFile(fileURLToPath(new URL('papelao-guia.png',review)));
  }
  const mask=Buffer.from(`<svg width="${region.width}" height="${region.height}" viewBox="0 0 ${region.width} ${region.height}"><path fill="white" d="${path}"/></svg>`);
  const sprite=await sharp(crop).composite([{input:mask,blend:'dest-in'}]).trim().png().toBuffer();
  await sharp(sprite).toFile(fileURLToPath(new URL(`${item.name}.png`,objects)));
  const {width,height}=await sharp(sprite).metadata();
  const displayHeight=Math.round(height*item.display.width/width);
  overlays.push({input:await sharp(sprite).resize(item.display.width,displayHeight,{kernel:'lanczos3'}).png().toBuffer(),left:item.display.left,top:item.display.top});
  const checker=Buffer.from('<svg width="300" height="300"><defs><pattern id="p" width="32" height="32" patternUnits="userSpaceOnUse"><path fill="#eee" d="M0 0h32v32H0z"/><path fill="#bbb" d="M0 0h16v16H0zm16 16h16v16H16z"/></pattern></defs><path fill="url(#p)" d="M0 0h300v300H0z"/></svg>');
  const proof=await sharp(sprite).resize({width:Math.min(210,width*3),kernel:'nearest'}).png().toBuffer();
  const p=await sharp(proof).metadata();
  await sharp(checker).composite([{input:proof,left:Math.round((300-p.width)/2),top:Math.round((300-p.height)/2)}]).png().toFile(fileURLToPath(new URL(`${item.name}-alfa.png`,review)));
}
await sharp(scene).composite(overlays).png().toFile(fileURLToPath(new URL('objetos-no-beco.png',review)));
