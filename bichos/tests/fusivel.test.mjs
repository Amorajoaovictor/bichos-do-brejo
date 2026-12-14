import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync,readFileSync } from 'node:fs';
import { Combat } from '../dist/combat.js';
import { FUSIVEL_BASIC,FUSIVEL_SKILLS } from '../dist/fusivel-skills.js';
import { FUSIVEL_PNG_VIEWS,FUSIVEL_PNG_POSES,FUSIVEL_DURATIONS,FUSIVEL_CURTO_SEQUENCE,FUSIVEL_CURTO_OTHER_VIEWS,FUSIVEL_CURTO_OTHER_POSES,FUSIVEL_CHUPETA_DURATION,FUSIVEL_CHUPETA_TIMELINE,FUSIVEL_CHUPETA_RIGHT_DURATION,FUSIVEL_CHUPETA_RIGHT_TIMELINE,fusivelChupetaRightFrame,fusivelChupetaRightFrameURL,fusivelChupetaFrame,fusivelChupetaFrameURL,fusivelCurtoFrame,fusivelCurtoOtherFrame,fusivelCurtoDuration,fusivelFrame } from '../dist/fusivel-png-frames.js';
import { FUSIVEL_IDLE_VIEWS,FUSIVEL_IDLE_FPS,FUSIVEL_IDLE_DURATION,FUSIVEL_IDLE_POSES,fusivelIdleFrame } from '../dist/fusivel-idle-frames.js';
import { footprintCells } from '../dist/grid.js';

function makeTiles(){
  return Array.from({length:63},(_,i)=>({col:i%9,row:Math.floor(i/9),blocked:false}));
}

function makeCombat({enemies,unlockedRatSkills,random=()=>.5}={}){
  return new Combat({
    tiles:makeTiles(),
    random,
    unlockedRatSkills,
    heroes:[
      {id:'rabbit',name:'Farrapo',maxHp:18,cell:{col:4,row:4}},
      {id:'rat',name:'Fusível',maxHp:14,cell:{col:4,row:3}},
      {id:'raccoon',name:'Graxinin',maxHp:24,cell:{col:3,row:4}},
    ],
    enemies:enemies??[
      {id:'e1',kind:'squirrel',name:'Esquilo 1',maxHp:12,initiative:9,damage:5,range:3,move:3,cell:{col:5,row:3}},
      {id:'e2',kind:'squirrel',name:'Esquilo 2',maxHp:12,initiative:8,damage:5,range:3,move:3,cell:{col:6,row:3}},
      {id:'e3',kind:'squirrel',name:'Esquilo 3',maxHp:12,initiative:7,damage:5,range:3,move:3,cell:{col:7,row:3}},
      {id:'e4',kind:'squirrel',name:'Esquilo 4',maxHp:12,initiative:6,damage:5,range:3,move:3,cell:{col:8,row:6}},
    ],
  });
}

test('Fusível starts with one random skill and unlocks one unique random skill per victory',()=>{
  const c=makeCombat({random:()=>0});
  assert.equal(c.unlockedRatSkills.length,1);
  assert.equal(c.ratSkills().length,1);
  const seen=new Set(c.unlockedRatSkills);
  for(let i=0;i<4;i++){
    const unlocked=c.unlockRandomRatSkill(()=>0.99);
    assert.ok(unlocked);
    assert.equal(seen.has(unlocked.id),false);
    seen.add(unlocked.id);
  }
  assert.equal(c.unlockedRatSkills.length,5);
  assert.equal(c.unlockRandomRatSkill(),null);
});

test('Chicote de Fio hits within range 2 without mana and locked skills cannot be cast',()=>{
  const c=makeCombat({unlockedRatSkills:['curto']});
  assert.equal(c.current.skill,FUSIVEL_BASIC.name);
  assert.equal(c.canUseSkill('dente',c.enemies[0]).ok,false);
  const res=c.attack(false,c.enemies[0]);
  assert.equal(res.ok,true);
  assert.equal(res.hits[0].damage,6);
  assert.equal(c.enemies[0].hp,6);
  assert.equal(c.current.mana,10);
});

test('Dente de Bueiro steals up to 4 HP, stacks poison up to 2x and weakens enemy damage',()=>{
  const c=makeCombat({unlockedRatSkills:['dente'],random:()=>.99});
  c.current.hp=8;
  const target=c.enemies[0];
  target.maxHp=20;target.hp=20;
  const r1=c.useSkill('dente',target);
  assert.equal(r1.ok,true);
  assert.equal(r1.hits[0].damage,7);
  assert.equal(r1.healed,4);
  assert.equal(c.current.hp,12);
  assert.deepEqual(target.poison,{damage:2,turns:2,stacks:1,source:'rat'});

  // Second bite stacks to 2x and heals remaining missing HP (clamped to maxHp 14)
  const r2=c.useSkill('dente',target);
  assert.equal(r2.hits[0].damage,7);
  assert.equal(r2.healed,2);
  assert.equal(c.current.hp,14);
  assert.equal(target.poison.stacks,2);

  // Poison ticks at enemy turn start (2*2=4 dmg) and weakens live attack
  c.advance();c.advance();
  assert.equal(c.current,target);
  assert.equal(target.hp,2);
  const atk=c.enemyAttack();
  assert.equal(atk.hits[0].damage,3); // 5 base - 2 poison stacks
});

