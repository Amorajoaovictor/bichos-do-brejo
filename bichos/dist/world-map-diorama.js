// Diorama recortado do mapa-múndi: cada mundo é uma ilha de papel colada sobre a mesa.
// Coordenadas no mesmo espaço do mapa (viewBox 1280×720) usado pelos nós de world-map.js.
// Se /art/cenario/mapa-diorama-v1/<bioma>.png existir, a pintura substitui o desenho vetorial da ilha.

const INK = '#1b1815';
const PAINTED_ROOT = '/art/cenario/mapa-diorama-v1/';
const STYLE_HREF = '/world-map-diorama.css';

export const DIORAMA_ISLANDS = [
  { biome: 'campfire', cx: 140, cy: 430, rx: 76, ry: 66, seed: 330, fill: '#c2a978', side: '#8a6a45' },
  { biome: 'clareira', cx: 312, cy: 382, rx: 110, ry: 165, seed: 37, fill: '#93ab6c', side: '#6f5a3a' },
  { biome: 'brejo', cx: 568, cy: 390, rx: 132, ry: 156, seed: 18, fill: '#5e7257', side: '#4a3a28' },
  { biome: 'beco', cx: 862, cy: 385, rx: 124, ry: 166, seed: 37, fill: '#55617a', side: '#3a3640' },
  { biome: 'casa', cx: 1135, cy: 375, rx: 96, ry: 112, seed: 309, fill: '#c8ae86', side: '#7d6248' },
];

export const DIORAMA_BIOME_ORDER = DIORAMA_ISLANDS.map((island) => island.biome);

