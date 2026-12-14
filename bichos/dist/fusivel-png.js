import * as THREE from './vendor/three.module.js';
import {FUSIVEL_PNG_ROOT,FUSIVEL_PNG_VIEWS,FUSIVEL_PNG_POSES,FUSIVEL_DURATIONS,FUSIVEL_CURTO_SEQUENCE,FUSIVEL_CURTO_OTHER_VIEWS,FUSIVEL_CURTO_OTHER_POSES,fusivelCurtoFrame,fusivelCurtoFrameURL,fusivelCurtoOtherFrame,fusivelCurtoOtherFrameURL,fusivelChupetaFrame,fusivelChupetaFrameURL,fusivelChupetaRightFrame,fusivelChupetaRightFrameURL,fusivelChupetaSideFrame,fusivelChupetaSideFrameURL,fusivelFrame,fusivelFrameURL} from './fusivel-png-frames.js';
import {FUSIVEL_IDLE_ROOT,FUSIVEL_IDLE_VIEWS,FUSIVEL_IDLE_POSES,fusivelIdleFrame,fusivelIdleFrameURL} from './fusivel-idle-frames.js';
import {movementSample} from './animation.js';

let framesReady;
async function loadFrames(){
  return framesReady??=(async()=>{
    const loader=new THREE.TextureLoader(),frames=new Map(),idleFrames=new Map(),curtoFrames=new Map(),chupetaFrames=new Map();
    const [response,idleResponse]=await Promise.all([
      fetch(`${FUSIVEL_PNG_ROOT}manifest.json`),
      fetch(`${FUSIVEL_IDLE_ROOT}manifest.json`),
    ]);
    if(!response.ok)throw new Error('Não foi possível carregar a prancha de Fusível.');
    if(!idleResponse.ok)throw new Error('Não foi possível carregar o repouso de Fusível.');
    const [manifest,idleManifest]=await Promise.all([response.json(),idleResponse.json()]);
    if(manifest.posesPerView!==FUSIVEL_PNG_POSES)throw new Error('Prancha incompleta de Fusível.');
    if(idleManifest.framesPerView!==FUSIVEL_IDLE_POSES)throw new Error('Repouso incompleto de Fusível.');
    const configure=texture=>{texture.colorSpace=THREE.SRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;return texture;};
    await Promise.all([
      ...FUSIVEL_PNG_VIEWS.flatMap(view=>Array.from({length:FUSIVEL_PNG_POSES},async(_,index)=>{
        frames.set(`${view}/${index}`,configure(await loader.loadAsync(fusivelFrameURL(view,index))));
      })),
      ...FUSIVEL_IDLE_VIEWS.flatMap(view=>Array.from({length:FUSIVEL_IDLE_POSES},async(_,index)=>{
        idleFrames.set(`${view}/${index}`,configure(await loader.loadAsync(fusivelIdleFrameURL(view,index))));
      })),
      ...FUSIVEL_CURTO_SEQUENCE.map(async([bank,index],i)=>{
        curtoFrames.set(`down/${i}`,configure(await loader.loadAsync(fusivelCurtoFrameURL(bank,index))));
      }),
      ...Object.keys(FUSIVEL_CURTO_OTHER_VIEWS).flatMap(view=>Array.from({length:FUSIVEL_CURTO_OTHER_POSES},async(_,index)=>{
        curtoFrames.set(`${view}/${index}`,configure(await loader.loadAsync(fusivelCurtoOtherFrameURL(view,index))));
      })),
      ...Array.from({length:12},async(_,index)=>{chupetaFrames.set(`down/${index}`,configure(await loader.loadAsync(fusivelChupetaFrameURL(index))));}),
      ...Array.from({length:13},async(_,index)=>{chupetaFrames.set(`right/${index}`,configure(await loader.loadAsync(fusivelChupetaRightFrameURL(index))));}),
      ...['left','up'].flatMap(view=>Array.from({length:12},async(_,index)=>{chupetaFrames.set(`${view}/${index}`,configure(await loader.loadAsync(fusivelChupetaSideFrameURL(view,index))));})),
    ]);
    return {frames,idleFrames,curtoFrames,chupetaFrames};
  })();
}

