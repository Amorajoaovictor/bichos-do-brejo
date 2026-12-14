import * as THREE from 'three';
import { GANGUE } from './encounters.js';

const views=['right','left','down','up'];
const bank=new Map();
const base='/art/gangue-do-barril-furado/';
const clamp=p=>Math.max(0,Math.min(1,p));
const frame=(p,count)=>Math.min(count-1,Math.floor(clamp(p)*count));
export const gangueBottleTexture=()=>bank.get('gole-seco/png-v1/quadros/arremesso/right-2.png');

let loading;
export function prepareGangueFrames(){
  if(loading)return loading;
  const loader=new THREE.TextureLoader();
  const files=[];
  for(const member of GANGUE)for(const view of views){
    const actions=member.kind==='pavio'
      ? [['repouso',8],['caminhada',8],['manuseio',8],['reacao',8],['derrota',8],['desarme',8]]
      : [['acoes',8],...(member.kind==='gole-seco'?[['arremesso',6]]:member.kind==='brutus'?[['tacada',6]]:[])];
    for(const [action,count] of actions)for(let i=0;i<count;i++)files.push(`${member.kind}/png-v1/quadros/${action}/${view}-${i}.png`);
  }
  for(const phase of ['preparo','disparo','recuperacao'])for(let i=0;i<4;i++)files.push(`pavio/png-v1/quadros/rajada/right-${phase}-${i}.png`);
  loading=Promise.all(files.map(async file=>{
    const texture=await loader.loadAsync(base+file);
    texture.colorSpace=THREE.SRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;
    bank.set(file,texture);
  })).catch(error=>{loading=null;throw error;});
  return loading;
}

