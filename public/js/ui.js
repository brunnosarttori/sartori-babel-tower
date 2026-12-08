import { t } from './i18n.js';
/** Camada de DOM: telhas de video, legendas, historico e avisos. */

const $ = (id) => document.getElementById(id);

export const dom = {
  lobby: $('lobby'),
  call: $('call'),
  previewVideo: $('previewVideo'),
  previewMeter: $('previewMeter'),
  previewHint: $('previewHint'),
  joinForm: $('joinForm'),
  nameInput: $('nameInput'),
  roomInput: $('roomInput'),
  linkInput: $('linkInput'),
  linkBlock: $('linkBlock'),
  guestHint: $('guestHint'),
  roomHint: $('roomHint'),
  copyLinkBtn: $('copyLinkBtn'),
  newRoomBtn: $('newRoomBtn'),
  languageSelect: $('languageSelect'),
  testSource: $('testSource'),
  testUrlInput: $('testUrlInput'),
  testUrlBtn: $('testUrlBtn'),
  testFileInput: $('testFileInput'),
  testSourceStatus: $('testSourceStatus'),
  uiLanguageSelect: $('uiLanguageSelect'),
  lobbyStatus: $('lobbyStatus'),
  joinBtn: $('joinBtn'),

  roomBadge: $('roomBadge'),
  latencyBadge: $('latencyBadge'),
  rttBadge: $('rttBadge'),
  togglePanelBtn: $('togglePanelBtn'),
  videoGrid: $('videoGrid'),
  panel: $('panel'),
  historyList: $('historyList'),
  exportBtn: $('exportBtn'),
  clearBtn: $('clearBtn'),

  subtitles: $('subtitles'),
  subtitleSpeaker: $('subtitleSpeaker'),
  subtitleTarget: $('subtitleTarget'),
  subtitleSource: $('subtitleSource'),

  myLangChip: $('myLangChip'),
  callLanguageSelect: $('callLanguageSelect'),
  micBtn: $('micBtn'),
  camBtn: $('camBtn'),
  subsBtn: $('subsBtn'),
  translateBtn: $('translateBtn'),
  leaveBtn: $('leaveBtn'),
  flipBtn: $('flipBtn'),
  volumeToggleBtn: $('volumeToggleBtn'),
  volumeGroup: $('volumeGroup'),
  translatedSink: $('translatedSink'),
  translatedVolume: $('translatedVolume'),
  originalVolume: $('originalVolume'),
  toast: $('toast')
};

export function initialsOf(name) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase() || '?';
}

let toastTimer = null;
export function toast(message, { error = false, ms = 4200 } = {}) {
  dom.toast.textContent = message;
  dom.toast.classList.toggle('toast--error', error);
  dom.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { dom.toast.hidden = true; }, ms);
}

export function fillLanguageSelect(select, languages, selected) {
  select.innerHTML = '';
  for (const lang of languages) {
    const option = document.createElement('option');
    option.value = lang.code;
    option.textContent = lang.name;
    if (lang.code === selected) option.selected = true;
    select.append(option);
  }
}

/** Uma telha de video por participante. */
export class TileBoard {
  constructor(grid, languages) {
    this.grid = grid;
    this.tiles = new Map();
    this.labels = new Map(languages.map((l) => [l.code, l.short]));
    this.focado = null;
    this.onTileClick = null;
  }

  /**
   * Põe uma telha em tela cheia e as demais em miniatura.
   *
   * A posição vertical das miniaturas é calculada aqui, em JavaScript, porque
   * o CSS não sabe o índice de um elemento depois de filtrar o que está em
   * foco — e empilhar por nth-of-type quebra assim que alguém entra ou sai.
   */
  setFoco(participantId) {
    this.focado = this.focado === participantId ? null : participantId;
    const ativo = Boolean(this.focado);
    this.grid.classList.toggle('tem-foco', ativo);

    let indice = 0;
    for (const [id, tile] of this.tiles) {
      const emFoco = id === this.focado;
      tile.root.classList.toggle('em-foco', emFoco);
      if (ativo && !emFoco) {
        tile.root.style.bottom = `${12 + indice * 156}px`;
        indice += 1;
      } else {
        tile.root.style.bottom = '';
      }
    }
    return this.focado;
  }

