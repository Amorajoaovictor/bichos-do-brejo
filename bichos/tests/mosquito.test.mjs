import test from 'node:test';
import assert from 'node:assert/strict';
import {Combat} from '../dist/combat.js';
import {MOSQUITO_STATS} from '../dist/encounters.js';
import {MOSQUITO_IMPACT,MOSQUITO_SEQUENCES,mosquitoPose} from '../dist/mosquito-frames.js';

function encounter(){
  const tiles=Array.from({length:25},(_,i)=>({col:i%5,row:Math.floor(i/5),blocked:false}));
  const combat=new Combat({tiles,heroes:[{id:'rabbit',maxHp:20,cell:{col:2,row:2}}],enemies:[{...MOSQUITO_STATS,id:'mosquito-1',cell:{col:1,row:2}}]});
  combat.cursor=combat.order.findIndex(actor=>actor.kind==='mosquito');
  return combat;
}

test('mosquito begins at 5 of 25 HP and heals only blood actually drained',()=>{
  const combat=encounter(),mosquito=combat.current,hero=combat.heroes[0];
  assert.equal(mosquito.hp,5);assert.equal(mosquito.maxHp,25);
  assert.equal(combat.planEnemyAttack().skill,'Picada');
  const result=combat.enemyAttack();
  assert.equal(result.hits[0].damage,10);assert.equal(hero.hp,10);
  assert.equal(result.healed,3);assert.equal(mosquito.hp,8);
  assert.equal(result.burst,false);assert.equal(combat.enemyAttack().ok,false);
  combat.enemyActed=false;hero.hp=1;const weakBite=combat.enemyAttack();
  assert.equal(weakBite.hits[0].damage,1);assert.equal(weakBite.healed,1);assert.equal(mosquito.hp,9);
});

test('exactly 25 HP survives; exceeding 25 bursts and kills the mosquito',()=>{
  const combat=encounter(),mosquito=combat.current;
  mosquito.hp=22;let result=combat.enemyAttack();
  assert.equal(result.burst,false);assert.equal(mosquito.hp,25);
  combat.enemyActed=false;result=combat.enemyAttack();
  assert.equal(result.burst,true);assert.equal(result.hits.at(-1).burst,true);
  assert.equal(mosquito.hp,0);assert.equal(combat.status,'victory');
  assert.equal(combat.queue.includes(mosquito),false);
  combat.reset();assert.equal(mosquito.hp,5);assert.equal(combat.status,'playing');
});

test('mosquito paths toward a target and bite art meets the damage event',()=>{
  const combat=encounter(),mosquito=combat.current;
  mosquito.cell={col:0,row:2};
  assert.equal(combat.planEnemyAttack(),null);
  assert.equal(combat.planEnemyMove().path.length,1);
  combat.enemyMove();assert.equal(combat.planEnemyAttack().skill,'Picada');
  assert.equal(mosquitoPose('mosquitoBite',MOSQUITO_IMPACT),5);
  assert.equal(mosquitoPose('burst',1),8);
  for(const sequence of Object.values(MOSQUITO_SEQUENCES))assert.ok(sequence.every(frame=>frame>=0&&frame<9));
});
