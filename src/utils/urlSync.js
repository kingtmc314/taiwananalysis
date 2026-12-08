export const VALID_BASEMAPS = ['nlsc_emap', 'nlsc_light', 'nlsc_topo', 'nlsc_sat', 'osm'];
export const VALID_VIEWS = ['map', 'compare', 'finder', 'analytics'];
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
    return res;
  } catch {
    return {};
  }
}

export function saveUserPrefs({ lang, basemap }) {
  try {
    const prev = loadSavedPrefs();
    const next = {
      ...prev,
      ...(lang === 'zh' || lang === 'en' ? { lang } : {}),
      ...(typeof basemap === 'string' && VALID_BASEMAPS.includes(basemap) ? { basemap } : {}),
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

    const langParam = params.get('lang');
    const lang = langParam === 'zh' || langParam === 'en' ? langParam : null;

    const viewParam = params.get('v');
    const view = viewParam && VALID_VIEWS.includes(viewParam) ? viewParam : null;

    const stn = params.get('stn')?.trim() || null;
    const hub = params.get('hub')?.trim() || null;

    const hasHash = Boolean(validViewport || layers.length || basemap || lang || view || stn || hub);
    return {
      hasHash,
      viewport: validViewport ? { lat, lng, zoom: Math.round(z) } : null,
      layers,
      basemap,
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
  if (
    viewport &&
    Number.isFinite(viewport.lat) &&
    Number.isFinite(viewport.lng) &&
    Number.isFinite(viewport.zoom)
  ) {
    params.set('lat', viewport.lat.toFixed(4));
    params.set('lng', viewport.lng.toFixed(4));
    params.set('z', String(Math.round(viewport.zoom)));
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
