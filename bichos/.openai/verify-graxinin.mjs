import puppeteer from 'file:///C:/Users/user/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const output=new URL('./graxinin-review/',import.meta.url);await mkdir(output,{recursive:true});
const browser=await puppeteer.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.stack??error.message));
  page.on('response',response=>{if(response.status()>=400&&!response.url().endsWith('/favicon.ico'))errors.push(`${response.status()} ${response.url()}`);});
  await page.setViewport({width:1280,height:860,deviceScaleFactor:1});
  await page.evaluateOnNewDocument(()=>{
    const context=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,options){return context.call(this,kind,kind.startsWith('webgl')?{...options,preserveDrawingBuffer:true}:options);};
    window.requestAnimationFrame=callback=>{window.__frame=callback;return 1;};
    window.step=seconds=>{window.__now??=performance.now();for(let i=0,n=Math.ceil(seconds*120);i<n;i++){window.__now+=seconds/n*1000;window.__frame?.(window.__now);}};
  });
  await page.goto('http://127.0.0.1:4173/?encontro=rosnaldo',{waitUntil:'networkidle0'});
  try{await page.waitForFunction(()=>window.brejo,{timeout:15000});}
  catch(error){console.error('Carregamento falhou:',errors,await page.$eval('#loading',node=>node.textContent).catch(()=>''),await page.url());throw error;}
  await page.evaluate(()=>window.step(.05));
  const art=await page.evaluate(async()=>{
    const r=brejo.rigs[2],{setDirection}=await import('/facing.js'),views=[];
    for(const direction of ['down','right','left','up']){setDirection(r,direction);r.setCarried(null);r.showActionFrame('idle',0);views.push({direction,url:r.parts.sprite.material.map.image.src});}
    setDirection(r,'down');r.setCarried('can');r.showActionFrame('idle',0);
    let meshes=0;r.art.traverse(object=>{if(object.isMesh)meshes++;});
    return {png:r.pngRig,meshes,views};
  });
  assert.equal(art.png,true);assert.equal(art.meshes,1);
  for(const view of art.views)assert.match(view.url,new RegExp(`graxinin/png-v1/quadros/${view.direction}-08\\.png`));
  await page.screenshot({path:fileURLToPath(new URL('combate.png',output))});
  const pickup=await page.evaluate(()=>{
    const c=brejo.battle.combat;
    while(c.current.id!=='raccoon')c.advance();
    c.current.carried=null;c.attacksRemaining=0;brejo.state.selected=2;brejo.battle.render();
    const candidate=c.props.find(p=>c.canScavenge(p.id).ok);
    if(!candidate)return null;
    brejo.battle.chooseAction('attack');
    const point=brejo.environment.views.get(candidate.id).root.position.clone();point.y=.26;point.project(brejo.camera);
    const rect=document.getElementById('viewport').getBoundingClientRect();
    return {id:candidate.id,x:rect.left+(point.x*.5+.5)*rect.width,y:rect.top+(-point.y*.5+.5)*rect.height};
  });
  assert.ok(pickup,'um item alcançável deve estar disponível');
  await page.mouse.click(pickup.x,pickup.y);
  assert.equal(await page.evaluate(()=>brejo.battle.combat.environmentAction?.kind),'pickup');
  await page.evaluate(()=>window.step(3));
  const state=await page.evaluate(()=>{const c=brejo.battle.combat,r=brejo.rigs[2];return {carried:c.current.carried?.kind,attacks:c.attacksRemaining,bonus:c.bonusRemaining,busy:brejo.battle.busy,frame:r.frameIndex};});
  assert.ok(['rock','can','bottle'].includes(state.carried));assert.equal(state.attacks,1);assert.equal(state.bonus,1);assert.equal(state.busy,false);assert.equal(state.frame,10);
  await page.screenshot({path:fileURLToPath(new URL('coleta.png',output))});
  await page.goto('http://127.0.0.1:4173/art/graxinin/png-v1/index.html',{waitUntil:'networkidle0'});
  await page.select('#view','left');await page.select('#carried','empty');await page.click('#pause');
  await page.screenshot({path:fileURLToPath(new URL('perfil-esquerdo.png',output))});
  await page.goto('http://127.0.0.1:4173/?encontro=gangue',{waitUntil:'networkidle0'});
  await page.waitForFunction(()=>window.brejo,{timeout:30000});
  const alley=await page.evaluate(()=>({props:brejo.battle.combat.props.length,views:brejo.environment.views.size,kind:new Set(brejo.battle.combat.props.map(p=>p.kind)).size}));
  assert.equal(alley.props,8);assert.ok(alley.views>=8);assert.equal(alley.kind,3);
  await page.screenshot({path:fileURLToPath(new URL('beco.png',output))});
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({art,pickup,state,alley,errors},null,2));
}finally{await browser.close();}