function seeded(seed) {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

// Contorno irregular fechado, suavizado por curvas quadráticas entre os pontos médios.
export function blobPath(cx, cy, rx, ry, seed, count = 11) {
  const rand = seeded(seed);
  const pts = [];
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.32;
    const k = 0.92 + rand() * 0.2;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const f = (n) => n.toFixed(1);
  const start = mid(pts[count - 1], pts[0]);
  let d = `M ${f(start[0])} ${f(start[1])}`;
  for (let i = 0; i < count; i += 1) {
    const p = pts[i];
    const m = mid(p, pts[(i + 1) % count]);
    d += ` Q ${f(p[0])} ${f(p[1])} ${f(m[0])} ${f(m[1])}`;
  }
  return `${d} Z`;
}

// ---------- peças recortadas ----------

const img = (href, x, y, w, h, extra = '') =>
  `<image class="wm-dio-prop" href="${href}" x="${x - w / 2}" y="${y - h}" width="${w}" height="${h}" preserveAspectRatio="xMidYMax meet" ${extra}/>`;

function reeds(x, y, s = 1, delay = 0) {
  return `<g transform="translate(${x} ${y}) scale(${s})"><g class="wm-dio-sway" style="animation-delay:${delay}s">
    <path d="M-8 0 Q-12 -26 -16 -44 M0 0 Q1 -30 -2 -54 M8 0 Q12 -22 18 -38 M-3 0 Q-6 -18 -10 -26" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <path d="M-8 0 Q-12 -26 -16 -44 M0 0 Q1 -30 -2 -54 M8 0 Q12 -22 18 -38 M-3 0 Q-6 -18 -10 -26" fill="none" stroke="#7d9a4f" stroke-width="1.4" stroke-linecap="round"/>
    <rect x="-6" y="-66" width="7" height="16" rx="3.5" fill="#7a4e2d" stroke="${INK}" stroke-width="2"/>
    <rect x="-20" y="-54" width="6" height="13" rx="3" fill="#7a4e2d" stroke="${INK}" stroke-width="2" transform="rotate(-14 -17 -48)"/>
  </g></g>`;
}

function grassTuft(x, y, delay = 0) {
  return `<g transform="translate(${x} ${y})"><g class="wm-dio-sway" style="animation-delay:${delay}s">
    <path d="M-7 0 L-9 -12 L-3 -3 L0 -15 L3 -3 L9 -11 L7 0 Z" fill="#6f8f48" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
  </g></g>`;
}

function flower(x, y, color) {
  return `<g transform="translate(${x} ${y})">
    <path d="M0 0 V-10" stroke="${INK}" stroke-width="2"/>
    <circle cx="0" cy="-12" r="4.2" fill="${color}" stroke="${INK}" stroke-width="1.8"/>
    <circle cx="0" cy="-12" r="1.4" fill="#ffe169"/>
  </g>`;
}

function mossTree(x, y, s = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M-10 0 C-8 -30 -22 -50 -12 -78 C-4 -98 20 -96 26 -80 C18 -86 6 -84 2 -70 C-2 -50 8 -26 12 0 Z" fill="#5b4632" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M-12 -78 C-30 -86 -46 -80 -54 -70 M24 -82 C40 -90 52 -84 58 -76" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
    <path d="M-12 -78 C-30 -86 -46 -80 -54 -70 M24 -82 C40 -90 52 -84 58 -76" fill="none" stroke="#5b4632" stroke-width="2.4" stroke-linecap="round"/>
    <g class="wm-dio-sway wm-dio-sway-slow">
      <path d="M-50 -72 q2 16 -2 26 q6 -6 6 -24 M-36 -80 q0 20 -4 30 q8 -8 8 -28 M40 -86 q2 18 -3 30 q8 -10 7 -30 M52 -80 q0 14 -3 22 q6 -6 6 -22" fill="#9cae55" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    </g>
    <path d="M-20 0 C-26 -2 -30 4 -34 6 M14 0 C20 -2 26 4 30 6" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
  </g>`;
}

function campfire(x, y) {
  return `<g transform="translate(${x} ${y})">
    <ellipse cx="0" cy="2" rx="20" ry="6" fill="#4c3b2a" opacity="0.55"/>
    <path d="M-18 2 L16 -6 M-16 -6 L18 2" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
    <path d="M-18 2 L16 -6 M-16 -6 L18 2" stroke="#7a4e2d" stroke-width="4" stroke-linecap="round"/>
    <g class="wm-dio-flicker">
      <path d="M0 -36 C9 -24 12 -14 7 -5 L-7 -5 C-12 -14 -9 -24 0 -36 Z" fill="#ee8d32" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M0 -24 C4 -18 5 -11 2 -6 L-2 -6 C-5 -11 -4 -18 0 -24 Z" fill="#ffe169"/>
    </g>
    <circle class="wm-dio-spark" cx="-3" cy="-36" r="1.8" fill="#ffd447"/>
    <circle class="wm-dio-spark" style="animation-delay:.7s" cx="4" cy="-34" r="1.5" fill="#ffb347"/>
    <circle class="wm-dio-smoke" cx="0" cy="-42" r="7" fill="#d9d2c4" stroke="${INK}" stroke-width="1.5"/>
    <circle class="wm-dio-smoke" style="animation-delay:1.3s" cx="2" cy="-42" r="6" fill="#d9d2c4" stroke="${INK}" stroke-width="1.5"/>
    <circle class="wm-dio-smoke" style="animation-delay:2.6s" cx="-2" cy="-42" r="8" fill="#d9d2c4" stroke="${INK}" stroke-width="1.5"/>
  </g>`;
}

function tent(x, y) {
  return `<g transform="translate(${x} ${y})">
    <path d="M-30 0 L0 -44 L30 0 Z" fill="#b5634a" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M0 -44 L-8 0 L8 0 Z" fill="#3e2c24" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M-16 -20 L-22 -10 M16 -20 L22 -10" stroke="#e8c49a" stroke-width="2"/>
  </g>`;
}

function pond(x, y, rx, ry) {
  return `<g transform="translate(${x} ${y})">
    <ellipse cx="0" cy="0" rx="${rx}" ry="${ry}" fill="#3e5753" stroke="${INK}" stroke-width="3"/>
    <ellipse cx="-4" cy="-2" rx="${rx * 0.75}" ry="${ry * 0.6}" fill="#4f6d66"/>
    <ellipse class="wm-dio-ripple" cx="${rx * 0.2}" cy="0" rx="10" ry="4" fill="none" stroke="#a9c3b3" stroke-width="1.6"/>
    <ellipse class="wm-dio-ripple" style="animation-delay:1.6s" cx="${-rx * 0.35}" cy="${ry * 0.2}" rx="8" ry="3" fill="none" stroke="#a9c3b3" stroke-width="1.6"/>
    <path d="M${rx * 0.45} ${-ry * 0.25} a7 4 0 1 0 0.1 0 l-6 2 Z" fill="#7d9a4f" stroke="${INK}" stroke-width="1.6"/>
    <path d="M${-rx * 0.55} ${-ry * 0.1} a6 3.5 0 1 0 0.1 0 l-5 2 Z" fill="#7d9a4f" stroke="${INK}" stroke-width="1.6"/>
  </g>`;
}

function fireflies(cx, cy, w, h, count, seed) {
  const rand = seeded(seed);
  let out = '';
  for (let i = 0; i < count; i += 1) {
    const x = cx + (rand() - 0.5) * w;
    const y = cy + (rand() - 0.5) * h;
    out += `<circle class="wm-dio-firefly" style="animation-delay:${(rand() * 4).toFixed(2)}s;animation-duration:${(3 + rand() * 3).toFixed(2)}s" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(2 + rand() * 1.4).toFixed(1)}"/>`;
  }
  return `<g class="wm-dio-fireflies">${out}</g>`;
}

