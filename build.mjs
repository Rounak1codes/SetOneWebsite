import {cp, mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';

const output = new URL('./public/', import.meta.url);
await mkdir(output, {recursive:true});
for (const path of ['index.html', '404.html', 'style.css', 'phone.css', 'no-script.css', 'landing.css', 'assets', 'privacy', 'downloads']) {
  await cp(new URL(path, import.meta.url), new URL(path, output), {recursive:true});
}

await build({
  entryPoints: ['scene.js', 'analytics.js'].map(path => fileURLToPath(new URL(path, import.meta.url))),
  outdir: fileURLToPath(output),
  define: {
    'process.env.VERCEL_ENV': JSON.stringify(process.env.VERCEL_ENV ?? 'local'),
  },
  bundle: true,
  minify: true,
  target: 'es2020',
});
