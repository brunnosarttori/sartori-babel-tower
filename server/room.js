import { randomUUID } from 'node:crypto';
import { config } from './config.js';
import { logger } from './log.js';
import { TranslationSession } from './translator.js';
import { isSupported } from './languages.js';
import { limparNome } from './limits.js';
import { S2C, BIN_TRANSLATED_AUDIO, encodeAudioFrame } from './protocol.js';

const log = logger('room');

let activeSessionCount = 0;

/**
 * Uma sala de chamada.
 *
 * O video e o audio original trafegam direto entre os navegadores por WebRTC em
 * malha. O servidor so cuida da sinalizacao e do caminho de traducao, que e o
 * unico que precisa da chave de API.
 *
 * Economia importante: criamos uma sessao de traducao por par
 * (falante -> idioma de destino distinto), nao por par de participantes.
 * Em uma sala de 4 pessoas em que tres falam espanhol e uma fala portugues,
 * isso cai de 12 sessoes para 4.
 */
export class Room {
  constructor(id) {
    this.id = id;
    this.participants = new Map(); // participantId -> participant
    this.sessions = new Map();     // `${speakerId}|${targetLang}` -> TranslationSession
    this.createdAt = Date.now();
  }

  get size() {
    return this.participants.size;
  }

  isFull() {
    return this.participants.size >= config.room.maxParticipants;
  }

  add({ socket, name, language }) {
    const id = randomUUID().slice(0, 8);
    const participant = {
      id,
      socket,
      // Nome vem do cliente: limparNome corta tamanho, caracteres de controle
      // (quebra de linha injetaria linha falsa neste log) e marcas de inversao
      // de direcao, que fazem um nome se passar por outro na tela dos outros.
      name: limparNome(name),
      language: isSupported(language) ? language : 'pt-BR',
      speaking: false,
      joinedAt: Date.now()
    };
    this.participants.set(id, participant);
    this.syncSessions();
    log.info(`sala ${this.id}: ${participant.name} entrou (${participant.language}), total=${this.size}`);
    return participant;
  }

  remove(participantId) {
    const participant = this.participants.get(participantId);
    if (!participant) return null;
    this.participants.delete(participantId);
    this.disposeSessionsOf(participantId);
    this.syncSessions();
    log.info(`sala ${this.id}: ${participant.name} saiu, total=${this.size}`);
    return participant;
  }

  setLanguage(participantId, language) {
    const participant = this.participants.get(participantId);
    if (!participant || !isSupported(language)) return false;
    if (participant.language === language) return true;
    participant.language = language;
    // As sessoes antigas do falante apontam para destinos que podem nao existir
    // mais, e a instrucao de sistema so pode ser definida no setup: recriar.
    this.disposeSessionsOf(participantId);
    this.syncSessions();
    return true;
  }

  /** Conjunto de idiomas de destino que o falante precisa alimentar. */
  targetsFor(speakerId) {
    const speaker = this.participants.get(speakerId);
    if (!speaker) return [];
    const targets = new Set();
    for (const other of this.participants.values()) {
      if (other.id === speakerId) continue;
      if (other.language === speaker.language) continue; // mesma lingua, audio original basta
      targets.add(other.language);
    }
    return [...targets];
  }

  /** Cria o que falta e descarta o que sobrou, sem tocar no que ja serve. */
  syncSessions() {
    const wanted = new Set();
    let abertas = 0;

    for (const speaker of this.participants.values()) {
      for (const target of this.targetsFor(speaker.id)) {
        wanted.add(`${speaker.id}|${target}`);
      }
    }

    for (const [key, session] of this.sessions) {
      if (!wanted.has(key)) {
        session.close();
        this.sessions.delete(key);
        activeSessionCount = Math.max(0, activeSessionCount - 1);
      }
    }

    for (const key of wanted) {
      if (this.sessions.has(key)) continue;
      if (activeSessionCount >= config.room.maxTranslationSessions) {
        log.warn(
          `teto de ${config.room.maxTranslationSessions} sessoes atingido; ` +
          `traducao ${key} nao sera criada`
        );
        continue;
      }
      const [speakerId, target] = key.split('|');
      const speaker = this.participants.get(speakerId);
      if (!speaker) continue;

      const session = this.createSession(speaker, target);
      this.sessions.set(key, session);
      activeSessionCount += 1;

      // Abrir o socket agora, e nao na primeira fala. O handshake mais o
      // setupComplete custam perto de 800 ms, e esperar a primeira palavra
      // para pagar isso faz a frase de abertura da chamada chegar quase um
      // segundo mais tarde que todas as outras. Uma sessao aberta e ociosa
      // nao consome tokens: a cobranca e por audio processado.
      //
      // Escalonado: abrir varias sessoes no mesmo instante dispara limitacao
      // de taxa na camada gratuita. Medido em 2026-12-07 — sessoes criadas em
      // rajada fizeram o primeiro audio saltar de ~2,1 s para 3,8 s e 9,7 s.
      // Numa sala de 4 pessoas com idiomas distintos sao varias sessoes de uma
      // vez, que e exatamente o caso que dispara isso.
      setTimeout(() => {
        if (this.sessions.get(key) === session) session.connect();
      }, abertas * 350);
      abertas += 1;
    }
  }

