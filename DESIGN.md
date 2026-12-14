# Bichos do Brejo — Documento de Design (Fases, Inimigos e Eventos)

> Consolidado das decisões de design discutidas para evoluir a complexidade tática, a aleatoriedade das runs e o rework de chefes/inimigos.

---

## 1. Já Implementado no Código
- **Pernilongo (Beco do Barril Furado):**
  - Movido do Encontro 01 (*Clareira das Listras*) para o Encontro 03 (*Beco do Barril Furado*, junto com a Gangue do Barril Furado) em `bichos/dist/battle.js`.
  - Atributos atualizados em `bichos/dist/encounters.js`: `startHp: 5`, `maxHp: 25`, `damage: 10`, `move: 6`, `initiative: 11`, `range: 1`, `heal: 3`.
  - Mantém a mecânica de cura pela Picada e estouro ao ultrapassar `25 HP`.

---

## 2. Rework do Rosnaldo *(Sem novas animações por enquanto)*
- **Gatilho Automático nos 50% de HP:** Ao cair para `<= 50%` do HP máximo, Rosnaldo invoca os **Leõezinhos automaticamente**, **sem gastar o turno** (dispara uma vez por combate).
- **Movimentação e Comportamento Territorial:** Deixar de ser um chefe estático `2×2`, passando a alternar posturas (ex.: *Espreita* com defesa inicial e *Investida* em linha reta) e reagindo quando os filhotes são atacados/derrotados.
- **Golpe Instakill:**
  - `25%` de chance de Rosnaldo escolher usar o golpe em seu turno.
  - Quando escolhido, tem **`100%` de chance de acerto**, podendo ser evitado apenas se o alvo tiver um modificador de **dodge chance** (esquiva).

---

## 3. Novos Status de Combate *(Estilo "Pé no Chão")*
1. **Bloqueio de 1 Instância (`Carapaça / Pelo Arrepiado`):** Anula **1 instância completa de dano** e desaparece após o impacto (quebrado facilmente por ataques *multi-hit*).
2. **Desgaste Acumulativo (`Contusão / Machucado`):** Reduz eficácia ou aumenta o dano sofrido progressivamente ao receber golpes seguidos.
3. **Escudo Temporário (`Crosta de Lama`):** Vida extra que não se regenera e não é permanente (expira após alguns turnos ou contato com água/óleo).

---

## 4. Inimigos Reativos, de Suporte e Catálogo por Mundo
- **Reativos ao Movimento (Vigilância):** Disparam/atacam quando um herói se move dentro da linha de visão.
- **Reativos ao Ataque (Rancor / Fúria):** Ganham bônus de movimento/dano ou contra-atacam quando você os agride ou fere um aliado próximo.
- **Suportes / Curandeiros:** Priorizam curar aliados feridos, limpar sangramento ou aplicar *Crosta de Lama* em vez de atacar todo turno.
- **Arquétipos por Bioma:**
  - *Clareira das Listras:* Sapo-Boi Caçador (puxão), Vespa-Carpinteira (rasante em área), Tatu-Bola Blindado (casco direcional).
  - *Brejo Fundo:* Sanguessuga Gigante (dreno presa no alvo), Garça-Sombra (camuflagem na água), Cobra-Cega Lamacenta (mergulho e armadilha).
  - *Beco do Barril Furado:* Rato Químico (poças ácidas/catalisador), Pombo Trombadinha (rouba objetos/mana), Guaxinim Sucateiro (empilha barricadas).
  - *Casa do Dono:* Barata Blindada (bloqueia 1º golpe da rodada), Gato de Sofá (soneca/bote), Aspirador Robô (trajeto fixo e sucção).

---

## 5. Fases Procedurais e Eventos Aleatórios (`world-map.js`)

### Estado Atual no Código
- Existem **2 eventos** implementados em `bichos/dist/world-map.js`: **Poça de Lama Brilhante** e **Barraca do Rato Mascarado** (além dos nós fixos de `Sucata` e `Baú`).

### Modificadores Procedurais de Arena (Batalhas)
- Cada batalha pode sortear **Layout de Obstáculos + Modificador Ambiental + Objetivo Secundário** (ex.: *Chuva Ácida*, *Vazamento de Óleo*, *Nevoeiro*, *Emboscada nos Flancos*, *Sobrevivência por X turnos*, *Sabotagem de Barris*).
- Tags visíveis nos nós do mapa para o jogador escolher entre rotas mais seguras ou mais arriscadas.

### Novos Eventos Aleatórios Planejados *(8 novos → 10 no total)*

