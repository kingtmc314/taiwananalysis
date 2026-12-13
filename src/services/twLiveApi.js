// Live Taiwan Feed Loader (CWA Earthquakes, CWA Warnings, NCDR CAP Alerts, CPC Fuel, Live News) + Geocoder
import { COUNTIES, URBAN_HUBS } from '../data/twData';
import { RAIL_STATION_LIST } from '../data/twRailData';
import { TW_HIGHWAYS } from '../data/twHighwaysData';
import { TW_ACTIVE_FAULTS_INDEX } from '../data/twSeismicHazardData';
import {
  TW_AIRPORTS,
  TW_ATTRACTIONS,
  TW_BAIYUE_PEAKS,
  TW_HOSPITALS,
  TW_NIGHT_MARKETS,
  TW_PORTS,
  TW_RESERVOIRS,
} from '../data/twPoisData';
import { RAIL_LINE_SHORT } from '../utils/railPlatform';
import { haversineKm } from '../utils/metrics';

export async function fetchTwCityLive(force = false) {
  const tryFetch = async (url) => {
    const ctrl = new AbortController();
    const id = setTimeout(() => ctrl.abort(), 9000);
    try {
      const res = await fetch(url, { signal: ctrl.signal, cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(id);
    }
  };

  const isGitHubPages =
    typeof window !== 'undefined' && window.location.hostname.endsWith('.github.io');

  // Tier 1: Vercel serverless live endpoint; Tier 2: GitHub Actions refreshed static snapshot
  if (!isGitHubPages) {
    try {
      const apiData = await tryFetch(force ? `/api/tw-live?t=${Date.now()}` : '/api/tw-live');
      if (apiData && (apiData.liveNews?.length || apiData.earthquakes?.length)) {
        return { ...apiData, apiSource: 'vercel-live' };
      }
    } catch {
      // Fallback to static snapshot (GitHub Pages / local Vite)
    }
  }

  try {
    const bust = force ? Date.now() : Math.floor(Date.now() / 120000);
    const snap = await tryFetch(`./data/tw-city-live.json?t=${bust}`);
    return { ...snap, apiSource: 'snapshot' };
  } catch {
    return {
      updatedAt: new Date().toISOString(),
      earthquakes: [],
      weatherWarnings: [],
      dismissedWarnings: [],
      countyForecasts: {},
      ncdrAlerts: [],
      fuelPrices: null,
      liveNews: [],
      trafficIncidents: [],
      roadworks: [],
      waterSuspensions: [],
      powerOutages: [],
      apiSource: 'offline',
    };
  }
}

export async function fetchTwFlightsLive(force = false) {
  try {
    const bust = force ? Date.now() : Math.floor(Date.now() / 180000);
    const res = await fetch(`./data/tw-flights-live.json?t=${bust}`, { cache: 'no-cache' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export function mergeEarthquakes(cwaEq = [], usgsEq = []) {
  const merged = [...(cwaEq || [])];
  (usgsEq || []).forEach((u) => {
    const dup = merged.some(
      (c) =>
        haversineKm([c.lat, c.lng], [u.lat, u.lng]) < 45 &&
        Math.abs((c.magnitude || 0) - (u.magnitude || 0)) < 0.7
    );
    if (!dup) merged.push(u);
  });
  return merged;
}

export function searchLocalTaiwanCatalog(query, extra = {}) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];
  const results = [];

  COUNTIES.forEach((c) => {
    if (`${c.name_zh} ${c.name_en}`.toLowerCase().includes(q)) {
      results.push({ type: 'county', id: c.id, zh: c.name_zh, en: c.name_en, lat: c.center[0], lng: c.center[1], data: c });
    }
  });
  URBAN_HUBS.forEach((h) => {
    if (`${h.name_zh} ${h.name_en} ${h.tag}`.toLowerCase().includes(q)) {
      results.push({ type: 'hub', id: h.id, zh: h.name_zh, en: h.name_en, lat: h.center[0], lng: h.center[1], data: h });
    }
  });

  const seenRail = new Set();
  const seenCodes = new Set();
  const pushRail = (s) => {
    if (!s?.name_zh) return;
    const codeKey = s.code || s.name_zh;
    const cleanName = String(s.name_zh || '').replace(/車站$/, '').trim();
    const dedupeKey = `${s.system || ''}:${cleanName}`;
    if (seenCodes.has(codeKey) || (cleanName && seenRail.has(dedupeKey))) return;
    if (`${s.name_zh || ''} ${s.name_en || ''} ${s.code || ''} ${s.ref || ''}`.toLowerCase().includes(q)) {
      seenCodes.add(codeKey);
      if (cleanName) seenRail.add(dedupeKey);
      const lineTags = (s.lines || [])
        .map((lc) => RAIL_LINE_SHORT[lc]?.zh || lc)
        .filter(Boolean)
        .slice(0, 3)
        .join(' · ');
      results.push({
        type: 'rail',
        id: codeKey,
        zh: s.name_zh,
        en: s.name_en || s.name_zh,
        sub: lineTags || undefined,
        lat: s.lat,
        lng: s.lng,
        data: s,
      });
    }
  };
  (extra.railStations || []).forEach(pushRail);
  RAIL_STATION_LIST.forEach(pushRail);

  TW_HIGHWAYS.forEach((h) => {
    if (`${h.zh} ${h.en} ${h.routeNum}`.toLowerCase().includes(q)) {
      results.push({ type: 'highway', id: h.id, zh: h.zh, en: h.en, lat: h.lat, lng: h.lng, data: h });
    }
  });

  TW_ACTIVE_FAULTS_INDEX.forEach((f) => {
    if (`${f.nameZh} ${f.nameEn} ${f.countiesZh} ${f.faultTypeZh} 斷層`.toLowerCase().includes(q)) {
      results.push({
        type: 'fault',
        id: f.id,
        zh: f.nameZh,
        en: f.nameEn,
        sub: `#${f.faultNo} · ${f.faultTypeZh} · 50年 ${f.prob50Label}`,
        lat: f.center[0],
        lng: f.center[1],
        data: f,
      });
    }
  });

  if (Array.isArray(extra.futureInfraProjects) && extra.futureInfraProjects.length) {
    extra.futureInfraProjects.forEach((p) => {
      if (!p?.zh) return;
      if (
        `${p.zh} ${p.en || ''} ${p.countiesZh || ''} ${p.subtypeZh || ''} ${p.statusZh || ''} ${p.agencyZh || ''}`
          .toLowerCase()
          .includes(q)
      ) {
        results.push({
          type: 'future_infra',
          id: p.id,
          zh: p.zh,
          en: p.en || p.zh,
          sub: `${p.subtypeZh || ''} · ${p.lengthKm} km · ${p.targetYear || ''}`,
          lat: p.center?.[0],
          lng: p.center?.[1],
          data: p,
        });
      }
    });
  }

  if (Array.isArray(extra.busRoutes) && extra.busRoutes.length) {
    const matchedBuses = [];
    for (let i = 0; i < extra.busRoutes.length; i++) {
      const r = extra.busRoutes[i];
      const refL = String(r.ref || '').toLowerCase();
      if (`${r.ref} ${r.zh} ${r.en || ''} ${r.o || ''} ${r.d || ''} ${r.op || ''}`.toLowerCase().includes(q)) {
        const rank = refL === q ? 0 : refL.startsWith(q) ? 1 : 2;
        matchedBuses.push({ rank, r });
      }
    }
    matchedBuses
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 8)
      .forEach(({ r }) => {
        results.push({
          type: 'bus',
          id: r.id,
          zh: r.zh,
          en: r.en || r.ref,
          sub: `${r.op} · ${r.sc}站`,
          data: r,
        });
      });
  }

  const packs = extra.poiPacks || {};
  const poiPools = [
    ['reservoirs', TW_RESERVOIRS],
    ['hospitals', [...TW_HOSPITALS, ...(packs.medical?.hospitals || [])]],
    ['airports', TW_AIRPORTS],
    ['ports', TW_PORTS],
    ['peaks', [...TW_BAIYUE_PEAKS, ...(packs.fitness?.peaks || [])]],
    ['night_markets', TW_NIGHT_MARKETS],
    ['attractions', [...TW_ATTRACTIONS, ...(packs.places?.attractions || [])]],
    ['schools', packs.schools?.schools || []],
    ['malls', packs.places?.malls || []],
    ['commercial', packs.places?.commercial || []],
    ['hotels', packs.hotels?.hotels || []],
    ['supply_stations', packs.convenience?.supply_stations || packs.fitness?.supply_stations || []],
    ['petrol_stations', packs.transport?.petrol_stations || []],
    ['ev_chargers', packs.transport?.ev_chargers || []],
    ['restaurants', packs.restaurants?.restaurants || packs.places?.restaurants || []],
    ['cafes', packs.cafes?.cafes || []],
    ['events', extra.events || []],
  ];
  const seenPoi = new Set();
  poiPools.forEach(([layer, list]) => {
    (list || []).forEach((p) => {
      if (!p?.zh) return;
      const key = `${layer}-${p.zh}-${Math.round((p.lat || 0) * 500)}`;
      if (seenPoi.has(key)) return;
      if (`${p.zh} ${p.en || ''} ${p.brand || ''} ${p.address || ''} ${p.venueZh || ''}`.toLowerCase().includes(q)) {
        seenPoi.add(key);
        results.push({ type: 'poi', layer, id: p.id || key, zh: p.zh, en: p.en || p.zh, lat: p.lat, lng: p.lng, data: p });
      }
    });
  });

  return results.slice(0, 24);
}

export async function geocodeTaiwanQuery(query) {
  const q = String(query || '').trim();
  if (q.length < 2) return [];
  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&countrycodes=tw&format=json&limit=6&accept-language=zh-TW`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const arr = await res.json();
    return (arr || []).map((it) => ({
      id: `nom-${it.place_id}`,
      zh: it.display_name.split(',')[0],
      sub: it.display_name,
      lat: Number(it.lat),
      lng: Number(it.lon),
    }));
  } catch {
    return [];
  }
}
