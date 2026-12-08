/**
 * Conjunto curado de idiomas.
 * Os codigos sao BCP-47 exatamente como a documentacao do Gemini Live Translate
 * os publica. Note que portugues do Brasil e de Portugal sao codigos distintos,
 * e que chines usa zh-Hans / zh-Hant, nao zh-CN / zh-TW.
 *
 * Para ampliar para os 70+ idiomas suportados, basta acrescentar entradas aqui:
 * nada mais no sistema depende desta lista estar pequena.
 */
export const LANGUAGES = [
  { code: 'pt-BR',  name: 'Portugues (Brasil)',  short: 'PT-BR', flag: 'BR' },
  { code: 'en',     name: 'Ingles',              short: 'EN',    flag: 'US' },
  { code: 'es',     name: 'Espanhol',            short: 'ES',    flag: 'ES' },
  { code: 'fr',     name: 'Frances',             short: 'FR',    flag: 'FR' },
  { code: 'de',     name: 'Alemao',              short: 'DE',    flag: 'DE' },
  { code: 'it',     name: 'Italiano',            short: 'IT',    flag: 'IT' },
  { code: 'ja',     name: 'Japones',             short: 'JA',    flag: 'JP' },
  { code: 'ko',     name: 'Coreano',             short: 'KO',    flag: 'KR' },
  { code: 'zh-Hans',name: 'Chines (simplificado)',short: 'ZH',   flag: 'CN' },
  { code: 'ar',     name: 'Arabe',               short: 'AR',    flag: 'SA' },
  { code: 'hi',     name: 'Hindi',               short: 'HI',    flag: 'IN' },
  { code: 'ru',     name: 'Russo',               short: 'RU',    flag: 'RU' },
  { code: 'pt-PT',  name: 'Portugues (Portugal)',short: 'PT-PT', flag: 'PT' }
];

const BY_CODE = new Map(LANGUAGES.map((l) => [l.code, l]));

export function isSupported(code) {
  return BY_CODE.has(code);
}

export function getLanguage(code) {
  return BY_CODE.get(code) ?? null;
}

export function labelOf(code) {
  return BY_CODE.get(code)?.name ?? code;
}
