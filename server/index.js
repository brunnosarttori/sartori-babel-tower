import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { config, assertConfigured } from './config.js';
import { logger, setRedactor } from './log.js';
import { LANGUAGES } from './languages.js';
import { RoomManager } from './room.js';
import { serveStatic } from './static.js';
import { C2S, S2C, BIN_MIC_AUDIO, decodeAudioFrame } from './protocol.js';
import {
  clientIp, origemPermitida, aplicarCors, aplicarCabecalhos, redigir
} from './security.js';
import {
  criarLimitadores, OrcamentoDaConexao, LIMITES,
  limparNome, limparSala, idiomaValido, sinalValido, idValido, carimboValido, audioValido
} from './limits.js';

// Instalado antes de qualquer outra coisa: a partir daqui nenhum log do
// processo sai sem passar pela redacao de segredos.
setRedactor(redigir);

const log = logger('server');
const rooms = new RoomManager();
const limites = criarLimitadores();

try {
  assertConfigured();
} catch (err) {
  log.error(err.message);
  log.error('O servidor vai subir mesmo assim, mas a traducao nao vai funcionar.');
}

/* ====================== HTTP ====================== */

const server = http.createServer((req, res) => {
  aplicarCabecalhos(req, res);

  const ip = clientIp(req);
  if (!limites.http.permitir(ip)) {
    res.writeHead(429, { 'Retry-After': '10', 'Content-Type': 'text/plain; charset=utf-8' })
      .end('Muitas requisicoes.');
    return;
  }

  if (req.url?.startsWith('/api/')) {
    // Devolve true quando ja respondeu (preflight ou origem recusada).
    if (aplicarCors(req, res)) return;
  }

  if (req.url === '/api/config') {
    // Contrato deste endpoint: diz SE a traducao esta configurada, nunca com
    // o que. translationReady e booleano de proposito, e e o unico campo que
    // toca no assunto da chave.
    let publicUrl = '';
    try {
      publicUrl = fs.readFileSync(path.join(config.root, 'logs', 'public-url.txt'), 'utf8').trim();
    } catch { /* sem tunel: o lobby usa a origem atual */ }

    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(
      JSON.stringify({
        languages: LANGUAGES,
        maxParticipants: config.room.maxParticipants,
        audio: config.audio,
        model: config.gemini.model,
        translationReady: Boolean(config.gemini.apiKey),
        publicUrl
      })
    );
    return;
  }

  if (req.url === '/api/health') {
    // Quantas salas existem e quanta gente esta online e informacao util para
    // quem administra e util tambem para quem quer medir o alvo. Por padrao
    // responde so que esta vivo; o detalhe sai com EXPOSE_HEALTH=1.
    const corpo = config.security.exposeHealth
      ? { ok: true, uptime: Math.round(process.uptime()), ...rooms.stats() }
      : { ok: true };
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(corpo));
    return;
  }

  serveStatic(req, res);
});

// Slowloris: conexao aberta que manda cabecalho byte a byte para segurar um
// soquete. Sem estes tetos, o Node espera indefinidamente.
server.headersTimeout = 20000;
server.requestTimeout = 30000;
server.keepAliveTimeout = 65000;
server.maxHeadersCount = 64;

/* ====================== WebSocket ====================== */

const wss = new WebSocketServer({
  server,
  path: '/ws',
  // Era 1 MB. O maior payload legitimo e um SDP de alguns KB; um quadro de
  // audio tem 3,2 KB. 64 KB ja e folga larga e corta o custo de uma mensagem
  // gigante antes de ela virar string na memoria.
  maxPayload: 64 * 1024,

  /**
   * Portao de entrada da conexao. Roda antes do upgrade, entao recusar aqui
   * custa quase nada.
   */
  verifyClient({ origin, req }, aceitar) {
    const ip = clientIp(req);

    if (!origemPermitida(origin, req.headers.host)) {
      log.warn(`origem recusada: ${origin || '(sem Origin)'} de ${ip}`);
      return aceitar(false, 403, 'Origem nao permitida');
    }
    if (!limites.handshake.permitir(ip)) {
      log.warn(`handshake limitado para ${ip}`);
      return aceitar(false, 429, 'Muitas conexoes');
    }
    if (!limites.simultaneas.entrar(ip)) {
      log.warn(`conexoes simultaneas demais para ${ip}`);
      return aceitar(false, 429, 'Conexoes simultaneas demais');
    }
    req._babelIp = ip;
    return aceitar(true);
  }
});

