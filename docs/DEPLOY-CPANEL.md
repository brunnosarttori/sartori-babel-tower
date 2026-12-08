# Deploy: o problema do cPanel e as saídas

## O obstáculo

O "Setup Node.js App" do cPanel roda a aplicação sob **Phusion Passenger** atrás
do **Apache**. A própria Phusion mantém um repositório de demonstração de
WebSocket em Node cujo README afirma que o Passenger não suporta WebSockets no
Apache.

Isso não é um detalhe contornável neste projeto. Este sistema precisa de
WebSocket para duas coisas ao mesmo tempo:

1. **Sinalização WebRTC** — trocar SDP e candidatos ICE entre os navegadores.
2. **Transporte de áudio** — mandar PCM de 100 em 100 ms e receber o áudio
   traduzido de volta.

Sem WebSocket, nada disso funciona. Long polling, que é o fallback clássico do
Socket.IO, resolveria a sinalização, mas destruiria a meta de latência do áudio.

## Um caso real, medido

Verificado em 2026-12-07 contra uma hospedagem compartilhada comum no Brasil:

```
$ curl -sI https://exemplo.com.br
HTTP/1.1 200 OK
Server: Apache
```

Sem CDN na frente, então o cabeçalho é do servidor de verdade. **Apache**
significa Passenger sem WebSocket. O relay não roda ali.

Some-se o que vale para qualquer hospedagem compartilhada: processos de longa
duração são desencorajados ou mortos, e conexões de saída persistentes — que é
exatamente o que o Live API exige — costumam esbarrar em limite ou firewall.
Mesmo que o Apache deixasse passar, hospedagem compartilhada é o lugar errado
para um processo que mantém um WebSocket aberto com o Google durante a chamada
inteira.

**Conclusão: Saída A.** A interface estática fica na hospedagem, onde já estão
o domínio e o certificado. O relay vai para outro host.

### Onde pôr o relay

A latência manda aqui. Provedores sem região no país do usuário fazem cada
bloco de 100 ms atravessar o oceano e voltar — duas vezes, na ida e na volta
do áudio. Isso sozinho consome boa parte do orçamento de 500–1.000 ms.

Nos testes a partir do Brasil, o Google respondeu em **18 ms**, mais perto que
um datacenter em São Paulo. Com números assim, manter o relay no mesmo país
preserva tudo o que há para preservar.

**Fly.io** lista `gru` como São Paulo. **Oracle Cloud** tem São Paulo e
Vinhedo, com camada gratuita permanente — o passo a passo está em
[`../deploy/README-ORACLE.md`](../deploy/README-ORACLE.md). Qualquer VPS com
região no país serve igual.

Em qualquer caso, aponte um subdomínio para o host do relay, com HTTPS próprio,
e preencha em `public/config.js`:

```js
window.BABEL_TOWER_CONFIG = {
  serverUrl: 'https://relay.seudominio.com'
};
```

---

## Antes de decidir: descubra qual servidor web você tem

Nem todo cPanel é Apache. Muitas hospedagens rodam **LiteSpeed** ou
**OpenLiteSpeed**, que fazem proxy de WebSocket normalmente. Se for o seu caso, o
relay roda no cPanel sem drama.

Como verificar, em ordem de esforço:

```bash
curl -sI https://seudominio.com | grep -i "^server:"
```

`LiteSpeed` na resposta é um bom sinal. `Apache` é o cenário ruim. Se vier
vazio ou um CDN na frente, abra um chamado no suporte e pergunte exatamente
isto: *"o servidor é Apache ou LiteSpeed, e aplicações Node.js registradas no
cPanel aceitam conexões WebSocket persistentes?"*

Pergunte também sobre **timeout de conexão ociosa** e se há **bloqueio de saída**
para `generativelanguage.googleapis.com` na porta 443. Muita hospedagem
compartilhada bloqueia conexões de saída de longa duração, e o Live API é
exatamente isso.

---

## Saída A — interface no cPanel, relay fora (recomendada)

A interface é um punhado de arquivos estáticos. Ela pode ficar no cPanel, no
domínio que você já tem, e apontar para o relay hospedado em outro lugar.

**No cPanel:** suba `public/` para `public_html/`. Depois edite
`public_html/config.js`:

```js
window.BABEL_TOWER_CONFIG = {
  serverUrl: 'https://relay.seudominio.com'
};
```

**No relay:** qualquer host que rode Node com WebSocket. Um VPS de 1 vCPU dá
conta de várias salas, porque o processo só repassa bytes. Render, Railway e
Fly.io têm planos pequenos que servem. Suba o projeto inteiro e rode
`npm start`.

Aponte um subdomínio (`relay.seudominio.com`) para esse host e ponha HTTPS nele.
**O HTTPS não é opcional:** navegadores só liberam câmera e microfone em origem
segura, e uma página `https://` não consegue abrir um WebSocket `ws://` sem TLS.

O servidor já responde CORS nas rotas `/api/*`, então a interface em um domínio
e o relay em outro funcionam sem ajuste adicional.

---

## Saída B — tudo num VPS

Mais simples de raciocinar e mais barato de operar do que parece. Node + Nginx
na frente:

```nginx
server {
  listen 443 ssl http2;
  server_name babel.seudominio.com;

  ssl_certificate     /etc/letsencrypt/live/babel.seudominio.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/babel.seudominio.com/privkey.pem;

  location / {
    proxy_pass http://127.0.0.1:8080;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;

    # O WebSocket fica aberto durante toda a chamada. O padrão de 60s derruba
    # a conexão no meio da conversa.
    proxy_read_timeout 3600s;
    proxy_send_timeout 3600s;
  }
}
```

Mantenha o processo vivo com `pm2` ou um serviço systemd.

---

## Saída C — tokens efêmeros, sem relay de áudio

Vale conhecer porque muda a arquitetura para melhor.

A documentação do Live API descreve **tokens efêmeros** para aplicações
cliente-servidor: o seu servidor cria um token de curta duração, e **o navegador
conecta direto ao Live API**, sem a chave nunca sair do servidor.

O ganho é duplo:

- **Menos latência.** Hoje o áudio faz navegador → seu relay → Google e volta
  pelo mesmo caminho. Com token efêmero, é navegador → Google. Some um salto de
  rede em cada direção.
- **Criar o token é um POST HTTPS comum**, que funciona no cPanel sem nenhum
  problema de WebSocket.

A ressalva: **ainda sobra a sinalização WebRTC**, que precisa de um canal em
tempo real. Para 1:1, dá para contornar com uma sinalização por polling curto —
a troca de SDP acontece uma vez no início da chamada, não a cada 100 ms.

Dois detalhes do token, se você for por aqui. Se `live_connect_constraints` vier
sem `lock_additional_fields`, o servidor tranca o `setup` inteiro e ignora o
`translationConfig` que o cliente mandar. Para deixar o usuário escolher o
idioma no navegador, omita esses campos na criação do token e mande
`"lock_additional_fields": []`. E tokens efêmeros exigem o endpoint `v1beta`.

Deixei isso fora da primeira versão de propósito: é uma otimização, e otimizar
antes de ter o caminho inteiro funcionando costuma sair caro.

---

## Resumo

| Cenário | Interface | Relay | Serve? |
|---|---|---|---|
| cPanel com Apache | cPanel | cPanel | **Não** |
| cPanel com LiteSpeed | cPanel | cPanel | Provavelmente, confirme o timeout e a saída HTTPS |
| Saída A | cPanel | VPS / Render / Railway | Sim |
| Saída B | VPS | VPS | Sim |
| Saída C | cPanel | só emite token | Sim, com sinalização resolvida à parte |