function barrel(x, y) {
  return `<g transform="translate(${x} ${y})">
    <path d="M-16 0 Q-20 -22 -16 -44 L16 -44 Q20 -22 16 0 Z" fill="#8a5a36" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M-18 -12 H18 M-18 -32 H18" stroke="#4a4a52" stroke-width="4"/>
    <ellipse cx="0" cy="-44" rx="16" ry="4.5" fill="#6b4529" stroke="${INK}" stroke-width="2.4"/>
    <circle cx="6" cy="-22" r="3" fill="${INK}"/>
    <path class="wm-dio-drip" d="M6 -19 q-2 4 0 6 q2 -2 0 -6 Z" fill="#9fd0a0" stroke="${INK}" stroke-width="1"/>
    <ellipse cx="9" cy="2" rx="10" ry="3" fill="#7fb38a" opacity="0.7"/>
  </g>`;
}

function streetLamp(x, y) {
  return `<g transform="translate(${x} ${y})">
    <circle class="wm-dio-lamp-glow" cx="12" cy="-74" r="26" fill="#ffe08a"/>
    <path d="M0 0 V-78 Q0 -86 10 -86 H14" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
    <path d="M0 0 V-78 Q0 -86 10 -86 H14" fill="none" stroke="#5a5f6b" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M6 -84 L20 -84 L17 -74 L9 -74 Z" fill="#3a3640" stroke="${INK}" stroke-width="2"/>
    <ellipse class="wm-dio-lamp-bulb" cx="13" cy="-72" rx="4" ry="3" fill="#ffe08a" stroke="${INK}" stroke-width="1.2"/>
    <path d="M-6 0 H6" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
  </g>`;
}

function runningRat(y) {
  return `<g transform="translate(0 ${y})"><g class="wm-dio-rat">
    <g class="wm-dio-rat-body">
      <path d="M0 0 C2 -9 14 -12 22 -6 L28 -8 L27 -3 C26 1 16 3 6 2 Z" fill="#3a3640" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M1 -1 C-8 -2 -14 -8 -20 -4" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="20" cy="-9" r="3" fill="#6b6170" stroke="${INK}" stroke-width="1.2"/>
      <circle cx="24" cy="-6" r="1" fill="#ffe08a"/>
    </g>
  </g></g>`;
}

function brickWall(x, y, w, h) {
  return `<g transform="translate(${x} ${y})">
    <rect x="0" y="${-h}" width="${w}" height="${h}" fill="#7d4f45" stroke="${INK}" stroke-width="3"/>
    <rect x="0" y="${-h}" width="${w}" height="${h}" fill="url(#wm-dio-brick)" opacity="0.9"/>
    <path d="M0 ${-h} H${w}" stroke="${INK}" stroke-width="4"/>
  </g>`;
}

