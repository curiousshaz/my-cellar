import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const workspace = path.resolve(root, '..');
const work = path.join(workspace, '.app-test');
const shots = path.join(work, 'shots');
const downloads = path.join(work, 'downloads');
const profile = path.join(work, 'edge-profile');
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const port = 9340;
fs.mkdirSync(shots, {recursive: true});
fs.mkdirSync(downloads, {recursive: true});
fs.rmSync(profile, {recursive: true, force: true});
for (const f of fs.readdirSync(downloads)) fs.rmSync(path.join(downloads, f), {recursive: true, force: true});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mime = {'.html': 'text/html; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json'};
const server = http.createServer((req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (p === '/') p = '/app.html';
    if (p === '/favicon.ico') { res.writeHead(204); res.end(); return; }
    if (p.startsWith('/__test/')) {
      const asset = path.join(work, path.basename(p));
      if (!fs.existsSync(asset)) { res.writeHead(404); res.end('Not found'); return; }
      res.writeHead(200, {'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store'});
      fs.createReadStream(asset).pipe(res);
      return;
    }
    const fp = path.normalize(path.join(root, p));
    if (!fp.startsWith(root + path.sep) || !fs.existsSync(fp)) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, {'Content-Type': mime[path.extname(fp)] || 'application/octet-stream', 'Cache-Control': 'no-store'});
    fs.createReadStream(fp).pipe(res);
  } catch (err) { res.writeHead(500); res.end('Error'); }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const url = `${base}/app.html`;
const browser = spawn(edge, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
  '--no-sandbox', '--disable-background-networking', '--disable-component-update', '--disable-extensions',
  '--disable-crash-reporter', '--disable-breakpad', `--user-data-dir=${profile}`, '--window-size=1440,1040',
  '--force-device-scale-factor=1', `--remote-debugging-port=${port}`, 'about:blank'
], {stdio: 'ignore'});

