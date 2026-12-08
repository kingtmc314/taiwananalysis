// Live Path-Locked Taiwan Transit Vehicle Engine
// Projects official TDX THSR & TRA scheduled/live trains + MRT/LRT/Ferry vehicles
// strictly along real 2m OSM rail tracks and marine ferry lanes with exact trainNo, class & direction.

import {
  ALL_RAIL_LINES,
  LINE_DIRECTION_META,
  RAIL_LINE_BY_CODE,
  formatTaipeiHHMM,
  normalizeTwStationName,
} from '../data/twRailData';
import { haversineKm } from './metrics';
import { resolveRailPlatform } from './railPlatform';

const trackCache = new WeakMap();

function bearingBetween(p1, p2) {
  const lat1 = (p1[0] * Math.PI) / 180;
  const lat2 = (p2[0] * Math.PI) / 180;
  const dl = ((p2[1] - p1[1]) * Math.PI) / 180;
  const y = Math.sin(dl) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dl);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function compassDirFromDelta(dLat, dLng) {
  if (Math.abs(dLat) >= Math.abs(dLng)) {
    return dLat >= 0 ? { full: '北上', short: '北' } : { full: '南下', short: '南' };
  }
  return dLng >= 0 ? { full: '東行', short: '東' } : { full: '西行', short: '西' };
}

function indexPolyline(path) {
  const cum = [0];
  for (let i = 0; i < path.length - 1; i++) {
    cum.push(cum[cum.length - 1] + haversineKm(path[i], path[i + 1]) * 1000);
  }
  return { path, cum, totalLenM: cum[cum.length - 1] };
}

function sampleIndexedPath(seg, targetDistM) {
  const { path, cum, totalLenM } = seg;
  if (!path || !path.length) return null;
  if (path.length === 1 || totalLenM <= 0) return { lat: path[0][0], lng: path[0][1], bearing: 0 };
  const d = Math.max(0, Math.min(totalLenM, targetDistM));
  let lo = 0;
  let hi = cum.length - 2;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cum[mid + 1] < d) lo = mid + 1;
    else hi = mid;
  }
  const segLen = cum[lo + 1] - cum[lo];
  const t = segLen > 0.01 ? Math.max(0, Math.min(1, (d - cum[lo]) / segLen)) : 0;
  const a = path[lo];
  const b = path[lo + 1];
  return {
    lat: a[0] + (b[0] - a[0]) * t,
    lng: a[1] + (b[1] - a[1]) * t,
    bearing: bearingBetween(a, b),
  };
}

function projectPointOnIndexedSeg(seg, lat, lng) {
  const { path, cum } = seg;
  const cosLat = Math.cos((lat * Math.PI) / 180);
  let bestD2 = Infinity;
  let bestDistM = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    if (Math.max(a[0], b[0]) + 0.04 < lat || Math.min(a[0], b[0]) - 0.04 > lat) continue;
    if (Math.max(a[1], b[1]) + 0.04 < lng || Math.min(a[1], b[1]) - 0.04 > lng) continue;
    const ax = a[0];
    const ay = a[1] * cosLat;
    const bx = b[0];
    const by = b[1] * cosLat;
    const px = lat;
    const py = lng * cosLat;
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 < 1e-14 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
    const cx = ax + t * dx;
    const cy = ay + t * dy;
    const d2 = (px - cx) ** 2 + (py - cy) ** 2;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestDistM = cum[i] + t * (cum[i + 1] - cum[i]);
    }
  }
  return { distM: bestDistM, offsetM: Math.sqrt(bestD2) * 111000 };
}

function closestVertexIdx(path, pt) {
  if (!Array.isArray(path) || !path.length || !pt) return 0;
  const cosLat = Math.cos((pt[0] * Math.PI) / 180);
  let bestI = 0;
  let bestD2 = Infinity;
  for (let i = 0; i < path.length; i++) {
    const dx = path[i][0] - pt[0];
    const dy = (path[i][1] - pt[1]) * cosLat;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestI = i;
    }
  }
  return bestI;
}

function slicePath(path, ptA, ptB) {
  if (!Array.isArray(path) || path.length < 2 || !ptA || !ptB) return [];
  const iA = closestVertexIdx(path, ptA);
  const iB = closestVertexIdx(path, ptB);
  if (iA <= iB) return path.slice(iA, iB + 1);
  return path.slice(iB, iA + 1).reverse();
}

function stitchPaths(...parts) {
  const out = [];
  parts.forEach((p) => {
    if (!Array.isArray(p) || !p.length) return;
    p.forEach((pt, idx) => {
      if (idx === 0 && out.length) {
        const last = out[out.length - 1];
        if (haversineKm(last, pt) < 0.05) return;
      }
      out.push(pt);
    });
  });
  return out;
}

