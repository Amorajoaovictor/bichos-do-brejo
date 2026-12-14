import test from 'node:test';
import assert from 'node:assert/strict';
import {Combat} from '../dist/combat.js';
import {ALLEY_BLOCKED,GANGUE,GANGUE_OIL} from '../dist/encounters.js';

function encounter(){
  const tiles=Array.from({length:63},(_,i)=>({col:i%9,row:Math.floor(i/9),x:i%9,z:Math.floor(i/9),blocked:ALLEY_BLOCKED.some(cell=>cell.col===i%9&&cell.row===Math.floor(i/9))}));
  return new Combat({tiles,heroes:[
    {id:'rabbit',maxHp:30,cell:{...tiles[5+4*9]}},
    {id:'rat',maxHp:30,cell:{...tiles[6+4*9]}},
    {id:'raccoon',maxHp:30,cell:{...tiles[6+5*9]}},
  ],enemies:GANGUE.map(({spawn,...stats})=>({...stats,cell:{...tiles[spawn.col+spawn.row*9]}}))});
}
test('painted metal boxes block the corresponding alley cells',()=>{
  const c=encounter();
  assert.deepEqual(c.tiles.filter(tile=>tile.blocked).map(({col,row})=>({col,row})).sort((a,b)=>a.row-b.row||a.col-b.col),ALLEY_BLOCKED.slice().sort((a,b)=>a.row-b.row||a.col-b.col));
  assert.ok(c.actors.every(actor=>!c.tiles.find(tile=>tile.col===actor.cell.col&&tile.row===actor.cell.row).blocked));
});
function turn(c,id){c.cursor=c.order.findIndex(actor=>actor.id===id);c.enemyActed=false;c.resetTurnResources();return c.current;}

test('the three gang members include Brutus with distinct speed, reach and attacks',()=>{
  const c=encounter();assert.equal(c.enemies.length,3);
  assert.deepEqual(c.enemies.map(e=>e.name),['Pavio','Brutus','Gole Seco']);
  const pavio=turn(c,'pavio');assert.equal(pavio.hp,20);assert.equal(c.planEnemyAttack(),null);
  const route=c.planEnemyMove();assert.ok(route.path.length>0&&route.path.length<=2);
  c.enemyMove();assert.equal(c.planEnemyAttack()?.skill,'Rajada');
  const hit=c.enemyAttack();assert.equal(hit.hits[0].damage,6);assert.equal(c.enemyAttack().ok,false);
  assert.equal(pavio.needsReload,true);
  const gole=turn(c,'gole-seco');assert.equal(gole.range,3);assert.equal(gole.skill,'Garrafa de óleo');
  const brutus=turn(c,'brutus');assert.equal(brutus.name,'Brutus');assert.equal(brutus.range,1);assert.equal(brutus.skill,'Tacada');
});

test('Pavio reloads without damage on his next turn before firing again',()=>{
  const c=encounter(),pavio=turn(c,'pavio'),hero=c.heroes[0];
  hero.cell={...c.tiles.find(t=>t.col===4&&t.row===3)};
  c.enemyAttack();assert.equal(pavio.needsReload,true);
  turn(c,'pavio');assert.equal(c.planEnemyMove(),null);
  assert.equal(c.planEnemyAttack().skill,'Recarga');
  const reload=c.enemyAttack();assert.deepEqual(reload.hits,[]);
  assert.equal(pavio.needsReload,false);
  turn(c,'pavio');assert.equal(c.planEnemyAttack().skill,'Rajada');
  c.reset();assert.equal(pavio.needsReload,false);
});

