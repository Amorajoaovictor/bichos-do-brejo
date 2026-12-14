import test from 'node:test';
import assert from 'node:assert/strict';
import {Combat,HERO_STATS} from '../dist/combat.js';

function arena(random=()=>.5){
  const tiles=Array.from({length:25},(_,i)=>({col:i%5,row:Math.floor(i/5),blocked:false}));
  const c=new Combat({
    tiles,
    random,
    heroes:[
      {id:'rabbit',maxHp:18,cell:{col:1,row:2}},
      {id:'rat',maxHp:14,cell:{col:0,row:2}},
      {id:'raccoon',maxHp:24,cell:{col:0,row:3}},
    ],
    enemies:[{id:'dummy',name:'Alvo',maxHp:30,initiative:5,damage:6,range:1,move:2,skill:'Tapa',cell:{col:2,row:2}}],
  });
  c.cursor=c.order.findIndex(a=>a.id==='rabbit');
  c.resetTurnResources();
  return c;
}

test('heroes and enemies initialize base luck and dodgeChance and reset clears temporary statuses',()=>{
  assert.equal(HERO_STATS.every(h=>'luck' in h&&'dodgeChance' in h),true);
  const c=arena();
  const rabbit=c.heroes[0];
  assert.equal(c.luck(rabbit),0);
  assert.equal(c.dodgeChance(rabbit),0);
  rabbit.luck=.2;rabbit.dodgeChance=.3;
  c.grantShield(rabbit,5,2);
  c.grantCarapaca(rabbit,1);
  c.applyContusao(rabbit,2,2);
  c.reset();
  assert.equal(rabbit.luck,0);
  assert.equal(rabbit.dodgeChance,0);
  assert.equal(rabbit.shield,null);
  assert.equal(rabbit.carapaca,0);
  assert.equal(rabbit.contusao,null);
});

test('dodgeChance avoids damage completely without consuming carapaca or shield',()=>{
  const c=arena(()=>0.1);
  const enemy=c.enemies[0];
  enemy.dodgeChance=.5;
  c.grantCarapaca(enemy,1);
  c.grantShield(enemy,4,2);
  const res=c.attack(false,enemy);
  assert.equal(res.hits[0].dodged,true);
  assert.equal(res.hits[0].damage,0);
  assert.equal(enemy.hp,30);
  assert.equal(enemy.carapaca,1);
  assert.equal(enemy.shield.hp,4);
});

test('carapaca blocks one complete damage instance and breaks against multi-hit barrage',()=>{
  const c=arena(()=>0.9);
  const enemy=c.enemies[0];
  c.grantCarapaca(enemy,1);
  const heavy=c.attack(false,enemy);
  assert.equal(heavy.hits[0].blockedByCarapaca,true);
  assert.equal(heavy.hits[0].damage,0);
  assert.equal(enemy.hp,30);
  assert.equal(enemy.carapaca,0);

  c.grantCarapaca(enemy,1);
  c.beginBarrage(enemy);
  const firstPellet=c.barrageHit();
  const secondPellet=c.barrageHit();
  assert.equal(firstPellet.hits[0].blockedByCarapaca,true);
  assert.equal(firstPellet.hits[0].damage,0);
  assert.equal(secondPellet.hits[0].blockedByCarapaca,false);
  assert.equal(secondPellet.hits[0].damage,1);
  assert.equal(enemy.hp,29);
});

test('contusao adds incoming damage and shield absorbs before HP and expires over turns',()=>{
  const c=arena(()=>0.9);
  const enemy=c.enemies[0];
  c.applyContusao(enemy,2,2);
  c.grantShield(enemy,5,1);
  const res=c.attack(false,enemy);
  // 10 base + 2 contusao = 12 -> 5 absorbed by shield, 7 to HP
  assert.equal(res.hits[0].shieldAbsorbed,5);
  assert.equal(res.hits[0].damage,7);
  assert.equal(enemy.hp,23);
  assert.equal(enemy.shield,null);

  // Shield expires when actor finishes turn
  const rabbit=c.heroes[0];
  c.grantShield(rabbit,6,1);
  assert.equal(rabbit.shield.hp,6);
  c.advance();
  assert.equal(rabbit.shield,null);
});