  shortLang(code) {
    return this.labels.get(code) ?? code.toUpperCase();
  }

  ensure(participant, { self = false } = {}) {
    let tile = this.tiles.get(participant.id);
    if (tile) {
      this.update(participant);
      return tile;
    }

    const root = document.createElement('div');
    root.className = `tile${self ? ' tile--self' : ''}`;
    root.dataset.participant = participant.id;

    root.innerHTML = `
      <div class="tile__placeholder"><div class="tile__initials"></div></div>
      <video autoplay playsinline ${self ? 'muted' : ''}></video>
      <div class="tile__caption">
        <div class="tile__captionTarget"></div>
        <div class="tile__captionSource"></div>
      </div>
      <div class="tile__footer">
        <span class="tile__wave"><span></span><span></span><span></span></span>
        <span class="tile__name"></span>
        <span class="tile__spacer"></span>
        <span class="langchip"></span>
      </div>`;

    tile = {
      root,
      video: root.querySelector('video'),
      placeholder: root.querySelector('.tile__placeholder'),
      initials: root.querySelector('.tile__initials'),
      name: root.querySelector('.tile__name'),
      chip: root.querySelector('.langchip'),
      caption: root.querySelector('.tile__caption'),
      captionTarget: root.querySelector('.tile__captionTarget'),
      captionSource: root.querySelector('.tile__captionSource'),
      captionTimer: null,
      self
    };

    root.addEventListener('click', () => this.onTileClick?.(participant.id));

    this.tiles.set(participant.id, tile);
    this.grid.append(root);
    this.update(participant);
    this.refreshCount();
    return tile;
  }

  update(participant) {
    const tile = this.tiles.get(participant.id);
    if (!tile) return;
    tile.name.textContent = tile.self ? `${participant.name} (${t('tile.you')})` : participant.name;
    tile.initials.textContent = initialsOf(participant.name);
    tile.chip.textContent = this.shortLang(participant.language);
  }

  attachStream(participantId, stream) {
    const tile = this.tiles.get(participantId);
    if (!tile) return;
    if (tile.video.srcObject !== stream) tile.video.srcObject = stream;
    tile.video.muted = true;
    tile.video.volume = 0;
    this.refreshVideoState(participantId, stream);

    // Quem entra só com voz pode ligar a câmera depois, e quem está em vídeo
    // pode perder a faixa. A telha precisa acompanhar as duas coisas.
    for (const track of stream.getVideoTracks()) {
      track.addEventListener('ended', () => this.refreshVideoState(participantId, stream));
      track.addEventListener('mute', () => this.refreshVideoState(participantId, stream));
      track.addEventListener('unmute', () => this.refreshVideoState(participantId, stream));
    }
  }

  refreshVideoState(participantId, stream) {
    const tile = this.tiles.get(participantId);
    if (!tile) return;
    const ativo = stream.getVideoTracks().some((t) => t.readyState === 'live' && !t.muted);
    tile.placeholder.hidden = ativo;
  }

  setVideoVisible(participantId, visible) {
    const tile = this.tiles.get(participantId);
    if (tile) tile.placeholder.hidden = visible;
  }

  setSpeaking(participantId, speaking) {
    this.tiles.get(participantId)?.root.classList.toggle('is-speaking', speaking);
  }

