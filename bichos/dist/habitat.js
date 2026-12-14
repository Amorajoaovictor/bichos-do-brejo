import * as THREE from 'three';
import { ALLEY_BLOCKED } from './encounters.js';
import { ALLEY_IMAGE,alleyCenter,alleyQuad } from './alley-grid.js';

export const TILE_SIZE=1.23;
export const COLS=9,ROWS=7;

// The painted board is one authored image. Invisible meshes keep movement,
// pathfinding, hover and targeting coordinates in world space.
export function buildHabitat(scene,camera,vectorPart){
  const texture=new THREE.TextureLoader().load('/art/cenario/mapa-v1/clareira.png');
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=8;
  const alleyTexture=new THREE.TextureLoader().load('/art/cenario/beco-noir-v7/beco-malha-regular.png');
  alleyTexture.colorSpace=THREE.SRGBColorSpace;
  alleyTexture.anisotropy=8;
  const size=128,maskPixels=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const edge=Math.min(x,y,size-1-x,size-1-y);
    const t=Math.min(1,edge/8),alpha=t*t*(3-2*t)*255;
    const offset=(y*size+x)*4;
    maskPixels[offset]=maskPixels[offset+1]=maskPixels[offset+2]=alpha;
    maskPixels[offset+3]=255;
  }
  const alphaMap=new THREE.DataTexture(maskPixels,size,size);
  alphaMap.needsUpdate=true;
  const backdrop=new THREE.Mesh(
    new THREE.PlaneGeometry(20.4,20.4*941/1672),
    new THREE.MeshBasicMaterial({map:texture,alphaMap,transparent:true,depthWrite:false,depthTest:false})
  );
  backdrop.quaternion.copy(camera.quaternion);
  backdrop.position.copy(camera.position).multiplyScalar(-.5);
  backdrop.renderOrder=-100;
  scene.add(backdrop);

  // Project the painted cell corners back onto the ground. This keeps the
  // click areas, highlights and actor feet on the same ink seams as the PNG.
  const imageHeight=backdrop.geometry.parameters.height*(937/1678)/(941/1672);
  const imageWidth=backdrop.geometry.parameters.width;
  const right=new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion);
  const up=new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion);
  const forward=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion);
  function paintedWorld({x,y}){
    const point=backdrop.position.clone()
      .addScaledVector(right,(x/ALLEY_IMAGE.width-.5)*imageWidth)
      .addScaledVector(up,(.5-y/ALLEY_IMAGE.height)*imageHeight);
    return point.addScaledVector(forward,-point.y/forward.y);
  }
  function paintedGeometry(points,center){
    const shape=new THREE.Shape();
    points.forEach((point,index)=>{
      const world=paintedWorld(point),x=world.x-center.x,y=center.z-world.z;
      if(index===0)shape.moveTo(x,y);else shape.lineTo(x,y);
    });
    shape.closePath();return new THREE.ShapeGeometry(shape);
  }
  function paintedRing(points,center,outer,inner){
    const local=points.map(point=>{const world=paintedWorld(point);return new THREE.Vector2(world.x-center.x,center.z-world.z);});
    const shape=new THREE.Shape(),hole=new THREE.Path();
    local.forEach((point,index)=>{const x=point.x*outer,y=point.y*outer;if(index===0)shape.moveTo(x,y);else shape.lineTo(x,y);});
    shape.closePath();
    local.slice().reverse().forEach((point,index)=>{const x=point.x*inner,y=point.y*inner;if(index===0)hole.moveTo(x,y);else hole.lineTo(x,y);});
    hole.closePath();shape.holes.push(hole);return new THREE.ShapeGeometry(shape);
  }

  const tiles=[],blocked=new Set(['2,2','5,1','1,4']);
  const alleyBlocked=new Set(ALLEY_BLOCKED.map(({col,row})=>`${col},${row}`));
  const hitMaterial=new THREE.MeshBasicMaterial({visible:false,side:THREE.DoubleSide});
  for(let row=0;row<ROWS;row++)for(let col=0;col<COLS;col++){
    if((col===0||col===COLS-1)&&(row===0||row===ROWS-1))continue;
    const x=(col-(COLS-1)/2)*TILE_SIZE,z=(row-(ROWS-1)/2)*TILE_SIZE;
    const tile=new THREE.Mesh(new THREE.PlaneGeometry(TILE_SIZE,TILE_SIZE),hitMaterial);
    tile.rotation.x=-Math.PI/2;
    tile.position.set(x,.007,z);
    tile.userData={tile:true,col,row,x,z,baseX:x,baseZ:z,blocked:blocked.has(`${col},${row}`)};
    tile.baseGeometry=tile.geometry;
    const corners=alleyQuad(col,row);
    tile.alleyCenter=paintedWorld(alleyCenter(col,row));
    tile.alleyGeometry=paintedGeometry(corners,tile.alleyCenter);
    tile.alleyRings=[paintedRing(corners,tile.alleyCenter,.97,.86),paintedRing(corners,tile.alleyCenter,.94,.91)];
    tiles.push(tile);scene.add(tile);
  }

  // These three obstacles belong to the rules, so they still need an on-board
  // drawing even though the clearing itself is painted into the image.
  const stump='<path fill="#5d6145" stroke="#2e352b" stroke-width="7" d="M67 317q20-27 42-33l-4-70-22-21 13-17 33 21 5-63 24-10 10 14-8 77 30-18 16 17-31 27-4 49q27 8 40 32Z"/><path fill="none" stroke="#a9a078" stroke-width="6" d="m144 142-6 114m30-51-13 37m-40-26 20 15"/><ellipse fill="#8a795d" stroke="#31382b" stroke-width="6" cx="147" cy="137" rx="22" ry="9"/>';
  const fungus='<path fill="#a99c76" stroke="#343a2c" stroke-width="6" d="m117 315 10-86h31l13 86Z"/><path fill="#8d6951" stroke="#343a2c" stroke-width="6" d="M67 241q15-85 79-84 62 1 82 78-76 27-161 6Z"/><path fill="#cbb58c" stroke="none" d="M104 202a7 4 0 1 0 1 0m50-20a8 5 0 1 0 1 0m35 33a6 4 0 1 0 1 0"/>';
  const obstacles=[];
  for(const tile of tiles.filter(t=>t.userData.blocked)){
    const {x,z,col}=tile.userData;
    const scale=col===5?.0035:.0045;
    const root=new THREE.Group();
    root.position.set(x,.025,z);root.quaternion.copy(camera.quaternion);
    const art=vectorPart({svg:col===5?fungus:stump,pivot:[0,0]},100);
    art.scale.set(scale,-scale,scale);
    art.position.set(-150*scale,330*scale,0);
    root.add(art);scene.add(root);obstacles.push(root);
  }

  const material=(color,opacity=1)=>new THREE.MeshBasicMaterial({color,transparent:opacity<1,opacity,side:THREE.DoubleSide,depthWrite:false});
  function squareRing(outer,inner,color){
    const shape=new THREE.Shape();shape.moveTo(-outer,-outer);shape.lineTo(outer,-outer);shape.lineTo(outer,outer);shape.lineTo(-outer,outer);shape.closePath();
    const hole=new THREE.Path();hole.moveTo(-inner,-inner);hole.lineTo(-inner,inner);hole.lineTo(inner,inner);hole.lineTo(inner,-inner);hole.closePath();shape.holes.push(hole);
    const mesh=new THREE.Mesh(new THREE.ShapeGeometry(shape),material(color));mesh.rotation.x=-Math.PI/2;return mesh;
  }
  const selection=new THREE.Group();selection.position.y=.041;
  selection.add(squareRing(.57,.49,'#394533'));
  const inner=squareRing(.545,.512,'#ede8ce');inner.position.y=.002;selection.add(inner);scene.add(selection);
  const selectionGeometries=selection.children.map(mesh=>mesh.geometry);
  let alleyActive=false,selectedKey='';
  selection.userData.setCell=cell=>{
    if(!alleyActive||!cell)return;
    const key=`${cell.col},${cell.row}`;
    if(key===selectedKey)return;
    const tile=tiles.find(candidate=>candidate.userData.col===cell.col&&candidate.userData.row===cell.row);
    if(!tile)return;
    selection.children.forEach((mesh,index)=>mesh.geometry=tile.alleyRings[index]);
    selectedKey=key;
  };
  const hover=new THREE.Mesh(new THREE.PlaneGeometry(TILE_SIZE-.025,TILE_SIZE-.025),material('#e5cc93',.27));
  hover.rotation.x=-Math.PI/2;hover.position.y=.031;hover.visible=false;scene.add(hover);
  function setAlley(active){
    alleyActive=active;selectedKey='';
    backdrop.material.map=active?alleyTexture:texture;backdrop.material.needsUpdate=true;
    backdrop.scale.set(1,active?(937/1678)/(941/1672):1,1);
    for(const tile of tiles){
      const key=`${tile.userData.col},${tile.userData.row}`;
      tile.geometry=active?tile.alleyGeometry:tile.baseGeometry;
      tile.userData.x=active?tile.alleyCenter.x:tile.userData.baseX;
      tile.userData.z=active?tile.alleyCenter.z:tile.userData.baseZ;
      tile.position.x=tile.userData.x;tile.position.z=tile.userData.z;
      tile.userData.blocked=active?alleyBlocked.has(key):blocked.has(key);
    }
    if(!active)selection.children.forEach((mesh,index)=>mesh.geometry=selectionGeometries[index]);
    for(const obstacle of obstacles)obstacle.visible=!active;
  }
  return {tiles,selection,hover,backdrop,setAlley};
}
