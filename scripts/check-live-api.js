/**
 * Verificador do Live API.
 *
 * Roda: npm run check
 *
 * Abre uma sessao real de traducao, envia 1,5 s de audio sintetizado e informa
 * o que voltou. Serve para separar "meu app esta errado" de "minha chave, meu
 * modelo ou minha quota estao errados" antes de depurar a chamada inteira.
 */
import fs from 'node:fs';
import path from 'node:path';
import WebSocket from 'ws';
import { config } from '../server/config.js';

const TARGET = process.argv[2] || 'en';
const WAV_PATH = process.argv[3] || '';
const DURATION_MS = 1500;
// Knobs de experimentacao em lote (nao usados no uso normal do script).
const TAIL_MS = Number(process.env.CHECK_TAIL_MS || 8000);
const NO_SYSTEM = process.env.CHECK_NO_SYSTEM === '1';
const BURST = process.env.CHECK_BURST === '1';

/**
 * Le um WAV PCM 16 bits e devolve mono na taxa que o Live API exige.
 *
 * Aceita qualquer taxa de origem e converte por interpolacao linear, para que
 * voce possa gravar no Windows sem se preocupar com configuracao de formato.
 */
function readWav(filePath, targetRate) {
  const buf = fs.readFileSync(filePath);
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('Nao parece um arquivo WAV. Exporte como WAV PCM, nao MP3 nem M4A.');
  }

  let offset = 12;
  let fmt = null;
  let data = null;

  while (offset + 8 <= buf.length) {
    const id = buf.toString('ascii', offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    const body = buf.subarray(offset + 8, offset + 8 + size);
    if (id === 'fmt ') {
      fmt = {
        format: body.readUInt16LE(0),
        channels: body.readUInt16LE(2),
        sampleRate: body.readUInt32LE(4),
        bits: body.readUInt16LE(14)
      };
    } else if (id === 'data') {
      data = body;
    }
    offset += 8 + size + (size % 2); // chunks tem padding para tamanho par
  }

  if (!fmt || !data) throw new Error('WAV sem cabecalho fmt ou sem bloco data.');
  if (fmt.format !== 1 || fmt.bits !== 16) {
    throw new Error(`Esperado WAV PCM 16 bits; veio formato ${fmt.format}, ${fmt.bits} bits.`);
  }

  // Mistura os canais para mono.
  const frames = Math.floor(data.length / 2 / fmt.channels);
  const mono = new Float32Array(frames);
  for (let i = 0; i < frames; i += 1) {
    let sum = 0;
    for (let c = 0; c < fmt.channels; c += 1) {
      sum += data.readInt16LE((i * fmt.channels + c) * 2);
    }
    mono[i] = sum / fmt.channels / 32768;
  }

  if (fmt.sampleRate === targetRate) {
    const out = Buffer.alloc(frames * 2);
    for (let i = 0; i < frames; i += 1) {
      out.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(mono[i] * 32767))), i * 2);
    }
    return { pcm: out, sourceRate: fmt.sampleRate, channels: fmt.channels };
  }

  const ratio = targetRate / fmt.sampleRate;
  const outFrames = Math.floor(frames * ratio);
  const out = Buffer.alloc(outFrames * 2);
  for (let i = 0; i < outFrames; i += 1) {
    const pos = i / ratio;
    const left = Math.floor(pos);
    const frac = pos - left;
    const a = mono[left] ?? 0;
    const b = mono[left + 1] ?? a;
    const value = a + (b - a) * frac;
    out.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(value * 32767))), i * 2);
  }
  return { pcm: out, sourceRate: fmt.sampleRate, channels: fmt.channels };
}