wss.on('connection', (socket, req) => {
  /** @type {{room: import('./room.js').Room, id: string} | null} */
  let session = null;
  const ip = req._babelIp || clientIp(req);
  const orcamento = new OrcamentoDaConexao();
  let contabilizado = true;

  socket.isAlive = true;
  socket.on('pong', () => { socket.isAlive = true; });

  // O codigo deixa o cliente traduzir a mensagem para o idioma da interface;
  // o texto segue junto como reserva para codigos que ele nao conhece.
  const fail = (message, code = null) => {
    try {
      socket.send(JSON.stringify({ type: S2C.ERROR, scope: 'session', code, message }));
    } catch { /* socket ja fechado */ }
  };

  // Uma vez so. Sem esta trava, a enxurrada que dispara a derrubada tambem
  // dispara uma linha de log por mensagem, e o log vira o proprio ataque:
  // mil linhas por segundo enchem disco e consomem CPU.
  let derrubado = false;
  const derrubar = (motivo) => {
    if (derrubado) return;
    derrubado = true;
    log.warn(`derrubando ${ip}: ${motivo}`);
    try { socket.close(1008, motivo); } catch { /* ja morto */ }
    setTimeout(() => { try { socket.terminate(); } catch { /* ja morto */ } }, 200).unref?.();
  };

  socket.on('message', (data, isBinary) => {
    if (isBinary) {
      if (!session) return;
      if (!orcamento.permitir('audio')) {
        if (orcamento.abusiva()) derrubar('fluxo de audio acima do limite');
        return;
      }
      const frame = decodeAudioFrame(data);
      if (!frame || frame.type !== BIN_MIC_AUDIO) return;
      if (!audioValido(frame.pcm)) return;
      // O id vem do servidor, nunca do cliente: ignoramos frame.id de proposito.
      session.room.pushAudio(session.id, frame.pcm);
      return;
    }

    if (!orcamento.permitir('controle')) {
      if (orcamento.abusiva()) derrubar('mensagens de controle acima do limite');
      return;
    }

    let msg;
    try {
      msg = JSON.parse(data.toString('utf8'));
    } catch {
      return;
    }
    // JSON.parse('5') devolve um numero; sem esta checagem msg.type explodiria
    // em acesso a propriedade de valor primitivo em alguns caminhos.
    if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return;

    switch (msg.type) {
      case C2S.JOIN: {
        if (session) return;

        const roomId = limparSala(msg.roomId);
        const room = rooms.get(roomId);
        if (!room) {
          fail('O servidor esta no limite de salas. Tente de novo em instantes.', 'server-busy');
          socket.close(1013, 'servidor ocupado');
          return;
        }
        if (room.isFull()) {
          fail(
            `A sala ${roomId} ja tem o maximo de ${config.room.maxParticipants} participantes.`,
            'room-full'
          );
          socket.close(1000, 'sala cheia');
          return;
        }

        const participant = room.add({
          socket,
          name: limparNome(msg.name),
          language: idiomaValido(msg.language) ? msg.language : 'pt-BR'
        });
        session = { room, id: participant.id };

        socket.send(JSON.stringify({
          type: S2C.WELCOME,
          selfId: participant.id,
          ...room.snapshot()
        }));

        room.broadcast({
          type: S2C.PEER_JOINED,
          participant: {
            id: participant.id,
            name: participant.name,
            language: participant.language
          }
        }, participant.id);
        break;
      }

      case C2S.SET_LANGUAGE: {
        if (!session) return;
        if (!idiomaValido(msg.language)) {
          fail('Idioma nao suportado.', 'bad-language');
          return;
        }
        if (!session.room.setLanguage(session.id, msg.language)) return;
        session.room.broadcast({ type: S2C.ROOM_STATE, ...session.room.snapshot() });
        break;
      }

      case C2S.SIGNAL: {
        if (!session) return;
        // A sinalizacao chega em rajada ao abrir a chamada (os candidatos ICE
        // saem quase todos juntos), por isso tem balde proprio e largo.
        if (!orcamento.permitir('sinal')) {
          if (orcamento.abusiva()) derrubar('sinalizacao acima do limite');
          return;
        }
        if (!idValido(msg.to)) return;
        if (!sinalValido(msg.data)) return;
        const target = session.room.participants.get(msg.to);
        if (!target) return;
        session.room.sendJson(target, {
          type: S2C.SIGNAL,
          from: session.id,
          data: msg.data
        });
        break;
      }

      case C2S.SPEAKING: {
        if (!session) return;
        const me = session.room.participants.get(session.id);
        if (!me) return;
        const speaking = Boolean(msg.speaking);
        if (me.speaking === speaking) return;
        me.speaking = speaking;
        session.room.broadcast({
          type: S2C.SPEAKING,
          participantId: session.id,
          speaking
        });
        break;
      }

      case C2S.PING:
        // msg.t volta para o cliente: so numero, para nao transformar o
        // servidor em espelho de um objeto arbitrario escolhido por quem chama.
        socket.send(JSON.stringify({
          type: S2C.PONG,
          t: carimboValido(msg.t) ? msg.t : null,
          serverTime: Date.now()
        }));
        break;

      case C2S.LEAVE:
        socket.close(1000, 'saida solicitada');
        break;

      default:
        break;
    }
  });

  socket.on('close', () => {
    if (contabilizado) {
      limites.simultaneas.sair(ip);
      contabilizado = false;
    }
    if (!session) return;
    const { room, id } = session;
    const participant = room.remove(id);
    session = null;
    if (participant) {
      room.broadcast({ type: S2C.PEER_LEFT, participantId: id });
    }
    rooms.dropIfEmpty(room.id);
  });

  socket.on('error', (err) => log.debug('socket do cliente com erro:', err.message));
});

