# Latência: metas, medição e o que ajustar

## Suas metas

| Métrica | Objetivo |
|---|---|
| Primeiro áudio traduzido | 500–1.000 ms |
| Tradução de frases curtas | 1–1,5 s |
| Continuidade da reprodução | sem interrupções |

São metas de teste, não garantias da API. O Google não publica SLA de latência
para o Live Translate.

## Medições reais (2026-12-07)

Feitas com `npm run check` a partir da máquina de teste, com voz gravada,
português para inglês, modelo `gemini-4-live-translate`.

### A rede não é o gargalo

| Destino | Ida e volta |
|---|---|
| **Google Live API** | **18 ms** |
| AWS São Paulo | 50 ms |
| AWS Virgínia | 152 ms |
| AWS Oregon | 212 ms |

O Google responde de uma borda dentro da rede do provedor. Qualquer discussão
sobre latência de rede neste projeto é ruído diante do que vem abaixo.

### O primeiro áudio traduzido é custo fixo

| Fala | Duração | 1º áudio traduzido |
|---|---|---|
| Monólogo | 18,36 s | **2.220 ms** |
| Frase curta | 4,90 s | **2.211 ms** |

Quatro vezes a duração, nove milissegundos de diferença. **O atraso de partida
não depende do tamanho da frase.** Ele é pago inteiro a cada vez que alguém
começa a falar.

Isso põe a meta original de 500–1.000 ms fora de alcance com este modelo na
configuração padrão. Em diálogo, o intervalo percebido entre uma pergunta e a
resposta compreendida passa de 4 segundos, porque o atraso é pago nos dois
sentidos.

### O experimento completo

Mesmo arquivo de 4,90 s em todas as condições, para a comparação ser limpa.

| Condição | 1º áudio traduzido | Conclusão |
|---|---|---|
| pt-BR → en, tempo real | 2168 / 2212 / 2164 ms | linha de base, desvio de 25 ms |
| pt-BR → en, repetido com espaçamento | 2128 / 1998 / 2091 ms | confirma ~2,1 s |
| pt-BR → **es** | 2070 / 2005 ms | ~140 ms mais rápido |
| **Voz fixa** (`Kore`) | 2061 ms | ~150 ms, não vale |
| **Sem instrução de sistema** | 2087 / 1851 ms | dentro do ruído |
| **Rajada**: 4,9 s enviados de uma vez | **1530 / 1394 / 1382 ms** | o achado |

**O que a rajada revela.** Entregando a fala inteira de uma vez, o modelo ainda
leva ~1,4 s para o primeiro áudio. Esse é o processamento puro, com tudo em mãos.
Em tempo real são ~2,1 s. A diferença de ~700 ms é o modelo esperando a fala
chegar.

Ou seja: dos 2,1 s, cerca de **1,4 s é o modelo pensando e nada no nosso código
muda isso**, e ~0,7 s é o tempo que a própria fala leva para existir. Não há
otimização de pipeline a fazer. A meta de 500–1.000 ms não é alcançável com este
modelo.

**Hipótese da clonagem de voz: descartada.** A replicação instantânea exige
ouvir antes de sintetizar, o que explicaria um custo fixo — mas fixar uma voz
pronta rendeu só 150 ms. Mantida a voz clonada, que distingue os falantes.

### Legenda não chega antes do áudio

| Marco | Tempo |
|---|---|
| Legenda do original | ~1.650 ms |
| Legenda traduzida | 2.218 ms |
| Áudio traduzido | 2.294 ms |

Legenda traduzida e voz chegam com 76 ms de diferença. A ideia de "ler enquanto
a voz não vem" não se sustenta. A legenda do original aparece ~500 ms antes, o
que ainda serve de sinal de que algo está vindo.

### Limitação de taxa na camada gratuita

Quinze sessões abertas em poucos minutos fizeram o primeiro áudio saltar de
~2,1 s para **3,8 s e 9,7 s**. Com espaçamento de 25 s, voltou a ~2,1 s.

Isso não é curiosidade de laboratório: numa sala de 4 pessoas com idiomas
distintos, várias sessões nascem no mesmo instante. Por isso `room.js` escalona
a abertura em 350 ms entre sessões.

### O handshake, já resolvido

| Medida | Faixa observada |
|---|---|
| Handshake | 245–635 ms |
| Até `setupComplete` | 463–940 ms |

Pago uma vez por sessão. O `room.js` agora abre a sessão quando o participante
entra na sala, e não na primeira fala, para que a frase de abertura da chamada
não pague esse pedágio.

### A tradução é contínua, e o atraso cresce em monólogo

O modelo começou a traduzir 16 segundos antes do fim do monólogo de 18 s:
confirma o processamento em fluxo, sem esperar turno.

Mas o inglês levou 22,25 s para dizer o que o português disse em 18,36 s, 21% a
mais. Começando em 2,2 s e durando 21% mais, a tradução termina por volta de
6 segundos depois de o falante calar. **Em monólogo o atraso cresce; em conversa
com turnos curtos ele se zera a cada turno.**

### Qualidade

Tradução idiomática, não literal. "Atribuiu a Deus ter continuado vivo" saiu
como "attributed his survival to God" — reestruturação de falante nativo. As
transcrições de entrada e de saída chegaram preenchidas e alinhadas.

---

## Onde o tempo é gasto

