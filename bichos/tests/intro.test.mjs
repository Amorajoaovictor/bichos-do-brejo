import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { INTRO_SCENES,INTRO_DURATION,INTRO_CAST,sceneAt,captionAt,captionAlpha,actorState,shakeAt,introFrameURLs,stompsBetween } from '../dist/intro-frames.js';

test('duração total é a soma das cenas', () => {
  assert.equal(INTRO_DURATION,INTRO_SCENES.reduce((s,c)=>s+c.duration,0));
  assert.ok(INTRO_DURATION>=25&&INTRO_DURATION<=45);
});

test('sceneAt percorre as cenas em ordem e termina no título', () => {
  assert.equal(sceneAt(0).index,0);
  let start=0;
  for(const [i,scene] of INTRO_SCENES.entries()){
    assert.equal(sceneAt(start+.01).index,i);
    start+=scene.duration;
  }
  assert.equal(sceneAt(INTRO_DURATION).title,true);
  assert.equal(sceneAt(INTRO_DURATION+5).title,true);
});

test('legendas aparecem dentro da janela e somem no título', () => {
  assert.equal(captionAt(1),'Eles tinham uma casa.');
  assert.equal(captionAt(0),'');
  assert.equal(captionAt(INTRO_DURATION+1),'');
  assert.equal(captionAlpha(0),0);
  assert.ok(captionAlpha(2)>.99);
  for(const scene of INTRO_SCENES)for(const [from,to] of scene.captions)assert.ok(from<to&&to<=scene.duration);
});

test('todo bicho tem trilha em toda cena e começa com vista válida', () => {
  for(const scene of INTRO_SCENES)for(const id of Object.keys(INTRO_CAST)){
    const track=scene.actors[id];assert.ok(track?.length,`${scene.id}/${id}`);
    for(const [t,, ,kind,view] of track){
      assert.ok(t>=0&&t<=scene.duration);
      assert.ok(['right','left','down','up'].includes(view));
      assert.ok(['idle','walk','hit'].includes(kind));
    }
  }
});

test('bichos andam para a direita, rumo à casa, na estrada', () => {
  const road=INTRO_SCENES.find(s=>s.id==='estrada');
  for(const id of Object.keys(INTRO_CAST)){
    const a=actorState(road,id,0),b=actorState(road,id,road.duration);
    assert.ok(b.x>a.x);assert.equal(b.view,'right');assert.equal(b.kind,'walk');
  }
});

test('pisada faz os bichos se encolherem e treme a tela', () => {
  const scene=INTRO_SCENES.find(s=>s.stomps);
  const t=scene.stomps[0]+.05;
  assert.equal(actorState(scene,'rabbit',t).kind,'hit');
  assert.ok(shakeAt(scene,t)>.5);
  assert.equal(shakeAt(scene,scene.stomps[0]-.1),0);
});

test('todos os quadros usados existem em art/', () => {
  const urls=introFrameURLs();
  assert.ok(urls.length>10);
  for(const url of urls){
    const path=fileURLToPath(new URL('..'+url,import.meta.url));
    assert.ok(existsSync(path),url);
  }
});

test('câmera dos quadros parados vai do início ao fim sem sair do desenho', async () => {
  const { panelCamera,INTRO_PANEL_CAMERA } = await import('../dist/intro-frames.js');
  for(const scene of INTRO_SCENES){
    assert.ok(INTRO_PANEL_CAMERA[scene.id],scene.id);
    const a=panelCamera(scene.id,0),b=panelCamera(scene.id,1);
    assert.deepEqual([a.zoom,a.focus],INTRO_PANEL_CAMERA[scene.id].filter((_,i)=>i%2===0));
    assert.deepEqual([b.zoom,b.focus],INTRO_PANEL_CAMERA[scene.id].filter((_,i)=>i%2===1));
    assert.ok(a.zoom>=1&&b.zoom>=1);
  }
});

test('vídeos da abertura existem, são de cenas reais e seguem o relógio da cena', async () => {
  const { INTRO_VIDEOS,INTRO_PANEL_CAMERA,videoCamera,introVideoURL,introVideoTime,introVideoDrift } = await import('../dist/intro-frames.js');
  const ids=INTRO_SCENES.map(scene=>scene.id);
  for(const [id,video] of Object.entries(INTRO_VIDEOS)){
    assert.ok(ids.includes(id),id);
    if(video.camera)assert.ok(INTRO_PANEL_CAMERA[id],id);
    else assert.ok(video.focus>=0&&video.focus<=1,id);
    const cam=videoCamera(id,.5);
    assert.ok(cam.zoom>=1&&cam.focus>=0&&cam.focus<=1,id);
    const path=fileURLToPath(new URL('..'+introVideoURL(id),import.meta.url));
    assert.ok(existsSync(path),introVideoURL(id));
  }
  assert.equal(introVideoURL('cena-que-nao-existe'),null);
  assert.equal(introVideoTime(3,7.04),3);
  assert.equal(introVideoTime(-1,7.04),0);
  assert.ok(Math.abs(introVideoTime(9,7.04)-6.99)<1e-9); // para no último quadro
  assert.equal(introVideoTime(2,NaN),2); // duração ainda desconhecida
  assert.equal(introVideoDrift(3,3.1),false);
  assert.equal(introVideoDrift(3,3.5),true);
});

test('pisões da abertura disparam som só ao cruzar o instante, nunca ao pular', () => {
  const start=INTRO_SCENES.slice(0,INTRO_SCENES.findIndex(s=>s.stomps)).reduce((a,s)=>a+s.duration,0);
  const scene=INTRO_SCENES.find(s=>s.stomps);
  assert.equal(scene.stomps.length,2);
  const g=start+scene.stomps[0];
  assert.deepEqual(stompsBetween(g-.02,g+.01),[g]);
  assert.deepEqual(stompsBetween(g,g+.02),[]);
  assert.deepEqual(stompsBetween(0,INTRO_DURATION),[]);
});
