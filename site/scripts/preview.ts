// Serves dist/ locally under the same sub-path GitHub Pages uses, to test relative links.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = resolve(fileURLToPath(import.meta.url), '../../dist');
const prefix = process.env.SITE_BASE_PATH ?? '/My-Portifolio/';
const types: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.xml': 'application/xml', '.txt': 'text/plain' };
const port = Number(process.env.PORT ?? 4321);

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (!url.pathname.startsWith(prefix)) { res.writeHead(302, { location: prefix }); res.end(); return; }
  let path = normalize(url.pathname.slice(prefix.length)).replace(/^(\.\.[/\\])+/, '');
  if (path === '' || path.endsWith('/') || path === '.') path = join(path, 'index.html');
  try {
    const body = await readFile(join(dist, path));
    res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/html' });
    res.end(await readFile(join(dist, '404.html')).catch(() => 'not found'));
  }
}).listen(port, () => console.log(`preview on http://localhost:${port}${prefix}`));
