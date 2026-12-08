# Arquitetura

## Visão geral

```
   Navegador A                    Servidor                     Google
  ┌───────────┐                ┌───────────┐              ┌──────────────┐
  │  câmera   │                │  salas    │              │  Live API    │
  │   mic ────┼── PCM 16k ───► │  relay    │ ── wss ────► │  Translate   │
  │           │                │  pool de  │ ◄── PCM 24k ─┤              │
  │  alto-    │ ◄─ PCM 24k ────┤  sessões  │   + legendas └──────────────┘
  │  falante  │                └───────────┘
  └─────┬─────┘                      ▲
        │                            │ sinalização SDP/ICE
        │  WebRTC: vídeo + áudio     │
        └────────── original ────────┴──────────► Navegador B
```

## As três decisões que definem o resto

### 1. O vídeo nunca passa pelo servidor

O Live Translate aceita **apenas áudio** como entrada. Mandar vídeo para a nuvem
não traria nenhum benefício de tradução e acrescentaria latência e custo.
Então vídeo e áudio original vão direto de navegador para navegador por WebRTC,
e o servidor só vê o áudio que precisa ser traduzido.

### 2. A chave de API obriga a existir um relay

O Live API é um WebSocket autenticado por chave. Expor essa chave no navegador
entregaria sua conta para qualquer pessoa que abrisse o DevTools. Por isso o
áudio faz o desvio pelo servidor.

A alternativa documentada são os **tokens efêmeros**, que permitem ao navegador
conectar direto. É melhor em latência e em deploy, e está descrito em
`DEPLOY-CPANEL.md`. Ficou fora da primeira versão porque acrescenta um ciclo de
vida de credenciais a um sistema que ainda precisava provar que funciona.

### 3. Uma sessão por (falante → idioma), não por par de pessoas

A conta ingênua para uma sala de N pessoas é N×(N−1) sessões: 12 para quatro
pessoas. Mas a tradução não depende de *quem* ouve, e sim de *em que idioma*.

Em `Room.targetsFor()`, cada falante alimenta uma sessão por idioma de destino
**distinto** entre os outros participantes, e o resultado é distribuído a todos
que usam aquele idioma. Numa sala de quatro pessoas em que três falam espanhol e
uma fala português, isso cai de 12 para 4 sessões — e a conta no fim do mês cai
na mesma proporção.

Quem fala português também não gera sessão para outro falante de português: o
áudio original já chega por WebRTC.

## O caminho do áudio, passo a passo

**Captura.** `AudioContext({ sampleRate: 16000 })` deixa a reamostragem para o
código nativo do navegador. O `capture-worklet.js` roda na thread de áudio,
acumula 100 ms, converte Float32 para Int16 com clamp antes da conversão (sem o
clamp, um pico vira wrap-around e estala) e manda para a thread principal.

**Transporte.** Frame binário com um cabeçalho de 2 bytes mais o id do falante.
Base64 num caminho que roda dez vezes por segundo custaria 33% a mais de banda e
duas conversões por bloco, sem ganho nenhum.

**Tradução.** `TranslationSession` abre o WebSocket com o Live API usando
protocolo bruto em vez do SDK. Três razões: o `translationConfig` é documentado
para a mensagem de setup bruta, o projeto fica com uma única dependência (`ws`),
e temos controle sobre o instante exato de cada envio.

> O detalhe que custa uma tarde se passar despercebido: `translationConfig` e
> `speechConfig` ficam **dentro de `generationConfig`**. No topo do `setup`, a
> API fecha o socket com código 1007 e a mensagem *Unknown name
> "translationConfig" at 'setup'*. O exemplo em Python da documentação esconde
> isso porque o SDK faz o aninhamento sozinho.

**Reprodução.** `player-worklet.js` mantém um ring buffer por falante. Os blocos
chegam irregulares; a saída lê contínuo. Um jitter buffer de 120 ms segura o
início, e uma rampa de 4 ms evita o clique da primeira amostra. Em estouro,
descarta o áudio **mais antigo**: numa conversa ao vivo, o passado não interessa.

## Confiabilidade

- **Reconexão com backoff** dos dois lados. Os códigos 1007 e 1008 do Live API
  não são retentados: indicam payload ou credencial inválidos, e insistir só
  repete o erro.
- **Heartbeat** a cada 30 s derruba conexões mortas, que proxies costumam deixar
  abertas indefinidamente.
- **Teto de sessões** (`MAX_TRANSLATION_SESSIONS`) protege contra uma sala
  inesperadamente poliglota estourar a quota.
- **O id do falante vem do servidor.** O cliente manda um id no frame de áudio,
  mas o servidor ignora e usa o da sessão dele. Caso contrário, qualquer
  participante poderia injetar áudio se passando por outro.

## O que ficou de fora, e por quê

**SFU para salas grandes.** Acima de 4 participantes, a malha WebRTC exige de
cada navegador N−1 uploads de vídeo. Resolver isso significa mediasoup ou
LiveKit — um projeto por si só.

**Gravação da chamada.** O histórico exporta texto. Gravar áudio e vídeo levanta
questões de consentimento que a própria documentação do Google lembra serem
responsabilidade do desenvolvedor.

**Persistência.** Salas vivem em memória e somem quando o processo reinicia.
Para o uso atual isso é uma vantagem: nada que foi dito fica guardado.
