import * as THREE from 'three';
import { SQUIRREL_STATS,SQUIRREL_SPAWNS } from './encounters.js';
import { SQUIRREL_IDLE_DURATION,SQUIRREL_IDLE_POSES,SQUIRREL_IDLE_VIEWS,squirrelIdleFrame } from './squirrel-idle-frames.js';

const frames=new Map(),idleFrames=new Map();
const sequences={walk:[2,3,2,3],throw:[0,4,4,5,5,0],hit:[6,6,0],bleed:[6,0],death:[6,7,8,8]};
const nozadaFrames={reach:[0,5,5],hold:[4],flail:[5],regret:[5,0,1,1,1,0],alarm:[4],skid:[2,3,1,0]};
// Eye centers [x,y,radius,dx,dy] on the acorn-holding PNG (frame 4), in
// far-to-near drawing order. The back view has no face, so no eyes pop.
const eyeSockets={
  down:[[215,331,34,-78,-58],[309,328,33,78,-58]],
  right:[[408,313,27,104,-78],[322,342,40,158,-26]],
  left:[[107,318,28,-104,-78],[194,342,40,-158,-26]],
};
const eyeInk='#211712',eyeCream='#fff3e2',stalkCream='#f3dfc8',veinRed='#d9534a';
function drawProjectedEyes(ctx,view,extension){
  ctx.clearRect(0,0,768,512);ctx.save();ctx.translate(128,0);
  ctx.lineJoin='round';ctx.lineCap='round';
  const eyes=eyeSockets[view].map(([x,y,r,dx,dy])=>{
    const length=Math.hypot(dx,dy);
    return {x,y,r,ux:dx/length,uy:dy/length,nx:-dy/length,ny:dx/length,
      tipX:x+dx*extension,tipY:y+dy*extension,eyeR:r*(.86+extension*.26),reach:length*extension};
  });
  // Empty sockets first, so a stalk always reads as growing out of the face.
  for(const {x,y,r} of eyes){
    ctx.beginPath();ctx.ellipse(x,y,r*.62,r*.58,0,0,Math.PI*2);
    ctx.fillStyle='#3b1f17';ctx.fill();ctx.lineWidth=6;ctx.strokeStyle=eyeInk;ctx.stroke();
  }
  for(const {x,y,r,ux,uy,nx,ny,tipX,tipY,eyeR,reach} of eyes){
    if(reach>eyeR*.35){
      // Tapered stalk: wide at the socket, pinched in the middle, flaring under the eyeball.
      // A soft springy tube: thick at the socket, slightly curved, no bony knobs.
      const base=r*.54,waist=r*.4,neck=eyeR*.5,bend=r*.42*extension*(ux<0?-1:1);
      const midX=(x+tipX)/2-nx*bend,midY=(y+tipY)/2-ny*bend;
      ctx.beginPath();ctx.moveTo(x+nx*base,y+ny*base);
      ctx.quadraticCurveTo(midX+nx*waist*2-(x+tipX)/2+midX,midY+ny*waist*2-(y+tipY)/2+midY,tipX+nx*neck,tipY+ny*neck);
      ctx.lineTo(tipX-nx*neck,tipY-ny*neck);
      ctx.quadraticCurveTo(midX-nx*waist*2-(x+tipX)/2+midX,midY-ny*waist*2-(y+tipY)/2+midY,x-nx*base,y-ny*base);
      ctx.closePath();ctx.fillStyle=stalkCream;ctx.fill();ctx.lineWidth=7;ctx.strokeStyle=eyeInk;ctx.stroke();
      ctx.beginPath();ctx.moveTo(x+ux*r*.3,y+uy*r*.3);
      ctx.quadraticCurveTo(2*midX-(x+tipX)/2+nx*waist*.4,2*midY-(y+tipY)/2+ny*waist*.4,tipX-ux*eyeR*.9,tipY-uy*eyeR*.9);
      ctx.lineWidth=2.5;ctx.strokeStyle=veinRed;ctx.stroke();
    }
    ctx.beginPath();ctx.arc(tipX,tipY,eyeR,0,Math.PI*2);
    ctx.fillStyle=eyeCream;ctx.fill();ctx.lineWidth=7;ctx.strokeStyle=eyeInk;ctx.stroke();
    // Bloodshot veins on the back half of the eyeball, like the drawn eyes.
    ctx.lineWidth=2.2;ctx.strokeStyle=veinRed;
    for(const turn of [2.35,3.14,3.93]){
      const a=Math.atan2(uy,ux)+turn,cx=Math.cos(a),cy=Math.sin(a);
      ctx.beginPath();ctx.moveTo(tipX+cx*eyeR*.86,tipY+cy*eyeR*.86);
      ctx.lineTo(tipX+cx*eyeR*.5-cy*eyeR*.08,tipY+cy*eyeR*.5+cx*eyeR*.08);ctx.stroke();
    }
    const px=tipX+ux*eyeR*.36,py=tipY+uy*eyeR*.36,pupil=eyeR*(.3-.1*extension);
    ctx.beginPath();ctx.arc(px,py,pupil,0,Math.PI*2);ctx.fillStyle=eyeInk;ctx.fill();
    ctx.beginPath();ctx.arc(px-pupil*.35,py-pupil*.35,pupil*.32,0,Math.PI*2);ctx.fillStyle=eyeCream;ctx.fill();
  }
  ctx.restore();
}
export async function createSquirrels(scene,camera,tiles,viewport,renderer){
  const loader=new THREE.TextureLoader();
  const frameSets=[['png-v1',9,frames],['idle-v2',SQUIRREL_IDLE_POSES,idleFrames]];
  await Promise.all(frameSets.flatMap(([folder,length,bank])=>SQUIRREL_IDLE_VIEWS.flatMap(view=>Array.from({length},async(_,i)=>{
    const texture=await loader.loadAsync(`/art/esquilo/${folder}/quadros/${view}-${i}.png`);
    texture.colorSpace=THREE.SRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;
    if(bank===idleFrames)renderer?.initTexture(texture);
    bank.set(`${view}/${i}`,texture);
  }))));
  return SQUIRREL_SPAWNS.map((spawn,index)=>{
    const id=`squirrel-${index+1}`,cell=tiles.find(tile=>tile.userData.col===spawn.col&&tile.userData.row===spawn.row)?.userData;
    if(!cell||cell.blocked)throw new Error('O esquilo precisa de uma casa livre.');
    const root=new THREE.Group();root.position.set(cell.x,.08,cell.z);root.quaternion.copy(camera.quaternion);scene.add(root);
    const art=new THREE.Group();art.position.y=.57;root.add(art);
    const material=new THREE.MeshBasicMaterial({transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
    const plane=new THREE.Mesh(new THREE.PlaneGeometry(1.45,1.45),material);art.add(plane);
    const eyeCanvas=document.createElement('canvas');eyeCanvas.width=768;eyeCanvas.height=512;
    const eyeContext=eyeCanvas.getContext('2d'),eyeTexture=new THREE.CanvasTexture(eyeCanvas);
    eyeTexture.colorSpace=THREE.SRGBColorSpace;eyeTexture.generateMipmaps=false;eyeTexture.minFilter=THREE.LinearFilter;
    const eyes=new THREE.Mesh(new THREE.PlaneGeometry(1.45*1.5,1.45),new THREE.MeshBasicMaterial({map:eyeTexture,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}));
    eyes.name='Olhos projetados';eyes.visible=false;art.add(eyes);let lastEyes='';
    const rage=new THREE.Group();rage.visible=false;art.add(rage);
    const hit=new THREE.Mesh(new THREE.PlaneGeometry(1.1,1.3),new THREE.MeshBasicMaterial({visible:false,side:THREE.DoubleSide}));hit.position.y=.6;hit.userData.enemy=id;root.add(hit);
    const floor=new THREE.Mesh(new THREE.RingGeometry(.48,.53,4),new THREE.MeshBasicMaterial({color:'#b66d4d',transparent:true,opacity:.55,depthWrite:false}));
    floor.rotation.x=-Math.PI/2;floor.rotation.z=Math.PI/4;floor.position.set(cell.x,.029,cell.z);scene.add(floor);
    const shadow=new THREE.Mesh(new THREE.CircleGeometry(1,32),new THREE.MeshBasicMaterial({color:'#3d4938',opacity:.18,transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.scale.set(.32,.2,1);shadow.position.set(cell.x,.025,cell.z);scene.add(shadow);
    const label=document.createElement('div');label.className='creature-label enemy-label';label.textContent=`Esquilo ${index+1}`;document.getElementById('labels').append(label);
    const projected=new THREE.Vector3();
    const rig={id,kind:'squirrel',pngRig:true,definition:{...SQUIRREL_STATS,id,name:`Esquilo Histérico ${index+1}`,health:SQUIRREL_STATS.maxHp},root,art,parts:{rage},hit,floor,shadow,label,cell:{...cell},cells:[cell],direction:'down',artOrigin:art.position.clone(),artScale:art.scale.clone(),idleTempo:1,air:0,recoil:null,death:null,bleedTick:null,moving:null,actionActive:false};
    let idleTime=index*233;
    rig.resetPose=()=>{art.position.copy(rig.artOrigin);art.rotation.z=0;art.scale.copy(rig.artScale);eyes.visible=false;};
    rig.setDirection=view=>{rig.direction=view;rig.showActionFrame('idle',0);};
    rig.showActionFrame=(kind,progress)=>{
      const sequence=sequences[kind]??nozadaFrames[kind];
      const p=Math.max(0,Math.min(1,progress));
      const index=sequence?sequence[Math.min(sequence.length-1,Math.floor(p*sequence.length))]:squirrelIdleFrame(p*SQUIRREL_IDLE_DURATION);
      const texture=(sequence?frames:idleFrames).get(`${rig.direction}/${index}`);
      if(material.map!==texture){material.map=texture;material.needsUpdate=true;}return true;
    };
    rig.poseNozada=(kind,p,squash=0,lift=0,tilt=0)=>{
      rig.resetPose();rig.showActionFrame(kind,p);
      // Anchor the whole PNG at its feet while the pose compresses or stretches.
      art.scale.set(1-squash*.65,1+squash,1);
      art.rotation.z=tilt;
      art.position.x-=Math.sin(tilt)*.555*(1+squash);
      art.position.y+=Math.cos(tilt)*.555*(1+squash)-.555+lift;
      if(kind==='alarm'&&eyeSockets[rig.direction]){
        const extend=THREE.MathUtils.smoothstep(p,.1,.29)*(1-THREE.MathUtils.smoothstep(p,.57,.84));
        const level=Math.round(extend*12),key=`${rig.direction}/${level}`;
        eyes.visible=level>0;
        if(eyes.visible&&key!==lastEyes){drawProjectedEyes(eyeContext,rig.direction,level/12);eyeTexture.needsUpdate=true;lastEyes=key;}
      }
    };
    rig.clearActionFrame=()=>rig.showActionFrame('idle',0);
    rig.focus=focused=>{floor.material.color.set(focused?'#f1ca78':'#b66d4d');floor.material.opacity=focused?.9:.4;};
    rig.socketPosition=(name,target)=>{
      const side=rig.direction==='right'?1:rig.direction==='left'?-1:0;
      // These points are in the camera-facing sprite's coordinates. The hand
      // stays on the drawn forepaw in all four independently drawn views.
      target.set(name==='armR'?side*.43:side*.14,name==='armR'?.43:name==='body'?.43:.69,0);
      root.updateMatrixWorld(true);return root.localToWorld(target);
    };
    rig.update=(time,dt)=>{
      rig.resetPose();
      if(rig.death){rig.death.elapsed+=dt;rig.showActionFrame('death',Math.min(1,rig.death.elapsed/1.05));}
      else if(rig.recoil||rig.bleedTick){
        const reaction=rig.recoil??rig.bleedTick;reaction.elapsed+=dt;
        rig.showActionFrame(rig.recoil?'hit':'bleed',Math.min(1,reaction.elapsed/reaction.duration));
        if(reaction.elapsed>=reaction.duration){rig.recoil=null;rig.bleedTick=null;}
      }else if(!rig.actionActive){
        if(rig.moving)rig.showActionFrame('walk',(time%.32)/.32);
        else{
          idleTime=(idleTime+dt*1000*rig.idleTempo)%SQUIRREL_IDLE_DURATION;
          rig.showActionFrame('idle',idleTime/SQUIRREL_IDLE_DURATION);
        }
      }
      plane.renderOrder=1000000+Math.round((root.position.z*.88+root.position.x*.47)*100)*1000;
      eyes.renderOrder=plane.renderOrder+20;
      floor.position.set(root.position.x,.029,root.position.z);shadow.position.set(root.position.x,.025,root.position.z);
      projected.copy(root.position);projected.y+=1.38;projected.project(camera);label.hidden=!root.visible;
      label.style.left=`${(projected.x*.5+.5)*viewport.clientWidth}px`;label.style.top=`${(-projected.y*.5+.5)*viewport.clientHeight-2}px`;
    };
    rig.showActionFrame('idle',0);return rig;
  });
}
