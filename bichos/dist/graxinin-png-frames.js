export const GRAXININ_PNG_ROOT='/art/graxinin/png-v1/';
export const GRAXININ_PNG_VIEWS=['down','right','left','up'];
export const GRAXININ_PNG_POSES=12;
export const graxininFrameURL=(view,index)=>`${GRAXININ_PNG_ROOT}quadros/${view}-${String(index).padStart(2,'0')}.png`;
export function graxininFrame(kind,progress,carried='can'){
  const p=Math.max(0,Math.min(1,progress));
  const idle=carried==='can'?0:carried==='rock'?10:8;
  if(kind==='walk')return carried==='can'?(p<.2?idle:p<.5?2:p<.83?3:idle):idle;
  if(kind==='raccoon'||kind==='bottle')return p<.12?idle:p<.5?kind==='bottle'||carried==='bottle'?11:carried==='rock'?10:4:p<.8?5:8;
  if(kind==='pickup')return p<.75?carried==='rock'?9:8:idle;
  if(kind==='hit'||kind==='bleed')return p<.85?6:idle;
  if(kind==='death')return p<.22?6:7;
  return carried==='can'&&p>.36&&p<.42?1:idle;
}
