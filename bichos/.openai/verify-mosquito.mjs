import puppeteer from 'file:///C:/Users/user/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
import sharp from 'file:///C:/Users/user/node_modules/sharp/lib/index.js';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const base=process.env.MOSQUITO_REVIEW_URL??'http://127.0.0.1:4173';
const output=new URL('./mosquito-review/',import.meta.url);
await mkdir(output,{recursive:true});
const browser=await puppeteer.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];
try{
  for(const view of ['right','left','down','up'])for(let i=0;i<9;i++){
    const {data,info}=await sharp(fileURLToPath(new URL(`../art/pernilongo/png-v1/quadros/${view}-${i}.png`,import.meta.url))).raw().toBuffer({resolveWithObject:true});
    assert.equal(info.channels,4);assert.equal(info.width,512);assert.equal(info.height,512);
    for(let x=0;x<512;x++){assert.equal(data[x*4+3],0);assert.equal(data[((511*512)+x)*4+3],0);}
    for(let y=0;y<512;y++){assert.equal(data[(y*512)*4+3],0);assert.equal(data[(y*512+511)*4+3],0);}
  }
  const preview=await browser.newPage();preview.on('pageerror',e=>errors.push(e.message));
  await preview.setViewport({width:1100,height:800});
  await preview.goto(`${base}/art/pernilongo/png-v1/index.html`,{waitUntil:'networkidle0'});
  await preview.select('#view','right');await preview.select('#action','mosquitoBite');
  await preview.$eval('#frame',e=>{e.value='5';e.dispatchEvent(new Event('input'));});
  await preview.waitForFunction(()=>{const e=document.querySelector('#sprite');return e.complete&&e.naturalWidth===512&&e.src.endsWith('/right-5.png');});
  assert.ok(await preview.$eval('#sprite',e=>e.complete&&e.naturalWidth===512&&e.src.endsWith('/right-5.png')));
  await preview.screenshot({path:fileURLToPath(new URL('previa-picada.png',output))});
  await preview.select('#view','up');await preview.select('#action','death');
  await preview.$eval('#frame',e=>{e.value='7';e.dispatchEvent(new Event('input'));});
  await preview.waitForFunction(()=>{const e=document.querySelector('#sprite');return e.complete&&e.naturalWidth===512&&e.src.endsWith('/up-7.png');});
  assert.ok(await preview.$eval('#sprite',e=>e.complete&&e.naturalWidth===512&&e.src.endsWith('/up-7.png')));
  await preview.screenshot({path:fileURLToPath(new URL('previa-derrota.png',output))});await preview.close();

  const page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))errors.push(`${r.status()} ${r.url()}`);});
  await page.setViewport({width:1440,height:1000,deviceScaleFactor:1});
  await page.evaluateOnNewDocument(()=>{
    const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,opts){return get.call(this,kind,kind.startsWith('webgl')?{...opts,preserveDrawingBuffer:true}:opts);};
    window.requestAnimationFrame=cb=>{window.__frame=cb;return 1;};
    window.step=seconds=>{window.__now??=performance.now();const count=Math.ceil(seconds*100),renderer=window.brejo?.renderer,render=renderer?.render;try{for(let i=0;i<count;i++){if(renderer)renderer.render=i===count-1?render:()=>{};window.__now+=seconds/count*1000;window.__frame?.(window.__now);}}finally{if(renderer)renderer.render=render;}};
  });
  await page.goto(`${base}/?encontro=pernilongo`,{waitUntil:'networkidle0'});
  await page.waitForFunction(()=>window.brejo,{timeout:90000});
  const step=t=>page.evaluate(t=>window.step(t),t);
  const state=()=>page.evaluate(()=>{const c=brejo.battle.combat,m=c.enemies[0];return {hp:m.hp,maxHp:m.maxHp,heroHp:c.heroes[0].hp,status:c.status,turn:c.current.id,frame:brejo.mosquitoes[0].art.children[0].material.map?.image?.src};});
  await step(.02);assert.equal((await state()).hp,5);assert.equal((await state()).maxHp,14);
  assert.ok(await page.evaluate(()=>brejo.mosquitoes[0].root.visible));
  await page.screenshot({path:fileURLToPath(new URL('encontro.png',output))});
  const setAdjacent=()=>page.evaluate(()=>{const b=brejo.battle,c=b.combat,m=c.enemies[0],h=c.heroes[0];const cell=c.tiles.find(t=>!t.blocked&&Math.abs(t.col-m.cell.col)+Math.abs(t.row-m.cell.row)===1&&!c.actors.some(a=>a!==h&&a.hp>0&&c.cellsOf(a).some(p=>p.col===t.col&&p.row===t.row)));if(!cell)throw Error('Sem casa adjacente');h.cell={...cell};brejo.rigs[0].root.position.set(cell.x,.08,cell.z);c.cursor=c.order.indexOf(m);c.enemyActed=false;c.resetTurnResources();b.render();});
  await setAdjacent();const before=await state();
  for(let i=0;i<30&&(await state()).hp===5;i++)await step(.1);
  const after=await state();assert.equal(after.heroHp,before.heroHp-3);assert.equal(after.hp,8);assert.ok(after.frame.endsWith('-5.png'),after.frame);
  await page.screenshot({path:fileURLToPath(new URL('picada-no-contato.png',output))});
  await page.evaluate(()=>brejo.battle.restart());await step(.02);assert.equal((await state()).hp,5);
  await setAdjacent();await page.evaluate(()=>{brejo.battle.combat.enemies[0].hp=14;brejo.battle.render();});
  for(let i=0;i<30&&(await state()).status==='playing';i++)await step(.1);
  await step(.02);const burst=await state();assert.equal(burst.hp,0);assert.equal(burst.status,'victory');assert.ok(burst.frame.endsWith('-8.png'),burst.frame);
  await page.screenshot({path:fileURLToPath(new URL('estouro.png',output))});
  const gallery=await browser.newPage();gallery.on('pageerror',e=>errors.push(e.message));
  gallery.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))errors.push(`${r.status()} ${r.url()}`);});
  await gallery.setViewport({width:1440,height:1000});
  await gallery.goto(`${base}/art/personagens/index.html`,{waitUntil:'networkidle0'});
  assert.equal(await gallery.$$eval('.card',cards=>cards.length),12);
  assert.ok(await gallery.$$eval('.thumb img',images=>images.every(image=>image.complete&&image.naturalWidth>0)));
  await gallery.screenshot({path:fileURLToPath(new URL('elenco.png',output)),fullPage:true});
  await gallery.click('[data-id="brutus"]');
  await gallery.waitForFunction(()=>document.querySelector('#preview').contentDocument?.querySelector('#character')?.value==='brutus');
  assert.equal(await gallery.$eval('#name',e=>e.textContent),'Brutus');
  await gallery.click('[data-id="pombo"]');
  assert.ok(await gallery.$eval('#static',e=>!e.hidden&&e.querySelector('img').complete&&e.querySelector('img').naturalWidth>0));
  assert.ok(await gallery.$eval('#preview',e=>e.hidden));
  await gallery.setViewport({width:390,height:844});await gallery.goto(`${base}/art/personagens/index.html`,{waitUntil:'networkidle0'});
  assert.equal(await gallery.$$eval('.card',cards=>cards.length),12);
  assert.ok(await gallery.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await gallery.screenshot({path:fileURLToPath(new URL('elenco-mobile.png',output))});
  await gallery.close();
  assert.deepEqual(errors,[]);
  await writeFile(new URL('report.json',output),JSON.stringify({passed:true,frames:36,characters:12,checks:['quatro vistas e margens transparentes','prévia com seleção de quadro','carregamento do encontro','dano e cura no contato','estouro acima de 14 HP','reinício em 5 HP','elenco e miniaturas','seleção da gangue'],errors},null,2));
  console.log('Pernilongo: arte, prévia e combate verificados.');
}finally{await browser.close();}