function synthSpeechLikeAudio(ms, sampleRate) {
  // Nao e fala de verdade, entao a traducao pode sair vazia: o objetivo aqui e
  // validar handshake, formato de audio e fluxo de mensagens, nao qualidade.
  const samples = Math.round((sampleRate * ms) / 1000);
  const totalSeconds = ms / 1000;
  const pcm = Buffer.alloc(samples * 2);

  for (let i = 0; i < samples; i += 1) {
    const t = i / sampleRate;

    // Ataque na entrada e queda na saida, ambos limitados a 1. Sem o limite,
    // a queda vira ganho antes do ponto de corte e a amostra estoura 16 bits.
    const attack = Math.min(1, t * 8);
    const release = Math.min(1, Math.max(0, (totalSeconds - t) * 8));
    const envelope = attack * release;

    const value =
      Math.sin(2 * Math.PI * 140 * t) * 0.45 +
      Math.sin(2 * Math.PI * 290 * t) * 0.25 +
      Math.sin(2 * Math.PI * 620 * t) * 0.12;

    // Trava defensiva: qualquer soma de senoides pode passar do limite.
    const sample = Math.round(value * envelope * 12000);
    pcm.writeInt16LE(Math.max(-32768, Math.min(32767, sample)), i * 2);
  }
  return pcm;
}

function line(label, value) {
  console.log(`  ${label.padEnd(26)} ${value}`);
}

console.log('\nSartori Babel Tower — verificação do Live API\n');
line('modelo', config.gemini.model);
line('endpoint', `wss://${config.gemini.host}${config.gemini.path}`);
line('idioma de destino', TARGET);
line('voz', config.gemini.voiceName || 'replicação da voz do falante');
line('chave', config.gemini.apiKey ? `...${config.gemini.apiKey.slice(-6)}` : 'AUSENTE');
line('áudio de entrada', WAV_PATH ? path.basename(WAV_PATH) : 'tom sintético (não mede latência)');

if (!WAV_PATH) {
  console.log(
    '\n  Sem um WAV, este teste só confirma chave, modelo e formato.' +
    '\n  O modelo filtra ruído e música, então um tom não produz tradução' +
    '\n  e o tempo medido não significa nada.' +
    '\n\n  Para medir latência de verdade, grave sua voz e rode:' +
    '\n      npm run check -- en minha-voz.wav\n'
  );
}

if (!config.gemini.apiKey) {
  console.error('\n  Preencha GEMINI_API_KEY no arquivo .env antes de rodar.\n');
  process.exit(1);
}

const url =
  `wss://${config.gemini.host}${config.gemini.path}` +
  `?key=${encodeURIComponent(config.gemini.apiKey)}`;

const started = Date.now();
let setupAt = 0;
let firstAudioAt = 0;
let speechStartsAt = 0;
let speechEndsAt = 0;
let firstSourceTextAt = 0;
let firstTargetTextAt = 0;
let audioBytes = 0;
const transcripts = { source: [], target: [] };

const ws = new WebSocket(url, { handshakeTimeout: 15000 });

ws.on('open', () => {
  line('handshake', `${Date.now() - started} ms`);

  const generationConfig = {
    responseModalities: ['AUDIO'],
    translationConfig: {
      targetLanguageCode: TARGET,
      echoTargetLanguage: config.gemini.echoTargetLanguage
    }
  };
  if (config.gemini.voiceName) {
    generationConfig.speechConfig = {
      voiceConfig: { prebuiltVoiceConfig: { voiceName: config.gemini.voiceName } }
    };
  }

  ws.send(JSON.stringify({
    setup: {
      model: `models/${config.gemini.model}`,
      generationConfig,
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      ...(NO_SYSTEM
        ? {}
        : { systemInstruction: { parts: [{ text: `Traduza a fala para ${TARGET}.` }] } })
    }
  }));
});

ws.on('message', (data) => {
  let msg;
  try {
    msg = JSON.parse(data.toString('utf8'));
  } catch {
    return;
  }

  if (msg.setupComplete) {
    setupAt = Date.now();
    line('setupComplete', `${setupAt - started} ms  ✓ payload aceito`);
    streamAudio();
    return;
  }

  const sc = msg.serverContent;
  if (!sc) return;

  if (sc.inputTranscription?.text) {
    if (!firstSourceTextAt) {
      firstSourceTextAt = Date.now();
      line('1ª legenda original', `${firstSourceTextAt - speechStartsAt} ms`);
    }
    transcripts.source.push(sc.inputTranscription.text);
  }

  if (sc.outputTranscription?.text) {
    if (!firstTargetTextAt) {
      firstTargetTextAt = Date.now();
      line('1ª legenda traduzida', `${firstTargetTextAt - speechStartsAt} ms`);
    }
    transcripts.target.push(sc.outputTranscription.text);
  }

  for (const part of sc.modelTurn?.parts ?? []) {
    if (!part.inlineData?.data) continue;
    if (!firstAudioAt) {
      firstAudioAt = Date.now();
      line('1º áudio traduzido', `${firstAudioAt - speechStartsAt} ms`);
      if (WAV_PATH) {
        const depoisDoFim = firstAudioAt - speechEndsAt;
        line(
          'resposta após o fim',
          depoisDoFim > 0
            ? `${depoisDoFim} ms`
            : `${-depoisDoFim} ms ANTES do fim (o modelo começou a traduzir durante a fala)`
        );
      }
    }
    audioBytes += Buffer.from(part.inlineData.data, 'base64').length;
  }
});

