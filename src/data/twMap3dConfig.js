// Open-Source 3D Map Configuration for 台脈通 TW Pulse (MapLibre GL JS + AWS Terrarium DEM + OpenFreeMap + NLSC)
// Zero API keys required — 100% open-source / public tile & elevation services with CORS enabled.

export const AWS_TERRARIUM_DEM_TILES = [
  'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
];

export const OPENFREEMAP_PLANET_URL = 'https://tiles.openfreemap.org/planet';

export const OPENFREEMAP_STYLE_URLS = {
  liberty: 'https://tiles.openfreemap.org/styles/liberty',
  dark: 'https://tiles.openfreemap.org/styles/dark',
};

export const NLSC_3D_TILES = {
  emap: 'https://wmts.nlsc.gov.tw/wmts/EMAP/default/GoogleMapsCompatible/{z}/{y}/{x}',
  emapLight: 'https://wmts.nlsc.gov.tw/wmts/EMAP2/default/GoogleMapsCompatible/{z}/{y}/{x}',
  topo: 'https://wmts.nlsc.gov.tw/wmts/EMAP5/default/GoogleMapsCompatible/{z}/{y}/{x}',
  photo: 'https://wmts.nlsc.gov.tw/wmts/PHOTO2/default/GoogleMapsCompatible/{z}/{y}/{x}',
  esriImagery:
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  osm: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
};

export const MAP_3D_STYLES = [
  {
    id: 'satellite_3d',
    zh: '3D 衛星實景',
    en: '3D Satellite',
    shortZh: '衛星',
    shortEn: 'Sat',
    descZh: 'NLSC 正射航照＋Esri 衛星＋AWS DEM 地形',
    descEn: 'NLSC/Esri imagery draped over 3D terrain',
    theme: 'dark',
    swatch: 'linear-gradient(135deg, #14532d 0%, #0f766e 50%, #0c4a6e 100%)',
  },
  {
    id: 'liberty_3d',
    zh: '3D 開放城市',
    en: '3D Open City',
    shortZh: '開放城市',
    shortEn: 'City',
    descZh: 'OpenFreeMap 開源向量圖＋真實 3D 建築',
    descEn: 'OpenFreeMap vector map + 3D buildings',
    theme: 'light',
    swatch: 'linear-gradient(135deg, #e0f2fe 0%, #bbf7d0 55%, #fde68a 100%)',
  },
  {
    id: 'nlsc_emap_3d',
    zh: '3D 國土電子',
    en: '3D NLSC Map',
    shortZh: '國土電子',
    shortEn: 'NLSC',
    descZh: '內政部台灣通用電子地圖立體地形化',
    descEn: 'Official Taiwan NLSC EMAP on 3D DEM',
    theme: 'light',
    swatch: 'linear-gradient(135deg, #f8fafc 0%, #cbd5e1 55%, #93c5fd 100%)',
  },
  {
    id: 'nlsc_topo_3d',
    zh: '3D 地形暈渲',
    en: '3D Relief Topo',
    shortZh: '地形暈渲',
    shortEn: 'Topo',
    descZh: 'NLSC 地形圖＋WebGL 山影立體稜線',
    descEn: 'NLSC Topo + WebGL directional hillshade',
    theme: 'light',
    swatch: 'linear-gradient(135deg, #d9f99d 0%, #86efac 45%, #b45309 100%)',
  },
  {
    id: 'dark_3d',
    zh: '3D 暗夜雷達',
    en: '3D Night Radar',
    shortZh: '暗夜雷達',
    shortEn: 'Night',
    descZh: 'OpenFreeMap 暗夜向量＋發光 3D 建築與路網',
    descEn: 'Dark vector globe for glowing transit & data',
    theme: 'dark',
    swatch: 'linear-gradient(135deg, #0f172a 0%, #1e293b 55%, #0c6478 100%)',
  },
];

export const VALID_3D_STYLES = MAP_3D_STYLES.map((s) => s.id);

export const MAP_3D_EXAGGERATION_PRESETS = [
  { value: 1.0, zh: '1.0× 真實', en: '1.0× Real' },
  { value: 1.6, zh: '1.6× 標準', en: '1.6× Std' },
  { value: 2.4, zh: '2.4× 立體', en: '2.4× Vivid' },
  { value: 3.2, zh: '3.2× 強調', en: '3.2× Peak' },
];

