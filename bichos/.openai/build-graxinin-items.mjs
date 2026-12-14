import sharp from 'file:///C:/Users/user/node_modules/sharp/lib/index.js';
import {fileURLToPath} from 'node:url';

const root=new URL('../art/cenario/interativos-v2/',import.meta.url);
const source=fileURLToPath(new URL('objetos.png',root));
const meta=await sharp(source).metadata();
for(const [kind,left,right] of [['can',0,Math.floor(meta.width/2)],['bottle',Math.floor(meta.width/2),meta.width]]){
  const region=await sharp(source).extract({left,top:0,width:right-left,height:meta.height}).png().toBuffer();
  const buffer=await sharp(region).trim({threshold:2}).png().toBuffer();
  await sharp(buffer).resize({width:256,height:256,fit:'contain',background:'#00000000'}).png().toFile(fileURLToPath(new URL(`${kind}.png`,root)));
}
