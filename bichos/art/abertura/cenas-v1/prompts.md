# Abertura — cenários ilustrados v1

Fundos das quatro cenas da abertura (`dist/intro.js`). Uma prancha por vez,
aprovada pelo usuário antes da próxima (skill `character-sprite-draw`).

**Os bichos NÃO entram nos cenários.** Farrapo, Fusível e Graxinin são desenhados
por cima pelo jogo, com os PNGs aprovados. O humano também é uma camada separada
(só pernas e botas, nunca rosto). Nos cenários não deve aparecer nenhum animal nem pessoa.

## Padrão técnico

- **Formato:** paisagem 16:9, de preferência 1920 × 1080 (aceita 1672 × 941, como `clareira.png`).
- **Faixa do chão:** os bichos ficam com os pés entre **78 % e 90 % da altura**, ocupando
  da esquerda até cerca de 55 % da largura. Essa faixa precisa ser chão liso e legível,
  sem objetos altos na frente.
- **Topo:** os 20 % de cima ficam mais calmos (céu/parede), porque a legenda aparece ali.
- **Nome do arquivo:** `casa.png`, `quintal.png`, `porta.png`, `estrada.png`, nesta pasta.
  O jogo carrega o arquivo assim que ele existir. Se faltar, usa o cenário provisório em código.

## Estilo comum (colar no início de todo prompt)

> 2D hand-drawn indie game background, same art style as Mewgenics mixed with Cuphead
> backgrounds: thick slightly wobbly black ink outlines, flat desaturated colors with soft
> painterly shading, subtle paper grain, storybook cartoon perspective seen from the side
> (not isometric). Moody and melancholic but still cartoony. Wide 16:9 landscape, no
> characters, no animals, no people, no text, no UI, no frame or border.

---

## Prancha 1 — `casa.png` (cena "A casa")

**Status:** aguardando geração.

**Prompt:**