// Derruba conexoes mortas: importante atras de proxies que nao fecham o socket.
const heartbeat = setInterval(() => {
  for (const socket of wss.clients) {
    if (socket.isAlive === false) {
      socket.terminate();
      continue;
    }
    socket.isAlive = false;
    socket.ping();
  }
}, 30000);
heartbeat.unref?.();

/* ====================== rede de seguranca ====================== */

// Uma excecao solta nao pode derrubar chamadas em andamento. O log passa pela
// redacao, entao nem aqui uma chave escapa para o terminal.
process.on('uncaughtException', (err) => {
  log.error('excecao nao tratada:', err);
});
process.on('unhandledRejection', (motivo) => {
  log.error('promessa rejeitada sem tratamento:', motivo instanceof Error ? motivo : String(motivo));
});

server.listen(config.http.port, config.http.host, () => {
  log.info(`Sartori Babel Tower em http://localhost:${config.http.port}`);
  log.info(`modelo: ${config.gemini.model} | traducao configurada: ${Boolean(config.gemini.apiKey)}`);
  const origens = config.security.allowedOrigins;
  log.info(
    `origens: ${origens.length ? origens.join(', ') : 'mesma origem + local + tunel'}` +
    `${config.security.strictOrigin ? ' (estrito)' : ''}` +
    ` | proxy confiavel: ${config.security.trustProxy}` +
    ` | audio max ${LIMITES.audioBytes / 1024} KB`
  );
});

function shutdown(signal) {
  log.info(`${signal} recebido, encerrando...`);
  clearInterval(heartbeat);
  limites.http.parar();
  limites.handshake.parar();
  for (const room of rooms.rooms.values()) room.dispose();
  wss.close();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref?.();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