function getTrackIndex(railTracks) {
  if (!railTracks || typeof railTracks !== 'object') return null;
  if (trackCache.has(railTracks)) return trackCache.get(railTracks);

  const lines = {};
  const stations = railTracks.stations || [];
  const osmByNorm = new Map();
  const osmByRef = new Map();

  stations.forEach((s) => {
    if (s.ref && s.system === 'tra') {
      const r = String(s.ref).trim();
      osmByRef.set(r, s);
      if (/^\d+$/.test(r)) osmByRef.set(r.padStart(4, '0'), s);
    }
    const norm = normalizeTwStationName(s.name_zh);
    const key = `${s.system}:${norm}`;
    if (!osmByNorm.has(key)) osmByNorm.set(key, s);
  });

  Object.entries(railTracks.lines || {}).forEach(([lineCode, obj]) => {
    const rawSegs = obj?.lines || [];
    if (!rawSegs.length) return;
    const meta = LINE_DIRECTION_META[lineCode];
    const indexedSegs = rawSegs.map((seg, si) => {
      let ordered = seg;
      if (si === 0 && meta && seg.length >= 2 && haversineKm(meta.startCoord, meta.endCoord) > 0.4) {
        const dDirect =
          haversineKm(seg[0], meta.startCoord) + haversineKm(seg[seg.length - 1], meta.endCoord);
        const dRev =
          haversineKm(seg[seg.length - 1], meta.startCoord) + haversineKm(seg[0], meta.endCoord);
        if (dRev < dDirect) ordered = [...seg].reverse();
      }
      return indexPolyline(ordered);
    });
    let mainSeg = indexedSegs[0];
    indexedSegs.forEach((s) => {
      if (s.totalLenM > mainSeg.totalLenM) mainSeg = s;
    });

    // Project stations belonging to this line onto mainSeg
    const lineStops = [];
    const thsrDistByNorm = {};
    stations.forEach((s) => {
      if (!(s.lines || []).includes(lineCode)) return;
      const proj = projectPointOnIndexedSeg(mainSeg, s.lat, s.lng);
      if (proj.offsetM < 1200) {
        const norm = normalizeTwStationName(s.name_zh);
        const stopRec = {
          code: s.code,
          ref: s.ref,
          name_zh: s.name_zh,
          normName: norm,
          lat: s.lat,
          lng: s.lng,
          distM: proj.distM,
        };
        lineStops.push(stopRec);
        if (lineCode === 'THSR') thsrDistByNorm[norm] = stopRec;
      }
    });
    lineStops.sort((a, b) => a.distM - b.distM);

    lines[lineCode] = {
      lineCode,
      system: obj.system,
      mainSeg,
      segs: indexedSegs,
      stops: lineStops,
      thsrDistByNorm,
    };
  });

  // Build stitched multi-junction TRA composite polylines so cross-junction legs never crow-fly off-track
  const findJunc = (normNm, fallback) => {
    const s = osmByNorm.get(`tra:${normNm}`);
    return s ? [s.lat, s.lng] : fallback;
  };
  const jKhh = findJunc('高雄', [22.6393, 120.3025]);
  const jChg = findJunc('彰化', [24.0816, 120.5385]);
  const jZhn = findJunc('竹南', [24.6866, 120.8806]);
  const jBdu = findJunc('八堵', [25.1084, 121.7289]);
  const jKel = findJunc('基隆', [25.1340, 121.7399]);
  const jSan = findJunc('蘇澳新', [24.6090, 121.8270]);
  const jSua = findJunc('蘇澳', [24.5954, 121.8511]);
  const jTtt = findJunc('臺東', [22.7935, 121.1232]);
  const jZhz = findJunc('中洲', [22.9045, 120.2528]);
  const jCy = findJunc('嘉義', [23.4791, 120.4412]);
  const jErs = findJunc('二水', [23.8132, 120.6182]);
  const jHsz = findJunc('新竹', [24.8016, 120.9716]);
  const jZhz2 = findJunc('竹中', [24.7815, 121.0312]);
  const jSdl = findJunc('三貂嶺', [25.0655, 121.8226]);
  const jRfg = findJunc('瑞芳', [25.1089, 121.8062]);

  const rawWest0 = railTracks.lines?.TRA_WEST?.lines?.[0] || [];
  const rawWest1 = railTracks.lines?.TRA_WEST?.lines?.[1] || [];
  const rawCoast0 = railTracks.lines?.TRA_COAST?.lines?.[0] || [];
  const rawEast0 = railTracks.lines?.TRA_EAST?.lines?.[0] || [];
  const rawEast1 = railTracks.lines?.TRA_EAST?.lines?.[1] || [];
  const rawSouth0 = railTracks.lines?.TRA_SOUTH?.lines?.[0] || [];
  const rawShalun0 = railTracks.lines?.TRA_SHALUN?.lines?.[0] || [];
  const rawNeiwan0 = railTracks.lines?.TRA_NEIWAN?.lines?.[0] || [];
  const rawNeiwan1 = railTracks.lines?.TRA_NEIWAN?.lines?.[1] || [];
  const rawPingxi0 = railTracks.lines?.TRA_PINGXI?.lines?.[0] || [];
  const rawPingxi1 = railTracks.lines?.TRA_PINGXI?.lines?.[1] || [];
  const rawJiji0 = railTracks.lines?.TRA_JIJI?.lines?.[0] || [];

  const traCompositeRoutes = [];
  const addComposite = (id, lineCode, pts) => {
    if (Array.isArray(pts) && pts.length >= 2) {
      traCompositeRoutes.push({ id, lineCode, seg: indexPolyline(pts) });
    }
  };

  const mtnFullPts = stitchPaths(
    slicePath(rawWest0, jKhh, jChg),
    slicePath(rawWest1, jChg, jZhn),
    slicePath(rawWest0, jZhn, jKel)
  );
  addComposite('mtn_full', 'TRA_WEST', mtnFullPts);
  addComposite('coast_full', 'TRA_COAST', rawWest0);
  addComposite(
    'east_mtn_full',
    'TRA_EAST',
    stitchPaths(
      slicePath(mtnFullPts, jKhh, jBdu),
      slicePath(rawEast1, jBdu, jSan),
      slicePath(rawEast0, jSan, jTtt)
    )
  );
  addComposite(
    'east_coast_full',
    'TRA_EAST',
    stitchPaths(
      slicePath(rawWest0, jKhh, jBdu),
      slicePath(rawEast1, jBdu, jSan),
      slicePath(rawEast0, jSan, jTtt)
    )
  );
  addComposite(
    'east_suao_full',
    'TRA_EAST',
    stitchPaths(slicePath(mtnFullPts, jKhh, jBdu), slicePath(rawEast1, jBdu, jSua))
  );
  addComposite(
    'south_loop_full',
    'TRA_SOUTH',
    stitchPaths(
      slicePath(rawWest0, jChg, jKhh),
      slicePath(rawSouth0, jKhh, jTtt),
      slicePath(rawEast0, jTtt, jSan)
    )
  );
  const jDdnWest = [24.11358, 120.57983];
  const jDdnCoast = [24.11403, 120.57897];
  addComposite(
    'chengzhui_n',
    'TRA_WEST',
    stitchPaths(slicePath(rawWest1, jZhn, jDdnWest), slicePath(rawCoast0, jDdnCoast, jZhn))
  );
  addComposite(
    'chengzhui_s',
    'TRA_WEST',
    stitchPaths(slicePath(rawWest1, jZhn, jDdnWest), slicePath(rawCoast0, jDdnCoast, jChg))
  );
  addComposite(
    'shalun_full',
    'TRA_SHALUN',
    stitchPaths(slicePath(rawWest0, jCy, jZhz), slicePath(rawShalun0, jZhz, [22.92381, 120.28632]))
  );
  addComposite(
    'liujia_full',
    'TRA_NEIWAN',
    stitchPaths(slicePath(rawNeiwan0, jHsz, jZhz2), slicePath(rawNeiwan1, jZhz2, [24.80765, 121.03936]))
  );
  addComposite(
    'pingxi_full_jing',
    'TRA_PINGXI',
    stitchPaths(slicePath(rawEast1, jBdu, jSdl), slicePath(rawPingxi0, jSdl, [25.02355, 121.72267]))
  );
  addComposite(
    'pingxi_full_shen',
    'TRA_PINGXI',
    stitchPaths(slicePath(rawEast1, jBdu, jRfg), slicePath(rawPingxi1, jRfg, [25.13477, 121.80417]))
  );
  addComposite(
    'jiji_full',
    'TRA_JIJI',
    stitchPaths(slicePath(rawWest0, jChg, jErs), slicePath(rawJiji0, jErs, [23.83393, 120.86745]))
  );

  const idx = { lines, osmByNorm, osmByRef, traCompositeRoutes, traLegCache: new Map() };
  trackCache.set(railTracks, idx);
  return idx;
}

