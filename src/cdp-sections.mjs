import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const profile = path.join(root, '.edge-profile-sections');
const outDir = path.join(root, '_shots');
const port = 9335;
fs.mkdirSync(outDir, {recursive: true});
fs.rmSync(profile, {recursive: true, force: true});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = spawn(edge, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
  '--no-sandbox', '--disable-background-networking', '--disable-component-update', '--disable-extensions',
  '--disable-crash-reporter', '--disable-breakpad', `--user-data-dir=${profile}`, '--window-size=1440,1000',
  '--force-device-scale-factor=1', `--remote-debugging-port=${port}`, 'about:blank'
], {stdio: 'ignore'});
let ws; let id = 1; const pending = new Map(); const waiters = new Map(); const errors = [];
const send = (method, params = {}) => new Promise((resolve, reject) => { const n = id++; pending.set(n, {resolve, reject}); ws.send(JSON.stringify({id: n, method, params})); });
const waitFor = (method, timeout = 12000) => new Promise((resolve, reject) => { const t = setTimeout(() => reject(new Error('Timeout ' + method)), timeout); if (!waiters.has(method)) waiters.set(method, []); waiters.get(method).push((p) => { clearTimeout(t); resolve(p); }); });
async function ev(expression) {
  const r = await send('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true, userGesture: true});
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}
async function setViewport(width, height, mobile = false) {
  await send('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor: 1, mobile});
  await sleep(350);
}
async function shot(name) {
  const r = await send('Page.captureScreenshot', {format: 'png', fromSurface: true});
  fs.writeFileSync(path.join(outDir, name), Buffer.from(r.data, 'base64'));
  console.log('shot', name);
}
async function goto(selector, offset = 74) {
  const y = await ev(`(() => {
    document.documentElement.style.scrollBehavior = 'auto';
    const el = document.querySelector(${JSON.stringify(selector)});
    return el ? Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY - ${offset})) : null;
  })()`);
  if (y === null) throw new Error('Missing ' + selector);
  await ev(`window.scrollTo(0, ${y})`);
  await sleep(350);
}

try {
  let page;
  for (let i = 0; i < 80; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      page = list.find((t) => t.type === 'page');
      if (page) break;
    } catch (err) {}
    await sleep(200);
  }
  if (!page) throw new Error('No Edge target');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(String(event.data));
    if (msg.id && pending.has(msg.id)) { const p = pending.get(msg.id); pending.delete(msg.id); msg.error ? p.reject(new Error(msg.error.message)) : p.resolve(msg.result); return; }
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
    if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') errors.push(msg.params.entry.text);
    const arr = waiters.get(msg.method);
    if (arr && arr.length) arr.shift()(msg.params);
  });
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  await setViewport(1440, 1000);
  const loaded = waitFor('Page.loadEventFired');
  await send('Page.navigate', {url: pathToFileURL(path.join(root, 'index.html')).href});
  await loaded;
  await sleep(600);

  await goto('#why'); await shot('20-why.png');
  await goto('#loop'); await shot('21-loop.png');
  await goto('#prototype'); await shot('22-prototype-head.png');
  await goto('#mechanics'); await shot('23-mechanics-top.png');
  const mech = await ev(`(() => { const el = document.querySelector('#mechanics'); const r = el.getBoundingClientRect(); return {top: r.top + scrollY, height: r.height}; })()`);
  console.log('mechanics geometry', mech);
  await ev(`window.scrollTo(0, ${Math.round(mech.top + 590)})`); await sleep(350); await shot('24-mechanics-bottom.png');
  await goto('#build'); await shot('25-build-top.png');
  const build = await ev(`(() => { const el = document.querySelector('#build'); const r = el.getBoundingClientRect(); return {top: r.top + scrollY, height: r.height}; })()`);
  console.log('build geometry', build);
  await goto('.metric-band', 120); await shot('26-build-bottom.png');
  await goto('.closing'); await shot('27-closing.png');

  // Mobile page checks: hero and a prototype section view at a phone-width viewport.
  await setViewport(390, 844, true);
  await ev(`window.scrollTo(0, 0)`); await sleep(450); await shot('30-mobile-hero.png');
  await ev(`window.scrollTo(0, 520)`); await sleep(350); await shot('30b-mobile-hero-bottom.png');
  const mobileOverflow = await ev(`({doc: document.documentElement.scrollWidth, win: innerWidth, heroH: document.querySelector('.hero').getBoundingClientRect().height, phone: document.querySelector('.phone-shell').getBoundingClientRect().toJSON()})`);
  console.log('mobile checks', JSON.stringify(mobileOverflow));
  await goto('.phone-shell', 12); await sleep(350); await shot('31-mobile-prototype.png');
  // Mobile mechanics
  await goto('#mechanics', 70); await sleep(350); await shot('32-mobile-mechanics.png');
  console.log('errors', errors.length ? errors : 'none');
  if (errors.length) process.exitCode = 1;
} catch (err) {
  console.error('FAILED', err.stack || err);
  console.error(errors);
  process.exitCode = 1;
} finally {
  try { if (ws && ws.readyState === 1) await send('Browser.close'); } catch (err) {}
  try { ws?.close(); } catch (err) {}
  await sleep(300);
  try { browser.kill(); } catch (err) {}
}
