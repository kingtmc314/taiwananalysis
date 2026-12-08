// Multimodal Taiwan Journey Planner & Norikae Annai (台灣乘換案內) Engine
// Supports THSR, TRA, TPE/TY/TXG/KHH MRT, LRT + OSRM Driving & ETC Tolls, Via Stations,
// Early/Easy/Cheap (早/樂/安) Ranking, Official Timetable Sync, Platforms, & IC vs Cash Fares.

import { computeEtcToll } from '../data/twHighwaysData';
import {
  ALL_RAIL_LINES,
  LINE_DIRECTION_META,
  RAIL_LINE_BY_CODE,
  RAIL_STATIONS,
  RAIL_STATION_LIST,
  RAIL_WALK_INTERCHANGES,
  formatTaipeiHHMM,
  getThsrFareNt,
  normalizeTwStationName,
} from '../data/twRailData';
import { RAIL_INTERCHANGE_HUBS } from '../data/twRailInterchange';
import { getRailTextColor, RAIL_LINE_SHORT, resolveRailPlatform } from './railPlatform';
import { calcTraFare2025, estimateMetroHopMin } from './railTrainDetail';
import { haversineKm } from './metrics';
import { matchRealTrackLeg } from './twVehicleEstimator';

export const NORIKAE_LANDMARKS = [
  { id: 'lm-tpe101', zh: '台北 101', en: 'Taipei 101', lat: 25.0339, lng: 121.5645, tag: '地標' },
  { id: 'lm-tpe-apt', zh: '桃園國際機場', en: 'Taoyuan Int. Airport (TPE)', lat: 25.0797, lng: 121.2342, tag: '機場' },
  { id: 'lm-jiufen', zh: '九份老街', en: 'Jiufen Old Street', lat: 25.1099, lng: 121.8452, tag: '景點' },
  { id: 'lm-tamsui', zh: '淡水老街', en: 'Tamsui Old Street', lat: 25.1678, lng: 121.4455, tag: '景點' },
  { id: 'lm-hsp', zh: '新竹科學園區', en: 'Hsinchu Science Park', lat: 24.782, lng: 121.007, tag: '園區' },
  { id: 'lm-sml', zh: '日月潭水社', en: 'Sun Moon Lake', lat: 23.8664, lng: 120.9034, tag: '風景區' },
  { id: 'lm-alishan', zh: '阿里山森林遊樂區', en: 'Alishan National Forest', lat: 23.5105, lng: 120.8027, tag: '風景區' },
  { id: 'lm-pier2', zh: '高雄駁二特區', en: 'Pier-2 Art Center', lat: 22.6199, lng: 120.2818, tag: '景點' },
  { id: 'lm-kenting', zh: '墾丁大街', en: 'Kenting Night Market', lat: 21.9454, lng: 120.7974, tag: '景點' },
];

const SYS_SHORT_LABEL = {
  thsr: '高鐵',
  tra: '台鐵',
  tpe_mrt: '北捷',
  ty_mrt: '機捷',
  txg_mrt: '中捷',
  khh_mrt: '高捷',
  lrt: '輕軌',
  scenic_rail: '觀光鐵路',
  cable_car: '空中纜車',
};

let cachedSearchPlaces = null;
export function getSearchableNorikaePlaces() {
  if (cachedSearchPlaces) return cachedSearchPlaces;
  const stns = RAIL_STATION_LIST.map((st) => ({
    id: st.code,
    code: st.code,
    zh: st.name_zh,
    en: st.name_en,
    lat: st.lat,
    lng: st.lng,
    system: st.system,
    tag: SYS_SHORT_LABEL[st.system] || '車站',
    isStation: true,
  }));
  cachedSearchPlaces = [...stns, ...NORIKAE_LANDMARKS];
  return cachedSearchPlaces;
}

function nearestStations(lat, lng, filterFn = () => true, count = 4) {
  return RAIL_STATION_LIST.filter(filterFn)
    .map((st) => ({
      station: st,
      distKm: haversineKm([lat, lng], [st.lat, st.lng]),
    }))
    .sort((a, b) => a.distKm - b.distKm)
    .slice(0, count);
}

function resolveHubMemberToCanonical(mem) {
  if (RAIL_STATIONS[mem.code]) return mem.code;
  for (const alt of mem.altCodes || []) {
    if (RAIL_STATIONS[alt]) return alt;
  }
  if (mem.nameNorm) {
    const found = RAIL_STATION_LIST.find(
      (s) =>
        normalizeTwStationName(s.name_zh) === mem.nameNorm &&
        (mem.lineCodes || []).some((lc) => (s.lines || []).includes(lc))
    );
    if (found) return found.code;
  }
  return null;
}

