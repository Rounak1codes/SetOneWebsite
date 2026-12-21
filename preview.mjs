import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';

const publicFiles = new Set([
  '/index.html', '/privacy/index.html', '/style.css', '/phone.css', '/no-script.css', '/scene.js',
  '/assets/newsreader.woff2', '/assets/public.woff2', '/assets/setone.png', '/assets/sample-lunch.webp',
  '/assets/Newsreader-LICENSE.txt', '/assets/PublicSans-LICENSE.txt',
  '/downloads/SetOne-v21.apk',
]);
const types = {'.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css', '.woff2':'font/woff2', '.webp':'image/webp', '.png':'image/png', '.txt':'text/plain', '.apk':'application/vnd.android.package-archive'};
const notFound = await readFile(new URL('./404.html', import.meta.url));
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
    if (extname(path) === '.apk') response.setHeader('Content-Disposition', 'attachment; filename="SetOne-v21.apk"');
    const content = await readFile(new URL('.' + path, import.meta.url));
    response.writeHead(200, {'Content-Type':types[extname(path)], 'Content-Length':content.length});
    response.end(request.method === 'HEAD' ? undefined : content);
  } catch {
    response.writeHead(404, {'Content-Type':types['.html'], 'Content-Length':notFound.length});
    response.end(request.method === 'HEAD' ? undefined : notFound);
  }
});
server.on('error', error => { console.error(error.message); process.exitCode = 1; });
server.listen(Number(process.argv[2] ?? 4173), '127.0.0.1', () => console.log('Preview at http://127.0.0.1:' + server.address().port + '/'));
