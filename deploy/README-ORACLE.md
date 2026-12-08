# Colocar no ar 24 horas — Oracle Cloud, São Paulo

Resultado final: `https://babel.seudominio.com` funcionando sempre, de
graça, com o relay num servidor brasileiro.

Tempo: cerca de uma hora, quase toda ela esperando a Oracle.

---

## Por que a Oracle e não o cPanel

`seudominio.com` roda **Apache**, e o Passenger do cPanel não suporta
WebSocket. Sem WebSocket não há sinalização WebRTC nem transporte de áudio.
O site atual continua onde está; a chamada ganha um subdomínio próprio.

A Oracle dá máquinas **Always Free** sem prazo de validade, e tem região em
São Paulo. Como o Google responde em 18 ms daqui, manter o relay no Brasil
preserva a latência que medimos.

---

## Passo 1 — Conta na Oracle

https://www.oracle.com/cloud/free/

**O ponto que não tem volta:** na criação da conta, escolha a *home region*
como **Brazil East (São Paulo)** ou **Brazil Southeast (Vinhedo)**. Os
recursos Always Free só existem na região de origem, e ela **não pode ser
trocada depois**. Escolher errado aqui significa refazer a conta.

Pedem cartão para verificação. Enquanto a conta ficar no plano Always Free,
não há cobrança. Cartão brasileiro às vezes é recusado; se acontecer, tente
outro ou use um cartão virtual.

## Passo 2 — Criar a máquina

No painel: **Compute → Instances → Create Instance**.

| Campo | Valor |
|---|---|
| Image | **Canonical Ubuntu 24.04** |
| Shape | `VM.Standard.A1.Flex`, **1 OCPU / 6 GB** |
| Alternativa | `VM.Standard.E2.1.Micro` se der *out of capacity* |
| SSH keys | **Generate a key pair** e baixe a chave privada |

Marque que é **Always Free eligible** — aparece escrito na própria tela.

A capacidade ARM vive esgotada. Se der *out of host capacity*, troque para a
`E2.1.Micro`: ela é bem menor, mas este relay só repassa bytes e quase não usa
CPU.

**Não passe de 1 OCPU / 6 GB.** A documentação da Oracle (consultada em
2026-12-07) dá 1.500 horas de OCPU e 9.000 GB-hora por mês na camada gratuita,
"equivalente a 2 OCPUs e 12 GB" rodando o mês inteiro. Pedindo 1 OCPU e 6 GB
você fica na metade do teto, com folga para o mês ter 31 dias e para a máquina
nunca ser desligada.

Anote o **Public IP** da instância ao final.

## Passo 3 — Abrir as portas na rede da Oracle

Este é o passo que todo mundo esquece, e o sintoma é o site simplesmente não
abrir, sem erro nenhum.

**Networking → Virtual Cloud Networks → sua VCN → Security Lists → Default**
→ *Add Ingress Rules*, duas vezes:

| Source CIDR | Protocol | Destination Port |
|---|---|---|
| `0.0.0.0/0` | TCP | `80` |
| `0.0.0.0/0` | TCP | `443` |

A Oracle ainda entrega a máquina com o firewall interno fechado; disso o
script de instalação cuida sozinho.

## Passo 4 — Apontar o subdomínio

No painel de DNS do seu domínio (no cPanel: **Zone Editor → Gerenciar**),
adicione:

| Tipo | Nome | Valor |
|---|---|---|
| `A` | `babel` | o Public IP da instância |

Não mexa em mais nada: o site e os e-mails continuam intactos. Espere
propagar — costuma levar de minutos a uma hora. Confira no seu computador:

```powershell
nslookup babel.seudominio.com
```

Só siga quando responder o IP da Oracle.

## Passo 5 — Enviar o projeto

No PowerShell, da pasta do projeto:

```powershell
# compacta sem node_modules, .env e os arquivos de teste
tar -czf babel.tgz --exclude=node_modules --exclude=.env --exclude=logs --exclude=*.wav --exclude=*.mp4 .

scp -i C:\caminho\para\sua-chave.key babel.tgz ubuntu@babel.seudominio.com:~/
ssh -i C:\caminho\para\sua-chave.key ubuntu@babel.seudominio.com
```

O `.env` fica de fora de propósito: a chave é digitada no servidor, para não
trafegar num arquivo nem ficar no histórico.

## Passo 6 — Instalar

Já conectado na máquina:

