import puppeteer from 'file:///C:/Users/user/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';

const output=new URL('./map-review/',import.meta.url);
await mkdir(output,{recursive:true});
const browser=await puppeteer.launch({
  executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless:true,
  args:['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
const results=[];
try{
  for(const [width,height] of [[1440,900],[900,600],[390,844]]){
    const page=await browser.newPage();
    const errors=[],missing=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('response',response=>{if(response.status()>=400)missing.push([response.status(),response.url()]);});
    await page.setViewport({width,height,deviceScaleFactor:1});
    await page.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle0',timeout:120000});
    await page.waitForFunction(()=>document.getElementById('loading').hidden,{timeout:120000});
    const state=await page.evaluate(()=>{
      const {camera,battle,scene}=window.brejo;
      const meshes=scene.children.filter(t=>t.userData.tile);
      const tile=meshes.find(t=>t.userData.col===4&&t.userData.row===3);
      const project=tile=>{
        const v=tile.position.clone().project(camera);
        return {x:(v.x+1)*innerWidth/2,y:(1-v.y)*innerHeight/2};
      };
      return {tiles:battle.combat.tiles.length,center:project(tile),blocked:meshes.filter(t=>t.userData.blocked).map(project),imageLoaded:performance.getEntriesByType('resource').some(r=>r.name.includes('/art/cenario/mapa-v1/clareira.png'))};
    });
    assert.equal(state.tiles,59);
    assert.equal(state.imageLoaded,true);
    assert.deepEqual(errors,[]);
    assert.deepEqual(missing,[]);
    await page.screenshot({path:new URL(`./${width}x${height}.png`,output).pathname.slice(1)});
    if(width===1440){
      const target=await page.evaluate(()=>{
        const {battle,camera,scene}=window.brejo,c=battle.combat;
        return scene.children.filter(mesh=>mesh.userData.tile)
          .map(mesh=>{
            const result=c.canMove(mesh.userData),v=mesh.position.clone().project(camera);
            return {ok:result.ok&&result.path.length>0,x:(v.x+1)*innerWidth/2,y:(1-v.y)*innerHeight/2};
          }).find(point=>point.ok&&point.x>220&&point.x<1100&&point.y>160&&point.y<540);
      });
      assert.ok(target,'no visible legal destination');
      await page.click('#move');
      await page.mouse.click(target.x,target.y);
      const moves=await page.evaluate(()=>window.brejo.battle.combat.movesRemaining);
      assert.equal(moves,0,'clicking a painted tile should spend one move');
    }
    results.push({width,height,...state});
    await page.close();
  }
  const bossPage=await browser.newPage();
  await bossPage.setViewport({width:1440,height:900,deviceScaleFactor:1});
  await bossPage.goto('http://127.0.0.1:4173/?encontro=rosnaldo',{waitUntil:'networkidle0',timeout:120000});
  await bossPage.waitForFunction(()=>document.getElementById('loading').hidden,{timeout:120000});
  assert.equal(await bossPage.evaluate(()=>window.brejo.battle.combat.boss.name),'Rosnaldo');
  await bossPage.screenshot({path:new URL('./rosnaldo-1440x900.png',output).pathname.slice(1)});
  await bossPage.close();
  await writeFile(new URL('./report.json',output),JSON.stringify(results,null,2));
  console.log(JSON.stringify(results));
}finally{await browser.close();}
