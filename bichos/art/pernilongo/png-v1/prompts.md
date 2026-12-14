# Pernilongo preto

Arte base gerada com a ferramenta integrada de imagem e recortada em quatro vistas. O pedido original foi um pernilongo que começa com 5 HP, cura ao sugar sangue e explode ao passar de 14 HP. O usuário pediu o corpo preto.

Prompt inicial: sprite sheet 2 × 2 de um pernilongo grotesco em desenho cartunesco, combinando com os PNGs de Esquilo Histérico e Zebra; perfis direito e esquerdo, frente e costas sem rosto; asas cinzas translúcidas, abdômen vermelho de sangue, contorno preto irregular; fundo transparente.

Edição: alterar cabeça, tórax, antenas e pernas para preto carvão com reflexos cinza discretos; preservar abdômen vermelho, asas, olhos, composição e transparência.

`prancha-preta.png` é a base aprovada. A ferramenta integrada de imagem gerou cinco pranchas adicionais, usando essa base como referência: `prancha-voo.png` (patas suspensas, asas erguidas), `prancha-picada.png` (investida), `prancha-dano.png` (recuo), `prancha-derrota.png` (corpo caído) e `prancha-estouro.png` (sangue em explosão, corpo ainda inteiro). As quatro primeiras mantêm as quatro vistas na mesma ordem; o estouro é compartilhado pelas direções. A vista de costas não mostra rosto. `.openai/build-mosquito-frames.ps1` recorta as pranchas em 36 PNGs de 512 × 512; só os quadros intermediários de voo e preparação recebem pequenas transformações. O estouro também emite partículas no combate e desaparece após a animação.

Prompts das quatro edições: preservar o pernilongo preto carvão da prancha aprovada, asas cinzas translúcidas, abdômen vermelho, seis patas finas, antenas e contorno irregular; manter 2 × 2 com perfil direito, esquerdo, frente e costas sem rosto, um bicho inteiro por quadrante e fundo transparente. Para voo: levantar patas e asas em batida. Para Picada: estender o corpo e a tromba em direção ao alvo. Para dano: encolher patas, inclinar asas e apertar os olhos. Para derrota: deitar o corpo, fechar os olhos visíveis, baixar antenas e asas; sem ossos ou órgãos expostos.
