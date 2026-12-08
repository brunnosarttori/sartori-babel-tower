# Seguranca

Auditoria do servidor e das decisoes de endurecimento. Escrito para quem vai
colocar isto no ar e precisa saber o que esta protegido, o que nao esta, e por
que cada escolha foi feita.

Tudo aqui foi implementado sem dependencia nova. O projeto continua com uma
unica dependencia (`ws`).

---

## Resumo dos riscos encontrados

Em ordem de gravidade.

| # | Fragilidade | Impacto real | Situacao |
|---|---|---|---|
| 1 | `TranslationSession` emitia `error` sem ouvinte registrado | Um `EventEmitter` sem ouvinte de `error` **lanca** quando o evento e emitido. O emissor aqui e o socket com o Google: qualquer oscilacao de rede derrubava o processo e, com ele, todas as chamadas em andamento | Corrigido |
| 2 | WebSocket sem checagem de origem | Qualquer pagina da internet podia abrir conexao com o relay pelo navegador de quem a visitasse, entrar em sala e consumir a sua cota do Gemini | Corrigido |
| 3 | Nenhum limite de taxa | Conexoes, mensagens e audio sem teto. O audio e o que custa dinheiro: ele vai direto para a Live API | Corrigido |
| 4 | Chave da API na query string do WebSocket | A URL aparece em `err.target.url`, em rastreamento de pilha e em log de proxy. Bastava um `console.error(err)` para a chave ir parar no terminal | Corrigido |
| 5 | Texto cru de erro chegava aos clientes | `fatal` montava a mensagem com `err.message` e transmitia para a sala inteira | Corrigido |
| 6 | Salas criadas sem teto | Uma conexao por nome de sala inventado fazia o mapa de salas crescer sem limite | Corrigido |
| 7 | `msg.name` so tinha corte de tamanho | Quebra de linha injetava linha falsa no log do servidor; marcas de inversao de direcao (U+202E) faziam um nome se passar por outro na tela dos outros | Corrigido |
| 8 | `msg.data` da sinalizacao repassado sem validacao | Objeto arbitrario de ate 1 MB reenviado a outro participante | Corrigido |
| 9 | `msg.t` do ping devolvido sem validacao | Servidor virava espelho de um objeto escolhido por quem chamava | Corrigido |
| 10 | CORS `*` em `/api/*` | Qualquer site lia a configuracao publica e o estado do servidor | Corrigido |
| 11 | `/api/health` aberto | Numero de salas, de participantes e de sessoes ativas, publico | Fechado por padrao |
| 12 | Nenhum cabecalho de seguranca | Sem CSP, sem `nosniff`, sem protecao contra enquadramento | Corrigido |
| 13 | Sem tempo limite de cabecalho e de requisicao | Slowloris: soquetes presos com cabecalho entregue byte a byte | Corrigido |
| 14 | `startsWith(PUBLIC_DIR)` sem separador | Uma pasta irma chamada `public-algo` passaria na verificacao | Corrigido |

### O que ja estava certo

Vale registrar, porque economiza tempo de quem revisar depois:

- **Nao ha XSS.** Todo dado vindo de outro participante — nome, legenda,
  mensagem de erro — entra no DOM por `textContent`. Os poucos `innerHTML` do
  cliente usam modelo fixo, sem interpolar nada.
- **A travessia de caminho nao era explorável.** `path.normalize` de um caminho
  absoluto descarta o `..` inicial, entao `/../../etc/passwd` vira
  `public/etc/passwd`. A verificacao de prefixo continua ali como segunda
  barreira, agora com o separador no fim.
- **O id do falante nunca veio do cliente.** O quadro binario de audio carrega
  um id, e o servidor sempre o ignorou em favor do id da sessao. Sem isso, um
  participante poderia alimentar a traducao de outro.
- **`/api/config` sempre devolveu booleano**, nunca a chave.
- **O video e a voz original nunca passam pelo servidor.** Isso nao e so uma
  escolha de latencia: reduz a superficie do relay ao minimo.

---

## O que mudou, e por que

### Origem (`server/security.js`)

