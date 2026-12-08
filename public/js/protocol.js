/** Espelho do protocolo do servidor. Mantenha os dois arquivos em sincronia. */
export const BIN_MIC_AUDIO = 1;
export const BIN_TRANSLATED_AUDIO = 2;

export const C2S = {
  JOIN: 'join',
  LEAVE: 'leave',
  SET_LANGUAGE: 'set-language',
  SIGNAL: 'signal',
  SPEAKING: 'speaking',
  PING: 'ping'
};

export const S2C = {
  WELCOME: 'welcome',
  ROOM_STATE: 'room-state',
  PEER_JOINED: 'peer-joined',
  PEER_LEFT: 'peer-left',
  SIGNAL: 'signal',
  SPEAKING: 'speaking',
  TRANSCRIPT: 'transcript',
  SESSION_STATE: 'session-state',
  METRICS: 'metrics',
  ERROR: 'error',
  PONG: 'pong'
};

const encoder = new TextEncoder();
const decoder = new TextDecoder('ascii');

export function encodeAudioFrame(type, id, int16) {
  const idBytes = encoder.encode(id);
  const out = new Uint8Array(2 + idBytes.length + int16.byteLength);
  out[0] = type;
  out[1] = idBytes.length;
  out.set(idBytes, 2);
  out.set(new Uint8Array(int16.buffer, int16.byteOffset, int16.byteLength), 2 + idBytes.length);
  return out;
}

export function decodeAudioFrame(arrayBuffer) {
  const view = new Uint8Array(arrayBuffer);
  if (view.length < 2) return null;
  const type = view[0];
  const idLength = view[1];
  if (view.length < 2 + idLength) return null;
  const id = decoder.decode(view.subarray(2, 2 + idLength));
  const payload = view.subarray(2 + idLength);
  // Copia para garantir alinhamento de 2 bytes antes de ler como Int16.
  const copy = new Uint8Array(payload.length);
  copy.set(payload);
  return { type, id, pcm: new Int16Array(copy.buffer) };
}
