import { cellKey,findPath } from './grid.js';
import { LION_CUB_STATS,GANGUE_OIL } from './encounters.js';
import { PROP_STATS,propDistance,traceLog } from './environment.js';
import { FUSIVEL_BASIC,FUSIVEL_SKILLS,FUSIVEL_SKILL_BY_ID } from './fusivel-skills.js';
import { HERO_SKILLS,SIGNATURE_SKILLS,SKILL_BY_ID,SCAVENGE_LOOT } from './hero-skills.js';

const isRosnaldo=actor=>actor.kind==='rosnaldo'||actor.id==='rosnaldo';
const CARDINAL_DIRS=[{dc:1,dr:0},{dc:-1,dr:0},{dc:0,dr:1},{dc:0,dr:-1}];

export const HERO_STATS=[
  {initiative:10,damage:10,range:1,skill:'Coice',special:'Metralhadora de cocô',specialRange:4,maxMana:10,manaRegen:3,manaCost:8,pellets:10,pelletDamage:1,critChance:.25,luck:0,dodgeChance:0,move:3},
  {initiative:12,damage:FUSIVEL_BASIC.damage,range:FUSIVEL_BASIC.range,skill:FUSIVEL_BASIC.name,special:FUSIVEL_SKILLS[0].name,specialRange:FUSIVEL_SKILLS[0].range,specialDamage:FUSIVEL_SKILLS[0].damage,maxMana:10,manaRegen:3,manaCost:FUSIVEL_SKILLS[0].manaCost,luck:0,dodgeChance:0,move:3},
  {initiative:6,damage:16,range:4,skill:'Arremessar objeto',special:'Garrafada',specialRange:3,specialDamage:12,bleedDamage:3,bleedTurns:3,maxMana:10,manaRegen:3,manaCost:6,luck:0,dodgeChance:0,move:3},
];

