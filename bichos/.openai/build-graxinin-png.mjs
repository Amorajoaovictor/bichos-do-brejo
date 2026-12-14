import sharp from 'file:///C:/Users/user/node_modules/sharp/lib/index.js';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const root=new URL('../art/graxinin/png-v1/',import.meta.url);
const views=['down','right','left','up'];
const records=[];
await mkdir(new URL('quadros/',root),{recursive:true});

async function figures(file,columns,rows){
  const {data,info}=await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const output=[];
  for(let i=0;i<columns*rows;i++){
    const col=i%columns,row=Math.floor(i/columns);
    const left=Math.round(col*info.width/columns),right=Math.round((col+1)*info.width/columns);
    const top=Math.round(row*info.height/rows),bottom=Math.round((row+1)*info.height/rows);
    let minX=right,minY=bottom,maxX=left,maxY=top;
    for(let y=top;y<bottom;y++)for(let x=left;x<right;x++)if(data[(y*info.width+x)*4+3]>8){
      minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
    }
    if(maxX<minX)throw new Error(`Célula vazia: ${file} ${i}`);
    const cut=await sharp(file).extract({left:minX,top:minY,width:maxX-minX+1,height:maxY-minY+1}).png().toBuffer();
    output.push({cut,width:maxX-minX+1,height:maxY-minY+1});
  }
  return output;
}

for(const view of views){
  const main=await figures(fileURLToPath(new URL(`prancha-${view}.png`,root)),4,2);
  const extra=await figures(fileURLToPath(new URL(`complemento-${view}.png`,root)),4,1);
  const mainScale=Math.min(425/Math.max(...main.slice(0,4).map(f=>f.height)),480/Math.max(...main.map(f=>f.width)));
  const extraScale=Math.min(425/Math.max(...[extra[0],extra[2]].map(f=>f.height)),480/Math.max(...extra.map(f=>f.width)));
  for(const [i,figure] of [...main,...extra].entries()){
    const scale=i<8?mainScale:extraScale;
    const width=Math.min(480,Math.round(figure.width*scale)),height=Math.min(465,Math.round(figure.height*scale));
    const left=Math.round((512-width)/2),top=480-height;
    const sprite=await sharp(figure.cut).resize(width,height).png().toBuffer();
    await sharp({create:{width:512,height:512,channels:4,background:'#00000000'}})
      .composite([{input:sprite,left,top}]).png().toFile(fileURLToPath(new URL(`quadros/${view}-${String(i).padStart(2,'0')}.png`,root)));
    records.push({view,index:i,width,height,left,top});
  }
}
await writeFile(new URL('cortes.json',root),JSON.stringify(records,null,2));
await writeFile(new URL('manifest.json',root),JSON.stringify({character:'Graxinin',format:'PNG transparente',views,posesPerView:12,frames:48,frameSize:512,groundY:480,sourceSheets:views.flatMap(view=>[`prancha-${view}.png`,`complemento-${view}.png`]),poses:['idle-can','blink-can','walk-a','walk-b','throw-windup-can','throw-release-empty','hit','death','idle-empty','pickup','idle-rock','throw-windup-bottle'],generator:'.openai/build-graxinin-png.mjs'},null,2));
console.log(`Exportados ${records.length} quadros de Graxinin.`);
