// All-Taiwan Bus Catalog, Regional Pack Lazy Loader, Schedule Helper & Taipei/NTPC Official Live Feed
import { decodePolylinePoints } from '../utils/busPolyline';

export const BUS_CATEGORIES = [
  { id: 'all', zh: '全部', en: 'All' },
  { id: 'city', zh: '市區公車', en: 'City Bus' },
  { id: 'trunk', zh: '幹線公車', en: 'Trunk' },
  { id: 'intercity', zh: '國道/公路客運', en: 'InterCity' },
  { id: 'shuttle', zh: '好行/接駁', en: 'Shuttle' },
];

export const BUS_QUICK_COUNTIES = [
  { id: 'all', zh: '全台', en: 'All TW' },
  { id: 'tpe', zh: '台北', en: 'Taipei' },
  { id: 'ntpc', zh: '新北', en: 'New Taipei' },
  { id: 'tyn', zh: '桃園', en: 'Taoyuan' },
  { id: 'txg', zh: '台中', en: 'Taichung' },
  { id: 'tnn', zh: '台南', en: 'Tainan' },
  { id: 'khh', zh: '高雄', en: 'Kaohsiung' },
  { id: 'intercity', zh: '國道客運', en: 'Highway' },
];

export function decodePolyline(encoded) {
  return decodePolylinePoints(encoded);
}

let busIndexCache = null;
let busIndexPromise = null;
const busPackCache = new Map();
const busPackPromises = new Map();

export async function fetchBusIndex() {
  if (busIndexCache) return busIndexCache;
  if (busIndexPromise) return busIndexPromise;
  busIndexPromise = fetch('./data/tw-bus-index.json?v=1')
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    })
    .then((d) => {
      busIndexCache = d;
      return d;
    })
    .catch((err) => {
      busIndexPromise = null;
      throw err;
    });
  return busIndexPromise;
}

export async function fetchBusPack(packId) {
  if (!packId) return null;
  if (busPackCache.has(packId)) return busPackCache.get(packId);
  if (busPackPromises.has(packId)) return busPackPromises.get(packId);
  const p = fetch(`./data/bus/${packId}.json?v=1`)
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    })
    .then((d) => {
      busPackCache.set(packId, d);
      return d;
    })
    .catch(() => {
      busPackPromises.delete(packId);
      return null;
    });
  busPackPromises.set(packId, p);
  return p;
}

// 30s in-memory feed cache for Taipei & New Taipei official gzip JSON blobs
const liveFeedCache = new Map();

async function fetchGzipJson(url) {
  if (typeof DecompressionStream === 'undefined' || typeof Response === 'undefined') {
    return null;
  }
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok || !res.body) return null;
    const ds = new DecompressionStream('gzip');
    const decompressed = res.body.pipeThrough(ds);
    const data = await new Response(decompressed).json();
    if (Array.isArray(data)) return data;
    return data?.BusInfo || data?.list || [];
  } catch {
    return null;
  } finally {
    clearTimeout(tid);
  }
}

export async function fetchTaipeiNtpcBusLive(feed, liveRouteId, pathIds = [], force = false) {
  if (feed !== 'tpe' && feed !== 'ntpc') return null;
  const base =
    feed === 'ntpc'
      ? 'https://tcgbusfs.blob.core.windows.net/ntpcbus/'
      : 'https://tcgbusfs.blob.core.windows.net/blobbus/';

  const now = Date.now();
  let cached = liveFeedCache.get(feed);
  if (!cached || force || now - cached.fetchedAt > 30000) {
    const [estList, busList] = await Promise.all([
      fetchGzipJson(`${base}GetEstimateTime.gz`),
      fetchGzipJson(`${base}GetBusData.gz`),
    ]);
    if (!estList && !busList) return cached ? filterFeedForRoute(cached, liveRouteId, pathIds) : null;
    cached = {
      fetchedAt: now,
      estList: estList || [],
      busList: busList || [],
    };
    liveFeedCache.set(feed, cached);
  }
  return filterFeedForRoute(cached, liveRouteId, pathIds);
}

