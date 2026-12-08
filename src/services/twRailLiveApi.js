// Official MOTC TDX Rail Schedule Snapshot + Live TRA/Metro LiveBoard Clients (rate-limit safe)

let scheduleCache = null;
let scheduleFetchedAt = 0;
let schedulePromise = null;

const SCHEDULE_TTL_MS = 15 * 60 * 1000;
const TRA_LIVE_TTL_MS = 120_000;
const METRO_LIVE_TTL_MS = 90_000;
const BACKOFF_MS = 600_000; // 10 min backoff on HTTP 429 or transient network error

let traLiveCache = null;
let traLiveAt = 0;
let traBackoffUntil = 0;
let traLivePromise = null;

const metroCacheByOp = {};
const metroFetchedAt = {};
const metroBackoffUntil = {};
const metroPromiseByOp = {};

export function getTaipeiTodayIso(now = new Date()) {
  const tw = new Date(now.getTime() + 8 * 3600000);
  return tw.toISOString().slice(0, 10);
}

export async function fetchTwRailScheduleSnapshot(force = false) {
  const todayIso = getTaipeiTodayIso();
  if (
    !force &&
    scheduleCache &&
    scheduleCache.date &&
    scheduleCache.date >= todayIso &&
    Date.now() - scheduleFetchedAt < SCHEDULE_TTL_MS
  ) {
    return scheduleCache;
  }
  if (!force && schedulePromise) return schedulePromise;
  schedulePromise = (async () => {
    try {
      const ctrl = new AbortController();
      const id = setTimeout(() => ctrl.abort(), 12000);
      try {
        const bust = force ? Date.now() : Math.floor(Date.now() / 300000);
        const res = await fetch(`./data/tw-rail-schedule.json?t=${bust}`, {
          signal: ctrl.signal,
          cache: 'no-cache',
        });
        if (!res.ok) return scheduleCache;
        let data = await res.json();
        if (data && data.date && data.date < todayIso) {
          try {
            const nRes = await fetch(`./data/tw-rail-schedule-next.json?t=${Date.now()}`, {
              signal: ctrl.signal,
              cache: 'no-cache',
            });
            if (nRes.ok) {
              const nextData = await nRes.json();
              if (nextData && nextData.date && nextData.date >= todayIso && (Array.isArray(nextData.thsr) || Array.isArray(nextData.tra))) {
                if (!nextData.tyMrt && data.tyMrt) nextData.tyMrt = data.tyMrt;
                data = nextData;
              }
            }
          } catch {
            // keep today's snapshot if next snapshot unavailable
          }
        }
        if (data && (Array.isArray(data.thsr) || Array.isArray(data.tra))) {
          scheduleCache = data;
          scheduleFetchedAt = Date.now();
          return scheduleCache;
        }
        return scheduleCache;
      } finally {
        clearTimeout(id);
      }
    } catch {
      return scheduleCache;
    } finally {
      schedulePromise = null;
    }
  })();
  return schedulePromise;
}

export async function fetchTwTraLiveBoard() {
  const now = Date.now();
  if (now < traBackoffUntil) return traLiveCache;
  if (traLiveCache && now - traLiveAt < TRA_LIVE_TTL_MS) return traLiveCache;
  if (traLivePromise) return traLivePromise;

  traLivePromise = (async () => {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 8000);
    try {
      const res = await fetch(
        'https://tdx.transportdata.tw/api/basic/v3/Rail/TRA/TrainLiveBoard?%24format=JSON',
        { signal: ctrl.signal }
      );
      if (res.status === 429 || !res.ok) {
        traBackoffUntil = Date.now() + BACKOFF_MS;
        return traLiveCache;
      }
      const raw = await res.json();
      const rows = Array.isArray(raw?.TrainLiveBoards) ? raw.TrainLiveBoards : [];
      const byTrainNo = {};
      rows.forEach((r) => {
        const tno = String(r.TrainNo || '').trim();
        if (!tno) return;
        byTrainNo[tno] = {
          trainNo: tno,
          typeZh: r.TrainTypeName?.Zh_tw || '',
          stationId: String(r.StationID || '').trim(),
          stationZh: r.StationName?.Zh_tw || '',
          status: Number(r.TrainStationStatus ?? 0),
          delayMin: Number.isFinite(Number(r.DelayTime)) ? Math.max(0, Number(r.DelayTime)) : 0,
          updatedAt: r.UpdateTime || raw.UpdateTime || null,
        };
      });
      traLiveCache = {
        updatedAt: raw?.UpdateTime || new Date().toISOString(),
        srcUpdatedAt: raw?.SrcUpdateTime || null,
        count: rows.length,
        byTrainNo,
      };
      traLiveAt = Date.now();
      return traLiveCache;
    } catch {
      traBackoffUntil = Date.now() + BACKOFF_MS;
      return traLiveCache;
    } finally {
      clearTimeout(tid);
      traLivePromise = null;
    }
  })();

  return traLivePromise;
}