test('Brutus cleaves 3 front tiles and pushes until hitting obstacles, end of tileset, walls or creatures',()=>{
  const c=encounter();turn(c,'brutus');
  const [rabbit,rat,raccoon]=c.heroes;
  // Place two heroes in Brutus's 3-tile East arc from (3,2): (4,1) and (4,3), while raccoon is far away at (2,6).
  rabbit.cell={...c.tiles.find(t=>t.col===4&&t.row===1)};
  rat.cell={...c.tiles.find(t=>t.col===4&&t.row===3)};
  raccoon.cell={...c.tiles.find(t=>t.col===2&&t.row===6)};
  const result=c.enemyAttack();
  assert.equal(result.hits.length,2);
  // Rabbit at (4,1) slides East through (5,1),(6,1) and slams into blocked metal box at (7,1) -> +1 extra damage (8 total)
  const rabbitHit=result.hits.find(h=>h.target==='rabbit');
  assert.deepEqual({col:rabbit.cell.col,row:rabbit.cell.row},{col:6,row:1});
  assert.equal(rabbitHit.clubDamage,7);
  assert.equal(rabbitHit.wallDamage,1);
  assert.equal(rabbitHit.damage,8);
  assert.equal(rabbitHit.slammed,true);
  assert.equal(rabbitHit.stopReason,'obstacle');
  // Rat at (4,3) slides all the way to the open end of the tileset at (8,3) -> 7 damage, no wall bonus
  const ratHit=result.hits.find(h=>h.target==='rat');
  assert.deepEqual({col:rat.cell.col,row:rat.cell.row},{col:8,row:3});
  assert.equal(ratHit.clubDamage,7);
  assert.equal(ratHit.wallDamage,0);
  assert.equal(ratHit.damage,7);
  assert.equal(ratHit.slammed,false);
  assert.equal(ratHit.stopReason,'edge');

  // Brick wall slam (West / col=0) deals +1 bonus damage
  c.reset();const brutus=turn(c,'brutus');
  brutus.cell={...c.tiles.find(t=>t.col===3&&t.row===4)};
  c.heroes[0].cell={...c.tiles.find(t=>t.col===2&&t.row===4)};
  c.heroes[1].hp=0;c.heroes[2].hp=0;
  const wallHit=c.enemyAttack().hits[0];
  assert.deepEqual({col:c.heroes[0].cell.col,row:c.heroes[0].cell.row},{col:0,row:4});
  assert.equal(wallHit.slammed,true);
  assert.equal(wallHit.stopReason,'wall');
  assert.equal(wallHit.wallDamage,1);
  assert.equal(wallHit.damage,8);
});

test('Brutus AI prioritizes hitting two heroes, otherwise maneuvers to slam into a wall or push onto oil',()=>{
  // 1) Multi-target priority: moves around to cleave 2 heroes AND maximize wall/collision slams (16 total damage!)
  const c=encounter();let brutus=turn(c,'brutus');
  brutus.cell={...c.tiles.find(t=>t.col===3&&t.row===3)};
  c.heroes[0].cell={...c.tiles.find(t=>t.col===2&&t.row===3)}; // right next to Brutus, West wall slam = 8 dmg on 1 target
  c.heroes[1].cell={...c.tiles.find(t=>t.col===5&&t.row===2)};
  c.heroes[2].cell={...c.tiles.find(t=>t.col===5&&t.row===4)};
  // Moving to (6,3) lets Brutus swing West and cleave BOTH rat (5,2) and raccoon (5,4) into walls/obstacles for 8+8 = 16 damage!
  const moveMulti=c.enemyMove();
  assert.ok(moveMulti);
  assert.deepEqual({col:brutus.cell.col,row:brutus.cell.row},{col:6,row:3});
  const cleave=c.enemyAttack();
  assert.equal(cleave.hits.length,2);
  assert.equal(cleave.hits.reduce((sum,h)=>sum+h.damage,0),16);

  // 2) Single-target wall priority: walks around isolated hero to slam into brick wall instead of open curb
  c.reset();brutus=turn(c,'brutus');
  c.enemies.find(e=>e.kind==='pavio').cell={...c.tiles.find(t=>t.col===0&&t.row===1)};
  brutus.cell={...c.tiles.find(t=>t.col===4&&t.row===2)};
  c.heroes[0].cell={...c.tiles.find(t=>t.col===4&&t.row===3)};
  c.heroes[1].hp=0;c.heroes[2].hp=0;
  // Staying at (4,2) pushes South to open curb (7 dmg). Stepping around to (5,3) or (4,4) slams into West/North wall (8 dmg)!
  const moveWall=c.enemyMove();
  assert.ok(moveWall&&moveWall.path.length<=3);
  const slam=c.enemyAttack().hits[0];
  assert.equal(slam.slammed,true);
  assert.equal(slam.damage,8);

  // 3) Single-target oil priority: angles push so hero stops on oil puddle at the end of the slide
  c.reset();
  const hero=c.heroes[0];c.heroes[1].hp=0;c.heroes[2].hp=0;
  // Oil puddle at open-curb edge (8,3); Gole Seco throws from (8,5) so row 3 stays clear; hero moves to (5,3); Brutus at (5,2)
  hero.cell={...c.tiles.find(t=>t.col===8&&t.row===3)};
  const gole=turn(c,'gole-seco');gole.cell={...c.tiles.find(t=>t.col===8&&t.row===5)};
  c.enemyAttack();assert.equal(c.oil.length,1);
  hero.cell={...c.tiles.find(t=>t.col===5&&t.row===3)};
  brutus=turn(c,'brutus');brutus.cell={...c.tiles.find(t=>t.col===5&&t.row===2)};
  // Stepping to (4,3) and pushing East sends hero all the way to (8,3) directly ON the oil puddle (7 + 8 oil > 8 wall)!
  c.enemyMove();
  const oilPush=c.enemyAttack().hits[0];
  assert.deepEqual({col:oilPush.pushedTo.col,row:oilPush.pushedTo.row},{col:8,row:3});
  assert.equal(c.oilDistance(hero.cell,c.oil[0].cell),0);
});

