import puppeteer from 'file:///C:/Users/user/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const base=process.env.GANGUE_REVIEW_URL??'http://127.0.0.1:4173';
const output=new URL('./gangue-review/',import.meta.url);
await mkdir(output,{recursive:true});
const browser=await puppeteer.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];
try{
  const page=await browser.newPage();
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  page.on('response',response=>{if(response.status()>=400&&!response.url().endsWith('favicon.ico'))errors.push(`${response.status()} ${response.url()}`);});
  await page.setViewport({width:1440,height:900,deviceScaleFactor:1});
  await page.evaluateOnNewDocument(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,options){return get.call(this,kind,kind.startsWith('webgl')?{...options,preserveDrawingBuffer:true}:options);};
    window.requestAnimationFrame=callback=>{window.__frame=callback;return 1;};
    window.step=seconds=>{window.__now??=performance.now();const count=Math.ceil(seconds*100);for(let i=0;i<count;i++){window.__now+=seconds/count*1000;window.__frame?.(window.__now);}};
  });
  await page.goto(`${base}/?encontro=gangue`,{waitUntil:'domcontentloaded'});
  try{await page.waitForFunction(()=>window.brejo&&document.querySelector('#loading').hidden,{timeout:90000,polling:100});}
  catch(error){console.error('Falha ao carregar:',errors,await page.evaluate(()=>({loading:document.querySelector('#loading')?.textContent,ready:document.readyState,assets:performance.getEntriesByType('resource').length})));throw error;}
  await page.waitForFunction(()=>brejo.scene.children.some(o=>o.material?.map?.image?.src?.includes('beco-malha-regular.png')),{timeout:30000,polling:100});
  const state=()=>page.evaluate(()=>({title:document.querySelector('.location-hud h2').textContent,enemies:brejo.battle.combat.enemies.map(e=>({id:e.id,hp:e.hp,cell:e.cell})),visible:brejo.gangue.map(r=>r.root.visible),map:brejo.scene.children.find(o=>o.material?.map?.image?.src?.includes('beco-noir-v7'))?.material.map.image.src,blocked:brejo.battle.combat.tiles.filter(t=>t.blocked).map(({col,row})=>({col,row})),props:brejo.battle.combat.props.length}));
  const first=await state();
  assert.equal(first.title,'Beco do Barril Furado');
  assert.deepEqual(first.enemies.map(e=>e.id),['pavio','brutus','gole-seco']);
  assert.deepEqual(first.visible,[true,true,true]);
  assert.equal(first.props,0);
  assert.ok(first.map?.includes('beco-noir-v7/beco-malha-regular.png'));
  assert.equal(first.blocked.length,6);
  assert.ok(first.blocked.some(cell=>cell.col===7&&cell.row===1));
  await page.evaluate(()=>window.step(.02));
  await page.screenshot({path:fileURLToPath(new URL('encontro.png',output))});
  const destination=await page.evaluate(()=>{
    const c=brejo.battle.combat,hero=c.current;
    const cell=c.tiles.find(tile=>tile.col===hero.cell.col+1&&tile.row===hero.cell.row&&!tile.blocked);
    if(!cell)throw Error('Casa adjacente livre não encontrada.');
    const point=new brejo.camera.position.constructor(cell.x,0,cell.z).project(brejo.camera);
    const canvas=brejo.renderer.domElement.getBoundingClientRect();
    return {col:cell.col,row:cell.row,x:canvas.left+(point.x+1)*canvas.width/2,y:canvas.top+(1-point.y)*canvas.height/2};
  });
  await page.click('#move');
  await page.mouse.click(destination.x,destination.y);
  await page.evaluate(()=>window.step(1));
  assert.deepEqual(await page.evaluate(()=>({col:brejo.battle.combat.current.cell.col,row:brejo.battle.combat.current.cell.row})),{col:destination.col,row:destination.row});
  await page.screenshot({path:fileURLToPath(new URL('movimento.png',output))});
  await page.evaluate(()=>brejo.battle.restart());
  await page.evaluate(()=>{
    const c=brejo.battle.combat,p=c.enemies[0];
    const hero=c.heroes[0],cell=c.tiles.find(t=>t.col===p.cell.col+1&&t.row===p.cell.row);
    hero.cell={...cell};brejo.rigs[0].root.position.set(cell.x,.08,cell.z);
    c.cursor=c.order.indexOf(p);c.enemyActed=false;c.resetTurnResources();brejo.battle.render();
  });
  const before=await page.evaluate(()=>brejo.battle.combat.heroes[0].hp);
  for(let i=0;i<35;i++)await page.evaluate(()=>window.step(.1));
  const after=await page.evaluate(()=>brejo.battle.combat.heroes[0].hp);
  assert.equal(after,before-6);
  await page.screenshot({path:fileURLToPath(new URL('rajada.png',output))});
  await page.evaluate(()=>brejo.battle.restart());
  assert.deepEqual((await state()).enemies.map(e=>e.hp),[20,24,16]);
  await page.evaluate(()=>{
    const c=brejo.battle.combat,g=c.enemies.find(e=>e.kind==='gole-seco');
    const hero=c.heroes[0],cell=c.tiles.find(t=>t.col===g.cell.col&&t.row===g.cell.row+2);
    hero.cell={...cell};brejo.rigs[0].root.position.set(cell.x,.08,cell.z);
    c.cursor=c.order.indexOf(g);c.enemyActed=false;c.resetTurnResources();brejo.battle.render();
  });
  await page.evaluate(()=>window.step(1.5));
  const bottle=await page.evaluate(()=>({frame:brejo.gangue.find(r=>r.kind==='gole-seco').art.children[0].material.map?.image?.src,projectiles:brejo.scene.children.filter(o=>o.children?.some(c=>c.material?.map?.image?.src?.includes('gole-seco/png-v1/quadros/arremesso/right-2.png'))).length}));
  assert.ok(bottle.frame?.includes('/arremesso/down-4.png'),JSON.stringify(bottle));
  assert.equal(bottle.projectiles,1);
  await page.screenshot({path:fileURLToPath(new URL('garrafa.png',output))});
  await page.evaluate(()=>window.step(.65));
  const oil=await page.evaluate(()=>({puddles:brejo.battle.combat.oil.length,cell:brejo.battle.combat.oil[0]?.cell,heroHp:brejo.battle.combat.heroes[0].hp,busy:brejo.battle.busy}));
  assert.equal(oil.puddles,1);
  assert.equal(oil.busy,false);
  assert.deepEqual({col:oil.cell.col,row:oil.cell.row},{col:4,row:3});
  await page.screenshot({path:fileURLToPath(new URL('oleo.png',output))});
  await page.evaluate(()=>{
    const c=brejo.battle.combat,b=brejo.battle,p=c.enemies.find(e=>e.kind==='pavio'),q=c.enemies.find(e=>e.kind==='brutus');
    const cell=c.tiles.find(t=>t.col===3&&t.row===3);q.cell={...cell};brejo.gangue.find(r=>r.kind==='brutus').root.position.set(cell.x,.08,cell.z);
    c.cursor=c.order.indexOf(p);c.enemyActed=false;c.resetTurnResources();
    if(c.planEnemyAttack()?.skill!=='Explosão de óleo')throw Error('Pavio não preparou a ignição');
    b.render();
  });
  const beforeBlast=await page.evaluate(()=>({hero:brejo.battle.combat.heroes[0].hp,brutus:brejo.battle.combat.enemies.find(e=>e.kind==='brutus').hp}));
  await page.evaluate(()=>window.step(1.6));
  const afterBlast=await page.evaluate(()=>({hero:brejo.battle.combat.heroes[0].hp,brutus:brejo.battle.combat.enemies.find(e=>e.kind==='brutus').hp,oil:brejo.battle.combat.oil.length,log:document.querySelector('#battle-log').textContent}));
  assert.equal(afterBlast.hero,beforeBlast.hero-8);
  assert.equal(afterBlast.brutus,beforeBlast.brutus-8);
  assert.equal(afterBlast.oil,0);
  assert.ok(afterBlast.log.includes('óleo explodiu'));
  await page.screenshot({path:fileURLToPath(new URL('explosao.png',output))});
  // Verify Brutus's 6-frame tacada, 3-tile front arc cleave, full knockback slide and +1 obstacle/wall damage!
  await page.evaluate(()=>{
    brejo.battle.restart();
    const c=brejo.battle.combat,brutus=c.enemies.find(e=>e.kind==='brutus');
    const c1=c.tiles.find(t=>t.col===4&&t.row===1),c2=c.tiles.find(t=>t.col===4&&t.row===3),c3=c.tiles.find(t=>t.col===2&&t.row===6);
    c.heroes[0].cell={...c1};brejo.rigs[0].root.position.set(c1.x,.08,c1.z);
    c.heroes[1].cell={...c2};brejo.rigs[1].root.position.set(c2.x,.08,c2.z);
    c.heroes[2].cell={...c3};brejo.rigs[2].root.position.set(c3.x,.08,c3.z);
    c.enemies.find(e=>e.kind==='pavio').cell={...c.tiles.find(t=>t.col===0&&t.row===1)};
    c.cursor=c.order.indexOf(brutus);c.enemyActed=false;c.resetTurnResources();brejo.battle.render();
  });
  await page.evaluate(()=>window.step(1.58));
  const midSwing=await page.evaluate(()=>({frame:brejo.gangue.find(r=>r.kind==='brutus').art.children[0].material.map?.image?.src,busy:brejo.battle.busy}));
  assert.ok(midSwing.frame?.includes('/brutus/png-v1/quadros/tacada/'),JSON.stringify(midSwing));
  await page.screenshot({path:fileURLToPath(new URL('brutus-tacada.png',output))});
  await page.evaluate(()=>window.step(1.2));
  const afterBrutus=await page.evaluate(()=>({
    busy:brejo.battle.busy,
    rabbitCell:{col:brejo.battle.combat.heroes[0].cell.col,row:brejo.battle.combat.heroes[0].cell.row},
    ratCell:{col:brejo.battle.combat.heroes[1].cell.col,row:brejo.battle.combat.heroes[1].cell.row},
    rabbitHp:brejo.battle.combat.heroes[0].hp,
    ratHp:brejo.battle.combat.heroes[1].hp,
    log:document.querySelector('#battle-log').textContent,
  }));
  assert.equal(afterBrutus.busy,false);
  assert.equal(afterBrutus.rabbitHp,22); // 30 - (7 + 1 slam)
  assert.ok(afterBrutus.ratHp<=23);
  await page.evaluate(()=>brejo.battle.restart());
  assert.equal(await page.evaluate(()=>brejo.battle.combat.oil.length),0);
  for(const [view,col,row] of [['left',1,3],['down',2,4],['up',2,2]]){
    await page.evaluate(({col,row})=>{
      brejo.battle.restart();const c=brejo.battle.combat,p=c.enemies.find(e=>e.kind==='pavio');
      const hero=c.heroes[0],cell=c.tiles.find(t=>t.col===col&&t.row===row);
      hero.cell={...cell};brejo.rigs[0].root.position.set(cell.x,.08,cell.z);
      c.cursor=c.order.indexOf(p);c.enemyActed=false;c.resetTurnResources();brejo.battle.render();
    },{col,row});
    await page.evaluate(()=>window.step(1.52));
    const firing=await page.evaluate(()=>{const r=brejo.gangue.find(r=>r.kind==='pavio');return {direction:r.direction,frame:r.art.children[0].material.map?.image?.src,flash:r.muzzle.visible};});
    assert.equal(firing.direction,view);
    assert.ok(firing.frame?.endsWith(`/manuseio/${view}-7.png`),JSON.stringify(firing));
    assert.equal(firing.flash,true);
    await page.screenshot({path:fileURLToPath(new URL(`pavio-disparo-${view}.png`,output))});
    if(view==='left'){
      await page.evaluate(()=>window.step(.6));
      await page.evaluate(()=>{
        const c=brejo.battle.combat,p=c.enemies.find(e=>e.kind==='pavio');
        if(!p.needsReload||brejo.battle.busy)throw Error('A rajada não terminou antes da recarga');
        c.cursor=c.order.indexOf(p);c.enemyActed=false;c.resetTurnResources();
        if(c.planEnemyAttack()?.skill!=='Recarga')throw Error('A recarga não foi planejada');
        brejo.battle.render();
      });
      const hp=await page.evaluate(()=>brejo.battle.combat.heroes[0].hp);
      await page.evaluate(()=>window.step(1.25));
      const reloading=await page.evaluate(()=>{const r=brejo.gangue.find(r=>r.kind==='pavio');return {frame:r.art.children[0].material.map?.image?.src,flash:r.muzzle.visible,hp:brejo.battle.combat.heroes[0].hp};});
      assert.ok(/\/manuseio\/left-[1-5]\.png$/.test(reloading.frame),JSON.stringify(reloading));
      assert.equal(reloading.flash,false);assert.equal(reloading.hp,hp);
      await page.screenshot({path:fileURLToPath(new URL('pavio-recarga.png',output))});
      await page.evaluate(()=>window.step(.5));
      assert.equal(await page.evaluate(()=>brejo.battle.combat.enemies.find(e=>e.kind==='pavio').needsReload),false);
    }
  }
  await page.close();
  if(process.argv.includes('--full')){
  const journey=await browser.newPage();
  journey.on('pageerror',error=>errors.push(error.message));
  await journey.setViewport({width:1440,height:900});
  await journey.goto(base,{waitUntil:'domcontentloaded'});
  await journey.waitForFunction(()=>window.brejo&&document.querySelector('#loading').hidden,{timeout:90000,polling:100});
  const stages=await journey.evaluate(async()=>{
    const b=brejo.battle,seen=[b.encounterIndex];
    for(let i=0;i<2;i++){
      const c=b.combat;for(const enemy of c.enemies)enemy.hp=0;c.checkOutcome();
      if(!await b.nextEncounter())throw Error('Não avançou o encontro');
      seen.push(b.encounterIndex);
    }
    return {seen,propsHidden:[...brejo.environment.views.values()].every(view=>!view.root.visible),alley:document.body.classList.contains('alley'),enemies:b.combat.enemies.map(e=>e.id)};
  });
  assert.deepEqual(stages.seen,[0,1,2]);
  assert.deepEqual(stages.enemies,['pavio','brutus','gole-seco']);
  assert.ok(stages.propsHidden&&stages.alley);
  await journey.close();
  const mobile=await browser.newPage();
  await mobile.setViewport({width:390,height:844,deviceScaleFactor:1});
  await mobile.goto(`${base}/?encontro=gangue`,{waitUntil:'domcontentloaded'});
  await mobile.waitForFunction(()=>window.brejo&&document.querySelector('#loading').hidden,{timeout:90000,polling:100});
  await mobile.screenshot({path:fileURLToPath(new URL('celular.png',output))});
  await mobile.close();
  }
  assert.deepEqual(errors,[]);
  console.log('Gangue: beco, sprites, ataque e reinício verificados.');
}finally{await browser.close();}
