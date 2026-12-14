# Mapa-múndi em diorama — ilhas pintadas (opcional)

O mapa já funciona com ilhas vetoriais desenhadas em `dist/world-map-diorama.js`.
Se um destes arquivos existir nesta pasta, ele **substitui automaticamente** o desenho vetorial da ilha correspondente
(a base de papelão e a sombra continuam vetoriais, e os nós/trilha ficam por cima):

| Arquivo | Ilha | Nós que ficam em cima (não cobrir com objetos altos) |
| :--- | :--- | :--- |
| `campfire.png` | Acampamento do Brejo | 1 nó no centro |
| `clareira.png` | Clareira das Listras | 3 nós: esquerda-meio, topo-direita, base-direita |
| `brejo.png` | Brejo Fundo | 3 nós: esquerda-meio, topo, base-direita |
| `beco.png` | Beco do Barril Furado | 3 nós: esquerda-meio, topo-direita, base-direita |
| `casa.png` | Casa do Dono | 1 nó no centro-esquerda |

## Regras de formato
- PNG com **fundo transparente**, ilha vista de cima em leve 3/4 (como a arena `mapa-v1/clareira.png`).
- Proporção da ilha: campfire ~1.15:1, clareira ~0.67:1 (alta), brejo ~0.85:1, beco ~0.75:1, casa ~0.86:1.
- Contorno da ilha com **borda branca grossa de adesivo** + traço de nanquim `#1b1815` por dentro (igual aos nós-sticker).
- Centro da ilha relativamente limpo (chão) para os nós lerem bem; detalhes altos nas bordas.
- Sem texto, sem personagens, sem moldura extra.

## Estilo base (colar no começo de cada prompt)
> Recorte de papel para diorama de mapa de jogo indie 2D, desenhado à mão em nanquim com traço preto grosso e levemente torto, pintura chapada com textura de papel envelhecido, paleta terrosa dessaturada, contorno externo branco grosso como adesivo, fundo transparente, vista de cima levemente inclinada, sem texto, sem personagens.

## Prompts por ilha
1. **campfire.png** — ilhota de terra batida com uma barraquinha de lona vermelha remendada, fogueira de gravetos acesa, pedrinhas, tufos de capim nas bordas.
2. **clareira.png** — ilha alta de grama verde-musgo com taboas e juncos nas bordas, um tronco caído, uma pedra com musgo, florzinhas, arbustos redondos; centro de grama baixa e limpa.
3. **brejo.png** — ilha de pântano escuro com uma poça de água parada e vitórias-régias, uma árvore torta com barba-de-velho pendurada na borda direita, cogumelos, juncos, neblina baixa nas bordas.
4. **beco.png** — ilha de calçamento de paralelepípedos azul-noite com muro de tijolos na borda superior, poste de luz amarela, barril de madeira furado vazando líquido verde, caixote, saco de lixo, lata de lixo, poças refletindo a luz.
5. **casa.png** — ilha de quintal bege com casinha de telhado vermelho e janela acesa na borda superior direita, cerquinha branca na borda inferior, osso de cachorro no chão, arbustos e florzinhas.
