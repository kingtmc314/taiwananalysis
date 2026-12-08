// Vercel Serverless Function: Live Taiwan Earthquakes, CWA Warnings, NCDR Alerts, CPC Fuel & News RSS

const COUNTY_COORDS = {
  基隆市: ['kee', 25.1276, 121.7392],
  台北市: ['tpe', 25.033, 121.5654],
  臺北市: ['tpe', 25.033, 121.5654],
  新北市: ['ntpc', 25.012, 121.4657],
  桃園市: ['tyn', 24.9936, 121.301],
  新竹市: ['hsz', 24.8138, 120.9675],
  新竹縣: ['hsq', 24.8387, 121.0177],
  宜蘭縣: ['ila', 24.757, 121.753],
  苗栗縣: ['mia', 24.5602, 120.8214],
  台中市: ['txg', 24.1477, 120.6736],
  臺中市: ['txg', 24.1477, 120.6736],
  彰化縣: ['cha', 24.0518, 120.5161],
  南投縣: ['nan', 23.9609, 120.9719],
  雲林縣: ['yun', 23.7092, 120.4313],
  嘉義市: ['cyi', 23.4801, 120.4491],
  嘉義縣: ['cyq', 23.4518, 120.2555],
  台南市: ['tnn', 22.9997, 120.227],
  臺南市: ['tnn', 22.9997, 120.227],
  高雄市: ['khh', 22.6273, 120.3014],
  屏東縣: ['pif', 22.5519, 120.5487],
  花蓮縣: ['hua', 23.9872, 121.6016],
  台東縣: ['ttt', 22.7972, 121.0714],
  臺東縣: ['ttt', 22.7972, 121.0714],
  澎湖縣: ['pen', 23.5712, 119.5793],
  金門縣: ['kin', 24.4493, 118.3767],
  連江縣: ['lie', 26.1505, 119.9289],
};

const EXACT_LANDMARKS = [
  ['雪山隧道', 'ila', 24.898, 121.758],
  ['蘇花改', 'hua', 24.462, 121.805],
  ['蘇花公路', 'hua', 24.365, 121.762],
  ['南迴改', 'ttt', 22.248, 120.822],
  ['中橫公路', 'hua', 24.182, 121.495],
  ['八卦山隧道', 'cha', 23.962, 120.618],
  ['合歡山', 'nan', 24.142, 121.281],
  ['玉山', 'nan', 23.47, 120.9573],
  ['阿里山', 'cyq', 23.5105, 120.8027],
  ['日月潭', 'nan', 23.8515, 120.9159],
  ['太魯閣', 'hua', 24.1584, 121.6224],
  ['墾丁', 'pif', 21.9464, 120.7984],
  ['台北101', 'tpe', 25.0339, 121.5645],
  ['台北車站', 'tpe', 25.0478, 121.517],
  ['桃園機場', 'tyn', 25.0797, 121.2342],
  ['竹科', 'hsz', 24.782, 121.007],
  ['中科', 'txg', 24.2082, 120.6174],
  ['南科', 'tnn', 23.1066, 120.2738],
  ['高鐵左營', 'khh', 22.6874, 120.3075],
  ['基隆港', 'kee', 25.1342, 121.7442],
  ['高雄港', 'khh', 22.6164, 120.2684],
  ['板橋', 'ntpc', 25.012, 121.4657],
  ['中壢', 'tyn', 24.9538, 121.2254],
  ['淡水', 'ntpc', 25.1682, 121.4454],
  ['花蓮', 'hua', 23.9872, 121.6016],
  ['台東', 'ttt', 22.7972, 121.0714],
  ['宜蘭', 'ila', 24.757, 121.753],
  ['台南', 'tnn', 22.9997, 120.227],
  ['高雄', 'khh', 22.6273, 120.3014],
  ['台中', 'txg', 24.1477, 120.6736],
  ['桃園', 'tyn', 24.9936, 121.301],
  ['新竹', 'hsz', 24.8138, 120.9675],
  ['新北', 'ntpc', 25.012, 121.4657],
  ['台北', 'tpe', 25.033, 121.5654],
  ['臺北', 'tpe', 25.033, 121.5654],
];

