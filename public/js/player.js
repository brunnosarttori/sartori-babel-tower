/**
 * Reproducao do audio traduzido.
 *
 * Um no de reproducao por falante, cada um com seu proprio ganho. Assim duas
 * pessoas podem falar ao mesmo tempo sem que suas traducoes se embaralhem num
 * unico buffer, e o volume pode ser ajustado por participante.
 */
/**
 * No iPhone, o Web Audio sai pelo canal de "toque", que o botão lateral de
 * silencioso corta. Numa videochamada isso significa que a tradução
 * simplesmente não é ouvida, sem nenhum erro visível. A saída de um elemento
 * <audio> com playsinline usa o canal de mídia, que ignora aquele botão.
 *
 * O desvio custa um pouco de latência, então só é aplicado onde é necessário.
 */
function precisaElementoDeMidia() {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) ||
    // iPadOS se apresenta como Mac; o toque é o que o entrega.
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return ios;
}

export class TranslatedAudioPlayer {
  constructor({ sampleRate = 24000, prerollMs = 120, sinkElement = null } = {}) {
    this.sampleRate = sampleRate;
    this.prerollMs = prerollMs;
    this.context = null;
    this.master = null;
    this.ready = null;
    this.nodes = new Map();      // speakerId -> { node, gain, bufferMs }  (traduzido)
    this.originais = new Map();  // speakerId -> { source, gain }          (voz original)
    this.onBufferChange = null;
    this.sinkElement = sinkElement;
    this.usandoElemento = false;
  }

  async init() {
    if (this.ready) return this.ready;
    this.ready = (async () => {
      this.context = new AudioContext({
        sampleRate: this.sampleRate,
        latencyHint: 'interactive'
      });
      await this.context.audioWorklet.addModule('/worklets/player-worklet.js');
      this.master = this.context.createGain();
      this.master.gain.value = 1;

      // Barramento separado para a voz original que chega pelo WebRTC.
      // Ela não pode ficar no <video>: o iOS ignora element.volume, então o
      // original tocaria sempre a todo volume por cima da tradução.
      this.originalMaster = this.context.createGain();
      this.originalMaster.gain.value = 0.15;

      if (this.sinkElement && precisaElementoDeMidia()) {
        const destino = this.context.createMediaStreamDestination();
        this.master.connect(destino);
        this.originalMaster.connect(destino);
        this.sinkElement.srcObject = destino.stream;
        this.usandoElemento = true;
      } else {
        this.master.connect(this.context.destination);
        this.originalMaster.connect(this.context.destination);
      }
    })();
    return this.ready;
  }

  /** Autoplay só libera depois de um gesto do usuário; chamamos no clique de entrar. */
  async resume() {
    if (this.context?.state === 'suspended') await this.context.resume();
    if (this.usandoElemento && this.sinkElement) {
      try {
        await this.sinkElement.play();
      } catch (err) {
        console.warn('[player] o elemento de áudio não iniciou:', err.name);
      }
    }
  }

  async channelFor(speakerId) {
    await this.init();
    let channel = this.nodes.get(speakerId);
    if (channel) return channel;

    const node = new AudioWorkletNode(this.context, 'player-processor', {
      numberOfInputs: 0,
      numberOfOutputs: 1,
      outputChannelCount: [1],
      processorOptions: { prerollMs: this.prerollMs, bufferSeconds: 12 }
    });
    const gain = this.context.createGain();
    gain.gain.value = 1;
    node.connect(gain);
    gain.connect(this.master);

    channel = { node, gain, bufferMs: 0 };
    node.port.onmessage = (event) => {
      if (event.data?.type !== 'buffer') return;
      channel.bufferMs = event.data.ms;
      this.onBufferChange?.(speakerId, event.data);
    };

    this.nodes.set(speakerId, channel);
    return channel;
  }

  async push(speakerId, int16) {
    const channel = await this.channelFor(speakerId);
    channel.node.port.postMessage({ type: 'pcm', pcm: int16 }, [int16.buffer]);
  }

  setVolume(speakerId, value) {
    const channel = this.nodes.get(speakerId);
    if (!channel) return;
    channel.gain.gain.setTargetAtTime(value, this.context.currentTime, 0.02);
  }

  /**
   * Passa a voz original de um participante pelo grafo de áudio.
   *
   * O <video> correspondente deve ficar mudo: quem toca o som é este caminho.
   * Chrome exige que o stream continue preso a um elemento de mídia para as
   * amostras fluírem, por isso mudamos o elemento em vez de limpá-lo.
   */
  async attachOriginal(speakerId, stream) {
    await this.init();
    if (stream.getAudioTracks().length === 0) return;
    this.detachOriginal(speakerId);

    const source = this.context.createMediaStreamSource(stream);
    const gain = this.context.createGain();
    gain.gain.value = 1;
    source.connect(gain);
    gain.connect(this.originalMaster);
    this.originais.set(speakerId, { source, gain });
  }

  detachOriginal(speakerId) {
    const canal = this.originais.get(speakerId);
    if (!canal) return;
    try { canal.source.disconnect(); canal.gain.disconnect(); } catch { /* já solto */ }
    this.originais.delete(speakerId);
  }

  /** Volume de todas as vozes originais, de 0 a 1. */
  setOriginalVolume(value) {
    if (!this.originalMaster) return;
    this.originalMaster.gain.setTargetAtTime(value, this.context.currentTime, 0.02);
  }

  setMasterVolume(value) {
    if (!this.master) return;
    this.master.gain.setTargetAtTime(value, this.context.currentTime, 0.02);
  }

  drop(speakerId) {
    this.detachOriginal(speakerId);
    const channel = this.nodes.get(speakerId);
    if (!channel) return;
    channel.node.port.postMessage({ type: 'flush' });
    channel.node.disconnect();
    channel.gain.disconnect();
    this.nodes.delete(speakerId);
  }

  async close() {
    for (const id of [...this.nodes.keys()]) this.drop(id);
    await this.context?.close();
    this.context = null;
    this.ready = null;
  }
}
