import sharp from 'file:///C:/Users/user/node_modules/sharp/lib/index.js';
import {fileURLToPath} from 'node:url';
import {mkdir} from 'node:fs/promises';

const root=new URL('../art/cenario/beco-noir-v7/',import.meta.url);
const out=new URL('../.openai/object-art-review/',import.meta.url);
await mkdir(out,{recursive:true});
const source=fileURLToPath(new URL('referencia-do-usuario.png',root));
const areas={
  centerCrate:{left:566,top:205,width:89,height:98},
  leftCrate:{left:143,top:263,width:88,height:92},
  cardboard:{left:410,top:176,width:109,height:92},
  garbage:{left:84,top:240,width:88,height:94},
  backGarbage:{left:428,top:20,width:82,height:95},
};
for(const [name,region] of Object.entries(areas)){
  await sharp(source).extract(region).resize(region.width*4,region.height*4,{kernel:'nearest'}).png().toFile(fileURLToPath(new URL(name+'.png',out)));
}