test('victory requires all three rats and restart restores their positions',()=>{
  const c=encounter();
  for(const enemy of c.enemies.slice(0,2))enemy.hp=0;
  c.checkOutcome();assert.equal(c.status,'playing');
  c.enemies[2].hp=0;c.checkOutcome();assert.equal(c.status,'victory');
  c.reset();assert.equal(c.status,'playing');
  assert.deepEqual(c.enemies.map(e=>({col:e.cell.col,row:e.cell.row})),GANGUE.map(e=>e.spawn));
  assert.deepEqual(c.enemies.map(e=>e.hp),GANGUE.map(e=>e.maxHp));
});

test('Gole Seco leaves oil and Pavio ignites it with friendly fire',()=>{
  const c=encounter(),hero=c.heroes[0],brutus=c.enemies.find(e=>e.kind==='brutus');
  hero.cell={...c.tiles.find(t=>t.col===4&&t.row===3)};
  const gole=turn(c,'gole-seco');
  assert.equal(c.planEnemyAttack().skill,'Garrafa de óleo');
  const thrown=c.enemyAttack();assert.equal(thrown.hits[0].damage,5);
  assert.equal(c.oil.length,1);assert.deepEqual({col:c.oil[0].cell.col,row:c.oil[0].cell.row},{col:4,row:3});
  assert.equal(c.oil[0].expiresRound,c.round+GANGUE_OIL.durationRounds);
  brutus.cell={...c.tiles.find(t=>t.col===3&&t.row===3)};
  turn(c,'pavio');assert.equal(c.planEnemyAttack().skill,'Explosão de óleo');
  const blast=c.enemyAttack();assert.equal(blast.explosion.radius,1);
  assert.equal(blast.hits.find(hit=>hit.target===hero.id).damage,8);
  assert.equal(blast.hits.find(hit=>hit.target===brutus.id).damage,8);
  assert.equal(c.oil.length,0);assert.equal(c.enemyAttack().ok,false);
  assert.equal(c.enemies.find(e=>e.kind==='pavio').needsReload,true);
  assert.equal(gole.hp,16);
});

test('oil expires after three rounds and reset clears it',()=>{
  const c=encounter(),hero=c.heroes[0];
  hero.cell={...c.tiles.find(t=>t.col===5&&t.row===2)};
  turn(c,'gole-seco');c.enemyAttack();assert.equal(c.oil.length,1);
  c.round=c.oil[0].expiresRound-1;c.cursor=c.order.length-1;c.advance();
  assert.equal(c.oil.length,0);
  c.reset();assert.equal(c.oil.length,0);
});
