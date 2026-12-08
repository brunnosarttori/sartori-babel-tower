import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8'
};

const PUBLIC_DIR = path.join(config.root, 'public');

// Comparar com o separador no fim. Sem ele, startsWith(PUBLIC_DIR) tambem
// aceitaria uma pasta irma chamada "public-algo", que e o erro classico
// desta verificacao.
const RAIZ = PUBLIC_DIR.endsWith(path.sep) ? PUBLIC_DIR : PUBLIC_DIR + path.sep;

export function serveStatic(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end('Method Not Allowed');
    return;
  }

  let requested;
  try {
    requested = decodeURIComponent((req.url || '/').split('?')[0]);
  } catch {
    // %zz e companhia: URL malformada nao derruba o servidor.
    res.writeHead(400).end('Bad Request');
    return;
  }

  // Byte nulo trunca o caminho em algumas camadas de sistema de arquivos.
  if (requested.includes('\u0000')) {
    res.writeHead(400).end('Bad Request');
    return;
  }

  const relative = requested === '/' ? '/index.html' : requested;

  const absolute = path.join(PUBLIC_DIR, path.normalize(relative));
  if (absolute !== PUBLIC_DIR && !absolute.startsWith(RAIZ)) {
    res.writeHead(403).end('Forbidden');
    return;
  }

  fs.stat(absolute, (err, stat) => {
    if (err || !stat.isFile()) {
      // Qualquer rota desconhecida cai no app (links de sala tipo /r/minha-sala).
      const fallback = path.join(PUBLIC_DIR, 'index.html');
      fs.readFile(fallback, (fbErr, body) => {
        if (fbErr) {
          res.writeHead(404).end('Not found');
          return;
        }
        res.writeHead(200, { 'Content-Type': MIME['.html'] }).end(body);
      });
      return;
    }

    const ext = path.extname(absolute).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=300'
    });
    fs.createReadStream(absolute).pipe(res);
  });
}
