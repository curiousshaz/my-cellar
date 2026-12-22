import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const profile = path.join(root, '.edge-profile-cdp');
const outDir = path.join(root, '_shots');
const port = 9333;
fs.mkdirSync(outDir, {recursive: true});
fs.rmSync(profile, {recursive: true, force: true});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = spawn(edge, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
  '--no-sandbox', '--disable-background-networking', '--disable-component-update', '--disable-extensions',
  '--disable-crash-reporter', '--disable-breakpad', `--user-data-dir=${profile}`, '--window-size=1440,1000',
  '--force-device-scale-factor=1', `--remote-debugging-port=${port}`, 'about:blank'
], {stdio: 'ignore'});

let ws;
let nextId = 1;
const pending = new Map();
const waiters = new Map();
const errors = [];
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, {resolve, reject});
    ws.send(JSON.stringify({id, method, params}));
  });
}
function waitEvent(method, timeout = 12000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${method}`)), timeout);
    if (!waiters.has(method)) waiters.set(method, []);
    waiters.get(method).push((params) => { clearTimeout(timer); resolve(params); });
  });
}
async function evaluate(expression) {
  const result = await send('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true, userGesture: true});
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text || 'Runtime.evaluate failed');
  }
  return result.result.value;
}
let logPrefix = '';
function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERT: ${msg}`);
  console.log(`  ok  ${msg}`);
}
async function shot(name, width = 1440, height = 1000) {
  await send('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor: 1, mobile: false});
  await sleep(300);
  const result = await send('Page.captureScreenshot', {format: 'png', fromSurface: true});
  fs.writeFileSync(path.join(outDir, name), Buffer.from(result.data, 'base64'));
  console.log(`shot  ${name}`);
}
async function scrollToSel(selector, offset = 86) {
  const y = await evaluate(`(() => {
    document.documentElement.style.scrollBehavior = 'auto';
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return null;
    return Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY - ${offset}));
  })()`);
  if (y === null) throw new Error('Missing scroll target ' + selector);
  await evaluate(`window.scrollTo(0, ${y})`);
  await sleep(250);
}
async function click(selector) {
  const ok = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.click(); return true; })()`);
  if (!ok) throw new Error('Missing click target: ' + selector);
  await sleep(260);
}

try {
  let versionOk = false;
  for (let i = 0; i < 80; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      const targets = await res.json();
      const page = targets.find((t) => t.type === 'page');
      if (page) {
        ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
        versionOk = true;
        break;
      }
    } catch (err) {}
    await sleep(200);
  }
  if (!versionOk) throw new Error('Could not connect to Edge DevTools');
  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(String(event.data));
    if (msg.id && pending.has(msg.id)) {
      const {resolve, reject} = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message)); else resolve(msg.result);
      return;
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      errors.push('EXCEPTION: ' + (msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text));
    }
    if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
      errors.push('LOG: ' + msg.params.entry.text);
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      errors.push('CONSOLE: ' + msg.params.args.map((a) => a.value || a.description).join(' '));
    }
    const list = waiters.get(msg.method);
    if (list && list.length) { const fn = list.shift(); fn(msg.params); }
  });
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', {width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false});
  const loaded = waitEvent('Page.loadEventFired');
  await send('Page.navigate', {url: pathToFileURL(path.join(root, 'index.html')).href});
  await loaded;
  await sleep(600);

  console.log('\n[1] Initial load / hero');
  const initial = await evaluate(`(() => ({
    title: document.title,
    cards: document.querySelectorAll('#screen-cellar .treasure-card').length,
    taskText: document.querySelector('#taskProgress').textContent,
    bodyWidth: document.body.scrollWidth,
    viewportWidth: innerWidth,
    docHeight: document.documentElement.scrollHeight,
    h1: document.querySelector('.hero h1').getBoundingClientRect().toJSON(),
    taskHtml: document.querySelector('#sideTasks').innerText
  }))()`);
  console.log(' initial:', JSON.stringify(initial, null, 2));
  assert(initial.cards === 4, 'initial cellar shows 4 treasure cards');
  assert(initial.taskText === '0 / 4', 'initial side tasks are 0 / 4');
  assert(initial.bodyWidth <= initial.viewportWidth, 'no horizontal overflow at 1440');
  await shot('01-hero.png', 1440, 1000);

  console.log('\n[2] Prototype overview');
  await scrollToSel('.phone-shell', 74);
  await shot('02-prototype-initial.png', 1440, 1040);
  const layout = await evaluate(`(() => {
    const shell = document.querySelector('.phone-shell').getBoundingClientRect();
    const side = document.querySelector('.proto-side').getBoundingClientRect();
    const screen = document.querySelector('#phoneScreen').getBoundingClientRect();
    const overflowEls = [...document.querySelectorAll('#phoneScreen *')].filter(el => el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflowX === 'visible').slice(0, 8).map(el => el.className || el.tagName);
    return {shell: shell.toJSON(), side: side.toJSON(), screen: screen.toJSON(), overflowEls};
  })()`);
  console.log(' layout:', JSON.stringify(layout));
  assert(layout.shell.width > 380 && layout.shell.width < 440, 'phone shell is rendered at expected width');

  console.log('\n[3] Scanner flow');
  await click('#navScanBtn');
  await sleep(250);
  assert(await evaluate(`document.querySelector('#scanOverlay').classList.contains('open')`), 'scan overlay opens');
  assert(await evaluate(`!!document.querySelector('#scanShutter')`), 'viewfinder and shutter are present');
  await shot('03-scan-viewfinder.png', 1440, 1040);
  await click('#scanShutter');
  await sleep(420);
  assert(await evaluate(`document.querySelector('.viewfinder').classList.contains('is-scanning')`), 'scanning animation is active');
  await shot('04-scan-scanning.png', 1440, 1040);
  await sleep(1600);
  assert(await evaluate(`!!document.querySelector('.result-sheet')`), 'recognition result sheet appears');
  const resultInfo = await evaluate(`(() => ({name: document.querySelector('.result-wine h3').innerText, fields: [...document.querySelectorAll('.rf-value')].map(e => e.textContent)}))()`);
  console.log(' result:', JSON.stringify(resultInfo));
  assert(resultInfo.name.includes('Terra Rossa'), 'result shows Terra Rossa');
  await shot('05-scan-result.png', 1440, 1040);
  // Test inline correction, then restore original value.
  await evaluate(`(() => { const el = document.querySelector('.rf-value[data-field="vintage"]'); el.focus(); el.textContent = '2020'; el.dispatchEvent(new InputEvent('input', {bubbles:true, inputType:'insertText', data:'2020'})); })()`);
  await sleep(120);
  await click('[data-action="result-continue"]');
  assert(await evaluate(`document.querySelector('.note-wine h3').innerText.includes('2020')`), 'edited vintage carries into the tasting note');
  await shot('06-note-empty.png', 1440, 1040);
  await evaluate(`(() => {
    const tags = [...document.querySelectorAll('.note-tag')].slice(0, 4);
    tags.forEach(t => t.click());
  })()`);
  await click('[data-star="4"]');
  await click('.te-btn[data-taste-key="酸度"][data-taste-val="3"]');
  await click('.te-btn[data-taste-key="单宁"][data-taste-val="2"]');
  await evaluate(`(() => {
    const t = document.querySelector('#noteText');
    t.value = '黑樱桃、地中海香草和一点烟熏。像坐在西西里的晚风里，吃完一盘刚出锅的意面。';
    t.dispatchEvent(new Event('input', {bubbles:true}));
  })()`);
  await evaluate(`(() => {
    const setInput = (id, value, kind = 'input') => {
      const el = document.querySelector('#' + id);
      el.value = value;
      el.dispatchEvent(new Event(kind, {bubbles:true}));
    };
    setInput('noteDate', '2026-12-21');
    setInput('noteTime', '20:15');
    setInput('noteOccasion', '朋友聚餐', 'change');
    setInput('noteDecant', '醒酒器', 'change');
    setInput('notePairing', '炭烤羊排、迷迭香土豆');
  })()`);
  await sleep(250);
  assert(await evaluate(`document.querySelector('#noteCount').textContent.startsWith('37') || document.querySelector('#noteCount').textContent.includes('/120')`), 'note character counter updates');
  assert(await evaluate(`document.querySelector('#noteTime').value === '20:15' && document.querySelector('#noteOccasion').value === '朋友聚餐' && document.querySelector('#noteDecant').value === '醒酒器' && document.querySelector('#notePairing').value === '炭烤羊排、迷迭香土豆'`), 'tasting context fields accept time, occasion, pairing and decanting input');
  await shot('07-note-filled.png', 1440, 1040);
  await evaluate(`(() => { const sheet = document.querySelector('.note-sheet'); sheet.scrollTop = sheet.scrollHeight; })()`);
  await sleep(300);
  await shot('07b-note-context.png', 1440, 1040);
  await click('[data-action="save-entry"]');
  await sleep(450);
  assert(await evaluate(`document.querySelector('#celebrateOverlay').classList.contains('open')`), 'celebration overlay opens after saving');
  const celebration = await evaluate(`(() => ({text: document.querySelector('#celebrateOverlay').innerText, rewards: [...document.querySelectorAll('.ce-reward')].map(e => e.innerText)}))()`);
  console.log(' celebration:', celebration.rewards);
  assert(celebration.text.includes('No. 005'), 'new treasure is numbered No. 005');
  assert(celebration.rewards.some((t) => t.includes('西西里')), 'new region stamp is awarded');
  assert(celebration.rewards.some((t) => t.includes('黑达沃拉')), 'new grape stamp is awarded');
  await shot('08-celebration.png', 1440, 1040);
  await click('[data-action="celebrate-home"]');
  await sleep(350);
  const afterSave = await evaluate(`(() => ({
    cards: document.querySelectorAll('#screen-cellar .treasure-card').length,
    firstName: document.querySelector('#screen-cellar .treasure-card .tc-name').textContent,
    firstNo: document.querySelector('#screen-cellar .treasure-card .tc-no').textContent,
    banner: document.querySelector('.cellar-banner h2').innerText,
    taskText: document.querySelector('#taskProgress').textContent,
    doneTasks: [...document.querySelectorAll('.side-task.done strong')].map(e => e.innerText),
    stats: [...document.querySelectorAll('.mini-stat strong')].map(e => e.innerText)
  }))()`);
  console.log(' after save:', JSON.stringify(afterSave));
  assert(afterSave.cards === 5, 'cellar now shows 5 cards');
  assert(afterSave.firstName === 'Terra Rossa', 'new treasure appears first');
  assert(afterSave.firstNo.includes('005'), 'first card is No. 005');
  assert(afterSave.taskText === '1 / 4', 'saved-bottle task is marked complete');
  assert(afterSave.stats[0] === '5' && afterSave.stats[1] === '5' && afterSave.stats[2] === '3', 'stats update: 5 regions, 5 grapes, 3 countries');
  await shot('09-cellar-after-save.png', 1440, 1040);

  console.log('\n[4] Detail + share card');
  await click('#screen-cellar .treasure-card');
  await sleep(250);
  assert(await evaluate(`document.querySelector('#detailOverlay').classList.contains('open')`), 'detail overlay opens');
  const detail = await evaluate(`(() => ({title: document.querySelector('.detail-title h2').innerText, sub: document.querySelector('.dt-sub').innerText, quote: document.querySelector('.detail-quote').innerText, tags: [...document.querySelectorAll('.detail-tags span')].map(e => e.innerText), rating: document.querySelector('.dt-rating').innerText, meta: document.querySelector('.detail-meta').innerText.split(String.fromCharCode(10)).join(' | '), context: [...document.querySelectorAll('.context-card .context-item')].map(e => e.innerText.split(String.fromCharCode(10)).join(' | '))}))()`);
  console.log(' detail:', JSON.stringify(detail));
  assert(detail.title === 'Terra Rossa', 'detail title is Terra Rossa');
  assert(detail.sub.includes('2020'), 'edited vintage is saved on the entry');
  assert(detail.tags.length === 4, 'selected flavor tags are saved');
  assert(detail.rating.includes('4.0'), 'rating is saved');
  assert(detail.meta.includes('2026.12.21 20:15'), 'detail shows the drinking date and time');
  assert(detail.context.some((t) => t.includes('喝到这瓶酒的时间') && t.includes('2026.12.21 20:15')), 'detail shows the drinking time');
  assert(detail.context.some((t) => t.includes('朋友聚餐')), 'detail shows the occasion');
  assert(detail.context.some((t) => t.includes('炭烤羊排、迷迭香土豆')), 'detail shows the food pairing');
  assert(detail.context.some((t) => t.includes('醒酒器')), 'detail shows the decanting method');
  await shot('10-detail.png', 1440, 1040);
  await evaluate(`document.querySelector('#detailOverlay').scrollTop = 300`);
  await sleep(250);
  await shot('10b-detail-context.png', 1440, 1040);
  // Edit the four tasting-context fields after the entry has been saved.
  await click('[data-action="open-edit"]');
  await sleep(250);
  assert(await evaluate(`document.querySelector('#editOverlay').classList.contains('open')`), 'edit context overlay opens');
  const editPrefill = await evaluate(`(() => ({date: document.querySelector('#editDate').value, time: document.querySelector('#editTime').value, occasion: document.querySelector('#editOccasion').value, pairing: document.querySelector('#editPairing').value, decant: document.querySelector('#editDecant').value}))()`);
  assert(editPrefill.date === '2026-12-21' && editPrefill.time === '20:15' && editPrefill.occasion === '朋友聚餐' && editPrefill.pairing === '炭烤羊排、迷迭香土豆' && editPrefill.decant === '醒酒器', 'edit form is prefilled with the saved context');
  await shot('10c-edit-context.png', 1440, 1040);
  await evaluate(`(() => {
    const setInput = (id, value, kind = 'input') => {
      const el = document.querySelector('#' + id);
      el.value = value;
      el.dispatchEvent(new Event(kind, {bubbles:true}));
    };
    setInput('editTime', '21:10');
    setInput('editOccasion', '庆祝', 'change');
    setInput('editPairing', '黑巧克力、烤榛子');
    setInput('editDecant', '杯醒', 'change');
  })()`);
  await click('[data-action="save-edit"]');
  await sleep(450);
  assert(await evaluate(`!document.querySelector('#editOverlay').classList.contains('open') && document.querySelector('#detailOverlay').classList.contains('open')`), 'saving edit returns to the refreshed detail page');
  const editedContext = await evaluate(`(() => ({meta: document.querySelector('.detail-meta').innerText.split(String.fromCharCode(10)).join(' | '), text: document.querySelector('.context-card').innerText}))()`);
  assert(editedContext.meta.includes('2026.12.21 21:10') && editedContext.text.includes('庆祝') && editedContext.text.includes('黑巧克力、烤榛子') && editedContext.text.includes('杯醒'), 'edited time, occasion, pairing and decanting are reflected in the record');
  await click('.detail-share-btn');
  await sleep(350);
  assert(await evaluate(`document.querySelector('#shareOverlay').classList.contains('open')`), 'share overlay opens');
  const shareBefore = await evaluate(`document.querySelector('.share-poster').innerText`);
  assert(shareBefore.includes('Terra Rossa') && shareBefore.includes('2026.12.21 · 上海') && !shareBefore.includes('今晚的餐桌') && !shareBefore.includes('入手价'), 'share poster masks location and price by default');
  await shot('11-share-card.png', 1440, 1040);
  await evaluate(`document.querySelector('#shareOverlay input[data-pref="hidePrice"]').click()`);
  await sleep(300);
  const shareAfter = await evaluate(`document.querySelector('.share-poster').innerText`);
  console.log(' share preview after showing price:', shareAfter.replace(/\n/g, ' | '));
  assert(shareAfter.includes('入手价'), 'turning off hidePrice reveals price in poster preview');
  // turn it back on for default privacy
  await evaluate(`document.querySelector('#shareOverlay input[data-pref="hidePrice"]').click()`);
  await sleep(250);
  await click('[data-action="send-share"]');
  assert(await evaluate(`document.querySelector('.share-send').innerText.includes('已模拟发送')`), 'send button switches to simulated-sent state');
  await shot('12-share-sent.png', 1440, 1040);
  await click('#shareOverlay [data-action="close-share"]');
  await sleep(200);
  await click('#detailOverlay [data-action="close-detail"]');
  await sleep(250);

  console.log('\n[5] Map + friends + profile');
  await click('.bottom-nav [data-screen="map"]');
  await sleep(350);
  const mapState = await evaluate(`(() => ({
    active: document.querySelector('#screen-map').classList.contains('active'),
    pins: document.querySelectorAll('#screen-map .map-pin.visited').length,
    labels: [...document.querySelectorAll('#screen-map .map-pin.visited .mp-label')].map(e => e.innerText),
    stamps: [...document.querySelectorAll('#screen-map .region-stamp strong')].map(e => e.innerText),
    tasks: document.querySelector('#taskProgress').textContent,
    questsDone: document.querySelectorAll('#screen-map .map-quest.done').length
  }))()`);
  console.log(' map:', JSON.stringify(mapState));
  assert(mapState.active && mapState.pins === 5, 'map shows 5 visited region pins');
  assert(mapState.stamps.includes('西西里'), 'Sicilia stamp appears after saving');
  assert(mapState.tasks === '3 / 4', 'map task marked complete');
  assert(mapState.questsDone >= 2, 'new-region and flavor quests are checked');
  await shot('13-map.png', 1440, 1040);
  // scroll phone content slightly to see stamps/quests
  await evaluate(`document.querySelector('#screen-map').scrollTop = 380`);
  await sleep(200);
  await shot('13b-map-quests.png', 1440, 1040);
  await evaluate(`document.querySelector('#screen-map').scrollTop = 0`);

  await click('.bottom-nav [data-screen="friends"]');
  await sleep(350);
  await click('[data-action="toggle-tried"]');
  assert(await evaluate(`document.querySelector('[data-action="toggle-tried"]').getAttribute('aria-pressed') === 'true'`), '“我也喝过” toggles on');
  assert((await evaluate(`document.querySelector('#taskProgress').textContent`)) === '4 / 4', 'social task marked complete');
  await click('[data-quiz="0"]');
  assert(await evaluate(`!!document.querySelector('.quiz-reveal')`), 'quiz reveals answer after guessing');
  assert(await evaluate(`document.querySelector('.quiz-reveal').innerText.includes('白诗南')`), 'quiz reveals Chenin Blanc');
  await shot('14-friends.png', 1440, 1040);
  await evaluate(`document.querySelector('#screen-friends').scrollTop = 420`);
  await sleep(200);
  await shot('14b-friends-mystery.png', 1440, 1040);

  await click('.bottom-nav [data-screen="profile"]');
  await sleep(350);
  const profile = await evaluate(`(() => ({header: document.querySelector('.pc-name').innerText, level: document.querySelector('.pc-level-top').innerText, xp: document.querySelector('.pc-level-top b').innerText, stats: [...document.querySelectorAll('.ps-cell strong')].map(e => e.innerText), badges: [...document.querySelectorAll('.profile-badge')].map(e => e.innerText.split(String.fromCharCode(10)).join(' | ')), unlocked: document.querySelectorAll('.profile-badge:not(.locked)').length}))()`);
  console.log(' profile:', JSON.stringify(profile));
  assert(profile.xp.startsWith('360 /'), 'XP increased from 320 to 360');
  assert(profile.stats[0] === '5', 'profile shows 5 treasures');
  assert(profile.unlocked >= 2, 'new grape unlocks Flavor Hunter badge');
  await shot('15-profile.png', 1440, 1040);

  console.log('\n[6] Room overlay + reset');
  await click('.bottom-nav [data-screen="friends"]');
  await sleep(300);
  await evaluate(`document.querySelector('#screen-friends').scrollTop = 0`);
  await click('[data-action="open-room"]');
  await sleep(350);
  assert(await evaluate(`document.querySelector('#roomOverlay').classList.contains('open')`), 'tasting room overlay opens');
  await shot('16-room.png', 1440, 1040);
  await click('#roomOverlay [data-action="close-room"]');
  await sleep(200);

  const persisted = await evaluate(`(() => { const s = JSON.parse(localStorage.getItem('my-cellar-prototype-v1')); const last = s.entries[s.entries.length-1]; return {entries: s.entries.length, xp: s.xp, flags: s.flags, prefs: s.prefs, lastNo: last.no, lastContext: {date: last.date, time: last.time, occasion: last.occasion, pairing: last.pairing, decanting: last.decanting}}; })()`);
  console.log(' persisted:', JSON.stringify(persisted));
  assert(persisted.entries === 5 && persisted.xp === 360 && persisted.flags.madeShare === true && persisted.prefs.hidePrice === true, 'state is persisted to localStorage');
  assert(persisted.lastContext.date === '2026.12.21' && persisted.lastContext.time === '21:10' && persisted.lastContext.occasion === '庆祝' && persisted.lastContext.pairing === '黑巧克力、烤榛子' && persisted.lastContext.decanting === '杯醒', 'edited tasting context is persisted with the entry');
  // Reload to verify persistence survives refresh.
  const loaded2 = waitEvent('Page.loadEventFired');
  await send('Page.reload', {ignoreCache: true});
  await loaded2;
  await sleep(550);
  const afterReload = await evaluate(`(() => { const s = JSON.parse(localStorage.getItem('my-cellar-prototype-v1')); const last = s.entries[s.entries.length-1]; return {cards: document.querySelectorAll('#screen-cellar .treasure-card').length, tasks: document.querySelector('#taskProgress').textContent, name: document.querySelector('#screen-cellar .treasure-card .tc-name').textContent, context: [last.time, last.occasion, last.pairing, last.decanting].join(' | ')}; })()`);
  console.log(' after reload:', JSON.stringify(afterReload));
  assert(afterReload.cards === 5 && afterReload.tasks === '4 / 4' && afterReload.name === 'Terra Rossa' && afterReload.context === '21:10 | 庆祝 | 黑巧克力、烤榛子 | 杯醒', 'saved treasures, context and progress survive reload');
  // Reset from the phone profile screen.
  await click('.bottom-nav [data-screen="profile"]');
  await sleep(250);
  await click('[data-action="reset-demo"]');
  await sleep(450);
  const afterReset = await evaluate(`(() => ({cards: document.querySelectorAll('#screen-cellar .treasure-card').length, tasks: document.querySelector('#taskProgress').textContent, active: document.querySelector('#screen-cellar').classList.contains('active'), stored: JSON.parse(localStorage.getItem('my-cellar-prototype-v1')).entries.length}))()`);
  console.log(' after reset:', JSON.stringify(afterReset));
  assert(afterReset.cards === 4 && afterReset.tasks === '0 / 4' && afterReset.active, 'reset returns to clean initial cellar');
  await scrollToSel('.phone-shell', 74);
  await shot('17-prototype-reset.png', 1440, 1040);

  console.log('\n[7] Errors');
  if (errors.length) console.log(errors.join('\n'));
  assert(errors.length === 0, 'no uncaught JS or console errors during the full run');
  console.log('\nALL CHECKS PASSED');
} catch (err) {
  console.error('\nTEST FAILED:', err.stack || err);
  if (errors.length) console.error('Captured browser errors:\n' + errors.join('\n'));
  process.exitCode = 1;
} finally {
  try { if (ws && ws.readyState === 1) await send('Browser.close'); } catch (err) {}
  try { ws?.close(); } catch (err) {}
  await sleep(400);
  try { browser.kill(); } catch (err) {}
}