export const MAP_3D_EXTRUSION_MODES = [
  { id: 'auto', zh: '自動跟隨色塊', en: 'Auto (Follow Metric)' },
  { id: 'seismicProb50', zh: '50年強震潛勢', en: '50y Quake Hazard' },
  { id: 'density', zh: '人口密度', en: 'Pop Density' },
  { id: 'population', zh: '設籍人口數', en: 'Population' },
  { id: 'housingPriceWan', zh: '住宅均價', en: 'Housing Price' },
  { id: 'medianIncome', zh: '家戶所得', en: 'Household Income' },
  { id: 'liveTemp', zh: '即時氣溫', en: 'Live Temp' },
  { id: 'liveAqi', zh: '空氣品質 AQI', en: 'Live AQI' },
  { id: 'off', zh: '關閉 3D 柱體', en: 'Off' },
];

export const MAP_3D_CAMERA_PRESETS = [
  {
    id: 'taiwan_overview',
    zh: '全台立體鳥瞰',
    en: 'Taiwan 3D Overview',
    shortZh: '全台鳥瞰',
    shortEn: 'Taiwan',
    center: [120.96, 23.62],
    zoom: 6.7,
    pitch: 52,
    bearing: -16,
  },
  {
    id: 'taipei_101',
    zh: '台北 101・信義天際線',
    en: 'Taipei 101 Skyline',
    shortZh: '台北101',
    shortEn: 'Taipei 101',
    center: [121.5645, 25.0339],
    zoom: 15.2,
    pitch: 64,
    bearing: -26,
    enableBuildings: true,
  },
  {
    id: 'yushan_peak',
    zh: '玉山主峰 3,952m',
    en: 'Yushan Peak 3,952m',
    shortZh: '玉山主峰',
    shortEn: 'Yushan',
    center: [120.9573, 23.47],
    zoom: 11.8,
    pitch: 68,
    bearing: 34,
    enableTerrain: true,
  },
  {
    id: 'taroko_hualien',
    zh: '太魯閣峽谷・花蓮斷層',
    en: 'Taroko Gorge & Cliffs',
    shortZh: '太魯閣峽谷',
    shortEn: 'Taroko',
    center: [121.56, 24.162],
    zoom: 11.4,
    pitch: 66,
    bearing: -54,
    enableTerrain: true,
  },
  {
    id: 'sun_moon_lake',
    zh: '日月潭・中央山脈',
    en: 'Sun Moon Lake Basin',
    shortZh: '日月潭',
    shortEn: 'Sun Moon',
    center: [120.916, 23.858],
    zoom: 12.1,
    pitch: 62,
    bearing: 46,
    enableTerrain: true,
  },
  {
    id: 'kaohsiung_harbor',
    zh: '高雄港灣・85大樓',
    en: 'Kaohsiung 85 Harbor',
    shortZh: '高雄港85',
    shortEn: 'Kaohsiung',
    center: [120.3, 22.6115],
    zoom: 14.4,
    pitch: 60,
    bearing: 24,
    enableBuildings: true,
  },
  {
    id: 'alishan_forest',
    zh: '阿里山林鐵・高山茶園',
    en: 'Alishan Alpine Rail',
    shortZh: '阿里山',
    shortEn: 'Alishan',
    center: [120.806, 23.51],
    zoom: 12.0,
    pitch: 64,
    bearing: 58,
    enableTerrain: true,
  },
];

export const DEFAULT_MAP_3D_OPTIONS = {
  style3d: 'satellite_3d',
  terrainEnabled: true,
  terrainExaggeration: 1.6,
  buildingsEnabled: true,
  countyExtrusionMode: 'auto',
  skyEnabled: true,
  hillshadeEnabled: true,
  projection: 'mercator',
};

export function leafletToMapLibreZoom(leafletZoom) {
  const z = Number(leafletZoom);
  if (!Number.isFinite(z)) return 6.8;
  return Math.max(4.5, Math.min(18.5, z - 1));
}

export function mapLibreToLeafletZoom(mlZoom) {
  const z = Number(mlZoom);
  if (!Number.isFinite(z)) return 8;
  return Math.max(6, Math.min(19, Math.round(z + 1)));
}

export function buildBuildingExtrusionLayer(isDark = false, visible = true) {
  return {
    id: 'tw-3d-buildings',
    type: 'fill-extrusion',
    source: 'openmaptiles',
    'source-layer': 'building',
    minzoom: 13,
    filter: ['!', ['has', 'hide_3d']],
    layout: {
      visibility: visible ? 'visible' : 'none',
    },
    paint: {
      'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
      'fill-extrusion-height': [
        'interpolate',
        ['linear'],
        ['zoom'],
        13,
        0,
        13.6,
        ['coalesce', ['get', 'render_height'], 12],
      ],
      'fill-extrusion-color': isDark
        ? [
            'interpolate',
            ['linear'],
            ['coalesce', ['get', 'render_height'], 12],
            0,
            '#1e293b',
            30,
            '#334155',
            80,
            '#0e7490',
            180,
            '#06b6d4',
            350,
            '#22d3ee',
            500,
            '#5eead4',
          ]
        : [
            'interpolate',
            ['linear'],
            ['coalesce', ['get', 'render_height'], 12],
            0,
            '#e2e8f0',
            28,
            '#cbd5e1',
            75,
            '#99d5df',
            160,
            '#38bdf8',
            300,
            '#0284c7',
            500,
            '#0c6478',
          ],
      'fill-extrusion-opacity': isDark ? 0.86 : 0.82,
      'fill-extrusion-vertical-gradient': true,
    },
  };
}

