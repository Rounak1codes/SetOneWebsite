import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve, sep, extname} from 'node:path';

const root = fileURLToPath(new URL('.', import.meta.url));
const types = {'.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css', '.ttf':'font/ttf', '.png':'image/png', '.txt':'text/plain'};
const server = http.createServer(async (request, response) => {
  try {
    let path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = resolve(root, '.' + path);
    if (!file.startsWith(resolve(root) + sep) || !types[extname(file)]) throw Error();
    const content = await readFile(file);
    response.writeHead(200, {'Content-Type':types[extname(file)]});
    response.end(content);
  } catch {
    response.writeHead(404);
    response.end('Page not found');
  }
});
server.on('error', error => { console.error(error.message); process.exitCode = 1; });
server.listen(Number(process.argv[2] ?? 4173), '127.0.0.1', () => console.log('Preview at http://127.0.0.1:' + server.address().port + '/'));
