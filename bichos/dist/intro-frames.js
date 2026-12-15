// Abertura: dados e tempos puros, compartilhados entre o jogo e a prévia em
// /art/abertura/index.html. Sem DOM nem Three.js, para os testes rodarem no Node.
import { rabbitFrame,rabbitFrameURL,RABBIT_PNG_TIMING } from './rabbit-png-frames.js';
import { fusivelFrame,fusivelFrameURL,FUSIVEL_DURATIONS } from './fusivel-png-frames.js';
import { graxininFrame,graxininFrameURL } from './graxinin-png-frames.js';

export const INTRO_TITLE='Bichos do Brejo';
export const INTRO_SUBTITLE='A volta pra casa';
// Pranchas ilustradas de cada cena. Se o PNG ainda não existir, o jogo usa o
// cenário provisório desenhado em código. Prompts em art/abertura/cenas-v1/prompts.md.
export const INTRO_BACKDROP_ROOT='/art/abertura/cenas-v1/';
export const introBackdropURL=backdrop=>`${INTRO_BACKDROP_ROOT}${backdrop}.png`;
// Quadros parados completos (cenário + bichos), gerados no Flow e aprovados pelo
// usuário. Quando existem, substituem cenário e sprites daquela cena; o jogo só
// anima câmera, chuva, tremor, íris e legendas por cima.
export const INTRO_PANEL_ROOT='/art/abertura/quadros-v1/';
export const introPanelURL=sceneId=>`${INTRO_PANEL_ROOT}${sceneId}.png`;
// Movimento de câmera do quadro: [zoom inicial, zoom final, foco x inicial, foco x final] (0–1).
export const INTRO_PANEL_CAMERA={casa:[1.02,1.1,.28,.3],'maus-tratos':[1.1,1.02,.6,.45],expulsao:[1.04,1.14,.65,.4],estrada:[1.12,1.02,.45,.55]};
export function panelCamera(sceneId,progress){
  const [z0,z1,x0,x1]=INTRO_PANEL_CAMERA[sceneId]??[1.02,1.08,.5,.5];
  const p=Math.max(0,Math.min(1,progress)),e=p*p*(3-2*p);
  return {zoom:z0+(z1-z0)*e,focus:x0+(x1-x0)*e};
}
// Vídeos animados no Flow a partir do quadro aprovado (aprovados pelo usuário).
// Têm prioridade sobre o quadro parado; se não carregarem, a cena usa o quadro.
// casa e estrada trazem o movimento de câmera no próprio vídeo (o jogo só escolhe o
// foco x em telas estreitas); maus-tratos e expulsão foram feitos com câmera parada,
// então recebem o mesmo passeio de câmera do quadro parado (`camera:true`).
export const INTRO_VIDEO_ROOT='/art/abertura/videos-v1/';
export const INTRO_VIDEOS={
  casa:{file:'casa.mp4',focus:.3},
  'maus-tratos':{file:'maus-tratos.mp4',camera:true},
  expulsao:{file:'expulsao.mp4',camera:true},
  estrada:{file:'estrada.mp4',focus:.45},
};
// Enquadramento do vídeo no tempo da cena: passeio do quadro ou foco fixo.
export function videoCamera(sceneId,progress){
  const video=INTRO_VIDEOS[sceneId];
  return video?.camera?panelCamera(sceneId,progress):{zoom:1,focus:video?.focus??.5};
}
export const introVideoURL=sceneId=>INTRO_VIDEOS[sceneId]?`${INTRO_VIDEO_ROOT}${INTRO_VIDEOS[sceneId].file}`:null;
// Tempo do vídeo para o tempo local da cena (para no último quadro se a cena durar mais).
export const introVideoTime=(local,duration)=>Math.max(0,Math.min(local,(Number.isFinite(duration)?duration:Infinity)-.05));
// O vídeo toca sozinho; só é reposicionado quando se afasta do relógio da abertura
// (pausa, troca de velocidade, pular, aba em segundo plano).
export const introVideoDrift=(current,target,tolerance=.25)=>Math.abs(current-target)>tolerance;

