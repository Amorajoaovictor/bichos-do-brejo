import puppeteer from 'file:///C:/Users/user/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const output=new URL('./fusivel-review/',import.meta.url);
await mkdir(output,{recursive:true});

const browser=await puppeteer.launch({
  executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless:true,
  args:['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'],
});

try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.stack??error.message));
  page.on('response',response=>{if(response.status()>=400&&!response.url().endsWith('/favicon.ico'))errors.push(`${response.status()} ${response.url()}`);});
  await page.setViewport({width:1280,height:860,deviceScaleFactor:1});
  await page.evaluateOnNewDocument(()=>{
    localStorage.removeItem('brejo.fusivel.run.v1');
    const context=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,options){return context.call(this,kind,kind.startsWith('webgl')?{...options,preserveDrawingBuffer:true}:options);};
    window.requestAnimationFrame=callback=>{window.__frame=callback;return 1;};
    window.step=seconds=>{window.__now??=performance.now();for(let i=0,n=Math.ceil(seconds*120);i<n;i++){window.__now+=seconds/n*1000;window.__frame?.(window.__now);}};
  });

  await page.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle0'});
  await page.waitForFunction(()=>window.brejo,{timeout:15000});
  await page.evaluate(()=>window.step(.05));

  const initial=await page.evaluate(()=>{
    const r=brejo.rigs[1],c=brejo.battle.combat;
    let meshes=0;r.art.traverse(o=>{if(o.isMesh)meshes++;});
    return {
      pngRig:r.pngRig,
      meshes,
      src:r.parts.sprite.material.map.image.src,
      currentId:c.current.id,
      unlockedCount:c.unlockedRatSkills.length,
      unlocked:[...c.unlockedRatSkills],
      visibleCards:[...document.querySelectorAll('.attack-card:not([hidden])')].length,
    };
  });
  assert.equal(initial.pngRig,true);
  assert.equal(initial.meshes,1);
  assert.match(initial.src,/fusivel\/idle-v2\/quadros\/(down|right|left|up)-\d\d\.png/);
  assert.equal(initial.currentId,'rat');
  assert.equal(initial.unlockedCount,1);
  assert.equal(initial.visibleCards,2); // Basic + 1 random unlocked skill
  await page.evaluate(()=>window.step(.5));
  const afterHalfSec=await page.evaluate(()=>({
    frameIndex:brejo.rigs[1].frameIndex,
    src:brejo.rigs[1].parts.sprite.material.map.image.src,
  }));
  assert.notEqual(afterHalfSec.src,initial.src);
  await page.screenshot({path:fileURLToPath(new URL('combate-inicio.png',output))});

  // Unlock 1 random skill by winning encounter 0 and moving to Rosnaldo, then test all 5 unlocked in HUD
  await page.evaluate(()=>{
    const c=brejo.battle.combat;
    for(const e of c.enemies)e.hp=0;
    c.checkOutcome();
    brejo.battle.render();
  });
  await page.evaluate(()=>window.step(.05));
  const outcome=await page.evaluate(()=>({
    hidden:document.getElementById('outcome').hidden,
    unlockText:document.getElementById('outcome-unlock').textContent,
    unlockedCount:brejo.battle.combat.unlockedRatSkills.length,
  }));
  assert.equal(outcome.hidden,false);
  assert.equal(outcome.unlockedCount,2);
  assert.match(outcome.unlockText,/Nova gambiarra liberada para Fusível/);
  await page.screenshot({path:fileURLToPath(new URL('vitoria-unlock.png',output))});

  await page.click('#next-encounter');
  await page.evaluate(()=>window.step(.05));
  const nextState=await page.evaluate(()=>{
    const c=brejo.battle.combat;
    return {
      encounterIndex:brejo.battle.encounterIndex,
      unlockedCount:c.unlockedRatSkills.length,
      visibleCards:[...document.querySelectorAll('.attack-card:not([hidden])')].length,
    };
  });
  assert.equal(nextState.encounterIndex,1);
  assert.equal(nextState.unlockedCount,2);
  assert.equal(nextState.visibleCards,3); // Basic + 2 unlocked skills
  await page.screenshot({path:fileURLToPath(new URL('rosnaldo-2skills.png',output))});

  // Verify 5-skill layout & casting Estouro de Fusível
  await page.evaluate(()=>{
    const c=brejo.battle.combat;
    while(c.unlockedRatSkills.length<5)c.unlockRandomRatSkill();
    c.current.cell={col:4,row:4};
    brejo.battle.render();
  });
  await page.evaluate(()=>window.step(.05));
  const fullKit=await page.evaluate(()=>({
    visibleCards:[...document.querySelectorAll('.attack-card:not([hidden])')].length,
    multiSkill:document.querySelector('.attack-cards').classList.contains('multi-skill'),
  }));
  assert.equal(fullKit.visibleCards,6); // Basic + 5 skills
  assert.equal(fullKit.multiSkill,true);
  await page.screenshot({path:fileURLToPath(new URL('cinco-skills.png',output))});

  // Preview page and Roster page
  await page.goto('http://127.0.0.1:4173/art/fusivel/png-v1/index.html',{waitUntil:'networkidle0'});
  await page.select('#action','dente');await page.click('#pause');
  await page.screenshot({path:fileURLToPath(new URL('preview-fusivel.png',output))});

  await page.goto('http://127.0.0.1:4173/art/personagens/index.html#fusivel',{waitUntil:'networkidle0'});
  await page.screenshot({path:fileURLToPath(new URL('elenco-fusivel.png',output))});

  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({initial,outcome,nextState,fullKit,errors},null,2));
}finally{
  await browser.close();
}
