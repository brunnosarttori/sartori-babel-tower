/**
 * Limite de taxa e validacao de payload.
 *
 * Balde de fichas (token bucket) em memoria, sem dependencia e sem banco:
 * cada chave ganha fichas a uma taxa constante ate um teto. Uma rajada curta
 * passa (o que importa: as trocas de ICE do WebRTC chegam todas de uma vez),
 * e o uso sustentado fica preso na taxa de reposicao.
 */
import { config } from './config.js';
import { isSupported } from './languages.js';

export class Balde {
  /**
   * @param {number} capacidade fichas acumulaveis (tamanho da rajada)
   * @param {number} porSegundo reposicao por segundo (taxa sustentada)
   */
  constructor(capacidade, porSegundo) {
    this.capacidade = capacidade;
    this.porSegundo = porSegundo;
    this.fichas = capacidade;
    this.carimbo = Date.now();
  }

  pegar(n = 1) {
    const agora = Date.now();
    const decorrido = (agora - this.carimbo) / 1000;
    if (decorrido > 0) {
      this.fichas = Math.min(this.capacidade, this.fichas + decorrido * this.porSegundo);
      this.carimbo = agora;
    }
    if (this.fichas < n) return false;
    this.fichas -= n;
    return true;
  }

  /** Cheio ha mais de `ms`: pode ser descartado sem mudar o comportamento. */
  descartavel(ms = 300000) {
    return this.fichas >= this.capacidade && Date.now() - this.carimbo > ms;
  }
}

/**
 * Um balde por chave (IP, normalmente), com faxina periodica.
 *
 * O mapa e a parte perigosa: quem gira o IP de origem faz o mapa crescer sem
 * parar, e o limitador vira o vazamento de memoria que ele deveria prevenir.
 * Por isso ha teto de entradas e varredura dos baldes ociosos.
 */
export class LimitadorPorChave {
  constructor({ capacidade, porSegundo, maxChaves = 5000 }) {
    this.capacidade = capacidade;
    this.porSegundo = porSegundo;
    this.maxChaves = maxChaves;
    this.mapa = new Map();
    this._faxina = setInterval(() => this.limpar(), 60000);
    this._faxina.unref?.();
  }

  permitir(chave, n = 1) {
    let balde = this.mapa.get(chave);
    if (!balde) {
      if (this.mapa.size >= this.maxChaves) {
        this.limpar();
        // Ainda cheio depois da faxina: o servidor esta sob pressao e e mais
        // seguro negar do que crescer sem limite.
        if (this.mapa.size >= this.maxChaves) return false;
      }
      balde = new Balde(this.capacidade, this.porSegundo);
      this.mapa.set(chave, balde);
    }
    return balde.pegar(n);
  }

  limpar() {
    for (const [chave, balde] of this.mapa) {
      if (balde.descartavel()) this.mapa.delete(chave);
    }
  }

  parar() {
    clearInterval(this._faxina);
  }
}

/** Conexoes simultaneas por IP: impede que um cliente ocupe a sala toda. */
export class ContadorPorIp {
  constructor(teto) {
    this.teto = teto;
    this.mapa = new Map();
  }

  entrar(ip) {
    const n = this.mapa.get(ip) || 0;
    if (n >= this.teto) return false;
    this.mapa.set(ip, n + 1);
    return true;
  }

  sair(ip) {
    const n = (this.mapa.get(ip) || 1) - 1;
    if (n <= 0) this.mapa.delete(ip);
    else this.mapa.set(ip, n);
  }
}

/**
 * Orcamento de mensagens de uma conexao WebSocket.
 *
 * Tres baldes, porque os tres fluxos tem ritmos muito diferentes:
 *  - audio: um quadro a cada 100 ms, ou seja 10/s em uso normal;
 *  - sinalizacao: silencio, exceto uma rajada de ICE ao conectar;
 *  - controle: eventos humanos, raros.
 *
 * Um unico balde para tudo teria de ser largo o bastante para a rajada de ICE,
 * e ai nao limitaria mais o audio, que e justamente o fluxo que custa dinheiro.
 */
