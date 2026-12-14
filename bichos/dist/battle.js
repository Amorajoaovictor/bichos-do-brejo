import * as THREE from 'three';
import { Combat,HERO_STATS } from './combat.js';
import { createRunState,applyRunToHero,recordBattleResult,levelUpRandomHero,unlockedSkillsOf,chooseRunSkill } from './run-state.js';
import { HERO_SKILLS,SKILL_BY_ID } from './hero-skills.js';
import { pickSpawns } from './run-map.js';

const VICTORY_TITLES={clareira:'Clareira livre!',brejo:'Brejo limpo!',beco:'Beco conquistado!'};
import { cellKey } from './grid.js';
import { creatures,portraitSVG,ragePart } from './characters.js';
import { canSVG,bottleSVG } from './graxinin-art.js';
import { ACTIONS,actionPose,barrageEmotion,barrageFlush,idlePose,resetPose,startRecoil,startBleedTick,socketPosition } from './animation.js';
import { faceToward,forEachView } from './facing.js';
import { expressiveArtwork,installExpressions,setExpression,setFaceFlush,rabbitFlushColor } from './expressions.js';
import { rabbitBombEmotion } from './rabbit-png-frames.js';
import { ENCOUNTERS } from './encounters.js';
import { SQUIRREL_IDLE_TEMPO } from './squirrel-idle-frames.js';
import { createLionCub } from './lion-cub.js';
import { prepareGangueFrames,gangueBottleTexture } from './gangue.js';
import { PROP_LAYOUT } from './environment.js';
import { FUSIVEL_SKILLS,FUSIVEL_SKILL_BY_ID } from './fusivel-skills.js';
import { fusivelCurtoDuration,FUSIVEL_CHUPETA_DURATION,FUSIVEL_CHUPETA_RIGHT_DURATION,FUSIVEL_CHUPETA_SIDE_DURATION } from './fusivel-png-frames.js';
import { playBuffSfx } from './sfx.js';

