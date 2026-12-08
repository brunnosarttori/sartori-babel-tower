/**
 * Captura do microfone e entrega de blocos PCM 16 kHz prontos para o Live API.
 */
export class MicCapture extends EventTarget {
  constructor({ frameMs = 100, sampleRate = 16000 } = {}) {
    super();
    this.frameMs = frameMs;
    this.sampleRate = sampleRate;
    this.context = null;
    this.node = null;
    this.source = null;
    this.stream = null;
    this.muted = false;
  }

  /**
   * @param {MediaStream} stream o mesmo stream usado no WebRTC, para que o
   *   navegador aplique cancelamento de eco uma unica vez.
   */
  async start(stream) {
    this.stream = stream;

    // Criar o contexto ja em 16 kHz deixa a reamostragem a cargo do navegador,
    // que faz isso em codigo nativo e sem custo perceptivel de latencia.
    this.context = new AudioContext({
      sampleRate: this.sampleRate,
      latencyHint: 'interactive'
    });

    // iOS normalmente ignora o sampleRate pedido e entrega 48 kHz. Não é
    // problema: o worklet reamostra. Só registramos para constar.
    if (this.context.sampleRate !== this.sampleRate) {
      console.info(
        `[capture] contexto em ${this.context.sampleRate} Hz; ` +
        `o worklet converte para ${this.sampleRate} Hz.`
      );
    }

    await this.context.audioWorklet.addModule('/worklets/capture-worklet.js');

    this.source = this.context.createMediaStreamSource(stream);
    this.node = new AudioWorkletNode(this.context, 'capture-processor', {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      channelCount: 1,
      channelCountMode: 'explicit',
      processorOptions: { frameMs: this.frameMs, targetRate: this.sampleRate }
    });

    this.node.port.onmessage = (event) => {
      const data = event.data;
      if (data.type === 'frame') {
        this.dispatchEvent(new CustomEvent('frame', { detail: { pcm: data.pcm, rms: data.rms } }));
      } else if (data.type === 'level') {
        this.dispatchEvent(new CustomEvent('level', { detail: { rms: data.rms } }));
      } else if (data.type === 'info') {
        this.info = data;
        if (data.resampling) {
          console.info(`[capture] reamostrando ${data.contextRate} Hz -> ${data.targetRate} Hz`);
        }
      }
    };

    // O grafo so e processado se houver um caminho ate o destino. Um ganho zero
    // mantem o worklet rodando sem devolver a propria voz ao alto-falante.
    const silent = this.context.createGain();
    silent.gain.value = 0;
    this.source.connect(this.node);
    this.node.connect(silent);
    silent.connect(this.context.destination);

    if (this.context.state === 'suspended') await this.context.resume();
  }

  setMuted(value) {
    this.muted = Boolean(value);
    this.node?.port.postMessage({ type: 'mute', value: this.muted });
    for (const track of this.stream?.getAudioTracks() ?? []) {
      track.enabled = !this.muted;
    }
  }

  async stop() {
    this.node?.port.close?.();
    this.node?.disconnect();
    this.source?.disconnect();
    await this.context?.close();
    this.context = null;
    this.node = null;
    this.source = null;
  }
}
