import { EventEmitter } from 'node:events';
import WebSocket from 'ws';
import { config } from './config.js';
import { logger } from './log.js';
import { labelOf } from './languages.js';

const log = logger('translator');

const STATE = {
  IDLE: 'idle',
  CONNECTING: 'connecting',
  READY: 'ready',
  CLOSED: 'closed',
  FAILED: 'failed'
};

/**
 * Uma sessao de traducao ao vivo: um falante, um idioma de destino.
 *
 * Fala-se com o Live API por WebSocket bruto em vez do SDK por tres motivos:
 *  - translationConfig e documentado para a mensagem de setup bruta, entao nao
 *    dependemos de uma versao especifica do SDK expor o campo;
 *  - o projeto fica com uma unica dependencia, o que importa em hospedagem
 *    compartilhada;
 *  - temos controle total sobre o momento exato de cada envio, que e onde a
 *    latencia e ganha ou perdida.
 */
export class TranslationSession extends EventEmitter {
  /**
   * @param {object} options
   * @param {string} options.id            identificador legivel, usado em log
   * @param {string} options.sourceHint    idioma declarado pelo falante (so para o prompt)
   * @param {string} options.targetLanguage codigo BCP-47 de destino
   * @param {string} [options.systemInstruction] instrucao de dominio opcional
   */
  constructor({ id, sourceHint, targetLanguage, systemInstruction }) {
    super();
    this.id = id;
    this.sourceHint = sourceHint;
    this.targetLanguage = targetLanguage;
    this.customInstruction = systemInstruction || '';

    this.state = STATE.IDLE;
    this.ws = null;
    this.pending = [];           // audio capturado antes do setupComplete
    this.closedByUs = false;
    this.retries = 0;
    this.lastAudioSentAt = 0;
    this.speechStartedAt = 0;
    this.lastActivityAt = Date.now();

    this.metrics = {
      firstAudioLatencyMs: null,
      lastFirstAudioLatencyMs: null,
      samples: [],
      bytesIn: 0,
      bytesOut: 0,
      reconnects: 0
    };

    this._idleTimer = null;

    // Um EventEmitter sem ouvinte de 'error' LANCA quando 'error' e emitido,
    // e uma excecao nao tratada derruba o processo inteiro. Como o emissor
    // aqui e um socket de rede, qualquer oscilacao na conexao com o Google
    // viraria queda do servidor e fim de todas as chamadas em andamento.
    // Este ouvinte vazio existe so para que isso nunca aconteca; quem precisa
    // tratar de verdade escuta 'fatal'.
    this.on('error', () => {});
  }

  get isReady() {
    return this.state === STATE.READY && this.ws?.readyState === WebSocket.OPEN;
  }

  /** Instrucao de sistema: so orienta a traducao, nunca pede outra tarefa. */
  buildSystemInstruction() {
    const target = labelOf(this.targetLanguage);
    const source = this.sourceHint ? labelOf(this.sourceHint) : null;
    const parts = [
      `Voce esta interpretando uma videochamada ao vivo${source ? ` do ${source}` : ''} para ${target}.`,
      'Mantenha o registro natural e coloquial de uma conversa entre duas pessoas.',
      'Preserve nomes proprios, nomes de produtos e siglas sem traduzir.',
      'Leia numeros, valores e datas por extenso no idioma de destino.'
    ];
    if (this.customInstruction) parts.push(this.customInstruction);
    return parts.join(' ');
  }

