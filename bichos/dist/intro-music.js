// Trilha da abertura: piano em Lá menor que evolui com as cenas (só piano e percussão leve;
// as cordas de sintetizador foram tiradas a pedido do usuário).
// Os tempos são do relógio da abertura (segundos), então pausa, velocidade e "Pular" seguem a cena.
//
//   0–15 s  casa + maus-tratos   piano solo triste, lento, cheio de espaço
//  15–22 s  expulsão             tensão crescendo: baixo pulsando, linha subindo
//  22–22.4  virada               silêncio curto antes do "Sobreviveram ao brejo."
//  22.4–31  estrada              raiva e ação: ostinato em oitavas, tema forte, percussão leve,
//                                clímax no último compasso e acorde final quando entra o título
const NAMES = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
export function noteHz(name) {
  const [, letter, octave] = /^([A-G]#?)(-?\d)$/.exec(name);
  return 440 * 2 ** ((NAMES[letter] + (Number(octave) + 1) * 12 - 69) / 12);
}

const CHORDS = {
  Am: ['A2', 'E3', 'A3', 'C4', 'E4'],
  F: ['F2', 'C3', 'F3', 'A3', 'C4'],
  Dm: ['D2', 'A2', 'D3', 'F3', 'A3'],
  E: ['E2', 'B2', 'E3', 'G#3', 'B3'],
  G: ['G2', 'D3', 'G3', 'B3', 'D4'],
};

function buildScore() {
  const ev = [];
  const add = (t, inst, note, d, g) => ev.push({ t: Math.round(t * 1000) / 1000, inst, f: noteHz(note), d, g });

  // ---- A: triste (0–15), uma harmonia a cada 4 s, arpejo lento na mão esquerda ----
  [[0, 'Am'], [4, 'F'], [8, 'Dm'], [12, 'E']].forEach(([start, name], i) => {
    const c = CHORDS[name];
    [0, 1, 2, 3, 2, 1].forEach((k, j) => add(start + j * 0.66, 'piano', c[k], 2.4, (j === 0 ? 0.17 : 0.1) + i * 0.006));
  });
  [[3, 'E5', 1.4], [4.5, 'D5', 0.5], [5, 'C5', 2.5], [8, 'A4', 1], [9, 'B4', 0.4], [10.3, 'C5', 1],
    [11.3, 'D5', 0.7], [12.6, 'B4', 1.2], [13.8, 'G#4', 1.2]]
    .forEach(([t, n, d]) => add(t, 'piano', n, d, 0.11));

  // ---- B: tensão (15–21.5), baixo em colcheias ficando mais forte, cordas, linha subindo ----
  const bChords = [[15, 'F'], [17, 'Dm'], [18.5, 'E'], [20, 'E']];
  bChords.forEach(([start, name], i) => {
    const end = i + 1 < bChords.length ? bChords[i + 1][0] : 21.5;
    const c = CHORDS[name];
    for (let t = start; t < end - 0.01; t += 0.375) {
      const p = (t - 15) / 6.5;
      add(t, 'piano', c[0], 0.5, 0.07 + p * 0.12);
      add(t, 'piano', c[2], 0.5, 0.04 + p * 0.07);
    }
    // acorde do meio da mão esquerda no começo de cada harmonia
    [c[1], c[3]].forEach(n => add(start, 'piano', n, end - start, 0.06 + i * 0.012));
  });
  [[15.5, 'A4', 0.5], [16, 'C5', 0.5], [16.5, 'E5', 1], [17.75, 'F5', 0.4], [18.15, 'E5', 0.35],
    [18.5, 'D5', 0.5], [19, 'B4', 0.9], [20, 'E5', 0.5], [20.5, 'F5', 0.5], [21, 'G#5', 0.5]]
    .forEach(([t, n, d], i) => add(t, 'piano', n, d, 0.1 + i * 0.006));
  // porta batendo (expulsão, 2.6 s da cena): acorde grave sujo + tímpano
  add(17.6, 'piano', 'A1', 1.6, 0.22); add(17.6, 'piano', 'A#1', 1.6, 0.14); add(17.6, 'timp', 'A1', 0.8, 0.35);
  // segura o Mi grave na virada
  add(21.5, 'piano', 'E1', 0.9, 0.16); add(21.5, 'piano', 'E2', 0.9, 0.12);

  // ---- C: raiva e ação (22.4–31), 120 BPM, um acorde a cada 2 s ----
  const cStart = 22.4;
  const cChords = ['Am', 'F', 'G', 'E'];
  cChords.forEach((name, bar) => {
    const s = cStart + bar * 2, c = CHORDS[name], p = bar / 3;
    for (let k = 0; k < 8; k++) add(s + k * 0.25, 'piano', k % 2 ? c[2] : c[0], 0.3, 0.13 + p * 0.06);
    for (let b = 0; b < 4; b++) {
      add(s + b * 0.5, 'kick', 'A1', 0.3, 0.22 + p * 0.1);
      // acorde curto do piano no contratempo
      [c[3], c[4]].forEach(n => add(s + b * 0.5 + 0.25, 'piano', n, 0.15, 0.045 + p * 0.02));
    }
    add(s, 'piano', c[0].replace('2', '1'), 1.6, 0.14 + p * 0.05); // oitava grave no tempo forte
  });
  add(cStart, 'timp', 'A1', 0.9, 0.4);
  // tema forte em oitavas (o mesmo desenho da melodia triste, agora com raiva)
  const theme = [
    ['E5', 0.5], ['E5', 0.25], ['D5', 0.25], ['C5', 0.5], ['B4', 0.25], ['C5', 0.25],
    ['A4', 0.5], ['C5', 0.5], ['F5', 0.75], ['E5', 0.25],
    ['D5', 0.5], ['G5', 0.5], ['F5', 0.25], ['E5', 0.25], ['D5', 0.5],
    ['B4', 0.5], ['E5', 0.5], ['G#5', 0.5], ['B5', 0.5],
  ];
  let t = cStart;
  theme.forEach(([n, d], i) => {
    const g = 0.13 + (i / theme.length) * 0.05;
    add(t, 'piano', n, d * 1.2, g);
    const [, l, o] = /^([A-G]#?)(\d)$/.exec(n);
    add(t, 'piano', `${l}${Number(o) - 1}`, d * 1.2, g * 0.7);
    t += d;
  });
  // rufar crescente no último compasso, até o clímax
  for (let k = 0; k < 16; k++) add(cStart + 6 + k * 0.125, 'timp', k % 2 ? 'E2' : 'A1', 0.25, 0.08 + k * 0.016);

  // ---- acorde final, no instante em que o título aparece ----
  const end = cStart + 8.4;
  ['A1', 'A2', 'E3', 'A3', 'C4', 'E4', 'A4', 'A5'].forEach(n => add(end, 'piano', n, 4, 0.16));
  add(end, 'timp', 'A1', 1.4, 0.5); add(end, 'kick', 'A1', 0.5, 0.4);

  return ev.sort((a, b) => a.t - b.t);
}

export const INTRO_SCORE = buildScore();
export const INTRO_MUSIC_SECTIONS = { triste: 0, tensao: 15, virada: 21.5, acao: 22.4, final: 30.8 };

// Notas cujo instante caiu entre `from` (exclusivo) e `to` (inclusivo).
// Pulos grandes (Pular, fim) não despejam a partitura de uma vez.
export function scoreBetween(from, to) {
  if (!(to > from) || to - from > 0.25) return [];
  return INTRO_SCORE.filter(e => e.t > from && e.t <= to);
}
