import { useMemo, useState } from 'react';
import {
  Bus,
  Calendar,
  ChevronDown,
  ChevronRight,
  CloudLightning,
  Compass,
  Footprints,
  GraduationCap,
  HeartPulse,
  Layers,
  MapPin,
  Navigation,
  RotateCcw,
  Search,
  TrainFront,
  X,
} from 'lucide-react';
import { COUNTIES, COUNTY_BY_ID, METRICS, METRIC_BY_ID, REGIONS, URBAN_HUBS } from '../data/twData';
import { RAIL_SYSTEMS } from '../data/twRailData';
import { geocodeTaiwanQuery, searchLocalTaiwanCatalog } from '../services/twLiveApi';

const SCENARIOS = [
  { id: 'overview', zh: '乾淨總覽', en: 'Clean Map', icon: '🗺️' },
  { id: 'transit', zh: '雙鐵四捷', en: 'Live Rail', icon: '🚄' },
  { id: 'lifestyle', zh: '商圈旅宿', en: 'Shop/Stay', icon: '🛍️' },
  { id: 'highways', zh: '國道 ETC', en: 'Hwys & ETC', icon: '💳' },
  { id: 'disaster', zh: '防災氣象', en: 'Disaster/Wx', icon: '🌋' },
  { id: 'seismic', zh: '地質斷層', en: 'Geo/Faults', icon: '🏔️' },
  { id: 'explore', zh: '旅遊步道', en: 'Travel/Trail', icon: '🌿' },
  { id: 'civic', zh: '醫療學校', en: 'Med/School', icon: '🏥' },
];