let ws; let nextId = 1; const pending = new Map(); const waiters = new Map(); const errors = []; let dialogs = 0;
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, {resolve, reject});
    ws.send(JSON.stringify({id, method, params}));
  });
}
function waitEvent(method, timeout = 15000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out waiting for ' + method)), timeout);
    if (!waiters.has(method)) waiters.set(method, []);
    waiters.get(method).push((params) => { clearTimeout(timer); resolve(params); });
  });
}
async function ev(expression) {
  const r = await send('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true, userGesture: true});
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text || 'evaluate failed');
  return r.result.value;
}
async function waitFor(expression, timeout = 8000, label = expression) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    let v = null;
    try { v = await ev(expression); } catch (err) { /* page may be navigating */ }
    if (v) return v;
    await sleep(100);
  }
  throw new Error('waitFor timeout: ' + label);
}
function assert(cond, msg) {
  if (!cond) throw new Error('ASSERT: ' + msg);
  console.log('  ok  ' + msg);
}
async function setViewport(width, height, mobile = false) {
  await send('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor: 1, mobile});
  await sleep(300);
}
async function shot(name, width = 1440, height = 1040) {
  await send('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor: 1, mobile: false});
  await sleep(250);
  const r = await send('Page.captureScreenshot', {format: 'png', fromSurface: true});
  fs.writeFileSync(path.join(shots, name), Buffer.from(r.data, 'base64'));
  console.log('shot  ' + name);
}
async function click(selector) {
  const ok = await ev(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.click(); return true; })()`);
  if (!ok) throw new Error('Missing click target: ' + selector);
  await sleep(170);
}
async function clickByText(selector, text) {
  const ok = await ev(`(() => { const el = [...document.querySelectorAll(${JSON.stringify(selector)})].find(e => e.textContent.includes(${JSON.stringify(text)})); if (!el) return false; el.click(); return true; })()`);
  if (!ok) throw new Error('Missing click target by text: ' + selector + ' / ' + text);
  await sleep(170);
}
async function setFile(selector, filePath) {
  const res = await send('Runtime.evaluate', {expression: `document.querySelector(${JSON.stringify(selector)})`});
  if (!res.result.objectId) throw new Error('File input missing: ' + selector);
  await send('DOM.setFileInputFiles', {files: [path.resolve(filePath)], objectId: res.result.objectId});
}
async function scrollOverlay(overlaySel, selector, offset = 90) {
  await ev(`(() => { const ov=document.querySelector(${JSON.stringify(overlaySel)}); const el=document.querySelector(${JSON.stringify(selector)}); if(!ov||!el) return false; const o=ov.getBoundingClientRect(), r=el.getBoundingClientRect(); ov.scrollTop += r.top - o.top - ${offset}; return true; })()`);
  await sleep(250);
}
async function photoCount() {
  return ev(`new Promise((resolve) => { const req = indexedDB.open('my-cellar-app-photos'); req.onsuccess = () => { const db = req.result; if (!db.objectStoreNames.contains('photos')) return resolve(0); const tx = db.transaction('photos', 'readonly'); const q = tx.objectStore('photos').getAll(); q.onsuccess = () => resolve(q.result.length); q.onerror = () => resolve(-1); }; req.onerror = () => resolve(-1); })`);
}
async function setEditorField(field, value) {
  const ok = await ev(`(() => { const el = document.querySelector('#editorOverlay [data-field=${JSON.stringify(field)}]'); if (!el) return false; el.value = ${JSON.stringify(value)}; el.dispatchEvent(new Event('input', {bubbles: true})); el.dispatchEvent(new Event('change', {bubbles: true})); return true; })()`);
  if (!ok) throw new Error('Missing editor field: ' + field);
}
async function setEditorFields(obj) {
  for (const [k, v] of Object.entries(obj)) await setEditorField(k, v);
}
async function addEntry(spec, takeShots = false) {
  await click('#addBtn');
  await waitFor(`document.querySelector('#editorOverlay').classList.contains('open')`, 3000, 'editor opens');
  if (spec.photo) {
    await setFile('#galleryInput', path.join(work, spec.photo));
    await waitFor(`!!document.querySelector('#editorOverlay .photo-preview img') && document.querySelector('#editorOverlay .photo-preview img').naturalWidth > 0`, 8000, 'photo preview');
  }
  await setEditorFields(spec.fields || {});
  if (spec.type && spec.type !== 'red') {
    await ev(`document.querySelector('#editorOverlay [data-type=${JSON.stringify(spec.type)}]').click()`);
    await sleep(180);
  }
  for (const tag of (spec.tags || [])) {
    await ev(`document.querySelector('#editorOverlay [data-tag=${JSON.stringify(tag)}]').click()`);
    await sleep(40);
  }
  for (const tag of (spec.customTags || [])) {
    await ev(`(() => { const i = document.querySelector('#customTagInput'); i.value = ${JSON.stringify(tag)}; i.dispatchEvent(new Event('input', {bubbles: true})); document.querySelector('#editorOverlay [data-action="add-custom-tag"]').click(); })()`);
    await sleep(160);
  }
  for (const [k, v] of Object.entries(spec.taste || {})) {
    await ev(`document.querySelector('#editorOverlay [data-taste=${JSON.stringify(k)}][data-value="${v}"]').click()`);
    await sleep(30);
  }
  if (spec.rating) { await ev(`document.querySelector('#editorOverlay [data-star="${spec.rating}"]').click()`); await sleep(60); }
  if (spec.fields?.note) {
    await ev(`(() => { const t=document.querySelector('#editorOverlay [data-field="note"]'); t.value=${JSON.stringify(spec.fields.note)}; t.dispatchEvent(new Event('input',{bubbles:true})); })()`);
  }
  if (takeShots) {
    await ev(`document.querySelector('#editorScroll').scrollTop = 0`); await sleep(150); await shot('02-editor-top.png');
    await ev(`document.querySelector('#editorScroll').scrollTop = 470`); await sleep(200); await shot('03-editor-tasting.png');
    await ev(`document.querySelector('#editorScroll').scrollTop = document.querySelector('#editorScroll').scrollHeight`); await sleep(200); await shot('04-editor-context.png');
  }
  await click('#editorOverlay [data-action="save-entry"]');
  await waitFor(`!document.querySelector('#editorOverlay').classList.contains('open')`, 6000, 'editor closes after save');
  await sleep(250);
}
async function openCardByName(name) {
  const ok = await ev(`(() => { const el=[...document.querySelectorAll('#screen-cellar .treasure-card')].find(c => c.querySelector('.tc-name').textContent === ${JSON.stringify(name)}); if(!el) return false; el.click(); return true; })()`);
  if (!ok) throw new Error('Card not found: ' + name);
  await sleep(300);
}

try {
  let page;
  for (let i = 0; i < 90; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      page = list.find((t) => t.type === 'page');
      if (page) break;
    } catch (err) {}
    await sleep(200);
  }
  if (!page) throw new Error('No Edge page target');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(String(event.data));
    if (msg.id && pending.has(msg.id)) { const p = pending.get(msg.id); pending.delete(msg.id); msg.error ? p.reject(new Error(msg.error.message)) : p.resolve(msg.result); return; }
    if (msg.method === 'Runtime.exceptionThrown') errors.push('EXCEPTION: ' + (msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text));
    if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') errors.push('LOG: ' + msg.params.entry.text);
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') errors.push('CONSOLE: ' + msg.params.args.map((a) => a.value || a.description).join(' '));
    if (msg.method === 'Page.javascriptDialogOpening') { dialogs++; send('Page.handleJavaScriptDialog', {accept: true}).catch(() => {}); }
    const arr = waiters.get(msg.method);
    if (arr && arr.length) arr.shift()(msg.params);
  });
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  try { await send('Browser.setDownloadBehavior', {behavior: 'allow', downloadPath: downloads, eventsEnabled: true}); }
  catch (err) { try { await send('Page.setDownloadBehavior', {behavior: 'allow', downloadPath: downloads}); } catch (e) {} }
  await setViewport(1440, 1040);
  const loaded = waitEvent('Page.loadEventFired');
  await send('Page.navigate', {url});
  await loaded;
  await waitFor(`document.documentElement.dataset.appReady === '1'`, 5000, 'app ready');
  await sleep(400);

  console.log('\n[1] First launch / empty state');
  const initial = await ev(`({title: document.title, shellW: document.querySelector('#appShell').getBoundingClientRect().width, empty: !!document.querySelector('.empty-card'), cards: document.querySelectorAll('.treasure-card').length, tabs: document.querySelectorAll('.tab-btn').length})`);
  console.log(' initial:', JSON.stringify(initial));
  assert(initial.title.includes('My Cellar') && initial.empty && initial.cards === 0, 'clean empty cellar on first launch');
  await shot('01-empty-home.png');

  console.log('\n[2] Real entry creation with camera/gallery photo');
  await addEntry({
    photo: 'wine1.jpg',
    fields: {
      name: 'Clos des Secrets', maker: 'Domaine des Secrets', vintage: '2019', grape: '黑皮诺', region: '勃艮第', country: '法国', abv: '13.0%', price: '328',
      date: '2026-11-08', time: '19:40', occasion: '餐厅探店', decanting: '开瓶透气', pairing: '烤鸡、菌菇', place: '上海 · 梧桐小馆',
      note: '覆盆子、湿森林与一丝丁香。像在雨后的勃艮第散步。'
    },
    type: 'red', tags: ['覆盆子', '湿森林', '丁香'], customTags: ['雪松'], taste: {acidity: 3, tannins: 2, body: 2}, rating: 4
  }, true);
  const after1 = await ev(`({cards: document.querySelectorAll('#screen-cellar .treasure-card').length, name: document.querySelector('.treasure-card .tc-name')?.textContent, photos: 0, ls: JSON.parse(localStorage.getItem('my-cellar-app-v1')).entries.length})`);
  assert(after1.cards === 1 && after1.name === 'Clos des Secrets' && after1.ls === 1, 'first entry stored and appears as a treasure card');
  assert(await photoCount() === 1, 'real photo is stored in IndexedDB');
  await shot('05-home-one-treasure.png');
  await addEntry({
    photo: 'wine2.jpg',
    fields: {
      name: 'Lune Blanche', maker: 'Domaine de la Lune', vintage: '2022', grape: '长相思', region: '卢瓦尔河谷', country: '法国', abv: '12.5%', price: '268',
      date: '2026-10-21', time: '19:00', occasion: '家宴', decanting: '开瓶即饮', pairing: '生蚝、青柠', place: '家 · 周五晚餐',
      note: '青柠、白桃，还有刚割过的青草。配一只生蚝，周五就成立了。'
    },
    type: 'white', tags: ['青柠', '白桃', '青草'], taste: {acidity: 3, sweetness: 1, body: 2}, rating: 4
  });
  await addEntry({
    fields: {
      name: 'Sol de Medianoche', maker: 'Celler del Nord', vintage: '2020', grape: '歌海娜', region: '普里奥拉托', country: '西班牙', abv: '14.5%', price: '398',
      date: '2026-09-12', time: '19:10', occasion: '朋友聚餐', decanting: '醒酒器', pairing: '炭烤羊排、烤时蔬', place: '杭州 · 山边酒馆',
      note: '黑樱桃、石墨和百里香。像傍晚的风吹过一片暖热的石板。'
    },
    type: 'red', tags: ['黑樱桃', '黑胡椒', '丁香'], customTags: ['石墨', '百里香'], taste: {acidity: 2, tannins: 3, body: 3}, rating: 5
  });
  const after3 = await ev(`({cards: document.querySelectorAll('#screen-cellar .treasure-card').length, photoCards: document.querySelectorAll('#screen-cellar .tc-art img').length, fallbackCards: document.querySelectorAll('#screen-cellar .fallback-glyph').length, entries: JSON.parse(localStorage.getItem('my-cellar-app-v1')).entries})`);
  console.log(' after 3 entries:', {cards: after3.cards, photoCards: after3.photoCards, fallbackCards: after3.fallbackCards, names: after3.entries.map((e) => e.name)});
  assert(after3.cards === 3 && after3.photoCards === 2 && after3.fallbackCards === 1, 'three entries render with real photos and a designed fallback');
  assert(after3.entries.length === 3 && await photoCount() === 2, 'entries keep all fields and only two stored photos');
  const savedFirst = after3.entries.find((e) => e.name === 'Clos des Secrets');
  assert(savedFirst.time === '19:40' && savedFirst.occasion === '餐厅探店' && savedFirst.pairing === '烤鸡、菌菇' && savedFirst.decanting === '开瓶透气' && savedFirst.place === '上海 · 梧桐小馆', 'time, occasion, pairing, decanting and place persist');
  assert(savedFirst.tags.includes('雪松') && savedFirst.taste.acidity === 3 && savedFirst.rating === 4, 'custom tag, taste and rating persist');
  await shot('06-home-three-treasures.png');

  console.log('\n[3] Search & filters');
  await ev(`(() => { const i=document.querySelector('#cellarSearch'); i.value='生蚝'; i.dispatchEvent(new Event('input',{bubbles:true})); })()`);
  await sleep(200);
  assert(await ev(`document.querySelectorAll('#screen-cellar .treasure-card').length === 1 && document.querySelector('.treasure-card .tc-name').textContent === 'Lune Blanche'`), 'search matches free-text pairing/pairing notes');
  await shot('07-home-search.png');
  await click('.search-clear');
  await sleep(150);
  await click('.filter-chip[data-filter="white"]');
  await sleep(200);
  assert(await ev(`document.querySelectorAll('#screen-cellar .treasure-card').length === 1 && document.querySelector('.treasure-card .tc-name').textContent === 'Lune Blanche'`), 'type filter works');
  await click('.filter-chip[data-filter="all"]');
  await sleep(150);

  console.log('\n[4] Passport derived from real entries');
  await click('[data-tab="passport"]');
  await sleep(300);
  const passport = await ev(`({stats:[...document.querySelectorAll('#screen-passport .stat-cell strong')].map(e=>e.textContent), stamps:document.querySelectorAll('#screen-passport .region-stamp').length, grapes:[...document.querySelectorAll('#screen-passport .grape-chip')].map(e=>e.textContent), unlocked:document.querySelectorAll('#screen-passport .badge:not(.locked)').length, hero:document.querySelector('#screen-passport .pass-hero').innerText.split(String.fromCharCode(10)).join(' | ')})`);
  console.log(' passport:', JSON.stringify(passport));
  assert(passport.stats.join(',') === '3,3,3,2', 'passport stats count 3 treasures, 3 regions, 3 grapes, 2 countries');
  assert(passport.stamps === 3 && passport.grapes.length === 3 && passport.unlocked >= 1, 'stamps, grape atlas and badges derive from entries');
  await shot('08-passport-top.png');
  await ev(`document.querySelector('#screen-passport').scrollTop = 430`); await sleep(250); await shot('09-passport-stamps.png');
  await ev(`document.querySelector('#screen-passport').scrollTop = 0`);

  console.log('\n[5] Detail + edit actual record');
  await click('[data-tab="cellar"]');
  await sleep(250);
  await openCardByName('Clos des Secrets');
  await waitFor(`document.querySelector('#detailOverlay').classList.contains('open')`, 3000, 'detail opens');
  const detail = await ev(`({text: document.querySelector('#detailOverlay').innerText, img: document.querySelector('.detail-visual img')?.naturalWidth || 0, context: document.querySelector('.context-card').innerText})`);
  assert(detail.img > 0, 'detail shows uploaded label photo');
  assert(detail.text.includes('Clos des Secrets') && detail.context.includes('2026.11.08 19:40') && detail.context.includes('餐厅探店') && detail.context.includes('烤鸡、菌菇') && detail.context.includes('开瓶透气'), 'detail shows time, occasion, pairing and decanting');
  assert(detail.text.includes('雪松') && detail.text.includes('¥ 328') && detail.text.includes('上海 · 梧桐小馆'), 'detail shows custom flavor, price and place');
  await shot('10-detail-top.png');
  await scrollOverlay('#detailOverlay', '.context-card', 120);
  await shot('11-detail-context.png');
  await click('#detailOverlay [data-action="edit-entry"]');
  await waitFor(`document.querySelector('#editorOverlay').classList.contains('open')`, 3000, 'edit editor opens');
  const prefill = await ev(`({name:document.querySelector('#editorOverlay [data-field="name"]').value, time:document.querySelector('#editorOverlay [data-field="time"]').value, pairing:document.querySelector('#editorOverlay [data-field="pairing"]').value, photo: !!document.querySelector('#editorOverlay .photo-preview img')})`);
  assert(prefill.name === 'Clos des Secrets' && prefill.time === '19:40' && prefill.pairing === '烤鸡、菌菇' && prefill.photo, 'editor is prefilled including existing photo');
  await setEditorFields({time: '21:10', occasion: '庆祝', pairing: '黑巧克力、烤榛子', decanting: '杯醒', note: '覆盆子、湿森林与一丝丁香。像在雨后的勃艮第散步。多年后仍会记得这一晚。'});
  await ev(`document.querySelector('#editorOverlay [data-star="5"]').click()`);
  await sleep(100);
  await ev(`document.querySelector('#editorScroll').scrollTop = document.querySelector('#editorScroll').scrollHeight`); await sleep(200); await shot('12-edit-context.png');
  await click('#editorOverlay [data-action="save-entry"]');
  await waitFor(`!document.querySelector('#editorOverlay').classList.contains('open') && document.querySelector('#detailOverlay').classList.contains('open')`, 5000, 'edit saved and detail reopens');
  await sleep(250);
  const edited = await ev(`({context: document.querySelector('.context-card').innerText, text: document.querySelector('#detailOverlay').innerText, saved: JSON.parse(localStorage.getItem('my-cellar-app-v1')).entries.find(e=>e.name==='Clos des Secrets')})`);
  assert(edited.context.includes('2026.11.08 21:10') && edited.context.includes('庆祝') && edited.context.includes('黑巧克力、烤榛子') && edited.context.includes('杯醒'), 'edited context shown in refreshed detail');
  assert(edited.saved.time === '21:10' && edited.saved.rating === 5 && edited.text.includes('多年后仍会记得这一晚'), 'edit saved to local store, including rating and note');
  assert(await photoCount() === 2 && edited.saved.photoId, 'photo survives editing');
  await shot('13-detail-edited.png');

  console.log('\n[6] Share card poster (real canvas image)');
  await click('#detailOverlay [data-action="share-entry"]');
  await waitFor(`document.querySelector('#shareOverlay').classList.contains('open') && !!document.querySelector('#posterPreview') && !document.querySelector('#posterPreview').hidden && document.querySelector('#posterPreview').naturalWidth === 1080`, 9000, 'poster generated');
  const poster1 = await ev(`document.querySelector('#posterPreview').src`);
  fs.writeFileSync(path.join(shots, 'poster-default.jpg'), Buffer.from(poster1.split(',')[1], 'base64'));
  assert(poster1.startsWith('data:image/jpeg;base64,'), 'poster preview is a generated JPEG');
  await shot('14-share-card.png');
  const beforeToggle = await ev(`document.querySelector('#posterPreview').src`);
  await ev(`document.querySelector('#shareOverlay input[data-pref="hidePrice"]').click()`);
  await waitFor(`document.querySelector('#posterPreview').src !== ${JSON.stringify(beforeToggle)} && !document.querySelector('#posterPreview').hidden`, 9000, 'price unmasked poster regenerated');
  const poster2 = await ev(`document.querySelector('#posterPreview').src`);
  fs.writeFileSync(path.join(shots, 'poster-with-price.jpg'), Buffer.from(poster2.split(',')[1], 'base64'));
  assert(poster1 !== poster2, 'privacy toggle regenerates poster with price shown');
  const prefAfterToggle = await ev(`JSON.parse(localStorage.getItem('my-cellar-app-v1')).prefs.hidePrice`);
  assert(prefAfterToggle === false, 'privacy preference persists');
  await shot('15-share-card-price.png');
  await ev(`document.querySelector('#shareOverlay input[data-pref="hidePrice"]').click()`);
  await waitFor(`JSON.parse(localStorage.getItem('my-cellar-app-v1')).prefs.hidePrice === true`, 3000, 'pref restored');
  await sleep(250);
  await click('#shareOverlay [data-action="close-share"]');
  await sleep(200);
  await click('#detailOverlay [data-action="close-detail"]');
  await sleep(200);

  console.log('\n[7] Share tab + blind-guess link end-to-end');
  await click('[data-tab="share"]');
  await sleep(300);
  const shareTab = await ev(`({options: document.querySelectorAll('#sharePick option').length, tools: document.querySelectorAll('#screen-share .share-tool').length, hasPosterBtn: !!document.querySelector('[data-action="share-poster-from-tab"]')})`);
  assert(shareTab.options === 3 && shareTab.tools === 2 && shareTab.hasPosterBtn, 'share tab uses real entries and real tools');
  await ev(`(() => { const s=document.querySelector('#sharePick'); const o=[...s.options].find(o => o.textContent.includes('Sol de Medianoche')); if(!o) return false; s.value=o.value; s.dispatchEvent(new Event('change',{bubbles:true})); return true; })()`);
  await sleep(280);
  assert(await ev(`document.querySelector('#sharePick').value === [...document.querySelector('#sharePick').options].find(o => o.textContent.includes('Sol de Medianoche')).value`), 'share picker switches to another real entry');
  await shot('16-share-tab.png');
  await click('[data-action="make-guess"]');
  await waitFor(`!!document.querySelector('#guessLinkInput') && document.querySelector('#guessLinkInput').value.includes('#guess=')`, 3000, 'guess link generated');
  const guessLink = await ev(`document.querySelector('#guessLinkInput').value`);
  assert(guessLink.startsWith(url + '#guess='), 'guess link points to app.html with encoded payload');
  await shot('17-share-tab-guess-link.png');
  await send('Page.navigate', {url: guessLink});
  await waitFor(`document.querySelector('#guessOverlay').classList.contains('open')`, 6000, 'recipient sees guess overlay');
  await sleep(300);
  const guess = await ev(`({options: [...document.querySelectorAll('#guessOverlay .guess-option')].map(e=>e.textContent.trim()), clues: [...document.querySelectorAll('#guessOverlay .guess-clues span')].map(e=>e.textContent), answerVisible: document.querySelector('#guessOverlay').innerText.includes('THE ANSWER')})`);
  console.log(' guess options:', guess.options);
  assert(guess.options.length === 4 && guess.options.some((t) => t.includes('歌海娜')) && !guess.answerVisible, 'recipient gets four options without reveal');
  await shot('18-guess-question.png');
  const wrongClicked = await ev(`(() => { const el=[...document.querySelectorAll('#guessOverlay .guess-option')].find(e => !e.textContent.includes('歌海娜')); if(!el) return false; el.click(); return true; })()`);
  assert(wrongClicked, 'wrong answer can be selected');
  await sleep(250);
  const reveal = await ev(`document.querySelector('#guessOverlay').innerText`);
  assert(reveal.includes('答案揭晓') && reveal.includes('歌海娜') && reveal.includes('Sol de Medianoche'), 'wrong guess reveals correct grape and wine story');
  await shot('19-guess-revealed.png');
  await click('#guessOverlay [data-action="close-guess"]');
  await waitFor(`!document.querySelector('#guessOverlay').classList.contains('open') && !location.hash.includes('guess=')`, 3000, 'guess closes and clears hash');

  console.log('\n[8] Profile, backup, clear, restore');
  await click('[data-tab="profile"]');
  await sleep(300);
  await shot('20-profile.png');
  await click('[data-action="export-backup"]');
  let backupFile = null;
  for (let i = 0; i < 80; i++) {
    const files = fs.readdirSync(downloads).filter((f) => f.endsWith('.json'));
    if (files.length) { backupFile = path.join(downloads, files[0]); break; }
    await sleep(150);
  }
  if (!backupFile) throw new Error('Backup JSON was not downloaded');
  const backup = JSON.parse(fs.readFileSync(backupFile, 'utf8'));
  assert(backup.app === 'my-cellar' && backup.entries.length === 3 && backup.photos.length === 2 && backup.entries.some((e) => e.tags.includes('雪松')), 'backup JSON contains entries, fields, prefs and photos');
  console.log(' backup:', path.basename(backupFile), fs.statSync(backupFile).size, 'bytes');
  const dialogsBefore = dialogs;
  await click('[data-action="clear-data"]');
  await waitFor(`document.querySelectorAll('#screen-cellar .treasure-card').length === 0 && !!document.querySelector('.empty-card')`, 4000, 'cellar cleared');
  assert(dialogs === dialogsBefore + 1, 'clear data asks for confirmation');
  assert(await photoCount() === 0 && (await ev(`JSON.parse(localStorage.getItem('my-cellar-app-v1') || 'null')?.entries?.length || 0`)) === 0, 'clear removes records and photos');
  await setFile('#importInput', backupFile);
  await waitFor(`document.querySelectorAll('#screen-cellar .treasure-card').length === 3`, 6000, 'backup restored');
  await waitFor(`(${JSON.stringify('x')}, true)` , 1000, 'noop');
  await sleep(400);
  const restored = await ev(`({cards: document.querySelectorAll('#screen-cellar .treasure-card').length, photos: document.querySelectorAll('#screen-cellar .tc-art img').length, first: document.querySelector('.treasure-card .tc-name')?.textContent, entries: JSON.parse(localStorage.getItem('my-cellar-app-v1')).entries.length})`);
  assert(restored.cards === 3 && restored.entries === 3 && restored.photos === 2 && restored.first === 'Sol de Medianoche', 'backup import restores entries, order and photos');
  assert(await photoCount() === 2, 'photos restored to IndexedDB');
  await shot('21-restored-home.png');

  console.log('\n[8b] Clean final screenshots');
  await sleep(2700);
  await click('[data-tab="cellar"]');
  await sleep(250);
  await ev(`document.querySelector('#screen-cellar').scrollTop = 0`); await sleep(150);
  await shot('30-clean-home.png');
  await click('[data-tab="passport"]');
  await sleep(300);
  await shot('31-clean-passport.png');
  await click('[data-tab="cellar"]');
  await sleep(250);
  await openCardByName('Clos des Secrets');
  await sleep(250);
  await shot('32-clean-detail.png');
  await click('#detailOverlay [data-action="edit-entry"]');
  await waitFor(`document.querySelector('#editorOverlay').classList.contains('open')`, 3000, 'clean editor opens');
  await sleep(250);
  await shot('33-clean-editor.png');
  await click('#editorOverlay [data-action="close-editor"]');
  await sleep(150);
  await click('#detailOverlay [data-action="close-detail"]');
  await sleep(200);

  console.log('\n[9] Mobile responsive');
  await click('[data-tab="cellar"]');
  await sleep(200);
  await setViewport(390, 844, true);
  await ev(`document.querySelector('#screen-cellar').scrollTop = 0`); await sleep(300);
  const mobile = await ev(`({doc: document.documentElement.scrollWidth, win: innerWidth, shellW: document.querySelector('#appShell').getBoundingClientRect().width, shellH: document.querySelector('#appShell').getBoundingClientRect().height})`);
  console.log(' mobile:', JSON.stringify(mobile));
  assert(mobile.doc <= mobile.win && Math.abs(mobile.shellW - 390) < 1, 'mobile layout has no horizontal overflow and fills phone width');
  const mshot = await send('Page.captureScreenshot', {format: 'png', fromSurface: true});
  fs.writeFileSync(path.join(shots, '22-mobile-cellar.png'), Buffer.from(mshot.data, 'base64'));
  console.log('shot  22-mobile-cellar.png');
  await ev(`document.querySelector('#addBtn').click()`);
  await waitFor(`document.querySelector('#editorOverlay').classList.contains('open')`, 3000, 'mobile editor opens');
  await sleep(300);
  const mEditor = await ev(`({doc: document.documentElement.scrollWidth, win: innerWidth, btn: document.querySelector('#editorOverlay [data-action="save-entry"]').getBoundingClientRect().bottom <= innerHeight + 1})`);
  assert(mEditor.doc <= mEditor.win && mEditor.btn, 'mobile editor fits viewport with sticky save button visible');
  const mshot2 = await send('Page.captureScreenshot', {format: 'png', fromSurface: true});
  fs.writeFileSync(path.join(shots, '23-mobile-editor.png'), Buffer.from(mshot2.data, 'base64'));
  console.log('shot  23-mobile-editor.png');
  await click('#editorOverlay [data-action="close-editor"]');
  await sleep(200);

  console.log('\n[10] New wine types: 香槟 & 橙酒');
  await setViewport(1440, 1040, false);
  await click('[data-tab="profile"]');
  await sleep(250);
  await click('[data-action="clear-data"]');
  await waitFor(`!!document.querySelector('#screen-cellar.active .empty-card')`, 4000, 'cellar cleared for type test');
  await click('#addBtn');
  await waitFor(`document.querySelector('#editorOverlay').classList.contains('open')`, 3000, 'editor opens for new type test');
  const allTypeLabels = await ev(`[...document.querySelectorAll('#editorOverlay .type-chip')].map(e => e.textContent)`);
  console.log(' type options:', allTypeLabels.join(' / '));
  assert(allTypeLabels.includes('香槟') && allTypeLabels.includes('橙酒') && allTypeLabels.length === 9, 'type chooser includes 香槟 and 橙酒');
  await click('#editorOverlay [data-type="champagne"]');
  await sleep(220);
  assert(await ev(`document.querySelector('#editorOverlay .type-chip.on').textContent === '香槟'`), '香槟 can be selected as a type');
  await setEditorFields({name: 'Cuvée Lumière', maker: 'Maison Lumière', vintage: '2018', grape: '霞多丽', region: '香槟', country: '法国', note: '细密气泡，像清晨的梨与烤面包。', date: '2026-12-24', time: '20:00'});
  await shot('40-champagne-editor.png');
  await click('#editorOverlay [data-action="save-entry"]');
  await waitFor(`!document.querySelector('#editorOverlay').classList.contains('open')`, 5000, 'champagne entry saved');
  await sleep(250);
  const champagneSaved = await ev(`({entry: JSON.parse(localStorage.getItem('my-cellar-app-v1')).entries[0], kind: document.querySelector('#screen-cellar .fallback-kind')?.textContent, cards: document.querySelectorAll('#screen-cellar .treasure-card').length, activeFilterChips: [...document.querySelectorAll('#screen-cellar .filter-chip')].map(e=>e.textContent)})`);
  assert(champagneSaved.entry.wineType === 'champagne' && champagneSaved.kind === '香槟' && champagneSaved.cards === 1, '香槟 entry persists and renders with its own type label');
  assert(champagneSaved.activeFilterChips.includes('香槟') && champagneSaved.activeFilterChips.includes('橙酒'), 'filter row includes 香槟 and 橙酒');
  await shot('41-champagne-cellar.png');
  await openCardByName('Cuvée Lumière');
  await waitFor(`document.querySelector('#detailOverlay').classList.contains('open')`, 3000, 'champagne detail opens');
  assert((await ev(`document.querySelector('#detailOverlay').innerText`)).includes('香槟'), 'champagne detail shows its type');
  await shot('42-champagne-detail.png');
  await click('#detailOverlay [data-action="share-entry"]');
  await waitFor(`document.querySelector('#shareOverlay').classList.contains('open') && !!document.querySelector('#posterPreview') && !document.querySelector('#posterPreview').hidden && document.querySelector('#posterPreview').naturalWidth === 1080`, 9000, 'champagne poster generated');
  const champagnePoster = await ev(`document.querySelector('#posterPreview').src`);
  fs.writeFileSync(path.join(shots, '43-champagne-poster.jpg'), Buffer.from(champagnePoster.split(',')[1], 'base64'));
  assert(champagnePoster.startsWith('data:image/jpeg;base64,'), '香槟 fallback poster generated successfully');
  await click('#shareOverlay [data-action="close-share"]');
  await sleep(200);
  await click('#detailOverlay [data-action="close-detail"]');
  await sleep(200);
  await click('#addBtn');
  await waitFor(`document.querySelector('#editorOverlay').classList.contains('open')`, 3000, 'editor opens for orange wine');
  await click('#editorOverlay [data-type="orange"]');
  await sleep(220);
  assert(await ev(`document.querySelector('#editorOverlay .type-chip.on').textContent === '橙酒'`), '橙酒 can be selected as a type');
  assert(await ev(`!!document.querySelector('#editorOverlay [data-taste="tannins"]') && !document.querySelector('#editorOverlay [data-taste="sweetness"]')`), '橙酒 uses acidity / tannins / body taste fields');
  await setEditorFields({name: 'Peau d\'Orange', maker: 'Domaine des Peaux', vintage: '2023', grape: '维蒙蒂诺', region: '普罗旺斯', country: '法国', note: '橘皮、白花与海风，带一点若有似无的单宁。', date: '2026-12-25', time: '19:30'});
  for (const tag of ['柑橘', '白花', '海盐']) { await ev(`document.querySelector('#editorOverlay [data-tag=${JSON.stringify(tag)}]').click()`); await sleep(40); }
  await shot('44-orange-editor.png');
  await click('#editorOverlay [data-action="save-entry"]');
  await waitFor(`!document.querySelector('#editorOverlay').classList.contains('open')`, 5000, 'orange wine saved');
  await sleep(250);
  const orangeSaved = await ev(`({entries: JSON.parse(localStorage.getItem('my-cellar-app-v1')).entries.map(e=>({name:e.name,type:e.wineType,tannins:e.taste.tannins})), cards: document.querySelectorAll('#screen-cellar .treasure-card').length, kinds: [...document.querySelectorAll('#screen-cellar .fallback-kind')].map(e=>e.textContent)})`);
  console.log(' new type saved:', JSON.stringify(orangeSaved));
  assert(orangeSaved.cards === 2 && orangeSaved.kinds.includes('香槟') && orangeSaved.kinds.includes('橙酒'), 'both new types show as cards with distinct labels');
  await click('.filter-chip[data-filter="champagne"]');
  await sleep(220);
  assert(await ev(`document.querySelectorAll('#screen-cellar .treasure-card').length === 1 && document.querySelector('#screen-cellar .tc-name').textContent === 'Cuvée Lumière'`), '香槟 filter shows only champagne');
  await click('.filter-chip[data-filter="orange"]');
  await sleep(220);
  assert(await ev(`document.querySelectorAll('#screen-cellar .treasure-card').length === 1 && document.querySelector('#screen-cellar .tc-name').textContent === "Peau d'Orange"`), '橙酒 filter shows only orange wine');
  await click('.filter-chip[data-filter="other"]');
  await sleep(220);
  assert(await ev(`document.querySelectorAll('#screen-cellar .treasure-card').length === 0 && !!document.querySelector('.empty-filter')`), '其他 filter does not swallow 香槟 or 橙酒');
  await click('.filter-chip[data-filter="all"]');
  await sleep(220);
  await shot('45-new-types-cellar.png');

  console.log('\n[11] Drag-and-drop photo, framing, real OCR prefill');
  await click('[data-tab="profile"]');
  await sleep(250);
  await click('[data-action="clear-data"]');
  await waitFor(`!!document.querySelector('#screen-cellar.active .empty-card')`, 4000, 'cellar cleared for OCR test');
  await click('#addBtn');
  await waitFor(`document.querySelector('#editorOverlay').classList.contains('open')`, 3000, 'editor opens for OCR test');
  const dropState = await ev(`(async()=>{ const blob=await (await fetch('/__test/wine1.jpg')).blob(); const file=new File([blob],'wine1.jpg',{type:'image/jpeg'}); const dt=new DataTransfer(); dt.items.add(file); const ov=document.querySelector('#editorOverlay'); ov.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt})); const dragging=ov.classList.contains('is-dragging'); ov.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt})); return {dragging, types:[...dt.types], files:dt.files.length}; })()`);
  console.log(' drop state:', JSON.stringify(dropState));
  assert(dropState.dragging && dropState.types.includes('Files') && dropState.files === 1, 'dragging a real image file over the editor shows the drop veil');
  await waitFor(`!!document.querySelector('#editorOverlay .photo-preview img') && document.querySelector('#editorOverlay .photo-preview img').naturalWidth > 0 && !document.querySelector('#editorOverlay').classList.contains('is-dragging')`, 8000, 'dropped photo becomes preview');
  assert(await ev(`document.querySelector('.photo-drop') === null`), 'drop upload replaces the empty drop zone with the framed photo');
  await waitFor(`document.querySelector('#ocrPanel')?.dataset.ocrStatus === 'done'`, 120000, 'local OCR completes');
  const ocrPrefill = await ev(`({name:document.querySelector('#editorOverlay [data-field="name"]').value, maker:document.querySelector('#editorOverlay [data-field="maker"]').value, vintage:document.querySelector('#editorOverlay [data-field="vintage"]').value, grape:document.querySelector('#editorOverlay [data-field="grape"]').value, region:document.querySelector('#editorOverlay [data-field="region"]').value, country:document.querySelector('#editorOverlay [data-field="country"]').value, type:document.querySelector('#editorOverlay .type-chip.on')?.textContent, highlighted:[...document.querySelectorAll('#editorOverlay .ocr-filled')].map(e=>e.dataset.field), ocrText:document.querySelector('#ocrPanel').innerText})`);
  console.log(' OCR prefill:', JSON.stringify(ocrPrefill));
  assert(/Clos|Secrets/i.test(ocrPrefill.name) && ocrPrefill.vintage === '2019', 'OCR pre-fills wine name and vintage from the real label image');
  assert(ocrPrefill.grape.includes('黑皮诺') && ocrPrefill.region === '勃艮第' && ocrPrefill.country === '法国', 'OCR maps grape, region and country from the label text');
  assert(ocrPrefill.type === '红葡萄酒' && ocrPrefill.highlighted.includes('name') && ocrPrefill.highlighted.includes('grape'), 'OCR infers wine type and marks pre-filled fields as drafts');
  assert(/DOMAINE|SECRETS/i.test(ocrPrefill.maker), 'OCR also picks up the producer from the label');
  await shot('50-ocr-prefill.png');

  await setEditorField('name', 'Clos des Secrets · 手工修订');
  assert(await ev(`!document.querySelector('#editorOverlay [data-field="name"]').classList.contains('ocr-filled') && document.querySelector('#editorOverlay [data-field="name"]').value === 'Clos des Secrets · 手工修订'`), 'OCR prefill remains editable; manual edit clears the draft highlight');
  await ev(`(() => { const z=document.querySelector('#photoZoom'); z.value='160'; z.dispatchEvent(new Event('input',{bubbles:true})); })()`);
  await sleep(200);
  const beforeDrag = await ev(`document.querySelector('#photoStage img').style.cssText`);
  const rect = await ev(`(() => { const r=document.querySelector('#photoStage').getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; })()`);
  const cx = Math.round(rect.x + rect.w / 2), cy = Math.round(rect.y + rect.h / 2);
  await send('Input.dispatchMouseEvent', {type:'mouseMoved', x:cx, y:cy});
  await send('Input.dispatchMouseEvent', {type:'mousePressed', x:cx, y:cy, button:'left', buttons:1, clickCount:1});
  for (const step of [1, 2, 3, 4]) await send('Input.dispatchMouseEvent', {type:'mouseMoved', x:cx + step * 18, y:cy + step * 9, button:'left', buttons:1});
  await send('Input.dispatchMouseEvent', {type:'mouseReleased', x:cx + 72, y:cy + 36, button:'left', buttons:0, clickCount:1});
  await sleep(300);
  const afterDrag = await ev(`({css:document.querySelector('#photoStage img').style.cssText, zoomLabel:document.querySelector('#photoZoomLabel').textContent})`);
  console.log(' drag style before:', beforeDrag);
  console.log(' drag style after :', afterDrag.css);
  assert(beforeDrag !== afterDrag.css && /scale\(1\.6/.test(afterDrag.css) && afterDrag.zoomLabel === '160%', 'dragging and zooming the photo updates the crop live');
  await shot('51-photo-framed.png');

  await click('#ocrPanel [data-action="ocr-run"]');
  await waitFor(`document.querySelector('#ocrPanel')?.dataset.ocrStatus === 'done'`, 90000, 're-running OCR with adjusted framing');
  await sleep(200);
  assert(await ev(`document.querySelector('#editorOverlay [data-field="name"]').value === 'Clos des Secrets · 手工修订'`), 're-running OCR after adjusting the frame never overwrites a manual edit');
  await click('#editorOverlay [data-action="save-entry"]');
  await waitFor(`!document.querySelector('#editorOverlay').classList.contains('open')`, 5000, 'OCR-assisted entry saved');
  await sleep(250);
  const ocrSaved = await ev(`JSON.parse(localStorage.getItem('my-cellar-app-v1')).entries.find(e=>e.name==='Clos des Secrets · 手工修订')`);
  console.log(' saved OCR entry:', JSON.stringify({name:ocrSaved?.name, vintage:ocrSaved?.vintage, grape:ocrSaved?.grape, region:ocrSaved?.region, country:ocrSaved?.country, wineType:ocrSaved?.wineType, photoView:ocrSaved?.photoView}));
  assert(!!ocrSaved && ocrSaved.photoView.zoom === 1.6 && (ocrSaved.photoView.x !== 0.5 || ocrSaved.photoView.y !== 0.5), 'photo framing is saved with the entry');
  assert(ocrSaved.vintage === '2019' && ocrSaved.grape === '黑皮诺' && ocrSaved.region === '勃艮第' && ocrSaved.wineType === 'red', 'corrected OCR prefill values persist');
  const cardStyle = await ev(`document.querySelector('#screen-cellar .tc-art img')?.style.cssText || ''`);
  assert(/scale\(1\.6/.test(cardStyle), 'the saved crop is applied to the cellar card photo');
  await openCardByName('Clos des Secrets · 手工修订');
  await waitFor(`document.querySelector('#detailOverlay').classList.contains('open')`, 3000, 'framed entry detail opens');
  const detailStyle = await ev(`document.querySelector('.detail-visual img')?.style.cssText || ''`);
  assert(/scale\(1\.6/.test(detailStyle), 'the saved crop is applied to the detail photo too');
  await shot('52-photo-detail.png');
  await click('#detailOverlay [data-action="share-entry"]');
  await waitFor(`document.querySelector('#shareOverlay').classList.contains('open') && !!document.querySelector('#posterPreview') && !document.querySelector('#posterPreview').hidden && document.querySelector('#posterPreview').naturalWidth === 1080`, 9000, 'poster generated from framed photo');
  const framedPoster = await ev(`document.querySelector('#posterPreview').src`);
  fs.writeFileSync(path.join(shots, '53-framed-poster.jpg'), Buffer.from(framedPoster.split(',')[1], 'base64'));
  assert(framedPoster.startsWith('data:image/jpeg;base64,'), 'the framed photo renders into the share poster');
  await shot('54-framed-poster-overlay.png');
  await click('#shareOverlay [data-action="close-share"]');
  await sleep(180);
  await click('#detailOverlay [data-action="close-detail"]');
  await sleep(200);

  console.log('\n[12] Errors');
  if (errors.length) console.log(errors.join('\n'));
  assert(errors.length === 0, 'no uncaught JS / console errors during real-use flow');
  console.log('\nALL APP CHECKS PASSED');
} catch (err) {
  console.error('\nAPP TEST FAILED:', err.stack || err);
  if (errors.length) console.error('Browser errors:\n' + errors.join('\n'));
  try { const s = await send('Page.captureScreenshot', {format: 'png', fromSurface: true}); fs.writeFileSync(path.join(shots, 'zz-failure.png'), Buffer.from(s.data, 'base64')); } catch (e) {}
  process.exitCode = 1;
} finally {
  try { if (ws && ws.readyState === 1) await send('Browser.close'); } catch (err) {}
  try { ws?.close(); } catch (err) {}
  await sleep(300);
  try { browser.kill(); } catch (err) {}
  try { server.close(); } catch (err) {}
}
