/**
 * Politica de origem, CORS, cabecalhos de seguranca e redacao de segredos.
 *
 * Tudo aqui e feito a mao, sem dependencia nova: o projeto continua com uma
 * unica dependencia (ws), que e o que torna o deploy trivial.
 */
import { config } from './config.js';

/* ------------------------------------------------------------------ *
 * IP do cliente
 * ------------------------------------------------------------------ */

/**
 * X-Forwarded-For e um cabecalho que QUALQUER cliente pode enviar. Confiar
 * nele sem proxy na frente entrega de bandeja a evasao de qualquer limite por
 * IP: basta mandar um XFF diferente a cada requisicao. Por isso so olhamos o
 * cabecalho quando TRUST_PROXY=1, que e responsabilidade de quem faz o deploy.
 */
export function clientIp(req) {
  if (config.security.trustProxy) {
    const xff = req.headers['x-forwarded-for'];
    if (typeof xff === 'string' && xff.length) {
      // O primeiro da lista e o cliente original; os demais sao proxies.
      const first = xff.split(',')[0].trim();
      if (first) return first;
    }
  }
  return req.socket?.remoteAddress || 'desconhecido';
}

/** Verdadeiro quando a requisicao chegou por HTTPS (direto ou via proxy). */
export function isHttps(req) {
  if (req.socket?.encrypted) return true;
  if (!config.security.trustProxy) return false;
  return String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
}

/* ------------------------------------------------------------------ *
 * Origem
 * ------------------------------------------------------------------ */

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\]|::1|0\.0\.0\.0)$/i;
// Faixas privadas: a chamada na rede de casa ou do escritorio.
const LAN = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/;
// O tunel rapido do Cloudflare sorteia um subdominio novo a cada execucao,
// entao nao da para listar o endereco: o que e estavel e o dominio pai.
const TUNEL = /^[a-z0-9-]+\.trycloudflare\.com$/i;

function hostDe(origin) {
  try {
    const u = new URL(origin);
    return { host: u.hostname, porta: u.port, completo: u.host, protocolo: u.protocol };
  } catch {
    return null;
  }
}

/** Compara uma origem com um padrao da lista: exato ou *.dominio.com. */
function casa(padrao, origem) {
  const p = padrao.trim().toLowerCase();
  if (!p) return false;
  if (p === '*') return true;

  const o = origem.toLowerCase();
  if (p.startsWith('*.')) {
    const sufixo = p.slice(1); // ".dominio.com"
    const alvo = hostDe(o);
    if (!alvo) return false;
    return alvo.host.endsWith(sufixo) && alvo.host.length > sufixo.length;
  }
  // Sem esquema na configuracao: compara so o host, aceitando http e https.
  if (!p.includes('://')) {
    const alvo = hostDe(o);
    return Boolean(alvo) && (alvo.host === p || alvo.completo === p);
  }
  return o.replace(/\/$/, '') === p.replace(/\/$/, '');
}

/**
 * Decide se uma origem pode falar com este servidor.
 *
 * O padrao, sem nenhuma configuracao, e: mesma origem que serviu a pagina,
 * mais localhost, mais a rede local, mais o tunel do Cloudflare. Isso cobre o
 * uso pretendido (iniciar.bat) sem exigir que ninguem configure nada, e ja
 * barra o cenario que motiva a checagem: um site qualquer na internet abrindo
 * uma conexao com o seu relay pelo navegador de quem o visita.
 *
 * Com ALLOWED_ORIGINS preenchido, a lista entra como permissao adicional.
 * Com STRICT_ORIGIN=1, SO a lista vale.
 *
 * Limite honesto desta defesa: ela so vale para navegador. Quem usa um cliente
 * proprio escolhe o cabecalho Origin que quiser, ou nao manda nenhum. O que
 * contem abuso de fato e o limite de taxa, logo abaixo, e o nome secreto da
 * sala.
 */
