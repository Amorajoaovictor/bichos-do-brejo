# Gangue do Barril Furado — estudo de sprites PNG

Abra [index.html](index.html) para revisar personagem, ação, direção, velocidade e quadro.

| Personagem | Origem | Quadros | Ações disponíveis |
| --- | --- | ---: | --- |
| Pavio | Sete pranchas enviadas pelo usuário | 204 | Repouso, caminhada, manuseio, reação, derrota, desarme e rajada |
| Brutus | Prancha base criada a partir da concept + prancha dedicada de tacada em arco | 56 | Repouso, caminhada, tacada (6 quadros), dano e derrota |
| Gole Seco | Prancha criada a partir da concept, mais prancha de arremesso enviada pelo usuário | 56 | Repouso, caminhada, arremesso (6 quadros), dano e derrota |

Cada quadro recortado tem 512 × 512 pixels com transparência. O recorte acompanha as silhuetas que ultrapassam as células da prancha e mantém uma escala fixa por sequência. As pranchas originais permanecem em `pranchas/` dentro da pasta de cada personagem. Os `manifest.json` indicam os caminhos e sequências. `tres-ratos.png` e os GIFs na raiz servem como prévia rápida.

**No jogo:** a gangue é o terceiro encontro, acessível por `/?encontro=gangue`, no beco v7. Pavio usa Rajada (6 de dano, alcance 3); **Brutus** usa **Tacada** em arco (7 de dano nas três casas à frente, empurrando os atingidos até baterem na parede, obstáculo, bicho ou final do piso, com +1 de dano extra ao bater em parede, objeto ou bicho); Gole Seco usa Garrafa de óleo (5 de dano, alcance 3). O arremesso deixa óleo na casa atingida por três rodadas. A IA de Brutus prioriza atingir múltiplos aliados no arco de 3 casas e, contra alvo único, contorna para arremessá-lo na parede/obstáculo ou numa poça de óleo; Pavio prioriza incendiar uma poça ao alcance quando um aliado estiver nela ou ao lado (8 de dano a todos os bichos a uma casa, inclusive à gangue). Vitória exige derrotar os três; reiniciar restaura o encontro.

**Limites da arte:** a rajada enviada do Pavio mostra apenas a vista direita; nas outras direções o jogo usa as poses de arma apontada da vista correspondente e um clarão no cano. O restante da prancha de manuseio é recarga: após cada Rajada ou ignição, Pavio gasta o turno seguinte recarregando, sem dano. Brutus e Gole Seco têm seis poses dedicadas por direção para Tacada e Arremesso. As poças pintadas fora da malha não causam efeitos; as poças inflamáveis são criadas em combate.

Gerador: `bichos/.openai/build-gangue-sprites.mjs`. Verificador: `bichos/.openai/verify-gangue-sprites.mjs`.