function house(x, y) {
  return `<g transform="translate(${x} ${y})">
    <rect x="-36" y="-48" width="72" height="48" fill="#e6d2ad" stroke="${INK}" stroke-width="3"/>
    <path d="M-44 -46 L0 -82 L44 -46 Z" fill="#9c4c47" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <rect x="18" y="-80" width="10" height="20" fill="#7d6248" stroke="${INK}" stroke-width="2.4"/>
    <circle class="wm-dio-smoke wm-dio-smoke-small" cx="23" cy="-84" r="5" fill="#d9d2c4" stroke="${INK}" stroke-width="1.3"/>
    <circle class="wm-dio-smoke wm-dio-smoke-small" style="animation-delay:1.8s" cx="23" cy="-84" r="4" fill="#d9d2c4" stroke="${INK}" stroke-width="1.3"/>
    <rect x="-28" y="-38" width="18" height="16" fill="#3e3a46" stroke="${INK}" stroke-width="2.4"/>
    <rect class="wm-dio-window" x="-28" y="-38" width="18" height="16" fill="#ffd96b"/>
    <path d="M-19 -38 V-22 M-28 -30 H-10" stroke="${INK}" stroke-width="2"/>
    <rect x="6" y="-30" width="16" height="30" fill="#7d6248" stroke="${INK}" stroke-width="2.4"/>
    <circle cx="18" cy="-15" r="1.6" fill="${INK}"/>
  </g>`;
}

function fence(x, y, w) {
  let posts = '';
  for (let px = 0; px <= w; px += 14) {
    posts += `<path d="M${px} 0 V-18 L${px + 4} -23 L${px + 8} -18 V0 Z" fill="#efe6d2" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`;
  }
  return `<g transform="translate(${x} ${y})">
    <path d="M-2 -6 H${w + 10} M-2 -14 H${w + 10}" stroke="${INK}" stroke-width="3"/>
    ${posts}
  </g>`;
}

function doghouseBone(x, y) {
  return `<g transform="translate(${x} ${y}) rotate(-12)">
    <path d="M-10 0 H10" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>
    <path d="M-10 0 H10" stroke="#f4ecdc" stroke-width="3" stroke-linecap="round"/>
    <circle cx="-11" cy="-2" r="3" fill="#f4ecdc" stroke="${INK}" stroke-width="1.5"/><circle cx="-11" cy="2" r="3" fill="#f4ecdc" stroke="${INK}" stroke-width="1.5"/>
    <circle cx="11" cy="-2" r="3" fill="#f4ecdc" stroke="${INK}" stroke-width="1.5"/><circle cx="11" cy="2" r="3" fill="#f4ecdc" stroke="${INK}" stroke-width="1.5"/>
  </g>`;
}

function bush(x, y, s = 1, color = '#6f8f48') {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M-20 0 C-26 -10 -18 -22 -8 -18 C-6 -30 10 -30 12 -18 C22 -22 28 -8 20 0 Z" fill="${color}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="M-8 -10 q4 -4 8 0 M6 -14 q3 -3 6 0" fill="none" stroke="${INK}" stroke-width="1.4" opacity="0.6"/>
  </g>`;
}

function mushroom(x, y, s = 1, cap = '#b5634a') {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M-3 0 V-9 H3 V0 Z" fill="#efe6d2" stroke="${INK}" stroke-width="1.8"/>
    <path d="M-10 -8 C-10 -18 10 -18 10 -8 Z" fill="${cap}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="-4" cy="-12" r="1.6" fill="#f4ecdc"/><circle cx="4" cy="-11" r="1.2" fill="#f4ecdc"/>
  </g>`;
}

function pebbles(x, y) {
  return `<g transform="translate(${x} ${y})">
    <ellipse cx="0" cy="0" rx="7" ry="4.5" fill="#9b968e" stroke="${INK}" stroke-width="1.8"/>
    <ellipse cx="10" cy="2" rx="4.5" ry="3" fill="#b4ada2" stroke="${INK}" stroke-width="1.6"/>
    <ellipse cx="-8" cy="3" rx="3.5" ry="2.4" fill="#857f76" stroke="${INK}" stroke-width="1.4"/>
  </g>`;
}

function puddle(x, y, w = 22) {
  return `<g transform="translate(${x} ${y})">
    <ellipse cx="0" cy="0" rx="${w}" ry="${w * 0.32}" fill="#3e4a63" stroke="${INK}" stroke-width="2"/>
    <path d="M${-w * 0.5} -1 h${w * 0.4}" stroke="#a9b6d4" stroke-width="1.6" stroke-linecap="round"/>
  </g>`;
}

