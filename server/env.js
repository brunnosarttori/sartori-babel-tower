/**
 * Leitor de .env sem dependencia externa.
 * Mantemos o projeto com uma unica dependencia (ws) para que o deploy
 * em hospedagem compartilhada seja um npm install trivial.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(here, '..');

function parse(content) {
  const out = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

export function loadEnv() {
  const file = path.join(ROOT, '.env');
  if (!fs.existsSync(file)) return;
  const parsed = parse(fs.readFileSync(file, 'utf8'));
  for (const [key, value] of Object.entries(parsed)) {
    // Variaveis reais do sistema tem prioridade sobre o arquivo.
    if (process.env[key] === undefined) process.env[key] = value;
  }
}
