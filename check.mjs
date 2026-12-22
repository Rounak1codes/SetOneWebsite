import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const child = spawn(process.execPath, [fileURLToPath(new URL('preview.mjs', import.meta.url)), '0'], {
  stdio: ['ignore','pipe','inherit'], windowsHide:true
});
try {
  const [message] = await once(child.stdout, 'data', {signal:AbortSignal.timeout(10000)});
  const base = new URL(String(message).trim().split(' ').at(-1));
  const pages = new Map();
  const apkPath = '/downloads/SetOne-v24.apk';
  for (const [path, status] of [['/',200], ['/privacy/',200], ['/privacy/not-a-page',404]]) {
    const response = await fetch(new URL(path, base));
    assert.equal(response.status, status);
    const csp = response.headers.get('content-security-policy') ?? '';
    for (const directive of ["script-src 'self'", "connect-src 'self'", "frame-ancestors 'none'", "form-action 'none'"]) assert.ok(csp.split('; ').includes(directive));
    assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    const html = await response.text();
    pages.set(path, html);
    assert.doesNotMatch(html, /\s(?:style|on\w+)=|<style\b|<script\b(?![^>]*\bsrc=)/i);
    const ids = Array.from(html.matchAll(/\bid="([^"]+)"/g), m => m[1]);
    assert.equal(new Set(ids).size, ids.length);
    for (const [, raw] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const url = new URL(raw, new URL(path, base));
      if (url.origin !== base.origin) {
        assert.equal(url.protocol, 'https:');
        continue;
      }
      const target = await fetch(url, {method:url.pathname === apkPath ? 'HEAD' : 'GET'});
      assert.equal(target.status, url.pathname === path ? status : 200, raw);
      if (url.hash) assert.ok((await target.text()).includes('id="' + url.hash.slice(1) + '"'), raw);
    }
  }
  for (const path of ['assets/newsreader.woff2','assets/public.woff2']) {
    const head = await fetch(new URL(path,base), {method:'HEAD'});
    assert.equal(head.headers.get('content-type'),'font/woff2');
    assert.ok(Number(head.headers.get('content-length')) > 0);
  }
  for (const path of ['not-a-page','README.md','check.mjs']) assert.equal((await fetch(new URL(path,base))).status,404);
  assert.equal((await fetch(base,{method:'POST'})).status,405);
  assert.ok(pages.get('/').includes('href="' + apkPath + '" download'));
  const manifest = await fetch(new URL('/downloads/latest.json', base));
  assert.equal(manifest.status, 200);
  assert.match(manifest.headers.get('content-type') ?? '', /^application\/json/);
  assert.equal(manifest.headers.get('cache-control'), 'no-store');
  const {versionCode} = await manifest.json();
  assert.ok(Number.isInteger(versionCode) && versionCode > 0);
  assert.equal(`/downloads/SetOne-v${versionCode}.apk`, apkPath);
  for (const path of ['/', '/privacy/']) {
    assert.ok(pages.get(path).includes('src="/analytics.js"'));
  }
  const apk = await fetch(new URL(apkPath,base));
  assert.equal(apk.status, 200);
  assert.equal(apk.headers.get('content-type'), 'application/vnd.android.package-archive');
  assert.equal(apk.headers.get('content-disposition'), 'attachment; filename="SetOne-v24.apk"');
  const hash = createHash('sha256');
  for await (const chunk of apk.body) hash.update(chunk);
  assert.equal(hash.digest('hex'), '9af3d5cb4945eba90f80a278a115bb7a9ad9c33739d132d6f1c7f259922058ba');
  console.log('PASS: pages, internal links, fragments, local assets, privacy route, 404 page, response headers and preview HTTP behavior.');
  console.log('PASS: Android APK link, download headers and SHA-256.');
  if (process.argv.includes('--launch')) {
    const blockers = [];
    if (pages.get('/privacy/').includes('[CONTACT EMAIL]')) blockers.push('Privacy contact is still a placeholder.');
    if (blockers.length) {console.error(blockers.join('\n')); process.exitCode = 1;}
    else console.log('Launch content checks passed.');
  }
} finally {
  child.kill();
}