// Clean 4-Pillar Reorganized Layer Architecture (Zero Clutter)
const OVERLAY_PILLARS = [
  {
    id: 'transport',
    zh: '交通軌道',
    en: 'Transit',
    groups: [
      {
        id: 'rail',
        zh: '軌道運輸與動態列車',
        en: 'Rail & Live Trains',
        defaultOpen: true,
        items: [
          { key: 'thsr', zh: '台灣高鐵 (南港－左營 12 站)', en: 'THSR High Speed Rail', short: '高鐵', dot: '#ea580c' },
          { key: 'tra', zh: '台鐵環島幹線與支線 (244 站)', en: 'TRA All Rail & Branches (244)', short: '台鐵', dot: '#1e3a8a' },
          { key: 'mrt', zh: '都會捷運 (北捷+三鶯/機捷/中捷/高捷)', en: 'Metro (TPE+LB/TY/TXG/KHH)', short: '捷運', dot: '#0070bd' },
          { key: 'lrt', zh: '全台輕軌 (高雄環狀/淡海/安坑)', en: 'Light Rail (KHH/Danhai/Ankeng)', short: '輕軌', dot: '#65a30d' },
          { key: 'scenic_rail', zh: '觀光鐵道 (阿里山林鐵/糖鐵五分車/台車/自行車)', en: 'Scenic, Forest & Sugar Rail (13 Lines)', short: '觀光鐵道', dot: '#b91c1c' },
          { key: 'cable_car', zh: '高空纜車 (貓空/日月潭/九族/烏來/遠雄)', en: 'Cable Cars & Gondolas (5 Lines)', short: '空中纜車', dot: '#7c3aed' },
          { key: 'live_vehicles', zh: '實時動態列車與渡輪圖示', en: 'Live Moving Trains & Ferries', short: '動態列車', dot: '#0f172a', live: true },
        ],
      },
      {
        id: 'highway_etc',
        zh: '國道與 ETC 收費門架',
        en: 'Freeways & ETC',
        defaultOpen: true,
        items: [
          { key: 'highways', zh: '54 段國道/快道/隧道/大橋路況線', en: '54 Live Highway Polylines', short: '國道路況', dot: '#16a34a', live: true },
          { key: 'etc_gantries', zh: '國道 ETC 感應門架分類 (326 座)', en: 'Freeway ETC Gantries (326)', short: 'ETC門架', dot: '#0b5cab' },
          { key: 'traffic_incidents', zh: '道路事故 / 施工 / 封閉通報', en: 'Traffic Incidents & Roadworks', short: '事故施工', dot: '#dc2626', live: true },
          { key: 'traffic_cctv', zh: '國道與風景區即時影像 (36)', en: 'Live Highway Webcams (36)', short: '國道影像', dot: '#334155', live: true },
          { key: 'energy_hubs', zh: '國道服務區 EV 超充樞紐 (16)', en: 'Freeway Service & EV Hubs', short: '服務區', dot: '#ea580c' },
        ],
      },
      {
        id: 'micro_fuel',
        zh: '共享單車・停車・加油充換電',
        en: 'Shared Mobility & Fuel',
        defaultOpen: false,
        items: [
          { key: 'youbike', zh: '台北 YouBike 2.0 實時租借站', en: 'Taipei YouBike 2.0 Live', short: 'YouBike', dot: '#16a34a', live: true },
          { key: 'carparks', zh: '台北市實時空位停車場', en: 'Taipei Live Carparks', short: '停車場', dot: '#0284c7', live: true },
          { key: 'bus_terminals', zh: '國道客運與公車轉運站 (304)', en: 'Bus & Coach Terminals (304)', short: '轉運站', dot: '#2563eb' },
          { key: 'petrol_stations', zh: '全台加油站暨中油油價 (2,370)', en: 'All Petrol Stations (2,370)', short: '加油站', dot: '#f97316' },
          { key: 'ev_chargers', zh: '電動車充電站 / Gogoro 換電 (336)', en: 'EV Chargers & Swaps (336)', short: 'EV充換電', dot: '#10b981' },
        ],
      },
      {
        id: 'air_sea',
        zh: '航空與港灣渡輪',
        en: 'Airports & Ferries',
        defaultOpen: false,
        items: [
          { key: 'airports', zh: '全台機場 (桃園/松山/小港/離島 12)', en: 'Taiwan Airports (12)', short: '機場', dot: '#0369a1' },
          { key: 'ports', zh: '14 座商港 & 13 條離島渡輪海線', en: '14 Ports & 13 Ferry Routes', short: '港口渡輪', dot: '#0891b2' },
        ],
      },
    ],
  },
  {
    id: 'news',
    zh: '防災氣象',
    en: 'Alerts/Wx',
    groups: [
      {
        id: 'disaster_wx',
        zh: '即時災害與氣象監察',
        en: 'Disasters & Weather',
        defaultOpen: true,
        items: [
          { key: 'earthquakes', zh: '即時有感地震 (CWA + USGS)', en: 'Live Earthquakes', short: '地震', dot: '#dc2626', live: true },
          { key: 'ncdr_alerts', zh: 'NCDR 災害示警 & 氣象特報', en: 'NCDR & CWA Warnings', short: '警特報', dot: '#d97706', live: true },
          { key: 'weather', zh: '22 縣市即時氣溫天氣站', en: '22-County Live Weather', short: '氣溫站', dot: '#0b5cab', live: true },
          { key: 'radar', zh: '中央氣象署降雨雷達回波圖', en: 'CWA Live Rainfall Radar', short: '降雨雷達', dot: '#0284c7', live: true },
          { key: 'aqi', zh: '全台空氣品質 (US AQI)', en: 'Taiwan Live Air Quality', short: '空氣品質', dot: '#10b981', live: true },
          { key: 'weather_cams', zh: '全台氣象與風景即時影像 (24)', en: 'Live Scenic & Weather Cams (24)', short: '氣象影像', dot: '#0369a1', live: true },
          { key: 'live_news', zh: '台灣即時新聞地理定位', en: 'Live Geocoded News', short: '即時新聞', dot: '#4f46e5', live: true },
          { key: 'water_power_alerts', zh: '停水 / 停電突發監察通報', en: 'Water & Power Outage Monitor', short: '停水電', dot: '#ca8a04', live: true },
        ],
      },
      {
        id: 'geology_seismic',
        zh: '地質・活動斷層・發震機率',
        en: 'Geology, Faults & Seismic Hazard',
        defaultOpen: true,
        items: [
          { key: 'active_faults', zh: '全台 36 條活動斷層與發震機率 (GSMMA + TEM)', en: '36 Active Faults & Probabilities', short: '斷層', dot: '#e11d48', live: true },
          { key: 'seismic_hazard', zh: '未來 50 年震度 6 弱以上機率面層', en: '50-Yr Intensity 6-Weak Hazard', short: '地震機率', dot: '#ea580c' },
          { key: 'geology', zh: '台灣 1:25 萬地質圖與岩性分區', en: '1:250K Geology & Lithology', short: '地質', dot: '#ca8a04' },
        ],
      },
    ],
  },
  {
    id: 'places',
    zh: '城市景點',
    en: 'Places',
    groups: [
      {
        id: 'shopping_stay',
        zh: '百貨商場・酒店旅宿・美食便利',
        en: 'Malls, Hotels, Dining & Stores',
        defaultOpen: true,
        items: [
          { key: 'malls', zh: '百貨公司與大型購物商場 (458)', en: 'Shopping Malls & Dept. (458)', short: '百貨商場', dot: '#db2777' },
          { key: 'hotels', zh: '酒店飯店、旅宿與民宿 (4,362)', en: 'Hotels & Stays (4,362)', short: '酒店旅宿', dot: '#4f46e5' },
          { key: 'supply_stations', zh: '全台 24h 便利商店 (13,588)', en: 'Convenience Stores (13,588)', short: '便利商店', dot: '#d97706' },
          { key: 'restaurants', zh: '全台餐廳・速食與美食 (25,000)', en: 'Restaurants & Dining (25,000)', short: '餐廳美食', dot: '#ea580c' },
          { key: 'cafes', zh: '咖啡廳・手搖茶飲與烘焙 (10,937)', en: 'Cafes, Tea & Bakeries (10,937)', short: '咖啡茶飲', dot: '#92400e' },
          { key: 'commercial', zh: '全聯 / 好市多超市與商辦 (3,500)', en: 'Supermarkets & Offices (3,500)', short: '超市商辦', dot: '#1d4ed8' },
        ],
      },
      {
        id: 'tourism',
        zh: '觀光地標・夜市與盛事',
        en: 'Tourism & Hubs',
        defaultOpen: false,
        items: [
          { key: 'urban_hubs', zh: '全台 48 個都會生活圈熱點', en: '48 Urban Hub Nodes', short: '生活圈', dot: '#c2410c' },
          { key: 'attractions', zh: '文化古蹟、博物館與景點 (1,800+)', en: 'Landmarks & Museums (1,800+)', short: '觀光景點', dot: '#9333ea' },
          { key: 'night_markets', zh: '全台知名觀光夜市美食 (26)', en: 'Iconic Night Markets (26)', short: '夜市美食', dot: '#db2777' },
          { key: 'events', zh: '台灣大型盛事、演唱會與祭典 (28)', en: 'Major Events & Festivals (28)', short: '大型盛事', dot: '#db2777' },
        ],
      },
      {
        id: 'nature',
        zh: '山林保護區與步道',
        en: 'Parks & Trails',
        defaultOpen: false,
        items: [
          { key: 'national_parks', zh: '國家公園與自然保護區範圍 (177)', en: 'National Parks & Reserves', short: '國家公園', dot: '#15803d' },
          { key: 'trails', zh: '河濱慢跑 / 自行車 / 登山步道 (29)', en: 'Running, Cycling & Hiking Trails', short: '跑步步道', dot: '#ea580c' },
          { key: 'peaks', zh: '台灣百岳高山與群峰 (1,000+)', en: 'Baiyue Peaks & Summits (1,000+)', short: '台灣百岳', dot: '#0f766e' },
          { key: 'camping_bbq', zh: '露營區與郊野野餐區 (900)', en: 'Camping & Picnic Sites (900)', short: '露營野餐', dot: '#15803d' },
        ],
      },
      {
        id: 'sports_supply',
        zh: '運動場館與飲水公廁',
        en: 'Sports & Facilities',
        defaultOpen: false,
        items: [
          { key: 'sports_facilities', zh: '運動中心、田徑場與泳池 (1,000)', en: 'Sports Centers & Stadiums', short: '運動場館', dot: '#0284c7' },
          { key: 'fitness_gyms', zh: '室內健身運動中心 (319)', en: 'Fitness Gyms (319)', short: '健身房', dot: '#7c3aed' },
          { key: 'toilets', zh: '公園與步道公共廁所 (1,500)', en: 'Public Toilets (1,500)', short: '公共廁所', dot: '#0d9488' },
          { key: 'drinking_water', zh: '公共飲水台補給站 (1,100)', en: 'Drinking Water Taps (1,100)', short: '飲水台', dot: '#0ea5e9' },
        ],
      },
      {
        id: 'infra_civic',
        zh: '水電設施與宗教機關',
        en: 'Utilities & Civic',
        defaultOpen: false,
        items: [
          { key: 'gov_orgs', zh: '各級政府機關 / 警消單位 (1,100)', en: 'Government & Civic Offices', short: '政府警消', dot: '#475569' },
          { key: 'religious', zh: '百年廟宇與教堂地標 (1,400)', en: 'Temples & Churches (1,400)', short: '宗教信仰', dot: '#b45309' },
          { key: 'welfare', zh: '社區活動與社福關懷中心 (700)', en: 'Welfare & Community Centers', short: '社福中心', dot: '#0d9488' },
          { key: 'reservoirs', zh: '全台 21 座重要水庫水情位置', en: '21 Major Reservoirs', short: '重要水庫', dot: '#0284c7' },
          { key: 'power_plants', zh: '發電廠暨離岸風電/光電專區 (16)', en: 'Power & Green Energy (16)', short: '發電專區', dot: '#eab308' },
        ],
      },
    ],
  },
  {
    id: 'medical',
    zh: '生活醫療',
    en: 'Life/Med',
    groups: [
      {
        id: 'med_care',
        zh: '醫院急救・診所・AED',
        en: 'Medical & Emergency',
        defaultOpen: true,
        items: [
          { key: 'hospitals', zh: '醫學中心與全台急救醫院 (520+)', en: 'Hospitals & Medical Centers', short: '急救醫院', dot: '#b91c1c' },
          { key: 'clinics', zh: '全台西醫 / 中醫診所 (1,200)', en: 'Clinics (1,200)', short: '醫療診所', dot: '#e11d48' },
          { key: 'pharmacies', zh: '健保特約藥局 (1,200)', en: 'Pharmacies (1,200)', short: '特約藥局', dot: '#059669' },
          { key: 'aed', zh: '公共場所 AED 自動心臟電擊器 (1,200)', en: 'Public AEDs (1,200)', short: '公共AED', dot: '#dc2626' },
        ],
      },
      {
        id: 'campuses',
        zh: '各級學校與科學園區',
        en: 'Schools & Science Parks',
        defaultOpen: true,
        items: [
          { key: 'schools', zh: '全台各級學校校區 (22縣市 2,600)', en: 'All Taiwan Schools (2,600)', short: '各級學校', dot: '#7c3aed' },
          { key: 'universities', zh: '頂尖大學與三大科學園區 (15)', en: 'Top Universities & Sci Parks', short: '大學園區', dot: '#4f46e5' },
        ],
      },
      {
        id: 'civic_life',
        zh: '日常民生金融・郵政・圖書館',
        en: 'Daily Civic Services',
        defaultOpen: false,
        items: [
          { key: 'banks', zh: '銀行與金融機構 (900)', en: 'Banks & Finance (900)', short: '銀行金融', dot: '#1e40af' },
          { key: 'libraries', zh: '全台公共圖書館 (800)', en: 'Public Libraries (800)', short: '圖書館', dot: '#6d28d9' },
          { key: 'markets', zh: '傳統菜市場與早市 (900)', en: 'Traditional Markets (900)', short: '傳統市場', dot: '#d97706' },
          { key: 'post_offices', zh: '中華郵政服務據點 (900)', en: 'Chunghwa Post Offices (900)', short: '中華郵政', dot: '#15803d' },
          { key: 'recycling', zh: '環保資源回收站 (460+)', en: 'Recycling Stations', short: '資源回收', dot: '#059669' },
        ],
      },
    ],
  },
];

