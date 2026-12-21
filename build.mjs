import {cp, mkdir} from 'node:fs/promises';

const output = new URL('./public/', import.meta.url);
await mkdir(output, {recursive:true});
for (const path of ['index.html', '404.html', 'style.css', 'phone.css', 'no-script.css', 'scene.js', 'assets', 'privacy', 'downloads']) {
  await cp(new URL(path, import.meta.url), new URL(path, output), {recursive:true});
}