  createSession(speaker, targetLanguage) {
    const session = new TranslationSession({
      id: `${this.id}/${speaker.name}->${targetLanguage}`,
      sourceHint: speaker.language,
      targetLanguage
    });

    session.on('audio', (pcm) => {
      const frame = encodeAudioFrame(BIN_TRANSLATED_AUDIO, speaker.id, pcm);
      for (const listener of this.participants.values()) {
        if (listener.id === speaker.id) continue;
        if (listener.language !== targetLanguage) continue;
        this.sendBinary(listener, frame);
      }
    });

    session.on('transcript', (payload) => {
      const message = {
        type: S2C.TRANSCRIPT,
        speakerId: speaker.id,
        kind: payload.kind,
        text: payload.text,
        language: payload.language,
        final: payload.final,
        at: Date.now()
      };
      // A legenda original vai para todos; a traduzida so para quem usa aquele idioma.
      for (const listener of this.participants.values()) {
        if (payload.kind === 'target' && listener.language !== targetLanguage) continue;
        if (payload.kind === 'target' && listener.id === speaker.id) continue;
        this.sendJson(listener, message);
      }
    });

    session.on('latency', ({ lastMs, avgMs }) => {
      this.sendJson(speaker, {
        type: S2C.METRICS,
        targetLanguage,
        firstAudioMs: lastMs,
        avgFirstAudioMs: avgMs
      });
    });

    // A sessao entrega um codigo, nao um texto de erro. O detalhe fica no log
    // do servidor; para a sala vai so o codigo, que o cliente traduz para o
    // idioma da interface. Assim nenhuma mensagem de biblioteca, caminho de
    // arquivo ou URL chega a tela de quem esta na chamada.
    session.on('fatal', (motivo) => {
      log.error(`sessao ${session.id} falhou (${motivo?.code || 'desconhecido'})`);
      this.broadcast({
        type: S2C.ERROR,
        scope: 'translation',
        code: 'translation-failed',
        message: `A traducao para ${targetLanguage} falhou.`
      });
    });

    session.on('socket-error', ({ message }) => {
      log.debug(`sessao ${session.id}: ${message}`);
    });

    return session;
  }

  /**
   * Descarta as sessoes em que este participante e o falante.
   * Necessario quando ele troca de idioma: a instrucao de sistema so pode ser
   * definida na mensagem de setup, entao a sessao precisa nascer de novo.
   * As sessoes que sobraram sem ouvinte sao removidas por syncSessions().
   */
  disposeSessionsOf(participantId) {
    for (const [key, session] of this.sessions) {
      const speakerId = key.slice(0, key.indexOf('|'));
      if (speakerId !== participantId) continue;
      session.close();
      this.sessions.delete(key);
      activeSessionCount = Math.max(0, activeSessionCount - 1);
    }
  }

  /** Alimenta todas as sessoes de traducao desse falante com o PCM recebido. */
  pushAudio(speakerId, pcm) {
    const speaker = this.participants.get(speakerId);
    if (!speaker) return;
    for (const target of this.targetsFor(speakerId)) {
      const session = this.sessions.get(`${speakerId}|${target}`);
      if (session) session.sendAudio(pcm);
    }
  }

  reapIdleSessions() {
    const now = Date.now();
    for (const [key, session] of this.sessions) {
      if (session.isReady && session.isIdle(now)) {
        log.debug(`fechando sessao ociosa ${key}`);
        session.close();
        // O objeto continua no mapa: sendAudio reabre o socket quando houver fala.
      }
    }
  }

  snapshot() {
    return {
      roomId: this.id,
      maxParticipants: config.room.maxParticipants,
      participants: [...this.participants.values()].map((p) => ({
        id: p.id,
        name: p.name,
        language: p.language,
        speaking: p.speaking
      }))
    };
  }

  sendJson(participant, payload) {
    if (participant.socket.readyState !== 1) return;
    try {
      participant.socket.send(JSON.stringify(payload));
    } catch (err) {
      log.debug('falha ao enviar json:', err.message);
    }
  }

  sendBinary(participant, buffer) {
    if (participant.socket.readyState !== 1) return;
    try {
      participant.socket.send(buffer, { binary: true });
    } catch (err) {
      log.debug('falha ao enviar binario:', err.message);
    }
  }

  broadcast(payload, exceptId = null) {
    for (const participant of this.participants.values()) {
      if (participant.id === exceptId) continue;
      this.sendJson(participant, payload);
    }
  }

  dispose() {
    for (const session of this.sessions.values()) {
      session.close();
      activeSessionCount = Math.max(0, activeSessionCount - 1);
    }
    this.sessions.clear();
    this.participants.clear();
  }
}

export class RoomManager {
  constructor() {
    this.rooms = new Map();
    this._reaper = setInterval(() => {
      for (const room of this.rooms.values()) room.reapIdleSessions();
    }, 30000);
    this._reaper.unref?.();
  }

  /**
   * Devolve a sala; cria se nao existir e houver espaco.
   *
   * O teto importa: sem ele, um cliente que abre conexoes pedindo um nome de
   * sala diferente a cada vez faz o mapa crescer para sempre. Salas vazias sao
   * removidas na saida, entao o teto so e alcancado por abuso real.
   */
  get(roomId, { create = true } = {}) {
    let room = this.rooms.get(roomId);
    if (!room && create) {
      if (this.rooms.size >= config.security.maxSalas) {
        log.warn(`teto de ${config.security.maxSalas} salas atingido; recusando ${roomId}`);
        return null;
      }
      room = new Room(roomId);
      this.rooms.set(roomId, room);
    }
    return room ?? null;
  }

  dropIfEmpty(roomId) {
    const room = this.rooms.get(roomId);
    if (room && room.size === 0) {
      room.dispose();
      this.rooms.delete(roomId);
      log.info(`sala ${roomId} removida (vazia)`);
    }
  }

  stats() {
    return {
      rooms: this.rooms.size,
      participants: [...this.rooms.values()].reduce((a, r) => a + r.size, 0),
      translationSessions: activeSessionCount
    };
  }
}