// Cada bicho: como achar o quadro de uma ação e quanto dura um ciclo.
export const INTRO_CAST={
  rabbit:{name:'Farrapo',url:rabbitFrameURL,frame:(kind,p)=>rabbitFrame(kind,p),
    duration:{idle:RABBIT_PNG_TIMING.idle,walk:RABBIT_PNG_TIMING.walk,hit:RABBIT_PNG_TIMING.hit}},
  rat:{name:'Fusível',url:fusivelFrameURL,frame:(kind,p)=>fusivelFrame(kind,p),
    duration:{idle:FUSIVEL_DURATIONS.idle,walk:FUSIVEL_DURATIONS.walk,hit:FUSIVEL_DURATIONS.hit}},
  raccoon:{name:'Graxinin',url:graxininFrameURL,frame:(kind,p)=>graxininFrame(kind,p,'can'),
    duration:{idle:2,walk:.6,hit:.52}},
};
export const INTRO_VIEWS=['right','left','down','up'];

// Posições em fração da tela (x: 0 esquerda → 1 direita; y: linha do chão).
// `track` é uma lista de chaves [tempo local em s, x, y, ação, vista].
export const INTRO_SCENES=[
  {id:'casa',duration:7,backdrop:'casa',
    captions:[[.8,3.6,'Eles tinham uma casa.'],[4,6.6,'Ou achavam que tinham.']],
    actors:{
      rabbit:[[0,.3,.82,'idle','down']],
      rat:[[0,.44,.85,'idle','down']],
      raccoon:[[0,.16,.86,'idle','down']],
    }},
  {id:'maus-tratos',duration:8,backdrop:'quintal',
    captions:[[.6,3.8,'Tigela vazia. Corrente curta.'],[4.2,7.6,'E gritos, todo santo dia.']],
    human:[[0,1.25],[2.2,.78],[8,.74]],
    // Quadros em que a bota bate no chão no vídeo maus-tratos.mp4 (medido no vídeo).
    stomps:[2.5,5.27],
    actors:{
      rabbit:[[0,.46,.84,'idle','right']],
      rat:[[0,.32,.87,'idle','right']],
      raccoon:[[0,.18,.83,'idle','right']],
    }},
  {id:'expulsao',duration:7,backdrop:'porta',rain:true,
    captions:[[2.6,6.6,'Até a noite em que foram jogados fora.']],
    doorOpen:[0,2.4],slam:2.6,
    actors:{
      rabbit:[[0,.78,.78,'hit','left'],[1.1,.5,.86,'hit','left'],[2.2,.48,.86,'idle','down']],
      rat:[[0,.8,.78,'hit','left'],[1.3,.35,.88,'hit','left'],[2.3,.34,.88,'idle','down']],
      raccoon:[[0,.79,.78,'hit','left'],[1.5,.2,.85,'hit','left'],[2.4,.19,.85,'idle','down']],
    }},
  {id:'estrada',duration:9,backdrop:'estrada',rain:true,
    captions:[[.8,4.2,'Sobreviveram ao brejo.'],[4.6,8.6,'Agora eles vão voltar pra casa.']],
    actors:{
      rabbit:[[0,.08,.84,'walk','right'],[9,.66,.84,'walk','right']],
      rat:[[0,-.06,.87,'walk','right'],[9,.52,.87,'walk','right']],
      raccoon:[[0,-.2,.85,'walk','right'],[9,.38,.85,'walk','right']],
    }},
];
export const INTRO_DURATION=INTRO_SCENES.reduce((sum,scene)=>sum+scene.duration,0);