test('Curto-Circuito chains to up to 2 nearby enemies within 2 tiles',()=>{
  const c=makeCombat({unlockedRatSkills:['curto'],random:()=>.99});
  const res=c.useSkill('curto',c.enemies[0]);
  assert.equal(res.ok,true);
  assert.equal(c.current.mana,5);
  assert.equal(res.hits.length,3);
  assert.deepEqual(res.hits.map(h=>[h.target,h.damage]),[['e1',6],['e2',4],['e3',4]]);
  assert.equal(c.enemies[3].hp,12);
});

test('Estouro de Fusível hits 3x3 area once per enemy, applies -1 move and detonates oil',()=>{
  const c=makeCombat({
    unlockedRatSkills:['estouro'],
    random:()=>.99,
    enemies:[
      {id:'boss',kind:'rosnaldo',name:'Rosnaldo',maxHp:120,initiative:8,damage:8,cells:footprintCells({col:5,row:2},2,2)},
      {id:'z1',kind:'zebra',name:'Zebra',maxHp:18,initiative:9,damage:5,range:1,move:3,cell:{col:7,row:4}},
    ],
  });
  c.oil.push({id:'oil-1',cell:{col:6,row:4},expiresRound:4});
  const res=c.useSkill('estouro',{col:6,row:3});
  assert.equal(res.ok,true);
  assert.equal(c.current.mana,4);
  assert.equal(c.oil.length,0);
  // Boss hit once by Estouro (5) + once by oil explosion (8) = 13 dmg; Zebra hit by Estouro (5) + oil (8) = 13 dmg
  assert.equal(c.enemies[0].hp,107);
  assert.equal(c.enemies[1].hp,5);
  assert.equal(c.moveLimit(c.enemies[1]),2);
  c.advance();c.advance();
  assert.equal(c.current,c.enemies[1]);
  const movePlan=c.planEnemyMove();
  assert.ok(movePlan.path.length<=2);
  c.advance();
  assert.equal(c.enemies[1].shocked,null);
});

test('Fio Desencapado grants +30% crit and +1 movement for 2 turns to self or ally',()=>{
  const c=makeCombat({unlockedRatSkills:['fio'],random:()=>.5});
  const farrapo=c.heroes[0];
  const res=c.useSkill('fio',farrapo);
  assert.equal(res.ok,true);
  assert.equal(c.current.mana,6);
  assert.equal(c.moveLimit(farrapo),4);
  assert.ok(Math.abs(c.critChance(farrapo,true)-0.55)<1e-9);
  assert.ok(Math.abs(c.critChance(farrapo)-0.30)<1e-9);
  c.advance();
  assert.equal(c.current,farrapo);
  // Move 4 tiles right using the +1 move buff
  assert.equal(c.move({col:4,row:0}).ok,false);
  assert.equal(c.move({col:8,row:4}).ok,true);
  // Farrapo crits on 0.2 roll (< 0.30)
  c.random=()=>.2;
  c.current.cell={col:4,row:3};
  const kick=c.attack(false,c.enemies[0]);
  assert.equal(kick.hits[0].critical,true);
  assert.equal(kick.hits[0].damage,12);
});

test('Chupeta connects to an enemy and grants mana to Fusível at the cost of HP',()=>{
  const c=makeCombat({unlockedRatSkills:['chupeta']});
  const rat=c.current,enemy=c.enemies[0],hp=enemy.hp;
  rat.mana=2;
  assert.equal(c.canUseSkill('chupeta',c.heroes[0]).ok,false);
  assert.equal(c.canUseSkill('chupeta',c.enemies[3]).ok,false);
  const res=c.useSkill('chupeta',enemy);
  assert.equal(res.ok,true);
  assert.equal(rat.hp,11);
  assert.equal(rat.mana,5);
  assert.deepEqual(rat.overcharge,{turns:2,manaBonus:2});
  assert.equal(res.batteryTarget,enemy.id);
  assert.equal(res.buff.target,rat.id);
  assert.equal(enemy.hp,hp);
  assert.equal(c.canUseSkill('chupeta',enemy).ok,false);

  // Rejects when Fusível has <= 3 HP
  c.reset();
  c.current.hp=3;
  assert.equal(c.canUseSkill('chupeta',c.enemies[0]).ok,false);
});

test('Chupeta frontal follows the approved variable timing and loads all frames',()=>{
  const approved=JSON.parse(readFileSync(new URL('../art/fusivel/chupeta-frontal-estudo-v2/ritmo-expressivo.json',import.meta.url),'utf8'));
  assert.equal(FUSIVEL_CHUPETA_DURATION,3.5);
  assert.deepEqual(FUSIVEL_CHUPETA_TIMELINE,approved.frames.map(({quadro,duracaoMs})=>[quadro,duracaoMs]));
  for(let i=0;i<12;i++)assert.equal(existsSync(new URL(`..${fusivelChupetaFrameURL(i)}`,import.meta.url)),true);
  assert.equal(fusivelChupetaFrame(0),0);
  assert.equal(fusivelChupetaFrame(.3),4);
  assert.equal(fusivelChupetaFrame(1),11);
});

