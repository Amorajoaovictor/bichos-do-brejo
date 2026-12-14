export const FUSIVEL_IDLE_ROOT='/art/fusivel/idle-v3/';
export const FUSIVEL_IDLE_VIEWS=['down','right','left','up'];
export const FUSIVEL_IDLE_FPS=12;
export const FUSIVEL_IDLE_DURATION=1;
export const FUSIVEL_IDLE_POSES=FUSIVEL_IDLE_FPS*FUSIVEL_IDLE_DURATION;

export const fusivelIdleFrameURL=(view,index)=>`${FUSIVEL_IDLE_ROOT}quadros/${view}-${String(index).padStart(2,'0')}.png`;

export function fusivelIdleFrame(progress){
  const p=((progress%1)+1)%1;
  return Math.min(FUSIVEL_IDLE_POSES-1,Math.floor(p*FUSIVEL_IDLE_POSES));
}