function filterFeedForRoute(cached, liveRouteId, pathIds = []) {
  const idSet = new Set();
  if (liveRouteId != null) {
    idSet.add(String(liveRouteId));
    idSet.add(String(Math.floor(Number(liveRouteId))));
  }
  (pathIds || []).forEach((pid) => {
    if (pid != null) {
      idSet.add(String(pid));
      idSet.add(String(Math.floor(Number(pid) / 10)));
    }
  });

  const estByStopId = {};
  (cached.estList || []).forEach((e) => {
    const rid = String(e.RouteID ?? '');
    if (!idSet.has(rid)) return;
    const sid = e.StopID != null ? String(e.StopID) : null;
    if (!sid) return;
    const sec = Number(e.EstimateTime);
    const gb = Number(e.GoBack ?? 0);
    if (!Number.isFinite(sec)) return;
    const prev = estByStopId[sid];
    if (!prev || (sec >= 0 && (prev.sec < 0 || sec < prev.sec))) {
      estByStopId[sid] = { sec, goBack: gb };
    }
  });

  const buses = [];
  (cached.busList || []).forEach((b) => {
    const rid = String(b.RouteID ?? '');
    if (!idSet.has(rid)) return;
    const lat = Number(b.Latitude);
    const lng = Number(b.Longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 21 || lng < 118) return;
    buses.push({
      plate: b.BusID || b.CarID || 'BUS',
      goBack: Number(b.GoBack ?? 0),
      lat,
      lng,
      speed: Number(b.Speed || 0),
      dutyStatus: String(b.DutyStatus || ''),
      busStatus: String(b.BusStatus || ''),
      azimuth: Number(b.Azimuth || 0),
      isRealLive: true,
    });
  });

  return {
    estByStopId,
    buses,
    fetchedAt: cached.fetchedAt,
    isRealLive: true,
  };
}

export function formatEtaSec(sec, isZh = true) {
  if (sec == null || !Number.isFinite(Number(sec))) {
    return { text: isZh ? '—' : '—', tone: 'muted' };
  }
  const s = Number(sec);
  if (s === -1) return { text: isZh ? '尚未發車' : 'Not Dep.', tone: 'muted' };
  if (s === -2) return { text: isZh ? '交管不停靠' : 'Bypassed', tone: 'warn' };
  if (s === -3) return { text: isZh ? '末班車已過' : 'Service End', tone: 'muted' };
  if (s === -4) return { text: isZh ? '今日未營運' : 'No Service', tone: 'muted' };
  if (s < 0) return { text: isZh ? '待發車' : 'Pending', tone: 'muted' };
  if (s < 90) return { text: isZh ? '進站中' : 'Arriving', tone: 'hot' };
  if (s < 180) return { text: isZh ? '即將進站' : '< 3 min', tone: 'hot' };
  const mins = Math.max(1, Math.round(s / 60));
  return { text: isZh ? `${mins} 分` : `${mins}m`, tone: mins <= 5 ? 'soon' : 'normal' };
}

function getTaipeiClock(nowDate = new Date()) {
  const utcMs = nowDate.getTime() + nowDate.getTimezoneOffset() * 60000;
  const tw = new Date(utcMs + 8 * 3600 * 1000);
  const mins = tw.getHours() * 60 + tw.getMinutes();
  const hh = String(tw.getHours()).padStart(2, '0');
  const mm = String(tw.getMinutes()).padStart(2, '0');
  const dow = tw.getDay(); // 0=Sun, 6=Sat
  return { mins, hhmm: `${hh}:${mm}`, isWeekend: dow === 0 || dow === 6 };
}

