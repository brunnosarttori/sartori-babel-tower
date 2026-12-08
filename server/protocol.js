/**
 * Protocolo do WebSocket entre navegador e servidor.
 *
 * Mensagens de controle trafegam como JSON (texto).
 * Audio trafega como frame BINARIO com um cabecalho curto, para evitar o custo
 * de base64 no caminho de menor latencia.
 *
 * Layout do frame binario:
 *   byte 0      : tipo (1 = audio de entrada do microfone, 2 = audio traduzido)
 *   byte 1      : tamanho do campo "id" em bytes (ASCII)
 *   bytes 2..n  : id (participante de origem, ASCII)
 *   bytes n+1.. : PCM 16 bits little-endian
 */

export const BIN_MIC_AUDIO = 1;
export const BIN_TRANSLATED_AUDIO = 2;

// Cliente -> servidor
export const C2S = {
  JOIN: 'join',
  LEAVE: 'leave',
  SET_LANGUAGE: 'set-language',
  SIGNAL: 'signal',          // SDP e ICE do WebRTC
  SPEAKING: 'speaking',      // deteccao local de voz
  PING: 'ping'
};

// Servidor -> cliente
export const S2C = {
  WELCOME: 'welcome',
  ROOM_STATE: 'room-state',
  PEER_JOINED: 'peer-joined',
  PEER_LEFT: 'peer-left',
  SIGNAL: 'signal',
  SPEAKING: 'speaking',
  TRANSCRIPT: 'transcript',  // legenda original ou traduzida
  SESSION_STATE: 'session-state',
  METRICS: 'metrics',
  ERROR: 'error',
  PONG: 'pong'
};

export function encodeAudioFrame(type, id, pcmBuffer) {
  const idBytes = Buffer.from(id, 'ascii');
  const header = Buffer.alloc(2 + idBytes.length);
  header[0] = type;
  header[1] = idBytes.length;
  idBytes.copy(header, 2);
  return Buffer.concat([header, pcmBuffer]);
}

export function decodeAudioFrame(buffer) {
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  if (buf.length < 2) return null;
  const type = buf[0];
  const idLength = buf[1];
  if (buf.length < 2 + idLength) return null;
  const id = buf.toString('ascii', 2, 2 + idLength);
  const pcm = buf.subarray(2 + idLength);
  return { type, id, pcm };
}
