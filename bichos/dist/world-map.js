import { setBiomeAmbience, stopAmbience, setMuted } from '/art/cenario/mapa-audio.js';
import { isSoundEnabled, setSoundEnabled, onSoundChange, playBuffSfx, playLevelUpSfx } from './sfx.js';
import { rabbitFrame, rabbitFrameURL, RABBIT_PNG_TIMING } from './rabbit-png-frames.js';
import { fusivelIdleFrame, fusivelIdleFrameURL, FUSIVEL_IDLE_DURATION } from './fusivel-idle-frames.js';
import { graxininFrame, graxininFrameURL } from './graxinin-png-frames.js';
import { FUSIVEL_ROULETTE_OPTIONS } from './fusivel-levelup.js';
import { SKILL_BY_ID } from './hero-skills.js';
import { generateRunMap } from './run-map.js';
import { createRunState, runPick, pickWeighted, addRunMod, changeRunHp, changeSupplies, heroHp, heroMaxHp, chooseRunSkill } from './run-state.js';

const HERO_BY_PORTRAIT = { farrapo: 'rabbit', fusivel: 'rat', graxinin: 'raccoon' };
const BONUS_TAGS = [
  ['damage', (v) => `+${v} Dano`], ['critChance', (v) => `+${Math.round(v * 100)}% Crít`], ['move', (v) => `+${v} Mov`],
  ['maxMana', (v) => `+${v} Mana`], ['manaRegen', (v) => `+${v} Regen`], ['dodgeChance', (v) => `+${Math.round(v * 100)}% Esq`], ['luck', (v) => `+${v} Sorte`],
];

// Ids do combate → ids dos retratos do mapa.
const PORTRAIT_ID = { rabbit: 'farrapo', rat: 'fusivel', raccoon: 'graxinin' };

const BIOMES = {
  campfire: { name: 'Acampamento do Brejo', sub: 'PONTO INICIAL', targetBattles: 0 },
  clareira: { name: 'Clareira das Listras', sub: 'MUNDO 1', targetBattles: 5 },
  brejo: { name: 'Brejo Fundo', sub: 'MUNDO 2', targetBattles: 5 },
  beco: { name: 'Beco do Barril Furado', sub: 'MUNDO 3', targetBattles: 5 },
  casa: { name: 'Casa do Dono', sub: 'MUNDO 4 · DESTINO FINAL', targetBattles: 5 },
};

const REST_HEAL = 8;
const ALL_MOV_NERF = { text: '-1 Mov', kind: 'nerf', stat: 'move', amount: -1, duration: 'battle' };

