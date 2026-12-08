/**
 * Reprodutor de streaming para o audio traduzido (PCM 16 bits, 24 kHz).
 *
 * O Live API entrega blocos irregulares. Tocar cada bloco como um buffer
 * separado produz cliques nas emendas, que foi justamente a meta de
 * "continuidade da reproducao sem interrupcoes". Entao usamos um ring buffer:
 * os blocos entram, e a saida le de forma continua.
 *
 * Um jitter buffer de partida segura o inicio ate haver audio suficiente
 * acumulado. Isso custa alguns milissegundos na primeira palavra e paga com
 * reproducao sem falhas no resto da frase.
 */
const RAMP_SAMPLES = 96; // ~4 ms a 24 kHz

class PlayerProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const seconds = options?.processorOptions?.bufferSeconds ?? 12;
    const prerollMs = options?.processorOptions?.prerollMs ?? 120;

    this.capacity = Math.round(sampleRate * seconds);
    this.ring = new Float32Array(this.capacity);
    this.readIndex = 0;
    this.writeIndex = 0;
    this.available = 0;

    this.preroll = Math.round((sampleRate * prerollMs) / 1000);
    this.playing = false;
    this.fadeIn = 0;
    this.reportCounter = 0;

    this.port.onmessage = (event) => {
      const data = event.data;
      if (data?.type === 'pcm') this.write(data.pcm);
      else if (data?.type === 'flush') this.reset();
    };
  }

  reset() {
    this.readIndex = 0;
    this.writeIndex = 0;
    this.available = 0;
    this.playing = false;
  }

  write(int16) {
    const samples = int16.length;

    // Estouro significa que o consumidor ficou para tras (aba em segundo plano,
    // por exemplo). Descartamos o audio mais antigo: num dialogo ao vivo, o
    // passado nao interessa mais.
    if (this.available + samples > this.capacity) {
      const overflow = this.available + samples - this.capacity;
      this.readIndex = (this.readIndex + overflow) % this.capacity;
      this.available -= overflow;
    }

    for (let i = 0; i < samples; i += 1) {
      this.ring[this.writeIndex] = int16[i] / 0x8000;
      this.writeIndex = (this.writeIndex + 1) % this.capacity;
    }
    this.available += samples;
  }

  process(_inputs, outputs) {
    const output = outputs[0];
    const left = output[0];
    const frames = left.length;

    if (!this.playing && this.available >= this.preroll) {
      this.playing = true;
      this.fadeIn = RAMP_SAMPLES;
    }

    if (!this.playing || this.available === 0) {
      left.fill(0);
      if (this.playing && this.available === 0) {
        // Underrun: volta a esperar o preroll antes de retomar.
        this.playing = false;
      }
      this.report(frames);
      return true;
    }

    const count = Math.min(frames, this.available);
    for (let i = 0; i < count; i += 1) {
      let sample = this.ring[this.readIndex];
      if (this.fadeIn > 0) {
        sample *= (RAMP_SAMPLES - this.fadeIn) / RAMP_SAMPLES;
        this.fadeIn -= 1;
      }
      left[i] = sample;
      this.readIndex = (this.readIndex + 1) % this.capacity;
    }
    for (let i = count; i < frames; i += 1) left[i] = 0;
    this.available -= count;

    for (let ch = 1; ch < output.length; ch += 1) output[ch].set(left);

    this.report(frames);
    return true;
  }

  report(frames) {
    this.reportCounter += frames;
    // Reporta a saude do buffer ~8x por segundo.
    if (this.reportCounter >= sampleRate / 8) {
      this.reportCounter = 0;
      this.port.postMessage({
        type: 'buffer',
        ms: Math.round((this.available / sampleRate) * 1000),
        playing: this.playing
      });
    }
  }
}

registerProcessor('player-processor', PlayerProcessor);