  /**
   * Silencia todos os elementos de vídeo.
   *
   * O som do outro lado não sai mais daqui: ele passa pelo grafo de Web Audio,
   * onde o ganho funciona em qualquer navegador. No iOS, element.volume é
   * somente leitura, então controlar o volume por aqui nunca funcionou — o
   * original tocava a todo volume por cima da tradução.
   *
   * O stream continua preso ao elemento de propósito: o Chrome só deixa as
   * amostras fluírem para o Web Audio enquanto houver um elemento de mídia
   * segurando o stream.
   */
  mudarTodasAsTelhas() {
    for (const tile of this.tiles.values()) {
      tile.video.muted = true;
      tile.video.volume = 0;
    }
  }

  showCaption(participantId, { target, source }) {
    const tile = this.tiles.get(participantId);
    if (!tile) return;
    if (target) tile.captionTarget.textContent = target;
    if (source !== undefined) tile.captionSource.textContent = source;
    tile.caption.classList.add('is-visible');
    clearTimeout(tile.captionTimer);
    tile.captionTimer = setTimeout(() => tile.caption.classList.remove('is-visible'), 4500);
  }

  remove(participantId) {
    const tile = this.tiles.get(participantId);
    if (!tile) return;
    clearTimeout(tile.captionTimer);
    tile.root.remove();
    this.tiles.delete(participantId);
    // Quem estava em foco saiu: volta todo mundo para a divisão normal.
    if (this.focado === participantId) {
      this.focado = null;
      this.grid.classList.remove('tem-foco');
      for (const t of this.tiles.values()) {
        t.root.classList.remove('em-foco');
        t.root.style.bottom = '';
      }
    }
    this.refreshCount();
  }

  refreshCount() {
    this.grid.dataset.count = String(this.tiles.size);
  }
}

/** Histórico: uma entrada por fala, com original e tradução juntos. */
export class History {
  constructor(listEl) {
    this.list = listEl;
    this.entries = [];
    this.nodes = new Map(); // key -> { el, target, source }
  }

  /** Agrupa trechos da mesma fala enquanto ela acontece. */
  upsert(key, { name, self, time, target, source }) {
    let node = this.nodes.get(key);

    if (!node) {
      this.list.querySelector('.panel__empty')?.remove();
      const el = document.createElement('article');
      el.className = `entry${self ? ' entry--self' : ''}`;
      el.innerHTML = `
        <div class="entry__head">
          <span class="entry__name"></span>
          <span class="entry__time"></span>
        </div>
        <div class="entry__target"></div>
        <div class="entry__source"></div>`;
      node = {
        el,
        name: el.querySelector('.entry__name'),
        time: el.querySelector('.entry__time'),
        target: el.querySelector('.entry__target'),
        source: el.querySelector('.entry__source')
      };
      node.name.textContent = name;
      node.time.textContent = time;
      this.nodes.set(key, node);
      this.list.append(el);
      this.entries.push({ key, name, time, target: '', source: '' });
    }

    const record = this.entries.find((e) => e.key === key);
    if (target !== undefined) {
      node.target.textContent = target;
      if (record) record.target = target;
    }
    if (source !== undefined) {
      node.source.textContent = source;
      if (record) record.source = source;
    }

    const nearBottom =
      this.list.scrollHeight - this.list.scrollTop - this.list.clientHeight < 120;
    if (nearBottom) this.list.scrollTop = this.list.scrollHeight;
  }

  clear() {
    this.list.innerHTML = `<p class="panel__empty">${t('call.historyEmpty')}</p>`;
    this.nodes.clear();
    this.entries = [];
  }

  toText(roomId) {
    const lines = [
      `Sartori Babel Tower — ${t('hist.title')} "${roomId}"`,
      new Date().toLocaleString(),
      ''
    ];
    const rotuloOrig = t('hist.original');
    const rotuloTrad = t('hist.translation');
    for (const entry of this.entries) {
      lines.push(`[${entry.time}] ${entry.name}`);
      if (entry.source) lines.push(`  ${rotuloOrig}: ${entry.source}`);
      if (entry.target) lines.push(`  ${rotuloTrad}: ${entry.target}`);
      lines.push('');
    }
    return lines.join('\n');
  }
}
