import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {isLocalPreview,legacyDestination} from '../preview-environment.js';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('manifest works from Live Server root and GitHub Pages subdirectory',()=>{
 for(const f of ['index.html','calendar.html','discover.html','library.html','404.html']){
  const html=read(f);const path=html.match(/rel="manifest" href="([^"]+)"/)?.[1];
  assert.equal(path,'./manifest.webmanifest');
  assert(!html.includes('data-omni-sw-fix'));
  for(const base of ['http://127.0.0.1:5500/','https://example.github.io/omni/']){
   const u=new URL(path,base+f);assert.equal(u.href,base+'manifest.webmanifest');
  }
 }
 for(const p of ['manifest.webmanifest','public/manifest.webmanifest']){
  const m=JSON.parse(read(p));assert.equal(m.id,'./');assert.equal(m.start_url,'./index.html');assert.equal(m.scope,'./');
  for(const i of m.icons)assert(existsSync(new URL('../'+(p.startsWith('public/')?'public/':'')+i.src,import.meta.url)));
 }
 for(const script of ['apply-web-fix.mjs','build-service-worker.mjs'])assert(!read(script).includes('/omni/manifest.webmanifest'));
});
test('legacy hashes no longer strand users on the retired single-page app',()=>{
 assert.equal(legacyDestination('http://127.0.0.1:5500/index.html#diary'),'http://127.0.0.1:5500/index.html#track');
 assert.equal(legacyDestination('https://example.github.io/omni/index.html#profile'),'https://example.github.io/omni/library.html');
 assert.equal(legacyDestination('http://127.0.0.1:5500/index.html#upcoming'),'http://127.0.0.1:5500/calendar.html');
 assert.equal(legacyDestination('http://127.0.0.1:5500/index.html#track'),'');
 assert.equal(legacyDestination('http://127.0.0.1:5500/calendar.html#diary'),'');
});
test('offline registration is disabled by default on loopback, preserved on hosted app',()=>{
 assert(isLocalPreview('127.0.0.1'));assert(isLocalPreview('localhost'));assert(!isLocalPreview('example.github.io'));
 assert.match(read('app-shell.js'),/!isLocalPreview\(location.hostname\).*serviceWorker/);
 assert.match(read('release-push.js'),/!isLocalPreview\(location.hostname\)/);
});
test('each original app page matches the JavaScript entry point required DOM',()=>{
 for(const page of ['index','calendar','discover','library','404']){
  const html=read(page+'.html');
  assert.match(html,/id="authForm"/);assert.match(html,/id="itemModal"/);assert.match(html,/src="app.js"/);
  assert(!html.includes('id="sheet"'));
 }
 assert.match(read('app.js'),/HTML\/JavaScript version mismatch/);
});
