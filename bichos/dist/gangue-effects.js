import * as THREE from 'three';

const oilMaterial=(color,opacity)=>new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthTest:false,depthWrite:false,side:THREE.DoubleSide});

export function createGangueEffects(scene,camera,tiles){
  const puddles=new Map(),blasts=[],sweeps=[];
  const tileMesh=cell=>tiles.find(item=>item.userData.col===cell.col&&item.userData.row===cell.row);
  const world=cell=>{
    const tile=tileMesh(cell)?.userData;
    if(!tile)throw new Error('Óleo fora da malha.');
    return new THREE.Vector3(tile.x,0,tile.z);
  };
  function dispose(group){group.traverse(node=>{if(node.isMesh){node.geometry.dispose();node.material.dispose();}});scene.remove(group);}
  function shape(radius,seed=0){
    const path=new THREE.Shape();
    for(let i=0;i<20;i++){
      const angle=i*Math.PI/10,variation=1+.09*Math.sin(i*2.7+seed)+.055*Math.cos(i*5.2+seed);
      const x=Math.cos(angle)*radius*variation,y=Math.sin(angle)*radius*.72*variation;
      if(i===0)path.moveTo(x,y);else path.lineTo(x,y);
    }
    path.closePath();return new THREE.ShapeGeometry(path);
  }
  function makePuddle(oil){
    const root=new THREE.Group();root.position.copy(world(oil.cell));root.position.y=.042;root.rotation.x=-Math.PI/2;
    const edge=new THREE.Mesh(shape(.61,Number(oil.id.split('-').at(-1))),oilMaterial('#b28b4b',.94));edge.renderOrder=600000;root.add(edge);
    const body=new THREE.Mesh(shape(.51,Number(oil.id.split('-').at(-1))),oilMaterial('#191b24',.9));body.position.z=.002;body.renderOrder=600001;root.add(body);
    const shine=new THREE.Mesh(new THREE.RingGeometry(.34,.39,32,1,Math.PI*.7,Math.PI*.42),oilMaterial('#b4a77a',.8));
    shine.scale.set(1,.69,1);shine.position.z=.004;shine.renderOrder=600002;root.add(shine);
    scene.add(root);return root;
  }
  function sync(oil){
    const active=new Set(oil.map(item=>item.id));
    for(const [id,root] of puddles)if(!active.has(id)){dispose(root);puddles.delete(id);}
    for(const item of oil)if(!puddles.has(item.id))puddles.set(item.id,makePuddle(item));
  }
  function explode(cell){
    const center=world(cell),group=new THREE.Group();
    group.position.copy(center);group.position.y=.64;group.quaternion.copy(camera.quaternion);
    const glow=new THREE.Mesh(new THREE.CircleGeometry(.72,32),oilMaterial('#ffd569',.7));glow.renderOrder=2500200;group.add(glow);
    for(let i=0;i<12;i++){
      const angle=i*Math.PI/6,radius=.45+(i%3)*.11;
      const shard=new THREE.Mesh(new THREE.CircleGeometry(.17+(i%2)*.06,3),oilMaterial(i%3?'#f48732':'#ffdf78',.94));
      shard.position.set(Math.cos(angle)*radius,Math.sin(angle)*radius,0);shard.rotation.z=angle-Math.PI/2;shard.renderOrder=2500201+i;group.add(shard);
    }
    scene.add(group);
    const ring=new THREE.Mesh(new THREE.RingGeometry(.2,.27,40),oilMaterial('#ffbe50',.8));ring.rotation.x=-Math.PI/2;ring.position.set(center.x,.058,center.z);ring.renderOrder=900000;scene.add(ring);
    blasts.push({group,ring,elapsed:0,duration:.68});
  }
  function sweep(originCell,direction,arcCells=[]){
    const origin=tileMesh(originCell)?.userData;
    if(!origin)return;
    const pads=new THREE.Group();
    for(const cell of arcCells){
      const mesh=tileMesh(cell);if(!mesh)continue;
      const pad=new THREE.Mesh(mesh.geometry.clone(),oilMaterial('#e88743',.46));
      pad.rotation.x=-Math.PI/2;pad.position.set(mesh.userData.x,.038,mesh.userData.z);pad.scale.setScalar(.93);pad.renderOrder=850000;
      pads.add(pad);
    }
    scene.add(pads);
    const slash=new THREE.Group();
    const front=tileMesh({col:originCell.col+direction.dc,row:originCell.row+direction.dr})?.userData;
    const dx=front?front.x-origin.x:direction.dc,dz=front?front.z-origin.z:direction.dr;
    const yaw=Math.atan2(-dz,dx);
    slash.position.set(origin.x,.42,origin.z);slash.rotation.x=-Math.PI/2;slash.rotation.z=yaw;
    const outer=new THREE.Mesh(new THREE.RingGeometry(.68,1.22,32,1,-Math.PI*.44,Math.PI*.88),oilMaterial('#ffd584',.82));
    outer.renderOrder=2500150;slash.add(outer);
    const core=new THREE.Mesh(new THREE.RingGeometry(.82,1.06,32,1,-Math.PI*.38,Math.PI*.76),oilMaterial('#fff3cf',.9));
    core.position.z=.002;core.renderOrder=2500151;slash.add(core);
    scene.add(slash);
    sweeps.push({pads,slash,elapsed:0,duration:.46});
  }
  function tick(dt){
    for(let i=blasts.length-1;i>=0;i--){
      const blast=blasts[i];blast.elapsed+=dt;
      const p=Math.min(1,blast.elapsed/blast.duration),fade=Math.max(0,1-p);
      blast.group.scale.setScalar(.36+p*1.65);
      for(const node of blast.group.children)node.material.opacity=(node===blast.group.children[0]?.7:.94)*fade;
      blast.ring.scale.setScalar(1+p*5);blast.ring.material.opacity=.8*fade;
      if(p===1){dispose(blast.group);dispose(blast.ring);blasts.splice(i,1);}
    }
    for(let i=sweeps.length-1;i>=0;i--){
      const item=sweeps[i];item.elapsed+=dt;
      const p=Math.min(1,item.elapsed/item.duration),fade=Math.max(0,1-p);
      item.slash.scale.setScalar(.86+p*.28);
      item.slash.children[0].material.opacity=.82*fade;
      item.slash.children[1].material.opacity=.9*fade*fade;
      for(const pad of item.pads.children)pad.material.opacity=.46*fade;
      if(p===1){dispose(item.pads);dispose(item.slash);sweeps.splice(i,1);}
    }
  }
  function clear(){
    sync([]);
    for(const blast of blasts){dispose(blast.group);dispose(blast.ring);}blasts.length=0;
    for(const item of sweeps){dispose(item.pads);dispose(item.slash);}sweeps.length=0;
  }
  return {sync,explode,sweep,tick,clear};
}
