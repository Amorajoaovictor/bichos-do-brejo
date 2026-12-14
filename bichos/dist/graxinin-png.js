import * as THREE from './vendor/three.module.js';
import {GRAXININ_PNG_VIEWS,GRAXININ_PNG_POSES,graxininFrame,graxininFrameURL} from './graxinin-png-frames.js';
import {movementSample} from './animation.js';

let framesReady;
async function loadFrames(){
  return framesReady??=(async()=>{
    const loader=new THREE.TextureLoader(),frames=new Map();
    const response=await fetch('/art/graxinin/png-v1/manifest.json');
    if(!response.ok)throw new Error('Não foi possível carregar a prancha de Graxinin.');
    const manifest=await response.json();
    if(manifest.posesPerView!==GRAXININ_PNG_POSES)throw new Error('Prancha incompleta de Graxinin.');
    await Promise.all(GRAXININ_PNG_VIEWS.flatMap(view=>Array.from({length:GRAXININ_PNG_POSES},async(_,index)=>{
      const texture=await loader.loadAsync(graxininFrameURL(view,index));
      texture.colorSpace=THREE.SRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;
      frames.set(`${view}/${index}`,texture);
    })));
    return frames;
  })();
}

export async function installGraxininPng(rig){
  const frames=await loadFrames(),{root,art}=rig;
  art.position.set(0,0,0);art.scale.set(1,1,1);
  const material=new THREE.MeshBasicMaterial({transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
  const sprite=new THREE.Mesh(new THREE.PlaneGeometry(1.7,1.7),material);sprite.position.y=.74375;art.add(sprite);
  const parts={sprite};
  for(const name of ['body','head','muzzle','tail','armR','legR','can','rage','mut_horn','mut_eye','mut_tail']){parts[name]=new THREE.Group();art.add(parts[name]);}
  Object.assign(rig,{pngRig:true,id:'raccoon',parts,direction:'down',facing:1,artOrigin:art.position.clone(),artScale:art.scale.clone(),air:0,recoil:null,death:null,bleedTick:null,actionActive:false,expression:'neutral',carried:'can',frameIndex:0,frameKind:'idle'});
  rig.resetPose=()=>{art.position.copy(rig.artOrigin);art.rotation.z=0;art.scale.copy(rig.artScale);rig.air=0;};
  rig.showPose=index=>{
    const texture=frames.get(`${rig.direction}/${index}`);if(!texture)throw new Error(`Quadro inválido: ${rig.direction}/${index}`);
    if(material.map!==texture){const first=!material.map;material.map=texture;if(first)material.needsUpdate=true;}
    rig.frameIndex=index;
  };
  rig.showActionFrame=(kind,p)=>{rig.frameKind=kind;rig.showPose(kind==='pickup'?(p<.75?rig.pickupKind==='rock'?9:8:rig.pickupKind==='rock'?10:8):graxininFrame(kind,p,rig.carried));return true;};
  rig.setDirection=view=>{if(!GRAXININ_PNG_VIEWS.includes(view))throw new Error(`Direção inválida: ${view}`);rig.direction=view;material.map=frames.get(`${view}/${rig.frameIndex}`);};
  rig.setCarried=kind=>{if(kind===rig.carried)return;rig.carried=kind;if(!rig.actionActive&&!rig.death)rig.showActionFrame('idle',0);};
  rig.prepareActionFrames=()=>Promise.resolve();
  rig.clearActionFrame=()=>{rig.resetPose();rig.showActionFrame('idle',0);};
  rig.onExpression=()=>{};
  rig.idlePose=time=>{rig.resetPose();if(!rig.actionActive&&!rig.moving&&!rig.death&&!rig.recoil&&!rig.bleedTick)rig.showActionFrame('idle',((time+rig.phase)%2.4)/2.4);};
  rig.locomotionPose=p=>{rig.air=movementSample('raccoon',p).lift;rig.showActionFrame('walk',p);if(rig.carried!=='can')art.position.y=Math.sin(p*Math.PI*4)*.018;};
  rig.updateReaction=dt=>{
    if(rig.death){rig.death.elapsed+=rig.death.ready===false?0:dt;rig.showActionFrame('death',rig.death.elapsed/1.15);return;}
    for(const key of ['recoil','bleedTick'])if(rig[key]){const action=rig[key];action.elapsed+=action.ready===false?0:dt;rig.showActionFrame(key==='recoil'?'hit':'bleed',action.elapsed/action.duration);if(action.elapsed>=action.duration)rig[key]=null;}
  };
  rig.socketPosition=(name,target)=>{
    const side=rig.direction==='right'?1:rig.direction==='left'?-1:0;
    if(name==='tail')target.set(side?-side*.33:rig.direction==='down'?-.32:.25,.32,0);
    else if(name==='legR')target.set(side*.17,.16,0);
    else if(name==='armR')target.set(side*.24,.39,0);
    else target.set(side*.08,name==='body'?.43:.78,0);
    root.updateMatrixWorld(true);return art.localToWorld(target);
  };
  rig.portraitMarkup=()=>'<canvas class="rabbit-png-portrait" width="128" height="128" data-graxinin-portrait role="img" aria-label="Retrato de Graxinin"></canvas>';
  rig.syncPortraits=()=>{
    const nodes=document.querySelectorAll('[data-graxinin-portrait]');if(!nodes.length)return;
    const index=rig.death?7:rig.frameIndex,key=String(index);
    const source=frames.get(`down/${index}`).image;
    for(const node of nodes)if(node.dataset.frame!==key){const ctx=node.getContext('2d');ctx.clearRect(0,0,128,128);ctx.drawImage(source,96,72,320,320,0,0,128,128);node.dataset.frame=key;}
  };
  rig.showActionFrame('idle',0);
}