export function resolveMetroOperator(systemOrLine) {
  const key = String(systemOrLine || '').trim();
  if (!key) return null;
  if (key === 'TPE_Y' || key === 'TPE_DLRT' || key === 'TPE_KLRT' || key === 'TPE_LB') return 'NTMC';
  if (key === 'KHH_LRT') return 'KLRT';
  if (key === 'txg_mrt' || key === 'TXG_G') return 'TMRT';
  if (key === 'tpe_mrt' || key.startsWith('TPE_')) return 'TRTC';
  if (key === 'ty_mrt' || key === 'TY_AIR' || key === 'TY_COM') return 'TYMC';
  if (key === 'khh_mrt' || key.startsWith('KHH_')) return 'KRTC';
  return null;
}

export async function fetchTwMetroLiveBoard(systemOrLine) {
  const op = resolveMetroOperator(systemOrLine);
  if (!op) return null;
  const now = Date.now();
  if (now < (metroBackoffUntil[op] || 0)) return metroCacheByOp[op] || null;
  if (metroCacheByOp[op] && now - (metroFetchedAt[op] || 0) < METRO_LIVE_TTL_MS) {
    return metroCacheByOp[op];
  }
  if (metroPromiseByOp[op]) return metroPromiseByOp[op];

  metroPromiseByOp[op] = (async () => {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 8000);
    try {
      const res = await fetch(
        `https://tdx.transportdata.tw/api/basic/v2/Rail/Metro/LiveBoard/${op}?%24format=JSON`,
        { signal: ctrl.signal }
      );
      if (res.status === 429 || !res.ok) {
        metroBackoffUntil[op] = Date.now() + BACKOFF_MS;
        return metroCacheByOp[op] || null;
      }
      const rows = await res.json();
      if (!Array.isArray(rows)) return metroCacheByOp[op] || null;
      const byStationId = {};
      rows.forEach((r) => {
        const sid = String(r.StationID || '').trim();
        if (!sid) return;
        if (!byStationId[sid]) byStationId[sid] = [];
        const estRaw = Number(r.EstimateTime);
        byStationId[sid].push({
          lineId: String(r.LineID || r.LineNO || '').trim(),
          headsign: String(r.TripHeadSign || '').trim(),
          destId: String(r.DestinationStationID || r.DestinationStaionID || '').trim(),
          destZh: String(r.DestinationStationName?.Zh_tw || '').trim(),
          estMin: Number.isFinite(estRaw) ? Math.max(0, estRaw) : null,
          status: Number(r.ServiceStatus ?? 0),
        });
      });
      const result = {
        operator: op,
        updatedAt: rows[0]?.UpdateTime || rows[0]?.SrcUpdateTime || new Date().toISOString(),
        byStationId,
      };
      metroCacheByOp[op] = result;
      metroFetchedAt[op] = Date.now();
      return result;
    } catch {
      metroBackoffUntil[op] = Date.now() + BACKOFF_MS;
      return metroCacheByOp[op] || null;
    } finally {
      clearTimeout(tid);
      metroPromiseByOp[op] = null;
    }
  })();

  return metroPromiseByOp[op];
}