> **Regra de Ouro dos Eventos (Pesos Assimétricos & Pactos de Alto Risco):**
> - Nada de `50/50` fixo: cada evento tem sua própria distribuição de sorte:
>   - **Favorável (`70%` bom / `30%` ruim):** recompensas moderadas (cura, suprimentos, pequenos buffs).
>   - **Arriscado (`40%` bom / `60%` ruim):** itens-chave e buffs fortes, com chance maior de dar ruim.
>   - **Caótico (`20%` jackpot / `55%` misto / `25%` desastre):** resultados imprevisíveis e cômicos.
> - **Pactos de Alto Impacto (Custo Garantido + Buff Pesado):** eventos com recompensa muito forte cobram um preço alto na hora — ex.: **começar a próxima partida com 50% do HP** ou perder mana máxima — em troca de buffs como **2 ataques básicos por turno** (aproveitando `attacksPerTurn` do motor), **+1 Movimento** ou **+15% de Dodge Chance**.

#### Eventos Cômicos / Absurdos com Rolagem de Sorte (4)
1. **Revista Suspeita no Beco:** *Fusível* encontra uma "revista adulta de ratos" largada perto do lixo.
   - **Sorte (Lado Bom):** Ele se sente confiante e inspirado (`+2 HP máximo` / Constituição ou `+1` de mana máxima).
   - **Azar (Lado Ruim):** Ele trava / broxa na hora (`-1` de mana máxima ou `-1` de iniciativa na próxima luta).
2. **Assembleia dos Pombos Sindicalizados:** Um bando bloqueia a trilha exigindo "migalhas".
   - **Sorte (Lado Bom):** Você convence os pombos e ganha um *Passe Livre* (revela fraquezas do próximo encontro + `+1` suprimento).
   - **Azar (Lado Ruim):** Os pombos se revoltam, cagam no grupo (`-2 HP` e `-1 Mov` na próxima luta) ou iniciam uma briga rápida.
3. **Espelho Quebrado no Entulho:** Os bichos encaram o próprio reflexo.
   - **Sorte (Lado Bom):** *Farrapo* fica pilhado (`+2 dano` na próxima luta) ou o grupo ganha `Pelo Arrepiado` (1 bloqueio de golpe) por confiança.
   - **Azar (Lado Ruim):** O espelho estoura ou o reflexo assusta o time (`-2 HP` ou `-10%` de crítico na próxima batalha).
4. **Máquina de Salgadinho Empenada:** Chutar a máquina para tentar pegar um lanche preso.
   - **Sorte (Lado Bom):** Cai um **Salgadinho Velho** (`+4 HP` no time e `+1 Mov` no próximo combate) + 1 lata extra para *Graxinin*.
   - **Azar (Lado Ruim):** A máquina tomba no pé de quem chutou (`-4 HP` e status `Contusão` inicial na próxima luta).

#### Eventos de Itens-Chave / Relíquias com Risco (4)
5. **Caixa de Ferramentas do Eletricista:** Vasculhar os fios desencapados em busca de peças úteis.
   - **Sorte (Lado Bom):** Acha o **Alicate Isolado** (item-chave que aumenta dano/choque de *Fusível* até o fim da run).
   - **Azar (Lado Ruim):** Toma um curto-circuito (`-3 HP` e começa a próxima batalha com `-1` de mana).
6. **Saco de Nozes Premiadas:** Um estoque escondido de nozes de esquilo.
   - **Sorte (Lado Bom):** Ganha o item-chave **Noz Chumbada** (arremesso bônus mais forte ou `+1` alcance).
   - **Azar (Lado Ruim):** O dono aparece mordendo (`-3 HP` em um aliado aleatório e `-1` suprimento).
7. **Apito de Treino Enferrujado:** Testar o apito encontrado no brejo.
   - **Sorte (Lado Bom):** Item-chave **Apito Velho** (`+10% Dodge Chance` para o time na próxima batalha ou `+2` de iniciativa).
   - **Azar (Lado Ruim):** O som atrai predadores (`+1` inimigo extra ou inimigos começam com mais iniciativa na próxima luta).
8. **Marmita Abandonada na Fogueira:** Comer o que sobrou na panela ainda morna.
   - **Sorte (Lado Bom):** Comida boa! Cura `+6 HP` em todos e dá `Crosta de Lama` / vigor para a próxima luta.
   - **Azar (Lado Ruim):** Estava estragada (`-3 HP` e começa a próxima luta enjoado / `-1 dano` no 1º turno).