A politica padrao, sem configurar nada, aceita: **mesma origem** que serviu a
pagina, **localhost**, **rede local** e **`*.trycloudflare.com`**.

A comparacao de mesma origem e o truque que faz isso funcionar sem
configuracao: o `Origin` do navegador e comparado com o `Host` da requisicao. O
tunel do Cloudflare sorteia um subdominio novo a cada execucao, entao nao da
para listar o endereco — o que e estavel e o dominio pai, e por isso ele esta
no padrao.

Para dominio proprio:

```
ALLOWED_ORIGINS=https://babel.seudominio.com,*.seudominio.com
STRICT_ORIGIN=1
ALLOW_NO_ORIGIN=0
```

O curinga casa sufixo de host, nao texto: `*.seudominio.com` **nao** aceita
`seudominio.com.site-malicioso.com`. Isso esta testado.

**Limite honesto desta defesa:** ela so vale para navegador. Quem escreve o
proprio cliente escolhe o `Origin` que quiser, ou nao manda nenhum. O que
contem abuso de fato e o limite de taxa e o nome secreto da sala. A checagem de
origem resolve um cenario especifico e real — um site qualquer abrindo conexao
com o seu relay pelo navegador de quem o visita — e nao mais que isso.

### Limite de taxa (`server/limits.js`)

Balde de fichas em memoria. Cada chave ganha fichas a uma taxa constante ate um
teto: rajada curta passa, uso sustentado fica preso na taxa.

Tres baldes por conexao, porque os tres fluxos tem ritmos diferentes:

| Fluxo | Rajada | Taxa | Por que |
|---|---|---|---|
| audio | 60 | 20/s | uso normal e 10/s (um quadro a cada 100 ms) |
| sinalizacao | 80 | 10/s | os candidatos ICE chegam quase todos juntos na abertura |
| controle | 40 | 5/s | entrar, trocar idioma, falar, ping: eventos humanos |

Um balde unico teria de ser largo o bastante para a rajada de ICE, e ai nao
limitaria mais o audio — que e justamente o fluxo que custa dinheiro.

Acima de 200 estouros a conexao e derrubada com codigo 1008. A derrubada
registra **uma** linha de log, nao uma por mensagem: sem essa trava, a
enxurrada que dispara a defesa dispararia tambem mil linhas de log por segundo,
e o log viraria o proprio ataque.

Por IP: 180 requisicoes HTTP/min, 30 aberturas de WebSocket/min, 8 conexoes
simultaneas. O mapa de baldes tem teto de chaves e faxina periodica — sem isso,
girar o IP de origem transformaria o limitador no vazamento de memoria que ele
deveria prevenir.

**`TRUST_PROXY` importa.** `X-Forwarded-For` e um cabecalho que qualquer cliente
escreve. Sem proxy de verdade na frente, confiar nele entrega de bandeja a
evasao de todo limite por IP: basta mandar um valor diferente a cada
requisicao. Por isso o padrao e `0`, e so quem faz o deploy sabe se pode ligar.

### Chave da API

Agora vai em `x-goog-api-key`, cabecalho, nao mais em `?key=`. A URL de um
WebSocket aparece no objeto de erro do `ws` (`err.target.url`), em rastreamento
de pilha e em log de proxy; cabecalho nao vira texto de log por acidente.

As duas formas foram testadas contra o endpoint real e ambas completam o setup,
entao nao se perde nada.

Alem disso, `server/log.js` passa **todo** log do processo por uma funcao de
redacao, que remove a chave configurada, qualquer coisa no formato `AIza…` e
`key=`/`api_key=`/`access_token=` de query string. A redacao fica no caminho de
saida, e nao em cada chamada, porque a unica garantia que funciona e a que nao
depende de alguem lembrar.

### Cabecalhos

CSP apertado de verdade, porque a pagina nao tem script inline, nem estilo
inline, nem CDN, nem imagem externa:

```
default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none';
form-action 'self'; script-src 'self'; style-src 'self';
img-src 'self' data: blob:; media-src 'self' blob:; worker-src 'self' blob:;
connect-src 'self' ws://HOST wss://HOST
```