export function createGangue(scene,camera,tiles,viewport){
  return GANGUE.map(member=>{
    const cell=tiles.find(tile=>tile.userData.col===member.spawn.col&&tile.userData.row===member.spawn.row)?.userData;
    if(!cell)throw new Error(`${member.name} precisa de uma casa no beco.`);
    const root=new THREE.Group();root.position.set(cell.x,.08,cell.z);root.quaternion.copy(camera.quaternion);scene.add(root);
    const art=new THREE.Group();art.position.y=.58;root.add(art);
    const material=new THREE.MeshBasicMaterial({transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
    const plane=new THREE.Mesh(new THREE.PlaneGeometry(1.8,1.8),material);art.add(plane);
    const muzzle=member.kind==='pavio'?new THREE.Group():null;
    if(muzzle){
      const star=new THREE.Shape();
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6,r=i%2?.09:.21,x=Math.cos(a)*r,y=Math.sin(a)*r;
        if(i===0)star.moveTo(x,y);else star.lineTo(x,y);
      }
      star.closePath();
      muzzle.add(new THREE.Mesh(new THREE.ShapeGeometry(star),new THREE.MeshBasicMaterial({color:'#ff9134',transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide})));
      const core=new THREE.Mesh(new THREE.CircleGeometry(.085,16),new THREE.MeshBasicMaterial({color:'#ffe4a0',transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide}));core.position.z=.001;muzzle.add(core);
      muzzle.visible=false;art.add(muzzle);
    }
    const rage=new THREE.Group();rage.visible=false;art.add(rage);
    const hit=new THREE.Mesh(new THREE.PlaneGeometry(1.1,1.4),new THREE.MeshBasicMaterial({visible:false,side:THREE.DoubleSide}));hit.position.y=.65;hit.userData.enemy=member.id;root.add(hit);
    const floor=new THREE.Mesh(new THREE.RingGeometry(.48,.53,4),new THREE.MeshBasicMaterial({color:'#a96d60',transparent:true,opacity:.4,depthWrite:false}));
    floor.rotation.x=-Math.PI/2;floor.rotation.z=Math.PI/4;scene.add(floor);
    const shadow=new THREE.Mesh(new THREE.CircleGeometry(1,32),new THREE.MeshBasicMaterial({color:'#08131f',transparent:true,opacity:.3,depthWrite:false}));
    shadow.rotation.x=-Math.PI/2;shadow.scale.set(.32,.2,1);scene.add(shadow);
    const label=document.createElement('div');label.className='creature-label enemy-label';label.textContent=member.name;document.getElementById('labels').append(label);
    const rig={id:member.id,kind:member.kind,pngRig:true,definition:{...member,health:member.maxHp},root,art,muzzle,parts:{rage},hit,floor,shadow,label,cell:{...cell},cells:[cell],direction:'left',artOrigin:art.position.clone(),artScale:art.scale.clone(),recoil:null,death:null,bleedTick:null,moving:null,actionActive:false};
    const path=(action,index,view=rig.direction)=>`${member.kind}/png-v1/quadros/${action}/${view}-${index}.png`;
    rig.resetPose=()=>{art.position.copy(rig.artOrigin);art.rotation.z=0;art.scale.copy(rig.artScale);};
    rig.showActionFrame=(kind,p)=>{
      if(kind==='gangAttack')kind='attack';
      if(kind==='gangReload')kind='reload';
      let file;
      if(member.kind==='pavio'){
        if(kind==='attack'&&rig.direction==='right'){
          const stage=p<.34?'preparo':p<.66?'disparo':'recuperacao';
          const part=stage==='preparo'?p/.34:stage==='disparo'?(p-.34)/.32:(p-.66)/.34;
          file=`pavio/png-v1/quadros/rajada/right-${stage}-${frame(part,4)}.png`;
        }else if(kind==='attack'){
          const pose=p<.28?0:p<.42?6:p<.78?7:p<.9?6:0;
          file=path('manuseio',pose);
          muzzle.position.set(...({left:[-.43,-.27,0],down:[.39,-.29,0],up:[.4,-.19,0]}[rig.direction]));
          muzzle.visible=(p>=.44&&p<.51)||(p>=.60&&p<.67);
        }else file=path(kind==='walk'?'caminhada':kind==='hit'||kind==='bleed'?'reacao':kind==='death'?'derrota':kind==='reload'?'manuseio':'repouso',frame(p,8));
        if(kind!=='attack'||rig.direction==='right')muzzle.visible=false;
      }else if(member.kind==='brutus'&&kind==='attack'){
        const pose=p<.18?0:p<.42?1:p<.58?2:p<.76?3:p<.9?4:5;
        file=path('tacada',pose);
      }else{
        const index=kind==='walk'?2+frame(p,2):kind==='hit'||kind==='bleed'?6:kind==='death'?7:kind==='attack'?4+frame(p,2):frame(p,2);
        file=member.kind==='gole-seco'&&kind==='attack'?path('arremesso',p<.5?Math.min(3,Math.floor(p*8)):p<.86?4:5):path('acoes',index);
      }
      const texture=bank.get(file);
      if(material.map!==texture){material.map=texture;material.needsUpdate=true;}
      return !!texture;
    };
    rig.setDirection=view=>{rig.direction=view;rig.showActionFrame('idle',0);};
    rig.clearActionFrame=()=>{if(!rig.death)rig.showActionFrame('idle',0);};
    rig.focus=on=>{floor.material.color.set(on?'#f1ca78':'#a96d60');floor.material.opacity=on?.9:.4;};
    rig.socketPosition=(name,target)=>{
      const side=rig.direction==='right'?1:rig.direction==='left'?-1:0;
      target.set(name==='armR'?side*.4:0,name==='armR'?.55:.75,0);root.updateMatrixWorld(true);return root.localToWorld(target);
    };
    const projected=new THREE.Vector3();
    rig.update=(time,dt)=>{
      rig.resetPose();
      if(rig.death){rig.death.elapsed+=dt;rig.showActionFrame('death',Math.min(1,rig.death.elapsed/.9));}
      else if(rig.recoil||rig.bleedTick){const event=rig.recoil??rig.bleedTick;event.elapsed+=dt;rig.showActionFrame(rig.recoil?'hit':'bleed',Math.min(1,event.elapsed/event.duration));if(event.elapsed>=event.duration){rig.recoil=null;rig.bleedTick=null;}}
      else if(!rig.actionActive)rig.showActionFrame(rig.moving?'walk':'idle',(time%(.72))/.72);
      plane.renderOrder=1000000+Math.round((root.position.z*.88+root.position.x*.47)*100)*1000;
      if(muzzle)for(const mesh of muzzle.children)mesh.renderOrder=plane.renderOrder+50;
      floor.position.set(root.position.x,.029,root.position.z);shadow.position.set(root.position.x,.025,root.position.z);
      projected.copy(root.position);projected.y+=1.48*root.scale.y;projected.project(camera);label.hidden=!root.visible;
      label.style.left=`${(projected.x*.5+.5)*viewport.clientWidth}px`;label.style.top=`${(-projected.y*.5+.5)*viewport.clientHeight-2}px`;
    };
    rig.showActionFrame('idle',0);return rig;
  });
}
