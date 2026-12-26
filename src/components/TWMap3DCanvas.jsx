import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Map as MapLibreMap,
  Marker as MapLibreMarker,
  NavigationControl,
  Popup as MapLibrePopup,
  ScaleControl,
  setWorkerUrl,
} from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';

if (typeof window !== 'undefined' && maplibreWorkerUrl) {
  try {
    setWorkerUrl(new URL(maplibreWorkerUrl, window.location.href).href);
  } catch {
    setWorkerUrl(maplibreWorkerUrl);
  }
}
import {
  Box,
  Building2,
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  Globe,
  Layers,
  Map as MapIcon,
  Maximize2,
  Mountain,
  Navigation,
  PanelLeftOpen,
  Pause,
  Play,
  Radar,
  RotateCcw,
  Ruler,
  Search,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import {
  COUNTY_BY_ID,
  METRIC_BY_ID,
  TERRITORY_CENTER,
  TERRITORY_ZOOM,
  URBAN_HUBS,
} from '../data/twData';
import {
  ETC_CORRIDOR_CLASSES,
  ETC_GANTRY_GROUPS,
  TW_HIGHWAYS,
  computeEtcToll,
  evaluateHighwayLive,
} from '../data/twHighwaysData';
import {
  TW_AIRPORTS,
  TW_ATTRACTIONS,
  TW_BAIYUE_PEAKS,
  TW_ENERGY_HUBS,
  TW_HOSPITALS,
  TW_NATIONAL_PARKS,
  TW_NIGHT_MARKETS,
  TW_PORTS,
  TW_POWER_PLANTS,
  TW_RESERVOIRS,
  TW_UNIVERSITIES_PARKS,
} from '../data/twPoisData';
import {
  ALL_RAIL_LINES,
  RAIL_LINE_BY_CODE,
  RAIL_STATIONS,
  RAIL_STATION_LIST,
  estimateLiveRailDepartures,
} from '../data/twRailData';
import {
  COUNTY_SEISMIC_HAZARD,
  GEOLOGY_GROUP_BY_ID,
  GEOLOGY_GROUPS,
  getFaultHorizonLabel,
  getFaultHorizonProb,
  getFaultProbColor,
  getSeismicHazardColor,
} from '../data/twSeismicHazardData';
import {
  FUTURE_INFRA_CATEGORIES,
  findFutureInfraById,
} from '../data/twFutureInfraData';
import {
  AWS_TERRARIUM_DEM_TILES,
  DEFAULT_MAP_3D_OPTIONS,
  MAP_3D_CAMERA_PRESETS,
  MAP_3D_EXAGGERATION_PRESETS,
  MAP_3D_EXTRUSION_MODES,
  MAP_3D_STYLES,
  OPENFREEMAP_PLANET_URL,
  OPENFREEMAP_STYLE_URLS,
  buildBuildingExtrusionLayer,
  buildHillshadeLayer,
  buildRaster3DStyle,
  buildSkyConfig,
  leafletToMapLibreZoom,
  mapLibreToLeafletZoom,
} from '../data/twMap3dConfig';
import { computeBusScheduleView, formatEtaSec } from '../services/twBusApi';
import { wmoCodeLabel } from '../services/realtimeApi';
import { decodePolylinePoints } from '../utils/busPolyline';
import { renderSvgGlyph } from '../utils/mapPinIcons';
import {
  formatMetricValue,
  getAqiBadgeStyle,
  getChoroplethColor,
  getEarthquakeColor,
  haversineKm,
} from '../utils/metrics';
import { computeParallelRailTracks, computeParallelStationShift } from '../utils/parallelTrackOffset';
import { buildPoiPopupSummaryHtml } from '../utils/poiFormatters';
import { getRailTextColor, RAIL_LINE_SHORT } from '../utils/railPlatform';
import { buildRealTrainTrackPolyline, estimateLiveTaiwanVehicles } from '../utils/twVehicleEstimator';

const EMPTY_FC = { type: 'FeatureCollection', features: [] };
const VECTOR_STYLE_CACHE = new Map();

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isWebGLSupported() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGL2RenderingContext && canvas.getContext('webgl2')
    ) || Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

function latLngsToLngLats(pts) {
  if (!Array.isArray(pts)) return [];
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) {
      out.push([p[1], p[0]]);
    }
  }
  return out;
}

function cloneJson(obj) {
  return JSON.parse(JSON.stringify(obj));
}

