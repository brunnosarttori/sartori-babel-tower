import { C2S, BIN_MIC_AUDIO, encodeAudioFrame, decodeAudioFrame } from './protocol.js';

/**
 * Conexao com o servidor: sinalizacao, legendas e o caminho de audio.
 * Reconecta sozinha, porque uma chamada que cai por um soluco de rede e pior
 * que uma que demora meio segundo a mais para voltar.
 */
export class SignalClient extends EventTarget {
  constructor(url) {
    super();
    this.url = url;
    this.socket = null;
    this.selfId = null;
    this.joinPayload = null;
    this.retries = 0;
    this.closedByUs = false;
    this.rtt = null;
    this._pingTimer = null;
  }

  connect() {
    this.closedByUs = false;
    const socket = new WebSocket(this.url);
    socket.binaryType = 'arraybuffer';
    this.socket = socket;

    socket.onopen = () => {
      this.retries = 0;
      this.dispatchEvent(new Event('open'));
      if (this.joinPayload) this.send({ type: C2S.JOIN, ...this.joinPayload });
      this._pingTimer = setInterval(() => this.send({ type: C2S.PING, t: Date.now() }), 5000);
    };

    socket.onmessage = (event) => {
      if (typeof event.data !== 'string') {
        const frame = decodeAudioFrame(event.data);
        if (frame) {
          this.dispatchEvent(new CustomEvent('audio', { detail: frame }));
        }
        return;
      }
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      if (msg.type === 'pong') {
        this.rtt = Date.now() - msg.t;
        this.dispatchEvent(new CustomEvent('rtt', { detail: this.rtt }));
        return;
      }
      if (msg.type === 'welcome') this.selfId = msg.selfId;
      this.dispatchEvent(new CustomEvent('message', { detail: msg }));
    };

    socket.onclose = () => {
      clearInterval(this._pingTimer);
      this.dispatchEvent(new Event('close'));
      if (this.closedByUs) return;
      const delay = Math.min(500 * 2 ** this.retries, 6000);
      this.retries += 1;
      setTimeout(() => this.connect(), delay);
    };

    socket.onerror = () => {
      this.dispatchEvent(new Event('socket-error'));
    };
  }

  join({ roomId, name, language }) {
    this.joinPayload = { roomId, name, language };
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.send({ type: C2S.JOIN, ...this.joinPayload });
    }
  }

  send(payload) {
    if (this.socket?.readyState !== WebSocket.OPEN) return;
    this.socket.send(JSON.stringify(payload));
  }

  sendAudio(int16) {
    if (this.socket?.readyState !== WebSocket.OPEN || !this.selfId) return;
    // bufferedAmount alto significa que a rede nao da conta: descartar e melhor
    // que acumular um atraso que nunca se recupera numa conversa ao vivo.
    if (this.socket.bufferedAmount > 256 * 1024) return;
    this.socket.send(encodeAudioFrame(BIN_MIC_AUDIO, this.selfId, int16));
  }

  close() {
    this.closedByUs = true;
    clearInterval(this._pingTimer);
    this.socket?.close(1000, 'saida');
  }
}