const EVENTS = [
  {
    id: 'poca-lama',
    title: 'Poça de Lama Brilhante',
    desc: 'Um brilho esverdeado borbulha na trilha. Os bichinhos encaram a poça desconfiados.',
    character: {
      name: 'Graxinin',
      image: '/art/graxinin/png-v1/quadros/down-00.png',
    },
    choices: [
      {
        label: 'Beber um gole da poça',
        outcomes: [
          {
            weight: 60,
            kind: 'good',
            badge: 'DEU BOM!',
            resultDesc: 'A mistura borbulhante revigora o grupo inteiro!',
            effectText: '+5 HP em todos os aliados',
            run: (run) => changeRunHp(run, 'all', 5),
          },
          {
            weight: 40,
            kind: 'bad',
            badge: 'DEU RUIM!',
            resultDesc: 'A lama pesou no estômago e deixou as patas dormentes.',
            effectText: '-3 HP em todos e -1 Mov no próximo combate',
            run: (run) => {
              changeRunHp(run, 'all', -3);
              addRunMod(run, 'all', ALL_MOV_NERF);
            },
          },
        ],
      },
      {
        label: 'Molhar apenas as patas na lama',
        outcomes: [
          {
            weight: 70,
            kind: 'good',
            badge: 'DEU BOM!',
            resultDesc: 'Uma crosta energética endureceu as garras do bando.',
            effectText: '+1 Dano até o fim da run',
            run: (run) => addRunMod(run, 'all', { text: '+1 Dano', stat: 'damage', amount: 1 }),
          },
          {
            weight: 30,
            kind: 'bad',
            badge: 'DEU RUIM!',
            resultDesc: 'A lama grudou forte demais entre os dedos.',
            effectText: '-1 Mov no próximo combate',
            run: (run) => addRunMod(run, 'all', ALL_MOV_NERF),
          },
        ],
      },
      {
        label: 'Dar a volta com cuidado',
        outcomes: [
          {
            weight: 100,
            kind: 'neutral',
            badge: 'SEM RISCOS',
            resultDesc: 'O grupo contorna a poça em silêncio e segue a trilha.',
            effectText: 'Nenhum efeito aplicado',
            run: () => {},
          },
        ],
      },
    ],
  },
  {
    id: 'barraca-rato',
    title: 'Barraca do Rato Mascarado',
    desc: 'Um vulto oferece uma bugiganga enferrujada em troca de um pouco de fôlego.',
    character: {
      name: 'Rato Mascarado',
      image: '/art/gangue-do-barril-furado/pavio/png-v1/quadros/repouso/down-0.png',
    },
    choices: [
      {
        label: 'Aceitar a bugiganga misteriosa',
        outcomes: [
          {
            weight: 65,
            kind: 'good',
            badge: 'DEU BOM!',
            resultDesc: 'O mecanismo ainda funciona e aponta alvos à distância!',
            effectText: '+1 Suprimento e +1 Alcance até o fim da run',
            run: (run) => {
              changeSupplies(run, 1);
              addRunMod(run, 'all', { text: '+1 Alcance', stat: 'range', amount: 1 });
            },
          },
          {
            weight: 35,
            kind: 'bad',
            badge: 'DEU RUIM!',
            resultDesc: 'A bugiganga soltou uma faísca traiçoeira ao ser aberta.',
            effectText: '-3 HP em cada aliado',
            run: (run) => changeRunHp(run, 'all', -3),
          },
        ],
      },
      {
        label: 'Trocar um pouco de fôlego pelo frasco selado',
        outcomes: [
          {
            weight: 75,
            kind: 'good',
            badge: 'DEU BOM!',
            resultDesc: 'O tônico ferve nas veias e deixa cada golpe mais pesado!',
            effectText: '+2 Dano até o fim da run',
            run: (run) => addRunMod(run, 'all', { text: '+2 Dano', stat: 'damage', amount: 2 }),
          },
          {
            weight: 25,
            kind: 'bad',
            badge: 'DEU RUIM!',
            resultDesc: 'Era óleo velho e rançoso disfarçado de tônico.',
            effectText: '-4 HP em cada aliado',
            run: (run) => changeRunHp(run, 'all', -4),
          },
        ],
      },
      {
        label: 'Recusar e seguir viagem',
        outcomes: [
          {
            weight: 100,
            kind: 'neutral',
            badge: 'SEM RISCOS',
            resultDesc: 'O rato dá de ombros e desaparece na névoa do brejo.',
            effectText: 'Nenhum efeito aplicado',
            run: () => {},
          },
        ],
      },
    ],
  },
  {
    id: 'pombo-mensageiro',
    title: 'Pombo do Correio Perdido',
    desc: 'Um pombo atrapalhado deixou cair uma encomenda amarrada com barbante no meio do brejo.',
    character: {
      name: 'Pombo',
      image: '/art/pombo/png-v1/lufada.png',
      // Prancha de quatro vistas: o card recorta a vista de frente e anima o voo em CSS.
      sheetView: 'down',
      anim: 'flutter',
    },
    choices: [
      {
        label: 'Abrir a encomenda caída',
        outcomes: [
          {
            weight: 60,
            kind: 'good',
            badge: 'DEU BOM!',
            resultDesc: 'Dentro havia ração seca e faixas limpas para todo mundo!',
            effectText: '+2 Suprimentos e +3 HP em todos',
            run: (run) => {
              changeSupplies(run, 2);
              changeRunHp(run, 'all', 3);
            },
          },
          {
            weight: 40,
            kind: 'bad',
            badge: 'DEU RUIM!',
            resultDesc: 'A caixa tinha uma mola presa que estalou na cara do grupo!',
            effectText: '-2 HP em todos os aliados',
            run: (run) => changeRunHp(run, 'all', -2),
          },
        ],
      },
      {
        label: 'Ajudar o pombo a levantar voo',
        outcomes: [
          {
            weight: 100,
            kind: 'good',
            badge: 'BUFF DO BREJO!',
            resultDesc: 'Agradecido, o pombo sobrevoa a trilha e mostra um atalho seguro!',
            effectText: '+1 Mov no próximo combate',
            run: (run) => addRunMod(run, 'all', { text: '+1 Mov', stat: 'move', amount: 1, duration: 'battle' }),
          },
        ],
      },
    ],
  },
  {
    id: 'esquilo-noz',
    title: 'Esquilo Desconfiado',
    desc: 'Um esquilo agitado protege uma noz reluzente no tronco caído e encara o grupo de soslaio.',
    character: {
      name: 'Esquilo Histérico',
      image: '/art/esquilo/idle-v2/quadros/down-0.png',
    },
    choices: [
      {
        label: 'Disputar a noz dourada',
        outcomes: [
          {
            weight: 55,
            kind: 'good',
            badge: 'DEU BOM!',
            resultDesc: 'Vocês repartem a noz dourada e sentem a vitalidade crescer!',
            effectText: '+3 HP Máx e +3 HP em todos',
            run: (run) => addRunMod(run, 'all', { text: 'Noz Dourada', stat: 'maxHp', amount: 3 }),
          },
          {
            weight: 45,
            kind: 'bad',
            badge: 'DEU RUIM!',
            resultDesc: 'O esquilo surta e acerta uma nozada certeira antes de fugir!',
            effectText: '-4 HP em um aliado aleatório',
            run: (run) => changeRunHp(run, runPick(run, Object.keys(run.heroes)), -4),
          },
        ],
      },
      {
        label: 'Trocar uma história pela passagem',
        outcomes: [
          {
            weight: 80,
            kind: 'good',
            badge: 'DEU BOM!',
            resultDesc: 'O esquilo ri da história e joga um pacote de provisões para vocês.',
            effectText: '+1 Suprimento',
            run: (run) => changeSupplies(run, 1),
          },
          {
            weight: 20,
            kind: 'bad',
            badge: 'DEU RUIM!',
            resultDesc: 'Enquanto vocês falavam, o esquilo bateu a carteira do bando!',
            effectText: '-1 Suprimento',
            run: (run) => changeSupplies(run, -1),
          },
        ],
      },
    ],
  },
];

