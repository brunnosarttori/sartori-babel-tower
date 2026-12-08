import { dom, toast, fillLanguageSelect, TileBoard, History } from './ui.js';
import { SignalClient } from './wsclient.js';
import { MeshConnection } from './rtc.js';
import { MicCapture } from './capture.js';
import { TranslatedAudioPlayer } from './player.js';
import { S2C, C2S, BIN_TRANSLATED_AUDIO } from './protocol.js';
import { UI_LANGUAGES, detectarIdioma, definirIdioma, aplicarTraducoes, t } from './i18n.js';

const STORE_KEY = 'babel-tower-prefs';

/**
 * Fonte de arquivo no lugar da camera e do microfone.
 * E ferramenta de teste, nao recurso de produto: fica fora da interface a
 * menos que o endereco traga ?teste=1. Sem isso o bloco inteiro sai do DOM
 * na inicializacao, e nenhum ouvinte e registrado.
 */
const MODO_TESTE = new URLSearchParams(location.search).has('teste');

/** Vazio = mesma origem. Preenchido = relay hospedado separado da interface. */
const SERVER = (window.BABEL_TOWER_CONFIG?.serverUrl || '').replace(/\/$/, '');

function wsUrl() {
  if (SERVER) return `${SERVER.replace(/^http/, 'ws')}/ws`;
  const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${location.host}/ws`;
}

const state = {
  config: null,
  selfId: null,
  roomId: '',
  name: '',
  language: 'pt-BR',
  participants: new Map(),
  joined: false,
  micOn: true,
  camOn: true,
  subtitlesOn: true,
  translationOn: true,
  speaking: false,
  speakingSince: 0,
  utterances: new Map(),
  uiLanguage: 'en',
  convidado: false,
  facingMode: 'user',
  wakeLock: null,
  temVideo: false,
  temAudio: false,
  fonteDeTeste: null
};

/** Telefone ou tablet: decide o que mostrar na barra de controle. */
const ehTouch = matchMedia('(pointer: coarse)').matches;

let signal = null;
let mesh = null;
let capture = null;
let player = null;
let board = null;
let history = null;
let localStream = null;
let previewContext = null;
let previewRaf = 0;
let videoDeTeste = null;

/* ====================== inicialização ====================== */

async function boot() {
  try {
    const response = await fetch(`${SERVER}/api/config`);
    state.config = await response.json();
  } catch {
    showLobbyStatus(t('status.noServer'), true);
    return;
  }

  const prefs = loadPrefs();
  state.name = prefs.name ?? '';
  state.language = prefs.language ?? 'pt-BR';

  // Idioma da interface: o salvo, senão o do navegador, senão inglês.
  state.uiLanguage = definirIdioma(detectarIdioma(prefs.uiLanguage));
  fillLanguageSelect(dom.uiLanguageSelect, UI_LANGUAGES, state.uiLanguage);
  aplicarTraducoes();

  dom.uiLanguageSelect.addEventListener('change', () => {
    state.uiLanguage = definirIdioma(dom.uiLanguageSelect.value);
    savePrefs();
    aplicarTraducoes();
    updateRoomHint();
    // Textos já na tela que não vêm do HTML precisam ser refeitos.
    if (!state.temVideo && localStream) dom.previewHint.textContent = t('dev.readyAudioOnly');
    else if (localStream) dom.previewHint.textContent = t('dev.ready');
  });

  dom.nameInput.value = state.name;
  const salaDaUrl = roomFromUrl();
  dom.roomInput.value = salaDaUrl || gerarNomeDeSala();
  state.convidado = Boolean(salaDaUrl);

  // Quem chega por link não precisa ver nem decidir nada sobre a sala:
  // o link já é a sala. Só o anfitrião vê o endereço para enviar.
  dom.linkBlock.hidden = state.convidado;
  dom.guestHint.hidden = !state.convidado;
  fillLanguageSelect(dom.languageSelect, state.config.languages, state.language);
  fillLanguageSelect(dom.callLanguageSelect, state.config.languages, state.language);

  if (!state.config.translationReady) {
    // Sem chave não há tradução: o aviso leva direto para onde consegui-la.
    showLobbyStatus(t('status.noKey'), false, {
      texto: t('status.getKey') + ' aistudio.google.com/api-keys',
      href: 'https://aistudio.google.com/api-keys'
    });
  }

  history = new History(dom.historyList);
  player = new TranslatedAudioPlayer({
    sampleRate: state.config.audio.outputSampleRate,
    prerollMs: 120,
    sinkElement: dom.translatedSink
  });

  wireLobby();
  ligarFonteDeTeste();
  wireControls();
  await startPreview();
}

/** Endereço que serve para convidar alguém: o do túnel, se houver. */
function baseConvite() {
  return (state.config?.publicUrl || '').replace(/\/$/, '') || location.origin;
}

/**
 * Sorteia um nome de sala que ninguém adivinha, mas que dá para ditar.
 *
 * Com o servidor exposto na internet, o nome da sala é a única coisa que
 * separa a sua conversa de um desconhecido: quem digitar "reuniao" entra.
 * Sílabas consoante-vogal dão um nome pronunciável em qualquer idioma com
 * cerca de 10^12 combinações — inviável de adivinhar e possível de ler em voz
 * alta, que é o que um nome de sala precisa ser.
 */
function gerarNomeDeSala() {
  const cons = 'bdfgjklmnprstvz';
  const vogs = 'aeiou';
  const sorteio = new Uint32Array(12);
  crypto.getRandomValues(sorteio);

  const grupos = [];
  let i = 0;
  for (let g = 0; g < 3; g += 1) {
    let palavra = '';
    for (let par = 0; par < 2; par += 1) {
      palavra += cons[sorteio[i++] % cons.length];
      palavra += vogs[sorteio[i++] % vogs.length];
    }
    grupos.push(palavra);
  }
  return grupos.join('-');
}

function roomFromUrl() {
  const match = location.pathname.match(/^\/r\/([\w-]{1,40})/);
  if (match) return match[1];
  return new URLSearchParams(location.search).get('room') || '';
}

function loadPrefs() {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
  } catch {
    return {};
  }
}

function savePrefs() {
  try {
    localStorage.setItem(
      STORE_KEY,
      JSON.stringify({
        name: state.name,
        language: state.language,
        uiLanguage: state.uiLanguage
      })
    );
  } catch { /* modo privado */ }
}

function showLobbyStatus(message, isError, link = null) {
  dom.lobbyStatus.textContent = message;
  if (link) {
    const a = document.createElement('a');
    a.href = link.href;
    a.target = '_blank';
    a.rel = 'noopener';
    a.className = 'lobby__statusLink';
    a.textContent = link.texto;
    dom.lobbyStatus.append(document.createElement('br'), a);
  }
  dom.lobbyStatus.classList.toggle('lobby__status--error', Boolean(isError));
  dom.lobbyStatus.hidden = false;
}

/* ====================== mídia local ====================== */

/**
 * Pede câmera e microfone, mas aceita menos do que isso.
 *
 * Este app existe para traduzir voz: vídeo é acessório. Muito desktop não tem
 * webcam, e exigir uma só impedia a pessoa de usar o que realmente importa.
 * Então tentamos os dois, caímos para só áudio, e só desistimos quando não há
 * microphone algum — aí não há o que traduzir.
 */
async function obterMidia() {
  const comVideo = {
    video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: state.facingMode },
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true }
  };

  try {
    const fluxo = await navigator.mediaDevices.getUserMedia(comVideo);
    return { fluxo, motivo: null };
  } catch (err) {
    // NotAllowedError é recusa explícita: insistir sem vídeo não ajuda,
    // porque o bloqueio costuma valer para o microfone também.
    if (err.name === 'NotAllowedError' || err.name === 'SecurityError') {
      return { fluxo: null, motivo: err };
    }
    try {
      const fluxo = await navigator.mediaDevices.getUserMedia({ audio: comVideo.audio });
      return { fluxo, motivo: err };
    } catch (err2) {
      return { fluxo: null, motivo: err2 };
    }
  }
}

/** Diagnóstico legível: o que existe na máquina, independente de permissão. */
async function descreverDispositivos() {
  try {
    const lista = await navigator.mediaDevices.enumerateDevices();
    return {
      cameras: lista.filter((d) => d.kind === 'videoinput').length,
      microfones: lista.filter((d) => d.kind === 'audioinput').length
    };
  } catch {
    return { cameras: 0, microfones: 0 };
  }
}

function explicarFalha(err, dispositivos) {
  if (!err) return t('dev.noneFound');
  switch (err.name) {
    case 'NotFoundError':
    case 'OverconstrainedError':
      if (dispositivos.microfones === 0 && dispositivos.cameras === 0) {
        return t('dev.noneFound');
      }
      if (dispositivos.microfones === 0) {
        return t('dev.noMic');
      }
      if (dispositivos.cameras === 0) {
        return t('dev.noCam');
      }
      return t('dev.camNoAnswer');
    case 'NotAllowedError':
    case 'SecurityError':
      return t('dev.blocked');
    case 'NotReadableError':
      return t('dev.busy');
    default:
      return `${t('dev.generic')}: ${err.name}`;
  }
}

async function startPreview() {
  const dispositivos = await descreverDispositivos();
  const { fluxo, motivo } = await obterMidia();

  if (!fluxo) {
    const mensagem = explicarFalha(motivo, dispositivos);
    dom.previewHint.textContent = mensagem;
    showLobbyStatus(mensagem, true);
    dom.joinBtn.disabled = true;
    // Sem dispositivo nenhum, a fonte de teste é a única forma de entrar.
    if (MODO_TESTE) dom.testSource.open = true;
    return;
  }

  localStream = fluxo;
  state.temVideo = fluxo.getVideoTracks().length > 0;
  state.temAudio = fluxo.getAudioTracks().length > 0;
  state.camOn = state.temVideo;

  if (state.temVideo) {
    dom.previewVideo.srcObject = fluxo;
    dom.previewHint.textContent = t('dev.ready');
  } else {
    dom.previewVideo.srcObject = null;
    dom.previewHint.textContent = t('dev.readyAudioOnly');
    if (MODO_TESTE) dom.testSource.open = true;
    showLobbyStatus(`${explicarFalha(motivo, dispositivos)} ${t('status.stillWorks')}`, false);
  }

  // Medidor de nível só no lobby. Na chamada, o nível vem do worklet.
  previewContext = new AudioContext();
  const source = previewContext.createMediaStreamSource(fluxo);
  const analyser = previewContext.createAnalyser();
  analyser.fftSize = 512;
  source.connect(analyser);
  const data = new Uint8Array(analyser.frequencyBinCount);

  const tick = () => {
    analyser.getByteTimeDomainData(data);
    let peak = 0;
    for (const value of data) peak = Math.max(peak, Math.abs(value - 128));
    dom.previewMeter.style.width = `${Math.min(100, (peak / 70) * 100)}%`;
    previewRaf = requestAnimationFrame(tick);
  };
  tick();
}

function stopPreview() {
  cancelAnimationFrame(previewRaf);
  previewContext?.close();
  previewContext = null;
}

/* ====================== fonte de teste ====================== */

/**
 * Usa um arquivo de vídeo ou áudio no lugar da câmera e do microfone.
 *
 * O truque é captureStream() num elemento <video>: ele devolve um MediaStream
 * com as mesmas faixas que um dispositivo real entregaria. A partir daí nada
 * no resto do app precisa saber que a fonte não é uma pessoa — o WebRTC envia,
 * o worklet captura e o Gemini traduz exatamente igual.
 *
 * Para um endereço externo, o navegador exige CORS: sem permissão do site, o
 * stream sai "contaminado" e vem mudo. Arquivo local nunca tem esse problema.
 */
async function usarFonteDeTeste(src, rotulo, { crossOrigin = false } = {}) {
  const status = dom.testSourceStatus;
  status.textContent = t('test.loading');

  const video = document.createElement('video');
  video.playsInline = true;
  video.loop = true;
  video.muted = true;        // sem eco local; quem ouve é o outro lado
  if (crossOrigin) video.crossOrigin = 'anonymous';
  video.src = src;

  try {
    await new Promise((resolve, reject) => {
      video.onloadedmetadata = resolve;
      video.onerror = () => reject(new Error('não consegui carregar'));
      setTimeout(() => reject(new Error('demorou demais')), 15000);
    });
    await video.play();
  } catch (err) {
    status.textContent = crossOrigin
      ? t('test.corsFail')
      : `${t('test.openFail')}: ${err.message}`;
    return false;
  }

  const capturar = video.captureStream?.bind(video) || video.mozCaptureStream?.bind(video);
  if (!capturar) {
    status.textContent = t('test.noCapture');
    return false;
  }

  const fluxo = capturar();
  // O áudio pode demorar um instante para aparecer no stream.
  for (let i = 0; i < 20 && fluxo.getAudioTracks().length === 0; i += 1) {
    await new Promise((r) => setTimeout(r, 100));
  }

  if (fluxo.getAudioTracks().length === 0) {
    status.textContent = t('test.noAudio');
    video.pause();
    return false;
  }

  // Troca a fonte: encerra a anterior e assume a do arquivo.
  for (const track of localStream?.getTracks() ?? []) track.stop();
  videoDeTeste?.pause();
  videoDeTeste = video;
  localStream = fluxo;

  state.temAudio = true;
  state.temVideo = fluxo.getVideoTracks().length > 0;
  state.camOn = state.temVideo;
  state.fonteDeTeste = rotulo;

  dom.previewVideo.srcObject = fluxo;
  dom.previewVideo.muted = true;
  dom.previewHint.textContent = `${t('test.source')}: ${rotulo}`;
  dom.testSource.classList.add('testsource--ativo');
  dom.joinBtn.disabled = false;
  dom.lobbyStatus.hidden = true;

  status.textContent = state.temVideo ? t('test.readyVideo') : t('test.readyAudio');

  // Se já estamos em chamada, substitui as faixas sem derrubar nada.
  if (state.joined && mesh) {
    for (const { pc } of mesh.peers.values()) {
      for (const kind of ['audio', 'video']) {
        const nova = kind === 'audio' ? fluxo.getAudioTracks()[0] : fluxo.getVideoTracks()[0];
        const emissor = pc.getSenders().find((s) => s.track?.kind === kind);
        if (nova && emissor) await emissor.replaceTrack(nova).catch(() => {});
      }
    }
    await capture?.stop();
    capture = new MicCapture({
      frameMs: state.config.audio.chunkMs,
      sampleRate: state.config.audio.inputSampleRate
    });
    await capture.start(fluxo);
    capture.addEventListener('frame', onCaptureFrame);
    board?.attachStream(state.selfId, fluxo);
    toast(`${t('toast.sourceChanged')} ${rotulo}`);
  }

  return true;
}

function ligarFonteDeTeste() {
  if (!MODO_TESTE) {
    dom.testSource?.remove();
    dom.testSource = null;
    dom.testUrlInput = null;
    dom.testUrlBtn = null;
    dom.testFileInput = null;
    dom.testSourceStatus = null;
    return;
  }

  dom.testFileInput.addEventListener('change', async (event) => {
    const arquivo = event.target.files?.[0];
    if (!arquivo) return;
    const url = URL.createObjectURL(arquivo);
    const ok = await usarFonteDeTeste(url, arquivo.name);
    if (!ok) URL.revokeObjectURL(url);
  });

  dom.testUrlBtn.addEventListener('click', async () => {
    const url = dom.testUrlInput.value.trim();
    if (!url) return;
    let rotulo = url;
    try { rotulo = new URL(url).pathname.split('/').pop() || url; } catch { /* mantém */ }
    await usarFonteDeTeste(url, rotulo, { crossOrigin: true });
  });

  dom.testUrlInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') { event.preventDefault(); dom.testUrlBtn.click(); }
  });
}

/* ====================== lobby ====================== */

function wireLobby() {
  dom.linkInput.addEventListener('focus', () => dom.linkInput.select());
  dom.linkInput.addEventListener('click', () => dom.linkInput.select());

  dom.newRoomBtn.addEventListener('click', () => {
    dom.roomInput.value = gerarNomeDeSala();
    updateRoomHint();
    dom.linkInput.select();
  });

  updateRoomHint();

  dom.copyLinkBtn.addEventListener('click', async () => {
    const url = dom.linkInput.value;
    try {
      await navigator.clipboard.writeText(url);
      toast(t('toast.linkCopied'));
    } catch {
      // Sem permissão de área de transferência: deixa selecionado para Ctrl+C.
      dom.linkInput.select();
      toast(url);
    }
  });

  dom.languageSelect.addEventListener('change', () => {
    state.language = dom.languageSelect.value;
    savePrefs();
  });

  dom.joinForm.addEventListener('submit', (event) => {
    event.preventDefault();
    join();
  });
}

function sanitizeRoom(value) {
  return String(value || '').trim().toLowerCase().replace(/[^\w-]/g, '-').slice(0, 40);
}

function updateRoomHint() {
  if (state.convidado) return;

  const room = sanitizeRoom(dom.roomInput.value);
  dom.linkInput.value = `${baseConvite()}/r/${room}`;
  dom.roomHint.textContent = t('lobby.linkHint');
}

/* ====================== entrar na chamada ====================== */

async function join() {
  const name = dom.nameInput.value.trim();
  const room = sanitizeRoom(dom.roomInput.value);
  if (!name || !room) return;

  if (!localStream || !state.temAudio) {
    showLobbyStatus(t('status.needMic'), true);
    return;
  }

  state.name = name;
  state.roomId = room;
  state.language = dom.languageSelect.value;
  savePrefs();

  dom.joinBtn.disabled = true;
  dom.joinBtn.textContent = t('join.connecting');

  // O contexto de áudio só pode começar depois de um gesto do usuário.
  await player.init();
  await player.resume();

  capture = new MicCapture({
    frameMs: state.config.audio.chunkMs,
    sampleRate: state.config.audio.inputSampleRate
  });
  await capture.start(localStream);
  capture.addEventListener('frame', onCaptureFrame);

  board = new TileBoard(dom.videoGrid, state.config.languages);
  // No telefone todos aparecem divididos; tocar numa telha a põe em tela cheia.
  if (ehTouch) board.onTileClick = (id) => board.setFoco(id);

  signal = new SignalClient(wsUrl());
  mesh = new MeshConnection(signal);
  mesh.setLocalStream(localStream);

  mesh.addEventListener('stream', (event) => {
    const { peerId, stream } = event.detail;
    board.attachStream(peerId, stream);
    // A voz original vai para o grafo de áudio, não para o <video>.
    player.attachOriginal(peerId, stream);
    player.setOriginalVolume(Number(dom.originalVolume.value) / 100);
  });

  signal.addEventListener('message', (event) => handleServerMessage(event.detail));
  signal.addEventListener('audio', (event) => {
    const frame = event.detail;
    if (frame.type !== BIN_TRANSLATED_AUDIO) return;
    player.push(frame.id, frame.pcm);
  });
  signal.addEventListener('rtt', (event) => {
    dom.rttBadge.textContent = `${t('badge.network')} ${event.detail} ms`;
    applyBadgeTone(dom.rttBadge, event.detail, 120, 260);
  });
  signal.addEventListener('close', () => {
    if (state.joined) toast(t('toast.connLost'), { error: true });
  });

  signal.connect();
  signal.join({ roomId: room, name, language: state.language });

  stopPreview();
  dom.lobby.hidden = true;
  dom.call.hidden = false;
  dom.roomBadge.textContent = room;
  dom.callLanguageSelect.value = state.language;
  dom.myLangChip.textContent = shortLang(state.language);
  history.clear();
  state.joined = true;
  manterTelaAcesa();

  if (location.pathname !== `/r/${room}`) {
    history_pushUrl(`/r/${room}`);
  }

  dom.joinBtn.disabled = false;
  dom.joinBtn.textContent = t('join.btn');
}

function history_pushUrl(path) {
  try {
    window.history.replaceState({}, '', path);
  } catch { /* file:// */ }
}

function shortLang(code) {
  return state.config.languages.find((l) => l.code === code)?.short ?? code.toUpperCase();
}

/* ====================== mensagens do servidor ====================== */

function handleServerMessage(msg) {
  switch (msg.type) {
    case S2C.WELCOME: {
      state.selfId = msg.selfId;
      state.participants.clear();
      for (const participant of msg.participants) {
        state.participants.set(participant.id, participant);
        board.ensure(participant, { self: participant.id === state.selfId });
        if (participant.id === state.selfId) {
          board.attachStream(participant.id, localStream);
        } else {
          // Quem já estava na sala oferece; nós, recém-chegados, aguardamos.
          mesh.createPeer(participant.id, { initiator: false });
        }
      }
      break;
    }

    case S2C.ROOM_STATE: {
      for (const participant of msg.participants) {
        state.participants.set(participant.id, participant);
        board.update(participant);
      }
      break;
    }

    case S2C.PEER_JOINED: {
      state.participants.set(msg.participant.id, msg.participant);
      board.ensure(msg.participant);
      mesh.createPeer(msg.participant.id, { initiator: true });
      toast(`${msg.participant.name} ${t('toast.joined')}`);
      break;
    }

    case S2C.PEER_LEFT: {
      const participant = state.participants.get(msg.participantId);
      state.participants.delete(msg.participantId);
      board.remove(msg.participantId);
      mesh.drop(msg.participantId);
      player.drop(msg.participantId);
      if (participant) toast(`${participant.name} ${t('toast.left')}`);
      break;
    }

    case S2C.SIGNAL:
      mesh.handleSignal(msg.from, msg.data).catch((err) => console.warn('[rtc]', err));
      break;

    case S2C.SPEAKING:
      board.setSpeaking(msg.participantId, msg.speaking);
      break;

    case S2C.TRANSCRIPT:
      handleTranscript(msg);
      break;

    case S2C.METRICS: {
      dom.latencyBadge.textContent = `${t('badge.translation')} ${msg.firstAudioMs} ms`;
      applyBadgeTone(dom.latencyBadge, msg.firstAudioMs, 1000, 1500);
      break;
    }

    case S2C.ERROR: {
      // O servidor manda um código quando o erro é conhecido, para a mensagem
      // sair no idioma da interface em vez do idioma do servidor.
      const conhecido = { 'room-full': 'err.roomFull', 'translation-failed': 'err.translationFailed' };
      const chave = conhecido[msg.code];
      toast(chave ? t(chave) : msg.message, { error: true });
      break;
    }

    default:
      break;
  }
}

function applyBadgeTone(el, value, goodMax, warnMax) {
  el.classList.remove('is-good', 'is-warn', 'is-bad');
  el.classList.add(value <= goodMax ? 'is-good' : value <= warnMax ? 'is-warn' : 'is-bad');
}

/**
 * As transcrições chegam em fragmentos. Agrupamos por falante enquanto ele
 * segue falando e abrimos uma entrada nova depois de uma pausa, para que o
 * histórico fique legível em vez de virar uma lista de pedaços de frase.
 */
function handleTranscript(msg) {
  const GAP_MS = 2500;
  const now = Date.now();
  let utterance = state.utterances.get(msg.speakerId);

  if (!utterance || now - utterance.lastAt > GAP_MS) {
    utterance = {
      key: `${msg.speakerId}:${now}`,
      startedAt: now,
      source: '',
      target: '',
      lastAt: now
    };
    state.utterances.set(msg.speakerId, utterance);
  }
  utterance.lastAt = now;

  if (msg.kind === 'source') utterance.source = appendFragment(utterance.source, msg.text);
  else utterance.target = appendFragment(utterance.target, msg.text);

  const participant = state.participants.get(msg.speakerId);
  const name = participant?.name ?? t('participant');

  history.upsert(utterance.key, {
    name,
    self: msg.speakerId === state.selfId,
    time: new Date(utterance.startedAt).toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit'
    }),
    source: utterance.source,
    target: utterance.target
  });

  board.showCaption(msg.speakerId, {
    target: cauda(utterance.target, 130),
    source: cauda(utterance.source, 110)
  });

  if (state.subtitlesOn && msg.speakerId !== state.selfId) {
    dom.subtitles.hidden = false;
    dom.subtitleSpeaker.textContent = name;
    dom.subtitleTarget.textContent = cauda(utterance.target || utterance.source, 190);
    dom.subtitleSource.textContent = utterance.target ? cauda(utterance.source, 150) : '';
  }
}

/**
 * Corta o texto para caber na legenda, preservando o FIM.
 *
 * Numa fala longa sem pausas o texto acumulado cresce indefinidamente e a
 * legenda cobre o vídeo. Legenda é para acompanhar o que está sendo dito
 * agora, então mantemos a cauda e cortamos no limite de palavra. O histórico
 * continua guardando a fala inteira.
 */
function cauda(texto, limite) {
  if (!texto || texto.length <= limite) return texto;
  const corte = texto.slice(-limite);
  const espaco = corte.indexOf(' ');
  return '… ' + (espaco > 0 ? corte.slice(espaco + 1) : corte);
}

function appendFragment(current, fragment) {
  if (!current) return fragment.trimStart();
  const needsSpace = !/\s$/.test(current) && !/^[\s.,!?;:]/.test(fragment);
  return current + (needsSpace ? ' ' : '') + fragment;
}

/* ====================== captura e detecção de fala ====================== */

const VAD = { on: 0.028, off: 0.014, hangMs: 420 };

function onCaptureFrame(event) {
  const { pcm, rms } = event.detail;

  if (state.translationOn && state.micOn) {
    signal.sendAudio(pcm);
  }

  const now = Date.now();
  if (!state.speaking && rms > VAD.on && state.micOn) {
    state.speaking = true;
    state.speakingSince = now;
    signal.send({ type: C2S.SPEAKING, speaking: true });
    board.setSpeaking(state.selfId, true);
  } else if (state.speaking) {
    if (rms > VAD.off) {
      state.speakingSince = now;
    } else if (now - state.speakingSince > VAD.hangMs) {
      state.speaking = false;
      signal.send({ type: C2S.SPEAKING, speaking: false });
      board.setSpeaking(state.selfId, false);
    }
  }
}

/* ====================== controles ====================== */

function wireControls() {
  dom.micBtn.addEventListener('click', () => setMic(!state.micOn));
  dom.camBtn.addEventListener('click', () => setCam(!state.camOn));
  dom.subsBtn.addEventListener('click', () => setSubtitles(!state.subtitlesOn));
  dom.translateBtn.addEventListener('click', () => setTranslation(!state.translationOn));
  dom.leaveBtn.addEventListener('click', leave);
  dom.flipBtn.addEventListener('click', virarCamera);

  dom.volumeToggleBtn.addEventListener('click', () => {
    dom.volumeGroup.classList.toggle('is-hidden');
  });

  document.addEventListener('visibilitychange', aoVoltarDoSegundoPlano);

  if (ehTouch) {
    dom.flipBtn.hidden = false;
    dom.volumeToggleBtn.hidden = false;
    dom.volumeGroup.classList.add('is-hidden');
    // No telefone o painel ocupa a tela inteira, então começa fechado.
    dom.panel.classList.add('is-hidden');
  }

  dom.togglePanelBtn.addEventListener('click', () => {
    dom.panel.classList.toggle('is-hidden');
  });

  dom.translatedVolume.addEventListener('input', () => {
    player.setMasterVolume(Number(dom.translatedVolume.value) / 100);
  });

  dom.originalVolume.addEventListener('input', () => {
    player?.setOriginalVolume(Number(dom.originalVolume.value) / 100);
    board?.mudarTodasAsTelhas();
  });

  dom.callLanguageSelect.addEventListener('change', () => {
    state.language = dom.callLanguageSelect.value;
    dom.myLangChip.textContent = shortLang(state.language);
    savePrefs();
    signal?.send({ type: C2S.SET_LANGUAGE, language: state.language });
    toast(`${t('toast.langChanged')} ${dom.callLanguageSelect.selectedOptions[0].textContent}.`);
  });

  dom.exportBtn.addEventListener('click', () => {
    const blob = new Blob([history.toText(state.roomId)], { type: 'text/plain;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `babel-tower-${state.roomId}-${Date.now()}.txt`;
    link.click();
    URL.revokeObjectURL(link.href);
  });

  dom.clearBtn.addEventListener('click', () => {
    history.clear();
    state.utterances.clear();
  });

  document.addEventListener('keydown', (event) => {
    if (!state.joined || event.target.matches('input, select, textarea')) return;
    const key = event.key.toLowerCase();
    if (key === 'm') setMic(!state.micOn);
    else if (key === 'v') setCam(!state.camOn);
    else if (key === 'l') setSubtitles(!state.subtitlesOn);
    else if (key === 't') setTranslation(!state.translationOn);
  });

  setMic(true);
  setCam(state.temVideo);
  if (!state.temVideo) {
    dom.camBtn.disabled = true;
    dom.camBtn.title = t('ctrl.noCam');
    dom.flipBtn.hidden = true;
  }
  setSubtitles(true);
  setTranslation(true);
}

function setMic(on) {
  state.micOn = on;
  capture?.setMuted(!on);
  for (const track of localStream?.getAudioTracks() ?? []) track.enabled = on;
  dom.micBtn.classList.toggle('is-off', !on);
  dom.micBtn.querySelector('.ctrl__icon').textContent = on ? '🎙' : '🔇';
  if (!on && state.speaking) {
    state.speaking = false;
    signal?.send({ type: C2S.SPEAKING, speaking: false });
    board?.setSpeaking(state.selfId, false);
  }
}

function setCam(on) {
  if (!state.temVideo) on = false;
  state.camOn = on;
  for (const track of localStream?.getVideoTracks() ?? []) track.enabled = on;
  dom.camBtn.classList.toggle('is-off', !on);
  if (state.selfId) board?.setVideoVisible(state.selfId, on);
}

function setSubtitles(on) {
  state.subtitlesOn = on;
  dom.subsBtn.classList.toggle('is-active', on);
  if (!on) dom.subtitles.hidden = true;
}

function setTranslation(on) {
  state.translationOn = on;
  dom.translateBtn.classList.toggle('is-active', on);
  if (!on) {
    dom.latencyBadge.textContent = t('badge.translationOff');
    dom.latencyBadge.classList.remove('is-good', 'is-warn', 'is-bad');
  }
}

/* ====================== telefone ====================== */

/**
 * Impede a tela de apagar durante a chamada. Sem isso o telefone escurece em
 * meio minuto e, ao apagar, alguns navegadores suspendem o AudioContext — a
 * tradução para de tocar e o usuário acha que travou.
 */
async function manterTelaAcesa() {
  if (!('wakeLock' in navigator)) return;
  try {
    state.wakeLock = await navigator.wakeLock.request('screen');
    state.wakeLock.addEventListener('release', () => { state.wakeLock = null; });
  } catch {
    // Negado ou sem suporte: a chamada funciona, a tela é que apaga.
  }
}

function soltarTela() {
  state.wakeLock?.release().catch(() => {});
  state.wakeLock = null;
}

/**
 * Troca entre câmera frontal e traseira sem derrubar a chamada: pedimos só o
 * vídeo, substituímos a faixa nos pares por replaceTrack e mantemos o áudio
 * intocado, para a sessão de tradução não ser interrompida.
 */
async function virarCamera() {
  if (!localStream) return;
  const novo = state.facingMode === 'user' ? 'environment' : 'user';

  let fluxo;
  try {
    fluxo = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: novo }, width: { ideal: 1280 }, height: { ideal: 720 } }
    });
  } catch (err) {
    toast(`Não consegui trocar de câmera: ${err.name}`, { error: true });
    return;
  }

  const nova = fluxo.getVideoTracks()[0];
  const antiga = localStream.getVideoTracks()[0];

  for (const { pc } of mesh.peers.values()) {
    const emissor = pc.getSenders().find((s) => s.track?.kind === 'video');
    if (emissor) await emissor.replaceTrack(nova).catch(() => {});
  }

  if (antiga) {
    localStream.removeTrack(antiga);
    antiga.stop();
  }
  localStream.addTrack(nova);
  nova.enabled = state.camOn;

  state.facingMode = novo;
  board?.attachStream(state.selfId, localStream);
  // Só a câmera frontal é espelhada; a traseira mostra o mundo como ele é.
  document.querySelector('.tile--self')?.classList.toggle('tile--nomirror', novo !== 'user');
}

/** Retoma o áudio ao voltar de segundo plano, onde o iOS suspende o contexto. */
function aoVoltarDoSegundoPlano() {
  if (document.visibilityState !== 'visible' || !state.joined) return;
  player?.resume();
  if (!state.wakeLock) manterTelaAcesa();
}

function leave() {
  state.joined = false;
  soltarTela();
  signal?.close();
  mesh?.closeAll();
  capture?.stop();
  player?.close();
  for (const track of localStream?.getTracks() ?? []) track.stop();
  videoDeTeste?.pause();
  videoDeTeste = null;
  localStream = null;
  location.href = '/';
}

window.addEventListener('beforeunload', () => {
  signal?.close();
});

boot();
