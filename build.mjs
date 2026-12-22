import {cp, mkdir, readdir, readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';

const output = new URL('./public/', import.meta.url);
await mkdir(output, {recursive:true});
for (const path of ['index.html', '404.html', 'assets', 'privacy', 'downloads', 'auth']) {
  await cp(new URL(path, import.meta.url), new URL(path, output), {recursive:true});
}

// The landing page's four stylesheets become one small file, so the browser fetches one instead of four.
const page = new URL('index.html', output);
const links = /(?:<link rel="stylesheet" href="[^"]+">\s*)+/;
const source = await readFile(page, 'utf8');
const sheets = [...source.match(links)[0].matchAll(/href="([^"]+)"/g)].map(match => match[1]);
await writeFile(page, source.replace(links, '<link rel="stylesheet" href="site.css">\n'));
const css = {bundle:true, minify:true, external:['*.woff2']};
await build({
  ...css,
  stdin: {contents:sheets.map(sheet => `@import "./${sheet}";`).join('\n'), loader:'css', resolveDir:fileURLToPath(new URL('.', import.meta.url))},
  outfile: fileURLToPath(new URL('site.css', output)),
});
// The privacy, recovery and 404 pages use only this one.
await build({...css, entryPoints:[fileURLToPath(new URL('style.css', import.meta.url))], outfile:fileURLToPath(new URL('style.css', output))});

// Link previews need full web addresses. Vercel gives the site's own address at build time,
// so nothing has to change here when the domain does. Local builds leave these tags out.
const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
if (domain) {
  const tags = `<link rel="canonical" href="https://${domain}/"><meta property="og:url" content="https://${domain}/">` +
    `<meta property="og:image" content="https://${domain}/assets/link-preview.jpg"><meta property="og:image:width" content="1200">` +
    '<meta property="og:image:height" content="630"><meta property="og:image:alt" content="The SetOne app standing on a day dial">';
  const html = await readFile(page, 'utf8');
  await writeFile(page, html.replace('</head>', tags + '</head>'));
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
  entryPoints: ['scene.js', 'world.js', 'analytics.js'].map(path => fileURLToPath(new URL(path, import.meta.url))),
  outdir: fileURLToPath(output),
  define: {
    'process.env.VERCEL_ENV': JSON.stringify(process.env.VERCEL_ENV ?? 'local'),
  },
  bundle: true,
  minify: true,
  target: 'es2020',
});