async function resolveMap3DStyle(styleId, opts) {
  const { hillshadeEnabled = true, buildingsEnabled = true } = opts || {};
  if (styleId === 'liberty_3d' || styleId === 'dark_3d') {
    const key = styleId === 'dark_3d' ? 'dark' : 'liberty';
    const isDark = key === 'dark';
    try {
      let base = VECTOR_STYLE_CACHE.get(key);
      if (!base) {
        const res = await fetch(OPENFREEMAP_STYLE_URLS[key], {
          signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(10000) : undefined,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        base = await res.json();
        VECTOR_STYLE_CACHE.set(key, base);
      }
      const cloned = cloneJson(base);
      cloned.sources = cloned.sources || {};
      cloned.sources['tw-terrain-dem'] = {
        type: 'raster-dem',
        tiles: AWS_TERRARIUM_DEM_TILES,
        encoding: 'terrarium',
        tileSize: 256,
        maxzoom: 15,
        attribution: 'Terrain © AWS Mapzen Terrarium',
      };
      cloned.sources['tw-hillshade-dem'] = {
        type: 'raster-dem',
        tiles: AWS_TERRARIUM_DEM_TILES,
        encoding: 'terrarium',
        tileSize: 256,
        maxzoom: 15,
      };
      if (!cloned.sources.openmaptiles) {
        cloned.sources.openmaptiles = {
          type: 'vector',
          url: OPENFREEMAP_PLANET_URL,
        };
      }
      cloned.layers = (cloned.layers || []).filter((l) => l.id !== 'building-3d');
      // Insert hillshade right after water/landcover background layers if possible, else near bottom
      const hillshadeLayer = buildHillshadeLayer(isDark, hillshadeEnabled);
      const firstLabelIdx = cloned.layers.findIndex((l) => l.type === 'symbol');
      const waterIdx = cloned.layers.findIndex((l) => l.id && l.id.includes('water'));
      const insertHillIdx = waterIdx > 0 ? waterIdx : Math.min(3, cloned.layers.length);
      cloned.layers.splice(insertHillIdx, 0, hillshadeLayer);

      const buildingLayer = buildBuildingExtrusionLayer(isDark, buildingsEnabled);
      if (firstLabelIdx > 0) {
        cloned.layers.splice(firstLabelIdx + 1, 0, buildingLayer);
      } else {
        cloned.layers.push(buildingLayer);
      }
      return cloned;
    } catch {
      return buildRaster3DStyle('nlsc_emap_3d', { hillshadeEnabled, buildingsEnabled });
    }
  }
  return buildRaster3DStyle(styleId, { hillshadeEnabled, buildingsEnabled });
}

const HIGHWAY_FILTER_SHIELDS = [
  { id: 'all', zh: '全部54', en: 'All' },
  { id: 'etc_tolled', zh: 'ETC收費', en: 'ETC Tolled' },
  { id: 'etc_free', zh: '免收費', en: 'Toll-Free' },
  { id: '國道1號', zh: '國1', en: 'N1' },
  { id: '國道3號', zh: '國3', en: 'N3' },
  { id: '國道5號', zh: '國5/雪隧', en: 'N5' },
  { id: 'n_other', zh: '橫向國道', en: 'N2-10' },
  { id: 'exp', zh: '快道', en: 'Exp' },
  { id: 'tunnel', zh: '隧道', en: 'Tunnel' },
  { id: 'bridge', zh: '大橋', en: 'Bridge' },
];

const QUICK_RAIL_PILLS = [
  { code: 'THSR', shortZh: '高鐵', shortEn: 'THSR', sys: 'thsr' },
  { code: 'TRA_WEST', shortZh: '台鐵西部', shortEn: 'TRA-W', sys: 'tra' },
  { code: 'TRA_COAST', shortZh: '海線', shortEn: 'Coast', sys: 'tra' },
  { code: 'TRA_EAST', shortZh: '東部', shortEn: 'TRA-E', sys: 'tra' },
  { code: 'TRA_SOUTH', shortZh: '南迴', shortEn: 'South', sys: 'tra' },
  { code: 'TRA_PINGXI', shortZh: '平溪', shortEn: 'Pingxi', sys: 'tra' },
  { code: 'TRA_NEIWAN', shortZh: '內灣', shortEn: 'Neiwan', sys: 'tra' },
  { code: 'TRA_JIJI', shortZh: '集集', shortEn: 'Jiji', sys: 'tra' },
  { code: 'TRA_SHALUN', shortZh: '沙崙', shortEn: 'Shalun', sys: 'tra' },
  { code: 'TRA_CHENGZHUI', shortZh: '成追線', shortEn: 'Chengzhui', sys: 'tra' },
  { code: 'TPE_BL', shortZh: '板南', shortEn: 'BL', sys: 'tpe_mrt' },
  { code: 'TPE_R', shortZh: '紅線', shortEn: 'R', sys: 'tpe_mrt' },
  { code: 'TPE_G', shortZh: '綠線', shortEn: 'G', sys: 'tpe_mrt' },
  { code: 'TPE_O', shortZh: '橘線', shortEn: 'O', sys: 'tpe_mrt' },
  { code: 'TPE_BR', shortZh: '文湖', shortEn: 'BR', sys: 'tpe_mrt' },
  { code: 'TPE_Y', shortZh: '環狀', shortEn: 'Y', sys: 'tpe_mrt' },
  { code: 'TPE_LB', shortZh: '三鶯線', shortEn: 'LB', sys: 'tpe_mrt' },
  { code: 'TY_AIR', shortZh: '機捷直達 (紫)', shortEn: 'TY Exp', sys: 'ty_mrt' },
  { code: 'TY_COM', shortZh: '桃捷普通 (藍)', shortEn: 'TY Com', sys: 'ty_mrt' },
  { code: 'TXG_G', shortZh: '中捷', shortEn: 'TXG', sys: 'txg_mrt' },
  { code: 'KHH_R', shortZh: '高捷紅', shortEn: 'KR', sys: 'khh_mrt' },
  { code: 'KHH_O', shortZh: '高捷橘', shortEn: 'KO', sys: 'khh_mrt' },
  { code: 'KHH_LRT', shortZh: '高雄輕軌', shortEn: 'KLRT', sys: 'lrt' },
  { code: 'TPE_DLRT', shortZh: '淡海', shortEn: 'DLRT', sys: 'lrt' },
  { code: 'TPE_KLRT', shortZh: '安坑', shortEn: 'KLRT', sys: 'lrt' },
  { code: 'AFR_MAIN', shortZh: '阿里山林鐵', shortEn: 'Alishan', sys: 'scenic_rail' },
  { code: 'AFR_ZHUSHAN', shortZh: '祝山/沼平', shortEn: 'Zhushan', sys: 'scenic_rail' },
  { code: 'TPS_BONG', shortZh: '太平山蹦蹦車', shortEn: 'Taipingshan', sys: 'scenic_rail' },
  { code: 'WULAI_CART', shortZh: '烏來台車', shortEn: 'Wulai', sys: 'scenic_rail' },
  { code: 'CABLE_MAOKONG', shortZh: '貓空纜車', shortEn: 'Maokong', sys: 'cable_car' },
  { code: 'CABLE_SML', shortZh: '日月潭纜車', shortEn: 'SunMoonLake', sys: 'cable_car' },
  { code: 'CABLE_FORMOSAN', shortZh: '九族纜車', shortEn: 'Formosan', sys: 'cable_car' },
  { code: 'CABLE_WULAI', shortZh: '烏來雲仙纜車', shortEn: 'Yun Hsien', sys: 'cable_car' },
  { code: 'CABLE_OCEAN', shortZh: '遠雄晴空纜車', shortEn: 'Ocean Park', sys: 'cable_car' },
];

const OSM_POI_SPECS = [
  { key: 'petrol_stations', pack: 'transport', field: 'petrol_stations', color: '#f97316', zhLabel: '加油站' },
  { key: 'ev_chargers', pack: 'transport', field: 'ev_chargers', color: '#10b981', zhLabel: 'EV充電/換電站' },
  { key: 'bus_terminals', pack: 'transport', field: 'bus_terminals', color: '#2563eb', zhLabel: '客運/公車轉運站' },
  { key: 'traffic_cctv', pack: 'transport', field: 'traffic_cctv', color: '#334155', zhLabel: '交通即時影像' },
  { key: 'malls', pack: 'places', field: 'malls', color: '#db2777', zhLabel: '百貨商場' },
  { key: 'hotels', pack: 'hotels', field: 'hotels', color: '#4f46e5', zhLabel: '飯店 / 酒店旅宿' },
  { key: 'gov_orgs', pack: 'places', field: 'gov_orgs', color: '#475569', zhLabel: '政府機關/警消' },
  { key: 'commercial', pack: 'places', field: 'commercial', color: '#1d4ed8', zhLabel: '企業商辦/超市' },
  { key: 'restaurants', pack: 'restaurants', field: 'restaurants', color: '#ea580c', zhLabel: '餐廳 / 在地美食' },
  { key: 'cafes', pack: 'cafes', field: 'cafes', color: '#92400e', zhLabel: '咖啡廳 / 茶飲烘焙' },
  { key: 'religious', pack: 'places', field: 'religious', color: '#b45309', zhLabel: '宮廟教堂' },
  { key: 'welfare', pack: 'places', field: 'welfare', color: '#0d9488', zhLabel: '社福/社區中心' },
  { key: 'camping_bbq', pack: 'fitness', field: 'camping_bbq', color: '#15803d', zhLabel: '露營野餐區' },
  { key: 'sports_facilities', pack: 'fitness', field: 'sports_facilities', color: '#0284c7', zhLabel: '運動場館' },
  { key: 'fitness_gyms', pack: 'fitness', field: 'fitness_gyms', color: '#7c3aed', zhLabel: '健身中心' },
  { key: 'toilets', pack: 'fitness', field: 'toilets', color: '#0d9488', zhLabel: '公共廁所' },
  { key: 'supply_stations', pack: 'convenience', field: 'supply_stations', color: '#d97706', zhLabel: '24h 便利商店' },
  { key: 'drinking_water', pack: 'fitness', field: 'drinking_water', color: '#0ea5e9', zhLabel: '飲水補給台' },
  { key: 'clinics', pack: 'medical', field: 'clinics', color: '#e11d48', zhLabel: '診所醫療站' },
  { key: 'pharmacies', pack: 'medical', field: 'pharmacies', color: '#059669', zhLabel: '健保藥局' },
  { key: 'aed', pack: 'medical', field: 'aed', color: '#dc2626', zhLabel: 'AED 自動急救器' },
  { key: 'banks', pack: 'civic', field: 'banks', color: '#1e40af', zhLabel: '銀行金融' },
  { key: 'libraries', pack: 'civic', field: 'libraries', color: '#6d28d9', zhLabel: '公共圖書館' },
  { key: 'markets', pack: 'civic', field: 'markets', color: '#d97706', zhLabel: '傳統市場' },
  { key: 'post_offices', pack: 'civic', field: 'post_offices', color: '#15803d', zhLabel: '中華郵政' },
  { key: 'recycling', pack: 'civic', field: 'recycling', color: '#059669', zhLabel: '資源回收站' },
  { key: 'weather_cams', pack: 'civic', field: 'weather_cams', color: '#0369a1', zhLabel: '氣象風景即時影像' },
];

function ensureGeoJsonSource(map, id, data = EMPTY_FC) {
  const existing = map.getSource(id);
  if (existing) {
    existing.setData(data);
  } else {
    map.addSource(id, { type: 'geojson', data });
  }
}

export default function TWMap3DCanvas({
  lang,
  countiesGeo,
  enrichedCounties,
  highwaySegments,
  etcGantriesData,
  etcGroupFilter = 'all',
  onSelectEtcGroup,
  railTracks,
  railSchedule,
  traLiveBoard,
  metroLiveBoards,
  protectedAreasGeo,
  trailsData,
  ferryRoutesData,
  eventsData,
  poiPacks,
  regionFilter,
  activeMetric,
  overlays,
  selectedRailSystems,
  selectedHighwayRoute = 'all',
  onSelectHighwayRoute,
  schoolLevelFilter = 'all',
  highlightedTrailId,
  highlightedFerryId,
  liveData,
  cityLive,
  earthquakes,
  selectedCountyId,
  selectedRailStation,
  focusTarget,
  userLocation,
  activeJourneyOverlay,
  highlightedLineCode,
  activeInterchangeHub,
  activeTrainDetail,
  activeBusRoute,
  activeBusDir = 0,
  activeBusLiveData,
  focusedBusStopIdx,
  busFitTick = 0,
  onChangeBusDir,
  onOpenBusDrawer,
  onClearBusRoute,
  onSelectBusStop,
  onSelectLine,
  onSelectCounty,
  onSelectRailStation,
  onExpandRailStation,
  onSelectTrain,
  onExpandTrain,
  onSelectPoi,
  onExpandPoi,
  onLocateMe,
  onOpenJourneyPlanner,
  onToggleOverlay,
  onResetView,
  initialViewport = null,
  onViewportReport,
  geologyGeo = null,
  faultsGeo = null,
  seismicHorizon = 50,
  onChangeSeismicHorizon,
  selectedFaultId = null,
  faultFocusTick = 0,
  onSelectFault,
  onExpandFault,
  geologyGroupFilter = 'all',
  onChangeGeologyGroupFilter,
  onSelectGeology,
  onExpandGeology,
  onOpenSeismicDrawer,
  futureInfraData = null,
  selectedFutureInfraId = null,
  futureInfraFocusTick = 0,
  onSelectFutureInfra,
  onExpandFutureInfra,
  onOpenFutureInfraDrawer,
  desktopSidebarCollapsed = false,
  onExpandDesktopSidebar,
  onOpenMobileSearch,
  hasActiveSheet = 'none',
  onChangeMapMode,
  map3dOptions = DEFAULT_MAP_3D_OPTIONS,
  onChangeMap3dOptions,
}) {
  const isZh = lang === 'zh';
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const popupRef = useRef(null);
  const domMarkersRef = useRef([]);
  const userMarkerRef = useRef(null);
  const orbitRafRef = useRef(null);
  const featureLookupRef = useRef({
    pois: new Map(),
    stations: new Map(),
    vehicles: new Map(),
    faults: new Map(),
    geology: new Map(),
    futureInfra: new Map(),
    highways: new Map(),
    trails: new Map(),
    ferries: new Map(),
    earthquakes: new Map(),
    busStops: new Map(),
  });

  const [webglError, setWebglError] = useState(null);
  const [styleVersion, setStyleVersion] = useState(0);
  const [styleLoading, setStyleLoading] = useState(true);
  const [controlsOpen, setControlsOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const prevHasActiveSheetRef = useRef(Boolean(hasActiveSheet));
  useEffect(() => {
    const cur = Boolean(hasActiveSheet);
    if (cur && !prevHasActiveSheetRef.current && typeof window !== 'undefined' && window.innerWidth < 1680) {
      setControlsOpen(false);
    }
    prevHasActiveSheetRef.current = cur;
  }, [hasActiveSheet]);
  const [activePresetId, setActivePresetId] = useState(null);
  const [isOrbiting, setIsOrbiting] = useState(false);
  const [cameraState, setCameraState] = useState(() => ({
    pitch: Number.isFinite(initialViewport?.pitch) ? initialViewport.pitch : 52,
    bearing: Number.isFinite(initialViewport?.bearing) ? initialViewport.bearing : -16,
    zoom: leafletToMapLibreZoom(initialViewport?.zoom ?? TERRITORY_ZOOM),
  }));
  const [viewportTick, setViewportTick] = useState(0);
  const [vehicleTick, setVehicleTick] = useState(() => Date.now());
  const [hoveredCounty, setHoveredCounty] = useState(null);
  const [measureMode, setMeasureMode] = useState(false);
  const [measurePts, setMeasurePts] = useState([]);
  const [railSysTab, setRailSysTab] = useState(null);
  const [legendExpanded, setLegendExpanded] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth > 740 : true
  );
  const [rainViewerUrl, setRainViewerUrl] = useState(null);

  const opts = useMemo(
    () => ({ ...DEFAULT_MAP_3D_OPTIONS, ...(map3dOptions || {}) }),
    [map3dOptions]
  );
  const styleMeta = useMemo(
    () => MAP_3D_STYLES.find((s) => s.id === opts.style3d) || MAP_3D_STYLES[0],
    [opts.style3d]
  );
  const isDarkStyle = styleMeta.theme === 'dark';

  const update3dOpt = useCallback(
    (patch) => {
      onChangeMap3dOptions?.((prev) => ({
        ...DEFAULT_MAP_3D_OPTIONS,
        ...(prev || {}),
        ...patch,
      }));
    },
    [onChangeMap3dOptions]
  );

  const countyById = useMemo(
    () => Object.fromEntries((enrichedCounties || []).map((c) => [c.id, c])),
    [enrichedCounties]
  );

  // Resolve effective 3D county extrusion metric
  const effectiveExtrusionMetric = useMemo(() => {
    if (opts.countyExtrusionMode === 'off') return null;
    if (opts.countyExtrusionMode && opts.countyExtrusionMode !== 'auto') {
      return opts.countyExtrusionMode;
    }
    if (activeMetric && activeMetric !== 'none') return activeMetric;
    if (overlays.seismic_hazard) return 'seismicProb50';
    return null;
  }, [opts.countyExtrusionMode, activeMetric, overlays.seismic_hazard]);

  const activeMetricMeta = effectiveExtrusionMetric
    ? METRIC_BY_ID[effectiveExtrusionMetric] || null
    : activeMetric !== 'none'
      ? METRIC_BY_ID[activeMetric] || null
      : null;

  const metricStats = useMemo(() => {
    const key = effectiveExtrusionMetric || (activeMetric !== 'none' ? activeMetric : null);
    if (!key) return { min: 0, max: 1 };
    const vals = (enrichedCounties || [])
      .map((c) => Number(c[key]))
      .filter((v) => Number.isFinite(v));
    if (!vals.length) return { min: 0, max: 1 };
    return { min: Math.min(...vals), max: Math.max(...vals) };
  }, [enrichedCounties, effectiveExtrusionMetric, activeMetric]);

  const selectedStnCode =
    typeof selectedRailStation === 'object' ? selectedRailStation?.code : selectedRailStation;

  const callbacksRef = useRef({});
  callbacksRef.current = {
    onSelectCounty,
    onSelectRailStation,
    onExpandRailStation,
    onSelectTrain,
    onExpandTrain,
    onSelectPoi,
    onExpandPoi,
    onSelectBusStop,
    onViewportReport,
    onSelectFault,
    onExpandFault,
    onSelectGeology,
    onExpandGeology,
    onOpenSeismicDrawer,
    onSelectFutureInfra,
    onExpandFutureInfra,
    onOpenFutureInfraDrawer,
  };
  const railLiveRef = useRef({});
  railLiveRef.current = { railSchedule, traLiveBoard, metroLiveBoards };
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const measureModeRef = useRef(measureMode);
  measureModeRef.current = measureMode;

  const openTwoStagePopup = useCallback(
    (lngLat, htmlContent, onDetail) => {
      const map = mapRef.current;
      if (!map || !Array.isArray(lngLat)) return;
      if (popupRef.current) {
        popupRef.current.remove();
        popupRef.current = null;
      }
      const wrapper = document.createElement('div');
      wrapper.className = 'tw-map3d-popup-inner';
      wrapper.innerHTML = htmlContent;
      if (typeof onDetail === 'function') {
        const footer = document.createElement('div');
        footer.className = 'tw-popup-detail-footer';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tw-popup-detail-btn';
        btn.textContent = isZh ? '詳情 ›' : 'Details ›';
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (popupRef.current) {
            popupRef.current.remove();
            popupRef.current = null;
          }
          onDetail();
        });
        footer.appendChild(btn);
        wrapper.appendChild(footer);
      }
      const popup = new MapLibrePopup({
        closeButton: true,
        closeOnClick: true,
        maxWidth: '320px',
        offset: 12,
      })
        .setLngLat(lngLat)
        .setDOMContent(wrapper)
        .addTo(map);
      popupRef.current = popup;
    },
    [isZh]
  );

  // Install core custom GeoJSON sources & ordered WebGL layers on each style.load
  const installOverlayLayers = useCallback((map, darkTheme) => {
    const emptySources = [
      'tw-counties-src',
      'tw-geology-src',
      'tw-parks-src',
      'tw-faults-src',
      'tw-future-infra-src',
      'tw-highways-src',
      'tw-trails-src',
      'tw-ferries-src',
      'tw-rail-tracks-src',
      'tw-bus-route-src',
      'tw-train-route-src',
      'tw-journey-src',
      'tw-measure-src',
      'tw-rail-stations-src',
      'tw-bus-stops-src',
      'tw-interchange-halo-src',
      'tw-vehicles-src',
      'tw-earthquakes-src',
      'tw-pois-src',
    ];
    emptySources.forEach((sid) => {
      if (!map.getSource(sid)) {
        map.addSource(sid, { type: 'geojson', data: EMPTY_FC });
      }
    });

    const addSafeLayer = (layerDef) => {
      if (!map.getLayer(layerDef.id)) {
        map.addLayer(layerDef);
      }
    };

    // 1. Protected areas / National Parks
    addSafeLayer({
      id: 'tw-parks-fill',
      type: 'fill',
      source: 'tw-parks-src',
      paint: {
        'fill-color': '#16a34a',
        'fill-opacity': 0.22,
      },
    });
    addSafeLayer({
      id: 'tw-parks-line',
      type: 'line',
      source: 'tw-parks-src',
      paint: {
        'line-color': '#15803d',
        'line-width': 1.4,
        'line-opacity': 0.72,
      },
    });

    // 2. 1:250K Geology
    addSafeLayer({
      id: 'tw-geology-fill',
      type: 'fill',
      source: 'tw-geology-src',
      paint: {
        'fill-color': ['coalesce', ['get', 'fillColor'], '#fde047'],
        'fill-opacity': ['coalesce', ['get', 'fillOpacity'], 0.44],
      },
    });
    addSafeLayer({
      id: 'tw-geology-line',
      type: 'line',
      source: 'tw-geology-src',
      paint: {
        'line-color': ['coalesce', ['get', 'borderColor'], '#64748b'],
        'line-width': 0.8,
        'line-opacity': 0.7,
      },
    });

    // 3. 22 Counties flat fill + outline + 3D Extruded Choropleth Columns
    addSafeLayer({
      id: 'tw-counties-fill',
      type: 'fill',
      source: 'tw-counties-src',
      paint: {
        'fill-color': ['coalesce', ['get', 'fillColor'], '#0c6478'],
        'fill-opacity': ['coalesce', ['get', 'flatOpacity'], 0.01],
      },
    });
    addSafeLayer({
      id: 'tw-counties-extrusion',
      type: 'fill-extrusion',
      source: 'tw-counties-src',
      filter: ['>', ['coalesce', ['get', 'extrudeHeight'], 0], 0],
      paint: {
        'fill-extrusion-color': ['coalesce', ['get', 'fillColor'], '#0c6478'],
        'fill-extrusion-height': ['coalesce', ['get', 'extrudeHeight'], 0],
        'fill-extrusion-base': 0,
        'fill-extrusion-opacity': 0.78,
        'fill-extrusion-vertical-gradient': true,
      },
    });
    addSafeLayer({
      id: 'tw-counties-line',
      type: 'line',
      source: 'tw-counties-src',
      paint: {
        'line-color': [
          'case',
          ['boolean', ['get', 'isSelected'], false],
          darkTheme ? '#38bdf8' : '#0f172a',
          darkTheme ? '#94a3b8' : '#334155',
        ],
        'line-width': ['case', ['boolean', ['get', 'isSelected'], false], 2.8, 1.1],
        'line-opacity': ['coalesce', ['get', 'lineOpacity'], 0.65],
      },
    });

    // 4. 36 Official Active Faults
    addSafeLayer({
      id: 'tw-faults-casing',
      type: 'line',
      source: 'tw-faults-src',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['case', ['boolean', ['get', 'isSelected'], false], '#fef08a', '#ffffff'],
        'line-width': ['case', ['boolean', ['get', 'isSelected'], false], 8.5, 5.2],
        'line-opacity': 0.92,
      },
    });
    addSafeLayer({
      id: 'tw-faults-line',
      type: 'line',
      source: 'tw-faults-src',
      filter: ['!=', ['get', 'inferred'], true],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['coalesce', ['get', 'color'], '#e11d48'],
        'line-width': ['case', ['boolean', ['get', 'isSelected'], false], 4.8, 3.2],
        'line-opacity': 0.96,
      },
    });
    addSafeLayer({
      id: 'tw-faults-line-dashed',
      type: 'line',
      source: 'tw-faults-src',
      filter: ['==', ['get', 'inferred'], true],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['coalesce', ['get', 'color'], '#e11d48'],
        'line-width': ['case', ['boolean', ['get', 'isSelected'], false], 4.4, 2.9],
        'line-dasharray': [2.5, 1.8],
        'line-opacity': 0.95,
      },
    });

    // 5. 4-Category Future Rail & Road (Light-Gray Dashed)
    addSafeLayer({
      id: 'tw-future-casing',
      type: 'line',
      source: 'tw-future-infra-src',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['case', ['boolean', ['get', 'isSelected'], false], '#e2e8f0', 'rgba(255,255,255,0.88)'],
        'line-width': ['case', ['boolean', ['get', 'isSelected'], false], 7.5, 4.8],
        'line-opacity': 0.9,
      },
    });
    addSafeLayer({
      id: 'tw-future-const-line',
      type: 'line',
      source: 'tw-future-infra-src',
      filter: ['==', ['get', 'stage'], 'construction'],
      layout: { 'line-cap': 'butt', 'line-join': 'round' },
      paint: {
        'line-color': ['coalesce', ['get', 'color'], '#8c98a8'],
        'line-width': ['case', ['boolean', ['get', 'isSelected'], false], 4.5, 3.0],
        'line-dasharray': [3.2, 1.8],
        'line-opacity': 0.95,
      },
    });
    addSafeLayer({
      id: 'tw-future-plan-line',
      type: 'line',
      source: 'tw-future-infra-src',
      filter: ['==', ['get', 'stage'], 'planned'],
      layout: { 'line-cap': 'butt', 'line-join': 'round' },
      paint: {
        'line-color': ['coalesce', ['get', 'color'], '#a8b3c2'],
        'line-width': ['case', ['boolean', ['get', 'isSelected'], false], 4.0, 2.5],
        'line-dasharray': [1.6, 2.0],
        'line-opacity': 0.9,
      },
    });

    // 6. 54 Curved Highways
    addSafeLayer({
      id: 'tw-highways-casing',
      type: 'line',
      source: 'tw-highways-src',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#ffffff',
        'line-width': ['case', ['boolean', ['get', 'isHighlighted'], false], 9, 6.2],
        'line-opacity': 0.9,
      },
    });
    addSafeLayer({
      id: 'tw-highways-line',
      type: 'line',
      source: 'tw-highways-src',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['coalesce', ['get', 'color'], '#16a34a'],
        'line-width': ['case', ['boolean', ['get', 'isHighlighted'], false], 5.6, 3.8],
        'line-opacity': 0.96,
      },
    });

    // 7. Trails & Marine Ferry Routes
    addSafeLayer({
      id: 'tw-trails-casing',
      type: 'line',
      source: 'tw-trails-src',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#ffffff',
        'line-width': ['case', ['boolean', ['get', 'isHi'], false], 7.5, 4.8],
        'line-opacity': 0.88,
      },
    });
    addSafeLayer({
      id: 'tw-trails-line',
      type: 'line',
      source: 'tw-trails-src',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['coalesce', ['get', 'color'], '#ea580c'],
        'line-width': ['case', ['boolean', ['get', 'isHi'], false], 4.6, 2.9],
        'line-opacity': 0.95,
      },
    });
    addSafeLayer({
      id: 'tw-ferries-line',
      type: 'line',
      source: 'tw-ferries-src',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['case', ['boolean', ['get', 'isHi'], false], '#0369a1', '#0ea5e9'],
        'line-width': ['case', ['boolean', ['get', 'isHi'], false], 4.2, 2.5],
        'line-dasharray': [2.8, 2.0],
        'line-opacity': 0.9,
      },
    });

    // 8. 44 Rail / Scenic / Cable Lines
    addSafeLayer({
      id: 'tw-rail-casing',
      type: 'line',
      source: 'tw-rail-tracks-src',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#ffffff',
        'line-width': ['coalesce', ['get', 'casingWidth'], 4.8],
        'line-opacity': ['coalesce', ['get', 'casingOpacity'], 0.9],
      },
    });
    addSafeLayer({
      id: 'tw-rail-solid',
      type: 'line',
      source: 'tw-rail-tracks-src',
      filter: ['!=', ['get', 'dashed'], true],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['coalesce', ['get', 'color'], '#0b5cab'],
        'line-width': ['coalesce', ['get', 'width'], 3.0],
        'line-opacity': ['coalesce', ['get', 'opacity'], 0.96],
      },
    });
    addSafeLayer({
      id: 'tw-rail-dashed',
      type: 'line',
      source: 'tw-rail-tracks-src',
      filter: ['==', ['get', 'dashed'], true],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['coalesce', ['get', 'color'], '#ea580c'],
        'line-width': ['coalesce', ['get', 'width'], 3.2],
        'line-dasharray': [3.0, 1.4],
        'line-opacity': ['coalesce', ['get', 'opacity'], 0.96],
      },
    });

    // 9. Active Bus / Train / Journey / Measure overlays
    addSafeLayer({
      id: 'tw-bus-casing',
      type: 'line',
      source: 'tw-bus-route-src',
      filter: ['==', ['get', 'active'], true],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#ffffff', 'line-width': 8.0, 'line-opacity': 0.94 },
    });
    addSafeLayer({
      id: 'tw-bus-line',
      type: 'line',
      source: 'tw-bus-route-src',
      filter: ['==', ['get', 'active'], true],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['coalesce', ['get', 'color'], '#0284c7'],
        'line-width': 4.4,
        'line-opacity': 0.97,
      },
    });
    addSafeLayer({
      id: 'tw-bus-inactive',
      type: 'line',
      source: 'tw-bus-route-src',
      filter: ['!=', ['get', 'active'], true],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#94a3b8',
        'line-width': 2.6,
        'line-dasharray': [2.2, 2.2],
        'line-opacity': 0.55,
      },
    });
    addSafeLayer({
      id: 'tw-train-casing',
      type: 'line',
      source: 'tw-train-route-src',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#ffffff', 'line-width': 8.5, 'line-opacity': 0.9 },
    });
    addSafeLayer({
      id: 'tw-train-line',
      type: 'line',
      source: 'tw-train-route-src',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['coalesce', ['get', 'color'], '#0b5cab'],
        'line-width': 4.8,
        'line-opacity': ['coalesce', ['get', 'opacity'], 0.96],
      },
    });
    addSafeLayer({
      id: 'tw-journey-casing',
      type: 'line',
      source: 'tw-journey-src',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#ffffff', 'line-width': 8, 'line-opacity': 0.92 },
    });
    addSafeLayer({
      id: 'tw-journey-line',
      type: 'line',
      source: 'tw-journey-src',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#0c6478', 'line-width': 4.5, 'line-opacity': 0.96 },
    });
    addSafeLayer({
      id: 'tw-measure-line',
      type: 'line',
      source: 'tw-measure-src',
      filter: ['==', ['geometry-type'], 'LineString'],
      paint: { 'line-color': '#0f172a', 'line-width': 3.2, 'line-dasharray': [2.5, 2.0] },
    });
    addSafeLayer({
      id: 'tw-measure-pts',
      type: 'circle',
      source: 'tw-measure-src',
      filter: ['==', ['geometry-type'], 'Point'],
      paint: {
        'circle-radius': 6,
        'circle-color': ['coalesce', ['get', 'color'], '#dc2626'],
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 2,
      },
    });

    // 10. Interchange Halo + Rail Stations + Bus Stops
    addSafeLayer({
      id: 'tw-interchange-halo',
      type: 'circle',
      source: 'tw-interchange-halo-src',
      paint: {
        'circle-radius': 22,
        'circle-color': '#3b82f6',
        'circle-opacity': 0.22,
        'circle-stroke-color': '#0b5cab',
        'circle-stroke-width': 2.5,
      },
    });
    addSafeLayer({
      id: 'tw-rail-stations',
      type: 'circle',
      source: 'tw-rail-stations-src',
      paint: {
        'circle-radius': ['coalesce', ['get', 'radius'], 5.5],
        'circle-color': ['coalesce', ['get', 'color'], '#0b5cab'],
        'circle-stroke-color': ['case', ['boolean', ['get', 'isSel'], false], '#fef08a', '#ffffff'],
        'circle-stroke-width': ['case', ['boolean', ['get', 'isSel'], false], 3.2, 2.0],
        'circle-opacity': ['coalesce', ['get', 'opacity'], 0.96],
      },
    });
    addSafeLayer({
      id: 'tw-bus-stops',
      type: 'circle',
      source: 'tw-bus-stops-src',
      paint: {
        'circle-radius': ['coalesce', ['get', 'radius'], 5.5],
        'circle-color': ['coalesce', ['get', 'color'], '#0284c7'],
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 2,
      },
    });

    // 11. POIs (Curated + OSM + Alerts + YouBike + Carparks + ETC)
    addSafeLayer({
      id: 'tw-pois',
      type: 'circle',
      source: 'tw-pois-src',
      paint: {
        'circle-radius': ['coalesce', ['get', 'radius'], 6.5],
        'circle-color': ['coalesce', ['get', 'color'], '#0c6478'],
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 2,
        'circle-opacity': 0.94,
      },
    });

    // 12. Live Earthquakes (Halo + Epicenter)
    addSafeLayer({
      id: 'tw-eq-halo',
      type: 'circle',
      source: 'tw-earthquakes-src',
      paint: {
        'circle-radius': ['coalesce', ['get', 'haloRadius'], 18],
        'circle-color': ['coalesce', ['get', 'color'], '#dc2626'],
        'circle-opacity': 0.22,
        'circle-stroke-color': ['coalesce', ['get', 'color'], '#dc2626'],
        'circle-stroke-width': 1.6,
        'circle-stroke-opacity': 0.72,
      },
    });
    addSafeLayer({
      id: 'tw-eq-point',
      type: 'circle',
      source: 'tw-earthquakes-src',
      paint: {
        'circle-radius': ['coalesce', ['get', 'pointRadius'], 9],
        'circle-color': ['coalesce', ['get', 'color'], '#dc2626'],
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 2.2,
      },
    });

    // 13. Live Animated Vehicles
    addSafeLayer({
      id: 'tw-vehicles',
      type: 'circle',
      source: 'tw-vehicles-src',
      paint: {
        'circle-radius': 8.5,
        'circle-color': ['coalesce', ['get', 'color'], '#0f172a'],
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 2.5,
      },
    });
  }, []);

  // Initialize MapLibre 3D Map once
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return undefined;
    if (!isWebGLSupported()) {
      setWebglError(
        isZh
          ? '此裝置或瀏覽器目前不支援 WebGL 3D 繪圖，可一鍵切回 2D 平面地圖繼續使用。'
          : 'WebGL 3D rendering is unavailable on this browser. Switch back to 2D map.'
      );
      return undefined;
    }

    let disposed = false;
    let map = null;
    let resizeObs = null;
    let vpTimer = null;

    const initCenter =
      initialViewport && Number.isFinite(initialViewport.lat) && Number.isFinite(initialViewport.lng)
        ? [initialViewport.lng, initialViewport.lat]
        : [TERRITORY_CENTER[1], TERRITORY_CENTER[0]];
    const initZoom = leafletToMapLibreZoom(initialViewport?.zoom ?? TERRITORY_ZOOM);
    const initPitch = Number.isFinite(initialViewport?.pitch) ? initialViewport.pitch : 52;
    const initBearing = Number.isFinite(initialViewport?.bearing) ? initialViewport.bearing : -16;

    const boot = async () => {
      setStyleLoading(true);
      const initialStyle = await resolveMap3DStyle(optsRef.current.style3d, optsRef.current);
      if (disposed || !mapElRef.current) return;

      try {
        map = new MapLibreMap({
          container: mapElRef.current,
          style: initialStyle,
          center: initCenter,
          zoom: initZoom,
          pitch: initPitch,
          bearing: initBearing,
          minZoom: 4.5,
          maxZoom: 18.5,
          maxPitch: 78,
          antialias: true,
          attributionControl: { compact: true },
        });
      } catch (err) {
        setWebglError(err?.message || 'WebGL initialization failed');
        setStyleLoading(false);
        return;
      }

      map.addControl(
        new NavigationControl({ visualizePitch: true, showCompass: true, showZoom: true }),
        'bottom-right'
      );
      map.addControl(new ScaleControl({ maxWidth: 110, unit: 'metric' }), 'bottom-left');

      map.on('style.load', () => {
        if (disposed) return;
        const curOpts = optsRef.current;
        const curStyleMeta = MAP_3D_STYLES.find((s) => s.id === curOpts.style3d) || MAP_3D_STYLES[0];
        const darkNow = curStyleMeta.theme === 'dark';

        if (curOpts.terrainEnabled && map.getSource('tw-terrain-dem')) {
          try {
            map.setTerrain({
              source: 'tw-terrain-dem',
              exaggeration: curOpts.terrainExaggeration || 1.6,
            });
          } catch {
            // ignore terrain set race
          }
        }
        if (typeof map.setSky === 'function' && curOpts.skyEnabled) {
          try {
            map.setSky(buildSkyConfig(darkNow));
          } catch {
            // ignore sky error
          }
        }
        if (typeof map.setProjection === 'function') {
          try {
            map.setProjection({ type: curOpts.projection === 'globe' ? 'globe' : 'mercator' });
          } catch {
            // ignore projection error
          }
        }
        installOverlayLayers(map, darkNow);
        setStyleLoading(false);
        setStyleVersion((v) => v + 1);
      });

      const reportCamera = () => {
        if (disposed || !map) return;
        const c = map.getCenter();
        const z = map.getZoom();
        const p = Math.round(map.getPitch());
        const b = Math.round(map.getBearing());
        setCameraState({ pitch: p, bearing: b, zoom: z });
        callbacksRef.current.onViewportReport?.({
          lat: c.lat,
          lng: c.lng,
          zoom: mapLibreToLeafletZoom(z),
          pitch: p,
          bearing: b,
        });
        if (vpTimer) clearTimeout(vpTimer);
        vpTimer = setTimeout(() => setViewportTick((t) => t + 1), 130);
      };

      map.on('moveend', reportCamera);
      map.on('pitchend', reportCamera);
      map.on('rotateend', reportCamera);

      // Interactive pointer hover on 3D counties & clickable layers
      const interactiveLayers = [
        'tw-vehicles',
        'tw-eq-point',
        'tw-rail-stations',
        'tw-bus-stops',
        'tw-pois',
        'tw-faults-line',
        'tw-faults-line-dashed',
        'tw-future-const-line',
        'tw-future-plan-line',
        'tw-highways-line',
        'tw-trails-line',
        'tw-ferries-line',
        'tw-geology-fill',
        'tw-counties-extrusion',
        'tw-counties-fill',
      ];

      map.on('mousemove', (e) => {
        if (disposed || !map.isStyleLoaded()) return;
        const existingLayers = interactiveLayers.filter((lid) => map.getLayer(lid));
        if (!existingLayers.length) return;
        const feats = map.queryRenderedFeatures(e.point, { layers: existingLayers });
        map.getCanvas().style.cursor = measureModeRef.current
          ? 'crosshair'
          : feats.length
            ? 'pointer'
            : '';

        const countyFeat = feats.find(
          (f) => f.layer?.id === 'tw-counties-extrusion' || f.layer?.id === 'tw-counties-fill'
        );
        if (countyFeat?.properties?.id) {
          const cid = countyFeat.properties.id;
          setHoveredCounty((prev) => (prev?.id === cid ? prev : { id: cid }));
        } else {
          setHoveredCounty((prev) => (prev ? null : prev));
        }
      });

      map.on('click', (e) => {
        if (disposed || !map.isStyleLoaded()) return;
        if (measureModeRef.current) {
          setMeasurePts((prev) => [...prev, [e.lngLat.lat, e.lngLat.lng]]);
          return;
        }
        const existingLayers = interactiveLayers.filter((lid) => map.getLayer(lid));
        if (!existingLayers.length) return;
        const feats = map.queryRenderedFeatures(e.point, { layers: existingLayers });
        if (!feats.length) return;

        const top = feats[0];
        const lid = top.layer?.id;
        const fid = top.properties?._fid;
        const clickCoord = [e.lngLat.lng, e.lngLat.lat];

        if (lid === 'tw-vehicles') {
          const entry = featureLookupRef.current.vehicles.get(fid);
          if (entry) {
            if (entry.v.kind !== 'FERRY') callbacksRef.current.onSelectTrain?.(entry.v, false);
            openTwoStagePopup(
              [entry.v.lng, entry.v.lat],
              entry.popupHtml,
              entry.v.kind !== 'FERRY' ? () => callbacksRef.current.onExpandTrain?.(entry.v) : null
            );
          }
          return;
        }
        if (lid === 'tw-eq-point') {
          const entry = featureLookupRef.current.earthquakes.get(fid);
          if (entry) {
            callbacksRef.current.onSelectPoi?.(entry.poiObj, false);
            openTwoStagePopup([entry.eq.lng, entry.eq.lat], entry.popupHtml, () =>
              callbacksRef.current.onExpandPoi?.(entry.poiObj)
            );
          }
          return;
        }
        if (lid === 'tw-rail-stations') {
          const entry = featureLookupRef.current.stations.get(fid);
          if (entry) {
            const stn = entry.stn;
            const live = railLiveRef.current;
            const deps = estimateLiveRailDepartures(
              stn.code,
              new Date(),
              live.railSchedule,
              live.traLiveBoard,
              live.metroLiveBoards
            ).slice(0, 3);
            const linesHtml = (stn.lines || [])
              .map((lc) => {
                const ln = RAIL_LINE_BY_CODE[lc];
                if (!ln) return '';
                const fg = getRailTextColor(ln.color);
                const shortObj = RAIL_LINE_SHORT[lc];
                const labelText =
                  typeof shortObj === 'string'
                    ? shortObj
                    : (isZh ? shortObj?.zh : shortObj?.en) || shortObj?.zh || ln.code;
                return `<span style="background:${ln.color};color:${fg};padding:1px 6px;border-radius:4px;font-size:10px;font-weight:800;">${escapeHtml(labelText)}</span>`;
              })
              .join(' ');
            const depsHtml = deps.length
              ? deps
                  .map(
                    (d) =>
                      `<div style="font-size:11px;display:flex;justify-content:space-between;gap:8px;margin-top:3px;"><span><b>${escapeHtml(d.destZh || d.directionZh || '')}</b> <span style="color:#64748b;">${escapeHtml(d.trainNo || '')}</span></span><b style="color:#0c6478;">${escapeHtml(d.depTime || '')}</b></div>`
                  )
                  .join('')
              : `<div style="font-size:11px;color:#64748b;margin-top:3px;">點擊詳情檢視完整時刻表</div>`;
            const html = `<div style="min-width:210px;">
              <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:3px;">${linesHtml}</div>
              <div style="font-size:14px;font-weight:800;color:#0f172a;">${escapeHtml(stn.name_zh)}</div>
              <div style="font-size:11px;color:#64748b;">${escapeHtml(stn.name_en || stn.code)}</div>
              <div style="margin-top:5px;padding-top:5px;border-top:1px dashed #e2e8f0;">${depsHtml}</div>
            </div>`;
            callbacksRef.current.onSelectRailStation?.(stn, false);
            openTwoStagePopup([stn.lng, stn.lat], html, () =>
              callbacksRef.current.onExpandRailStation?.(stn)
            );
          }
          return;
        }
        if (lid === 'tw-bus-stops') {
          const entry = featureLookupRef.current.busStops.get(fid);
          if (entry) {
            callbacksRef.current.onSelectBusStop?.(entry.idx);
            openTwoStagePopup([entry.lng, entry.lat], entry.popupHtml, null);
          }
          return;
        }
        if (lid === 'tw-pois') {
          const entry = featureLookupRef.current.pois.get(fid);
          if (entry) {
            callbacksRef.current.onSelectPoi?.(entry.poiObj, false);
            openTwoStagePopup([entry.lng, entry.lat], entry.popupHtml, () =>
              callbacksRef.current.onExpandPoi?.(entry.poiObj)
            );
          }
          return;
        }
        if (lid === 'tw-faults-line' || lid === 'tw-faults-line-dashed') {
          const entry = featureLookupRef.current.faults.get(fid);
          if (entry) {
            callbacksRef.current.onSelectFault?.(entry.props, false);
            openTwoStagePopup(clickCoord, entry.popupHtml, () =>
              callbacksRef.current.onExpandFault?.(entry.props)
            );
          }
          return;
        }
        if (lid === 'tw-future-const-line' || lid === 'tw-future-plan-line') {
          const entry = featureLookupRef.current.futureInfra.get(fid);
          if (entry) {
            callbacksRef.current.onSelectFutureInfra?.(entry.proj, false);
            openTwoStagePopup(clickCoord, entry.popupHtml, () =>
              callbacksRef.current.onExpandFutureInfra?.(entry.proj)
            );
          }
          return;
        }
        if (lid === 'tw-highways-line') {
          const entry = featureLookupRef.current.highways.get(fid);
          if (entry) {
            callbacksRef.current.onSelectPoi?.(entry.poiObj, false);
            openTwoStagePopup(clickCoord, entry.popupHtml, () =>
              callbacksRef.current.onExpandPoi?.(entry.poiObj)
            );
          }
          return;
        }
        if (lid === 'tw-trails-line') {
          const entry = featureLookupRef.current.trails.get(fid);
          if (entry) {
            callbacksRef.current.onSelectPoi?.(entry.poiObj, false);
            openTwoStagePopup(clickCoord, entry.popupHtml, () =>
              callbacksRef.current.onExpandPoi?.(entry.poiObj)
            );
          }
          return;
        }
        if (lid === 'tw-ferries-line') {
          const entry = featureLookupRef.current.ferries.get(fid);
          if (entry) {
            callbacksRef.current.onSelectPoi?.(entry.poiObj, false);
            openTwoStagePopup(clickCoord, entry.popupHtml, () =>
              callbacksRef.current.onExpandPoi?.(entry.poiObj)
            );
          }
          return;
        }
        if (lid === 'tw-geology-fill') {
          const entry = featureLookupRef.current.geology.get(fid);
          if (entry) {
            callbacksRef.current.onSelectGeology?.(entry.props, false);
            openTwoStagePopup(clickCoord, entry.popupHtml, () =>
              callbacksRef.current.onExpandGeology?.(entry.props)
            );
          }
          return;
        }
        if (lid === 'tw-counties-extrusion' || lid === 'tw-counties-fill') {
          const cid = top.properties?.id;
          if (cid) {
            callbacksRef.current.onSelectCounty?.(cid, { fromMap: true });
          }
        }
      });

      if (typeof ResizeObserver !== 'undefined') {
        resizeObs = new ResizeObserver(() => {
          try {
            map?.resize();
          } catch {
            // ignore
          }
        });
        resizeObs.observe(mapElRef.current);
      }

      mapRef.current = map;
    };

    boot();

    return () => {
      disposed = true;
      if (orbitRafRef.current) cancelAnimationFrame(orbitRafRef.current);
      if (vpTimer) clearTimeout(vpTimer);
      if (resizeObs) resizeObs.disconnect();
      if (popupRef.current) {
        popupRef.current.remove();
        popupRef.current = null;
      }
      domMarkersRef.current.forEach((m) => m.remove());
      domMarkersRef.current = [];
      if (userMarkerRef.current) {
        userMarkerRef.current.remove();
        userMarkerRef.current = null;
      }
      if (map) {
        map.remove();
      }
      mapRef.current = null;
    };
  }, [installOverlayLayers, isZh, openTwoStagePopup]);

  // Switch 3D Basemap Style seamlessly when opts.style3d changes
  const appliedStyleIdRef = useRef(opts.style3d);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || appliedStyleIdRef.current === opts.style3d) return;
    appliedStyleIdRef.current = opts.style3d;
    let cancelled = false;
    setStyleLoading(true);
    resolveMap3DStyle(opts.style3d, optsRef.current).then((nextStyle) => {
      if (cancelled || !mapRef.current) return;
      try {
        mapRef.current.setStyle(nextStyle);
      } catch {
        setStyleLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [opts.style3d]);

  // Live toggle 3D Terrain, Exaggeration, Buildings, Hillshade, Sky & Projection without resetting camera
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleVersion) return;

    try {
      if (opts.terrainEnabled && map.getSource('tw-terrain-dem')) {
        map.setTerrain({
          source: 'tw-terrain-dem',
          exaggeration: opts.terrainExaggeration || 1.6,
        });
      } else {
        map.setTerrain(null);
      }
    } catch {
      // ignore terrain toggle error
    }

    try {
      if (map.getLayer('tw-3d-buildings')) {
        map.setLayoutProperty(
          'tw-3d-buildings',
          'visibility',
          opts.buildingsEnabled ? 'visible' : 'none'
        );
      }
      if (map.getLayer('tw-hillshade')) {
        map.setLayoutProperty(
          'tw-hillshade',
          'visibility',
          opts.hillshadeEnabled ? 'visible' : 'none'
        );
      }
    } catch {
      // ignore layer visibility error
    }

    if (typeof map.setSky === 'function') {
      try {
        map.setSky(opts.skyEnabled ? buildSkyConfig(isDarkStyle) : undefined);
      } catch {
        // ignore sky error
      }
    }

    if (typeof map.setProjection === 'function') {
      try {
        map.setProjection({ type: opts.projection === 'globe' ? 'globe' : 'mercator' });
      } catch {
        // ignore projection error
      }
    }
  }, [
    styleVersion,
    opts.terrainEnabled,
    opts.terrainExaggeration,
    opts.buildingsEnabled,
    opts.hillshadeEnabled,
    opts.skyEnabled,
    opts.projection,
    isDarkStyle,
  ]);

  // Smooth 360-degree Auto-Orbit Camera Tour
  useEffect(() => {
    if (!isOrbiting) {
      if (orbitRafRef.current) {
        cancelAnimationFrame(orbitRafRef.current);
        orbitRafRef.current = null;
      }
      return undefined;
    }
    let lastTs = performance.now();
    const tick = (now) => {
      const map = mapRef.current;
      if (!map) return;
      const dt = Math.min(60, now - lastTs);
      lastTs = now;
      const curBearing = map.getBearing();
      map.jumpTo({ bearing: curBearing + (dt / 1000) * 8.5 });
      orbitRafRef.current = requestAnimationFrame(tick);
    };
    orbitRafRef.current = requestAnimationFrame(tick);

    const stopOrbit = () => setIsOrbiting(false);
    const map = mapRef.current;
    map?.on('dragstart', stopOrbit);
    map?.on('touchstart', stopOrbit);
    return () => {
      if (orbitRafRef.current) cancelAnimationFrame(orbitRafRef.current);
      orbitRafRef.current = null;
      map?.off('dragstart', stopOrbit);
      map?.off('touchstart', stopOrbit);
    };
  }, [isOrbiting]);

  // Focus map when parent triggers jump / reset
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget) return;
    setIsOrbiting(false);
    if (focusTarget.reset) {
      map.flyTo({
        center: [TERRITORY_CENTER[1], TERRITORY_CENTER[0]],
        zoom: 6.7,
        pitch: 52,
        bearing: -16,
        duration: 900,
      });
      return;
    }
    if (Number.isFinite(focusTarget.lat) && Number.isFinite(focusTarget.lng)) {
      const targetMlZoom = leafletToMapLibreZoom(focusTarget.zoom || 13);
      const curZoom = map.getZoom();
      map.flyTo({
        center: [focusTarget.lng, focusTarget.lat],
        zoom: focusTarget.exactZoom ? targetMlZoom : Math.max(curZoom, targetMlZoom),
        pitch: Math.max(map.getPitch(), 45),
        duration: 800,
      });
    }
  }, [focusTarget]);

  // Open-Source RainViewer Live Weather Radar Tiles (CORS-friendly WebGL radar)
  useEffect(() => {
    if (!overlays.radar) {
      setRainViewerUrl(null);
      return undefined;
    }
    let alive = true;
    fetch('https://api.rainviewer.com/public/weather-maps.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!alive || !d?.radar?.past?.length) return;
        const latest = d.radar.past[d.radar.past.length - 1];
        if (d.host && latest?.path) {
          setRainViewerUrl(`${d.host}${latest.path}/256/{z}/{x}/{y}/2/1_1.png`);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [overlays.radar]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleVersion) return;
    const sid = 'tw-radar-tiles';
    const lid = 'tw-radar-layer';
    if (map.getLayer(lid)) map.removeLayer(lid);
    if (map.getSource(sid)) map.removeSource(sid);
    if (!overlays.radar || !rainViewerUrl) return;
    try {
      map.addSource(sid, {
        type: 'raster',
        tiles: [rainViewerUrl],
        tileSize: 256,
        maxzoom: 12,
        attribution: 'Radar © RainViewer',
      });
      const beforeId = map.getLayer('tw-counties-line') ? 'tw-counties-line' : undefined;
      map.addLayer(
        {
          id: lid,
          type: 'raster',
          source: sid,
          paint: { 'raster-opacity': 0.56 },
        },
        beforeId
      );
    } catch {
      // ignore radar mount error
    }
  }, [styleVersion, overlays.radar, rainViewerUrl]);

  // Sync 22 Counties + 3D Extruded Metric Columns
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleVersion || !countiesGeo?.features?.length) return;

    const extKey = effectiveExtrusionMetric;
    const flatKey = activeMetric !== 'none' ? activeMetric : overlays.seismic_hazard ? 'seismicProb50' : null;
    const colorKey = extKey || flatKey;
    const span = Math.max(1e-6, metricStats.max - metricStats.min);

    const features = countiesGeo.features.map((f) => {
      const cid = f?.properties?.id;
      const cObj = countyById[cid];
      const inRegion = regionFilter === 'all' || cObj?.regionId === regionFilter;
      const isSelected = selectedCountyId === cid;
      const rawVal = colorKey ? Number(cObj?.[colorKey]) : null;

      let fillColor = '#0c6478';
      if (colorKey === 'seismicProb50') {
        fillColor = getSeismicHazardColor(COUNTY_SEISMIC_HAZARD[cid]?.int6WeakProb50);
      } else if (colorKey && Number.isFinite(rawVal)) {
        fillColor = getChoroplethColor(rawVal, metricStats.min, metricStats.max, colorKey);
      }

      let extrudeHeight = 0;
      if (extKey && Number.isFinite(rawVal) && inRegion) {
        const norm = Math.max(0, Math.min(1, (rawVal - metricStats.min) / span));
        extrudeHeight = Math.round(3500 + norm * 42000);
      }

      const flatOpacity =
        extrudeHeight > 0
          ? 0.01
          : flatKey
            ? inRegion
              ? 0.45
              : 0.12
            : isSelected
              ? 0.14
              : 0.01;

      return {
        type: 'Feature',
        geometry: f.geometry,
        properties: {
          id: cid,
          fillColor,
          extrudeHeight,
          flatOpacity,
          isSelected,
          lineOpacity: inRegion ? 0.72 : 0.25,
        },
      };
    });

    ensureGeoJsonSource(map, 'tw-counties-src', { type: 'FeatureCollection', features });
  }, [
    styleVersion,
    countiesGeo,
    countyById,
    regionFilter,
    selectedCountyId,
    activeMetric,
    overlays.seismic_hazard,
    effectiveExtrusionMetric,
    metricStats,
  ]);

  // Sync Protected Areas & 1:250K Geology
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleVersion) return;

    ensureGeoJsonSource(
      map,
      'tw-parks-src',
      overlays.national_parks && protectedAreasGeo?.features?.length ? protectedAreasGeo : EMPTY_FC
    );

    const geoLookup = new Map();
    if (overlays.geology && geologyGeo?.features?.length) {
      const features = [];
      geologyGeo.features.forEach((f, idx) => {
        const p = f?.properties || {};
        if (geologyGroupFilter !== 'all' && p.grp !== geologyGroupFilter) return;
        const gMeta = GEOLOGY_GROUP_BY_ID[p.grp] || GEOLOGY_GROUPS[0];
        const fid = `geo_${idx}`;
        geoLookup.set(fid, {
          props: p,
          popupHtml: `<div style="min-width:215px;">
            <div style="display:flex;align-items:center;gap:6px;margin-bottom:3px;">
              <span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${gMeta.color};border:1px solid ${gMeta.borderColor};"></span>
              <span style="font-size:10.5px;font-weight:800;color:${gMeta.borderColor};">${escapeHtml(p.abbrev || p.code)} · ${escapeHtml(gMeta.zh)}</span>
            </div>
            <div style="font-size:14px;font-weight:800;color:#0f172a;">${escapeHtml(p.name)}</div>
            <div style="font-size:11px;color:#475569;margin-top:2px;"><b>年代：</b>${escapeHtml(p.time)} · <b>岩性：</b>${escapeHtml(p.note)}</div>
          </div>`,
        });
        features.push({
          type: 'Feature',
          geometry: f.geometry,
          properties: {
            _fid: fid,
            fillColor: gMeta.color,
            borderColor: gMeta.borderColor,
            fillOpacity: geologyGroupFilter !== 'all' ? 0.54 : 0.4,
          },
        });
      });
      ensureGeoJsonSource(map, 'tw-geology-src', { type: 'FeatureCollection', features });
    } else {
      ensureGeoJsonSource(map, 'tw-geology-src', EMPTY_FC);
    }
    featureLookupRef.current.geology = geoLookup;
  }, [styleVersion, overlays.national_parks, protectedAreasGeo, overlays.geology, geologyGeo, geologyGroupFilter]);

  // Sync 36 Official Active Faults
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleVersion) return;

    const faultLookup = new Map();
    if (!overlays.active_faults || !faultsGeo?.features?.length) {
      ensureGeoJsonSource(map, 'tw-faults-src', EMPTY_FC);
      featureLookupRef.current.faults = faultLookup;
      return;
    }

    const features = [];
    faultsGeo.features.forEach((feat) => {
      const p = feat?.properties;
      if (!p) return;
      const prob = getFaultHorizonProb(p, seismicHorizon);
      const col = getFaultProbColor(prob);
      const isSel = selectedFaultId === p.id;
      const fid = String(p.id);
      const popupHtml = `<div style="min-width:225px;">
        <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-bottom:2px;">
          <span style="font-size:10.5px;font-weight:800;padding:1px 6px;border-radius:5px;background:#0f172a;color:#fff;">#${p.faultNo}</span>
          <span style="font-size:10.5px;font-weight:800;color:${col};">${escapeHtml(p.faultTypeZh)} · ${p.lengthKm} km</span>
        </div>
        <div style="font-size:14.5px;font-weight:800;color:#0f172a;">${escapeHtml(p.nameZh)}</div>
        <div style="font-size:11px;color:#475569;">${escapeHtml(p.countiesZh)}</div>
        <div style="font-size:11.5px;font-weight:800;color:${col};margin-top:4px;">${seismicHorizon}年發震機率：${escapeHtml(getFaultHorizonLabel(p, seismicHorizon))}</div>
      </div>`;
      faultLookup.set(fid, { props: p, popupHtml });

      const multiCoords = feat?.geometry?.coordinates || [];
      const segObserves = p.segmentObserve || [];
      multiCoords.forEach((seg, sIdx) => {
        if (!Array.isArray(seg) || seg.length < 2) return;
        const obs = segObserves[sIdx] || '確定';
        const inferred = obs === '推測' || obs === '掩覆';
        features.push({
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: seg },
          properties: { _fid: fid, color: col, inferred, isSelected: isSel },
        });
      });
    });

    ensureGeoJsonSource(map, 'tw-faults-src', { type: 'FeatureCollection', features });
    featureLookupRef.current.faults = faultLookup;
  }, [styleVersion, overlays.active_faults, faultsGeo, seismicHorizon, selectedFaultId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !faultFocusTick || !selectedFaultId || !faultsGeo?.features?.length) return;
    const feat = faultsGeo.features.find((f) => f?.properties?.id === selectedFaultId);
    const b = feat?.properties?.bounds;
    if (Array.isArray(b) && b.length === 2) {
      map.fitBounds(
        [
          [b[0][1], b[0][0]],
          [b[1][1], b[1][0]],
        ],
        { padding: 70, maxZoom: 11.5, pitch: 52 }
      );
    }
  }, [faultFocusTick, selectedFaultId, faultsGeo]);

  // Sync 4-Category Future Rail & Road (Light-Gray Dashed)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleVersion) return;

    const lookup = new Map();
    const cats = futureInfraData?.categories;
    const anyOn =
      overlays.rail_construction ||
      overlays.rail_planned ||
      overlays.road_construction ||
      overlays.road_planned;

    if (!cats || !anyOn) {
      ensureGeoJsonSource(map, 'tw-future-infra-src', EMPTY_FC);
      featureLookupRef.current.futureInfra = lookup;
      return;
    }

    const curZoom = map.getZoom();
    const bounds = curZoom >= 11 ? map.getBounds() : null;
    const features = [];

    FUTURE_INFRA_CATEGORIES.forEach((catMeta) => {
      if (!overlays[catMeta.id]) return;
      (cats[catMeta.id] || []).forEach((proj) => {
        if (!Array.isArray(proj.lines) || !proj.lines.length) return;
        if (proj.tier === 'local' && curZoom < 11) return;
        if (proj.tier === 'local' && bounds && proj.bbox) {
          if (
            proj.bbox[2] < bounds.getSouth() ||
            proj.bbox[0] > bounds.getNorth() ||
            proj.bbox[3] < bounds.getWest() ||
            proj.bbox[1] > bounds.getEast()
          ) {
            return;
          }
        }
        const fid = String(proj.id);
        const isSel = selectedFutureInfraId === proj.id;
        lookup.set(fid, {
          proj,
          popupHtml: `<div style="min-width:225px;">
            <div style="font-size:10.5px;font-weight:800;color:#475569;">${escapeHtml(catMeta.zh)} · ${proj.lengthKm || ''} km</div>
            <div style="font-size:14px;font-weight:800;color:#0f172a;margin-top:2px;">${escapeHtml(proj.zh)}</div>
            <div style="font-size:11px;color:#475569;margin-top:3px;">${escapeHtml(proj.countiesZh || '')} · ${escapeHtml(proj.targetYear || '')}</div>
            <div style="font-size:10.5px;color:#334155;margin-top:2px;">${escapeHtml(proj.statusZh || proj.summaryZh || '')}</div>
          </div>`,
        });

        proj.lines.forEach((line) => {
          const coords = latLngsToLngLats(line);
          if (coords.length < 2) return;
          features.push({
            type: 'Feature',
            geometry: { type: 'LineString', coordinates: coords },
            properties: {
              _fid: fid,
              stage: catMeta.stage,
              color: isSel ? catMeta.selectedColor : catMeta.color,
              isSelected: isSel,
            },
          });
        });
      });
    });

    ensureGeoJsonSource(map, 'tw-future-infra-src', { type: 'FeatureCollection', features });
    featureLookupRef.current.futureInfra = lookup;
  }, [
    styleVersion,
    overlays.rail_construction,
    overlays.rail_planned,
    overlays.road_construction,
    overlays.road_planned,
    futureInfraData,
    selectedFutureInfraId,
    viewportTick,
  ]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !futureInfraFocusTick || !selectedFutureInfraId || !futureInfraData) return;
    const proj = findFutureInfraById(futureInfraData, selectedFutureInfraId);
    if (!proj) return;
    if (Array.isArray(proj.bbox) && proj.bbox.length === 4) {
      map.fitBounds(
        [
          [proj.bbox[1], proj.bbox[0]],
          [proj.bbox[3], proj.bbox[2]],
        ],
        { padding: 70, maxZoom: 13, pitch: 52 }
      );
    } else if (Array.isArray(proj.center) && proj.center.length === 2) {
      map.flyTo({ center: [proj.center[1], proj.center[0]], zoom: 11.5, pitch: 52, duration: 750 });
    }
  }, [futureInfraFocusTick, selectedFutureInfraId, futureInfraData]);

  // Sync 54 Highways
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleVersion) return;

    const lookup = new Map();
    if (!overlays.highways || !highwaySegments?.segments?.length) {
      ensureGeoJsonSource(map, 'tw-highways-src', EMPTY_FC);
      featureLookupRef.current.highways = lookup;
      return;
    }

    const features = [];
    highwaySegments.segments.forEach((seg) => {
      const meta = TW_HIGHWAYS.find((h) => h.id === seg.id) || seg;
      if (selectedHighwayRoute !== 'all') {
        if (selectedHighwayRoute === 'etc_tolled' && meta.etcClass !== 'etc_tolled') return;
        if (selectedHighwayRoute === 'etc_free' && meta.etcClass === 'etc_tolled') return;
        if (
          selectedHighwayRoute === 'n_other' &&
          !['國道2號', '國道4號', '國道6號', '國道8號', '國道10號'].includes(meta.routeNum)
        ) {
          return;
        }
        if (selectedHighwayRoute === 'exp' && meta.cat !== 'expressway' && meta.cat !== 'scenic') return;
        if (['tunnel', 'bridge', 'scenic'].includes(selectedHighwayRoute) && meta.cat !== selectedHighwayRoute) {
          return;
        }
        if (
          !['etc_tolled', 'etc_free', 'n_other', 'exp', 'tunnel', 'bridge', 'scenic'].includes(
            selectedHighwayRoute
          ) &&
          meta.routeNum !== selectedHighwayRoute
        ) {
          return;
        }
      }

      const ev = evaluateHighwayLive(meta, cityLive);
      const isHighlighted = highlightedLineCode === seg.id;
      const etcMeta = ETC_CORRIDOR_CLASSES[meta.etcClass] || ETC_CORRIDOR_CLASSES.etc_prov_free;
      const smallToll =
        meta.etcClass === 'etc_tolled' && meta.etcTollKm > 0
          ? computeEtcToll(meta.etcTollKm, 'small', 'standard', true).rawNt
          : 0;
      const fid = String(seg.id);
      lookup.set(fid, {
        poiObj: { layer: 'highways', ...meta, live: ev },
        popupHtml: `<div style="min-width:210px;">
          <div style="font-size:11px;font-weight:800;color:${ev.color};">${escapeHtml(ev.labelZh)} · ${ev.estSpeedKmh} km/h</div>
          <div style="font-size:13.5px;font-weight:800;margin:2px 0;">${escapeHtml(meta.zh)}</div>
          <div style="font-size:11px;color:#475569;">${escapeHtml(meta.connectsZh || '')}</div>
          <div style="font-size:10.5px;font-weight:700;color:${etcMeta.color};margin-top:4px;">${escapeHtml(etcMeta.zh)}${smallToll > 0 ? ` · NT$${smallToll}` : ''}</div>
        </div>`,
      });

      (seg.lines || []).forEach((line) => {
        const coords = latLngsToLngLats(line);
        if (coords.length < 2) return;
        features.push({
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: coords },
          properties: { _fid: fid, color: ev.color, isHighlighted },
        });
      });
    });

    ensureGeoJsonSource(map, 'tw-highways-src', { type: 'FeatureCollection', features });
    featureLookupRef.current.highways = lookup;
  }, [styleVersion, overlays.highways, highwaySegments, selectedHighwayRoute, cityLive, highlightedLineCode]);

  // Sync Trails & Ferries
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleVersion) return;

    const trailLookup = new Map();
    const trailFeatures = [];
    if ((overlays.trails || highlightedTrailId) && trailsData?.trails?.length) {
      trailsData.trails.forEach((tr) => {
        const coords = latLngsToLngLats(tr.line);
        if (coords.length < 2) return;
        const isHi = tr.id === highlightedTrailId;
        const col = tr.cat === 'running' ? '#ea580c' : tr.cat === 'cycling' ? '#0284c7' : '#15803d';
        const mid = tr.line[Math.floor(tr.line.length / 2)];
        const fid = String(tr.id);
        trailLookup.set(fid, {
          poiObj: { layer: 'trails', lat: mid[0], lng: mid[1], ...tr },
          popupHtml: `<div style="min-width:200px;">
            <div style="font-size:11px;font-weight:800;color:${col};">${tr.distKm} km · 爬升 ${tr.elevGainM}m</div>
            <div style="font-size:13.5px;font-weight:800;margin:2px 0;">${escapeHtml(tr.zh)}</div>
            <div style="font-size:11px;color:#475569;">${escapeHtml(tr.difficulty || '')} · ${escapeHtml(tr.surfaceZh || '')}</div>
          </div>`,
        });
        trailFeatures.push({
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: coords },
          properties: { _fid: fid, color: col, isHi },
        });
      });
    }
    ensureGeoJsonSource(map, 'tw-trails-src', { type: 'FeatureCollection', features: trailFeatures });
    featureLookupRef.current.trails = trailLookup;

    const ferryLookup = new Map();
    const ferryFeatures = [];
    if ((overlays.ports || highlightedFerryId) && ferryRoutesData?.routes?.length) {
      ferryRoutesData.routes.forEach((rt) => {
        const coords = latLngsToLngLats(rt.line);
        if (coords.length < 2) return;
        const isHi = rt.id === highlightedFerryId;
        const mid = rt.line[Math.floor(rt.line.length / 2)];
        const fid = String(rt.id);
        ferryLookup.set(fid, {
          poiObj: { layer: 'ferries', lat: mid[0], lng: mid[1], ...rt },
          popupHtml: `<div style="min-width:200px;">
            <div style="font-size:11px;font-weight:800;color:#0284c7;">離島／港灣渡輪航線</div>
            <div style="font-size:13.5px;font-weight:800;margin:2px 0;">${escapeHtml(rt.zh)}</div>
            <div style="font-size:11px;color:#475569;">${escapeHtml(rt.operatorZh)} · NT$${rt.fareNt} · ${rt.durationMin} 分</div>
          </div>`,
        });
        ferryFeatures.push({
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: coords },
          properties: { _fid: fid, isHi },
        });
      });
    }
    ensureGeoJsonSource(map, 'tw-ferries-src', { type: 'FeatureCollection', features: ferryFeatures });
    featureLookupRef.current.ferries = ferryLookup;
  }, [styleVersion, overlays.trails, overlays.ports, trailsData, ferryRoutesData, highlightedTrailId, highlightedFerryId]);

  // Sync 44 Rail / Scenic / Cable Tracks & 589 Stations
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleVersion) return;

    const wantSys = new Set();
    if (overlays.thsr) wantSys.add('thsr');
    if (overlays.tra) wantSys.add('tra');
    if (overlays.mrt) {
      wantSys.add('tpe_mrt');
      wantSys.add('ty_mrt');
      wantSys.add('txg_mrt');
      wantSys.add('khh_mrt');
    }
    if (overlays.lrt) wantSys.add('lrt');
    if (overlays.scenic_rail) wantSys.add('scenic_rail');
    if (overlays.cable_car) wantSys.add('cable_car');

    const isRailHighlight = Boolean(highlightedLineCode && RAIL_LINE_BY_CODE[highlightedLineCode]);
    const visibleSys = Array.from(wantSys).filter((s) => selectedRailSystems.includes(s));
    const stnLookup = new Map();

    if (!visibleSys.length && !isRailHighlight) {
      ensureGeoJsonSource(map, 'tw-rail-tracks-src', EMPTY_FC);
      ensureGeoJsonSource(map, 'tw-rail-stations-src', EMPTY_FC);
      featureLookupRef.current.stations = stnLookup;
      return;
    }

    const visibleLineCodes = new Set();
    const visibleEntries = [];
    ALL_RAIL_LINES.forEach((ln) => {
      const showLine = visibleSys.includes(ln.system) || (isRailHighlight && highlightedLineCode === ln.code);
      if (!showLine) return;
      visibleLineCodes.add(ln.code);
      const osmPolylines = railTracks?.lines?.[ln.code]?.lines;
      const trackPaths =
        Array.isArray(osmPolylines) && osmPolylines.length
          ? osmPolylines
          : [ln.stations.map((code) => RAIL_STATIONS[code]).filter(Boolean).map((s) => [s.lat, s.lng])];
      const isHi = isRailHighlight && highlightedLineCode === ln.code;
      const isDim = isRailHighlight && !isHi;
      visibleEntries.push({ code: ln.code, paths: trackPaths, ln, isHi, isDim });
    });

    const curLeafletZoom = mapLibreToLeafletZoom(map.getZoom());
    const offsetPathsByCode = computeParallelRailTracks(
      visibleEntries.map((e) => ({ code: e.code, paths: e.paths })),
      curLeafletZoom
    );

    const trackFeatures = [];
    visibleEntries.forEach(({ code, ln, isHi, isDim }) => {
      const paths = offsetPathsByCode[code] || [];
      paths.forEach((pts, segIdx) => {
        const coords = latLngsToLngLats(pts);
        if (coords.length < 2) return;
        const dashed =
          (ln.code === 'TY_AIR' && segIdx === 1) ||
          ln.system === 'thsr' ||
          ln.system === 'cable_car';
        trackFeatures.push({
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: coords },
          properties: {
            color: ln.color,
            dashed,
            width: isHi ? 5.2 : ln.system === 'thsr' ? 3.8 : 3.0,
            casingWidth: isHi ? 8.0 : ln.system === 'thsr' ? 6.0 : 4.8,
            opacity: isDim ? 0.16 : 0.96,
            casingOpacity: isDim ? 0.16 : 0.9,
          },
        });
      });
    });

    const stationPool = railTracks?.stations?.length ? railTracks.stations : RAIL_STATION_LIST;
    const stnFeatures = [];
    stationPool.forEach((stn) => {
      const stnLines = stn.lines || [];
      if (!stnLines.some((lc) => visibleLineCodes.has(lc)) && !visibleSys.includes(stn.system)) return;
      const onHiLine = !isRailHighlight || stnLines.includes(highlightedLineCode);
      const primaryLine =
        (isRailHighlight && onHiLine
          ? RAIL_LINE_BY_CODE[highlightedLineCode]
          : stn.system === 'ty_mrt' && stnLines.includes('TY_AIR')
            ? RAIL_LINE_BY_CODE.TY_AIR
            : RAIL_LINE_BY_CODE[stnLines[0]]) || ALL_RAIL_LINES.find((l) => l.system === stn.system);
      const isXfer = stnLines.length > 1 || stn.system === 'thsr';
      const isSel = selectedStnCode === stn.code;
      const coord = computeParallelStationShift(stn, offsetPathsByCode, visibleLineCodes);
      const fid = String(stn.code);
      stnLookup.set(fid, { stn });
      stnFeatures.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [coord[1], coord[0]] },
        properties: {
          _fid: fid,
          color: primaryLine?.color || '#0b5cab',
          radius: isSel ? 9 : stn.system === 'thsr' ? 7.5 : isXfer ? 6.5 : 5.0,
          opacity: !onHiLine && !isSel ? 0.28 : 0.98,
          isSel,
        },
      });
    });

    ensureGeoJsonSource(map, 'tw-rail-tracks-src', { type: 'FeatureCollection', features: trackFeatures });
    ensureGeoJsonSource(map, 'tw-rail-stations-src', { type: 'FeatureCollection', features: stnFeatures });
    featureLookupRef.current.stations = stnLookup;
  }, [
    styleVersion,
    overlays.thsr,
    overlays.tra,
    overlays.mrt,
    overlays.lrt,
    overlays.scenic_rail,
    overlays.cable_car,
    railTracks,
    selectedRailSystems,
    highlightedLineCode,
    selectedStnCode,
    viewportTick,
  ]);

  // Live Animated Trains & Ferries Timer (2.5s tick when live_vehicles is enabled)
  useEffect(() => {
    if (!overlays.live_vehicles) return undefined;
    const t = setInterval(() => setVehicleTick(Date.now()), 2500);
    return () => clearInterval(t);
  }, [overlays.live_vehicles]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleVersion) return;

    const vehLookup = new Map();
    if (!overlays.live_vehicles) {
      ensureGeoJsonSource(map, 'tw-vehicles-src', EMPTY_FC);
      featureLookupRef.current.vehicles = vehLookup;
      return;
    }

    const vehicles = estimateLiveTaiwanVehicles(
      new Date(vehicleTick),
      railTracks,
      ferryRoutesData,
      overlays,
      selectedRailSystems,
      railSchedule,
      traLiveBoard
    );
    const features = [];
    vehicles.forEach((v) => {
      if (!Number.isFinite(v.lat) || !Number.isFinite(v.lng)) return;
      const fid = String(v.id);
      const popupHtml = `<div style="min-width:215px;">
        <div style="font-size:11px;font-weight:800;color:${v.color || '#0c6478'};">${escapeHtml(v.lineNameZh || v.kind)} · ${escapeHtml(v.directionZh || '')}</div>
        <div style="font-size:14px;font-weight:900;color:#0f172a;margin-top:2px;">${escapeHtml(v.trainNo)} · ${escapeHtml(v.serviceClass || '')}</div>
        <div style="font-size:11.5px;color:#334155;margin-top:3px;">${escapeHtml(v.originZh || '')} ➔ ${escapeHtml(v.destZh || '')}</div>
        <div style="font-size:11px;color:#475569;margin-top:3px;">上一站：<b>${escapeHtml(v.prevStationZh || '—')}</b> · 下一站：<b>${escapeHtml(v.nextStationZh || '—')}</b></div>
      </div>`;
      vehLookup.set(fid, { v, popupHtml });
      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [v.lng, v.lat] },
        properties: { _fid: fid, color: v.color || '#0f172a' },
      });
    });

    ensureGeoJsonSource(map, 'tw-vehicles-src', { type: 'FeatureCollection', features });
    featureLookupRef.current.vehicles = vehLookup;
  }, [
    styleVersion,
    overlays,
    railTracks,
    ferryRoutesData,
    selectedRailSystems,
    railSchedule,
    traLiveBoard,
    vehicleTick,
  ]);

  // Sync Earthquakes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleVersion) return;

    const eqLookup = new Map();
    if (!overlays.earthquakes || !earthquakes?.length) {
      ensureGeoJsonSource(map, 'tw-earthquakes-src', EMPTY_FC);
      featureLookupRef.current.earthquakes = eqLookup;
      return;
    }

    const features = [];
    earthquakes.forEach((eq, idx) => {
      if (!Number.isFinite(eq.lat) || !Number.isFinite(eq.lng)) return;
      const color = getEarthquakeColor(eq.magnitude);
      const fid = `eq_${idx}`;
      eqLookup.set(fid, {
        eq,
        poiObj: {
          layer: 'earthquakes',
          zh: `M${eq.magnitude} ${eq.locationZh}`,
          en: `M${eq.magnitude} Earthquake`,
          ...eq,
        },
        popupHtml: `<div style="min-width:210px;">
          <div style="font-size:11px;font-weight:800;color:${color};">${escapeHtml(eq.source)} · ${escapeHtml(eq.eqNo)}</div>
          <div style="font-size:14px;font-weight:800;margin:2px 0;">規模 ${eq.magnitude} · 最大震度 ${escapeHtml(eq.maxIntensity)}</div>
          <div style="font-size:11.5px;color:#334155;">${escapeHtml(eq.locationZh)}</div>
          <div style="font-size:10.5px;color:#64748b;margin-top:3px;">${escapeHtml(eq.timeStr)} · 深度 ${eq.depthKm} km</div>
        </div>`,
      });
      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [eq.lng, eq.lat] },
        properties: {
          _fid: fid,
          color,
          haloRadius: Math.max(14, (eq.magnitude || 3) * 5.2),
          pointRadius: Math.max(7, (eq.magnitude || 3) * 1.9),
        },
      });
    });

    ensureGeoJsonSource(map, 'tw-earthquakes-src', { type: 'FeatureCollection', features });
    featureLookupRef.current.earthquakes = eqLookup;
  }, [styleVersion, overlays.earthquakes, earthquakes]);

  // Sync Curated POIs, Alerts, ETC, YouBike, Carparks & Viewport-Sampled Dense OSM POIs
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleVersion) return;

    const poiLookup = new Map();
    const features = [];
    let seq = 0;

    const bounds = map.getBounds();
    const north = bounds.getNorth() + 0.12;
    const south = bounds.getSouth() - 0.12;
    const east = bounds.getEast() + 0.12;
    const west = bounds.getWest() - 0.12;

    const pushPoi = (lat, lng, color, radius, poiObj, popupHtml) => {
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      const fid = `p_${seq++}`;
      poiLookup.set(fid, { lat, lng, poiObj, popupHtml });
      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [lng, lat] },
        properties: { _fid: fid, color, radius },
      });
    };

    const pushCurated = (layerKey, enabled, items, color, subFn) => {
      if (!enabled || !items?.length) return;
      items.forEach((it) => {
        const lat = it.lat ?? it.center?.[0];
        const lng = it.lng ?? it.center?.[1];
        const zh = it.zh || it.name_zh;
        const en = it.en || it.name_en || zh;
        const sub = subFn ? subFn(it) : '';
        pushPoi(
          lat,
          lng,
          color,
          7,
          { layer: it._layer || layerKey, zh, en, lat, lng, ...it },
          `<div style="min-width:190px;">
            <div style="font-size:13.5px;font-weight:800;">${escapeHtml(zh)}</div>
            <div style="font-size:11px;color:#64748b;">${escapeHtml(en)}</div>
            ${sub ? `<div style="font-size:11.5px;color:#334155;margin-top:4px;">${escapeHtml(sub)}</div>` : ''}
          </div>`
        );
      });
    };

    pushCurated('reservoirs', overlays.reservoirs, TW_RESERVOIRS, '#0284c7', (r) => `${r.river} · 蓄水 ${r.capacityWanM3?.toLocaleString?.() || ''} 萬m³`);
    pushCurated('power_plants', overlays.power_plants, TW_POWER_PLANTS, '#ca8a04', (p) => `${p.fuel} · ${p.capacityMw?.toLocaleString?.() || ''} MW`);
    pushCurated('hospitals', overlays.hospitals, TW_HOSPITALS, '#b91c1c', (h) => `${h.level} · ${h.phone}`);
    pushCurated('airports', overlays.airports, TW_AIRPORTS, '#0369a1', (a) => `${a.iata} · ${a.kind}`);
    pushCurated('ports', overlays.ports, TW_PORTS, '#0891b2', (p) => p.routes);
    pushCurated('national_parks', overlays.national_parks, TW_NATIONAL_PARKS, '#15803d', (p) => `${p.areaKm2} km² · ${p.highlights}`);
    pushCurated('peaks', overlays.peaks, TW_BAIYUE_PEAKS, '#0f766e', (p) => `海拔 ${p.elevM}m · ${p.diff}`);
    pushCurated('night_markets', overlays.night_markets, TW_NIGHT_MARKETS, '#db2777', (n) => `${n.open} · ${n.signature}`);
    pushCurated('attractions', overlays.attractions, TW_ATTRACTIONS, '#9333ea', (a) => a.cat);
    pushCurated('universities', overlays.universities, TW_UNIVERSITIES_PARKS, '#7c3aed', (u) => u.kind);
    pushCurated('energy_hubs', overlays.energy_hubs, TW_ENERGY_HUBS, '#ea580c', (e) => e.chargers);
    pushCurated('urban_hubs', overlays.urban_hubs, URBAN_HUBS.map((u) => ({ ...u, _layer: 'urban_hubs' })), '#c2410c', (u) => u.tag);

    if (overlays.events && eventsData?.events?.length) {
      eventsData.events.forEach((ev) => {
        pushPoi(
          ev.lat,
          ev.lng,
          '#db2777',
          7.5,
          { layer: 'events', ...ev },
          `<div style="min-width:205px;">
            <div style="font-size:11px;font-weight:800;color:#db2777;">${escapeHtml(ev.dateRange || '台灣重要活動')}</div>
            <div style="font-size:13.5px;font-weight:800;margin:2px 0;">${escapeHtml(ev.zh)}</div>
            <div style="font-size:11px;color:#475569;">${escapeHtml(ev.venueZh || '')}</div>
          </div>`
        );
      });
    }

    if (overlays.ncdr_alerts) {
      (cityLive?.ncdrAlerts || [])
        .filter((a) => a.hasLocation && Number.isFinite(a.lat) && Number.isFinite(a.lng))
        .forEach((a) => {
          const bg = a.dismissed ? '#64748b' : '#d97706';
          pushPoi(
            a.lat,
            a.lng,
            bg,
            8,
            { layer: 'ncdr_alerts', zh: `${a.category} · ${a.locationZh}`, en: a.title, ...a },
            `<div style="min-width:205px;"><div style="font-size:11px;font-weight:800;color:${bg};">NCDR · ${escapeHtml(a.category)}</div><div style="font-size:13px;font-weight:800;">${escapeHtml(a.locationZh)}</div><div style="font-size:11px;color:#334155;">${escapeHtml((a.summary || a.title || '').slice(0, 120))}</div></div>`
          );
        });
    }

    if (overlays.live_news) {
      (cityLive?.liveNews || [])
        .filter((n) => n.hasLocation && Number.isFinite(n.lat) && Number.isFinite(n.lng))
        .forEach((n) => {
          pushPoi(
            n.lat,
            n.lng,
            '#4f46e5',
            6.5,
            { layer: 'live_news', zh: n.title, en: n.title, ...n },
            `<div style="min-width:210px;"><div style="font-size:10.5px;font-weight:800;color:#4f46e5;">${escapeHtml(n.source)} · ${escapeHtml(n.locationZh)}</div><div style="font-size:13px;font-weight:800;margin-top:2px;">${escapeHtml(n.title)}</div></div>`
          );
        });
    }

    if (overlays.traffic_incidents) {
      [...(cityLive?.trafficIncidents || []), ...(cityLive?.roadworks || [])].forEach((inc) => {
        pushPoi(
          inc.lat,
          inc.lng,
          inc.id?.startsWith('rw-') ? '#d97706' : '#dc2626',
          7.5,
          { layer: 'traffic_incidents', ...inc },
          `<div style="min-width:200px;"><div style="font-size:11px;font-weight:800;color:#dc2626;">道路通報</div><div style="font-size:13px;font-weight:800;">${escapeHtml(inc.zh)}</div></div>`
        );
      });
    }

    if (overlays.water_power_alerts) {
      (cityLive?.waterSuspensions || []).forEach((w) =>
        pushPoi(w.lat, w.lng, '#0284c7', 7.5, { layer: 'water_power_alerts', ...w }, `<b>停水通知</b><div>${escapeHtml(w.zh)}</div>`)
      );
      (cityLive?.powerOutages || []).forEach((p) =>
        pushPoi(p.lat, p.lng, '#ca8a04', 7.5, { layer: 'water_power_alerts', ...p }, `<b>電力異常</b><div>${escapeHtml(p.zh)}</div>`)
      );
    }

    if (overlays.etc_gantries && etcGantriesData?.gantries?.length) {
      etcGantriesData.gantries.forEach((g) => {
        if (etcGroupFilter !== 'all' && g.etcGroup !== etcGroupFilter) return;
        const grpMeta = ETC_GANTRY_GROUPS[g.etcGroup] || ETC_GANTRY_GROUPS.n1;
        pushPoi(
          g.lat,
          g.lng,
          grpMeta.color || '#0c6478',
          5.5,
          { layer: 'etc_gantries', ...g },
          `<div style="min-width:195px;"><div style="font-size:10.5px;font-weight:800;color:${grpMeta.color};">ETC 門架 · ${escapeHtml(grpMeta.shortZh)}</div><div style="font-size:13px;font-weight:800;">${escapeHtml(g.zh)}</div><div style="font-size:11px;color:#334155;">小型 NT$${g.smallFeeNt} · 大型 NT$${g.largeFeeNt}</div></div>`
        );
      });
    }

    if (overlays.youbike && liveData?.youbikeStations?.length) {
      liveData.youbikeStations.slice(0, 600).forEach((yb) => {
        if (yb.lat < south || yb.lat > north || yb.lng < west || yb.lng > east) return;
        const color = yb.bikes === 0 ? '#dc2626' : yb.bikes <= 3 ? '#ea580c' : '#16a34a';
        pushPoi(
          yb.lat,
          yb.lng,
          color,
          5.5,
          { layer: 'youbike', ...yb },
          `<div style="min-width:195px;"><div style="font-size:11px;font-weight:800;color:${color};">YouBike 2.0</div><div style="font-size:13px;font-weight:800;">${escapeHtml(yb.zh)}</div><div style="font-size:11.5px;">可借 <b>${yb.bikes}</b> · 空位 <b>${yb.docks}</b></div></div>`
        );
      });
    }

    if (overlays.carparks && liveData?.carparks?.length) {
      liveData.carparks.forEach((cp) => {
        if (cp.lat < south || cp.lat > north || cp.lng < west || cp.lng > east) return;
        const color = cp.vacancy === 0 ? '#dc2626' : cp.vacancy <= 10 ? '#ea580c' : '#0284c7';
        pushPoi(
          cp.lat,
          cp.lng,
          color,
          6,
          { layer: 'carparks', ...cp },
          `<div style="min-width:195px;"><div style="font-size:11px;font-weight:800;color:${color};">即時停車場</div><div style="font-size:13px;font-weight:800;">${escapeHtml(cp.zh)}</div><div style="font-size:11.5px;">剩餘車位 <b>${cp.vacancy}</b> / ${cp.totalcar || '—'}</div></div>`
        );
      });
    }

    const pushSampledOsm = (layerKey, rawItems, color, zhLabel) => {
      if (!rawItems?.length) return;
      const inView = rawItems.filter(
        (it) =>
          Number.isFinite(it.lat) &&
          Number.isFinite(it.lng) &&
          it.lat >= south &&
          it.lat <= north &&
          it.lng >= west &&
          it.lng <= east
      );
      if (!inView.length) return;
      const step = Math.max(1, Math.ceil(inView.length / 360));
      for (let i = 0; i < inView.length; i += step) {
        const it = inView[i];
        const countyZh = it.countyId && COUNTY_BY_ID[it.countyId] ? COUNTY_BY_ID[it.countyId].name_zh : '';
        pushPoi(
          it.lat,
          it.lng,
          color,
          5.5,
          { layer: layerKey, ...it },
          buildPoiPopupSummaryHtml(it, layerKey, color, zhLabel, countyZh, escapeHtml)
        );
      }
    };

    OSM_POI_SPECS.forEach((sp) => {
      if (!overlays[sp.key]) return;
      pushSampledOsm(sp.key, poiPacks?.[sp.pack]?.[sp.field], sp.color, sp.zhLabel);
    });
    if (overlays.schools && poiPacks?.schools?.schools?.length) {
      const list =
        schoolLevelFilter === 'all'
          ? poiPacks.schools.schools
          : poiPacks.schools.schools.filter((s) => s.level === schoolLevelFilter);
      pushSampledOsm('schools', list, '#7c3aed', '台灣各級學校');
    }

    ensureGeoJsonSource(map, 'tw-pois-src', { type: 'FeatureCollection', features });
    featureLookupRef.current.pois = poiLookup;
  }, [
    styleVersion,
    overlays,
    poiPacks,
    eventsData,
    cityLive,
    liveData,
    etcGantriesData,
    etcGroupFilter,
    schoolLevelFilter,
    viewportTick,
  ]);

  // Sync Weather & AQI DOM Floating Badges (crisp readable tags over 3D terrain)
  useEffect(() => {
    const map = mapRef.current;
    domMarkersRef.current.forEach((m) => m.remove());
    domMarkersRef.current = [];
    if (!map || !styleVersion) return;

    if (overlays.weather && liveData?.weatherStations?.length) {
      liveData.weatherStations.forEach((w) => {
        if (!Number.isFinite(w.lat) || !Number.isFinite(w.lng)) return;
        const el = document.createElement('div');
        el.className = 'tw-weather-badge tw-map3d-badge';
        el.textContent = `${String(w.zh || '').slice(0, 2)} ${w.temp}°`;
        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          openTwoStagePopup(
            [w.lng, w.lat],
            `<div style="min-width:190px;"><div style="font-size:13.5px;font-weight:800;">${escapeHtml(w.zh)} 即時氣象</div><div style="font-size:12px;margin-top:4px;">氣溫 <b>${w.temp}°C</b> · ${escapeHtml(wmoCodeLabel(w.weatherCode, 'zh'))}</div><div style="font-size:11px;color:#475569;">濕度 ${w.humidity ?? '—'}% · 雨量 ${w.rain} mm</div></div>`,
            () => callbacksRef.current.onSelectCounty?.(w.countyId, { fromMap: true })
          );
        });
        domMarkersRef.current.push(
          new MapLibreMarker({ element: el }).setLngLat([w.lng, w.lat]).addTo(map)
        );
      });
    }

    if (overlays.aqi && liveData?.aqiStations?.length) {
      liveData.aqiStations.forEach((st) => {
        if (!Number.isFinite(st.lat) || !Number.isFinite(st.lng)) return;
        const style = getAqiBadgeStyle(st.aqi);
        const el = document.createElement('div');
        el.className = 'hk-aqhi-badge tw-map3d-badge';
        el.style.background = style.dot;
        el.style.color = '#ffffff';
        el.textContent = String(st.aqi ?? '—');
        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          openTwoStagePopup(
            [st.lng, st.lat],
            `<div style="min-width:185px;"><div style="font-size:13px;font-weight:800;">${escapeHtml(st.zh)} 空氣品質</div><div style="font-size:12px;margin-top:3px;">US AQI <b>${st.aqi}</b> (${escapeHtml(style.zh)}) · PM2.5 ${st.pm25 ?? '—'}</div></div>`,
            null
          );
        });
        domMarkersRef.current.push(
          new MapLibreMarker({ element: el }).setLngLat([st.lng, st.lat]).addTo(map)
        );
      });
    }
  }, [styleVersion, overlays.weather, overlays.aqi, liveData, openTwoStagePopup]);

  // Sync Active Train Route, Journey Overlay, Bus Route, Interchange Halo, Measure & User GPS
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleVersion) return;

    // Journey
    if (activeJourneyOverlay?.polyline?.length >= 2) {
      const coords = latLngsToLngLats(activeJourneyOverlay.polyline);
      ensureGeoJsonSource(map, 'tw-journey-src', {
        type: 'FeatureCollection',
        features: [{ type: 'Feature', geometry: { type: 'LineString', coordinates: coords }, properties: {} }],
      });
    } else {
      ensureGeoJsonSource(map, 'tw-journey-src', EMPTY_FC);
    }

    // Interchange Halo
    if (activeInterchangeHub && Number.isFinite(activeInterchangeHub.lat)) {
      ensureGeoJsonSource(map, 'tw-interchange-halo-src', {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [activeInterchangeHub.lng, activeInterchangeHub.lat] },
            properties: {},
          },
        ],
      });
    } else {
      ensureGeoJsonSource(map, 'tw-interchange-halo-src', EMPTY_FC);
    }

    // Train detail route
    if (activeTrainDetail?.stops?.length) {
      const lineClr = activeTrainDetail.color || '#0b5cab';
      const trackGeom = buildRealTrainTrackPolyline(activeTrainDetail, railTracks);
      const feats = [];
      if (trackGeom.passedCoords.length >= 2 && trackGeom.remainingCoords.length >= 2) {
        feats.push({
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: latLngsToLngLats(trackGeom.passedCoords) },
          properties: { color: lineClr, opacity: 0.45 },
        });
        feats.push({
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: latLngsToLngLats(trackGeom.remainingCoords) },
          properties: { color: lineClr, opacity: 0.98 },
        });
      } else {
        const full =
          trackGeom.fullCoords.length >= 2
            ? trackGeom.fullCoords
            : activeTrainDetail.stops
                .filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng))
                .map((s) => [s.lat, s.lng]);
        if (full.length >= 2) {
          feats.push({
            type: 'Feature',
            geometry: { type: 'LineString', coordinates: latLngsToLngLats(full) },
            properties: { color: lineClr, opacity: 0.96 },
          });
        }
      }
      ensureGeoJsonSource(map, 'tw-train-route-src', { type: 'FeatureCollection', features: feats });
    } else {
      ensureGeoJsonSource(map, 'tw-train-route-src', EMPTY_FC);
    }

    // Bus route + stops
    const busStopLookup = new Map();
    if (activeBusRoute) {
      const hasBack = Boolean(activeBusRoute.back?.s?.length || activeBusRoute.back?.sh?.length);
      const effDir = activeBusDir === 1 && hasBack ? 1 : 0;
      const activeObj = effDir === 1 ? activeBusRoute.back : activeBusRoute.go;
      const inactiveObj = effDir === 1 ? activeBusRoute.go : activeBusRoute.back;
      const strokeColor =
        activeBusRoute.cat === 'intercity'
          ? '#7c3aed'
          : effDir === 1
            ? '#ea580c'
            : activeBusRoute.col || '#0284c7';

      const lineFeats = [];
      (inactiveObj?.sh || []).forEach((enc) => {
        const coords = latLngsToLngLats(decodePolylinePoints(enc));
        if (coords.length >= 2) {
          lineFeats.push({
            type: 'Feature',
            geometry: { type: 'LineString', coordinates: coords },
            properties: { active: false, color: '#94a3b8' },
          });
        }
      });
      (activeObj?.sh || []).forEach((enc) => {
        const coords = latLngsToLngLats(decodePolylinePoints(enc));
        if (coords.length >= 2) {
          lineFeats.push({
            type: 'Feature',
            geometry: { type: 'LineString', coordinates: coords },
            properties: { active: true, color: strokeColor },
          });
        }
      });
      ensureGeoJsonSource(map, 'tw-bus-route-src', { type: 'FeatureCollection', features: lineFeats });

      const stops = activeObj?.s || [];
      const schedInfo = computeBusScheduleView(activeBusRoute, effDir);
      const stopFeats = [];
      stops.forEach((st, idx) => {
        const [name, lat, lng, stopId] = st;
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
        const liveEst = stopId != null && activeBusLiveData?.estByStopId?.[String(stopId)];
        const sec = liveEst ? liveEst.sec : schedInfo.estimatedStopSec[idx];
        const eta = formatEtaSec(sec, isZh);
        const fid = `bs_${idx}`;
        busStopLookup.set(fid, {
          idx,
          lat,
          lng,
          popupHtml: `<div style="min-width:195px;"><div style="font-size:11px;font-weight:800;color:${strokeColor};">${escapeHtml(activeBusRoute.ref)} · #${idx + 1}/${stops.length}</div><div style="font-size:13.5px;font-weight:800;">${escapeHtml(name)}</div><div style="font-size:11.5px;margin-top:3px;">${liveEst ? '即時到站：' : '預估到站：'}<b>${escapeHtml(eta.text)}</b></div></div>`,
        });
        stopFeats.push({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [lng, lat] },
          properties: {
            _fid: fid,
            color: idx === 0 ? '#16a34a' : idx === stops.length - 1 ? '#dc2626' : focusedBusStopIdx === idx ? '#f59e0b' : strokeColor,
            radius: idx === 0 || idx === stops.length - 1 || focusedBusStopIdx === idx ? 7.5 : 5,
          },
        });
      });
      ensureGeoJsonSource(map, 'tw-bus-stops-src', { type: 'FeatureCollection', features: stopFeats });
    } else {
      ensureGeoJsonSource(map, 'tw-bus-route-src', EMPTY_FC);
      ensureGeoJsonSource(map, 'tw-bus-stops-src', EMPTY_FC);
    }
    featureLookupRef.current.busStops = busStopLookup;

    // Measure distance
    const mFeats = [];
    if (measurePts.length >= 2) {
      mFeats.push({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: latLngsToLngLats(measurePts) },
        properties: {},
      });
    }
    measurePts.forEach((pt, idx) => {
      mFeats.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [pt[1], pt[0]] },
        properties: { color: idx === 0 ? '#16a34a' : '#dc2626' },
      });
    });
    ensureGeoJsonSource(map, 'tw-measure-src', { type: 'FeatureCollection', features: mFeats });

    // GPS beacon
    if (userMarkerRef.current) {
      userMarkerRef.current.remove();
      userMarkerRef.current = null;
    }
    if (userLocation && Number.isFinite(userLocation.lat)) {
      const el = document.createElement('div');
      el.className = 'tw-gps-beacon';
      userMarkerRef.current = new MapLibreMarker({ element: el })
        .setLngLat([userLocation.lng, userLocation.lat])
        .addTo(map);
    }
  }, [
    styleVersion,
    activeJourneyOverlay,
    activeInterchangeHub,
    activeTrainDetail,
    railTracks,
    activeBusRoute,
    activeBusDir,
    activeBusLiveData,
    focusedBusStopIdx,
    measurePts,
    userLocation,
    isZh,
  ]);

  // Fit bounds when busFitTick increments
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !busFitTick || !activeBusRoute) return;
    const obj = activeBusDir === 1 && activeBusRoute.back?.s?.length ? activeBusRoute.back : activeBusRoute.go;
    const pts = (obj?.s || []).filter((s) => Number.isFinite(s[1]) && Number.isFinite(s[2]));
    if (pts.length >= 2) {
      const lngs = pts.map((s) => s[2]);
      const lats = pts.map((s) => s[1]);
      map.fitBounds(
        [
          [Math.min(...lngs), Math.min(...lats)],
          [Math.max(...lngs), Math.max(...lats)],
        ],
        { padding: 70, maxZoom: 13.5, pitch: 50 }
      );
    }
  }, [busFitTick, activeBusRoute, activeBusDir]);

  const handleFlyToPreset = useCallback(
    (preset) => {
      setIsOrbiting(false);
      setActivePresetId(preset.id);
      if (preset.enableBuildings && !opts.buildingsEnabled) {
        update3dOpt({ buildingsEnabled: true });
      }
      if (preset.enableTerrain && !opts.terrainEnabled) {
        update3dOpt({ terrainEnabled: true });
      }
      mapRef.current?.flyTo({
        center: preset.center,
        zoom: preset.zoom,
        pitch: preset.pitch,
        bearing: preset.bearing,
        duration: 1250,
        essential: true,
      });
    },
    [opts.buildingsEnabled, opts.terrainEnabled, update3dOpt]
  );

  const handlePitchSlider = (val) => {
    const p = Number(val);
    setCameraState((prev) => ({ ...prev, pitch: p }));
    mapRef.current?.easeTo({ pitch: p, duration: 120 });
  };

  const handleResetNorth = () => {
    setIsOrbiting(false);
    mapRef.current?.easeTo({ bearing: 0, pitch: 50, duration: 480 });
  };

  const measureKm = useMemo(() => {
    let sum = 0;
    for (let i = 1; i < measurePts.length; i++) {
      sum += haversineKm(measurePts[i - 1], measurePts[i]);
    }
    return sum;
  }, [measurePts]);

  const anyRailVisible =
    overlays.thsr ||
    overlays.tra ||
    overlays.mrt ||
    overlays.lrt ||
    overlays.scenic_rail ||
    overlays.cable_car ||
    Boolean(highlightedLineCode);

  const anyFutureInfraVisible =
    overlays.rail_construction ||
    overlays.rail_planned ||
    overlays.road_construction ||
    overlays.road_planned;

  const hoveredCountyObj = hoveredCounty?.id ? countyById[hoveredCounty.id] : null;
  const sheetStageClass =
    hasActiveSheet === 'expanded'
      ? 'has-mobile-sheet'
      : hasActiveSheet === 'peek'
        ? 'has-mobile-sheet-peek'
        : '';

  if (webglError) {
    return (
      <div className={`map-stage ${sheetStageClass} map3d-fallback-stage`}>
        <div className="map3d-fallback-card hud-card">
          <Box size={28} color="var(--accent-primary)" />
          <h3>{isZh ? '3D 立體地圖暫時無法啟動' : '3D WebGL Map Unavailable'}</h3>
          <p>{webglError}</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onChangeMapMode?.('2d')}
          >
            <MapIcon size={14} />
            <span>{isZh ? '切回 2D 平面地圖' : 'Switch to 2D Map'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`map-stage map-stage-3d ${controlsOpen ? 'has-3d-panel' : ''} ${sheetStageClass}`}>
      <div ref={mapElRef} className="maplibre-container" />

      {styleLoading && (
        <div className="map3d-loading-pill hud-card" role="status">
          <span className="map3d-spinner" />
          <span>{isZh ? '正在載入 3D 地形與圖層…' : 'Loading 3D terrain & tiles…'}</span>
        </div>
      )}

      {/* Top Floating Map Action Bar (with 2D / 3D Segmented Switcher) */}
      <div className="map-toolbar-top">
        {desktopSidebarCollapsed && onExpandDesktopSidebar && (
          <button
            type="button"
            className="btn btn-sm hud-card desktop-only-tool"
            onClick={onExpandDesktopSidebar}
            title={isZh ? '展開左側圖層面板' : 'Show Explorer Panel'}
            style={{ color: 'var(--accent-primary)', fontWeight: 700 }}
          >
            <PanelLeftOpen size={14} />
            <span>{isZh ? '圖層選單' : 'Layers'}</span>
          </button>
        )}

        {/* Prominent 2D / 3D Switch Pill */}
        <div className="map-mode-switch hud-card" role="group" aria-label={isZh ? '切換 2D 與 3D 地圖' : 'Map Dimension Switch'}>
          <button
            id="btn-mode-2d"
            type="button"
            className="map-mode-btn"
            onClick={() => onChangeMapMode?.('2d')}
            title={isZh ? '切換為 2D 平面地圖 (Leaflet)' : 'Switch to 2D Map'}
          >
            <MapIcon size={13} />
            <span>2D</span>
          </button>
          <button
            id="btn-mode-3d"
            type="button"
            className="map-mode-btn active"
            aria-pressed="true"
            title={isZh ? '目前為 3D 立體地圖 (MapLibre WebGL)' : '3D Map Active'}
          >
            <Box size={13} />
            <span>{isZh ? '3D 立體' : '3D'}</span>
          </button>
        </div>

        {onOpenMobileSearch && (
          <button
            type="button"
            className="btn btn-sm hud-card mobile-only-tool"
            onClick={onOpenMobileSearch}
            title={isZh ? '搜尋地標、車站與圖層' : 'Search Taiwan & Layers'}
          >
            <Search size={14} color="var(--accent-primary)" />
            <span>{isZh ? '搜尋' : 'Search'}</span>
          </button>
        )}

        <button
          type="button"
          className="btn btn-sm hud-card"
          onClick={onLocateMe}
          title={isZh ? '定位目前座標並探索附近' : 'Locate Me & Nearby'}
        >
          <Crosshair size={14} color="var(--accent-primary)" />
          <span>{isZh ? '定位' : 'Locate'}</span>
        </button>

        <button
          type="button"
          className="btn btn-sm hud-card"
          onClick={onOpenJourneyPlanner}
          title={isZh ? '高鐵/台鐵/捷運/自駕乘換規劃' : 'Journey Planner'}
        >
          <Navigation size={14} color="#ea580c" />
          <span>{isZh ? '乘換' : 'Route'}</span>
        </button>

        <button
          type="button"
          className="btn btn-sm hud-card"
          onClick={() => {
            setActivePresetId('taiwan_overview');
            onResetView?.();
          }}
          title={isZh ? '縮放至台灣全島 3D 鳥瞰' : 'Reset Taiwan 3D View'}
        >
          <Maximize2 size={14} />
          <span>{isZh ? '全台' : 'Taiwan'}</span>
        </button>

        <button
          id="btn-toggle-3d-studio"
          type="button"
          className={`btn btn-sm hud-card ${controlsOpen ? 'btn-primary' : ''}`}
          onClick={() => setControlsOpen((v) => !v)}
          title={isZh ? '展開或收合 3D 視覺化風格與視角面板' : 'Toggle 3D Visualization Controls'}
        >
          <SlidersHorizontal size={14} />
          <span>{isZh ? '3D 設定' : '3D Studio'}</span>
        </button>

        <button
          type="button"
          className={`btn btn-sm hud-card desktop-only-tool ${overlays.highways ? 'btn-primary' : ''}`}
          onClick={() => onToggleOverlay?.('highways')}
          title={isZh ? '切換 54 段國道路況線' : 'Toggle 54 Highway Corridors'}
        >
          <Compass size={14} />
          <span>{isZh ? '國道路況' : 'Highways'}</span>
        </button>

        <button
          type="button"
          className={`btn btn-sm hud-card desktop-only-tool ${overlays.radar ? 'btn-primary' : ''}`}
          onClick={() => onToggleOverlay?.('radar')}
          title={isZh ? '疊加即時降雨雷達回波' : 'Toggle Live Radar'}
        >
          <Radar size={14} />
          <span>{isZh ? '降雨雷達' : 'Radar'}</span>
        </button>

        <button
          type="button"
          className={`btn btn-sm hud-card desktop-only-tool ${measureMode ? 'btn-primary' : ''}`}
          onClick={() => {
            setMeasureMode((v) => !v);
            if (measureMode) setMeasurePts([]);
          }}
          title={isZh ? '點擊地圖測量兩點距離' : 'Measure distance'}
        >
          <Ruler size={14} />
          <span>{measureMode ? `${measureKm.toFixed(1)} km` : isZh ? '測距' : 'Measure'}</span>
        </button>
      </div>

      {/* Collapsible 3D Visualization Studio Control Panel */}
      {controlsOpen && (
        <aside className="map3d-control-panel hud-card" aria-label={isZh ? '3D 地圖視覺化設定' : '3D Map Visualization Controls'}>
          <div className="map3d-panel-head">
            <div className="map3d-panel-title">
              <Box size={15} color="var(--accent-primary)" />
              <span>{isZh ? '3D 立體地圖設定' : '3D Visualization Studio'}</span>
              <span className="map3d-badge-open">OPEN</span>
            </div>
            <button
              type="button"
              className="map3d-close-btn"
              onClick={() => setControlsOpen(false)}
              aria-label={isZh ? '收合 3D 面板' : 'Collapse 3D panel'}
            >
              <X size={14} />
            </button>
          </div>

          <div className="map3d-panel-body">
            {/* 1. 5 Open-Source 3D Basemap Styles */}
            <div className="map3d-sec">
              <div className="map3d-sec-label">
                <span>{isZh ? '3D 底圖風格（免金鑰開源）' : '3D Basemap Style (Open Source)'}</span>
              </div>
              <div className="map3d-style-grid">
                {MAP_3D_STYLES.map((st) => {
                  const active = opts.style3d === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      className={`map3d-style-btn ${active ? 'active' : ''}`}
                      onClick={() => update3dOpt({ style3d: st.id })}
                      title={isZh ? st.descZh : st.descEn}
                    >
                      <span className="map3d-style-swatch" style={{ background: st.swatch }} />
                      <span className="map3d-style-name">{isZh ? st.shortZh : st.shortEn}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. 3D Effects Toggles + Terrain Exaggeration */}
            <div className="map3d-sec">
              <div className="map3d-sec-label">
                <span>{isZh ? '3D 立體視覺元素' : '3D Visual Layers'}</span>
                <span className="map3d-telemetry num">
                  {cameraState.pitch}° · z{cameraState.zoom.toFixed(1)}
                </span>
              </div>
              <div className="map3d-toggle-grid">
                <button
                  type="button"
                  className={`map3d-chip-toggle ${opts.terrainEnabled ? 'active' : ''}`}
                  onClick={() => update3dOpt({ terrainEnabled: !opts.terrainEnabled })}
                >
                  <Mountain size={12} />
                  <span>{isZh ? '3D 地形起伏' : '3D Terrain'}</span>
                </button>
                <button
                  type="button"
                  className={`map3d-chip-toggle ${opts.buildingsEnabled ? 'active' : ''}`}
                  onClick={() => update3dOpt({ buildingsEnabled: !opts.buildingsEnabled })}
                >
                  <Building2 size={12} />
                  <span>{isZh ? '3D 城市建築' : '3D Buildings'}</span>
                </button>
                <button
                  type="button"
                  className={`map3d-chip-toggle ${opts.skyEnabled ? 'active' : ''}`}
                  onClick={() => update3dOpt({ skyEnabled: !opts.skyEnabled })}
                >
                  <Sun size={12} />
                  <span>{isZh ? '大氣天空' : 'Sky Fog'}</span>
                </button>
                <button
                  type="button"
                  className={`map3d-chip-toggle ${opts.projection === 'globe' ? 'active' : ''}`}
                  onClick={() =>
                    update3dOpt({ projection: opts.projection === 'globe' ? 'mercator' : 'globe' })
                  }
                >
                  <Globe size={12} />
                  <span>{opts.projection === 'globe' ? (isZh ? '地球儀' : 'Globe') : isZh ? '3D 地球儀' : 'Globe'}</span>
                </button>
              </div>

              {opts.terrainEnabled && (
                <div className="map3d-exag-row">
                  <span className="map3d-sub-label">{isZh ? '地形高度倍率' : 'Relief Scale'}</span>
                  <div className="map3d-exag-pills">
                    {MAP_3D_EXAGGERATION_PRESETS.map((ex) => (
                      <button
                        key={ex.value}
                        type="button"
                        className={`map3d-mini-pill ${Math.abs((opts.terrainExaggeration || 1.6) - ex.value) < 0.05 ? 'active' : ''}`}
                        onClick={() => update3dOpt({ terrainExaggeration: ex.value })}
                      >
                        {ex.value.toFixed(1)}×
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 3. 3D County Extrusion Data Metric Selector */}
            <div className="map3d-sec">
              <div className="map3d-sec-label">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Layers size={12} />
                  <span>{isZh ? '22 縣市 3D 數據立體柱體' : '3D County Data Extrusion'}</span>
                </span>
              </div>
              <select
                aria-label={isZh ? '選擇 3D 縣市立體數據指標' : 'Select 3D County Metric'}
                className="map3d-select"
                value={opts.countyExtrusionMode || 'auto'}
                onChange={(e) => update3dOpt({ countyExtrusionMode: e.target.value })}
              >
                {MAP_3D_EXTRUSION_MODES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {isZh ? m.zh : m.en}
                  </option>
                ))}
              </select>
            </div>

            {/* 4. 7 Iconic Taiwan 3D Viewpoint Presets */}
            <div className="map3d-sec">
              <div className="map3d-sec-label">
                <span>{isZh ? '台灣 3D 經典視角快飛' : 'Taiwan 3D Fly-To Presets'}</span>
              </div>
              <div className="map3d-preset-chips">
                {MAP_3D_CAMERA_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={`map3d-preset-btn ${activePresetId === preset.id ? 'active' : ''}`}
                    onClick={() => handleFlyToPreset(preset)}
                    title={isZh ? preset.zh : preset.en}
                  >
                    {isZh ? preset.shortZh : preset.shortEn}
                  </button>
                ))}
              </div>
            </div>

            {/* 5. Camera Pitch Slider + North Reset + Auto-Orbit */}
            <div className="map3d-sec map3d-sec-last">
              <div className="map3d-sec-label">
                <span>{isZh ? `相機傾角 (${cameraState.pitch}°)` : `Camera Pitch (${cameraState.pitch}°)`}</span>
                <div style={{ display: 'flex', gap: 5 }}>
                  <button
                    type="button"
                    className="map3d-mini-pill"
                    onClick={handleResetNorth}
                    title={isZh ? '方位歸北' : 'Reset North'}
                  >
                    <RotateCcw size={10} />
                    <span>{isZh ? '歸北' : 'N'}</span>
                  </button>
                  <button
                    type="button"
                    className={`map3d-mini-pill ${isOrbiting ? 'active' : ''}`}
                    onClick={() => setIsOrbiting((v) => !v)}
                    title={isZh ? '360° 環繞飛行展示' : '360° Auto-Orbit'}
                  >
                    {isOrbiting ? <Pause size={10} /> : <Play size={10} />}
                    <span>{isOrbiting ? (isZh ? '暫停' : 'Stop') : isZh ? '環繞' : 'Orbit'}</span>
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={75}
                step={1}
                value={cameraState.pitch}
                onChange={(e) => handlePitchSlider(e.target.value)}
                className="map3d-slider"
                aria-label={isZh ? '調整 3D 地圖傾斜角度' : 'Adjust 3D pitch angle'}
              />
              <div className="map3d-hint">
                {isZh
                  ? '右鍵拖曳或雙指上下滑可自由旋轉傾角 · MapLibre GL + AWS DEM + OpenFreeMap + NLSC'
                  : 'Right-drag or two-finger tilt to orbit · MapLibre GL + AWS DEM + OpenFreeMap'}
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* Contextual On-Map Selector Bars (Rail / Highway / ETC / Bus / Seismic / Future Infra) */}
      {(anyRailVisible || anyFutureInfraVisible || overlays.highways || overlays.etc_gantries || activeBusRoute || overlays.active_faults || overlays.seismic_hazard || overlays.geology) && (
        <div className="map-selector-stack">
          {anyRailVisible && (
            <>
              <div className="mtr-selector-bar">
                <button
                  type="button"
                  className="mtr-line-btn"
                  onClick={() => onToggleOverlay?.('live_vehicles')}
                  style={{
                    background: overlays.live_vehicles ? '#0f172a' : '#f1f5f9',
                    color: overlays.live_vehicles ? '#ffffff' : '#0f172a',
                    borderColor: '#94a3b8',
                  }}
                >
                  <span dangerouslySetInnerHTML={{ __html: renderSvgGlyph('congestion', 11) }} />
                  <span>{isZh ? '動態列車' : 'Live Trains'}</span>
                </button>
                {highlightedLineCode && RAIL_LINE_BY_CODE[highlightedLineCode] && (
                  <button
                    type="button"
                    className="mtr-line-btn"
                    onClick={() => onSelectLine?.(null)}
                    style={{ background: '#fef2f2', color: '#dc2626', borderColor: '#fecaca' }}
                  >
                    {isZh ? '顯示全線' : 'Show All'}
                  </button>
                )}
                {[
                  { id: 'THSR', type: 'line', zh: '高鐵', en: 'THSR', color: '#ea580c' },
                  { id: 'tra', type: 'group', zh: '台鐵', en: 'TRA', color: '#1e3a8a' },
                  { id: 'tpe_mrt', type: 'group', zh: '北捷', en: 'Taipei', color: '#0070bd' },
                  { id: 'ty_mrt', type: 'group', zh: '桃捷/機捷', en: 'TY MRT', color: '#8246af' },
                  { id: 'TXG_G', type: 'line', zh: '中捷', en: 'TXG', color: '#22c55e' },
                  { id: 'khh_mrt', type: 'group', zh: '高捷', en: 'KHH', color: '#e20a65' },
                  { id: 'lrt', type: 'group', zh: '輕軌', en: 'LRT', color: '#65a30d' },
                  { id: 'scenic_rail', type: 'group', zh: '觀光鐵道', en: 'Scenic', color: '#b91c1c' },
                  { id: 'cable_car', type: 'group', zh: '高空纜車', en: 'Cable Car', color: '#7c3aed' },
                ].map((tab) => {
                  const active =
                    tab.type === 'line'
                      ? highlightedLineCode === tab.id
                      : railSysTab === tab.id || QUICK_RAIL_PILLS.some((p) => p.sys === tab.id && p.code === highlightedLineCode);
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      className="mtr-line-btn"
                      onClick={() => {
                        if (tab.type === 'line') {
                          setRailSysTab(null);
                          onSelectLine?.(highlightedLineCode === tab.id ? null : tab.id);
                        } else {
                          setRailSysTab((cur) => (cur === tab.id ? null : tab.id));
                        }
                      }}
                      style={{
                        background: active ? tab.color : '#ffffff',
                        color: active ? '#ffffff' : '#0f172a',
                        borderColor: tab.color,
                      }}
                    >
                      <span
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: '50%',
                          background: active ? '#ffffff' : tab.color,
                        }}
                      />
                      <span>
                        {isZh ? tab.zh : tab.en}
                        {tab.type === 'group' ? (railSysTab === tab.id ? ' ▴' : ' ▾') : ''}
                      </span>
                    </button>
                  );
                })}
              </div>

              {railSysTab && (
                <div className="mtr-selector-bar">
                  {QUICK_RAIL_PILLS.filter((p) => p.sys === railSysTab).map((p) => {
                    const ln = RAIL_LINE_BY_CODE[p.code];
                    if (!ln) return null;
                    const active = highlightedLineCode === p.code;
                    return (
                      <button
                        key={p.code}
                        type="button"
                        className="mtr-line-btn"
                        onClick={() => onSelectLine?.(active ? null : ln.code)}
                        style={{
                          background: active ? ln.color : '#ffffff',
                          color: active ? '#ffffff' : '#0f172a',
                          borderColor: ln.color,
                        }}
                      >
                        <span
                          style={{
                            width: 7,
                            height: 7,
                            borderRadius: '50%',
                            background: active ? '#ffffff' : ln.color,
                          }}
                        />
                        <span>{isZh ? p.shortZh : p.shortEn}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {overlays.highways && (
            <div className="trunk-selector-bar">
              {HIGHWAY_FILTER_SHIELDS.map((sh) => {
                const active = selectedHighwayRoute === sh.id;
                return (
                  <button
                    key={sh.id}
                    type="button"
                    className={`trunk-shield-btn ${active ? 'all-active' : ''}`}
                    onClick={() => onSelectHighwayRoute?.(active && sh.id !== 'all' ? 'all' : sh.id)}
                  >
                    {isZh ? sh.zh : sh.en}
                  </button>
                );
              })}
              <button
                type="button"
                className={`trunk-shield-btn ${overlays.etc_gantries ? 'all-active' : ''}`}
                onClick={() => onToggleOverlay?.('etc_gantries')}
              >
                {isZh ? 'ETC門架' : 'ETC'}
              </button>
            </div>
          )}

          {overlays.etc_gantries && (
            <div className="trunk-selector-bar">
              {Object.values(ETC_GANTRY_GROUPS).map((grp) => {
                const active = etcGroupFilter === grp.id;
                return (
                  <button
                    key={grp.id}
                    type="button"
                    className="mtr-line-btn"
                    onClick={() => onSelectEtcGroup?.(active && grp.id !== 'all' ? 'all' : grp.id)}
                    style={{
                      background: active ? grp.color : '#ffffff',
                      color: active ? '#ffffff' : '#0f172a',
                      borderColor: grp.color,
                    }}
                  >
                    <span>{isZh ? grp.shortZh : grp.en}</span>
                  </button>
                );
              })}
            </div>
          )}

          {activeBusRoute && (
            <div className="trunk-selector-bar">
              <span className="bus-route-badge" style={{ background: activeBusRoute.col || '#0284c7', fontSize: 10.5, padding: '1px 7px' }}>
                {activeBusRoute.ref}
              </span>
              <span style={{ fontSize: 11, fontWeight: 800, color: '#0f172a', whiteSpace: 'nowrap' }}>
                {activeBusRoute.o} ⇄ {activeBusRoute.d}
              </span>
              <button type="button" className={`trunk-shield-btn ${activeBusDir === 0 ? 'all-active' : ''}`} onClick={() => onChangeBusDir?.(0)}>
                {isZh ? '去程' : 'Go'}
              </button>
              {(activeBusRoute.back?.s?.length || activeBusRoute.back?.sh?.length) && (
                <button type="button" className={`trunk-shield-btn ${activeBusDir === 1 ? 'all-active' : ''}`} onClick={() => onChangeBusDir?.(1)}>
                  {isZh ? '返程' : 'Ret'}
                </button>
              )}
              <button type="button" className="trunk-shield-btn" onClick={onOpenBusDrawer}>
                {isZh ? '時刻表' : 'Sched'}
              </button>
              <button type="button" className="trunk-shield-btn" onClick={onClearBusRoute} style={{ color: '#dc2626' }}>
                ✕
              </button>
            </div>
          )}

          {(overlays.active_faults || overlays.seismic_hazard || overlays.geology) && (
            <div className="trunk-selector-bar hud-card" style={{ gap: 6 }}>
              {(overlays.active_faults || overlays.seismic_hazard) && (
                <>
                  <span style={{ fontSize: 11, fontWeight: 700, color: '#7f1d1d', whiteSpace: 'nowrap' }}>
                    {isZh ? '機率年限' : 'Horizon'}
                  </span>
                  {[20, 30, 50].map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      className={`pill-btn ${(seismicHorizon || 50) === yr ? 'active' : ''}`}
                      onClick={() => onChangeSeismicHorizon?.(yr)}
                      style={{ padding: '3px 8px', fontSize: 11 }}
                    >
                      {isZh ? `${yr}年` : `${yr}yr`}
                    </button>
                  ))}
                </>
              )}
              {overlays.geology && geologyGroupFilter !== 'all' && (
                <button
                  type="button"
                  className="pill-btn active"
                  onClick={() => onChangeGeologyGroupFilter?.('all')}
                  style={{ padding: '3px 8px', fontSize: 11 }}
                >
                  {isZh ? '全部岩層 ✕' : 'All Strata ✕'}
                </button>
              )}
              <button
                type="button"
                className="pill-btn"
                onClick={() => onOpenSeismicDrawer?.('faults')}
                style={{ padding: '3px 9px', fontSize: 11, fontWeight: 600, color: '#991b1b' }}
              >
                {isZh ? '地質斷層儀表板 ›' : 'Geology & Faults ›'}
              </button>
            </div>
          )}

          {anyFutureInfraVisible && (
            <div className="trunk-selector-bar hud-card" style={{ gap: 5 }}>
              {FUTURE_INFRA_CATEGORIES.map((cat) => {
                const active = Boolean(overlays[cat.id]);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    className="mtr-line-btn"
                    onClick={() => onToggleOverlay?.(cat.id)}
                    style={{
                      background: active ? '#475569' : '#ffffff',
                      color: active ? '#ffffff' : '#334155',
                      borderColor: active ? '#475569' : '#cbd5e1',
                    }}
                  >
                    <span>{isZh ? cat.zh : cat.shortEn}</span>
                  </button>
                );
              })}
              <button
                type="button"
                className="pill-btn"
                onClick={() => onOpenFutureInfraDrawer?.('all')}
                style={{ padding: '3px 9px', fontSize: 11, fontWeight: 700 }}
              >
                {isZh ? '總覽清單 ›' : 'Projects ›'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Hover County Quick HUD (moves left of 3D panel when panel is open) */}
      {hoveredCountyObj && !controlsOpen && (
        <div className="hover-hud hud-card desktop-only-tool">
          <div className="hover-hud-title">
            {isZh ? hoveredCountyObj.name_zh : hoveredCountyObj.name_en}
          </div>
          <div className="hover-hud-sub">
            {isZh ? '點擊查看完整縣市即時監察報告' : 'Click for full county profile'}
          </div>
          <div className="hover-hud-metric">
            <span>{isZh ? '即時氣溫 / AQI' : 'Temp / AQI'}</span>
            <b className="num">
              {hoveredCountyObj.liveTemp != null ? `${hoveredCountyObj.liveTemp}°C` : '—'} ·{' '}
              {hoveredCountyObj.liveAqi ?? '—'}
            </b>
          </div>
          {activeMetricMeta && (
            <div className="hover-hud-metric" style={{ marginTop: 4 }}>
              <span>{isZh ? activeMetricMeta.zh : activeMetricMeta.en}</span>
              <b className="num">
                {formatMetricValue(activeMetricMeta, hoveredCountyObj[activeMetricMeta.id], lang)}
              </b>
            </div>
          )}
        </div>
      )}

      {/* Collapsible Bottom-Left Legend */}
      {(activeMetricMeta || overlays.seismic_hazard || overlays.active_faults || overlays.geology || anyFutureInfraVisible) && (
        <div className={`map-legend hud-card ${legendExpanded ? '' : 'is-collapsed'}`}>
          <button
            type="button"
            className="map-legend-toggle"
            onClick={() => setLegendExpanded((v) => !v)}
            aria-expanded={legendExpanded}
          >
            <span>{isZh ? (effectiveExtrusionMetric ? '3D 柱體圖例' : '圖例說明') : 'Legend'}</span>
            {legendExpanded ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
          </button>
          {legendExpanded && (
            <div style={{ marginTop: 6 }}>
              {activeMetricMeta && (
                <div>
                  <div className="legend-title">
                    {effectiveExtrusionMetric ? `3D ${isZh ? activeMetricMeta.zh : activeMetricMeta.en}` : isZh ? activeMetricMeta.zh : activeMetricMeta.en}
                  </div>
                  <div className="legend-ramp">
                    {[0, 0.25, 0.5, 0.75, 1].map((t) => (
                      <span
                        key={t}
                        style={{
                          background:
                            activeMetricMeta.id === 'seismicProb50'
                              ? getSeismicHazardColor(t * 55)
                              : getChoroplethColor(
                                  metricStats.min + t * (metricStats.max - metricStats.min),
                                  metricStats.min,
                                  metricStats.max,
                                  activeMetricMeta.id
                                ),
                        }}
                      />
                    ))}
                  </div>
                  <div className="legend-labels num">
                    <span>{formatMetricValue(activeMetricMeta, metricStats.min, lang)}</span>
                    <span>{formatMetricValue(activeMetricMeta, metricStats.max, lang)}</span>
                  </div>
                </div>
              )}
              {!activeMetricMeta && overlays.active_faults && (
                <div>
                  <div className="legend-title">
                    {isZh ? `活動斷層 (${seismicHorizon || 50}年發震機率)` : `Active Faults (${seismicHorizon || 50}y)`}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, fontSize: 10 }}>
                    {[
                      { c: '#7f1d1d', l: '≥30%' },
                      { c: '#c026d3', l: '15–29%' },
                      { c: '#e11d48', l: '5–14%' },
                      { c: '#ea580c', l: '1–4%' },
                      { c: '#d97706', l: '<1%' },
                    ].map((it) => (
                      <span key={it.l} style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        <span style={{ width: 9, height: 3, background: it.c, borderRadius: 2 }} />
                        {it.l}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