```
fala  →  captura  →  rede até o relay  →  rede até o Google  →  modelo
      →  volta ao relay  →  volta ao navegador  →  jitter buffer  →  som
```

| Etapa | Custo típico | Sob seu controle? |
|---|---|---|
| Bloco de captura | 100 ms | sim, `GEMINI`/`chunkMs` |
| Navegador → relay | 5–60 ms | sim, onde você hospeda |
| Relay → Google | 20–150 ms | parcialmente, região do host |
| Processamento do modelo | a maior parte | não |
| Jitter buffer de partida | 120 ms | sim, `prerollMs` |

Os 100 ms do bloco e os 120 ms do jitter buffer são **piso fixo**: 220 ms já
foram antes de o modelo ouvir qualquer coisa. Sobram uns 300–780 ms para a rede
e o modelo dentro da sua meta de 500–1.000 ms. É apertado, mas é a conta certa.

## Como medir

O badge **"tradução N ms"** no topo mostra exatamente a sua primeira métrica: o
tempo entre o início de uma fala e o primeiro bloco de áudio traduzido que
chegou. O servidor marca o início quando chega áudio depois de mais de 400 ms de
silêncio, e para o cronômetro no primeiro `inlineData` da resposta. Mantém média
móvel de 50 amostras; o badge fica verde até 1.000 ms, amarelo até 1.500 ms e
vermelho acima disso.

O badge **"rede N ms"** é o ida-e-volta até o relay. Se ele estiver alto, o
problema é a sua hospedagem, não o modelo.

Para isolar a API do resto do sistema:

```bash
npm run check          # destino padrão: inglês
npm run check -- es    # outro idioma
```

Ele imprime o tempo de handshake, o tempo até o `setupComplete` e o tempo até o
primeiro áudio. Se esses números estiverem bons e a chamada estiver ruim, o
gargalo é a sua rede ou o navegador — não o Google.

## O roteiro de teste que você descreveu

Vale fazer exatamente nessa ordem, porque cada caso quebra uma coisa diferente:

**Frases incompletas.** Comece uma frase, pare no meio, retome. O modelo
processa stream contínuo e não espera turnos, então ele pode começar a falar
antes do fim da sua ideia. Observe se ele se corrige ou se emenda errado.

**Nomes próprios.** O lugar certo de resolver isso é a instrução de sistema, que
só pode ser definida no setup. Em `server/translator.js`,
`buildSystemInstruction()` já pede para preservar nomes próprios e de produtos.
Acrescente ali o seu glossário: *"traduza 'pipeline de entrega' como 'delivery
pipeline' e mantenha 'Sartori' sem traduzir"*. Mudar isso **exige reabrir a
sessão** — a API não aceita trocar a instrução no meio.

**Números.** Peça por extenso na instrução de sistema (já está lá). Números
ditos rápido são onde a tradução mais erra, e o erro é caro: um CNPJ ou um preço
trocado estraga a reunião inteira.

**Conversa rápida com troca de falantes.** É o pior caso documentado. A
replicação instantânea de voz pode trocar o timbre, e a detecção de idioma se
confunde. Se ficar ruim, fixe `GEMINI_VOICE_NAME` com uma voz da biblioteca: a
voz fica igual para todo mundo, mas para de oscilar.

**Português contra espanhol.** O Google cita esse par como ponto fraco da
detecção de idioma. Teste explicitamente se for o seu caso de uso. O problema
afeta a legenda do original; a tradução continua correta.

## Botões que você pode girar

**`chunkMs` (padrão 100).** Baixar para 50 corta 50 ms do piso, ao custo do
dobro de mensagens e mais overhead. O Google recomenda 100. Só mexa depois de
medir que o resto já está bom.

**`prerollMs` em `public/js/app.js` (padrão 120).** É a troca direta entre
latência e cortes no áudio. Se o badge estiver dentro da meta mas o áudio
picotar, suba para 200. Se estiver fluido e você quiser arrancar os últimos
milissegundos, desça para 80 e escute com atenção.

**Região do relay.** Hospedar em São Paulo e falar com o Google custa menos
tempo do que hospedar na Europa. Esse é um ganho de dezenas de milissegundos sem
tocar em uma linha de código.

**Tokens efêmeros.** O maior ganho disponível: tira o relay do caminho do áudio
e elimina um salto de rede em cada direção. Veja `DEPLOY-CPANEL.md`, saída C.

## O que já está resolvido no código

- **Reprodução sem cortes.** O `player-worklet.js` usa ring buffer e rampa de
  entrada de 4 ms. Blocos irregulares tocados como buffers separados produziriam
  um clique em cada emenda.
- **Descarte sob congestionamento.** Se `bufferedAmount` do WebSocket passa de
  256 KB, o cliente para de enviar. Numa conversa ao vivo, acumular áudio cria
  um atraso que nunca se recupera; descartar é menos ruim.
- **Fila de partida.** Enquanto o setup da sessão não termina, o áudio fica numa
  fila de no máximo 2 segundos, para não perder as primeiras palavras.
- **Sessões ociosas.** Fecham após 2 minutos sem fala e reabrem na fala
  seguinte. Isso economiza quota, mas a primeira frase depois da pausa paga o
  handshake de novo. Suba `SESSION_IDLE_TIMEOUT_MS` se a chamada tiver silêncios
  longos e a latência pós-pausa incomodar.
