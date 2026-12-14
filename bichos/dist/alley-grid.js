// Intercepts measured from the regular ink seams in beco-malha-regular.png.
// Descending lines use y = -0.53x + falling[col]; ascending lines use
// y = 0.53x + rising[row]. Their intersections are the painted cell corners.
export const ALLEY_IMAGE={width:1678,height:937};
export const ALLEY_FALLING=[514,594,678,768,852,938,1024,1112,1202,1290];
export const ALLEY_RISING=[-211,-127,-42,43,130,219,307,398];

export function alleyCorner(col,row){
  const falling=ALLEY_FALLING[col],rising=ALLEY_RISING[row];
  return {x:(falling-rising)/1.06,y:(falling+rising)/2};
}
export function alleyQuad(col,row){
  return [alleyCorner(col,row),alleyCorner(col+1,row),alleyCorner(col+1,row+1),alleyCorner(col,row+1)];
}
export function alleyCenter(col,row){
  const falling=(ALLEY_FALLING[col]+ALLEY_FALLING[col+1])/2;
  const rising=(ALLEY_RISING[row]+ALLEY_RISING[row+1])/2;
  return {x:(falling-rising)/1.06,y:(falling+rising)/2};
}