// Rio de papel azul atravessando a mesa por baixo das ilhas, com um barquinho de papel.
function river() {
  const d = 'M -20 600 C 140 560 250 640 420 598 S 700 560 860 606 S 1120 646 1300 590';
  return `<g class="wm-dio-river">
    <path d="${d}" fill="none" stroke="#fffaf0" stroke-width="54" stroke-linecap="round"/>
    <path d="${d}" fill="none" stroke="${INK}" stroke-width="46" stroke-linecap="round"/>
    <path d="${d}" fill="none" stroke="#7fa3b5" stroke-width="40" stroke-linecap="round"/>
    <path class="wm-dio-river-flow" d="${d}" fill="none" stroke="#c9dde3" stroke-width="2.4" stroke-dasharray="14 46" stroke-linecap="round" transform="translate(0 -8)"/>
    <path class="wm-dio-river-flow wm-dio-river-flow-slow" d="${d}" fill="none" stroke="#c9dde3" stroke-width="2" stroke-dasharray="8 70" stroke-linecap="round" transform="translate(0 9)"/>
    <g class="wm-dio-boat-track"><g class="wm-dio-boat">
      <path d="M-16 -2 L16 -2 L10 6 L-10 6 Z" fill="#fffaf0" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M0 -2 L0 -20 L11 -6 Z" fill="#ebe4d5" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    </g></g>
  </g>`;
}

function tableLeaves() {
  const leaves = [[60, 140, 20, '#9cae55'], [520, 120, -30, '#c9a14a'], [1010, 160, 60, '#9cae55'], [1240, 250, -10, '#b5634a'], [700, 650, 40, '#c9a14a'], [40, 300, 80, '#b5634a'], [1220, 560, -40, '#9cae55']];
  return leaves.map(([x, y, r, c], i) => `<g transform="translate(${x} ${y}) rotate(${r})"><g class="wm-dio-leaf" style="animation-delay:${-i * 1.3}s">
    <path d="M0 -12 C9 -6 9 6 0 12 C-9 6 -9 -6 0 -12 Z" fill="${c}" stroke="${INK}" stroke-width="1.8"/>
    <path d="M0 -10 V12" stroke="${INK}" stroke-width="1.2"/>
  </g></g>`).join('');
}

// Decoração de cada ilha. Posições escolhidas longe dos nós (raio ~45px) de world-map.js.
const DECOR = {
  campfire: () => `
    ${tent(110, 402)}
    ${campfire(178, 458)}
    ${grassTuft(92, 470, 0.3)}
    ${grassTuft(196, 400, 1.1)}
    ${pebbles(150, 476)}
    ${bush(84, 432, 0.6)}`,
  clareira: () => `
    ${reeds(232, 300, 0.9, 0)}
    ${reeds(400, 392, 0.8, 0.8)}
    ${reeds(258, 470, 0.75, 1.4)}
    ${img('/art/cenario/interativos-v1/rock.png', 300, 448, 46, 38)}
    ${img('/art/cenario/interativos-v1/log.png', 294, 300, 60, 38)}
    ${flower(320, 372, '#f2a7b5')}
    ${flower(400, 450, '#fff5d6')}
    ${flower(228, 410, '#f2d46b')}
    ${grassTuft(370, 330, 0.5)}
    ${grassTuft(310, 520, 1.7)}
    ${bush(240, 250, 0.8)}
    ${bush(398, 520, 0.7, '#7f9c55')}
    ${pebbles(286, 400)}
    ${mushroom(214, 360, 0.8, '#d98b3a')}
    ${reeds(410, 270, 0.6, 2.1)}`,
  brejo: () => `
    ${pond(545, 452, 46, 20)}
    ${mossTree(660, 360, 0.9)}
    ${reeds(470, 300, 0.8, 0.4)}
    ${reeds(600, 520, 0.7, 1.2)}
    ${grassTuft(520, 340, 0.9)}
    ${mossTree(484, 488, 0.55)}
    ${mushroom(640, 410, 1.1)}
    ${mushroom(654, 418, 0.7)}
    ${mushroom(512, 260, 0.8, '#d9c27a')}
    ${bush(690, 455, 0.7, '#4f6a46')}
    ${reeds(676, 300, 0.6, 2.3)}
    ${fireflies(570, 380, 220, 230, 9, 5)}`,
  beco: () => `
    ${brickWall(780, 286, 74, 40)}
    ${streetLamp(968, 352)}
    ${barrel(862, 412)}
    ${puddle(870, 470, 24)}
    ${puddle(800, 448, 14)}
    ${brickWall(906, 230, 46, 30)}
    ${img('/art/cenario/beco-noir-v7/objetos/caixote.png', 826, 330, 34, 36)}
    ${img('/art/cenario/beco-noir-v7/objetos/saco-de-lixo.png', 960, 432, 30, 35)}
    ${img('/art/cenario/beco-noir-v7/objetos-gerados/lata-de-lixo-fechada.png', 788, 494, 34, 34)}
    <g clip-path="url(#wm-dio-clip-beco)">${runningRat(452)}</g>`,
  casa: () => `
    ${house(1170, 330)}
    ${fence(1060, 462, 140)}
    ${doghouseBone(1090, 318)}
    ${grassTuft(1200, 410, 0.6)}
    ${flower(1072, 420, '#f2a7b5')}
    ${flower(1210, 380, '#fff5d6')}
    ${bush(1062, 310, 0.75)}
    ${bush(1210, 340, 0.55, '#7f9c55')}
    ${pebbles(1130, 432)}`,
};