function traColorByClass(typeZh) {
  const s = String(typeZh || '');
  if (s.includes('3000') || s.includes('普悠瑪') || s.includes('太魯閣')) return '#b91c1c';
  if (s.includes('自強')) return '#dc2626';
  if (s.includes('莒光')) return '#d97706';
  if (s.includes('區間快')) return '#0369a1';
  return '#1e3a8a';
}

function findActiveLeg(stops, curMin) {
  if (!Array.isArray(stops) || stops.length < 2) return null;
  for (const offset of [0, 1440]) {
    const t = curMin + offset;
    if (t < stops[0][2] - 1 || t > stops[stops.length - 1][1] + 1) continue;
    for (let i = 0; i < stops.length - 1; i++) {
      const a = stops[i];
      const b = stops[i + 1];
      if (t >= a[1] && t <= a[2]) {
        const prev = i > 0 ? stops[i - 1] : stops[0];
        const next = stops[i + 1];
        return {
          at: a,
          prev,
          next,
          atIdx: i,
          prevIdx: Math.max(0, i - 1),
          nextIdx: i + 1,
          t,
          frac: 0,
          dwelling: true,
          atStation: a[0],
        };
      }
      if (t >= a[2] && t <= b[1]) {
        const dur = Math.max(0.25, b[1] - a[2]);
        const frac = Math.max(0, Math.min(1, (t - a[2]) / dur));
        return {
          at: null,
          prev: a,
          next: b,
          atIdx: -1,
          prevIdx: i,
          nextIdx: i + 1,
          t,
          frac,
          dwelling: false,
          atStation: null,
        };
      }
    }
    const last = stops[stops.length - 1];
    if (t >= last[1] && t <= last[1] + 1) {
      return {
        at: last,
        prev: stops[stops.length - 2],
        next: last,
        atIdx: stops.length - 1,
        prevIdx: stops.length - 2,
        nextIdx: stops.length - 1,
        t,
        frac: 0,
        dwelling: true,
        atStation: last[0],
      };
    }
  }
  return null;
}