function streamAudio() {
  let pcm;
  if (WAV_PATH) {
    const wav = readWav(path.resolve(WAV_PATH), config.audio.inputSampleRate);
    pcm = wav.pcm;
    const seconds = pcm.length / 2 / config.audio.inputSampleRate;
    line('duração da fala', `${seconds.toFixed(2)} s  (origem: ${wav.sourceRate} Hz, ${wav.channels} canal(is))`);
  } else {
    pcm = synthSpeechLikeAudio(DURATION_MS, config.audio.inputSampleRate);
  }
  speechStartsAt = Date.now();
  speechEndsAt = speechStartsAt + (pcm.length / 2 / config.audio.inputSampleRate) * 1000;
  const bytesPerChunk = (config.audio.inputSampleRate * 2 * config.audio.chunkMs) / 1000;
  let offset = 0;

  const timer = setInterval(() => {
    if (offset >= pcm.length) {
      clearInterval(timer);
      setTimeout(finish, TAIL_MS);
      return;
    }
    const chunk = pcm.subarray(offset, offset + bytesPerChunk);
    offset += bytesPerChunk;
    ws.send(JSON.stringify({
      realtimeInput: {
        audio: {
          mimeType: `audio/pcm;rate=${config.audio.inputSampleRate}`,
          data: chunk.toString('base64')
        }
      }
    }));
  }, BURST ? 0 : config.audio.chunkMs);
}

function finish() {
  const seconds = audioBytes / (config.audio.outputSampleRate * 2);
  console.log('');
  line('áudio traduzido recebido', `${audioBytes} bytes (${seconds.toFixed(2)} s)`);
  line('transcrição de entrada', transcripts.source.join('') || '(vazia)');
  line('transcrição de saída', transcripts.target.join('') || '(vazia)');

  if (firstTargetTextAt && firstAudioAt) {
    const vantagem = firstAudioAt - firstTargetTextAt;
    console.log('');
    if (vantagem > 150) {
      line('LEGENDA vence o ÁUDIO por', `${vantagem} ms`);
      console.log(
        '\n  A legenda traduzida chega antes da voz. Deixe as legendas ligadas' +
        '\n  por padrão: quem lê não sente o atraso do áudio.'
      );
    } else if (vantagem < -150) {
      line('ÁUDIO vence a LEGENDA por', `${-vantagem} ms`);
    } else {
      line('legenda e áudio', 'praticamente juntos');
    }
  }
  console.log(
    '\n  Chave, modelo e formato do setup estão corretos.' +
    '\n  Transcrições vazias são esperadas: o áudio de teste é um tom, não fala.\n'
  );
  ws.close(1000, 'fim do teste');
  process.exit(0);
}

ws.on('close', (code, reason) => {
  if (code === 1000) return;
  console.error(`\n  Sessão fechada com código ${code}: ${reason || '(sem motivo)'}`);
  if (code === 1007 || code === 1008) {
    console.error(
      '  1007/1008 significa payload ou credencial recusados.' +
      '\n  Confira GEMINI_LIVE_MODEL e se a chave veio do AI Studio (não do Vertex).'
    );
  }
  process.exit(1);
});

ws.on('error', (err) => {
  console.error(`\n  Erro de conexão: ${err.message}\n`);
  process.exit(1);
});

setTimeout(() => {
  console.error('\n  Tempo esgotado sem resposta do Live API.\n');
  process.exit(1);
}, 45000).unref?.();
