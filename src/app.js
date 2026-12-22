/* =========================================================
   My Cellar · 交互原型逻辑
   纯前端概念原型：数据只保存在 localStorage。
   ========================================================= */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const ic = (name, extra = '') => `<svg class="icon${extra ? ' ' + extra : ''}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (m) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[m]));
  const STORAGE_KEY = 'my-cellar-prototype-v1';

  /* ---------- Wine library (fictional labels for the concept prototype) ---------- */
  const WINES = {
    clos: {
      name: 'Clos des Secrets', maker: 'Domaine des Secrets', vintage: '2019',
      country: 'France', countryZh: '法国', region: 'Burgundy', regionZh: '勃艮第', regionStamp: 'BOURGOGNE',
      grape: 'Pinot Noir', grapeZh: '黑皮诺', aoc: 'Bourgogne AOC', type: 'red', typeZh: '红葡萄酒',
      abv: '13.0%', volume: '750 ml', price: 328,
      labelTop: 'DOMAINE DES SECRETS', labelLines: ['Clos des', 'Secrets'], labelSub: 'PINOT NOIR', labelYear: '2019',
      artA: '#5B2537', artB: '#28101B'
    },
    lune: {
      name: 'Lune Blanche', maker: 'Domaine de la Lune', vintage: '2022',
      country: 'France', countryZh: '法国', region: 'Loire', regionZh: '卢瓦尔', regionStamp: 'LOIRE',
      grape: 'Sauvignon Blanc', grapeZh: '长相思', aoc: 'Sancerre AOC', type: 'white', typeZh: '白葡萄酒',
      abv: '12.5%', volume: '750 ml', price: 268,
      labelTop: 'DOMAINE DE LA LUNE', labelLines: ['Lune', 'Blanche'], labelSub: 'SANCERRE', labelYear: '2022',
      artA: '#6A7650', artB: '#2C3A27'
    },
    sol: {
      name: 'Sol de Medianoche', maker: 'Celler del Nord', vintage: '2020',
      country: 'Spain', countryZh: '西班牙', region: 'Priorat', regionZh: '普里奥拉托', regionStamp: 'PRIORAT',
      grape: 'Garnacha', grapeZh: '歌海娜', aoc: 'DOQ Priorat', type: 'red', typeZh: '红葡萄酒',
      abv: '14.5%', volume: '750 ml', price: 398,
      labelTop: 'CELLER DEL NORD', labelLines: ['Sol de', 'Medianoche'], labelSub: 'PRIORAT', labelYear: '2020',
      artA: '#7B4B30', artB: '#2B1B16'
    },
    etoile: {
      name: 'Maison Étoile', maker: 'Maison Étoile', vintage: 'NV',
      country: 'France', countryZh: '法国', region: 'Champagne', regionZh: '香槟', regionStamp: 'CHAMPAGNE',
      grape: 'Chardonnay · Pinot Noir', grapeZh: '霞多丽 · 黑皮诺', aoc: 'Champagne AOC', type: 'sparkling', typeZh: '起泡酒',
      abv: '12.0%', volume: '750 ml', price: 468,
      labelTop: 'MAISON ÉTOILE', labelLines: ['Maison', 'Étoile'], labelSub: 'CHAMPAGNE', labelYear: 'NV',
      artA: '#2B4E43', artB: '#10231E'
    },
    terra: {
      name: 'Terra Rossa', maker: 'Feudo del Sud', vintage: '2021',
      country: 'Italy', countryZh: '意大利', region: 'Sicilia', regionZh: '西西里', regionStamp: 'SICILIA',
      grape: 'Nero d’Avola', grapeZh: '黑达沃拉', aoc: 'Sicilia DOC', type: 'red', typeZh: '红葡萄酒',
      abv: '13.5%', volume: '750 ml', price: 228, confidence: 94,
      labelTop: 'FEUDO DEL SUD', labelLines: ['Terra', 'Rossa'], labelSub: 'SICILIA', labelYear: '2021',
      artA: '#7B3A2B', artB: '#311712',
      scanTags: ['黑樱桃', '李子', '黑胡椒', '地中海香草', '可可', '烟熏']
    },
    ciel: {
      name: 'Ciel d’Été', maker: 'Clos du Maquis', vintage: '2022',
      country: 'France', countryZh: '法国', region: 'Corse', regionZh: '科西嘉', regionStamp: 'CORSE',
      grape: 'Vermentino', grapeZh: '维蒙蒂诺', aoc: 'Vin de Corse', type: 'white', typeZh: '白葡萄酒',
      abv: '12.5%', volume: '750 ml', price: 248, confidence: 92,
      labelTop: 'CLOS DU MAQUIS', labelLines: ['Ciel', 'd’Été'], labelSub: 'CORSE', labelYear: '2022',
      artA: '#56857F', artB: '#20423E',
      scanTags: ['柠檬', '白桃', '海盐', '白花', '柑橘皮', '杏仁']
    },
    brume: {
      name: 'Brume d’Or', maker: 'Vieux Pressoir', vintage: '2021',
      country: 'France', countryZh: '法国', region: 'Loire', regionZh: '卢瓦尔', regionStamp: 'LOIRE',
      grape: 'Chenin Blanc', grapeZh: '白诗南', aoc: 'Vouvray AOC', type: 'white', typeZh: '白葡萄酒',
      abv: '12.5%', volume: '750 ml', price: 288, confidence: 90,
      labelTop: 'VIEUX PRESSOIR', labelLines: ['Brume', 'd’Or'], labelSub: 'VOUVRAY', labelYear: '2021',
      artA: '#80764C', artB: '#38351F',
      scanTags: ['蜂蜜', '杏仁', '白花', '矿物', '烤苹果', '柑橘']
    },
    lumiere: {
      name: 'Château Lumière', maker: 'Château Lumière', vintage: '2017',
      country: 'France', countryZh: '法国', region: 'Sauternes', regionZh: '苏玳', regionStamp: 'SAUTERNES',
      grape: 'Sémillon', grapeZh: '赛美蓉', aoc: 'Sauternes AOC', type: 'white', typeZh: '甜白葡萄酒',
      abv: '13.5%', volume: '750 ml', price: 528,
      labelTop: 'CHÂTEAU LUMIÈRE', labelLines: ['Château', 'Lumière'], labelSub: 'SAUTERNES', labelYear: '2017',
      artA: '#8A6E3B', artB: '#3A2D16'
    }
  };
  const SCAN_OPTIONS = [
    {id: 'terra', short: 'Terra Rossa', kind: '红酒样品'},
    {id: 'ciel', short: 'Ciel d’Été', kind: '白酒样品'},
    {id: 'brume', short: 'Brume d’Or', kind: '白酒样品'}
  ];
  Object.keys(WINES).forEach((key) => { WINES[key].id = key; });

  const SEED_ENTRIES = [
    {
      id: 'e-etoile', no: 1, wineId: 'etoile', date: '2026.08.30', time: '20:30', place: '上海 · 冬至前夜', rating: 4.5, price: 468,
      occasion: '庆祝', pairing: '烤布里欧修、熟成孔泰奶酪', decanting: '开瓶即饮',
      note: '细密的气泡里藏着柑橘皮和白花，收尾像刚出炉的布里欧修。平凡的夜晚，也值得开一瓶。',
      tags: ['柑橘皮', '布里欧修', '白花'], taste: {'酸度': 3, '甜度': 1, '酒体': 2}
    },
    {
      id: 'e-sol', no: 2, wineId: 'sol', date: '2026.09.12', time: '19:10', place: '杭州 · 山边酒馆', rating: 4.0, price: 398,
      occasion: '朋友聚餐', pairing: '炭烤羊排、烤时蔬', decanting: '醒酒器',
      note: '黑樱桃、石墨和百里香。像傍晚的风吹过一片暖热的石板。',
      tags: ['黑樱桃', '石墨', '百里香'], taste: {'酸度': 2, '单宁': 3, '酒体': 3}
    },
    {
      id: 'e-lune', no: 3, wineId: 'lune', date: '2026.10.21', time: '19:00', place: '家 · 周五晚餐', rating: 4.5, price: 268,
      occasion: '家宴', pairing: '生蚝、青柠', decanting: '开瓶即饮',
      note: '青柠、白桃，还有刚割过的青草。配一只生蚝，周五就成立了。',
      tags: ['青柠', '白桃', '青草'], taste: {'酸度': 3, '甜度': 1, '酒体': 2}
    },
    {
      id: 'e-clos', no: 4, wineId: 'clos', date: '2026.11.08', time: '19:40', place: '上海 · 梧桐小馆', rating: 4.5, price: 328,
      occasion: '餐厅探店', pairing: '烤鸡、菌菇', decanting: '开瓶透气',
      note: '覆盆子、湿森林与一丝丁香。像在雨后的勃艮第散步。',
      tags: ['覆盆子', '湿森林', '丁香'], taste: {'酸度': 3, '单宁': 2, '酒体': 2}
    }
  ];

  const REGION_NODES = [
    {key: 'priorat', region: 'Priorat', zh: '普里奥拉托', x: 20.5, y: 73, mp: 'mp-priorat', stamp: 'PRIORAT', stampZh: '普里奥拉托', countryZh: '西班牙', sc: '#7B6036', rot: -6},
    {key: 'loire', region: 'Loire', zh: '卢瓦尔', x: 44.5, y: 44, mp: 'mp-loire', stamp: 'LOIRE', stampZh: '卢瓦尔', countryZh: '法国', sc: '#526748', rot: 4},
    {key: 'champagne', region: 'Champagne', zh: '香槟', x: 59.5, y: 28, mp: 'mp-champagne', stamp: 'CHAMPAGNE', stampZh: '香槟', countryZh: '法国', sc: '#6A5B7A', rot: -5},
    {key: 'burgundy', region: 'Burgundy', zh: '勃艮第', x: 66, y: 50, mp: 'mp-burgundy', stamp: 'BOURGOGNE', stampZh: '勃艮第', countryZh: '法国', sc: '#8B3A4A', rot: 5},
    {key: 'rhone', region: 'Rhône', zh: '罗讷河谷', x: 66.8, y: 66, mp: 'mp-rhone', stamp: 'RHÔNE', stampZh: '罗讷河谷', countryZh: '法国', sc: '#955035', rot: -4},
    {key: 'corse', region: 'Corse', zh: '科西嘉', x: 78.8, y: 71.5, mp: 'mp-corse', stamp: 'CORSE', stampZh: '科西嘉', countryZh: '法国', sc: '#427B72', rot: 6},
    {key: 'sicilia', region: 'Sicilia', zh: '西西里', x: 92, y: 92, mp: 'mp-sicily', stamp: 'SICILIA', stampZh: '西西里', countryZh: '意大利', sc: '#A24A31', rot: -6}
  ];
  const MAP_W = 340, MAP_H = 268;
  const REGION_BY_NAME = Object.fromEntries(REGION_NODES.map((n) => [n.region, n]));

  const TASTE_KEYS = {
    red: [
      {key: '酸度', opts: ['低', '中', '高']},
      {key: '单宁', opts: ['轻', '中', '厚']},
      {key: '酒体', opts: ['轻', '中', '满']}
    ],
    white: [
      {key: '酸度', opts: ['低', '中', '高']},
      {key: '甜度', opts: ['干', '半', '甜']},
      {key: '酒体', opts: ['轻', '中', '满']}
    ]
  };
  const RATING_WORDS = ['还没打分', '尝个鲜', '还不错', '喜欢', '很心动', '想私藏'];
  const OCCASION_OPTIONS = ['独酌', '家宴', '朋友聚餐', '约会', '餐厅探店', '庆祝', '旅行', '酒局', '其他'];
  const DECANT_OPTIONS = ['开瓶即饮', '开瓶透气', '醒酒器', '杯醒', '未醒酒', '其他'];
  const LEVELS = [
    {min: 0, title: '初来乍到的寻宝人'},
    {min: 120, title: '见习寻宝人'},
    {min: 260, title: '寻宝人'},
    {min: 430, title: '风土漫游者'},
    {min: 640, title: '藏宝册主人'},
    {min: 900, title: '传奇寻宝家'}
  ];
  const DEFAULT_FLAGS = {savedBottle: false, visitedMap: false, madeShare: false, socialDone: false, flavorAdded: false};
  const DEFAULT_PREFS = {hidePrice: true, hideLocation: true};
  const DEFAULT_FRIEND = {tried: false, wish: false};

  const PHONE = $('#phoneScreen');
  const appScreens = $$('.app-screen', PHONE);
  const bottomNav = $('#bottomNav');
  const phoneStatus = $('#phoneStatus');
  const sideTasks = $('#sideTasks');
  const taskProgress = $('#taskProgress');
  const taskProgressBar = $('#taskProgressBar');
  const taskComplete = $('#taskComplete');
  const detailOverlay = $('#detailOverlay');
  const shareOverlay = $('#shareOverlay');
  const editOverlay = $('#editOverlay');
  const roomOverlay = $('#roomOverlay');
  const scanOverlay = $('#scanOverlay');
  const celebrateOverlay = $('#celebrateOverlay');
  const appToast = $('#appToast');

  const TASKS = [
    {key: 'savedBottle', title: '收下一瓶新酒', desc: '点中间相机，拍下样品并存入酒窖'},
    {key: 'visitedMap', title: '翻开藏宝图', desc: '点亮邮戳，看看你的风土足迹'},
    {key: 'madeShare', title: '做一张藏宝卡', desc: '打开任意宝藏，点击“生成藏宝卡”'},
    {key: 'socialDone', title: '和酒友碰个杯', desc: '点“我也喝过”，或完成一次盲猜'}
  ];

  let store;
  let currentScreen = 'cellar';
  let activeFilter = 'all';
  let mapFocus = null;
  let currentEntryId = null;
  let currentShareEntryId = null;
  let editEntryId = null;
  let editDraft = null;
  let scan = null;
  let scanTimers = [];
  let toastTimer = null;
  let shareSent = false;

  /* ---------- Helpers ---------- */
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const padNo = (n) => String(n).padStart(3, '0');
  const baseWine = (entry) => WINES[entry.wineId] || WINES.clos;
  const wineView = (entry) => Object.assign({}, baseWine(entry), entry.overrides || {});
  const sortedEntries = () => [...store.entries].sort((a, b) => (b.no || 0) - (a.no || 0));
  const uniqueRegions = () => [...new Set(store.entries.map((e) => baseWine(e).region))];
  const uniqueGrapes = () => [...new Set(store.entries.flatMap((e) => baseWine(e).grape.split(/\s*·\s*/)))];
  const uniqueCountries = () => [...new Set(store.entries.map((e) => baseWine(e).country))];
  const levelInfo = (xp) => {
    let idx = 0;
    LEVELS.forEach((l, i) => { if (xp >= l.min) idx = i; });
    const next = LEVELS[idx + 1] ? LEVELS[idx + 1].min : LEVELS[idx].min + 300;
    return {level: idx + 1, title: LEVELS[idx].title, min: LEVELS[idx].min, next, pct: clamp(((xp - LEVELS[idx].min) / (next - LEVELS[idx].min)) * 100, 0, 100)};
  };
  const todaysDate = () => {
    const d = new Date();
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  };
  const pad2 = (n) => String(n).padStart(2, '0');
  const todayInputDate = () => todaysDate().replace(/\./g, '-');
  const nowTimeValue = () => {
    const d = new Date();
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  };
  const toDateInput = (value) => {
    const s = String(value || '').trim();
    if (!s) return todayInputDate();
    return /^\d{4}\.\d{2}\.\d{2}$/.test(s) ? s.replace(/\./g, '-') : s;
  };
  const normalizeTastedDate = (value) => {
    const s = String(value || '').trim();
    if (!s) return todaysDate();
    return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s.replace(/-/g, '.') : s;
  };
  const monthKicker = () => {
    const names = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
    return `${names[new Date().getMonth()]} · 寻宝手记`;
  };
  const freshState = () => ({
    entries: JSON.parse(JSON.stringify(SEED_ENTRIES)),
    flags: {...DEFAULT_FLAGS},
    prefs: {...DEFAULT_PREFS},
    friendActions: {...DEFAULT_FRIEND},
    quizAnswer: null,
    xp: 320
  });
  const loadStore = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.entries) && parsed.entries.length) {
          store = Object.assign(freshState(), parsed);
          store.flags = Object.assign({...DEFAULT_FLAGS}, parsed.flags || {});
          store.prefs = Object.assign({...DEFAULT_PREFS}, parsed.prefs || {});
          store.friendActions = Object.assign({...DEFAULT_FRIEND}, parsed.friendActions || {});
          return;
        }
      }
    } catch (err) { /* localStorage may be unavailable; the prototype still works in memory */ }
    store = freshState();
  };
  const persist = () => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); } catch (err) { /* in-memory fallback */ }
  };

  /* ---------- Artwork helpers ---------- */
  function bottleHTML(wine, extraClass = '') {
    return `<span class="bottle-wrap theme-${wine.id || 'clos'}${extraClass ? ' ' + extraClass : ''}" aria-hidden="true">
      <span class="bottle">
        <span class="bottle-neck"><span class="bottle-foil"></span></span>
        <span class="bottle-shoulder"></span>
        <span class="bottle-body">
          <span class="bottle-label">
            <span class="bl-top">${esc(wine.labelTop)}</span>
            <span class="bl-name">${wine.labelLines.map((line) => `<span>${esc(line)}</span>`).join('')}</span>
            <span class="bl-rule"></span>
            <span class="bl-sub">${esc(wine.labelSub)}</span>
            <span class="bl-year">${esc(wine.labelYear)}</span>
          </span>
        </span>
      </span>
    </span>`;
  }
  function bottleForEntry(entry) {
    const base = baseWine(entry);
    const view = wineView(entry);
    return bottleHTML(Object.assign({}, base, view));
  }
  function starsText(rating) {
    if (rating === null || rating === undefined) return '<span class="unrated-detail">还没有打分</span>';
    const pct = clamp((Number(rating) / 5) * 100, 0, 100);
    return `<span class="star-rating" aria-hidden="true"><span class="sr-base">★★★★★</span><span class="sr-fill" style="width:${pct}%">★★★★★</span></span><b>${Number(rating).toFixed(1)}</b>`;
  }
  function artStyle(wine) {
    return `--art-a:${wine.artA};--art-b:${wine.artB};`;
  }

  /* ---------- Cellar ---------- */
  function renderCellar() {
    const entries = sortedEntries();
    const regions = uniqueRegions();
    const grapes = uniqueGrapes();
    const countries = uniqueCountries();
    const total = entries.length;
    const filters = [
      {key: 'all', label: '全部'},
      {key: 'red', label: '红葡萄酒'},
      {key: 'white', label: '白葡萄酒'},
      {key: 'sparkling', label: '起泡酒'}
    ];
    const filtered = entries.filter((e) => activeFilter === 'all' || baseWine(e).type === activeFilter);
    const featured = entries[0] ? wineView(entries[0]) : WINES.clos;
    const featuredBase = entries[0] ? baseWine(entries[0]) : WINES.clos;
    const featuredWine = Object.assign({}, featuredBase, featured);

    $('#screen-cellar').innerHTML = `
      <div class="app-head">
        <div><p class="app-kicker">MY CELLAR · 私人品鉴手帐</p><h1>晚上好，小满</h1></div>
        <button type="button" class="level-chip" data-goto="profile">${ic('sparkle')} Lv.${levelInfo(store.xp).level} · ${levelInfo(store.xp).title}</button>
      </div>
      <div class="cellar-banner">
        <div class="cb-copy">
          <p class="cb-kicker">${monthKicker()}</p>
          <h2>酒窖里，住着<br><em>${total}</em> 个故事。</h2>
          <p class="cb-sub">每一枚宝藏，都记得一次心动。</p>
          <button type="button" class="banner-btn" data-action="open-scan">${ic('camera')} 拍一瓶新酒</button>
        </div>
        <div class="banner-art" aria-hidden="true">
          <span class="bottle-ring"></span>
          ${bottleHTML(featuredWine)}
        </div>
      </div>
      <div class="mini-stats" aria-label="藏宝册统计">
        <div class="mini-stat"><strong>${regions.length}</strong><span>探索过的产区</span></div>
        <div class="mini-stat"><strong>${grapes.length}</strong><span>遇见过的葡萄</span></div>
        <div class="mini-stat"><strong>${countries.length}</strong><span>到访的风土国度</span></div>
      </div>
      <div class="section-row"><h3>最近入库</h3><button type="button" class="text-link" data-filter="all">全部 ${total} 枚 →</button></div>
      <div class="filter-row" role="group" aria-label="按酒款类型筛选">
        ${filters.map((f) => `<button type="button" class="filter-chip${activeFilter === f.key ? ' active' : ''}" data-filter="${f.key}">${f.label}</button>`).join('')}
      </div>
      <div class="treasure-grid">
        ${filtered.length ? filtered.map(treasureCardHTML).join('') : `<div class="empty-state">这一格还没有宝藏。<br>去遇见一瓶新的吧。<br><button type="button" data-filter="all">看看全部宝藏</button></div>`}
      </div>
      <div class="micro-memory">${ic('clock')}<span><b>回忆邮差已封存这枚宝藏。</b> 明年的今天，它会带着这句话回来找你。</span></div>
    `;
  }

  function treasureCardHTML(entry) {
    const w = wineView(entry);
    const base = baseWine(entry);
    const rating = entry.rating
      ? `<span class="tc-rating">${ic('star', 'fill')}${Number(entry.rating).toFixed(1)}</span>`
      : `<span class="tc-rating"><span class="unrated">待评分</span></span>`;
    const note = entry.tags && entry.tags.length
      ? entry.tags.slice(0, 2).join(' · ')
      : (entry.note ? '已留下品鉴笔记' : '等你补全风味线索');
    return `<button type="button" class="treasure-card" data-entry="${esc(entry.id)}" style="${artStyle(base)}" aria-label="打开宝藏：${esc(w.name)} ${esc(w.vintage)}">
      <span class="tc-art">
        <span class="tc-no">No. ${padNo(entry.no)}</span>
        ${rating}
        <span class="bottle-box">${bottleForEntry(entry)}</span>
      </span>
      <span class="tc-body">
        <span class="tc-name">${esc(w.name)}</span>
        <span class="tc-meta">${esc(w.vintage)} · ${esc(w.grapeZh)}</span>
        <span class="tc-origin">${ic('pin')} ${esc(w.regionZh)}，${esc(w.countryZh)}</span>
        <span class="tc-note">${esc(note)}</span>
      </span>
    </button>`;
  }

  /* ---------- Map ---------- */
  function mapSVG(visitedRegions) {
    const visitedNodes = REGION_NODES.filter((n) => visitedRegions.includes(n.region));
    const route = visitedNodes.length > 1
      ? `<path d="${visitedNodes.map((n, i) => `${i === 0 ? 'M' : 'L'}${(n.x / 100 * MAP_W).toFixed(1)} ${(n.y / 100 * MAP_H).toFixed(1)}`).join(' ')}" fill="none" stroke="#9A6741" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="4 5" opacity=".72"/>`
      : '';
    return `<svg viewBox="0 0 ${MAP_W} ${MAP_H}" role="img" aria-label="风土地图示意：已点亮 ${visitedNodes.length} 个产区">
      <g fill="none" stroke="#A78A62" stroke-width="1" opacity=".32" stroke-linecap="round">
        <path d="M16 38c10-8 23-8 32 0s21 8 31 0"/><path d="M246 22c8-5 18-5 26 0s17 5 25 0"/>
        <path d="M16 142c7-5 16-5 23 0s15 5 22 0"/><path d="M292 80c7-4 14-4 20 0s13 4 19 0"/>
        <path d="M198 238c7-5 15-5 22 0s15 5 22 0"/>
      </g>
      <g fill="#DCC8A1" stroke="#B89A70" stroke-width="1.1" stroke-linejoin="round">
        <path d="M14 175C30 154 63 149 88 156C104 160 118 170 125 186L131 207C125 224 108 241 84 248C61 256 34 246 21 226C10 209 7 192 14 175Z"/>
        <path d="M122 111C126 91 146 75 172 67L196 57C216 56 233 65 244 82L252 105C253 126 242 147 229 163L211 183C197 190 180 185 165 175L144 161C130 148 120 130 122 111Z"/>
        <path d="M272 112C284 110 294 118 300 132L311 146L316 166L329 183L333 201C336 216 331 228 323 234C314 230 310 219 304 204L291 187L279 170L267 151L262 132Z"/>
        <path d="M263 172C269 169 275 174 276 183C277 193 272 199 267 198C262 193 260 182 263 172Z"/>
        <path d="M299 246C309 239 323 242 330 250C322 260 306 260 298 252Z"/>
        <path d="M0 0L68 0C63 17 53 30 34 34C20 36 8 29 0 24Z" opacity=".72"/>
      </g>
      <g fill="none" stroke="#B89A70" stroke-width=".7" opacity=".5">
        <path d="M138 108c13-8 31-5 41 5"/><path d="M154 133c11-5 23-4 31 3"/><path d="M167 72c9-3 20-2 28 3"/>
        <path d="M286 165c9 4 18 5 26 2"/><path d="M42 197c10-2 24 2 31 12"/>
      </g>
      <g fill="#9C7B55" font-size="6.3" letter-spacing="1.1" font-family="Palatino Linotype, Georgia, serif" opacity=".84">
        <text x="15" y="24">MER DU NORD</text>
        <text x="18" y="126" transform="rotate(-71 18 126)">OCÉAN ATLANTIQUE</text>
        <text x="204" y="252">MER MÉDITERRANÉE</text>
        <text x="316" y="23">EUROPE</text>
      </g>
      <g transform="translate(36 55)" fill="none" stroke="#8D6B48" stroke-width=".9" opacity=".72">
        <circle r="13"/><circle r="16" stroke-dasharray="1.6 3.2"/>
        <path d="M0 -22V22M-22 0H22"/><path d="M0 -19L4 -4L0 0L-4 -4Z" fill="#8D6B48" stroke="none"/>
        <text x="0" y="-25" text-anchor="middle" fill="#8D6B48" stroke="none" font-size="6" font-family="Palatino Linotype, Georgia, serif">N</text>
      </g>
      ${route}
      <g fill="#8B6B45" opacity=".54">
        <circle cx="253" cy="218" r="1"/><circle cx="259" cy="222" r=".7"/><circle cx="247" cy="225" r=".8"/>
        <circle cx="286" cy="40" r=".8"/><circle cx="291" cy="45" r=".6"/><circle cx="135" cy="212" r=".7"/>
      </g>
      <text x="326" y="260" text-anchor="end" fill="#947652" font-size="6" letter-spacing=".7" font-family="Microsoft YaHei UI, sans-serif" opacity=".8">风土示意图 · 非实际比例</text>
    </svg>`;
  }

  function renderMap() {
    const entries = sortedEntries();
    const visited = uniqueRegions();
    const regions = uniqueRegions();
    const grapes = uniqueGrapes();
    const focusRegion = mapFocus && visited.includes(mapFocus)
      ? mapFocus
      : (entries[0] ? baseWine(entries[0]).region : visited[0]);
    const focusNode = REGION_BY_NAME[focusRegion] || REGION_NODES[0];
    const focusEntries = entries.filter((e) => baseWine(e).region === focusNode.region);
    const focusLatest = focusEntries[0];
    const stamps = REGION_NODES.filter((n) => visited.includes(n.region));
    const mapDetailText = focusLatest
      ? `${focusEntries.length} 枚宝藏 · 最近一枚是 ${esc(wineView(focusLatest).name)} ${esc(wineView(focusLatest).vintage)}`
      : '这一片风土，还在等你的第一枚邮戳。';
    const regionQuests = [
      {done: store.flags.flavorAdded, title: '为一瓶新酒留下风味线索', desc: '记录时，点选至少一个你尝到的味道', reward: '+20'},
      {done: visited.includes('Sicilia') || visited.includes('Corse'), title: '收下一枚新产区邮戳', desc: '去寻一瓶从未记录过的产区', reward: '+20'},
      {done: store.flags.socialDone, title: '和酒友完成一次碰杯', desc: '点“我也喝过”，或完成一次盲猜', reward: '+20'}
    ];

    $('#screen-map').innerHTML = `
      <div class="app-head"><div><p class="app-kicker">THE TREASURE MAP · 藏宝图</p><h1>你走过的风土</h1></div></div>
      <p class="app-sub">每一枚邮戳，都是你亲自找到的坐标。</p>
      <div class="parchment-map">
        <div class="map-topline"><span>WINE PASSPORT · 风土寻宝图</span><span>已点亮 ${regions.length} 处</span></div>
        <div class="map-canvas">
          ${mapSVG(visited)}
          ${REGION_NODES.map((n) => {
            const on = visited.includes(n.region);
            return `<button type="button" class="map-pin ${n.mp}${on ? ' visited' : ' locked'}${focusNode.region === n.region ? ' active' : ''}" style="left:${n.x}%;top:${n.y}%" data-region="${esc(n.region)}" ${on ? '' : 'disabled'} aria-label="${esc(n.zh)}${on ? '，已点亮' : '，尚未点亮'}">
              <span class="pin-ic">${ic('pin')}</span><span class="mp-label">${esc(n.zh)}</span>
            </button>`;
          }).join('')}
        </div>
        <div class="map-detail">
          <span class="md-dot"></span>
          <div><b>${esc(focusNode.stampZh)} · ${esc(focusNode.countryZh)}</b><span>${mapDetailText}</span></div>
        </div>
      </div>

      <div class="sub-head"><h3>我的邮戳</h3><span>还差 ${Math.max(0, 12 - regions.length)} 个产区，解锁「旧世界」图鉴</span></div>
      <div class="stamp-scroll">
        ${stamps.map((n) => `<div class="region-stamp" style="--sc:${n.sc};--rot:${n.rot}deg"><small>${esc(n.countryZh)}</small><strong>${esc(n.stampZh)}</strong><em>FOUND</em></div>`).join('')}
      </div>

      <div class="dossier-card" style="margin-top:13px">
        <div class="dossier-title"><span style="font-family:var(--serif);font-size:16px;font-weight:700;color:#382027">风土图鉴</span><span>越喝，世界越大</span></div>
        <div class="progress-row">
          <div class="pr-top"><span>产区护照</span><b>${regions.length} / 12</b></div>
          <div class="pr-bar"><i style="width:${clamp(regions.length / 12 * 100, 0, 100)}%"></i></div>
        </div>
        <div class="progress-row">
          <div class="pr-top"><span>葡萄品种</span><b>${grapes.length} / 24</b></div>
          <div class="pr-bar"><i style="width:${clamp(grapes.length / 24 * 100, 0, 100)}%"></i></div>
        </div>
      </div>

      <div class="sub-head"><h3>本周寻宝任务</h3><span>${regionQuests.filter((q) => q.done).length} / ${regionQuests.length} 完成</span></div>
      <div class="quest-list">
        ${regionQuests.map((q) => `<div class="map-quest${q.done ? ' done' : ''}">
          <span class="mq-check">${ic('check')}</span>
          <div><b>${q.title}</b><small>${q.desc}</small></div>
          <span class="mq-reward">${q.done ? '已点亮' : q.reward + ' 寻宝值'}</span>
        </div>`).join('')}
      </div>
    `;
  }

  /* ---------- Friends ---------- */
  function renderFriends() {
    const fa = store.friendActions;
    const quizOptions = ['长相思', '白诗南', '雷司令'];
    const answered = store.quizAnswer !== null && store.quizAnswer !== undefined;
    const picked = store.quizAnswer;
    const correct = picked === 1;
    let quizBody;
    if (!answered) {
      quizBody = `<div class="quiz-options">${quizOptions.map((opt, i) => `<button type="button" class="quiz-option" data-quiz="${i}">${opt}</button>`).join('')}</div>`;
    } else {
      quizBody = `<div class="quiz-reveal">
        <span class="qr-seal">${correct ? '对' : '近'}</span>
        <div><b>${correct ? '猜对了，答案是白诗南（Chenin Blanc）。' : '差一点，答案是白诗南（Chenin Blanc）。'}</b><span>卢瓦尔河谷 Vouvray 的暗号：白花、蜂蜜、杏仁，还有一道明亮的高酸。你们各得一枚合作邮戳。</span></div>
      </div>`;
    }
    const wL = WINES.lumiere;
    $('#screen-friends').innerHTML = `
      <div class="app-head"><div><p class="app-kicker">TASTING TOGETHER · 酒友</p><h1>好酒，要碰杯两次。</h1></div></div>
      <p class="app-sub">一次在桌上，一次在分享里。</p>
      <div class="room-card">
        <div class="room-top"><span class="room-pill">正在发生 · 今晚 19:30</span><span>还剩 2 个位置</span></div>
        <h3>周末 · 山野酒局</h3>
        <p>4 位寻宝搭档，已经往公共宝箱里放了 6 枚宝藏。</p>
        <div class="room-bottom">
          <div class="avatar-stack"><span class="mini-avatar a1">岚</span><span class="mini-avatar a2">满</span><span class="mini-avatar a3">K</span><span class="mini-avatar a4">M</span><span class="more">+ 2 位好友</span></div>
          <button type="button" class="room-btn" data-action="open-room">进入酒局 ${ic('chev')}</button>
        </div>
      </div>

      <div class="sub-head" style="margin-top:0"><h3>酒友动态</h3><span>仅好友可见</span></div>
      <div class="feed-card">
        <div class="feed-head">
          <span class="feed-avatar">岚</span>
          <div class="feed-who"><b>阿岚</b><small>2 小时前 · 分享了一张藏宝卡</small></div>
          <span class="feed-tag">酒友分享</span>
        </div>
        <div class="feed-wine" style="${artStyle(wL)}">
          <div class="feed-art">${bottleHTML(wL)}</div>
          <div class="feed-info"><small>CHÂTEAU LUMIÈRE · 2017</small><strong>Château Lumière</strong><em>Sauternes · 赛美蓉 · 甜白</em></div>
        </div>
        <p class="feed-quote">蜂蜜、杏脯和一点点咸黄油。像把秋天装进了杯子里。</p>
        <div class="feed-tags"><span>蜂蜜</span><span>杏脯</span><span>咸黄油</span></div>
        <div class="feed-meta">${ic('lock')} 已隐藏价格与精确位置 · 2026.11.29</div>
        <div class="feed-actions">
          <button type="button" class="feed-action" data-action="toggle-tried" aria-pressed="${fa.tried}">${ic('check')}${fa.tried ? '已喝过' : '我也喝过'}</button>
          <button type="button" class="feed-action" data-action="toggle-wish" aria-pressed="${fa.wish}">${ic('bookmark')}${fa.wish ? '已在想喝清单' : '加入想喝'}</button>
        </div>
      </div>

      <div class="sub-head"><h3>互动小游戏</h3><span>猜错也有奖 · 只奖励参与</span></div>
      <div class="mystery-card">
        <div class="mc-inner">
          <div class="mc-top"><small>MYSTERY CARD · 盲猜宝藏</small><span>阿岚出题</span></div>
          <h3>“白花、蜂蜜、杏仁，<br>酸度像一道光。”</h3>
          <p>阿岚从卢瓦尔河谷带回来一张蒙住酒标的藏宝卡。猜猜看，它是什么葡萄品种？</p>
          <div class="mystery-hints"><span>白花</span><span>蜂蜜</span><span>杏仁</span><span>高酸</span></div>
          ${quizBody}
        </div>
      </div>
    `;
  }

  /* ---------- Profile ---------- */
  function renderProfile() {
    const entries = store.entries;
    const regions = uniqueRegions();
    const grapes = uniqueGrapes();
    const lv = levelInfo(store.xp);
    const badges = [
      {icon: '寻', title: '开册之人', sub: '收下第一枚宝藏', on: entries.length >= 1},
      {icon: '游', title: '旧世界漫游者', sub: regions.length >= 4 ? '点亮 4 个产区' : `还差 ${Math.max(0, 4 - regions.length)} 个产区`, on: regions.length >= 4},
      {icon: '猎', title: '风味猎手', sub: grapes.length >= 5 ? '收集 5 种葡萄' : `还差 ${Math.max(0, 5 - grapes.length)} 种葡萄`, on: grapes.length >= 5}
    ];
    $('#screen-profile').innerHTML = `
      <div class="app-head"><div><p class="app-kicker">MY TREASURE ARCHIVE · 我的</p><h1>我的藏宝档案</h1></div></div>
      <div class="profile-card">
        <div class="pc-top">
          <span class="pc-avatar">满</span>
          <div class="pc-name"><b>小满</b><span>藏宝册主理人 · 已记录 ${entries.length} 枚宝藏</span></div>
        </div>
        <div class="pc-level">
          <div class="pc-level-top"><span>Lv.${lv.level} · ${lv.title}</span><b>${store.xp} / ${lv.next} 寻宝值</b></div>
          <div class="pc-bar"><i style="width:${lv.pct}%"></i></div>
        </div>
      </div>
      <div class="profile-stats">
        <div class="ps-cell"><strong>${entries.length}</strong><span>宝藏</span></div>
        <div class="ps-cell"><strong>${regions.length}</strong><span>产区</span></div>
        <div class="ps-cell"><strong>${grapes.length}</strong><span>葡萄</span></div>
        <div class="ps-cell"><strong>12</strong><span>酒友</span></div>
      </div>
      <div class="sub-head" style="margin-top:4px"><h3>已获得的徽章</h3><span>${badges.filter((b) => b.on).length} / ${badges.length} 已点亮</span></div>
      <div class="badge-row">
        ${badges.map((b) => `<div class="profile-badge${b.on ? '' : ' locked'}"><span class="pb-icon">${b.icon}</span><b>${b.title}</b><span>${b.sub}</span></div>`).join('')}
      </div>
      <div class="privacy-card">
        <h3 class="privacy-title">${ic('shield')} 分享与隐私</h3>
        <p class="privacy-desc">你的酒窖默认只属于你。分享什么、露出多少，由你决定。</p>
        <label class="pref-row">
          <span><b>分享时隐藏价格</b><small>藏宝卡不会显示入手价</small></span>
          <span class="switch"><input type="checkbox" data-pref="hidePrice" ${store.prefs.hidePrice ? 'checked' : ''}><span></span></span>
        </label>
        <label class="pref-row">
          <span><b>分享时隐藏精确位置</b><small>只露出城市，不露出店名或地址</small></span>
          <span class="switch"><input type="checkbox" data-pref="hideLocation" ${store.prefs.hideLocation ? 'checked' : ''}><span></span></span>
        </label>
      </div>
      <div class="profile-actions">
        <button type="button" class="profile-btn" data-action="export-demo">${ic('download')} 导出藏宝册</button>
        <button type="button" class="profile-btn danger" data-action="reset-demo">${ic('close')} 重置试玩</button>
      </div>
      <p class="profile-footnote">数据仅保存在这台设备 · 概念原型 v0.1</p>
    `;
  }

  /* ---------- Side tasks ---------- */
  function renderTasks() {
    const done = TASKS.filter((t) => store.flags[t.key]).length;
    taskProgress.textContent = `${done} / ${TASKS.length}`;
    taskProgressBar.style.width = `${(done / TASKS.length) * 100}%`;
    sideTasks.innerHTML = TASKS.map((t) => {
      const isDone = !!store.flags[t.key];
      return `<div class="side-task${isDone ? ' done' : ''}">
        <span class="st-check">${ic('check')}</span>
        <div><strong>${t.title}</strong><small>${t.desc}</small></div>
      </div>`;
    }).join('');
    taskComplete.classList.toggle('show', done === TASKS.length);
  }

  function renderAll() {
    renderCellar();
    renderMap();
    renderFriends();
    renderProfile();
    renderTasks();
  }

  /* ---------- Navigation & status ---------- */
  function setScreen(name, scrollToTop = true) {
    if (!['cellar', 'map', 'friends', 'profile'].includes(name)) return;
    hideToast();
    currentScreen = name;
    appScreens.forEach((section) => section.classList.toggle('active', section.dataset.screen === name));
    $$('.nav-item', bottomNav).forEach((btn) => btn.classList.toggle('active', btn.dataset.screen === name));
    if (name === 'map' && !store.flags.visitedMap) {
      store.flags.visitedMap = true;
      persist();
      renderTasks();
    }
    if (name === 'map') renderMap();
    if (name === 'friends') renderFriends();
    if (name === 'profile') renderProfile();
    if (name === 'cellar') renderCellar();
    if (scrollToTop) {
      const section = $(`.app-screen[data-screen="${name}"]`, PHONE);
      if (section) section.scrollTop = 0;
    }
  }

  function updateStatusTone() {
    const scanOpen = scanOverlay.classList.contains('open');
    const noteOpen = scanOpen && scan && scan.phase === 'note';
    const light = celebrateOverlay.classList.contains('open') || shareOverlay.classList.contains('open') || (scanOpen && !noteOpen);
    phoneStatus.classList.toggle('light', !!light);
  }

  function showToast(message) {
    clearTimeout(toastTimer);
    appToast.textContent = message;
    appToast.classList.add('show');
    toastTimer = setTimeout(() => appToast.classList.remove('show'), 2500);
  }
  function hideToast() {
    clearTimeout(toastTimer);
    appToast.classList.remove('show');
  }

  /* ---------- Detail overlay ---------- */
  function tasteCardHTML(entry, base) {
    const rows = (TASTE_KEYS[base.type] || TASTE_KEYS.red).filter((r) => entry.taste && entry.taste[r.key] !== undefined);
    if (!rows.length) return '';
    return `<div class="taste-card" aria-label="口感印象">${rows.map((r) => {
      const val = Number(entry.taste[r.key]);
      return `<div class="taste-row"><span>${r.key}</span><div class="tr-dots" aria-hidden="true">${[1, 2, 3].map((n) => `<i class="${n <= val ? 'on' : ''}"></i>`).join('')}</div></div>`;
    }).join('')}</div>`;
  }

  function choiceOptions(list, selected) {
    const value = selected || '';
    const opts = value && !list.includes(value) ? [value, ...list] : list;
    return `<option value="">请选择</option>${opts.map((v) => `<option value="${esc(v)}"${v === value ? ' selected' : ''}>${esc(v)}</option>`).join('')}`;
  }

  function contextFormHTML(prefix, values) {
    const v = values || {};
    return `<div class="context-form" id="${prefix}ContextForm">
      <div class="when-row">
        <label class="field-box"><small>喝到这瓶酒的时间</small><input class="field-input" type="date" id="${prefix}Date" value="${esc(toDateInput(v.date))}"></label>
        <label class="field-box"><small>时刻</small><input class="field-input" type="time" id="${prefix}Time" value="${esc(v.time || '')}"></label>
      </div>
      <div class="select-row">
        <label class="field-box"><small>什么场合</small><select class="field-select" id="${prefix}Occasion">${choiceOptions(OCCASION_OPTIONS, v.occasion)}</select></label>
        <label class="field-box"><small>醒酒方式</small><select class="field-select" id="${prefix}Decant">${choiceOptions(DECANT_OPTIONS, v.decanting)}</select></label>
      </div>
      <label class="field-box field-box-full"><small>配餐内容</small><input class="field-input" type="text" id="${prefix}Pairing" maxlength="80" autocomplete="off" placeholder="例：炭烤羊排、迷迭香土豆" value="${esc(v.pairing || '')}"></label>
    </div>`;
  }

  function contextCardHTML(entry) {
    const when = entry.date ? `${entry.date}${entry.time ? ' ' + entry.time : ''}` : '';
    const item = (label, value, extraClass = '') => `<div class="context-item ${extraClass}"><small>${label}</small><strong class="${value ? '' : 'ctx-missing'}">${esc(value || '待补全')}</strong></div>`;
    return `<div class="context-card">
      <div class="context-head"><h3>这一瓶的现场</h3><button type="button" class="context-edit" data-action="open-edit">${ic('edit')} 修改</button></div>
      <div class="context-grid">
        ${item('喝到这瓶酒的时间', when)}
        ${item('当时场合', entry.occasion)}
        ${item('配餐内容', entry.pairing, 'pairing')}
        ${item('醒酒方式', entry.decanting)}
      </div>
    </div>`;
  }

  function openDetail(id) {
    const entry = store.entries.find((e) => e.id === id);
    if (!entry) return;
    hideToast();
    currentEntryId = id;
    const w = wineView(entry);
    const base = baseWine(entry);
    const node = REGION_BY_NAME[base.region];
    const stampColor = node ? '#F6D8AE' : '#F6D8AE';
    const tagHTML = entry.tags && entry.tags.length
      ? `<div class="detail-tags">${entry.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>`
      : '';
    const quoteHTML = entry.note
      ? `“${esc(entry.note)}”`
      : '这一瓶的故事，还留着空白。下次打开时，再补一句吧。';
    detailOverlay.innerHTML = `
      <div class="detail-page">
        <div class="overlay-head">
          <button type="button" class="round-icon" data-action="close-detail" aria-label="返回酒窖">${ic('back')}</button>
          <div class="oh-title"><small>PRIVATE TREASURE</small><span>No. ${padNo(entry.no)} · 藏宝详情</span></div>
          <button type="button" class="round-icon" data-action="open-share" aria-label="生成藏宝卡">${ic('share')}</button>
        </div>
        <div class="detail-art" style="${artStyle(base)}">
          <span class="da-chip">${ic('check')} 已收入私人酒窖</span>
          <span class="da-ring"></span>
          <div class="bottle-box-lg">${bottleForEntry(entry)}</div>
          <span class="da-stamp" style="--rot:-8deg;--sc:${stampColor}"><small>${esc(base.country)}</small><strong>${esc(node ? node.stamp : base.regionStamp)}</strong><em>FOUND · ${esc(String(entry.date).slice(0, 4))}</em></span>
        </div>
        <div class="detail-title">
          <p class="dt-maker">${esc(w.maker)}</p>
          <h2>${esc(w.name)}</h2>
          <p class="dt-sub">${esc(w.vintage)} · ${esc(w.grapeZh)} · ${esc(w.regionZh)}</p>
          <div class="dt-rating">${starsText(entry.rating)}</div>
        </div>
        <div class="detail-meta">
          <span>${ic('clock')} ${esc(entry.date)}${entry.time ? ' ' + esc(entry.time) : ''}</span>
          <span>${ic('pin')} ${esc(entry.place || '私人酒窖')}</span>
        </div>
        <p class="detail-quote${entry.note ? '' : ' empty'}">${quoteHTML}</p>
        ${contextCardHTML(entry)}
        ${tagHTML}
        ${tasteCardHTML(entry, base)}
        <div class="identity-card">
          <div class="ic-title"><h3>酒款身份卡</h3><span>${ic('edit')} 识别候选 · 已经你确认</span></div>
          <div class="ic-grid">
            <div class="ic-item"><small>产区</small><strong>${esc(w.regionZh)}，${esc(w.countryZh)}</strong></div>
            <div class="ic-item"><small>葡萄</small><strong>${esc(w.grapeZh)}</strong></div>
            <div class="ic-item"><small>年份</small><strong>${esc(w.vintage)}</strong></div>
            <div class="ic-item"><small>酒精度 / 容量</small><strong>${esc(w.abv)} · ${esc(w.volume)}</strong></div>
            <div class="ic-item"><small>等级</small><strong>${esc(w.aoc)}</strong></div>
            <div class="ic-item"><small>入手价 <span style="font-weight:400;color:#A39082">仅自己可见</span></small><strong>${entry.price !== null && entry.price !== undefined ? '¥ ' + esc(entry.price) : '未记录'}</strong></div>
          </div>
          <p class="ic-note">客观酒款身份与私人品鉴分层保存。同一款酒再次相遇，会生成新的品鉴故事，不会覆盖这一条。</p>
        </div>
        <button type="button" class="detail-share-btn" data-action="open-share">${ic('share')} 生成藏宝卡</button>
        <p class="detail-footnote">${ic('lock')} 分享前可隐藏价格与精确位置，由你决定</p>
      </div>`;
    detailOverlay.classList.add('open');
    detailOverlay.setAttribute('aria-hidden', 'false');
    detailOverlay.scrollTop = 0;
    updateStatusTone();
  }

  function closeDetail() {
    detailOverlay.classList.remove('open');
    detailOverlay.setAttribute('aria-hidden', 'true');
    detailOverlay.innerHTML = '';
    currentEntryId = null;
    updateStatusTone();
  }

  /* ---------- Share card ---------- */
  function sharePlace(entry) {
    if (!entry.place) return '私人酒窖';
    const parts = String(entry.place).split(' · ');
    return store.prefs.hideLocation ? parts[0] : entry.place;
  }

  function renderShareOverlay() {
    const entry = store.entries.find((e) => e.id === currentShareEntryId);
    if (!entry) return;
    const w = wineView(entry);
    const base = baseWine(entry);
    const place = sharePlace(entry);
    const quote = entry.note ? `“${esc(entry.note)}”` : '这一瓶，值得记一笔。';
    const tags = entry.tags && entry.tags.length ? entry.tags.slice(0, 5) : [w.grapeZh, w.regionZh];
    const priceLine = !store.prefs.hidePrice && entry.price !== null && entry.price !== undefined
      ? `<b>入手价 ¥ ${esc(entry.price)}</b>` : '';
    const sentLabel = shareSent ? `${ic('check')} 已模拟发送` : `${ic('send')} 发送给朋友（演示）`;
    shareOverlay.innerHTML = `
      <div class="share-page">
        <div class="share-head">
          <button type="button" class="round-icon" data-action="close-share" aria-label="返回宝藏详情">${ic('back')}</button>
          <div class="share-head-title"><small>SHARE YOUR TREASURE</small><b>藏宝卡</b></div>
          <button type="button" class="round-icon" data-action="close-share" aria-label="关闭藏宝卡">${ic('close')}</button>
        </div>
        <div class="share-poster" aria-label="藏宝卡预览">
          <div class="sp-top"><span>MY CELLAR · 私人酒窖</span><span>TREASURE No. ${padNo(entry.no)}</span></div>
          <div class="sp-hero" style="${artStyle(base)}">${bottleForEntry(entry)}</div>
          <div class="sp-title">
            <small>${esc(w.maker)}</small>
            <h3>${esc(w.name)}</h3>
            <p>${esc(w.vintage)} · ${esc(w.grapeZh)} · ${esc(w.regionZh)}</p>
          </div>
          <div class="sp-divider"><i></i><b>TASTING MEMORY</b><i></i></div>
          <p class="sp-quote">${quote}</p>
          <div class="sp-tags">${tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>
          <div class="sp-bottom">
            <div><small>ENCOUNTERED · 相遇</small><b>${esc(entry.date)} · ${esc(place)}</b>${priceLine}</div>
            <div class="sp-seal"><small>MY CELLAR</small><span>珍藏</span><span>${esc(w.vintage)}</span></div>
          </div>
        </div>
        <div class="share-privacy">
          <label class="share-toggle">
            <div><b>隐藏价格</b><small>入手价仅自己可见</small></div>
            <span class="switch"><input type="checkbox" data-pref="hidePrice" ${store.prefs.hidePrice ? 'checked' : ''}><span></span></span>
          </label>
          <label class="share-toggle">
            <div><b>隐藏精确位置</b><small>只露出城市</small></div>
            <span class="switch"><input type="checkbox" data-pref="hideLocation" ${store.prefs.hideLocation ? 'checked' : ''}><span></span></span>
          </label>
        </div>
        <button type="button" class="share-send" data-action="send-share">${sentLabel}</button>
        <p class="share-note">原型演示 · 真实版本会把这张卡生成为图片，再调起系统分享。</p>
      </div>`;
  }

  function openShare(entryId) {
    const id = entryId || currentEntryId;
    const entry = store.entries.find((e) => e.id === id);
    if (!entry) return;
    hideToast();
    currentShareEntryId = id;
    shareSent = false;
    if (!store.flags.madeShare) {
      store.flags.madeShare = true;
      persist();
      renderTasks();
    }
    renderShareOverlay();
    shareOverlay.classList.add('open');
    shareOverlay.setAttribute('aria-hidden', 'false');
    shareOverlay.scrollTop = 0;
    updateStatusTone();
  }

  function closeShare() {
    shareOverlay.classList.remove('open');
    shareOverlay.setAttribute('aria-hidden', 'true');
    shareOverlay.innerHTML = '';
    currentShareEntryId = null;
    updateStatusTone();
  }

  function simulateSend() {
    if (!currentShareEntryId) return;
    shareSent = true;
    const btn = $('.share-send', shareOverlay);
    if (btn) {
      btn.innerHTML = `${ic('check')} 已模拟发送`;
      btn.style.background = 'linear-gradient(135deg,#E9D4AC,#C8A36A)';
    }
    showToast('藏宝卡已模拟发送 · 真实版本会调起系统分享');
  }

  /* ---------- Edit the moment overlay ---------- */
  function openEdit(entryId) {
    const id = entryId || currentEntryId;
    const entry = store.entries.find((e) => e.id === id);
    if (!entry) return;
    hideToast();
    editEntryId = id;
    editDraft = {
      date: toDateInput(entry.date),
      time: entry.time || '',
      occasion: entry.occasion || '',
      pairing: entry.pairing || '',
      decanting: entry.decanting || ''
    };
    const w = wineView(entry);
    const base = baseWine(entry);
    editOverlay.innerHTML = `
      <div class="edit-page">
        <div class="overlay-head">
          <button type="button" class="round-icon" data-action="close-edit" aria-label="返回宝藏详情">${ic('back')}</button>
          <div class="oh-title"><small>EDIT THE MOMENT</small><span>补充这一瓶的现场</span></div>
          <span class="scan-top-spacer"></span>
        </div>
        <div class="note-wine">
          <div class="note-thumb" style="${artStyle(base)}">${bottleHTML(Object.assign({}, base, w))}</div>
          <div><h3>${esc(w.name)} ${esc(w.vintage)}</h3><p>${esc(w.regionZh)} · ${esc(w.grapeZh)} · ${esc(entry.date)}</p><span class="note-confirm">${ic('edit')} 私人记录 · 可随时修改</span></div>
        </div>
        <div class="form-block edit-form-block">
          <div class="form-label"><span>这一瓶的现场</span><small>以后想补，随时回来</small></div>
          ${contextFormHTML('edit', editDraft)}
        </div>
        <button type="button" class="btn-wine-wide" data-action="save-edit">${ic('check')} 保存修改</button>
        <p class="note-later">这些内容只属于你的私人酒窖；藏宝卡仍只展示你选择公开的部分。</p>
      </div>`;
    editOverlay.classList.add('open');
    editOverlay.setAttribute('aria-hidden', 'false');
    editOverlay.scrollTop = 0;
    updateStatusTone();
  }

  function closeEdit() {
    editOverlay.classList.remove('open');
    editOverlay.setAttribute('aria-hidden', 'true');
    editOverlay.innerHTML = '';
    editEntryId = null;
    editDraft = null;
    updateStatusTone();
  }

  function saveEdit() {
    if (!editEntryId || !editDraft) return;
    const entry = store.entries.find((e) => e.id === editEntryId);
    if (!entry) return;
    entry.date = normalizeTastedDate(editDraft.date);
    entry.time = editDraft.time || '';
    entry.occasion = (editDraft.occasion || '').trim();
    entry.pairing = (editDraft.pairing || '').trim();
    entry.decanting = editDraft.decanting || '';
    const id = entry.id;
    persist();
    renderAll();
    closeEdit();
    openDetail(id);
    showToast('这一瓶的现场已更新。');
  }

  function syncContextInput(target) {
    if (!target || !target.id) return;
    const match = /^(note|edit)(Date|Time|Occasion|Pairing|Decant)$/.exec(target.id);
    if (!match) return;
    const keyMap = {Date: 'date', Time: 'time', Occasion: 'occasion', Pairing: 'pairing', Decant: 'decanting'};
    const bucket = match[1] === 'note'
      ? (scan && scan.pending ? scan.pending : null)
      : (editEntryId && editDraft ? editDraft : null);
    if (bucket) bucket[keyMap[match[2]]] = target.value;
  }

  /* ---------- Tasting room overlay ---------- */
  function openRoom() {
    hideToast();
    const roomBottles = [
      {wine: WINES.lumiere, who: '岚', initial: '岚', note: '蜂蜜、杏脯和咸黄油。', style: artStyle(WINES.lumiere)},
      {wine: WINES.clos, who: '小满', initial: '满', note: '覆盆子、湿森林与丁香。', style: artStyle(WINES.clos)},
      {wine: WINES.sol, who: 'Kai', initial: 'K', note: '像晚风吹过暖热的石板。', style: artStyle(WINES.sol)}
    ];
    roomOverlay.innerHTML = `
      <div class="room-page">
        <div class="overlay-head">
          <button type="button" class="round-icon" data-action="close-room" aria-label="返回酒友页">${ic('back')}</button>
          <div class="oh-title"><small>SHARED TREASURE CHEST</small><span>共饮酒局 · 公共宝箱</span></div>
          <span class="scan-top-spacer"></span>
        </div>
        <div class="room-hero">
          <span class="rh-pill"><i></i>正在进行 · 今晚 19:30</span>
          <h2>周末 · 山野酒局</h2>
          <p>4 位寻宝搭档，各自带来一瓶酒和一段故事。没有标准答案，只有同一瓶酒的好几个切面。</p>
          <div class="avatar-stack"><span class="mini-avatar a1">岚</span><span class="mini-avatar a2">满</span><span class="mini-avatar a3">K</span><span class="mini-avatar a4">M</span><span class="more">还有 2 位</span></div>
          <div class="rh-live"><i></i>3 人正在补充品鉴笔记 · 6 枚宝藏已入箱</div>
        </div>
        <div class="sub-head" style="margin-top:0"><h3>公共宝箱里的酒</h3><span>3 / 6 已展示</span></div>
        <div class="room-bottles">
          ${roomBottles.map((b) => `<div class="room-bottle">
            <div class="rb-art" style="${b.style}">${bottleHTML(b.wine)}</div>
            <div class="rb-info"><b>${esc(b.wine.name)} ${esc(b.wine.vintage)}</b><small>${esc(b.wine.regionZh)} · ${esc(b.wine.grapeZh)}</small><p>“${esc(b.note)}”</p></div>
            <span class="rb-who"><i>${b.initial}</i>${b.who}</span>
          </div>`).join('')}
        </div>
        <p class="room-compose">同一款酒，每个人都可以留下自己的版本。你的那一口，不需要和别人一样。</p>
        <button type="button" class="detail-share-btn" data-action="bring-wine">${ic('plus')} 我也带一瓶</button>
        <p class="detail-footnote">${ic('lock')} 酒局内容仅对房间成员可见</p>
      </div>`;
    roomOverlay.classList.add('open');
    roomOverlay.setAttribute('aria-hidden', 'false');
    roomOverlay.scrollTop = 0;
    updateStatusTone();
  }
  function closeRoom() {
    roomOverlay.classList.remove('open');
    roomOverlay.setAttribute('aria-hidden', 'true');
    roomOverlay.innerHTML = '';
    updateStatusTone();
  }

  /* ---------- Scanner ---------- */
  function clearScanTimers() {
    scanTimers.forEach((t) => clearTimeout(t));
    scanTimers = [];
  }
  function makeCandidate(w) {
    return {name: w.name, maker: w.maker, vintage: w.vintage, regionZh: w.regionZh, grapeZh: w.grapeZh, abv: w.abv};
  }
  function candidateView() {
    const base = WINES[scan.wineId];
    return Object.assign({}, base, scan.candidate || makeCandidate(base));
  }
  function baseScanWine() {
    return WINES[scan.wineId];
  }
  function scannerSceneHTML(w, scanning) {
    return `<div class="scan-scene">
      <div class="scan-top">
        <button type="button" class="round-icon" data-action="close-scan" aria-label="关闭相机">${ic('close')}</button>
        <div class="scan-top-title"><small>LABEL HUNT · 拍照寻宝</small><b>${scan.phase === 'result' ? '酒标已读取' : '拍下酒标'}</b></div>
        <span class="round-icon" aria-hidden="true" style="pointer-events:none">${ic('flash')}</span>
      </div>
      <div class="viewfinder${scanning ? ' is-scanning' : ''}" aria-label="相机取景框">
        <span class="vf-corner tl"></span><span class="vf-corner tr"></span><span class="vf-corner bl"></span><span class="vf-corner br"></span>
        <span class="vf-hint">${scanning ? '正在辨认这瓶酒的指纹…' : '把酒标放进框里'}</span>
        <div class="camera-bottle">${bottleHTML(w)}</div>
        <span class="scan-line"></span>
      </div>
      <div class="scan-status${scanning ? ' scanning' : ''}" id="scanStatus">${scanning ? '正在读取酒标…' : '轻触快门，AI 会给出匹配候选'}</div>
      <div class="sample-tray${scanning ? ' disabled' : ''}">
        <span class="sample-label">原型演示 · 选一瓶样品试试</span>
        <div class="sample-pills">
          ${SCAN_OPTIONS.map((o) => `<button type="button" class="sample-pill${scan.wineId === o.id ? ' active' : ''}" data-scan-wine="${o.id}">${esc(o.short)}</button>`).join('')}
        </div>
      </div>
      <div class="shutter-row">
        <button type="button" class="shutter" id="scanShutter" data-scan-shutter ${scanning ? 'disabled' : ''} aria-label="拍下这瓶酒">${'<span></span>'}</button>
      </div>
      <p class="scan-disclaimer">演示模式 · 使用虚构酒标，不会调用真实相机或上传照片</p>
    </div>`;
  }
  function renderScanOverlay() {
    if (!scan) return;
    const w = candidateView();
    const base = baseScanWine();
    if (scan.phase === 'viewfinder' || scan.phase === 'scanning') {
      scanOverlay.innerHTML = scannerSceneHTML(w, scan.phase === 'scanning');
      return;
    }
    if (scan.phase === 'result') {
      scanOverlay.innerHTML = `${scannerSceneHTML(w, false)}
        <div class="result-sheet" role="dialog" aria-label="识别候选">
          <div class="sheet-grip"></div>
          <div class="result-head"><p>找到一瓶高度匹配的宝藏</p><span class="confidence-pill"><i></i>匹配度 ${base.confidence || 90}%</span></div>
          <div class="result-wine">
            <div class="result-thumb" style="${artStyle(base)}">${bottleHTML(Object.assign({}, base, w))}</div>
            <div><h3>${esc(w.name)} <span style="font-family:var(--display);font-size:16px;color:#8A6B52;font-weight:400">${esc(w.vintage)}</span></h3><p><b>${esc(w.maker)}</b><br>${esc(w.regionZh)} · ${esc(w.aoc)}</p></div>
          </div>
          <p class="edit-hint">${ic('edit')} 点按任意字段即可修正，AI 只给候选，由你确认。</p>
          <div class="result-fields">
            <div class="rf-item"><small>酒款名称</small><span class="rf-value" contenteditable="true" spellcheck="false" data-field="name">${esc(w.name)}</span></div>
            <div class="rf-item"><small>酒庄</small><span class="rf-value" contenteditable="true" spellcheck="false" data-field="maker">${esc(w.maker)}</span></div>
            <div class="rf-item"><small>产区</small><span class="rf-value" contenteditable="true" spellcheck="false" data-field="regionZh">${esc(w.regionZh)}</span></div>
            <div class="rf-item"><small>葡萄品种</small><span class="rf-value" contenteditable="true" spellcheck="false" data-field="grapeZh">${esc(w.grapeZh)}</span></div>
            <div class="rf-item"><small>年份</small><span class="rf-value" contenteditable="true" spellcheck="false" data-field="vintage">${esc(w.vintage)}</span></div>
            <div class="rf-item"><small>酒精度</small><span class="rf-value" contenteditable="true" spellcheck="false" data-field="abv">${esc(w.abv)}</span></div>
          </div>
          <div class="result-actions">
            <button type="button" class="btn-wine-wide" data-action="result-continue">${ic('sparkle')} 确认身份，继续记录</button>
            <button type="button" class="result-retry" data-action="result-retry">重拍一张</button>
          </div>
        </div>`;
      return;
    }
    if (scan.phase === 'note') {
      const p = scan.pending;
      const keys = TASTE_KEYS[base.type] || TASTE_KEYS.red;
      scanOverlay.innerHTML = `
        <div class="note-sheet">
          <div class="note-top">
            <button type="button" class="round-icon" data-action="note-back" aria-label="返回识别结果">${ic('back')}</button>
            <div class="nt-center"><small>THE TASTING NOTE · 只需 10 秒</small><b>为这瓶酒，留一笔</b></div>
            <span class="nt-step">2 / 2</span>
          </div>
          <div class="note-wine">
            <div class="note-thumb" style="${artStyle(base)}">${bottleHTML(Object.assign({}, base, w))}</div>
            <div><h3>${esc(w.name)} ${esc(w.vintage)}</h3><p>${esc(w.regionZh)} · ${esc(w.grapeZh)} · ${esc(w.typeZh)}</p><span class="note-confirm">${ic('check')} 身份已确认 · 匹配度 ${base.confidence || 90}%</span></div>
          </div>
          <div class="form-block">
            <div class="form-label"><span>风味线索</span><small>点选你确实尝到的，可多选</small></div>
            <div class="tag-cloud">
              ${base.scanTags.map((tag) => `<button type="button" class="note-tag${p.tags.includes(tag) ? ' selected' : ''}" data-pick-tag="${esc(tag)}" aria-pressed="${p.tags.includes(tag)}">${esc(tag)}</button>`).join('')}
            </div>
          </div>
          <div class="form-block">
            <div class="form-label"><span>口感印象</span><small>凭直觉，轻点三档</small></div>
            <div class="taste-rows">
              ${keys.map((k) => `<div class="taste-edit-row"><span>${k.key}</span><div class="te-btns">${k.opts.map((opt, i) => `<button type="button" class="te-btn${p.taste[k.key] === i + 1 ? ' on' : ''}" data-taste-key="${k.key}" data-taste-val="${i + 1}">${opt}</button>`).join('')}</div></div>`).join('')}
            </div>
          </div>
          <div class="form-block">
            <div class="rating-box">
              <div class="form-label"><span>这瓶值得几颗星？</span><small>可选</small></div>
              <div class="rating-input" role="group" aria-label="评分">
                ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="star-btn${n <= p.rating ? ' on' : ''}" data-star="${n}" aria-label="${n} 星">${ic('star', 'fill')}</button>`).join('')}
              </div>
              <span class="rating-text" id="ratingText">${RATING_WORDS[p.rating] || RATING_WORDS[0]}</span>
            </div>
          </div>
          <div class="form-block">
            <div class="form-label"><span>留一句给未来的自己</span><small>可选 · 以后还能补</small></div>
            <div class="note-textarea-wrap">
              <textarea class="note-textarea" id="noteText" maxlength="120" placeholder="例：像在雨后的森林里散步…">${esc(p.note)}</textarea>
              <span class="note-count" id="noteCount">${p.note.length}/120</span>
            </div>
          </div>
          <div class="form-block">
            <div class="form-label"><span>这一瓶的现场</span><small>可选 · 让回忆更完整</small></div>
            ${contextFormHTML('note', p)}
          </div>
          <div class="note-actions">
            <button type="button" class="btn-wine-wide" data-action="save-entry">${ic('sparkle')} 存下这枚宝藏</button>
            <p class="note-later">先存下，以后想补了随时回来。酒标原图只保存在你的私人酒窖。</p>
          </div>
        </div>`;
    }
  }
  function openScanner() {
    closeAllOverlays();
    hideToast();
    clearScanTimers();
    scan = {wineId: 'terra', phase: 'viewfinder', candidate: null, pending: null};
    renderScanOverlay();
    scanOverlay.classList.add('open');
    scanOverlay.setAttribute('aria-hidden', 'false');
    updateStatusTone();
  }
  function closeScan() {
    clearScanTimers();
    scanOverlay.classList.remove('open');
    scanOverlay.setAttribute('aria-hidden', 'true');
    scanOverlay.innerHTML = '';
    scan = null;
    updateStatusTone();
  }
  function startScan() {
    if (!scan || scan.phase !== 'viewfinder') return;
    scan.phase = 'scanning';
    renderScanOverlay();
    scanTimers.push(setTimeout(() => {
      const status = $('#scanStatus', scanOverlay);
      if (status) status.textContent = '正在匹配酒款身份…';
    }, 680));
    scanTimers.push(setTimeout(() => {
      if (!scan || scan.phase !== 'scanning') return;
      scan.candidate = makeCandidate(baseScanWine());
      scan.phase = 'result';
      renderScanOverlay();
      updateStatusTone();
    }, 1550));
  }
  function resultContinue() {
    if (!scan || scan.phase !== 'result') return;
    const base = baseScanWine();
    if (!scan.candidate) scan.candidate = makeCandidate(base);
    ['name', 'maker', 'vintage', 'regionZh', 'grapeZh', 'abv'].forEach((key) => {
      const value = String(scan.candidate[key] || '').replace(/\s+/g, ' ').trim();
      scan.candidate[key] = value || base[key];
    });
    if (!scan.pending) {
      scan.pending = {
        tags: [],
        rating: 0,
        note: '',
        taste: Object.fromEntries((TASTE_KEYS[base.type] || TASTE_KEYS.red).map((k) => [k.key, 2])),
        date: todayInputDate(),
        time: nowTimeValue(),
        occasion: '',
        pairing: '',
        decanting: ''
      };
    }
    scan.phase = 'note';
    renderScanOverlay();
    updateStatusTone();
  }
  function resultRetry() {
    if (!scan) return;
    clearScanTimers();
    scan.phase = 'viewfinder';
    scan.candidate = null;
    scan.pending = null;
    renderScanOverlay();
    updateStatusTone();
  }
  function noteBack() {
    if (!scan || scan.phase !== 'note') return;
    scan.phase = 'result';
    renderScanOverlay();
    updateStatusTone();
  }
  function buildOverrides(base, cand) {
    const o = {};
    ['name', 'maker', 'vintage', 'regionZh', 'grapeZh', 'abv'].forEach((k) => {
      if (cand && typeof cand[k] === 'string' && cand[k].trim() && cand[k].trim() !== base[k]) o[k] = cand[k].trim();
    });
    return Object.keys(o).length ? o : null;
  }
  function saveEntry() {
    if (!scan || scan.phase !== 'note') return;
    const base = baseScanWine();
    const pending = scan.pending;
    const cand = Object.assign({}, scan.candidate || makeCandidate(base));
    const beforeRegions = new Set(uniqueRegions());
    const beforeGrapes = new Set(uniqueGrapes());
    const prevLevel = levelInfo(store.xp).level;
    const newNo = Math.max(0, ...store.entries.map((e) => Number(e.no) || 0)) + 1;
    const entry = {
      id: `e-${Date.now()}`,
      no: newNo,
      wineId: scan.wineId,
      overrides: buildOverrides(base, cand),
      date: normalizeTastedDate(pending.date),
      time: pending.time || '',
      place: '上海 · 今晚的餐桌',
      rating: pending.rating || null,
      price: base.price,
      note: (pending.note || '').trim(),
      tags: [...pending.tags],
      taste: {...pending.taste},
      occasion: (pending.occasion || '').trim(),
      pairing: (pending.pairing || '').trim(),
      decanting: pending.decanting || ''
    };
    const newRegion = !beforeRegions.has(base.region);
    const newGrape = !beforeGrapes.has(base.grape);
    store.entries.push(entry);
    store.xp += 40;
    store.flags.savedBottle = true;
    if (entry.tags.length) store.flags.flavorAdded = true;
    persist();
    clearScanTimers();
    scanOverlay.classList.remove('open');
    scanOverlay.setAttribute('aria-hidden', 'true');
    scanOverlay.innerHTML = '';
    scan = null;
    renderAll();
    showCelebration({entry, base, newRegion, newGrape, prevLevel});
  }
  function showCelebration({entry, base, newRegion, newGrape, prevLevel}) {
    const view = wineView(entry);
    const lv = levelInfo(store.xp);
    const palette = ['#F1CF95', '#D6A55F', '#FFF1D6', '#B05A6D', '#E8BF7B', '#B4C7A9'];
    const confetti = Array.from({length: 22}, (_, i) => {
      const x = Math.round(Math.random() * 100);
      const delay = (Math.random() * 0.4).toFixed(2);
      const dur = (1.9 + Math.random() * 1.15).toFixed(2);
      const rot = Math.round(Math.random() * 180);
      const w = 4 + Math.floor(Math.random() * 4);
      const h = 7 + Math.floor(Math.random() * 6);
      return `<i style="--x:${x}%;--delay:${delay}s;--dur:${dur}s;--rot:${rot}deg;--w:${w}px;--h:${h}px;--c:${palette[i % palette.length]}"></i>`;
    }).join('');
    const rewards = [];
    if (newRegion) rewards.push(`<span class="ce-reward">+1 产区邮戳 <b>${esc(base.regionZh)}</b></span>`);
    if (newGrape) rewards.push(`<span class="ce-reward">+1 葡萄图鉴 <b>${esc(base.grapeZh)}</b></span>`);
    if (!newRegion && !newGrape) rewards.push(`<span class="ce-reward"><b>同款再遇</b> · 新的品鉴故事</span>`);
    rewards.push(`<span class="ce-reward"><b>+40</b> 寻宝值</span>`);
    if (lv.level > prevLevel) rewards.push(`<span class="ce-reward">升级 <b>Lv.${lv.level} ${esc(lv.title)}</b></span>`);
    celebrateOverlay.innerHTML = `
      <div class="celebrate-inner">
        <div class="confetti" aria-hidden="true">${confetti}</div>
        <div class="celebrate-seal" aria-hidden="true"><span>NEW</span><span class="cs-big">宝藏</span><span>TREASURE</span></div>
        <p class="ce-kicker">JACKPOT · 新宝藏入库</p>
        <h2>又找到一瓶！</h2>
        <div class="ce-card">
          <span class="ce-art" style="${artStyle(base)}">${bottleHTML(Object.assign({}, base, view))}</span>
          <div><small>No. ${padNo(entry.no)} · 已收进私人酒窖</small><strong>${esc(view.name)} ${esc(view.vintage)}</strong><em>${esc(view.regionZh)} · ${esc(view.grapeZh)}</em></div>
        </div>
        <div class="ce-rewards">${rewards.join('')}</div>
        <button type="button" class="ce-home" data-action="celebrate-home">翻开我的藏宝册</button>
        <button type="button" class="ce-again" data-action="celebrate-again">再寻一瓶</button>
      </div>`;
    celebrateOverlay.classList.add('open');
    celebrateOverlay.setAttribute('aria-hidden', 'false');
    updateStatusTone();
  }
  function closeCelebration() {
    celebrateOverlay.classList.remove('open');
    celebrateOverlay.setAttribute('aria-hidden', 'true');
    celebrateOverlay.innerHTML = '';
    updateStatusTone();
  }

  function closeAllOverlays() {
    clearScanTimers();
    detailOverlay.classList.remove('open'); detailOverlay.setAttribute('aria-hidden', 'true'); detailOverlay.innerHTML = '';
    shareOverlay.classList.remove('open'); shareOverlay.setAttribute('aria-hidden', 'true'); shareOverlay.innerHTML = '';
    editOverlay.classList.remove('open'); editOverlay.setAttribute('aria-hidden', 'true'); editOverlay.innerHTML = '';
    roomOverlay.classList.remove('open'); roomOverlay.setAttribute('aria-hidden', 'true'); roomOverlay.innerHTML = '';
    celebrateOverlay.classList.remove('open'); celebrateOverlay.setAttribute('aria-hidden', 'true'); celebrateOverlay.innerHTML = '';
    scanOverlay.classList.remove('open'); scanOverlay.setAttribute('aria-hidden', 'true'); scanOverlay.innerHTML = '';
    currentEntryId = null;
    currentShareEntryId = null;
    editEntryId = null;
    editDraft = null;
    scan = null;
    shareSent = false;
    updateStatusTone();
  }

  /* ---------- Social actions ---------- */
  function toggleFriend(kind) {
    const next = !store.friendActions[kind];
    store.friendActions[kind] = next;
    if (next) store.flags.socialDone = true;
    persist();
    renderFriends();
    renderTasks();
    if (next) {
      showToast(kind === 'tried' ? '已点亮「我也喝过」，阿岚会看到你的碰杯。' : '已加入「想喝清单」。');
    } else {
      showToast('已取消标记。');
    }
  }
  function answerQuiz(index) {
    if (store.quizAnswer !== null && store.quizAnswer !== undefined) return;
    store.quizAnswer = index;
    store.flags.socialDone = true;
    persist();
    renderFriends();
    renderTasks();
    showToast(index === 1 ? '猜对了，合作邮戳 +1！' : '答案揭晓：白诗南。合作邮戳 +1！');
  }

  /* ---------- Reset ---------- */
  function resetDemo() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (err) {}
    store = freshState();
    persist();
    mapFocus = null;
    activeFilter = 'all';
    currentEntryId = null;
    currentShareEntryId = null;
    closeAllOverlays();
    renderAll();
    setScreen('cellar');
    showToast('已回到初始状态，可以重新开始寻宝');
  }

  /* ---------- Event wiring ---------- */
  PHONE.addEventListener('click', (event) => {
    const actionEl = event.target.closest('[data-action]');
    if (actionEl && PHONE.contains(actionEl)) {
      const action = actionEl.dataset.action;
      const actionMap = {
        'open-scan': openScanner,
        'close-scan': closeScan,
        'start-scan': startScan,
        'result-continue': resultContinue,
        'result-retry': resultRetry,
        'note-back': noteBack,
        'save-entry': saveEntry,
        'celebrate-home': () => { closeCelebration(); setScreen('cellar'); showToast('新宝藏已经住进你的酒窖。'); },
        'celebrate-again': () => { closeCelebration(); openScanner(); },
        'close-detail': closeDetail,
        'open-share': () => openShare(currentEntryId),
        'close-share': closeShare,
        'send-share': simulateSend,
        'open-edit': () => openEdit(currentEntryId),
        'close-edit': closeEdit,
        'save-edit': saveEdit,
        'open-room': openRoom,
        'close-room': closeRoom,
        'bring-wine': () => showToast('原型演示：完整版本会打开选酒页，把这瓶也放进公共宝箱。'),
        'toggle-tried': () => toggleFriend('tried'),
        'toggle-wish': () => toggleFriend('wish'),
        'reset-demo': resetDemo,
        'export-demo': () => showToast('原型演示：真实版本会生成一份可带走的藏宝册备份。')
      };
      if (actionMap[action]) { actionMap[action](); return; }
    }

    const shutter = event.target.closest('[data-scan-shutter]');
    if (shutter && !shutter.disabled) { startScan(); return; }

    const entryEl = event.target.closest('.treasure-card[data-entry]');
    if (entryEl) { openDetail(entryEl.dataset.entry); return; }

    const filterEl = event.target.closest('[data-filter]');
    if (filterEl) {
      activeFilter = filterEl.dataset.filter;
      renderCellar();
      const scroller = $('#screen-cellar');
      if (scroller) scroller.scrollTop = 0;
      return;
    }

    const navEl = event.target.closest('.bottom-nav [data-screen]');
    if (navEl) { setScreen(navEl.dataset.screen); return; }
    const gotoEl = event.target.closest('[data-goto]');
    if (gotoEl) { setScreen(gotoEl.dataset.goto); return; }

    const scanWineBtn = event.target.closest('[data-scan-wine]');
    if (scanWineBtn && scan && scan.phase === 'viewfinder') {
      scan.wineId = scanWineBtn.dataset.scanWine;
      scan.candidate = null;
      scan.pending = null;
      renderScanOverlay();
      return;
    }

    const pinEl = event.target.closest('.map-pin.visited');
    if (pinEl) {
      mapFocus = pinEl.dataset.region;
      renderMap();
      return;
    }

    const quizEl = event.target.closest('[data-quiz]');
    if (quizEl) { answerQuiz(Number(quizEl.dataset.quiz)); return; }

    const tagEl = event.target.closest('[data-pick-tag]');
    if (tagEl && scan && scan.pending) {
      const tag = tagEl.dataset.pickTag;
      const idx = scan.pending.tags.indexOf(tag);
      if (idx >= 0) scan.pending.tags.splice(idx, 1); else scan.pending.tags.push(tag);
      const on = idx < 0;
      tagEl.classList.toggle('selected', on);
      tagEl.setAttribute('aria-pressed', String(on));
      return;
    }

    const starEl = event.target.closest('[data-star]');
    if (starEl && scan && scan.pending) {
      scan.pending.rating = Number(starEl.dataset.star);
      $$('.star-btn', scanOverlay).forEach((b) => b.classList.toggle('on', Number(b.dataset.star) <= scan.pending.rating));
      const ratingText = $('#ratingText', scanOverlay);
      if (ratingText) ratingText.textContent = RATING_WORDS[scan.pending.rating] || RATING_WORDS[0];
      return;
    }

    const tasteEl = event.target.closest('[data-taste-key]');
    if (tasteEl && scan && scan.pending) {
      const key = tasteEl.dataset.tasteKey;
      const val = Number(tasteEl.dataset.tasteVal);
      scan.pending.taste[key] = val;
      const row = tasteEl.closest('.taste-edit-row');
      if (row) $$('.te-btn', row).forEach((b) => b.classList.toggle('on', Number(b.dataset.tasteVal) === val));
    }
  });

  PHONE.addEventListener('change', (event) => {
    syncContextInput(event.target);
    const prefInput = event.target.closest('input[data-pref]');
    if (!prefInput) return;
    const key = prefInput.dataset.pref;
    if (!(key in store.prefs)) return;
    store.prefs[key] = prefInput.checked;
    persist();
    if (prefInput.closest('#shareOverlay')) {
      renderShareOverlay();
    }
    showToast('隐私偏好已保存。');
  });

  PHONE.addEventListener('input', (event) => {
    const target = event.target;
    syncContextInput(target);
    if (target.classList && target.classList.contains('rf-value') && scan && scan.candidate) {
      const field = target.dataset.field;
      if (field) scan.candidate[field] = target.textContent.replace(/\s+/g, ' ').trim();
    }
    if (target.id === 'noteText' && scan && scan.pending) {
      scan.pending.note = target.value;
      const count = $('#noteCount', scanOverlay);
      if (count) count.textContent = `${target.value.length}/120`;
    }
  });

  PHONE.addEventListener('keydown', (event) => {
    if (event.target.classList && event.target.classList.contains('rf-value') && event.key === 'Enter') {
      event.preventDefault();
      event.target.blur();
    }
  });

  const sideReset = $('#sideReset');
  if (sideReset) sideReset.addEventListener('click', resetDemo);

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (celebrateOverlay.classList.contains('open')) { closeCelebration(); return; }
    if (scanOverlay.classList.contains('open')) { closeScan(); return; }
    if (roomOverlay.classList.contains('open')) { closeRoom(); return; }
    if (shareOverlay.classList.contains('open')) { closeShare(); return; }
    if (editOverlay.classList.contains('open')) { closeEdit(); return; }
    if (detailOverlay.classList.contains('open')) { closeDetail(); }
  });

  /* ---------- Boot ---------- */
  loadStore();
  const heroBottle = $('#heroBottle');
  if (heroBottle) heroBottle.innerHTML = bottleHTML(WINES.clos);
  renderAll();
  setScreen('cellar');
  updateStatusTone();
})();
