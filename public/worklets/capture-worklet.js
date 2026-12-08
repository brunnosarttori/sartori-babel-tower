/**
 * Captura do microfone em blocos de 100 ms de PCM 16 bits, na taxa que o
 * Live API exige.
 *
 * Roda no AudioWorklet (thread de áudio) para que nem o render da interface
 * nem o coletor de lixo da thread principal atrasem o envio.
 *
 * Reamostragem: no desktop pedimos um AudioContext já em 16 kHz e o navegador
 * entrega nessa taxa, então não há conversão a fazer. O iOS costuma ignorar o
 * sampleRate pedido e entregar 48 kHz assim mesmo. Enviar 48 kHz rotulado como
 * 16 kHz faria a fala chegar ao modelo com um terço da velocidade e três
 * oitavas abaixo — a tradução viria lixo. Por isso, quando as taxas diferem,
 * convertemos aqui.
 */
class CaptureProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const opts = options?.processorOptions ?? {};
    const frameMs = opts.frameMs ?? 100;

    this.targetRate = opts.targetRate ?? 16000;
    this.needsResample = Math.abs(sampleRate - this.targetRate) > 1;

    // Tamanho do bloco na taxa nativa; a saída sai sempre na taxa de destino.
    this.frameSize = Math.round((sampleRate * frameMs) / 1000);
    this.outSize = Math.round((this.targetRate * frameMs) / 1000);

    this.buffer = new Float32Array(this.frameSize);
    this.offset = 0;
    this.muted = false;

    this.port.onmessage = (event) => {
      if (event.data?.type === 'mute') this.muted = Boolean(event.data.value);
    };

    this.port.postMessage({
      type: 'info',
      contextRate: sampleRate,
      targetRate: this.targetRate,
      resampling: this.needsResample
    });
  }

  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel) return true;

    for (let i = 0; i < channel.length; i += 1) {
      this.buffer[this.offset] = channel[i];
      this.offset += 1;
      if (this.offset === this.frameSize) {
        this.flush();
        this.offset = 0;
      }
    }
    return true;
  }

  /**
   * Converte da taxa nativa para a taxa de destino.
   *
   * Para reduzir a taxa (o caso real: 48 kHz do iPhone para 16 kHz), pegar uma
   * amostra a cada três dobraria tudo acima de 8 kHz para dentro da banda da
   * voz — aliasing, que o modelo ouve como chiado. Então calculamos a média de
   * cada grupo, que é um filtro passa-baixa simples aplicado antes de
   * descartar. Para razões próximas de 1 não há o que filtrar e a interpolação
   * linear basta.
   */
  resample(input) {
    const out = new Float32Array(this.outSize);
    const ratio = input.length / this.outSize;

    if (ratio >= 1.5) {
      const largura = Math.round(ratio);
      for (let i = 0; i < this.outSize; i += 1) {
        const inicio = Math.floor(i * ratio);
        let soma = 0;
        let n = 0;
        for (let k = 0; k < largura; k += 1) {
          const v = input[inicio + k];
          if (v === undefined) break;
          soma += v;
          n += 1;
        }
        out[i] = n ? soma / n : 0;
      }
      return out;
    }

    const passo = (input.length - 1) / (this.outSize - 1);
    for (let i = 0; i < this.outSize; i += 1) {
      const pos = i * passo;
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const a = input[idx];
      const b = input[idx + 1] ?? a;
      out[i] = a + (b - a) * frac;
    }
    return out;
  }

  flush() {
    const source = this.needsResample ? this.resample(this.buffer) : this.buffer;
    const size = source.length;

    let sumSquares = 0;
    const pcm = new Int16Array(size);

    for (let i = 0; i < size; i += 1) {
      const sample = source[i];
      sumSquares += sample * sample;
      // Trava antes de converter: sem ela um pico vira wrap-around e estala.
      const clamped = sample < -1 ? -1 : sample > 1 ? 1 : sample;
      pcm[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    }

    const rms = Math.sqrt(sumSquares / size);

    if (this.muted) {
      this.port.postMessage({ type: 'level', rms: 0 });
      return;
    }

    this.port.postMessage({ type: 'frame', pcm, rms }, [pcm.buffer]);
  }
}

registerProcessor('capture-processor', CaptureProcessor);
