export const MOSQUITO_VIEWS=['right','left','down','up'];
export const MOSQUITO_SEQUENCES={idle:[0,1,0,1],walk:[1,2,1,3],mosquitoBite:[1,4,5,5,4,1],hit:[6,1],bleed:[6,1],death:[6,7,7],burst:[8,8,8]};
export const MOSQUITO_DURATIONS={idle:.64,walk:.36,mosquitoBite:.92,hit:.52,bleed:.7,death:1.05,burst:.75};
export const MOSQUITO_IMPACT=.56;
export function mosquitoPose(action,progress){
  const sequence=MOSQUITO_SEQUENCES[action]??MOSQUITO_SEQUENCES.idle;
  return sequence[Math.min(sequence.length-1,Math.floor(Math.max(0,Math.min(1,progress))*sequence.length))];
}
