---
name: object-art-match
description: Gerar ou extrair sprites PNG de objetos que precisam combinar com uma ilustração aprovada pelo usuário. Usar para caixas, lixo, barris e outros objetos separados; não usar para criar o cenário inteiro.
---

# Objetos no traço da referência aprovada

A imagem aprovada mais recente pelo usuário é a autoridade visual. Identifique se ela serve de referência de estilo, fonte de recorte ou alvo de edição. Artes antigas do projeto podem explicar a função do objeto, mas não devem influenciar traço, textura, cores ou acabamento sem aprovação explícita.

Antes de produzir um conjunto, faça **um objeto de prova** e compare-o com a referência no tamanho em que aparecerá no jogo. Confira espessura e irregularidade das linhas, silhueta, perspectiva, paleta, tipo de sombra e nível de detalhe. Um objeto reconhecível em outro estilo reprova. Não acrescente volume realista, degradês suaves, brilhos ou texturas que a referência não usa.

Se a imagem aprovada já contiver um objeto utilizável, prefira extraí-lo preservando os pixels originais. Faça um contorno transparente preciso. Confira a borda alfa sobre fundo quadriculado e sobre o cenário. Máscara grosseira, piso residual, contorno cortado ou objeto ilegível no tamanho final reprovam o recorte; refine a máscara ou mude de abordagem.

Ao gerar, use apenas a referência visual aprovada, salvo quando outra imagem tiver um papel distinto e compatível. Peça um único objeto isolado, com fundo realmente transparente, na perspectiva e no acabamento da referência. Verifique o canal alfa e a escala na casa do jogo. O texto do prompt dizer que o estilo combina não é prova; compare o resultado visível.

Depois que o primeiro objeto passar, produza os demais com os mesmos critérios. Monte uma comparação da referência com os objetos aplicados ao cenário em escala de jogo. Corrija diferenças antes de integrar. Não apresente um objeto reprovado como arte pronta.

Para cenários com distribuição aleatória, mantenha piso e objetos em camadas separadas. Os mesmos dados de posicionamento devem controlar desenho e colisão, com semente reproduzível. Um objeto pintado de forma fixa no fundo precisa ter bloqueio fixo; sortear somente o bloqueio gera contradição visual. Preserve casas de início dos personagens e caminhos necessários.
