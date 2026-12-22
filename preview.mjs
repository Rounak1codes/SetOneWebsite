import http from 'node:http';
import {readFile, readdir} from 'node:fs/promises';
import {extname} from 'node:path';

const root = new URL('./public/', import.meta.url);

const publicFiles = new Set([
  '/index.html', '/privacy/index.html', '/style.css', '/site.css', '/scene.js', '/world.js', '/analytics.js',
  ...(await readdir(new URL('assets/', root))).map(name => '/assets/' + name),
  '/downloads/SetOne-v28.apk',
  '/downloads/latest.json',
  '/auth/recovery/index.html', '/auth/recovery/open-setone.js',
]);
const types = {'.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css', '.woff2':'font/woff2', '.webp':'image/webp', '.png':'image/png', '.jpg':'image/jpeg', '.txt':'text/plain', '.apk':'application/vnd.android.package-archive', '.json':'application/json'};
const notFound = await readFile(new URL('404.html', root));
const headerFile = await readFile(new URL('./_headers', import.meta.url), 'utf8');
const headers = {};
for (const line of headerFile.trim().split(/\r?\n/).slice(1)) {
  const colon = line.indexOf(':');
  headers[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
}
const server = http.createServer(async (request, response) => {
  for (const [name, value] of Object.entries(headers)) response.setHeader(name, value);
  if (!['GET','HEAD'].includes(request.method)) {
    response.writeHead(405, {Allow:'GET, HEAD'});
    response.end();
    return;
  }
  try {
    let path = new URL(request.url, 'http://localhost').pathname;
    if (path === '/privacy') {
      response.writeHead(301, {Location:'/privacy/'});
      response.end();
      return;
    }
    if (path.endsWith('/')) path += 'index.html';
    if (!publicFiles.has(path)) throw Error();
    if (extname(path) === '.apk') response.setHeader('Content-Disposition', 'attachment; filename="SetOne-v28.apk"');
    if (path.startsWith('/assets/')) response.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=2592000');
    if (path === '/downloads/latest.json') response.setHeader('Cache-Control', 'no-store');
    if (path === '/auth/recovery/index.html') response.setHeader('Cache-Control', 'no-store');
    const content = await readFile(new URL('.' + path, root));
    response.writeHead(200, {'Content-Type':types[extname(path)], 'Content-Length':content.length});
    response.end(request.method === 'HEAD' ? undefined : content);
  } catch {
    response.writeHead(404, {'Content-Type':types['.html'], 'Content-Length':notFound.length});
    response.end(request.method === 'HEAD' ? undefined : notFound);
  }
});
server.on('error', error => { console.error(error.message); process.exitCode = 1; });
server.listen(Number(process.argv[2] ?? 4173), '127.0.0.1', () => console.log('Preview at http://127.0.0.1:' + server.address().port + '/'));