```bash
mkdir -p babel && tar -xzf babel.tgz -C babel && cd babel
sudo bash deploy/instalar.sh babel.seudominio.com voce@seuemail.com
```

O script confere se o DNS aponta para a máquina, instala Node, Nginx e
Certbot, abre o firewall interno, pede a chave do Gemini, cria o serviço e
emite o certificado HTTPS.

**O HTTPS não é enfeite:** navegador nenhum libera câmera e microfone fora de
origem segura.

Ao terminar, abra `https://babel.seudominio.com`.

---

## O que é grátis, e onde poderia cobrar

Conferido na documentação da Oracle em 2026-12-07.

| Recurso | Sempre grátis | O que este projeto usa |
|---|---|---|
| Máquina ARM `A1.Flex` | 1.500 OCPU-h e 9.000 GB-h por mês (≈ 2 OCPU + 12 GB contínuos) | 1 OCPU + 6 GB = metade do teto |
| Máquinas AMD `E2.1.Micro` | duas, sem limite de horas | zero ou uma |
| Disco (Block Volume) | 200 GB no total | ~50 GB do disco de boot |
| Tráfego de saída | 10 TB por mês | **0,66 GB por hora** de chamada 1:1 |
| IP público | incluso | um |

### A conta do tráfego

Por direção de tradução, o servidor **envia**:

| Para onde | Quanto |
|---|---|
| Google (PCM 16 kHz em JSON base64, +33%) | 43 KB/s |
| Navegador do ouvinte (PCM 24 kHz binário) | 47 KB/s no pior caso; 40 KB/s medido |

Uma conversa 1:1 tem duas direções: **180 KB/s, ou 0,66 GB por hora**.

Deixando a chamada ligada **sem parar o mês inteiro** — 730 horas — dá 483 GB,
ou **4,8% da cota gratuita**. A cota de tráfego não é um limite que você
alcance; o limite real é o relógio.

### As duas armadilhas de verdade

**A primeira é o período de avaliação.** A conta vem com US$ 300 em créditos
válidos por 30 dias, e durante esse tempo o console deixa você criar coisas que
**não** são da camada gratuita — máquinas maiores, bancos, balanceadores. Elas
consomem crédito em silêncio. Quando a avaliação acaba, se você não migrar para
pago, esses recursos são desligados e removidos; os Always Free continuam.

A defesa é simples e está na própria tela: toda opção elegível aparece marcada
como **"Always Free-eligible"**. Se a etiqueta não estiver ali, não crie.

**A segunda é o botão "Upgrade to Pay As You Go".** Enquanto você não clicar
nele, a Oracle não tem como cobrar nada: no fim da avaliação a conta passa a
rodar só o que é gratuito. Se clicar, tudo que estiver fora da camada gratuita
passa a gerar fatura. Não clique.

A documentação é explícita: a Oracle só cobra por uso **acima** dos limites
Always Free. Dá para travar isso de vez criando uma *compartment quota*, se
você quiser o cinto e os suspensórios.

---

## Depois

```bash
systemctl status babel-tower      # estado
journalctl -u babel-tower -f      # log ao vivo
systemctl restart babel-tower     # reiniciar
curl -s https://babel.seudominio.com/api/health
```

**Para atualizar** depois de mexer no código: repita os passos 5 e 6. O script
preserva o `.env` existente e não pede a chave de novo.

O certificado renova sozinho pelo timer do Certbot.

---

## Se não abrir

| Sintoma | Causa provável |
|---|---|
| Nada responde, sem erro | Portas 80/443 não liberadas na Security List da VCN |
| Certbot falha | DNS ainda não propagou, ou aponta para outro IP |
| Abre mas sem câmera | Está em `http://`; o Certbot não redirecionou |
| Entra e cai na hora | `proxy_read_timeout` baixo — o modelo já vem com 3600s |
| Chamada sem tradução | Chave ausente ou inválida: `journalctl -u babel-tower -n 40` |

---

## O que muda em relação a hoje

| | Túnel no seu PC | Oracle São Paulo |
|---|---|---|
| Endereço | aleatório, muda sempre | fixo, seu domínio |
| Precisa do PC ligado | sim | não |
| Custo | zero | zero |
| Latência | a melhor possível | praticamente igual |

A tradução continua saindo da sua chave do Gemini, com a mesma camada gratuita
e a mesma ressalva: no plano gratuito os dados são usados para melhorar os
produtos do Google.