function stickerSvg(type, done) {
  if (done) {
    return `<svg width="50" height="52" viewBox="0 0 50 52">
      <g stroke-linejoin="round" stroke-linecap="round">
        <path d="M10 10 L40 8 L38 42 L11 44 Z" fill="#f7f3e8" stroke="#fff" stroke-width="8"/>
        <path d="M10 10 L40 8 L38 42 L11 44 Z" fill="#f7f3e8" stroke="#1b1815" stroke-width="3.2"/>
        <path d="M16 26 L23 33 L35 18" fill="none" stroke="#1b1815" stroke-width="4"/>
      </g>
    </svg>`;
  }
  if (type === 'campfire' || type === 'rest') {
    return `<svg width="56" height="56" viewBox="0 0 56 56">
      <g stroke-linejoin="round" stroke-linecap="round">
        <path d="M28 8 C36 18 40 24 36 34 L44 39 L41 44 L15 44 L12 39 L20 34 C16 24 20 18 28 8 Z" fill="#fff" stroke="#fff" stroke-width="7"/>
        <path d="M14 40 L42 36 M14 36 L42 40" stroke="#7a4e2d" stroke-width="5"/>
        <path d="M14 40 L42 36 M14 36 L42 40" stroke="#1b1815" stroke-width="2.2"/>
        <path d="M28 10 C35 19 37 28 31 35 L25 35 C19 28 21 19 28 10 Z" fill="#ee8d32" stroke="#1b1815" stroke-width="3"/>
        <path d="M28 19 C31 24 31 30 28 34 C25 30 25 24 28 19 Z" fill="#ffe169"/>
      </g>
    </svg>`;
  }
  if (type === 'event') {
    return `<svg width="48" height="52" viewBox="0 0 48 52">
      <g stroke-linejoin="round" stroke-linecap="round">
        <path d="M10 8 L39 10 L36 42 L9 40 Z" fill="#ebe4d5" stroke="#fff" stroke-width="8"/>
        <path d="M10 8 L39 10 L36 42 L9 40 Z" fill="#ebe4d5" stroke="#1b1815" stroke-width="3.2"/>
        <text x="24" y="33" text-anchor="middle" font-size="25" font-weight="900" fill="#1b1815">?</text>
      </g>
    </svg>`;
  }
  if (type === 'item') {
    return `<svg width="54" height="50" viewBox="0 0 54 50">
      <g stroke-linejoin="round" stroke-linecap="round">
        <path d="M10 18 L22 10 L44 12 L44 38 L10 38 Z" fill="#9c734b" stroke="#fff" stroke-width="8"/>
        <path d="M10 18 L22 10 L44 12 L44 38 L10 38 Z" fill="#9c734b" stroke="#1b1815" stroke-width="3.2"/>
        <path d="M10 22 H44 M24 22 V30 H30 V22" fill="#e2b84a" stroke="#1b1815" stroke-width="2.8"/>
      </g>
    </svg>`;
  }
  const fill = type === 'boss' ? '#9c4c47' : '#9b968e';
  return `<svg width="52" height="52" viewBox="0 0 52 52">
    <g stroke-linejoin="round" stroke-linecap="round">
      <path d="M12 24 C12 12 40 12 40 24 C40 31 35 34 34 40 H18 C17 34 12 31 12 24 Z" fill="${fill}" stroke="#fff" stroke-width="8"/>
      <path d="M12 24 C12 12 40 12 40 24 C40 31 35 34 34 40 H18 C17 34 12 31 12 24 Z" fill="${fill}" stroke="#1b1815" stroke-width="3.2"/>
      <circle cx="20" cy="24" r="3.4" fill="#1b1815"/>
      <circle cx="32" cy="24" r="3.4" fill="#1b1815"/>
      <path d="M22 35 V40 M26 35 V40 M30 35 V40" stroke="#1b1815" stroke-width="2.4"/>
    </g>
  </svg>`;
}

