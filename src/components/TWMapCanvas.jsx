import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Box,
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  Map as MapIcon,
  Maximize2,
  Navigation,
  PanelLeftOpen,
  Radar,
  Ruler,
  Search,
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
  RAIL_WALK_INTERCHANGES,
  estimateLiveRailDepartures,
} from '../data/twRailData';
import { computeBusScheduleView, formatEtaSec } from '../services/twBusApi';
import { wmoCodeLabel } from '../services/realtimeApi';
import { decodePolylinePoints } from '../utils/busPolyline';
import { buildLiveVehicleIconHtml, buildVectorPinHtml, renderSvgGlyph } from '../utils/mapPinIcons';
import { getRailTextColor, RAIL_LINE_SHORT } from '../utils/railPlatform';
import { formatDurationZh } from '../utils/railTrainDetail';
import {
  formatMetricValue,
  getAqiBadgeStyle,
  getChoroplethColor,
  getEarthquakeColor,
  haversineKm,
} from '../utils/metrics';
import {
  buildRealTrainTrackPolyline,
  estimateLiveTaiwanVehicles,
} from '../utils/twVehicleEstimator';
import {
  computeParallelRailTracks,
  computeParallelStationShift,
} from '../utils/parallelTrackOffset';
import {
  COUNTY_SEISMIC_HAZARD,
  GEOLOGY_GROUP_BY_ID,
  GEOLOGY_GROUPS,
  TEM_REGIONAL_PROBS_50YR,
  getFaultHorizonLabel,
  getFaultHorizonProb,
  getFaultProbColor,
  getSeismicHazardColor,
} from '../data/twSeismicHazardData';
import { buildPoiPopupSummaryHtml } from '../utils/poiFormatters';
import {
  FUTURE_INFRA_CATEGORIES,
  findFutureInfraById,
} from '../data/twFutureInfraData';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getPopupPanPadding() {
  if (typeof window === 'undefined') return L.point(12, 110);
  if (window.innerHeight <= 540) return L.point(12, 96);
  if (window.innerWidth <= 740) return L.point(12, 165);
  if (window.innerWidth <= 1080) return L.point(12, 130);
  return L.point(12, 110);
}

function computeStationDotPx(system, isXfer, zoom, isSel) {
  if (system === 'thsr') {
    return isSel ? 22 : zoom >= 13 ? 19 : zoom >= 11 ? 17 : 15;
  }
  if (isXfer) {
    return isSel ? 20 : zoom >= 13 ? 17 : zoom >= 11 ? 15 : 13;
  }
  if (system === 'tra') {
    return isSel ? 18 : zoom >= 13 ? 14.5 : zoom >= 11 ? 12.5 : 10.5;
  }
  if (system === 'scenic_rail' || system === 'cable_car') {
    return isSel ? 18 : zoom >= 13 ? 15 : zoom >= 9 ? 13 : 10.5;
  }
  return isSel ? 18 : zoom >= 13 ? 14.5 : zoom >= 11 ? 12.5 : 10;
}

function addTappableDot(latlng, { pane, radius = 6.5, color = '#ffffff', weight = 1.8, fillColor, fillOpacity = 0.92, hitRadius = 15 }, grp) {
  L.circleMarker(latlng, {
    pane,
    radius,
    color,
    weight,
    fillColor,
    fillOpacity,
    interactive: false,
  }).addTo(grp);
  return L.circleMarker(latlng, {
    pane,
    radius: hitRadius,
    stroke: false,
    fill: true,
    fillColor: '#000000',
    fillOpacity: 0.001,
  }).addTo(grp);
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
  { code: 'TSR_SUANTOU', shortZh: '蒜頭五分車', shortEn: 'Suantou', sys: 'scenic_rail' },
  { code: 'TSR_XINYING', shortZh: '新營八翁線', shortEn: 'Xinying', sys: 'scenic_rail' },
  { code: 'TSR_XIHU', shortZh: '溪湖五分車', shortEn: 'Xihu', sys: 'scenic_rail' },
  { code: 'TSR_WUSHULIN', shortZh: '烏樹林五分車', shortEn: 'Wushulin', sys: 'scenic_rail' },
  { code: 'TSR_QIAOTOU', shortZh: '橋頭五分車', shortEn: 'Qiaotou', sys: 'scenic_rail' },
  { code: 'TSR_HUWEI', shortZh: '虎尾五分車', shortEn: 'Huwei', sys: 'scenic_rail' },
  { code: 'OLD_MT_RAIL', shortZh: '舊山線自行車', shortEn: 'Old Mt.', sys: 'scenic_rail' },
  { code: 'SHENAO_RB', shortZh: '深澳自行車', shortEn: "Shen'ao", sys: 'scenic_rail' },
  { code: 'TIANSONGPI', shortZh: '天送埤火車', shortEn: 'Tiansongpi', sys: 'scenic_rail' },
  { code: 'CABLE_MAOKONG', shortZh: '貓空纜車', shortEn: 'Maokong', sys: 'cable_car' },
  { code: 'CABLE_SML', shortZh: '日月潭纜車', shortEn: 'SunMoonLake', sys: 'cable_car' },
  { code: 'CABLE_FORMOSAN', shortZh: '九族纜車', shortEn: 'Formosan', sys: 'cable_car' },
  { code: 'CABLE_WULAI', shortZh: '烏來雲仙纜車', shortEn: 'Yun Hsien', sys: 'cable_car' },
  { code: 'CABLE_OCEAN', shortZh: '遠雄晴空纜車', shortEn: 'Ocean Park', sys: 'cable_car' },
];

const OSM_POI_SPECS = [
  { key: 'petrol_stations', pack: 'transport', field: 'petrol_stations', glyph: 'fuel', color: '#f97316', zhLabel: '加油站' },
  { key: 'ev_chargers', pack: 'transport', field: 'ev_chargers', glyph: 'ev', color: '#10b981', zhLabel: 'EV充電/換電站' },
  { key: 'bus_terminals', pack: 'transport', field: 'bus_terminals', glyph: 'bus', color: '#2563eb', zhLabel: '客運/公車轉運站' },
  { key: 'traffic_cctv', pack: 'transport', field: 'traffic_cctv', glyph: 'cctv', color: '#334155', zhLabel: '交通即時影像', alwaysPin: true },
  { key: 'malls', pack: 'places', field: 'malls', glyph: 'mall', color: '#db2777', zhLabel: '百貨商場' },
  { key: 'hotels', pack: 'hotels', field: 'hotels', glyph: 'hotel', color: '#4f46e5', zhLabel: '飯店 / 酒店旅宿' },
  { key: 'gov_orgs', pack: 'places', field: 'gov_orgs', glyph: 'gov', color: '#475569', zhLabel: '政府機關/警消' },
  { key: 'commercial', pack: 'places', field: 'commercial', glyph: 'office', color: '#1d4ed8', zhLabel: '企業商辦/超市' },
  { key: 'restaurants', pack: 'restaurants', field: 'restaurants', glyph: 'restaurant', color: '#ea580c', zhLabel: '餐廳 / 在地美食' },
  { key: 'cafes', pack: 'cafes', field: 'cafes', glyph: 'cafe', color: '#92400e', zhLabel: '咖啡廳 / 茶飲烘焙' },
  { key: 'religious', pack: 'places', field: 'religious', glyph: 'temple', color: '#b45309', zhLabel: '宮廟教堂' },
  { key: 'welfare', pack: 'places', field: 'welfare', glyph: 'welfare', color: '#0d9488', zhLabel: '社福/社區中心' },
  { key: 'camping_bbq', pack: 'fitness', field: 'camping_bbq', glyph: 'camp', color: '#15803d', zhLabel: '露營野餐區' },
  { key: 'sports_facilities', pack: 'fitness', field: 'sports_facilities', glyph: 'sport', color: '#0284c7', zhLabel: '運動場館' },
  { key: 'fitness_gyms', pack: 'fitness', field: 'fitness_gyms', glyph: 'gym', color: '#7c3aed', zhLabel: '健身中心' },
  { key: 'toilets', pack: 'fitness', field: 'toilets', glyph: 'toilet', color: '#0d9488', zhLabel: '公共廁所' },
  { key: 'supply_stations', pack: 'convenience', field: 'supply_stations', glyph: 'store', color: '#d97706', zhLabel: '24h 便利商店' },
  { key: 'drinking_water', pack: 'fitness', field: 'drinking_water', glyph: 'water_tap', color: '#0ea5e9', zhLabel: '飲水補給台' },
  { key: 'clinics', pack: 'medical', field: 'clinics', glyph: 'clinic', color: '#e11d48', zhLabel: '診所醫療站' },
  { key: 'pharmacies', pack: 'medical', field: 'pharmacies', glyph: 'pharmacy', color: '#059669', zhLabel: '健保藥局' },
  { key: 'aed', pack: 'medical', field: 'aed', glyph: 'aed', color: '#dc2626', zhLabel: 'AED 自動急救器' },
  { key: 'banks', pack: 'civic', field: 'banks', glyph: 'bank', color: '#1e40af', zhLabel: '銀行金融' },
  { key: 'libraries', pack: 'civic', field: 'libraries', glyph: 'library', color: '#6d28d9', zhLabel: '公共圖書館' },
  { key: 'markets', pack: 'civic', field: 'markets', glyph: 'market', color: '#d97706', zhLabel: '傳統市場' },
  { key: 'post_offices', pack: 'civic', field: 'post_offices', glyph: 'post', color: '#15803d', zhLabel: '中華郵政' },
  { key: 'recycling', pack: 'civic', field: 'recycling', glyph: 'recycle', color: '#059669', zhLabel: '資源回收站' },
  { key: 'weather_cams', pack: 'civic', field: 'weather_cams', glyph: 'webcam', color: '#0369a1', zhLabel: '氣象風景即時影像', alwaysPin: true },
];