// Build complete Taiwan multi-rail graph including all curated hubs + nearby <350m stations
function buildRailAdjacency(allowedSystems, { useExpress = true } = {}) {
  const adj = {};
  const addEdge = (u, v, costMin, mode, lineCode, distKm) => {
    if (u === v) return;
    if (!adj[u]) adj[u] = [];
    if (!adj[u].some((e) => e.to === v && e.lineCode === lineCode && e.mode === mode)) {
      adj[u].push({ to: v, costMin, mode, lineCode, distKm });
    }
  };

  ALL_RAIL_LINES.forEach((ln) => {
    if (allowedSystems && !allowedSystems.includes(ln.system)) return;
    if (!useExpress && ln.code === 'TY_AIR') return;
    const speedKmh =
      ln.system === 'thsr'
        ? 245
        : ln.system === 'tra'
          ? 88
          : ln.code === 'TY_AIR'
            ? 72
            : ln.code === 'TY_COM'
              ? 46
              : ln.system === 'scenic_rail'
                ? 24
                : ln.system === 'cable_car'
                  ? 18
                  : 38;
    for (let i = 0; i < ln.stations.length - 1; i++) {
      const a = ln.stations[i];
      const b = ln.stations[i + 1];
      const sa = RAIL_STATIONS[a];
      const sb = RAIL_STATIONS[b];
      if (!sa || !sb) continue;
      const dKm = Math.max(0.6, haversineKm([sa.lat, sa.lng], [sb.lat, sb.lng]));
      const mins = ln.system === 'ty_mrt'
        ? estimateMetroHopMin(sa, sb, 'ty_mrt', ln.code === 'TY_AIR')
        : Math.max(2, (dKm / speedKmh) * 60 + (ln.system === 'scenic_rail' || ln.system === 'cable_car' ? 3 : 1.2));
      addEdge(a, b, mins, ln.system, ln.code, dKm);
      addEdge(b, a, mins, ln.system, ln.code, dKm);
    }
  });

  RAIL_WALK_INTERCHANGES.forEach((x) => {
    const dest = x.virtualTo || x.to;
    if (!RAIL_STATIONS[x.from] || !RAIL_STATIONS[dest]) return;
    addEdge(x.from, dest, x.walkMins, 'walk_xfer', null, 0.25);
    addEdge(dest, x.from, x.walkMins, 'walk_xfer', null, 0.25);
  });

  // Connect all curated interchange hubs in full mesh
  RAIL_INTERCHANGE_HUBS.forEach((hub) => {
    const resolved = [];
    (hub.members || []).forEach((mem) => {
      const sc = resolveHubMemberToCanonical(mem);
      if (sc && !resolved.some((r) => r.code === sc)) {
        resolved.push({ code: sc, walkMins: mem.walkMins || 2 });
      }
    });
    for (let i = 0; i < resolved.length; i++) {
      for (let j = i + 1; j < resolved.length; j++) {
        const a = resolved[i];
        const b = resolved[j];
        const w = Math.max(2, Math.min(8, a.walkMins + b.walkMins || 3));
        addEdge(a.code, b.code, w, 'walk_xfer', null, 0.2);
        addEdge(b.code, a.code, w, 'walk_xfer', null, 0.2);
      }
    }
  });

  // Connect close physical station nodes <= 350m across different systems
  for (let i = 0; i < RAIL_STATION_LIST.length; i++) {
    const sa = RAIL_STATION_LIST[i];
    for (let j = i + 1; j < RAIL_STATION_LIST.length; j++) {
      const sb = RAIL_STATION_LIST[j];
      if (Math.abs(sa.lat - sb.lat) > 0.004 || Math.abs(sa.lng - sb.lng) > 0.004) continue;
      const dKm = haversineKm([sa.lat, sa.lng], [sb.lat, sb.lng]);
      if (dKm <= 0.35) {
        const w = Math.max(2, Math.round(dKm * 14));
        addEdge(sa.code, sb.code, w, 'walk_xfer', null, dKm);
        addEdge(sb.code, sa.code, w, 'walk_xfer', null, dKm);
      }
    }
  }

  return adj;
}

// Dijkstra over Taiwan rail graph (supports custom transfer penalty)
function findRailGraphPath(startCode, endCode, allowedSystems, xferPenalty = 4, { useExpress = true } = {}) {
  if (!RAIL_STATIONS[startCode] || !RAIL_STATIONS[endCode]) return null;
  if (startCode === endCode) return { totalRailMin: 0, legs: [] };

  const adj = buildRailAdjacency(allowedSystems, { useExpress });
  const dist = { [startCode]: 0 };
  const prev = {};
  const visited = new Set();
  const pq = [[0, startCode, null]];

  while (pq.length) {
    pq.sort((a, b) => a[0] - b[0]);
    const [curCost, u, prevLine] = pq.shift();
    if (visited.has(u)) continue;
    visited.add(u);
    if (u === endCode) break;

    for (const edge of adj[u] || []) {
      const isXfer = prevLine && edge.lineCode && prevLine !== edge.lineCode;
      const penalty = isXfer ? xferPenalty : edge.mode === 'walk_xfer' && prevLine ? 1.5 : 0;
      const nxt = curCost + edge.costMin + penalty;
      if (nxt < (dist[edge.to] ?? Infinity)) {
        dist[edge.to] = nxt;
        prev[edge.to] = { from: u, ...edge };
        pq.push([nxt, edge.to, edge.lineCode || prevLine]);
      }
    }
  }

  if (dist[endCode] === undefined) return null;
  const edges = [];
  let cur = endCode;
  while (prev[cur]) {
    edges.unshift({ to: cur, ...prev[cur] });
    cur = prev[cur].from;
  }

  // Group consecutive edges on the same line
  const legs = [];
  edges.forEach((e) => {
    const last = legs[legs.length - 1];
    if (last && last.lineCode === e.lineCode && last.mode === e.mode && e.mode !== 'walk_xfer') {
      last.toCode = e.to;
      last.durationMin += e.costMin;
      last.distKm += e.distKm;
      last.stops.push(e.to);
    } else if (last && last.mode === 'walk_xfer' && e.mode === 'walk_xfer') {
      last.toCode = e.to;
      last.durationMin += e.costMin;
      last.distKm += e.distKm;
      last.stops.push(e.to);
    } else {
      legs.push({
        mode: e.mode,
        lineCode: e.lineCode,
        fromCode: e.from,
        toCode: e.to,
        durationMin: e.costMin,
        distKm: e.distKm,
        stops: [e.from, e.to],
      });
    }
  });
  return { totalRailMin: dist[endCode], legs };
}

function estimateSingleLegFares(mode, lineCode, fromCode, toCode, distKm, serviceClass = '') {
  if (mode === 'walk_xfer' || mode === 'walk') return { cashNt: 0, icNt: 0 };
  if (mode === 'thsr') {
    const std = getThsrFareNt(fromCode, toCode) ?? Math.max(40, Math.round(distKm * 4.4));
    const ic = Math.max(35, Math.round((std * 0.97) / 5) * 5);
    return { cashNt: std, icNt: ic };
  }
  if (mode === 'tra') {
    const svc = String(serviceClass || '');
    const noIc = svc.includes('3000') || svc.includes('普悠瑪') || svc.includes('太魯閣');
    const isTze = svc.includes('自強') || noIc;
    const isChu = svc.includes('莒光');
    const tier = isTze ? 'tze' : isChu ? 'chu' : 'local';
    const cashNt = calcTraFare2025(distKm, tier);
    const icNt = noIc
      ? cashNt
      : (isTze || isChu) && distKm <= 50
        ? calcTraFare2025(distKm, 'local')
        : cashNt;
    return { cashNt, icNt };
  }
  if (mode === 'ty_mrt') {
    const base = Math.min(150, Math.max(20, Math.round(15 + distKm * 3.8)));
    return { cashNt: base, icNt: base };
  }
  if (mode === 'scenic_rail') {
    const base = lineCode === 'AFR_MAIN' ? Math.min(600, Math.max(100, Math.round(80 + distKm * 8))) : lineCode === 'WULAI_CART' ? 50 : 120;
    return { cashNt: base, icNt: base };
  }
  if (mode === 'cable_car') {
    const base = lineCode === 'CABLE_MAOKONG' ? 120 : lineCode === 'CABLE_SML' ? 380 : 250;
    return { cashNt: base, icNt: base };
  }
  if (mode === 'lrt') {
    const cash = lineCode === 'KHH_LRT' ? Math.min(35, Math.max(20, Math.round(20 + distKm * 1.5))) : 25;
    return { cashNt: cash, icNt: Math.max(20, cash - 5) };
  }
  const cash = Math.min(65, Math.max(20, Math.round(18 + distKm * 2.2)));
  return { cashNt: cash, icNt: cash };
}