export class Combat {
  constructor({tiles,heroes,boss,enemies,props=[],random=Math.random,unlockedRatSkills,unlockedSkills}){
    this.random=random;
    this.tiles=tiles.map(t=>t.userData??t);
    this.propLayout=props.map(p=>({...p,cell:{...p.cell}}));
    const ratList=unlockedSkills?.rat??unlockedRatSkills;
    const validSkills=Array.isArray(ratList)?[...new Set(ratList.filter(id=>FUSIVEL_SKILL_BY_ID[id]))]:[];
    this.unlockedSkills={};
    for(const heroId of Object.keys(HERO_SKILLS)){
      if(heroId==='rat')continue;
      const list=Array.isArray(unlockedSkills?.[heroId])?unlockedSkills[heroId]:SIGNATURE_SKILLS[heroId]??[];
      this.unlockedSkills[heroId]=[...new Set(list.filter(id=>HERO_SKILLS[heroId].some(skill=>skill.id===id)))];
    }
    this.unlockedSkills.rat=validSkills.length?validSkills:[FUSIVEL_SKILLS[Math.floor(this.random()*FUSIVEL_SKILLS.length)].id];
    this.barricadeSerial=0;
    this.heroes=heroes.map((hero,index)=>({movesPerTurn:1,attacksPerTurn:1,...HERO_STATS[index],...hero,baseLuck:hero.luck??HERO_STATS[index]?.luck??0,baseDodgeChance:hero.dodgeChance??HERO_STATS[index]?.dodgeChance??0,index,team:'hero',startCell:{...hero.cell},mutations:hero.mutations??new Set()}));
    this.enemies=(enemies??[boss]).map(enemy=>({initiative:8,team:'enemy',damage:8,luck:0,dodgeChance:0,...enemy,baseLuck:enemy.luck??0,baseDodgeChance:enemy.dodgeChance??0,startCell:enemy.cell?{...enemy.cell}:null,startCells:enemy.cells?.map(cell=>({...cell})),mutations:new Set()}));
    this.selectedEnemy=this.enemies[0];
    this.actors=[...this.heroes,...this.enemies];
    this.order=[...this.actors].sort((a,b)=>b.initiative-a.initiative);
    this.initialEnemies=[...this.enemies];this.initialOrder=[...this.order];
    this.reset();
  }
  reset(){
    this.oil=[];this.oilSerial=0;
    this.props=this.propLayout.map(p=>({...PROP_STATS[p.kind],...p,cell:{...p.cell},used:false}));this.environmentAction=null;
    this.enemies=[...this.initialEnemies];this.actors=[...this.heroes,...this.enemies];this.order=[...this.initialOrder];this.summonSerial=0;
    for(const actor of this.actors){actor.hp=actor.startHp??actor.maxHp;actor.luck=actor.baseLuck??0;actor.dodgeChance=actor.baseDodgeChance??0;actor.shield=null;actor.carapaca=actor.startCarapaca??0;actor.contusao=null;actor.bleeding=null;actor.poison=null;actor.shocked=null;actor.electrified=null;actor.overcharge=null;actor.vigil=null;actor.turnsTaken=0;actor.lastSummonTurn=null;actor.needsReload=false;actor.mutations.clear();if(actor.startCell)actor.cell={...actor.startCell};if(actor.startCells)actor.cells=actor.startCells.map(cell=>({...cell}));}
    this.selectedEnemy=this.enemies[0];
    for(const hero of this.heroes)hero.mana=hero.maxMana;
    for(const hero of this.heroes)hero.carried=hero.id==='raccoon'?{kind:'can',name:'Lata amassada'}:null;
    this.cursor=0;this.round=1;this.status='playing';this.enemyActed=false;this.barrage=null;this.turnResult=null;this.turnResults=[];this.resetTurnResources();
  }
  resetTurnResources(){
    this.movesRemaining=this.current.team==='hero'?this.current.movesPerTurn:0;
    this.attacksRemaining=this.current.team==='hero'?this.current.attacksPerTurn:0;
    this.bonusRemaining=this.current.team==='hero'?1:0;
    this.batteryUsedThisTurn=false;
    this.vigilChecked=false;
  }
  get current(){return this.order[this.cursor];}
  get boss(){return this.selectedEnemy;}
  cellsOf(actor){return actor.cells??[actor.cell];}
  selectTarget(id){const enemy=this.enemies.find(enemy=>enemy.id===id&&enemy.hp>0);if(!enemy||this.barrage)return false;this.selectedEnemy=enemy;return true;}
  get queue(){return Array.from({length:this.order.length},(_,i)=>this.order[(this.cursor+i)%this.order.length]).filter(a=>a.hp>0);}
  get playerTurn(){return this.status==='playing'&&this.current.team==='hero';}
  range(actor=this.current){return actor.range+(actor.mutations.has('eye')?1:0);}
  specialRange(actor=this.current){return (actor.id==='rat'?this.ratSkills()[0]?.range??actor.specialRange:actor.specialRange)+(actor.mutations.has('eye')?1:0);}
  specialDamage(actor=this.current){return (actor.id==='rat'?this.ratSkills()[0]?.damage??actor.specialDamage:actor.specialDamage)+(actor.mutations.has('horn')?3:0);}
  specialDescription(actor=this.current){
    if(actor.pellets)return `${actor.pellets} tiros × ${actor.pelletDamage} dano · ${Math.round(this.critChance(actor,true)*100)}% crítico (2×) por tiro${actor.mutations.has('horn')?' · +3 no primeiro tiro':''}`;
    if(actor.id==='rat')return this.ratSkills()[0]?.description??'';
    return `${this.specialDamage(actor)} dano${actor.bleedTurns?` + sangra ${actor.bleedDamage} por ${actor.bleedTurns} turnos`:''}`;
  }
  damage(actor=this.current){return actor.damage+(actor.mutations.has('horn')?3:0);}
  moveLimit(actor=this.current){return Math.max(1,(actor.move??3)+(actor.electrified?.moveBonus??0)-(actor.shocked?.movePenalty??0));}
  critChance(actor=this.current,isPellet=false){const base=isPellet||(actor.id==='rat')?(actor.critChance??0):0;return Math.min(1,base+(actor.critBonus??0)+(actor.electrified?.critBonus??0));}
  luck(actor=this.current){return actor.luck??0;}
  dodgeChance(actor=this.current){return Math.min(.95,Math.max(0,actor.dodgeChance??0));}
  grantShield(target,hp,turns=2){
    if(!target||hp<=0)return null;
    target.shield={hp:(target.shield?.hp??0)+hp,turns};
    return target.shield;
  }
  grantCarapaca(target,charges=1){
    if(!target||charges<=0)return 0;
    target.carapaca=(target.carapaca??0)+charges;
    return target.carapaca;
  }
  applyContusao(target,stacks=1,turns=2){
    if(!target||stacks<=0)return null;
    target.contusao={stacks:(target.contusao?.stacks??0)+stacks,turns};
    return target.contusao;
  }
  applyDamage(target,rawDamage,{dodgeable=true,canTriggerCarapaca=true}={}){
    if(dodgeable&&this.dodgeChance(target)>0&&this.random()<this.dodgeChance(target)){
      return {damage:0,dodged:true,blockedByCarapaca:false,shieldAbsorbed:0,hp:target.hp};
    }
    if(canTriggerCarapaca&&rawDamage>0&&(target.carapaca??0)>0){
      target.carapaca--;
      return {damage:0,dodged:false,blockedByCarapaca:true,shieldAbsorbed:0,hp:target.hp};
    }
    let remaining=rawDamage>0?rawDamage+(target.contusao?.stacks??0):0;
    let shieldAbsorbed=0;
    if(remaining>0&&target.shield?.hp>0){
      shieldAbsorbed=Math.min(target.shield.hp,remaining);
      target.shield.hp-=shieldAbsorbed;
      remaining-=shieldAbsorbed;
      if(target.shield.hp<=0)target.shield=null;
    }
    const damage=Math.min(target.hp,remaining);
    target.hp-=damage;
    return {damage,dodged:false,blockedByCarapaca:false,shieldAbsorbed,hp:target.hp};
  }
  get unlockedRatSkills(){return this.unlockedSkills.rat;}
  set unlockedRatSkills(list){this.unlockedSkills.rat=list;}
  heroSkills(heroId=this.current.id){return (HERO_SKILLS[heroId]??[]).filter(skill=>this.unlockedSkills[heroId]?.includes(skill.id));}
  skillOf(skillId,actor=this.current){
    const skill=SKILL_BY_ID[skillId];
    return skill&&HERO_SKILLS[actor.id]?.includes(skill)?skill:null;
  }
  ratSkills(){return this.heroSkills('rat');}
  unlockRandomRatSkill(random=this.random){
    const locked=FUSIVEL_SKILLS.filter(skill=>!this.unlockedRatSkills.includes(skill.id));
    if(!locked.length)return null;
    const picked=locked[Math.floor(random()*locked.length)];
    this.unlockedRatSkills.push(picked.id);
    return picked;
  }
  areaCells(center,radius=1){return this.tiles.filter(cell=>Math.max(Math.abs(cell.col-center.col),Math.abs(cell.row-center.row))<=radius);}
  pairDistance(a,b){return Math.min(...this.cellsOf(a).flatMap(c1=>this.cellsOf(b).map(c2=>Math.abs(c1.col-c2.col)+Math.abs(c1.row-c2.row))));}
  distance(actor,target=this.boss){return Math.min(...this.cellsOf(target).map(cell=>Math.abs(actor.cell.col-cell.col)+Math.abs(actor.cell.row-cell.row)));}
  oilDistance(a,b){return Math.abs(a.col-b.col)+Math.abs(a.row-b.row);}
  tileAt(col,row){return this.tiles.find(tile=>tile.col===col&&tile.row===row);}
  brutusArc(origin,dir){
    return [
      this.tileAt(origin.col+dir.dc-dir.dr,origin.row+dir.dr+dir.dc),
      this.tileAt(origin.col+dir.dc,origin.row+dir.dr),
      this.tileAt(origin.col+dir.dc+dir.dr,origin.row+dir.dr-dir.dc),
    ].filter(Boolean).map(tile=>({...tile}));
  }
  traceBrutusPush(startCell,dir,occupied){
    let cur=startCell;const pushPath=[];
    while(true){
      const next=this.tileAt(cur.col+dir.dc,cur.row+dir.dr);
      if(!next||next.blocked||occupied.has(cellKey(next)))break;
      cur=next;pushPath.push({...next});
    }
    const barrier=this.tileAt(cur.col+dir.dc,cur.row+dir.dr);
    const stopReason=barrier?.blocked?'obstacle':barrier&&occupied.has(cellKey(barrier))?'actor':(dir.dc<0||dir.dr<0)?'wall':'edge';
    return {finalCell:{...cur},pushPath,slammed:stopReason!=='edge',stopReason};
  }
  evaluateBrutusSwing(actor,standCell,dir,alive,path=[]){
    const arcCells=this.brutusArc(standCell,dir);
    const targets=alive.filter(hero=>arcCells.some(c=>c.col===hero.cell.col&&c.row===hero.cell.row))
      .sort((a,b)=>a.hp-b.hp||a.index-b.index);
    if(!targets.length)return null;
    const simOccupied=this.occupied(actor.id);simOccupied.add(cellKey(standCell));
    const pavioAlive=this.enemies.some(e=>e.kind==='pavio'&&e.hp>0);
    const oilBonus=pavioAlive?GANGUE_OIL.explosionDamage:2;
    let directDamage=0,slams=0,oilHits=0,oilAdjacent=0;
    for(const hero of targets){
      simOccupied.delete(cellKey(hero.cell));
      const clubDamage=Math.min(hero.hp,Math.max(1,actor.damage-(actor.poison?.stacks??0)-(hero.mutations.has('tail')?2:0)));
      const hpAfterClub=hero.hp-clubDamage;
      let wallDamage=0,finalCell={...hero.cell};
      if(hpAfterClub>0){
        const push=this.traceBrutusPush(hero.cell,dir,simOccupied);
        finalCell=push.finalCell;
        if(push.slammed){wallDamage=Math.min(hpAfterClub,actor.wallDamage??1);slams++;}
        if(hpAfterClub-wallDamage>0&&this.oil.length){
          if(this.oil.some(oil=>this.oilDistance(finalCell,oil.cell)===0))oilHits++;
          else if(this.oil.some(oil=>this.oilDistance(finalCell,oil.cell)<=GANGUE_OIL.explosionRadius))oilAdjacent++;
        }
      }
      if(hpAfterClub-wallDamage>0)simOccupied.add(cellKey(finalCell));
      directDamage+=clubDamage+wallDamage;
    }
    const expectedDamage=directDamage+oilHits*oilBonus+oilAdjacent*Math.max(1,oilBonus-2);
    const centerHit=targets.some(h=>h.cell.col===standCell.col+dir.dc&&h.cell.row===standCell.row+dir.dr)?1:0;
    const minHp=Math.min(...targets.map(h=>h.hp));
    return {standCell,dir,arcCells,targets,directDamage,expectedDamage,slams,oilHits,centerHit,minHp,steps:path.length,path};
  }
  compareBrutusOptions(a,b){
    return b.targets.length-a.targets.length
      ||b.expectedDamage-a.expectedDamage
      ||b.directDamage-a.directDamage
      ||b.oilHits-a.oilHits
      ||b.slams-a.slams
      ||a.steps-b.steps
      ||b.centerHit-a.centerHit
      ||a.minHp-b.minHp;
  }
  occupied(except){
    const cells=new Set();
    for(const prop of this.props)if(!prop.used)cells.add(cellKey(prop.cell));
    for(const actor of this.actors)if(actor.hp>0&&actor.id!==except)for(const cell of this.cellsOf(actor))cells.add(cellKey(cell));
    return cells;
  }
  guard(){
    if(this.status!=='playing')return 'O combate terminou.';
    if(this.barrage)return 'Espere a rajada terminar.';
    if(this.environmentAction)return 'Espere a interação terminar.';
    if(!this.playerTurn)return `Espere o turno de ${this.current.name}.`;
    return null;
  }
  moveGuard(){return this.guard()||(this.movesRemaining<=0?'Sem movimentos neste turno.':null);}
  attackGuard(special=false,skillId=null){
    const reason=this.guard();if(reason)return reason;
    if(!special&&this.current.id==='raccoon'&&!this.current.carried){
      if(this.props.some(prop=>this.canScavenge(prop.id).ok))return null;
      return 'Sem item alcançável. Aproxime-se de uma pedra para recolhê-la.';
    }
    if(!special&&this.attacksRemaining<=0)return 'Sem ataques neste turno.';
    if(special&&this.current.id==='rat'){
      const id=skillId??this.ratSkills()[0]?.id;
      return this.skillGuard(id);
    }
    if(special&&this.current.mana<this.current.manaCost)return `Mana insuficiente: ${this.current.special} precisa de ${this.current.manaCost} de mana. Recupera +${this.current.manaRegen} no início do próximo turno deste bicho.`;
    return null;
  }
  skillGuard(skillId){
    const reason=this.guard();if(reason)return reason;
    const skill=this.skillOf(skillId)??(this.current.id!=='rat'?this.heroSkills()[0]:null);
    if(!skill||!this.unlockedSkills[this.current.id]?.includes(skill.id))return 'Habilidade ainda não liberada nesta partida.';
    if(skill.legacy)return this.attackGuard(true);
    if(skill.id==='fucar'&&this.current.carried)return 'Graxinin já carrega um objeto. Arremesse-o antes de fuçar o lixo.';
    if(this.current.mana<skill.manaCost)return `Mana insuficiente: ${skill.name} precisa de ${skill.manaCost} de mana.`;
    if(skill.hpCost){
      if(this.batteryUsedThisTurn)return `${skill.name} só pode ser usada 1 vez por turno.`;
      if(this.current.hp<=skill.hpCost)return `Vida insuficiente: precisa de mais de ${skill.hpCost} HP para usar ${skill.name}.`;
    }
    return null;
  }
  skillRange(skillId,actor=this.current){
    const skill=this.skillOf(skillId,actor);
    if(!skill)return 0;
    if(skill.legacy)return this.specialRange(actor);
    return skill.range+(actor.mutations.has('eye')&&skill.range>0?1:0);
  }
  skillTargetCells(skillId){
    if(!this.playerTurn)return [];
    const skill=this.skillOf(skillId)??(this.current.id!=='rat'?this.heroSkills()[0]:null);
    if(!skill||!this.unlockedSkills[this.current.id]?.includes(skill.id))return [];
    if(skill.legacy)return this.targetCells(true);
    const range=this.skillRange(skill.id),origin=this.current.cell,minRange=skill.minRange??0;
    if(skill.target==='ally')return this.heroes.filter(hero=>hero.hp>0&&this.distance(this.current,hero)>=minRange&&this.distance(this.current,hero)<=range).map(hero=>this.tileAt(hero.cell.col,hero.cell.row)).filter(Boolean);
    if(skill.target==='self')return [this.tileAt(origin.col,origin.row)].filter(Boolean);
    if(skill.target==='cell'){const occupied=this.occupied();return this.tiles.filter(cell=>{const d=Math.abs(cell.col-origin.col)+Math.abs(cell.row-origin.row);return d>=minRange&&d<=range&&!cell.blocked&&!occupied.has(cellKey(cell));});}
    if(skill.target==='area')return this.tiles.filter(cell=>Math.abs(cell.col-origin.col)+Math.abs(cell.row-origin.row)<=range);
    return this.tiles.filter(cell=>{const distance=Math.abs(cell.col-origin.col)+Math.abs(cell.row-origin.row);return distance>0&&distance<=range;});
  }
  targetCells(special=false){
    if(!this.playerTurn)return [];
    if(special&&this.current.id==='rat')return this.skillTargetCells(this.ratSkills()[0]?.id);
    if(!special&&this.current.id==='raccoon'&&!this.current.carried)return this.props.filter(p=>this.canScavenge(p.id).ok).map(p=>this.tiles.find(c=>cellKey(c)===cellKey(p.cell))).filter(Boolean);
    const range=special?this.specialRange():this.range(),origin=this.current.cell;
    return this.tiles.filter(cell=>{const distance=Math.abs(cell.col-origin.col)+Math.abs(cell.row-origin.row);return distance>0&&distance<=range;});
  }
  pathTo(goal){return findPath(this.tiles,this.current.cell,goal,this.occupied(this.current.id));}
  canMove(goal){
    const reason=this.moveGuard();if(reason)return {ok:false,reason};
    const path=this.pathTo(goal),limit=this.moveLimit(this.current);
    if(!path)return {ok:false,reason:'Essa casa está ocupada ou não tem um caminho livre.'};
    if(path.length>limit)return {ok:false,reason:`Você pode andar até ${limit} casas por movimento.`};
    return {ok:true,path};
  }
  move(goal){
    const result=this.canMove(goal);if(!result.ok||!result.path.length)return result;
    this.movesRemaining--;this.current.cell={...goal};return result;
  }
  canUseSkill(skillId,target){
    const reason=this.skillGuard(skillId);if(reason)return {ok:false,reason};
    const skill=this.skillOf(skillId)??this.heroSkills()[0];
    if(skill.legacy){const valid=this.canAttack(true,target);return valid.ok?{...valid,skill,target}:valid;}
    const range=this.skillRange(skill.id);
    if(skill.target==='self')return {ok:true,skill,target:this.current};
    if(skill.target==='ally'){
      const ally=target??this.current;
      if(!this.heroes.includes(ally)||ally.hp<=0)return {ok:false,reason:`Escolha um aliado vivo (ou o próprio ${this.current.name}).`};
      if(this.distance(this.current,ally)>range)return {ok:false,reason:`Fora de alcance. ${skill.name}: até ${range} casa${range>1?'s':''}.`};
      return {ok:true,skill,target:ally};
    }
    if(skill.target==='cell'){
      const cell=target&&Number.isInteger(target.col)&&Number.isInteger(target.row)?this.tileAt(target.col,target.row):null;
      if(!cell)return {ok:false,reason:`Escolha uma casa vazia a até ${range} casas.`};
      const dist=Math.abs(cell.col-this.current.cell.col)+Math.abs(cell.row-this.current.cell.row);
      if(dist<(skill.minRange??0)||dist>range)return {ok:false,reason:`Fora de alcance. ${skill.name}: até ${range} casas.`};
      if(cell.blocked||this.occupied().has(cellKey(cell)))return {ok:false,reason:'Essa casa está ocupada.'};
      return {ok:true,skill,cell};
    }
    if(skill.target==='area'){
      let cell=null;
      if(target?.cells||this.enemies.includes(target)){
        const cells=this.cellsOf(target).filter(c=>Math.abs(c.col-this.current.cell.col)+Math.abs(c.row-this.current.cell.row)<=range);
        cell=cells.sort((a,b)=>(Math.abs(a.col-this.current.cell.col)+Math.abs(a.row-this.current.cell.row))-(Math.abs(b.col-this.current.cell.col)+Math.abs(b.row-this.current.cell.row)))[0]??null;
      }else if(target&&Number.isInteger(target.col)&&Number.isInteger(target.row)){
        cell=this.tileAt(target.col,target.row);
      }
      if(!cell)return {ok:false,reason:`Escolha uma casa a até ${range} casas.`};
      const dist=Math.abs(cell.col-this.current.cell.col)+Math.abs(cell.row-this.current.cell.row);
      if(dist>range)return {ok:false,reason:`Fora de alcance. ${skill.name}: até ${range} casa${range>1?'s':''}.`};
      return {ok:true,skill,cell};
    }
    const enemy=target??this.boss;
    if(!this.enemies.includes(enemy)||enemy.hp<=0)return {ok:false,reason:'Escolha um inimigo vivo.'};
    if(this.distance(this.current,enemy)>range)return {ok:false,reason:`Fora de alcance. ${skill.name}: até ${range} casa${range>1?'s':''} do alvo.`};
    return {ok:true,skill,target:enemy};
  }
  useSkill(skillId,target){
    const valid=this.canUseSkill(skillId,target);if(!valid.ok)return valid;
    if(valid.skill.legacy)return {...this.attack(true,valid.target),skillId:valid.skill.id};
    const actor=this.current,skill=valid.skill,manaSpent=skill.manaCost;
    actor.mana-=manaSpent;
    const critChance=this.critChance(actor);
    const rollHitDamage=(base)=>{
      const critical=critChance>0&&this.random()<critChance;
      return {raw:base*(critical?2:1),critical};
    };
    const ratDamageBonus=(actor.mutations.has('horn')?3:0)+(actor.damageBonus??0);
    if(skill.id==='dente'){
      const enemy=valid.target;
      const {raw,critical}=rollHitDamage(skill.damage+ratDamageBonus);
      const damage=Math.min(enemy.hp,raw);enemy.hp-=damage;
      const healed=Math.min(skill.heal,damage,actor.maxHp-actor.hp);actor.hp+=healed;
      let poisoned=0;
      if(enemy.hp>0){
        poisoned=Math.min(skill.maxPoisonStacks,(enemy.poison?.stacks??0)+1);
        enemy.poison={damage:skill.poisonDamage,turns:skill.poisonTurns,stacks:poisoned,source:actor.id};
      }
      this.checkOutcome();
      return {ok:true,skillId:skill.id,skill:skill.name,special:true,manaSpent,source:actor.id,healed,hits:[{target:enemy.id,damage,hp:enemy.hp,critical,poisoned}]};
    }
    if(skill.id==='curto'){
      const primary=valid.target;
      const chainTargets=this.enemies.filter(e=>e.hp>0&&e!==primary&&this.pairDistance(primary,e)<=skill.chainRange)
        .sort((a,b)=>this.pairDistance(primary,a)-this.pairDistance(primary,b)||a.hp-b.hp||this.enemies.indexOf(a)-this.enemies.indexOf(b))
        .slice(0,skill.maxChains);
      const targets=[primary,...chainTargets];
      const hits=targets.map((enemy,i)=>{
        const base=i===0?skill.damage+ratDamageBonus:skill.chainDamage;
        const {raw,critical}=rollHitDamage(base);
        const damage=Math.min(enemy.hp,raw);enemy.hp-=damage;
        return {target:enemy.id,damage,hp:enemy.hp,critical,chain:i>0};
      });
      this.checkOutcome();
      return {ok:true,skillId:skill.id,skill:skill.name,special:true,manaSpent,source:actor.id,hits};
    }
    if(skill.id==='estouro'){
      const area=this.areaCells(valid.cell,skill.radius),areaSet=new Set(area.map(cellKey));
      const targets=this.enemies.filter(enemy=>enemy.hp>0&&this.cellsOf(enemy).some(c=>areaSet.has(cellKey(c))));
      const hits=targets.map(enemy=>{
        const {raw,critical}=rollHitDamage(skill.damage+ratDamageBonus);
        const damage=Math.min(enemy.hp,raw);enemy.hp-=damage;
        if(enemy.hp>0)enemy.shocked={turns:skill.shockTurns,movePenalty:skill.movePenalty};
        return {target:enemy.id,damage,hp:enemy.hp,critical,shocked:enemy.hp>0};
      });
      const triggeredOil=this.oil.filter(oil=>areaSet.has(cellKey(oil.cell)));
      const explosions=[];
      if(triggeredOil.length){
        const triggeredIds=new Set(triggeredOil.map(o=>o.id));
        this.oil=this.oil.filter(o=>!triggeredIds.has(o.id));
        for(const oil of triggeredOil){
          explosions.push({cell:{...oil.cell},radius:GANGUE_OIL.explosionRadius});
          for(const unit of this.actors){
            if(unit.hp<=0||Math.min(...this.cellsOf(unit).map(c=>this.oilDistance(c,oil.cell)))>GANGUE_OIL.explosionRadius)continue;
            const damage=Math.min(unit.hp,Math.max(1,GANGUE_OIL.explosionDamage-(unit.mutations.has('tail')?2:0)));
            unit.hp-=damage;
            hits.push({target:unit.id,damage,hp:unit.hp,explosion:true});
          }
        }
      }
      this.checkOutcome();
      return {ok:true,skillId:skill.id,skill:skill.name,special:true,manaSpent,source:actor.id,areaCenter:{...valid.cell},areaCells:area,hits,explosion:explosions[0]??null,explosions};
    }
    if(skill.id==='fio'){
      const ally=valid.target;
      ally.electrified={turns:skill.duration,critBonus:skill.critBonus,moveBonus:skill.moveBonus};
      return {ok:true,skillId:skill.id,skill:skill.name,special:true,manaSpent,source:actor.id,hits:[],buff:{target:ally.id,kind:'electrified',turns:skill.duration}};
    }
    const newSkill=this.useHeroSkill(actor,skill,valid,rollHitDamage,ratDamageBonus);
    if(newSkill)return newSkill;
    actor.hp-=skill.hpCost;this.batteryUsedThisTurn=true;
    const manaGain=Math.min(skill.manaGain,actor.maxMana-actor.mana);
    actor.mana+=manaGain;
    actor.overcharge={turns:skill.duration,manaBonus:skill.regenBonus};
    return {ok:true,skillId:skill.id,skill:skill.name,special:true,manaSpent:0,hpSpent:skill.hpCost,manaGain,source:actor.id,batteryTarget:valid.target.id,hits:[],buff:{target:actor.id,kind:'overcharge',turns:skill.duration,manaGain}};
  }
  pushDirection(from,target){
    const dc=target.cell.col-from.col,dr=target.cell.row-from.row;
    if(Math.abs(dc)>=Math.abs(dr)&&dc!==0)return {dc:Math.sign(dc),dr:0};
    return {dc:0,dr:Math.sign(dr)||1};
  }
  tracePush(start,dir,occupied,maxSteps){
    let cur=start;const pushPath=[];
    const propCells=new Set(this.props.filter(p=>!p.used).map(p=>cellKey(p.cell)));
    while(pushPath.length<maxSteps){
      const next=this.tileAt(cur.col+dir.dc,cur.row+dir.dr);
      if(!next||next.blocked||occupied.has(cellKey(next))){
        const stopReason=!next?'wall':next.blocked||propCells.has(cellKey(next))?'obstacle':'actor';
        return {finalCell:{...cur},pushPath,slammed:true,stopReason};
      }
      cur=next;pushPath.push({...next});
    }
    return {finalCell:{...cur},pushPath,slammed:false,stopReason:null};
  }
  // Skills novas de Farrapo e Graxinin. Devolve null para as do Fusível.
  useHeroSkill(actor,skill,valid,rollHitDamage,bonus){
    const base={ok:true,skillId:skill.id,skill:skill.name,special:true,manaSpent:skill.manaCost,source:actor.id};
    if(skill.id==='mula'){
      const enemy=valid.target,dir=this.pushDirection(actor.cell,enemy);
      const {raw,critical}=rollHitDamage(skill.damage+bonus);
      const hit=this.applyDamage(enemy,raw);
      let pushPath=[],slammed=false,stopReason=null,wallDamage=0,pushedTo=null,contusao=false;
      if(enemy.hp>0&&!hit.dodged&&!enemy.cells){
        const push=this.tracePush(enemy.cell,dir,this.occupied(enemy.id),skill.pushCells);
        pushPath=push.pushPath;slammed=push.slammed;stopReason=push.stopReason;
        if(pushPath.length){enemy.cell={...push.finalCell};pushedTo={...push.finalCell};}
        if(slammed){
          wallDamage=this.applyDamage(enemy,skill.slamDamage,{dodgeable:false,canTriggerCarapaca:false}).damage;
          if(enemy.hp>0){this.applyContusao(enemy,skill.contusaoStacks,skill.contusaoTurns);contusao=true;}
        }
      }
      this.checkOutcome();
      return {...base,direction:dir,hits:[{target:enemy.id,damage:hit.damage+wallDamage,clubDamage:hit.damage,wallDamage,slammed,stopReason,dodged:hit.dodged,blockedByCarapaca:hit.blockedByCarapaca,shieldAbsorbed:hit.shieldAbsorbed,hp:enemy.hp,critical,contusao,pushPath,...(pushedTo?{pushedTo}:{})}]};
    }
    if(skill.id==='bomba'){
      const area=this.areaCells(valid.cell,skill.radius),areaSet=new Set(area.map(cellKey));
      const targets=this.enemies.filter(enemy=>enemy.hp>0&&this.cellsOf(enemy).some(c=>areaSet.has(cellKey(c))));
      const hits=targets.map(enemy=>{
        const {raw,critical}=rollHitDamage(skill.damage+bonus);
        const hit=this.applyDamage(enemy,raw);
        const contusao=enemy.hp>0&&hit.damage>0;
        if(contusao)this.applyContusao(enemy,skill.contusaoStacks,skill.contusaoTurns);
        return {target:enemy.id,...hit,critical,contusao};
      });
      this.checkOutcome();
      return {...base,areaCenter:{...valid.cell},areaCells:area,hits};
    }
    if(skill.id==='orelha'){
      actor.vigil={damage:skill.damage+bonus};
      return {...base,hits:[],buff:{target:actor.id,kind:'vigil',turns:1}};
    }
    if(skill.id==='tampa'){
      const shield=this.grantShield(valid.target,skill.shield,skill.duration);
      return {...base,hits:[],buff:{target:valid.target.id,kind:'shield',turns:skill.duration,amount:shield.hp}};
    }
    if(skill.id==='fucar'){
      const loot=SCAVENGE_LOOT[Math.floor(this.random()*SCAVENGE_LOOT.length)];
      actor.carried={...loot};
      return {...base,hits:[],loot:{...loot},buff:{target:actor.id,kind:'item',turns:0,item:loot.name}};
    }
    if(skill.id==='quicante'){
      const primary=valid.target;
      const chainTargets=this.enemies.filter(e=>e.hp>0&&e!==primary&&this.pairDistance(primary,e)<=skill.chainRange)
        .sort((a,b)=>this.pairDistance(primary,a)-this.pairDistance(primary,b)||a.hp-b.hp||this.enemies.indexOf(a)-this.enemies.indexOf(b))
        .slice(0,skill.maxChains);
      const hits=[primary,...chainTargets].map((enemy,i)=>{
        const {raw,critical}=rollHitDamage(i===0?skill.damage+bonus:skill.chainDamage);
        return {target:enemy.id,...this.applyDamage(enemy,raw),critical,chain:i>0};
      });
      this.checkOutcome();
      return {...base,hits};
    }
    if(skill.id==='barricada'){
      const prop={...PROP_STATS.log,id:`barricada-${++this.barricadeSerial}`,kind:'log',cell:{col:valid.cell.col,row:valid.cell.row},used:false,spawned:true};
      this.props.push(prop);
      return {...base,hits:[],areaCenter:{...valid.cell},placedProp:prop.id};
    }
    return null;
  }
  // Orelha em Pé: o inimigo da vez, já depois de andar, leva o coice se estiver ao lado de um vigia.
  planVigil(){
    const mover=this.current;
    if(this.status!=='playing'||mover.team!=='enemy'||mover.hp<=0||this.vigilChecked)return null;
    this.vigilChecked=true;
    const guard=this.heroes.find(hero=>hero.hp>0&&hero.vigil&&this.distance(hero,mover)<=1);
    return guard?{source:guard,target:mover}:null;
  }
  resolveVigil(plan){
    const {source,target}=plan??{};
    if(!source?.vigil||!target||target.hp<=0)return {ok:false,reason:'Nada para vigiar.'};
    const damage=source.vigil.damage;source.vigil=null;
    const hit=this.applyDamage(target,damage);
    this.checkOutcome();
    return {ok:true,skill:'Orelha em Pé',skillId:'orelha',reaction:true,source:source.id,hits:[{target:target.id,...hit}]};
  }
  canAttack(special=false,target=this.boss){
    if(special&&this.current.id==='rat'){
      const skill=this.ratSkills()[0];
      if(!skill)return {ok:false,reason:'Fusível não tem habilidades liberadas.'};
      return this.canUseSkill(skill.id,skill.target==='ally'?(target?.team==='hero'?target:this.current):target);
    }
    const reason=this.attackGuard(special);if(reason)return {ok:false,reason};
    if(!special&&this.current.id==='raccoon'&&!this.current.carried)return {ok:false,reason:'Escolha um item no chão para recolher.'};
    const range=special?this.specialRange():this.range();
    if(!this.enemies.includes(target)||target.hp<=0)return {ok:false,reason:'Escolha um inimigo vivo.'};
    if(this.distance(this.current,target)>range)return {ok:false,reason:`Fora de alcance. ${special?this.current.special:this.current.skill}: até ${range} casa${range>1?'s':''} do alvo.`};
    return {ok:true};
  }
  attack(special=false,target=this.boss){
    if(special&&this.current.id==='rat'){
      const skill=this.ratSkills()[0];
      if(!skill)return {ok:false,reason:'Fusível não tem habilidades liberadas.'};
      return this.useSkill(skill.id,skill.target==='ally'?(target?.team==='hero'?target:this.current):target);
    }
    if(special&&this.current.pellets){
      const result=this.beginBarrage(target);if(!result.ok)return result;
      while(this.barrage)result.hits.push(...this.barrageHit().hits);
      return result;
    }
    const valid=this.canAttack(special,target);if(!valid.ok)return valid;
    const actor=this.current,manaSpent=special?actor.manaCost:0;
    if(!special)this.attacksRemaining--;actor.mana-=manaSpent;
    const objectKind=!special&&actor.id==='raccoon'?actor.carried?.kind:null;
    const objectBleeds=!special&&actor.id==='raccoon'&&!!actor.carried?.bleeds;
    if(objectKind)actor.carried=null;
    const critChance=this.critChance(actor),critical=critChance>0&&this.random()<critChance;
    const rawDamage=(special?this.specialDamage():this.damage())*(critical?2:1);
    const hit=this.applyDamage(target,rawDamage);
    const applyBleed=(special||objectBleeds)&&!!actor.bleedTurns&&target.hp>0&&!hit.dodged&&!hit.blockedByCarapaca;
    if(applyBleed)target.bleeding={damage:actor.bleedDamage,turns:actor.bleedTurns,source:actor.id};
    this.checkOutcome();
    return {ok:true,skill:special?actor.special:actor.skill,objectKind,special,manaSpent,source:actor.id,hits:[{target:target.id,...hit,critical,bleeding:applyBleed}]};
  }
  interactionGuard(){return this.guard()||(this.bonusRemaining<=0?'Sem interação bônus neste turno.':null);}
  canScavenge(id){
    const reason=this.guard();if(reason)return {ok:false,reason};
    if(this.current.id!=='raccoon'||this.current.carried)return {ok:false,reason:'Graxinin precisa estar de mãos vazias.'};
    const prop=this.props.find(p=>p.id===id&&!p.used&&p.kind!=='log');
    if(!prop)return {ok:false,reason:'Escolha um item disponível.'};
    const occupied=this.occupied(this.current.id);
    occupied.delete(cellKey(prop.cell));
    const path=findPath(this.tiles,this.current.cell,prop.cell,occupied);
    if(!path)return {ok:false,reason:'Não há caminho livre até a pedra.'};
    if(path.length>this.current.move||path.length&&this.movesRemaining<=0)return {ok:false,reason:'A pedra está além do deslocamento disponível neste turno.'};
    return {ok:true,prop,path,pickup:true};
  }
  beginScavenge(id){
    const plan=this.canScavenge(id);if(!plan.ok)return plan;
    if(plan.path.length)this.movesRemaining--;
    this.attacksRemaining=0;
    this.current.cell={...plan.prop.cell};plan.prop.used=true;
    const action={...plan,source:this.current.id,kind:'pickup',fromAttack:true,hitsDone:new Set()};
    this.environmentAction=action;
    return {ok:true,action};
  }
  canInteract(id,target){
    const reason=this.interactionGuard();if(reason)return {ok:false,reason};
    const prop=this.props.find(p=>p.id===id&&!p.used);
    if(!prop)return {ok:false,reason:'Este objeto já foi usado.'};
    if(propDistance(this.current.cell,prop.cell)>1)return {ok:false,reason:'Aproxime-se: o objeto precisa estar na sua casa ou numa casa adjacente.'};
    if(prop.kind==='log'){
      const plan=traceLog(this,prop,this.current);
      if(!plan.path.length)return {ok:false,reason:'O tronco não tem espaço para rolar. Empurre pelo lado oposto à trajetória desejada.'};
      return {ok:true,prop,...plan};
    }
    if(this.current.id==='raccoon')return this.current.carried?{ok:false,reason:'Graxinin já carrega um objeto. Arremesse-o antes de recolher outro.'}:{ok:true,prop,pickup:true};
    if(target&&(!this.enemies.includes(target)||target.hp<=0||this.distance(this.current,target)>prop.range))return {ok:false,reason:`Escolha um inimigo a até ${prop.range} casas do bicho.`};
    return {ok:true,prop};
  }
  beginInteraction(id,target){
    const plan=this.canInteract(id,target);if(!plan.ok)return plan;
    if(plan.prop.kind!=='log'&&!plan.pickup&&!target)return {ok:false,reason:'Escolha um inimigo para arremessar o item.'};
    this.bonusRemaining--;plan.prop.used=true;
    const action={...plan,source:this.current.id,kind:plan.pickup?'pickup':plan.prop.kind,target,hitsDone:new Set()};
    this.environmentAction=action;return {ok:true,action};
  }
  interactionHit(step=1){
    const action=this.environmentAction;if(!action)return {ok:false};
    const actor=this.actors.find(a=>a.id===action.source),hits=[];
    if(action.kind==='pickup'){actor.carried={kind:action.prop.kind,name:action.prop.name};this.attacksRemaining=actor.attacksPerTurn;}
    else{
      const targets=action.kind!=='log'?[action.target]:action.hits.filter(h=>h.step===step).map(h=>this.enemies.find(e=>e.id===h.target));
      for(const target of targets)if(target?.hp>0&&!action.hitsDone.has(target.id)){
        action.hitsDone.add(target.id);const damage=Math.min(target.hp,action.prop.damage);target.hp-=damage;hits.push({target:target.id,damage,hp:target.hp});
      }
    }
    this.checkOutcome();
    if(action.kind!=='log')this.environmentAction=null;
    return {ok:true,source:actor.id,skill:action.kind==='pickup'?`Recolher ${action.prop.name.toLowerCase()}`:action.kind==='log'?'Tronco rolante':`${action.prop.name} bônus`,hits};
  }
  finishInteraction(){this.environmentAction=null;}
  beginBarrage(target=this.boss){
    const valid=this.canAttack(true,target);if(!valid.ok)return valid;
    const actor=this.current;if(!actor.pellets)return {ok:false,reason:'Este bicho não tem rajada.'};
    actor.mana-=actor.manaCost;this.barrage={actor,target,remaining:actor.pellets};
    return {ok:true,skill:actor.special,special:true,manaSpent:actor.manaCost,source:actor.id,hits:[]};
  }
  barrageHit(){
    if(!this.barrage||this.status!=='playing')return {ok:false,reason:'Nenhuma rajada em andamento.'};
    const {actor,target}=this.barrage,critical=this.random()<this.critChance(actor,true);
    const pellet=actor.pellets-this.barrage.remaining+1;
    const rawDamage=actor.pelletDamage*(critical?2:1)+(pellet===1&&actor.mutations.has('horn')?3:0);
    const hit=this.applyDamage(target,rawDamage);
    this.barrage.remaining--;this.checkOutcome();
    if(this.barrage.remaining===0||target.hp<=0||this.status!=='playing')this.barrage=null;
    return {ok:true,skill:actor.special,special:true,source:actor.id,pellet,hits:[{target:target.id,...hit,critical}]};
  }
  planEnemyMove(){
    const actor=this.current;
    if(this.status!=='playing'||actor.team!=='enemy'||isRosnaldo(actor)||!actor.move||this.enemyActed||(actor.kind==='pavio'&&actor.needsReload))return null;
    const alive=this.heroes.filter(hero=>hero.hp>0),range=actor.range??3,moveLimit=this.moveLimit(actor);
    if(!alive.length)return null;
    if(actor.kind==='brutus'){
      const occupied=this.occupied(actor.id),reachable=[{cell:actor.cell,path:[]}];
      for(const cell of this.tiles){
        if(cell.blocked||occupied.has(cellKey(cell)))continue;
        const path=findPath(this.tiles,actor.cell,cell,occupied);
        if(path?.length&&path.length<=moveLimit)reachable.push({cell,path});
      }
      const inRange=[];
      for(const {cell,path} of reachable)for(const dir of CARDINAL_DIRS){
        const plan=this.evaluateBrutusSwing(actor,cell,dir,alive,path);
        if(plan)inRange.push(plan);
      }
      if(inRange.length){
        inRange.sort((a,b)=>this.compareBrutusOptions(a,b));
        return inRange[0].path.length?{source:actor.id,path:inRange[0].path}:null;
      }
      const distant=[];
      for(const cell of this.tiles){
        if(cell.blocked||occupied.has(cellKey(cell)))continue;
        const path=findPath(this.tiles,actor.cell,cell,occupied);
        if(!path?.length)continue;
        for(const dir of CARDINAL_DIRS){
          const plan=this.evaluateBrutusSwing(actor,cell,dir,alive,path);
          if(plan)distant.push(plan);
        }
      }
      distant.sort((a,b)=>a.steps-b.steps||this.compareBrutusOptions(a,b));
      return distant.length?{source:actor.id,path:distant[0].path.slice(0,moveLimit)}:null;
    }
    if(alive.some(hero=>this.distance(hero,actor)<=range))return null;
    const occupied=this.occupied(actor.id),options=[];
    for(const cell of this.tiles){
      if(cell.blocked||occupied.has(cellKey(cell)))continue;
      const distance=Math.min(...alive.map(hero=>Math.abs(cell.col-hero.cell.col)+Math.abs(cell.row-hero.cell.row)));
      if(distance>range)continue;
      const path=findPath(this.tiles,actor.cell,cell,occupied);
      if(path?.length)options.push({path,distance});
    }
    options.sort((a,b)=>a.path.length-b.path.length||b.distance-a.distance);
    return options.length?{source:actor.id,path:options[0].path.slice(0,moveLimit)}:null;
  }
  enemyMove(){
    const plan=this.planEnemyMove();if(!plan)return null;
    this.current.cell={...plan.path.at(-1)};return plan;
  }
  squirrelPickup(target){
    const actor=this.current,occupied=this.occupied(actor.id);
    const adjacent=this.tiles.filter(cell=>this.distance({cell},target)===1);
    const options=adjacent.map(cell=>({cell,path:findPath(this.tiles,actor.cell,cell,occupied)}))
      .filter(({path})=>path).sort((a,b)=>a.path.length-b.path.length);
    return options[0]??{cell:adjacent.find(cell=>!cell.blocked&&!occupied.has(cellKey(cell)))??adjacent[0]??target.cell,path:null};
  }
  squirrelRetreat(){
    const actor=this.current,alive=this.heroes.filter(hero=>hero.hp>0);
    const distance=cell=>Math.min(...alive.map(hero=>this.distance({cell},hero)));
    const initial=distance(actor.cell);
    if(initial>=actor.range)return [];
    const occupied=this.occupied(actor.id);
    const options=this.tiles.map(cell=>({cell,distance:distance(cell)}))
      .filter(({distance})=>distance>initial&&distance<=actor.range)
      .map(({cell,distance})=>({distance,path:findPath(this.tiles,actor.cell,cell,occupied)}))
      .filter(({path})=>path);
    options.sort((a,b)=>b.distance-a.distance||a.path.length-b.path.length);
    return options[0]?.path??[];
  }
  planEnemyAttack(){
    const actor=this.current;
    if(this.status!=='playing'||actor.team!=='enemy'||actor.hp<=0||this.enemyActed)return null;
    const alive=this.heroes.filter(a=>a.hp>0);
    if(actor.kind==='pavio'&&actor.needsReload)return {skill:'Recarga',reload:true,targets:[],damage:0};
    if(actor.kind==='pavio'){
      const options=this.oil.filter(oil=>this.oilDistance(actor.cell,oil.cell)<=actor.range)
        .map(oil=>({oil,targets:alive.filter(hero=>this.oilDistance(hero.cell,oil.cell)<=GANGUE_OIL.explosionRadius)}))
        .filter(option=>option.targets.length);
      options.sort((a,b)=>b.targets.length-a.targets.length||this.oilDistance(actor.cell,a.oil.cell)-this.oilDistance(actor.cell,b.oil.cell));
      if(options.length)return {skill:'Explosão de óleo',oilId:options[0].oil.id,targets:options[0].targets,damage:GANGUE_OIL.explosionDamage};
    }
    if(isRosnaldo(actor)&&!this.enemies.some(enemy=>enemy.kind==='lion-cub'&&enemy.hp>0)&&
      (actor.lastSummonTurn===null||actor.turnsTaken+1-actor.lastSummonTurn>=3)){
      const occupied=this.occupied();
      const spawns=this.tiles.filter(cell=>!cell.blocked&&!occupied.has(cellKey(cell))&&this.distance({cell},actor)===1)
        .slice(0,2).map(({col,row})=>({col,row}));
      if(spawns.length)return {skill:'Invocar leõezinhos',summon:true,spawns,targets:[],damage:0};
    }
    if(actor.kind==='brutus'){
      const options=CARDINAL_DIRS.map(dir=>this.evaluateBrutusSwing(actor,actor.cell,dir,alive)).filter(Boolean);
      if(!options.length)return null;
      options.sort((a,b)=>this.compareBrutusOptions(a,b));
      const best=options[0];
      return {skill:actor.skill,damage:actor.damage,direction:best.dir,arcCells:best.arcCells,targets:best.targets};
    }
    if(actor.kind==='squirrel'||actor.kind==='lion-cub'||actor.kind==='zebra'||actor.kind==='mosquito'||['pavio','gole-seco'].includes(actor.kind)){
      const nearby=alive.filter(hero=>this.distance(hero,actor)<=actor.range).sort((a,b)=>this.distance(a,actor)-this.distance(b,actor)||a.hp-b.hp||a.index-b.index);
      if(!nearby.length)return null;
      return {skill:actor.skill,damage:actor.damage,targets:[nearby[0]]};
    }
    const adjacent=alive.filter(a=>this.distance(a,actor)<=1).sort((a,b)=>a.hp-b.hp||a.index-b.index);
    if(adjacent.length)return {skill:'Mordida',damage:8,targets:[adjacent[0]]};
    const nearby=alive.filter(a=>this.distance(a,actor)<=3);
    if(nearby.length)return {skill:'Rugido',damage:3,targets:nearby};
    return {skill:'Rugido distante',damage:4,targets:[...alive].sort((a,b)=>this.distance(a,actor)-this.distance(b,actor)||a.index-b.index).slice(0,1)};
  }
  enemyAttack(){
    const plan=this.planEnemyAttack();if(!plan)return {ok:false,reason:'Não é o turno do boss.'};
    this.enemyActed=true;this.current.turnsTaken++;
    if(plan.summon){
      const source=this.current;
      const summons=plan.spawns.map(cell=>{
        let id;do{id=`lion-cub-${++this.summonSerial}`;}while(this.actors.some(actor=>actor.id===id));
        const spawnCell={...this.tiles.find(tile=>cellKey(tile)===cellKey(cell))};
        const actor={...LION_CUB_STATS,id,team:'enemy',cell:spawnCell,startCell:{...spawnCell},hp:LION_CUB_STATS.maxHp,bleeding:null,turnsTaken:0,mutations:new Set(),summonedBy:source.id};
        this.enemies.push(actor);this.actors.push(actor);this.order.push(actor);return actor;
      });
      this.order.sort((a,b)=>b.initiative-a.initiative);this.cursor=this.order.indexOf(source);
      source.lastSummonTurn=source.turnsTaken;
      return {ok:true,skill:plan.skill,source:source.id,hits:[],summons};
    }
    const source=this.current;
    if(plan.reload){source.needsReload=false;return {ok:true,skill:plan.skill,source:source.id,hits:[]};}
    if(plan.oilId){
      const oil=this.oil.find(item=>item.id===plan.oilId);
      if(!oil)return {ok:false,reason:'O óleo não está mais no chão.'};
      this.oil=this.oil.filter(item=>item.id!==oil.id);
      source.needsReload=true;
      const hits=this.actors.filter(actor=>actor.hp>0&&this.oilDistance(actor.cell,oil.cell)<=GANGUE_OIL.explosionRadius)
        .map(actor=>{const damage=Math.min(actor.hp,Math.max(1,GANGUE_OIL.explosionDamage-(actor.mutations.has('tail')?2:0)));actor.hp-=damage;return {target:actor.id,damage,hp:actor.hp};});
      this.checkOutcome();
      return {ok:true,skill:plan.skill,source:source.id,hits,explosion:{cell:{...oil.cell},radius:GANGUE_OIL.explosionRadius}};
    }
    if(source.kind==='brutus'){
      const poisonPenalty=source.poison?.stacks??0;
      const hits=plan.targets.map(actor=>{
        const rawClub=Math.max(1,plan.damage-poisonPenalty-(actor.mutations.has('tail')?2:0));
        const clubHit=this.applyDamage(actor,rawClub);
        let wallDamage=0,slammed=false,stopReason=null,pushPath=[],pushedTo=null;
        if(actor.hp>0&&!clubHit.dodged){
          const push=this.traceBrutusPush(actor.cell,plan.direction,this.occupied(actor.id));
          pushPath=push.pushPath;slammed=push.slammed;stopReason=push.stopReason;
          if(pushPath.length){actor.cell={...push.finalCell};pushedTo={...push.finalCell};}
          if(slammed){const wallHit=this.applyDamage(actor,source.wallDamage??1,{dodgeable:false});wallDamage=wallHit.damage;}
        }
        return {target:actor.id,damage:clubHit.damage+wallDamage,clubDamage:clubHit.damage,wallDamage,slammed,stopReason,dodged:clubHit.dodged,blockedByCarapaca:clubHit.blockedByCarapaca,shieldAbsorbed:clubHit.shieldAbsorbed,hp:actor.hp,pushPath,...(pushedTo?{pushedTo}:{})};
      });
      this.checkOutcome();
      return {ok:true,skill:plan.skill,source:source.id,direction:plan.direction,arcCells:plan.arcCells,hits,healed:0,burst:false,oilPlaced:null};
    }
    const poisonPenalty=source.poison?.stacks??0;
    const hits=plan.targets.map(actor=>{
      const rawDamage=Math.max(1,plan.damage-poisonPenalty-(actor.mutations.has('tail')?2:0));
      const hit=this.applyDamage(actor,rawDamage);
      return {target:actor.id,damage:hit.damage,hp:hit.hp,...(hit.dodged?{dodged:true}:{}),...(hit.blockedByCarapaca?{blockedByCarapaca:true}:{}),...(hit.shieldAbsorbed?{shieldAbsorbed:hit.shieldAbsorbed}:{})};
    });
    let healed=0,burst=false;
    if(source.kind==='mosquito'){
      healed=Math.min(source.heal,hits[0]?.damage??0);
      source.hp+=healed;
      if(source.hp>source.maxHp){burst=true;const damage=source.hp;source.hp=0;hits.push({target:source.id,damage,hp:0,burst:true});}
    }
    if(source.kind==='pavio')source.needsReload=true;
    let oilPlaced=null;
    if(source.kind==='gole-seco'){
      const cell={...plan.targets[0].cell};
      this.oil=this.oil.filter(item=>this.oilDistance(item.cell,cell)>0);
      oilPlaced={id:`oil-${++this.oilSerial}`,cell,expiresRound:this.round+GANGUE_OIL.durationRounds};
      this.oil.push(oilPlaced);
      if(this.oil.length>GANGUE_OIL.maxPuddles)this.oil.shift();
    }
    this.checkOutcome();return {ok:true,skill:plan.skill,source:source.id,hits,healed,burst,oilPlaced};
  }
  checkOutcome(){if(this.enemies.every(enemy=>enemy.hp<=0))this.status='victory';else if(this.heroes.every(a=>a.hp<=0))this.status='defeat';}
  advance(continuing=false){
    if(this.status!=='playing'||this.barrage||this.environmentAction)return false;
    if(!continuing){
      this.turnResults=[];
      const prev=this.current;
      if(prev.shocked){prev.shocked.turns--;if(prev.shocked.turns<=0)prev.shocked=null;}
      if(prev.electrified){prev.electrified.turns--;if(prev.electrified.turns<=0)prev.electrified=null;}
      if(prev.shield&&prev.shield.turns!=null){prev.shield.turns--;if(prev.shield.turns<=0)prev.shield=null;}
      if(prev.contusao&&prev.contusao.turns!=null){prev.contusao.turns--;if(prev.contusao.turns<=0)prev.contusao=null;}
    }
    do{this.cursor=(this.cursor+1)%this.order.length;if(this.cursor===0){this.round++;this.oil=this.oil.filter(oil=>oil.expiresRound>this.round);}}while(this.current.hp<=0);
    if(this.current.team==='hero'){
      this.current.vigil=null;
      const bonusRegen=this.current.overcharge?.manaBonus??0;
      this.current.mana=Math.min(this.current.maxMana,this.current.mana+this.current.manaRegen+bonusRegen);
      if(this.current.overcharge){this.current.overcharge.turns--;if(this.current.overcharge.turns<=0)this.current.overcharge=null;}
    }
    this.resetTurnResources();this.enemyActed=false;this.turnResult=null;
    const bleeding=this.current.bleeding;
    if(bleeding){
      const damage=Math.min(this.current.hp,bleeding.damage);this.current.hp-=damage;bleeding.turns--;
      this.turnResult={ok:true,skill:'Sangramento',source:bleeding.source,hits:[{target:this.current.id,damage,hp:this.current.hp}]};
      this.turnResults.push(this.turnResult);
      if(bleeding.turns===0)this.current.bleeding=null;
      this.checkOutcome();
      if(this.current.hp===0&&this.status==='playing')return this.advance(true);
    }
    const poison=this.current.poison;
    if(this.current.hp>0&&poison){
      const damage=Math.min(this.current.hp,poison.damage*poison.stacks);this.current.hp-=damage;poison.turns--;
      this.turnResult={ok:true,skill:'Veneno',source:poison.source,hits:[{target:this.current.id,damage,hp:this.current.hp}]};
      this.turnResults.push(this.turnResult);
      if(poison.turns===0)this.current.poison=null;
      this.checkOutcome();
      if(this.current.hp===0&&this.status==='playing')return this.advance(true);
    }
    return true;
  }
}