function parseFerryTerminals(zh) {
  const clean = String(zh || '').replace(/\s*\(.*?\)\s*/g, '').trim();
  const parts = clean.split(/↔|－|⇄|-/).map((x) => x.trim()).filter(Boolean);
  if (parts.length >= 2) return [parts[0], parts[1]];
  return [clean || '港口', '對岸碼頭'];
}

export function estimateLiveTaiwanVehicles({
  railTracks,
  railSchedule,
  traLiveBoard,
  ferryRoutesData,
  overlays,
  selectedRailSystems = [],
  nowMs = Date.now(),
}) {
  const vehicles = [];
  const dt = new Date(nowMs);
  const twHour = (dt.getUTCHours() + 8) % 24;
  const twMin = dt.getUTCMinutes();
  const twSec = dt.getUTCSeconds();
  const curMin = twHour * 60 + twMin + twSec / 60;

  const wantSys = new Set();
  if (overlays?.thsr) wantSys.add('thsr');
  if (overlays?.tra) wantSys.add('tra');
  if (overlays?.mrt) {
    wantSys.add('tpe_mrt');
    wantSys.add('ty_mrt');
    wantSys.add('txg_mrt');
    wantSys.add('khh_mrt');
  }
  if (overlays?.lrt) wantSys.add('lrt');

  const trackIdx = getTrackIndex(railTracks);
  const coveredSystems = new Set();

  // 1. Official TDX THSR Real Scheduled Trains projected onto 2m OSM curved THSR track
  if (
    trackIdx?.lines?.THSR &&
    wantSys.has('thsr') &&
    selectedRailSystems.includes('thsr') &&
    Array.isArray(railSchedule?.thsr) &&
    railSchedule.thsr.length
  ) {
    const thsrLineIdx = trackIdx.lines.THSR;
    const stnNames = railSchedule.thsrStations || {};
    const seenNos = new Set();
    let addedThsr = 0;

    railSchedule.thsr.forEach((rec) => {
      const [trainNo, dir, startZh, endZh, serviceClass, stops] = rec;
      if (seenNos.has(trainNo)) return;
      const leg = findActiveLeg(stops, curMin);
      if (!leg) return;

      const prevName = stnNames[leg.prev[0]] || startZh;
      const nextName = stnNames[leg.next[0]] || endZh;
      const atName = leg.at ? stnNames[leg.at[0]] || prevName : '';
      const dPrev = thsrLineIdx.thsrDistByNorm[normalizeTwStationName(prevName)]?.distM;
      const dNext = thsrLineIdx.thsrDistByNorm[normalizeTwStationName(nextName)]?.distM;
      const dAt = leg.at ? thsrLineIdx.thsrDistByNorm[normalizeTwStationName(atName)]?.distM : undefined;

      let pos;
      let bearBase = true;
      if (leg.dwelling && dAt !== undefined) {
        pos = sampleIndexedPath(thsrLineIdx.mainSeg, dAt);
        bearBase = dNext !== undefined ? dNext >= dAt : dPrev !== undefined ? dAt >= dPrev : dir === 0;
      } else {
        if (dPrev === undefined || dNext === undefined) return;
        const distM = dPrev + (dNext - dPrev) * leg.frac;
        pos = sampleIndexedPath(thsrLineIdx.mainSeg, distM);
        bearBase = dNext >= dPrev;
      }
      if (!pos) return;
      seenNos.add(trainNo);
      addedThsr += 1;

      const dKey = dir === 1 ? 1 : 0;
      const dLabel = dKey === 0 ? '南下' : '北上';
      const bear = bearBase ? pos.bearing : (pos.bearing + 180) % 360;
      const etaMin = Math.max(0, Math.round(leg.next[1] - leg.t));
      const nextIdx = leg.nextIdx ?? stops.findIndex(([sid]) => sid === leg.next[0]);
      const nextStopsPreview = (nextIdx >= 0 ? stops.slice(nextIdx, nextIdx + 3) : []).map((s) => ({
        nameZh: stnNames[s[0]] || s[0],
        depTime: formatTaipeiHHMM(s[2] ?? s[1]),
      }));
      const nextPlat = resolveRailPlatform(nextName, 'THSR', dKey, serviceClass || '標準車', trainNo, dLabel, endZh);
      const firstDepM = stops[0]?.[2] ?? stops[0]?.[1] ?? 0;
      const totalDurationMin = Math.max(1, (stops[stops.length - 1]?.[1] ?? 0) - firstDepM);
      const progressPct = Math.max(0, Math.min(100, Math.round(((leg.t - firstDepM) / totalDurationMin) * 100)));

      vehicles.push({
        id: `thsr-${trainNo}`,
        kind: 'THSR',
        system: 'thsr',
        lineCode: 'THSR',
        lineZh: '台灣高鐵',
        trainNo: `${trainNo}次`,
        shortNo: trainNo,
        serviceClass: serviceClass || '標準車',
        isExpress: true,
        directionZh: dLabel,
        dirShort: dKey === 0 ? '南' : '北',
        originZh: startZh,
        destZh: endZh,
        atStationZh: atName ? `${atName}站` : '',
        prevStationZh: `${prevName}站`,
        nextStationZh: `${nextName}站`,
        nextPlatform: nextPlat.platform,
        nextArrTime: formatTaipeiHHMM(leg.next[1]),
        originDepTime: formatTaipeiHHMM(firstDepM),
        finalArrTime: formatTaipeiHHMM(stops[stops.length - 1][1]),
        stopsCount: stops.length,
        totalDurationMin,
        nextStopsPreview,
        etaMin,
        delayMin: 0,
        hasLiveBoard: false,
        isOfficial: true,
        dwelling: leg.dwelling,
        arriving: !leg.dwelling && etaMin <= 1,
        progressPct,
        speedKmh: leg.dwelling ? 0 : serviceClass === '直達車' ? 285 : 245,
        label: trainNo,
        color: '#ea580c',
        lat: pos.lat,
        lng: pos.lng,
        bearing: bear,
      });
    });

    if (addedThsr > 0) coveredSystems.add('thsr');
  }

  // 2. Official TDX TRA Real Scheduled + LiveBoard Delayed Trains projected onto stitched OSM TRA corridors
  if (
    trackIdx &&
    wantSys.has('tra') &&
    selectedRailSystems.includes('tra') &&
    Array.isArray(railSchedule?.tra) &&
    railSchedule.tra.length
  ) {
    const traNames = railSchedule.traStations || {};
    const liveByNo = traLiveBoard?.byTrainNo || {};
    const seenTraNos = new Set();
    let addedTra = 0;

    const findOsmTraStation = (sid) => {
      const sRef = trackIdx.osmByRef.get(String(sid).trim());
      if (sRef) return sRef;
      const nm = traNames[sid];
      if (!nm) return null;
      return trackIdx.osmByNorm.get(`tra:${normalizeTwStationName(nm)}`) || null;
    };

    const matchBestTraSegment = (tripLine, sidA, sidB, stnA, stnB) => {
      const cKey = `${tripLine || 0}:${sidA}:${sidB}`;
      if (trackIdx.traLegCache.has(cKey)) return trackIdx.traLegCache.get(cKey);

      const straightM = haversineKm([stnA.lat, stnA.lng], [stnB.lat, stnB.lng]) * 1000;
      const maxTrackM = Math.max(25000, straightM * 2.8);
      let best = null;
      let bestScore = Infinity;

      const candidates = [];
      (trackIdx.traCompositeRoutes || []).forEach((cr) => {
        candidates.push({ id: cr.id, lineCode: cr.lineCode, seg: cr.seg, isComposite: true });
      });
      ['TRA_COAST', 'TRA_EAST', 'TRA_SOUTH', 'TRA_PINGXI', 'TRA_NEIWAN', 'TRA_JIJI', 'TRA_SHALUN'].forEach((lc) => {
        const lObj = trackIdx.lines[lc];
        if (!lObj) return;
        lObj.segs.forEach((seg, si) => {
          candidates.push({ id: `${lc}_${si}`, lineCode: lc, seg, isComposite: false });
        });
      });

      for (const cand of candidates) {
        const rA = projectPointOnIndexedSeg(cand.seg, stnA.lat, stnA.lng);
        const rB = projectPointOnIndexedSeg(cand.seg, stnB.lat, stnB.lng);
        const trackDistM = Math.abs(rB.distM - rA.distM);
        if (rA.offsetM >= 1500 || rB.offsetM >= 1500 || trackDistM <= 80 || trackDistM > maxTrackM) continue;

        let penalty = cand.isComposite ? 0 : -1500;
        if (tripLine === 1) {
          if (cand.lineCode === 'TRA_COAST' || cand.id === 'coast_full' || cand.id === 'east_coast_full') {
            penalty += 500000;
          }
        } else if (tripLine === 2) {
          if (cand.id === 'mtn_full' || cand.id === 'east_mtn_full') {
            penalty += 500000;
          }
        } else if (tripLine === 3) {
          if (cand.id.startsWith('chengzhui')) {
            penalty -= 20000;
          }
        }

        const score = penalty + trackDistM + (rA.offsetM + rB.offsetM) * 3;
        if (score < bestScore) {
          bestScore = score;
          best = { seg: cand.seg, lineCode: cand.lineCode, prevD: rA.distM, nextD: rB.distM };
        }
      }

      trackIdx.traLegCache.set(cKey, best);
      return best;
    };

    railSchedule.tra.forEach((rec) => {
      const [trainNo, dir, typeZh, tripLine, startZh, endZh, stops] = rec;
      if (seenTraNos.has(trainNo)) return;
      const liveInfo = liveByNo[trainNo];
      const delayMin = liveInfo ? liveInfo.delayMin || 0 : 0;
      const effCurMin = curMin - delayMin;

      const leg = findActiveLeg(stops, effCurMin);
      if (!leg) return;

      const isTermDwell = leg.dwelling && leg.atIdx === stops.length - 1;
      const posStartStop = isTermDwell ? leg.prev : (leg.at || leg.prev);
      const posEndStop = isTermDwell ? leg.at : leg.next;
      const pOsm = findOsmTraStation(posStartStop[0]);
      const nOsm = findOsmTraStation(posEndStop[0]);
      if (!pOsm || !nOsm) return;

      const matched = matchBestTraSegment(tripLine, posStartStop[0], posEndStop[0], pOsm, nOsm);
      const segFrac = leg.dwelling ? (isTermDwell ? 1 : 0) : leg.frac;
      let bestLineCode = matched?.lineCode || 'TRA_WEST';
      let lat;
      let lng;
      let bear;
      if (matched) {
        const distM = matched.prevD + (matched.nextD - matched.prevD) * segFrac;
        const pos = sampleIndexedPath(matched.seg, distM);
        if (!pos) return;
        lat = pos.lat;
        lng = pos.lng;
        bear = matched.nextD >= matched.prevD ? pos.bearing : (pos.bearing + 180) % 360;
      } else {
        lat = pOsm.lat + (nOsm.lat - pOsm.lat) * segFrac;
        lng = pOsm.lng + (nOsm.lng - pOsm.lng) * segFrac;
        bear = bearingBetween([pOsm.lat, pOsm.lng], [nOsm.lat, nOsm.lng]);
      }

      seenTraNos.add(trainNo);
      addedTra += 1;

      const comp = compassDirFromDelta(nOsm.lat - pOsm.lat, nOsm.lng - pOsm.lng);
      const railDirZh = dir === 1 ? '逆行' : '順行';
      const tripLineTag = tripLine === 1 ? '山線' : tripLine === 2 ? '海線' : tripLine === 3 ? '成追線' : '';
      const etaMin = Math.max(0, Math.round(leg.next[1] + delayMin - curMin));
      const isExpress =
        typeZh.includes('自強') ||
        typeZh.includes('普悠瑪') ||
        typeZh.includes('太魯閣') ||
        typeZh.includes('莒光');

      const prevNm = (traNames[leg.prev[0]] || findOsmTraStation(leg.prev[0])?.name_zh || '').replace(/車站$/, '');
      const nextNm = (traNames[leg.next[0]] || findOsmTraStation(leg.next[0])?.name_zh || '').replace(/車站$/, '');
      const atNm = leg.at ? (traNames[leg.at[0]] || findOsmTraStation(leg.at[0])?.name_zh || '').replace(/車站$/, '') : '';
      const nextIdx = leg.nextIdx ?? stops.findIndex(([sid]) => sid === leg.next[0]);
      const nextStopsPreview = (nextIdx >= 0 ? stops.slice(nextIdx, nextIdx + 3) : []).map((s) => ({
        nameZh: (traNames[s[0]] || s[0]).replace(/車站$/, ''),
        depTime: formatTaipeiHHMM((s[2] ?? s[1]) + delayMin),
      }));
      const nextPlat = resolveRailPlatform(
        nextNm,
        bestLineCode,
        dir === 1 ? 1 : 0,
        typeZh || '區間車',
        trainNo,
        railDirZh,
        endZh
      );
      const firstDepM = stops[0]?.[2] ?? stops[0]?.[1] ?? 0;
      const totalDurationMin = Math.max(1, (stops[stops.length - 1]?.[1] ?? 0) - firstDepM);
      const progressPct = Math.max(0, Math.min(100, Math.round(((leg.t - firstDepM) / totalDurationMin) * 100)));

      vehicles.push({
        id: `tra-${trainNo}`,
        kind: 'TRA',
        system: 'tra',
        lineCode: bestLineCode,
        lineZh: RAIL_LINE_BY_CODE[bestLineCode]?.name_zh?.split(' ')[0] || '台鐵幹線',
        trainNo: `${trainNo}次`,
        shortNo: trainNo,
        serviceClass: typeZh || '區間車',
        tripLineTag,
        isExpress,
        directionZh: `${railDirZh} · ${comp.full}`,
        dirShort: comp.short,
        originZh: startZh,
        destZh: endZh,
        atStationZh: atNm ? `${atNm}站` : '',
        prevStationZh: `${prevNm || startZh}站`,
        nextStationZh: `${nextNm || endZh}站`,
        nextPlatform: nextPlat.platform,
        nextArrTime: formatTaipeiHHMM(leg.next[1] + delayMin),
        originDepTime: formatTaipeiHHMM(firstDepM),
        finalArrTime: formatTaipeiHHMM(stops[stops.length - 1][1] + delayMin),
        stopsCount: stops.length,
        totalDurationMin,
        nextStopsPreview,
        etaMin,
        delayMin,
        hasLiveBoard: Boolean(liveInfo),
        isOfficial: true,
        dwelling: leg.dwelling,
        arriving: !leg.dwelling && etaMin <= 1,
        progressPct,
        speedKmh: leg.dwelling ? 0 : isExpress ? 110 : 75,
        label: trainNo,
        color: traColorByClass(typeZh),
        lat,
        lng,
        bearing: bear,
      });
    });

    if (addedTra > 0) coveredSystems.add('tra');
  }

  // 3. MRT, LRT, and Fallback THSR/TRA (if overnight/offline) along oriented OSM polylines
  if (twHour >= 0 && twHour < 5) {
    // Metro & LRT shut down 00:00-05:00 unless overnight THSR/TRA matched above
  } else {
    const tSec = nowMs / 1000;
    ALL_RAIL_LINES.forEach((ln) => {
      if (!wantSys.has(ln.system) || !selectedRailSystems.includes(ln.system)) return;
      if (coveredSystems.has(ln.system)) return;
      const lineIdx = trackIdx?.lines?.[ln.code];
      if (!lineIdx || lineIdx.mainSeg.totalLenM < 800) return;

      const meta = LINE_DIRECTION_META[ln.code];
      const mainSeg = lineIdx.mainSeg;
      const maxLen = mainSeg.totalLenM;
      const stops = lineIdx.stops;

      const speedMps =
        ln.system === 'thsr'
          ? 68
          : ln.system === 'tra'
            ? 24
            : ln.code === 'TY_AIR'
              ? 20
              : ln.code === 'TY_COM'
                ? 13
                : ln.system === 'lrt'
                  ? 8
                  : 13;
      const countPerDir = ln.system === 'thsr' ? 5 : ln.system === 'tra' ? 4 : 3;
      const cycleSec = maxLen / speedMps;
      const lineShort = ln.code
        .replace('TPE_', '')
        .replace('KHH_', '')
        .replace('TY_AIR', 'A直')
        .replace('TY_COM', 'A普');

      for (let dir = 0; dir < 2; dir++) {
        for (let k = 0; k < countPerDir; k++) {
          const phase = ((tSec / cycleSec) + k / countPerDir + dir * 0.17) % 1;
          const dist = dir === 0 ? phase * maxLen : (1 - phase) * maxLen;
          const pos = sampleIndexedPath(mainSeg, dist);
          if (!pos) continue;

          // Compute exact prev/at/next OSM station along mainSeg
          let prevStn = stops[0]?.name_zh || meta?.startDestZh || '';
          let nextStn = stops[stops.length - 1]?.name_zh || meta?.endDestZh || '';
          let atStationZh = '';
          let dwelling = false;
          let arriving = false;
          let etaMin = Math.max(1, Math.round((maxLen * 0.15) / speedMps / 60));
          let anchorArrMin = curMin + etaMin;
          const progressPct = Math.max(0, Math.min(100, Math.round(phase * 100)));

          if (stops.length >= 2) {
            const step = dir === 0 ? 1 : -1;
            let prevIdx = 0;
            let nextIdx = stops.length - 1;
            if (dir === 0) {
              const ni = stops.findIndex((s) => s.distM >= dist);
              if (ni === -1) {
                prevIdx = stops.length - 2;
                nextIdx = stops.length - 1;
              } else if (ni === 0) {
                prevIdx = 0;
                nextIdx = Math.min(1, stops.length - 1);
              } else {
                prevIdx = ni - 1;
                nextIdx = ni;
              }
            } else {
              let ni = -1;
              for (let sIdx = stops.length - 1; sIdx >= 0; sIdx--) {
                if (stops[sIdx].distM <= dist) {
                  ni = sIdx;
                  break;
                }
              }
              if (ni === -1) {
                prevIdx = Math.min(1, stops.length - 1);
                nextIdx = 0;
              } else if (ni === stops.length - 1) {
                prevIdx = stops.length - 1;
                nextIdx = Math.max(0, stops.length - 2);
              } else {
                prevIdx = ni + 1;
                nextIdx = ni;
              }
            }

            const distToPrevM = Math.abs(dist - stops[prevIdx].distM);
            const distToNextM = Math.abs(stops[nextIdx].distM - dist);
            const nearNext = distToNextM < 130;
            const nearPrev = distToPrevM < 90;
            if (nearNext || nearPrev) {
              dwelling = true;
              const atIdx = nearNext ? nextIdx : prevIdx;
              atStationZh = stops[atIdx].name_zh;
              const adjPrevIdx = Math.max(0, Math.min(stops.length - 1, atIdx - step));
              const adjNextIdx = Math.max(0, Math.min(stops.length - 1, atIdx + step));
              prevStn = stops[adjPrevIdx].name_zh;
              nextStn = stops[adjNextIdx].name_zh;
              const hopM = Math.abs(stops[adjNextIdx].distM - stops[atIdx].distM);
              etaMin = Math.max(0, Math.round(hopM / speedMps / 60));
              anchorArrMin = curMin;
            } else {
              prevStn = stops[prevIdx].name_zh;
              nextStn = stops[nextIdx].name_zh;
              const minToNext = distToNextM / speedMps / 60;
              etaMin = Math.max(0, Math.round(minToNext));
              arriving = distToNextM < 420 || etaMin <= 1;
              anchorArrMin = curMin + minToNext;
            }
          }

          const numBase = (ln.code === 'TY_AIR' ? 200 : 100) + ((twHour * 10 + k * 4 + dir) % 88);
          const trainNo =
            ln.system === 'thsr'
              ? `0${600 + k * 6 + dir}次`
              : ln.system === 'tra'
                ? `${1100 + k * 8 + (dir === 0 ? 2 : 1)}次`
                : ln.system === 'lrt'
                  ? `${lineShort}-${String(10 + k * 3 + dir).padStart(2, '0')}次`
                  : `${lineShort}-${numBase}次`;
          const svcClass =
            ln.system === 'thsr'
              ? k % 2 === 0
                ? '直達車'
                : '標準車'
              : ln.system === 'tra'
                ? k === 0
                  ? '自強(3000)'
                  : '區間快'
                : ln.code === 'TY_AIR'
                  ? '直達車'
                  : ln.code === 'TY_COM'
                    ? '普通車'
                    : ln.system === 'lrt'
                      ? '輕軌列車'
                      : '一般列車';

          const directionZh = dir === 0 ? meta?.dir0Zh || '順行' : meta?.dir1Zh || '逆行';
          const dirShort = dir === 0 ? meta?.dir0Short || '南' : meta?.dir1Short || '北';
          const originZh = dir === 0 ? meta?.startDestZh || '' : meta?.endDestZh || '';
          const destZh = dir === 0 ? meta?.endDestZh || '' : meta?.startDestZh || '';
          const nextPlat = resolveRailPlatform(
            nextStn,
            ln.code,
            dir,
            svcClass,
            trainNo,
            directionZh,
            destZh
          );

          let vLat = pos.lat;
          let vLng = pos.lng;
          if (ln.code === 'TY_AIR' || ln.code === 'TY_COM') {
            const rad = ((pos.bearing || 0) * Math.PI) / 180;
            const nx = Math.cos(rad);
            const ny = -Math.sin(rad);
            const side = ln.code === 'TY_AIR' ? 1 : -1;
            vLat += ny * 0.00022 * side;
            vLng += nx * 0.00022 * side;
          }

          vehicles.push({
            id: `veh-${ln.code}-${dir}-${k}`,
            kind: ln.system === 'thsr' ? 'THSR' : ln.system === 'tra' ? 'TRA' : ln.system === 'lrt' ? 'LRT' : 'MRT',
            system: ln.system,
            lineCode: ln.code,
            lineZh: ln.name_zh.split(' ')[0],
            trainNo,
            shortNo: trainNo.replace('次', ''),
            serviceClass: svcClass,
            isExpress: ln.system === 'thsr' || ln.system === 'tra' || ln.code === 'TY_AIR',
            directionZh,
            dirShort,
            originZh,
            destZh,
            atStationZh,
            prevStationZh: prevStn,
            nextStationZh: nextStn,
            nextPlatform: nextPlat.platform,
            nextArrTime: formatTaipeiHHMM(anchorArrMin),
            stopsCount: stops.length || ln.stations?.length || 14,
            etaMin,
            delayMin: 0,
            hasLiveBoard: false,
            isOfficial: false,
            dwelling,
            arriving,
            progressPct,
            anchorArrMin,
            speedKmh: dwelling ? 0 : Math.round(speedMps * 3.6),
            label: lineShort,
            color: ln.color,
            lat: vLat,
            lng: vLng,
            bearing: dir === 0 ? pos.bearing : (pos.bearing + 180) % 360,
          });
        }
      }
    });
  }

  // 4. Path-locked Ferries when Ports & Ferries overlay is enabled
  if (overlays?.ports && Array.isArray(ferryRoutesData?.routes)) {
    const tSec = nowMs / 1000;
    ferryRoutesData.routes.forEach((rt, idx) => {
      if (!Array.isArray(rt.line) || rt.line.length < 2) return;
      const seg = indexPolyline(rt.line);
      if (seg.totalLenM < 500) return;
      const cycleSec = Math.max(240, seg.totalLenM / 9.5);
      const phase = ((tSec / cycleSec) + idx * 0.23) % 1;
      const dir = idx % 2;
      const dist = dir === 0 ? phase * seg.totalLenM : (1 - phase) * seg.totalLenM;
      const pos = sampleIndexedPath(seg, dist);
      if (!pos) return;
      const [termA, termB] = parseFerryTerminals(rt.zh);
      const originZh = dir === 0 ? termA : termB;
      const destZh = dir === 0 ? termB : termA;
      const remM = dir === 0 ? seg.totalLenM - dist : dist;
      const etaMin = Math.max(1, Math.round(remM / 9.5 / 60));
      const runNum = `#${String(idx + 1).padStart(2, '0')}`;
      vehicles.push({
        id: `ferry-${rt.id}`,
        kind: 'FERRY',
        system: 'ports',
        lineCode: rt.id,
        lineZh: rt.zh,
        trainNo: `船班 ${runNum}`,
        shortNo: rt.shortZh || '渡輪',
        serviceClass: '交通船/客輪',
        directionZh: `往 ${destZh}`,
        dirShort: '航',
        originZh,
        destZh,
        prevStationZh: originZh,
        nextStationZh: destZh,
        nextArrTime: formatTaipeiHHMM(curMin + etaMin),
        etaMin,
        delayMin: 0,
        hasLiveBoard: false,
        isOfficial: false,
        speedKmh: 34,
        label: rt.shortZh || '渡輪',
        color: '#0284c7',
        lat: pos.lat,
        lng: pos.lng,
        bearing: dir === 0 ? pos.bearing : (pos.bearing + 180) % 360,
      });
    });
  }

  return vehicles;
}
