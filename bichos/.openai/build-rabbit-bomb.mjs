// Bomba de Cocô do Farrapo, montada a partir dos desenhos PNG aprovados (png-v1).
// Não redesenha o personagem: só escolhe a pose aprovada de cada quadro e aplica
// compressão/esticada ancorada nos pés, tremor e a vermelhidão do rosto do jogo.
// Uso: node .openai/build-rabbit-bomb.mjs [down|right|left|up ...]
import sharp from 'file:///C:/Users/user/node_modules/sharp/lib/index.js';
import {mkdir,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {RABBIT_BOMB_FRAMES,RABBIT_BOMB_RELEASE_FRAME} from '../dist/rabbit-png-frames.js';
import {fileURLToPath} from 'node:url';

const SRC=new URL('../art/farrapo/png-v1/quadros/',import.meta.url);
const OUT=new URL('../art/farrapo/bomba-v1/',import.meta.url);
const SIZE=512,FOOT_X=256,GROUND=480,FPS=12,TOP_MARGIN=12;

// A tabela de quadros é a mesma que o jogo usa para escolher o quadro.
const BOMB_FRAMES=RABBIT_BOMB_FRAMES,BOMB_RELEASE_FRAME=RABBIT_BOMB_RELEASE_FRAME;

const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
// Frente e perfis: mesma conta do shader de rabbit-png.js (pele da metade de cima).
// Costas: a nuca é toda creme, que essa conta deixa de fora; ali a cabeça inteira
// avermelha até o pescoço (neckY), poupando só o contorno escuro.
// Cabeça de costas no quadro-fonte: metade de baixo aproximada por uma elipse
// (centro em HEAD_Y, raios HEAD_RX × HEAD_RY), acima do centro tudo conta (orelhas).
const HEAD_Y=246,HEAD_RX=158,HEAD_RY=112;
function applyFlush(data,amount,head=null){
  if(amount<=0)return;
  for(let y=0;y<SIZE;y++){
    const band=head===null?smooth(.28,.33,1-y/SIZE):1;
    if(!band)continue;
    for(let x=0;x<SIZE;x++){
      let inHead=band;
      if(head){
        const dy=Math.max(0,y-head.cy)/head.ry,dx=(x-head.cx)/head.rx;
        inHead=dy>0?1-smooth(.86,1.02,Math.hypot(dx,dy)):1;
      }
      if(!inHead)continue;
      const i=(y*SIZE+x)*4;if(!data[i+3])continue;
      const r=data[i]/255,g=data[i+1]/255,b=data[i+2]/255;
      const skin=head===null?smooth(.08,.25,r)*(1-smooth(.73,.88,g)):.72*smooth(.22,.42,(r+g+b)/3);
      const k=amount*inHead*skin;
      data[i]=Math.min(255,255*(r+(r*1.05-r)*k));data[i+1]=255*(g+(g*.48-g)*k);data[i+2]=255*(b+(b*.43-b)*k);
    }
  }
}

async function frame(view,spec,index){
  const src=fileURLToPath(new URL(`${view}-${String(spec.pose).padStart(2,'0')}.png`,SRC));
  // A esticada do disparo não pode cortar a ponta da orelha: limita sy para
  // deixar ao menos TOP_MARGIN px livres no alto do quadro de 512.
  const src0=await sharp(src).ensureAlpha().raw().toBuffer();
  let artTop=0;
  find:for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++)if(src0[(y*SIZE+x)*4+3]>8){artTop=y;break find;}
  const sy=Math.min(spec.sy,(GROUND-TOP_MARGIN-spec.lift)/(GROUND-artTop));
  const w=Math.round(SIZE*spec.sx),h=Math.round(SIZE*sy);
  let {data}=await sharp(src).resize(w,h,{fit:'fill',kernel:'lanczos3'}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  // Tremor determinístico, alternando lados.
  const shake=spec.shake?Math.round(spec.shake*(index%2?1:-1)):0;
  const left=Math.round(FOOT_X-FOOT_X*spec.sx)+shake;
  const top=Math.round(GROUND-GROUND*sy)-spec.lift;
  // Tela com folga de 256 px para a pose esticada não estourar o quadro; depois recorta 512.
  const pad=256;
  const padded=await sharp({create:{width:SIZE+pad*2,height:SIZE+pad*2,channels:4,background:{r:0,g:0,b:0,alpha:0}}})
    .composite([{input:data,raw:{width:w,height:h,channels:4},left:left+pad,top:top+pad}]).png().toBuffer();
  const placed=await sharp(padded).extract({left:pad,top:pad,width:SIZE,height:SIZE}).raw().toBuffer();
  const head=view==='up'?{cx:FOOT_X+shake,cy:GROUND-(GROUND-HEAD_Y)*sy-spec.lift,rx:HEAD_RX*spec.sx,ry:HEAD_RY*sy}:null;
  applyFlush(placed,spec.flush,head);
  return sharp(placed,{raw:{width:SIZE,height:SIZE,channels:4}}).png().toBuffer();
}

const views=process.argv.slice(2).length?process.argv.slice(2):['down'];
const built=['down','right','left','up'].filter(v=>views.includes(v)||existsSync(new URL(`prancha-${v}.png`,OUT)));
await mkdir(new URL('quadros/',OUT),{recursive:true});
for(const view of views){
  const pngs=[];
  for(let i=0;i<BOMB_FRAMES.length;i++){
    const png=await frame(view,BOMB_FRAMES[i],i);pngs.push(png);
    await writeFile(new URL(`quadros/${view}-${String(i).padStart(2,'0')}.png`,OUT),png);
  }
  // Prancha de prova 6 × 3 sobre fundo escuro, com o número do quadro.
  const cell=256,cols=6,rows=Math.ceil(pngs.length/cols);
  const tiles=await Promise.all(pngs.map(async(png,i)=>{
    const label=Buffer.from(`<svg width="${cell}" height="${cell}"><text x="10" y="24" fill="${i===BOMB_RELEASE_FRAME?'#ffd27a':'#e4dcc9'}" font-family="sans-serif" font-size="18">${i+1}${i===BOMB_RELEASE_FRAME?' · disparo':''}</text></svg>`);
    return sharp({create:{width:cell,height:cell,channels:4,background:'#3d4435'}}).composite([{input:await sharp(png).resize(cell,cell).png().toBuffer()},{input:label}]).png().toBuffer();
  }));
  await sharp({create:{width:cols*cell,height:rows*cell,channels:4,background:'#2a2f24'}})
    .composite(tiles.map((input,i)=>({input,left:i%cols*cell,top:Math.floor(i/cols)*cell}))).png()
    .toFile(fileURLToPath(new URL(`prancha-${view}.png`,OUT)));
  const delays=pngs.map((_,i)=>i===pngs.length-1?700:Math.round(1000/FPS));
  const gifFrames=await Promise.all(pngs.map(png=>sharp({create:{width:SIZE,height:SIZE,channels:4,background:'#3d4435'}}).composite([{input:png}]).png().toBuffer()));
  await sharp(gifFrames,{join:{animated:true}}).gif({delay:delays,loop:0}).toFile(fileURLToPath(new URL(`bomba-${view}.gif`,OUT)));
}
await writeFile(new URL('manifest.json',OUT),JSON.stringify({
  character:'Farrapo',action:'bomba',version:1,status:'quatro vistas aprovadas e ligadas ao jogo',
  views:built,framesPerView:BOMB_FRAMES.length,fps:FPS,duration:BOMB_FRAMES.length/FPS,frameSize:SIZE,groundY:GROUND,
  releaseFrame:BOMB_RELEASE_FRAME,release:BOMB_RELEASE_FRAME/FPS,
  source:'art/farrapo/png-v1/quadros (poses aprovadas 0, 12, 13, 14, 15)',frames:BOMB_FRAMES,
  generator:'.openai/build-rabbit-bomb.mjs',
},null,2));
console.log(fileURLToPath(OUT));