`connect-src` e montado com o host da requisicao, nao com `ws:` solto — assim a
politica nao autoriza conexao a qualquer servidor. Para relay em outro dominio,
use `EXTRA_CONNECT_SRC`.

`Permissions-Policy` libera `camera`, `microphone` e `display-capture` **apenas
na propria origem** e fecha o resto. A chamada precisa dos dois primeiros; sem
essa ressalva o cabecalho quebraria o produto.

`Strict-Transport-Security` so e enviado quando a requisicao chegou por HTTPS.
Mandar HSTS em `http://localhost` ensinaria o navegador a recusar o proprio
localhost depois, e isso e trabalhoso de desfazer.

---

## Checklist de deploy

Para o servidor 24h. Cada item tem como conferir.

1. **O Node so escuta local.** `HOST=127.0.0.1` no `.env`. Quem fala com a
   internet e o Nginx. Confira de outra maquina: `curl http://IP:8080/` tem que
   falhar. Sem isso o TLS e o limite de taxa do Nginx sao contornaveis indo
   direto na porta.

2. **TLS valido e redirecionamento de 80 para 443.** Sem HTTPS o navegador nao
   entrega camera nem microfone, e nao ha chamada. Confira:
   `curl -I http://SEU_DOMINIO` tem que devolver 301.

3. **`TRUST_PROXY=1` apenas com o Nginx na frente**, e `ALLOWED_ORIGINS`
   preenchido com `STRICT_ORIGIN=1` e `ALLOW_NO_ORIGIN=0`. Confira que o log de
   subida mostra as suas origens e `proxy confiavel: true`.

4. **O `.env` nao esta no repositorio e nao e servido.** `git status` limpo e
   `curl https://SEU_DOMINIO/.env` devolvendo a pagina do app, nao o arquivo.
   Permissao `chmod 600 .env`.

5. **A chave e so sua e tem teto.** Chave de AI Studio dedicada a este
   servidor, nao reaproveitada de outro projeto. Se houver cobranca ativa,
   configure alerta de orcamento no Google Cloud: o fluxo de audio e o que
   gasta, e um abuso bem-sucedido aparece primeiro na fatura.

6. **Cabecalhos no ar.** `curl -I https://SEU_DOMINIO` tem que mostrar
   `content-security-policy`, `x-content-type-options`, `x-frame-options` e
   `strict-transport-security`. Se algum estiver duplicado, voce o acrescentou
   tambem no Nginx — remova de um dos dois lados.

7. **`/api/health` fechado para fora.** Com `EXPOSE_HEALTH=0`, ou liberado so
   para `127.0.0.1` no Nginx, como esta no modelo. Confira:
   `curl https://SEU_DOMINIO/api/health` devolvendo apenas `{"ok":true}`.

8. **Servico que reinicia sozinho.** `deploy/babel-tower.service` com
   `Restart=always`. O servidor agora sobrevive a excecao nao tratada, mas
   sobreviver nao e o mesmo que nunca cair.

---

## O que continua em aberto

Honestidade sobre o que esta auditoria **nao** resolve:

- **Nao ha autenticacao.** Quem tem o link entra. O nome da sala e o segredo, e
  ele tem cerca de 10^12 combinacoes — bom contra adivinhacao, inutil se o link
  vazar. Se um dia a chamada precisar ser fechada, isso vira um token por
  participante, nao um ajuste de configuracao.

- **O limite de taxa e por processo.** Com mais de uma instancia, cada uma tem
  o proprio balde. Para escalar horizontalmente seria preciso um contador
  compartilhado, e ai entra uma dependencia que hoje o projeto nao tem.

- **TURN com credencial no cliente.** `public/config.js` e servido ao
  navegador: o que estiver ali e publico. Credencial de TURN fixa nesse arquivo
  vaza para todo participante. O caminho certo e credencial efemera assinada
  pelo servidor.

- **No plano gratuito do Google, o audio e usado para melhorar os produtos
  deles.** Isso e clausula de contrato, nao falha de implementacao, e nenhuma
  configuracao daqui muda.