test('Chupeta right includes the extra smoke frame with approved timing',()=>{
  const preview=JSON.parse(readFileSync(new URL('../art/fusivel/chupeta-direita-estudo/sequencia-fumaca.json',import.meta.url),'utf8'));
  assert.equal(FUSIVEL_CHUPETA_RIGHT_DURATION,3.75);
  assert.deepEqual(FUSIVEL_CHUPETA_RIGHT_TIMELINE,preview.frames.map(({quadro,duracaoMs})=>[quadro,duracaoMs]));
  for(let i=0;i<13;i++)assert.equal(existsSync(new URL(`..${fusivelChupetaRightFrameURL(i)}`,import.meta.url)),true);
  assert.equal(fusivelChupetaRightFrame(.99),12);
});

test('Fusível Eletricista PNG manifest and 48 transparent frames exist and map cleanly',()=>{
  const manifestPath=new URL('../art/fusivel/png-v1/manifest.json',import.meta.url);
  assert.equal(existsSync(manifestPath),true);
  const manifest=JSON.parse(readFileSync(manifestPath,'utf8'));
  assert.equal(manifest.posesPerView,FUSIVEL_PNG_POSES);
  assert.equal(manifest.frames,48);
  for(const view of FUSIVEL_PNG_VIEWS)for(let i=0;i<FUSIVEL_PNG_POSES;i++){
    assert.equal(existsSync(new URL(`../art/fusivel/png-v1/quadros/${view}-${String(i).padStart(2,'0')}.png`,import.meta.url)),true);
  }
  assert.equal(fusivelFrame('dente',.5),9);
  assert.equal(fusivelFrame('fio',.5),10);
  assert.equal(fusivelFrame('estouro',.4),11);
  assert.equal(fusivelFrame('death',1),7);
  assert.equal(FUSIVEL_SKILLS.length,5);
});

test('Fusível 1s idle manifest and 48 clean 12-FPS frames exist and map cleanly',()=>{
  const manifestPath=new URL('../art/fusivel/idle-v3/manifest.json',import.meta.url);
  assert.equal(existsSync(manifestPath),true);
  const manifest=JSON.parse(readFileSync(manifestPath,'utf8'));
  assert.equal(FUSIVEL_IDLE_FPS,12);
  assert.equal(FUSIVEL_IDLE_DURATION,1);
  assert.equal(FUSIVEL_DURATIONS.idle,1);
  assert.equal(FUSIVEL_IDLE_POSES,12);
  assert.equal(manifest.framesPerView,12);
  assert.equal(manifest.totalFrames,48);
  for(const view of FUSIVEL_IDLE_VIEWS)for(let i=0;i<FUSIVEL_IDLE_POSES;i++){
    assert.equal(existsSync(new URL(`../art/fusivel/idle-v3/quadros/${view}-${String(i).padStart(2,'0')}.png`,import.meta.url)),true);
  }
  assert.equal(fusivelIdleFrame(0),0);
  assert.equal(fusivelIdleFrame(0.5),6);
  assert.equal(fusivelIdleFrame(0.999),11);
});

test('Curto frontal uses the approved two-second sequence and existing PNGs',()=>{
  const approved=JSON.parse(readFileSync(new URL('../art/fusivel/curto-teste-8fps/sequencia.json',import.meta.url),'utf8'));
  assert.equal(FUSIVEL_DURATIONS.curto,2);
  assert.equal(approved.fps,8);
  assert.deepEqual(FUSIVEL_CURTO_SEQUENCE,approved.sequencia.map(({origem,quadro})=>[origem,quadro]));
  for(const [bank,index] of FUSIVEL_CURTO_SEQUENCE){
    assert.equal(existsSync(new URL(`../art/fusivel/curto-teste-8fps/${bank}/quadros/down-${String(index).padStart(2,'0')}.png`,import.meta.url)),true);
  }
  assert.equal(fusivelCurtoFrame(0),0);
  assert.equal(fusivelCurtoFrame(.5),8);
  assert.equal(fusivelCurtoFrame(1),15);
});

test('Curto lateral and back views use the approved twelve frames at 10 FPS',()=>{
  for(const [view,folder] of Object.entries(FUSIVEL_CURTO_OTHER_VIEWS)){
    assert.equal(fusivelCurtoDuration(view),1.2);
    for(let i=0;i<FUSIVEL_CURTO_OTHER_POSES;i++)assert.equal(existsSync(new URL(`../art/fusivel/curto-${folder}-estudo/quadros/${view}-${String(i).padStart(2,'0')}.png`,import.meta.url)),true);
  }
  assert.equal(fusivelCurtoDuration('down'),2);
  assert.equal(fusivelCurtoOtherFrame(.5),6);
  assert.equal(fusivelCurtoOtherFrame(1),11);
});