function hhmmToMins(str) {
  if (!str || !str.includes(':')) return null;
  const [h, m] = str.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

function parseFirstHwMins(hwStr) {
  if (!hwStr) return 20;
  const m = String(hwStr).match(/(\d+)/);
  return m ? Math.max(5, Math.min(90, Number(m[1]))) : 20;
}

export function computeBusScheduleView(routeDetail, dir = 0, isHoliday = null, nowDate = new Date()) {
  const clock = getTaipeiClock(nowDate);
  const holiday = isHoliday === null ? clock.isWeekend : Boolean(isHoliday);
  const sched = routeDetail?.sched || {};
  const activeDirObj = dir === 1 && routeDetail?.back ? routeDetail.back : routeDetail?.go;
  const stops = activeDirObj?.s || [];

  const firstBus = holiday
    ? (dir === 1 ? sched.hFbBack : sched.hFbGo) || sched.hFbGo || routeDetail?.fb || '06:00'
    : (dir === 1 ? sched.fbBack : sched.fbGo) || sched.fbGo || routeDetail?.fb || '06:00';
  const lastBus = holiday
    ? (dir === 1 ? sched.hLbBack : sched.hLbGo) || sched.hLbGo || routeDetail?.lb || '22:00'
    : (dir === 1 ? sched.lbBack : sched.lbGo) || sched.lbGo || routeDetail?.lb || '22:00';

  const peakHw = holiday ? sched.hPeak || sched.peak : sched.peak;
  const offHw = holiday ? sched.hOff || sched.off : sched.off;
  const rawTimes = holiday ? (sched.hdTimes?.length ? sched.hdTimes : sched.wdTimes) : sched.wdTimes;
  const semiBands = holiday ? (sched.hdSemi?.length ? sched.hdSemi : sched.wdSemi) : sched.wdSemi;

  // Build synthetic uniform reference departure grid ONLY if neither fixed times nor semi-bands exist
  let fixedTimes = Array.isArray(rawTimes) && rawTimes.length ? rawTimes : [];
  let isSyntheticGrid = false;
  if (!fixedTimes.length && (!semiBands || !semiBands.length)) {
    const startM = hhmmToMins(firstBus) ?? 360;
    let endM = hhmmToMins(lastBus) ?? 1320;
    if (endM <= startM) endM += 1440;
    const step = parseFirstHwMins(peakHw);
    const list = [];
    for (let t = startM; t <= endM && list.length < 48; t += step) {
      const m = t % 1440;
      list.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
    }
    fixedTimes = list;
    isSyntheticGrid = true;
  }

  let nextIdx = fixedTimes.findIndex((t) => (hhmmToMins(t) ?? -1) >= clock.mins);
  const nextDepartures = [];
  if (fixedTimes.length) {
    if (nextIdx >= 0) {
      for (let i = nextIdx; i < Math.min(fixedTimes.length, nextIdx + 3); i++) {
        const diff = (hhmmToMins(fixedTimes[i]) ?? clock.mins) - clock.mins;
        nextDepartures.push({ time: fixedTimes[i], diffMin: diff });
      }
    }
  } else if (semiBands?.length) {
    const curBand = semiBands.find((b) => {
      const s = hhmmToMins(b[0]) ?? 0;
      const e = hhmmToMins(b[1]) ?? 1440;
      return clock.mins >= s && clock.mins <= e;
    });
    const hwM = curBand ? Number(curBand[2] || 15) : parseFirstHwMins(peakHw);
    const estNextM = (clock.mins + Math.max(2, Math.round(hwM / 2))) % 1440;
    nextDepartures.push({
      time: `${String(Math.floor(estNextM / 60)).padStart(2, '0')}:${String(estNextM % 60).padStart(2, '0')}`,
      diffMin: Math.max(2, Math.round(hwM / 2)),
    });
  }

  const startM = hhmmToMins(firstBus) ?? 360;
  let endM = hhmmToMins(lastBus) ?? 1320;
  if (endM < startM) endM += 1440;
  const cmpNow = clock.mins < startM && endM > 1440 ? clock.mins + 1440 : clock.mins;
  const inService = cmpNow >= startM - 10 && cmpNow <= endM + 20;

  // Estimate timetable-synchronized per-stop ETAs & virtual active vehicles for fallback display
  const totalStops = stops.length;
  const runDurationMin = Math.max(12, Math.min(90, Math.round(totalStops * 1.45)));
  const headwayMin = parseFirstHwMins(peakHw);
  const firstEtaBaseMin = nextDepartures[0]?.diffMin ?? Math.max(2, Math.round(headwayMin / 2));

  const estimatedStopSec = stops.map((_, idx) => {
    if (!inService) return -3;
    const frac = totalStops > 1 ? idx / (totalStops - 1) : 0;
    const passMin = (firstEtaBaseMin + Math.round(frac * runDurationMin)) % Math.max(8, headwayMin);
    return passMin * 60 + 30;
  });

  const estimatedBuses = [];
  if (inService && stops.length >= 2) {
    const numRuns = Math.max(1, Math.min(3, Math.ceil(runDurationMin / Math.max(12, headwayMin))));
    for (let k = 0; k < numRuns; k++) {
      const phase = ((clock.mins + k * headwayMin) % runDurationMin) / runDurationMin;
      const sIdx = Math.min(stops.length - 1, Math.floor(phase * (stops.length - 1)));
      const st = stops[sIdx];
      if (st) {
        estimatedBuses.push({
          plate: `時刻表推估 #${k + 1}`,
          goBack: dir,
          lat: st[1],
          lng: st[2],
          stopName: st[0],
          stopIdx: sIdx,
          isEstimated: true,
        });
      }
    }
  }

  return {
    nowStr: clock.hhmm,
    holiday,
    firstBus,
    lastBus,
    peakHw,
    offHw,
    desc: holiday ? sched.hDesc || sched.desc : sched.desc,
    fixedTimes,
    isSyntheticGrid,
    semiBands: semiBands || [],
    nextIdx,
    nextDepartures,
    inService,
    estimatedStopSec,
    estimatedBuses,
  };
}
