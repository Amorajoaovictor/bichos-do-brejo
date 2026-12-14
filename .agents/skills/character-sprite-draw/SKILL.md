---
name: character-sprite-draw
description: Desenhar e refatorar sprites e pranchas de personagens 2D do Bichos do Brejo a 12 FPS, fazendo uma iteração por vez no chat principal, com fundo transparente e orientação estrita das 4 vistas.
---

# Desenho e Refatoração de Sprites de Personagens

## Regras de fluxo (obrigatórias)

1. **Uma iteração por vez no chat principal:** trabalhe passo a passo diretamente no chat principal, sem disparar subagentes em paralelo e sem rodar múltiplas tentativas automáticas por conta própria. Faça **1 prancha ou 1 vista por vez**, mostre o resultado ao usuário e aguarde aprovação antes de seguir.
2. **Autoridade visual:** a ilustração aprovada mais recente pelo usuário é a única autoridade de traço, espessura de linha, paleta, proporções e nível de detalhe. Não reaproveite textura, degradê ou acabamento de versões antigas rejeitadas.
3. **Fundo transparente sempre:** ao gerar sprites ou pranchas, peça explicitamente **fundo transparente (PNG RGBA)**. Se a ferramenta disponível só retornar fundo sólido, faça o pós-processamento com remoção de fundo + alpha-matting suave na borda externa (nunca corte binário que deixe serrilhado ou contorno branco) e confira o recorte sobre fundo escuro.

## Padrão técnico dos quadros

- **Taxa de quadros:** **12 FPS** como padrão das animações (ex.: grade `4 × 3` = 12 quadros para 1,0 s em loop).
- **Espaçamento na prancha:** mantenha folga branca generosa entre todas as linhas e colunas para evitar que pés, caudas ou pontas de cabelo encostem na célula vizinha.
- **Formato final:** `512 × 512` PNG transparente, com os pés centralizados horizontalmente (`x = 256`) e apoiados em `groundY = 480`.
- **Recorte sem contaminação:** separe as células por componentes conectados / costuras de menor densidade e descarte fragmentos residuais de células vizinhas.

## Orientação estrita das 4 vistas

- **`down`:** frente ou 3/4 frontal.
- **`right`:** **perfil lateral estrito** voltado para a direita (dois pés, tronco, focinho, mãos e olhar apontando para a direita — nunca recicle 3/4 olhando para baixo).
- **`left`:** **perfil lateral estrito** voltado para a esquerda. Se o modelo ancorar na pose voltada para a direita, use uma guia de ângulo espelhada apenas para a silhueta/direção, mantendo corretas as assimetrias do personagem.
- **`up`:** **costas estritas, sem rosto** visível (sem olhos, focinho, boca ou dentes).

## Ordem recomendada

1. Gerar e aprovar a prancha de prova da vista `down` (12 FPS).
2. Ajustar recorte, escala e transparência nos quadros `512 × 512`.
3. Só depois da aprovação, produzir `right`, `left` e `up` uma vista por vez, conferindo perfil lateral e costas sem rosto.