export default function TWMapCanvas({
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
  basemap,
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
  selectedPoi,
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
}) {
  const isZh = lang === 'zh';
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const tileRef = useRef(null);
  const fallbackTileRef = useRef(null);
  const labelTileRef = useRef(null);
  const layerRefs = useRef({});
  const activeDetailCallbackRef = useRef(null);
  const lastViewportRef = useRef(initialViewport);

  const [hoveredCounty, setHoveredCounty] = useState(null);
  const [measureMode, setMeasureMode] = useState(false);
  const [measurePts, setMeasurePts] = useState([]);
  const [zoomLevel, setZoomLevel] = useState(() => initialViewport?.zoom ?? TERRITORY_ZOOM);
  const [viewportTick, setViewportTick] = useState(0);
  const [vehicleTick, setVehicleTick] = useState(() => Date.now());
  const [railSysTab, setRailSysTab] = useState(null);
  const [legendExpanded, setLegendExpanded] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth > 740 : true
  );

  const countyById = useMemo(
    () => Object.fromEntries((enrichedCounties || []).map((c) => [c.id, c])),
    [enrichedCounties]
  );

  // Metric min/max for choropleth ramp
  const metricStats = useMemo(() => {
    if (activeMetric === 'none') return { min: 0, max: 1 };
    const vals = (enrichedCounties || [])
      .map((c) => Number(c[activeMetric]))
      .filter((v) => Number.isFinite(v));
    if (!vals.length) return { min: 0, max: 1 };
    return { min: Math.min(...vals), max: Math.max(...vals) };
  }, [enrichedCounties, activeMetric]);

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
  const stationMarkersRef = useRef({});
  const offsetTracksRef = useRef({});
  const visibleLineCodesRef = useRef(new Set());
  const vehicleMarkersRef = useRef({});
  const popupOpenRef = useRef(false);
  const lastPopupCloseAtRef = useRef(0);
  const hasDataOverlaysRef = useRef(false);
  hasDataOverlaysRef.current = Boolean(
    (overlays && Object.values(overlays).some(Boolean)) ||
    activeBusRoute ||
    activeTrainDetail ||
    highlightedLineCode
  );
  const activeMetricRef = useRef(activeMetric);
  activeMetricRef.current = activeMetric;

  const faultLayersRef = useRef({});
  const selectedFaultBadgeRef = useRef(null);
  const faultsGeoRef = useRef(null);
  faultsGeoRef.current = faultsGeo;
  const futureInfraLayersRef = useRef({});
  const futureInfraDataRef = useRef(null);
  futureInfraDataRef.current = futureInfraData;

  // Immediate synchronous ref helpers with stable [] deps prevent effect rebuilds from closing opened popups
  const triggerSelectRail = useCallback((stn) => {
    activeDetailCallbackRef.current = () => callbacksRef.current.onExpandRailStation?.(stn);
    callbacksRef.current.onSelectRailStation?.(stn, false);
  }, []);

  const triggerSelectTrain = useCallback((veh) => {
    activeDetailCallbackRef.current = () => callbacksRef.current.onExpandTrain?.(veh);
    callbacksRef.current.onSelectTrain?.(veh, false);
  }, []);

  const triggerSelectPoi = useCallback((poiObj) => {
    activeDetailCallbackRef.current = () => callbacksRef.current.onExpandPoi?.(poiObj);
    callbacksRef.current.onSelectPoi?.(poiObj, false);
  }, []);

  const triggerSelectFault = useCallback((faultProps) => {
    activeDetailCallbackRef.current = () => callbacksRef.current.onExpandFault?.(faultProps);
    callbacksRef.current.onSelectFault?.(faultProps, false);
  }, []);

  const triggerSelectGeology = useCallback((geoProps) => {
    activeDetailCallbackRef.current = () => callbacksRef.current.onExpandGeology?.(geoProps);
    callbacksRef.current.onSelectGeology?.(geoProps, false);
  }, []);

  const triggerSelectFutureInfra = useCallback((proj) => {
    activeDetailCallbackRef.current = () => callbacksRef.current.onExpandFutureInfra?.(proj);
    callbacksRef.current.onSelectFutureInfra?.(proj, false);
  }, []);

  useEffect(() => {
    if (selectedStnCode) {
      activeDetailCallbackRef.current = () => callbacksRef.current.onExpandRailStation?.(selectedRailStation);
    } else if (selectedPoi) {
      activeDetailCallbackRef.current = () => callbacksRef.current.onExpandPoi?.(selectedPoi);
    } else if (selectedFaultId) {
      const match = (faultsGeoRef.current?.features || []).find((f) => f?.properties?.id === selectedFaultId)?.properties;
      activeDetailCallbackRef.current = () => callbacksRef.current.onExpandFault?.(match || { id: selectedFaultId });
    } else if (selectedFutureInfraId) {
      const match = findFutureInfraById(futureInfraDataRef.current, selectedFutureInfraId);
      activeDetailCallbackRef.current = () =>
        callbacksRef.current.onExpandFutureInfra?.(match || { id: selectedFutureInfraId });
    } else if (!popupOpenRef.current) {
      activeDetailCallbackRef.current = null;
    }
  }, [selectedStnCode, selectedRailStation, selectedPoi, selectedFaultId, selectedFutureInfraId]);

  // 1. Initialize Leaflet Map once (SVG renderer ensures root <svg> pointer-events:none prevents full-screen canvas blocking)
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;
    const initVp = lastViewportRef.current;
    const map = L.map(mapElRef.current, {
      center: initVp && Number.isFinite(initVp.lat) && Number.isFinite(initVp.lng)
        ? [initVp.lat, initVp.lng]
        : TERRITORY_CENTER,
      zoom: initVp && Number.isFinite(initVp.zoom) ? initVp.zoom : TERRITORY_ZOOM,
      minZoom: 6,
      maxZoom: 19,
      zoomControl: false,
      tapTolerance: 20,
    });

    // Clean z-ordered panes separating background halos, polylines, dots, live vehicles, badges, and alerts
    map.createPane('countyPane').style.zIndex = 310;
    map.createPane('hazardPane').style.zIndex = 320;
    map.createPane('geologyPane').style.zIndex = 325;
    map.createPane('protectedAreaPane').style.zIndex = 335;
    map.createPane('radarPane').style.zIndex = 360;
    map.createPane('alertHaloPane').style.zIndex = 370;
    map.createPane('highwayPane').style.zIndex = 410;
    map.createPane('faultPane').style.zIndex = 418;
    map.createPane('trailPane').style.zIndex = 425;
    map.createPane('ferryPane').style.zIndex = 430;
    map.createPane('futureInfraPane').style.zIndex = 435;
    map.createPane('railTrackPane').style.zIndex = 440;
    map.createPane('busRoutePane').style.zIndex = 450;
    map.createPane('journeyPane').style.zIndex = 455;
    map.createPane('railStationPane').style.zIndex = 480;
    map.createPane('busStopPane').style.zIndex = 490;
    map.createPane('poiDotPane').style.zIndex = 495;
    map.createPane('vehiclePane').style.zIndex = 515;
    map.createPane('busLivePane').style.zIndex = 520;
    map.createPane('poiBadgePane').style.zIndex = 535;
    map.createPane('alertPane').style.zIndex = 560;

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.control.scale({ position: 'bottomleft', imperial: false }).addTo(map);

    const keys = [
      'counties',
      'seismicHazard',
      'geology',
      'protectedAreas',
      'radar',
      'highways',
      'activeFaults',
      'etcGantries',
      'trails',
      'ferries',
      'futureInfra',
      'futureInfraLocal',
      'railTracks',
      'railStations',
      'interchangeHalo',
      'trainRoute',
      'busRoute',
      'liveVehicles',
      'earthquakes',
      'ncdrAlerts',
      'weather',
      'aqi',
      'liveNews',
      'trafficIncidents',
      'waterPowerAlerts',
      'youbike',
      'carparks',
      'reservoirs',
      'powerPlants',
      'hospitals',
      'airports',
      'ports',
      'parks',
      'peaks',
      'nightMarkets',
      'attractions',
      'universities',
      'energyHubs',
      'urbanHubs',
      'events',
      'osmPois',
      'journey',
      'measure',
      'userGps',
    ];
    keys.forEach((k) => {
      layerRefs.current[k] = L.layerGroup().addTo(map);
    });

    let vpTimer = null;
    const onViewportChange = () => {
      const z = map.getZoom();
      const c = map.getCenter();
      const vp = { lat: c.lat, lng: c.lng, zoom: z };
      lastViewportRef.current = vp;
      callbacksRef.current.onViewportReport?.(vp);
      setZoomLevel(z);
      if (vpTimer) clearTimeout(vpTimer);
      vpTimer = setTimeout(() => setViewportTick((t) => t + 1), 110);
    };
    map.on('zoomend moveend', onViewportChange);

    // Universal 2-stage Popup "詳情 ›" button injection + MutationObserver
    let popupObs = null;
    const ensurePopupDetailButton = (contentEl) => {
      if (!contentEl) return;
      if (contentEl.querySelector('.tw-popup-no-detail')) return;
      if (contentEl.querySelector('.tw-popup-detail-footer')) return;
      if (!activeDetailCallbackRef.current) return;

      const footer = document.createElement('div');
      footer.className = 'tw-popup-detail-footer';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tw-popup-detail-btn';
      btn.textContent = isZh ? '詳情 ›' : 'Details ›';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        map.closePopup();
        activeDetailCallbackRef.current?.();
      });
      footer.appendChild(btn);
      contentEl.appendChild(footer);
    };

    const onPopupOpen = (ev) => {
      popupOpenRef.current = true;
      if (popupObs) {
        popupObs.disconnect();
        popupObs = null;
      }
      const contentEl = ev.popup?.getElement?.()?.querySelector('.leaflet-popup-content');
      if (!contentEl) return;
      setTimeout(() => {
        ensurePopupDetailButton(contentEl);
        if (typeof MutationObserver !== 'undefined') {
          popupObs = new MutationObserver(() => ensurePopupDetailButton(contentEl));
          popupObs.observe(contentEl, { childList: true });
        }
      }, 0);
    };

    const onPopupClose = () => {
      popupOpenRef.current = false;
      lastPopupCloseAtRef.current = Date.now();
      if (popupObs) {
        popupObs.disconnect();
        popupObs = null;
      }
    };

    map.on('popupopen', onPopupOpen);
    map.on('popupclose', onPopupClose);

    let resizeTimer = null;
    const handleResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        try {
          map.invalidateSize({ animate: false });
        } catch {
          // ignore
        }
      }, 100);
    };
    window.addEventListener('resize', handleResize);
    const resizeObs =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    if (resizeObs) resizeObs.observe(mapElRef.current);

    mapRef.current = map;
    return () => {
      map.off('zoomend moveend', onViewportChange);
      map.off('popupopen', onPopupOpen);
      map.off('popupclose', onPopupClose);
      if (vpTimer) clearTimeout(vpTimer);
      if (popupObs) popupObs.disconnect();
      window.removeEventListener('resize', handleResize);
      if (resizeObs) resizeObs.disconnect();
      if (resizeTimer) clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
    };
  }, [isZh]);

  // 2. Basemap switcher (Fast CDN underlay + NLSC EMAP / Light / Topo / Satellite + per-tile retry)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const cleanupLayers = () => {
      if (tileRef.current) {
        map.removeLayer(tileRef.current);
        tileRef.current = null;
      }
      if (fallbackTileRef.current) {
        map.removeLayer(fallbackTileRef.current);
        fallbackTileRef.current = null;
      }
      if (labelTileRef.current) {
        map.removeLayer(labelTileRef.current);
        labelTileRef.current = null;
      }
    };
    cleanupLayers();

    const timers = new Set();
    let disposed = false;

    const attachTileResilience = (layer, { hasUnderlay = true } = {}) => {
      const clearWatchdog = (img) => {
        if (img?._stallTimer) {
          clearTimeout(img._stallTimer);
          timers.delete(img._stallTimer);
          img._stallTimer = null;
        }
      };

      layer.on('tileloadstart', (ev) => {
        const img = ev?.tile;
        if (!img) return;
        const baseSrc = img.dataset.baseSrc || String(img.src || '').split('?')[0];
        if (!baseSrc) return;
        img.dataset.baseSrc = baseSrc;
        clearWatchdog(img);
        const tid = setTimeout(() => {
          timers.delete(tid);
          if (disposed || !img.isConnected) return;
          if (img.complete && img.naturalWidth > 0) return;
          if (Number(img.dataset.stallRetry || 0) === 0) {
            img.dataset.stallRetry = '1';
            img.src = `${baseSrc}${baseSrc.includes('?') ? '&' : '?'}rt=1`;
          }
        }, 6500);
        img._stallTimer = tid;
        timers.add(tid);
      });

      layer.on('tileload', (ev) => {
        const img = ev?.tile;
        if (!img) return;
        clearWatchdog(img);
        img.style.opacity = '';
      });

      layer.on('tileunload', (ev) => {
        clearWatchdog(ev?.tile);
      });

      layer.on('tileerror', (ev) => {
        const img = ev?.tile;
        if (!img) return;
        clearWatchdog(img);
        const baseSrc = img.dataset.baseSrc || String(img.src || '').split('?')[0];
        if (!baseSrc) {
          if (hasUnderlay) img.style.opacity = '0';
          return;
        }
        img.dataset.baseSrc = baseSrc;
        const tries = Number(img.dataset.retry || 0);
        if (tries < 2) {
          img.dataset.retry = String(tries + 1);
          const delayMs = (tries === 0 ? 700 : 1800) + Math.round(Math.random() * 400);
          const tid = setTimeout(() => {
            timers.delete(tid);
            if (disposed || !img.isConnected) return;
            img.src = `${baseSrc}${baseSrc.includes('?') ? '&' : '?'}r=${tries + 1}`;
          }, delayMs);
          timers.add(tid);
        } else if (hasUnderlay) {
          img.style.opacity = '0';
        }
      });
    };

    const nlscAttr = '© <a href="https://maps.nlsc.gov.tw/" target="_blank">國土測繪中心 NLSC</a>';
    const osmAttr = '© <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>';

    // Always mount a fast free CDN underlay so zooming/panning never reveals bare gray gaps or API-key watermarks
    const underlayLayer =
      basemap === 'nlsc_sat'
        ? L.tileLayer(
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
            {
              attribution: '© Esri World Imagery',
              maxNativeZoom: 18,
              maxZoom: 19,
              keepBuffer: 4,
              updateWhenZooming: false,
              zIndex: 1,
            }
          )
        : basemap === 'osm'
          ? L.tileLayer(
              'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
              {
                attribution: '© Esri',
                maxNativeZoom: 18,
                maxZoom: 19,
                keepBuffer: 6,
                updateWhenZooming: false,
                zIndex: 1,
              }
            )
          : L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
              attribution: osmAttr,
              maxNativeZoom: 19,
              maxZoom: 19,
              keepBuffer: 6,
              updateWhenZooming: false,
              zIndex: 1,
            });
    underlayLayer.addTo(map);
    fallbackTileRef.current = underlayLayer;

    let url = 'https://wmts.nlsc.gov.tw/wmts/EMAP/default/GoogleMapsCompatible/{z}/{y}/{x}';
    let attr = nlscAttr;
    if (basemap === 'nlsc_light') {
      url = 'https://wmts.nlsc.gov.tw/wmts/EMAP2/default/GoogleMapsCompatible/{z}/{y}/{x}';
    } else if (basemap === 'nlsc_topo') {
      url = 'https://wmts.nlsc.gov.tw/wmts/EMAP5/default/GoogleMapsCompatible/{z}/{y}/{x}';
    } else if (basemap === 'nlsc_sat') {
      url = 'https://wmts.nlsc.gov.tw/wmts/PHOTO2/default/GoogleMapsCompatible/{z}/{y}/{x}';
    } else if (basemap === 'osm') {
      url = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
      attr = osmAttr;
    }

    const baseLayer = L.tileLayer(url, {
      attribution: attr,
      maxZoom: 19,
      maxNativeZoom: 19,
      keepBuffer: basemap === 'osm' ? 6 : 8,
      updateWhenZooming: false,
      updateWhenIdle: false,
      zIndex: 2,
    });
    attachTileResilience(baseLayer, { hasUnderlay: true });
    baseLayer.addTo(map);
    tileRef.current = baseLayer;

    if (basemap === 'nlsc_sat') {
      const lbl = L.tileLayer(
        'https://wmts.nlsc.gov.tw/wmts/EMAP2/default/GoogleMapsCompatible/{z}/{y}/{x}',
        {
          opacity: 0.68,
          maxZoom: 19,
          maxNativeZoom: 19,
          keepBuffer: 6,
          updateWhenZooming: false,
          zIndex: 3,
        }
      );
      attachTileResilience(lbl, { hasUnderlay: true });
      lbl.addTo(map);
      labelTileRef.current = lbl;
    }

    return () => {
      disposed = true;
      timers.forEach((tid) => clearTimeout(tid));
      timers.clear();
      cleanupLayers();
    };
  }, [basemap]);

  // 3. Focus map when parent triggers a jump / reset
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget) return;
    if (focusTarget.reset) {
      map.flyTo(TERRITORY_CENTER, TERRITORY_ZOOM, { duration: 0.65 });
      return;
    }
    if (Number.isFinite(focusTarget.lat) && Number.isFinite(focusTarget.lng)) {
      const curZoom = map.getZoom?.() ?? TERRITORY_ZOOM;
      const desired = focusTarget.zoom || 13;
      const targetZoom = focusTarget.exactZoom ? desired : Math.max(curZoom, desired);
      map.flyTo([focusTarget.lat, focusTarget.lng], targetZoom, { duration: 0.65 });
    }
  }, [focusTarget]);

  // 4. Measure distance clicks
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const onClick = (e) => {
      if (!measureMode) return;
      setMeasurePts((prev) => [...prev, [e.latlng.lat, e.latlng.lng]]);
    };
    map.on('click', onClick);
    return () => map.off('click', onClick);
  }, [measureMode]);

  useEffect(() => {
    const grp = layerRefs.current.measure;
    if (!grp) return;
    grp.clearLayers();
    if (!measurePts.length) return;
    if (measurePts.length >= 2) {
      L.polyline(measurePts, { color: '#0f172a', weight: 3, dashArray: '6 5' }).addTo(grp);
    }
    measurePts.forEach((pt, idx) => {
      L.circleMarker(pt, {
        radius: 5,
        color: '#ffffff',
        weight: 2,
        fillColor: idx === 0 ? '#16a34a' : '#dc2626',
        fillOpacity: 1,
      }).addTo(grp);
    });
  }, [measurePts]);

  // 5. 22 Counties Choropleth / Clean Outlines
  useEffect(() => {
    const grp = layerRefs.current.counties;
    if (!grp) return;
    grp.clearLayers();
    if (!countiesGeo?.features?.length) return;

    const geoLayer = L.geoJSON(countiesGeo, {
      pane: 'countyPane',
      style: (feature) => {
        const cid = feature.properties?.id;
        const cObj = countyById[cid];
        const inRegion = regionFilter === 'all' || cObj?.regionId === regionFilter;
        const isSelected = selectedCountyId === cid;
        const hasMetric = activeMetric !== 'none';
        const val = hasMetric ? Number(cObj?.[activeMetric]) : null;
        const fillColor = hasMetric
          ? getChoroplethColor(val, metricStats.min, metricStats.max, activeMetric)
          : '#0b5cab';

        return {
          color: isSelected ? '#0f172a' : inRegion ? '#334155' : '#94a3b8',
          weight: isSelected ? 2.6 : hasMetric ? 1.4 : 1.0,
          opacity: inRegion ? 0.72 : 0.28,
          fillColor,
          fillOpacity: hasMetric ? (inRegion ? 0.56 : 0.14) : isSelected ? 0.12 : 0.01,
        };
      },
      onEachFeature: (feature, layer) => {
        const cid = feature.properties?.id;
        layer.on('mouseover', () => {
          const cObj = countyById[cid];
          if (cObj) setHoveredCounty(cObj);
          layer.setStyle({ weight: 2.4, color: '#0b5cab' });
        });
        layer.on('mouseout', () => {
          setHoveredCounty(null);
          geoLayer.resetStyle(layer);
        });
        layer.on('click', () => {
          if (measureMode) return;
          if (popupOpenRef.current || Date.now() - lastPopupCloseAtRef.current < 260) return;
          if (activeMetricRef.current === 'none' && (hasDataOverlaysRef.current || (mapRef.current?.getZoom?.() ?? 8) > 10)) return;
          callbacksRef.current.onSelectCounty?.(cid, { fromMap: true });
        });
      },
    });
    geoLayer.addTo(grp);
  }, [countiesGeo, countyById, regionFilter, activeMetric, metricStats, selectedCountyId, measureMode]);

  // 5b. OSM Protected Areas Polygons (National Parks, Forest Parks, Nature Reserves)
  useEffect(() => {
    const grp = layerRefs.current.protectedAreas;
    if (!grp) return;
    grp.clearLayers();
    if (!overlays.national_parks || !protectedAreasGeo?.features?.length) return;

    L.geoJSON(protectedAreasGeo, {
      pane: 'protectedAreaPane',
      style: (f) => {
        const cat = f?.properties?.cat;
        const col = cat === 'national_park' ? '#15803d' : cat === 'forest_park' ? '#0d9488' : '#65a30d';
        return {
          color: col,
          weight: cat === 'national_park' ? 2 : 1.2,
          dashArray: cat === 'nature_reserve' ? '4 3' : undefined,
          fillColor: col,
          fillOpacity: cat === 'national_park' ? 0.16 : 0.1,
        };
      },
      onEachFeature: (f, layer) => {
        const nm = f?.properties?.name_zh || '自然保護區';
        const cat = f?.properties?.cat;
        const catZh = cat === 'national_park' ? '國家公園' : cat === 'forest_park' ? '森林遊樂區' : '生態保護區';
        layer.bindPopup(`<div class="tw-popup-no-detail"><b style="color:#15803d;">${escapeHtml(catZh)}</b><div style="font-weight:800;margin-top:2px;">${escapeHtml(nm)}</div></div>`);
        layer.on('click', (e) => L.DomEvent.stopPropagation(e));
      },
    }).addTo(grp);
  }, [overlays.national_parks, protectedAreasGeo]);

  // 5c. TEM PSHA2020 50-Year Seismic Hazard Layer (22 Counties CWB Intensity 6-Weak Probability)
  useEffect(() => {
    const grp = layerRefs.current.seismicHazard;
    if (!grp) return;
    grp.clearLayers();
    if (!overlays.seismic_hazard || !countiesGeo?.features?.length) return;

    const REGIONAL_BY_ID = Object.fromEntries(TEM_REGIONAL_PROBS_50YR.map((r) => [r.id, r]));

    L.geoJSON(countiesGeo, {
      pane: 'hazardPane',
      style: (f) => {
        const cid = f?.properties?.id;
        const hz = COUNTY_SEISMIC_HAZARD[cid];
        const fillColor = getSeismicHazardColor(hz?.int6WeakProb50);
        const borderCol =
          hz?.hazardTier === 'very_high'
            ? '#991b1b'
            : hz?.hazardTier === 'high'
              ? '#c2410c'
              : '#64748b';
        return {
          color: borderCol,
          weight: hz?.hazardTier === 'very_high' ? 1.8 : 1.1,
          dashArray: hz?.hazardTier === 'very_high' ? undefined : '4 2',
          fillColor,
          fillOpacity: 0.44,
        };
      },
      onEachFeature: (f, layer) => {
        const cid = f?.properties?.id;
        const cMeta = COUNTY_BY_ID[cid];
        const hz = COUNTY_SEISMIC_HAZARD[cid];
        if (!cMeta || !hz) return;
        const reg = REGIONAL_BY_ID[cMeta.regionId];
        layer.bindPopup(
          `<div style="min-width:225px;font-family:Inter,'Noto Sans TC',sans-serif;">
            <div style="font-size:10.5px;font-weight:800;color:#b91c1c;">TEM PSHA2020 · ${escapeHtml(hz.tierZh)}</div>
            <div style="font-size:14px;font-weight:800;margin:2px 0;">${escapeHtml(cMeta.name_zh)} · 震度6弱潛勢</div>
            <div style="font-size:12px;font-weight:800;color:#dc2626;">未來 50 年遭遇震度 6 弱機率：${escapeHtml(hz.int6WeakRangeZh)}</div>
            ${reg ? `<div style="font-size:11px;color:#334155;margin-top:3px;">${escapeHtml(reg.zh)} 50年強震：M&gt;6.5 ${reg.m65}% · M&gt;7.0 ${reg.m70}%</div>` : ''}
            <div style="font-size:11px;color:#475569;margin-top:4px;line-height:1.4;"><b>主要影響斷層：</b>${escapeHtml(hz.dominantFaultsZh)}</div>
            <div style="font-size:10.5px;color:#64748b;margin-top:3px;line-height:1.4;">${escapeHtml(hz.siteNoteZh)}</div>
          </div>`
        );
        layer.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          activeDetailCallbackRef.current = () => callbacksRef.current.onOpenSeismicDrawer?.('probability');
        });
      },
    }).addTo(grp);
  }, [overlays.seismic_hazard, countiesGeo]);

  // 5d. GSMMA 1:250,000 Taiwan Geological Map Layer
  useEffect(() => {
    const grp = layerRefs.current.geology;
    if (!grp) return;
    grp.clearLayers();
    if (!overlays.geology || !geologyGeo?.features?.length) return;

    L.geoJSON(geologyGeo, {
      pane: 'geologyPane',
      filter: (f) => geologyGroupFilter === 'all' || f?.properties?.grp === geologyGroupFilter,
      style: (f) => {
        const gMeta = GEOLOGY_GROUP_BY_ID[f?.properties?.grp] || GEOLOGY_GROUPS[0];
        const isFiltered = geologyGroupFilter !== 'all';
        return {
          color: gMeta.borderColor,
          weight: isFiltered ? 1.1 : 0.65,
          opacity: isFiltered ? 0.85 : 0.65,
          fillColor: gMeta.color,
          fillOpacity: isFiltered ? 0.56 : 0.42,
        };
      },
      onEachFeature: (f, layer) => {
        const p = f?.properties || {};
        const gMeta = GEOLOGY_GROUP_BY_ID[p.grp] || GEOLOGY_GROUPS[0];
        layer.bindPopup(
          `<div style="min-width:225px;font-family:Inter,'Noto Sans TC',sans-serif;">
            <div style="display:flex;align-items:center;gap:6px;margin-bottom:3px;">
              <span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${gMeta.color};border:1px solid ${gMeta.borderColor};"></span>
              <span style="font-size:10.5px;font-weight:800;color:${gMeta.borderColor};">${escapeHtml(p.abbrev || p.code)} · ${escapeHtml(gMeta.zh)}</span>
            </div>
            <div style="font-size:14px;font-weight:800;color:#0f172a;">${escapeHtml(p.name)}</div>
            <div style="font-size:11px;color:#475569;margin-top:2px;"><b>年代：</b>${escapeHtml(p.time)} · <b>岩性：</b>${escapeHtml(p.note)}</div>
            <div style="font-size:10.5px;color:#334155;margin-top:4px;line-height:1.4;background:#f8fafc;padding:5px 7px;border-radius:5px;">
              <b>場址／液化特性：</b>${escapeHtml(gMeta.siteEffectZh)}
            </div>
          </div>`
        );
        layer.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          triggerSelectGeology(p);
        });
      },
    }).addTo(grp);
  }, [overlays.geology, geologyGeo, geologyGroupFilter, triggerSelectGeology]);

  // 5e. 36 Official GSMMA Active Faults Vector Traces & TEM Probabilities
  useEffect(() => {
    const grp = layerRefs.current.activeFaults;
    if (!grp) return;
    grp.clearLayers();
    faultLayersRef.current = {};
    selectedFaultBadgeRef.current = null;
    if (!overlays.active_faults || !faultsGeo?.features?.length) return;

    faultsGeo.features.forEach((feat) => {
      const p = feat?.properties;
      if (!p) return;
      const prob = getFaultHorizonProb(p, seismicHorizon);
      const probLabel = getFaultHorizonLabel(p, seismicHorizon);
      const col = getFaultProbColor(prob);
      const multiCoords = feat?.geometry?.coordinates || [];
      const segObserves = p.segmentObserve || [];

      const popupHtml = `<div style="min-width:235px;font-family:Inter,'Noto Sans TC',sans-serif;">
        <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-bottom:2px;">
          <span style="font-size:10.5px;font-weight:800;padding:1px 6px;border-radius:5px;background:#0f172a;color:#fff;">#${p.faultNo}</span>
          <span style="font-size:10.5px;font-weight:800;color:${col};">${escapeHtml(p.faultTypeZh)} · ${p.lengthKm} km</span>
          ${p.isNew2021 ? '<span style="font-size:9.5px;font-weight:800;padding:0 5px;border-radius:999px;background:#fef3c7;color:#b45309;">2021新增</span>' : ''}
        </div>
        <div style="font-size:14.5px;font-weight:800;color:#0f172a;">${escapeHtml(p.nameZh)}</div>
        <div style="font-size:11px;color:#475569;">${escapeHtml(p.countiesZh)}</div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin-top:6px;background:#fff1f2;padding:5px;border-radius:6px;text-align:center;">
          <div><div style="font-size:9.5px;color:#64748b;">20年機率</div><b style="font-size:12px;color:${getFaultProbColor(p.prob20)};">${escapeHtml(p.prob20Label || '—')}</b></div>
          <div><div style="font-size:9.5px;color:#64748b;">30年機率</div><b style="font-size:12px;color:${getFaultProbColor(p.prob30)};">${escapeHtml(p.prob30Label || '—')}</b></div>
          <div><div style="font-size:9.5px;color:#64748b;">50年機率</div><b style="font-size:12px;color:${getFaultProbColor(p.prob50)};">${escapeHtml(p.prob50Label || '—')}</b></div>
        </div>
        <div style="font-size:10.5px;color:#334155;margin-top:5px;">
          ${p.mw ? `特徵規模 <b>Mw ${p.mw}</b>` : '未單獨建模'}
          ${p.slipRateMmYr ? ` · 滑移率 ${p.slipRateMmYr} mm/yr` : ''}
          ${p.recurrenceYr ? ` · 再現 ${p.recurrenceYr}年` : ''}
        </div>
        ${p.probNoteZh ? `<div style="font-size:10px;color:#64748b;margin-top:3px;line-height:1.35;">${escapeHtml(p.probNoteZh)}</div>` : ''}
      </div>`;

      const casings = [];
      const strokes = [];
      let firstHitLayer = null;

      multiCoords.forEach((seg, sIdx) => {
        if (!Array.isArray(seg) || seg.length < 2) return;
        const latlngs = seg.map(([lng, lat]) => [lat, lng]);
        const obs = segObserves[sIdx] || '確定';
        const isInferred = obs === '推測' || obs === '掩覆';

        const casing = L.polyline(latlngs, {
          pane: 'faultPane',
          interactive: false,
          color: '#ffffff',
          weight: 5.2,
          opacity: 0.9,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(grp);

        const stroke = L.polyline(latlngs, {
          pane: 'faultPane',
          interactive: false,
          color: col,
          weight: prob >= 15 ? 3.5 : 2.7,
          opacity: 0.96,
          dashArray: isInferred ? '7 5' : undefined,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(grp);

        const hit = L.polyline(latlngs, {
          pane: 'faultPane',
          color: '#000000',
          weight: 18,
          opacity: 0.001,
          interactive: true,
        }).addTo(grp);

        hit.bindPopup(popupHtml);
        hit.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          triggerSelectFault(p);
        });
        if (!firstHitLayer) firstHitLayer = hit;

        casings.push(casing);
        strokes.push(stroke);
      });

      if (zoomLevel >= 9 && Array.isArray(p.center) && p.center.length >= 2) {
        const lblIcon = L.divIcon({
          className: 'tw-stn-hit-wrap',
          iconSize: [112, 22],
          iconAnchor: [56, 11],
          popupAnchor: [0, -8],
          html: `<div style="display:inline-flex;align-items:center;gap:3px;padding:1px 7px;border-radius:999px;background:#ffffff;border:1.5px solid ${col};box-shadow:0 1px 4px rgba(15,23,42,0.22);font-size:10px;font-weight:800;color:#0f172a;white-space:nowrap;">
            <span style="color:${col};">#${p.faultNo}</span>
            <span>${escapeHtml(p.nameZh)}</span>
            <span style="color:${col};">${escapeHtml(probLabel)}</span>
          </div>`,
        });
        const labelMarker = L.marker(p.center, { icon: lblIcon, pane: 'faultPane' }).addTo(grp);
        labelMarker.bindPopup(popupHtml);
        labelMarker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          triggerSelectFault(p);
        });
      }

      faultLayersRef.current[p.id] = {
        casings,
        strokes,
        prob,
        probLabel,
        col,
        firstHitLayer,
        popupHtml,
        props: p,
      };
    });
  }, [overlays.active_faults, faultsGeo, seismicHorizon, zoomLevel, triggerSelectFault]);

  // 5f. Non-destructive highlight, zoom<9 selected badge & smooth camera focus for selected fault
  useEffect(() => {
    const entries = Object.entries(faultLayersRef.current || {});
    entries.forEach(([fid, obj]) => {
      const isSel = fid === selectedFaultId;
      const baseWeight = obj.prob >= 15 ? 3.5 : 2.7;
      obj.casings?.forEach((c) => {
        c.setStyle({ weight: isSel ? 8.2 : 5.2, color: isSel ? '#fef08a' : '#ffffff' });
        if (isSel) c.bringToFront();
      });
      obj.strokes?.forEach((s) => {
        s.setStyle({ weight: isSel ? 4.8 : baseWeight });
        if (isSel) s.bringToFront();
      });
    });

    const grp = layerRefs.current.activeFaults;
    if (grp && selectedFaultBadgeRef.current) {
      grp.removeLayer(selectedFaultBadgeRef.current);
      selectedFaultBadgeRef.current = null;
    }
    if (grp && overlays.active_faults && zoomLevel < 9 && selectedFaultId) {
      const entry = faultLayersRef.current[selectedFaultId];
      const p = entry?.props;
      if (entry && p && Array.isArray(p.center) && p.center.length >= 2) {
        const lblIcon = L.divIcon({
          className: 'tw-stn-hit-wrap',
          iconSize: [118, 24],
          iconAnchor: [59, 12],
          popupAnchor: [0, -8],
          html: `<div style="display:inline-flex;align-items:center;gap:3px;padding:1.5px 8px;border-radius:999px;background:#fefce8;border:2px solid ${entry.col};box-shadow:0 2px 6px rgba(15,23,42,0.28);font-size:10.5px;font-weight:800;color:#0f172a;white-space:nowrap;">
            <span style="color:${entry.col};">#${p.faultNo}</span>
            <span>${escapeHtml(p.nameZh)}</span>
            <span style="color:${entry.col};">${escapeHtml(entry.probLabel)}</span>
          </div>`,
        });
        const badge = L.marker(p.center, { icon: lblIcon, pane: 'faultPane' }).addTo(grp);
        badge.bindPopup(entry.popupHtml);
        badge.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          triggerSelectFault(p);
        });
        selectedFaultBadgeRef.current = badge;
      }
    }
  }, [selectedFaultId, overlays.active_faults, faultsGeo, seismicHorizon, zoomLevel, triggerSelectFault]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !faultFocusTick || !selectedFaultId || !faultsGeo?.features?.length) return;
    const feat = faultsGeo.features.find((f) => f?.properties?.id === selectedFaultId);
    const b = feat?.properties?.bounds;
    if (Array.isArray(b) && b.length === 2) {
      map.fitBounds(L.latLngBounds(b[0], b[1]), { padding: [56, 56], maxZoom: 12 });
    }
  }, [faultFocusTick, selectedFaultId, faultsGeo]);

  // 5g. Under-Construction & Planned Railways/Roads (4 Categories, ALL Light-Gray Dashed Lines — Major Corridors)
  useEffect(() => {
    const grp = layerRefs.current.futureInfra;
    if (!grp) return;
    grp.clearLayers();
    futureInfraLayersRef.current = {};
    const cats = futureInfraData?.categories;
    if (!cats) return;

    FUTURE_INFRA_CATEGORIES.forEach((catMeta) => {
      if (!overlays[catMeta.id]) return;
      const items = cats[catMeta.id] || [];
      items.forEach((proj) => {
        if (proj.tier !== 'major' || !Array.isArray(proj.lines) || !proj.lines.length) return;

        const popupHtml = `<div style="min-width:232px;font-family:Inter,'Noto Sans TC',sans-serif;">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:3px;">
            <span style="display:inline-block;width:18px;height:0;border-top:${catMeta.stage === 'construction' ? 3 : 2.4}px dashed ${catMeta.color};"></span>
            <span style="font-size:10.5px;font-weight:800;padding:1px 6px;border-radius:999px;background:#f1f5f9;color:#475569;">${escapeHtml(catMeta.zh)}</span>
            <span style="font-size:10.5px;font-weight:700;color:#64748b;">${escapeHtml(proj.subtypeZh || '')} · ${proj.lengthKm} km</span>
          </div>
          <div style="font-size:14px;font-weight:900;color:#0f172a;line-height:1.3;">${escapeHtml(proj.zh)}</div>
          <div style="font-size:11px;color:#475569;margin-top:3px;"><b>範圍：</b>${escapeHtml(proj.countiesZh)} · <b>目標：</b>${escapeHtml(proj.targetYear)}</div>
          <div style="font-size:11px;color:#334155;margin-top:2px;"><b>進度：</b>${escapeHtml(proj.statusZh)}</div>
          <div style="font-size:10.5px;color:#475569;margin-top:3px;line-height:1.4;">${escapeHtml(proj.summaryZh)}</div>
          <div style="font-size:10px;color:#64748b;margin-top:4px;">主辦：${escapeHtml(proj.agencyZh)}</div>
        </div>`;

        const casings = [];
        const strokes = [];

        proj.lines.forEach((line) => {
          if (!Array.isArray(line) || line.length < 2) return;
          const casing = L.polyline(line, {
            pane: 'futureInfraPane',
            interactive: false,
            smoothFactor: 0.3,
            color: catMeta.casingColor,
            weight: catMeta.weight + 2.2,
            opacity: 0.9,
            lineCap: 'round',
            lineJoin: 'round',
          }).addTo(grp);
          casings.push(casing);

          const stroke = L.polyline(line, {
            pane: 'futureInfraPane',
            interactive: false,
            smoothFactor: 0.3,
            color: catMeta.color,
            weight: catMeta.weight,
            opacity: catMeta.opacity,
            dashArray: catMeta.dashArray,
            lineCap: 'butt',
            lineJoin: 'round',
          }).addTo(grp);
          strokes.push(stroke);

          const hit = L.polyline(line, {
            pane: 'futureInfraPane',
            smoothFactor: 0.5,
            color: '#000000',
            weight: 13,
            opacity: 0.001,
          }).addTo(grp);
          hit.bindPopup(popupHtml);
          hit.on('click', (e) => {
            L.DomEvent.stopPropagation(e);
            triggerSelectFutureInfra(proj);
          });
        });

        futureInfraLayersRef.current[proj.id] = {
          casings,
          strokes,
          catMeta,
          proj,
        };
      });
    });
  }, [
    overlays.rail_construction,
    overlays.rail_planned,
    overlays.road_construction,
    overlays.road_planned,
    futureInfraData,
    triggerSelectFutureInfra,
  ]);

  // 5h. Viewport-Culled Local OSM Construction & Planned Roads/Rails at Zoom >= 12 (Light-Gray Dashed Lines)
  useEffect(() => {
    const grp = layerRefs.current.futureInfraLocal;
    const map = mapRef.current;
    if (!grp || !map) return;
    grp.clearLayers();
    const cats = futureInfraData?.categories;
    if (!cats || zoomLevel < 12) return;
    const anyOn =
      overlays.rail_construction ||
      overlays.rail_planned ||
      overlays.road_construction ||
      overlays.road_planned;
    if (!anyOn) return;

    const padBounds = map.getBounds().pad(0.25);
    const minLat = padBounds.getSouth();
    const maxLat = padBounds.getNorth();
    const minLng = padBounds.getWest();
    const maxLng = padBounds.getEast();

    FUTURE_INFRA_CATEGORIES.forEach((catMeta) => {
      if (!overlays[catMeta.id]) return;
      const items = cats[catMeta.id] || [];
      items.forEach((proj) => {
        if (proj.tier !== 'local' || !Array.isArray(proj.lines) || !proj.lines.length) return;
        const bb = proj.bbox;
        if (bb && (bb[2] < minLat || bb[0] > maxLat || bb[3] < minLng || bb[1] > maxLng)) {
          return;
        }
        const popupHtml = `<div style="min-width:215px;font-family:Inter,'Noto Sans TC',sans-serif;">
          <div style="display:flex;align-items:center;gap:6px;margin-bottom:3px;">
            <span style="display:inline-block;width:16px;height:0;border-top:2px dashed ${catMeta.color};"></span>
            <span style="font-size:10.5px;font-weight:800;padding:1px 6px;border-radius:999px;background:#f1f5f9;color:#475569;">${escapeHtml(catMeta.zh)}</span>
          </div>
          <div style="font-size:13px;font-weight:800;color:#0f172a;">${escapeHtml(proj.zh)}</div>
          <div style="font-size:10.5px;color:#475569;margin-top:3px;line-height:1.4;">${escapeHtml(proj.summaryZh)}</div>
        </div>`;

        proj.lines.forEach((line) => {
          if (!Array.isArray(line) || line.length < 2) return;
          const p0 = line[0];
          const pLast = line[line.length - 1];
          const segMinLat = Math.min(p0[0], pLast[0]);
          const segMaxLat = Math.max(p0[0], pLast[0]);
          const segMinLng = Math.min(p0[1], pLast[1]);
          const segMaxLng = Math.max(p0[1], pLast[1]);
          if (segMaxLat < minLat || segMinLat > maxLat || segMaxLng < minLng || segMinLng > maxLng) {
            return;
          }
          const pl = L.polyline(line, {
            pane: 'futureInfraPane',
            smoothFactor: 0.4,
            color: catMeta.color,
            weight: catMeta.localWeight,
            opacity: 0.84,
            dashArray: catMeta.dashArray,
            lineCap: 'butt',
          }).addTo(grp);
          pl.bindPopup(popupHtml);
          pl.on('click', (e) => {
            L.DomEvent.stopPropagation(e);
            triggerSelectFutureInfra(proj);
          });
        });
      });
    });
  }, [
    overlays.rail_construction,
    overlays.rail_planned,
    overlays.road_construction,
    overlays.road_planned,
    futureInfraData,
    zoomLevel,
    viewportTick,
    triggerSelectFutureInfra,
  ]);

  // 5i. Non-destructive highlight & smooth camera fitBounds for selected future rail/road project
  useEffect(() => {
    const entries = Object.entries(futureInfraLayersRef.current || {});
    entries.forEach(([pid, obj]) => {
      const isSel = pid === selectedFutureInfraId;
      const cm = obj.catMeta;
      obj.casings?.forEach((c) => {
        c.setStyle({
          weight: isSel ? cm.weight + 4.4 : cm.weight + 2.2,
          color: isSel ? 'rgba(226, 232, 240, 0.96)' : cm.casingColor,
        });
        if (isSel) c.bringToFront();
      });
      obj.strokes?.forEach((s) => {
        s.setStyle({
          color: isSel ? cm.selectedColor : cm.color,
          weight: isSel ? cm.weight + 1.5 : cm.weight,
          opacity: isSel ? 1 : cm.opacity,
        });
        if (isSel) s.bringToFront();
      });
    });
  }, [
    selectedFutureInfraId,
    overlays.rail_construction,
    overlays.rail_planned,
    overlays.road_construction,
    overlays.road_planned,
    futureInfraData,
  ]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !futureInfraFocusTick || !selectedFutureInfraId || !futureInfraData) return;
    const proj = findFutureInfraById(futureInfraData, selectedFutureInfraId);
    if (!proj) return;
    if (Array.isArray(proj.bbox) && proj.bbox.length === 4) {
      map.fitBounds(
        L.latLngBounds([proj.bbox[0], proj.bbox[1]], [proj.bbox[2], proj.bbox[3]]),
        { padding: [58, 58], maxZoom: 14 }
      );
    } else if (Array.isArray(proj.center) && proj.center.length === 2) {
      map.setView(proj.center, 12);
    }
  }, [futureInfraFocusTick, selectedFutureInfraId, futureInfraData]);

  // 6. CWA Live Rainfall Radar Image Overlay
  useEffect(() => {
    const grp = layerRefs.current.radar;
    if (!grp) return;
    grp.clearLayers();
    if (!overlays.radar) return;

    const bounds = [
      [19.0, 117.3],
      [27.0, 125.3],
    ];
    L.imageOverlay(
      `https://www.cwa.gov.tw/Data/radar/CV1_3600.png?t=${Math.floor(Date.now() / 300000)}`,
      bounds,
      { opacity: 0.58, pane: 'radarPane', interactive: false }
    ).addTo(grp);
  }, [overlays.radar]);

  // 7. 54 Curved OSM Highway, Tunnel & Bridge Traffic Polylines (NO circle halos)
  useEffect(() => {
    const grp = layerRefs.current.highways;
    if (!grp) return;
    grp.clearLayers();
    if (!overlays.highways || !highwaySegments?.segments?.length) return;

    highwaySegments.segments.forEach((seg) => {
      const meta = TW_HIGHWAYS.find((h) => h.id === seg.id) || seg;
      // Shield & ETC filter check
      if (selectedHighwayRoute !== 'all') {
        if (selectedHighwayRoute === 'etc_tolled') {
          if (meta.etcClass !== 'etc_tolled') return;
        } else if (selectedHighwayRoute === 'etc_free') {
          if (meta.etcClass === 'etc_tolled') return;
        } else if (selectedHighwayRoute === 'n_other') {
          if (!['國道2號', '國道4號', '國道6號', '國道8號', '國道10號'].includes(meta.routeNum)) return;
        } else if (selectedHighwayRoute === 'exp') {
          if (meta.cat !== 'expressway' && meta.cat !== 'scenic') return;
        } else if (['tunnel', 'bridge', 'scenic'].includes(selectedHighwayRoute)) {
          if (meta.cat !== selectedHighwayRoute) return;
        } else if (meta.routeNum !== selectedHighwayRoute) {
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
      const etcTagText =
        smallToll > 0
          ? `${etcMeta.zh} · 小型約 NT$${smallToll}`
          : etcMeta.zh;

      (seg.lines || []).forEach((lineCoords) => {
        if (!lineCoords || lineCoords.length < 2) return;
        L.polyline(lineCoords, {
          pane: 'highwayPane',
          interactive: false,
          smoothFactor: 0.2,
          color: '#ffffff',
          weight: isHighlighted ? 9 : 6.5,
          opacity: 0.92,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(grp);

        const line = L.polyline(lineCoords, {
          pane: 'highwayPane',
          smoothFactor: 0.25,
          color: ev.color,
          weight: isHighlighted ? 6 : 4,
          opacity: 0.96,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(grp);

        line.bindPopup(
          `<div style="min-width:215px;font-family:Inter,'Noto Sans TC',sans-serif;">
            <div style="font-size:11px;font-weight:800;color:${ev.color};">${escapeHtml(ev.labelZh)} · 預估時速 ${ev.estSpeedKmh} km/h</div>
            <div style="font-size:13.5px;font-weight:800;margin:2px 0;">${escapeHtml(meta.zh)}</div>
            <div style="font-size:11.5px;color:#475569;">${escapeHtml(meta.connectsZh || '')}</div>
            <div style="font-size:10.5px;font-weight:700;color:${etcMeta.color};margin-top:4px;">💳 ${escapeHtml(etcTagText)}</div>
            <div style="font-size:11px;color:#64748b;margin-top:2px;">長度 ${meta.lengthKm || '—'} km · 速限 ${meta.speedLimit || '—'} km/h</div>
          </div>`
        );
        line.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          triggerSelectPoi({ layer: 'highways', ...meta, live: ev });
        });
      });

      if (meta.cat === 'tunnel' || meta.cat === 'bridge') {
        const icon = L.divIcon({
          className: '',
          iconSize: [26, 26],
          iconAnchor: [13, 13],
          html: buildVectorPinHtml({
            type: meta.cat === 'tunnel' ? 'tunnel' : 'bridge',
            bg: ev.color,
            size: 24,
            pulse: ev.flowKey === 'incident',
          }),
        });
        const m = L.marker([meta.lat, meta.lng], { icon, pane: 'poiBadgePane' }).addTo(grp);
        m.bindPopup(
          `<div style="min-width:205px;">
            <div style="font-size:11px;font-weight:800;color:${ev.color};">${escapeHtml(ev.labelZh)} · ${ev.estSpeedKmh} km/h</div>
            <div style="font-size:13.5px;font-weight:800;margin:2px 0;">${escapeHtml(meta.zh)}</div>
            <div style="font-size:11.5px;color:#475569;">${escapeHtml(meta.connectsZh || '')}</div>
            <div style="font-size:10.5px;font-weight:700;color:${etcMeta.color};margin-top:4px;">💳 ${escapeHtml(etcTagText)}</div>
          </div>`
        );
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          triggerSelectPoi({ layer: 'highways', ...meta, live: ev });
        });
      }
    });
  }, [overlays.highways, highwaySegments, selectedHighwayRoute, cityLive, highlightedLineCode, triggerSelectPoi]);

  // 7b. Official Taiwan Freeway ETC Toll Gantries (326 OSM nodes grouped by N1/N1 Elev/N3/N5)
  useEffect(() => {
    const grp = layerRefs.current.etcGantries;
    const map = mapRef.current;
    if (!grp || !map) return;
    grp.clearLayers();
    if (!overlays.etc_gantries || !etcGantriesData?.gantries?.length) return;

    const bounds = zoomLevel >= 10 ? map.getBounds().pad(0.15) : null;
    const list = etcGantriesData.gantries.filter((g) => {
      if (etcGroupFilter !== 'all' && g.etcGroup !== etcGroupFilter) return false;
      if (bounds && !bounds.contains([g.lat, g.lng])) return false;
      return true;
    });

    list.forEach((g) => {
      const grpMeta = ETC_GANTRY_GROUPS[g.etcGroup] || ETC_GANTRY_GROUPS.n1;
      const color = grpMeta.color || '#0b5cab';
      const popupHtml = `<div style="min-width:205px;font-family:Inter,'Noto Sans TC',sans-serif;">
        <div style="font-size:10.5px;font-weight:800;color:${color};">💳 ETC 門架 · ${escapeHtml(grpMeta.shortZh)} · ${escapeHtml(g.dirZh || '雙向')}</div>
        <div style="font-size:13px;font-weight:800;margin:2px 0;">${escapeHtml(g.zh)}</div>
        <div style="font-size:11px;color:#475569;">編號 ${escapeHtml(g.ref)} ${g.km != null ? `· ${g.km}K` : ''} · 區間約 ${g.segmentKm || 5.5} km</div>
        <div style="font-size:11px;font-weight:700;color:#0f172a;margin-top:4px;">小型 NT$${g.smallFeeNt} · 大型 NT$${g.largeFeeNt} · 聯結 NT$${g.trailerFeeNt}</div>
      </div>`;

      let marker;
      if (zoomLevel < 10) {
        marker = addTappableDot([g.lat, g.lng], {
          pane: 'poiDotPane',
          radius: 6,
          color: '#ffffff',
          weight: 1.8,
          fillColor: color,
          fillOpacity: 0.92,
          hitRadius: 16,
        }, grp);
      } else {
        const icon = L.divIcon({
          className: 'tw-stn-hit-wrap',
          iconSize: [36, 36],
          iconAnchor: [18, 18],
          popupAnchor: [0, -10],
          html: buildVectorPinHtml({ type: 'toll_gantry', bg: color, size: 28 }),
        });
        marker = L.marker([g.lat, g.lng], { icon, pane: 'poiBadgePane' }).addTo(grp);
      }
      marker.bindPopup(popupHtml);
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        triggerSelectPoi({ layer: 'etc_gantries', ...g });
      });
    });
  }, [overlays.etc_gantries, etcGantriesData, etcGroupFilter, zoomLevel, viewportTick, triggerSelectPoi]);

  // 8a. Real OSM Curved Rail Tracks (24 Lines) with Cartographic Parallel Offset Engine & 2-Pass Casing
  useEffect(() => {
    const trackGrp = layerRefs.current.railTracks;
    if (!trackGrp) return;
    trackGrp.clearLayers();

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
    if (!visibleSys.length && !isRailHighlight) {
      offsetTracksRef.current = {};
      visibleLineCodesRef.current = new Set();
      return;
    }

    const visibleLineCodes = new Set();
    const drawPriority = (ln) => {
      if (isRailHighlight && ln.code === highlightedLineCode) return 99;
      if (ln.system === 'thsr') return 50; // Draw orange THSR above shared Taipei/Taichung TRA corridors
      if (ln.system === 'cable_car') return 42;
      if (ln.system === 'scenic_rail') return 35;
      if (ln.system === 'tra') return 10;
      if (ln.system === 'lrt') return 20;
      return 30;
    };
    const orderedLines = [...ALL_RAIL_LINES].sort((a, b) => drawPriority(a) - drawPriority(b));

    const visibleEntries = [];
    orderedLines.forEach((ln) => {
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

    const offsetPathsByCode = computeParallelRailTracks(
      visibleEntries.map((e) => ({ code: e.code, paths: e.paths })),
      zoomLevel
    );
    offsetTracksRef.current = offsetPathsByCode;
    visibleLineCodesRef.current = visibleLineCodes;

    // Pass 1: Draw ALL white casings first so co-running ribbons never cover adjacent colored centerlines
    visibleEntries.forEach(({ code, ln, isHi, isDim }) => {
      const paths = offsetPathsByCode[code] || [];
      paths.forEach((pts) => {
        if (!Array.isArray(pts) || pts.length < 2) return;
        L.polyline(pts, {
          pane: 'railTrackPane',
          interactive: false,
          smoothFactor: 0.2,
          color: '#ffffff',
          weight: isHi ? 7.6 : ln.system === 'thsr' ? 5.6 : ln.system === 'cable_car' ? 3.8 : 4.4,
          opacity: isDim ? 0.16 : 0.92,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(trackGrp);
      });
    });

    // Pass 2: Draw ALL colored centerlines on top (TY_AIR seg 1 A13-A21 & cable cars rendered dashed)
    visibleEntries.forEach(({ code, ln, isHi, isDim }) => {
      const paths = offsetPathsByCode[code] || [];
      paths.forEach((pts, segIdx) => {
        if (!Array.isArray(pts) || pts.length < 2) return;
        L.polyline(pts, {
          pane: 'railTrackPane',
          interactive: false,
          smoothFactor: 0.2,
          color: ln.color,
          weight: isHi ? 5.0 : ln.system === 'thsr' ? 3.4 : ln.system === 'cable_car' ? 2.6 : 2.8,
          opacity: isDim ? 0.14 : 0.96,
          dashArray:
            ln.code === 'TY_AIR' && segIdx === 1
              ? '6 4'
              : ln.system === 'thsr'
                ? '10 4'
                : ln.system === 'cable_car'
                  ? '8 6'
                  : undefined,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(trackGrp);
      });
    });

    // Direct underground/paid-area walk interchanges (non-interactive)
    RAIL_WALK_INTERCHANGES.forEach((x) => {
      const a = RAIL_STATIONS[x.from];
      const b = RAIL_STATIONS[x.virtualTo || x.to];
      if (!a || !b) return;
      const anyVisible =
        a.lines.some((lc) => visibleLineCodes.has(lc)) ||
        b.lines.some((lc) => visibleLineCodes.has(lc)) ||
        (a.system && visibleSys.includes(a.system)) ||
        (b.system && visibleSys.includes(b.system));
      if (!anyVisible) return;
      L.polyline(
        [
          [a.lat, a.lng],
          [b.lat, b.lng],
        ],
        { pane: 'railTrackPane', interactive: false, color: '#ffffff', weight: 5, opacity: isRailHighlight ? 0.25 : 0.9 }
      ).addTo(trackGrp);
      L.polyline(
        [
          [a.lat, a.lng],
          [b.lat, b.lng],
        ],
        { pane: 'railTrackPane', interactive: false, color: '#0f172a', weight: 2.5, dashArray: '4 4', opacity: isRailHighlight ? 0.25 : 0.9 }
      ).addTo(trackGrp);
    });

    // Sync Commuter-only TY_COM station markers smoothly onto the zoom-scaled parallel Blue track
    Object.values(stationMarkersRef.current).forEach((entry) => {
      if (entry?.stn?.system === 'ty_mrt' && entry.marker) {
        entry.marker.setLatLng(
          computeParallelStationShift(entry.stn, offsetPathsByCode, visibleLineCodes)
        );
      }
    });
  }, [
    overlays.thsr,
    overlays.tra,
    overlays.mrt,
    overlays.lrt,
    overlays.scenic_rail,
    overlays.cable_car,
    railTracks,
    selectedRailSystems,
    highlightedLineCode,
    zoomLevel,
  ]);

  // 8b. ALL 512 Rail Station Markers (never rebuilt on zoomLevel or selectedStnCode so open popups persist)
  useEffect(() => {
    const stnGrp = layerRefs.current.railStations;
    if (!stnGrp) return;
    stnGrp.clearLayers();
    stationMarkersRef.current = {};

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
    if (!visibleSys.length && !isRailHighlight) return;

    const visibleLineCodes = new Set();
    ALL_RAIL_LINES.forEach((ln) => {
      if (visibleSys.includes(ln.system) || (isRailHighlight && highlightedLineCode === ln.code)) {
        visibleLineCodes.add(ln.code);
      }
    });

    const stationPool = railTracks?.stations?.length ? railTracks.stations : RAIL_STATION_LIST;
    const curZoom = mapRef.current?.getZoom?.() ?? TERRITORY_ZOOM;
    stationPool.forEach((stn) => {
      const stnLines = stn.lines || [];
      const matchesLine = stnLines.some((lc) => visibleLineCodes.has(lc));
      const matchesSys = visibleSys.includes(stn.system);
      if (!matchesLine && !matchesSys) return;

      const onHiLine = !isRailHighlight || stnLines.includes(highlightedLineCode);
      const primaryLine =
        (isRailHighlight && onHiLine
          ? RAIL_LINE_BY_CODE[highlightedLineCode]
          : stn.system === 'ty_mrt' && stnLines.includes('TY_AIR')
            ? RAIL_LINE_BY_CODE.TY_AIR
            : RAIL_LINE_BY_CODE[stnLines[0]]) ||
        ALL_RAIL_LINES.find((l) => l.system === stn.system);
      const isXfer = stnLines.length > 1 || stn.system === 'thsr';
      const isSel = selectedStnCode === stn.code;
      const dotPx = computeStationDotPx(stn.system, isXfer, curZoom, isSel);
      const fillBg = primaryLine?.color || '#0b5cab';
      const initCoord = computeParallelStationShift(stn, offsetTracksRef.current, visibleLineCodes);
      const cls = [
        'tw-stn-dot',
        isXfer ? 'is-xfer' : '',
        stn.system === 'thsr' ? 'is-thsr' : '',
        !onHiLine && !isSel ? 'is-dimmed' : '',
        isSel ? 'is-selected' : '',
      ].filter(Boolean).join(' ');

      const icon = L.divIcon({
        className: 'tw-stn-hit-wrap',
        iconSize: [38, 38],
        iconAnchor: [19, 19],
        popupAnchor: [0, -10],
        html: `<div class="tw-stn-hit"><span class="${cls}" style="--dot-size:${dotPx}px;--dot-bg:${fillBg};"></span></div>`,
      });
      const marker = L.marker(initCoord, {
        pane: 'railStationPane',
        icon,
        zIndexOffset: isSel
          ? 600
          : stn.system === 'thsr'
            ? 250
            : isXfer
              ? 120
              : stn.system === 'scenic_rail' || stn.system === 'cable_car'
                ? 90
                : 0,
      }).addTo(stnGrp);

      if (
        (curZoom >= 11 && onHiLine) ||
        ((stn.system === 'scenic_rail' || stn.system === 'cable_car') && curZoom >= 10 && onHiLine) ||
        stn.system === 'thsr'
      ) {
        marker.bindTooltip(stn.name_zh, { direction: 'top', offset: [0, -10] });
      }

      stationMarkersRef.current[stn.code] = {
        code: stn.code,
        stn,
        marker,
        isXfer,
        system: stn.system,
        nameZh: stn.name_zh,
        dimmed: !onHiLine,
      };

      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        triggerSelectRail(stn);
        const liveGroups = estimateLiveRailDepartures(stn, new Date(), railTracks, railLiveRef.current);
        const pills = stnLines
          .map((lc) => {
            const line = RAIL_LINE_BY_CODE[lc];
            const bg = line?.color || '#334155';
            const fg = getRailTextColor(bg);
            const label = RAIL_LINE_SHORT[lc]?.zh || line?.code || lc;
            return `<span style="display:inline-block;padding:1px 6px;border-radius:999px;background:${bg};color:${fg};font-size:10px;font-weight:800;margin-right:3px;">${escapeHtml(label)}</span>`;
          })
          .join('');
        const cObj = stn.countyId ? COUNTY_BY_ID[stn.countyId] : null;
        const commuterNotice =
          stn.system === 'ty_mrt' && !stnLines.includes('TY_AIR')
            ? `<div style="font-size:10.5px;color:#0369a1;background:#f0f9ff;border:1px solid #bae6fd;border-radius:6px;padding:3px 6px;margin-bottom:4px;font-weight:700;">僅停靠桃捷普通車（紫線機捷直達車過站不停）</div>`
            : '';
        const rows = [];
        liveGroups.slice(0, 3).forEach((g) => {
          const lColor = g.color || '#334155';
          const lFg = g.textColor || getRailTextColor(lColor);
          const lShort = escapeHtml(RAIL_LINE_SHORT[g.lineCode]?.zh || g.lineCode || '');
          (g.directions || []).forEach((dirObj) => {
            if (rows.length >= 6) return;
            const t0 = dirObj?.trains?.[0];
            if (!t0) return;
            const delayTag = t0.delayMin > 0
              ? ` <span style="color:#dc2626;font-weight:800;">晚${t0.delayMin}分</span>`
              : '';
            const dirTag = escapeHtml(dirObj.dirLabel || t0.dirLabel || '');
            const svcShort = escapeHtml((t0.serviceClass || '').replace(/號$/, ''));
            const showSvc = svcShort && svcShort !== '一般列車' && svcShort !== '輕軌列車';
            const svcSpan = showSvc ? `<span style="color:#64748b;white-space:nowrap;">${svcShort}</span>` : '';
            const platHtml = t0.platform
              ? `<span style="display:inline-block;padding:0 4px;border-radius:3px;background:#fff;border:1.5px solid ${lColor};color:#0f172a;font-weight:900;font-size:9.5px;flex-shrink:0;">${escapeHtml(t0.trackShort || t0.platform)}</span>`
              : '';
            rows.push(
              `<div style="font-size:11px;color:#334155;margin-top:3px;display:flex;align-items:center;justify-content:space-between;gap:6px;">
                <span style="display:flex;align-items:center;flex-wrap:nowrap;gap:3px;min-width:0;overflow:hidden;"><span style="display:inline-block;padding:0 4px;border-radius:3px;background:${lColor};color:${lFg};font-weight:900;font-size:9.5px;flex-shrink:0;">${lShort}</span>${platHtml}<span style="display:inline-block;padding:0 4px;border-radius:3px;background:#eff6ff;color:#1d4ed8;font-weight:800;font-size:10px;flex-shrink:0;">${dirTag}</span><b style="white-space:nowrap;">${escapeHtml(t0.trainNo || '')}</b>${svcSpan}<span style="color:#475569;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">往${escapeHtml(t0.destZh)}</span></span>
                <span style="white-space:nowrap;flex-shrink:0;font-weight:800;color:${t0.min !== null && t0.min <= 3 ? '#16a34a' : '#0f172a'};">${t0.depTime ? `${escapeHtml(t0.depTime)} · ` : ''}${escapeHtml(t0.labelZh)}${delayTag}</span>
              </div>`
            );
          });
        });
        const etaRows = rows.join('');

        marker
          .bindPopup(
            `<div style="min-width:255px;">
              <div style="margin-bottom:4px;">${pills}</div>
              <div style="font-size:14px;font-weight:800;">${escapeHtml(stn.name_zh)}</div>
              <div style="font-size:11px;color:#64748b;margin-bottom:3px;">${escapeHtml(stn.name_en)}${cObj ? ` · ${escapeHtml(cObj.name_zh)}` : ''}${stn.ref ? ` · #${escapeHtml(stn.ref)}` : ''}</div>
              ${commuterNotice}
              ${etaRows}
            </div>`,
            {
              maxWidth: 315,
              autoPanPaddingTopLeft: getPopupPanPadding(),
              autoPanPaddingBottomRight: L.point(12, 64),
            }
          )
          .openPopup();
      });
    });
  }, [
    overlays.thsr,
    overlays.tra,
    overlays.mrt,
    overlays.lrt,
    overlays.scenic_rail,
    overlays.cable_car,
    railTracks,
    selectedRailSystems,
    highlightedLineCode,
    triggerSelectRail,
  ]);

  // 8a-fit. Auto-fit bounds when user selects a quick rail line filter pill (only if overview or off-screen)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !highlightedLineCode || !RAIL_LINE_BY_CODE[highlightedLineCode]) return;
    const osmPolys = railTracks?.lines?.[highlightedLineCode]?.lines;
    const pts = [];
    if (Array.isArray(osmPolys) && osmPolys.length) {
      osmPolys.forEach((seg) => seg.forEach((p) => pts.push(p)));
    } else {
      const ln = RAIL_LINE_BY_CODE[highlightedLineCode];
      (ln?.stations || []).forEach((sc) => {
        const s = RAIL_STATIONS[sc];
        if (s) pts.push([s.lat, s.lng]);
      });
    }
    if (pts.length >= 2) {
      const b = L.latLngBounds(pts);
      const curZoom = map.getZoom?.() ?? TERRITORY_ZOOM;
      const viewBounds = map.getBounds?.();
      if (curZoom <= 10 || (viewBounds && !viewBounds.intersects(b))) {
        map.fitBounds(b, { padding: [48, 48], maxZoom: 13 });
      }
    }
  }, [highlightedLineCode, railTracks]);

  // 8a-style. Update station dot size/highlight/tooltips smoothly without destroying popups
  useEffect(() => {
    Object.values(stationMarkersRef.current).forEach((entry) => {
      const { code, marker, isXfer, system, nameZh, dimmed } = entry;
      const isSel = selectedStnCode === code;
      const dotPx = computeStationDotPx(system, isXfer, zoomLevel, isSel);
      const el = marker.getElement?.();
      const dotEl = el?.querySelector?.('.tw-stn-dot');
      if (dotEl) {
        dotEl.style.setProperty('--dot-size', `${dotPx}px`);
        dotEl.classList.toggle('is-selected', isSel);
        dotEl.classList.toggle('is-dimmed', Boolean(dimmed) && !isSel);
      }
      if (typeof marker.setZIndexOffset === 'function') {
        marker.setZIndexOffset(
          isSel
            ? 600
            : system === 'thsr'
              ? 250
              : isXfer
                ? 120
                : system === 'scenic_rail' || system === 'cable_car'
                  ? 90
                  : 0
        );
      }
      const wantTip =
        (zoomLevel >= 11 && !dimmed) ||
        ((system === 'scenic_rail' || system === 'cable_car') && zoomLevel >= 10 && !dimmed) ||
        system === 'thsr';
      const hasTip = Boolean(marker.getTooltip());
      if (wantTip && !hasTip) {
        marker.bindTooltip(nameZh, { direction: 'top', offset: [0, -10] });
      } else if (!wantTip && hasTip) {
        marker.unbindTooltip();
      }
    });
  }, [selectedStnCode, zoomLevel]);

  // 8b. Animated Path-Locked Live Trains & Ferries Ticker (only when overlays.live_vehicles is active)
  useEffect(() => {
    if (!overlays.live_vehicles) return undefined;
    setVehicleTick(Date.now());
    const id = setInterval(() => setVehicleTick(Date.now()), 2500);
    return () => clearInterval(id);
  }, [overlays.live_vehicles]);

  useEffect(() => {
    const grp = layerRefs.current.liveVehicles;
    if (!grp) return;
    if (!overlays.live_vehicles || !railTracks) {
      grp.clearLayers();
      vehicleMarkersRef.current = {};
      return;
    }

    const anyRailOn =
      overlays.thsr ||
      overlays.tra ||
      overlays.mrt ||
      overlays.lrt ||
      overlays.scenic_rail ||
      overlays.cable_car;
    const effOverlays = {
      ...overlays,
      thsr: anyRailOn ? overlays.thsr : true,
      tra: anyRailOn ? overlays.tra : true,
      mrt: anyRailOn ? overlays.mrt : true,
      lrt: anyRailOn ? overlays.lrt : true,
      scenic_rail: anyRailOn ? overlays.scenic_rail : true,
      cable_car: anyRailOn ? overlays.cable_car : true,
      ports: overlays.ports || !anyRailOn,
    };

    const allVehicles = estimateLiveTaiwanVehicles({
      railTracks,
      railSchedule,
      traLiveBoard,
      ferryRoutesData,
      overlays: effOverlays,
      selectedRailSystems,
      nowMs: vehicleTick,
    });

    const bounds = mapRef.current?.getBounds?.()?.pad(0.2);
    const inView = bounds ? allVehicles.filter((v) => bounds.contains([v.lat, v.lng])) : allVehicles;
    const urbanSysSet = new Set([
      'tpe_mrt',
      'ty_mrt',
      'txg_mrt',
      'khh_mrt',
      'lrt',
      'scenic_rail',
      'cable_car',
    ]);
    const traBudget = zoomLevel < 10 ? 24 : zoomLevel < 12 ? 50 : 9999;
    const urbanCap = zoomLevel < 10 ? 1 : zoomLevel < 12 ? 2 : 9999;

    const sortedCandidates = [
      ...inView.filter((v) => v.system === 'thsr'),
      ...inView.filter((v) => v.system === 'tra').sort((a, b) => Number(Boolean(b.isExpress)) - Number(Boolean(a.isExpress))),
      ...inView.filter((v) => urbanSysSet.has(v.system)),
      ...inView.filter((v) => v.kind === 'FERRY'),
    ];

    const urbanCounts = {};
    let traUsed = 0;
    const displayVehicles = [];

    sortedCandidates.forEach((v) => {
      if (v.system === 'tra') {
        if (traUsed >= traBudget) return;
        traUsed += 1;
      } else if (urbanSysSet.has(v.system)) {
        const cur = urbanCounts[v.lineCode] || 0;
        if (cur >= urbanCap) return;
        urbanCounts[v.lineCode] = cur + 1;
      }
      displayVehicles.push(v);
    });

    const seenIds = new Set();
    displayVehicles.forEach((v) => {
      seenIds.add(v.id);
      let badgeTxt = '';
      if (zoomLevel < 11) {
        if (v.system === 'thsr' || v.system === 'tra') {
          badgeTxt = `${v.shortNo} ${v.dirShort}`;
        } else {
          badgeTxt = `${v.label} ${v.dirShort}`;
        }
      } else if (v.system === 'thsr') {
        badgeTxt = `${v.shortNo} 往${v.destZh}`;
      } else if (v.system === 'tra') {
        const clsShort = (v.serviceClass || '').replace('號', '').replace('車', '');
        badgeTxt = `${v.shortNo} ${clsShort} 往${v.destZh}`;
      } else {
        const dstShort = (v.destZh || '').split('/')[0].trim();
        badgeTxt = `${v.shortNo} 往${dstShort}`;
      }

      const iconHtml = buildLiveVehicleIconHtml(v, badgeTxt, {
        selected: activeTrainDetail?.id === v.id,
        textColor: getRailTextColor(v.color),
      });

      const statusText = v.hasLiveBoard
        ? v.delayMin > 0
          ? `實時晚 ${v.delayMin} 分`
          : '實時準點'
        : v.isOfficial
          ? '官方時刻'
          : '班距推估';
      const statusBg = v.delayMin > 0 ? '#fee2e2' : v.hasLiveBoard ? '#dcfce7' : v.isOfficial ? '#e0f2fe' : '#f1f5f9';
      const statusFg = v.delayMin > 0 ? '#b91c1c' : v.hasLiveBoard ? '#15803d' : v.isOfficial ? '#0369a1' : '#475569';
      const sysHeader =
        v.kind === 'THSR'
          ? '台灣高鐵 THSR'
          : v.kind === 'TRA'
            ? (v.lineZh?.startsWith('台鐵') ? v.lineZh : `台鐵 ${v.lineZh}`)
            : v.lineZh;
      const etaLabel = v.dwelling ? '進站停靠中' : v.arriving || v.etaMin <= 1 ? '即將進站' : `約 ${v.etaMin} 分進站`;
      const nextPlatHtml = v.nextPlatform
        ? ` <span style="display:inline-block;padding:0 5px;border-radius:4px;background:#fff;border:1.5px solid ${v.color};color:#0f172a;font-weight:900;font-size:10px;vertical-align:1px;">${escapeHtml(v.nextPlatform)}</span>`
        : '';
      const stopsMetaRow = v.stopsCount
        ? `<div style="font-size:10.5px;color:#334155;margin-top:3px;font-weight:600;">沿途共 <b>${v.stopsCount}</b> 站${v.totalDurationMin ? ` · 全程 ${escapeHtml(formatDurationZh(v.totalDurationMin))}` : ''}</div>`
        : '';
      const previewRow =
        Array.isArray(v.nextStopsPreview) && v.nextStopsPreview.length > 0
          ? `<div style="font-size:10.5px;color:#475569;margin-top:2px;">後續：${v.nextStopsPreview.map((s) => `${escapeHtml(s.nameZh)} ${escapeHtml(s.depTime)}`).join(' → ')}</div>`
          : '';
      const tripTimesRow =
        v.originDepTime && v.finalArrTime
          ? `<div style="font-size:10.5px;color:#64748b;margin-top:2px;">全線時刻：${escapeHtml(v.originDepTime)} 發 → ${escapeHtml(v.finalArrTime)} 抵 · ${v.speedKmh} km/h</div>`
          : `<div style="font-size:10.5px;color:#64748b;margin-top:2px;">推估時速 ~${v.speedKmh} km/h · 航向 ${Math.round(v.bearing)}°</div>`;
      const atRow = v.dwelling && v.atStationZh
        ? `<div>進站停靠：<b>${escapeHtml(v.atStationZh)}</b>${v.dwellRemSec ? ` · <span style="color:#15803d;font-weight:700;">約 ${v.dwellRemSec} 秒後發車</span>` : ''}</div>`
        : '';

      const wrapClass = v.kind === 'FERRY' ? ' class="tw-popup-no-detail"' : '';
      const popupHtml = `<div${wrapClass} style="min-width:236px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <span style="font-size:11px;font-weight:800;color:${v.color};">${escapeHtml(sysHeader)}</span>
          <span style="font-size:10px;font-weight:800;padding:1px 6px;border-radius:999px;background:${statusBg};color:${statusFg};">${escapeHtml(statusText)}</span>
        </div>
        <div style="font-size:14px;font-weight:900;color:#0f172a;margin-top:3px;">${escapeHtml(v.trainNo)} · ${escapeHtml(v.serviceClass)}${v.tripLineTag ? ` <span style="font-size:10.5px;font-weight:700;color:#475569;">(${escapeHtml(v.tripLineTag)})</span>` : ''}</div>
        <div style="font-size:12px;font-weight:700;color:#1e293b;margin-top:2px;">${escapeHtml(v.directionZh)} · ${escapeHtml(v.originZh)} ➔ ${escapeHtml(v.destZh)}</div>
        <div style="font-size:11.5px;color:#334155;margin-top:4px;padding-top:4px;border-top:1px dashed #e2e8f0;">
          ${atRow}
          <div>上一站：<b>${escapeHtml(v.prevStationZh)}</b></div>
          <div style="margin-top:2px;">下一站：<b>${escapeHtml(v.nextStationZh)}</b>${nextPlatHtml} · 表定 ${escapeHtml(v.nextArrTime || '--')} · <b style="color:${v.arriving || v.dwelling ? '#15803d' : '#0b5cab'};">${escapeHtml(etaLabel)}</b></div>
        </div>
        ${stopsMetaRow}
        ${previewRow}
        ${tripTimesRow}
      </div>`;

      const existing = vehicleMarkersRef.current[v.id];
      if (existing) {
        existing.vehicle = v;
        existing.marker.setLatLng([v.lat, v.lng]);
        if (existing.iconHtml !== iconHtml) {
          existing.marker.setIcon(
            L.divIcon({
              className: '',
              iconSize: [0, 0],
              iconAnchor: [0, 0],
              html: iconHtml,
            })
          );
          existing.iconHtml = iconHtml;
        }
        if (existing.popupHtml !== popupHtml) {
          existing.marker.setPopupContent(popupHtml);
          existing.popupHtml = popupHtml;
        }
      } else {
        const icon = L.divIcon({
          className: '',
          iconSize: [0, 0],
          iconAnchor: [0, 0],
          html: iconHtml,
        });
        const m = L.marker([v.lat, v.lng], { icon, pane: 'vehiclePane' }).addTo(grp);
        m.bindPopup(popupHtml);
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          const latest = vehicleMarkersRef.current[v.id]?.vehicle || v;
          if (latest.kind !== 'FERRY') {
            triggerSelectTrain(latest);
          }
        });
        vehicleMarkersRef.current[v.id] = { marker: m, iconHtml, popupHtml, vehicle: v };
      }
    });

    Object.keys(vehicleMarkersRef.current).forEach((id) => {
      if (!seenIds.has(id)) {
        grp.removeLayer(vehicleMarkersRef.current[id].marker);
        delete vehicleMarkersRef.current[id];
      }
    });
  }, [overlays, railTracks, railSchedule, traLiveBoard, ferryRoutesData, selectedRailSystems, vehicleTick, viewportTick, zoomLevel, activeTrainDetail?.id, triggerSelectTrain]);

  // 8c. Trails, Marine Ferries & Taiwan Major Events
  useEffect(() => {
    const trGrp = layerRefs.current.trails;
    const feGrp = layerRefs.current.ferries;
    const evGrp = layerRefs.current.events;
    if (!trGrp || !feGrp || !evGrp) return;
    trGrp.clearLayers();
    feGrp.clearLayers();
    evGrp.clearLayers();

    if ((overlays.trails || highlightedTrailId) && trailsData?.trails?.length) {
      trailsData.trails.forEach((tr) => {
        if (!Array.isArray(tr.line) || tr.line.length < 2) return;
        const isHi = tr.id === highlightedTrailId;
        const col = tr.cat === 'running' ? '#ea580c' : tr.cat === 'cycling' ? '#0284c7' : '#15803d';
        L.polyline(tr.line, {
          pane: 'trailPane',
          interactive: false,
          smoothFactor: 0.2,
          color: '#ffffff',
          weight: isHi ? 8 : 5,
          opacity: 0.9,
        }).addTo(trGrp);
        const line = L.polyline(tr.line, {
          pane: 'trailPane',
          smoothFactor: 0.25,
          color: col,
          weight: isHi ? 5 : 3,
          opacity: 0.95,
          dashArray: tr.cat === 'hiking' ? '6 4' : undefined,
        }).addTo(trGrp);
        line.bindPopup(
          `<div style="min-width:205px;">
            <div style="font-size:11px;font-weight:800;color:${col};">${tr.cat === 'running' ? '河濱慢跑' : tr.cat === 'cycling' ? '自行車道' : '登山步道'} · ${tr.distKm} km</div>
            <div style="font-size:13.5px;font-weight:800;margin:2px 0;">${escapeHtml(tr.zh)}</div>
            <div style="font-size:11px;color:#475569;">爬升 ${tr.elevGainM}m · ${escapeHtml(tr.difficulty)} · ${escapeHtml(tr.surfaceZh)}</div>
          </div>`
        );
        const mid = tr.line[Math.floor(tr.line.length / 2)];
        line.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          triggerSelectPoi({ layer: 'trails', lat: mid[0], lng: mid[1], ...tr });
        });
      });
    }

    if ((overlays.ports || highlightedFerryId) && ferryRoutesData?.routes?.length) {
      ferryRoutesData.routes.forEach((rt) => {
        if (!Array.isArray(rt.line) || rt.line.length < 2) return;
        const isHi = rt.id === highlightedFerryId;
        const line = L.polyline(rt.line, {
          pane: 'ferryPane',
          smoothFactor: 0.25,
          color: isHi ? '#0369a1' : '#0ea5e9',
          weight: isHi ? 4.5 : 2.6,
          opacity: isHi ? 0.96 : 0.8,
          dashArray: '7 5',
        }).addTo(feGrp);
        line.bindPopup(
          `<div style="min-width:205px;">
            <div style="font-size:11px;font-weight:800;color:#0284c7;">離島／港灣渡輪航線</div>
            <div style="font-size:13.5px;font-weight:800;margin:2px 0;">${escapeHtml(rt.zh)}</div>
            <div style="font-size:11.5px;color:#475569;">${escapeHtml(rt.operatorZh)} · NT$${rt.fareNt} · 約 ${rt.durationMin} 分鐘 (${rt.distKm} km)</div>
          </div>`
        );
        const mid = rt.line[Math.floor(rt.line.length / 2)];
        line.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          triggerSelectPoi({ layer: 'ferries', lat: mid[0], lng: mid[1], ...rt });
        });
      });
    }

    if (overlays.events && eventsData?.events?.length) {
      eventsData.events.forEach((ev) => {
        const icon = L.divIcon({
          className: 'tw-stn-hit-wrap',
          iconSize: [36, 36],
          iconAnchor: [18, 18],
          popupAnchor: [0, -10],
          html: buildVectorPinHtml({ type: 'event', bg: '#db2777', size: 28, pulse: ev.crowdLevel === 'high' }),
        });
        const m = L.marker([ev.lat, ev.lng], { icon, pane: 'poiBadgePane' }).addTo(evGrp);
        m.bindPopup(
          `<div style="min-width:215px;">
            <div style="font-size:11px;font-weight:800;color:#db2777;">${ev.crowdLevel === 'high' ? '高人潮盛事' : '台灣重要活動'} · ${escapeHtml(ev.dateRange)}</div>
            <div style="font-size:13.5px;font-weight:800;margin:2px 0;">${escapeHtml(ev.zh)}</div>
            <div style="font-size:11.5px;color:#475569;">${escapeHtml(ev.venueZh)}</div>
          </div>`
        );
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          triggerSelectPoi({ layer: 'events', ...ev });
        });
      });
    }
  }, [
    overlays.trails,
    overlays.ports,
    overlays.events,
    trailsData,
    ferryRoutesData,
    eventsData,
    highlightedTrailId,
    highlightedFerryId,
    triggerSelectPoi,
  ]);

  // Fit bounds when user highlights a specific trail or ferry
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (highlightedTrailId && trailsData?.trails?.length) {
      const tr = trailsData.trails.find((x) => x.id === highlightedTrailId);
      if (tr?.line?.length >= 2) {
        map.fitBounds(L.latLngBounds(tr.line), { padding: [48, 48] });
      }
    }
  }, [highlightedTrailId, trailsData]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (highlightedFerryId && ferryRoutesData?.routes?.length) {
      const rt = ferryRoutesData.routes.find((x) => x.id === highlightedFerryId);
      if (rt?.line?.length >= 2) {
        map.fitBounds(L.latLngBounds(rt.line), { padding: [48, 48] });
      }
    }
  }, [highlightedFerryId, ferryRoutesData]);

  // 9. Earthquakes Layer (CWA + USGS)
  useEffect(() => {
    const grp = layerRefs.current.earthquakes;
    if (!grp) return;
    grp.clearLayers();
    if (!overlays.earthquakes || !earthquakes?.length) return;

    earthquakes.forEach((eq, idx) => {
      if (!Number.isFinite(eq.lat) || !Number.isFinite(eq.lng)) return;
      const color = getEarthquakeColor(eq.magnitude);
      const radiusM = Math.max(8000, (eq.magnitude || 3) * 9000);
      L.circle([eq.lat, eq.lng], {
        pane: 'alertHaloPane',
        radius: radiusM,
        color,
        weight: 1.4,
        opacity: 0.55,
        fillColor: color,
        fillOpacity: 0.1,
        interactive: false,
      }).addTo(grp);

      const icon = L.divIcon({
        className: 'tw-stn-hit-wrap',
        iconSize: [78, 32],
        iconAnchor: [39, 16],
        popupAnchor: [0, -10],
        html: buildVectorPinHtml({
          type: 'earthquake',
          bg: color,
          pulse: idx === 0 || eq.magnitude >= 4.5,
          label: `M${eq.magnitude}`,
        }),
      });
      const m = L.marker([eq.lat, eq.lng], { icon, pane: 'alertPane' }).addTo(grp);
      m.bindPopup(
        `<div style="min-width:215px;">
          <div style="font-size:11px;font-weight:800;color:${color};">${escapeHtml(eq.source)} · ${escapeHtml(eq.eqNo)}</div>
          <div style="font-size:14px;font-weight:800;margin:2px 0;">規模 ${eq.magnitude} · 最大震度 ${escapeHtml(eq.maxIntensity)}</div>
          <div style="font-size:11.5px;color:#334155;">${escapeHtml(eq.locationZh)}</div>
          <div style="font-size:11px;color:#64748b;margin-top:3px;">時間 ${escapeHtml(eq.timeStr)} · 深度 ${eq.depthKm} km</div>
        </div>`
      );
      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        triggerSelectPoi({ layer: 'earthquakes', zh: `M${eq.magnitude} ${eq.locationZh}`, en: `M${eq.magnitude} Earthquake`, ...eq });
      });
    });
  }, [overlays.earthquakes, earthquakes, triggerSelectPoi]);

  // 10. NCDR Alerts, Live News, Traffic Incidents & Water/Power Alerts
  useEffect(() => {
    const ncdrGrp = layerRefs.current.ncdrAlerts;
    const newsGrp = layerRefs.current.liveNews;
    const incGrp = layerRefs.current.trafficIncidents;
    const utilGrp = layerRefs.current.waterPowerAlerts;
    if (!ncdrGrp || !newsGrp || !incGrp || !utilGrp) return;
    ncdrGrp.clearLayers();
    newsGrp.clearLayers();
    incGrp.clearLayers();
    utilGrp.clearLayers();

    if (overlays.ncdr_alerts) {
      (cityLive?.ncdrAlerts || [])
        .filter((a) => a.hasLocation && Number.isFinite(a.lat) && Number.isFinite(a.lng))
        .forEach((a) => {
          const bg = a.dismissed ? '#64748b' : '#d97706';
          const icon = L.divIcon({
            className: 'tw-stn-hit-wrap',
            iconSize: [36, 36],
            iconAnchor: [18, 18],
            popupAnchor: [0, -10],
            html: buildVectorPinHtml({ type: a.dismissed ? 'cleared' : 'alert', bg, size: 28, pulse: !a.dismissed }),
          });
          const m = L.marker([a.lat, a.lng], { icon, pane: 'alertPane' }).addTo(ncdrGrp);
          m.bindPopup(
            `<div style="min-width:215px;">
              <div style="font-size:11px;font-weight:800;color:${bg};">NCDR 災害示警 · ${escapeHtml(a.category)}</div>
              <div style="font-size:13px;font-weight:800;margin:2px 0;">${escapeHtml(a.locationZh)}</div>
              <div style="font-size:11.5px;color:#334155;line-height:1.45;">${escapeHtml(a.summary?.slice(0, 140) || a.title)}</div>
            </div>`
          );
          m.on('click', (e) => {
            L.DomEvent.stopPropagation(e);
            triggerSelectPoi({ layer: 'ncdr_alerts', zh: `${a.category} · ${a.locationZh}`, en: a.title, ...a });
          });
        });
    }

    if (overlays.live_news) {
      (cityLive?.liveNews || [])
        .filter((n) => n.hasLocation && Number.isFinite(n.lat) && Number.isFinite(n.lng))
        .forEach((n) => {
          const bg =
            n.cat === 'earthquake'
              ? '#dc2626'
              : n.cat === 'traffic'
                ? '#ea580c'
                : n.cat === 'weather'
                  ? '#0284c7'
                  : '#4f46e5';
          const icon = L.divIcon({
            className: 'tw-stn-hit-wrap',
            iconSize: [36, 36],
            iconAnchor: [18, 18],
            popupAnchor: [0, -10],
            html: buildVectorPinHtml({ type: 'news', bg, size: 28 }),
          });
          const m = L.marker([n.lat, n.lng], { icon, pane: 'poiBadgePane' }).addTo(newsGrp);
          m.bindPopup(
            `<div style="min-width:220px;">
              <div style="font-size:11px;font-weight:800;color:${bg};">${escapeHtml(n.source)} · ${escapeHtml(n.locationZh)}</div>
              <div style="font-size:13px;font-weight:800;margin:3px 0;line-height:1.35;">${escapeHtml(n.title)}</div>
              <div style="font-size:11px;color:#64748b;">${escapeHtml(n.pubDate || '')}</div>
            </div>`
          );
          m.on('click', (e) => {
            L.DomEvent.stopPropagation(e);
            triggerSelectPoi({ layer: 'live_news', zh: n.title, en: n.title, ...n });
          });
        });
    }

    if (overlays.traffic_incidents) {
      [...(cityLive?.trafficIncidents || []), ...(cityLive?.roadworks || [])].forEach((inc) => {
        if (!Number.isFinite(inc.lat) || !Number.isFinite(inc.lng)) return;
        const isRw = inc.id?.startsWith('rw-');
        const bg = isRw ? '#d97706' : '#dc2626';
        const icon = L.divIcon({
          className: 'tw-stn-hit-wrap',
          iconSize: [36, 36],
          iconAnchor: [18, 18],
          popupAnchor: [0, -10],
          html: buildVectorPinHtml({ type: isRw ? 'roadworks' : 'accident', bg, size: 28, pulse: !isRw }),
        });
        const m = L.marker([inc.lat, inc.lng], { icon, pane: 'alertPane' }).addTo(incGrp);
        m.bindPopup(
          `<div style="min-width:210px;">
            <div style="font-size:11px;font-weight:800;color:${bg};">${isRw ? '道路施工養護' : '道路事故/路況'} · ${escapeHtml(inc.matchedLocation || inc.locationZh || '')}</div>
            <div style="font-size:13px;font-weight:800;margin:2px 0;">${escapeHtml(inc.zh)}</div>
          </div>`
        );
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          triggerSelectPoi({ layer: 'traffic_incidents', ...inc });
        });
      });
    }

    if (overlays.water_power_alerts) {
      (cityLive?.waterSuspensions || []).forEach((w) => {
        if (!Number.isFinite(w.lat)) return;
        const icon = L.divIcon({
          className: 'tw-stn-hit-wrap',
          iconSize: [36, 36],
          iconAnchor: [18, 18],
          popupAnchor: [0, -10],
          html: buildVectorPinHtml({ type: 'water', bg: '#0284c7', size: 28, pulse: true }),
        });
        const m = L.marker([w.lat, w.lng], { icon, pane: 'alertPane' }).addTo(utilGrp);
        m.bindPopup(`<div><b style="color:#0284c7;">停水通知</b><div style="font-weight:700;margin-top:2px;">${escapeHtml(w.zh)}</div></div>`);
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          triggerSelectPoi({ layer: 'water_power_alerts', ...w });
        });
      });
      (cityLive?.powerOutages || []).forEach((p) => {
        if (!Number.isFinite(p.lat)) return;
        const icon = L.divIcon({
          className: 'tw-stn-hit-wrap',
          iconSize: [36, 36],
          iconAnchor: [18, 18],
          popupAnchor: [0, -10],
          html: buildVectorPinHtml({ type: 'power', bg: '#ca8a04', size: 28, pulse: true }),
        });
        const m = L.marker([p.lat, p.lng], { icon, pane: 'alertPane' }).addTo(utilGrp);
        m.bindPopup(`<div><b style="color:#ca8a04;">電力異常/停電</b><div style="font-weight:700;margin-top:2px;">${escapeHtml(p.zh)}</div></div>`);
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          triggerSelectPoi({ layer: 'water_power_alerts', ...p });
        });
      });
    }
  }, [overlays.ncdr_alerts, overlays.live_news, overlays.traffic_incidents, overlays.water_power_alerts, cityLive, triggerSelectPoi]);

  // 11. 22-County Weather & AQI Badges
  useEffect(() => {
    const wxGrp = layerRefs.current.weather;
    const aqiGrp = layerRefs.current.aqi;
    if (!wxGrp || !aqiGrp) return;
    wxGrp.clearLayers();
    aqiGrp.clearLayers();

    if (overlays.weather && liveData?.weatherStations?.length) {
      liveData.weatherStations.forEach((w) => {
        const icon = L.divIcon({
          className: '',
          iconSize: [68, 24],
          iconAnchor: [34, 12],
          html: `<div class="tw-weather-badge">${escapeHtml(w.zh.slice(0, 2))} ${w.temp}°</div>`,
        });
        const m = L.marker([w.lat, w.lng], { icon, pane: 'poiBadgePane' }).addTo(wxGrp);
        m.bindPopup(
          `<div style="min-width:190px;">
            <div style="font-size:13.5px;font-weight:800;">${escapeHtml(w.zh)} 即時氣象</div>
            <div style="font-size:12px;margin-top:4px;">氣溫 <b>${w.temp}°C</b> (體感 ${w.apparentTemp ?? w.temp}°C)</div>
            <div style="font-size:11.5px;color:#475569;">${escapeHtml(wmoCodeLabel(w.weatherCode, 'zh'))} · 濕度 ${w.humidity ?? '—'}% · 雨量 ${w.rain} mm</div>
          </div>`
        );
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          triggerSelectPoi({ layer: 'weather', ...w });
        });
      });
    }

    if (overlays.aqi && liveData?.aqiStations?.length) {
      liveData.aqiStations.forEach((a) => {
        const st = getAqiBadgeStyle(a.aqi);
        const icon = L.divIcon({
          className: '',
          iconSize: [52, 22],
          iconAnchor: [26, 11],
          html: `<div class="tw-aqi-badge" style="background:${st.dot};color:#fff;">AQI ${a.aqi}</div>`,
        });
        const m = L.marker([a.lat, a.lng], { icon, pane: 'poiBadgePane' }).addTo(aqiGrp);
        m.bindPopup(
          `<div style="min-width:190px;">
            <div style="font-size:11px;font-weight:800;color:${st.color};">空氣品質 ${escapeHtml(st.zh)}</div>
            <div style="font-size:13.5px;font-weight:800;">${escapeHtml(a.zh)}</div>
            <div style="font-size:12px;margin-top:4px;">US AQI <b>${a.aqi}</b> · PM2.5 <b>${a.pm25 ?? '—'}</b> μg/m³</div>
          </div>`
        );
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          triggerSelectPoi({ layer: 'aqi', ...a });
        });
      });
    }
  }, [overlays.weather, overlays.aqi, liveData, triggerSelectPoi]);

  // 12. Taipei YouBike 2.0 & Live Carparks (Viewport-culled pins >= z13/z14)
  useEffect(() => {
    const ybGrp = layerRefs.current.youbike;
    const cpGrp = layerRefs.current.carparks;
    if (!ybGrp || !cpGrp) return;
    ybGrp.clearLayers();
    cpGrp.clearLayers();

    const bounds = mapRef.current?.getBounds?.()?.pad(0.2);

    if (overlays.youbike && liveData?.youbikeStations?.length) {
      const showPins = zoomLevel >= 14;
      liveData.youbikeStations.forEach((yb) => {
        if (bounds && !bounds.contains([yb.lat, yb.lng])) return;
        const color = yb.bikes === 0 ? '#dc2626' : yb.bikes <= 4 ? '#ea580c' : '#16a34a';
        const marker = showPins
          ? L.marker([yb.lat, yb.lng], {
              pane: 'poiBadgePane',
              icon: L.divIcon({
                className: 'tw-stn-hit-wrap',
                iconSize: [58, 32],
                iconAnchor: [29, 16],
                popupAnchor: [0, -10],
                html: buildVectorPinHtml({ type: 'youbike', bg: color, label: `${yb.bikes}` }),
              }),
            }).addTo(ybGrp)
          : addTappableDot([yb.lat, yb.lng], {
              pane: 'poiDotPane',
              radius: 6,
              color: '#ffffff',
              weight: 1.6,
              fillColor: color,
              fillOpacity: 0.9,
              hitRadius: 15,
            }, ybGrp);

        marker.bindPopup(
          `<div style="min-width:200px;">
            <div style="font-size:11px;font-weight:800;color:${color};">YouBike 2.0 · ${escapeHtml(yb.area)}</div>
            <div style="font-size:13.5px;font-weight:800;margin:2px 0;">${escapeHtml(yb.zh)}</div>
            <div style="font-size:12px;">可借車輛：<b>${yb.bikes}</b> 輛 · 可還空位：<b>${yb.docks}</b> 格</div>
            <div style="font-size:11px;color:#64748b;margin-top:2px;">${escapeHtml(yb.address)}</div>
          </div>`
        );
        marker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          triggerSelectPoi({ layer: 'youbike', ...yb });
        });
      });
    }

    if (overlays.carparks && liveData?.carparks?.length) {
      const showPins = zoomLevel >= 13;
      liveData.carparks.forEach((cp) => {
        if (bounds && !bounds.contains([cp.lat, cp.lng])) return;
        const color = cp.vacancy === 0 ? '#dc2626' : cp.vacancy <= 10 ? '#ea580c' : '#0284c7';
        const marker = showPins
          ? L.marker([cp.lat, cp.lng], {
              pane: 'poiBadgePane',
              icon: L.divIcon({
                className: 'tw-stn-hit-wrap',
                iconSize: [62, 32],
                iconAnchor: [31, 16],
                popupAnchor: [0, -10],
                html: buildVectorPinHtml({ type: 'carpark', bg: color, label: `${cp.vacancy}` }),
              }),
            }).addTo(cpGrp)
          : addTappableDot([cp.lat, cp.lng], {
              pane: 'poiDotPane',
              radius: 6.5,
              color: '#ffffff',
              weight: 1.6,
              fillColor: color,
              fillOpacity: 0.9,
              hitRadius: 15,
            }, cpGrp);

        marker.bindPopup(
          `<div style="min-width:205px;">
            <div style="font-size:11px;font-weight:800;color:${color};">台北市即時停車場 · ${escapeHtml(cp.area)}</div>
            <div style="font-size:13.5px;font-weight:800;margin:2px 0;">${escapeHtml(cp.zh)}</div>
            <div style="font-size:12px;">剩餘小型車位：<b>${cp.vacancy}</b> / 總 ${cp.totalcar || '—'} 格</div>
            <div style="font-size:11px;color:#64748b;margin-top:2px;">${escapeHtml(cp.address)}</div>
          </div>`
        );
        marker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          triggerSelectPoi({ layer: 'carparks', ...cp });
        });
      });
    }
  }, [overlays.youbike, overlays.carparks, liveData, zoomLevel, viewportTick, triggerSelectPoi]);

  // 13. Curated Core Taiwan POI Layers (all vector SVG pins)
  useEffect(() => {
    const renderPoiLayer = (key, enabled, items, glyph, bg, subFn) => {
      const grp = layerRefs.current[key];
      if (!grp) return;
      grp.clearLayers();
      if (!enabled) return;

      items.forEach((it) => {
        const lat = it.lat ?? it.center?.[0];
        const lng = it.lng ?? it.center?.[1];
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
        const icon = L.divIcon({
          className: 'tw-stn-hit-wrap',
          iconSize: [38, 38],
          iconAnchor: [19, 19],
          popupAnchor: [0, -10],
          html: buildVectorPinHtml({ type: glyph, bg, size: 28 }),
        });
        const m = L.marker([lat, lng], { icon, pane: 'poiBadgePane' }).addTo(grp);
        const zh = it.zh || it.name_zh;
        const en = it.en || it.name_en || zh;
        const sub = subFn ? subFn(it) : '';
        m.bindPopup(
          `<div style="min-width:195px;">
            <div style="font-size:13.5px;font-weight:800;">${escapeHtml(zh)}</div>
            <div style="font-size:11px;color:#64748b;">${escapeHtml(en)}</div>
            ${sub ? `<div style="font-size:11.5px;color:#334155;margin-top:4px;">${escapeHtml(sub)}</div>` : ''}
          </div>`
        );
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          triggerSelectPoi({ layer: it._layer || key, zh, en, lat, lng, ...it });
        });
      });
    };

    renderPoiLayer('reservoirs', overlays.reservoirs, TW_RESERVOIRS, 'reservoir', '#0284c7', (r) => `${r.river} · 有效蓄水量 ${r.capacityWanM3.toLocaleString()} 萬m³`);
    renderPoiLayer('powerPlants', overlays.power_plants, TW_POWER_PLANTS, 'power', '#ca8a04', (p) => `${p.fuel} · 裝置容量 ${p.capacityMw.toLocaleString()} MW`);
    renderPoiLayer('hospitals', overlays.hospitals, TW_HOSPITALS, 'hospital', '#b91c1c', (h) => `${h.level} · ${h.phone}`);
    renderPoiLayer('airports', overlays.airports, TW_AIRPORTS, 'airport', '#0369a1', (a) => `${a.iata} · ${a.kind}`);
    renderPoiLayer('ports', overlays.ports, TW_PORTS, 'port', '#0891b2', (p) => p.routes);
    renderPoiLayer('parks', overlays.national_parks, TW_NATIONAL_PARKS, 'park', '#15803d', (p) => `面積 ${p.areaKm2} km² · ${p.highlights}`);
    renderPoiLayer('peaks', overlays.peaks, TW_BAIYUE_PEAKS, 'peak', '#0f766e', (p) => `海拔 ${p.elevM}m · ${p.diff}`);
    renderPoiLayer('nightMarkets', overlays.night_markets, TW_NIGHT_MARKETS, 'nightmarket', '#db2777', (n) => `${n.open} · ${n.signature}`);
    renderPoiLayer('attractions', overlays.attractions, TW_ATTRACTIONS, 'attraction', '#9333ea', (a) => a.cat);
    renderPoiLayer('universities', overlays.universities, TW_UNIVERSITIES_PARKS, 'university', '#7c3aed', (u) => u.kind);
    renderPoiLayer('energyHubs', overlays.energy_hubs, TW_ENERGY_HUBS, 'fuel', '#ea580c', (e) => e.chargers);
    renderPoiLayer('urbanHubs', overlays.urban_hubs, URBAN_HUBS.map((u) => ({ ...u, _layer: 'urban_hubs' })), 'notice', '#c2410c', (u) => u.tag);
  }, [
    overlays.reservoirs,
    overlays.power_plants,
    overlays.hospitals,
    overlays.airports,
    overlays.ports,
    overlays.national_parks,
    overlays.peaks,
    overlays.night_markets,
    overlays.attractions,
    overlays.universities,
    overlays.energy_hubs,
    overlays.urban_hubs,
    triggerSelectPoi,
  ]);

  // 13b. Viewport-Smart 60fps Dense Taiwan OSM POI Renderer (Schools, Medical, Civic, Fitness, Places, Webcams)
  useEffect(() => {
    const grp = layerRefs.current.osmPois;
    if (!grp) return;
    grp.clearLayers();
    if (!poiPacks || !mapRef.current) return;

    const bounds = mapRef.current.getBounds()?.pad(0.18);
    const north = bounds?.getNorth?.();
    const south = bounds?.getSouth?.();
    const east = bounds?.getEast?.();
    const west = bounds?.getWest?.();

    const drawLayerItems = (layerKey, rawItems, glyph, bg, zhLabel, alwaysPin = false) => {
      if (!rawItems?.length) return;
      const inView = bounds
        ? rawItems.filter(
            (it) =>
              Number.isFinite(it.lat) &&
              Number.isFinite(it.lng) &&
              it.lat >= south &&
              it.lat <= north &&
              it.lng >= west &&
              it.lng <= east
          )
        : rawItems;
      if (!inView.length) return;

      const useVectorPins =
        alwaysPin || (zoomLevel >= 14 && inView.length <= 160) || (zoomLevel >= 12 && inView.length <= 90);

      let shown = inView;
      if (inView.length > 480) {
        const latSpan = Math.max(0.005, (north ?? 26) - (south ?? 21.8));
        const lngSpan = Math.max(0.005, (east ?? 122.2) - (west ?? 118.2));
        const gridN = 24;
        const cells = new Map();
        const itemRichScore = (x) =>
          (x.address ? 2 : 0) +
          (x.phone ? 1 : 0) +
          (x.hours ? 1 : 0) +
          (x.stars || 0) +
          (x.kw ? 2 : 0);

        for (let i = 0; i < inView.length; i++) {
          const it = inView[i];
          const r = Math.min(gridN - 1, Math.max(0, Math.floor(((it.lat - south) / latSpan) * gridN)));
          const c = Math.min(gridN - 1, Math.max(0, Math.floor(((it.lng - west) / lngSpan) * gridN)));
          const ck = r * gridN + c;
          let list = cells.get(ck);
          if (!list) {
            list = [];
            cells.set(ck, list);
          }
          if (list.length < 2) {
            list.push(it);
          } else if (itemRichScore(it) > itemRichScore(list[1])) {
            list[1] = it;
          }
        }
        const sampled = [];
        for (const bucket of cells.values()) {
          for (let j = 0; j < bucket.length; j++) {
            sampled.push(bucket[j]);
            if (sampled.length >= 520) break;
          }
          if (sampled.length >= 520) break;
        }
        shown = sampled;
      }

      shown.forEach((it) => {
        const m = useVectorPins
          ? L.marker([it.lat, it.lng], {
              pane: 'poiBadgePane',
              icon: L.divIcon({
                className: 'tw-stn-hit-wrap',
                iconSize: [36, 36],
                iconAnchor: [18, 18],
                popupAnchor: [0, -10],
                html: buildVectorPinHtml({ type: glyph, bg, size: 28 }),
              }),
            }).addTo(grp)
          : addTappableDot([it.lat, it.lng], {
              pane: 'poiDotPane',
              radius: 6.2,
              color: '#ffffff',
              weight: 1.6,
              fillColor: bg,
              fillOpacity: 0.92,
              hitRadius: 15,
            }, grp);

        const countyZh = it.countyId && COUNTY_BY_ID[it.countyId] ? COUNTY_BY_ID[it.countyId].name_zh : '';
        m.bindPopup(buildPoiPopupSummaryHtml(it, layerKey, bg, zhLabel, countyZh, escapeHtml), {
          maxWidth: 315,
          autoPanPaddingTopLeft: getPopupPanPadding(),
          autoPanPaddingBottomRight: L.point(12, 64),
        });
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          triggerSelectPoi({ layer: layerKey, ...it });
        });
      });
    };

    // Standard OSM pack categories
    OSM_POI_SPECS.forEach((sp) => {
      if (!overlays[sp.key]) return;
      const arr = poiPacks?.[sp.pack]?.[sp.field];
      drawLayerItems(sp.key, arr, sp.glyph, sp.color, sp.zhLabel, Boolean(sp.alwaysPin));
    });

    // Extended Hospitals / Attractions / Peaks merging OSM beyond curated sets
    if (overlays.hospitals && poiPacks.medical?.hospitals?.length) {
      const extraHosp = poiPacks.medical.hospitals.filter(
        (h) => !TW_HOSPITALS.some((c) => Math.abs(c.lat - h.lat) < 0.004 && Math.abs(c.lng - h.lng) < 0.004)
      );
      drawLayerItems('hospitals', extraHosp, 'hospital', '#b91c1c', '醫院', false);
    }
    if (overlays.peaks && poiPacks.fitness?.peaks?.length) {
      const extraPeaks = poiPacks.fitness.peaks.filter(
        (p) => !TW_BAIYUE_PEAKS.some((c) => Math.abs(c.lat - p.lat) < 0.004 && Math.abs(c.lng - p.lng) < 0.004)
      );
      drawLayerItems('peaks', extraPeaks, 'peak', '#0f766e', '台灣山峰', false);
    }
    if (overlays.attractions && poiPacks.places?.attractions?.length) {
      const extraAtt = poiPacks.places.attractions.filter(
        (a) => !TW_ATTRACTIONS.some((c) => Math.abs(c.lat - a.lat) < 0.004 && Math.abs(c.lng - a.lng) < 0.004)
      );
      drawLayerItems('attractions', extraAtt, 'attraction', '#9333ea', '觀光文化景點', false);
    }

    // All Taiwan Schools (filterable by schoolLevelFilter)
    if (overlays.schools && poiPacks.schools?.schools?.length) {
      const schList =
        schoolLevelFilter === 'all'
          ? poiPacks.schools.schools
          : poiPacks.schools.schools.filter((s) => s.level === schoolLevelFilter);
      drawLayerItems('schools', schList, 'school', '#7c3aed', '台灣各級學校', false);
    }
  }, [overlays, poiPacks, schoolLevelFilter, zoomLevel, viewportTick, triggerSelectPoi]);

  // 14. Active Journey Polyline & User GPS Beacon
  useEffect(() => {
    const jGrp = layerRefs.current.journey;
    const uGrp = layerRefs.current.userGps;
    if (!jGrp || !uGrp) return;
    jGrp.clearLayers();
    uGrp.clearLayers();

    if (activeJourneyOverlay?.polyline?.length >= 2) {
      L.polyline(activeJourneyOverlay.polyline, {
        pane: 'journeyPane',
        interactive: false,
        smoothFactor: 0.2,
        color: '#ffffff',
        weight: 8,
        opacity: 0.9,
      }).addTo(jGrp);
      L.polyline(activeJourneyOverlay.polyline, {
        pane: 'journeyPane',
        interactive: false,
        smoothFactor: 0.25,
        color: '#0b5cab',
        weight: 4.5,
        opacity: 0.95,
      }).addTo(jGrp);
      const start = activeJourneyOverlay.polyline[0];
      const end = activeJourneyOverlay.polyline[activeJourneyOverlay.polyline.length - 1];
      L.circleMarker(start, { pane: 'journeyPane', interactive: false, radius: 7, color: '#ffffff', weight: 2, fillColor: '#16a34a', fillOpacity: 1 }).addTo(jGrp);
      L.circleMarker(end, { pane: 'journeyPane', interactive: false, radius: 7, color: '#ffffff', weight: 2, fillColor: '#dc2626', fillOpacity: 1 }).addTo(jGrp);
      mapRef.current?.fitBounds(L.latLngBounds(activeJourneyOverlay.polyline), { padding: [44, 44] });
    }

    if (userLocation && Number.isFinite(userLocation.lat)) {
      const icon = L.divIcon({
        className: '',
        iconSize: [20, 20],
        iconAnchor: [10, 10],
        html: '<div class="tw-gps-beacon"></div>',
      });
      L.marker([userLocation.lat, userLocation.lng], { icon, pane: 'alertPane' })
        .bindPopup(`<div class="tw-popup-no-detail"><b>${isZh ? '我的目前位置' : 'My Location'}</b><br/>${userLocation.lat.toFixed(4)}, ${userLocation.lng.toFixed(4)}</div>`)
        .addTo(uGrp);
    }
  }, [activeJourneyOverlay, userLocation, isZh]);

  // 14b. Active Rail Interchange Hub Highlight Halo
  useEffect(() => {
    const grp = layerRefs.current.interchangeHalo;
    if (!grp) return;
    grp.clearLayers();
    if (!activeInterchangeHub || !Number.isFinite(activeInterchangeHub.lat) || !Number.isFinite(activeInterchangeHub.lng)) {
      return;
    }
    L.circleMarker([activeInterchangeHub.lat, activeInterchangeHub.lng], {
      radius: 24,
      color: '#0b5cab',
      weight: 2.5,
      opacity: 0.9,
      fillColor: '#3b82f6',
      fillOpacity: 0.16,
      pane: 'alertHaloPane',
      interactive: false,
    }).addTo(grp);
    L.circleMarker([activeInterchangeHub.lat, activeInterchangeHub.lng], {
      radius: 12,
      color: '#1d4ed8',
      weight: 2,
      opacity: 0.95,
      fillColor: '#f59e0b',
      fillOpacity: 0.28,
      pane: 'alertHaloPane',
      interactive: false,
    }).addTo(grp);
  }, [activeInterchangeHub]);

  // 14c. Active Selected Train Calling Stops & Real Curved Track Route Overlay
  useEffect(() => {
    const grp = layerRefs.current.trainRoute;
    if (!grp) return;
    grp.clearLayers();
    if (!activeTrainDetail?.stops?.length) return;

    const lineClr = activeTrainDetail.color || '#0b5cab';
    const trackGeom = buildRealTrainTrackPolyline(activeTrainDetail, railTracks);
    const fullCoords =
      trackGeom.fullCoords.length >= 2
        ? trackGeom.fullCoords
        : activeTrainDetail.stops
            .filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng))
            .map((s) => [s.lat, s.lng]);

    if (fullCoords.length >= 2) {
      L.polyline(fullCoords, {
        color: '#ffffff',
        weight: 9,
        opacity: 0.88,
        lineCap: 'round',
        lineJoin: 'round',
        smoothFactor: 0.2,
        pane: 'journeyPane',
        interactive: false,
      }).addTo(grp);

      if (trackGeom.passedCoords.length >= 2 && trackGeom.remainingCoords.length >= 2) {
        L.polyline(trackGeom.passedCoords, {
          color: lineClr,
          weight: 4.5,
          opacity: 0.48,
          lineCap: 'round',
          lineJoin: 'round',
          smoothFactor: 0.2,
          pane: 'journeyPane',
          interactive: false,
        }).addTo(grp);
        L.polyline(trackGeom.remainingCoords, {
          color: lineClr,
          weight: 5,
          opacity: 0.98,
          lineCap: 'round',
          lineJoin: 'round',
          smoothFactor: 0.2,
          pane: 'journeyPane',
          interactive: false,
        }).addTo(grp);
      } else {
        L.polyline(fullCoords, {
          color: lineClr,
          weight: 4.8,
          opacity: 0.96,
          lineCap: 'round',
          lineJoin: 'round',
          smoothFactor: 0.2,
          pane: 'journeyPane',
          interactive: false,
        }).addTo(grp);
      }
    }

    activeTrainDetail.stops.forEach((st) => {
      if (!Number.isFinite(st.lat) || !Number.isFinite(st.lng)) return;
      const isActive =
        st.status === 'current' || st.status === 'arriving' || st.status === 'next' || st.isFocused;
      const isPrev = st.status === 'prev';
      const isPassed = st.status === 'passed';
      const dotPx = isActive ? 16 : isPrev ? 14 : isPassed ? 11 : 12;
      const borderPx = isActive ? 3 : isPrev ? 2.5 : isPassed ? 2 : 2.2;
      const fillClr = isActive ? '#22c55e' : isPrev ? '#f59e0b' : isPassed ? '#cbd5e1' : '#ffffff';
      const icon = L.divIcon({
        className: 'tw-stn-hit-wrap',
        iconSize: [36, 36],
        iconAnchor: [18, 18],
        popupAnchor: [0, -10],
        html: `<div class="tw-stop-hit"><span class="tw-stop-dot" style="width:${dotPx}px;height:${dotPx}px;background:${fillClr};border:${borderPx}px solid ${lineClr};"></span></div>`,
      });
      L.marker([st.lat, st.lng], {
        icon,
        pane: 'journeyPane',
        zIndexOffset: isActive ? 400 : isPrev ? 300 : 100,
      })
        .bindTooltip(
          `<b>${escapeHtml(st.nameZh)}</b> · ${escapeHtml(st.depTime)} (${escapeHtml(st.platform || st.trackShort)})`,
          { direction: 'top', offset: [0, -10] }
        )
        .addTo(grp);
    });
  }, [activeTrainDetail, railTracks]);

  // 15. Active Taiwan Bus Route Map, Ordered Stops & Live Buses
  useEffect(() => {
    const grp = layerRefs.current.busRoute;
    const map = mapRef.current;
    if (!grp || !map) return;
    grp.clearLayers();
    if (!activeBusRoute) return;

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

    // Draw inactive direction as subtle dashed reference geometry
    if (inactiveObj?.sh?.length) {
      inactiveObj.sh.forEach((enc) => {
        const pts = decodePolylinePoints(enc);
        if (pts.length >= 2) {
          L.polyline(pts, {
            pane: 'busRoutePane',
            interactive: false,
            color: '#94a3b8',
            weight: 3,
            opacity: 0.45,
            dashArray: '6, 6',
          }).addTo(grp);
        }
      });
    }

    // Draw active direction road-following polyline with white casing
    const shapes = activeObj?.sh || [];
    shapes.forEach((enc) => {
      const pts = decodePolylinePoints(enc);
      if (pts.length >= 2) {
        L.polyline(pts, {
          pane: 'busRoutePane',
          interactive: false,
          smoothFactor: 0.2,
          color: '#ffffff',
          weight: 8.5,
          opacity: 0.94,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(grp);
        L.polyline(pts, {
          pane: 'busRoutePane',
          interactive: false,
          smoothFactor: 0.25,
          color: strokeColor,
          weight: 4.5,
          opacity: 0.97,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(grp);
      }
    });

    const stops = activeObj?.s || [];
    const schedInfo = computeBusScheduleView(activeBusRoute, effDir);
    stops.forEach((st, idx) => {
      const name = st[0];
      const lat = st[1];
      const lng = st[2];
      const stopId = st[3] != null ? String(st[3]) : null;
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

      const isFirst = idx === 0;
      const isLast = idx === stops.length - 1;
      const isFocused = focusedBusStopIdx === idx;
      const liveEst = stopId && activeBusLiveData?.estByStopId?.[stopId];
      const sec = liveEst ? liveEst.sec : schedInfo.estimatedStopSec[idx];
      const eta = formatEtaSec(sec, isZh);

      const popupHtml = `<div class="tw-popup-no-detail" style="min-width:205px;font-family:Inter,'Noto Sans TC',sans-serif;">
        <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;">
          <span style="background:${strokeColor};color:#fff;padding:1px 7px;border-radius:6px;font-size:11px;font-weight:800;">${escapeHtml(activeBusRoute.ref)}</span>
          <span style="font-size:11px;font-weight:700;color:#64748b;">#${idx + 1} / ${stops.length} · ${effDir === 1 ? '返程' : '去程'}</span>
        </div>
        <div style="font-size:13.5px;font-weight:800;color:#0f172a;">${escapeHtml(name)}</div>
        <div style="font-size:11.5px;margin-top:4px;color:${liveEst ? '#047857' : '#334155'};font-weight:700;">
          ${liveEst ? '📡 即時預估到站：' : '🕒 時刻表推估：'}${escapeHtml(eta.text)}
        </div>
        <div style="font-size:10.5px;color:#64748b;margin-top:2px;">首末班 ${escapeHtml(schedInfo.firstBus)} – ${escapeHtml(schedInfo.lastBus)}</div>
      </div>`;

      let marker;
      if (isFirst || isLast) {
        const badgeBg = isFirst ? '#16a34a' : '#dc2626';
        const tagText = isFirst ? (isZh ? `起 · ${name}` : name) : (isZh ? `訖 · ${name}` : name);
        const shortTag = tagText.length > 10 ? `${tagText.slice(0, 9)}…` : tagText;
        marker = L.marker([lat, lng], {
          pane: 'busStopPane',
          icon: L.divIcon({
            className: 'tw-stn-hit-wrap',
            iconSize: [108, 34],
            iconAnchor: [54, 17],
            popupAnchor: [0, -10],
            html: buildVectorPinHtml({ type: 'bus', bg: badgeBg, label: escapeHtml(shortTag) }),
          }),
        }).addTo(grp);
      } else {
        const dotPx = isFocused ? 18 : 13;
        const borderClr = isFocused ? '#facc15' : '#ffffff';
        const borderPx = isFocused ? 3 : 2.2;
        const fillClr = isFocused ? '#0f172a' : strokeColor;
        marker = L.marker([lat, lng], {
          pane: 'busStopPane',
          zIndexOffset: isFocused ? 500 : 50,
          icon: L.divIcon({
            className: 'tw-stn-hit-wrap',
            iconSize: [36, 36],
            iconAnchor: [18, 18],
            popupAnchor: [0, -10],
            html: `<div class="tw-stop-hit"><span class="tw-stop-dot" style="width:${dotPx}px;height:${dotPx}px;background:${fillClr};border:${borderPx}px solid ${borderClr};"></span></div>`,
          }),
        }).addTo(grp);
      }
      marker.bindPopup(popupHtml);
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        callbacksRef.current.onSelectBusStop?.(idx);
      });
      if (isFocused) {
        marker.openPopup();
      }
    });

    // Plot real GPS vehicles (Taipei/NTPC) or schedule-synchronized active vehicle pins
    const realBuses = (activeBusLiveData?.buses || []).filter(
      (b) => b.goBack === effDir || b.goBack === 2
    );
    const busList = realBuses.length ? realBuses : schedInfo.estimatedBuses;
    busList.forEach((b) => {
      if (!Number.isFinite(b.lat) || !Number.isFinite(b.lng)) return;
      const icon = L.divIcon({
        className: 'tw-stn-hit-wrap',
        iconSize: [96, 32],
        iconAnchor: [48, 16],
        popupAnchor: [0, -10],
        html: buildVectorPinHtml({
          type: 'bus',
          bg: b.isRealLive ? '#15803d' : '#0b5cab',
          pulse: Boolean(b.isRealLive),
          label: escapeHtml(String(b.plate || 'BUS')),
        }),
      });
      const bm = L.marker([b.lat, b.lng], { icon, pane: 'busLivePane' }).addTo(grp);
      bm.bindPopup(
        `<div class="tw-popup-no-detail" style="min-width:190px;">
          <div style="font-size:11px;font-weight:800;color:${b.isRealLive ? '#15803d' : '#0b5cab'};">
            ${b.isRealLive ? '📡 公車即時 GPS 動態' : '🕒 依時刻表推估車次'}
          </div>
          <div style="font-size:13.5px;font-weight:800;margin:2px 0;">${escapeHtml(activeBusRoute.ref)} · ${escapeHtml(b.plate)}</div>
          <div style="font-size:11px;color:#475569;">${b.stopName ? `目前位置：${escapeHtml(b.stopName)}` : b.speed > 0 ? `車速約 ${Math.round(b.speed)} km/h` : '行駛執勤中'}</div>
        </div>`
      );
      bm.on('click', (e) => L.DomEvent.stopPropagation(e));
    });
  }, [activeBusRoute, activeBusDir, activeBusLiveData, focusedBusStopIdx, isZh]);

  // Fit bounds when a bus route or its direction is switched
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !activeBusRoute) return;
    const hasBack = Boolean(activeBusRoute.back?.s?.length || activeBusRoute.back?.sh?.length);
    const effDir = activeBusDir === 1 && hasBack ? 1 : 0;
    const activeObj = effDir === 1 ? activeBusRoute.back : activeBusRoute.go;
    const pts = [];
    (activeObj?.sh || []).forEach((enc) => {
      decodePolylinePoints(enc).forEach((p) => pts.push(p));
    });
    if (pts.length < 2) {
      (activeObj?.s || []).forEach((st) => pts.push([st[1], st[2]]));
    }
    if (pts.length >= 2) {
      map.fitBounds(L.latLngBounds(pts), { padding: [52, 52], maxZoom: 15 });
    }
  }, [activeBusRoute?.id, activeBusDir, busFitTick, activeBusRoute]);

  const measureKm = useMemo(() => {
    let total = 0;
    for (let i = 1; i < measurePts.length; i++) {
      total += haversineKm(measurePts[i - 1], measurePts[i]);
    }
    return total;
  }, [measurePts]);

  const activeMetricMeta = METRIC_BY_ID[activeMetric];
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

  const sheetStageClass =
    hasActiveSheet === 'expanded'
      ? 'has-mobile-sheet'
      : hasActiveSheet === 'peek'
        ? 'has-mobile-sheet-peek'
        : '';

  return (
    <div className={`map-stage ${sheetStageClass}`}>
      <div ref={mapElRef} className="leaflet-container" />

      {/* Clean Single-Row Floating Map Action Bar */}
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

        {onChangeMapMode && (
          <div className="map-mode-switch hud-card" role="group" aria-label={isZh ? '切換 2D 與 3D 地圖' : 'Map Dimension Switch'}>
            <button
              id="btn-mode-2d"
              type="button"
              className="map-mode-btn active"
              aria-pressed="true"
              title={isZh ? '目前為 2D 平面地圖 (Leaflet)' : '2D Map Active'}
            >
              <MapIcon size={13} />
              <span>2D</span>
            </button>
            <button
              id="btn-mode-3d"
              type="button"
              className="map-mode-btn"
              onClick={() => onChangeMapMode('3d')}
              title={isZh ? '切換至 3D 立體地形與建築視覺化地圖' : 'Switch to 3D Terrain & Buildings Map'}
            >
              <Box size={13} />
              <span>{isZh ? '3D 立體' : '3D'}</span>
            </button>
          </div>
        )}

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
          onClick={onResetView}
          title={isZh ? '縮放至台灣全島視野' : 'Reset Taiwan View'}
        >
          <Maximize2 size={14} />
          <span>{isZh ? '全台' : 'Taiwan'}</span>
        </button>

        <button
          type="button"
          className={`btn btn-sm hud-card desktop-only-tool ${overlays.highways ? 'btn-primary' : ''}`}
          onClick={() => onToggleOverlay?.('highways')}
          title={isZh ? '切換 54 段國道/隧道/大橋實時路況線' : 'Toggle 54 Highway Corridors'}
        >
          <Compass size={14} />
          <span>{isZh ? '國道路況' : 'Highways'}</span>
        </button>

        <button
          type="button"
          className={`btn btn-sm hud-card desktop-only-tool ${overlays.radar ? 'btn-primary' : ''}`}
          onClick={() => onToggleOverlay?.('radar')}
          title={isZh ? '疊加中央氣象署即時降雨雷達回波' : 'Toggle CWA Radar Overlay'}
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
          title={isZh ? '點擊地圖測量兩點直線距離' : 'Measure distance on map'}
        >
          <Ruler size={14} />
          <span>
            {measureMode
              ? `${measureKm.toFixed(1)} km`
              : isZh
                ? '測距'
                : 'Measure'}
          </span>
        </button>
      </div>

      {/* Stacked Sleek On-Map Rail Selector, Highway Bar, ETC Strip, Future Infra Bar & Active Bus HUD */}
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
                title={isZh ? '切換全台 326 座 ETC 門架圖層' : 'Toggle ETC Gantries'}
              >
                {isZh ? 'ETC門架' : 'ETC'}
              </button>
              <button
                type="button"
                className={`trunk-shield-btn ${overlays.traffic_cctv ? 'all-active' : ''}`}
                onClick={() => onToggleOverlay?.('traffic_cctv')}
                title={isZh ? '切換全台國道與景區即時影像' : 'Toggle Highway CCTV'}
              >
                {isZh ? 'CCTV影像' : 'CCTV'}
              </button>
            </div>
          )}

          {overlays.etc_gantries && (
            <div className="trunk-selector-bar">
              <span style={{ fontSize: 10.5, fontWeight: 800, color: '#0b5cab', padding: '0 4px', whiteSpace: 'nowrap' }}>
                💳 {isZh ? 'ETC 門架分類' : 'ETC Class'}
              </span>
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
                    <span
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: '50%',
                        background: active ? '#ffffff' : grp.color,
                      }}
                    />
                    <span>{isZh ? grp.shortZh : grp.en}</span>
                  </button>
                );
              })}
            </div>
          )}

          {activeBusRoute && (
            <div className="trunk-selector-bar">
              <span
                className="bus-route-badge"
                style={{ background: activeBusRoute.col || '#0284c7', fontSize: 10.5, padding: '1px 7px' }}
              >
                🚌 {activeBusRoute.ref}
              </span>
              <span style={{ fontSize: 11, fontWeight: 800, color: '#0f172a', whiteSpace: 'nowrap' }}>
                {activeBusRoute.o} ⇄ {activeBusRoute.d}
              </span>
              <button
                type="button"
                className={`trunk-shield-btn ${activeBusDir === 0 ? 'all-active' : ''}`}
                onClick={() => onChangeBusDir?.(0)}
              >
                {isZh ? '去程' : 'Go'}
              </button>
              {(activeBusRoute.back?.s?.length || activeBusRoute.back?.sh?.length) && (
                <button
                  type="button"
                  className={`trunk-shield-btn ${activeBusDir === 1 ? 'all-active' : ''}`}
                  onClick={() => onChangeBusDir?.(1)}
                >
                  {isZh ? '返程' : 'Ret'}
                </button>
              )}
              <button
                type="button"
                className="trunk-shield-btn"
                onClick={onOpenBusDrawer}
                style={{ color: '#0b5cab', borderColor: '#93c5fd', background: '#eff6ff' }}
              >
                {isZh ? '時刻表' : 'Sched'}
              </button>
              <button
                type="button"
                className="trunk-shield-btn"
                onClick={onClearBusRoute}
                style={{ color: '#dc2626', borderColor: '#fecaca', background: '#fef2f2' }}
                title={isZh ? '清除公車路線圖' : 'Clear bus route'}
              >
                ✕
              </button>
            </div>
          )}
          {(overlays.active_faults || overlays.seismic_hazard || overlays.geology) && (
            <div className="trunk-selector-bar hud-card" style={{ gap: 6 }}>
              {(overlays.active_faults || overlays.seismic_hazard) && (
                <>
                  <span style={{ fontSize: 11, fontWeight: 700, color: '#7f1d1d', whiteSpace: 'nowrap', flexShrink: 0 }}>
                    {isZh ? '⛰️ 機率年限' : '⛰️ Horizon'}
                  </span>
                  {[20, 30, 50].map((yr) => {
                    const active = (seismicHorizon || 50) === yr;
                    return (
                      <button
                        key={yr}
                        type="button"
                        className={`pill-btn ${active ? 'active' : ''}`}
                        onClick={() => onChangeSeismicHorizon?.(yr)}
                        style={{
                          padding: '3px 8px',
                          fontSize: 11,
                          flexShrink: 0,
                          whiteSpace: 'nowrap',
                          ...(active ? { background: '#b91c1c', borderColor: '#991b1b', color: '#fff' } : {}),
                        }}
                      >
                        {isZh ? `${yr}年` : `${yr}yr`}
                      </button>
                    );
                  })}
                </>
              )}
              {overlays.geology && geologyGroupFilter && geologyGroupFilter !== 'all' && (
                <button
                  type="button"
                  className="pill-btn active"
                  onClick={() => onChangeGeologyGroupFilter?.('all')}
                  style={{
                    padding: '3px 8px',
                    fontSize: 11,
                    background: '#1e293b',
                    borderColor: '#0f172a',
                    color: '#fff',
                    flexShrink: 0,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {isZh ? '🪨 顯示全部岩層 ✕' : '🪨 All Strata ✕'}
                </button>
              )}
              <button
                type="button"
                className="pill-btn"
                onClick={() =>
                  onOpenSeismicDrawer?.(
                    overlays.geology && !overlays.active_faults && !overlays.seismic_hazard
                      ? 'geology'
                      : overlays.seismic_hazard && !overlays.active_faults
                      ? 'probability'
                      : 'faults'
                  )
                }
                style={{
                  padding: '3px 9px',
                  fontSize: 11,
                  fontWeight: 600,
                  color: '#991b1b',
                  borderColor: '#fecaca',
                  background: '#fff5f5',
                  flexShrink: 0,
                  whiteSpace: 'nowrap',
                }}
              >
                {isZh ? '🏔️ 地質斷層儀表板 ›' : '🏔️ Geology & Faults ›'}
              </button>
            </div>
          )}

          {anyFutureInfraVisible && (
            <div className="trunk-selector-bar hud-card" style={{ gap: 5 }}>
              <span style={{ fontSize: 10.5, fontWeight: 800, color: '#475569', whiteSpace: 'nowrap', flexShrink: 0 }}>
                {isZh ? '淺灰虛線 4類' : 'Future 4-Cat'}
              </span>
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
                      flexShrink: 0,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <span
                      style={{
                        width: 12,
                        height: 0,
                        borderTop: `${cat.stage === 'construction' ? 2.6 : 2}px dashed ${active ? '#e2e8f0' : cat.color}`,
                        display: 'inline-block',
                      }}
                    />
                    <span>{isZh ? cat.zh : cat.shortEn}</span>
                  </button>
                );
              })}
              <button
                type="button"
                className="pill-btn"
                onClick={() => onOpenFutureInfraDrawer?.('all')}
                style={{
                  padding: '3px 9px',
                  fontSize: 11,
                  fontWeight: 700,
                  color: '#334155',
                  borderColor: '#cbd5e1',
                  background: '#f8fafc',
                  flexShrink: 0,
                  whiteSpace: 'nowrap',
                }}
              >
                {isZh ? '總覽清單 ›' : 'Projects ›'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Hover County Quick HUD */}
      {hoveredCounty && (
        <div className="hover-hud hud-card desktop-only-tool">
          <div className="hover-hud-title">
            {isZh ? hoveredCounty.name_zh : hoveredCounty.name_en}
          </div>
          <div className="hover-hud-sub">
            {isZh ? '點擊查看完整縣市即時監察報告' : 'Click for full county profile'}
          </div>
          <div className="hover-hud-metric">
            <span>{isZh ? '即時氣溫 / AQI' : 'Temp / AQI'}</span>
            <b className="num">
              {hoveredCounty.liveTemp != null ? `${hoveredCounty.liveTemp}°C` : '—'} ·{' '}
              {hoveredCounty.liveAqi ?? '—'}
            </b>
          </div>
          {activeMetricMeta && (
            <div className="hover-hud-metric" style={{ marginTop: 4 }}>
              <span>{isZh ? activeMetricMeta.zh : activeMetricMeta.en}</span>
              <b className="num">
                {formatMetricValue(activeMetricMeta, hoveredCounty[activeMetric], lang)}
              </b>
            </div>
          )}
        </div>
      )}

      {/* Unified Collapsible Bottom-Left Map Legend */}
      {(activeMetricMeta || overlays.seismic_hazard || overlays.active_faults || overlays.geology || anyFutureInfraVisible) && (
        <div className={`map-legend hud-card ${legendExpanded ? '' : 'is-collapsed'}`}>
          <button
            type="button"
            className="map-legend-toggle"
            onClick={() => setLegendExpanded((v) => !v)}
            aria-expanded={legendExpanded}
          >
            <span>
              {legendExpanded
                ? isZh
                  ? '圖例說明'
                  : 'Legend'
                : isZh
                  ? '圖例'
                  : 'Legend'}
            </span>
            {legendExpanded ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
          </button>

          {legendExpanded && (
            <div style={{ marginTop: 6 }}>
              {activeMetricMeta && (
                <div style={{ marginBottom: overlays.seismic_hazard || overlays.active_faults || overlays.geology || anyFutureInfraVisible ? 8 : 0 }}>
                  <div className="legend-title">{isZh ? activeMetricMeta.zh : activeMetricMeta.en}</div>
                  <div className="legend-ramp">
                    {[0, 0.25, 0.5, 0.75, 1].map((t) => (
                      <span
                        key={t}
                        style={{
                          background: getChoroplethColor(
                            metricStats.min + t * (metricStats.max - metricStats.min),
                            metricStats.min,
                            metricStats.max,
                            activeMetric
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

              {!activeMetricMeta && overlays.seismic_hazard && (
                <div style={{ marginBottom: overlays.active_faults || overlays.geology || anyFutureInfraVisible ? 8 : 0 }}>
                  <div className="legend-title" style={{ marginBottom: 4 }}>
                    {isZh ? '⚠️ 未來50年震度6弱機率 (TEM)' : '⚠️ 50-Yr Intensity 6-Weak Prob'}
                  </div>
                  <div className="legend-ramp">
                    <span style={{ background: '#f1f5f9' }} />
                    <span style={{ background: '#fef9c3' }} />
                    <span style={{ background: '#fde047' }} />
                    <span style={{ background: '#f59e0b' }} />
                    <span style={{ background: '#ea580c' }} />
                    <span style={{ background: '#dc2626' }} />
                  </div>
                  <div className="legend-labels num">
                    <span>&lt;8%</span>
                    <span>15–34%</span>
                    <span>≥45%</span>
                  </div>
                </div>
              )}

              {!activeMetricMeta && overlays.active_faults && (
                <div style={{ marginBottom: overlays.geology || anyFutureInfraVisible ? 8 : 0 }}>
                  <div className="legend-title" style={{ marginBottom: 4 }}>
                    {isZh ? `⛰️ 活動斷層 (${seismicHorizon || 50}年發震機率)` : `⛰️ Active Faults (${seismicHorizon || 50}y)`}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, fontSize: 10 }}>
                    {[
                      { c: '#7f1d1d', l: '≥30%' },
                      { c: '#c026d3', l: '15–29%' },
                      { c: '#e11d48', l: '5–14%' },
                      { c: '#ea580c', l: '1–4%' },
                      { c: '#d97706', l: '<1%' },
                      { c: '#64748b', l: isZh ? '待納入' : 'TBD' },
                    ].map((item) => (
                      <span key={item.l} style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#334155', fontWeight: 600 }}>
                        <span style={{ width: 10, height: 3, borderRadius: 2, background: item.c, display: 'inline-block' }} />
                        {item.l}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {!activeMetricMeta && overlays.geology && (
                <div style={{ marginBottom: anyFutureInfraVisible ? 8 : 0 }}>
                  <div className="legend-title" style={{ marginBottom: 4 }}>
                    {isZh ? '🪨 台灣地質分區 (1:25萬)' : '🪨 Taiwan Geology (1:250K)'}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '3px 6px', fontSize: 10 }}>
                    {[
                      { c: '#fef08a', l: isZh ? '現代沖積層' : 'Alluvium' },
                      { c: '#fdba74', l: isZh ? '台地堆積' : 'Terrace' },
                      { c: '#fcd34d', l: isZh ? '上新更新世' : 'Plio-Pleist.' },
                      { c: '#86efac', l: isZh ? '中新世岩層' : 'Miocene' },
                      { c: '#67e8f9', l: isZh ? '古近紀板岩' : 'Slate' },
                      { c: '#c4b5fd', l: isZh ? '大南澳變質' : 'Metamorphic' },
                      { c: '#fda4af', l: isZh ? '火山岩類' : 'Volcanic' },
                      { c: '#94a3b8', l: isZh ? '蛇綠/混同岩' : 'Ophiolite' },
                    ].map((g) => (
                      <span key={g.l} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#334155', whiteSpace: 'nowrap' }}>
                        <span style={{ width: 9, height: 9, borderRadius: 2, background: g.c, border: '1px solid rgba(15,23,42,0.2)', flexShrink: 0 }} />
                        {g.l}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {anyFutureInfraVisible && (
                <div>
                  <div className="legend-title" style={{ marginBottom: 4 }}>
                    {isZh ? '興建中・規劃中鐵路與道路 (淺灰虛線)' : 'Future Rail & Roads (Light-Gray Dashed)'}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 8px', fontSize: 10 }}>
                    {FUTURE_INFRA_CATEGORIES.filter((cat) => overlays[cat.id]).map((cat) => (
                      <span key={cat.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#334155', fontWeight: 600, whiteSpace: 'nowrap' }}>
                        <span
                          style={{
                            width: 16,
                            height: 0,
                            borderTop: `${cat.stage === 'construction' ? 2.8 : 2}px dashed ${cat.color}`,
                            display: 'inline-block',
                            flexShrink: 0,
                          }}
                        />
                        {isZh ? cat.zh : cat.shortEn}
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