export class OrcamentoDaConexao {
  constructor() {
    this.audio = new Balde(60, 20);      // normal 10/s; 60 de rajada
    this.sinal = new Balde(80, 10);      // rajada de ICE na abertura
    this.controle = new Balde(40, 5);    // join, idioma, speaking, ping
    this.faltas = 0;
  }

  /** Devolve true quando pode seguir; conta falta quando estoura. */
  permitir(tipo) {
    const balde = this[tipo] || this.controle;
    if (balde.pegar()) return true;
    this.faltas += 1;
    return false;
  }

  /** Estouro sustentado: nao e usuario lento, e script. */
  abusiva() {
    return this.faltas > 200;
  }
}

/* ------------------------------------------------------------------ *
 * Validacao de payload
 * ------------------------------------------------------------------ *
 * Tudo que chega do cliente e hostil ate prova em contrario. Cada campo tem
 * tipo, tamanho e alfabeto definidos aqui, num lugar so.
 */

export const LIMITES = {
  nome: 32,
  sala: 48,
  sinalBytes: 16 * 1024,   // SDP de uma chamada cabe folgado
  audioBytes: 64 * 1024    // um quadro de 100 ms a 16 kHz tem 3200 bytes
};

/**
 * Nome exibido.
 *
 * Alem do tamanho, remove caracteres de controle e de formatacao (categoria
 * Unicode C). Isso cobre quebra de linha, que injetaria linha falsa no log do
 * servidor, e as marcas de inversao de direcao (U+202E e vizinhas), que
 * deixam um nome parecer outro na tela de quem recebe.
 */
export function limparNome(valor) {
  if (typeof valor !== 'string') return 'Convidado';
  const limpo = valor
    .replace(/\p{C}/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, LIMITES.nome);
  return limpo || 'Convidado';
}

/** Nome de sala: minusculas, digitos, hifen e sublinhado. */
export function limparSala(valor) {
  if (typeof valor !== 'string') return 'lobby';
  const limpo = valor
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, LIMITES.sala);
  return limpo || 'lobby';
}

export function idiomaValido(valor) {
  return typeof valor === 'string' && valor.length <= 16 && isSupported(valor);
}

/**
 * Dados de sinalizacao do WebRTC.
 *
 * O servidor e so um carteiro aqui: nao interpreta SDP nem ICE, e verificar o
 * formato exato quebraria com a proxima versao do navegador. O que ele impoe e
 * o que pode machucar: precisa ser objeto (nao uma string gigante), e precisa
 * caber num tamanho que uma sinalizacao real nunca ultrapassa.
 */
export function sinalValido(dados) {
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return false;
  let serializado;
  try {
    serializado = JSON.stringify(dados);
  } catch {
    return false;
  }
  return Boolean(serializado) && Buffer.byteLength(serializado, 'utf8') <= LIMITES.sinalBytes;
}

/** Identificador de participante: so o formato que o servidor emite. */
export function idValido(valor) {
  return typeof valor === 'string' && /^[0-9a-f]{8}$/.test(valor);
}

/** Carimbo do ping: numero finito, para nao devolver um objeto arbitrario. */
export function carimboValido(valor) {
  return typeof valor === 'number' && Number.isFinite(valor);
}

export function audioValido(pcm) {
  return Boolean(pcm) && pcm.length > 0 && pcm.length <= LIMITES.audioBytes;
}

/** Fabrica os limitadores de HTTP e de handshake a partir da configuracao. */
export function criarLimitadores() {
  const http = config.security.httpPorMinuto;
  const ws = config.security.wsPorMinuto;
  return {
    http: new LimitadorPorChave({ capacidade: Math.max(10, http), porSegundo: http / 60 }),
    handshake: new LimitadorPorChave({ capacidade: Math.max(5, ws), porSegundo: ws / 60 }),
    simultaneas: new ContadorPorIp(config.security.socketsPorIp)
  };
}