export function setupWorldMap({ container, battle, startOpen = false }) {
  container.innerHTML = `
    <div class="wm-stage">
      <svg class="wm-grain" viewBox="0 0 400 400" preserveAspectRatio="none">
        <filter id="wm-grain-filter">
          <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="400" height="400" filter="url(#wm-grain-filter)" />
      </svg>
      <svg class="wm-map-svg" viewBox="0 0 1280 720" preserveAspectRatio="none">
        <g opacity="0.28" stroke="#3c352d" stroke-width="3" fill="none" stroke-linecap="round">
          <ellipse cx="265" cy="485" rx="75" ry="34" fill="#90a672" />
          <path d="M210 265 Q235 245 260 265 M228 242 L228 266 M246 244 L246 266" />
          <path d="M325 220 c12-22 36-22 44 0 c12 18-8 34-22 30 c-16 4-32-12-22-30z" fill="#8b9972" />
          <path d="M165 555 l48 -14 l8 12 l-48 14z" fill="#9a8366" />
          <path d="M475 245 q18-35 40 0 t35 20" />
          <path d="M445 520 c16-18 65-18 88 4 c10 14-14 28-44 26 c-30 2-56-12-44-30z" fill="#687863" />
          <path d="M565 215 c18-48 36-48 52 0 m-26-34 l-18 34 m18-34 l16 34" />
          <path d="M535 555 q28-14 54 0 q-18 14-54 0z" fill="#5e6c5a" />
          <rect x="740" y="210" width="90" height="42" rx="3" fill="#6f7a8c" />
          <path d="M740 230 h90 M770 210 v20 M805 230 v22" />
          <rect x="860" y="505" width="54" height="44" rx="4" fill="#776d63" />
          <path d="M860 520 l54 20 M860 540 l54-20" />
          <ellipse cx="955" cy="255" rx="22" ry="30" fill="#636d7d" />
          <path d="M934 248 h42 M934 264 h42 M956 266 q18 14 28 30" />
          <path d="M1070 480 h135 M1085 465 v30 M1115 465 v30 M1145 465 v30 M1175 465 v30" />
          <path d="M1110 265 l45-36 l45 36 v48 h-90 z" fill="#b39574" />
          <rect x="1142" y="282" width="24" height="31" fill="#82654c" />
        </g>
        <g id="wm-paths"></g>
      </svg>
      <div class="wm-nodes-layer" id="wm-nodes"></div>
      <div class="wm-party-token" id="wm-token" aria-hidden="true">
        <div class="wm-token-heads">
          <img class="wm-token-head farrapo" src="/art/farrapo/mutacoes-camadas-v1/pecas/base-down-head.png" alt="Farrapo" />
          <img class="wm-token-head fusivel" src="/art/fusivel/idle-v3/quadros/down-00.png" alt="Fusível" />
          <img class="wm-token-head graxinin" src="/art/graxinin/rosto-v2/down.png" alt="Graxinin" />
        </div>
      </div>
      <svg class="wm-frame-svg" viewBox="0 0 1280 720" preserveAspectRatio="none">
        <g stroke="#1b1815" stroke-width="3.5" stroke-linejoin="round">
          <path d="M0 0 H1280 V44 L1210 34 L1150 54 L1085 28 L1015 56 L945 32 L875 48 L800 22 L725 58 L660 28 L595 52 L530 22 L465 56 L395 26 L325 48 L255 24 L185 58 L115 30 L50 52 L0 36 Z" fill="#4f5e4d" opacity="0.92" />
          <path d="M0 720 V665 L65 690 L130 652 L205 688 L275 656 L345 692 L415 660 L495 694 L575 658 L655 690 L735 652 L815 688 L895 658 L975 692 L1055 656 L1135 688 L1215 660 L1280 682 V720 Z" fill="#46514a" opacity="0.95" />
        </g>
      </svg>
      <div class="wm-top-bar">
        <div class="wm-top-left">
          <button class="wm-pill-btn" id="wm-reset-btn">↺ Nova Run</button>
          <button class="wm-pill-btn" id="wm-sound-btn">🔊 Som: ON</button>
          <button class="wm-pill-btn" id="wm-close-btn">✕ Ir ao Combate</button>
        </div>
        <div class="wm-biome-banner">
          <div class="wm-sub" id="wm-biome-sub">PONTO INICIAL</div>
          <div class="wm-title" id="wm-biome-title">Acampamento do Brejo</div>
        </div>
        <div class="wm-top-right">
          <div class="wm-pill-btn" style="cursor:default;">🦴 Suprimentos: <span id="wm-supplies">3</span></div>
        </div>
      </div>
      <div class="wm-party-hud" id="wm-party-hud"></div>
      <div class="wm-bottom-hint">Comece na Fogueira e clique no próximo nó destacado</div>
      <div class="wm-modal-backdrop" id="wm-modal">
        <div class="wm-modal-card">
          <span class="wm-modal-tag" id="wm-modal-tag">EVENTO</span>
          <h2 id="wm-modal-title"></h2>
          <div class="wm-event-media" id="wm-event-media" hidden>
            <div class="wm-event-scene" id="wm-event-scene">
              <img id="wm-event-scene-img" alt="" />
              <div class="wm-event-scene-placeholder" id="wm-event-scene-placeholder">
                <span>Arte do evento</span>
                <small id="wm-event-scene-path"></small>
              </div>
            </div>
            <div class="wm-event-character" id="wm-event-character">
              <div class="wm-event-char-frame" id="wm-event-char-frame">
                <img id="wm-event-char-img" alt="" />
                <div class="wm-event-char-sheet" id="wm-event-char-sheet" role="img" hidden></div>
              </div>
              <span class="wm-event-char-name" id="wm-event-char-name"></span>
            </div>
          </div>
          <p id="wm-modal-desc"></p>
          <div class="wm-event-result" id="wm-event-result" hidden>
            <span class="wm-event-result-badge" id="wm-event-result-badge"></span>
            <p class="wm-event-result-desc" id="wm-event-result-desc"></p>
            <div class="wm-event-result-effect" id="wm-event-result-effect"></div>
          </div>
          <div class="wm-modal-actions" id="wm-modal-actions"></div>
        </div>
      </div>
      <div class="wm-levelup-backdrop" id="wm-levelup" hidden>
        <div class="wm-lvl-confetti" id="wm-lvl-confetti" aria-hidden="true"></div>
        <div class="wm-lvl-card">
          <div class="wm-lvl-banner">
            <span class="wm-lvl-star">★</span>
            <span>LEVEL UP!</span>
            <span class="wm-lvl-star">★</span>
          </div>
          <div class="wm-lvl-hero">
            <div class="wm-lvl-burst" aria-hidden="true"></div>
            <img class="wm-lvl-sprite" id="wm-lvl-sprite" src="/art/fusivel/idle-v3/quadros/down-00.png" alt="Fusível" />
          </div>
          <div class="wm-lvl-subtitle" id="wm-lvl-subtitle">FUSÍVEL · Nv. 1 → Nv. 2</div>
          <div class="wm-lvl-roulette" id="wm-lvl-roulette">
            <div class="wm-reel" data-slot="0"><div class="wm-reel-strip"></div></div>
            <div class="wm-reel" data-slot="1"><div class="wm-reel-strip"></div></div>
            <div class="wm-reel" data-slot="2"><div class="wm-reel-strip"></div></div>
          </div>
          <div class="wm-lvl-summary" id="wm-lvl-summary" hidden></div>
          <div class="wm-lvl-unlock" id="wm-lvl-unlock" hidden></div>
          <div class="wm-lvl-actions">
            <button class="wm-choice-btn wm-lvl-stop-btn" id="wm-lvl-stop-btn">🎰 Parar Roleta!</button>
            <button class="wm-choice-btn wm-continue-btn wm-lvl-done-btn" id="wm-lvl-done-btn" hidden>Continuar viagem ★</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const el = (id) => container.querySelector(`#${id}`);
  let soundEnabled = isSoundEnabled();
  setMuted(!soundEnabled);
  let recentMapBuff = null;
  let mapBuffTimer = null;

  // A run (HP, modificadores, suprimentos, semente) é da batalha; o mapa só guarda o trajeto.
  let fallbackRun = createRunState();
  const getRun = () => battle?.run ?? fallbackRun;

  let state = {};

  function syncAudio(biomeId) {
    if (!soundEnabled) {
      stopAmbience();
      return;
    }
    setBiomeAmbience(biomeId);
  }

  function resetRun() {
    if (!battle?.run) fallbackRun = createRunState();
    // A trilha sai da semente da run: cada run tem outro desenho e outros encontros.
    state = {
      currentId: 0,
      visited: new Set([0]),
      nodes: generateRunMap(getRun().seed),
    };
    render();
    if (!container.hidden) syncAudio('campfire');
  }

  function renderPaths() {
    const layer = el('wm-paths');
    layer.innerHTML = '';
    for (const node of state.nodes) {
      for (const nextId of node.next) {
        const target = state.nodes[nextId];
        const mx = (node.x + target.x) / 2;
        const my = (node.y + target.y) / 2 + (node.id % 2 === 0 ? -18 : 18);
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', `M ${node.x} ${node.y} Q ${mx} ${my} ${target.x} ${target.y}`);
        path.setAttribute('fill', 'none');
        const traversed = state.visited.has(node.id) && state.visited.has(target.id);
        path.setAttribute('stroke', traversed ? '#1b1815' : '#6c6256');
        path.setAttribute('stroke-width', traversed ? '5' : '4');
        path.setAttribute('stroke-dasharray', '7 11');
        path.setAttribute('stroke-linecap', 'round');
        path.setAttribute('opacity', traversed ? '0.85' : '0.55');
        layer.appendChild(path);
      }
    }
  }

  function renderNodes() {
    const layer = el('wm-nodes');
    layer.innerHTML = '';
    const current = state.nodes[state.currentId];
    const reachable = new Set(current.next);

    for (const node of state.nodes) {
      const btn = document.createElement('button');
      const isDone = state.visited.has(node.id) && node.id !== state.currentId;
      const isAvail = reachable.has(node.id);
      const isCurrent = node.id === state.currentId;

      btn.className = 'wm-node-btn';
      if (isAvail) btn.classList.add('available');
      else if (!isCurrent && !isDone) btn.classList.add('locked');

      btn.style.left = `${(node.x / 1280) * 100}%`;
      btn.style.top = `${(node.y / 720) * 100}%`;
      btn.style.setProperty('--tilt', `${node.tilt}deg`);
      btn.innerHTML = stickerSvg(node.type, isDone);

      if (node.type === 'boss' || node.id === 0) {
        const rib = document.createElement('div');
        rib.className = `wm-node-ribbon ${node.type === 'boss' ? 'boss' : ''}`;
        rib.textContent = node.label.toUpperCase();
        btn.appendChild(rib);
      }

      btn.onclick = () => {
        if (!isAvail) return;
        enterNode(node);
      };
      layer.appendChild(btn);
    }

    const token = el('wm-token');
    token.style.left = `${(current.x / 1280) * 100}%`;
    token.style.top = `${(current.y / 720) * 100}%`;
  }

  const idleSprites = {
    farrapo: new Map(),
    fusivel: new Map(),
    graxinin: new Map(),
  };

  function getIdleFrameUrl(id, nowSec) {
    if (id === 'farrapo') {
      const p = ((nowSec / RABBIT_PNG_TIMING.idle) % 1 + 1) % 1;
      return rabbitFrameURL('down', rabbitFrame('idle', p));
    }
    if (id === 'fusivel') {
      const p = ((nowSec / FUSIVEL_IDLE_DURATION) % 1 + 1) % 1;
      return fusivelIdleFrameURL('down', fusivelIdleFrame(p));
    }
    const p = ((nowSec / 1.6) % 1 + 1) % 1;
    return graxininFrameURL('down', graxininFrame('idle', p, 'can'));
  }

  function preloadIdleFrames() {
    const urls = new Set();
    for (const idx of [0, 1, 2, 3]) urls.add(rabbitFrameURL('down', idx));
    for (let idx = 0; idx < 12; idx += 1) urls.add(fusivelIdleFrameURL('down', idx));
    for (const idx of [0, 1]) urls.add(graxininFrameURL('down', idx));
    for (const url of urls) {
      const img = new Image();
      img.src = url;
    }
  }

  let idleRafId = null;

  function tickIdlePortraits(nowMs) {
    if (container.hidden) {
      idleRafId = null;
      return;
    }
    const nowSec = nowMs / 1000;
    for (const id of ['farrapo', 'fusivel', 'graxinin']) {
      const img = container.querySelector(`.wm-ally-portrait[data-ally="${id}"] img`);
      if (!img) continue;
      const nextUrl = getIdleFrameUrl(id, nowSec);
      if (img.dataset.src !== nextUrl) {
        img.dataset.src = nextUrl;
        img.src = nextUrl;
      }
    }
    idleRafId = requestAnimationFrame(tickIdlePortraits);
  }

  function startIdleLoop() {
    if (idleRafId !== null) return;
    preloadIdleFrames();
    idleRafId = requestAnimationFrame(tickIdlePortraits);
  }

  function stopIdleLoop() {
    if (idleRafId !== null) {
      cancelAnimationFrame(idleRafId);
      idleRafId = null;
    }
  }

  function renderHud() {
    const current = state.nodes[state.currentId];
    const biome = BIOMES[current.biome];
    el('wm-biome-sub').textContent = biome.sub;
    el('wm-biome-title').textContent = biome.name;
    const run = getRun();
    el('wm-supplies').textContent = run.supplies;

    const hud = el('wm-party-hud');
    hud.innerHTML = '';
    const nowMs = performance.now();
    if (recentMapBuff && recentMapBuff.until <= nowMs) recentMapBuff = null;
    const nowSec = nowMs / 1000;
    for (const heroId of Object.keys(run.heroes)) {
      const runHero = run.heroes[heroId];
      const ally = { id: PORTRAIT_ID[heroId] ?? heroId, name: runHero.name, hp: heroHp(run, heroId), maxHp: heroMaxHp(run, heroId), mods: runHero.mods };
      const card = document.createElement('div');
      const isBuffed = !!recentMapBuff && recentMapBuff.targetIds.has(ally.id);
      card.className = isBuffed ? 'wm-ally-card wm-buff-pop' : 'wm-ally-card';
      const pct = Math.max(0, Math.round((ally.hp / ally.maxHp) * 100));
      const levelTags = BONUS_TAGS.filter(([stat]) => runHero.bonuses?.[stat] > 0).map(([stat, label]) => ({ text: label(runHero.bonuses[stat]), kind: 'buff' }));
      const allMods = [...ally.mods, ...levelTags];
      const modsHtml = allMods.map((m, idx) => `<span class="wm-mod-tag ${m.kind}${isBuffed && m.kind === 'buff' && idx === ally.mods.length - 1 ? ' wm-buff-new' : ''}">${m.text}</span>`).join('');
      const frameUrl = getIdleFrameUrl(ally.id, nowSec);
      const levelBadge = `<span class="wm-level-badge">Nv.${runHero.level ?? 1}</span>`;
      const skillNames = (runHero.skills ?? []).map((id) => SKILL_BY_ID[id]?.name).filter(Boolean);
      const xpHtml = skillNames.length ? `<div class="wm-ally-skills" title="${skillNames.join(' · ')}">${skillNames.length} skill${skillNames.length > 1 ? 's' : ''}: ${skillNames.join(', ')}</div>` : '';
      const floatHtml = isBuffed ? `<span class="wm-hud-buff-float" aria-hidden="true">★ ${recentMapBuff.label}</span>` : '';
      card.innerHTML = `
        ${floatHtml}
        <div class="wm-ally-row">
          <div class="wm-ally-portrait" data-ally="${ally.id}">
            <img src="${frameUrl}" data-src="${frameUrl}" alt="${ally.name}" />
          </div>
          <div class="wm-ally-info">
            <div class="wm-ally-head"><span>${ally.name} ${levelBadge}</span><span class="wm-ally-badge">${ally.hp}/${ally.maxHp}</span></div>
            <div class="wm-hp-track"><div class="wm-hp-fill" style="width:${pct}%"></div></div>
            ${xpHtml}
            <div class="wm-ally-mods">${modsHtml || '<span class="wm-mod-tag">Sem efeitos</span>'}</div>
          </div>
        </div>
      `;
      hud.appendChild(card);
    }
  }

  function triggerMapBuffVisual(label, targetIds = Object.values(PORTRAIT_ID)) {
    if (mapBuffTimer) clearTimeout(mapBuffTimer);
    recentMapBuff = { label, targetIds: new Set(targetIds), until: performance.now() + 1250 };
    renderHud();
    mapBuffTimer = setTimeout(() => {
      recentMapBuff = null;
      mapBuffTimer = null;
      renderHud();
    }, 1280);
  }

  function openModal(tag, title, desc, choices, eventMeta = null) {
    el('wm-modal-tag').textContent = tag;
    el('wm-modal-title').textContent = title;
    el('wm-modal-desc').textContent = desc;

    const media = el('wm-event-media');
    const resultBox = el('wm-event-result');
    resultBox.hidden = true;
    resultBox.className = 'wm-event-result';

    if (eventMeta) {
      media.hidden = false;
      const sceneWrap = el('wm-event-scene');
      const sceneImg = el('wm-event-scene-img');
      const scenePath = el('wm-event-scene-path');
      const expectedPath = `/art/eventos/${eventMeta.id}.png`;
      sceneWrap.classList.remove('has-image');
      sceneImg.hidden = true;
      scenePath.textContent = `art/eventos/${eventMeta.id}.png`;
      sceneImg.onload = () => {
        sceneImg.hidden = false;
        sceneWrap.classList.add('has-image');
      };
      sceneImg.onerror = () => {
        sceneImg.hidden = true;
        sceneWrap.classList.remove('has-image');
      };
      sceneImg.src = expectedPath;

      const charImg = el('wm-event-char-img');
      const charName = el('wm-event-char-name');
      const charSheet = el('wm-event-char-sheet');
      const charFrame = el('wm-event-char-frame');
      const { image, name, sheetView, anim } = eventMeta.character;
      charImg.hidden = Boolean(sheetView);
      charSheet.hidden = !sheetView;
      if (sheetView) {
        charSheet.style.backgroundImage = `url("${image}")`;
        charSheet.dataset.view = sheetView;
        charSheet.setAttribute('aria-label', name);
        charImg.removeAttribute('src');
      } else {
        charImg.src = image;
        charImg.alt = name;
      }
      charFrame.dataset.anim = anim ?? '';
      charName.textContent = eventMeta.character.name;
    } else {
      media.hidden = true;
    }

    const actions = el('wm-modal-actions');
    actions.innerHTML = '';
    for (const c of choices) {
      const b = document.createElement('button');
      b.className = 'wm-choice-btn';
      b.textContent = c.label;
      b.onclick = () => {
        if (c.outcomes) {
          const outcome = pickWeighted(getRun(), c.outcomes);
          outcome.run(getRun());
          render();
          resultBox.hidden = false;
          resultBox.className = `wm-event-result ${outcome.kind}${outcome.kind === 'good' ? ' wm-result-sparkle' : ''}`;
          el('wm-event-result-badge').textContent = outcome.badge;
          el('wm-event-result-desc').textContent = outcome.resultDesc;
          el('wm-event-result-effect').textContent = outcome.effectText;
          if (outcome.kind === 'good') {
            playBuffSfx('map-buff');
            triggerMapBuffVisual(outcome.effectText);
          }
          actions.innerHTML = '';
          const cont = document.createElement('button');
          cont.className = 'wm-choice-btn wm-continue-btn';
          cont.textContent = 'Continuar viagem';
          cont.onclick = () => {
            el('wm-modal').classList.remove('open');
          };
          actions.appendChild(cont);
          return;
        }
        c.run(getRun());
        el('wm-modal').classList.remove('open');
        render();
      };
      actions.appendChild(b);
    }
    el('wm-modal').classList.add('open');
  }

  async function enterNode(node) {
    state.currentId = node.id;
    state.visited.add(node.id);
    syncAudio(node.biome);
    render();

    if (node.encounter) {
      const ok = await battle.goToEncounter(node.encounter);
      if (ok) close();
      return;
    }

    if (node.type === 'event') {
      const ev = runPick(getRun(), EVENTS);
      openModal('EVENTO ALEATÓRIO', ev.title, ev.desc, ev.choices, ev);
    } else if (node.type === 'item') {
      openModal('ACHADO DO BREJO', 'Caixote Abandonado', 'Espaço reservado para aquisição futura de itens/relíquias.', [
        {
          label: 'Pegar Amuleto de Lata (+2 HP Máx em todos)',
          run: (run) => {
            addRunMod(run, 'all', { text: 'Amuleto', stat: 'maxHp', amount: 2 });
            playBuffSfx('map-buff');
            triggerMapBuffVisual('Amuleto · +2 HP Máx');
          },
        },
      ]);
    } else if (node.type === 'rest') {
      const run = getRun();
      const choices = [];
      if (run.supplies > 0) {
        choices.push({
          label: `Gastar 1 suprimento: +${REST_HEAL} HP em todos`,
          run: (r) => {
            changeSupplies(r, -1);
            changeRunHp(r, 'all', REST_HEAL);
            playBuffSfx('map-buff');
            triggerMapBuffVisual(`Descanso · +${REST_HEAL} HP`);
          },
        });
      }
      choices.push({
        label: 'Cochilar sem comer (+3 HP em todos)',
        run: (r) => {
          changeRunHp(r, 'all', 3);
          triggerMapBuffVisual('Cochilo · +3 HP');
        },
      });
      openModal('DESCANSO', 'Toca Seca', `Um canto abrigado para lamber as feridas. Suprimentos: ${run.supplies}.`, choices);
    } else if (node.final) {
      openModal('DESTINO FINAL', 'Casa do Dono', 'Você chegou ao fim da trilha atual! As batalhas da Casa do Dono entrarão aqui na próxima etapa.', [
        { label: 'Reiniciar jornada na Fogueira', run: () => { battle?.newRun?.(); resetRun(); } },
        { label: 'Continuar no mapa', run: () => {} },
      ]);
    }
  }

  function render() {
    renderPaths();
    renderNodes();
    renderHud();
  }

  let victoryHintTimer = null;
  let rouletteRafId = null;
  let rouletteTimers = [];

  function clearRouletteTimers() {
    if (rouletteRafId !== null) {
      cancelAnimationFrame(rouletteRafId);
      rouletteRafId = null;
    }
    for (const t of rouletteTimers) clearTimeout(t);
    rouletteTimers = [];
  }

  function spawnLevelUpConfetti() {
    const box = el('wm-lvl-confetti');
    if (!box) return;
    box.innerHTML = '';
    const colors = ['#ffd447', '#ff6b57', '#75d66b', '#64c6e4', '#fffaf0', '#f4a236'];
    const shapes = ['★', '✦', '●', '⚡'];
    for (let i = 0; i < 28; i += 1) {
      const piece = document.createElement('span');
      piece.className = 'wm-lvl-confetti-piece';
      piece.textContent = shapes[i % shapes.length];
      piece.style.left = `${4 + (i * 93) % 92}%`;
      piece.style.color = colors[i % colors.length];
      piece.style.animationDelay = `${(i % 7) * 0.12}s`;
      piece.style.animationDuration = `${1.9 + (i % 4) * 0.35}s`;
      box.appendChild(piece);
    }
  }

  function openLevelUpCelebration(levelUp, unlockedThisVictory = null) {
    clearRouletteTimers();
    const backdrop = el('wm-levelup');
    if (!backdrop || !levelUp?.leveledUp) return;

    const ITEM_HEIGHT = 76;
    const CYCLES = 3;
    const pool = FUSIVEL_ROULETTE_OPTIONS;
    const slots = levelUp.rolledSlots.slice(0, 3);
    const reels = Array.from(container.querySelectorAll('#wm-lvl-roulette .wm-reel'));
    const subtitle = el('wm-lvl-subtitle');
    const summary = el('wm-lvl-summary');
    const unlockBox = el('wm-lvl-unlock');
    const stopBtn = el('wm-lvl-stop-btn');
    const doneBtn = el('wm-lvl-done-btn');

    const portraitId = PORTRAIT_ID[levelUp.heroId] ?? 'fusivel';
    subtitle.textContent = `${(levelUp.heroName ?? 'Fusível').toUpperCase()} · Nv. ${levelUp.previousLevel} → Nv. ${levelUp.newLevel}`;
    summary.hidden = true;
    summary.innerHTML = '';
    unlockBox.hidden = true;
    unlockBox.innerHTML = '';
    stopBtn.hidden = false;
    doneBtn.hidden = true;
    spawnLevelUpConfetti();
    backdrop.hidden = false;
    backdrop.classList.add('open');

    const spriteImg = el('wm-lvl-sprite');
    let spriteAnimStart = performance.now();

    const reelStates = reels.map((reelEl, slotIdx) => {
      const target = slots[slotIdx] ?? pool[0];
      const strip = reelEl.querySelector('.wm-reel-strip');
      reelEl.classList.remove('locked');
      const items = [];
      for (let c = 0; c < CYCLES; c += 1) {
        for (const opt of pool) items.push(opt);
      }
      const targetPoolIdx = Math.max(0, pool.findIndex((o) => o.id === target.id));
      for (let i = 0; i <= targetPoolIdx; i += 1) items.push(pool[i]);
      items.push(pool[(targetPoolIdx + 1) % pool.length]);

      strip.innerHTML = items.map((opt) => `
        <div class="wm-reel-item" style="--accent:${opt.color}">
          <span class="wm-reel-icon">${opt.icon}</span>
          <span class="wm-reel-label">${opt.shortLabel}</span>
        </div>
      `).join('');

      const targetIndex = CYCLES * pool.length + targetPoolIdx;
      const targetOffset = targetIndex * ITEM_HEIGHT;
      strip.style.transform = 'translateY(0px)';

      return {
        reelEl,
        strip,
        targetOffset,
        locked: false,
        lockAtMs: 950 + slotIdx * 580,
        lastTickIdx: -1,
      };
    });

    const finishAll = () => {
      for (const rs of reelStates) {
        if (!rs.locked) {
          rs.locked = true;
          rs.strip.style.transform = `translateY(-${rs.targetOffset}px)`;
          rs.reelEl.classList.add('locked');
        }
      }
      if (rouletteRafId !== null) {
        cancelAnimationFrame(rouletteRafId);
        rouletteRafId = null;
      }
      stopBtn.hidden = true;
      doneBtn.hidden = false;
      summary.innerHTML = levelUp.statChanges.map((ch) => `
        <div class="wm-lvl-stat-row" style="--accent:${ch.color}">
          <span class="wm-lvl-stat-name">${ch.icon} ${ch.label}</span>
          <span class="wm-lvl-stat-vals">${ch.before} → <strong>${ch.after}</strong> <em class="wm-lvl-delta">${ch.deltaText}</em></span>
        </div>
      `).join('');
      summary.hidden = false;
      playLevelUpSfx('fanfare');
      renderHud();
      // Escolha de 1 entre as skills sorteadas; o botão de continuar só aparece depois.
      const choices = (levelUp.skillChoices ?? []).map((id) => SKILL_BY_ID[id]).filter(Boolean);
      if (choices.length) {
        doneBtn.hidden = true;
        unlockBox.hidden = false;
        unlockBox.innerHTML = `<div class="wm-lvl-choose">Escolha uma skill nova:</div>`;
        const row = document.createElement('div');
        row.className = 'wm-lvl-skill-row';
        for (const skill of choices) {
          const b = document.createElement('button');
          b.className = 'wm-choice-btn wm-lvl-skill-btn';
          b.innerHTML = `<strong>${skill.name}</strong><span>${skill.stats} · ${skill.manaCost} mana</span><small>${skill.description}</small>`;
          b.onclick = () => {
            chooseRunSkill(getRun(), levelUp.heroId, skill.id);
            unlockBox.innerHTML = `<div class="wm-lvl-choose">⚡ Nova skill: ${skill.name}</div>`;
            doneBtn.hidden = false;
            renderHud();
          };
          row.appendChild(b);
        }
        unlockBox.appendChild(row);
      }
    };

    stopBtn.onclick = () => {
      finishAll();
    };

    doneBtn.onclick = () => {
      clearRouletteTimers();
      backdrop.classList.remove('open');
      backdrop.hidden = true;
    };

    const startTime = performance.now();
    const tickRoulette = (now) => {
      const elapsed = now - startTime;
      if (spriteImg) {
        const spriteSec = (now - spriteAnimStart) / 1000;
        const p = ((spriteSec / (FUSIVEL_IDLE_DURATION * 0.65)) % 1 + 1) % 1;
        spriteImg.src = getIdleFrameUrl(portraitId, now / 1000);
      }

      let allLocked = true;
      for (const rs of reelStates) {
        if (rs.locked) continue;
        allLocked = false;
        const progress = Math.min(1, elapsed / rs.lockAtMs);
        const eased = 1 - Math.pow(1 - progress, 3);
        const currentY = eased * rs.targetOffset;
        rs.strip.style.transform = `translateY(-${currentY}px)`;
        const tickIdx = Math.floor(currentY / ITEM_HEIGHT);
        if (tickIdx !== rs.lastTickIdx && progress < 0.96) {
          rs.lastTickIdx = tickIdx;
          if (rs === reelStates.find((r) => !r.locked)) playLevelUpSfx('tick');
        }
        if (progress >= 1) {
          rs.locked = true;
          rs.strip.style.transform = `translateY(-${rs.targetOffset}px)`;
          rs.reelEl.classList.add('locked');
          playLevelUpSfx('lock');
        }
      }

      if (allLocked) {
        finishAll();
        return;
      }
      rouletteRafId = requestAnimationFrame(tickRoulette);
    };

    rouletteRafId = requestAnimationFrame(tickRoulette);
  }

  function open({ fromVictory = false, levelUp = null, unlockedThisVictory = null } = {}) {
    container.hidden = false;
    const current = state.nodes[state.currentId];
    syncAudio(current.biome);
    render();
    startIdleLoop();
    const stage = container.querySelector('.wm-stage');
    const hint = container.querySelector('.wm-bottom-hint');
    if (victoryHintTimer) {
      clearTimeout(victoryHintTimer);
      victoryHintTimer = null;
    }
    if (stage && hint) {
      stage.classList.remove('wm-from-victory');
      if (fromVictory) {
        void stage.offsetWidth;
        stage.classList.add('wm-from-victory');
        hint.textContent = current.next.length
          ? 'Vitória! Escolha o próximo nó destacado no mapa'
          : 'Vitória! Trilha concluída neste trecho';
        victoryHintTimer = setTimeout(() => {
          stage.classList.remove('wm-from-victory');
          hint.textContent = 'Comece na Fogueira e clique no próximo nó destacado';
          victoryHintTimer = null;
        }, 2800);
        if (levelUp?.leveledUp) {
          const t = setTimeout(() => openLevelUpCelebration(levelUp, unlockedThisVictory), 340);
          rouletteTimers.push(t);
        }
      } else {
        hint.textContent = 'Comece na Fogueira e clique no próximo nó destacado';
      }
    }
  }

  function close() {
    clearRouletteTimers();
    const backdrop = el('wm-levelup');
    if (backdrop) {
      backdrop.classList.remove('open');
      backdrop.hidden = true;
    }
    container.hidden = true;
    stopIdleLoop();
  }

  el('wm-reset-btn').onclick = () => {
    clearRouletteTimers();
    battle.newRun();
    resetRun();
  };

  function syncSoundUi(enabled) {
    soundEnabled = enabled;
    setMuted(!enabled);
    el('wm-sound-btn').textContent = enabled ? '🔊 Som: ON' : '🔇 Som: OFF';
    const current = state.nodes[state.currentId];
    if (current) syncAudio(current.biome);
  }

  onSoundChange(syncSoundUi);
  el('wm-sound-btn').textContent = soundEnabled ? '🔊 Som: ON' : '🔇 Som: OFF';
  el('wm-sound-btn').onclick = () => setSoundEnabled(!isSoundEnabled());

  el('wm-close-btn').onclick = close;

  resetRun();
  if (startOpen) {
    const previewLevelUp = new URLSearchParams(location.search).get('levelup') === '1'
      ? battle.previewLevelUp?.()
      : null;
    open(previewLevelUp ? { fromVictory: true, levelUp: previewLevelUp } : {});
  } else close();

  return { open, close, resetRun };
}
