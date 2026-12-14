import sharp from 'file:///C:/Users/user/node_modules/sharp/lib/index.js';
import {fileURLToPath} from 'node:url';
const file=fileURLToPath(new URL('../art/cenario/beco-noir-v7/beco-malha-regular.png',import.meta.url));
const {data,info}=await sharp(file).raw().toBuffer({resolveWithObject:true});
const {width,height,channels}=info;
const gray=new Uint8Array(width*height);
for(let i=0;i<gray.length;i++)gray[i]=Math.round(data[i*channels]*.23+data[i*channels+1]*.57+data[i*channels+2]*.2);
const contrast=(x,y,m)=>{
  const offset=7,norm=Math.hypot(1,m),nx=-m/norm,ny=1/norm;
  const line=gray[Math.round(y)*width+Math.round(x)];
  const a=gray[Math.round(y+offset*ny)*width+Math.round(x+offset*nx)];
  const b=gray[Math.round(y-offset*ny)*width+Math.round(x-offset*nx)];
  return Math.max(0,(a+b)/2-line);
};
for(const sign of [-1,1]){
  const candidates=[];
  for(let abs=.42;abs<=.68;abs+=.01){
    const m=sign*abs;
    for(let b=-520;b<=940;b+=3){
      let total=0,n=0;
      for(let x=350;x<=1280;x+=5){const y=m*x+b;if(y<265||y>690)continue;total+=contrast(x,y,m);n++;}
      if(n>100)candidates.push({m:+m.toFixed(2),b,score:+(total/n).toFixed(2)});
    }
  }
  candidates.sort((a,b)=>b.score-a.score);
  const selected=[];
  for(const item of candidates){if(selected.every(other=>Math.abs(item.b-other.b)>35||Math.abs(item.m-other.m)>.08))selected.push(item);if(selected.length===30)break;}
  console.log(sign,selected);
}
for(const m of [-.53,.53]){
  const lineScores=[];
  for(let b=m<0?350:-350;b<=(m<0?1250:400);b++){
    let total=0,n=0;
    for(let x=270;x<=1430;x+=3){const y=m*x+b;if(y<160||y>820)continue;total+=contrast(x,y,m);n++;}
    if(n>70)lineScores.push({b,score:total/n});
  }
  lineScores.sort((a,b)=>b.score-a.score);
  const peaks=[];
  for(const item of lineScores){if(peaks.every(other=>Math.abs(item.b-other.b)>21))peaks.push({b:item.b,score:+item.score.toFixed(1)});if(peaks.length===25)break;}
  console.log('fixed',m,peaks.sort((a,b)=>a.b-b.b));
}
