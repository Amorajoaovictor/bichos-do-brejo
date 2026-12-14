import sharp from 'file:///C:/Users/user/node_modules/sharp/lib/index.js';
const {data,info}=await sharp(process.argv[2]).raw().toBuffer({resolveWithObject:true});
const pixel=(x,y)=>{const i=(y*info.width+x)*info.channels;return [data[i],data[i+1],data[i+2]]};
for(const y of [300,350,400,450,500,550,600]){
  console.log(y,[400,500,600,700,800,900,1000,1100,1200].map(x=>`${x}:${pixel(x,y).join(',')}`).join(' '));
}
for(let y=300;y<=680;y+=20){
  let line='';
  for(let x=320;x<=1320;x+=20){
    const [r,g,b]=pixel(x,y),light=(r+g+b)/3;
    line+=light>78?'░':light>66?'▒':light>54?'▓':'█';
  }
  console.log(`${y} ${line}`);
}
for(const y of [380,420,450,480,520,560,600]){
  const runs=[];let kind=null,start=300;
  for(let x=300;x<=1351;x++){
    const [r,g,b]=pixel(x,y),next=(r+g+b)/3>73?'light':'dark';
    if(next!==kind){if(kind&&x-start>=20)runs.push(`${kind[0]}:${start}-${x-1}`);kind=next;start=x;}
  }
  console.log('runs',y,runs.join(' '));
}