function buildBoardingHint(mode, fromZh, toZh, serviceClass = '', lineCode = '') {
  if (mode === 'thsr') {
    if (serviceClass === '直達車') return '10–12車自由座 · 6–7車近高鐵月台電扶梯';
    return '10–12車自由座（尖峰加開9車）· 4/12車配大件行李架';
  }
  if (mode === 'tra') {
    if ((serviceClass || '').includes('3000') || (serviceClass || '').includes('普悠瑪') || (serviceClass || '').includes('太魯閣')) {
      return '全車對號入座（限持當次車票，禁電子票證）· 5–7車近剪票口';
    }
    return '第4–6車廂位置較近轉乘天橋/地下道出口';
  }
  if (mode === 'scenic_rail') {
    return '觀光特色鐵道 · 建議事前預約／依車站公告梯次憑票候車';
  }
  if (mode === 'cable_car') {
    return '高空纜車系統 · 依現場動線連續登車（強風雷雨時暫停營運）';
  }
  if (mode === 'ty_mrt' || lineCode === 'TY_AIR' || lineCode === 'TY_COM') {
    if (lineCode === 'TY_AIR' || (serviceClass || '').includes('直達車')) {
      return (serviceClass || '').includes('延駛')
        ? '紫色尖峰延駛直達車（A1 2月台 · 往 A18/A21 環北）'
        : '紫色直達車（A1 1/2月台 · 常態往來 A1–A13 機場二航）';
    }
    return '藍色普通車（A1 3/4月台 · A1–A22 老街溪全線 22 站皆停）';
  }
  const crossNodes = ['西門', '中正紀念堂', '古亭', '東門'];
  if (crossNodes.some((nm) => fromZh.includes(nm) || toZh.includes(nm))) {
    return '雙線同月台平行轉乘（1⇄2 / 3⇄4月台免上下樓）';
  }
  return '中段第 3–4 車廂靠近手扶梯與轉乘通道';
}

function findMatchingScheduleIds(stn, stationMap) {
  const ids = new Set();
  if (!stn || !stationMap) return ids;
  const stnNorm = normalizeTwStationName(stn.name_zh);
  if (stn.ref) {
    const raw = String(stn.ref).trim();
    const padded = /^\d+$/.test(raw) ? raw.padStart(4, '0') : raw;
    if (stationMap[raw]) ids.add(raw);
    if (stationMap[padded]) ids.add(padded);
  }
  Object.entries(stationMap).forEach(([sid, nm]) => {
    if (normalizeTwStationName(nm) === stnNorm) ids.add(sid);
  });
  return ids;
}