// Textura de superfície de cada bioma (recortada pela forma da ilha).
const SURFACE = {
  campfire: 'url(#wm-dio-dirt)',
  clareira: 'url(#wm-dio-grass)',
  brejo: 'url(#wm-dio-moss)',
  beco: 'url(#wm-dio-cobble)',
  casa: 'url(#wm-dio-lawn)',
};

function islandMarkup(island) {
  const { biome, cx, cy, rx, ry, seed, fill, side } = island;
  const d = blobPath(cx, cy, rx, ry, seed);
  const pw = rx * 2.3;
  const ph = ry * 2.3;
  return `
  <g class="wm-island is-locked" data-biome="${biome}">
    <g class="wm-island-float">
      <path class="wm-island-shadow" d="${d}" transform="translate(9 16)"/>
      <path d="${d}" transform="translate(0 12)" fill="${side}" stroke="${INK}" stroke-width="3"/>
      <path d="${d}" transform="translate(0 6)" fill="${side}" stroke="${INK}" stroke-width="2" opacity="0.9"/>
      <g class="wm-island-vector">
        <path d="${d}" fill="${fill}" stroke="#fffaf0" stroke-width="11" stroke-linejoin="round"/>
        <path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>
        <path d="${d}" fill="${SURFACE[biome]}" opacity="0.55"/>
        <g class="wm-island-decor">${DECOR[biome]()}</g>
      </g>
      <image class="wm-island-painted" data-src="${PAINTED_ROOT}${biome}.png" x="${cx - pw / 2}" y="${cy - ph / 2}" width="${pw}" height="${ph}" preserveAspectRatio="xMidYMid meet"/>
    </g>
    <clipPath id="wm-dio-clip-${biome}"><path d="${d}"/></clipPath>
  </g>`;
}

