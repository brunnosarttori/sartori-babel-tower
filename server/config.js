import { loadEnv, ROOT } from './env.js';
import { setLogLevel } from './log.js';

loadEnv();

function num(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function lista(name) {
  const raw = process.env[name];
  if (!raw) return [];
  return raw.split(',').map((x) => x.trim()).filter(Boolean);
}

function bool(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  return /^(1|true|yes|on)$/i.test(raw.trim());
}

export const config = {
  root: ROOT,

  http: {
    port: num('PORT', 8080),
    host: process.env.HOST || '0.0.0.0'
  },

  gemini: {
    apiKey: process.env.GEMINI_API_KEY || '',
    model: process.env.GEMINI_LIVE_MODEL || 'gemini-3.5-live-translate-preview',
    host: process.env.GEMINI_LIVE_HOST || 'generativelanguage.googleapis.com',
    path:
      process.env.GEMINI_LIVE_PATH ||
      '/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent',
    // 'audio' (formato atual) ou 'mediaChunks' (compatibilidade)
    realtimeAudioFormat: process.env.GEMINI_REALTIME_AUDIO_FORMAT || 'audio',
    echoTargetLanguage: bool('GEMINI_ECHO_TARGET_LANGUAGE', false),
    // Vazio = replicacao instantanea da voz de cada falante (padrao do modelo).
    voiceName: process.env.GEMINI_VOICE_NAME || ''
  },

  // Especificacao de audio fixada pela documentacao do modelo.
  audio: {
    inputSampleRate: 16000,   // PCM 16 bits mono little-endian
    outputSampleRate: 24000,  // PCM 16 bits mono little-endian
    chunkMs: 100              // tamanho recomendado para equilibrar throughput e latencia
  },

  room: {
    maxParticipants: num('MAX_PARTICIPANTS', 4),
    maxTranslationSessions: num('MAX_TRANSLATION_SESSIONS', 12),
    idleTimeoutMs: num('SESSION_IDLE_TIMEOUT_MS', 120000)
  },

  security: {
    /**
     * Origens que podem falar com este servidor, separadas por virgula.
     * Aceita origem completa (https://app.exemplo.com), so o host
     * (app.exemplo.com, que vale para http e https) e curinga de subdominio
     * (*.exemplo.com).
     *
     * Vazio nao significa "liberado": significa "mesma origem que serviu a
     * pagina, mais localhost, mais a rede local, mais o tunel do Cloudflare".
     * E o que o uso local precisa, sem exigir configuracao de ninguem.
     */
    allowedOrigins: lista('ALLOWED_ORIGINS'),

    /** Com 1, SO a lista acima vale: nem mesma origem, nem tunel, nem sem Origin. */
    strictOrigin: bool('STRICT_ORIGIN', false),

    /** Requisicao sem cabecalho Origin (curl, script, npm run check). */
    allowNoOrigin: bool('ALLOW_NO_ORIGIN', true),

    /** Com 1, /api/* responde Access-Control-Allow-Origin: *. Pense duas vezes. */
    publicApi: bool('PUBLIC_API', false),

    /**
     * Ligue SO quando houver um proxy de verdade na frente (Nginx, Cloudflare).
     * Sem proxy, X-Forwarded-For e um campo que o atacante escolhe, e todo
     * limite por IP vira decorativo.
     */
    trustProxy: bool('TRUST_PROXY', false),

    /** HSTS so e enviado em requisicao HTTPS; aqui da para desligar de vez. */
    hsts: bool('ENABLE_HSTS', true),

    /** /api/health devolve contagem de salas e participantes. Fechado por padrao. */
    exposeHealth: bool('EXPOSE_HEALTH', false),

    /** Origens extras para connect-src do CSP (relay em outro dominio). */
    extraConnectSrc: lista('EXTRA_CONNECT_SRC'),

    httpPorMinuto: num('HTTP_RATE_PER_MIN', 180),
    wsPorMinuto: num('WS_CONNECTS_PER_MIN', 30),
    socketsPorIp: num('MAX_SOCKETS_PER_IP', 8),
    maxSalas: num('MAX_ROOMS', 50)
  },

  logLevel: process.env.LOG_LEVEL || 'info'
};

setLogLevel(config.logLevel);

export function assertConfigured() {
  if (!config.gemini.apiKey) {
    throw new Error(
      'GEMINI_API_KEY ausente. Copie .env.example para .env e preencha a chave do Google AI Studio.'
    );
  }
}
