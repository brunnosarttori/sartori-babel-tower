#!/usr/bin/env bash
#
# Sartori Babel Tower - instalacao num VPS Ubuntu
#
#   sudo bash deploy/instalar.sh babel.seudominio.com voce@email.com
#
# Instala Node, Nginx e o certificado, cria o servico e deixa tudo no ar.
# Pode ser rodado de novo sem estragar nada: atualiza o que mudou.

set -euo pipefail

DOMINIO="${1:-}"
EMAIL="${2:-}"
APP_DIR=/opt/babel-tower
APP_USER=babel
PORTA=8080

vermelho() { printf '\033[31m%s\033[0m\n' "$*"; }
verde()    { printf '\033[32m%s\033[0m\n' "$*"; }
passo()    { printf '\n\033[36m==> %s\033[0m\n' "$*"; }

if [[ $EUID -ne 0 ]]; then
  vermelho "Rode com sudo: sudo bash deploy/instalar.sh babel.seudominio.com voce@email.com"
  exit 1
fi

if [[ -z "$DOMINIO" || -z "$EMAIL" ]]; then
  vermelho "Uso: sudo bash deploy/instalar.sh <dominio> <email>"
  vermelho "O dominio precisa JA estar apontando para o IP desta maquina."
  exit 1
fi

ORIGEM="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

passo "Conferindo se $DOMINIO aponta para esta maquina"
IP_MAQUINA="$(curl -fsS --max-time 10 https://api.ipify.org || true)"
IP_DNS="$(getent hosts "$DOMINIO" | awk '{print $1}' | head -1 || true)"
echo "    IP da maquina: ${IP_MAQUINA:-desconhecido}"
echo "    IP do dominio: ${IP_DNS:-nao resolve}"
if [[ -n "$IP_MAQUINA" && -n "$IP_DNS" && "$IP_MAQUINA" != "$IP_DNS" ]]; then
  vermelho "O dominio nao aponta para esta maquina. O certificado vai falhar."
  vermelho "Crie um registro A de $DOMINIO para $IP_MAQUINA e espere propagar."
  read -r -p "    Continuar assim mesmo? [s/N] " resp
  [[ "${resp,,}" == "s" ]] || exit 1
fi

passo "Instalando dependencias do sistema"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq curl ca-certificates gnupg nginx rsync >/dev/null

if ! command -v node >/dev/null || [[ "$(node -v | cut -c2- | cut -d. -f1)" -lt 20 ]]; then
  passo "Instalando Node.js 22"
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null
  apt-get install -y -qq nodejs >/dev/null
fi
verde "    node $(node -v)"

passo "Abrindo as portas 80 e 443"
# A Oracle entrega a maquina com iptables fechado por dentro, alem da lista de
# seguranca da rede no painel. Esquecer de um dos dois e o motivo numero um de
# "o site nao abre" numa instancia Always Free.
if command -v ufw >/dev/null && ufw status 2>/dev/null | grep -q "Status: active"; then
  ufw allow 80/tcp  >/dev/null
  ufw allow 443/tcp >/dev/null
  verde "    ufw liberado"
else
  iptables -C INPUT -p tcp --dport 80  -j ACCEPT 2>/dev/null || iptables -I INPUT 6 -p tcp --dport 80  -j ACCEPT
  iptables -C INPUT -p tcp --dport 443 -j ACCEPT 2>/dev/null || iptables -I INPUT 6 -p tcp --dport 443 -j ACCEPT
  if command -v netfilter-persistent >/dev/null; then
    netfilter-persistent save >/dev/null 2>&1 || true
  else
    apt-get install -y -qq iptables-persistent >/dev/null 2>&1 || true
  fi
  verde "    iptables liberado"
fi
echo "    Lembre: libere 80 e 443 tambem na Security List da VCN, no painel da Oracle."

passo "Copiando a aplicacao para $APP_DIR"
id -u "$APP_USER" >/dev/null 2>&1 || useradd --system --home "$APP_DIR" --shell /usr/sbin/nologin "$APP_USER"
mkdir -p "$APP_DIR"
rsync -a --delete \
  --exclude node_modules --exclude .env --exclude logs --exclude .git \
  --exclude '*.wav' --exclude '*.mp4' \
  "$ORIGEM"/ "$APP_DIR"/
mkdir -p "$APP_DIR/logs"

passo "Configurando a chave do Gemini"
if [[ -f "$APP_DIR/.env" ]] && grep -q '^GEMINI_API_KEY=.\+' "$APP_DIR/.env"; then
  verde "    .env ja existe, mantido"
else
  cp "$APP_DIR/.env.example" "$APP_DIR/.env"
  echo "    Pegue a chave em https://aistudio.google.com/api-keys"
  read -r -s -p "    Cole a GEMINI_API_KEY (nao aparece na tela): " CHAVE
  echo
  [[ -n "$CHAVE" ]] || { vermelho "Chave vazia."; exit 1; }
  sed -i "s|^GEMINI_API_KEY=.*|GEMINI_API_KEY=${CHAVE}|" "$APP_DIR/.env"
  sed -i "s|^GEMINI_LIVE_MODEL=.*|GEMINI_LIVE_MODEL=gemini-4-live-translate|" "$APP_DIR/.env"
fi
grep -q '^PORT=' "$APP_DIR/.env" && sed -i "s|^PORT=.*|PORT=${PORTA}|" "$APP_DIR/.env" || echo "PORT=${PORTA}" >> "$APP_DIR/.env"
sed -i "s|^HOST=.*|HOST=127.0.0.1|" "$APP_DIR/.env" || true
chmod 600 "$APP_DIR/.env"

passo "Instalando dependencias da aplicacao"
cd "$APP_DIR"
npm install --omit=dev --no-audit --no-fund >/dev/null
chown -R "$APP_USER":"$APP_USER" "$APP_DIR"

passo "Criando o servico"
install -m 644 "$APP_DIR/deploy/babel-tower.service" /etc/systemd/system/babel-tower.service
systemctl daemon-reload
systemctl enable --now babel-tower >/dev/null
sleep 2
if ! systemctl is-active --quiet babel-tower; then
  vermelho "O servico nao subiu. Veja: journalctl -u babel-tower -n 40"
  exit 1
fi
verde "    babel-tower ativo"

passo "Configurando o Nginx para $DOMINIO"
sed "s|SEU_DOMINIO|$DOMINIO|g; s|SUA_PORTA|$PORTA|g" \
  "$APP_DIR/deploy/nginx.conf.modelo" > /etc/nginx/sites-available/babel-tower
ln -sf /etc/nginx/sites-available/babel-tower /etc/nginx/sites-enabled/babel-tower
rm -f /etc/nginx/sites-enabled/default
nginx -t >/dev/null
systemctl reload nginx

passo "Emitindo o certificado HTTPS"
# Sem HTTPS o navegador nao libera camera nem microfone: isto nao e opcional.
if ! command -v certbot >/dev/null; then
  apt-get install -y -qq certbot python3-certbot-nginx >/dev/null
fi
certbot --nginx -d "$DOMINIO" --non-interactive --agree-tos -m "$EMAIL" --redirect

passo "Pronto"
verde "    https://$DOMINIO"
echo
echo "    Comandos uteis:"
echo "      systemctl status babel-tower       estado do servico"
echo "      journalctl -u babel-tower -f       log ao vivo"
echo "      systemctl restart babel-tower      reiniciar"
echo "      curl -s https://$DOMINIO/api/health"
