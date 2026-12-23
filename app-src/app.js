/* =========================================================
   My Cellar · standalone local-first wine journal
   No dependencies. Entries in localStorage, photos in IndexedDB.
   ========================================================= */
(() => {
  'use strict';

  /* ---------- tiny helpers ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (m) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[m]));
  const ic = (name, extra = '') => `<svg class="icon${extra ? ' ' + extra : ''}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const uid = (prefix) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const norm = (v) => String(v ?? '').trim();
  const padNo = (n) => String(n).padStart(3, '0');
  const pad2 = (n) => String(n).padStart(2, '0');
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /* ---------- constants ---------- */
  const STORAGE_KEY = 'my-cellar-app-v1';
  const DB_NAME = 'my-cellar-app-photos';
  const DB_STORE = 'photos';
  const TYPES = [
    {id: 'red', label: '红葡萄酒'},
    {id: 'white', label: '白葡萄酒'},
    {id: 'sparkling', label: '起泡酒'},
    {id: 'champagne', label: '香槟'},
    {id: 'orange', label: '橙酒'},
    {id: 'rose', label: '桃红葡萄酒'},
    {id: 'sweet', label: '甜酒'},
    {id: 'fortified', label: '加强酒'},
    {id: 'other', label: '其他'}
  ];
  const TYPE_LABEL = Object.fromEntries(TYPES.map((t) => [t.id, t.label]));
  const TYPE_STYLE = {
    red:      {a: '#5B2537', b: '#28101B', foil: '#C5A05C', label: '#F1E1C6', ink: '#4B1C25', accent: '#8D3644'},
    white:    {a: '#62734D', b: '#2B3A24', foil: '#D6BF8C', label: '#F4EDDA', ink: '#35452F', accent: '#8C9B6C'},
    sparkling:{a: '#2B4E43', b: '#10231E', foil: '#E1BC70', label: '#F4E9D2', ink: '#1D2B2D', accent: '#B68B3F'},
    champagne:{a: '#92814C', b: '#3C321B', foil: '#F0D591', label: '#FBF2D8', ink: '#4C3B1E', accent: '#C4A45B'},
    orange:{a: '#B66B2F', b: '#53240F', foil: '#D7A860', label: '#F7E8D0', ink: '#542A14', accent: '#BF6A2A'},
    rose:     {a: '#B96C76', b: '#5A2A39', foil: '#D6B97B', label: '#F7E8DE', ink: '#5A2632', accent: '#B35D70'},
    sweet:    {a: '#8A6A39', b: '#3A2D16', foil: '#E0C078', label: '#F6EBD2', ink: '#553E1F', accent: '#B38B3D'},
    fortified:{a: '#5A3423', b: '#23120C', foil: '#C59D5E', label: '#EDD9BC', ink: '#4D2118', accent: '#9C512B'},
    other:    {a: '#5A4A56', b: '#2A202D', foil: '#CDB283', label: '#F1E6D8', ink: '#3B2A35', accent: '#967383'}
  };
  const FILTERS = [
    {id: 'all', label: '全部'},
    {id: 'red', label: '红葡萄酒'},
    {id: 'white', label: '白葡萄酒'},
    {id: 'sparkling', label: '起泡酒'},
    {id: 'champagne', label: '香槟'},
    {id: 'orange', label: '橙酒'},
    {id: 'other', label: '其他'}
  ];
  const OCCASIONS = ['独酌', '家宴', '朋友聚餐', '约会', '餐厅探店', '庆祝', '旅行', '酒局', '其他'];
  const DECANTS = ['开瓶即饮', '开瓶透气', '醒酒器', '杯醒', '未醒酒', '其他'];
  const FLAVOR_TAGS = ['黑樱桃', '红莓', '覆盆子', '黑醋栗', '李子', '柑橘', '柠檬', '青柠', '白桃', '苹果', '白花', '紫罗兰', '黑胡椒', '丁香', '香草', '烟熏', '橡木', '咖啡', '黑巧克力', '蜂蜜', '杏仁', '青草', '湿森林', '矿物', '海盐', '黄油', '烤面包'];
  const RATING_WORDS = ['未评分', '尝个鲜', '还不错', '喜欢', '很心动', '想私藏'];
  const GRAPE_SUGGESTIONS = ['黑皮诺', '赤霞珠', '梅洛', '西拉', '歌海娜', '丹魄', '桑娇维塞', '内比奥罗', '马尔贝克', '品丽珠', '霞多丽', '长相思', '雷司令', '白诗南', '赛美蓉', '维蒙蒂诺', '灰皮诺', '琼瑶浆', '麝香', '佳美', '国产多瑞加', 'Pinot Noir', 'Cabernet Sauvignon', 'Merlot', 'Syrah', 'Chardonnay', 'Sauvignon Blanc', 'Riesling'];
  const COUNTRY_SUGGESTIONS = ['法国', '意大利', '西班牙', '葡萄牙', '德国', '奥地利', '希腊', '美国', '智利', '阿根廷', '澳大利亚', '新西兰', '南非', '中国', '其他'];
  const REGION_SUGGESTIONS = ['波尔多', '勃艮第', '香槟', '卢瓦尔河谷', '罗讷河谷', '阿尔萨斯', '普罗旺斯', '朗格多克', '里奥哈', '普里奥拉托', '杜罗河', '皮埃蒙特', '托斯卡纳', '威尼托', '西西里', '纳帕谷', '索诺玛', '门多萨', '巴罗萨谷', '玛格丽特河', '摩泽尔', '马尔堡', '中奥塔哥', '宁夏', '云南香格里拉'];
  const LEVELS = [
    {min: 0, title: '初来乍到的藏宝人'},
    {min: 100, title: '见习藏宝人'},
    {min: 240, title: '藏宝人'},
    {min: 420, title: '风土漫游者'},
    {min: 620, title: '藏宝册主人'},
    {min: 880, title: '传奇藏宝家'}
  ];
  const STAMP_COLORS = ['#8B3A4A', '#526748', '#955035', '#6A5B7A', '#A24A31', '#427B72', '#7B6036', '#8A6F3D', '#6E4E64', '#496B62'];

  /* ---------- optional local OCR (label → prefilled draft) ---------- */
  const OCR_SCRIPT_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  const OCR_LANG_PATH = 'https://tessdata.projectnaptha.com/4.0.0_fast';
  const OCR_FIELD_LABELS = {name: '酒款名称', maker: '酒庄', vintage: '年份', wineType: '类型', grape: '葡萄', region: '产区', country: '国家', abv: '酒精度'};
  const OCR_VIEW_ASPECT = 16 / 9.4;

  function foldOcr(value) {
    return String(value || '')
      .replace(/[Œœ]/g, 'OE').replace(/[Ææ]/g, 'AE').replace(/ß/g, 'SS')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toUpperCase().replace(/[’'`]/g, "'").replace(/[-–—−]/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  function ocrTermRegex(term) {
    const folded = foldOcr(term);
    if (!folded) return null;
    const escaped = folded.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    if (/[\u3400-\u9fff]/.test(folded)) return new RegExp(escaped);
    return new RegExp('(?:^|[^A-Z0-9])' + escaped + '(?=$|[^A-Z0-9])');
  }
  function ocrDict(label, terms, extra = {}) {
    return {label, ...extra, regexes: terms.map(ocrTermRegex).filter(Boolean)};
  }
  const OCR_GRAPES = [
    ocrDict('黑皮诺', ['Pinot Noir', '黑皮诺'], {kind: 'red'}),
    ocrDict('品丽珠', ['Cabernet Franc', '品丽珠'], {kind: 'red'}),
    ocrDict('赤霞珠', ['Cabernet Sauvignon', '赤霞珠'], {kind: 'red'}),
    ocrDict('梅洛', ['Merlot', '梅洛'], {kind: 'red'}),
    ocrDict('西拉', ['Syrah', 'Shiraz', '西拉'], {kind: 'red'}),
    ocrDict('歌海娜', ['Grenache', 'Garnacha', '歌海娜'], {kind: 'red'}),
    ocrDict('丹魄', ['Tempranillo', '丹魄'], {kind: 'red'}),
    ocrDict('桑娇维塞', ['Sangiovese', '桑娇维塞'], {kind: 'red'}),
    ocrDict('内比奥罗', ['Nebbiolo', '内比奥罗'], {kind: 'red'}),
    ocrDict('马尔贝克', ['Malbec', '马尔贝克'], {kind: 'red'}),
    ocrDict('佳美', ['Gamay', '佳美'], {kind: 'red'}),
    ocrDict('佳丽酿', ['Carignan', 'Carinena', '佳丽酿'], {kind: 'red'}),
    ocrDict('慕合怀特', ['Mourvedre', 'Monastrell', '慕合怀特'], {kind: 'red'}),
    ocrDict('小维多', ['Petit Verdot', '小维多'], {kind: 'red'}),
    ocrDict('长相思', ['Sauvignon Blanc', '长相思'], {kind: 'white'}),
    ocrDict('霞多丽', ['Chardonnay', '霞多丽'], {kind: 'white'}),
    ocrDict('雷司令', ['Riesling', '雷司令'], {kind: 'white'}),
    ocrDict('白诗南', ['Chenin Blanc', 'Chenin', '白诗南'], {kind: 'white'}),
    ocrDict('赛美蓉', ['Semillon', '赛美蓉'], {kind: 'white'}),
    ocrDict('维蒙蒂诺', ['Vermentino', '维蒙蒂诺'], {kind: 'white'}),
    ocrDict('灰皮诺', ['Pinot Gris', 'Pinot Grigio', '灰皮诺'], {kind: 'white'}),
    ocrDict('白皮诺', ['Pinot Blanc', '白皮诺'], {kind: 'white'}),
    ocrDict('琼瑶浆', ['Gewurztraminer', '琼瑶浆'], {kind: 'white'}),
    ocrDict('麝香', ['Muscat', 'Moscato', '麝香'], {kind: 'white'}),
    ocrDict('维欧尼', ['Viognier', '维欧尼'], {kind: 'white'}),
    ocrDict('阿尔巴利诺', ['Albarino', '阿尔巴利诺'], {kind: 'white'}),
    ocrDict('绿维特利纳', ['Gruner Veltliner', '绿维特利纳'], {kind: 'white'})
  ];
  const OCR_REGIONS = [
    ocrDict('香槟', ['Champagne', '香槟'], {country: '法国'}),
    ocrDict('勃艮第', ['Bourgogne', 'Burgundy', '勃艮第'], {country: '法国'}),
    ocrDict('波尔多', ['Bordeaux', '波尔多'], {country: '法国'}),
    ocrDict('卢瓦尔河谷', ['Loire', 'Sancerre', 'Vouvray', 'Chinon', 'Muscadet', 'Bourgueil', 'Anjou', 'Touraine', 'Pouilly Fume', '卢瓦尔'], {country: '法国'}),
    ocrDict('罗讷河谷', ['Rhone', 'Cotes du Rhone', 'Chateauneuf du Pape', 'Hermitage', 'Cote Rotie', 'Crozes Hermitage', '罗讷'], {country: '法国'}),
    ocrDict('阿尔萨斯', ['Alsace', '阿尔萨斯'], {country: '法国'}),
    ocrDict('普罗旺斯', ['Provence', 'Bandol', '普罗旺斯'], {country: '法国'}),
    ocrDict('朗格多克', ['Languedoc', 'Corbieres', 'Minervois', 'Pic Saint Loup', '朗格多克'], {country: '法国'}),
    ocrDict('博若莱', ['Beaujolais', '博若莱'], {country: '法国'}),
    ocrDict('汝拉', ['Jura', '汝拉'], {country: '法国'}),
    ocrDict('萨瓦', ['Savoie', '萨瓦'], {country: '法国'}),
    ocrDict('里奥哈', ['Rioja', '里奥哈'], {country: '西班牙'}),
    ocrDict('普里奥拉托', ['Priorat', '普里奥拉托'], {country: '西班牙'}),
    ocrDict('杜罗河', ['Douro', '杜罗河'], {country: '葡萄牙'}),
    ocrDict('皮埃蒙特', ['Piemonte', 'Piedmont', 'Barolo', 'Barbaresco', 'Langhe', 'Asti', '皮埃蒙特'], {country: '意大利'}),
    ocrDict('托斯卡纳', ['Toscana', 'Tuscany', 'Chianti', 'Brunello', 'Montalcino', 'Montepulciano', '托斯卡纳'], {country: '意大利'}),
    ocrDict('威尼托', ['Veneto', 'Valpolicella', 'Amarone', 'Soave', 'Prosecco', '威尼托'], {country: '意大利'}),
    ocrDict('西西里', ['Sicilia', 'Sicily', 'Etna', '西西里'], {country: '意大利'}),
    ocrDict('纳帕谷', ['Napa Valley', 'Napa', '纳帕谷', '纳帕'], {country: '美国'}),
    ocrDict('索诺玛', ['Sonoma', '索诺玛'], {country: '美国'}),
    ocrDict('门多萨', ['Mendoza', '门多萨'], {country: '阿根廷'}),
    ocrDict('巴罗萨谷', ['Barossa', '巴罗萨'], {country: '澳大利亚'}),
    ocrDict('玛格丽特河', ['Margaret River', '玛格丽特河'], {country: '澳大利亚'}),
    ocrDict('摩泽尔', ['Mosel', 'Mosel Saar Ruwer', '摩泽尔'], {country: '德国'}),
    ocrDict('莱茵高', ['Rheingau', '莱茵高'], {country: '德国'}),
    ocrDict('马尔堡', ['Marlborough', '马尔堡'], {country: '新西兰'}),
    ocrDict('中奥塔哥', ['Central Otago', '中奥塔哥'], {country: '新西兰'}),
    ocrDict('宁夏', ['Ningxia', '宁夏'], {country: '中国'}),
    ocrDict('云南香格里拉', ['Shangri La', '香格里拉'], {country: '中国'}),
    ocrDict('托卡伊', ['Tokaji', 'Tokaj', '托卡伊'], {country: '匈牙利'})
  ];
  const OCR_COUNTRIES = [
    ocrDict('法国', ['France', 'French', 'Francais', 'Francaise', '法国']),
    ocrDict('意大利', ['Italia', 'Italy', 'Italiano', '意大利']),
    ocrDict('西班牙', ['Espana', 'Spain', 'Espanol', '西班牙']),
    ocrDict('葡萄牙', ['Portugal', 'Portugues', '葡萄牙']),
    ocrDict('德国', ['Deutschland', 'Germany', 'German', '德国']),
    ocrDict('奥地利', ['Osterreich', 'Austria', '奥地利']),
    ocrDict('希腊', ['Greece', 'Griechenland', '希腊']),
    ocrDict('匈牙利', ['Hungary', '匈牙利']),
    ocrDict('美国', ['United States', 'United States of America', 'USA', 'California', '美国']),
    ocrDict('智利', ['Chile', '智利']),
    ocrDict('阿根廷', ['Argentina', '阿根廷']),
    ocrDict('澳大利亚', ['Australia', 'Australian', '澳大利亚']),
    ocrDict('新西兰', ['New Zealand', '新西兰']),
    ocrDict('南非', ['South Africa', '南非']),
    ocrDict('中国', ['China', 'Chine', '中国']),
    ocrDict('黎巴嫩', ['Lebanon', 'Liban', '黎巴嫩'])
  ];
  const OCR_ALL_TERMS = [...OCR_GRAPES, ...OCR_REGIONS, ...OCR_COUNTRIES];
  const OCR_MAKER_RE = /\b(?:DOMAINE|CHATEAU|MAISON|BODEGA|BODEGAS|CELLER|CANTINA|TENUTA|WEINGUT|WINZER|VINEYARD|VINEYARDS|WINERY|WINES?|ESTATE|ESTATES|CELLARS?|VIGNOBLES?|FAMILLE|FAMILY|PROPRIETE|HERITAGE)\b|酒庄|酒业|庄园|酒厂|酿酒|有限公司|葡萄酒庄/;
  const OCR_DISCLAIMER_RE = /\b(?:MIS EN BOUTEILLE|MIS EN BOUTEILLES|PRODUIT DE|PRODUCE OF|APPELLATION|GRAND VIN|VIN DE FRANCE|VIN DE PAYS|CONTAINS? SULFITES?|CONTIENT DES SULFITES?|CONTIENT|CONTIENE|GOVERNMENT WARNING|CONSUMER|ALCOHOLIC BEVERAGES?|SERVE AT|SERVIR A|CONSERVER|BEST BEFORE)\b/;

  function ocrHits(folded, dict) {
    const hits = [];
    for (const item of dict) {
      for (const re of item.regexes) {
        const m = re.exec(folded);
        if (m) { hits.push({item, index: m.index}); break; }
      }
    }
    return hits.sort((a, b) => a.index - b.index || b.item.label.length - a.item.label.length);
  }
  function inferOcrWineType(folded, grapeHits) {
    if (/\bCHAMPAGNE\b|香槟/.test(folded)) return 'champagne';
    if (/\b(?:SPARKLING|CREMANT|PROSECCO|CAVA|FRANCIACORTA|PETILLANT|BRUT|MOUSSEUX|METODO CLASSICO)\b|起泡|气泡酒/.test(folded)) return 'sparkling';
    if (/\b(?:ORANGE WINE|ORANGE MACERATION|SKIN CONTACT|SKIN MACERATION|MACERATED|RAMATO)\b|橙酒|橘酒/.test(folded)) return 'orange';
    if (/\b(?:ROSE|ROSATO|ROSADO)\b|桃红/.test(folded)) return 'rose';
    if (/\b(?:PORT|PORTO|SHERRY|JEREZ|MADEIRA|MARSALA|FORTIFIED)\b|加强酒/.test(folded)) return 'fortified';
    if (/\b(?:SAUTERNES|SAUTERNE|TOKAJI|TOKAJ|EISWEIN|ICE WINE|BOTRYTIS|BEERENAUSLESE|TROCKENBEERENAUSLESE|MOELLEUX|DOLCE)\b|甜酒|甜白|贵腐/.test(folded)) return 'sweet';
    if (grapeHits.some((h) => h.item.kind === 'red')) return 'red';
    if (grapeHits.some((h) => h.item.kind === 'white')) return 'white';
    if (/\b(?:ROUGE|RED WINE|VINO ROSSO|ROSSO|TINTO)\b|红葡萄酒|干红/.test(folded)) return 'red';
    if (/\b(?:BLANC|WHITE WINE|VINO BIANCO|BIANCO|BLANCO)\b|白葡萄酒|干白/.test(folded)) return 'white';
    return null;
  }
  function cleanOcrLine(text) {
    return String(text || '').replace(/\s+/g, ' ').replace(/[|¦]/g, ' ').replace(/^[\s•·:;,.]+|[\s•·:;,]+$/g, '').trim();
  }
  function ocrLinesFromData(data) {
    const lines = [];
    const seen = new Set();
    const push = (line) => {
      if (!line || typeof line.text !== 'string') return;
      const text = cleanOcrLine(line.text);
      if (!text) return;
      const b = line.bbox || {};
      const y = Number.isFinite(Number(b.y0)) ? Number(b.y0) : 0;
      const h = Math.max(1, (Number(b.y1) || y + 1) - y);
      const conf = Number(line.confidence);
      const key = text + '|' + Math.round(y);
      if (seen.has(key)) return;
      seen.add(key);
      lines.push({text, conf: Number.isFinite(conf) ? conf : 0, h, y});
    };
    for (const block of (data.blocks || [])) {
      for (const para of (block.paragraphs || [])) {
        for (const line of (para.lines || [])) push(line);
        if (!para.lines && para.text) push(para);
      }
      if (!block.paragraphs && block.text) push(block);
    }
    if (!lines.length) for (const line of (data.lines || [])) push(line);
    if (!lines.length) {
      for (const text of String(data.text || '').split(/\n+/)) {
        if (text.trim()) lines.push({text: cleanOcrLine(text), conf: 0, h: 0, y: 0});
      }
    }
    return lines.sort((a, b) => a.y - b.y);
  }
  function ocrResidual(folded) {
    let f = ' ' + folded + ' ';
    for (const item of OCR_ALL_TERMS) for (const re of item.regexes) f = f.replace(re, ' ');
    f = f.replace(/\b(?:19|20)\d{2}\b/g, ' ').replace(/\bNV\b/g, ' ');
    f = f.replace(/\b\d{1,2}(?:[.,]\d{1,2})?\s*%\s*(?:VOL\.?|ALC\.?|ALCOHOL)?\b/g, ' ');
    f = f.replace(/\b\d+(?:[.,]\d+)?\s*(?:ML|CL|L)\b/g, ' ').replace(/\d+/g, ' ');
    return f.replace(/[^A-Z\u3400-\u9fff]+/g, '');
  }
  function isOcrMetaLine(text) {
    const folded = foldOcr(text);
    if (!folded) return true;
    if (OCR_DISCLAIMER_RE.test(folded)) return true;
    if (!folded.replace(/[^A-Z\u3400-\u9fff]+/g, '')) return true;
    return ocrResidual(folded).length < 3;
  }
  function joinOcrName(texts) {
    let out = '';
    for (const text of texts) {
      const clean = cleanOcrLine(text);
      if (!clean) continue;
      if (!out) out = clean;
      else if (/[-–—]$/.test(out)) out = out.replace(/[-–—]+$/, '') + clean;
      else out += ' ' + clean;
    }
    return out.replace(/\s+/g, ' ').trim().slice(0, 100);
  }
  function parseLabelTextData(data) {
    const rawText = String(data && data.text ? data.text : '').trim();
    const folded = foldOcr(rawText);
    const lines = ocrLinesFromData(data || {});
    const fields = {};
    const put = (key, value) => { if (value !== undefined && value !== null && String(value).trim()) fields[key] = String(value).trim(); };
    const grapeHits = ocrHits(folded, OCR_GRAPES);
    const grapeLabels = [];
    for (const h of grapeHits) if (!grapeLabels.includes(h.item.label)) grapeLabels.push(h.item.label);
    if (grapeLabels.length) put('grape', grapeLabels.slice(0, 3).join(' / '));
    const regionHit = ocrHits(folded, OCR_REGIONS)[0];
    if (regionHit) put('region', regionHit.item.label);
    const countryHit = ocrHits(folded, OCR_COUNTRIES)[0];
    if (countryHit) put('country', countryHit.item.label);
    else if (regionHit && regionHit.item.country) put('country', regionHit.item.country);
    const vintageMatches = (folded.match(/\b(?:19\d{2}|20\d{2})\b/g) || []).filter((y) => Number(y) <= new Date().getFullYear() + 1);
    if (vintageMatches.length) put('vintage', vintageMatches[vintageMatches.length - 1]);
    else if (/\bNON VINTAGE\b|\bNV\b/.test(folded)) put('vintage', 'NV');
    const abvMatch = /\b(?:ALC(?:OHOL)?\.?\s*)?(\d{1,2}(?:[.,]\d{1,2})?)\s*%\s*(?:VOL\.?|ALC\.?|ALCOHOL)?\b/.exec(folded);
    if (abvMatch) {
      const n = Number(abvMatch[1].replace(',', '.'));
      if (n >= 4 && n <= 25) put('abv', n.toFixed(1).replace(/\.0$/, '') + '%');
    }
    const wineType = inferOcrWineType(folded, grapeHits);
    if (wineType) put('wineType', wineType);
    const validLines = lines.filter((l) => l.conf >= 30 || lines.length <= 2);
    const makerLine = validLines.find((l) => !OCR_DISCLAIMER_RE.test(foldOcr(l.text)) && OCR_MAKER_RE.test(foldOcr(l.text)));
    if (makerLine) put('maker', cleanOcrLine(makerLine.text).slice(0, 100));
    const nonMeta = validLines.filter((l) => l !== makerLine && !isOcrMetaLine(l.text));
    const maxH = Math.max(0, ...nonMeta.map((l) => l.h));
    let name = '';
    if (maxH > 0) {
      const tall = nonMeta.filter((l) => l.h >= maxH * 0.68 && l.conf >= 45);
      if (tall.length) name = joinOcrName(tall.map((l) => l.text));
    }
    if (!name && nonMeta.length) {
      const best = [...nonMeta].sort((a, b) => (b.h - a.h) || (b.conf - a.conf) || (a.y - b.y))[0];
      name = joinOcrName([best.text]);
    }
    if (!name && makerLine) name = joinOcrName([makerLine.text]);
    if (name) put('name', name);
    const ordered = {};
    for (const key of ['name', 'maker', 'vintage', 'wineType', 'grape', 'region', 'country', 'abv']) {
      if (fields[key] !== undefined) ordered[key] = fields[key];
    }
    return {fields: ordered, rawText: rawText.slice(0, 2000), lines, confidence: Number(data && data.confidence) || 0};
  }

  const state = {
    store: {version: 1, entries: [], prefs: {hidePrice: true, hideLocation: true}},
    photos: new Map(),
    db: null,
    dbAvailable: true,
    currentTab: 'cellar',
    filter: 'all',
    search: '',
    sharePickId: null,
    guessLink: '',
    guessForId: null,
    shareEntryId: null,
    sharePosterDataUrl: null,
    sharePosterToken: 0
  };
  let editor = null;
  let detailEntryId = null;
  let guessState = null;
  let toastTimer = null;
  let photoDrag = null;
  let ocrWorkerPromise = null;
  let ocrQueue = Promise.resolve();
  let ocrLogSink = null;
  let ocrRunSeq = 0;

  /* ---------- DOM refs ---------- */
  const appShell = $('#appShell');
  const tabbar = $('#tabbar');
  const detailOverlay = $('#detailOverlay');
  const shareOverlay = $('#shareOverlay');
  const editorOverlay = $('#editorOverlay');
  const guessOverlay = $('#guessOverlay');
  const toastEl = $('#toast');
  const cameraInput = $('#cameraInput');
  const galleryInput = $('#galleryInput');
  const importInput = $('#importInput');

  /* ---------- dates / text ---------- */
  const todayInput = () => {
    const d = new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  };
  const nowTime = () => {
    const d = new Date();
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  };
  const prettyDate = (s) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    return m ? `${m[1]}.${m[2]}.${m[3]}` : String(s || '');
  };
  const whenText = (e) => {
    const d = prettyDate(e.date || '');
    return `${d}${e.time ? ' ' + e.time : ''}`.trim();
  };
  const typeLabel = (id) => TYPE_LABEL[id] || TYPE_LABEL.other;
  const typeStyle = (id) => TYPE_STYLE[id] || TYPE_STYLE.other;
  const artStyle = (type) => {
    const s = typeStyle(type);
    return `--art-a:${s.a};--art-b:${s.b};`;
  };
  const firstGlyph = (name) => {
    const chars = Array.from(norm(name));
    return (chars[0] || 'M').toUpperCase();
  };
  const tokenizeGrapes = (value) => norm(value).split(/[,，、/;；·]+/).map((s) => s.trim()).filter(Boolean);
  const entryGrapes = (e) => tokenizeGrapes(e.grape);
  const joinUnique = (arr) => [...new Set(arr.filter(Boolean))];
  const formatPrice = (price) => {
    if (price === null || price === undefined) return '';
    return Number(price).toLocaleString('zh-CN', {maximumFractionDigits: 2});
  };

  /* ---------- derived collections ---------- */
  const sortedEntries = () => [...state.store.entries].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0) || (b.no || 0) - (a.no || 0));
  const getEntry = (id) => state.store.entries.find((e) => e.id === id) || null;
  function collectStats(getter) {
    const map = new Map();
    for (const entry of state.store.entries) {
      for (const raw of getter(entry)) {
        const label = norm(raw);
        if (!label) continue;
        const key = label.toLocaleLowerCase();
        if (!map.has(key)) map.set(key, {label, count: 0});
        map.get(key).count += 1;
      }
    }
    return [...map.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'zh'));
  }
  const regionStats = () => collectStats((e) => [e.region]);
  const countryStats = () => collectStats((e) => [e.country]);
  const grapeStats = () => collectStats((e) => entryGrapes(e));
  function tagStats() {
    const map = new Map();
    for (const entry of state.store.entries) {
      for (const tag of (entry.tags || [])) {
        const label = norm(tag);
        if (!label) continue;
        const key = label.toLocaleLowerCase();
        if (!map.has(key)) map.set(key, {label, count: 0});
        map.get(key).count += 1;
      }
    }
    return [...map.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'zh'));
  }
  function computeXp() {
    const regions = regionStats().length;
    const grapes = grapeStats().length;
    const countries = countryStats().length;
    let xp = 0;
    for (const e of state.store.entries) {
      xp += 40;
      if (e.photoId) xp += 10;
      if (e.note) xp += 10;
      if (e.tags && e.tags.length) xp += 6;
      if (e.pairing) xp += 5;
      if (e.occasion) xp += 5;
      if (e.rating) xp += 5;
      if (e.decanting) xp += 4;
    }
    xp += regions * 12 + grapes * 8 + countries * 10;
    return xp;
  }
  function levelInfo(xp) {
    let idx = 0;
    LEVELS.forEach((l, i) => { if (xp >= l.min) idx = i; });
    const next = LEVELS[idx + 1] ? LEVELS[idx + 1].min : LEVELS[idx].min + 300;
    const pct = clamp(((xp - LEVELS[idx].min) / (next - LEVELS[idx].min)) * 100, 0, 100);
    return {level: idx + 1, title: LEVELS[idx].title, min: LEVELS[idx].min, next, pct, xp};
  }
  function computeBadges() {
    const entries = state.store.entries;
    const regions = regionStats().length;
    const grapes = grapeStats().length;
    const countries = countryStats().length;
    return [
      {id: 'first', icon: '寻', title: '开册之人', desc: '收下第一瓶酒', on: entries.length >= 1},
      {id: 'three', icon: '三', title: '三瓶藏家', desc: '收藏三瓶酒', on: entries.length >= 3},
      {id: 'photo', icon: '影', title: '酒标收藏家', desc: '两瓶带酒标照片', on: entries.filter((e) => e.photoId).length >= 2},
      {id: 'regions', icon: '游', title: '风土旅人', desc: '四个不同产区', on: regions >= 4},
      {id: 'grapes', icon: '味', title: '风味猎手', desc: '五种不同葡萄', on: grapes >= 5},
      {id: 'diary', icon: '记', title: '杯中日记', desc: '五条品鉴短句', on: entries.filter((e) => e.note).length >= 5},
      {id: 'pairing', icon: '宴', title: '餐桌导演', desc: '五次配餐记录', on: entries.filter((e) => e.pairing).length >= 5},
      {id: 'bubbles', icon: '泡', title: '气泡爱好者', desc: '三瓶起泡酒或香槟', on: entries.filter((e) => ['sparkling', 'champagne'].includes(e.wineType)).length >= 3},
      {id: 'world', icon: '界', title: '世界酒客', desc: '探索五个国家', on: countries >= 5}
    ];
  }

  /* ---------- local store ---------- */
  function defaultStore() {
    return {version: 1, entries: [], prefs: {hidePrice: true, hideLocation: true}};
  }
  function clampTaste(v) {
    const n = Number(v);
    return Number.isFinite(n) ? clamp(Math.round(n), 0, 3) : 0;
  }
  function defaultPhotoView() {
    return {x: 0.5, y: 0.5, zoom: 1};
  }
  function normalizePhotoView(raw) {
    const x = raw && raw.x !== undefined ? Number(raw.x) : NaN;
    const y = raw && raw.y !== undefined ? Number(raw.y) : NaN;
    const zoom = raw && raw.zoom !== undefined ? Number(raw.zoom) : NaN;
    return {
      x: Number.isFinite(x) ? clamp(x, 0, 1) : 0.5,
      y: Number.isFinite(y) ? clamp(y, 0, 1) : 0.5,
      zoom: Number.isFinite(zoom) ? clamp(zoom, 1, 2.6) : 1
    };
  }
  function photoViewCSS(raw) {
    const v = normalizePhotoView(raw);
    const px = (v.x * 100).toFixed(2);
    const py = (v.y * 100).toFixed(2);
    return `object-fit:cover;object-position:${px}% ${py}%;transform:scale(${v.zoom.toFixed(3)});transform-origin:${px}% ${py}%;`;
  }
  function normalizeEntry(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const name = norm(raw.name);
    if (!name) return null;
    const rawTaste = raw.taste && typeof raw.taste === 'object' ? raw.taste : {};
    const rawPrice = raw.price === null || raw.price === undefined || raw.price === '' ? null : Number(raw.price);
    const review = Number(raw.rating);
    return {
      id: norm(raw.id) || uid('e'),
      no: Number.isFinite(Number(raw.no)) ? Number(raw.no) : 0,
      name: name.slice(0, 100),
      maker: norm(raw.maker).slice(0, 100),
      vintage: norm(raw.vintage).slice(0, 20),
      wineType: TYPE_LABEL[raw.wineType] ? raw.wineType : 'other',
      grape: norm(raw.grape).slice(0, 120),
      region: norm(raw.region).slice(0, 100),
      country: norm(raw.country).slice(0, 60),
      abv: norm(raw.abv).slice(0, 20),
      price: rawPrice !== null && Number.isFinite(rawPrice) && rawPrice >= 0 ? rawPrice : null,
      photoId: raw.photoId ? norm(raw.photoId) : null,
      photoView: normalizePhotoView(raw.photoView),
      note: norm(raw.note).slice(0, 500),
      tags: joinUnique((Array.isArray(raw.tags) ? raw.tags : []).map((t) => norm(t).slice(0, 24))).slice(0, 30),
      rating: Number.isFinite(review) && review > 0 ? clamp(review, 0.5, 5) : null,
      taste: {
        acidity: clampTaste(rawTaste.acidity),
        tannins: clampTaste(rawTaste.tannins),
        sweetness: clampTaste(rawTaste.sweetness),
        body: clampTaste(rawTaste.body)
      },
      date: /^\d{4}-\d{2}-\d{2}$/.test(String(raw.date || '')) ? raw.date : todayInput(),
      time: /^\d{2}:\d{2}$/.test(String(raw.time || '')) ? raw.time : '',
      place: norm(raw.place).slice(0, 100),
      occasion: norm(raw.occasion).slice(0, 40),
      pairing: norm(raw.pairing).slice(0, 160),
      decanting: norm(raw.decanting).slice(0, 40),
      createdAt: Number.isFinite(Number(raw.createdAt)) ? Number(raw.createdAt) : Date.now(),
      updatedAt: Number.isFinite(Number(raw.updatedAt)) ? Number(raw.updatedAt) : Date.now()
    };
  }
  function ensureNumbers() {
    const used = new Set();
    let max = Math.max(0, ...state.store.entries.map((e) => Number(e.no) || 0));
    const sorted = [...state.store.entries].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    for (const e of sorted) {
      if (!Number.isFinite(e.no) || e.no <= 0 || used.has(e.no)) { max += 1; e.no = max; }
      used.add(e.no);
    }
  }
  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.entries)) {
          const entries = parsed.entries.map(normalizeEntry).filter(Boolean);
          const prefs = parsed.prefs && typeof parsed.prefs === 'object' ? parsed.prefs : {};
          state.store = {
            version: 1,
            entries,
            prefs: {
              hidePrice: typeof prefs.hidePrice === 'boolean' ? prefs.hidePrice : true,
              hideLocation: typeof prefs.hideLocation === 'boolean' ? prefs.hideLocation : true
            }
          };
          ensureNumbers();
          return;
        }
      }
    } catch (err) { /* storage may be unavailable */ }
    state.store = defaultStore();
  }
  function persistStore() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({version: 1, entries: state.store.entries, prefs: state.store.prefs}));
      return true;
    } catch (err) {
      return false;
    }
  }

  /* ---------- IndexedDB photo store ---------- */
  function openDB() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) { reject(new Error('IndexedDB unavailable')); return; }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE, {keyPath: 'id'});
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
      req.onblocked = () => reject(new Error('IndexedDB blocked'));
    });
  }
  function dbRequest(mode, action) {
    return new Promise((resolve, reject) => {
      if (!state.db) { reject(new Error('No photo database')); return; }
      let req;
      try {
        const tx = state.db.transaction(DB_STORE, mode);
        req = action(tx.objectStore(DB_STORE));
        tx.oncomplete = () => resolve(req ? req.result : undefined);
        tx.onerror = () => reject(tx.error || req?.error);
        tx.onabort = () => reject(tx.error || new Error('Photo transaction aborted'));
      } catch (err) { reject(err); }
    });
  }
  async function initPhotoDB() {
    try {
      state.db = await Promise.race([
        openDB(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Photo DB timeout')), 1400))
      ]);
      const all = await dbRequest('readonly', (store) => store.getAll());
      (all || []).forEach((p) => {
        if (p && typeof p.id === 'string' && typeof p.dataUrl === 'string' && /^data:image\/(jpeg|png|webp|gif);base64,/i.test(p.dataUrl)) {
          state.photos.set(p.id, p.dataUrl);
        }
      });
      state.dbAvailable = true;
    } catch (err) {
      state.db = null;
      state.dbAvailable = false;
    }
  }
  async function dbPutPhoto(photo) {
    if (!state.db) throw new Error('No photo database');
    await dbRequest('readwrite', (store) => store.put(photo));
  }
  async function dbDeletePhoto(id) {
    if (!state.db) return;
    await dbRequest('readwrite', (store) => store.delete(id));
  }
  async function dbClearPhotos() {
    if (!state.db) return;
    await dbRequest('readwrite', (store) => store.clear());
  }
  const photoFor = (entry) => entry && entry.photoId ? state.photos.get(entry.photoId) || '' : '';

  function ensureDatalists() {
    if ($('#grapeHints')) return;
    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    host.style.display = 'none';
    host.innerHTML = `
      <datalist id="grapeHints">${GRAPE_SUGGESTIONS.map((v) => `<option value="${esc(v)}"></option>`).join('')}</datalist>
      <datalist id="countryHints">${COUNTRY_SUGGESTIONS.map((v) => `<option value="${esc(v)}"></option>`).join('')}</datalist>
      <datalist id="regionHints">${REGION_SUGGESTIONS.map((v) => `<option value="${esc(v)}"></option>`).join('')}</datalist>`;
    appShell.appendChild(host);
  }

  function showToast(message, ms = 2400) {
    clearTimeout(toastTimer);
    toastEl.textContent = message;
    toastEl.classList.add('show');
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
  }
  function hideToast() {
    clearTimeout(toastTimer);
    toastEl.classList.remove('show');
  }

  /* =========================================================
     Screens
     ========================================================= */
  function treasureCardHTML(e) {
    const photo = photoFor(e);
    const s = typeStyle(e.wineType);
    const rating = e.rating ? `<span class="tc-rating">${ic('star', 'fill')}${Number(e.rating).toFixed(1)}</span>` : '';
    const artOverlays = `<span class="tc-no">No. ${padNo(e.no)}</span>${rating}`;
    const art = photo
      ? `<span class="tc-art"><img src="${esc(photo)}" alt="" loading="lazy" style="${photoViewCSS(e.photoView)}">${artOverlays}</span>`
      : `<span class="tc-art" style="${artStyle(e.wineType)}"><span class="fallback-ring"></span><span class="fallback-glyph">${esc(firstGlyph(e.name))}</span><span class="fallback-kind">${esc(typeLabel(e.wineType))}</span>${artOverlays}</span>`;
    const makerLine = e.maker || typeLabel(e.wineType);
    const placeLine = [e.region, e.country].filter(Boolean).join('，') || '风土未记录';
    const noteLine = e.tags && e.tags.length ? e.tags.slice(0, 2).join(' · ') : (e.note || '待补全风味线索');
    return `<button type="button" class="treasure-card" data-entry="${esc(e.id)}" aria-label="打开宝藏：${esc(e.name)} ${esc(e.vintage)}">${art}
      <span class="tc-body">
        <span class="tc-name">${esc(e.name)}</span>
        <span class="tc-maker">${esc(makerLine)}</span>
        <span class="tc-origin">${ic('pin')} ${esc(placeLine)}${e.vintage ? `<span class="vintage">${esc(e.vintage)}</span>` : ''}</span>
        <span class="tc-note">${esc(noteLine)}</span>
      </span>
    </button>`;
  }

  function filteredEntries() {
    let arr = sortedEntries();
    if (state.filter !== 'all') {
      arr = arr.filter((e) => state.filter === 'other'
        ? !['red', 'white', 'sparkling', 'champagne', 'orange'].includes(e.wineType)
        : e.wineType === state.filter);
    }
    const q = norm(state.search).toLocaleLowerCase();
    if (q) {
      arr = arr.filter((e) => [
        e.name, e.maker, e.vintage, e.grape, e.region, e.country, e.abv, e.note, e.place,
        e.occasion, e.pairing, e.decanting, typeLabel(e.wineType), ...(e.tags || [])
      ].join(' ').toLocaleLowerCase().includes(q));
    }
    return arr;
  }

  function cellarResultsHTML() {
    const arr = filteredEntries();
    if (!arr.length) {
      return `<div class="empty-filter">没有找到符合这一条件的宝藏。<br><button type="button" class="btn-text" data-action="reset-filters">清空搜索与筛选</button></div>`;
    }
    let title = '最近入库';
    if (state.search.trim()) title = `找到 ${arr.length} 枚宝藏`;
    else if (state.filter !== 'all') title = `${(FILTERS.find((f) => f.id === state.filter) || {}).label || ''} · ${arr.length} 枚`;
    return `<div class="result-line"><span>${esc(title)}</span><span>最新入库优先</span></div>
      <div class="treasure-grid">${arr.map(treasureCardHTML).join('')}</div>`;
  }

  function refreshCellarResults() {
    const host = $('#cellarResults');
    if (host) host.innerHTML = cellarResultsHTML();
    const clear = $('.search-clear');
    if (clear) clear.hidden = !state.search;
  }

  function renderCellar() {
    const entries = sortedEntries();
    const lv = levelInfo(computeXp());
    const scr = $('#screen-cellar');
    if (!entries.length) {
      scr.innerHTML = `
        <header class="app-head">
          <div><p class="app-kicker">MY CELLAR · PRIVATE TASTING JOURNAL</p><h1>我的酒窖</h1></div>
          <span class="level-chip">${ic('sparkle')} Lv.${lv.level} · ${esc(lv.title)}</span>
        </header>
        <p class="head-sub">一本只属于你的私人品鉴手帐。</p>
        <div class="empty-card">
          <div class="empty-art">${ic('glass')}</div>
          <h2>你的酒窖，<br>正等着第一枚宝藏。</h2>
          <p>拍下酒标，记下这一瓶的风味与那一晚的现场。每一瓶，都会成为你私人收藏里的一枚宝藏。</p>
          <button type="button" class="btn-gold" data-action="new-entry">${ic('plus')} 记下第一瓶酒</button>
        </div>
        <div class="empty-guide">
          <div><b>${ic('camera')} 拍下酒标</b><span>拍照或从相册选图，照片只保存在本机。</span></div>
          <div><b>${ic('sparkle')} 记下品鉴</b><span>风味标签、口感、评分和一句真实短评。</span></div>
          <div><b>${ic('clock')} 保存现场</b><span>时间、场合、配餐内容与醒酒方式。</span></div>
          <div><b>${ic('passport')} 生成护照</b><span>邮戳、葡萄图鉴与徽章自动累积。</span></div>
        </div>
        <p class="empty-foot">${ic('lock')} 本地优先 · 无账号 · 照片与记录只保存在当前浏览器</p>`;
      return;
    }
    scr.innerHTML = `
      <header class="app-head">
        <div><p class="app-kicker">MY CELLAR · PRIVATE TASTING JOURNAL</p><h1>我的酒窖</h1></div>
        <span class="level-chip">${ic('sparkle')} Lv.${lv.level} · ${esc(lv.title)}</span>
      </header>
      <p class="head-sub">已收藏 ${entries.length} 瓶酒 · ${regionStats().length} 个产区 · ${grapeStats().length} 种葡萄</p>
      <div class="search-box">
        ${ic('search')}
        <input id="cellarSearch" type="search" placeholder="搜索酒名、酒庄、产区、葡萄或笔记…" value="${esc(state.search)}" autocomplete="off" aria-label="搜索我的酒窖">
        <button type="button" class="search-clear" data-action="clear-search" aria-label="清空搜索" ${state.search ? '' : 'hidden'}>${ic('close')}</button>
      </div>
      <div class="filter-row" role="group" aria-label="按酒款类型筛选">
        ${FILTERS.map((f) => `<button type="button" class="filter-chip${state.filter === f.id ? ' active' : ''}" data-filter="${f.id}" aria-pressed="${state.filter === f.id}">${esc(f.label)}</button>`).join('')}
      </div>
      <div id="cellarResults">${cellarResultsHTML()}</div>`;
  }

  function renderPassport() {
    const entries = sortedEntries();
    const regions = regionStats();
    const grapes = grapeStats();
    const countries = countryStats();
    const tags = tagStats();
    const lv = levelInfo(computeXp());
    const badges = computeBadges();
    const unlocked = badges.filter((b) => b.on).length;
    const scr = $('#screen-passport');
    const hero = `
      <header class="app-head">
        <div><p class="app-kicker">THE PASSPORT · 风土护照</p><h1>你的风土护照</h1></div>
        <span class="level-chip">${ic('sparkle')} Lv.${lv.level} · ${esc(lv.title)}</span>
      </header>
      <div class="pass-hero">
        <p class="ph-kicker">COLLECTED TERROIRS · 收藏的风土</p>
        <h2>收藏，是你走过的风土。</h2>
        <p>每记下一瓶酒，护照就多一页。不是比谁喝得多，而是记住自己尝过多少种不同。</p>
        <div class="ph-level">
          <div class="ph-level-top"><span>Lv.${lv.level} · ${esc(lv.title)}</span><b>${lv.xp} / ${lv.next} 藏宝值</b></div>
          <div class="ph-bar"><i style="width:${lv.pct}%"></i></div>
        </div>
      </div>
      <div class="stat-grid">
        <div class="stat-cell"><strong>${entries.length}</strong><span>宝藏</span></div>
        <div class="stat-cell"><strong>${regions.length}</strong><span>产区</span></div>
        <div class="stat-cell"><strong>${grapes.length}</strong><span>葡萄</span></div>
        <div class="stat-cell"><strong>${countries.length}</strong><span>国家</span></div>
      </div>`;
    if (!entries.length) {
      scr.innerHTML = `${hero}
        <div class="passport-empty" style="margin-top:12px">护照还是空白的。<br>记下第一瓶酒之后，邮戳、图鉴和徽章会自动在这里生长。<br><button type="button" class="btn-primary" data-action="new-entry" style="margin-top:12px">${ic('plus')} 记下第一瓶</button></div>`;
      return;
    }
    const stampWall = regions.length ? regions.map((r, i) => {
      const hash = Array.from(r.label).reduce((a, ch) => a + ch.codePointAt(0), 0);
      const color = STAMP_COLORS[hash % STAMP_COLORS.length];
      const rot = (hash % 13) - 6;
      const fs = r.label.length > 7 ? 7 : r.label.length > 5 ? 8 : 9;
      return `<div class="region-stamp" style="--sc:${color};--rot:${rot}deg;--fs:${fs}px"><small>TERROIR</small><strong>${esc(r.label)}</strong><em>× ${r.count}</em></div>`;
    }).join('') : `<div class="stamp-empty">还没有盖下第一枚产区邮戳。<br>记录时填写“产区”，这里就会多一枚印章。</div>`;
    const grapeCloud = grapes.length ? grapes.map((g) => `<span class="grape-chip"><i></i>${esc(g.label)}<b>×${g.count}</b></span>`).join('') : `<div class="stamp-empty">还没有葡萄图鉴。<br>记录时填写“葡萄品种”，就能积累自己的风味品种表。</div>`;
    const maxTag = tags.length ? tags[0].count : 1;
    const flavorBars = tags.length ? `<div class="flavor-list">${tags.slice(0, 6).map((t) => `<div class="flavor-row"><span class="fl-name">${esc(t.label)}</span><div class="fl-bar"><i style="width:${Math.max(8, Math.round(t.count / maxTag * 100))}%"></i></div><b>${t.count}</b></div>`).join('')}</div>` : `<div class="stamp-empty">留下风味标签后，这里会慢慢长出你的口味偏好。</div>`;
    scr.innerHTML = `${hero}
      <div class="sec-head"><h3>产区邮戳</h3><span>去过的风土，会留下印章</span></div>
      <div class="panel"><div class="stamp-wall">${stampWall}</div></div>
      <div class="sec-head"><h3>葡萄图鉴</h3><span>${grapes.length} 种</span></div>
      <div class="panel"><div class="grape-cloud">${grapeCloud}</div></div>
      <div class="sec-head"><h3>风味偏好</h3><span>你最常写下的味道</span></div>
      <div class="panel">${flavorBars}</div>
      <div class="sec-head"><h3>已获得的徽章</h3><span>${unlocked} / ${badges.length} 已点亮</span></div>
      <div class="badge-grid">${badges.map((b) => `<div class="badge${b.on ? '' : ' locked'}" title="${esc(b.desc)}"><span class="badge-icon">${esc(b.icon)}</span><b>${esc(b.title)}</b><span>${esc(b.desc)}</span></div>`).join('')}</div>
      <p class="pf-note" style="margin-top:13px">统计只包含你已填写产区、国家与葡萄的记录；同一瓶酒只计一次，同一酒款多次品鉴会分别计数。</p>`;
  }

  function currentSharePick() {
    let e = getEntry(state.sharePickId);
    if (!e) {
      const list = sortedEntries();
      e = list[0] || null;
      state.sharePickId = e ? e.id : null;
    }
    return e;
  }

  function renderShareTab() {
    const entries = sortedEntries();
    const scr = $('#screen-share');
    const head = `<header class="app-head"><div><p class="app-kicker">SHARE A TREASURE · 分享</p><h1>分享这一瓶</h1></div></header>`;
    if (!entries.length) {
      scr.innerHTML = `${head}
        <p class="share-intro">把一瓶酒的故事，做成一张图或一道谜题送给朋友。</p>
        <div class="empty-card">
          <div class="empty-art">${ic('share')}</div>
          <h2>先收下一瓶，<br>再把它分享出去。</h2>
          <p>有了酒窖记录，就可以生成藏宝卡海报，或出一道葡萄品种盲猜题给朋友。</p>
          <button type="button" class="btn-gold" data-action="new-entry">${ic('plus')} 记下第一瓶酒</button>
        </div>`;
      return;
    }
    const picked = currentSharePick();
    const showGuess = state.guessLink && state.guessForId === picked.id;
    const linkUsable = /^https?:$/i.test(location.protocol);
    const options = entries.map((e) => `<option value="${esc(e.id)}"${e.id === picked.id ? ' selected' : ''}>No. ${padNo(e.no)} · ${esc(e.name)}${e.vintage ? ' ' + esc(e.vintage) : ''}</option>`).join('');
    scr.innerHTML = `${head}
      <p class="share-intro">选择一瓶你的收藏。海报和盲猜链接都在你的设备上生成，不会上传你的酒窖内容。</p>
      <div class="share-pick-wrap">
        <select class="field-select" id="sharePick" data-share-pick aria-label="选择要分享的酒">${options}</select>
      </div>
      <div class="share-tool dark">
        <div class="st-icon">${ic('share')}</div>
        <p class="st-kicker">TREASURE CARD · 藏宝卡</p>
        <h3>把这一刻，分享给朋友。</h3>
        <p>生成一张竖版藏宝卡海报，可保存到相册或通过系统分享。价格与精确位置默认隐藏，由你决定露多少。</p>
        <button type="button" class="btn-gold" data-action="share-poster-from-tab">${ic('image')} 生成藏宝卡</button>
      </div>
      <div class="share-tool">
        <div class="st-icon">${ic('sparkle')}</div>
        <p class="st-kicker">BLIND TASTING · 盲猜挑战</p>
        <h3>“猜猜这瓶是什么葡萄？”</h3>
        <p>用这瓶酒的产区、类型、风味标签和短句生成线索与 4 个选项。朋友打开链接作答后即可看到答案。需要这瓶酒填写过葡萄品种。</p>
        <button type="button" class="btn-primary" data-action="make-guess">生成盲猜链接</button>
        ${state.guessError ? `<p class="share-error">${esc(state.guessError)}</p>` : ''}
        ${showGuess ? `<div class="link-box">
          <label for="guessLinkInput">盲猜链接 · 发给朋友即可</label>
          <div class="link-row"><input id="guessLinkInput" type="text" readonly value="${esc(state.guessLink)}"><button type="button" class="btn-gold" data-action="copy-guess">${ic('copy')} 复制</button></div>
          <p class="link-note">${linkUsable ? '任何拿到链接的人都能打开这张盲猜卡，不需要登录。' : '当前是本地文件打开，这个链接只能在本机使用；把 app.html 部署到网上后才能分享给朋友。'}</p>
        </div>` : ''}
      </div>
      <p class="pf-note">分享由你发起。My Cellar 不上传你的酒窖，也没有公开主页。</p>`;
  }

  function renderProfile() {
    const entries = sortedEntries();
    const lv = levelInfo(computeXp());
    const badges = computeBadges();
    const unlocked = badges.filter((b) => b.on).length;
    const scr = $('#screen-profile');
    scr.innerHTML = `
      <header class="app-head"><div><p class="app-kicker">MY ARCHIVE · 我的</p><h1>我的与数据</h1></div></header>
      <div class="profile-hero">
        <div class="pf-top">
          <span class="pf-avatar">M</span>
          <div class="pf-name"><b>我的酒窖</b><span>本地藏宝人 · 已收藏 ${entries.length} 枚宝藏</span></div>
        </div>
        <div class="pf-level">
          <div class="pf-level-top"><span>Lv.${lv.level} · ${esc(lv.title)}</span><b>${lv.xp} / ${lv.next} 藏宝值</b></div>
          <div class="pf-bar"><i style="width:${lv.pct}%"></i></div>
        </div>
      </div>
      <div class="stat-grid" style="margin-bottom:11px">
        <div class="stat-cell"><strong>${entries.length}</strong><span>宝藏</span></div>
        <div class="stat-cell"><strong>${regionStats().length}</strong><span>产区</span></div>
        <div class="stat-cell"><strong>${grapeStats().length}</strong><span>葡萄</span></div>
        <div class="stat-cell"><strong>${unlocked}</strong><span>徽章</span></div>
      </div>
      <div class="settings-card">
        <h3>${ic('lock')} 分享与隐私</h3>
        <p class="settings-desc">你的酒窖默认完全私密。下面两项会作为藏宝卡的默认值，每次生成前仍可调整。</p>
        <label class="pref-row">
          <span><b>隐藏价格</b><small>藏宝卡不会显示入手价</small></span>
          <span class="switch"><input type="checkbox" data-pref="hidePrice" ${state.store.prefs.hidePrice ? 'checked' : ''} aria-label="默认隐藏价格"><span></span></span>
        </label>
        <label class="pref-row">
          <span><b>隐藏精确位置</b><small>只露出地点中“ · ”之前的城市或“私人地点”</small></span>
          <span class="switch"><input type="checkbox" data-pref="hideLocation" ${state.store.prefs.hideLocation ? 'checked' : ''} aria-label="默认隐藏精确位置"><span></span></span>
        </label>
      </div>
      <div class="sec-head"><h3>数据与备份</h3><span>只属于这台设备</span></div>
      <div class="data-actions">
        <button type="button" class="data-btn" data-action="export-backup">${ic('download')} 导出备份</button>
        <button type="button" class="data-btn" data-action="import-backup">${ic('upload')} 导入备份</button>
      </div>
      <button type="button" class="data-btn danger" data-action="clear-data" style="width:100%;margin-bottom:12px">${ic('trash')} 清空酒窖</button>
      <div class="about-block">
        <b>本地优先 · 无账号 · 无服务器</b><br>
        文字记录保存在当前浏览器的 localStorage，照片会先压缩再保存在 IndexedDB。换设备、换浏览器或清除站点数据不会自动同步，请定期导出备份。<br>
        酒标自动预填写由本机 OCR 完成，照片不会上传；首次识读需联网从 CDN 下载识别模型，结果只是草稿，任何字段都可手工修改。<br>
        导入备份会按记录 ID 合并；删除、清空与清除站点数据不可撤销。
        ${state.dbAvailable ? '' : '<br><b>当前浏览器无法使用照片数据库，照片只在本次打开期间有效。</b>'}
      </div>
      <p class="app-version">My Cellar · standalone app v1.1 · 单文件 HTML<br>酒标识别与预填写只是辅助，最终内容由你确认后保存。</p>`;
  }

  function renderAll() {
    renderCellar();
    renderPassport();
    renderShareTab();
    renderProfile();
  }

  function showTab(tab) {
    if (!['cellar', 'passport', 'share', 'profile'].includes(tab)) return;
    state.currentTab = tab;
    $$('.screen').forEach((s) => s.classList.toggle('active', s.dataset.screen === tab));
    $$('.tab-btn', tabbar).forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    hideToast();
    if (tab === 'cellar') renderCellar();
    if (tab === 'passport') renderPassport();
    if (tab === 'share') renderShareTab();
    if (tab === 'profile') renderProfile();
    const screen = $(`.screen[data-screen="${tab}"]`);
    if (screen) screen.scrollTop = 0;
  }

  /* =========================================================
     Detail
     ========================================================= */
  const TASTE_SCHEMES = {
    red: [
      {key: 'acidity', label: '酸度', opts: ['低', '中', '高']},
      {key: 'tannins', label: '单宁', opts: ['轻', '中', '厚']},
      {key: 'body', label: '酒体', opts: ['轻', '中', '满']}
    ],
    white: [
      {key: 'acidity', label: '酸度', opts: ['低', '中', '高']},
      {key: 'sweetness', label: '甜度', opts: ['干', '半', '甜']},
      {key: 'body', label: '酒体', opts: ['轻', '中', '满']}
    ]
  };
  const tasteScheme = (type) => ['red', 'fortified', 'orange'].includes(type) ? TASTE_SCHEMES.red : TASTE_SCHEMES.white;
  function starsText(rating) {
    if (!rating) return '<span class="unrated-detail">还没有打分</span>';
    const pct = clamp(Number(rating) / 5 * 100, 0, 100);
    return `<span class="star-rating" aria-hidden="true"><span class="sr-base">★★★★★</span><span class="sr-fill" style="width:${pct}%">★★★★★</span></span><b>${Number(rating).toFixed(1)}</b>`;
  }
  function tasteCardHTML(e) {
    const scheme = tasteScheme(e.wineType).filter((r) => e.taste && e.taste[r.key] > 0);
    if (!scheme.length) return '';
    return `<div class="taste-card" aria-label="口感印象">${scheme.map((r) => {
      const val = Number(e.taste[r.key]);
      return `<div class="taste-row"><span>${r.label}</span><div class="tr-dots" aria-hidden="true">${[1, 2, 3].map((n) => `<i class="${n <= val ? 'on' : ''}"></i>`).join('')}</div></div>`;
    }).join('')}</div>`;
  }
  function contextCardHTML(e) {
    const item = (label, value, cls = '') => `<div class="context-item ${cls}"><small>${label}</small><strong class="${value ? '' : 'ctx-missing'}">${esc(value || '待补全')}</strong></div>`;
    return `<div class="context-card">
      <div class="context-head"><h3>这一瓶的现场</h3><button type="button" class="context-edit" data-action="edit-entry">${ic('edit')} 修改</button></div>
      <div class="context-grid">
        ${item('喝到这瓶酒的时间', whenText(e))}
        ${item('当时场合', e.occasion)}
        ${item('配餐内容', e.pairing, 'pairing')}
        ${item('醒酒方式', e.decanting)}
      </div>
    </div>`;
  }
  function detailHTML(e) {
    const photo = photoFor(e);
    const s = typeStyle(e.wineType);
    const shortRegion = e.region.length > 10 ? e.region.slice(0, 9) + '…' : e.region;
    const stamp = e.region ? `<span class="da-stamp"><small>${esc(e.country || 'TERROIR')}</small><strong>${esc(shortRegion)}</strong><em>FOUND</em></span>` : '';
    const visual = photo
      ? `<img src="${esc(photo)}" alt="${esc(e.name)} 的酒标照片" style="${photoViewCSS(e.photoView)}">`
      : `<span class="detail-ring"></span><span class="detail-glyph">${esc(firstGlyph(e.name))}</span><span class="detail-kind">${esc(typeLabel(e.wineType))}</span>`;
    const sub = [e.vintage, typeLabel(e.wineType), e.region, e.country].filter(Boolean).join(' · ');
    const tags = e.tags.length ? `<div class="detail-tags">${e.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>` : '';
    const quote = e.note
      ? `<p class="detail-quote">${esc(e.note)}</p>`
      : `<p class="detail-quote empty">这一瓶还没有留下品鉴短句。点右上角编辑，补一句给未来的自己。</p>`;
    const identity = `<div class="identity-card">
      <div class="ic-title"><h3>酒款身份卡</h3><span>${ic('edit')} 由你确认并保存</span></div>
      <div class="ic-grid">
        <div class="ic-item"><small>酒庄 / 生产商</small><strong>${esc(e.maker || '未记录')}</strong></div>
        <div class="ic-item"><small>酒款类型</small><strong>${esc(typeLabel(e.wineType))}</strong></div>
        <div class="ic-item"><small>葡萄品种</small><strong>${esc(e.grape || '未记录')}</strong></div>
        <div class="ic-item"><small>产区 / 国家</small><strong>${esc([e.region, e.country].filter(Boolean).join('，') || '未记录')}</strong></div>
        <div class="ic-item"><small>年份</small><strong>${esc(e.vintage || '未记录')}</strong></div>
        <div class="ic-item"><small>酒精度</small><strong>${esc(e.abv || '未记录')}</strong></div>
        <div class="ic-item"><small>入手价 <span style="font-weight:400;color:#A39082">仅自己可见</span></small><strong>${e.price !== null ? '¥ ' + esc(formatPrice(e.price)) : '未记录'}</strong></div>
        <div class="ic-item"><small>地点 / 场所</small><strong>${esc(e.place || '未记录')}</strong></div>
      </div>
    </div>`;
    return `<div class="detail-page">
      <div class="overlay-head">
        <button type="button" class="round-btn" data-action="close-detail" aria-label="返回">${ic('back')}</button>
        <div class="oh-title"><small>PRIVATE TREASURE</small><span>No. ${padNo(e.no)} · 品鉴记录</span></div>
        <div class="head-actions">
          <button type="button" class="round-btn" data-action="edit-entry" aria-label="编辑这瓶酒">${ic('edit')}</button>
          <button type="button" class="round-btn" data-action="share-entry" aria-label="生成藏宝卡">${ic('share')}</button>
        </div>
      </div>
      <div class="detail-visual" style="${artStyle(e.wineType)}">
        ${visual}
        <span class="da-no">${ic('sparkle')} No. ${padNo(e.no)}</span>
        ${stamp}
      </div>
      <div class="detail-title">
        <p class="dt-maker">${esc(e.maker || 'PRIVATE CELLAR')}</p>
        <h2>${esc(e.name)}</h2>
        <p class="dt-sub">${esc(sub)}</p>
        <div class="dt-rating">${starsText(e.rating)}</div>
      </div>
      <div class="detail-meta">
        <span>${ic('clock')} ${esc(whenText(e))}</span>
        ${e.place ? `<span>${ic('pin')} ${esc(e.place)}</span>` : ''}
      </div>
      ${quote}
      ${contextCardHTML(e)}
      ${tags}
      ${tasteCardHTML(e)}
      ${identity}
      <div class="detail-actions">
        <button type="button" class="btn-primary" data-action="share-entry">${ic('share')} 生成藏宝卡</button>
        <button type="button" class="btn-ghost" data-action="edit-entry">${ic('edit')} 编辑</button>
      </div>
      <button type="button" class="detail-danger" data-action="delete-entry">${ic('trash')} 删除这瓶酒</button>
      <p class="detail-footnote">${ic('lock')} 分享前可隐藏价格与精确位置，由你决定</p>
    </div>`;
  }
  function openDetail(id) {
    const e = getEntry(id);
    if (!e) return;
    hideToast();
    detailEntryId = id;
    detailOverlay.innerHTML = detailHTML(e);
    detailOverlay.scrollTop = 0;
    detailOverlay.classList.add('open');
    detailOverlay.setAttribute('aria-hidden', 'false');
  }
  function closeDetail() {
    detailOverlay.classList.remove('open');
    detailOverlay.setAttribute('aria-hidden', 'true');
    detailOverlay.innerHTML = '';
    detailEntryId = null;
  }
  async function deleteEntry(id) {
    const e = getEntry(id);
    if (!e) return;
    if (!window.confirm(`删除「${e.name}」这瓶酒的记录和照片？此操作不可撤销。`)) return;
    state.store.entries = state.store.entries.filter((x) => x.id !== id);
    const oldPhoto = e.photoId;
    if (oldPhoto && !state.store.entries.some((x) => x.photoId === oldPhoto)) {
      state.photos.delete(oldPhoto);
      try { await dbDeletePhoto(oldPhoto); } catch (err) { /* photo may already be unavailable */ }
    }
    persistStore();
    closeDetail();
    if (state.sharePickId === id) state.sharePickId = null;
    if (state.guessForId === id) { state.guessLink = ''; state.guessForId = null; }
    renderAll();
    showTab(state.currentTab === 'share' ? 'share' : state.currentTab);
    showToast('已删除这瓶酒的记录与照片');
  }

  /* =========================================================
     Editor
     ========================================================= */
  function blankDraft() {
    return {
      name: '', maker: '', vintage: '', wineType: 'red', grape: '', region: '', country: '', abv: '', price: '',
      note: '', tags: [], rating: 0,
      taste: {acidity: 0, tannins: 0, sweetness: 0, body: 0},
      date: todayInput(), time: nowTime(), place: '', occasion: '', pairing: '', decanting: '',
      photoView: defaultPhotoView()
    };
  }
  function choiceOptions(list, selected) {
    const value = norm(selected);
    const opts = value && !list.includes(value) ? [value, ...list] : list;
    return `<option value="">请选择</option>${opts.map((v) => `<option value="${esc(v)}"${v === value ? ' selected' : ''}>${esc(v)}</option>`).join('')}`;
  }
  function photoAreaHTML() {
    if (editor.draftPhoto) {
      const v = normalizePhotoView(editor.draft.photoView);
      const zoomPct = Math.round(v.zoom * 100);
      return `<div class="photo-preview" id="photoStage" data-photo-stage aria-label="酒标照片取景框">
          <img class="photo-view-img" src="${esc(editor.draftPhoto.dataUrl)}" alt="酒标照片预览" draggable="false" style="${photoViewCSS(v)}">
          <span class="photo-badge">${ic('image')} 拖动照片调整酒标位置</span>
        </div>
        <div class="photo-controls">
          <label class="zoom-control"><span>缩放</span><input type="range" id="photoZoom" min="100" max="260" step="1" value="${zoomPct}" aria-label="酒标照片缩放比例"><b id="photoZoomLabel">${zoomPct}%</b></label>
          <button type="button" class="btn-photo reset" data-action="reset-photo-view">${ic('refresh')} 复位</button>
        </div>
        <div class="photo-actions">
          <button type="button" class="btn-photo" data-action="pick-camera">${ic('camera')} 重新拍摄</button>
          <button type="button" class="btn-photo" data-action="pick-gallery">${ic('image')} 换一张</button>
          <button type="button" class="btn-photo remove" data-action="remove-photo">${ic('close')} 移除照片</button>
        </div>
        <div class="ocr-panel" id="ocrPanel" data-ocr-status="${esc(editor.ocr.status)}">${ocrPanelHTML()}</div>`;
    }
    return `<div class="photo-drop">
        <div class="pd-icon">${ic('camera')}</div>
        <b>拍下酒标、选一张，或把照片拖到这里</b>
        <small>桌面端可直接拖入图片文件。照片会在本机压缩并保存，不会上传；添加后还可自动识读酒标、预填空白项。</small>
        <div class="photo-actions" style="justify-content:center">
          <button type="button" class="btn-photo" data-action="pick-camera">${ic('camera')} 拍照</button>
          <button type="button" class="btn-photo" data-action="pick-gallery">${ic('image')} 从相册选择</button>
        </div>
      </div>`;
  }
  function renderEditor() {
    if (!editor) return;
    photoDrag = null;
    const d = editor.draft;
    const before = $('#editorScroll');
    const prevScroll = before ? before.scrollTop : 0;
    const scheme = tasteScheme(d.wineType);
    const isNew = editor.mode === 'new';
    editorOverlay.innerHTML = `<div class="editor-page">
      <div class="editor-head">
        <button type="button" class="round-btn" data-action="close-editor" aria-label="${isNew ? '取消记录' : '取消编辑'}">${ic('back')}</button>
        <div class="oh-title"><small>${isNew ? 'NEW TASTING NOTE' : 'EDIT TASTING NOTE'}</small><span>${isNew ? '记下一瓶酒' : '编辑品鉴记录'}</span></div>
        <span style="width:36px;flex:none"></span>
      </div>
      <div class="editor-scroll" id="editorScroll">
        <form id="entryForm" novalidate autocomplete="off">
          ${editor.error ? `<p class="editor-error">${esc(editor.error)}</p>` : ''}
          <section class="form-card">
            <div class="form-card-head"><h2 class="form-card-title"><span class="num">1</span>酒标照片</h2><small>可选 · 只保存在本机</small></div>
            ${photoAreaHTML()}
          </section>
          <section class="form-card">
            <div class="form-card-head"><h2 class="form-card-title"><span class="num">2</span>酒款身份</h2><small><b style="color:#B36D4B">*</b> 为必填</small></div>
            <label class="form-field"><span>酒款名称 <b>*</b></span><input class="input" type="text" data-field="name" maxlength="100" value="${esc(d.name)}" placeholder="例：Clos des Secrets" autocomplete="off"></label>
            <div class="form-grid">
              <label class="form-field"><span>酒庄 / 生产商</span><input class="input" type="text" data-field="maker" maxlength="100" value="${esc(d.maker)}" placeholder="例：Domaine des Secrets" autocomplete="off"></label>
              <label class="form-field"><span>年份</span><input class="input" type="text" data-field="vintage" maxlength="20" value="${esc(d.vintage)}" placeholder="例：2019 或 NV" autocomplete="off"></label>
            </div>
            <div class="form-field"><span>类型</span><div class="type-chips">${TYPES.map((t) => `<button type="button" class="type-chip${d.wineType === t.id ? ' on' : ''}" data-type="${t.id}" aria-pressed="${d.wineType === t.id}">${esc(t.label)}</button>`).join('')}</div></div>
            <div class="form-grid">
              <label class="form-field"><span>葡萄品种</span><input class="input" type="text" data-field="grape" list="grapeHints" maxlength="120" value="${esc(d.grape)}" placeholder="例：黑皮诺 / Pinot Noir" autocomplete="off"></label>
              <label class="form-field"><span>产区</span><input class="input" type="text" data-field="region" list="regionHints" maxlength="100" value="${esc(d.region)}" placeholder="例：勃艮第 / Burgundy" autocomplete="off"></label>
            </div>
            <div class="form-grid three">
              <label class="form-field"><span>国家</span><input class="input" type="text" data-field="country" list="countryHints" maxlength="60" value="${esc(d.country)}" placeholder="例：法国" autocomplete="off"></label>
              <label class="form-field"><span>酒精度</span><input class="input" type="text" data-field="abv" maxlength="20" value="${esc(d.abv)}" placeholder="例：13.5%" autocomplete="off"></label>
              <label class="form-field"><span>入手价</span><input class="input" type="number" data-field="price" min="0" step="0.01" inputmode="decimal" value="${esc(d.price)}" placeholder="元 · 可选"></label>
            </div>
          </section>
          <section class="form-card">
            <div class="form-card-head"><h2 class="form-card-title"><span class="num">3</span>品鉴笔记</h2><small>都可不填</small></div>
            <div class="form-field">
              <span>风味线索 <em>点选你确实尝到的，可多选</em></span>
              <div class="tag-cloud">${FLAVOR_TAGS.map((tag) => `<button type="button" class="note-tag${d.tags.includes(tag) ? ' selected' : ''}" data-tag="${esc(tag)}" aria-pressed="${d.tags.includes(tag)}">${esc(tag)}</button>`).join('')}</div>
              <div class="custom-tag-row">
                <input class="input" type="text" id="customTagInput" maxlength="12" placeholder="自定义风味标签…" autocomplete="off" aria-label="自定义风味标签">
                <button type="button" class="btn-ghost" data-action="add-custom-tag">添加</button>
              </div>
            </div>
            <div class="form-field">
              <span>口感印象 <em>凭直觉，再点一次可取消</em></span>
              <div class="taste-rows">${scheme.map((k) => `<div class="taste-edit-row"><span>${k.label}</span><div class="te-btns">${k.opts.map((opt, i) => `<button type="button" class="te-btn${d.taste[k.key] === i + 1 ? ' on' : ''}" data-taste="${k.key}" data-value="${i + 1}" aria-pressed="${d.taste[k.key] === i + 1}">${opt}</button>`).join('')}</div></div>`).join('')}</div>
            </div>
            <div class="form-field">
              <span>这瓶值得几颗星？ <em>可选</em></span>
              <div class="rating-row">
                <div class="rating-input" role="group" aria-label="评分">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="star-btn${n <= d.rating ? ' on' : ''}" data-star="${n}" aria-label="${n} 星">${ic('star', 'fill')}</button>`).join('')}</div>
                <span class="rating-word" id="ratingWord">${RATING_WORDS[d.rating] || RATING_WORDS[0]}</span>
              </div>
            </div>
            <label class="form-field"><span>留一句给未来的自己 <em>可选</em></span><textarea class="textarea" data-field="note" maxlength="240" placeholder="例：像在雨后的森林里散步…">${esc(d.note)}</textarea></label>
            <div class="note-help"><span>写下你当时真实的感受，以后还能修改</span><span id="noteCount">${d.note.length}/240</span></div>
          </section>
          <section class="form-card">
            <div class="form-card-head"><h2 class="form-card-title"><span class="num">4</span>这一瓶的现场</h2><small>可选 · 以后还能补</small></div>
            <div class="form-grid">
              <label class="form-field"><span>日期</span><input class="input" type="date" data-field="date" value="${esc(d.date)}"></label>
              <label class="form-field"><span>时刻</span><input class="input" type="time" data-field="time" value="${esc(d.time)}"></label>
            </div>
            <div class="form-grid">
              <label class="form-field"><span>什么场合</span><select class="input" data-field="occasion">${choiceOptions(OCCASIONS, d.occasion)}</select></label>
              <label class="form-field"><span>醒酒方式</span><select class="input" data-field="decanting">${choiceOptions(DECANTS, d.decanting)}</select></label>
            </div>
            <label class="form-field"><span>配餐内容</span><input class="input" type="text" data-field="pairing" maxlength="160" value="${esc(d.pairing)}" placeholder="例：炭烤羊排、迷迭香土豆" autocomplete="off"></label>
            <label class="form-field"><span>地点 / 场所 <em>默认仅私人可见</em></span><input class="input" type="text" data-field="place" maxlength="100" value="${esc(d.place)}" placeholder="例：上海 · 梧桐小馆 / 家" autocomplete="off"></label>
          </section>
        </form>
      </div>
      <div class="editor-footer">
        <button type="button" class="btn-primary" data-action="save-entry" ${editor.busy ? 'disabled' : ''}>${ic('check')} ${editor.busy ? '保存中…' : (isNew ? '保存到酒窖' : '保存修改')}</button>
        <p class="editor-required-hint">记录保存在当前浏览器，不会上传到服务器</p>
      </div>
      <div class="drop-veil">${ic('upload')}<span>松开即可使用这张酒标照片</span></div>
    </div>`;
    editorOverlay.classList.add('open');
    editorOverlay.setAttribute('aria-hidden', 'false');
    const sc = $('#editorScroll');
    if (sc) sc.scrollTop = prevScroll;
  }

  function openEditor(mode = 'new', entryId = null) {
    hideToast();
    if (mode === 'edit') {
      const e = getEntry(entryId || detailEntryId);
      if (!e) return;
      const photo = photoFor(e);
      editor = {
        mode: 'edit',
        entryId: e.id,
        returnTo: detailOverlay.classList.contains('open') ? 'detail' : 'cellar',
        originalPhotoId: e.photoId || null,
        draftPhoto: photo && e.photoId ? {id: e.photoId, dataUrl: photo} : null,
        busy: false,
        error: '',
        ocr: initialOcrState(),
        typeTouched: true,
        draft: {
          name: e.name, maker: e.maker, vintage: e.vintage, wineType: e.wineType, grape: e.grape, region: e.region,
          country: e.country, abv: e.abv, price: e.price === null ? '' : String(e.price),
          note: e.note, tags: [...e.tags], rating: e.rating || 0,
          taste: {acidity: e.taste.acidity, tannins: e.taste.tannins, sweetness: e.taste.sweetness, body: e.taste.body},
          date: e.date, time: e.time, place: e.place, occasion: e.occasion, pairing: e.pairing, decanting: e.decanting,
          photoView: normalizePhotoView(e.photoView)
        }
      };
    } else {
      editor = {
        mode: 'new', entryId: null, returnTo: state.currentTab, originalPhotoId: null, draftPhoto: null,
        busy: false, error: '', typeTouched: false, ocr: initialOcrState(), draft: blankDraft()
      };
    }
    renderEditor();
  }
  function closeEditor() {
    photoDrag = null;
    editor = null;
    editorOverlay.classList.remove('open');
    editorOverlay.setAttribute('aria-hidden', 'true');
    editorOverlay.innerHTML = '';
  }
  function syncEditorField(t) {
    if (!editor || !t || !t.dataset) return;
    const field = t.dataset.field;
    if (!field) return;
    editor.draft[field] = t.value;
    if (t.classList) t.classList.remove('ocr-filled');
    if (field === 'note') {
      const c = $('#noteCount');
      if (c) c.textContent = `${t.value.length}/240`;
    }
  }
  function addCustomTag() {
    if (!editor) return;
    const input = $('#customTagInput');
    if (!input) return;
    const val = input.value.trim().slice(0, 12);
    if (!val) { input.focus(); return; }
    if (!editor.draft.tags.includes(val)) {
      if (editor.draft.tags.length >= 30) { showToast('风味标签最多 30 个'); return; }
      editor.draft.tags.push(val);
    }
    editor.error = '';
    renderEditor();
  }
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Image load failed'));
      img.src = src;
    });
  }

  /* ---------- OCR: load a local worker, read the framed label, prefill blanks ---------- */
  function initialOcrState() {
    return {status: 'idle', progress: 0, stage: '', fields: [], message: '', rawText: '', runId: 0, detected: 0};
  }
  function loadOcrScript(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-ocr-lib]');
      if (existing && window.Tesseract) { resolve(); return; }
      if (existing) existing.remove();
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.dataset.ocrLib = '1';
      s.onload = () => resolve();
      s.onerror = () => { s.remove(); reject(new Error('OCR script failed to load')); };
      document.head.appendChild(s);
    });
  }
  async function getOcrWorker() {
    if (ocrWorkerPromise) return ocrWorkerPromise;
    ocrWorkerPromise = (async () => {
      if (!window.Tesseract) await loadOcrScript(OCR_SCRIPT_URL);
      if (!window.Tesseract) throw new Error('OCR library unavailable');
      const worker = await window.Tesseract.createWorker(['eng', 'chi_sim'], 1, {
        langPath: OCR_LANG_PATH,
        logger: (m) => { if (ocrLogSink) ocrLogSink(m); },
        errorHandler: (err) => { console.warn('OCR worker:', err && err.message ? err.message : err); }
      });
      await worker.setParameters({tessedit_pageseg_mode: '11'});
      return worker;
    })();
    try { return await ocrWorkerPromise; }
    catch (err) { ocrWorkerPromise = null; throw err; }
  }
  function withOcrTimeout(promise, ms, message) {
    return new Promise((resolve, reject) => {
      let done = false;
      const timer = setTimeout(() => { if (!done) { done = true; reject(new Error(message)); } }, ms);
      Promise.resolve(promise).then(
        (value) => { if (!done) { done = true; clearTimeout(timer); resolve(value); } },
        (err) => { if (!done) { done = true; clearTimeout(timer); reject(err); } }
      );
    });
  }
  async function prepareOcrImage(dataUrl, view) {
    const img = await loadImage(dataUrl);
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const W = 2400;
    const H = Math.round(W / OCR_VIEW_ASPECT);
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#F4EBDD';
    ctx.fillRect(0, 0, W, H);
    const v = normalizePhotoView(view);
    const base = Math.max(W / iw, H / ih);
    const dw = iw * base * v.zoom;
    const dh = ih * base * v.zoom;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, v.x * (W - dw), v.y * (H - dh), dw, dh);
    return canvas.toDataURL('image/jpeg', 0.94);
  }
  function ocrPanelHTML() {
    const o = editor.ocr;
    if (o.status === 'loading' || o.status === 'working') {
      const pct = Math.round(clamp(o.progress, 0, 0.99) * 100);
      return `<div class="ocr-top"><span class="ocr-spark">${ic('sparkle')}</span><b>${esc(o.stage || '正在准备自动识读…')}</b><span class="ocr-pct">${pct}%</span></div>
        <div class="ocr-bar"><i style="width:${pct}%"></i></div>
        <p class="ocr-note">首次会在本机下载中英文识别模型（需要联网）；照片本身不会离开这台设备。</p>`;
    }
    if (o.status === 'done') {
      const labels = (o.fields || []).map((f) => OCR_FIELD_LABELS[f]).filter(Boolean);
      const summary = labels.length
        ? `已根据酒标预填：${labels.map((label) => `<span>${esc(label)}</span>`).join('')}`
        : (o.detected ? '已识读完成，但对应的身份字段已有内容，未覆盖你的填写。' : '没有从这张酒标中提取到可用的信息，请手动填写。');
      return `<div class="ocr-top"><span class="ocr-spark">${ic('sparkle')}</span><b>酒标识读完成</b><button type="button" class="ocr-retry" data-action="ocr-run">重新识读</button></div>
        <p class="ocr-result">${summary}</p>
        <p class="ocr-note">识读结果只是草稿：请核对，并可随时直接修改任何字段。调整取景后可重新识读。</p>
        ${o.rawText ? `<details class="ocr-raw"><summary>查看识读到的文字</summary><pre>${esc(o.rawText)}</pre></details>` : ''}`;
    }
    if (o.status === 'error') {
      return `<div class="ocr-top"><span class="ocr-spark subtle">${ic('sparkle')}</span><b>自动识读暂不可用</b><button type="button" class="ocr-retry" data-action="ocr-run">再试一次</button></div>
        <p class="ocr-note">${esc(o.message || '请检查网络后重试；不影响手动填写。')}</p>`;
    }
    return `<div class="ocr-top"><span class="ocr-spark">${ic('sparkle')}</span><b>酒标自动预填写</b><button type="button" class="ocr-run" data-action="ocr-run">${ic('sparkle')} 识读酒标</button></div>
      <p class="ocr-note">可选择让本机从酒标照片识读酒名、酒庄、年份、葡萄、产区等信息，并只补全空白项；你随时可以手工修改。</p>`;
  }
  function updateOcrPanel() {
    if (!editor) return;
    const host = $('#ocrPanel');
    if (!host) return;
    host.dataset.ocrStatus = editor.ocr.status;
    host.innerHTML = ocrPanelHTML();
  }
  function ocrHandleProgress(ocrState, m, isCurrent) {
    if (!isCurrent()) return;
    const status = String(m.status || '');
    const p = clamp(Number(m.progress) || 0, 0, 1);
    let overall = ocrState.progress;
    let label = ocrState.stage;
    if (status.includes('recognizing text')) {
      overall = Math.max(ocrState.progress, 0.76 + p * 0.23);
      label = '正在识读酒标文字…';
      ocrState.status = 'working';
    } else if (status.includes('loading language')) {
      overall = Math.max(ocrState.progress, 0.28 + p * 0.30);
      label = '首次下载中英文识别模型…';
    } else if (status.includes('tesseract core') || status.includes('initializing tesseract')) {
      overall = Math.max(ocrState.progress, 0.08 + p * 0.18);
      label = '准备本机 OCR 引擎…';
    } else if (status.includes('initializing api')) {
      overall = Math.max(ocrState.progress, 0.60 + p * 0.12);
      label = '初始化识读引擎…';
    } else if (status.includes('loading script') || status.includes('loading tesseract')) {
      overall = Math.max(ocrState.progress, 0.05 + p * 0.04);
      label = '准备本机 OCR 引擎…';
    }
    if (status === 'recognizing text' && p >= 0.999) overall = Math.min(overall, 0.99);
    if (overall >= ocrState.progress) {
      ocrState.progress = overall;
      if (label) ocrState.stage = label;
    }
    const now = performance.now();
    if (!ocrState._lastPaint || now - ocrState._lastPaint > 90 || (status === 'recognizing text' && p >= 1)) {
      ocrState._lastPaint = now;
      updateOcrPanel();
    }
  }
  function applyOcrFields(fields, ocrState) {
    const applied = [];
    if (!editor) return applied;
    const limits = {name: 100, maker: 100, vintage: 20, grape: 120, region: 100, country: 60, abv: 20};
    for (const key of Object.keys(fields || {})) {
      const value = String(fields[key] || '').trim();
      if (!value) continue;
      if (key === 'wineType') {
        if (editor.typeTouched || !TYPE_LABEL[value] || editor.draft.wineType === value) continue;
        editor.draft.wineType = value;
        $$('#editorOverlay .type-chip').forEach((b) => {
          const on = b.dataset.type === value;
          b.classList.toggle('on', on);
          b.setAttribute('aria-pressed', String(on));
        });
        applied.push('wineType');
      } else if (limits[key]) {
        if (norm(editor.draft[key]) !== '') continue;
        editor.draft[key] = value.slice(0, limits[key]);
        const el = $(`#editorOverlay [data-field="${key}"]`);
        if (el) {
          el.value = editor.draft[key];
          el.classList.add('ocr-filled');
        }
        applied.push(key);
      }
    }
    if (norm(editor.draft.name) && editor.error) editor.error = '';
    return applied;
  }
  function runLabelOCR(targetEditor = editor) {
    if (!targetEditor || targetEditor !== editor || !editor.draftPhoto) return;
    const ocrState = editor.ocr;
    if (ocrState.status === 'loading' || ocrState.status === 'working') return;
    const photo = editor.draftPhoto;
    const photoId = photo.id;
    const view = normalizePhotoView(editor.draft.photoView);
    const runId = ++ocrRunSeq;
    Object.assign(ocrState, {status: 'loading', progress: 0.03, stage: '正在准备本机 OCR 引擎…', fields: [], message: '', rawText: '', runId, detected: 0});
    updateOcrPanel();
    const isCurrent = () => editor === targetEditor && targetEditor.ocr === ocrState && ocrState.runId === runId && targetEditor.draftPhoto && targetEditor.draftPhoto.id === photoId;
    const task = async () => {
      if (!isCurrent()) return;
      const sink = (m) => { if (isCurrent()) ocrHandleProgress(ocrState, m, isCurrent); };
      ocrLogSink = sink;
      try {
        const worker = await withOcrTimeout(getOcrWorker(), 90000, '识别引擎加载超时，请检查网络后重试。');
        if (!isCurrent()) return;
        ocrState.status = 'working';
        ocrState.stage = '正在识读酒标文字…';
        ocrState.progress = Math.max(ocrState.progress, 0.72);
        updateOcrPanel();
        const input = await prepareOcrImage(photo.dataUrl, view);
        if (!isCurrent()) return;
        const result = await withOcrTimeout(worker.recognize(input, {}, {text: true, blocks: true}), 90000, '酒标识读超时，请重试或手动填写。');
        if (!isCurrent()) return;
        const parsed = parseLabelTextData(result.data || {});
        const applied = applyOcrFields(parsed.fields, ocrState);
        ocrState.fields = applied;
        ocrState.rawText = parsed.rawText;
        ocrState.detected = Object.keys(parsed.fields).length;
        ocrState.status = 'done';
        ocrState.progress = 0.99;
        ocrState.stage = '';
        updateOcrPanel();
        if (applied.length) showToast(`已从酒标预填 ${applied.length} 项，请核对后修改`);
      } catch (err) {
        if (!isCurrent()) return;
        console.warn('Label OCR failed:', err && err.message ? err.message : err);
        ocrState.status = 'error';
        ocrState.stage = '';
        ocrState.message = '自动识读没有成功，可能是识别模型加载失败或网络中断。请检查网络后再试，手动填写不受影响。';
        updateOcrPanel();
      } finally {
        if (ocrLogSink === sink) ocrLogSink = null;
      }
    };
    ocrQueue = ocrQueue.then(task, task).catch((err) => { console.warn('OCR queue:', err); });
  }

  async function compressImage(file) {
    if (!file) throw new Error('No file');
    if (file.size > 35 * 1024 * 1024) throw new Error('Image too large');
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      if (!iw || !ih) throw new Error('Empty image');
      const scale = Math.min(1, 1400 / Math.max(iw, ih));
      const w = Math.max(1, Math.round(iw * scale));
      const h = Math.max(1, Math.round(ih * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#F6ECDC';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      return canvas.toDataURL('image/jpeg', 0.82);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  async function handlePhotoFile(file) {
    if (!editor || !file) return;
    const targetEditor = editor;
    editorOverlay.classList.remove('is-dragging');
    const looksImage = (file.type && file.type.startsWith('image/')) || /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.name || '');
    if (!looksImage) { showToast('请选择酒标照片（图片文件）'); return; }
    try {
      const dataUrl = await compressImage(file);
      if (!editor || editor !== targetEditor) return;
      editor.draftPhoto = {id: uid('p'), dataUrl};
      editor.draft.photoView = defaultPhotoView();
      editor.ocr = initialOcrState();
      photoDrag = null;
      editor.error = '';
      renderEditor();
      const shouldAuto = ['name', 'maker', 'vintage', 'grape', 'region', 'country', 'abv'].some((f) => !norm(editor.draft[f])) || !editor.typeTouched;
      showToast(shouldAuto ? '照片已添加，正在自动识读酒标…' : '照片已添加，可点“识读酒标”补全空白项');
      if (shouldAuto) runLabelOCR(editor);
    } catch (err) {
      showToast('这张照片无法读取，请换一张 JPG / PNG 图片');
    }
  }
  async function saveEditor() {
    if (!editor || editor.busy) return;
    const d = editor.draft;
    const name = norm(d.name);
    if (!name) {
      editor.error = '请先填写酒款名称，再保存这瓶酒。';
      renderEditor();
      const nameEl = $('[data-field="name"]', editorOverlay);
      if (nameEl) { nameEl.focus(); nameEl.scrollIntoView({block: 'center'}); }
      return;
    }
    let price = null;
    if (String(d.price ?? '').trim() !== '') {
      const n = Number(d.price);
      if (!Number.isFinite(n) || n < 0) {
        editor.error = '入手价请填写不小于 0 的数字，或留空。';
        renderEditor();
        return;
      }
      price = Math.round(n * 100) / 100;
    }
    editor.error = '';
    editor.busy = true;
    renderEditor();
    const wasEdit = editor.mode === 'edit';
    const target = wasEdit ? getEntry(editor.entryId) : null;
    if (wasEdit && !target) {
      editor.busy = false;
      editor.error = '找不到要编辑的记录。';
      renderEditor();
      return;
    }
    const now = Date.now();
    const oldPhotoId = editor.originalPhotoId;
    const newPhoto = editor.draftPhoto;
    const newPhotoId = newPhoto ? newPhoto.id : null;
    let photoProblem = false;
    if (newPhoto && !state.photos.has(newPhoto.id)) {
      state.photos.set(newPhoto.id, newPhoto.dataUrl);
      try { await dbPutPhoto({id: newPhoto.id, dataUrl: newPhoto.dataUrl, createdAt: now}); }
      catch (err) { photoProblem = true; }
    }
    const entry = target || {id: uid('e'), no: Math.max(0, ...state.store.entries.map((x) => Number(x.no) || 0)) + 1, createdAt: now};
    Object.assign(entry, {
      name: name.slice(0, 100),
      maker: norm(d.maker).slice(0, 100),
      vintage: norm(d.vintage).slice(0, 20),
      wineType: TYPE_LABEL[d.wineType] ? d.wineType : 'other',
      grape: norm(d.grape).slice(0, 120),
      region: norm(d.region).slice(0, 100),
      country: norm(d.country).slice(0, 60),
      abv: norm(d.abv).slice(0, 20),
      price,
      photoId: newPhotoId,
      photoView: normalizePhotoView(d.photoView),
      note: norm(d.note).slice(0, 500),
      tags: joinUnique((d.tags || []).map((t) => norm(t).slice(0, 24))).slice(0, 30),
      rating: d.rating ? clamp(Number(d.rating), 1, 5) : null,
      taste: {
        acidity: clampTaste(d.taste.acidity), tannins: clampTaste(d.taste.tannins),
        sweetness: clampTaste(d.taste.sweetness), body: clampTaste(d.taste.body)
      },
      date: /^\d{4}-\d{2}-\d{2}$/.test(String(d.date || '')) ? d.date : todayInput(),
      time: /^\d{2}:\d{2}$/.test(String(d.time || '')) ? d.time : '',
      place: norm(d.place).slice(0, 100),
      occasion: norm(d.occasion).slice(0, 40),
      pairing: norm(d.pairing).slice(0, 160),
      decanting: norm(d.decanting).slice(0, 40),
      updatedAt: now
    });
    if (!wasEdit) state.store.entries.push(entry);
    if (oldPhotoId && oldPhotoId !== newPhotoId) {
      state.photos.delete(oldPhotoId);
      try { await dbDeletePhoto(oldPhotoId); } catch (err) { /* ignore */ }
    }
    if (state.guessForId === entry.id) { state.guessLink = ''; state.guessForId = null; }
    const saved = persistStore();
    const savedId = entry.id;
    const returnTo = editor.returnTo;
    editor = null;
    editorOverlay.classList.remove('open');
    editorOverlay.setAttribute('aria-hidden', 'true');
    editorOverlay.innerHTML = '';
    renderAll();
    if (wasEdit && returnTo === 'detail') {
      openDetail(savedId);
      showToast('已保存修改');
    } else {
      closeDetail();
      showTab('cellar');
      showToast(photoProblem ? '已保存记录，但照片未能写入本地存储' : '已存入酒窖');
    }
    if (!saved) showToast('记录已更新，但浏览器存储不可用，刷新后可能丢失');
  }

  /* =========================================================
     Share poster (canvas → real downloadable image)
     ========================================================= */
  const FONT_SANS = '"Microsoft YaHei UI","Microsoft YaHei","PingFang SC",sans-serif';
  const FONT_SERIF = '"Palatino Linotype","Songti SC","STSong","SimSun",serif';
  const FONT_DISPLAY = '"Palatino Linotype","Book Antiqua",Georgia,serif';

  function rrPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }
  function truncateToWidth(ctx, text, maxWidth) {
    let t = String(text ?? '');
    if (ctx.measureText(t).width <= maxWidth) return t;
    while (t.length && ctx.measureText(t + '…').width > maxWidth) t = t.slice(0, -1);
    return t.trimEnd() + '…';
  }
  function wrapCanvasText(ctx, text, maxWidth, maxLines) {
    const normalized = String(text ?? '').replace(/\s+/g, ' ').trim();
    if (!normalized) return [];
    const tokens = normalized.match(/[\u3400-\u9fff]|[^\s\u3400-\u9fff]+|\s+/g) || [];
    const raw = [];
    let cur = '';
    for (const tok of tokens) {
      if (!cur && /^\s+$/.test(tok)) continue;
      if (ctx.measureText(cur + tok).width <= maxWidth) cur += tok;
      else {
        if (cur.trim()) raw.push(cur.trimEnd());
        cur = /^\s+$/.test(tok) ? '' : tok;
      }
    }
    if (cur.trim()) raw.push(cur.trimEnd());
    if (raw.length <= maxLines) return raw;
    const kept = raw.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (last.length && ctx.measureText(last + '…').width > maxWidth) last = last.slice(0, -1);
    kept[maxLines - 1] = last.replace(/[\s，。、,.;；:：]+$/g, '') + '…';
    return kept;
  }
  function drawCoverImage(ctx, img, x, y, w, h, r, view) {
    ctx.save();
    rrPath(ctx, x, y, w, h, r);
    ctx.clip();
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const v = normalizePhotoView(view);
    const base = Math.max(w / iw, h / ih);
    const dw = iw * base * v.zoom;
    const dh = ih * base * v.zoom;
    // Keep the chosen focal point of the photo at the matching point of the frame.
    ctx.drawImage(img, x + v.x * (w - dw), y + v.y * (h - dh), dw, dh);
    ctx.restore();
  }
  function drawFallbackBottle(ctx, x, y, w, h, style, entry) {
    const bg = ctx.createLinearGradient(x, y, x + w, y + h);
    bg.addColorStop(0, style.a);
    bg.addColorStop(1, style.b);
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
    const glow = ctx.createRadialGradient(x + w * .55, y + h * .44, 0, x + w * .55, y + h * .44, w * .46);
    glow.addColorStop(0, 'rgba(255,244,223,.2)');
    glow.addColorStop(1, 'rgba(255,244,223,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x, y, w, h);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,.15)';
    ctx.lineWidth = 2;
    [205, 262].forEach((r) => { ctx.beginPath(); ctx.arc(x + w * .5, y + h * .46, r, 0, Math.PI * 2); ctx.stroke(); });
    ctx.restore();
    const cx = x + w * .5;
    const top = y + 70;
    const bodyBottom = y + h - 70;
    const bodyW = 174;
    const neckW = 54;
    const neckEnd = top + 122;
    const shoulderEnd = neckEnd + 92;
    const capH = 50;
    const glass = ctx.createLinearGradient(cx - bodyW / 2, 0, cx + bodyW / 2, 0);
    glass.addColorStop(0, style.b);
    glass.addColorStop(.28, style.a);
    glass.addColorStop(.52, style.a);
    glass.addColorStop(.72, style.b);
    glass.addColorStop(1, '#0c0809');
    ctx.fillStyle = glass;
    rrPath(ctx, cx - neckW / 2, top, neckW, neckEnd - top + 22, 12);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - neckW / 2, neckEnd - 34);
    ctx.bezierCurveTo(cx - neckW / 2, neckEnd + 28, cx - bodyW / 2, neckEnd + 30, cx - bodyW / 2, shoulderEnd);
    ctx.lineTo(cx - bodyW / 2, bodyBottom - 34);
    ctx.quadraticCurveTo(cx - bodyW / 2, bodyBottom, cx - bodyW / 2 + 34, bodyBottom);
    ctx.lineTo(cx + bodyW / 2 - 34, bodyBottom);
    ctx.quadraticCurveTo(cx + bodyW / 2, bodyBottom, cx + bodyW / 2, bodyBottom - 34);
    ctx.lineTo(cx + bodyW / 2, shoulderEnd);
    ctx.bezierCurveTo(cx + bodyW / 2, neckEnd + 30, cx + neckW / 2, neckEnd + 28, cx + neckW / 2, neckEnd - 34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.08)';
    rrPath(ctx, cx - bodyW * .33, shoulderEnd + 10, 16, bodyBottom - shoulderEnd - 60, 8);
    ctx.fill();
    ctx.fillStyle = style.foil;
    rrPath(ctx, cx - neckW / 2 - 2, top, neckW + 4, capH, 10);
    ctx.fill();
    ctx.fillStyle = 'rgba(30,17,13,.24)';
    ctx.fillRect(cx - neckW / 2 + 2, top + capH - 4, neckW - 4, 3);
    const lw = bodyW - 34;
    const lh = 118;
    const lx = cx - lw / 2;
    const ly = shoulderEnd + 18;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.28)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 5;
    ctx.fillStyle = style.label;
    rrPath(ctx, lx, ly, lw, lh, 4);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = style.accent;
    ctx.fillRect(lx, ly, lw, 4);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = style.accent;
    ctx.font = `700 9px ${FONT_DISPLAY}`;
    ctx.fillText(truncateToWidth(ctx, (entry.maker || 'PRIVATE CELLAR').toUpperCase(), lw - 20), cx, ly + 23);
    ctx.fillStyle = style.ink;
    let fs = 25;
    ctx.font = `700 ${fs}px ${FONT_SERIF}`;
    let nameLines = wrapCanvasText(ctx, entry.name, lw - 18, 2);
    while (fs > 15 && nameLines.some((line) => ctx.measureText(line).width > lw - 18)) {
      fs -= 1;
      ctx.font = `700 ${fs}px ${FONT_SERIF}`;
      nameLines = wrapCanvasText(ctx, entry.name, lw - 18, 2);
    }
    const nameTop = ly + 50;
    nameLines.forEach((line, i) => ctx.fillText(line, cx, nameTop + i * (fs + 2)));
    ctx.fillStyle = style.accent;
    ctx.fillRect(cx - 16, ly + lh - 31, 32, 1.5);
    ctx.fillStyle = style.ink;
    ctx.font = `600 10.5px ${FONT_SANS}`;
    ctx.fillText([entry.vintage, typeLabel(entry.wineType)].filter(Boolean).join(' · '), cx, ly + lh - 14);
  }
  function maskedPlace(entry, prefs) {
    if (!entry.place) return '';
    if (!prefs.hideLocation) return entry.place;
    const parts = entry.place.split(/\s*[·•|｜]\s*/);
    return parts.length > 1 ? parts[0] : '私人地点';
  }
  function drawCanvasTags(ctx, tags, top) {
    if (!tags || !tags.length) return 0;
    ctx.save();
    ctx.font = `500 23px ${FONT_SANS}`;
    let items = tags.slice(0, 4).map((t) => truncateToWidth(ctx, t, 180));
    let widths = items.map((t) => Math.min(250, Math.ceil(ctx.measureText(t).width) + 40));
    const gap = 12;
    const totalWidth = (arr) => arr.reduce((a, b) => a + b, 0) + gap * Math.max(0, arr.length - 1);
    while (items.length && totalWidth(widths) > 936) { items.pop(); widths.pop(); }
    if (!items.length) { ctx.restore(); return 0; }
    let x = 540 - totalWidth(widths) / 2;
    for (let i = 0; i < items.length; i++) {
      const w = widths[i];
      rrPath(ctx, x, top, w, 44, 22);
      ctx.fillStyle = 'rgba(255,248,232,.075)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(236,201,146,.3)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#E5C38F';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(items[i], x + w / 2, top + 23);
      x += w + gap;
    }
    ctx.restore();
    return 44;
  }
  async function buildSharePoster(entry, prefs) {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1440;
    const ctx = canvas.getContext('2d');
    const style = typeStyle(entry.wineType);
    let g = ctx.createLinearGradient(0, 0, 1080, 1440);
    g.addColorStop(0, '#391522');
    g.addColorStop(.52, '#1E0D16');
    g.addColorStop(1, '#110C0E');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1080, 1440);
    const rg = ctx.createRadialGradient(860, 180, 0, 860, 180, 650);
    rg.addColorStop(0, 'rgba(177,84,96,.4)');
    rg.addColorStop(1, 'rgba(177,84,96,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, 1080, 1440);
    const dots = [[110,240,2],[240,380,1.5],[920,300,2],[970,520,1.5],[160,1010,1.5],[940,900,1.5],[880,1180,2],[90,700,1.2],[620,650,1.5],[760,180,1.3],[500,1330,1.2],[280,1330,1.4]];
    for (const [dx, dy, dr] of dots) {
      ctx.beginPath();
      ctx.arc(dx, dy, dr, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(244,214,165,.45)';
      ctx.fill();
    }
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#DAB57E';
    ctx.font = `600 26px ${FONT_DISPLAY}`;
    ctx.textAlign = 'left';
    ctx.fillText('MY CELLAR  ·  藏宝卡', 72, 92);
    ctx.textAlign = 'right';
    ctx.font = `600 24px ${FONT_DISPLAY}`;
    ctx.fillText(`TREASURE  No. ${padNo(entry.no)}`, 1008, 92);
    const px = 72, py = 134, pw = 936, ph = 512, pr = 30;
    const photo = photoFor(entry);
    ctx.save();
    rrPath(ctx, px, py, pw, ph, pr);
    ctx.clip();
    if (photo) {
      const img = await loadImage(photo);
      drawCoverImage(ctx, img, px, py, pw, ph, pr, entry.photoView);
    } else {
      drawFallbackBottle(ctx, px, py, pw, ph, style, entry);
    }
    ctx.restore();
    rrPath(ctx, px + 1, py + 1, pw - 2, ph - 2, pr);
    ctx.strokeStyle = 'rgba(235,199,141,.42)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#DAB57E';
    ctx.font = `600 24px ${FONT_SANS}`;
    const maker = (entry.maker || typeLabel(entry.wineType)).toUpperCase();
    let makerSize = 24;
    while (makerSize > 15 && ctx.measureText(maker).width > 920) { makerSize -= 1; ctx.font = `600 ${makerSize}px ${FONT_SANS}`; }
    ctx.fillText(maker, 540, 718);
    ctx.fillStyle = '#FFF2DD';
    ctx.font = `700 68px ${FONT_SERIF}`;
    const nameLines = wrapCanvasText(ctx, entry.name, 936, 2);
    const nameTop = 802;
    nameLines.forEach((line, i) => ctx.fillText(line, 540, nameTop + i * 78));
    const nameBottom = nameTop + Math.max(0, nameLines.length - 1) * 78;
    const subY = nameBottom + 58;
    ctx.fillStyle = 'rgba(255,240,215,.64)';
    ctx.font = `400 26px ${FONT_SANS}`;
    const sub = [entry.vintage, typeLabel(entry.wineType), entry.region, entry.country].filter(Boolean).join('  ·  ');
    ctx.fillText(truncateToWidth(ctx, sub, 920), 540, subY);
    const dividerY = subY + 43;
    const dl = ctx.createLinearGradient(72, 0, 1008, 0);
    dl.addColorStop(0, 'rgba(236,199,141,0)');
    dl.addColorStop(.5, 'rgba(236,199,141,.35)');
    dl.addColorStop(1, 'rgba(236,199,141,0)');
    ctx.strokeStyle = dl;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(72, dividerY);
    ctx.lineTo(1008, dividerY);
    ctx.stroke();
    ctx.fillStyle = '#CFA76F';
    ctx.font = `600 17px ${FONT_DISPLAY}`;
    ctx.fillText('TASTING MEMORY', 540, dividerY + 31);
    const quote = entry.note ? `“${entry.note}”` : '这一瓶，值得记一笔。';
    ctx.font = `400 34px ${FONT_SERIF}`;
    ctx.fillStyle = '#FFF0DB';
    const qLines = wrapCanvasText(ctx, quote, 900, 3);
    const qTop = dividerY + 87;
    qLines.forEach((line, i) => ctx.fillText(line, 540, qTop + i * 54));
    const qBottom = qTop + Math.max(0, qLines.length - 1) * 54;
    const tagTop = qBottom + 34;
    const tags = (entry.tags && entry.tags.length ? entry.tags : [typeLabel(entry.wineType), entry.region].filter(Boolean));
    const tagH = drawCanvasTags(ctx, tags, tagTop);
    // bottom rule and metadata
    const bottomRule = Math.max(1258, tagTop + tagH + 30);
    ctx.strokeStyle = 'rgba(236,199,141,.2)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(72, bottomRule);
    ctx.lineTo(1008, bottomRule);
    ctx.stroke();
    const place = maskedPlace(entry, prefs);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#CFA76F';
    ctx.font = `600 21px ${FONT_SANS}`;
    ctx.fillText('ENCOUNTERED  ·  相遇', 72, bottomRule + 42);
    ctx.fillStyle = 'rgba(255,240,215,.78)';
    ctx.font = `400 28px ${FONT_SANS}`;
    ctx.fillText(truncateToWidth(ctx, [prettyDate(entry.date), place].filter(Boolean).join(' · '), 770), 72, bottomRule + 82);
    if (!prefs.hidePrice && entry.price !== null) {
      ctx.fillStyle = 'rgba(255,240,215,.58)';
      ctx.font = `400 24px ${FONT_SANS}`;
      ctx.fillText(`入手价  ¥ ${formatPrice(entry.price)}`, 72, bottomRule + 122);
    }
    // wax seal
    const sealX = 972;
    const sealY = bottomRule + 70;
    ctx.beginPath();
    ctx.arc(sealX, sealY, 55, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(42,18,27,.45)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(237,199,139,.72)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sealX, sealY, 48, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(237,199,139,.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#D1AE79';
    ctx.font = `700 10px ${FONT_DISPLAY}`;
    ctx.fillText('MY CELLAR', sealX, sealY - 22);
    ctx.fillStyle = '#EDD09A';
    ctx.font = `700 25px ${FONT_SERIF}`;
    ctx.fillText('珍藏', sealX, sealY + 8);
    ctx.fillStyle = '#D1AE79';
    ctx.font = `600 15px ${FONT_DISPLAY}`;
    ctx.fillText(entry.vintage || 'NV', sealX, sealY + 29);
    // double foil frame
    rrPath(ctx, 30, 30, 1020, 1380, 38);
    ctx.strokeStyle = 'rgba(233,192,126,.46)';
    ctx.lineWidth = 2;
    ctx.stroke();
    rrPath(ctx, 43, 43, 994, 1354, 29);
    ctx.strokeStyle = 'rgba(233,192,126,.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
    return canvas;
  }
  function dataUrlToBlob(dataUrl) {
    const parts = String(dataUrl).split(',');
    const mime = /data:([^;]+)/.exec(parts[0]);
    const bin = atob(parts[1] || '');
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], {type: mime ? mime[1] : 'image/jpeg'});
  }
  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  function safeFilename(text) {
    return String(text || 'treasure').replace(/[\\/:*?"<>|\s]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'treasure';
  }
  function nativeShareSupported() {
    try {
      if (!navigator.share || !navigator.canShare || typeof File !== 'function') return false;
      const f = new File(['x'], 'x.jpg', {type: 'image/jpeg'});
      return navigator.canShare({files: [f]});
    } catch (err) { return false; }
  }
  function openShare(entryId) {
    const e = getEntry(entryId);
    if (!e) return;
    hideToast();
    state.shareEntryId = entryId;
    state.sharePosterDataUrl = '';
    state.sharePosterToken += 1;
    const canNative = nativeShareSupported();
    shareOverlay.innerHTML = `<div class="share-page">
      <div class="share-top">
        <button type="button" class="round-btn on-dark" data-action="close-share" aria-label="关闭">${ic('back')}</button>
        <div class="share-title"><small>SHARE YOUR TREASURE</small><b>藏宝卡</b></div>
        <button type="button" class="round-btn on-dark" data-action="close-share" aria-label="关闭藏宝卡">${ic('close')}</button>
      </div>
      <div class="poster-frame">
        <img id="posterPreview" alt="${esc(e.name)} 的藏宝卡预览" hidden>
        <div class="poster-loading" id="posterLoading">正在生成海报…</div>
      </div>
      <div class="share-controls">
        <label class="share-toggle"><div><b>隐藏价格</b><small>藏宝卡不显示入手价</small></div><span class="switch"><input type="checkbox" data-pref="hidePrice" ${state.store.prefs.hidePrice ? 'checked' : ''}><span></span></span></label>
        <label class="share-toggle"><div><b>隐藏精确位置</b><small>只露城市，不露店名</small></div><span class="switch"><input type="checkbox" data-pref="hideLocation" ${state.store.prefs.hideLocation ? 'checked' : ''}><span></span></span></label>
      </div>
      <div class="share-actions">
        ${canNative ? `<button type="button" class="btn-gold" data-action="share-poster-native">${ic('share')} 分享给朋友</button>` : ''}
        <button type="button" class="${canNative ? 'btn-ghost' : 'btn-gold'}" data-action="save-poster">${ic('download')} 保存图片</button>
      </div>
      <p class="share-disclaimer">海报完全在你的设备上生成，不会上传照片或记录。${canNative ? '' : ' 当前浏览器不支持直接分享图片，可保存后发送给朋友。'}</p>
    </div>`;
    shareOverlay.scrollTop = 0;
    shareOverlay.classList.add('open');
    shareOverlay.setAttribute('aria-hidden', 'false');
    updateSharePreview();
  }
  async function updateSharePreview() {
    if (!state.shareEntryId) return;
    const entry = getEntry(state.shareEntryId);
    if (!entry) return;
    const token = ++state.sharePosterToken;
    const img = $('#posterPreview');
    const loading = $('#posterLoading');
    if (loading) { loading.hidden = false; loading.textContent = '正在生成海报…'; }
    if (img) img.hidden = true;
    try {
      const canvas = await buildSharePoster(entry, state.store.prefs);
      if (token !== state.sharePosterToken) return;
      state.sharePosterDataUrl = canvas.toDataURL('image/jpeg', 0.92);
      const targetImg = $('#posterPreview');
      const targetLoading = $('#posterLoading');
      if (targetImg) { targetImg.src = state.sharePosterDataUrl; targetImg.hidden = false; }
      if (targetLoading) targetLoading.hidden = true;
    } catch (err) {
      if (token !== state.sharePosterToken) return;
      const targetLoading = $('#posterLoading');
      if (targetLoading) { targetLoading.hidden = false; targetLoading.textContent = '海报生成失败，请关闭后重试。'; }
    }
  }
  function closeShare() {
    state.sharePosterToken += 1;
    state.shareEntryId = null;
    state.sharePosterDataUrl = '';
    shareOverlay.classList.remove('open');
    shareOverlay.setAttribute('aria-hidden', 'true');
    shareOverlay.innerHTML = '';
  }
  async function savePoster() {
    if (!state.sharePosterDataUrl) { showToast('海报还在生成中，请稍等'); return; }
    const e = getEntry(state.shareEntryId);
    if (!e) return;
    const filename = `my-cellar-${safeFilename(e.name)}${e.vintage ? '-' + safeFilename(e.vintage) : ''}.jpg`;
    downloadBlob(dataUrlToBlob(state.sharePosterDataUrl), filename);
    showToast('藏宝卡图片已开始下载');
  }
  async function sharePosterNative() {
    if (!state.sharePosterDataUrl) { showToast('海报还在生成中，请稍等'); return; }
    const e = getEntry(state.shareEntryId);
    if (!e) return;
    try {
      const file = new File([dataUrlToBlob(state.sharePosterDataUrl)], `my-cellar-${safeFilename(e.name)}.jpg`, {type: 'image/jpeg'});
      await navigator.share({files: [file], title: 'My Cellar 藏宝卡', text: `来自我的酒窖：${e.name}${e.vintage ? ' ' + e.vintage : ''}`});
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      showToast('系统分享未完成，可以先保存图片再发送');
    }
  }

  /* =========================================================
     Blind guess (self-contained link, no server)
     ========================================================= */
  function encodeGuess(entry) {
    const answer = entryGrapes(entry)[0];
    if (!answer) return '';
    const payload = {
      v: 1,
      n: entry.name.slice(0, 80),
      m: entry.maker.slice(0, 60),
      y: entry.vintage.slice(0, 12),
      t: entry.wineType,
      g: answer.slice(0, 40),
      r: entry.region.slice(0, 50),
      c: entry.country.slice(0, 30),
      tags: (entry.tags || []).slice(0, 3).map((t) => t.slice(0, 14)),
      note: entry.note ? entry.note.slice(0, 80) : ''
    };
    const bytes = new TextEncoder().encode(JSON.stringify(payload));
    let bin = '';
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }
  function decodeGuess(code) {
    try {
      let b = String(code || '').replace(/-/g, '+').replace(/_/g, '/');
      while (b.length % 4) b += '=';
      const bin = atob(b);
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      const obj = JSON.parse(new TextDecoder().decode(bytes));
      if (!obj || obj.v !== 1 || typeof obj.n !== 'string' || !obj.n.trim() || typeof obj.g !== 'string' || !obj.g.trim()) return null;
      return {
        v: 1,
        n: obj.n.trim().slice(0, 90),
        m: typeof obj.m === 'string' ? obj.m.trim().slice(0, 70) : '',
        y: typeof obj.y === 'string' ? obj.y.trim().slice(0, 16) : '',
        t: TYPE_LABEL[obj.t] ? obj.t : 'other',
        g: obj.g.trim().slice(0, 50),
        r: typeof obj.r === 'string' ? obj.r.trim().slice(0, 60) : '',
        c: typeof obj.c === 'string' ? obj.c.trim().slice(0, 40) : '',
        tags: Array.isArray(obj.tags) ? obj.tags.filter((x) => typeof x === 'string').map((x) => x.trim().slice(0, 18)).filter(Boolean).slice(0, 4) : [],
        note: typeof obj.note === 'string' ? obj.note.trim().slice(0, 100) : ''
      };
    } catch (err) { return null; }
  }
  function seedFromString(s) {
    let h = 2166136261;
    for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function buildGuessState(p) {
    const answer = p.g;
    const key = answer.toLocaleLowerCase();
    const pool = joinUnique([...GRAPE_SUGGESTIONS, ...state.store.entries.flatMap(entryGrapes)]).filter((g) => g.toLocaleLowerCase() !== key);
    const start = seedFromString(p.n + answer) % Math.max(1, pool.length);
    const rotated = [...pool.slice(start), ...pool.slice(0, start)];
    const decoys = rotated.slice(0, 3);
    while (decoys.length < 3) decoys.push('其他品种 ' + String.fromCharCode(65 + decoys.length));
    const options = [answer, ...decoys];
    let h = seedFromString(p.n + answer + 'options');
    for (let i = options.length - 1; i > 0; i--) {
      h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
      const j = h % (i + 1);
      [options[i], options[j]] = [options[j], options[i]];
    }
    return {payload: p, options, correctIndex: options.indexOf(answer), selected: null};
  }
  function renderGuessOverlay() {
    if (!guessState) return;
    const g = guessState;
    const p = g.payload;
    const clues = [
      typeLabel(p.t),
      p.r ? `产区 · ${p.r}` : (p.c ? `国家 · ${p.c}` : ''),
      p.y || '',
      ...p.tags
    ].filter(Boolean).slice(0, 7);
    const selected = g.selected;
    const reveal = selected !== null ? (() => {
      const ok = selected === g.correctIndex;
      const story = [
        `这瓶是「${p.n}」${p.y ? ' ' + p.y : ''}${p.m ? '，来自 ' + p.m : ''}。`,
        p.note ? `朋友留下的那句话：“${p.note}”` : ''
      ].filter(Boolean).join(' ');
      return `<div class="guess-reveal">
        <span class="guess-result-badge ${ok ? 'ok' : 'miss'}">${ok ? '猜对了' : '答案揭晓'}</span>
        <small>THE ANSWER · 葡萄品种</small>
        <h3>${esc(p.g)}</h3>
        <p>${ok ? '你的味觉直觉很准。' : '没关系，又认识了一种葡萄。'}${esc(story)}</p>
        <div class="guess-actions">
          <button type="button" class="btn-gold" data-action="guess-try-mine">${ic('plus')} 我也记一瓶</button>
          <button type="button" class="btn-ghost" data-action="close-guess">回到我的酒窖</button>
        </div>
      </div>`;
    })() : '';
    guessOverlay.innerHTML = `<div class="guess-page">
      <div class="guess-top">
        <div class="guess-brand"><span class="gb-seal">M</span><b>My Cellar</b></div>
        <button type="button" class="round-btn" data-action="close-guess" aria-label="关闭盲猜卡">${ic('close')}</button>
      </div>
      <div class="guess-card"><div class="gc-inner">
        <p class="guess-kicker">MYSTERY CARD · 盲猜挑战</p>
        <h2>一位朋友发来<br>一张神秘酒卡。</h2>
        <p>根据这些线索，猜猜这瓶酒的主要葡萄品种。</p>
        <div class="guess-clues">${clues.map((c) => `<span>${esc(c)}</span>`).join('')}</div>
        <div class="guess-options">
          ${g.options.map((opt, i) => {
            let cls = '';
            if (selected !== null) {
              if (i === g.correctIndex) cls = ' correct';
              else if (i === selected) cls = ' wrong';
            }
            return `<button type="button" class="guess-option${cls}" data-guess-index="${i}" ${selected !== null ? 'disabled' : ''}>${String.fromCharCode(65 + i)}. ${esc(opt)}</button>`;
          }).join('')}
        </div>
        ${reveal}
      </div></div>
      <p class="guess-foot">只奖赏好奇心，不奖赏酒量。<br>这张盲猜卡由朋友在自己的设备上生成，My Cellar 没有收集你的答案。</p>
    </div>`;
  }
  function stripGuessHash() {
    try { history.replaceState(null, '', location.href.split('#')[0]); }
    catch (err) { try { location.hash = ''; } catch (e) { /* ignore */ } }
  }
  function handleGuessHash() {
    const hash = location.hash || '';
    if (!hash.startsWith('#guess=')) return;
    const payload = decodeGuess(hash.slice(7));
    if (!payload) { showToast('这张盲猜卡无法识别，链接可能不完整。'); stripGuessHash(); return; }
    guessState = buildGuessState(payload);
    renderGuessOverlay();
    guessOverlay.scrollTop = 0;
    guessOverlay.classList.add('open');
    guessOverlay.setAttribute('aria-hidden', 'false');
  }
  function closeGuess() {
    guessOverlay.classList.remove('open');
    guessOverlay.setAttribute('aria-hidden', 'true');
    guessOverlay.innerHTML = '';
    guessState = null;
    stripGuessHash();
  }
  function makeGuessLink() {
    const e = currentSharePick();
    if (!e) return;
    if (!entryGrapes(e).length) {
      state.guessError = '这瓶酒还没有填写葡萄品种。点“酒窖”里的这瓶酒，编辑并补全葡萄品种后再来出题。';
      state.guessLink = '';
      state.guessForId = null;
      renderShareTab();
      return;
    }
    const code = encodeGuess(e);
    if (!code) { state.guessError = '生成盲猜题失败，请补全葡萄品种后重试。'; renderShareTab(); return; }
    state.guessLink = `${location.href.split('#')[0]}#guess=${code}`;
    state.guessForId = e.id;
    state.guessError = '';
    renderShareTab();
  }
  async function copyGuessLink() {
    if (!state.guessLink) return;
    try {
      await navigator.clipboard.writeText(state.guessLink);
      showToast('盲猜链接已复制');
    } catch (err) {
      const input = $('#guessLinkInput');
      if (input) {
        input.focus();
        input.select();
        try {
          if (document.execCommand('copy')) { showToast('盲猜链接已复制'); return; }
        } catch (e) { /* ignore */ }
      }
      showToast('复制失败，请选中链接手动复制');
    }
  }

  /* =========================================================
     Backup / restore / clear
     ========================================================= */
  function exportBackup() {
    const used = new Set(state.store.entries.map((e) => e.photoId).filter(Boolean));
    const photos = [];
    used.forEach((id) => { if (state.photos.has(id)) photos.push({id, dataUrl: state.photos.get(id)}); });
    const payload = {
      app: 'my-cellar',
      version: 1,
      exportedAt: new Date().toISOString(),
      entries: state.store.entries,
      prefs: state.store.prefs,
      photos
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'});
    downloadBlob(blob, `my-cellar-backup-${todayInput().replace(/-/g, '')}.json`);
    showToast(`已导出 ${state.store.entries.length} 条记录和 ${photos.length} 张照片`);
  }
  async function handleImportFile(file) {
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data || data.app !== 'my-cellar' || !Array.isArray(data.entries)) throw new Error('Unrecognized backup');
      const incoming = data.entries.map(normalizeEntry).filter(Boolean);
      const photos = Array.isArray(data.photos) ? data.photos : [];
      let importedPhotos = 0;
      for (const p of photos) {
        if (!p || typeof p.id !== 'string' || typeof p.dataUrl !== 'string' || !/^data:image\/(jpeg|png|webp|gif);base64,/i.test(p.dataUrl)) continue;
        state.photos.set(p.id, p.dataUrl);
        try { await dbPutPhoto({id: p.id, dataUrl: p.dataUrl, createdAt: Date.now()}); } catch (err) { /* memory only */ }
        importedPhotos += 1;
      }
      const byId = new Map(state.store.entries.map((e) => [e.id, e]));
      let added = 0, updated = 0;
      for (const e of incoming) {
        if (byId.has(e.id)) updated += 1; else added += 1;
        byId.set(e.id, e);
      }
      state.store.entries = [...byId.values()];
      ensureNumbers();
      if (data.prefs && typeof data.prefs === 'object') {
        if (typeof data.prefs.hidePrice === 'boolean') state.store.prefs.hidePrice = data.prefs.hidePrice;
        if (typeof data.prefs.hideLocation === 'boolean') state.store.prefs.hideLocation = data.prefs.hideLocation;
      }
      const saved = persistStore();
      state.sharePickId = null;
      state.guessLink = '';
      state.guessForId = null;
      state.guessError = '';
      renderAll();
      showTab(state.currentTab);
      showToast(saved ? `已导入：新增 ${added} 条，更新 ${updated} 条，照片 ${importedPhotos} 张` : '已导入到本次会话，但浏览器存储不可用');
    } catch (err) {
      showToast('备份文件无法识别，请选择由 My Cellar 导出的 JSON 文件');
    } finally {
      importInput.value = '';
    }
  }
  async function clearAllData() {
    if (!state.store.entries.length && !state.photos.size) { showToast('酒窖已经是空的'); return; }
    if (!window.confirm('确定清空整个酒窖吗？所有记录与照片都会被删除，且无法恢复。建议先导出备份。')) return;
    state.store = defaultStore();
    state.photos.clear();
    try { localStorage.removeItem(STORAGE_KEY); } catch (err) { /* ignore */ }
    try { await dbClearPhotos(); } catch (err) { /* ignore */ }
    state.filter = 'all';
    state.search = '';
    state.sharePickId = null;
    state.guessLink = '';
    state.guessForId = null;
    state.guessError = '';
    closeShare();
    closeDetail();
    if (guessOverlay.classList.contains('open')) closeGuess();
    renderAll();
    showTab('cellar');
    showToast('酒窖已清空');
  }

  /* =========================================================
     Photo framing + drag & drop
     ========================================================= */
  function applyPhotoViewToStage() {
    if (!editor || !editor.draftPhoto) return;
    const stage = $('#photoStage');
    if (!stage) return;
    const img = stage.querySelector('.photo-view-img');
    if (!img) return;
    const v = normalizePhotoView(editor.draft.photoView);
    const px = (v.x * 100).toFixed(2);
    const py = (v.y * 100).toFixed(2);
    img.style.objectFit = 'cover';
    img.style.objectPosition = `${px}% ${py}%`;
    img.style.transformOrigin = `${px}% ${py}%`;
    img.style.transform = `scale(${v.zoom.toFixed(3)})`;
  }
  function resetPhotoView() {
    if (!editor || !editor.draftPhoto) return;
    editor.draft.photoView = defaultPhotoView();
    applyPhotoViewToStage();
    const slider = $('#photoZoom');
    if (slider) slider.value = '100';
    const label = $('#photoZoomLabel');
    if (label) label.textContent = '100%';
  }
  function photoPointerStart(event) {
    if (!editor || !editor.draftPhoto || photoDrag) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const stage = event.target.closest && event.target.closest('#photoStage');
    if (!stage) return;
    const img = stage.querySelector('.photo-view-img');
    if (!img || !img.naturalWidth) return;
    photoDrag = {
      pointerId: event.pointerId,
      stage,
      img,
      startX: event.clientX,
      startY: event.clientY,
      baseView: normalizePhotoView(editor.draft.photoView),
      iw: img.naturalWidth,
      ih: img.naturalHeight,
      W: stage.clientWidth,
      H: stage.clientHeight
    };
    try { stage.setPointerCapture(event.pointerId); } catch (err) { /* pointer capture is optional */ }
    stage.classList.add('dragging');
    event.preventDefault();
  }
  function photoPointerMove(event) {
    if (!photoDrag || !editor || event.pointerId !== photoDrag.pointerId) return;
    const d = photoDrag;
    const dx = event.clientX - d.startX;
    const dy = event.clientY - d.startY;
    const base = Math.max(d.W / d.iw, d.H / d.ih);
    const dw = d.iw * base * d.baseView.zoom;
    const dh = d.ih * base * d.baseView.zoom;
    let x = d.baseView.x;
    let y = d.baseView.y;
    if (dw - d.W > 0.5) x = clamp(d.baseView.x + dx / (d.W - dw), 0, 1);
    if (dh - d.H > 0.5) y = clamp(d.baseView.y + dy / (d.H - dh), 0, 1);
    editor.draft.photoView = {x, y, zoom: d.baseView.zoom};
    applyPhotoViewToStage();
    event.preventDefault();
  }
  function photoPointerEnd(event) {
    if (!photoDrag) return;
    if (event && event.pointerId !== undefined && event.pointerId !== photoDrag.pointerId) return;
    try { photoDrag.stage.releasePointerCapture(photoDrag.pointerId); } catch (err) { /* already released */ }
    photoDrag.stage.classList.remove('dragging');
    photoDrag = null;
  }
  function hasFileDrag(event) {
    return !!(event.dataTransfer && Array.from(event.dataTransfer.types || []).includes('Files'));
  }
  function clearDropState() {
    editorOverlay.classList.remove('is-dragging');
  }

  /* =========================================================
     Events
     ========================================================= */
  appShell.addEventListener('click', async (event) => {
    const actionEl = event.target.closest('[data-action]');
    if (actionEl && appShell.contains(actionEl)) {
      const action = actionEl.dataset.action;
      const actions = {
        'new-entry': () => openEditor('new'),
        'close-editor': () => closeEditor(),
        'pick-camera': () => cameraInput.click(),
        'pick-gallery': () => galleryInput.click(),
        'remove-photo': () => {
          if (!editor || !editor.draftPhoto) return;
          photoDrag = null;
          editor.draftPhoto = null;
          editor.draft.photoView = defaultPhotoView();
          editor.ocr = initialOcrState();
          renderEditor();
        },
        'ocr-run': () => { if (editor) runLabelOCR(editor); },
        'reset-photo-view': () => resetPhotoView(),
        'add-custom-tag': () => addCustomTag(),
        'save-entry': () => saveEditor(),
        'close-detail': () => closeDetail(),
        'edit-entry': () => { if (detailEntryId) openEditor('edit', detailEntryId); },
        'share-entry': () => { if (detailEntryId) openShare(detailEntryId); },
        'delete-entry': async () => { if (detailEntryId) await deleteEntry(detailEntryId); },
        'close-share': () => closeShare(),
        'save-poster': () => savePoster(),
        'share-poster-native': () => sharePosterNative(),
        'close-guess': () => closeGuess(),
        'guess-try-mine': () => { closeGuess(); openEditor('new'); },
        'share-poster-from-tab': () => { const e = currentSharePick(); if (e) openShare(e.id); },
        'make-guess': () => makeGuessLink(),
        'copy-guess': () => copyGuessLink(),
        'clear-search': () => {
          state.search = '';
          const input = $('#cellarSearch');
          if (input) { input.value = ''; refreshCellarResults(); input.focus(); }
        },
        'reset-filters': () => { state.search = ''; state.filter = 'all'; renderCellar(); },
        'export-backup': () => exportBackup(),
        'import-backup': () => importInput.click(),
        'clear-data': () => clearAllData()
      };
      if (actions[action]) { await actions[action](); return; }
    }
    const tabBtn = event.target.closest('[data-tab]');
    if (tabBtn && tabbar.contains(tabBtn)) { showTab(tabBtn.dataset.tab); return; }
    const cardEl = event.target.closest('.treasure-card[data-entry]');
    if (cardEl) { openDetail(cardEl.dataset.entry); return; }
    const filterEl = event.target.closest('.filter-chip[data-filter]');
    if (filterEl) { state.filter = filterEl.dataset.filter; renderCellar(); return; }
    const typeEl = event.target.closest('[data-type]');
    if (typeEl && editor) {
      const val = typeEl.dataset.type;
      if (TYPE_LABEL[val]) {
        editor.typeTouched = true;
        if (editor.draft.wineType !== val) { editor.draft.wineType = val; renderEditor(); }
      }
      return;
    }
    const tagEl = event.target.closest('[data-tag]');
    if (tagEl && editor) {
      const tag = tagEl.dataset.tag;
      const idx = editor.draft.tags.indexOf(tag);
      if (idx >= 0) editor.draft.tags.splice(idx, 1);
      else {
        if (editor.draft.tags.length >= 30) { showToast('风味标签最多 30 个'); return; }
        editor.draft.tags.push(tag);
      }
      const on = idx < 0;
      tagEl.classList.toggle('selected', on);
      tagEl.setAttribute('aria-pressed', String(on));
      return;
    }
    const tasteEl = event.target.closest('[data-taste]');
    if (tasteEl && editor) {
      const key = tasteEl.dataset.taste;
      const val = Number(tasteEl.dataset.value);
      const cur = editor.draft.taste[key] || 0;
      const next = cur === val ? 0 : val;
      editor.draft.taste[key] = next;
      const row = tasteEl.closest('.taste-edit-row');
      if (row) $$('.te-btn', row).forEach((b) => {
        const on = Number(b.dataset.value) === next;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
      });
      return;
    }
    const starEl = event.target.closest('[data-star]');
    if (starEl && editor) {
      const n = Number(starEl.dataset.star);
      editor.draft.rating = editor.draft.rating === n ? 0 : n;
      const wrap = starEl.closest('.rating-input');
      if (wrap) $$('.star-btn', wrap).forEach((b) => b.classList.toggle('on', Number(b.dataset.star) <= editor.draft.rating));
      const word = $('#ratingWord');
      if (word) word.textContent = RATING_WORDS[editor.draft.rating] || RATING_WORDS[0];
      return;
    }
    const guessEl = event.target.closest('[data-guess-index]');
    if (guessEl && guessState && guessState.selected === null) {
      guessState.selected = Number(guessEl.dataset.guessIndex);
      renderGuessOverlay();
    }
  });

  appShell.addEventListener('input', (event) => {
    const t = event.target;
    if (t.id === 'photoZoom' && editor && editor.draftPhoto) {
      editor.draft.photoView = {...normalizePhotoView(editor.draft.photoView), zoom: clamp(Number(t.value) / 100, 1, 2.6)};
      applyPhotoViewToStage();
      const label = $('#photoZoomLabel');
      if (label) label.textContent = `${Math.round(editor.draft.photoView.zoom * 100)}%`;
      return;
    }
    if (t.id === 'cellarSearch') {
      state.search = t.value;
      refreshCellarResults();
      const clear = $('.search-clear');
      if (clear) clear.hidden = !state.search;
      return;
    }
    if (editor && t.dataset && t.dataset.field) syncEditorField(t);
  });

  appShell.addEventListener('change', (event) => {
    const t = event.target;
    if (editor && t.dataset && t.dataset.field) { syncEditorField(t); return; }
    if (t.matches('input[data-pref]')) {
      const key = t.dataset.pref;
      if (key in state.store.prefs) {
        state.store.prefs[key] = t.checked;
        persistStore();
        if (shareOverlay.classList.contains('open')) updateSharePreview();
      }
      return;
    }
    if (t.id === 'sharePick') {
      state.sharePickId = t.value;
      state.guessLink = '';
      state.guessForId = null;
      state.guessError = '';
      renderShareTab();
    }
  });

  appShell.addEventListener('submit', (event) => { event.preventDefault(); });
  appShell.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && event.target && event.target.id === 'customTagInput') {
      event.preventDefault();
      addCustomTag();
      return;
    }
    if (event.key === 'Enter' && event.target && event.target.closest && event.target.closest('#entryForm') && event.target.tagName === 'INPUT') {
      event.preventDefault();
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (guessOverlay.classList.contains('open')) { closeGuess(); return; }
    if (shareOverlay.classList.contains('open')) { closeShare(); return; }
    if (editor) { closeEditor(); return; }
    if (detailOverlay.classList.contains('open')) closeDetail();
  });
  cameraInput.addEventListener('change', async (event) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = '';
    if (file) await handlePhotoFile(file);
  });
  galleryInput.addEventListener('change', async (event) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = '';
    if (file) await handlePhotoFile(file);
  });
  importInput.addEventListener('change', async (event) => {
    const file = event.target.files && event.target.files[0];
    if (file) await handleImportFile(file);
    event.target.value = '';
  });
  window.addEventListener('hashchange', handleGuessHash);
  editorOverlay.addEventListener('pointerdown', photoPointerStart);
  editorOverlay.addEventListener('pointermove', photoPointerMove);
  editorOverlay.addEventListener('pointerup', photoPointerEnd);
  editorOverlay.addEventListener('pointercancel', photoPointerEnd);
  document.addEventListener('dragenter', (event) => {
    if (!editor || !hasFileDrag(event)) return;
    event.preventDefault();
    editorOverlay.classList.add('is-dragging');
  });
  document.addEventListener('dragover', (event) => {
    if (!editor || !hasFileDrag(event)) return;
    event.preventDefault();
    try { event.dataTransfer.dropEffect = 'copy'; } catch (err) { /* ignore */ }
    editorOverlay.classList.add('is-dragging');
  });
  document.addEventListener('dragleave', (event) => {
    if (!event.relatedTarget) clearDropState();
  });
  document.addEventListener('drop', async (event) => {
    if (!editor || !hasFileDrag(event)) return;
    event.preventDefault();
    clearDropState();
    const files = Array.from(event.dataTransfer.files || []);
    if (!files.length) return;
    const file = files.find((f) => f.type && f.type.startsWith('image/')) || files[0];
    await handlePhotoFile(file);
  });
  document.addEventListener('dragend', clearDropState);

  /* ---------- boot ---------- */
  async function init() {
    ensureDatalists();
    loadStore();
    renderAll();
    showTab('cellar');
    handleGuessHash();
    document.documentElement.dataset.appReady = '1';
    const dbReady = initPhotoDB();
    dbReady.then(() => {
      if (!state.dbAvailable) return;
      const overlayOpen = editor || detailOverlay.classList.contains('open') || shareOverlay.classList.contains('open') || guessOverlay.classList.contains('open');
      if (!overlayOpen) { renderAll(); showTab(state.currentTab); }
    });
    await dbReady;
    document.documentElement.dataset.photoDb = state.dbAvailable ? 'ready' : 'unavailable';
  }
  init();
})();
