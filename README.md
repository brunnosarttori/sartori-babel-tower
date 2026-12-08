# Sartori Babel Tower

**Videochamada com tradução de voz em tempo real, usando o Gemini Live API.**

![A tela de entrada da chamada: prévia da câmera à esquerda, nome, link para enviar e escolha do idioma à direita](docs/tela.jpg)

[Português](README.md) · [English](README.en.md) · [Español](README.es.md)

---

Você fala português. A outra pessoa ouve, na sua voz, no idioma dela. Ela responde, e você ouve em português. Sem intérprete, sem instalar nada no celular de ninguém — só um link.

O vídeo e a voz original vão direto de um navegador para o outro por WebRTC. Só o áudio que precisa de tradução passa pelo servidor, porque a chave da API não pode ficar exposta no navegador. As salas existem apenas em memória: quando o último participante sai, não resta nada.

## Instalação

1. Crie uma pasta vazia.
2. Baixe [`instalar.bat`](https://raw.githubusercontent.com/brunnosarttori/sartori-babel-tower/main/instalar.bat) para dentro dela.
3. Dê dois cliques.

O instalador baixa o projeto, instala as dependências e pede a sua chave do Google, conferindo se ela funciona antes de gravar.

Em outros sistemas, ou pela linha de comando:

```bash
git clone https://github.com/brunnosarttori/sartori-babel-tower.git
cd sartori-babel-tower
npm install
cp .env.example .env     # preencha GEMINI_API_KEY
npm run check            # confere chave, modelo e formato do setup
npm start                # http://localhost:8080
```

## O que você precisa

- **Node.js 20** ou mais novo
- **Uma chave do Google AI Studio**, em <https://aistudio.google.com/api-keys> — gratuita
- **Qualquer navegador atual**, no computador ou no celular — Chrome, Safari, Edge, Firefox, Samsung Internet. **No celular funciona em qualquer navegador, e não se instala aplicativo nenhum: é só abrir o link.**
- **Fones de ouvido**, obrigatórios: sem eles a tradução volta pelo microfone e o modelo traduz a si mesmo

> A chave precisa ser do **AI Studio**, não do Vertex / Google Cloud. São serviços diferentes, com endpoints diferentes, e só o AI Studio tem camada gratuita.

## Como usar

Rode `iniciar.bat`. Ele sobe o servidor, abre um túnel do Cloudflare e te entrega um link público, já copiado para a área de transferência.

Mande o link. Quem receber abre e entra direto — não há código nem sala para digitar. Cada um escolhe o próprio idioma, e tudo que o outro disser chega traduzido.

Para você, na mesma máquina, `http://localhost:8080` é mais rápido: não passa pelo túnel.

**Atalhos:** `M` microfone, `V` câmera, `L` legendas, `T` tradução.

## Recursos

- Até 4 pessoas por sala, cada uma num idioma
- 13 idiomas de tradução; interface em 10
- Legendas do original e da tradução, simultâneas
- Volume separado para voz original e traduzida
- Indicador de quem está falando
- Histórico da conversa, exportável
- Funciona em qualquer navegador de celular, com ou sem câmera, sem instalar aplicativo
- Entra só com voz se não houver webcam
- Medidor de latência ao vivo

## Latência

Medido com voz real, mesmo arquivo de 4,90 s em todas as condições:

| Condição | 1º áudio traduzido |
|---|---|
| pt-BR → inglês, tempo real | 2.168 / 2.212 / 2.164 ms |
| pt-BR → espanhol | 2.070 / 2.005 ms |
| áudio inteiro enviado de uma vez | **1.530 / 1.394 / 1.382 ms** |

A última linha é o que importa. Com a frase inteira em mãos, sem nada a esperar, o modelo ainda leva **1,4 segundo**. Esse é o processamento puro; em tempo real são ~2,1 s, e a diferença é só o tempo que a fala leva para existir.

**Não há otimização de rede que mude isso.** Detalhes e metodologia em [`docs/LATENCIA.md`](docs/LATENCIA.md).

## Custo e limites

A camada gratuita cobre o uso e **não há limite mensal** — a página de rate limits marca RPD como *Not set*. O limite é de simultaneidade:

| | Gratuito | Tier 1 (pago) |
|---|---|---|
| Sessões de tradução | 13 | 66 |
| Chamadas 1:1 simultâneas | **6 (12 pessoas)** | 33 |

Uma sessão de tradução consome 1.500 tokens por minuto de áudio (25 tokens por segundo), e o plano gratuito dá 20.000 por minuto.

Sala onde todos falam o mesmo idioma custa zero sessões: não há o que traduzir.

No plano pago, cerca de **US$ 4,42 por hora** de conversa entre duas pessoas.

## Privacidade

O áudio vai para o Google — é lá que a tradução acontece, e não há como traduzir sem enviar a voz.

**No plano gratuito, a tabela de preços oficial diz que os dados são usados para melhorar os produtos do Google. No plano pago, não são.** Para conversa de cliente, isso é uma decisão de contrato, não de engenharia.

O projeto em si não guarda nada: sem banco de dados, sem gravação, sem registro de quem falou com quem.

Gravar ou traduzir uma conversa pode exigir consentimento onde você mora. A responsabilidade é de quem usa.

## Estrutura

```
server/          HTTP, WebSocket, salas
  translator.js  uma sessão Live API por (falante → idioma)
  room.js        salas e o pool de sessões
public/          interface
  worklets/      captura e reprodução na thread de áudio
  js/i18n.js     10 idiomas de interface
scripts/         diagnóstico e inicialização
deploy/          servidor 24h, se um dia quiser
docs/            arquitetura, latência, hospedagem
```

## Documentação

- [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md) — por que cada peça está onde está
- [`docs/LATENCIA.md`](docs/LATENCIA.md) — metas, medições e o que ajustar
- [`docs/SEGURANCA.md`](docs/SEGURANCA.md) — auditoria, endurecimento e checklist de deploy
- [`docs/DEPLOY-CPANEL.md`](docs/DEPLOY-CPANEL.md) — por que hospedagem compartilhada não serve
- [`deploy/README-ORACLE.md`](deploy/README-ORACLE.md) — colocar no ar 24 horas, de graça

Para diagnosticar a API isoladamente: `npm run check`, ou `npm run check -- en sua-voz.wav` para medir latência com a sua própria voz.

## Limitações conhecidas

- A tradução leva ~2 segundos para começar. É do modelo, não tem conserto do nosso lado.
- A detecção de idioma confunde espanhol e português — o Google documenta isso. Afeta a legenda do original, não a tradução.
- A imitação de voz oscila em pausas longas e troca rápida de falantes. Dá para fixar uma voz em `GEMINI_VOICE_NAME`.
- Acima de 4 pessoas a malha WebRTC degrada.
- Em NAT restrito (CGNAT) o vídeo pode não passar; a tradução continua, porque não é ponto a ponto. Configure TURN em `public/config.js`.

## Autor

O Sartori Babel Tower foi criado por **Bruno Sartori**.

Se o projeto te foi útil, conheça meus cursos: **[brunnosarttori.com/cursos](https://www.brunnosarttori.com/cursos/)**. É lá que eu ensino, com calma, o que uso para construir coisas como esta.

Me siga também: [X](https://x.com/brunnosarttori) · [Instagram](https://www.instagram.com/brunnosarttori) · [TikTok](https://www.tiktok.com/@brunnosarttori) — **@brunnosarttori** nos três.

## Licença

MIT. Veja [LICENSE](LICENSE).
