import sharp from 'file:///C:/Users/user/node_modules/sharp/lib/index.js';

const file=process.argv[2];
if(!file)throw new Error('Passe o PNG do beco.');
const {data,info}=await sharp(file).raw().toBuffer({resolveWithObject:true});
const {width,height,channels}=info;
const points=[];
for(let y=Math.round(height*.34);y<Math.round(height*.78);y+=2){
  for(let x=Math.round(width*.21);x<Math.round(width*.79);x+=2){
    const i=(y*width+x)*channels;
    const v=(data[i]+data[i+1]+data[i+2])/3;
    if(v<82)points.push([x,y]);
  }
}
for(const sign of [-1,1]){
  const candidates=[];
  for(let slope=.37;slope<=.59;slope+=.005){
    const bins=new Map();
    for(const [x,y] of points){
      const b=Math.round((y-sign*slope*x)/5)*5;
      bins.set(b,(bins.get(b)??0)+1);
    }
    const peaks=[...bins].sort((a,b)=>b[1]-a[1]).filter(([b],_,all)=>true);
    const chosen=[];
    for(const [b,n] of peaks){
      if(chosen.every(([other])=>Math.abs(b-other)>32))chosen.push([b,n]);
      if(chosen.length===12)break;
    }
    candidates.push({slope:Math.round(sign*slope*1000)/1000,score:chosen.reduce((sum,[,n])=>sum+n,0),lines:chosen.sort((a,b)=>a[0]-b[0])});
  }
  candidates.sort((a,b)=>b.score-a.score);
  console.log(JSON.stringify({sign,top:candidates.slice(0,3)}));
}
