import {barragePulse,barrageFlush} from './animation.js';

export const RABBIT_PNG_ROOT='/art/farrapo/png-v1/';
export const RABBIT_PNG_VIEWS=['right','left','down','up'];
export const RABBIT_PNG_TIMING={idle:1.92,walk:.48,rabbit:1.05,barrage:2.3,bomb:1.5,hit:.52,bleed:.7,death:1.15};
export const RABBIT_RELIEF_HOLD=1.8;
export const RABBIT_PNG_POSES=27;
export const rabbitReliefFrame=progress=>progress<.18?24:progress<.6?25:26;
export const rabbitPreviewDuration=kind=>RABBIT_PNG_TIMING[kind]+(kind==='barrage'?RABBIT_RELIEF_HOLD:0);
export function rabbitPreviewProgress(kind,elapsed){
  const duration=RABBIT_PNG_TIMING[kind];
  if(kind==='death')return Math.max(0,Math.min(1,elapsed/duration));
  const cycle=Math.max(0,elapsed)%rabbitPreviewDuration(kind);
  return Math.min(1,cycle/duration);
}
export function rabbitFrame(kind,progress,emotion='neutral',reliefProgress=1){
  const p=Math.max(0,Math.min(1,progress));
  // Quem não tem os quadros da bomba (mapa, abertura) cai na pose aprovada equivalente.
  if(kind==='bomb')return p>=1?24:RABBIT_BOMB_FRAMES[rabbitBombFrame(p)].pose;
  if(kind==='barrage')return p>=1?24:p<.18?12:barragePulse(p)>.48?14:13;
  if(kind==='rabbit')return p<.12?0:p<.38?8:p<.45?9:p<.60?10:p<.9?11:0;
  if(kind==='walk')return p<.17?4:p<.36?5:p<.82?6:p<.96?7:0;
  if(kind==='death')return p<.2?20:p<.47?21:p<.78?22:23;
  if(kind==='hit'||kind==='bleed')return 16+Math.min(3,Math.floor(p*4));
  if(emotion==='relief')return rabbitReliefFrame(reliefProgress);
  if(emotion==='strain')return 13;
  if(emotion==='panic')return 12;
  return p<.18?0:p<.42?1:p<.76?3:p<.81?2:0;
}
export const rabbitFrameURL=(view,index)=>`${RABBIT_PNG_ROOT}quadros/${view}-${String(index).padStart(2,'0')}.png`;
export {barrageFlush};

// Bomba de Cocô (art/farrapo/bomba-v1): 18 quadros a 12 FPS montados a partir das
// poses aprovadas da png-v1. A mesma tabela gera os PNGs (.openai/build-rabbit-bomb.mjs)
// e escolhe o quadro no jogo. pose = desenho aprovado; sx/sy ancorados nos pés;
// lift em px; shake = tremor lateral; flush = vermelhidão já pintada no PNG.
export const RABBIT_BOMB_ROOT='/art/farrapo/bomba-v1/';
export const RABBIT_BOMB_FPS=12;
export const RABBIT_BOMB_FRAMES=[
  {pose:0, sx:1,   sy:1,   lift:0, shake:0, flush:0},
  {pose:12,sx:1,   sy:1.03,lift:2, shake:0, flush:.05},
  {pose:12,sx:1.02,sy:.98, lift:0, shake:0, flush:.12},
  {pose:13,sx:1.04,sy:.95, lift:0, shake:1, flush:.25},
  {pose:13,sx:1.05,sy:.93, lift:0, shake:2, flush:.38},
  {pose:13,sx:1.06,sy:.91, lift:0, shake:3, flush:.5},
  {pose:14,sx:1.08,sy:.88, lift:0, shake:3, flush:.65},
  {pose:14,sx:1.1, sy:.86, lift:0, shake:4, flush:.8},
  {pose:14,sx:1.11,sy:.84, lift:0, shake:5, flush:.92},
  {pose:14,sx:1.12,sy:.83, lift:0, shake:2, flush:1},
  {pose:14,sx:.92, sy:1.13,lift:14,shake:0, flush:1},
  {pose:14,sx:.95, sy:1.07,lift:9, shake:0, flush:.9},
  {pose:15,sx:1.06,sy:.93, lift:0, shake:0, flush:.75},
  {pose:15,sx:1.02,sy:.98, lift:0, shake:0, flush:.55},
  {pose:15,sx:1,   sy:1.01,lift:0, shake:0, flush:.4},
  {pose:15,sx:1,   sy:1,   lift:0, shake:0, flush:.25},
  {pose:15,sx:1,   sy:1,   lift:0, shake:0, flush:.12},
  {pose:0, sx:1,   sy:1,   lift:0, shake:0, flush:0},
];
// O cocô sai no quadro 11 (índice 10): 10/12 s = 0,833 s.
export const RABBIT_BOMB_RELEASE_FRAME=10;
export const rabbitBombFrame=progress=>Math.min(RABBIT_BOMB_FRAMES.length-1,Math.floor(Math.max(0,Math.min(1,progress))*RABBIT_BOMB_FRAMES.length));
export const rabbitBombFrameURL=(view,index)=>`${RABBIT_BOMB_ROOT}quadros/${view}-${String(index).padStart(2,'0')}.png`;
export function rabbitBombEmotion(progress){
  if(progress>=1)return 'relief';
  const index=rabbitBombFrame(progress),pose=RABBIT_BOMB_FRAMES[index].pose;
  if(index>RABBIT_BOMB_RELEASE_FRAME)return pose===14?'strain':'relief';
  return pose===12||pose===0?'panic':'strain';
}
