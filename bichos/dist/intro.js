// Abertura do jogo: cutscene em tempo real desenhada em Canvas 2D com os PNGs
// aprovados dos bichos. Os cenários são provisórios, desenhados em código,
// até existirem as pranchas ilustradas em /art/abertura/cenas-v1/.
import { INTRO_SCENES,INTRO_CAST,INTRO_DURATION,INTRO_TITLE,INTRO_SUBTITLE,sceneAt,captionAlpha,captionCue,typedCaption,irisOpen,actorState,humanX,shakeAt,introFrameURLs,introBackdropURL,introPanelURL,panelCamera,videoCamera,introVideoURL,introVideoTime,introVideoDrift,stompsBetween } from './intro-frames.js';
import { playStompSfx,playIntroMusicEvent,audioUnlocked,isSoundEnabled } from './sfx.js';
import { scoreBetween } from './intro-music.js';

const INK='#1c1d18';
const ORDER=['raccoon','rat','rabbit'];

function loadImages(urls){
  const images=new Map();
  return Promise.all(urls.map(url=>new Promise(resolve=>{
    const img=new Image();img.onload=()=>{images.set(url,img);resolve();};img.onerror=resolve;img.src=url;
  }))).then(()=>images);
}

// ——— cenários provisórios ———
function sky(ctx,w,h,top,bottom){const g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,top);g.addColorStop(1,bottom);ctx.fillStyle=g;ctx.fillRect(0,0,w,h);}
function ground(ctx,w,h,y,color){ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,h*y);for(let x=0;x<=w;x+=w/12)ctx.lineTo(x,h*y+Math.sin(x*.013)*h*.008);ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.fill();}
function house(ctx,x,y,s,lit,doorOpen=0){
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.lineWidth=6;ctx.strokeStyle=INK;ctx.lineJoin='round';
  ctx.fillStyle='#4f4a42';ctx.beginPath();ctx.rect(-160,-220,320,220);ctx.fill();ctx.stroke();
  ctx.fillStyle='#3a2f2c';ctx.beginPath();ctx.moveTo(-190,-210);ctx.lineTo(0,-330);ctx.lineTo(190,-210);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.fillStyle=lit?'#f2cf74':'#2a2c27';
  for(const wx of [-110,40]){ctx.beginPath();ctx.rect(wx,-180,70,60);ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(wx+35,-180);ctx.lineTo(wx+35,-120);ctx.stroke();}
  ctx.fillStyle='#2a2c27';ctx.beginPath();ctx.rect(-30,-110,60,110);ctx.fill();
  if(doorOpen>0){ctx.fillStyle='#f6dc8f';ctx.beginPath();ctx.rect(-30,-110,60*doorOpen,110);ctx.fill();}
  ctx.beginPath();ctx.rect(-30,-110,60,110);ctx.stroke();
  ctx.restore();
}
function moon(ctx,x,y,r){ctx.fillStyle='#e8dfc0';ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.fillStyle='rgba(232,223,192,.12)';ctx.beginPath();ctx.arc(x,y,r*2.2,0,Math.PI*2);ctx.fill();}
function fence(ctx,w,h,y){ctx.strokeStyle=INK;ctx.lineWidth=4;ctx.fillStyle='#5c5144';for(let x=-10;x<w;x+=w/18){ctx.beginPath();ctx.rect(x,h*y-h*.12,w/30,h*.12);ctx.fill();ctx.stroke();}ctx.beginPath();ctx.moveTo(0,h*y-h*.09);ctx.lineTo(w,h*y-h*.09);ctx.stroke();}
function bowl(ctx,x,y,s){ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.fillStyle='#8e3f36';ctx.strokeStyle=INK;ctx.lineWidth=5;ctx.beginPath();ctx.ellipse(0,0,46,16,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#2b241f';ctx.beginPath();ctx.ellipse(0,-4,34,9,0,0,Math.PI*2);ctx.fill();ctx.restore();}
function chain(ctx,x0,y0,x1,y1,s){ctx.strokeStyle='#8b8c80';ctx.lineWidth=3*s;const n=12;for(let i=0;i<n;i++){const t=i/n,x=x0+(x1-x0)*t,y=y0+(y1-y0)*t+Math.sin(t*Math.PI)*20*s;ctx.beginPath();ctx.ellipse(x,y,7*s,4*s,i%2?0:1.2,0,Math.PI*2);ctx.stroke();}}
// Humano: só pernas, botas e uma sombra comprida. Nunca rosto.
function humanLegs(ctx,x,h,size){
  ctx.save();ctx.translate(x,h*.9);ctx.scale(size,size);
  ctx.fillStyle='rgba(10,10,8,.35)';ctx.beginPath();ctx.ellipse(-120,6,260,26,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#181915';ctx.strokeStyle='#000';ctx.lineWidth=5;
  for(const dx of [-55,40]){ctx.beginPath();ctx.moveTo(dx-28,-900);ctx.lineTo(dx-22,-40);ctx.lineTo(dx+30,-40);ctx.lineTo(dx+34,-900);ctx.fill();ctx.stroke();
    ctx.fillStyle='#2c221b';ctx.beginPath();ctx.moveTo(dx-34,-50);ctx.lineTo(dx-70,0);ctx.lineTo(dx+40,0);ctx.lineTo(dx+36,-50);ctx.fill();ctx.stroke();ctx.fillStyle='#181915';}
  ctx.restore();
}
function road(ctx,w,h){ctx.fillStyle='#3b3a33';ctx.beginPath();ctx.moveTo(w*.58,h*.62);ctx.lineTo(w*.66,h*.62);ctx.lineTo(w*1.1,h);ctx.lineTo(-w*.1,h);ctx.closePath();ctx.fill();ctx.strokeStyle='#d8cf9f';ctx.lineWidth=4;ctx.setLineDash([24,30]);ctx.beginPath();ctx.moveTo(w*.62,h*.63);ctx.lineTo(w*.5,h);ctx.stroke();ctx.setLineDash([]);}
function reeds(ctx,w,h,y,color){ctx.strokeStyle=color;ctx.lineWidth=3;for(let i=0;i<40;i++){const x=(i*97.3)%w,len=h*(.04+((i*37)%10)/160);ctx.beginPath();ctx.moveTo(x,h*y);ctx.quadraticCurveTo(x+6,h*y-len*.6,x+(i%2?10:-8),h*y-len);ctx.stroke();}}

// Desenha a prancha ilustrada preenchendo a tela (corta as sobras, sem distorcer).
function drawCover(ctx,img,w,h){
  const k=Math.max(w/img.naturalWidth,h/img.naturalHeight),dw=img.naturalWidth*k,dh=img.naturalHeight*k;
  ctx.drawImage(img,(w-dw)/2,h-dh,dw,dh); // alinha pelo chão
}
function drawBackdrop(ctx,w,h,scene,local,illustration){
  if(illustration){drawCover(ctx,illustration,w,h);return;}
  const s=h/900;
  if(scene.backdrop==='casa'){
    sky(ctx,w,h,'#1d2433','#3a4150');moon(ctx,w*.82,h*.18,h*.06);
    ground(ctx,w,h,.7,'#2f3a2b');house(ctx,w*.66,h*.72,s*1.25,true);fence(ctx,w,h,.74);ground(ctx,w,h,.78,'#3a4532');
  }else if(scene.backdrop==='quintal'){
    sky(ctx,w,h,'#2b2621','#4a4036');ctx.fillStyle='#55483c';ctx.fillRect(0,h*.15,w,h*.6);
    ctx.strokeStyle='rgba(28,29,24,.35)';ctx.lineWidth=2;for(let y=h*.18;y<h*.75;y+=h*.06){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
    ground(ctx,w,h,.75,'#3d3a31');bowl(ctx,w*.52,h*.86,s*1.1);chain(ctx,w*.08,h*.55,w*.3,h*.8,s);
  }else if(scene.backdrop==='porta'){
    sky(ctx,w,h,'#10131b','#262b33');ground(ctx,w,h,.74,'#22271f');
    const open=scene.doorOpen&&local>=scene.doorOpen[0]&&local<scene.doorOpen[1]?1:0;
    house(ctx,w*.82,h*.8,s*1.6,true,open);
    if(open){ctx.fillStyle='rgba(246,220,143,.18)';ctx.beginPath();ctx.moveTo(w*.79,h*.8);ctx.lineTo(w*.85,h*.8);ctx.lineTo(w*.5,h);ctx.lineTo(w*.2,h);ctx.fill();}
  }else{
    sky(ctx,w,h,'#2a3140','#5a5f58');ground(ctx,w,h,.62,'#344030');house(ctx,w*.86,h*.63,s*.35,true);road(ctx,w,h);reeds(ctx,w,h,.66,'#4f6145');
  }
}
// ——— efeitos vivos (valem com cenário provisório ou ilustrado) ———
const rnd=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x);};
function drawStars(ctx,w,h,t){
  for(let i=0;i<70;i++){const a=.25+.75*Math.abs(Math.sin(t*(.6+rnd(i)*1.6)+i));
    ctx.fillStyle=`rgba(238,230,200,${a*.8})`;const r=(rnd(i+9)<.15?2.2:1.2)*h/900;
    ctx.beginPath();ctx.arc(rnd(i+1)*w,rnd(i+2)*h*.42,r,0,Math.PI*2);ctx.fill();}
}
function drawClouds(ctx,w,h,t,alpha){
  ctx.fillStyle=`rgba(150,160,180,${alpha})`;
  for(let i=0;i<4;i++){const y=h*(.08+i*.07),x=((rnd(i)*w+t*(8+i*5)*h/900)%(w*1.4))-w*.2;
    for(let k=0;k<4;k++){ctx.beginPath();ctx.ellipse(x+k*h*.05,y+Math.sin(k)*h*.01,h*.06,h*.018,0,0,Math.PI*2);ctx.fill();}}
}
function drawSmoke(ctx,x,y,h,t){
  for(let i=0;i<7;i++){const p=((t*.25+i/7)%1);
    ctx.fillStyle=`rgba(190,190,180,${.22*(1-p)})`;
    ctx.beginPath();ctx.arc(x+Math.sin(p*5+i)*h*.015+p*h*.04,y-p*h*.18,h*(.012+p*.03),0,Math.PI*2);ctx.fill();}
}
function drawWindowGlow(ctx,w,h,points,t){
  const pulse=.85+.15*Math.sin(t*2.3)*Math.sin(t*.7+1);
  for(const [x,y,r] of points){const g=ctx.createRadialGradient(w*x,h*y,0,w*x,h*y,h*r);
    g.addColorStop(0,`rgba(255,214,120,${.32*pulse})`);g.addColorStop(1,'rgba(255,214,120,0)');ctx.fillStyle=g;ctx.fillRect(w*x-h*r,h*y-h*r,h*r*2,h*r*2);}
}
function drawFireflies(ctx,w,h,t){
  for(let i=0;i<16;i++){const x=w*(rnd(i)*.9+.02)+Math.sin(t*.7+i)*h*.03,y=h*(.55+rnd(i+4)*.3)+Math.cos(t*.9+i*2)*h*.02;
    const a=Math.max(0,Math.sin(t*1.7+i*1.3));const g=ctx.createRadialGradient(x,y,0,x,y,h*.018);
    g.addColorStop(0,`rgba(214,240,140,${a})`);g.addColorStop(1,'rgba(214,240,140,0)');ctx.fillStyle=g;ctx.fillRect(x-h*.02,y-h*.02,h*.04,h*.04);}
}
function drawRain(ctx,w,h,t,groundY=.86){
  ctx.strokeStyle='rgba(190,205,220,.35)';ctx.lineWidth=1.5*h/900;ctx.beginPath();
  for(let i=0;i<160;i++){const x=((i*73.1+t*90)%(w+100))-50,y=((i*151.7+t*900*h/900)%(h+60))-30;ctx.moveTo(x,y);ctx.lineTo(x-6*h/900,y+18*h/900);}
  ctx.stroke();
  // respingos no chão
  ctx.strokeStyle='rgba(200,215,230,.4)';
  for(let i=0;i<22;i++){const p=(t*2.2+rnd(i))%1,x=rnd(i+30)*w,y=h*(groundY-.04+rnd(i+60)*.12),r=h*.012*p;
    ctx.globalAlpha=1-p;ctx.beginPath();ctx.ellipse(x,y,r*2,r*.6,0,0,Math.PI*2);ctx.stroke();}
  ctx.globalAlpha=1;
}
// Tracinhos de tremor e gota de suor sobre um bicho assustado.
function drawFear(ctx,x,y,size,t){
  ctx.strokeStyle=INK;ctx.lineWidth=size*.018;ctx.lineCap='round';
  const top=y-size*.88,j=Math.sin(t*60)*size*.008;
  for(const [dx,dy,a] of [[-.28,.05,-.5],[-.3,.18,-.2],[.28,.05,.5],[.3,.18,.2]]){
    const px=x+dx*size+j,py=top+dy*size;ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+Math.sin(a)*size*.07*Math.sign(dx),py-Math.cos(a)*size*.04);ctx.stroke();}
  ctx.fillStyle='#bfe3f2';ctx.beginPath();const sx=x+size*.2,sy=top+size*.12;
  ctx.moveTo(sx,sy-size*.05);ctx.quadraticCurveTo(sx+size*.035,sy,sx,sy+size*.02);ctx.quadraticCurveTo(sx-size*.035,sy,sx,sy-size*.05);ctx.fill();ctx.stroke();
}
function vignette(ctx,w,h){const g=ctx.createRadialGradient(w/2,h/2,h*.3,w/2,h/2,h*.95);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.6)');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);}
function iris(ctx,w,h,open,cx,cy){
  if(open>=1)return;
  const r=Math.hypot(w,h)*open;
  ctx.fillStyle='#0c0e0b';ctx.beginPath();ctx.rect(0,0,w,h);ctx.arc(cx,cy,Math.max(0,r),0,Math.PI*2,true);ctx.fill('evenodd');
  if(r>0){ctx.strokeStyle=INK;ctx.lineWidth=h*.012;ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.stroke();}
}
function letterbox(ctx,w,h,amount){const b=h*.075*amount;ctx.fillStyle='#0c0e0b';ctx.fillRect(0,0,w,b);ctx.fillRect(0,h-b,w,b);}
let grain;
function filmGrain(ctx,w,h,t){
  if(!grain){grain=document.createElement('canvas');grain.width=grain.height=160;const g=grain.getContext('2d'),d=g.createImageData(160,160);
    for(let i=0;i<d.data.length;i+=4){const v=Math.random()*255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=22;}g.putImageData(d,0,0);}
  ctx.save();ctx.globalCompositeOperation='overlay';const off=Math.floor(t*24)%4*37;
  ctx.fillStyle=ctx.createPattern(grain,'repeat');ctx.translate(-off,-off*.7);ctx.fillRect(off,off*.7,w,h);ctx.restore();
}
// Camadas vivas por cena (independem da prancha ilustrada).
function sceneLife(ctx,w,h,scene,local,t,illustrated){
  if(scene.backdrop==='casa'){
    if(!illustrated)drawStars(ctx,w,h*.9,t);
    drawClouds(ctx,w,h,t,.12);
    if(!illustrated){drawSmoke(ctx,w*.7,h*.33,h,t);drawWindowGlow(ctx,w,h,[[.6,.53,.12],[.72,.53,.12]],t);}
  }else if(scene.backdrop==='quintal'){
    // lâmpada pendurada balançando
    const sw=Math.sin(t*1.6)*.25+(local>2.4&&local<3?Math.sin(local*40)*.1:0);
    const lx=w*.55+Math.sin(sw)*h*.12,ly=h*.08+Math.cos(sw)*h*.12;
    ctx.strokeStyle=INK;ctx.lineWidth=h*.004;ctx.beginPath();ctx.moveTo(w*.55,0);ctx.lineTo(lx,ly);ctx.stroke();
    const g=ctx.createRadialGradient(lx,ly,0,lx,ly,h*.5);g.addColorStop(0,'rgba(255,220,140,.28)');g.addColorStop(1,'rgba(255,220,140,0)');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#f6dc8f';ctx.beginPath();ctx.arc(lx,ly+h*.01,h*.014,0,Math.PI*2);ctx.fill();ctx.stroke();
  }else if(scene.backdrop==='estrada'){
    drawFireflies(ctx,w,h,t);
  }
}
export function playIntro({container=document.body,onStart}={}){
  const root=document.createElement('section');root.className='intro';root.setAttribute('aria-label','Abertura');
  root.innerHTML=`<canvas class="intro-canvas" aria-hidden="true"></canvas>
    <p class="intro-caption" aria-hidden="true"></p><p class="sr-only intro-caption-sr" aria-live="polite"></p>
    <div class="intro-title" hidden><h1>${INTRO_TITLE}</h1><p>${INTRO_SUBTITLE}</p><button type="button" class="intro-start">Começar</button></div>
    <div class="intro-controls"><button type="button" class="intro-pause" title="Pausar [Espaço]" aria-label="Pausar abertura">Ⅱ</button>
      <select class="intro-speed" aria-label="Velocidade da abertura"><option value="0.5">0,5×</option><option value="1" selected>1×</option><option value="1.5">1,5×</option></select>
      <button type="button" class="intro-skip" title="Pular [Esc]">Pular ›</button></div>
    <div class="intro-loading">Abrindo a porteira…</div>
    <button type="button" class="intro-tap" hidden>▶ Assistir com som</button>`;
  container.append(root);
  const canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d');
  const caption=root.querySelector('.intro-caption'),captionSr=root.querySelector('.intro-caption-sr'),title=root.querySelector('.intro-title');
  const player={t:0,paused:false,speed:1,done:false,images:new Map(),videos:new Map()};
  // Vídeos sem som (navegador bloqueia autoplay com áudio); carregam em paralelo
  // e, enquanto não estiverem prontos, a cena mostra o quadro parado.
  for(const scene of INTRO_SCENES){
    const url=introVideoURL(scene.id);if(!url)continue;
    const video=document.createElement('video');
    Object.assign(video,{muted:true,playsInline:true,preload:'auto',src:url});
    player.videos.set(scene.id,video);
  }
  let raf=0,previous=0,resolveDone;
  const finished=new Promise(resolve=>{resolveDone=resolve;});

  function resize(){const dpr=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.round(root.clientWidth*dpr);canvas.height=Math.round(root.clientHeight*dpr);}
  addEventListener('resize',resize);resize();

  function draw(){
    const w=canvas.width,h=canvas.height,t=player.t;
    const at=sceneAt(Math.min(t,INTRO_DURATION-.8)); // título congela sobre a estrada
    const {scene,local}=at;
    const illustration=player.images.get(introBackdropURL(scene.backdrop));
    const panel=player.images.get(introPanelURL(scene.id));
    ctx.save();
    const shake=shakeAt(scene,local);
    if(shake)ctx.translate((rnd(Math.floor(t*60))-.5)*shake*h*.025,(rnd(Math.floor(t*60)+5)-.5)*shake*h*.025);
    let cx=.5;
    const video=player.videos.get(scene.id);
    if(video&&video.readyState>=2&&!video.error){
      // vídeo animado: cobre a tela com o enquadramento da cena (foco fixo ou passeio)
      const cam=videoCamera(scene.id,at.progress);
      const k=Math.max(w/video.videoWidth,h/video.videoHeight)*cam.zoom,dw=video.videoWidth*k,dh=video.videoHeight*k;
      ctx.drawImage(video,Math.min(0,Math.max(w-dw,w/2-dw*cam.focus)),(h-dh)/2,dw,dh);cx=cam.focus;
    }else if(panel){
      // quadro parado: câmera passeia pelo desenho (Ken Burns)
      const cam=panelCamera(scene.id,at.progress);
      const k=Math.max(w/panel.naturalWidth,h/panel.naturalHeight)*cam.zoom,dw=panel.naturalWidth*k,dh=panel.naturalHeight*k;
      const x=Math.min(0,Math.max(w-dw,w/2-dw*cam.focus));
      ctx.drawImage(panel,x,(h-dh)/2,dw,dh);cx=cam.focus;
    }else{
    // câmera: zoom lento + leve deriva lateral, estilo quadrinho animado
    const z=1.03+.05*at.progress,drift=(at.progress-.5)*w*.015;
    ctx.translate(w/2-drift,h/2);ctx.scale(z,z);ctx.translate(-w/2,-h/2);
    drawBackdrop(ctx,w,h,scene,local,illustration);
    sceneLife(ctx,w,h,scene,local,t,Boolean(illustration));
    const size=Math.min(h*.3,w*.2);cx=0;
    for(const id of ORDER){
      const a=actorState(scene,id,local);cx+=a.x/ORDER.length;
      const img=player.images.get(INTRO_CAST[id].url(a.view,a.frame));
      const px=w*a.x,py=h*a.y,ground=py+h*a.air*.12;
      // sombra encolhe quando o bicho está no ar
      ctx.fillStyle=`rgba(0,0,0,${.3-.18*a.air})`;ctx.beginPath();ctx.ellipse(px,ground,size*.2*(1-.4*a.air),size*.05*(1-.4*a.air),0,0,Math.PI*2);ctx.fill();
      if(!img)continue;
      ctx.save();ctx.translate(px,py);
      if(a.kind==='idle'){const b=Math.sin(local*2.6+id.length);ctx.scale(1-.012*b,1+.02*b);}
      else if(a.kind==='walk'){ctx.translate(0,-Math.abs(Math.sin(local*Math.PI/INTRO_CAST[id].duration.walk*2))*size*.03);ctx.rotate(Math.sin(local*8)*.03);}
      else if(a.air>0)ctx.rotate(-a.air*.9);
      if(a.scared)ctx.translate(Math.sin(local*70)*size*.012,0);
      ctx.drawImage(img,-size/2,-size*.92,size,size);
      ctx.restore();
      if(a.scared)drawFear(ctx,px,py,size,t);
    }
    const hx=humanX(scene,local);if(hx!==null)humanLegs(ctx,w*hx,h,h/900);
    }
    if(scene.rain)drawRain(ctx,w,h,t);
    ctx.restore();
    // relâmpago quando a porta bate
    if(scene.slam!==undefined&&local>=scene.slam&&local<scene.slam+.45){const p=(local-scene.slam)/.45;ctx.fillStyle=`rgba(235,240,255,${(1-p)*(p<.15||(p>.3&&p<.4)?.55:.15)})`;ctx.fillRect(0,0,w,h);}
    vignette(ctx,w,h);
    filmGrain(ctx,w,h,t);
    letterbox(ctx,w,h,title.hidden?1:.4);
    const lastHalf=at.index===INTRO_SCENES.length-1&&local>scene.duration/2;
    iris(ctx,w,h,lastHalf?1:irisOpen(scene,local),w*Math.min(.8,Math.max(.2,cx)),h*.72);
    const cue=title.hidden?captionCue(t):null;
    caption.textContent=cue?typedCaption(cue.text,cue.since):'';
    caption.style.opacity=String(cue?captionAlpha(t):0);
    const full=cue?.text??'';if(captionSr.textContent!==full)captionSr.textContent=full;
  }
  function showTitle(){
    if(title.hidden){title.hidden=false;caption.textContent='';caption.style.opacity='0';root.classList.add('at-title');title.querySelector('button').focus();}
  }
  // Mantém cada vídeo preso ao relógio da abertura: toca só na própria cena,
  // segue pausa e velocidade, e é reposicionado se escorregar.
  function syncVideos(){
    const at=sceneAt(Math.min(player.t,INTRO_DURATION-.8));
    for(const [id,video]of player.videos){
      const active=title.hidden&&!player.done&&at.scene?.id===id;
      const target=active?introVideoTime(at.local,video.duration):0;
      if(!active||player.paused){if(!video.paused)video.pause();}
      else{
        if(video.playbackRate!==player.speed)video.playbackRate=player.speed;
        if(video.paused&&video.currentTime<video.duration-.06)video.play().catch(()=>{});
      }
      if(video.readyState>=1&&introVideoDrift(video.currentTime,target))video.currentTime=target;
    }
  }
  function frame(now){
    raf=requestAnimationFrame(frame);
    const dt=Math.min((now-(previous||now))/1000,.05);previous=now;
    const before=player.t;
    if(!player.paused)player.t+=dt*player.speed;
    if(title.hidden&&stompsBetween(before,player.t).length)playStompSfx();
    for(const ev of scoreBetween(before,player.t))playIntroMusicEvent(ev);
    syncVideos();
    draw();
    if(player.t>=INTRO_DURATION)showTitle();
  }
  function skip(){player.t=INTRO_DURATION;showTitle();}
  function setPaused(paused){player.paused=paused;if(!paused)root.querySelector('.intro-tap').hidden=true;const b=root.querySelector('.intro-pause');b.textContent=paused?'▶':'Ⅱ';b.setAttribute('aria-label',paused?'Retomar abertura':'Pausar abertura');}
  function finish(){
    if(player.done)return;player.done=true;onStart?.();
    root.classList.add('leaving');removeEventListener('keydown',onKey,true);
    for(const video of player.videos.values())video.pause();
    setTimeout(()=>{cancelAnimationFrame(raf);removeEventListener('resize',resize);root.remove();resolveDone();},450);
  }
  function onKey(e){
    if(player.done)return;
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(title.hidden)skip();}
    else if(e.code==='Space'&&title.hidden){e.preventDefault();e.stopPropagation();setPaused(!player.paused);}
    else if(e.key==='Enter'&&!title.hidden){e.preventDefault();e.stopPropagation();finish();}
  }
  addEventListener('keydown',onKey,true);
  root.querySelector('.intro-skip').addEventListener('click',skip);
  root.querySelector('.intro-pause').addEventListener('click',()=>setPaused(!player.paused));
  root.querySelector('.intro-speed').addEventListener('change',e=>{player.speed=Number(e.target.value);});
  root.querySelector('.intro-start').addEventListener('click',finish);

  loadImages([...introFrameURLs(),...new Set(INTRO_SCENES.map(scene=>introBackdropURL(scene.backdrop))),...INTRO_SCENES.map(scene=>introPanelURL(scene.id))]).then(images=>{
    player.images=images;root.querySelector('.intro-loading').remove();
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)skip();
    // O navegador só libera som depois de um clique ou tecla: sem isso a trilha não toca.
    // Segura a abertura no começo até o jogador pedir para assistir.
    else if(isSoundEnabled()&&!audioUnlocked()){
      const tap=root.querySelector('.intro-tap');
      setPaused(true);tap.hidden=false;tap.focus();
      tap.addEventListener('click',()=>{audioUnlocked();setPaused(false);},{once:true});
    }
    raf=requestAnimationFrame(frame);
  });
  // Diagnóstico para verificação local.
  window.brejoIntro={player,skip,finish,setPaused,scenes:INTRO_SCENES};
  return finished;
}