export async function installFusivelPng(rig){
  const {frames,idleFrames,curtoFrames,chupetaFrames}=await loadFrames(),{root,art}=rig;
  art.position.set(0,0,0);art.scale.set(1,1,1);
  const material=new THREE.MeshBasicMaterial({transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
  const sprite=new THREE.Mesh(new THREE.PlaneGeometry(1.7,1.7),material);sprite.position.y=.74375;art.add(sprite);
  const parts={sprite};
  for(const name of ['body','head','muzzle','tail','armR','legR','rage','mut_horn','mut_eye','mut_tail']){parts[name]=new THREE.Group();art.add(parts[name]);}
  parts.rage.visible=false;
  Object.assign(rig,{pngRig:true,id:'rat',parts,direction:'down',facing:1,artOrigin:art.position.clone(),artScale:art.scale.clone(),air:0,recoil:null,death:null,bleedTick:null,actionActive:false,expression:'neutral',frameIndex:0,frameKind:'idle'});
  rig.resetPose=()=>{art.position.copy(rig.artOrigin);art.rotation.z=0;art.scale.copy(rig.artScale);rig.air=0;};
  rig.showPose=(index,bank=frames)=>{
    const texture=bank.get(`${rig.direction}/${index}`);if(!texture)throw new Error(`Quadro inválido: ${rig.direction}/${index}`);
    if(material.map!==texture){const first=!material.map;material.map=texture;if(first)material.needsUpdate=true;}
    rig.frameIndex=index;
  };
  rig.showActionFrame=(kind,p)=>{
    rig.frameKind=kind;rig.frameProgress=p;
    if(kind==='idle'){rig.showPose(fusivelIdleFrame(p),idleFrames);return true;}
    if(kind==='curto'){rig.showPose(rig.direction==='down'?fusivelCurtoFrame(p):fusivelCurtoOtherFrame(p),curtoFrames);return true;}
    if(kind==='chupeta'&&rig.direction==='down'){rig.showPose(fusivelChupetaFrame(p),chupetaFrames);return true;}
    if(kind==='chupeta'&&rig.direction==='right'){rig.showPose(fusivelChupetaRightFrame(p),chupetaFrames);return true;}
    if(kind==='chupeta'&&(rig.direction==='left'||rig.direction==='up')){rig.showPose(fusivelChupetaSideFrame(p),chupetaFrames);return true;}
    rig.showPose(fusivelFrame(kind,p),frames);return true;
  };
  rig.setDirection=view=>{
    if(!FUSIVEL_PNG_VIEWS.includes(view))throw new Error(`Direção inválida: ${view}`);
    rig.direction=view;
    rig.showActionFrame(rig.frameKind,rig.frameProgress??0);
  };
  rig.prepareActionFrames=()=>Promise.resolve();
  rig.clearActionFrame=()=>{rig.resetPose();rig.showActionFrame('idle',0);};
  rig.onExpression=()=>{};
  rig.idlePose=time=>{rig.resetPose();if(!rig.actionActive&&!rig.moving&&!rig.death&&!rig.recoil&&!rig.bleedTick)rig.showActionFrame('idle',((time+rig.phase)%FUSIVEL_DURATIONS.idle)/FUSIVEL_DURATIONS.idle);};
  rig.locomotionPose=p=>{rig.air=movementSample('rat',p).lift;rig.showActionFrame('walk',p);art.position.y=Math.sin(p*Math.PI*4)*.022;};
  rig.updateReaction=dt=>{
    if(rig.death){rig.death.elapsed+=rig.death.ready===false?0:dt;rig.showActionFrame('death',rig.death.elapsed/FUSIVEL_DURATIONS.death);return;}
    for(const key of ['recoil','bleedTick'])if(rig[key]){const action=rig[key];action.elapsed+=action.ready===false?0:dt;rig.showActionFrame(key==='recoil'?'hit':'bleed',action.elapsed/action.duration);if(action.elapsed>=action.duration)rig[key]=null;}
  };
  rig.socketPosition=(name,target)=>{
    const side=rig.direction==='right'?1:rig.direction==='left'?-1:0;
    if(name==='tail')target.set(side?-side*.33:rig.direction==='down'?-.32:.24,.32,0);
    else if(name==='legR')target.set(side*.17,.16,0);
    else if(name==='armR')target.set(side?side*.27:.24,.45,0);
    else if(name==='muzzle')target.set(side?side*.29:.08,.63,0);
    else target.set(side*.06,name==='body'?.42:.74,0);
    root.updateMatrixWorld(true);return art.localToWorld(target);
  };
  rig.portraitMarkup=()=>'<canvas class="rabbit-png-portrait" width="128" height="128" data-fusivel-portrait role="img" aria-label="Retrato de Fusível"></canvas>';
  rig.syncPortraits=()=>{
    const nodes=document.querySelectorAll('[data-fusivel-portrait]');if(!nodes.length)return;
    const isIdle=!rig.death&&rig.frameKind==='idle';
    const isCurto=!rig.death&&rig.frameKind==='curto';
    const isChupeta=!rig.death&&rig.frameKind==='chupeta';
    const index=rig.death?7:isCurto?fusivelCurtoFrame(rig.frameProgress):isChupeta?fusivelChupetaFrame(rig.frameProgress):rig.frameIndex,key=`${isIdle?'idle':isCurto?'curto':isChupeta?'chupeta':'act'}-${index}`;
    const source=(isIdle?idleFrames:isCurto?curtoFrames:isChupeta?chupetaFrames:frames).get(`down/${index}`).image;
    for(const node of nodes)if(node.dataset.frame!==key){const ctx=node.getContext('2d');ctx.clearRect(0,0,128,128);ctx.drawImage(source,100,115,310,310,0,0,128,128);node.dataset.frame=key;}
  };
  rig.showActionFrame('idle',0);
}