// Em que cena está o tempo global t (s). Depois do fim, fica no título.
export function sceneAt(t){
  let start=0;
  for(const [index,scene] of INTRO_SCENES.entries()){
    if(t<start+scene.duration)return {index,scene,local:Math.max(0,t-start),progress:Math.max(0,t-start)/scene.duration,title:false};
    start+=scene.duration;
  }
  return {index:INTRO_SCENES.length,scene:null,local:t-INTRO_DURATION,progress:1,title:true};
}
export function captionAt(t){
  const {scene,local}=sceneAt(t);
  if(!scene)return '';
  return scene.captions.find(([from,to])=>local>=from&&local<to)?.[2]??'';
}
// Opacidade 0–1 da legenda, com entrada e saída de 0,4 s.
export function captionAlpha(t){
  const {scene,local}=sceneAt(t);
  const cue=scene?.captions.find(([from,to])=>local>=from&&local<to);
  if(!cue)return 0;
  return Math.min(1,(local-cue[0])/.4,(cue[1]-local)/.4);
}
const ease=p=>p<.5?2*p*p:1-(-2*p+2)**2/2;
// Estado de um bicho na cena: posição interpolada, ação, vista e quadro.
export function actorState(scene,id,local){
  const track=scene.actors[id];
  let i=0;while(i<track.length-1&&local>=track[i+1][0])i++;
  const [t0,x0,y0,kind,view]=track[i];
  const next=track[i+1];
  let x=x0,y=y0,arc=0;
  if(next&&local>=t0){
    const raw=Math.min(1,(local-t0)/(next[0]-t0));
    const p=kind==='walk'?raw:ease(raw);
    x=x0+(next[1]-x0)*p;y=y0+(next[2]-y0)*p;
    if(kind==='hit')arc=Math.sin(raw*Math.PI)*.12; // arremessado
  }
  const cast=INTRO_CAST[id];
  const stomp=(scene.stomps??[]).find(h=>local>=h&&local<h+cast.duration.hit);
  if(stomp!==undefined)return {x,y,kind:'hit',view,frame:cast.frame('hit',(local-stomp)/cast.duration.hit),air:0,elapsed:local-stomp,scared:true};
  const cycle=cast.duration[kind];
  const elapsed=Math.max(0,local-t0);
  const progress=kind==='hit'?Math.min(1,elapsed/cycle):(elapsed%cycle)/cycle;
  return {x,y:y-arc,kind,view,frame:cast.frame(kind,progress),air:arc/.12,elapsed};
}
// Posição x (fração da tela) da silhueta humana na cena de maus-tratos.
export function humanX(scene,local){
  const keys=scene.human;if(!keys)return null;
  let i=0;while(i<keys.length-1&&local>=keys[i+1][0])i++;
  const [t0,x0]=keys[i],next=keys[i+1];
  if(!next)return x0;
  return x0+(next[1]-x0)*ease(Math.min(1,(local-t0)/(next[0]-t0)));
}
// Pisões cujo instante (tempo global da abertura) caiu entre `from` (exclusivo) e `to` (inclusivo).
// Pulos grandes (Pular, fim da abertura) não disparam som.
export function stompsBetween(from,to){
  if(!(to>from)||to-from>.25)return [];
  const hits=[];let start=0;
  for(const scene of INTRO_SCENES){for(const h of scene.stomps??[]){const g=start+h;if(g>from&&g<=to)hits.push(g);}start+=scene.duration;}
  return hits;
}
// Intensidade (0–1) do tremor de uma pisada ou da porta batendo.
export function shakeAt(scene,local){
  const hits=[...(scene.stomps??[]),...(scene.slam!==undefined?[scene.slam]:[])];
  let s=0;for(const h of hits){const d=local-h;if(d>=0&&d<.35)s=Math.max(s,1-d/.35);}
  return s;
}
// Todos os PNGs que a abertura usa, para pré-carregar.
export function introFrameURLs(){
  const urls=new Set();
  for(const scene of INTRO_SCENES)for(const [id,track] of Object.entries(scene.actors)){
    const cast=INTRO_CAST[id];
    const kinds=new Set(track.map(key=>key[3]));if(scene.stomps)kinds.add('hit');
    for(const key of track)for(const kind of kinds){
      const steps=24;
      for(let s=0;s<=steps;s++)urls.add(cast.url(key[4],cast.frame(kind,s/steps)));
    }
  }
  return [...urls];
}

// Legenda ativa com o tempo desde que ela começou (para o efeito de máquina de escrever).
export function captionCue(t){
  const {scene,local}=sceneAt(t);
  const cue=scene?.captions.find(([from,to])=>local>=from&&local<to);
  return cue?{text:cue[2],since:local-cue[0]}:null;
}
export const CAPTION_CPS=34;
export const typedCaption=(text,since)=>text.slice(0,Math.max(0,Math.floor(since*CAPTION_CPS)));
// Transição em íris (círculo que fecha/abre), 0 = fechada, 1 = aberta.
export const IRIS_TIME=.7;
export function irisOpen(scene,local){
  const edge=Math.min(local,scene.duration-local);
  if(edge>=IRIS_TIME)return 1;
  const p=Math.max(0,edge/IRIS_TIME);
  return p*p*(3-2*p);
}