const DEFS = `
  <defs>
    <pattern id="wm-dio-table" width="46" height="46" patternUnits="userSpaceOnUse">
      <path d="M0 12 q12 -4 24 0 t22 0 M3 34 q10 3 20 0 t20 1" fill="none" stroke="#a88f68" stroke-width="1.2" opacity="0.55"/>
      <circle cx="31" cy="22" r="1" fill="#8d7553" opacity="0.5"/>
    </pattern>
    <pattern id="wm-dio-grass" width="22" height="18" patternUnits="userSpaceOnUse">
      <path d="M4 14 l2 -6 l2 6 M14 6 l2 -5 l2 5" fill="none" stroke="#5f7f3e" stroke-width="1.4"/>
    </pattern>
    <pattern id="wm-dio-moss" width="20" height="20" patternUnits="userSpaceOnUse">
      <circle cx="5" cy="6" r="2.4" fill="#7d9460"/><circle cx="15" cy="15" r="1.7" fill="#435541"/><circle cx="16" cy="4" r="1.2" fill="#8fa56b"/>
    </pattern>
    <pattern id="wm-dio-cobble" width="24" height="14" patternUnits="userSpaceOnUse">
      <path d="M0 0.5 H24 M0 7.5 H24 M6 0 V7 M18 7 V14" stroke="#3d465b" stroke-width="1.6"/>
    </pattern>
    <pattern id="wm-dio-brick" width="18" height="10" patternUnits="userSpaceOnUse">
      <path d="M0 0.5 H18 M0 5.5 H18 M5 0 V5 M14 5 V10" stroke="#4b2d28" stroke-width="1.3"/>
    </pattern>
    <pattern id="wm-dio-lawn" width="26" height="26" patternUnits="userSpaceOnUse">
      <path d="M0 13 H26 M13 0 V26" stroke="#b39574" stroke-width="1"/>
    </pattern>
    <pattern id="wm-dio-dirt" width="18" height="18" patternUnits="userSpaceOnUse">
      <circle cx="4" cy="5" r="1.4" fill="#8a6a45"/><circle cx="13" cy="12" r="1" fill="#8a6a45"/>
    </pattern>
    <filter id="wm-dio-sticker" x="-20%" y="-20%" width="140%" height="140%">
      <feMorphology in="SourceAlpha" operator="dilate" radius="2.2" result="grow"/>
      <feFlood flood-color="#fffaf0"/>
      <feComposite in2="grow" operator="in" result="outline"/>
      <feOffset in="grow" dx="1.5" dy="3" result="shadowShape"/>
      <feFlood flood-color="#1b1815" flood-opacity="0.35"/>
      <feComposite in2="shadowShape" operator="in" result="shadow"/>
      <feMerge><feMergeNode in="shadow"/><feMergeNode in="outline"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>`;

// Marcação SVG a ser colocada dentro do <svg viewBox="0 0 1280 720"> do mapa.
export function dioramaMarkup() {
  return `
  <g class="wm-diorama">
    ${DEFS}
    <rect class="wm-dio-table" x="0" y="0" width="1280" height="720" fill="#cbb791"/>
    <rect x="0" y="0" width="1280" height="720" fill="url(#wm-dio-table)"/>
    ${tableLeaves()}
    ${river()}
    ${DIORAMA_ISLANDS.map(islandMarkup).join('')}
  </g>`;
}

export function ensureDioramaStyles(doc = document) {
  if (doc.querySelector('link[data-wm-diorama]')) return;
  const link = doc.createElement('link');
  link.rel = 'stylesheet';
  link.href = STYLE_HREF;
  link.dataset.wmDiorama = '1';
  doc.head.appendChild(link);
}

// Liga o diorama já inserido no DOM: tenta as pinturas e controla o estado das ilhas.
export function setupDiorama(root) {
  ensureDioramaStyles(root.ownerDocument);
  const islands = new Map();
  for (const el of root.querySelectorAll('.wm-island')) islands.set(el.dataset.biome, el);

  for (const el of islands.values()) {
    const painted = el.querySelector('.wm-island-painted');
    const src = painted?.dataset.src;
    if (!src) continue;
    const probe = new Image();
    probe.onload = () => {
      painted.setAttribute('href', src);
      el.classList.add('has-painted');
    };
    probe.src = src;
  }

  const opened = new Set();
  let initialized = false;

  // visitedBiomes: biomas onde o grupo já pisou; currentBiome: onde o grupo está.
  function setProgress({ currentBiome, visitedBiomes = [] }) {
    const visited = new Set(visitedBiomes);
    visited.add(currentBiome);
    for (const [biome, el] of islands) {
      const isOpen = visited.has(biome);
      el.classList.toggle('is-locked', !isOpen);
      el.classList.toggle('is-current', biome === currentBiome);
      if (isOpen && !opened.has(biome)) {
        opened.add(biome);
        if (initialized && biome !== 'campfire') {
          el.classList.remove('is-unfolding');
          void el.getBoundingClientRect();
          el.classList.add('is-unfolding');
          el.addEventListener('animationend', () => el.classList.remove('is-unfolding'), { once: true });
        }
      }
    }
    initialized = true;
  }

  // Nova run: a próxima chamada de setProgress volta a ser o estado inicial, sem animação.
  function reset() {
    opened.clear();
    initialized = false;
    for (const el of islands.values()) el.classList.remove('is-unfolding');
  }

  // Só anima com o mapa visível (as animações são CSS; pausá-las evita trabalho escondido).
  const start = () => root.classList.remove('wm-dio-paused');
  const stop = () => root.classList.add('wm-dio-paused');

  return { setProgress, reset, start, stop };
}