function syncLegWithTimetable(leg, cursorMin, options = {}) {
  const { railSchedule, traLiveBoard, useExpress = true, preferLatestBefore = false } = options;
  const line = RAIL_LINE_BY_CODE[leg.lineCode];
  const fStn = RAIL_STATIONS[leg.fromCode];
  const tStn = RAIL_STATIONS[leg.toCode];
  const fromZh = fStn?.name_zh || leg.fromCode;
  const toZh = tStn?.name_zh || leg.toCode;
  const lineColor = line?.color || '#475569';
  const lineTextColor = getRailTextColor(lineColor);
  const lineShortZh = RAIL_LINE_SHORT[leg.lineCode]?.zh || line?.name_zh?.split(' ')[0] || leg.mode;

  if (leg.mode === 'walk_xfer') {
    const wMin = Math.max(2, Math.round(leg.durationMin));
    return {
      mode: 'walk_xfer',
      lineCode: null,
      color: '#64748b',
      textColor: '#ffffff',
      lineShortZh: '步行轉乘',
      lineZh: `站內轉乘 ${fromZh} ⇄ ${toZh}`,
      fromCode: leg.fromCode,
      toCode: leg.toCode,
      fromZh,
      toZh,
      depMin: cursorMin,
      arrMin: cursorMin + wMin,
      depTime: formatTaipeiHHMM(cursorMin),
      arrTime: formatTaipeiHHMM(cursorMin + wMin),
      durationMin: wMin,
      waitMin: 0,
      delayMin: 0,
      fareNt: 0,
      icFareNt: 0,
      intermediateStops: [],
      stopsCount: 0,
      labelZh: `站內步行轉乘 ${fromZh} ⇄ ${toZh}`,
      labelEn: `Walk Transfer ${fromZh} ⇄ ${toZh}`,
    };
  }

  // 1. Official THSR Leg Synchronization
  if (leg.mode === 'thsr' && Array.isArray(railSchedule?.thsr)) {
    const stnMap = railSchedule.thsrStations || {};
    const fromIds = findMatchingScheduleIds(fStn, stnMap);
    const toIds = findMatchingScheduleIds(tStn, stnMap);
    const matches = [];
    railSchedule.thsr.forEach((rec) => {
      const [trainNo, dir, , endZh, serviceClass, stops] = rec;
      const iF = stops.findIndex(([sid]) => fromIds.has(sid));
      const iT = stops.findIndex(([sid]) => toIds.has(sid));
      if (iF !== -1 && iT !== -1 && iF < iT) {
        const depM = stops[iF][2] ?? stops[iF][1];
        const arrM = stops[iT][1] ?? stops[iT][2];
        matches.push({ trainNo, dir, endZh, serviceClass, stops, iF, iT, depM, arrM });
      }
    });

    if (matches.length) {
      let chosen = null;
      if (preferLatestBefore) {
        const before = matches.filter((m) => m.depM <= cursorMin + 1440).sort((a, b) => b.depM - a.depM);
        chosen = before.find((m) => m.depM <= cursorMin) || before[0];
      } else {
        const after = matches
          .map((m) => ({
            ...m,
            waitM: m.depM >= cursorMin ? m.depM - cursorMin : m.depM + 1440 - cursorMin,
          }))
          .sort((a, b) => a.waitM - b.waitM);
        chosen = after[0];
      }

      if (chosen) {
        const dKey = chosen.dir === 1 ? 1 : 0;
        const dLabel = dKey === 0 ? '南下' : '北上';
        const depM = chosen.depM;
        const arrM = chosen.arrM >= chosen.depM ? chosen.arrM : chosen.arrM + 1440;
        const waitMin = preferLatestBefore
          ? 2
          : Math.max(0, Math.round(depM >= cursorMin ? depM - cursorMin : depM + 1440 - cursorMin));
        const durMin = Math.max(5, Math.round(arrM - depM));
        const depPlat = resolveRailPlatform(fromZh, 'THSR', dKey, chosen.serviceClass, chosen.trainNo, dLabel, chosen.endZh);
        const arrPlat = resolveRailPlatform(toZh, 'THSR', dKey, chosen.serviceClass, chosen.trainNo, dLabel, chosen.endZh);
        const fares = estimateSingleLegFares('thsr', 'THSR', leg.fromCode, leg.toCode, leg.distKm, chosen.serviceClass);
        const interStops = chosen.stops.slice(chosen.iF + 1, chosen.iT).map(([sid, aM, dM]) => ({
          nameZh: stnMap[sid] || sid,
          arrTime: formatTaipeiHHMM(aM),
          depTime: formatTaipeiHHMM(dM ?? aM),
        }));

        return {
          mode: 'thsr',
          lineCode: 'THSR',
          color: lineColor,
          textColor: lineTextColor,
          lineShortZh,
          lineZh: line?.name_zh || '台灣高鐵',
          system: 'thsr',
          fromCode: leg.fromCode,
          toCode: leg.toCode,
          fromZh,
          toZh,
          trainNo: `${chosen.trainNo}次`,
          rawTrainNo: chosen.trainNo,
          serviceClass: chosen.serviceClass || '標準車',
          dirLabel: dLabel,
          destZh: chosen.endZh || (dKey === 0 ? '左營' : '南港'),
          depMin: cursorMin + waitMin,
          arrMin: cursorMin + waitMin + durMin,
          depTime: formatTaipeiHHMM(depM),
          arrTime: formatTaipeiHHMM(arrM),
          durationMin: durMin,
          waitMin,
          delayMin: 0,
          hasLiveBoard: false,
          isOfficial: true,
          depPlatform: depPlat.platform,
          arrPlatform: arrPlat.platform,
          fareNt: fares.cashNt,
          icFareNt: fares.icNt,
          carHintZh: buildBoardingHint('thsr', fromZh, toZh, chosen.serviceClass),
          intermediateStops: interStops,
          stopsCount: interStops.length + 2,
          labelZh: `高鐵 ${chosen.trainNo}次 (${chosen.serviceClass})：${fromZh} → ${toZh}`,
          labelEn: `THSR #${chosen.trainNo}: ${fromZh} → ${toZh}`,
        };
      }
    }
  }

  // 2. Official TRA Leg Synchronization (with Real-Time Delay Overlay)
  if (leg.mode === 'tra' && Array.isArray(railSchedule?.tra)) {
    const stnMap = railSchedule.traStations || {};
    const liveByNo = traLiveBoard?.byTrainNo || {};
    const fromIds = findMatchingScheduleIds(fStn, stnMap);
    const toIds = findMatchingScheduleIds(tStn, stnMap);
    const matches = [];

    railSchedule.tra.forEach((rec) => {
      const [trainNo, dir, typeZh, tripLine, , endZh, stops] = rec;
      const isExp = (typeZh || '').includes('自強') || (typeZh || '').includes('普悠瑪') || (typeZh || '').includes('太魯閣') || (typeZh || '').includes('莒光');
      if (useExpress === false && isExp) return;
      const iF = stops.findIndex(([sid]) => fromIds.has(sid));
      const iT = stops.findIndex(([sid]) => toIds.has(sid));
      if (iF !== -1 && iT !== -1 && iF < iT) {
        const live = liveByNo[trainNo];
        const delayMin = live ? live.delayMin || 0 : 0;
        const depM = (stops[iF][2] ?? stops[iF][1]) + delayMin;
        const arrM = (stops[iT][1] ?? stops[iT][2]) + delayMin;
        matches.push({ trainNo, dir, typeZh, tripLine, endZh, stops, iF, iT, depM, arrM, delayMin, hasLive: Boolean(live) });
      }
    });

    if (matches.length) {
      let chosen = null;
      if (preferLatestBefore) {
        const before = matches.sort((a, b) => b.depM - a.depM);
        chosen = before.find((m) => m.depM <= cursorMin) || before[0];
      } else {
        const after = matches
          .map((m) => ({
            ...m,
            waitM: m.depM >= cursorMin ? m.depM - cursorMin : m.depM + 1440 - cursorMin,
          }))
          .sort((a, b) => a.waitM - b.waitM);
        chosen = after[0];
      }

      if (chosen) {
        const dKey = chosen.dir === 1 ? 1 : 0;
        const dirLabel = dKey === 0 ? '順行' : '逆行';
        const tripLineTag = chosen.tripLine === 1 ? '山線' : chosen.tripLine === 2 ? '海線' : chosen.tripLine === 3 ? '成追線' : '';
        const depM = chosen.depM;
        const arrM = chosen.arrM >= chosen.depM ? chosen.arrM : chosen.arrM + 1440;
        const waitMin = preferLatestBefore
          ? 3
          : Math.max(0, Math.round(depM >= cursorMin ? depM - cursorMin : depM + 1440 - cursorMin));
        const durMin = Math.max(3, Math.round(arrM - depM));
        const depPlat = resolveRailPlatform(fromZh, leg.lineCode, dKey, chosen.typeZh, chosen.trainNo, dirLabel, chosen.endZh);
        const arrPlat = resolveRailPlatform(toZh, leg.lineCode, dKey, chosen.typeZh, chosen.trainNo, dirLabel, chosen.endZh);
        const fares = estimateSingleLegFares('tra', leg.lineCode, leg.fromCode, leg.toCode, leg.distKm, chosen.typeZh);
        const interStops = chosen.stops.slice(chosen.iF + 1, chosen.iT).map(([sid, aM, dM]) => ({
          nameZh: (stnMap[sid] || sid).replace(/車站$/, ''),
          arrTime: formatTaipeiHHMM(aM + chosen.delayMin),
          depTime: formatTaipeiHHMM((dM ?? aM) + chosen.delayMin),
        }));

        return {
          mode: 'tra',
          lineCode: leg.lineCode,
          color: lineColor,
          textColor: lineTextColor,
          lineShortZh,
          lineZh: line?.name_zh || '台鐵幹線',
          system: 'tra',
          fromCode: leg.fromCode,
          toCode: leg.toCode,
          fromZh,
          toZh,
          trainNo: `${chosen.trainNo}次`,
          rawTrainNo: chosen.trainNo,
          serviceClass: chosen.typeZh || '區間車',
          tripLineTag,
          dirLabel,
          destZh: chosen.endZh || toZh,
          depMin: cursorMin + waitMin,
          arrMin: cursorMin + waitMin + durMin,
          depTime: formatTaipeiHHMM(depM),
          arrTime: formatTaipeiHHMM(arrM),
          durationMin: durMin,
          waitMin,
          delayMin: chosen.delayMin,
          hasLiveBoard: chosen.hasLive,
          isOfficial: true,
          depPlatform: depPlat.platform,
          arrPlatform: arrPlat.platform,
          fareNt: fares.cashNt,
          icFareNt: fares.icNt,
          carHintZh: buildBoardingHint('tra', fromZh, toZh, chosen.typeZh),
          intermediateStops: interStops,
          stopsCount: interStops.length + 2,
          labelZh: `台鐵 ${chosen.trainNo}次 ${chosen.typeZh}：${fromZh} → ${toZh}`,
          labelEn: `TRA #${chosen.trainNo}: ${fromZh} → ${toZh}`,
        };
      }
    }
  }

  // 3. Metro / Airport MRT / LRT / Fallback Synchronization
  const meta = LINE_DIRECTION_META[leg.lineCode];
  const stnCodes = line?.stations || [];
  const fIdx = stnCodes.indexOf(leg.fromCode);
  const tIdx = stnCodes.indexOf(leg.toCode);
  const isFwd = fIdx !== -1 && tIdx !== -1 ? tIdx >= fIdx : true;
  const dIdx = isFwd ? 0 : 1;
  const dirLabel = isFwd ? meta?.dir0Zh || '順行' : meta?.dir1Zh || '逆行';
  const isTyExtLeg = leg.lineCode === 'TY_AIR' && (/A18|A21/.test(leg.fromCode) || /A18|A21/.test(leg.toCode) || (leg.stops || []).some((s) => /A18|A21/.test(s)));
  const destZh = leg.lineCode === 'TY_AIR'
    ? (isFwd ? (isTyExtLeg ? 'A21 環北' : 'A13 機場第二航廈') : 'A1 台北車站')
    : (isFwd ? meta?.endDestZh : meta?.startDestZh) || toZh;
  const hw = line?.headwayMin || 6;
  const waitMin = preferLatestBefore ? 2 : Math.max(1, (hw - (Math.round(cursorMin) % hw)) % hw || Math.min(4, hw));
  const depM = Math.round(cursorMin + waitMin);
  const durMin = Math.max(3, Math.round(leg.durationMin));
  const arrM = depM + durMin;
  const lineTag = (leg.lineCode || '')
    .replace('TPE_', '')
    .replace('KHH_', '')
    .replace('TY_AIR', 'A直')
    .replace('TY_COM', 'A普');
  const seqNum = 100 + ((Math.floor(depM / 6) * 2 + dIdx) % 88);
  const trainNo = leg.mode === 'thsr' ? `0${600 + seqNum}次` : leg.mode === 'tra' ? `${1100 + seqNum}次` : `${lineTag || 'R'}-${seqNum}次`;
  const svcClass =
    leg.mode === 'thsr'
      ? '標準車'
      : leg.mode === 'tra'
        ? '區間快'
        : leg.lineCode === 'TY_AIR'
          ? (isTyExtLeg ? '延駛直達車' : '直達車')
          : leg.lineCode === 'TY_COM'
            ? '普通車'
            : leg.mode === 'scenic_rail'
              ? '觀光列車'
              : leg.mode === 'cable_car'
                ? '空中纜車'
                : leg.mode === 'lrt'
                  ? '輕軌列車'
                  : '一般列車';

  const depPlat = resolveRailPlatform(fromZh, leg.lineCode, dIdx, svcClass, trainNo, dirLabel, destZh);
  const arrPlat = resolveRailPlatform(toZh, leg.lineCode, dIdx, svcClass, trainNo, dirLabel, destZh);
  const fares = estimateSingleLegFares(leg.mode, leg.lineCode, leg.fromCode, leg.toCode, leg.distKm, svcClass);

  const midCodes = (leg.stops || []).slice(1, -1);
  const perHop = midCodes.length > 0 ? durMin / (midCodes.length + 1) : durMin;
  const interStops = midCodes.map((sc, idx) => {
    const stObj = RAIL_STATIONS[sc];
    const tAt = Math.round(depM + perHop * (idx + 1));
    return {
      nameZh: stObj?.name_zh || sc,
      arrTime: formatTaipeiHHMM(tAt),
      depTime: formatTaipeiHHMM(tAt),
    };
  });

  return {
    mode: leg.mode,
    lineCode: leg.lineCode,
    color: lineColor,
    textColor: lineTextColor,
    lineShortZh,
    lineZh: line?.name_zh || lineShortZh,
    system: line?.system || leg.mode,
    fromCode: leg.fromCode,
    toCode: leg.toCode,
    fromZh,
    toZh,
    trainNo,
    rawTrainNo: trainNo.replace(/次$/, ''),
    serviceClass: svcClass,
    dirLabel,
    destZh,
    depMin: depM,
    arrMin: arrM,
    depTime: formatTaipeiHHMM(depM),
    arrTime: formatTaipeiHHMM(arrM),
    durationMin: durMin,
    waitMin,
    delayMin: 0,
    hasLiveBoard: false,
    isOfficial: false,
    depPlatform: depPlat.platform,
    arrPlatform: arrPlat.platform,
    fareNt: fares.cashNt,
    icFareNt: fares.icNt,
    carHintZh: buildBoardingHint(leg.mode, fromZh, toZh, svcClass, leg.lineCode),
    intermediateStops: interStops,
    stopsCount: interStops.length + 2,
    labelZh: `${line?.name_zh || lineShortZh}：${fromZh} → ${toZh}`,
    labelEn: `${line?.name_en || lineShortZh}: ${fromZh} → ${toZh}`,
  };
}

