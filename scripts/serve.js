import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { once } from 'node:events';
import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = new URL('../', import.meta.url);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
};

// Only serve the public runtime. Never expose repository metadata or local developer files.
function assetPath(requestUrl, base) {
  const { pathname } = new URL(requestUrl, 'http://localhost');
  if (!pathname.startsWith(base)) return null;
  const name = decodeURIComponent(pathname.slice(base.length)) || 'index.html';
  if (['index.html', 'sw.js', 'manifest.webmanifest'].includes(name)) return name;
  if (!/^(src|assets|mediapipe)\//.test(name)) return null;
  if (!name.split('/').every((part) => /^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(part))) return null;
  return name;
}

export function staticFiles(base = '/') {
  return async (req, res) => {
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }

    try {
      const name = assetPath(req.url, base);
      if (!name) return res.writeHead(404).end();
      const file = new URL(name, root);
      const info = await stat(file);
      if (!info.isFile()) return res.writeHead(404).end();
      res.writeHead(200, {
        'Content-Type': types[extname(name)] || 'application/octet-stream',
        'Content-Length': info.size,
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      });
      if (req.method === 'HEAD') return res.end();
      createReadStream(file)
        .on('error', () => res.destroy())
        .pipe(res);
    } catch {
      res.writeHead(404).end();
    }
  };
}

export async function serve({
  port = 0,
  host = '127.0.0.1',
  base = '/',
  handler = staticFiles(base),
} = {}) {
  const server = createServer(handler);
  server.listen(port, host);
  await once(server, 'listening');
  return server;
}

async function main() {
  const args = process.argv.slice(2);
  const requested = args.includes('--port') ? args[args.indexOf('--port') + 1] : process.env.PORT;
  const port = Number(requested ?? 8080);
  if (!Number.isInteger(port) || port < 0 || port > 65535 || (args.length && !requested)) {
    throw new Error('用法：npm start -- --port 8080（可用 0 自动分配端口）');
  }
  const host = process.env.HOST || '127.0.0.1';
  const server = await serve({ port, host }).catch((error) => {
    if (error.code !== 'EADDRINUSE') throw error;
    console.info('端口 %s 已被占用，将自动分配空闲端口。', port);
    return serve({ host });
  });
  const address = host.includes(':') ? '[' + host + ']' : host;
  console.info('Magic Canvas Studio  http://%s:%d/', address, server.address().port);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await main();
}
