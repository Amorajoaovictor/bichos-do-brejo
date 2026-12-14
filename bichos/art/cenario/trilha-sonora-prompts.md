# Bichos do Brejo — Direção Musical e Prompts de Trilha Sonora

Direção musical focada **nos dois cenários já existentes no jogo** (**Floresta / Brejo** e **O Beco**).  
**Regra de direção:** **cada bioma possui seu próprio estilo musical** — o jogo não fica preso a um gênero único, usando a música para contrastar a identidade de cada região.

---

## 1. Floresta / Brejo (`clareira` + `brejo`) — Jungle / Selva Percussiva

Cobre a travessia pela **Clareira das Listras** e pelo **Brejo Fundo** (esquilos histéricos, pernilongos e o domínio de Rosnaldo).

### Direção Musical
- **Estilo:** **Jungle / Selva** com foco forte em **tambores e percussão orgânica**, inspirada diretamente na trilha clássica de **Donkey Kong Country** (equilibrando a energia tribal rítmica de *Jungle Hijinxs* com a atmosfera misteriosa e nebulosa de *Forest Interlude*).
- **Instrumentação:**
  - **Percussão protagonista:** congas, bongôs, tambores de tronco (*log drums*), chocalhos de semente e caixas abafadas marcando um groove sincopado constante.
  - **Melodia e atmosfera:** marimba e kalimba amadeiradas, flautas de madeira/pan e *pads* atmosféricos quentes e úmidos ao fundo (evocando neblina entre as árvores e água parada).
  - **Variação de clima:** na **Clareira**, o groove de congas/marimba é mais vivo e saltitante; no **Brejo Fundo**, os tambores ficam mais graves, espaçados e reverberados, com *pads* mais densos.
- **Andamento / Tonalidade:** ~106–114 BPM (Clareira) / ~90–96 BPM (Brejo), compasso 4/4 sincopado, pentatônica menor / modo Dórico.
- **Formato:** instrumental em loop contínuo.

### Prompt pronto (Suno / Udio / Stable Audio)
> Atmospheric jungle percussion soundtrack loop inspired by Donkey Kong Country (Jungle Hijinxs meets Forest Interlude), 108 BPM, driving organic tribal drums, layered congas, bongos, hollow log drums and seed shakers, warm wooden marimba and kalimba melodies, airy wooden flute phrases, lush misty ambient synth pads in the background, humid tropical swamp forest atmosphere, rhythmic yet mysterious, seamless loop, instrumental, no vocals.

---

## 2. O Beco — Beco do Barril Furado (`beco`) — Jazz / Blues Noir

Cenário urbano noturno e chuvoso, território da **Gangue do Barril Furado** (Pavio, Brutus e Gole Seco).

### Direção Musical (obrigatório)
- **Estética e gênero:** **noir**, **jazz / blues lento, triste e melancólico**, com clima de beco molhado de madrugada, lâmpada piscando e fumaça de bar vazio.
- **Vocais principais (dueto):** **dueto vocal (homem e mulher)** cantando em clima triste, cansado e intimista (voz masculina grave/rouca + voz feminina aveludada e melancólica, alternando versos e se encontrando no refrão).
- **Coral de fundo em chamada-e-resposta (*call & response*):**
  - O coral **não canta a música inteira** — ele fica em silêncio nos versos e **entra apenas no refrão**.
  - Entra **mais baixo e contido no fundo** (mixagem recuada, quase como ecos na neblina do beco), **repetindo ou completando a frase principal do refrão** logo após o dueto (no mesmo espírito estrutural da resposta de *"Shake it up, baby"* em *Twist and Shout*, porém adaptado ao **blues noir triste e arrastado**).
- **Instrumentação:** contrabaixo acústico em *walking bass* lento, piano de bar sombrio com acordes menores e diminutos, trompete com surdina *Harmon* chorosa, guitarra blues limpa com *reverb* escuro e bateria com vassourinha na caixa + prato *ride* suave.
- **Andamento / Tonalidade:** ~72–78 BPM, compasso 12/8 ou 4/4 em *slow blues swing*, Lá menor / Fá# menor blues.

### Prompt pronto (Suno / Udio)
> Slow melancholic noir blues jazz ballad, 74 BPM, rainy midnight back-alley atmosphere, moody 1930s dark jazz club feel. Sad male and female vocal duet trading weary, heartbroken verses with smoky intimacy. Minimalist arrangement with slow upright walking bass, gloomy bar piano, weeping Harmon-muted trumpet, dark clean blues guitar, and soft brushed snare. In the chorus ONLY, a quiet, restrained background choir enters low in the mix in a call-and-response pattern, echoing and completing the duet's main chorus line in mournful harmony (like a sad noir blues version of the call-and-response in Twist and Shout). Dusty vintage vinyl texture, deeply melancholic.

