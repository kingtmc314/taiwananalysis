import { VALID_3D_STYLES } from '../data/twMap3dConfig';

export const VALID_BASEMAPS = ['nlsc_emap', 'nlsc_light', 'nlsc_topo', 'nlsc_sat', 'osm'];
export const VALID_VIEWS = ['map', 'compare', 'finder', 'analytics'];
export const VALID_MAP_MODES = ['2d', '3d'];
export const PREFS_STORAGE_KEY = 'tw_infomap_prefs_v1';

export function loadSavedPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    const res = {};
    if (parsed?.lang === 'zh' || parsed?.lang === 'en') res.lang = parsed.lang;
    if (typeof parsed?.basemap === 'string' && VALID_BASEMAPS.includes(parsed.basemap)) {
      res.basemap = parsed.basemap;
    }
    if (typeof parsed?.mapMode === 'string' && VALID_MAP_MODES.includes(parsed.mapMode)) {
      res.mapMode = parsed.mapMode;
    }
    if (typeof parsed?.style3d === 'string' && VALID_3D_STYLES.includes(parsed.style3d)) {
      res.style3d = parsed.style3d;
    }
    return res;
  } catch {
    return {};
  }
}

export function saveUserPrefs({ lang, basemap, mapMode, style3d }) {
  try {
    const prev = loadSavedPrefs();
    const next = {
      ...prev,
      ...(lang === 'zh' || lang === 'en' ? { lang } : {}),
      ...(typeof basemap === 'string' && VALID_BASEMAPS.includes(basemap) ? { basemap } : {}),
      ...(typeof mapMode === 'string' && VALID_MAP_MODES.includes(mapMode) ? { mapMode } : {}),
      ...(typeof style3d === 'string' && VALID_3D_STYLES.includes(style3d) ? { style3d } : {}),
    };
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota/privacy mode errors
  }
}

export function parseUrlState(hashString, validOverlayKeys) {
  const empty = {
    hasHash: false,
    viewport: null,
    layers: [],
    basemap: null,
    mapMode: null,
    style3d: null,
    lang: null,
    view: null,
    stn: null,
    hub: null,
  };
  const raw = String(hashString || '').replace(/^#/, '').trim();
  if (!raw) return empty;

  try {
    const params = new URLSearchParams(raw);
    const lat = Number(params.get('lat'));
    const lng = Number(params.get('lng'));
    const z = Number(params.get('z'));
    const pitchRaw = params.get('pitch');
    const bearingRaw = params.get('bearing');
    const pitch = pitchRaw !== null ? Number(pitchRaw) : null;
    const bearing = bearingRaw !== null ? Number(bearingRaw) : null;
    const validViewport =
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      Number.isFinite(z) &&
      lat >= 20 &&
      lat <= 27 &&
      lng >= 117 &&
      lng <= 125 &&
      z >= 6 &&
      z <= 19;

    const layersRaw = params.get('layers') || '';
    const validSet = validOverlayKeys instanceof Set ? validOverlayKeys : new Set(validOverlayKeys || []);
    const layers = layersRaw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && validSet.has(s));

    const bm = params.get('bm');
    const basemap = bm && VALID_BASEMAPS.includes(bm) ? bm : null;

    const modeParam = params.get('mode');
    const mapMode = modeParam && VALID_MAP_MODES.includes(modeParam) ? modeParam : null;

    const s3dParam = params.get('s3d');
    const style3d = s3dParam && VALID_3D_STYLES.includes(s3dParam) ? s3dParam : null;

    const langParam = params.get('lang');
    const lang = langParam === 'zh' || langParam === 'en' ? langParam : null;

    const viewParam = params.get('v');
    const view = viewParam && VALID_VIEWS.includes(viewParam) ? viewParam : null;

    const stn = params.get('stn')?.trim() || null;
    const hub = params.get('hub')?.trim() || null;

    const hasHash = Boolean(
      validViewport || layers.length || basemap || mapMode || style3d || lang || view || stn || hub
    );
    return {
      hasHash,
      viewport: validViewport
        ? {
            lat,
            lng,
            zoom: Math.round(z),
            ...(Number.isFinite(pitch) && pitch >= 0 && pitch <= 78 ? { pitch } : {}),
            ...(Number.isFinite(bearing) && bearing >= -180 && bearing <= 180 ? { bearing } : {}),
          }
        : null,
      layers,
      basemap,
      mapMode,
      style3d,
      lang,
      view,
      stn,
      hub,
    };
  } catch {
    return empty;
  }
}

export function buildShareHash({
  viewport,
  overlays,
  basemap,
  mapMode,
  style3d,
  lang,
  activeView,
  selectedRailStation,
  poiExpanded,
  activeDrawer,
  selectedInterchangeHubId,
}) {
  const params = new URLSearchParams();

  if (activeView && activeView !== 'map' && VALID_VIEWS.includes(activeView)) {
    params.set('v', activeView);
  }
  if (mapMode === '3d') {
    params.set('mode', '3d');
    if (style3d && VALID_3D_STYLES.includes(style3d) && style3d !== 'satellite_3d') {
      params.set('s3d', style3d);
    }
  }
  if (
    viewport &&
    Number.isFinite(viewport.lat) &&
    Number.isFinite(viewport.lng) &&
    Number.isFinite(viewport.zoom)
  ) {
    params.set('lat', viewport.lat.toFixed(4));
    params.set('lng', viewport.lng.toFixed(4));
    params.set('z', String(Math.round(viewport.zoom)));
    if (mapMode === '3d' && Number.isFinite(viewport.pitch)) {
      params.set('pitch', String(Math.round(viewport.pitch)));
    }
    if (mapMode === '3d' && Number.isFinite(viewport.bearing)) {
      params.set('bearing', String(Math.round(viewport.bearing)));
    }
  }

  const activeLayers = Object.entries(overlays || {})
    .filter(([, on]) => Boolean(on))
    .map(([k]) => k);
  if (activeLayers.length > 0) {
    params.set('layers', activeLayers.join(','));
  }

  if (basemap && basemap !== 'nlsc_emap' && VALID_BASEMAPS.includes(basemap)) {
    params.set('bm', basemap);
  }
  if (lang && lang !== 'zh') {
    params.set('lang', lang);
  }
  if (poiExpanded && selectedRailStation?.code) {
    params.set('stn', String(selectedRailStation.code));
  } else if (activeDrawer === 'interchange' && selectedInterchangeHubId) {
    params.set('hub', String(selectedInterchangeHubId));
  }

  const qs = params.toString();
  const hash = qs ? `#${qs}` : '';
  const base =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : '';
  return {
    hash,
    url: `${base}${hash}`,
  };
}
