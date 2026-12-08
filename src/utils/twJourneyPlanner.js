// Multimodal Taiwan Journey Planner: THSR + TRA + Urban MRT/LRT + Live OSRM Driving & ETC Tolls
import { computeEtcToll } from '../data/twHighwaysData';
import {
  ALL_RAIL_LINES,
  RAIL_LINE_BY_CODE,
  RAIL_STATIONS,
  RAIL_STATION_LIST,
  RAIL_WALK_INTERCHANGES,
  getThsrFareNt,
} from '../data/twRailData';
import { haversineKm } from './metrics';

function nearestStations(lat, lng, filterFn = () => true, count = 3) {
  return RAIL_STATION_LIST.filter(filterFn)
    .map((st) => ({
      station: st,
      distKm: haversineKm([lat, lng], [st.lat, st.lng]),
    }))
    .sort((a, b) => a.distKm - b.distKm)
    .slice(0, count);
}

// Dijkstra over Taiwan rail graph (all MRT, LRT, TRA & THSR edges + walk interchanges)
function findRailGraphPath(startCode, endCode, allowedSystems) {
  if (!RAIL_STATIONS[startCode] || !RAIL_STATIONS[endCode]) return null;
  const adj = {};
  const addEdge = (u, v, costMin, mode, lineCode, distKm) => {
    if (!adj[u]) adj[u] = [];
    adj[u].push({ to: v, costMin, mode, lineCode, distKm });
  };

  ALL_RAIL_LINES.forEach((ln) => {
    if (allowedSystems && !allowedSystems.includes(ln.system)) return;
    const speedKmh =
      ln.system === 'thsr' ? 245 : ln.system === 'tra' ? 88 : ln.system === 'ty_mrt' ? 58 : 38;
    for (let i = 0; i < ln.stations.length - 1; i++) {
      const a = ln.stations[i];
      const b = ln.stations[i + 1];
      const sa = RAIL_STATIONS[a];
      const sb = RAIL_STATIONS[b];
      if (!sa || !sb) continue;
      const dKm = Math.max(0.6, haversineKm([sa.lat, sa.lng], [sb.lat, sb.lng]));
      const mins = Math.max(2, (dKm / speedKmh) * 60 + 1.2);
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
      const xferPenalty =
        prevLine && edge.lineCode && prevLine !== edge.lineCode ? 4 : 0;
      const nxt = curCost + edge.costMin + xferPenalty;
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
    if (last && last.lineCode === e.lineCode && last.mode === e.mode) {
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

function estimateRailFareNt(legs) {
  let total = 0;
  legs.forEach((leg) => {
    if (leg.mode === 'thsr') {
      const f = getThsrFareNt(leg.fromCode, leg.toCode);
      total += f ?? Math.round(leg.distKm * 4.4);
    } else if (leg.mode === 'tra') {
      total += Math.max(15, Math.round(leg.distKm * 2.27));
    } else if (leg.mode === 'ty_mrt') {
      total += Math.min(160, Math.max(30, Math.round(25 + leg.distKm * 4.2)));
    } else if (leg.mode === 'tpe_mrt' || leg.mode === 'txg_mrt' || leg.mode === 'khh_mrt') {
      total += Math.min(65, Math.max(20, Math.round(18 + leg.distKm * 2.2)));
    } else if (leg.mode === 'lrt') {
      total += 25;
    }
  });
  return total;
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

function sliceRealRailTrack(lineCode, fromStn, toStn, railTracks) {
  const trackLines = railTracks?.lines?.[lineCode]?.lines;
  if (!Array.isArray(trackLines) || !trackLines.length || !fromStn || !toStn) return null;

  let bestPts = null;
  let bestScore = Infinity;
  for (const pts of trackLines) {
    if (!Array.isArray(pts) || pts.length < 2) continue;
    let iFrom = 0;
    let dFrom = Infinity;
    let iTo = 0;
    let dTo = Infinity;
    for (let i = 0; i < pts.length; i++) {
      const df = haversineKm([fromStn.lat, fromStn.lng], pts[i]);
      if (df < dFrom) {
        dFrom = df;
        iFrom = i;
      }
      const dt = haversineKm([toStn.lat, toStn.lng], pts[i]);
      if (dt < dTo) {
        dTo = dt;
        iTo = i;
      }
    }
    const sumD = dFrom + dTo;
    if (dFrom <= 3.0 && dTo <= 3.0 && sumD < bestScore) {
      bestScore = sumD;
      const sliced =
        iFrom <= iTo
          ? pts.slice(iFrom, iTo + 1)
          : pts.slice(iTo, iFrom + 1).reverse();
      bestPts = [[fromStn.lat, fromStn.lng], ...sliced, [toStn.lat, toStn.lng]];
    }
  }
  return bestPts;
}

export async function planTaiwanJourneys(origin, dest, railTracks = null) {
  if (!origin || !dest) return [];
  const straightKm = haversineKm([origin.lat, origin.lng], [dest.lat, dest.lng]);
  const plans = [];

  const decorateRailPlan = (id, titleZh, titleEn, badgeZh, graphPath, startStn, endStn) => {
    const accessDist = haversineKm([origin.lat, origin.lng], [startStn.lat, startStn.lng]);
    const egressDist = haversineKm([endStn.lat, endStn.lng], [dest.lat, dest.lng]);
    const accessMin = Math.max(2, Math.round((accessDist / 4.8) * 60));
    const egressMin = Math.max(2, Math.round((egressDist / 4.8) * 60));
    const totalMin = Math.round(accessMin + graphPath.totalRailMin + egressMin);
    const fareNt = estimateRailFareNt(graphPath.legs);
    const polyline = [[origin.lat, origin.lng]];
    const formattedLegs = [];

    if (accessDist > 0.08) {
      formattedLegs.push({
        mode: 'walk',
        color: '#64748b',
        labelZh: `步行前往 ${startStn.name_zh} (${accessDist.toFixed(1)} km)`,
        labelEn: `Walk to ${startStn.name_en}`,
        durationMin: accessMin,
      });
    }

    graphPath.legs.forEach((leg) => {
      const line = RAIL_LINE_BY_CODE[leg.lineCode];
      const fStn = RAIL_STATIONS[leg.fromCode];
      const tStn = RAIL_STATIONS[leg.toCode];
      const realSlice =
        leg.lineCode && leg.mode !== 'walk_xfer'
          ? sliceRealRailTrack(leg.lineCode, fStn, tStn, railTracks)
          : null;
      if (realSlice && realSlice.length >= 2) {
        realSlice.forEach((pt) => polyline.push(pt));
      } else {
        leg.stops.forEach((sc) => {
          const st = RAIL_STATIONS[sc];
          if (st) polyline.push([st.lat, st.lng]);
        });
      }
      formattedLegs.push({
        mode: leg.mode,
        color: line?.color || '#475569',
        labelZh:
          leg.mode === 'walk_xfer'
            ? `站內轉乘 ${fStn?.name_zh} ⇄ ${tStn?.name_zh}`
            : `${line?.name_zh || leg.mode}：${fStn?.name_zh} → ${tStn?.name_zh}`,
        labelEn:
          leg.mode === 'walk_xfer'
            ? `Transfer ${fStn?.name_en} ⇄ ${tStn?.name_en}`
            : `${line?.name_en || leg.mode}: ${fStn?.name_en} → ${tStn?.name_en}`,
        durationMin: Math.round(leg.durationMin),
      });
    });

    if (egressDist > 0.08) {
      formattedLegs.push({
        mode: 'walk',
        color: '#64748b',
        labelZh: `步行前往目的地 (${egressDist.toFixed(1)} km)`,
        labelEn: `Walk to destination`,
        durationMin: egressMin,
      });
    }
    polyline.push([dest.lat, dest.lng]);

    return {
      id,
      titleZh,
      titleEn,
      badgeZh,
      totalMin,
      distKm: Number(straightKm.toFixed(1)),
      fareNt,
      legs: formattedLegs,
      polyline,
    };
  };

  // 1. Intercity THSR + MRT/TRA combo if distance > 25km
  if (straightKm >= 25) {
    const sCand = nearestStations(origin.lat, origin.lng, (s) => s.systems.includes('thsr'), 1)[0];
    const eCand = nearestStations(dest.lat, dest.lng, (s) => s.systems.includes('thsr'), 1)[0];
    const sNear = nearestStations(origin.lat, origin.lng, () => true, 1)[0];
    const eNear = nearestStations(dest.lat, dest.lng, () => true, 1)[0];
    if (sNear && eNear && sCand && eCand && sCand.station.code !== eCand.station.code) {
      const path = findRailGraphPath(sNear.station.code, eNear.station.code, null);
      if (path) {
        plans.push(
          decorateRailPlan(
            'plan-hsr-combo',
            '高鐵跨區最速聯乘',
            'THSR Express + Local Rail',
            '最省時',
            path,
            sNear.station,
            eNear.station
          )
        );
      }
    }
  }

  // 2. Urban Metro / LRT / TRA direct rail path
  const urbanStart = nearestStations(origin.lat, origin.lng, (s) => !s.systems.includes('thsr') || s.systems.length > 1, 1)[0]
    || nearestStations(origin.lat, origin.lng, () => true, 1)[0];
  const urbanEnd = nearestStations(dest.lat, dest.lng, (s) => !s.systems.includes('thsr') || s.systems.length > 1, 1)[0]
    || nearestStations(dest.lat, dest.lng, () => true, 1)[0];

  if (urbanStart && urbanEnd && urbanStart.station.code !== urbanEnd.station.code) {
    const pathNoThsr = findRailGraphPath(
      urbanStart.station.code,
      urbanEnd.station.code,
      ['tra', 'tpe_mrt', 'ty_mrt', 'txg_mrt', 'khh_mrt', 'lrt']
    );
    if (pathNoThsr && (!plans.length || Math.round(pathNoThsr.totalRailMin) !== plans[0].totalMin)) {
      plans.push(
        decorateRailPlan(
          'plan-tra-mrt',
          straightKm >= 25 ? '台鐵 / 捷運經濟方案' : '捷運 / 輕軌 / 台鐵直達',
          straightKm >= 25 ? 'TRA & Metro Economy' : 'MRT / LRT / TRA Transit',
          '經濟實惠',
          pathNoThsr,
          urbanStart.station,
          urbanEnd.station
        )
      );
    }
  }

  // 3. Live OSRM Driving + Taiwan ETC eTag Toll estimate
  const osrm = await fetchOsrmDrivingRoute(origin, dest);
  const driveDist = osrm?.distKm ?? Number((straightKm * 1.24).toFixed(1));
  const driveMin = osrm?.durationMin ?? Math.max(6, Math.round((driveDist / 65) * 60));
  const etc = computeEtcToll(driveDist * 0.72, 'small');
  plans.push({
    id: 'plan-drive',
    titleZh: '自駕國道 / 省道 (含 ETC 通行費估算)',
    titleEn: 'Driving (Highway + ETC Toll)',
    badgeZh: osrm ? '真實路網' : '里程估算',
    totalMin: driveMin,
    distKm: driveDist,
    fareNt: etc.afterFree20Nt,
    etcRawNt: etc.rawNt,
    legs: [
      {
        mode: 'drive',
        color: '#0b5cab',
        labelZh: `駕車行駛 ${driveDist} km (預估 ETC 折扣後約 NT$${etc.afterFree20Nt})`,
        labelEn: `Drive ${driveDist} km (Est. ETC ~NT$${etc.afterFree20Nt})`,
        durationMin: driveMin,
      },
    ],
    polyline: osrm?.polyline?.length >= 2 ? osrm.polyline : [[origin.lat, origin.lng], [dest.lat, dest.lng]],
  });

  return plans;
}
