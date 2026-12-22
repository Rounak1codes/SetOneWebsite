import {cp, mkdir, readdir, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';

const output = new URL('./public/', import.meta.url);
await mkdir(output, {recursive:true});
for (const path of ['index.html', '404.html', 'style.css', 'phone.css', 'landing.css', 'assets', 'privacy', 'downloads']) {
  await cp(new URL(path, import.meta.url), new URL(path, output), {recursive:true});
}

const downloads = await readdir(new URL('./downloads/', import.meta.url));
const apks = downloads.filter(name => /^SetOne-v[1-9]\d*\.apk$/.test(name));
if (apks.length !== 1) throw new Error('Keep exactly one SetOne release APK in downloads/.');
const versionCode = Number(apks[0].match(/\d+/)[0]);
if (!Number.isInteger(versionCode) || versionCode > 2_100_000_000) {
  throw new Error('The release filename must contain a valid Android version code.');
}
await writeFile(new URL('downloads/latest.json', output), JSON.stringify({versionCode}) + '\n');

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