  connect() {
    if (this.state === STATE.CONNECTING || this.state === STATE.READY) return;
    this.closedByUs = false;
    this.state = STATE.CONNECTING;

    // A chave vai no cabecalho x-goog-api-key, nao na query string.
    // Motivo: a URL de um WebSocket aparece no objeto de erro do ws (err.target.url),
    // em rastreamento de pilha e em qualquer log de proxy pelo caminho. Chave em
    // cabecalho nao vira texto de log por acidente. Testado contra o endpoint real:
    // as duas formas completam o setup, entao nao se perde nada.
    const url = `wss://${config.gemini.host}${config.gemini.path}`;

    log.debug(`[${this.id}] conectando -> ${this.targetLanguage}`);

    const ws = new WebSocket(url, {
      handshakeTimeout: 15000,
      headers: { 'x-goog-api-key': config.gemini.apiKey }
    });
    this.ws = ws;

    ws.on('open', () => {
      // translationConfig e speechConfig ficam DENTRO de generationConfig.
      // Coloca-los no topo do setup faz a API fechar o socket com 1007 e
      // "Unknown name translationConfig at 'setup'".
      const generationConfig = {
        responseModalities: ['AUDIO'],
        translationConfig: {
          targetLanguageCode: this.targetLanguage,
          echoTargetLanguage: config.gemini.echoTargetLanguage
        }
      };

      // Sem voiceName o modelo clona a voz de quem fala. Com voiceName, toda a
      // sessao sai na mesma voz: mais estavel em chamadas longas, mas perde a
      // distincao entre falantes.
      if (config.gemini.voiceName) {
        generationConfig.speechConfig = {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: config.gemini.voiceName }
          }
        };
      }

      const setup = {
        setup: {
          model: `models/${config.gemini.model}`,
          generationConfig,
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction: { parts: [{ text: this.buildSystemInstruction() }] }
        }
      };
      ws.send(JSON.stringify(setup));
    });

    ws.on('message', (data) => this._onMessage(data));

    ws.on('error', (err) => {
      // So a mensagem, nunca o objeto: err.target guarda a URL do socket.
      log.error(`[${this.id}] erro de socket:`, err.message);
      this.emit('socket-error', { message: err.message });
    });

    ws.on('close', (code, reasonBuf) => {
      const reason = reasonBuf?.toString() || '';
      const wasReady = this.state === STATE.READY;
      this.state = STATE.CLOSED;
      this.ws = null;
      log.debug(`[${this.id}] socket fechado code=${code} ${reason}`);
      this.emit('closed', { code, reason });

      if (this.closedByUs) return;

      // 1007/1008 normalmente indicam setup invalido: reconectar so repete o erro.
      if (code === 1007 || code === 1008) {
        this.state = STATE.FAILED;
        // O texto detalhado fica no log do servidor; para cima vai so o codigo,
        // porque 'fatal' acaba virando mensagem na tela de todo mundo na sala.
        log.error(`[${this.id}] Live API rejeitou a sessao (${code}): ${reason}`);
        this.emit('fatal', { code: 'setup-rejeitado', status: code });
        return;
      }
      this._scheduleReconnect(wasReady);
    });
  }

  _scheduleReconnect(wasReady) {
    if (this.retries >= 5) {
      this.state = STATE.FAILED;
      log.error(`[${this.id}] desistindo apos 5 tentativas de reconexao`);
      this.emit('fatal', { code: 'sem-reconexao', status: null });
      return;
    }
    const delay = Math.min(500 * 2 ** this.retries, 8000);
    this.retries += 1;
    if (wasReady) this.metrics.reconnects += 1;
    log.warn(`[${this.id}] reconectando em ${delay}ms (tentativa ${this.retries})`);
    setTimeout(() => {
      if (!this.closedByUs) this.connect();
    }, delay);
  }

  _onMessage(data) {
    let msg;
    try {
      msg = JSON.parse(data.toString('utf8'));
    } catch {
      log.warn(`[${this.id}] mensagem nao-JSON ignorada`);
      return;
    }

    if (msg.setupComplete) {
      this.state = STATE.READY;
      this.retries = 0;
      log.info(`[${this.id}] sessao pronta -> ${this.targetLanguage}`);
      this.emit('ready');
      const queued = this.pending;
      this.pending = [];
      for (const chunk of queued) this.sendAudio(chunk);
      return;
    }

    if (msg.goAway) {
      log.warn(`[${this.id}] servidor sinalizou goAway, preparando reconexao`);
      return;
    }

    const sc = msg.serverContent;
    if (!sc) return;

    if (sc.inputTranscription?.text) {
      this.lastActivityAt = Date.now();
      this.emit('transcript', {
        kind: 'source',
        text: sc.inputTranscription.text,
        language: this.sourceHint || null,
        final: Boolean(sc.inputTranscription.finished)
      });
    }

    if (sc.outputTranscription?.text) {
      this.emit('transcript', {
        kind: 'target',
        text: sc.outputTranscription.text,
        language: this.targetLanguage,
        final: Boolean(sc.outputTranscription.finished)
      });
    }

    const parts = sc.modelTurn?.parts;
    if (Array.isArray(parts)) {
      for (const part of parts) {
        const inline = part.inlineData;
        if (!inline?.data) continue;
        const pcm = Buffer.from(inline.data, 'base64');
        this.metrics.bytesOut += pcm.length;

        if (this.speechStartedAt) {
          const latency = Date.now() - this.speechStartedAt;
          this.speechStartedAt = 0;
          this.metrics.lastFirstAudioLatencyMs = latency;
          this.metrics.samples.push(latency);
          if (this.metrics.samples.length > 50) this.metrics.samples.shift();
          this.metrics.firstAudioLatencyMs = Math.round(
            this.metrics.samples.reduce((a, b) => a + b, 0) / this.metrics.samples.length
          );
          this.emit('latency', { lastMs: latency, avgMs: this.metrics.firstAudioLatencyMs });
        }

        this.emit('audio', pcm);
      }
    }

    if (sc.turnComplete) this.emit('turn-complete');
    if (sc.interrupted) this.emit('interrupted');
  }

  /**
   * Envia um bloco de PCM 16 bits 16kHz mono.
   * Se a sessao ainda nao completou o setup, o audio fica numa fila curta para
   * que as primeiras palavras do falante nao sejam perdidas.
   */
  sendAudio(pcm) {
    this.lastActivityAt = Date.now();
    this.metrics.bytesIn += pcm.length;

    const now = Date.now();
    // Inicio de uma nova fala: usado para medir o tempo ate o primeiro audio traduzido.
    if (!this.speechStartedAt && now - this.lastAudioSentAt > 400) {
      this.speechStartedAt = now;
    }
    this.lastAudioSentAt = now;

    if (!this.isReady) {
      if (this.state === STATE.IDLE || this.state === STATE.CLOSED) this.connect();
      this.pending.push(pcm);
      // No maximo ~2s de audio em espera; alem disso o atraso ja seria pior que a perda.
      const maxChunks = Math.ceil(2000 / config.audio.chunkMs);
      if (this.pending.length > maxChunks) this.pending.shift();
      return;
    }

    const base64 = pcm.toString('base64');
    const mimeType = `audio/pcm;rate=${config.audio.inputSampleRate}`;
    const payload =
      config.gemini.realtimeAudioFormat === 'mediaChunks'
        ? { realtimeInput: { mediaChunks: [{ mimeType, data: base64 }] } }
        : { realtimeInput: { audio: { mimeType, data: base64 } } };

    try {
      this.ws.send(JSON.stringify(payload));
    } catch (err) {
      log.error(`[${this.id}] falha ao enviar audio:`, err.message);
    }
  }

  close() {
    this.closedByUs = true;
    clearTimeout(this._idleTimer);
    this.pending = [];
    if (this.ws) {
      try {
        this.ws.close(1000, 'sessao encerrada');
      } catch { /* socket ja morto */ }
      this.ws = null;
    }
    this.state = STATE.CLOSED;
    this.emit('disposed');
  }

  isIdle(now = Date.now()) {
    return now - this.lastActivityAt > config.room.idleTimeoutMs;
  }
}

export { STATE as TRANSLATION_STATE };