> [ESTILO COMUM] Night scene of a small suburban family house seen from its back yard.
> The house stands on the right half of the image: one-story, crooked shingled roof, two
> warm yellow lit windows glowing softly, a closed back door, a small chimney. A worn
> wooden picket fence runs horizontally behind the yard, with a few missing and broken
> planks. Big pale full moon in the upper right, dark blue night sky with faint stars and a
> few thin clouds. The yard in the foreground is patchy trampled grass and bare dirt,
> forming a wide flat empty strip along the bottom quarter of the image, especially on the
> left half, where small characters will be placed later. Small sad details at the edges
> only: an empty dented pet bowl near the fence, a short rusty chain hanging from a wooden
> post on the far left, a broken toy. Cold blue night palette (#1d2433 to #3a4150) contrasted
> with the warm window light (#f2cf74). Calm, quiet, a home that does not feel welcoming.

**Para o usuário conferir:**
- Casa do lado direito, chão vazio embaixo à esquerda.
- Sem bichos, gente ou texto.
- Traço e paleta parecidos com `art/cenario/mapa-v1/clareira.png` e `beco-noir-v7/beco.png`.

---

## Próximas pranchas (prompts escritos depois da aprovação da 1)

2. `quintal.png`: área de serviço por dentro, parede de madeira, tigela vazia, corrente. Lado direito livre para as pernas do humano.
3. `porta.png`: fachada com a porta à direita, chuva forte, poça de luz. A luz da porta aberta é um efeito do jogo.
4. `estrada.png`: estrada de terra na chuva rumo à casa pequena no horizonte à direita; juncos do brejo à esquerda.

---

## Personagens salvos no Flow (projeto "Bichos do Brejo - abertura")

Referências enviadas: `art/abertura/flow-referencias/<bicho>-quatro-vistas.png`
(Fusível: `fusivel-quatro-vistas-v2.png`, feita de `art/fusivel/idle-v3`)
(quadro 00 das vistas frente, direita, esquerda e costas, a partir dos PNGs aprovados).
Ao gerar qualquer cena, conferir se o Flow manteve o desenho. Se ele redesenhar um bicho,
a cena é descartada: a identidade aprovada vale mais que a cena.

- **Farrapo**: coelho bege-claro de pelagem malhada e suja, orelhas compridas (uma rasgada
  com a ponta vermelha), olhos enormes e arregalados, dentes da frente grandes, cicatriz em X
  rosa na bochecha, nervoso. Traço de nanquim grosso, cartoon.
- **Fusível**: rato cinza-azulado com moicano espetado, óculos de solda na testa, brinco
  dourado, colete marrom rasgado, luvas amarelas segurando fios desencapados com faíscas,
  cauda rosa com fita, sorriso maroto. Traço de nanquim grosso, cartoon.
- **Graxinin**: guaxinim cinza com máscara escura, um olho grande arregalado e o outro
  semicerrado, dentes da frente, cicatriz em X, alça de bolsa no peito segurando uma lata
  amassada, cauda listrada. Traço de nanquim grosso, cartoon.

---

# Quadros parados com os bichos (decisão do usuário em 06/12/2026)

O usuário escolheu **quadros parados** (não vídeo). Cada quadro tem cenário e bichos
juntos, gerado no Flow com os personagens salvos, e vai para
`art/abertura/quadros-v1/<id-da-cena>.png` (`casa`, `maus-tratos`, `expulsao`, `estrada`).
O jogo anima por cima: câmera passeando (zoom e pan), chuva, tremor, relâmpago, íris e
legendas. Se o quadro de uma cena faltar, essa cena volta aos sprites em tempo real.
Um quadro por vez, aprovado pelo usuário antes do próximo.

Formato: 16:9 (1920×1080). Topo calmo para a legenda. Deixar folga nas bordas, porque a
câmera dá até 14 % de zoom.

## Quadro 1 — `casa.png`

**Status:** aprovado pelo usuário em 06/12/2026 (variação v2) e integrado. Gerado no projeto
Flow "Bichos do Brejo - abertura" (asset `bichos-abertura-scene-03-v2`, Nano Banana 2.1,
0 créditos), baixado ampliado (2752×1536) e reduzido para `quadros-v1/casa.png` (1920×1080).
O original do Flow ficou em `quadros-v1/casa-flow-original.jpeg`. Câmera do jogo:
`INTRO_PANEL_CAMERA.casa = [1.02, 1.1, .28, .3]`, centrada nos bichos (8–47 % da largura)
para não cortar o Farrapo em janelas 4:3 ou quadradas.

O Fusível no Flow usa `flow-referencias/fusivel-quatro-vistas-v2.png` (quadro 00 das quatro
vistas de `art/fusivel/idle-v3`). A folha antiga `fusivel-quatro-vistas.png` é o sprite antigo
e não deve mais ser usada.

Aviso do flow-mcp: o Flow passou a mostrar a proporção como menu ("Aspect ratio: 16:9"), e
`flow_generate` com `aspect_ratio` falha ("Flow has no "16:9" option"). O projeto já está em 16:9;
gerar sem `aspect_ratio` até o flow-mcp ser corrigido.

> [ESTILO COMUM, trocando "no characters, no animals" por "only the three characters
> below"] Night, back yard of a small suburban family house. The house fills the right
> half: one-story, crooked shingled roof, two warm yellow lit windows, closed back door,
> chimney with a thin smoke trail, worn picket fence with broken planks, big pale full moon
> upper right, dark blue starry sky. In the lower left foreground, sitting close together on
> trampled grass and dirt, small and lonely, are Farrapo (the rabbit), Fusível (the rat) and
> Graxinin (the raccoon), exactly as in their character references, looking up at the lit
> windows with sad, hopeful eyes. Next to them an empty dented pet bowl and a short rusty
> chain tied to a post. No humans. Cold blue night palette (#1d2433 to #3a4150) against the
> warm window light (#f2cf74). Quiet, melancholic, storybook cartoon.

**Ao conferir:** os três têm que estar fiéis às folhas de referência (orelha rasgada do
Farrapo, moicano e óculos do Fusível, olho semicerrado e lata do Graxinin). Se algum mudar,
gerar de novo ou descartar.

## Quadro 2 — `maus-tratos.png`

**Status:** integrado em 06/12/2026 (o usuário pediu para gerar todos e deixar Claude escolher).
Escolhida a v1 (`bichos-abertura-scene-04-v1`): na v2 o Fusível perdeu colete e fios. A faixa
escura do teto no alto serve de fundo para a legenda. Original em `quadros-v1/maus-tratos-flow-original.jpeg`.

Legendas da cena: "Tigela vazia. Corrente curta." / "E gritos, todo santo dia." Com o quadro
parado o jogo não desenha a silhueta humana, então as pernas entram no próprio quadro: só
pernas e botas, cortadas no alto do quadro, nunca rosto. Câmera `[1.1, 1.02, .6, .45]`
(começa à direita, abre para a esquerda): bichos à esquerda, botas à direita.

> [mesmo estilo do quadro 1] Inside a cramped, gloomy back-yard utility area at dusk: rough
> grey wooden plank wall behind, a dim bare bulb hanging from a wire, cracked concrete floor
> with puddles and scattered junk. On the left half, huddled together and cowering on the
> floor, are Farrapo, Fusível and Graxinin, scared, ears and tails tucked, looking up and to the
> right. In front of them an empty dented pet bowl and a short rusty chain bolted to the wall.
> On the right side, big in the foreground, the legs of a human from the knees down only, in
> worn dark jeans and heavy muddy work boots, one boot raised mid-stomp toward the floor; the
> legs are cut off by the top edge of the picture, no body above the knees, no face. Cold
> grey-green palette (#2a2f2b to #4a4f45) with a sickly yellow bulb light (#d9c36a).
> Oppressive, sad storybook cartoon, not gory.

## Quadro 3 — `expulsao.png`

**Status:** integrado em 06/12/2026. Escolhida a v2 (`bichos-abertura-scene-05-v2`): na v1 o
Graxinin ficou com os dois olhos caídos. A porta aparece aberta o tempo todo; o jogo põe a chuva,
o tremor e o relâmpago da batida (2,6 s) por cima. Câmera `[1.04, 1.14, .65, .4]` (da porta para
os bichos), sem mudança.

> [mesmo estilo] Stormy night, heavy rain, the front of the same small one-story wooden family
> house with a crooked shingled roof. On the right third, the front door stands wide open and a
> harsh warm yellow light (#f2cf74) spills out across the wet porch steps and the muddy yard; in
> the doorway only the dark silhouette of a human's lower legs and boots, cut off by the door
> frame, no body and no face visible. On the left half, just thrown out into the cold mud and
> puddles, sitting stunned and soaked, are Farrapo, Fusível and Graxinin, fur wet and dripping,
> looking back at the door in shock and sadness. A dented pet bowl lies upside down in the mud
> beside them. The top fifth of the picture is calm dark rainy sky. Cold blue-grey storm palette
> (#1a2030 to #3a4458), rain streaks, reflections in puddles. Heartbreaking but still storybook
> cartoon, not gory.

## Quadro 4 — `estrada.png`

**Status:** integrado em 06/12/2026. Escolhida a v2 (`bichos-abertura-scene-06-v2`): na v1 os
bichos ficaram grandes demais e a câmera os cortava. Câmera mudou para `[1.12, 1.02, .45, .55]`
(bichos entre 23 % e 72 % da largura, casa no horizonte a ~88 %).

> [mesmo estilo] Night with light rain, a long muddy dirt road running left to right across the
> picture, with deep puddles and wheel ruts. On the left edge tall dark swamp reeds, cattails and
> murky marsh water. Far away on the right horizon, small and tiny, the same little one-story
> house with two warm lit windows (#f2cf74) on a low hill, under a stormy sky with a pale moon
> breaking through the clouds. In the left-center foreground, walking side by side along the road
> toward the right, toward the distant house, are Farrapo, Fusível and Graxinin, seen in side
> profile facing right, muddy and scruffy, with determined, vengeful frowns. The top fifth of the
> picture is calm sky. Cold swamp palette (#1d2a2a to #3e4a44) with the warm distant window light.
> Storybook cartoon, a quiet promise of revenge.

---

# Vídeos animados (decisão do usuário em 06/12/2026)

O usuário aprovou o teste em vídeo da cena 1 ("ficou bom, dá pra usar") e pediu todas as cenas
em vídeo. Cada vídeo é gerado no Flow com **Omni 1.2 Flash, 720p**, começando exatamente no
quadro aprovado (`first_frame` = `quadros-v1/<cena>.png`), com a duração da cena. O jogo toca
`art/abertura/videos-v1/<cena>.mp4` sem som, preso ao relógio da abertura (pausa, 0,5×/1×/1,5×,
pular); se o vídeo não carregar, volta ao quadro parado. Lista e foco em `INTRO_VIDEOS`
(`dist/intro-frames.js`).

- `casa.mp4`: 7 s, 21 créditos. Bichos respiram, piscam, erguem a cabeça para as janelas;
  fumaça e grama se mexem; câmera aproxima devagar. Conferido quadro a quadro: sem deformação.
- `maus-tratos.mp4`: 8 s, 24 créditos. A primeira versão ("stomps", bichos "cowering/flinch")
  foi **recusada pelo Flow** por política sobre conteúdo nocivo envolvendo menores (sem cobrança).
  A versão aceita fala em "steps heavily", "the boots never touch the animals" e "worried faces".
  Saiu quase parada, então o jogo aplica o passeio de câmera do quadro (`camera:true`).
- `expulsao.mp4`: 7 s, 21 créditos. Chuva animada, porta se fecha; mesmo cuidado de prompt
  (sem "thrown", "shivering"). Usa também `camera:true`.
- `estrada.mp4`: 9 s, 27 créditos. Os três andam para a direita, câmera acompanha de lado,
  juncos passam em primeiro plano. Conferido quadro a quadro: sem deformação.

Total gasto em vídeo: 93 créditos (a tentativa recusada foi reembolsada pelo Flow).
**Lição para próximos vídeos com os bichos:** evitar palavras de agressão ou medo contra
os bichos (stomp, cowering, flinch, trembling, thrown); descrever o clima e a ação do cenário.