### Guia de estrutura para letra/tags (se usar modo *Custom* no gerador)
```text
[Verse 1 - Male vocal, low and weary, sparse piano & upright bass]
...
[Verse 2 - Female vocal, soft and sorrowful, muted trumpet responds]
...
[Chorus - Male & Female Duet, mournful]
(Lead duet line)
[Background Choir - soft, low in the mix, call and response] (echoes/completes the duet line)
(Lead duet line)
[Background Choir - soft, low in the mix, call and response] (echoes/completes the duet line)
[Instrumental Break - weeping Harmon-muted trumpet solo]
```

---

# Versão 2 (dez/2026): nova direção pedida pelo usuário

As faixas v1 (floresta com marimbas e o beat procedural do mapa) foram reprovadas. Nova direção:
**vocal**, **floresta com macacos**, **cidade mais urbana**, e uma **abertura triste no piano que vira ação**.
Salvar os arquivos em `bichos/art/cenario/audio/` (o jogo procura `.mp3`, `.ogg`, `.wav` ou `.m4a`).
Guardar as faixas antigas com sufixo `-v1` em vez de apagar.

## A. Abertura (`abertura.mp3`): piano triste → ação

A abertura dura ~31 s até o título. As cenas casa, maus-tratos e expulsão vão até **~22 s**.
Em **~23 s** aparece "Sobreviveram ao brejo.", e é ali que a música muda.

- 0–22 s: piano solo, lento, triste, poucas notas, muito espaço (Lá menor, ~66 BPM).
- 22–23 s: uma pausa curta ou um acorde grave segurado (a virada).
- 23 s até o fim: o mesmo tema fica mais rápido e tenso: piano em oitavas marcando, cordas discretas
  (violoncelo/viola em staccato), órgão bem baixo de fundo, percussão leve (tímpano ou bumbo abafado).
  O piano continua sendo o destaque.

**Prompt (Suno/Udio, modo instrumental):**
> Cinematic piano score for a game intro, 40 seconds. Starts as a sad, slow, sparse solo piano lament in A minor, 66 BPM, gentle and lonely, lots of space between notes. At 22 seconds a held low chord, then the same theme turns into tense suspense and determined action: driving octave piano ostinato at 120 BPM, discreet staccato cellos and violas underneath, a soft church organ pad low in the mix, light timpani and muffled kick. Piano always leads. Instrumental, no vocals, ends on a strong resolved chord.

Estrutura para o modo Custom:
```text
[Intro - solo piano, sad, slow, sparse]
[Verse - solo piano, melancholic theme]
[Break - held low piano chord, silence]
[Build - piano octave ostinato, staccato strings, soft organ, light timpani]
[Outro - strong final chord]
```

## B. Mapa (`mapa.mp3`): tema da abertura em loop

Mesmo tema da abertura, para o jogador reconhecer. Mais calmo que a parte de ação,
menos triste que o começo. Enquanto não existir, o jogo toca um piano procedural em Lá menor.

> Gentle melancholic piano theme in A minor, 70 BPM, solo piano with very soft sustained strings, hopeful undertone, quiet campfire at night, adventure map screen music, seamless loop, instrumental, no vocals.

## C. Floresta / Brejo (`floresta.mp3`): com vocal e macacos

Substitui a v1 de marimbas. Selva com voz, gritos e risadas de macaco fazendo parte do ritmo.

- **Vocal:** coro tribal/cântico com sílabas ("uh-uh-ah", "ô-ê") em chamada e resposta,
  mais uma voz principal. Os macacos respondem ao coro.
- **Macacos:** "ooh-ooh-aah", guinchos curtos e risadas no contratempo, como parte do arranjo
  e não como efeito solto por cima.
- **Base:** tambores graves de tronco, palmas, chocalho, baixo redondo; floresta úmida ao fundo
  (passarinhos, insetos, água).

**Prompt:**
> Playful jungle adventure song, 104 BPM, tribal call-and-response vocal chant with a lead singer and group choir singing syllables like "oh-eh" and "uh-uh-ah", monkey calls, monkey hoots, chimp screeches and laughter used rhythmically as part of the groove answering the choir, deep log drums, hand claps, seed shakers, round warm bass, humid rainforest ambience with birds and insects, mischievous and energetic, video game overworld music, seamless loop.

Letra-base, se quiser palavras e não só sílabas (português, curta, repetível):
```text
[Chant - lead]
Ô-ê, o brejo acordou
[Choir + monkeys answer]
Uh-uh-ah! (uh-uh-ah!)
[Chant - lead]
Ô-ê, quem passa aqui pagou
[Choir + monkeys answer]
Uh-uh-ah! (uh-uh-ah!)
[Instrumental - drums and monkey calls]
```

## D. Cidade (`beco.mp3` ou `cidade.mp3`): urbano

Quando o grupo chega na cidade. Manter vocal. Se a v1 do beco (blues noir em dueto) ainda servir,
ela fica; se não, usar este prompt urbano:

> Gritty urban street groove, 92 BPM, boom-bap drums with vinyl crackle, dark piano loop that quotes the game's A minor intro theme, upright bass, distant city ambience with rain, car horns and sirens, a smoky male lead vocal and a soft female backing vocal, mischievous street-gang attitude, video game city level music, seamless loop.
