export const FUSIVEL_PNG_ROOT='/art/fusivel/png-v1/';
export const FUSIVEL_PNG_VIEWS=['down','right','left','up'];
export const FUSIVEL_PNG_POSES=12;
export const FUSIVEL_CURTO_ROOT='/art/fusivel/curto-teste-8fps/';
export const FUSIVEL_CURTO_SEQUENCE=[['base',0],['base',0],['base',1],['base',2],['base',3],['base',4],['base',5],['complemento',0],['complemento',1],['complemento',2],['complemento',3],['complemento',4],['complemento',5],['base',9],['base',10],['base',11]];
export const fusivelCurtoFrame=p=>Math.min(FUSIVEL_CURTO_SEQUENCE.length-1,Math.max(0,Math.floor(p*FUSIVEL_CURTO_SEQUENCE.length)));
export const fusivelCurtoFrameURL=(bank,index)=>`${FUSIVEL_CURTO_ROOT}${bank}/quadros/down-${String(index).padStart(2,'0')}.png`;
export const FUSIVEL_CURTO_OTHER_VIEWS={right:'direita',left:'esquerda',up:'costas'};
export const FUSIVEL_CURTO_OTHER_POSES=12;
export const fusivelCurtoOtherFrame=p=>Math.min(FUSIVEL_CURTO_OTHER_POSES-1,Math.max(0,Math.floor(p*FUSIVEL_CURTO_OTHER_POSES)));
export const fusivelCurtoOtherFrameURL=(view,index)=>`/art/fusivel/curto-${FUSIVEL_CURTO_OTHER_VIEWS[view]}-estudo/quadros/${view}-${String(index).padStart(2,'0')}.png`;
export const fusivelCurtoDuration=view=>view==='down'?2:1.2;
export const FUSIVEL_CHUPETA_TIMELINE=[[0,200],[1,200],[2,240],[3,320],[4,180],[6,230],[5,180],[7,230],[4,180],[6,230],[5,180],[7,230],[8,150],[9,150],[8,150],[9,150],[10,120],[11,180]];
export const FUSIVEL_CHUPETA_DURATION=3.5;
export const FUSIVEL_CHUPETA_RIGHT_TIMELINE=[...FUSIVEL_CHUPETA_TIMELINE,[12,250]];
export const FUSIVEL_CHUPETA_RIGHT_DURATION=3.75;
export const FUSIVEL_CHUPETA_SIDE_TIMELINE=FUSIVEL_CHUPETA_TIMELINE.map(([frame,ms])=>[frame,frame===10?180:frame===11?250:ms]);
export const FUSIVEL_CHUPETA_SIDE_DURATION=3.63;
export const fusivelChupetaSideFrame=p=>{let ms=Math.max(0,Math.min(1,p))*3630;for(const [frame,duration] of FUSIVEL_CHUPETA_SIDE_TIMELINE){if(ms<duration)return frame;ms-=duration;}return 11;};
export const fusivelChupetaSideFrameURL=(view,index)=>`/art/fusivel/chupeta-${view==='left'?'esquerda':'costas'}-estudo/quadros/${view}-${String(index).padStart(2,'0')}.png`;
export const fusivelChupetaRightFrame=p=>{let ms=Math.max(0,Math.min(1,p))*3750;for(const [frame,duration] of FUSIVEL_CHUPETA_RIGHT_TIMELINE){if(ms<duration)return frame;ms-=duration;}return 12;};
export const fusivelChupetaRightFrameURL=index=>`/art/fusivel/chupeta-direita-estudo/quadros/${index===12?'right-12-fumaca':`right-${String(index).padStart(2,'0')}`}.png`;
export const fusivelChupetaFrame=p=>{let ms=Math.max(0,Math.min(1,p))*3500;for(const [frame,duration] of FUSIVEL_CHUPETA_TIMELINE){if(ms<duration)return frame;ms-=duration;}return 11;};
export const fusivelChupetaFrameURL=index=>{const n=String(index).padStart(2,'0');if(index===4||index===5)return `/art/fusivel/chupeta-aura-olho-usuario/quadros/down-0${index-4}.png`;if(index===8||index===9)return `/art/fusivel/chupeta-sorriso-estudo/quadros/down-0${index-8}.png`;return `/art/fusivel/chupeta-frontal-estudo-v2/quadros/down-${n}.png`;};
export const FUSIVEL_DURATIONS={
  idle:1,
  walk:.58,
  rat:.95,
  dente:.95,
  curto:2,
  estouro:1.15,
  fio:.9,
  chupeta:.9,
  hit:.52,
  death:1.15,
};
export const fusivelFrameURL=(view,index)=>`${FUSIVEL_PNG_ROOT}quadros/${view}-${String(index).padStart(2,'0')}.png`;
export function fusivelFrame(kind,progress){
  const p=Math.max(0,Math.min(1,progress));
  if(kind==='walk')return p<.2?0:p<.5?2:p<.82?3:0;
  if(kind==='dente')return p<.15?0:p<.42?8:p<.75?9:0;
  if(kind==='fio'||kind==='chupeta')return p<.15?0:p<.78?10:0;
  if(kind==='estouro')return p<.15?0:p<.52?11:p<.82?5:0;
  if(kind==='rat'||kind==='curto')return p<.15?0:p<.48?4:p<.82?5:0;
  if(kind==='hit'||kind==='bleed')return p<.85?6:0;
  if(kind==='death')return p<.22?6:7;
  // Static-shock twitch near the middle of the idle loop.
  return (p>.42&&p<.54)||(p>.74&&p<.8)?1:0;
}