const OVERLAY_META_BY_KEY = Object.fromEntries(
  OVERLAY_PILLARS.flatMap((p) => p.groups.flatMap((g) => g.items.map((it) => [it.key, it])))
);

const BASEMAPS = [
  { id: 'nlsc_emap', zh: '國土通用電子地圖', en: 'NLSC EMAP' },
  { id: 'nlsc_light', zh: 'NLSC 簡約淡色', en: 'NLSC Light' },
  { id: 'nlsc_topo', zh: 'NLSC 地形暈渲', en: 'NLSC Topo' },
  { id: 'nlsc_sat', zh: 'NLSC 正射衛星', en: 'NLSC Satellite' },
  { id: 'osm', zh: 'OpenStreetMap', en: 'OSM Standard' },
];

const METRIC_GROUPS = [
  { id: 'realtime', zh: '即時環境監測', en: 'Real-Time Environment' },
  { id: 'demographics', zh: '人口結構', en: 'Demographics' },
  { id: 'economy', zh: '所得與住宅', en: 'Economy & Housing' },
  { id: 'infra', zh: '交通與生活機能', en: 'Infra & Liveability' },
];

export default function LeftControlPanel({
  lang,
  railTracks,
  busIndex,
  onEnsureBusIndex,
  poiPacks,
  eventsData,
  regionFilter,
  setRegionFilter,
  activeMetric,
  setActiveMetric,
  overlays,
  setOverlays,
  basemap,
  setBasemap,
  selectedRailSystems,
  setSelectedRailSystems,
  schoolLevelFilter = 'all',
  setSchoolLevelFilter,
  activeScenario,
  onSelectScenario,
  onClearAllLayers,
  onHubChange,
  onFocusLocation,
  onSelectRegion,
  onSelectCounty,
  onSelectRailStation,
  onSelectBusRoute,
  onOpenJourneyPlanner,
  onOpenWeatherDrawer,
  onOpenEtcDrawer,
  onOpenInterchangeDrawer,
  onOpenBusDrawer,
  onOpenEventsDrawer,
  onOpenRunningDrawer,
  onOpenMedicalDrawer,
  onOpenSeismicDrawer,
  onSelectFaultFromSearch,
  sidebarOpen,
  onCloseSidebar,
}) {
  const isZh = lang === 'zh';
  const [query, setQuery] = useState('');
  const [geoResults, setGeoResults] = useState([]);
  const [geoLoading, setGeoLoading] = useState(false);
  const [activeHub, setActiveHub] = useState('transport');
  const [expandedGroups, setExpandedGroups] = useState(() => {
    const init = {};
    OVERLAY_PILLARS.forEach((p) => {
      p.groups.forEach((g) => {
        if (g.defaultOpen) init[g.id] = true;
      });
    });
    return init;
  });
  const [schoolSearch, setSchoolSearch] = useState('');
  const [geoLevel, setGeoLevel] = useState('region'); // 'region' | 'county' | 'hub'
  const [geoOpen, setGeoOpen] = useState(false);
  const [basemapOpen, setBasemapOpen] = useState(false);

  const localResults = useMemo(
    () =>
      searchLocalTaiwanCatalog(query, {
        railStations: railTracks?.stations,
        busRoutes: busIndex?.routes,
        poiPacks,
        events: eventsData?.events,
      }),
    [query, railTracks, busIndex, poiPacks, eventsData]
  );

  const filteredSchools = useMemo(() => {
    const list = poiPacks?.schools?.schools || [];
    const sq = schoolSearch.trim().toLowerCase();
    return list
      .filter((s) => {
        if (schoolLevelFilter !== 'all' && s.level !== schoolLevelFilter) return false;
        if (sq) {
          const cName = COUNTY_BY_ID[s.countyId]?.name_zh || '';
          if (!`${s.zh} ${s.en || ''} ${cName}`.toLowerCase().includes(sq)) return false;
        }
        return true;
      })
      .slice(0, 35);
  }, [poiPacks, schoolLevelFilter, schoolSearch]);

  const activeLayerKeys = useMemo(
    () => Object.entries(overlays || {}).filter(([, val]) => Boolean(val)).map(([k]) => k),
    [overlays]
  );
  const activeLayerCount = activeLayerKeys.length;

  const toggleOverlay = (key) => {
    setOverlays((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleGroupExpand = (gid) => {
    setExpandedGroups((prev) => ({ ...prev, [gid]: !prev[gid] }));
  };

  const toggleGroupAll = (grp) => {
    const allOn = grp.items.every((it) => Boolean(overlays[it.key]));
    setOverlays((prev) => {
      const next = { ...prev };
      grp.items.forEach((it) => {
        next[it.key] = !allOn;
      });
      return next;
    });
  };

  const handleSwitchHub = (hubId) => {
    setActiveHub(hubId);
    onHubChange?.(hubId);
  };

  const handleNominatimSearch = async () => {
    if (query.trim().length < 2) return;
    setGeoLoading(true);
    const res = await geocodeTaiwanQuery(query);
    setGeoResults(res);
    setGeoLoading(false);
  };

  const handlePickResult = (item) => {
    setQuery('');
    setGeoResults([]);
    if (item.type === 'county') {
      onSelectCounty?.(item.id);
    } else if (item.type === 'rail') {
      onSelectRailStation?.(item.data || item.id);
    } else if (item.type === 'bus') {
      onSelectBusRoute?.(item.data);
    } else if (item.type === 'fault') {
      setOverlays((p) => ({ ...p, active_faults: true }));
      onSelectFaultFromSearch?.(item.data || item);
    } else if (item.type === 'highway') {
      setOverlays((p) => ({ ...p, highways: true }));
      onFocusLocation?.(item.lat, item.lng, 11, 'highways', item.data);
    } else if (item.type === 'poi') {
      setOverlays((p) => ({ ...p, [item.layer]: true }));
      onFocusLocation?.(item.lat, item.lng, 14, item.layer, item.data);
    } else {
      onFocusLocation?.(item.lat, item.lng, 14, null, null);
    }
    if (window.innerWidth <= 1080) onCloseSidebar?.();
  };

  const currentHubObj = OVERLAY_PILLARS.find((h) => h.id === activeHub) || OVERLAY_PILLARS[0];
  const currentBasemap = BASEMAPS.find((b) => b.id === basemap) || BASEMAPS[0];
  const currentMetricMeta = METRIC_BY_ID[activeMetric];
  const geoSummaryText = currentMetricMeta
    ? (isZh ? currentMetricMeta.zh : currentMetricMeta.en)
    : (isZh ? '純淨底圖' : 'Clean Map');

  return (
    <>
      {sidebarOpen && <div className="mobile-backdrop" onClick={onCloseSidebar} />}
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Map Controls">
        {/* Universal Taiwan Search + 3-Button Transit Dock */}
        <div className="sidebar-section">
          <div className="section-title">
            <span>{isZh ? '全台灣地標 / 車站 / 公車搜尋' : 'Search Taiwan'}</span>
            {sidebarOpen && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={onCloseSidebar}
                style={{ padding: '1px 6px', fontSize: 11 }}
              >
                <X size={13} />
              </button>
            )}
          </div>
          <div className="search-wrap">
            <Search size={14} className="search-icon" />
            <input
              type="text"
              className="search-input"
              value={query}
              onFocus={() => onEnsureBusIndex?.()}
              onChange={(e) => {
                onEnsureBusIndex?.();
                setQuery(e.target.value);
                if (!e.target.value.trim()) setGeoResults([]);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleNominatimSearch();
              }}
              placeholder={isZh ? '搜尋縣市、十分、307公車、1818客運、國道…' : 'Search city, TRA/THSR, 307 bus, highway…'}
            />
          </div>

          {query.trim().length >= 2 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {isZh ? `站點/地標符合 ${localResults.length} 筆` : `${localResults.length} local matches`}
              </span>
              <button
                type="button"
                className="pill-btn"
                onClick={handleNominatimSearch}
                style={{ fontSize: 10.5, padding: '2px 8px' }}
              >
                {geoLoading ? (isZh ? '查詢中…' : 'Searching…') : (isZh ? 'OSM 門牌地理定位' : 'OSM Geocode')}
              </button>
            </div>
          )}

          {(localResults.length > 0 || geoResults.length > 0) && (
            <div className="search-results">
              {localResults.map((r) => (
                <button
                  key={`${r.type}-${r.id}`}
                  type="button"
                  className="search-result-row"
                  onClick={() => handlePickResult(r)}
                >
                  <span style={{ fontWeight: 600 }}>{isZh ? r.zh : r.en}</span>
                  <span className="search-tag">
                    {r.type === 'rail' ? '車站' : r.type === 'bus' ? '公車' : r.type === 'fault' ? (isZh ? '活動斷層' : 'Fault') : r.type}
                  </span>
                </button>
              ))}
              {geoResults.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className="search-result-row"
                  onClick={() => {
                    setQuery('');
                    setGeoResults([]);
                    onFocusLocation?.(g.lat, g.lng, 15, null, null);
                    if (window.innerWidth <= 1080) onCloseSidebar?.();
                  }}
                >
                  <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {g.zh}
                  </span>
                  <span className="search-tag">OSM</span>
                </button>
              ))}
            </div>
          )}

          {/* Clean 3-Button Transit Quick-Launch Dock */}
          <div className="quick-dock-grid" style={{ marginTop: 8 }}>
            <button
              type="button"
              className="quick-dock-btn is-primary"
              onClick={() => {
                onOpenJourneyPlanner?.();
                if (window.innerWidth <= 1080) onCloseSidebar?.();
              }}
            >
              <Navigation size={13} />
              <span>{isZh ? '乘換案內' : 'Norikae'}</span>
            </button>
            <button
              type="button"
              className="quick-dock-btn"
              onClick={() => {
                onOpenInterchangeDrawer?.();
                if (window.innerWidth <= 1080) onCloseSidebar?.();
              }}
            >
              <TrainFront size={13} color="#0b5cab" />
              <span>{isZh ? '共同轉乘' : 'Hubs'}</span>
            </button>
            <button
              type="button"
              className="quick-dock-btn"
              onClick={() => {
                onOpenBusDrawer?.();
                if (window.innerWidth <= 1080) onCloseSidebar?.();
              }}
            >
              <Bus size={13} color="#0369a1" />
              <span>{isZh ? '公車時刻' : 'Buses'}</span>
            </button>
          </div>
        </div>

        {/* 1-Tap Scenario Presets + Active Dismissible Layers Tray */}
        <div className="sidebar-section">
          <div className="section-title">
            <span>{isZh ? '一鍵情境模式' : 'Scenario Presets'}</span>
            <button
              type="button"
              className="pill-btn"
              onClick={onClearAllLayers}
              title={isZh ? '清空全部地圖圖層與色塊' : 'Clear all active overlays & choropleth'}
              style={{
                fontSize: 10.5,
                padding: '2px 8px',
                background: activeLayerCount > 0 || activeMetric !== 'none' ? '#fef2f2' : undefined,
                borderColor: activeLayerCount > 0 || activeMetric !== 'none' ? '#fecaca' : undefined,
                color: activeLayerCount > 0 || activeMetric !== 'none' ? '#dc2626' : undefined,
              }}
            >
              <RotateCcw size={10} />
              <span>{isZh ? '清空圖層' : 'Clear All'}</span>
            </button>
          </div>
          <div className="scenario-strip">
            {SCENARIOS.map((sc) => (
              <button
                key={sc.id}
                type="button"
                className={`scenario-chip ${activeScenario === sc.id ? 'active' : ''}`}
                onClick={() => {
                  if (activeScenario === sc.id && sc.id !== 'overview') {
                    onClearAllLayers?.();
                  } else {
                    onSelectScenario?.(sc.id);
                  }
                }}
              >
                <span>{sc.icon}</span>
                <span>{isZh ? sc.zh : sc.en}</span>
              </button>
            ))}
          </div>

          {activeLayerKeys.length > 0 && (
            <div className="active-layers-tray">
              <div style={{ fontSize: 10.5, fontWeight: 800, color: '#0b5cab', width: '100%' }}>
                {isZh ? `已開啟圖層 (${activeLayerKeys.length})` : `Active Layers (${activeLayerKeys.length})`}
              </div>
              {activeLayerKeys.map((k) => {
                const meta = OVERLAY_META_BY_KEY[k];
                return (
                  <button
                    key={k}
                    type="button"
                    className="active-layer-chip"
                    onClick={() => toggleOverlay(k)}
                    title={isZh ? '點擊關閉此圖層' : 'Click to turn off'}
                  >
                    <span
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: '50%',
                        background: meta?.dot || '#0b5cab',
                      }}
                    />
                    <span>{meta?.short || meta?.zh?.split(' ')[0] || k}</span>
                    <X size={10} />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Clean 4-Pillar Map Overlay Architecture with Collapsible Group Accordions */}
        <div className="sidebar-section">
          <div className="section-title">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Layers size={12} />
              {isZh ? `四大分類圖層 (${activeLayerCount} 開啟)` : `4-Pillar Layers (${activeLayerCount} ON)`}
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 4, marginBottom: 8 }}>
            {OVERLAY_PILLARS.map((hub) => {
              const allItems = hub.groups.flatMap((g) => g.items);
              const onCnt = allItems.filter((it) => overlays[it.key]).length;
              return (
                <button
                  key={hub.id}
                  type="button"
                  className={`pill-btn ${activeHub === hub.id ? 'active' : ''}`}
                  onClick={() => handleSwitchHub(hub.id)}
                  style={{
                    fontSize: onCnt > 0 ? 10 : 11,
                    padding: '4px 2px',
                    gap: 2,
                    whiteSpace: 'nowrap',
                    justifyContent: 'center',
                    textAlign: 'center',
                  }}
                >
                  <span>{isZh ? hub.zh : hub.en}</span>
                  {onCnt > 0 && <span style={{ fontWeight: 900, marginLeft: 1 }}>{onCnt}</span>}
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {currentHubObj.groups.map((grp) => {
              const isOpen = Boolean(expandedGroups[grp.id]);
              const onCount = grp.items.filter((it) => overlays[it.key]).length;
              const allOn = onCount === grp.items.length;

              return (
                <div key={grp.id} className="layer-acc-card">
                  <div className="layer-acc-head">
                    <button
                      type="button"
                      className="layer-acc-toggle"
                      onClick={() => toggleGroupExpand(grp.id)}
                      aria-expanded={isOpen}
                    >
                      {isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                      <span>{isZh ? grp.zh : grp.en}</span>
                      <span
                        className="num"
                        style={{
                          fontSize: 10,
                          fontWeight: 800,
                          padding: '1px 6px',
                          borderRadius: 999,
                          background: onCount > 0 ? '#dbeafe' : '#e2e8f0',
                          color: onCount > 0 ? '#1d4ed8' : '#475569',
                        }}
                      >
                        {onCount}/{grp.items.length}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleGroupAll(grp)}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        fontSize: 10.5,
                        fontWeight: 800,
                        color: allOn ? '#dc2626' : '#0b5cab',
                        cursor: 'pointer',
                        padding: '2px 5px',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {allOn ? (isZh ? '全關' : 'Off') : (isZh ? '全開' : 'All')}
                    </button>
                  </div>

                  {isOpen && (
                    <div className="toggle-list" style={{ padding: '4px 6px 6px' }}>
                      {grp.items.map((item) => (
                        <label key={item.key} className="toggle-row">
                          <span className="toggle-left">
                            <span
                              style={{
                                width: 8,
                                height: 8,
                                borderRadius: '50%',
                                background: item.dot,
                                flexShrink: 0,
                              }}
                            />
                            <span>{isZh ? item.zh : item.en}</span>
                            {item.live && <span className="live-tag">LIVE</span>}
                          </span>
                          <input
                            type="checkbox"
                            checked={!!overlays[item.key]}
                            onChange={() => toggleOverlay(item.key)}
                          />
                        </label>
                      ))}

                      {/* Inline School Filter inside campuses accordion */}
                      {grp.id === 'campuses' && (
                        <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed var(--border-light)' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10.5, fontWeight: 800, color: '#7c3aed', marginBottom: 5 }}>
                            <GraduationCap size={12} />
                            <span>
                              {isZh
                                ? `學制篩選 (${poiPacks?.schools?.count || '2,600'} 校)`
                                : 'School Level Filter'}
                            </span>
                          </div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 5 }}>
                            {[
                              { id: 'all', zh: '全部', en: 'All' },
                              { id: 'university', zh: `大專 (${poiPacks?.schools?.counts?.university || 400})`, en: 'Uni' },
                              { id: 'high', zh: `高中職 (${poiPacks?.schools?.counts?.high || 279})`, en: 'High' },
                              { id: 'junior', zh: `國中 (${poiPacks?.schools?.counts?.junior || 468})`, en: 'Junior' },
                              { id: 'primary', zh: `國小 (${poiPacks?.schools?.counts?.primary || 1453})`, en: 'Primary' },
                            ].map((lv) => (
                              <button
                                key={lv.id}
                                type="button"
                                className={`pill-btn ${schoolLevelFilter === lv.id ? 'active' : ''}`}
                                onClick={() => {
                                  setSchoolLevelFilter?.(lv.id);
                                  if (!overlays.schools) setOverlays((p) => ({ ...p, schools: true }));
                                }}
                                style={{ fontSize: 10, padding: '2px 6px' }}
                              >
                                {isZh ? lv.zh : lv.en}
                              </button>
                            ))}
                          </div>
                          <input
                            type="text"
                            className="search-input"
                            value={schoolSearch}
                            onChange={(e) => setSchoolSearch(e.target.value)}
                            placeholder={isZh ? '搜尋台大、建中、一中或縣市…' : 'Search school…'}
                            style={{ paddingLeft: 10, fontSize: 11, marginBottom: 5 }}
                          />
                          {filteredSchools.length > 0 && schoolSearch.trim().length > 0 && (
                            <div className="search-results" style={{ maxHeight: 130 }}>
                              {filteredSchools.map((s) => (
                                <button
                                  key={s.id}
                                  type="button"
                                  className="search-result-row"
                                  onClick={() => {
                                    setOverlays((p) => ({ ...p, schools: true }));
                                    onFocusLocation?.(s.lat, s.lng, 15, 'schools', s);
                                    if (window.innerWidth <= 1080) onCloseSidebar?.();
                                  }}
                                >
                                  <span style={{ fontWeight: 600, fontSize: 11 }}>{isZh ? s.zh : s.en || s.zh}</span>
                                  <span className="search-tag">{COUNTY_BY_ID[s.countyId]?.name_zh?.slice(0, 2) || s.level}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Single Compact Pillar Utility Strip */}
          {activeHub === 'transport' && (
            <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  onOpenEtcDrawer?.();
                  if (window.innerWidth <= 1080) onCloseSidebar?.();
                }}
                style={{ flex: 1, justifyContent: 'center', fontSize: 11, color: '#0b5cab', borderColor: '#bfdbfe', background: '#eff6ff' }}
              >
                <Compass size={12} />
                <span>{isZh ? 'ETC 費率與門架看板' : 'ETC & Highways'}</span>
              </button>
            </div>
          )}

          {activeHub === 'places' && (
            <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={onOpenEventsDrawer}
                style={{ flex: 1, justifyContent: 'center', fontSize: 11, color: '#db2777', borderColor: '#fbcfe8' }}
              >
                <Calendar size={12} />
                <span>{isZh ? '大型盛事看板' : 'Events Hub'}</span>
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={onOpenRunningDrawer}
                style={{ flex: 1, justifyContent: 'center', fontSize: 11, color: '#ea580c', borderColor: '#fed7aa' }}
              >
                <Footprints size={12} />
                <span>{isZh ? '步道補給看板' : 'Trails Hub'}</span>
              </button>
            </div>
          )}

          {activeHub === 'news' && (
            <>
              <button
                type="button"
                className="btn btn-sm"
                onClick={onOpenWeatherDrawer}
                style={{ width: '100%', marginTop: 8, justifyContent: 'center', fontSize: 11, color: '#0b5cab', borderColor: '#bfdbfe' }}
              >
                <CloudLightning size={12} />
                <span>{isZh ? '開啟 22 縣市氣象雷達與影像看板' : 'Open Weather & Radar Hub'}</span>
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onOpenSeismicDrawer?.('faults')}
                style={{ width: '100%', marginTop: 6, justifyContent: 'center', fontSize: 11, color: '#991b1b', borderColor: '#fecaca', background: '#fff5f5' }}
              >
                <span>🏔️</span>
                <span>{isZh ? '開啟地質・斷層・發震機率儀表板' : 'Open Geology & Seismic Hub'}</span>
              </button>
            </>
          )}

          {activeHub === 'medical' && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={onOpenMedicalDrawer}
              style={{ width: '100%', marginTop: 8, justifyContent: 'center', color: '#b91c1c', borderColor: '#fecaca' }}
            >
              <HeartPulse size={12} />
              <span>{isZh ? '開啟全台醫院與急救醫療看板' : 'Open Emergency Medical Hub'}</span>
            </button>
          )}

          {/* Rail system sub-filters when any rail layer is active */}
          {activeHub === 'transport' && (overlays.thsr || overlays.tra || overlays.mrt || overlays.lrt || overlays.scenic_rail || overlays.cable_car) && (
            <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px dashed var(--border-light)' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 5 }}>
                {isZh ? '軌道系統顯示篩選' : 'Rail System Filter'}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {RAIL_SYSTEMS.map((sys) => {
                  const active = selectedRailSystems.includes(sys.id);
                  return (
                    <button
                      key={sys.id}
                      type="button"
                      className="mtr-line-btn"
                      onClick={() =>
                        setSelectedRailSystems((prev) =>
                          prev.includes(sys.id) ? prev.filter((x) => x !== sys.id) : [...prev, sys.id]
                        )
                      }
                      style={{
                        background: active ? sys.color : '#f1f5f9',
                        color: active ? '#ffffff' : '#64748b',
                        borderColor: active ? sys.color : '#cbd5e1',
                      }}
                    >
                      {isZh ? sys.zh.split(' ')[0] : sys.en.split(' ')[0]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Collapsible Accordion 1: 3-Level Taiwan Geo Switcher + Choropleth Metric */}
        <div className="sidebar-section">
          <button
            type="button"
            className="sidebar-accordion-btn"
            aria-expanded={geoOpen}
            onClick={() => setGeoOpen((v) => !v)}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              {geoOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              <span>{isZh ? '地理導航與縣市色塊' : 'Geo Nav & Choropleth'}</span>
            </span>
            <span className="sidebar-accordion-badge">{geoSummaryText}</span>
          </button>

          {geoOpen && (
            <div style={{ marginTop: 9 }}>
              <div className="segmented-control" style={{ marginBottom: 8 }}>
                {[
                  { id: 'region', zh: '5 大區域', en: '5 Regions' },
                  { id: 'county', zh: '22 縣市', en: '22 Counties' },
                  { id: 'hub', zh: '48 生活圈', en: '48 Hubs' },
                ].map((lv) => (
                  <button
                    key={lv.id}
                    type="button"
                    className={`seg-btn ${geoLevel === lv.id ? 'active' : ''}`}
                    onClick={() => setGeoLevel(lv.id)}
                  >
                    {isZh ? lv.zh : lv.en}
                  </button>
                ))}
              </div>

              {geoLevel === 'region' && (
                <div className="region-pills" style={{ marginTop: 0, marginBottom: 10 }}>
                  <button
                    type="button"
                    className={`pill-btn ${regionFilter === 'all' ? 'active' : ''}`}
                    onClick={() => setRegionFilter('all')}
                  >
                    {isZh ? '全台 22 縣市' : 'All 22'}
                  </button>
                  {REGIONS.map((reg) => (
                    <button
                      key={reg.id}
                      type="button"
                      className={`pill-btn ${regionFilter === reg.id ? 'active' : ''}`}
                      onClick={() => {
                        setRegionFilter(reg.id);
                        onSelectRegion?.(reg.id);
                      }}
                    >
                      <span className="region-swatch" style={{ background: reg.color }} />
                      <span>{isZh ? reg.short_zh : reg.short_en}</span>
                    </button>
                  ))}
                </div>
              )}

              {geoLevel === 'county' && (
                <div className="region-pills" style={{ marginTop: 0, marginBottom: 10, maxHeight: 150, overflowY: 'auto' }}>
                  {COUNTIES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className="pill-btn"
                      onClick={() => {
                        onSelectCounty?.(c.id);
                        if (window.innerWidth <= 1080) onCloseSidebar?.();
                      }}
                      style={{ fontSize: 11, padding: '3px 8px' }}
                    >
                      {isZh ? c.name_zh : c.name_en}
                    </button>
                  ))}
                </div>
              )}

              {geoLevel === 'hub' && (
                <div className="region-pills" style={{ marginTop: 0, marginBottom: 10, maxHeight: 150, overflowY: 'auto' }}>
                  {URBAN_HUBS.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      className="pill-btn"
                      onClick={() => {
                        setOverlays((p) => ({ ...p, urban_hubs: true }));
                        onFocusLocation?.(h.center[0], h.center[1], 13, 'urban_hubs', { ...h, lat: h.center[0], lng: h.center[1] });
                        if (window.innerWidth <= 1080) onCloseSidebar?.();
                      }}
                      style={{ fontSize: 10.5, padding: '2px 7px' }}
                    >
                      {isZh ? h.name_zh : h.name_en}
                    </button>
                  ))}
                </div>
              )}

              <div className="section-title" style={{ marginTop: 4 }}>
                <span>{isZh ? '縣市色塊統計指標' : 'County Choropleth Metric'}</span>
              </div>

              <button
                type="button"
                className={`metric-btn ${activeMetric === 'none' ? 'active' : ''}`}
                onClick={() => setActiveMetric('none')}
                style={{ marginBottom: 8 }}
              >
                <span>🗺️ {isZh ? '無色塊（純淨台灣地形底圖）' : 'None (Clean Basemap)'}</span>
              </button>

              {METRIC_GROUPS.map((grp) => (
                <div key={grp.id} className="metric-group">
                  <div className="metric-group-label">{isZh ? grp.zh : grp.en}</div>
                  <div className="metric-list">
                    {METRICS.filter((m) => m.group === grp.id).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        className={`metric-btn ${activeMetric === m.id ? 'active' : ''}`}
                        onClick={() => setActiveMetric(m.id)}
                      >
                        <span>{isZh ? m.zh : m.en}</span>
                        {grp.id === 'realtime' && <span className="live-tag">LIVE</span>}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Collapsible Accordion 2: Basemap Switcher */}
        <div className="sidebar-section">
          <button
            type="button"
            className="sidebar-accordion-btn"
            aria-expanded={basemapOpen}
            onClick={() => setBasemapOpen((v) => !v)}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              {basemapOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              <span>{isZh ? '台灣測繪底圖切換' : 'Taiwan Basemap'}</span>
            </span>
            <span className="sidebar-accordion-badge">{isZh ? currentBasemap.zh : currentBasemap.en}</span>
          </button>

          {basemapOpen && (
            <div style={{ marginTop: 9 }}>
              <div className="basemap-grid">
                {BASEMAPS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className={`seg-btn ${basemap === b.id ? 'active' : ''}`}
                    style={{
                      border: '1px solid var(--border-light)',
                      background: basemap === b.id ? 'var(--bg-active)' : 'var(--bg-subtle)',
                      padding: '6px 4px',
                      fontSize: 11,
                    }}
                    onClick={() => setBasemap(b.id)}
                  >
                    {isZh ? b.zh : b.en}
                  </button>
                ))}
              </div>
              <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 8, display: 'flex', alignItems: 'center', gap: 5 }}>
                <MapPin size={11} />
                <span>{isZh ? '圖磚來源：內政部國土測繪中心 (NLSC)' : 'Tiles: NLSC Taiwan WMTS'}</span>
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