const ATTACK_ART={
  rabbit:['kick','barrage'],
  rat:['whip','bite'],
  raccoon:['can','bottle'],
};
const SPECIAL_BUTTON_IDS=['special-attack','special-attack-1','special-attack-2','special-attack-3','special-attack-4'];
const SKILL_KEYS=['q','w','r','t','f'];
export function setupBattle({scene,camera,viewport,rigs,boss,squirrels,zebras,mosquitoes,gangue,lionCubs,tiles,selection,mutationSets,vectorPart,setRigOrder,state,showToast,environment,gangueEffects,setAlley,onVictoryTransition=null}){
  const $=id=>document.getElementById(id);
  const squirrelOnly=new URLSearchParams(location.search).get('encontro')==='esquilos';
  const mosquitoOnly=new URLSearchParams(location.search).get('encontro')==='pernilongo';
  const rosnaldo=boss,enemyGroups=[mosquitoOnly?mosquitoes:squirrelOnly?squirrels:[...squirrels.slice(0,2),...zebras],[rosnaldo],[...gangue,...mosquitoes]],enemyRigById=new Map([...squirrels,...zebras,...mosquitoes,...gangue,rosnaldo].map(rig=>[rig.definition.id,rig]));
  const heroStarts=rigs.map(rig=>({...rig.cell}));
  const directEncounter=new URLSearchParams(location.search).get('encontro');
  let encounterIndex=directEncounter==='rosnaldo'?1:directEncounter==='gangue'?2:0;
  // Encontro sorteado pelo mapa (inimigos, casas, título); null usa os grupos fixos.
  let encounterSpec=null;
  const allEnemyRigs=[...squirrels,...zebras,...mosquitoes,...gangue,rosnaldo];
  const defaultEnemyCells=new Map(allEnemyRigs.map(rig=>[rig,rig.cell?{...rig.cell}:null]));
  const activeEnemyRigs=()=>encounterSpec?encounterSpec.enemies.map(id=>enemyRigById.get(id)).filter(Boolean):enemyGroups[encounterIndex];
  function placeEncounterEnemies(){
    for(const [rig,cell] of defaultEnemyCells)if(cell&&rig.pngRig)rig.cell={...cell};
    if(!encounterSpec||encounterSpec.fixedSpawns)return;
    const placed=activeEnemyRigs().filter(rig=>rig.pngRig);
    const propCells=new Set((encounterIndex===2?[]:PROP_LAYOUT).map(p=>cellKey(p.cell)));
    const candidates=tiles.map(tile=>tile.userData).filter(cell=>!cell.blocked&&!propCells.has(cellKey(cell))&&!heroStarts.some(h=>h.col===cell.col&&h.row===cell.row));
    const cells=pickSpawns(encounterSpec.spawnSeed,candidates,placed.length,heroStarts);
    placed.forEach((rig,index)=>{if(cells[index])rig.cell={col:cells[index].col,row:cells[index].row};});
  }
  let run=createRunState();
  let victoryGranted=false,unlockedThisVictory=null,levelUpThisVictory=null,victoryAnim=null;
  setAlley(encounterIndex===2);
  const tileAt=cell=>tiles.find(tile=>tile.userData.col===cell.col&&tile.userData.row===cell.row)?.userData;
  function createCombat(){return new Combat({tiles,props:encounterIndex===2?[]:PROP_LAYOUT,unlockedSkills:unlockedSkillsOf(run),heroes:creatures.map((c,index)=>applyRunToHero(run,{...HERO_STATS[index],id:c.id,name:c.name,maxHp:c.health,movesPerTurn:c.movesPerTurn??1,attacksPerTurn:c.attacksPerTurn??1,cell:tileAt(heroStarts[index]),mutations:mutationSets[index]})),enemies:activeEnemyRigs().map(rig=>({id:rig.definition.id,name:rig.definition.name,maxHp:rig.definition.health,...(rig.pngRig?rig.definition:{cells:rig.cells}),cell:rig.pngRig?tileAt(rig.cell):undefined}))});}
  let combat=createCombat();environment.sync(combat.props);boss=enemyRigById.get(combat.boss.id);
  const allRigs=[...rigs,...squirrels,...zebras,...mosquitoes,...gangue,rosnaldo];
  let highlighters=[];
  function showEncounter(){
    const alley=encounterIndex===2;
    setAlley(alley);document.body.classList.toggle('alley',alley);
    for(const rig of [...rigs,...squirrels,...zebras,...mosquitoes,...gangue]){
      const cell=tileAt(rig.cell);
      if(cell){rig.root.position.x=cell.x;rig.root.position.z=cell.z;rig.cell={...cell};}
      rig.root.scale.setScalar(alley?(gangue.includes(rig)?1.38:1.12):1);
      if(gangue.includes(rig))rig.floor.scale.setScalar(alley?1.15:1);
    }
    for(const rig of [...squirrels,...zebras,...mosquitoes,...gangue,rosnaldo]){const visible=activeEnemyRigs().includes(rig);rig.root.visible=visible;rig.floor.visible=visible;rig.shadow.visible=visible;if(rig.label)rig.label.hidden=!visible;}
    highlighters.forEach((mesh,index)=>{const tile=tiles[index];mesh.position.x=tile.userData.x;mesh.position.z=tile.userData.z;mesh.geometry=alley?tile.alleyGeometry:mesh.userData.baseGeometry;mesh.scale.setScalar(alley?.96:1);});
  }
  showEncounter();
  rigs.forEach(rig=>installExpressions(rig,vectorPart));
  function initialFacing(){rigs.forEach(rig=>faceToward(rig,boss.root.position));for(const enemy of activeEnemyRigs())faceToward(enemy,rigs[0].root.position);allRigs.forEach(rig=>idlePose(rig,state.time));}
  initialFacing();
  let vigilPlan=null,strike=null,squirrelThrow=null,pendingMove=null,scavengePending=null,aiWait=.8,aiMoved=false,bossFocused=false,hitPause=0,actionMode=null,selectedSkillId=null,hoverCell=null,selectedProp=null,interaction=null;
  const effects=[],flashes=[],deaths=[],knockbacks=[],buffAnims=[],recentBuffs=new Map(),recentManaFlash=new Map();
  const effectLayer=document.createElement('div');effectLayer.className='combat-effects';viewport.append(effectLayer);
  highlighters=tiles.map(tile=>{
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1.17,1.17),new THREE.MeshBasicMaterial({color:'#8da573',transparent:true,opacity:.32,depthWrite:false}));
    mesh.userData.baseGeometry=mesh.geometry;
    mesh.rotation.x=-Math.PI/2;mesh.position.set(tile.userData.x,.021,tile.userData.z);if(encounterIndex===2){mesh.geometry=tile.alleyGeometry;mesh.scale.setScalar(.96);}mesh.visible=false;scene.add(mesh);return mesh;
  });
  const busy=()=>!!strike||!!squirrelThrow||!!pendingMove||!!interaction||knockbacks.length>0;
  const actorById=id=>combat.actors.find(a=>a.id===id);
  const rigOf=actor=>actor.team==='enemy'?enemyRigById.get(actor.id):rigs[actor.index];
  const enemyPortrait=unit=>['pavio','brutus','gole-seco'].includes(unit.kind)
    ? `/art/gangue-do-barril-furado/${unit.kind}/png-v1/quadros/${unit.kind==='pavio'?'repouso':'acoes'}/down-0.png`
    : unit.kind==='zebra'?'/art/zebra/png-v1/quadros/down-0.png':unit.kind==='mosquito'?'/art/pernilongo/png-v1/quadros/down-0.png':unit.kind==='lion-cub'?'/art/leaozinho/png-v1/quadros/down-0.png':unit.kind==='squirrel'?'/art/esquilo/png-v1/quadros/down-0.png':'/art/rosnaldo/repouso-v2/quadros/frente-01.png';
  function ready(){if(state.paused){showToast('Retome o tempo para agir.');return false;}if(busy()){showToast('Espere a animação terminar.');return false;}return true;}
  function artwork(actor,angry=false){
    let def=actor.team==='enemy'?rigOf(actor).definition:creatures[actor.index];
    if(actor.id==='raccoon'&&actor.carried?.kind!=='can')def={...def,parts:def.parts.filter(p=>p.name!=='can')};
    if(actor.team==='hero'&&rigOf(actor).expression!=='neutral')return expressiveArtwork(def,rigOf(actor).expression,rigOf(actor).faceFlush);
    return actor.team==='hero'&&angry?{...def,parts:[...def.parts,ragePart(def)]}:def;
  }
  function renderSkillCards(actor,enabled){
    const cardsBox=document.querySelector('.attack-cards');
    const ratSkills=combat.heroSkills(actor.id),poolSize=HERO_SKILLS[actor.id]?.length??ratSkills.length;
    cardsBox.classList.toggle('multi-skill',ratSkills.length>1);
    SPECIAL_BUTTON_IDS.forEach((btnId,index)=>{
      const button=$(btnId),skill=ratSkills[index];
      button.hidden=!skill;
      if(!skill)return;
      const reason=combat.skillGuard(skill.id);
      const range=combat.skillRange(skill.id,actor);
      const key=SKILL_KEYS[index].toUpperCase();
      let note=skill.note;
      if(actor.mana<skill.manaCost)note=`${skill.manaCost} mana · Mana insuficiente`;
      else if(skill.id==='fucar'&&actor.carried)note='Mãos ocupadas';
      else if(skill.hpCost&&combat.batteryUsedThisTurn)note='Já usada neste turno';
      else if(skill.hpCost&&actor.hp<=skill.hpCost)note='HP insuficiente';
      button.dataset.skillId=skill.id;
      button.disabled=!enabled||!!reason;
      button.title=reason||`${skill.description} · alcance ${range} [${key}]`;
      button.querySelector('.card-heading > span').textContent=index===0?`Skill ${ratSkills.length}/${poolSize}`:`Skill ${index+1}`;
      button.querySelector('kbd').textContent=key;
      button.querySelector('.card-name').textContent=skill.name;
      button.querySelector('.card-stats').textContent=skill.stats;
      button.querySelector('.card-note').textContent=note;
      button.querySelector('use').setAttribute('href',`#icon-${skill.icon}`);
      button.setAttribute('aria-pressed',String(actionMode==='special'&&selectedSkillId===skill.id));
    });
  }
  function renderAttackCard(actor,special,enabled){
    const button=$(special?'special-attack':'attack');
    const reason=combat.attackGuard(special);
    const name=special?actor.special:actor.skill;
    const range=special?combat.specialRange(actor):combat.range(actor);
    const description=special?combat.specialDescription(actor):`${combat.damage(actor)} de dano`;
    let icon=ATTACK_ART[actor.id][Number(special)];
    let stats=`${special?combat.specialDamage(actor):combat.damage(actor)} dano`;
    let note='1 ataque';
    if(special){
      button.hidden=false;
      button.querySelector('.card-heading > span').textContent='Habilidade';
      button.querySelector('kbd').textContent='Q';
      note=`${actor.manaCost} mana`;
      if(actor.pellets){
        stats=`${actor.pellets} tiros × ${actor.pelletDamage} dano`;
        note+=` · ${Math.round(combat.critChance(actor)*100)}% crítico`;
      }else if(actor.bleedTurns)note+=' · Sangramento';
      if(actor.mana<actor.manaCost)note=`${actor.manaCost} mana · Mana insuficiente`;
    }else{
      if(actor.id==='raccoon'){
        if(!actor.carried){icon='stone';stats='Buscar item';note='Recupera o ataque ao recolher';}
        if(actor.carried?.kind==='rock')icon='stone';
        if(actor.carried?.kind==='bottle')icon='bottle';
        if(actor.carried)note+=` · ${actor.carried.name}`;
      }
      if(combat.playerTurn&&combat.attacksRemaining===0&&!(actor.id==='raccoon'&&!actor.carried))note='Ataques esgotados';
    }
    button.disabled=!enabled||!!reason;
    button.title=reason||`${description} · alcance ${range} · selecione e clique no alvo [${special?'Q':'A'}]`;
    button.querySelector('.card-name').textContent=actor.id==='raccoon'&&!special&&!actor.carried?'Buscar objeto':name;
    button.querySelector('.card-stats').textContent=actor.id==='raccoon'&&!special&&!actor.carried?`${stats} · até ${actor.move} casas`:`${stats} · alcance ${range}`;
    button.querySelector('.card-note').textContent=note;
    button.querySelector('use').setAttribute('href',`#icon-${icon}`);
  }
  function liquidBuff(kind,icon,count,fillPct,title,justApplied=false){
    return `<span class="liquid-buff ${kind}${justApplied?' buff-just-applied':''}" style="--fill:${fillPct}%" title="${title}"><i class="liquid-fill" aria-hidden="true"></i><span class="liquid-icon" aria-hidden="true">${icon}</span><b class="liquid-stack">${count}</b></span>`;
  }
  function activeRecentBuff(actorId){
    const entry=recentBuffs.get(actorId);
    if(!entry)return null;
    if(entry.until<=performance.now()){recentBuffs.delete(actorId);return null;}
    return entry.kind;
  }
  function unitBadges(actor){
    const badges=[],fresh=activeRecentBuff(actor.id);
    if(actor.electrified)badges.push(liquidBuff('buff-electric','⚡',actor.electrified.turns,Math.min(100,actor.electrified.turns*45),`Eletrificado: +30% Crítico · +1 Movimento (${actor.electrified.turns}t)`,fresh==='electrified'));
    if(actor.overcharge)badges.push(liquidBuff('buff-mana','🔋',actor.overcharge.turns,Math.min(100,actor.overcharge.turns*45),`Chupeta na Bateria: +${actor.overcharge.manaBonus} Mana/turno (${actor.overcharge.turns}t)`,fresh==='overcharge'));
    if(actor.carried){const icon=actor.carried.kind==='can'?'🥫':actor.carried.kind==='bottle'?'🍾':'🪨';badges.push(liquidBuff('buff-item',icon,1,85,`Carregando: ${actor.carried.name}`));}
    if(actor.vigil)badges.push(liquidBuff('buff-vigil','👂',1,80,`Orelha em Pé: coice de ${actor.vigil.damage} no primeiro inimigo que agir ao lado`,fresh==='vigil'));
    if(actor.shield)badges.push(liquidBuff('buff-shield','🛡',actor.shield.hp,Math.min(100,actor.shield.hp*16),`Escudo: absorve ${actor.shield.hp} de dano (${actor.shield.turns}t)`,fresh==='shield'));
    if(actor.carapaca>0)badges.push(liquidBuff('buff-shield','🦔',actor.carapaca,70,`Pelo Arrepiado: anula ${actor.carapaca} golpe(s)`));
    if(actor.contusao)badges.push(liquidBuff('debuff-bruise','🤕',actor.contusao.stacks,Math.min(100,actor.contusao.turns*50),`Contusão: +${actor.contusao.stacks} de dano recebido por golpe (${actor.contusao.turns}t)`));
    if(actor.bleeding)badges.push(liquidBuff('debuff-bleed','🩸',actor.bleeding.turns,Math.min(100,actor.bleeding.turns*33),`Sangramento: -${actor.bleeding.damage} HP por ${actor.bleeding.turns} turno(s)`));
    if(actor.poison)badges.push(liquidBuff('debuff-poison','☠',actor.poison.stacks,Math.min(100,actor.poison.stacks*50),`Veneno (${actor.poison.stacks}x): -${actor.poison.damage*actor.poison.stacks} HP e -${actor.poison.stacks} dano (${actor.poison.turns}t)`));
    if(actor.shocked)badges.push(liquidBuff('debuff-shock','⚡',actor.shocked.turns,Math.min(100,actor.shocked.turns*50),`Eletrocutado: -${actor.shocked.movePenalty} Movimento (${actor.shocked.turns}t)`));
    if(actor.reloading)badges.push(liquidBuff('debuff-reload','↻',1,60,'Recarregando o tambor neste turno'));
    return badges.join('');
  }
  function renderUnitPlate(actor,rig,isCurrent,isFocused){
    if(!rig?.label)return;
    const pct=Math.max(0,Math.min(100,actor.hp/actor.maxHp*100));
    const isBoss=combat.cellsOf(actor).length>1||actor.kind==='rosnaldo';
    const isEnemy=actor.team==='enemy';
    const clipId=`heart-clip-${actor.id}`;
    const fillTop=(27-(pct/100)*23).toFixed(2);
    const stroke=isCurrent||isFocused?'#f1d985':'#161211';
    const fill=isEnemy?'#c9463e':'#6ea858';
    const bossSpikes=isBoss?'<path class="boss-heart-spikes" d="M6 9 4 3l5 3 3-5 4 4 4-4 3 5 5-3-2 6Z" fill="#a86452" stroke="#161211" stroke-width="1.6" stroke-linejoin="round"/>':'';
    const bossTicks=isBoss?'<g stroke="#180d0c" stroke-opacity=".55" stroke-width="1.2"><line x1="2" y1="12" x2="30" y2="12"/><line x1="2" y1="18" x2="30" y2="18"/><line x1="2" y1="23" x2="30" y2="23"/></g>':'';
    rig.label.classList.toggle('selected',isCurrent&&actor.hp>0);
    rig.label.classList.toggle('focused',isFocused&&actor.hp>0);
    rig.label.classList.toggle('defeated',actor.hp<=0);
    rig.label.classList.toggle('boss-plate',isBoss);
    rig.label.title=`${actor.name} · ${actor.hp}/${actor.maxHp} HP`;
    rig.label.innerHTML=`<div class="unit-buffs">${unitBadges(actor)}</div><div class="heart-meter">${bossSpikes?`<svg class="heart-svg" viewBox="0 0 32 31" aria-hidden="true">${bossSpikes}<defs><clipPath id="${clipId}"><path d="M16 28.5C9.2 23.4 3.5 18.6 3.5 12.2c0-3.8 2.9-6.6 6.5-6.6 2.5 0 4.6 1.3 6 3.3 1.4-2 3.5-3.3 6-3.3 3.6 0 6.5 2.8 6.5 6.6 0 6.4-5.7 11.2-12.5 16.3Z"/></clipPath></defs><path d="M16 28.5C9.2 23.4 3.5 18.6 3.5 12.2c0-3.8 2.9-6.6 6.5-6.6 2.5 0 4.6 1.3 6 3.3 1.4-2 3.5-3.3 6-3.3 3.6 0 6.5 2.8 6.5 6.6 0 6.4-5.7 11.2-12.5 16.3Z" fill="#201615"/><g clip-path="url(#${clipId})"><rect x="0" y="${fillTop}" width="32" height="31" fill="${fill}"/>${bossTicks}</g><path d="M16 28.5C9.2 23.4 3.5 18.6 3.5 12.2c0-3.8 2.9-6.6 6.5-6.6 2.5 0 4.6 1.3 6 3.3 1.4-2 3.5-3.3 6-3.3 3.6 0 6.5 2.8 6.5 6.6 0 6.4-5.7 11.2-12.5 16.3Z" fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/></svg>`:`<svg class="heart-svg" viewBox="0 0 32 30" aria-hidden="true"><defs><clipPath id="${clipId}"><path d="M16 27.5C9.2 22.4 3.5 17.6 3.5 11.2c0-3.8 2.9-6.6 6.5-6.6 2.5 0 4.6 1.3 6 3.3 1.4-2 3.5-3.3 6-3.3 3.6 0 6.5 2.8 6.5 6.6 0 6.4-5.7 11.2-12.5 16.3Z"/></clipPath></defs><path d="M16 27.5C9.2 22.4 3.5 17.6 3.5 11.2c0-3.8 2.9-6.6 6.5-6.6 2.5 0 4.6 1.3 6 3.3 1.4-2 3.5-3.3 6-3.3 3.6 0 6.5 2.8 6.5 6.6 0 6.4-5.7 11.2-12.5 16.3Z" fill="#201615"/><g clip-path="url(#${clipId})"><rect x="0" y="${fillTop}" width="32" height="30" fill="${fill}"/></g><path d="M16 27.5C9.2 22.4 3.5 17.6 3.5 11.2c0-3.8 2.9-6.6 6.5-6.6 2.5 0 4.6 1.3 6 3.3 1.4-2 3.5-3.3 6-3.3 3.6 0 6.5 2.8 6.5 6.6 0 6.4-5.7 11.2-12.5 16.3Z" fill="none" stroke="${stroke}" stroke-width="2.3" stroke-linejoin="round"/></svg>`}<span class="heart-hp">${actor.hp}</span></div>`;
  }
  function render(){
    rigs.forEach((rig,index)=>rig.setCarried?.(combat.heroes[index].carried?.kind??null));
    gangueEffects.sync(combat.oil);
    boss=rigOf(combat.boss);
    const encounter=ENCOUNTERS[encounterIndex];
    document.querySelector('.location-hud h2').textContent=encounterSpec?encounterSpec.title:encounterIndex===0&&mosquitoOnly?'Clareira do pernilongo':encounterIndex===0&&squirrelOnly?'Clareira das nozes':encounter.title;
    document.querySelector('.location-hud div').innerHTML=`<i></i> ${encounterSpec?(encounterSpec.boss?'CHEFE DO MUNDO':'BATALHA'):encounter.label}`;
    const actor=combat.heroes[state.selected],c=creatures[state.selected],set=actor.mutations;
    $('gender').textContent=c.gender;
    $('creature-type').textContent=`${c.type} · ${actor.hp>0?'NÍVEL 01':'FORA DE COMBATE'}`;$('creature-name').textContent=c.name;
    $('health').innerHTML=`${actor.hp}<small>/${actor.maxHp}</small>`;
    $('health-bar').setAttribute('aria-valuenow',actor.hp);$('health-bar').setAttribute('aria-valuemax',actor.maxHp);
    $('health-fill').style.width=`${actor.hp/actor.maxHp*100}%`;
    const regenNow=actor.manaRegen+(actor.overcharge?.manaBonus??0);
    $('mana').innerHTML=`${actor.mana}<small>/${actor.maxMana}</small>`;
    $('mana-bar').setAttribute('aria-valuenow',actor.mana);$('mana-bar').setAttribute('aria-valuemax',actor.maxMana);
    $('mana-bar').setAttribute('aria-valuetext',`${actor.mana} de ${actor.maxMana}. Recupera ${regenNow} no início do próprio turno.`);
    $('mana-fill').style.width=`${actor.mana/actor.maxMana*100}%`;
    $('mana-regen').textContent=`+${regenNow} / TURNO`;
    const buffs=[],freshHeroBuff=activeRecentBuff(actor.id);
    if(actor.electrified)buffs.push(`<span class="hero-buff${freshHeroBuff==='electrified'?' buff-just-applied':''}">⚡ +30% CRÍT · +1 MOV (${actor.electrified.turns}t)</span>`);
    if(actor.overcharge)buffs.push(`<span class="hero-buff mana${freshHeroBuff==='overcharge'?' buff-just-applied':''}">🔋 +${actor.overcharge.manaBonus} MANA/T (${actor.overcharge.turns}t)</span>`);
    $('hero-buffs').innerHTML=buffs.join('');$('hero-buffs').hidden=!buffs.length;
    document.querySelector('.portrait-frame')?.classList.toggle('buff-flash',!!freshHeroBuff);
    const manaFlashUntil=recentManaFlash.get(actor.id)??0;
    if(manaFlashUntil&&manaFlashUntil<=performance.now())recentManaFlash.delete(actor.id);
    $('mana-bar').classList.toggle('buff-flash',manaFlashUntil>performance.now());
    $('portrait').innerHTML=rigOf(actor).portraitMarkup?.()??portraitSVG(artwork(actor,strike?.source.id===actor.id),set,true).replace('0 0 300 360','45 115 220 215');
    const enabled=combat.playerTurn&&!busy()&&!state.paused;
    const queue=combat.queue;
    queue.forEach((unit,index)=>{
      if(unit.kind==='squirrel')rigOf(unit).idleTempo=combat.status==='playing'?(SQUIRREL_IDLE_TEMPO[index]??1):1;
    });
    $('turn-order-label').textContent=`ORDEM DOS TURNOS · RODADA ${combat.round}`;
    $('roster').innerHTML=queue.map((unit,index)=>`<button class="roster-card ${index===0?'active':''} ${unit.team==='enemy'?'enemy':''} ${strike?.source.id===unit.id?'attacking':''}" data-unit="${unit.id}" aria-label="${index===0?'Turno atual':'Próximo '+index}: ${unit.name}, ${unit.hp} de ${unit.maxHp} HP" aria-pressed="${index===0}" title="${unit.name} · ${unit.hp}/${unit.maxHp} HP · Iniciativa ${unit.initiative}">${unit.team==='enemy'?`<img src="${enemyPortrait(unit)}" alt="">`:(rigOf(unit).portraitMarkup?.()??portraitSVG(artwork(unit,strike?.source.id===unit.id),unit.mutations).replace('0 0 300 360','55 130 195 155'))}<span class="roster-number">${index===0?'▸':index+1}</span></button>`).join('');
    const current=combat.current;
    $('active-name').textContent=combat.status!=='playing'?'Combate encerrado':`Vez de ${current.name}`;
    $('action-points').innerHTML=combat.status!=='playing'?'—':current.team==='hero'?`<span class="${combat.movesRemaining?'available':''}">MOV ${combat.movesRemaining}/${current.movesPerTurn}</span><span class="${combat.attacksRemaining?'available':''}">ATQ ${combat.attacksRemaining}/${current.attacksPerTurn}</span><span class="${combat.bonusRemaining?'available':''}">BÔN ${combat.bonusRemaining}/1</span>`:'INIMIGO';
    $('action-points').setAttribute('aria-label',combat.playerTurn?`${combat.movesRemaining} movimentos e ${combat.attacksRemaining} ataques e ${combat.bonusRemaining} interações bônus disponíveis`:'Sem ações de aliado');
    const moveReason=combat.moveGuard();
    $('move').disabled=!enabled||!!moveReason;
    $('move').title=moveReason||`Mostrar destinos a até ${combat.moveLimit(current)} casas [V]`;
    renderAttackCard(actor,false,enabled);
    renderSkillCards(actor,enabled);
    $('interact').disabled=!enabled||!!combat.interactionGuard();
    const propPlan=selectedProp?combat.canInteract(selectedProp):null;
    $('interact').firstElementChild.textContent=propPlan?.pickup?'Recolher pedra':propPlan?.prop?.kind==='log'?'Empurrar tronco':'Interagir';
    $('interact').title=combat.interactionGuard()||'Pedras adjacentes e troncos: selecione um objeto [B]';
    for(const [id,mode] of [['move','move'],['attack','attack'],['interact','interact']])$(id).setAttribute('aria-pressed',String(actionMode===mode));
    $('end-turn').disabled=!enabled;
    const activeSkill=actionMode==='special'?SKILL_BY_ID[selectedSkillId]??null:null;
    $('combat-hint').textContent=combat.status!=='playing'?'O combate terminou.':current.team==='enemy'?`${current.name} está agindo…`:busy()?'Ação em andamento…':state.paused?'Tempo pausado. Retome para agir.':actionMode==='interact'?(selectedProp?(propPlan?.pickup?'Confirme em Recolher item / B.':propPlan?.prop?.kind==='log'?`Tronco: 8 de dano · ${propPlan.path.length} casa(s). Clique na trajetória dourada ou em Empurrar tronco / B.`:`${propPlan?.prop?.name}: ${propPlan?.prop?.damage} de dano · alcance 3. Clique num inimigo.`):current.id==='raccoon'?'Escolha um item adjacente para recolher ou um tronco para empurrar.':'Escolha um item ou um tronco adjacente. Esc cancela.'):actionMode==='move'?'Casas verdes: clique para mover. Esc cancela.':actionMode==='attack'&&current.id==='raccoon'&&!current.carried?'Clique em um item destacado. Graxinin caminha até ele e recupera o ataque.':activeSkill?.target==='ally'?`${activeSkill.name}: clique em um aliado (ou no próprio ${current.name}) destacado. Esc cancela.`:activeSkill?.target==='cell'?`${activeSkill.name}: clique em uma casa vazia destacada. Esc cancela.`:activeSkill?.target==='area'?`${activeSkill.name}: clique em uma casa azul para atingir a área 3×3. Esc cancela.`:actionMode==='attack'||actionMode==='special'?`Escolha um inimigo na área ${actionMode==='attack'?'vermelha':'azul'}. Esc cancela.`:'Escolha uma ação.';
    combat.heroes.forEach((hero,index)=>renderUnitPlate(hero,rigs[index],combat.status==='playing'&&current===hero,false));
    selection.visible=combat.playerTurn;
    const targeting=enabled&&(actionMode==='attack'||actionMode==='special');
    for(const enemy of combat.enemies){
      const isFocused=enemy.hp>0&&((bossFocused&&enemy===combat.boss)||(current===enemy&&combat.status==='playing')||(targeting&&((actionMode==='special'&&selectedSkillId)?combat.canUseSkill(selectedSkillId,enemy).ok:combat.canAttack(actionMode==='special',enemy).ok)));
      rigOf(enemy).focus(isFocused);
      renderUnitPlate(enemy,rigOf(enemy),combat.status==='playing'&&current===enemy,isFocused);
    }
    const interactionPlan=enabled&&actionMode==='interact'&&selectedProp?combat.canInteract(selectedProp):null;
    const interactionCells=interactionPlan?.path??(interactionPlan?.ok&&!interactionPlan.pickup?combat.tiles.filter(c=>{const d=Math.abs(c.col-current.cell.col)+Math.abs(c.row-current.cell.row);return d>0&&d<=3;}):[]);
    const scavenging=enabled&&actionMode==='attack'&&current.id==='raccoon'&&!current.carried;
    environment.labels(combat.props,enabled&&(actionMode==='interact'||scavenging),selectedProp,id=>scavenging?combat.canScavenge(id):combat.canInteract(id));
    const skillCells=targeting&&actionMode==='special'&&selectedSkillId?combat.skillTargetCells(selectedSkillId):null;
    const targets=new Set(actionMode==='interact'?interactionCells.map(cellKey):targeting?(skillCells??combat.targetCells(actionMode==='special')).map(cellKey):[]),bossCells=new Set(combat.enemies.filter(enemy=>enemy.hp>0).flatMap(enemy=>combat.cellsOf(enemy).map(cellKey)));
    const areaPreview=activeSkill?.target==='area'&&hoverCell&&targets.has(cellKey(hoverCell))?new Set(combat.areaCells(hoverCell,activeSkill.radius).map(cellKey)):new Set();
    highlighters.forEach((mesh,index)=>{
      const cell=tiles[index].userData,key=cellKey(cell),result=enabled&&actionMode==='move'?combat.canMove(cell):null;
      const inPreview=areaPreview.has(key);
      mesh.visible=!!(result?.ok&&result.path.length>0)||targets.has(key)||inPreview;
      mesh.material.color.set(inPreview?'#8fefff':actionMode==='interact'?'#e5bb62':actionMode==='move'?'#a4cc72':actionMode==='special'?(activeSkill?.target==='ally'?'#87e39d':'#64c6e4'):'#e27c65');
      mesh.material.opacity=inPreview?.64:targeting&&bossCells.has(key)?.65:encounterIndex===2?.2:.32;
    });
    const ended=combat.status!=='playing'&&!busy()&&deaths.length===0;
    if(ended&&combat.status==='victory'&&!victoryGranted){
      victoryGranted=true;
      // Um herói sorteado entre os que terminaram de pé sobe de nível (desacordado não sobe).
      const standing=combat.heroes.filter(hero=>hero.hp>0).map(hero=>hero.id);
      recordBattleResult(run,combat.heroes,{victory:true});
      levelUpThisVictory=levelUpRandomHero(run,standing);
      // Sem o mapa não há tela de escolha: fica com a primeira skill oferecida.
      if(!onVictoryTransition&&levelUpThisVictory?.skillChoices.length)chooseRunSkill(run,levelUpThisVictory.heroId,levelUpThisVictory.skillChoices[0]);
      unlockedThisVictory=null;
      startVictoryCelebration();
    }
    const showOutcome=ended&&(combat.status==='defeat'||(!onVictoryTransition&&Boolean(victoryAnim?.outcomeShown)));
    $('outcome').hidden=!showOutcome;
    $('next-encounter').hidden=!(showOutcome&&combat.status==='victory'&&encounterIndex<2);
    $('next-encounter').textContent=encounterIndex===0?'Enfrentar Rosnaldo →':'Enfrentar a gangue →';
    $('new-run').hidden=!showOutcome;
    $('outcome-unlock').hidden=!(showOutcome&&combat.status==='victory');
    if(showOutcome&&combat.status==='victory'){
      const lv=levelUpThisVictory,learned=lv?.skillChoices[0]?SKILL_BY_ID[lv.skillChoices[0]]:null;
      $('outcome-unlock').innerHTML=lv
        ?`<strong>⬆ ${lv.heroName} subiu para o Nv. ${lv.newLevel}</strong>${lv.statChanges.map(ch=>`${ch.label} ${ch.deltaText}`).join(' · ')}${learned?` · Nova skill: ${learned.name}`:''}`
        :'<strong>Ninguém de pé para subir de nível.</strong>';
    }
    if(showOutcome){$('outcome-title').textContent=combat.status==='victory'?['Clareira livre.','Rosnaldo caiu.','Beco conquistado.'][encounterIndex]:'O brejo levou a melhor.';$('outcome-description').textContent=combat.status==='victory'?encounterIndex===0?'A clareira ficou livre. Seu bando recupera vida e mana antes de enfrentar Rosnaldo.':encounterIndex===1?'O bando recupera vida e mana antes de entrar no beco do Barril Furado.':`A gangue caiu na rodada ${combat.round}. ${combat.heroes.filter(a=>a.hp>0).length} bicho(s) de pé.`:'Seu bando foi derrotado. Tente combinar movimento, ataques e habilidades.';}
  }
  function spawnVictoryBurst(rig){
    const colors=['#f1d985','#8bb563','#ebe4d5','#e2b84a','#7ee6ff'];
    for(let i=0;i<8;i++){
      const group=new THREE.Group(),angle=i*Math.PI/4+(Math.random()-.5)*.3;
      const dot=new THREE.Mesh(new THREE.PlaneGeometry(.12,.12),new THREE.MeshBasicMaterial({color:colors[i%colors.length],transparent:true,opacity:.95,depthWrite:false,side:THREE.DoubleSide}));
      dot.rotation.z=Math.random()*Math.PI;
      group.add(dot);
      group.position.copy(rig.root.position).add(new THREE.Vector3(Math.cos(angle)*.24,.55+Math.random()*.25,Math.sin(angle)*.2));
      group.renderOrder=2500120;
      scene.add(group);
      effects.push({group,velocity:new THREE.Vector3(Math.cos(angle)*(1.1+Math.random()*.45),2.1+Math.random()*.7,Math.sin(angle)*.6),gravity:-3.1,time:.85,total:.85});
    }
  }
  function startVictoryCelebration(){
    victoryAnim={elapsed:0,duration:onVictoryTransition?2.1:1.25,transitionTriggered:false,outcomeShown:false};
    for(const hero of combat.heroes){
      if(hero.hp<=0)continue;
      const rig=rigOf(hero);
      setExpression(rig,'relief');
      spawnVictoryBurst(rig);
    }
    const banner=$('victory-banner'),title=$('victory-title'),unlock=$('victory-unlock'),confetti=$('victory-confetti');
    if(banner&&title&&unlock&&confetti){
      title.textContent=encounterSpec?(encounterSpec.biome==='brejo'&&encounterSpec.boss?'Rosnaldo caiu!':VICTORY_TITLES[encounterSpec.biome]??'Vitória!'):['Clareira livre!','Rosnaldo caiu!','Beco conquistado!'][encounterIndex]??'Vitória!';
      if(levelUpThisVictory){
        unlock.hidden=false;
        unlock.textContent=`⬆ ${levelUpThisVictory.heroName} subiu para o Nv. ${levelUpThisVictory.newLevel}`;
      }else{
        unlock.hidden=true;
      }
      confetti.innerHTML='';
      const palette=['#e2b84a','#8bb563','#f7f3e8','#7ee6ff','#d47568'];
      for(let i=0;i<18;i++){
        const piece=document.createElement('span');
        piece.className='victory-piece';
        const angle=(i/18)*Math.PI*2+(i%3)*.12,dist=95+(i%4)*34;
        piece.style.setProperty('--tx',`${Math.round(Math.cos(angle)*dist)}px`);
        piece.style.setProperty('--ty',`${Math.round(Math.sin(angle)*dist*.68-28)}px`);
        piece.style.setProperty('--rot',`${(i%2?1:-1)*(160+i*22)}deg`);
        piece.style.setProperty('--delay',`${(i%5)*.045}s`);
        piece.style.setProperty('--piece-color',palette[i%palette.length]);
        confetti.appendChild(piece);
      }
      banner.hidden=false;
    }
  }
  function clearVictoryCelebration(){
    victoryAnim=null;
    const banner=$('victory-banner'),confetti=$('victory-confetti');
    if(banner)banner.hidden=true;
    if(confetti)confetti.innerHTML='';
    for(const rig of rigs){
      if(!rig.moving){rig.air=0;rig.root.position.y=.08;}
    }
  }
  function beginTurn(){
    if(combat.current.team==='hero')state.selected=combat.current.index;
    if(combat.boss.hp<=0){const alive=combat.enemies.find(enemy=>enemy.hp>0);if(alive)combat.selectTarget(alive.id);}
    bossFocused=false;actionMode=null;selectedSkillId=null;hoverCell=null;selectedProp=null;aiWait=.8;aiMoved=false;render();
  }
  function nextTurn(){if(combat.advance()){beginTurn();if(combat.turnResults.length)for(const result of combat.turnResults)processResult(result);else $('battle-log').textContent=`Vez de ${combat.current.name}.`;}else render();}
  function select(index){
    if(combat.playerTurn&&combat.current.index===index){state.selected=index;render();}
    else showToast(combat.status==='playing'?`Agora é a vez de ${combat.current.name}.`:'O combate terminou.');
  }
  function inspectBoss(id){if(typeof id==='string')combat.selectTarget(id);bossFocused=!bossFocused;render();}
  function finishAction(){render();if(combat.status==='playing'&&combat.current.team==='enemy')nextTurn();}
  function chooseAction(mode,skillId=null){
    if(!ready())return;
    if(mode==='interact'&&actionMode==='interact'&&selectedProp){const plan=combat.canInteract(selectedProp);if(plan.ok&&(plan.pickup||plan.prop.kind==='log')){interact(selectedProp);return;}}
    if(mode==='special'){
      const chosenId=skillId??combat.heroSkills()[0]?.id;
      const reason=combat.skillGuard(chosenId);
      if(reason){showToast(reason);return;}
      selectedProp=null;hoverCell=null;
      if(SKILL_BY_ID[chosenId]?.target==='self'){useHeroSkill(chosenId,combat.current);return;}
      if(actionMode==='special'&&selectedSkillId===chosenId){actionMode=null;selectedSkillId=null;}
      else{actionMode='special';selectedSkillId=chosenId;}
      render();return;
    }
    const reason=mode==='interact'?combat.interactionGuard():mode==='move'?combat.moveGuard():combat.attackGuard(mode==='special');
    if(reason){showToast(reason);return;}
    selectedProp=null;hoverCell=null;selectedSkillId=null;actionMode=actionMode===mode?null:mode;render();
  }
  function move(goal){
    if(!ready())return;
    const result=combat.move(goal);if(!result.ok){showToast(result.reason);return;}if(!result.path.length)return;
    actionMode=null;const rig=rigs[combat.current.index],path=result.path;
    startMove(rig,path);pendingMove=rig;
    render();
  }
  function startMove(rig,path){
    rig.moving={path,step:0,from:rig.root.position.clone(),to:new THREE.Vector3(path[0].x,.08,path[0].z),progress:0};
    faceToward(rig,rig.moving.to);
  }
  function selectProp(id){
    if(!ready())return;
    const plan=combat.canInteract(id);if(!plan.ok){showToast(plan.reason);return;}
    actionMode='interact';selectedProp=id;render();
  }
  function interact(id=selectedProp,target){
    if(!ready())return;
    const result=combat.beginInteraction(id,target);if(!result.ok){showToast(result.reason);return;}
    const action=result.action,rig=rigOf(combat.current),view=environment.views.get(id);
    faceToward(rig,environment.position(action.prop.cell));idlePose(rig,state.time);rig.actionActive=true;rig.pickupKind=action.prop.kind;
    interaction={...action,rig,view,elapsed:0,lastStep:0,landed:false,from:environment.position(action.prop.cell),to:target?rigOf(target).root.position.clone().add(new THREE.Vector3(0,.8,0)):null,duration:action.kind==='log'?.3+action.path.length*.23+.25:action.kind==='pickup'?.85:1.12};
    actionMode=null;selectedProp=null;render();
    $('battle-log').textContent=`${combat.current.name} ${action.kind==='pickup'?`recolhe ${action.prop.name.toLowerCase()}`:action.kind==='log'?'empurra o tronco':`prepara ${action.prop.name.toLowerCase()}`} · −1 bônus.`;
  }
  function beginScavengePickup(action,rig){
    const view=environment.views.get(action.prop.id);
    faceToward(rig,environment.position(action.prop.cell));idlePose(rig,state.time);rig.actionActive=true;rig.pickupKind=action.prop.kind;
    interaction={...action,rig,view,elapsed:0,lastStep:0,landed:false,from:environment.position(action.prop.cell),to:null,duration:.85};
    render();
  }
  function scavenge(id){
    if(!ready())return;
    const result=combat.beginScavenge(id);if(!result.ok){showToast(result.reason);return;}
    const rig=rigOf(combat.current);actionMode=null;selectedProp=null;
    if(result.action.path.length){startMove(rig,result.action.path);pendingMove=rig;scavengePending={action:result.action,rig};render();}
    else beginScavengePickup(result.action,rig);
    $('battle-log').textContent=`Graxinin corre para recolher ${result.action.prop.name.toLowerCase()}.`;
  }
  function tickInteraction(dt){
    if(!interaction)return;
    const a=interaction;a.elapsed+=dt;const p=Math.min(1,a.elapsed/a.duration),view=a.view;
    if(a.kind==='log'){
      // The footprint is sampled cell by cell, so a 2 × 2 enemy is hit once.
      const travel=Math.max(0,Math.min(a.path.length,(a.elapsed-.3)/.23));
      const i=Math.floor(travel),from=i===0?a.prop.cell:a.path[i-1],to=a.path[Math.min(i,a.path.length-1)];
      view.root.position.lerpVectors(environment.position(from),environment.position(to),travel-i);view.mesh.rotation.z=Math.sin(travel*Math.PI*2)*.12;environment.order(view);
      while(a.lastStep<Math.floor(travel)){a.lastStep++;processResult(combat.interactionHit(a.lastStep));}
      view.mesh.material.opacity=travel===a.path.length?Math.max(0,1-(a.elapsed-.3-a.path.length*.23)/.25):1;
      a.rig.art.position.copy(a.rig.artOrigin);a.rig.art.position.y-=Math.sin(p*Math.PI)*.035;
    }else{
      const hand=socketPosition(a.rig,'armR',181,282,new THREE.Vector3());
      if(a.kind==='pickup'&&a.rig.showActionFrame)a.rig.showActionFrame('pickup',p);
      else if(a.kind!=='pickup'&&a.rig.id!=='rabbit')actionPose(a.rig,a.rig.id,p);
      else{a.rig.art.position.copy(a.rig.artOrigin);a.rig.art.position.y-=Math.sin(p*Math.PI)*.08;}
      if(p<.42)view.root.position.lerpVectors(a.from,hand,Math.min(1,p/.35));
      else if(a.kind!=='pickup'){const f=Math.min(1,(p-.42)/.26);view.root.position.lerpVectors(hand,a.to,f);view.root.position.y+=Math.sin(f*Math.PI)*.6;view.mesh.rotation.z+=dt*10;view.mesh.renderOrder=2500000;}
      if(p>=(a.kind==='pickup'?.65:.68)&&!a.landed){a.landed=true;view.root.visible=false;processResult(combat.interactionHit());if(a.kind==='pickup')$('battle-log').textContent=`Graxinin guardou ${a.prop.name.toLowerCase()}. O ataque está pronto.`;}
    }
    if(p===1){view.root.visible=false;a.rig.actionActive=false;idlePose(a.rig,state.time);combat.finishInteraction();interaction=null;finishAction();}
  }
  function projectile(acid,variant=''){
    const svg=variant==='fuse'?'<rect x="115" y="102" width="70" height="96" rx="14" fill="#e0d6bc"/><path fill="#8a9198" d="M115 102h70v22h-70zm0 74h70v22h-70z"/><path fill="none" stroke="#f2c44d" stroke-width="8" d="M150 102q10-22 25-26"/><path fill="#7ee6ff" stroke="none" d="m176 58 8 12 14-4-8 12 10 10-14 2-4 14-8-12-13 4 7-12-10-10 14-2z"/>':variant==='acorn'?'<path fill="#cd923e" d="M112 140Q100 195 150 201Q197 195 185 140Z"/><path fill="#785332" d="M106 145Q107 109 149 108Q192 112 193 145Z"/><path fill="none" stroke-width="7" d="M151 109l8-20"/>':variant==='bottle'?bottleSVG:variant==='can'?canSVG:variant==='poop'?'<path fill="#795334" d="M110 170Q95 153 117 139Q105 124 135 115Q139 99 156 91Q151 116 175 124Q198 130 185 147Q214 168 188 180Q142 196 110 170Z"/><path fill="none" stroke="#b18a51" stroke-width="6" d="M122 146q29 11 53-1m-41-20q18 7 29 0"/>':variant==='urine'?'<path fill="#d4ba4c" d="M94 155Q116 128 170 132Q210 139 217 154Q201 178 164 170Q121 180 94 155Z"/><path fill="none" stroke="#f4e1a1" stroke-width="7" d="M119 148q38-9 65 2"/><circle fill="#d4ba4c" cx="87" cy="166" r="9"/>':variant==='cut'?'<path fill="#bdc4b6" d="M91 177l39-65 13 20 14-29 9 27 35-12-11 39-64 43Z"/><path fill="none" stroke="#8b4943" stroke-width="8" d="M120 181l58-47"/>':acid?'<path fill="#9aa94e" d="M106 152Q110 109 145 110Q180 90 194 126Q221 158 189 180Q150 207 120 175Z"/><path fill="none" stroke="#d2d88b" stroke-width="6" d="M131 140q5-14 18-12"/><circle fill="#84913e" cx="102" cy="177" r="10"/>':'<path fill="#969281" d="M101 139l32-35 58 18 13 42-38 30-55-13Z"/><path fill="none" stroke="#4f5949" stroke-width="5" d="M133 111l13 35 47-14m-46 16l-21 31"/>';
    const group=new THREE.Group();group.quaternion.copy(camera.quaternion);
    if(variant==='stone'||variant==='gangBottle'){
      const texture=variant==='stone'?environment.textures.get('rock'):gangueBottleTexture();
      const geometry=new THREE.PlaneGeometry(variant==='stone'?.42:.4,variant==='stone'?.42:.48);
      if(variant==='gangBottle'){
        const uv=geometry.getAttribute('uv');
        for(let i=0;i<uv.count;i++)uv.setXY(i,395/512+uv.getX(i)*95/512,1-355/512+uv.getY(i)*115/512);
      }
      const art=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({map:texture,transparent:true,depthTest:false,depthWrite:false}));art.renderOrder=2500000;group.add(art);scene.add(group);group.visible=variant!=='gangBottle';return {group,art,from:new THREE.Vector3(),to:new THREE.Vector3(),acid,launched:false};
    }
    const art=vectorPart({svg,pivot:[150,150]},2500000);art.position.set(0,0,0);art.scale.set(.0024,-.0024,.0024);group.add(art);scene.add(group);
    return {group,art,from:new THREE.Vector3(),to:new THREE.Vector3(),acid,launched:false};
  }
  function startSquirrelThrow(source,target){
    const rig=rigOf(source),targetRig=rigOf(target),pickup=combat.squirrelPickup(target);
    const shot=projectile(false,'acorn');shot.group.name='Noz da Nozada';shot.group.visible=false;shot.group.scale.setScalar(1.18);
    const ground=environment.position(pickup.cell);ground.y=.16;
    if(!pickup.path){
      const offset=rig.root.position.clone().sub(ground);offset.y=0;
      ground.addScaledVector(offset.normalize(),pickup.cell===target.cell?.52:.38);
    }
    faceToward(rig,targetRig.root.position);rig.actionActive=true;
    socketPosition(targetRig,'body',157,250,shot.to);
    const lean=rig.direction==='left'||rig.direction==='down'?1:-1;
    squirrelThrow={source,rig,shot,pickup,ground,lean,phase:'throw',elapsed:0};
    $('battle-log').textContent=`${source.name} se atrapalha com a noz…`;
    render();
  }
  function finishSquirrelThrow(a){
    dispose(a.shot.group);a.rig.actionActive=false;a.rig.resetPose();a.rig.clearActionFrame();
    squirrelThrow=null;finishAction();
  }
  function tickSquirrelThrow(dt){
    const a=squirrelThrow,{rig,shot}=a;
    a.elapsed+=dt;
    const progress=(start,end)=>THREE.MathUtils.clamp((a.elapsed-start)/(end-start),0,1);
    const stage=phase=>{a.phase=phase;a.elapsed=0;};
    if(a.phase==='throw'){
      const launch=.42,impact=.76,land=1.03,end=1.28;
      const slip=progress(.12,.55),regret=progress(.56,end);
      if(a.elapsed<.56){
        const stumble=Math.sin(slip*Math.PI),wobble=Math.sin(slip*Math.PI*2);
        rig.poseNozada(a.elapsed<launch?'hold':'flail',0,.22*stumble,.14*stumble,.29*a.lean*wobble);
      }else{
        const sink=Math.sin(regret*Math.PI);
        rig.poseNozada('regret',regret,-.24*sink,0,-.14*a.lean*sink);
      }
      if(a.elapsed<launch)return;
      if(!shot.launched){shot.launched=true;socketPosition(rig,'armR',181,282,shot.from);shot.group.visible=true;}
      if(a.elapsed<impact){
        const flight=progress(launch,impact);
        shot.group.position.lerpVectors(shot.from,shot.to,flight);shot.group.position.y+=.42*Math.sin(flight*Math.PI);
      }else{
        if(!a.hit){a.hit=true;processResult(combat.enemyAttack());}
        const rebound=progress(impact,land),bounce=progress(land,end);
        shot.group.position.lerpVectors(shot.to,a.ground,rebound);
        shot.group.position.y+=.29*Math.sin(rebound*Math.PI)+.14*Math.sin(bounce*Math.PI);
        if(!a.landed&&a.elapsed>=land){
          a.landed=true;roarParticle(a.ground,new THREE.Vector3(.15,.26,0),true);
          $('battle-log').textContent=`Ops… a noz escapou das patas de ${a.source.name}.`;
        }
      }
      shot.group.rotateZ(dt*15*(1-progress(land,end)));
      if(a.elapsed<end)return;
      if(!a.pickup.path||combat.status!=='playing'){finishSquirrelThrow(a);return;}
      $('battle-log').textContent=`${a.source.name} corre para buscar a noz.`;
      stage('fetch');if(a.pickup.path.length)startMove(rig,a.pickup.path);
    }else if(a.phase==='fetch'||a.phase==='flee'){
      if(rig.moving){
        const stride=rig.moving.progress;
        rig.poseNozada('walk',stride,.13*Math.sin(stride*2*Math.PI),.12*Math.sin(stride*Math.PI));
        return;
      }
      stage(a.phase==='fetch'?'pickup':'skid');
      if(a.phase==='skid')roarParticle(rig.root.position,new THREE.Vector3(-.2,.2,0),true);
    }else if(a.phase==='pickup'){
      const p=progress(0,.31);
      rig.poseNozada(p<.68?'reach':'hold',p,-.24*Math.sin(p*Math.PI));
      shot.group.visible=p<.68;
      if(p>.38&&shot.group.visible){
        const hand=socketPosition(rig,'armR',181,282,shot.to);
        shot.group.position.lerpVectors(a.ground,hand,progress(.31*.38,.31*.68));
      }
      if(p<1)return;
      const closest=combat.heroes.filter(hero=>hero.hp>0).sort((x,y)=>combat.distance(a.source,x)-combat.distance(a.source,y))[0];
      faceToward(rig,rigOf(closest).root.position);rig.poseNozada('hold',0,-.08);stage('look');
      $('battle-log').textContent=`${a.source.name} encara ${closest.name}.`;
    }else if(a.phase==='look'||a.phase==='alarm'){
      if(a.phase==='look'){
        rig.poseNozada('hold',0,-.08);
        if(a.elapsed<.33)return;
        $('battle-log').textContent=`${a.source.name} levou um susto!`;
        stage('alarm');
        const node=document.createElement('span');node.className='damage-pop squirrel-alarm';node.textContent='!';effectLayer.append(node);
        effects.push({node,position:rig.root.position.clone().add(new THREE.Vector3(0,1.32,0)),time:.56,total:.56});
      }
      const p=progress(0,.55),jump=Math.sin(Math.PI*progress(.06,.87));
      rig.poseNozada('alarm',p,.29*jump-.2*Math.sin(Math.PI*progress(.82,1)),.46*jump);
      if(p<1)return;
      const retreat=combat.squirrelRetreat();
      if(!retreat.length){finishSquirrelThrow(a);return;}
      stage('flee');startMove(rig,retreat);
      $('battle-log').textContent=`${a.source.name} dispara para longe!`;
      roarParticle(rig.root.position,new THREE.Vector3(.18,.28,0),true);
    }else{
      const p=progress(0,.26);
      rig.poseNozada('skid',p,-.24*Math.sin(Math.PI*p));
      if(p===1)finishSquirrelThrow(a);
    }
  }
  function electricArc(fromPos,toPos,color='#7ee6ff'){
    const dir=toPos.clone().sub(fromPos),dist=dir.length();
    if(dist<.05)return;
    const points=[];
    const segs=6;
    for(let i=0;i<=segs;i++){
      const t=i/segs,p=fromPos.clone().lerp(toPos,t);
      if(i>0&&i<segs){
        const jitter=(i%2===0?1:-1)*.18;
        p.x+=jitter;p.y+=.12+Math.abs(jitter)*.7;p.z-=jitter*.6;
      }
      points.push(p);
    }
    const group=new THREE.Group();
    const mat=new THREE.LineBasicMaterial({color,transparent:true,opacity:1,depthTest:false,depthWrite:false});
    const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),mat);
    line.renderOrder=2500130;group.add(line);scene.add(group);
    effects.push({group,time:.34,total:.34,staticScale:true});
  }
  function electricBurst(cell){
    const tile=tileAt(cell)??cell;
    const center=new THREE.Vector3(tile.x,.12,tile.z);
    for(let i=0;i<3;i++){
      const group=new THREE.Group();group.position.copy(center);group.quaternion.copy(camera.quaternion);
      const ring=new THREE.Mesh(new THREE.RingGeometry(.55+i*.32,.64+i*.32,48),new THREE.MeshBasicMaterial({color:i===1?'#f7e278':'#7ee6ff',transparent:true,opacity:.85,depthWrite:false,depthTest:false,side:THREE.DoubleSide}));
      ring.renderOrder=2500125;group.add(ring);scene.add(group);
      effects.push({group,time:.52,total:.52,roar:true});
    }
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      electricArc(center.clone().add(new THREE.Vector3(0,.15,0)),center.clone().add(new THREE.Vector3(Math.cos(a)*1.35,.22,Math.sin(a)*1.35)),i%2?'#f7e278':'#7ee6ff');
    }
  }
  function makeSparkleMesh(color,radius=.085){
    const shape=new THREE.Shape();
    for(let i=0;i<8;i++){
      const angle=i*Math.PI/4,r=i%2===0?radius:radius*.32;
      const x=Math.cos(angle)*r,y=Math.sin(angle)*r;
      if(i===0)shape.moveTo(x,y);else shape.lineTo(x,y);
    }
    shape.closePath();
    return new THREE.Mesh(
      new THREE.ShapeGeometry(shape),
      new THREE.MeshBasicMaterial({color,transparent:true,opacity:1,depthWrite:false,depthTest:false,side:THREE.DoubleSide})
    );
  }
  function spawnBuffBurst(rig,kind){
    const base=rig.root.position.clone();
    const isMana=kind==='overcharge';
    const accent=isMana?'#9ef268':'#7ee6ff';
    const palette=isMana?['#ffe45e','#a8f26c','#fff7be','#7ee6ff']:['#ffe45e','#7ee6ff','#fff7be','#ffd447'];
    for(let i=0;i<2;i++){
      const group=new THREE.Group();
      group.position.set(base.x,.04,base.z);
      group.rotation.x=-Math.PI/2;
      const ring=new THREE.Mesh(
        new THREE.RingGeometry(.34+i*.12,.43+i*.12,42),
        new THREE.MeshBasicMaterial({color:i===0?'#ffe45e':accent,transparent:true,opacity:.92,depthWrite:false,depthTest:false,side:THREE.DoubleSide})
      );
      ring.renderOrder=2500120;
      group.add(ring);scene.add(group);
      effects.push({group,time:.52+i*.1,total:.52+i*.1,buffRing:true});
    }
    const haloGroup=new THREE.Group();
    haloGroup.position.copy(base).add(new THREE.Vector3(0,.62,0));
    haloGroup.quaternion.copy(camera.quaternion);
    const halo=new THREE.Mesh(
      new THREE.RingGeometry(.32,.41,42),
      new THREE.MeshBasicMaterial({color:'#ffe45e',transparent:true,opacity:.92,depthWrite:false,depthTest:false,side:THREE.DoubleSide})
    );
    halo.renderOrder=2500128;
    haloGroup.add(halo);scene.add(haloGroup);
    effects.push({group:haloGroup,velocity:new THREE.Vector3(0,.95,0),gravity:0,time:.46,total:.46,buffHalo:true});
    for(let i=0;i<10;i++){
      const angle=i*(Math.PI*2/10)+(i%2?.15:-.12);
      const group=new THREE.Group();
      group.position.copy(base).add(new THREE.Vector3(Math.cos(angle)*.26,.48+(i%3)*.14,Math.sin(angle)*.2));
      group.quaternion.copy(camera.quaternion);
      const star=makeSparkleMesh(palette[i%palette.length],.075+(i%3)*.02);
      star.renderOrder=2500135;
      group.add(star);scene.add(group);
      const out=.45+(i%3)*.22;
      effects.push({
        group,
        velocity:new THREE.Vector3(Math.cos(angle)*out,1.85+(i%4)*.28,Math.sin(angle)*out*.65),
        gravity:-1.35,
        spin:(i%2?1:-1)*(5.5+(i%3)*1.8),
        time:.68+(i%3)*.08,
        total:.68+(i%3)*.08,
        staticScale:true,
      });
    }
  }
  function startStrike(source,targets,impact,skill,special=false,swingDir=null,skillId=null,aimCell=null){
    const sourceRig=rigOf(source),targetRig=targets.length?rigOf(targets[0]):rigs.find((rig,index)=>combat.heroes[index].hp>0);
    const explicitTile=aimCell?tileAt(aimCell):null;
    const aimTile=explicitTile??(swingDir?tileAt({col:source.cell.col+swingDir.dc,row:source.cell.row+swingDir.dr}):null);
    const aimPoint=aimTile?new THREE.Vector3(aimTile.x,sourceRig.root.position.y,aimTile.z):targetRig.root.position;
    const delta=aimPoint.clone().sub(sourceRig.root.position).applyQuaternion(camera.quaternion.clone().invert());delta.z=0;delta.normalize();
    const kind=source.team==='enemy'?(source.kind==='mosquito'?'mosquitoBite':source.kind==='zebra'?'zebraKick':source.kind==='lion-cub'?'cubBite':skill==='Recarga'?'gangReload':['pavio','brutus','gole-seco'].includes(source.kind)?'gangAttack':skill==='Mordida'?'bite':'roar'):source.id==='rat'?(skillId??'rat'):skillId==='mula'?'rabbit':skillId==='bomba'?'bomb':special&&source.id==='raccoon'?'bottle':special&&source.id==='rabbit'?'barrage':source.id;
    faceToward(sourceRig,kind==='barrage'||kind==='bomb'||kind==='zebraKick'?sourceRig.root.position.clone().multiplyScalar(2).sub(aimPoint):aimPoint);
    idlePose(sourceRig,state.time);
    strike={source,rig:sourceRig,targetRig,kind,special,skillId,aimPoint:aimPoint.clone(),elapsed:0,duration:kind==='curto'?fusivelCurtoDuration(sourceRig.direction):kind==='chupeta'?(sourceRig.direction==='down'?FUSIVEL_CHUPETA_DURATION:sourceRig.direction==='right'?FUSIVEL_CHUPETA_RIGHT_DURATION:FUSIVEL_CHUPETA_SIDE_DURATION):ACTIONS[kind].duration,direction:delta,impact,hit:false,projectile:null,waves:false};
    sourceRig.actionActive=true;
    if(sourceRig.prepareActionFrames){
      const current=strike;current.ready=false;
      sourceRig.actionActive=true;
      sourceRig.prepareActionFrames(kind,sourceRig.direction).then(()=>{if(strike===current)current.ready=true;}).catch(error=>{console.error(error);if(strike===current)current.ready=true;});
    }
    if(source.team==='hero'){sourceRig.emotionLeft=0;setExpression(sourceRig,kind==='barrage'||kind==='bomb'?'panic':kind==='urine'?'relief':source.id==='rat'?'anger':'neutral');}
    sourceRig.parts.rage.visible=(source.team==='enemy'&&kind!=='gangReload')||sourceRig.expression==='neutral';
    if(kind==='barrage'||kind==='bomb'){strike.shots=[];strike.launched=0;strike.landed=0;strike.bomb=kind==='bomb';}
    else if(source.kind==='gole-seco')strike.projectile=projectile(false,'gangBottle');
    else if(source.id==='raccoon')strike.projectile=projectile(false,special?(skillId==='quicante'?'can':skillId==='barricada'?'stone':'bottle'):source.carried?.kind==='rock'?'stone':source.carried?.kind==='bottle'?'bottle':'can');
    else if(kind==='estouro')strike.projectile=projectile(false,'fuse');
    if(special){
      const group=new THREE.Group();group.position.copy(sourceRig.root.position).y+=.7;group.quaternion.copy(camera.quaternion);
      const ring=new THREE.Mesh(new THREE.RingGeometry(.4,.46,40),new THREE.MeshBasicMaterial({color:source.id==='rat'?'#7ee6ff':'#91cddd',transparent:true,opacity:.8,depthWrite:false,depthTest:false,side:THREE.DoubleSide}));ring.renderOrder=2500100;group.add(ring);scene.add(group);effects.push({group,time:.65,total:.65,roar:true});
      if(strike.projectile)strike.projectile.art.scale.multiplyScalar(1.3);
    }
    render();
    if(skill==='Invocar leõezinhos')$('battle-log').textContent='Rosnaldo chama seus leõezinhos…';
  }
  // Skills que não têm golpe: o efeito aparece na hora, com a explosão de buff.
  const INSTANT_SKILLS=new Set(['orelha','fucar','tampa']);
  function useHeroSkill(skillId,target){
    if(!ready())return;
    const plan=combat.canUseSkill(skillId,target);if(!plan.ok){showToast(plan.reason);return;}
    if(plan.target?.team==='enemy')combat.selectTarget(plan.target.id);
    actionMode=null;selectedSkillId=null;hoverCell=null;
    const source=combat.current,skill=plan.skill;
    if(skill.id==='metralhadora'){
      const started=combat.beginBarrage(plan.target);if(!started.ok){showToast(started.reason);return;}
      startStrike(source,[plan.target],()=>{},undefined,true);
      $('battle-log').textContent=`${source.name} prepara ${source.special}. −${started.manaSpent} mana.`;return;
    }
    if(INSTANT_SKILLS.has(skill.id)){processResult(combat.useSkill(skillId,plan.target));render();return;}
    const targets=plan.target?[plan.target]:[];
    startStrike(source,targets,()=>processResult(combat.useSkill(skillId,plan.cell??plan.target)),skill.name,true,null,skillId,plan.cell??null);
  }
  function attack(special=false,target=combat.boss){
    if(special){
      const id=selectedSkillId??combat.heroSkills()[0]?.id;
      return useHeroSkill(id,target);
    }
    if(!ready())return;const result=combat.canAttack(special,target);if(!result.ok){showToast(result.reason);return;}
    combat.selectTarget(target.id);
    actionMode=null;selectedSkillId=null;hoverCell=null;
    if(special&&combat.current.pellets){
      const source=combat.current,started=combat.beginBarrage(target);if(!started.ok){showToast(started.reason);return;}
      startStrike(source,[target],()=>{},undefined,true);
      $('battle-log').textContent=`${source.name} prepara ${source.special}. −${started.manaSpent} mana.`;return;
    }
    startStrike(combat.current,[target],()=>processResult(combat.attack(special,target)),undefined,special);
  }
  function flash(rig,hex='#ce6553',duration=.2,blend=.6){
    const activeIndex=flashes.findIndex(f=>f.rig===rig);
    if(activeIndex>=0){
      flashes[activeIndex].entries.forEach(({m,color})=>m.color.copy(color));
      flashes.splice(activeIndex,1);
    }
    const materials=new Set();rig.art.traverse(o=>{if(o.isMesh)materials.add(o.material);});
    const entries=[...materials].map(m=>({m,color:m.color.clone()}));
    const tint=new THREE.Color(hex);
    entries.forEach(({m,color})=>m.color.copy(color).lerp(tint,blend));
    flashes.push({rig,entries,time:duration});
  }
  function dispose(group){group.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});scene.remove(group);}
  function hitEffect(rig,damage,acid,hit={}){
    flash(rig);
    const attacker=strike??squirrelThrow;
    const direction=attacker?Math.sign(rig.root.position.clone().sub(attacker.rig.root.position).applyQuaternion(camera.quaternion.clone().invert()).x)||1:1;
    if(hit.bleedTick||hit.poisonTick)startBleedTick(rig,direction);else startRecoil(rig,direction,damage);
    const node=document.createElement('span');node.className=`damage-pop${strike?.special?' special-damage':''}${hit.critical?' critical-damage':''}${hit.bleedTick?' bleed-damage':''}${hit.poisonTick?' poison-damage':''}${hit.electric?' shock-damage':''}`;node.textContent=`−${damage}${hit.critical?' CRÍTICO!':hit.bleedTick?' SANGRA':hit.poisonTick?' VENENO':''}`;effectLayer.append(node);
    effects.push({node,position:rig.root.position.clone().add(new THREE.Vector3(hit.pellet?(hit.pellet%3-1)*.45:0,1.15+(hit.pellet?hit.pellet%2*.25:0),0)),time:.95,total:.95});
    const svg=acid||hit.poisonTick||hit.poisoned?'<path fill="#95cf5a" d="M146 70l12 40 45-24-19 43 49 13-50 13 24 46-49-23-10 48-13-49-43 23 20-43-44-16 47-12-24-37 39 15Z"/>':hit.electric?'<path fill="#7ee6ff" d="m162 40-52 96h48l-22 92 78-112h-50Z"/>':'<path fill="#ddd0ad" d="M71 176Q112 117 188 85Q155 130 103 190Z M112 211Q158 143 224 122Q192 167 146 220Z M161 234Q194 186 238 171L186 242Z"/>';
    const group=new THREE.Group();group.position.copy(rig.root.position).y+=.9;group.quaternion.copy(camera.quaternion);
    const art=vectorPart({svg,pivot:[150,150]},2500100);art.scale.set(.0035,-.0035,.0035);art.position.set(0,0,0);
    const tint=hit.bleedTick||hit.bleeding?'#a2433b':hit.poisonTick||hit.poisoned?'#88cc52':hit.electric?'#7ee6ff':strike?.kind==='barrage'||strike?.kind==='bomb'?'#805735':strike?.kind==='urine'?'#d4ba4c':null;
    if(tint)art.traverse(o=>{if(o.isMesh)o.material.color.set(tint);});
    group.add(art);scene.add(group);effects.push({group,time:.28,total:.28});
  }
  function bloodBurst(rig){
    for(let i=0;i<18;i++){
      const angle=i*Math.PI*2/18,group=new THREE.Group();group.position.copy(rig.root.position).y+=.88;
      group.quaternion.copy(camera.quaternion);
      const radius=.045+(i%3)*.017;
      const drop=new THREE.Mesh(new THREE.CircleGeometry(radius,10),new THREE.MeshBasicMaterial({color:i%4===0?'#e45e5d':'#a82e3a',transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide}));
      drop.renderOrder=2500120;group.add(drop);scene.add(group);
      effects.push({group,velocity:new THREE.Vector3(Math.cos(angle)*(1.3+i%4*.24),.2+Math.sin(angle)*1.1,Math.sin(angle)*.55),gravity:-2.2,time:.62,total:.62});
    }
  }
  function triggerDeath(rig,burst=false){
    rig.moving=null;
    rig.death={elapsed:0,direction:rig.recoil?.direction??rig.bleedTick?.direction??1,burst:!!burst,ready:!rig.prepareActionFrames};
    if(rig.prepareActionFrames){const death=rig.death;rig.prepareActionFrames('death',rig.direction).then(()=>{if(rig.death===death)death.ready=true;}).catch(error=>{console.error(error);death.ready=true;});}
    deaths.push({rig,time:rig.pngRig?1.1:rig.id==='raccoon'?1.25:.65});
  }
  function processResult(result){
    if(!result.ok)return;
    const sourceActor=actorById(result.source);
    if(result.arcCells?.length&&result.direction)gangueEffects.sweep(sourceActor.cell,result.direction,result.arcCells);
    if(result.areaCenter&&result.skillId==='estouro')electricBurst(result.areaCenter);
    if(result.areaCenter&&result.skillId==='bomba')poopSplash(result.areaCenter);
    if(result.placedProp)environment.sync(combat.props);
    const isElectricAttack=sourceActor.id==='rat'&&(result.skill==='Chicote de Fio'||result.skillId==='curto'||result.skillId==='estouro');
    if(isElectricAttack&&result.hits.length&&result.skillId!=='estouro'){
      let prevPoint=rigOf(sourceActor).root.position.clone().add(new THREE.Vector3(0,.55,0));
      for(const hit of result.hits){
        const nextPoint=rigOf(actorById(hit.target)).root.position.clone().add(new THREE.Vector3(0,.65,0));
        electricArc(prevPoint,nextPoint,hit.chain?'#f7e278':'#7ee6ff');
        prevPoint=nextPoint;
      }
    }
    for(const actor of result.summons??[]){
      const rig=createLionCub(scene,camera,tiles,viewport,actor);
      lionCubs.push(rig);allRigs.push(rig);enemyRigById.set(actor.id,rig);
      const target=combat.heroes.filter(hero=>hero.hp>0).sort((a,b)=>combat.distance(a,actor)-combat.distance(b,actor))[0];
      if(target)faceToward(rig,rigOf(target).root.position);
      for(const side of [-1,1])roarParticle(rig.root.position.clone(),new THREE.Vector3(side*.4,.1,.05),true);
    }
    if(result.hits.length)hitPause=.055;
    for(const hit of result.hits){
      const actor=actorById(hit.target),rig=rigOf(actor),hasKnockback=!!(hit.pushPath?.length||hit.slammed);
      if(hit.burst)bloodBurst(rig);
      else hitEffect(rig,hit.clubDamage??hit.damage,result.skill==='Cuspe ácido'||result.skill==='Xixi ácido',{...hit,pellet:result.pellet,bleedTick:result.skill==='Sangramento',poisonTick:result.skill==='Veneno',electric:isElectricAttack&&!hit.explosion});
      if(hasKnockback){
        const waypoints=[rig.root.position.clone(),...(hit.pushPath??[]).map(c=>{const t=tileAt(c)??c;return new THREE.Vector3(t.x,.08,t.z);})];
        const finalTile=hit.pushedTo?(tileAt(hit.pushedTo)??hit.pushedTo):(tileAt(actor.cell)??actor.cell);
        const nextTile=result.direction?tileAt({col:finalTile.col+result.direction.dc,row:finalTile.row+result.direction.dr}):null;
        const bumpDir=nextTile?new THREE.Vector3(nextTile.x-finalTile.x,0,nextTile.z-finalTile.z).normalize():result.direction?new THREE.Vector3(result.direction.dc-result.direction.dr,0,result.direction.dc+result.direction.dr).normalize():new THREE.Vector3(1,0,0);
        const duration=hit.pushPath?.length?Math.min(.44,.1+hit.pushPath.length*.075):.15;
        knockbacks.push({rig,actor,hit,waypoints,finalTile,bumpDir,elapsed:0,duration,dustStep:0});
      }else if(hit.pushedTo){
        const finalTile=tileAt(hit.pushedTo)??hit.pushedTo;
        rig.cell={...finalTile};rig.root.position.set(finalTile.x,.08,finalTile.z);setRigOrder(rig);
      }
      if(hit.hp===0&&!hasKnockback)triggerDeath(rig,hit.burst);
    }
    for(const exp of result.explosions??(result.explosion?[result.explosion]:[]))gangueEffects.explode(exp.cell);
    if(result.buff){
      const targetActor=actorById(result.buff.target),targetRig=rigOf(targetActor);
      const isMana=result.buff.kind==='overcharge';
      const fromPos=rigOf(sourceActor).root.position.clone().add(new THREE.Vector3(0,.65,0));
      const toPos=targetRig.root.position.clone().add(new THREE.Vector3(0,.65,0));
      if(result.batteryTarget){const batteryRig=rigOf(actorById(result.batteryTarget));electricArc(batteryRig.root.position.clone().add(new THREE.Vector3(0,.65,0)),toPos,'#7ee6ff');}
      if(!['electrified','overcharge'].includes(result.buff.kind)){}
      else if(sourceActor.id===targetActor.id){
        for(let i=0;i<4;i++){
          const a=i*Math.PI/2+Math.PI/4;
          electricArc(toPos.clone(),toPos.clone().add(new THREE.Vector3(Math.cos(a)*.55,.55,Math.sin(a)*.55)),isMana?'#a8f26c':'#ffe45e');
        }
      }else{
        electricArc(fromPos,toPos,isMana?'#a4cc72':'#f7e278');
        electricArc(fromPos.clone().add(new THREE.Vector3(0,.14,0)),toPos.clone().add(new THREE.Vector3(0,.14,0)),'#ffe45e');
      }
      playBuffSfx(result.buff.kind);
      flash(targetRig,isMana?'#b8ff7a':'#ffe866',.28,.52);
      buffAnims.push({rig:targetRig,elapsed:0,duration:.44});
      spawnBuffBurst(targetRig,result.buff.kind);
      const expiresAt=performance.now()+1250;
      recentBuffs.set(targetActor.id,{kind:result.buff.kind,until:expiresAt});
      if(isMana&&result.buff.manaGain>0)recentManaFlash.set(targetActor.id,performance.now()+950);
      setTimeout(()=>{
        const currentEntry=recentBuffs.get(targetActor.id);
        if(currentEntry&&currentEntry.until<=performance.now()){recentBuffs.delete(targetActor.id);render();}
      },1270);
      const node=document.createElement('span');
      node.className=`damage-pop buff-pop ${isMana?'buff-pop-overcharge':'buff-pop-electrified'}`;
      node.textContent=isMana?(result.buff.manaGain>0?`🔋 +${result.buff.manaGain} MANA · +2/T!`:'🔋 SOBRECARGA +2/T!'):result.buff.kind==='vigil'?'👂 DE VIGIA!':result.buff.kind==='shield'?`🛡 ESCUDO +${result.buff.amount}!`:result.buff.kind==='item'?`🥫 ${result.buff.item.toUpperCase()}!`:'⚡ +30% CRÍT · +1 MOV!';
      effectLayer.append(node);effects.push({node,position:targetRig.root.position.clone().add(new THREE.Vector3(0,1.48,0)),time:1.25,total:1.25});
    }
    if(result.hpSpent){
      const rig=rigOf(sourceActor),node=document.createElement('span');node.className='damage-pop';node.textContent=`−${result.hpSpent} HP`;
      effectLayer.append(node);effects.push({node,position:rig.root.position.clone().add(new THREE.Vector3(0,1.15,0)),time:.85,total:.85});
    }
    if(result.healed&&!result.burst){const rig=rigOf(sourceActor),node=document.createElement('span');node.className=`damage-pop ${sourceActor.id==='rat'?'heal-pop':''}`;if(sourceActor.id!=='rat')node.style.color='#d4616b';node.textContent=`+${result.healed} HP`;effectLayer.append(node);effects.push({node,position:rig.root.position.clone().add(new THREE.Vector3(0,1.5,0)),time:.95,total:.95});}
    const buffText=result.buff?(result.buff.kind==='vigil'?`${actorById(result.buff.target).name} fica de vigia até o próximo turno`:result.buff.kind==='shield'?`${actorById(result.buff.target).name}: escudo de ${result.buff.amount} por ${result.buff.turns}t`:result.buff.kind==='item'?`${actorById(result.buff.target).name} achou: ${result.buff.item}`:result.buff.kind==='overcharge'?`${actorById(result.buff.target).name}: +${result.buff.manaGain} mana e +2/turno por ${result.buff.turns}t`:`${actorById(result.buff.target).name}: +30% crítico e +1 mov por ${result.buff.turns}t`):'';
    $('battle-log').textContent=`${sourceActor.name} · ${result.skill}${result.pellet?` (${result.pellet}/10)`:''}.${result.manaSpent?` −${result.manaSpent} mana.`:''}${result.hpSpent?` −${result.hpSpent} HP.`:''} ${result.summons?.length?`${result.summons.length} leãozinho(s) entram no combate.`:buffText||result.hits.filter(h=>!h.burst).map(h=>`${actorById(h.target).name}: −${h.damage} HP${h.wallDamage?` (${h.clubDamage}+${h.wallDamage} na ${h.stopReason==='wall'?'parede':'batida'})`:''}${h.critical?' CRÍTICO!':''}${h.bleeding?' · sangramento':''}${h.poisoned?` · veneno ${h.poisoned}×`:''}${h.shocked?' · −1 mov':''}`).join(' · ')}${result.oilPlaced?' · Óleo espalhado no chão.':''}${result.placedProp?'Um tronco agora bloqueia a casa.':''}${result.explosion||result.explosions?.length?' · O óleo explodiu!':''}${result.burst?' · Sangue demais! O pernilongo estourou e morreu.':result.healed?` · +${result.healed} HP curados.`:''}`;
    render();
  }
  function poopSplash(cell){
    const t=tileAt(cell);if(!t)return;
    for(let i=0;i<18;i++){const a=i/18*Math.PI*2,r=.6+Math.random()*1.4;roarParticle(new THREE.Vector3(t.x,.25,t.z),new THREE.Vector3(Math.cos(a)*r,.8+Math.random()*1.2,Math.sin(a)*r),true);}
  }
  function roarParticle(position,velocity,dust=false){
    const svg=dust?'<path fill="#ded1ad" stroke-width="2.5" d="M123 162q-18 0-15-16 2-14 17-12-1-18 16-18 16-1 18 15 19-7 24 9 7 17-12 23Z"/>':'<path fill="#efe5c8" stroke-width="3" d="M126 151q19-14 39-8 15 6 8 15-10 10-47-7Z"/>';
    const group=new THREE.Group();group.position.copy(position);group.quaternion.copy(camera.quaternion);
    const art=vectorPart({svg,pivot:[150,150]},2500110);art.position.set(0,0,0);art.scale.set(dust?.003:.0019,dust?-.003:-.0019,.002);group.add(art);scene.add(group);
    effects.push({group,velocity,gravity:dust?-.1:-1.9,time:dust?.5:.42,total:dust?.5:.42});
  }
  function tick(dt,realDt=dt){
    tickInteraction(dt);environment.tick();gangueEffects.tick(dt);
    if(victoryAnim){
      victoryAnim.elapsed+=dt;
      combat.heroes.forEach((hero,i)=>{
        if(hero.hp<=0)return;
        const rig=rigs[i];
        if(rig.moving)return;
        const localT=Math.max(0,victoryAnim.elapsed-i*.12);
        const lift=localT<1.2?Math.abs(Math.sin(localT*Math.PI*2.5))*.34:0;
        rig.root.position.y=.08+lift;
        rig.air=lift;
      });
      if(victoryAnim.elapsed>=victoryAnim.duration){
        if(onVictoryTransition){
          if(!victoryAnim.transitionTriggered){
            victoryAnim.transitionTriggered=true;
            onVictoryTransition({encounterIndex,unlockedThisVictory,levelUp:levelUpThisVictory});
          }
        }else if(!victoryAnim.outcomeShown){
          victoryAnim.outcomeShown=true;
          const banner=$('victory-banner');
          if(banner)banner.hidden=true;
          render();
        }
      }
    }
    const enemyMover=squirrelThrow?.rig??pendingMove;
    if(enemyMover&&!rigs.includes(enemyMover)&&enemyMover.moving){
      const rig=enemyMover,move=rig.moving,stepTime=squirrelThrow?.phase==='flee'?.15:squirrelThrow?.phase==='fetch'?.2:.24;
      move.progress=Math.min(1,move.progress+dt/stepTime);
      faceToward(rig,move.to);rig.root.position.lerpVectors(move.from,move.to,move.progress);
      if(move.progress===1){rig.cell={...move.path[move.step]};rig.cells=[rig.cell];if(squirrelThrow)squirrelThrow.source.cell={...rig.cell};move.step++;if(move.step===move.path.length)rig.moving=null;else{move.from.copy(rig.root.position);move.to.set(move.path[move.step].x,.08,move.path[move.step].z);move.progress=0;}}
    }
    for(const rig of rigs)if(rig.emotionLeft>0){rig.emotionLeft=Math.max(0,rig.emotionLeft-dt);if(rig.emotionLeft===0){setExpression(rig);if(rig.id==='rabbit'&&!rig.moving)faceToward(rig,boss.root.position);render();}}
    hitPause=Math.max(0,hitPause-realDt);
    for(let i=flashes.length-1;i>=0;i--){const f=flashes[i];f.time-=dt;if(f.time<=0){f.entries.forEach(({m,color})=>m.color.copy(color));flashes.splice(i,1);}}
    for(let i=buffAnims.length-1;i>=0;i--){
      const b=buffAnims[i];b.elapsed+=dt;const p=Math.min(1,b.elapsed/b.duration);
      if(!b.rig.moving&&!victoryAnim){
        const hop=Math.sin(p*Math.PI)*.28;
        b.rig.root.position.y=.08+hop;
        b.rig.air=hop;
        const squash=p<.18?1-.12*Math.sin(p/.18*Math.PI):p<.58?1+.13*Math.sin((p-.18)/.4*Math.PI):1-.04*Math.sin((p-.58)/.42*Math.PI);
        b.rig.art.scale.set(b.rig.artScale.x*(2-squash),b.rig.artScale.y*squash,b.rig.artScale.z);
      }
      if(p===1){
        if(!b.rig.moving&&!victoryAnim){b.rig.root.position.y=.08;b.rig.air=0;b.rig.art.scale.copy(b.rig.artScale);}
        buffAnims.splice(i,1);
      }
    }
    for(let i=effects.length-1;i>=0;i--){const fx=effects[i];fx.time-=dt;const progress=1-fx.time/fx.total;
      if(fx.node){const p=fx.position.clone().project(camera);fx.node.style.left=`${(p.x*.5+.5)*viewport.clientWidth}px`;fx.node.style.top=`${(-p.y*.5+.5)*viewport.clientHeight-progress*50}px`;fx.node.style.opacity=String(Math.min(1,fx.time*4));}
      if(fx.group){if(fx.velocity){fx.velocity.y+=fx.gravity*dt;fx.group.position.addScaledVector(fx.velocity,dt);}if(fx.spin)fx.group.rotateZ(fx.spin*dt);if(fx.buffRing)fx.group.scale.setScalar(.65+progress*1.65);else if(fx.buffHalo)fx.group.scale.setScalar(.8+progress*1.1);else if(!fx.staticScale)fx.group.scale.setScalar(fx.roar ? .2+progress*3 : .8+progress*.5);fx.group.traverse(o=>{if(o.isMesh||o.isLine)o.material.opacity=Math.max(0,1-progress)*(fx.roar ? .45 : 1);});}
      if(fx.time<=0){if(fx.node)fx.node.remove();if(fx.group)dispose(fx.group);effects.splice(i,1);}
    }
    for(let i=deaths.length-1;i>=0;i--){const death=deaths[i];death.time-=dt;if(death.time<=0){
      // Depois da queda, o boss continua visível na última pose até o reinício.
      if(death.rig.id==='rosnaldo'||death.rig.pngRig){deaths.splice(i,1);render();continue;}
      death.rig.root.visible=false;if(death.rig.shadow)death.rig.shadow.visible=false;if(death.rig.floor)death.rig.floor.visible=false;deaths.splice(i,1);}}
    for(let i=knockbacks.length-1;i>=0;i--){
      const kb=knockbacks[i];kb.elapsed+=dt;const p=Math.min(1,kb.elapsed/kb.duration);
      if(kb.waypoints.length>1){
        const segs=kb.waypoints.length-1,scaled=p*segs,idx=Math.min(segs-1,Math.floor(scaled)),frac=scaled-idx;
        kb.rig.root.position.lerpVectors(kb.waypoints[idx],kb.waypoints[idx+1],frac);
        setRigOrder(kb.rig);
        while(kb.dustStep<=idx){kb.dustStep++;roarParticle(kb.rig.root.position.clone(),new THREE.Vector3(kb.dustStep%2?.15:-.15,.22,0),true);}
      }else{
        kb.rig.root.position.copy(kb.waypoints[0]).addScaledVector(kb.bumpDir,Math.sin(p*Math.PI)*.22);
      }
      if(p===1){
        kb.rig.cell={...kb.finalTile};kb.rig.root.position.set(kb.finalTile.x,.08,kb.finalTile.z);setRigOrder(kb.rig);
        if(kb.hit.slammed){
          flash(kb.rig);startRecoil(kb.rig,1,5);hitPause=Math.max(hitPause,.04);
          roarParticle(kb.rig.root.position.clone().addScaledVector(kb.bumpDir,.28),new THREE.Vector3(0,.3,0),true);
          if(kb.hit.wallDamage>0){
            const node=document.createElement('span');node.className='damage-pop critical-damage';
            node.textContent=`−${kb.hit.wallDamage} ${kb.hit.stopReason==='wall'?'PAREDE!':'IMPACTO!'}`;
            effectLayer.append(node);
            effects.push({node,position:kb.rig.root.position.clone().add(new THREE.Vector3(0,1.38,0)),time:.95,total:.95});
          }
        }
        if(kb.hit.hp===0)triggerDeath(kb.rig,kb.hit.burst);
        knockbacks.splice(i,1);
        if(!knockbacks.length&&!strike)finishAction();
      }
    }
    if(squirrelThrow)tickSquirrelThrow(dt);
    else if(strike){
      const s=strike;s.elapsed+=s.ready===false?0:dt;const p=Math.min(1,s.elapsed/s.duration),action=ACTIONS[s.kind];
      if(s.kind==='bomb'){
        // Rosto e vermelhidão vêm dos quadros da bomba; a expressão segue a pose.
        const emotion=rabbitBombEmotion(p);
        if(s.rig.expression!==emotion){setExpression(s.rig,emotion);render();}
        for(const node of document.querySelectorAll('[data-rabbit-flush]'))node.setAttribute('fill',rabbitFlushColor(node.dataset.rabbitFlush,s.rig.faceFlush));
      }
      if(s.kind==='barrage'){
        const emotion=barrageEmotion(p);
        if(s.rig.expression!==emotion){setExpression(s.rig,emotion);render();}
        setFaceFlush(s.rig,barrageFlush(p));
        for(const node of document.querySelectorAll('[data-rabbit-flush]'))node.setAttribute('fill',rabbitFlushColor(node.dataset.rabbitFlush,s.rig.faceFlush));
      }
      actionPose(s.rig,s.kind,p);
      if(s.source.kind==='pavio'&&s.kind==='gangAttack'&&s.rig.direction!=='right'){
        const kick=Math.max(0,1-Math.abs(p-.48)/.09)+Math.max(0,1-Math.abs(p-.64)/.09);
        s.rig.art.position.addScaledVector(s.direction,-.035*kick);
      }
      if(s.source.kind==='brutus'&&s.kind==='gangAttack'){
        const lunge=p<.42?-Math.sin(p/.42*Math.PI/2)*.06:p<.76?THREE.MathUtils.lerp(-.06,.16,(p-.42)/.34):.16*(1-(p-.76)/.24);
        s.rig.art.position.addScaledVector(s.direction,lunge);
      }
      const origin=s.rig.artOrigin;
      if(s.kind==='rabbit'||s.kind==='bite'||s.kind==='cubBite'||s.kind==='dente'){
        const windup=Math.sin(Math.min(1,p/.28)*Math.PI/2),reach=p<.28?-.07*windup:p<action.impact?THREE.MathUtils.lerp(-.07,.3,(p-.28)/(action.impact-.28)):.3*(1-(p-action.impact)/(1-action.impact));
        s.rig.art.position.addScaledVector(s.direction,reach);
      }
      s.rig.syncActionFrame?.();
      if(s.projectile){
        const shot=s.projectile,acid=shot.acid;
        const hand=()=>s.kind==='urine'?socketPosition(s.rig,'legR',180,315,new THREE.Vector3()):socketPosition(s.rig,acid?'muzzle':'armR',acid?151:181,acid?231:282,new THREE.Vector3());
        if(p<action.release){shot.group.position.copy(hand());shot.group.visible=!acid&&s.source.kind!=='gole-seco'&&p>.08;}
        else{
          if(!shot.launched){shot.from.copy(hand());if((s.kind==='estouro'||s.skillId==='barricada')&&s.aimPoint)shot.to.copy(s.aimPoint).add(new THREE.Vector3(0,.2,0));else socketPosition(s.targetRig,'head',s.targetRig.id==='rosnaldo'?157:150,s.targetRig.id==='rosnaldo'?175:205,shot.to);shot.launched=true;}
          const flight=THREE.MathUtils.clamp((p-action.release)/(action.impact-action.release),0,1);
          shot.group.visible=p<action.impact;shot.group.position.lerpVectors(shot.from,shot.to,flight);shot.group.position.y+=Math.sin(flight*Math.PI)*(acid ? .18 : .5);
          if(!acid)shot.group.rotateZ(dt*12);
          else shot.art.scale.set(.0032,-.0019,.0024);
        }
      }
      if(s.kind==='barrage'||s.kind==='bomb'){
        // Bomba: um cocô só, no quadro 11 (ACTIONS.bomb.release); o dano entra quando cai.
        const bombRelease=ACTIONS.bomb.release*ACTIONS.bomb.duration;
        if(s.bomb&&!s.launched&&s.elapsed>=bombRelease){
          const shot=projectile(false,'poop');shot.group.scale.setScalar(1.5);
          socketPosition(s.rig,'tail',73,291,shot.from);shot.to.copy(s.aimPoint);
          shot.start=bombRelease;shot.landed=false;s.shots.push(shot);s.launched=1;
        }
        while(!s.bomb&&combat.barrage&&s.launched<s.source.pellets&&s.elapsed>=.42+s.launched*.13){
          const shot=projectile(false,'poop');shot.group.scale.setScalar(.65);
          socketPosition(s.rig,'tail',73,291,shot.from);socketPosition(s.targetRig,'body',157,250,shot.to);
          shot.start=.42+s.launched*.13;shot.landed=false;s.shots.push(shot);s.launched++;
        }
        for(const shot of s.shots){
          if(shot.landed)continue;
          const flight=THREE.MathUtils.clamp((s.elapsed-shot.start)/.34,0,1);
          shot.group.position.lerpVectors(shot.from,shot.to,flight);shot.group.position.y+=Math.sin(flight*Math.PI)*.25;shot.group.rotateZ(dt*9);
          if(flight===1){shot.landed=true;shot.group.visible=false;s.landed++;if(s.bomb&&!s.hit){s.hit=true;s.impact();}else if(combat.barrage)processResult(combat.barrageHit());}
        }
      }
      if(s.kind==='roar'){
        if(p>=.3&&!s.dust){s.dust=true;for(const side of [-1,1]){const at=s.rig.root.position.clone();at.x+=side*.8;roarParticle(at,new THREE.Vector3(side*.35,.15,.05),true);}}
        const emitted=s.spittle||0;
        if(p>=.49+emitted*.045&&emitted<5){
          s.spittle=emitted+1;const at=socketPosition(s.rig,'mouth',175,200,new THREE.Vector3());
          const velocity=s.targetRig.root.position.clone().sub(s.rig.root.position);velocity.y=0;velocity.normalize().multiplyScalar(1.4+emitted*.12);velocity.y=.4+(emitted%3)*.3;roarParticle(at,velocity);
        }
      }
      if(s.kind==='roar'&&p>=action.release&&!s.waves){
        s.waves=true;const center=socketPosition(s.rig,'mouth',175,200,new THREE.Vector3());
        for(let i=0;i<3;i++){
          const group=new THREE.Group();group.position.copy(center);group.quaternion.copy(camera.quaternion);
          const ring=new THREE.Mesh(new THREE.RingGeometry(.94+i*.22,.97+i*.22,64),new THREE.MeshBasicMaterial({color:'#ded1ad',transparent:true,opacity:.45,depthWrite:false,depthTest:false,side:THREE.DoubleSide}));ring.renderOrder=2500100;group.add(ring);scene.add(group);effects.push({group,time:.55,total:.55,roar:true});
        }
      }
      if(s.kind!=='barrage'&&s.kind!=='bomb'&&p>=action.impact&&!s.hit){s.hit=true;s.impact();}
      if(p>=1){s.rig.actionActive=false;s.rig.clearActionFrame?.();s.rig.parts.rage.visible=false;s.rig.art.position.copy(origin);s.rig.art.rotation.z=0;if(s.rig.parts.body)s.rig.parts.body.rotation.z=0;if(s.projectile)dispose(s.projectile.group);if(s.shots)for(const shot of s.shots)dispose(shot.group);if(s.source.team==='hero'){setExpression(s.rig,s.kind==='barrage'||s.kind==='bomb'||s.kind==='urine'?'relief':'neutral');s.rig.emotionLeft=s.rig.expression==='relief'?(s.rig.reliefDuration??1.8):0;}strike=null;if(s.reaction){aiWait=.3;render();if(combat.status!=='playing')finishAction();}else if(!knockbacks.length)finishAction();}
    }else if(pendingMove&&!pendingMove.moving){
      const enemyMove=!rigs.includes(pendingMove),scavenge=scavengePending;
      pendingMove=null;scavengePending=null;
      if(scavenge)beginScavengePickup(scavenge.action,scavenge.rig);
      else if(enemyMove){aiWait=.25;render();}else finishAction();
    }
    if(combat.status==='playing'&&combat.current.team==='enemy'&&!busy()&&!state.paused){
      aiWait-=dt;if(aiWait<=0){
        const movement=!aiMoved?combat.enemyMove():null;aiMoved=true;
        if(movement){
          const rig=rigOf(combat.current),path=movement.path;
          startMove(rig,path);pendingMove=rig;
          $('battle-log').textContent=`${combat.current.name} corre ${path.length} casa(s).`;render();
        }else if((vigilPlan=combat.planVigil())){
          const guard=vigilPlan.source,plan=vigilPlan;
          startStrike(guard,[plan.target],()=>processResult(combat.resolveVigil(plan)),'Orelha em Pé',false,null,'orelha');
          strike.reaction=true;
          $('battle-log').textContent=`${guard.name} estava de orelha em pé!`;
        }else{
          const plan=combat.planEnemyAttack(),source=combat.current;
          if(!plan)nextTurn();
          else if(source.kind==='squirrel')startSquirrelThrow(source,plan.targets[0]);
          else startStrike(source,plan.targets,()=>processResult(combat.enemyAttack()),plan.skill,false,plan.direction??null);
        }
      }
    }
    const scavenger=combat.heroes.find(h=>h.id==='raccoon'),scavengerRig=rigOf(scavenger);
    const throwingCan=strike?.source===scavenger&&strike.kind==='raccoon'&&strike.elapsed/strike.duration>.08;
    forEachView(scavengerRig,view=>{if(view.parts.can)view.parts.can.visible=scavenger.carried?.kind==='can'&&!throwingCan;});
    environment.heldRock.visible=!scavengerRig.pngRig&&scavenger.hp>0&&scavenger.carried?.kind==='rock'&&strike?.source!==scavenger&&interaction?.rig!==scavengerRig;
    if(environment.heldRock.visible){socketPosition(scavengerRig,'armR',181,282,environment.heldRock.position);environment.heldRock.renderOrder=1000000+Math.round((scavengerRig.root.position.z*.88+scavengerRig.root.position.x*.47)*100)*1000+600;}
    environment.heldBottle.visible=scavengerRig.pngRig&&scavenger.hp>0&&scavenger.carried?.kind==='bottle'&&strike?.source!==scavenger&&interaction?.rig!==scavengerRig;
    if(environment.heldBottle.visible){socketPosition(scavengerRig,'armR',181,282,environment.heldBottle.position);environment.heldBottle.renderOrder=1000000+Math.round((scavengerRig.root.position.z*.88+scavengerRig.root.position.x*.47)*100)*1000+601;}
    selection.visible=combat.playerTurn;if(combat.playerTurn){const rig=rigs[combat.current.index];selection.position.x=rig.root.position.x;selection.position.z=rig.root.position.z;}
  }
  function restart(){
    gangueEffects.clear();
    boss.clearActionFrame?.();
    boss.actionActive=false;
    rigs.forEach(rig=>{setExpression(rig);rig.emotionLeft=0;});
    if(strike?.shots)for(const shot of strike.shots)dispose(shot.group);
    if(strike?.projectile)dispose(strike.projectile.group);strike=null;pendingMove=null;scavengePending=null;hitPause=0;knockbacks.length=0;
    if(squirrelThrow)dispose(squirrelThrow.shot.group);squirrelThrow=null;
    for(const fx of effects){if(fx.node)fx.node.remove();if(fx.group)dispose(fx.group);}effects.length=0;
    flashes.forEach(f=>f.entries.forEach(({m,color})=>m.color.copy(color)));flashes.length=0;deaths.length=0;buffAnims.length=0;recentBuffs.clear();recentManaFlash.clear();
    for(const rig of lionCubs){enemyRigById.delete(rig.id);allRigs.splice(allRigs.indexOf(rig),1);rig.dispose();}lionCubs.length=0;
    combat.reset();victoryGranted=false;unlockedThisVictory=null;levelUpThisVictory=null;clearVictoryCelebration();interaction=null;selectedProp=null;hoverCell=null;selectedSkillId=null;environment.sync(combat.props);
    allRigs.forEach(rig=>{rig.root.visible=true;rig.recoil=null;rig.death=null;rig.bleedTick=null;forEachView(rig,view=>{resetPose(view);view.parts.rage.visible=false;for(const id of ['horn','eye','tail'])if(view.parts['mut_'+id])view.parts['mut_'+id].visible=false;if(view.parts.tail)view.parts.tail.visible=true;});if(rig.kind==='mosquito')rig.art.children[0].material.opacity=1;if(rig.floor)rig.floor.visible=true;if(rig.shadow){rig.shadow.visible=true;rig.shadow.material.opacity=.2;}});
    rigs.forEach((rig,index)=>{const actor=combat.heroes[index];rig.cell={...actor.cell};rig.root.position.set(actor.cell.x,.08,actor.cell.z);rig.moving=null;rig.reaction=0;setRigOrder(rig);for(const id of ['horn','eye','tail'])rig.parts['mut_'+id].visible=false;if(rig.parts.tail)rig.parts.tail.visible=true;});
    for(const enemy of combat.enemies){const rig=rigOf(enemy);rig.moving=null;if(rig.pngRig){rig.cell={...enemy.cell};rig.cells=[rig.cell];rig.root.position.set(enemy.cell.x,.08,enemy.cell.z);rig.clearActionFrame();}}
    allRigs.forEach(rig=>{rig.actionActive=false;});
    showEncounter();initialFacing();beginTurn();$('battle-log').textContent='Um novo combate começou.';
  }
  async function goToEncounter(target){
    const spec=typeof target==='object'&&target?target:null,index=spec?spec.arena:target;
    if(busy()||index<0||index>2)return false;
    if(index===2||spec?.enemies.some(id=>gangue.some(rig=>rig.definition.id===id))){
      try{await prepareGangueFrames();}
      catch(error){console.error(error);showToast('Não foi possível carregar os ratos. Tente novamente.');return false;}
    }
    encounterIndex=index;encounterSpec=spec;setAlley(encounterIndex===2);placeEncounterEnemies();combat=createCombat();boss=rigOf(combat.boss);restart();return true;
  }
  async function nextEncounter(){
    if(combat.status!=='victory'||busy()||encounterIndex>=2)return false;
    if(encounterIndex===1){
      $('next-encounter').disabled=true;$('next-encounter').textContent='Carregando gangue…';
      try{await prepareGangueFrames();}
      catch(error){console.error(error);$('next-encounter').disabled=false;showToast('Não foi possível carregar os ratos. Tente novamente.');return false;}
    }
    encounterIndex++;encounterSpec=null;setAlley(encounterIndex===2);placeEncounterEnemies();combat=createCombat();boss=rigOf(combat.boss);restart();return true;
  }
  function newRun(){
    run=createRunState();
    encounterIndex=0;encounterSpec=null;setAlley(false);placeEncounterEnemies();combat=createCombat();boss=rigOf(combat.boss);restart();
    const firstSkill=SKILL_BY_ID[run.heroes.rat.skills[0]];
    $('battle-log').textContent=`Nova run! Fusível começou com: ${firstSkill.name}.`;
  }
  $('next-encounter').addEventListener('click',nextEncounter);
  $('new-run').addEventListener('click',newRun);
  $('roster').addEventListener('click',event=>{const button=event.target.closest('[data-unit]');if(!button)return;const actor=actorById(button.dataset.unit);if(actor.team==='enemy')inspectBoss(actor.id);else select(actor.index);});
  $('interact').addEventListener('click',()=>chooseAction('interact'));
  $('move').addEventListener('click',()=>chooseAction('move'));
  $('attack').addEventListener('click',()=>chooseAction('attack'));
  SPECIAL_BUTTON_IDS.forEach(id=>$(id).addEventListener('click',()=>chooseAction('special',$(id).dataset.skillId||null)));
  $('end-turn').addEventListener('click',()=>{if(ready()&&combat.playerTurn)nextTurn();});
  $('restart').addEventListener('click',restart);
  document.addEventListener('keydown',e=>{
    if(e.target.matches('input,select,textarea')||e.target.isContentEditable||e.repeat)return;
    const key=e.key.toLowerCase();
    if(key==='v'||key==='a'||key==='b'){e.preventDefault();chooseAction({v:'move',a:'attack',b:'interact'}[key]);return;}
    const skillIndex=SKILL_KEYS.indexOf(key);
    if(skillIndex>=0){
      e.preventDefault();
      const skill=combat.heroSkills()[skillIndex];
      if(skill)chooseAction('special',skill.id);
      return;
    }
    if(key==='escape'){actionMode=null;selectedSkillId=null;hoverCell=null;selectedProp=null;render();}
    if(key==='e'){e.preventDefault();if(ready()&&combat.playerTurn)nextTurn();}
  });
  const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();
  function pick(event){const rect=viewport.getBoundingClientRect();pointer.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);raycaster.setFromCamera(pointer,camera);return raycaster.intersectObjects([...tiles,...[...environment.views.values()].filter(v=>v.root.visible).map(v=>v.hit),...rigs.filter((r,i)=>combat.heroes[i].hp>0).map(r=>r.root.children.find(c=>c.userData.creature!==undefined)),...combat.enemies.filter(enemy=>enemy.hp>0).map(enemy=>rigOf(enemy).hit)],false);}
  const canvas=viewport.querySelector('canvas');
  const enemyAtCell=cell=>cell?combat.enemies.find(enemy=>enemy.hp>0&&combat.cellsOf(enemy).some(c=>cellKey(c)===cellKey(cell))):null;
  const heroAtCell=cell=>cell?combat.heroes.find(hero=>hero.hp>0&&cellKey(hero.cell)===cellKey(cell)):null;
  canvas.addEventListener('pointermove',event=>{
    const hits=pick(event),actor=hits.find(h=>h.object.userData.boss||h.object.userData.enemy||h.object.userData.creature!==undefined),tile=hits.find(h=>h.object.userData.tile);
    if(actionMode==='move'){
      const result=tile&&combat.playerTurn&&!busy()&&!state.paused?combat.canMove(tile.object.userData):null;
      canvas.style.cursor=result?.ok&&result.path.length?'crosshair':'default';
      if(tile&&combat.playerTurn&&!busy()&&!state.paused){
        const occupiedEnemy=enemyAtCell(tile.object.userData);
        $('combat-hint').textContent=result?.ok&&result.path.length?`Mover ${result.path.length} casa(s) · usa 1 movimento`:occupiedEnemy?'Um inimigo ocupa essa casa.':result?.reason||'Escolha outra casa.';
      }
      return;
    }
    const activeSkill=actionMode==='special'?SKILL_BY_ID[selectedSkillId]??null:null;
    if(activeSkill?.target==='area'||activeSkill?.target==='cell'){
      const nextHover=tile?.object.userData??null;
      if((hoverCell?cellKey(hoverCell):'')!==(nextHover?cellKey(nextHover):'')){hoverCell=nextHover;render();}
      canvas.style.cursor=nextHover&&combat.canUseSkill(activeSkill.id,nextHover).ok?'crosshair':'default';
      return;
    }
    if(activeSkill?.target==='ally'){
      const allyTarget=(actor?.object.userData.creature!==undefined?combat.heroes[actor.object.userData.creature]:null)??heroAtCell(tile?.object.userData);
      canvas.style.cursor=allyTarget&&combat.canUseSkill(activeSkill.id,allyTarget).ok?'pointer':'default';
      return;
    }
    const enemyHit=hits.find(h=>h.object.userData.boss||h.object.userData.enemy);
    canvas.style.cursor=(actionMode==='attack'||actionMode==='special')?(enemyHit||enemyAtCell(tile?.object.userData)?'pointer':tile?'crosshair':'default'):actor?'pointer':tile&&actionMode?'crosshair':'default';
  });
  canvas.addEventListener('pointerleave',()=>{if(hoverCell){hoverCell=null;render();}else render();});
  canvas.addEventListener('click',event=>{
    const hits=pick(event),actor=hits.find(h=>h.object.userData.boss||h.object.userData.enemy||h.object.userData.creature!==undefined),enemyHit=hits.find(h=>h.object.userData.boss||h.object.userData.enemy),tile=hits.find(h=>h.object.userData.tile);
    const tileCell=tile?.object.userData,tileProp=tileCell?combat.props.find(p=>!p.used&&cellKey(p.cell)===cellKey(tileCell))?.id:null;
    const propHit=hits.find(h=>h.object.userData.prop),clickedProp=propHit?.object.userData.prop??((actionMode||!actor)?tileProp:null);
    if(actionMode==='move'){
      if(!tileCell)return;
      if(enemyAtCell(tileCell)){showToast('Um inimigo ocupa essa casa.');return;}
      move(tileCell);return;
    }
    if(actionMode==='attack'&&combat.current.id==='raccoon'&&!combat.current.carried){
      if(clickedProp){scavenge(clickedProp);return;}
      showToast('Escolha um item destacado para recolher.');return;
    }
    if(actionMode==='interact'){
      if(!ready())return;
      const plan=selectedProp?combat.canInteract(selectedProp):null;
      const target=enemyAtCell(tileCell)??(enemyHit?.object.userData.enemy?actorById(enemyHit.object.userData.enemy):enemyHit?.object.userData.boss?combat.enemies.find(e=>e.id==='rosnaldo'):null);
      if(plan?.ok&&plan.prop.kind!=='log'&&!plan.pickup&&target){interact(selectedProp,target);return;}
      if(plan?.ok&&plan.prop.kind==='log'&&tileCell&&plan.path.some(c=>cellKey(c)===cellKey(tileCell))){interact();return;}
      if(clickedProp){if(clickedProp===selectedProp&&(plan?.pickup||plan?.prop.kind==='log'))interact();else selectProp(clickedProp);return;}
      showToast('Escolha um objeto adjacente e confirme o alvo ou a trajetória.');return;
    }
    const activeSkill=actionMode==='special'?SKILL_BY_ID[selectedSkillId]??null:null;
    if(activeSkill?.target==='area'){
      const enemyClicked=enemyAtCell(tileCell)??(enemyHit?.object.userData.enemy?actorById(enemyHit.object.userData.enemy):enemyHit?.object.userData.boss?combat.enemies.find(e=>e.id==='rosnaldo'):null);
      const areaTarget=tileCell??enemyClicked;
      if(areaTarget)useHeroSkill(activeSkill.id,areaTarget);
      else showToast('Clique em uma casa azul para confirmar a explosão.');
      return;
    }
    if(activeSkill?.target==='ally'){
      const allyTarget=(actor?.object.userData.creature!==undefined?combat.heroes[actor.object.userData.creature]:null)??heroAtCell(tileCell);
      if(allyTarget)useHeroSkill(activeSkill.id,allyTarget);
      else showToast(`Clique em um aliado destacado (ou no próprio ${combat.current.name}).`);
      return;
    }
    if(activeSkill?.target==='cell'){
      if(tileCell)useHeroSkill(activeSkill.id,tileCell);
      else showToast('Clique em uma casa vazia destacada.');
      return;
    }
    if(clickedProp&&!actor&&!actionMode){selectProp(clickedProp);return;}
    const enemyTarget=(actionMode==='attack'||actionMode==='special')
      ? (enemyAtCell(tileCell)??(enemyHit?.object.userData.enemy?actorById(enemyHit.object.userData.enemy):enemyHit?.object.userData.boss?combat.enemies.find(enemy=>enemy.id==='rosnaldo'):null))
      : (actor?.object.userData.enemy?actorById(actor.object.userData.enemy):actor?.object.userData.boss?combat.enemies.find(enemy=>enemy.id==='rosnaldo'):!actor&&tileCell?enemyAtCell(tileCell):null);
    if(enemyTarget){if(actionMode==='attack'||actionMode==='special')attack(actionMode==='special',enemyTarget);else inspectBoss(enemyTarget.id);return;}
    if(actor&&actor.object.userData.creature!==undefined){select(actor.object.userData.creature);return;}
    if(tileCell)showToast(actionMode?'Clique em um inimigo para confirmar o alvo.':'Escolha uma ação nos botões abaixo.');
  });
  beginTurn();
  function previewLevelUp(){return levelUpRandomHero(run,combat.heroes.map(hero=>hero.id));}
  return {get combat(){return combat;},get run(){return run;},get encounterIndex(){return encounterIndex;},previewLevelUp,goToEncounter,nextEncounter,newRun,render,tick,select,restart,clearVictoryCelebration,attack,useSkill:useHeroSkill,move,chooseAction,selectProp,interact,scavenge,get actionMode(){return actionMode;},get selectedSkillId(){return selectedSkillId;},get busy(){return busy();},get hitPause(){return hitPause;}};
}