export function buildHillshadeLayer(isDark = false, visible = true) {
  return {
    id: 'tw-hillshade',
    type: 'hillshade',
    source: 'tw-hillshade-dem',
    layout: {
      visibility: visible ? 'visible' : 'none',
    },
    paint: {
      'hillshade-exaggeration': isDark ? 0.42 : 0.52,
      'hillshade-shadow-color': isDark ? '#020617' : '#334155',
      'hillshade-highlight-color': isDark ? '#38bdf8' : '#ffffff',
      'hillshade-accent-color': isDark ? '#0c6478' : '#64748b',
    },
  };
}

export function buildSkyConfig(isDark = false) {
  if (isDark) {
    return {
      'sky-color': '#0b132b',
      'sky-horizon-blend': 0.55,
      'horizon-color': '#1b3a57',
      'horizon-fog-blend': 0.65,
      'fog-color': '#0f172a',
      'fog-ground-blend': 0.55,
    };
  }
  return {
    'sky-color': '#3b82c4',
    'sky-horizon-blend': 0.48,
    'horizon-color': '#dbeafe',
    'horizon-fog-blend': 0.55,
    'fog-color': '#e2eef8',
    'fog-ground-blend': 0.48,
  };
}

export function buildRaster3DStyle(styleId, { hillshadeEnabled = true, buildingsEnabled = true } = {}) {
  const isSat = styleId === 'satellite_3d';
  const isTopo = styleId === 'nlsc_topo_3d';
  const sources = {
    'tw-terrain-dem': {
      type: 'raster-dem',
      tiles: AWS_TERRARIUM_DEM_TILES,
      encoding: 'terrarium',
      tileSize: 256,
      maxzoom: 15,
      attribution: 'Terrain © AWS Mapzen Terrarium',
    },
    'tw-hillshade-dem': {
      type: 'raster-dem',
      tiles: AWS_TERRARIUM_DEM_TILES,
      encoding: 'terrarium',
      tileSize: 256,
      maxzoom: 15,
    },
    openmaptiles: {
      type: 'vector',
      url: OPENFREEMAP_PLANET_URL,
      attribution: '3D Buildings © OpenFreeMap / OpenStreetMap',
    },
    'tw-underlay': {
      type: 'raster',
      tiles: [isSat ? NLSC_3D_TILES.esriImagery : NLSC_3D_TILES.osm],
      tileSize: 256,
      maxzoom: isSat ? 18 : 19,
      attribution: isSat ? '© Esri World Imagery' : '© OpenStreetMap',
    },
    'tw-nlsc-base': {
      type: 'raster',
      tiles: [
        isSat ? NLSC_3D_TILES.photo : isTopo ? NLSC_3D_TILES.topo : NLSC_3D_TILES.emap,
      ],
      tileSize: 256,
      maxzoom: 19,
      attribution: '© 內政部國土測繪中心 NLSC',
    },
  };

  const layers = [
    {
      id: 'tw-bg',
      type: 'background',
      paint: { 'background-color': isSat ? '#0c1f30' : '#dce7f2' },
    },
    {
      id: 'tw-underlay-layer',
      type: 'raster',
      source: 'tw-underlay',
    },
    {
      id: 'tw-nlsc-base-layer',
      type: 'raster',
      source: 'tw-nlsc-base',
    },
    buildHillshadeLayer(isSat, hillshadeEnabled),
  ];

  if (isSat) {
    sources['tw-nlsc-labels'] = {
      type: 'raster',
      tiles: [NLSC_3D_TILES.emapLight],
      tileSize: 256,
      maxzoom: 19,
    };
    layers.push({
      id: 'tw-nlsc-labels-layer',
      type: 'raster',
      source: 'tw-nlsc-labels',
      paint: { 'raster-opacity': 0.56 },
    });
  }

  layers.push(buildBuildingExtrusionLayer(isSat, buildingsEnabled));

  return {
    version: 8,
    name: `TW Pulse ${styleId}`,
    sources,
    layers,
  };
}