function cleanText(val) {
  return String(val || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function geocodeTwText(text, seenSlots) {
  const s = String(text || '');
  let hit = null;
  for (const [name, cid, lat, lng] of EXACT_LANDMARKS) {
    if (s.includes(name)) {
      hit = { locationZh: name, countyId: cid, lat, lng };
      break;
    }
  }
  if (!hit) {
    for (const [cname, [cid, lat, lng]] of Object.entries(COUNTY_COORDS)) {
      if (s.includes(cname)) {
        hit = { locationZh: cname.replace('臺', '台'), countyId: cid, lat, lng };
        break;
      }
    }
  }
  if (!hit) return null;
  const key = `${hit.lat.toFixed(3)},${hit.lng.toFixed(3)}`;
  const slot = seenSlots.get(key) || 0;
  seenSlots.set(key, slot + 1);
  let { lat, lng } = hit;
  if (slot > 0) {
    const angle = slot * 2.39996;
    const r = Math.min(0.00022, 0.00009 * Math.sqrt(slot));
    lat = Number((lat + Math.sin(angle) * r).toFixed(5));
    lng = Number((lng + Math.cos(angle) * r).toFixed(5));
  }
  return { ...hit, lat, lng, hasLocation: true };
}

async function fetchText(url, timeoutMs = 7000) {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'TW-InfoMap-Pro/1.0' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(id);
  }
}

function parseTag(xml, tag) {
  const m = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i'));
  return m ? cleanText(m[1]) : '';
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=180, stale-while-revalidate=300');

  const seenSlots = new Map();
  const out = {
    updatedAt: new Date().toISOString(),
    earthquakes: [],
    weatherWarnings: [],
    dismissedWarnings: [],
    ncdrAlerts: [],
    fuelPrices: null,
    liveNews: [],
    trafficIncidents: [],
    roadworks: [],
    waterSuspensions: [],
    powerOutages: [],
  };

  const settled = await Promise.allSettled([
    fetchText('https://www.cwa.gov.tw/V8/C/E/MOD/EQ_ROW.html'),
    fetchText('https://www.cwa.gov.tw/Data/js/warn/Warning_Content.js'),
    fetchText('https://alerts.ncdr.nat.gov.tw/JSONAtomFeed.ashx'),
    fetchText('https://vipmbr.cpc.com.tw/CPCSTN/ListPriceWebService.asmx/getCPCMainProdListPrice_XML'),
    fetchText('https://news.pts.org.tw/xml/newsfeed.xml'),
    fetchText('https://feeds.feedburner.com/rsscna/local'),
    fetchText('https://news.ltn.com.tw/rss/life.xml'),
  ]);

  if (settled[0].status === 'fulfilled') {
    const rows = settled[0].value.match(/<tr id="eq-\d+"[\s\S]*?<\/tr>/g) || [];
    rows.slice(0, 20).forEach((row, idx) => {
      const latM = row.match(/data-lat="([^"]+)"/);
      const lonM = row.match(/data-lon="([^"]+)"/);
      if (!latM || !lonM) return;
      const numM = row.match(/data-num="([^"]+)"/);
      const maxM = row.match(/headers="maximum"[^>]*>([^<]+)</);
      const timeM = row.match(/<div class="eq-detail">\s*<span>([^<]+)<\/span>/);
      const locM = row.match(/<span>地點<\/span>([\s\S]*?)<\/li>/);
      const depM = row.match(/<span>深度<\/span>\s*([0-9.]+)\s*km/);
      const magM = row.match(/<span>地震規模<\/span>\s*([0-9.]+)/);
      const hrefM = row.match(/href="(\/V8\/C\/E\/EQ\/[^"]+)"/);
      const eqNo = numM?.[1] || '000';
      out.earthquakes.push({
        id: `cwa-eq-${idx}-${eqNo}`,
        source: 'CWA 中央氣象署',
        eqNo: eqNo === '000' ? '小區域' : `第${eqNo}號`,
        magnitude: magM ? Number(magM[1]) : 0,
        depthKm: depM ? Number(depM[1]) : 0,
        maxIntensity: cleanText(maxM?.[1] || '—'),
        timeStr: cleanText(timeM?.[1] || ''),
        locationZh: cleanText(locM?.[1] || '台灣東部海域'),
        lat: Number(latM[1]),
        lng: Number(lonM[1]),
        url: hrefM ? `https://www.cwa.gov.tw${hrefM[1]}` : 'https://www.cwa.gov.tw/V8/C/E/index.html',
      });
    });
  }

  if (settled[1].status === 'fulfilled') {
    const txt = settled[1].value;
    const re = /'([A-Z0-9_]+)'\s*:\s*\{\s*'C'\s*:\s*\{([\s\S]*?)\}\s*,\s*'E'\s*:\s*\{([\s\S]*?)\}\s*\}/g;
    let m;
    while ((m = re.exec(txt)) !== null) {
      const pick = (b, k) => {
        const km = b.match(new RegExp(`'${k}'\\s*:\\s*'((?:\\\\'|[^'])*)'`));
        return km ? km[1].replace(/\\n/g, '\n').replace(/\\'/g, "'") : '';
      };
      const titleZh = pick(m[2], 'title');
      const titleEn = pick(m[3], 'title');
      if (!titleZh) continue;
      const item = {
        code: m[1],
        titleZh,
        titleEn: titleEn || titleZh,
        issued: pick(m[2], 'issued'),
        validTo: pick(m[2], 'validto'),
        contentZh: pick(m[2], 'content'),
        contentEn: pick(m[3], 'content'),
      };
      if (/解除|Dismiss/i.test(`${titleZh} ${titleEn}`)) out.dismissedWarnings.push(item);
      else out.weatherWarnings.push(item);
    }
  }

  if (settled[2].status === 'fulfilled') {
    try {
      const json = JSON.parse(settled[2].value.replace(/^\uFEFF/, ''));
      const entries = Array.isArray(json.entry) ? json.entry : json.entry ? [json.entry] : [];
      out.ncdrAlerts = entries.slice(0, 35).map((e, idx) => {
        const title = cleanText(e.title);
        const cat = typeof e.category === 'object' ? e.category['@term'] : cleanText(e.category);
        const summary = cleanText(typeof e.summary === 'object' ? e.summary['#text'] : e.summary);
        const geo = geocodeTwText(`${title} ${summary}`, seenSlots);
        return {
          id: `ncdr-${idx}`,
          category: cat || title || '示警',
          title: title || cat || '防災示警',
          summary,
          updated: e.updated || '',
          link: 'https://alerts.ncdr.nat.gov.tw/',
          dismissed: /解除/.test(`${title} ${summary}`),
          ...(geo || { hasLocation: false, locationZh: '台灣地區', countyId: null, lat: null, lng: null }),
        };
      });
    } catch {
      // ignore parse errors
    }
  }

  if (settled[3].status === 'fulfilled') {
    const tbls = settled[3].value.match(/<Table>[\s\S]*?<\/Table>/g) || [];
    const products = {};
    let effectiveDate = null;
    tbls.forEach((t) => {
      const name = parseTag(t, '產品名稱');
      const price = Number(parseTag(t, '參考牌價_金額'));
      const eff = parseTag(t, '牌價生效日期');
      if (['98無鉛汽油', '95無鉛汽油', '92無鉛汽油', '超級柴油'].includes(name) && Number.isFinite(price)) {
        products[name] = { price: Number(price.toFixed(1)), unit: '元/公升' };
        if (eff && !effectiveDate) effectiveDate = eff;
      }
    });
    if (Object.keys(products).length) {
      out.fuelPrices = { effectiveDate, products, source: '台灣中油 CPC' };
    }
  }

  const newsRaw = [];
  const feedNames = ['公視 PTS', '中央社地方', '自由生活'];
  [settled[4], settled[5], settled[6]].forEach((r, idx) => {
    if (r.status !== 'fulfilled') return;
    const xml = r.value;
    const nodes = xml.match(/<(item|entry)[\s\S]*?<\/\1>/g) || [];
    nodes.slice(0, 22).forEach((node, j) => {
      const title = parseTag(node, 'title');
      if (!title) return;
      const desc = cleanText(parseTag(node, 'description') || parseTag(node, 'summary') || parseTag(node, 'content')).slice(0, 220);
      const pubDate = parseTag(node, 'pubDate') || parseTag(node, 'updated');
      const linkM = node.match(/<link[^>]*href="([^"]+)"/i);
      const link = linkM ? linkM[1] : parseTag(node, 'link');
      const geo = geocodeTwText(`${title} ${desc}`, seenSlots);
      const cat = /地震|震央|規模/.test(title)
        ? 'earthquake'
        : /國道|車禍|事故|壅塞|台鐵|高鐵|捷運/.test(title)
          ? 'traffic'
          : /停電|停水|台電|水庫/.test(title)
            ? 'utility'
            : /豪雨|大雨|颱風|強風|特報/.test(title)
              ? 'weather'
              : 'civic';
      newsRaw.push({
        id: `news-${idx}-${j}`,
        source: feedNames[idx],
        title,
        desc,
        pubDate,
        link,
        cat,
        ...(geo || { hasLocation: false, locationZh: null, countyId: null, lat: null, lng: null }),
      });
    });
  });

  const seenTitle = new Set();
  out.liveNews = newsRaw.filter((n) => {
    const k = n.title.slice(0, 18);
    if (seenTitle.has(k)) return false;
    seenTitle.add(k);
    return true;
  }).slice(0, 60);

  res.status(200).json(out);
}
