# Mapa Exploratório — Bichos do Brejo (Design & Prompt)

## Direção Visual (Baseada na Referência de Mewgenics + Cuphead)
- **Estrutura visual observada na referência:**
  - **Fundo de mapa em papel texturizado (plano, 2D):** desenho em nanquim com preenchimento suave e baixo contraste dos elementos do cenário (árvores, poças, raízes, tijolos, cerca), para os nós terem leitura imediata por cima.
  - **Moldura nas bordas (primeiro plano):** elementos mais escuros e contrastados emoldurando a tela (ex.: juncos/cipós no brejo, tijolos no beco, cerca na casa), como as estalactites e cristais da referência.
  - **Nós estilo "adesivo" com contorno branco:** ícones recortáveis (caveira, `?`, `✓`, baú, fogueira, placa de chefe) ligados por pontilhado suave.
- **Estratégia em 2 passos:**
  1. **Gerar a imagem completa primeiro** (no estilo exato da referência, com fundo cartográfico + moldura de borda + elementos).
  2. **Recortar e adaptar depois** — extrair os ícones/adesivos em PNG transparente (com a bordinha branca) e usar o fundo limpo + trilha em SVG no jogo.

## Estrutura da Jornada
- **Ponto Inicial:** Acampamento com fogueira (*Campfire*).
- **4 Mundos / Biomas** (4 a 6 batalhas por bioma = 16 a 24 batalhas por *run*):
  1. **Clareira das Listras** (borda verde-musgo do brejo, água rasa, pedras e troncos)
  2. **Brejo Fundo** (pântano escuro e enevoado, raízes grossas — território de Rosnaldo)
  3. **Beco do Barril Furado** (beco urbano noturno azulado, tijolos, caixotes e barril furado)
  4. **Casa do Dono** (quintal cercado e casa humana estilizada como destino final)

---

## Prompt para o Agente de Imagem (Referência Mewgenics + Cuphead)

> Mapa exploratório 2D de jogo indie estilo Mewgenics (Edmund McMillen) misturado com Cuphead: ilustração plana desenhada à mão em nanquim com traço preto grosso e levemente torto, sobre fundo de papel texturizado em tons suaves e dessaturados (para dar leitura aos ícones). As bordas superior e inferior têm uma moldura em primeiro plano com silhuetas e detalhes mais contrastados (galhos retorcidos, cipós e juncos do brejo de um lado; tijolos, caixotes e cerca de madeira do outro). Ao longo do mapa, uma paisagem contínua em baixo contraste mostra 4 regiões ligadas por pontilhado: começa numa fogueira de acampamento, passa por uma clareira do brejo com água rasa e troncos, segue por um pântano escuro com raízes, entra num beco de tijolos com um barril furado e termina no quintal da casa do dono. Espalhe pelo caminho marcadores cartoon estilo adesivo com contorno branco grosso (caveiras de batalha, papéis com "?", baús de tesouro e uma plaquinha de chefe), sem HUD lateral e sem textos longos.
