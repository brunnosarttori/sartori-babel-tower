/**
 * Log minimo, com redacao de segredos no caminho de saida.
 *
 * A redacao fica AQUI, e nao em cada chamada, porque a unica garantia que
 * funciona e a que nao depende de alguem lembrar. Qualquer log do processo
 * passa por esta funcao antes de virar texto no terminal ou no arquivo.
 */
const LEVELS = { error: 0, warn: 1, info: 2, debug: 3 };

let current = LEVELS.info;
let redator = (x) => x;

export function setLogLevel(name) {
  if (name && name in LEVELS) current = LEVELS[name];
}

/**
 * Instala a funcao de redacao. Chamada uma vez na subida do servidor.
 * Fica como injecao para evitar ciclo de import entre log.js e security.js,
 * que por sua vez importa config.js, que importa log.js.
 */
export function setRedactor(fn) {
  if (typeof fn === 'function') redator = fn;
}

function limpar(valor) {
  if (typeof valor === 'string') return redator(valor);
  if (valor instanceof Error) {
    // Nunca deixar o objeto de erro inteiro vazar: a propriedade `target` de
    // um erro do ws carrega a URL do socket, e a URL ja carregou a chave.
    const e = new Error(redator(valor.message));
    e.stack = redator(valor.stack || '');
    return e;
  }
  return valor;
}

function emit(level, scope, args) {
  if (LEVELS[level] > current) return;
  const stamp = new Date().toISOString().slice(11, 23);
  const line = `${stamp} ${level.toUpperCase().padEnd(5)} [${scope}]`;
  const limpos = args.map(limpar);
  if (level === 'error') console.error(line, ...limpos);
  else if (level === 'warn') console.warn(line, ...limpos);
  else console.log(line, ...limpos);
}

export function logger(scope) {
  return {
    error: (...a) => emit('error', scope, a),
    warn: (...a) => emit('warn', scope, a),
    info: (...a) => emit('info', scope, a),
    debug: (...a) => emit('debug', scope, a)
  };
}
