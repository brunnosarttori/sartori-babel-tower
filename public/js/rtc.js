import { C2S } from './protocol.js';

const STUN_SERVERS = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }
];

/** STUN sempre; TURN apenas se estiver configurado em public/config.js. */
function iceServers() {
  const turn = window.BABEL_TOWER_CONFIG?.turn ?? [];
  return [...STUN_SERVERS, ...turn];
}

/**
 * Malha WebRTC.
 *
 * Video e audio original vao direto de navegador para navegador. Nada disso
 * passa pelo servidor nem pelo Gemini: o modelo so aceita audio, e enviar video
 * para a nuvem so acrescentaria latencia e custo.
 *
 * Para evitar colisao de ofertas, quem ja estava na sala e que oferece ao
 * recem-chegado. O recem-chegado so responde.
 */
export class MeshConnection extends EventTarget {
  constructor(signal) {
    super();
    this.signal = signal;
    this.localStream = null;
    this.peers = new Map(); // peerId -> { pc, stream }
    this.pendingCandidates = new Map();
  }

  setLocalStream(stream) {
    this.localStream = stream;
    for (const { pc } of this.peers.values()) {
      for (const track of stream.getTracks()) {
        const sender = pc.getSenders().find((s) => s.track?.kind === track.kind);
        if (sender) sender.replaceTrack(track);
        else pc.addTrack(track, stream);
      }
    }
  }

  createPeer(peerId, { initiator }) {
    if (this.peers.has(peerId)) return this.peers.get(peerId);

    const pc = new RTCPeerConnection({ iceServers: iceServers(), bundlePolicy: 'max-bundle' });
    const entry = { pc, stream: new MediaStream(), initiator };
    this.peers.set(peerId, entry);

    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        pc.addTrack(track, this.localStream);
      }
    }

    pc.onicecandidate = (event) => {
      if (!event.candidate) return;
      this.signal.send({
        type: C2S.SIGNAL,
        to: peerId,
        data: { candidate: event.candidate }
      });
    };

    pc.ontrack = (event) => {
      for (const track of event.streams[0]?.getTracks?.() ?? [event.track]) {
        entry.stream.addTrack(track);
      }
      this.dispatchEvent(new CustomEvent('stream', { detail: { peerId, stream: entry.stream } }));
    };

    pc.onconnectionstatechange = () => {
      const state = pc.connectionState;
      this.dispatchEvent(new CustomEvent('state', { detail: { peerId, state } }));
      if (state === 'failed') {
        const temTurn = (window.BABEL_TOWER_CONFIG?.turn ?? []).length > 0;
        console.warn(
          `[rtc] conexão com ${peerId} falhou.` +
          (temTurn
            ? ' Confira as credenciais do TURN em public/config.js.'
            : ' Provável NAT simétrico (CGNAT). Configure turn[] em public/config.js.')
        );
        pc.restartIce();
      }
    };

    if (initiator) this.negotiate(peerId);
    return entry;
  }

  async negotiate(peerId) {
    const entry = this.peers.get(peerId);
    if (!entry) return;
    const offer = await entry.pc.createOffer();
    await entry.pc.setLocalDescription(offer);
    this.signal.send({ type: C2S.SIGNAL, to: peerId, data: { sdp: entry.pc.localDescription } });
  }

  async handleSignal(fromId, data) {
    let entry = this.peers.get(fromId);
    if (!entry) entry = this.createPeer(fromId, { initiator: false });
    const { pc } = entry;

    if (data.sdp) {
      await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));

      const queued = this.pendingCandidates.get(fromId) ?? [];
      for (const candidate of queued) {
        await pc.addIceCandidate(candidate).catch(() => {});
      }
      this.pendingCandidates.delete(fromId);

      if (data.sdp.type === 'offer') {
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.signal.send({ type: C2S.SIGNAL, to: fromId, data: { sdp: pc.localDescription } });
      }
      return;
    }

    if (data.candidate) {
      const candidate = new RTCIceCandidate(data.candidate);
      if (!pc.remoteDescription) {
        // Candidatos podem chegar antes da SDP; guardamos ate ter onde aplicar.
        const list = this.pendingCandidates.get(fromId) ?? [];
        list.push(candidate);
        this.pendingCandidates.set(fromId, list);
        return;
      }
      await pc.addIceCandidate(candidate).catch(() => {});
    }
  }

  drop(peerId) {
    const entry = this.peers.get(peerId);
    if (!entry) return;
    entry.pc.close();
    this.peers.delete(peerId);
    this.pendingCandidates.delete(peerId);
  }

  closeAll() {
    for (const id of [...this.peers.keys()]) this.drop(id);
  }
}