export async function fetchOsrmDrivingRoute(origin, dest) {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${dest.lng},${dest.lat}?overview=full&geometries=geojson`;
    const ctrl = new AbortController();
    const id = setTimeout(() => ctrl.abort(), 7000);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) return null;
      const data = await res.json();
      const rt = data?.routes?.[0];
      if (!rt) return null;
      const polyline = (rt.geometry?.coordinates || []).map(([lng, lat]) => [lat, lng]);
      return {
        distKm: Number((rt.distance / 1000).toFixed(1)),
        durationMin: Math.round(rt.duration / 60),
        polyline,
      };
    } finally {
      clearTimeout(id);
    }
  } catch {
    return null;
  }
}

function sliceRealRailTrack(leg, railTracks) {
  if (!leg || !railTracks) return null;
  const stopCodes =
    Array.isArray(leg.stops) && leg.stops.length >= 2
      ? leg.stops
      : leg.fromCode && leg.toCode
        ? [leg.fromCode, leg.toCode]
        : [];
  if (stopCodes.length < 2) return null;

  const out = [];
  const pushPt = (pt) => {
    if (!pt || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) return;
    const last = out[out.length - 1];
    if (last && Math.abs(last[0] - pt[0]) < 1e-6 && Math.abs(last[1] - pt[1]) < 1e-6) return;
    out.push(pt);
  };

  for (let i = 0; i < stopCodes.length - 1; i++) {
    const sA = RAIL_STATIONS[stopCodes[i]];
    const sB = RAIL_STATIONS[stopCodes[i + 1]];
    if (!sA || !sB) continue;
    const matchedPts = matchRealTrackLeg(railTracks, {
      system: leg.mode,
      lineCode: leg.lineCode,
      stnA: sA,
      stnB: sB,
      sidA: sA.ref || '',
      sidB: sB.ref || '',
    });
    if (Array.isArray(matchedPts) && matchedPts.length >= 2) {
      matchedPts.forEach(pushPt);
    } else {
      pushPt([sA.lat, sA.lng]);
      pushPt([sB.lat, sB.lng]);
    }
  }
  return out.length >= 2 ? out : null;
}

export async function planTaiwanJourneys(origin, dest, railTracks = null, options = {}) {
  if (!origin || !dest) return [];
  const {
    via = null,
    timeMode = 'now', // 'now' | 'depart' | 'arrive' | 'first' | 'last'
    targetMin = null,
    timeOffsetMin = 0,
    sortBy = 'fast', // 'fast' | 'fewest' | 'cheap'
    useThsr = true,
    useExpress = true,
    useDriving = true,
    railSchedule = null,
    traLiveBoard = null,
  } = options;

  const now = new Date();
  const twNowMin = ((now.getUTCHours() + 8) % 24) * 60 + now.getUTCMinutes();
  let startClockMin = twNowMin;
  if (timeMode === 'depart' && Number.isFinite(targetMin)) startClockMin = targetMin;
  else if (timeMode === 'first') startClockMin = 340;
  else if (timeMode === 'last') startClockMin = 1320;
  else if (timeMode === 'arrive' && Number.isFinite(targetMin)) startClockMin = targetMin;
  startClockMin = ((startClockMin + timeOffsetMin) % 1440 + 1440) % 1440;

  const straightKm = haversineKm([origin.lat, origin.lng], [dest.lat, dest.lng]);
  const allSystems = ['thsr', 'tra', 'tpe_mrt', 'ty_mrt', 'txg_mrt', 'khh_mrt', 'lrt', 'scenic_rail', 'cable_car'];
  const noThsrSystems = ['tra', 'tpe_mrt', 'ty_mrt', 'txg_mrt', 'khh_mrt', 'lrt', 'scenic_rail', 'cable_car'];

  const buildViaOrDirectPath = (sCode, eCode, allowedSys, xferPenalty) => {
    if (via && Number.isFinite(via.lat) && Number.isFinite(via.lng)) {
      const viaFilter = (s) => !allowedSys || allowedSys.includes(s.system);
      const vCand = (via.code && RAIL_STATIONS[via.code])
        ? { station: RAIL_STATIONS[via.code] }
        : nearestStations(via.lat, via.lng, viaFilter, 1)[0];
      if (vCand?.station && vCand.station.code !== sCode && vCand.station.code !== eCode) {
        const p1 = findRailGraphPath(sCode, vCand.station.code, allowedSys, xferPenalty, { useExpress });
        const p2 = findRailGraphPath(vCand.station.code, eCode, allowedSys, xferPenalty, { useExpress });
        if (p1 && p2) {
          return {
            totalRailMin: p1.totalRailMin + p2.totalRailMin + 4,
            legs: [...p1.legs, ...p2.legs],
          };
        }
      }
    }
    return findRailGraphPath(sCode, eCode, allowedSys, xferPenalty, { useExpress });
  };

  const materializeRailPlan = (id, titleZh, titleEn, graphPath, startStn, endStn) => {
    const accessDist = haversineKm([origin.lat, origin.lng], [startStn.lat, startStn.lng]);
    const egressDist = haversineKm([endStn.lat, endStn.lng], [dest.lat, dest.lng]);
    const accessMin = accessDist > 0.08 ? Math.max(2, Math.round((accessDist / 4.8) * 60)) : 0;
    const egressMin = egressDist > 0.08 ? Math.max(2, Math.round((egressDist / 4.8) * 60)) : 0;

    // For 'arrive' mode, back-calculate start time and converge
    let launchClockMin = startClockMin;
    if (timeMode === 'arrive') {
      launchClockMin = Math.max(0, startClockMin - accessMin - Math.round(graphPath.totalRailMin) - egressMin - 6);
    }

    const runSyncPass = (initialCursor) => {
      let curMin = initialCursor;
      const outLegs = [];
      const firstDepClock = curMin;
      if (accessMin > 0) {
        outLegs.push({
          mode: 'walk',
          color: '#64748b',
          textColor: '#ffffff',
          lineShortZh: '步行進站',
          fromZh: origin.zh || '起點',
          toZh: startStn.name_zh,
          depTime: formatTaipeiHHMM(curMin),
          arrTime: formatTaipeiHHMM(curMin + accessMin),
          depMin: curMin,
          arrMin: curMin + accessMin,
          labelZh: `步行前往 ${startStn.name_zh} (${accessDist.toFixed(1)} km)`,
          labelEn: `Walk to ${startStn.name_en}`,
          durationMin: accessMin,
          waitMin: 0,
          fareNt: 0,
          icFareNt: 0,
          intermediateStops: [],
        });
        curMin += accessMin;
      }

      graphPath.legs.forEach((rawLeg, lIdx) => {
        const synced = syncLegWithTimetable(rawLeg, curMin, {
          railSchedule,
          traLiveBoard,
          useExpress,
          preferLatestBefore: timeMode === 'last' && lIdx === 0,
        });
        outLegs.push(synced);
        curMin = synced.arrMin;
      });

      if (egressMin > 0) {
        outLegs.push({
          mode: 'walk',
          color: '#64748b',
          textColor: '#ffffff',
          lineShortZh: '步行出站',
          fromZh: endStn.name_zh,
          toZh: dest.zh || '目的地',
          depTime: formatTaipeiHHMM(curMin),
          arrTime: formatTaipeiHHMM(curMin + egressMin),
          depMin: curMin,
          arrMin: curMin + egressMin,
          labelZh: `步行前往目的地 (${egressDist.toFixed(1)} km)`,
          labelEn: 'Walk to destination',
          durationMin: egressMin,
          waitMin: 0,
          fareNt: 0,
          icFareNt: 0,
          intermediateStops: [],
        });
        curMin += egressMin;
      }

      return { outLegs, firstDepClock, finalArrClock: curMin };
    };

    let pass = runSyncPass(launchClockMin);
    if (timeMode === 'arrive' && pass.finalArrClock > startClockMin) {
      const overshoot = pass.finalArrClock - startClockMin;
      pass = runSyncPass(Math.max(0, launchClockMin - overshoot - 5));
    }

    const railLegs = pass.outLegs.filter((l) => l.mode !== 'walk' && l.mode !== 'walk_xfer');
    const transferCount = Math.max(0, railLegs.length - 1);
    const totalCashNt = pass.outLegs.reduce((s, l) => s + (l.fareNt || 0), 0);
    const totalIcNt = pass.outLegs.reduce((s, l) => s + (l.icFareNt || l.fareNt || 0), 0);
    const firstLeg = pass.outLegs[0];
    const lastLeg = pass.outLegs[pass.outLegs.length - 1];
    const depStr = firstLeg?.depTime || formatTaipeiHHMM(pass.firstDepClock);
    const arrStr = lastLeg?.arrTime || formatTaipeiHHMM(pass.finalArrClock);
    const totalMin = Math.max(5, Math.round(pass.finalArrClock - pass.firstDepClock));

    const polyline = [[origin.lat, origin.lng]];
    graphPath.legs.forEach((leg) => {
      const realSlice =
        leg.lineCode && leg.mode !== 'walk_xfer'
          ? sliceRealRailTrack(leg, railTracks)
          : null;
      if (realSlice && realSlice.length >= 2) {
        realSlice.forEach((pt) => polyline.push(pt));
      } else {
        leg.stops.forEach((sc) => {
          const st = RAIL_STATIONS[sc];
          if (st) polyline.push([st.lat, st.lng]);
        });
      }
    });
    polyline.push([dest.lat, dest.lng]);

    const signature = railLegs.map((l) => `${l.lineCode}:${l.fromZh}-${l.toZh}`).join('|');

    return {
      id,
      isRail: true,
      titleZh,
      titleEn,
      badgeZh: '推薦',
      norikaeTags: [],
      totalMin,
      distKm: Number(straightKm.toFixed(1)),
      fareNt: totalCashNt,
      icFareNt: totalIcNt,
      transferCount,
      depTime: depStr,
      arrTime: arrStr,
      signature,
      legs: pass.outLegs,
      polyline,
    };
  };

  const candidates = [];
  const nearAllStart = nearestStations(origin.lat, origin.lng, () => true, 1)[0];
  const nearAllEnd = nearestStations(dest.lat, dest.lng, () => true, 1)[0];

  // Candidate 1: THSR + Urban Fast Multimodal (when useThsr && straightKm >= 15)
  if (useThsr && straightKm >= 15 && nearAllStart && nearAllEnd) {
    const pFast = buildViaOrDirectPath(nearAllStart.station.code, nearAllEnd.station.code, allSystems, 4);
    if (pFast) {
      candidates.push(
        materializeRailPlan(
          'plan-hsr-fast',
          '高鐵極速聯乘方案',
          'THSR Express Multimodal',
          pFast,
          nearAllStart.station,
          nearAllEnd.station
        )
      );
    }
  }

  // Candidate 2: Fewest Transfers Direct Path
  const activeSys = useThsr ? allSystems : noThsrSystems;
  const nearPrefStart = nearestStations(origin.lat, origin.lng, (s) => activeSys.includes(s.system), 1)[0] || nearAllStart;
  const nearPrefEnd = nearestStations(dest.lat, dest.lng, (s) => activeSys.includes(s.system), 1)[0] || nearAllEnd;
  if (nearPrefStart && nearPrefEnd) {
    const pEasy = buildViaOrDirectPath(nearPrefStart.station.code, nearPrefEnd.station.code, activeSys, 22);
    if (pEasy) {
      candidates.push(
        materializeRailPlan(
          'plan-fewest-xfer',
          '最少轉乘直達優先',
          'Fewest Transfers Priority',
          pEasy,
          nearPrefStart.station,
          nearPrefEnd.station
        )
      );
    }
  }

  // Candidate 3: Budget TRA + Metro (no THSR)
  const ecoStart = nearestStations(origin.lat, origin.lng, (s) => !s.systems.includes('thsr') || s.systems.length > 1, 1)[0] || nearAllStart;
  const ecoEnd = nearestStations(dest.lat, dest.lng, (s) => !s.systems.includes('thsr') || s.systems.length > 1, 1)[0] || nearAllEnd;
  if (ecoStart && ecoEnd) {
    const pCheap = buildViaOrDirectPath(ecoStart.station.code, ecoEnd.station.code, noThsrSystems, 6);
    if (pCheap) {
      candidates.push(
        materializeRailPlan(
          'plan-tra-mrt-eco',
          straightKm >= 25 ? '台鐵 / 捷運經濟方案' : '捷運 / 輕軌 / 台鐵方案',
          straightKm >= 25 ? 'TRA + Metro Economy' : 'Urban Rail Transit',
          pCheap,
          ecoStart.station,
          ecoEnd.station
        )
      );
    }
  }

  // Candidate 4: Nearest TRA Trunk Direct (great when TRA isn't closest station)
  if (straightKm >= 12) {
    const traS = nearestStations(origin.lat, origin.lng, (s) => s.systems.includes('tra'), 1)[0];
    const traE = nearestStations(dest.lat, dest.lng, (s) => s.systems.includes('tra'), 1)[0];
    if (traS && traE && traS.station.code !== traE.station.code) {
      const pTra = buildViaOrDirectPath(traS.station.code, traE.station.code, ['tra', 'tpe_mrt', 'txg_mrt', 'khh_mrt'], 8);
      if (pTra) {
        candidates.push(
          materializeRailPlan(
            'plan-tra-trunk',
            '台鐵幹線一車直達評估',
            'TRA Direct Trunk Evaluation',
            pTra,
            traS.station,
            traE.station
          )
        );
      }
    }
  }

  // Deduplicate identical rail signatures cleanly
  const seenSig = new Set();
  const railPlans = [];
  candidates.forEach((c) => {
    if (!c || !c.legs.length) return;
    if (seenSig.has(c.signature)) return;
    seenSig.add(c.signature);
    railPlans.push(c);
  });

  // Tag authentic Japanese Norikae badges: 早 (fastest), 樂 (fewest transfers), 安 (cheapest)
  if (railPlans.length) {
    const minTime = Math.min(...railPlans.map((r) => r.totalMin));
    const minXfer = Math.min(...railPlans.map((r) => r.transferCount));
    const minFare = Math.min(...railPlans.map((r) => r.fareNt));

    let gotFast = false;
    let gotEasy = false;
    let gotCheap = false;

    railPlans.forEach((r) => {
      const tags = [];
      if (!gotFast && r.totalMin === minTime) {
        tags.push({ key: 'fast', zh: '早', fullZh: '最速' });
        gotFast = true;
      }
      if (!gotEasy && r.transferCount === minXfer) {
        tags.push({ key: 'easy', zh: '樂', fullZh: '少轉乘' });
        gotEasy = true;
      }
      if (!gotCheap && r.fareNt === minFare) {
        tags.push({ key: 'cheap', zh: '安', fullZh: '最省' });
        gotCheap = true;
      }
      r.norikaeTags = tags;
      r.badgeZh = tags.map((t) => `${t.zh}·${t.fullZh}`).join(' / ') || '可行路線';
    });

    railPlans.sort((a, b) => {
      if (sortBy === 'fewest') {
        return a.transferCount - b.transferCount || a.totalMin - b.totalMin;
      }
      if (sortBy === 'cheap') {
        return a.fareNt - b.fareNt || a.totalMin - b.totalMin;
      }
      return a.totalMin - b.totalMin || a.transferCount - b.transferCount;
    });
  }

  // Live OSRM Driving + Taiwan ETC eTag Toll estimate
  const finalPlans = [...railPlans];
  if (useDriving !== false) {
    const osrm = await fetchOsrmDrivingRoute(origin, dest);
    const driveDist = osrm?.distKm ?? Number((straightKm * 1.24).toFixed(1));
    const driveMin = osrm?.durationMin ?? Math.max(6, Math.round((driveDist / 65) * 60));
    const etc = computeEtcToll(driveDist * 0.72, 'small');
    finalPlans.push({
      id: 'plan-drive',
      isRail: false,
      titleZh: '自駕國道 / 省道 (含 ETC 通行費)',
      titleEn: 'Driving (Highway + ETC Toll)',
      badgeZh: osrm ? '自駕 · 真實路網' : '自駕 · 估算',
      norikaeTags: [{ key: 'drive', zh: '駕', fullZh: '自駕' }],
      totalMin: driveMin,
      distKm: driveDist,
      fareNt: etc.afterFree20Nt,
      icFareNt: etc.afterFree20Nt,
      etcRawNt: etc.rawNt,
      transferCount: 0,
      depTime: formatTaipeiHHMM(startClockMin),
      arrTime: formatTaipeiHHMM(startClockMin + driveMin),
      legs: [
        {
          mode: 'drive',
          color: '#0b5cab',
          textColor: '#ffffff',
          lineShortZh: '國道自駕',
          depTime: formatTaipeiHHMM(startClockMin),
          arrTime: formatTaipeiHHMM(startClockMin + driveMin),
          labelZh: `駕車行駛 ${driveDist} km (eTag 折扣後 ETC 約 NT$${etc.afterFree20Nt})`,
          labelEn: `Drive ${driveDist} km (Est. ETC ~NT$${etc.afterFree20Nt})`,
          durationMin: driveMin,
          waitMin: 0,
          fareNt: etc.afterFree20Nt,
          icFareNt: etc.afterFree20Nt,
          intermediateStops: [],
        },
      ],
      polyline: osrm?.polyline?.length >= 2 ? osrm.polyline : [[origin.lat, origin.lng], [dest.lat, dest.lng]],
    });
  }

  return finalPlans;
}