export function origemPermitida(origin, hostHeader) {
  const lista = config.security.allowedOrigins;

  if (!origin) {
    // Sem Origin nao ha navegador no meio (curl, script, teste). Nao e vetor
    // de CSWSH, porque nao existe sessao de vitima para ser carona.
    return config.security.allowNoOrigin && !config.security.strictOrigin;
  }

  for (const padrao of lista) {
    if (casa(padrao, origin)) return true;
  }
  if (config.security.strictOrigin) return false;

  const alvo = hostDe(origin);
  if (!alvo) return false;

  if (hostHeader && alvo.completo.toLowerCase() === String(hostHeader).toLowerCase()) return true;
  if (LOCAL.test(alvo.host)) return true;
  if (LAN.test(alvo.host)) return true;
  if (TUNEL.test(alvo.host)) return true;

  return false;
}

/* ------------------------------------------------------------------ *
 * CORS
 * ------------------------------------------------------------------ */

/**
 * Responde o CORS das rotas /api/*.
 * Devolve true quando ja encerrou a resposta (preflight ou origem negada).
 */
export function aplicarCors(req, res) {
  const origin = req.headers.origin;

  if (config.security.publicApi) {
    // So com PUBLIC_API=1, declarado por quem faz o deploy.
    res.setHeader('Access-Control-Allow-Origin', '*');
  } else if (origin && origemPermitida(origin, req.headers.host)) {
    // Ecoar a origem especifica, nunca '*'. O Vary e obrigatorio: sem ele um
    // cache intermediario serve a resposta de uma origem para outra.
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  } else if (origin) {
    res.setHeader('Vary', 'Origin');
    if (req.method === 'OPTIONS') {
      res.writeHead(403).end();
      return true;
    }
    // Sem o cabecalho de permissao, o navegador ja descarta a resposta.
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
  res.setHeader('Access-Control-Max-Age', '600');

  if (req.method === 'OPTIONS') {
    res.writeHead(204).end();
    return true;
  }
  return false;
}

/* ------------------------------------------------------------------ *
 * Cabecalhos de seguranca
 * ------------------------------------------------------------------ */

export function aplicarCabecalhos(req, res) {
  const host = String(req.headers.host || '').replace(/[^\w.:\[\]-]/g, '');
  const extra = config.security.extraConnectSrc.join(' ');

  // A pagina nao tem script nem estilo inline, nenhum CDN e nenhuma imagem
  // externa, entao a politica pode ser apertada de verdade.
  //   media-src blob:  -> o modo de teste e o download do historico
  //   connect-src ws   -> o WebSocket de sinalizacao, no mesmo host
  const csp = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data: blob:",
    "media-src 'self' blob:",
    "worker-src 'self' blob:",
    `connect-src 'self'${host ? ` ws://${host} wss://${host}` : ''}${extra ? ` ${extra}` : ''}`
  ].join('; ');

  res.setHeader('Content-Security-Policy', csp);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  // A chamada PRECISA de camera e microfone nesta origem; o resto fica fechado.
  res.setHeader(
    'Permissions-Policy',
    'camera=(self), microphone=(self), display-capture=(self), geolocation=(), payment=(), usb=()'
  );
  res.removeHeader?.('X-Powered-By');

  // HSTS so faz sentido sobre HTTPS. Mandar em http://localhost ensinaria o
  // navegador a recusar o proprio localhost depois, e isso e dificil de desfazer.
  if (isHttps(req) && config.security.hsts) {
    res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
  }
}

/* ------------------------------------------------------------------ *
 * Redacao de segredos
 * ------------------------------------------------------------------ */

// Formato das chaves do Google AI Studio, para pegar tambem uma chave que
// nao seja a nossa (de um log colado, de um erro de terceiro).
const PADRAO_CHAVE = /AIza[0-9A-Za-z_-]{20,}/g;
const PADRAO_QUERY = /([?&](?:key|api_key|access_token)=)[^&\s"']+/gi;

/**
 * Remove segredos de qualquer texto antes de ele virar log ou mensagem.
 * Usada no logger, entao vale para o processo inteiro.
 */
export function redigir(valor) {
  if (typeof valor !== 'string') return valor;
  let saida = valor;
  const chave = config.gemini.apiKey;
  if (chave && chave.length > 8) saida = saida.split(chave).join('<CHAVE-REDIGIDA>');
  saida = saida.replace(PADRAO_CHAVE, '<CHAVE-REDIGIDA>');
  saida = saida.replace(PADRAO_QUERY, '$1<REDIGIDO>');
  return saida;
}
