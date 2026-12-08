// Live Path-Locked Taiwan Transit Vehicle Position Estimator
// Projects animated THSR, TRA, Taipei/Taoyuan/Taichung/Kaohsiung MRT, LRT & Ferry vehicles
// strictly along real OSM rail tracks (tw-rail-tracks.json) and marine ferry lanes (tw-ferry-routes.json).

import { ALL_RAIL_LINES } from '../data/twRailData';
import { haversineKm } from './metrics';

function bearingBetween(p1, p2) {
  const lat1 = (p1[0] * Math.PI) / 180;
  const lat2 = (p2[0] * Math.PI) / 180;
  const dl = ((p2[1] - p1[1]) * Math.PI) / 180;
  const y = Math.sin(dl) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dl);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function polylineLengthMeters(path) {
  if (!Array.isArray(path) || path.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < path.length - 1; i++) {
    total += haversineKm(path[i], path[i + 1]) * 1000;
  }
  return total;
}

function samplePointAlongPath(path, distM) {
  if (!Array.isArray(path) || path.length === 0) return null;
  if (path.length === 1) return { lat: path[0][0], lng: path[0][1], bearing: 0 };
  let acc = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const segM = haversineKm(path[i], path[i + 1]) * 1000;
    if (acc + segM >= distM && segM > 0.01) {
      const t = (distM - acc) / segM;
      const lat = path[i][0] + (path[i + 1][0] - path[i][0]) * t;
      const lng = path[i][1] + (path[i + 1][1] - path[i][1]) * t;
      return { lat, lng, bearing: bearingBetween(path[i], path[i + 1]) };
    }
    acc += segM;
  }
  const last = path[path.length - 1];
  const prev = path[path.length - 2];
  return { lat: last[0], lng: last[1], bearing: bearingBetween(prev, last) };
}

export function estimateLiveTaiwanVehicles({
  railTracks,
  ferryRoutesData,
  overlays,
  selectedRailSystems = [],
  nowMs = Date.now(),
}) {
  const vehicles = [];
  const twHour = (new Date(nowMs).getUTCHours() + 8) % 24;
  if (twHour >= 1 && twHour < 5) return vehicles; // Overnight maintenance window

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

  // 1. Path-locked trains on active rail systems
  ALL_RAIL_LINES.forEach((ln) => {
    if (!wantSys.has(ln.system) || !selectedRailSystems.includes(ln.system)) return;
    const trackLines = railTracks?.lines?.[ln.code]?.lines;
    if (!Array.isArray(trackLines) || !trackLines.length) return;
    // Longest continuous mainline path
    let mainPath = trackLines[0];
    let maxLen = polylineLengthMeters(mainPath);
    for (let i = 1; i < trackLines.length; i++) {
      const l = polylineLengthMeters(trackLines[i]);
      if (l > maxLen) {
        maxLen = l;
        mainPath = trackLines[i];
      }
    }
    if (maxLen < 800) return;

    const speedMps =
      ln.system === 'thsr'
        ? 68 // ~245 km/h
        : ln.system === 'tra'
          ? 24 // ~86 km/h
          : ln.system === 'ty_mrt'
            ? 18
            : ln.system === 'lrt'
              ? 8
              : 13; // ~47 km/h metro
    const countPerDir = ln.system === 'thsr' ? 5 : ln.system === 'tra' ? 4 : 3;
    const cycleSec = maxLen / speedMps;
    const tSec = nowMs / 1000;

    for (let dir = 0; dir < 2; dir++) {
      for (let k = 0; k < countPerDir; k++) {
        const phase = ((tSec / cycleSec) + k / countPerDir + dir * 0.17) % 1;
        const dist = dir === 0 ? phase * maxLen : (1 - phase) * maxLen;
        const pos = samplePointAlongPath(mainPath, dist);
        if (!pos) continue;
        vehicles.push({
          id: `veh-${ln.code}-${dir}-${k}`,
          kind: ln.system === 'thsr' ? 'THSR' : ln.system === 'tra' ? 'TRA' : ln.system === 'lrt' ? 'LRT' : 'MRT',
          lineCode: ln.code,
          label: ln.system === 'thsr' ? `高鐵` : ln.system === 'tra' ? `台鐵` : ln.code.replace('TPE_', '').replace('KHH_', ''),
          color: ln.color,
          lat: pos.lat,
          lng: pos.lng,
          bearing: dir === 0 ? pos.bearing : (pos.bearing + 180) % 360,
        });
      }
    }
  });

  // 2. Path-locked ferries when Ports & Ferries overlay is enabled
  if (overlays?.ports && Array.isArray(ferryRoutesData?.routes)) {
    const tSec = nowMs / 1000;
    ferryRoutesData.routes.forEach((rt, idx) => {
      if (!Array.isArray(rt.line) || rt.line.length < 2) return;
      const lenM = polylineLengthMeters(rt.line);
      if (lenM < 500) return;
      const cycleSec = Math.max(240, lenM / 9.5); // ~34 km/h
      const phase = ((tSec / cycleSec) + idx * 0.23) % 1;
      const dir = idx % 2;
      const dist = dir === 0 ? phase * lenM : (1 - phase) * lenM;
      const pos = samplePointAlongPath(rt.line, dist);
      if (!pos) return;
      vehicles.push({
        id: `ferry-${rt.id}`,
        kind: 'FERRY',
        lineCode: rt.id,
        label: rt.shortZh || '渡輪',
        color: '#0284c7',
        lat: pos.lat,
        lng: pos.lng,
        bearing: pos.bearing,
      });
    });
  }

  return vehicles;
}
