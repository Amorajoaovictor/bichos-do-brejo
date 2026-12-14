export const SQUIRREL_STATS={kind:'squirrel',name:'Esquilo Histérico',maxHp:12,initiative:9,damage:3,range:3,move:3,skill:'Nozada'};
export const ZEBRA_STATS={kind:'zebra',name:'Zebra',maxHp:18,initiative:8,damage:5,range:1,move:3,skill:'Coice'};
export const MOSQUITO_STATS={kind:'mosquito',name:'Pernilongo',maxHp:25,startHp:5,initiative:11,damage:10,range:1,move:6,skill:'Picada',heal:3};
export const MOSQUITO_SPAWNS=[{col:2,row:5}];
export const ZEBRA_SPAWNS=[{col:3,row:0}];
export const LION_CUB_STATS={kind:'lion-cub',name:'Leãozinho',maxHp:10,initiative:7,damage:3,range:1,move:3,skill:'Mordidinha'};
// Keep paths off the painted crates, metal boxes, barrels and outer pavement.
export const ALLEY_BLOCKED=[
  {col:0,row:5},{col:1,row:6},
  {col:6,row:0},{col:7,row:0},{col:7,row:1},{col:8,row:1},
];
export const GANGUE=[
  {id:'pavio',kind:'pavio',name:'Pavio',maxHp:20,initiative:10,damage:6,range:3,move:2,skill:'Rajada',spawn:{col:2,row:3}},
  {id:'brutus',kind:'brutus',name:'Brutus',maxHp:24,initiative:7,damage:7,wallDamage:1,range:1,move:3,skill:'Tacada',spawn:{col:3,row:2}},
  {id:'gole-seco',kind:'gole-seco',name:'Gole Seco',maxHp:16,initiative:8,damage:5,range:3,move:3,skill:'Garrafa de óleo',spawn:{col:4,row:1}},
];
export const GANGUE_OIL={durationRounds:3,maxPuddles:3,explosionDamage:8,explosionRadius:1};
export const SQUIRREL_SPAWNS=[{col:2,row:1},{col:2,row:3},{col:3,row:0}];
export const ENCOUNTERS=[
  {title:'Clareira das listras',label:'ENCONTRO · 01',enemy:'Esquilos e Zebra'},
  {title:'Brejo fundo',label:'ENCONTRO · 02',enemy:'Rosnaldo'},
  {title:'Beco do Barril Furado',label:'ENCONTRO · 03',enemy:'Gangue do Barril Furado e Pernilongo'},
];
