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
  { id: 'highways', zh: '國道 ETC', en: 'Hwys & ETC', icon: '💳' },
  { id: 'disaster', zh: '防災氣象', en: 'Disaster/Wx', icon: '🌋' },
  { id: 'explore', zh: '旅遊步道', en: 'Travel/Trail', icon: '🌿' },
  { id: 'civic', zh: '醫療學校', en: 'Med/School', icon: '🏥' },
];

const OVERLAY_HUBS = [
  {
    id: 'transport',
    zh: '交通',
    en: 'Transit',
    groups: [
      {
        id: 'rail',
        zh: '軌道運輸',
        en: 'Rail & Transit',
        items: [
          { key: 'thsr', zh: '台灣高鐵 (南港－左營 12 站)', en: 'THSR High Speed Rail', dot: '#ea580c' },
          { key: 'tra', zh: '台鐵環島幹線與支線 (243 站)', en: 'TRA All Rail & Branches (243)', dot: '#1e3a8a' },
          { key: 'mrt', zh: '都會捷運 (北捷/機捷/中捷/高捷)', en: 'Metro (TPE/TY/TXG/KHH)', dot: '#0070bd' },
          { key: 'lrt', zh: '全台輕軌 (高雄環狀/淡海/安坑)', en: 'Light Rail (KHH/Danhai/Ankeng)', dot: '#65a30d' },
          { key: 'live_vehicles', zh: '實時動態列車與渡輪位置', en: 'Live Moving Trains & Ferries', dot: '#0f172a', live: true },
        ],
      },
      {
        id: 'highway_etc',
        zh: '國道與 ETC 收費',
        en: 'Freeways & ETC Tolls',
        items: [
          { key: 'highways', zh: '54 段國道/快道/隧道/大橋路況線', en: '54 Live Highway Polylines', dot: '#16a34a', live: true },
          { key: 'etc_gantries', zh: '國道 ETC 感應門架分類 (326 座)', en: 'Freeway ETC Gantries (326)', dot: '#0b5cab' },
          { key: 'traffic_incidents', zh: '道路事故 / 施工 / 封閉通報', en: 'Traffic Incidents & Roadworks', dot: '#dc2626', live: true },
          { key: 'traffic_cctv', zh: '國道與風景區即時影像 (36)', en: 'Live Highway Webcams (36)', dot: '#334155', live: true },
          { key: 'energy_hubs', zh: '國道服務區 EV 超充樞紐 (16)', en: 'Freeway Service & EV Hubs', dot: '#ea580c' },
        ],
      },
      {
        id: 'micro_fuel',
        zh: '共享與停車補給',
        en: 'Shared Mobility & Fuel',
        items: [
          { key: 'youbike', zh: '台北 YouBike 2.0 實時租借站', en: 'Taipei YouBike 2.0 Live', dot: '#16a34a', live: true },
          { key: 'carparks', zh: '台北市實時空位停車場', en: 'Taipei Live Carparks', dot: '#0284c7', live: true },
          { key: 'bus_terminals', zh: '國道客運與公車轉運站', en: 'Bus & Coach Terminals', dot: '#2563eb' },
          { key: 'petrol_stations', zh: '全台加油站 (OSM 1,200+)', en: 'Petrol Stations (1,200+)', dot: '#f97316' },
          { key: 'ev_chargers', zh: '電動車充電站 / Gogoro 換電', en: 'EV Chargers & Battery Swap', dot: '#10b981' },
        ],
      },
      {
        id: 'air_sea',
        zh: '航空與港灣渡輪',
        en: 'Airports & Ferries',
        items: [
          { key: 'airports', zh: '全台機場 (桃園/松山/小港/離島 12)', en: 'Taiwan Airports (12)', dot: '#0369a1' },
          { key: 'ports', zh: '14 座商港 & 13 條離島渡輪海線', en: '14 Ports & 13 Ferry Routes', dot: '#0891b2' },
        ],
      },
    ],
  },
  {
    id: 'places',
    zh: '城建/景點',
    en: 'Places',
    groups: [
      {
        id: 'tourism',
        zh: '觀光地標與盛事',
        en: 'Tourism & Culture',
        items: [
          { key: 'urban_hubs', zh: '全台 48 個都會生活圈熱點', en: '48 Urban Hub Nodes', dot: '#c2410c' },
          { key: 'attractions', zh: '文化古蹟、博物館與景點 (1,200+)', en: 'Landmarks & Museums (1,200+)', dot: '#9333ea' },
          { key: 'night_markets', zh: '全台知名觀光夜市美食 (26)', en: 'Iconic Night Markets (26)', dot: '#db2777' },
          { key: 'events', zh: '台灣大型盛事、演唱會與祭典 (28)', en: 'Major Events & Festivals (28)', dot: '#db2777' },
          { key: 'malls', zh: '百貨公司與大型購物商場 (360+)', en: 'Shopping Malls (360+)', dot: '#db2777' },
          { key: 'restaurants', zh: '全台精選餐廳美食據點 (1,400)', en: 'Restaurants & Dining (1,400)', dot: '#ea580c' },
        ],
      },
      {
        id: 'infra_civic',
        zh: '公共與水電設施',
        en: 'Public & Utilities',
        items: [
          { key: 'gov_orgs', zh: '各級政府機關 / 警消單位 (900)', en: 'Government & Civic Offices', dot: '#475569' },
          { key: 'commercial', zh: '企業商辦與大型超市 (800)', en: 'Commercial & Supermarkets', dot: '#1d4ed8' },
          { key: 'religious', zh: '百年廟宇與教堂地標 (1,200)', en: 'Temples & Churches (1,200)', dot: '#b45309' },
          { key: 'welfare', zh: '社區活動與社福關懷中心 (650)', en: 'Welfare & Community Centers', dot: '#0d9488' },
          { key: 'reservoirs', zh: '全台 21 座重要水庫水情位置', en: '21 Major Reservoirs', dot: '#0284c7' },
          { key: 'power_plants', zh: '發電廠暨離岸風電/光電專區 (16)', en: 'Power & Green Energy (16)', dot: '#eab308' },
        ],
      },
    ],
  },
  {
    id: 'fitness',
    zh: '郊野/運動',
    en: 'Outdoors',
    groups: [
      {
        id: 'nature',
        zh: '山林與步道',
        en: 'Parks & Trails',
        items: [
          { key: 'national_parks', zh: '國家公園與自然保護區範圍 (177)', en: 'National Parks & Reserves', dot: '#15803d' },
          { key: 'trails', zh: '河濱慢跑 / 自行車 / 登山步道 (29)', en: 'Running, Cycling & Hiking Trails', dot: '#ea580c' },
          { key: 'peaks', zh: '台灣百岳高山與群峰 (900+)', en: 'Baiyue Peaks & Summits (900+)', dot: '#0f766e' },
          { key: 'camping_bbq', zh: '露營區與郊野野餐區 (750)', en: 'Camping & Picnic Sites', dot: '#15803d' },
        ],
      },
      {
        id: 'sports_supply',
        zh: '運動場館與補給',
        en: 'Sports & Supplies',
        items: [
          { key: 'sports_facilities', zh: '運動中心、田徑場與泳池 (900)', en: 'Sports Centers & Stadiums', dot: '#0284c7' },
          { key: 'fitness_gyms', zh: '室內健身運動中心 (310+)', en: 'Fitness Gyms (310+)', dot: '#7c3aed' },
          { key: 'toilets', zh: '公園與步道公共廁所 (1,200)', en: 'Public Toilets (1,200)', dot: '#0d9488' },
          { key: 'supply_stations', zh: '24h 便利商店補給站 (1,400)', en: '24h Convenience Supply (1,400)', dot: '#d97706' },
          { key: 'drinking_water', zh: '公共飲水台補給站 (900)', en: 'Drinking Water Taps (900)', dot: '#0ea5e9' },
        ],
      },
    ],
  },
  {
    id: 'schools',
    zh: '學校',
    en: 'Schools',
    groups: [
      {
        id: 'campuses',
        zh: '校區與學園',
        en: 'Campuses & Parks',
        items: [
          { key: 'schools', zh: '全台各級學校校區 (22縣市 2,600)', en: 'All Taiwan Schools (2,600)', dot: '#7c3aed' },
          { key: 'universities', zh: '頂尖大學與三大科學園區 (15)', en: 'Top Universities & Sci Parks', dot: '#4f46e5' },
        ],
      },
    ],
  },
  {
    id: 'medical',
    zh: '醫療',
    en: 'Medical',
    groups: [
      {
        id: 'med_care',
        zh: '醫院與急救',
        en: 'Hospitals & Emergency',
        items: [
          { key: 'hospitals', zh: '醫學中心與全台急救醫院 (520+)', en: 'Hospitals & Medical Centers', dot: '#b91c1c' },
          { key: 'clinics', zh: '全台西醫 / 中醫診所 (1,200)', en: 'Clinics (1,200)', dot: '#e11d48' },
          { key: 'pharmacies', zh: '健保特約藥局 (1,200)', en: 'Pharmacies (1,200)', dot: '#059669' },
          { key: 'aed', zh: '公共場所 AED 自動心臟電擊器 (1,200)', en: 'Public AEDs (1,200)', dot: '#dc2626' },
        ],
      },
    ],
  },
  {
    id: 'news',
    zh: '防災/民生',
    en: 'Alerts/Life',
    groups: [
      {
        id: 'disaster_wx',
        zh: '災害氣象監察',
        en: 'Disasters & Weather',
        items: [
          { key: 'earthquakes', zh: '即時有感地震 (CWA + USGS)', en: 'Live Earthquakes', dot: '#dc2626', live: true },
          { key: 'ncdr_alerts', zh: 'NCDR 災害示警 & 氣象特報', en: 'NCDR & CWA Warnings', dot: '#d97706', live: true },
          { key: 'weather', zh: '22 縣市即時氣溫天氣站', en: '22-County Live Weather', dot: '#0b5cab', live: true },
          { key: 'radar', zh: '中央氣象署降雨雷達回波圖', en: 'CWA Live Rainfall Radar', dot: '#0284c7', live: true },
          { key: 'aqi', zh: '全台空氣品質 (US AQI)', en: 'Taiwan Live Air Quality', dot: '#10b981', live: true },
          { key: 'weather_cams', zh: '全台氣象與風景即時影像 (24)', en: 'Live Scenic & Weather Cams (24)', dot: '#0369a1', live: true },
          { key: 'live_news', zh: '台灣即時新聞地理定位', en: 'Live Geocoded News', dot: '#4f46e5', live: true },
          { key: 'water_power_alerts', zh: '停水 / 停電突發監察通報', en: 'Water & Power Outage Monitor', dot: '#ca8a04', live: true },
        ],
      },
      {
        id: 'civic_life',
        zh: '日常民生據點',
        en: 'Daily Civic Hubs',
        items: [
          { key: 'banks', zh: '銀行與金融機構 (900)', en: 'Banks & Finance (900)', dot: '#1e40af' },
          { key: 'libraries', zh: '全台公共圖書館 (800)', en: 'Public Libraries (800)', dot: '#6d28d9' },
          { key: 'markets', zh: '傳統菜市場與早市 (900)', en: 'Traditional Markets (900)', dot: '#d97706' },
          { key: 'post_offices', zh: '中華郵政服務據點 (900)', en: 'Chunghwa Post Offices (900)', dot: '#15803d' },
          { key: 'recycling', zh: '環保資源回收站 (460+)', en: 'Recycling Stations', dot: '#059669' },
        ],
      },
    ],
  },
];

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
  sidebarOpen,
  onCloseSidebar,
}) {
  const isZh = lang === 'zh';
  const [query, setQuery] = useState('');
  const [geoResults, setGeoResults] = useState([]);
  const [geoLoading, setGeoLoading] = useState(false);
  const [activeHub, setActiveHub] = useState('transport');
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

  const activeLayerCount = Object.values(overlays).filter(Boolean).length;

  const toggleOverlay = (key) => {
    setOverlays((prev) => ({ ...prev, [key]: !prev[key] }));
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
    } else if (item.type === 'highway') {
      setOverlays((p) => ({ ...p, highways: true }));
      onFocusLocation?.(item.lat, item.lng, 11, 'highways', item.data);
    } else if (item.type === 'poi') {
      setOverlays((p) => ({ ...p, [item.layer]: true }));
      onFocusLocation?.(item.lat, item.lng, 14, item.layer, item.data);
    } else {
      onFocusLocation?.(item.lat, item.lng, 14, null, null);
    }
    if (window.innerWidth <= 820) onCloseSidebar?.();
  };

  const currentHubObj = OVERLAY_HUBS.find((h) => h.id === activeHub) || OVERLAY_HUBS[0];
  const currentBasemap = BASEMAPS.find((b) => b.id === basemap) || BASEMAPS[0];
  const currentMetricMeta = METRIC_BY_ID[activeMetric];
  const geoSummaryText = currentMetricMeta
    ? (isZh ? currentMetricMeta.zh : currentMetricMeta.en)
    : (isZh ? '純淨底圖' : 'Clean Map');

  return (
    <>
      {sidebarOpen && <div className="mobile-backdrop" onClick={onCloseSidebar} />}
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Map Controls">
        {/* Universal Taiwan Search */}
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
                    {r.type === 'rail' ? '車站' : r.type === 'bus' ? '公車' : r.type}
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
                    if (window.innerWidth <= 820) onCloseSidebar?.();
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
        </div>

        {/* 1-Tap Scenario Presets (6 crisp scenarios) */}
        <div className="sidebar-section">
          <div className="section-title">
            <span>{isZh ? '一鍵情境模式 (再點關閉)' : 'Scenario Presets'}</span>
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
        </div>

        {/* Sub-grouped 6-Hub Map Overlay Layers */}
        <div className="sidebar-section">
          <div className="section-title">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Layers size={12} />
              {isZh ? `六大分類圖層 (${activeLayerCount} 開啟)` : `6-Hub Layers (${activeLayerCount} ON)`}
            </span>
          </div>

          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 8 }}>
            {OVERLAY_HUBS.map((hub) => {
              const allItems = hub.groups.flatMap((g) => g.items);
              const onCnt = allItems.filter((it) => overlays[it.key]).length;
              return (
                <button
                  key={hub.id}
                  type="button"
                  className={`pill-btn ${activeHub === hub.id ? 'active' : ''}`}
                  onClick={() => handleSwitchHub(hub.id)}
                  style={{ fontSize: 11, padding: '3px 8px' }}
                >
                  <span>{isZh ? hub.zh : hub.en}</span>
                  {onCnt > 0 && <span style={{ fontWeight: 800 }}>({onCnt})</span>}
                </button>
              );
            })}
          </div>

          <div className="toggle-list">
            {currentHubObj.groups.map((grp) => (
              <div key={grp.id} className="layer-subgroup">
                <div className="layer-subhead">{isZh ? grp.zh : grp.en}</div>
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
              </div>
            ))}
          </div>

          {/* Contextual Hub Drawer Shortcuts (1–2 per Hub, never bloated) */}
          {activeHub === 'transport' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 9 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  onOpenInterchangeDrawer?.();
                  if (window.innerWidth <= 820) onCloseSidebar?.();
                }}
                style={{ width: '100%', justifyContent: 'center', fontSize: 11, color: '#0b5cab', borderColor: '#93c5fd', background: '#eff6ff', fontWeight: 800 }}
              >
                <TrainFront size={12} color="#ea580c" />
                <span>
                  {isZh
                    ? '🚉 全台鐵路共同轉乘總覽 (多線／月台／方向) ›'
                    : '🚉 Rail Joint Interchange (32 Hubs) ›'}
                </span>
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  onOpenBusDrawer?.();
                  if (window.innerWidth <= 820) onCloseSidebar?.();
                }}
                style={{ width: '100%', justifyContent: 'center', fontSize: 11, color: '#0369a1', borderColor: '#bae6fd', background: '#f0f9ff', fontWeight: 700 }}
              >
                <Bus size={12} />
                <span>
                  {isZh
                    ? `全台 22 縣市公車路線圖與時刻表 (${busIndex?.totalRoutes?.toLocaleString() || '2,667'}) ›`
                    : `All-Taiwan Bus Routes & Schedules ›`}
                </span>
              </button>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={onOpenEtcDrawer}
                  style={{ flex: 1, justifyContent: 'center', fontSize: 11, color: '#0b5cab', borderColor: '#bfdbfe', background: '#eff6ff' }}
                >
                  <Compass size={12} />
                  <span>{isZh ? 'ETC 費率與門架看板' : 'ETC & Highways'}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={onOpenJourneyPlanner}
                  style={{ justifyContent: 'center', fontSize: 11 }}
                >
                  <TrainFront size={12} color="#ea580c" />
                  <span>{isZh ? '車程規劃' : 'Planner'}</span>
                </button>
              </div>
            </div>
          )}

          {activeHub === 'places' && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={onOpenEventsDrawer}
              style={{ width: '100%', marginTop: 8, justifyContent: 'center', fontSize: 11, color: '#db2777', borderColor: '#fbcfe8' }}
            >
              <Calendar size={12} />
              <span>{isZh ? '開啟全台大型盛事與節慶看板' : 'Open Taiwan Events Hub'}</span>
            </button>
          )}

          {activeHub === 'fitness' && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={onOpenRunningDrawer}
              style={{ width: '100%', marginTop: 8, justifyContent: 'center', fontSize: 11, color: '#ea580c', borderColor: '#fed7aa' }}
            >
              <Footprints size={12} />
              <span>{isZh ? '開啟跑步、單車與步道補給看板' : 'Open Trails & Sports Hub'}</span>
            </button>
          )}

          {activeHub === 'news' && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={onOpenWeatherDrawer}
              style={{ width: '100%', marginTop: 8, justifyContent: 'center', fontSize: 11, color: '#0b5cab', borderColor: '#bfdbfe' }}
            >
              <CloudLightning size={12} />
              <span>{isZh ? '開啟 22 縣市氣象雷達與影像看板' : 'Open Weather & Radar Hub'}</span>
            </button>
          )}

          {/* Interactive Schools Level Filter + Search when Schools Hub is active */}
          {activeHub === 'schools' && (
            <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px dashed var(--border-light)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 800, color: '#7c3aed', marginBottom: 6 }}>
                <GraduationCap size={12} />
                <span>
                  {isZh
                    ? `學制篩選 (${poiPacks?.schools?.count || '2,600'} 校)`
                    : 'School Level Filter'}
                </span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 6 }}>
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
                    style={{ fontSize: 10.5, padding: '2px 7px' }}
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
                placeholder={isZh ? '搜尋台大、建中、一中、花蓮高中或縣市…' : 'Search Taiwan school…'}
                style={{ paddingLeft: 10, fontSize: 11.5, marginBottom: 6 }}
              />
              {filteredSchools.length > 0 && (
                <div className="search-results" style={{ maxHeight: 150 }}>
                  {filteredSchools.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className="search-result-row"
                      onClick={() => {
                        setOverlays((p) => ({ ...p, schools: true }));
                        onFocusLocation?.(s.lat, s.lng, 15, 'schools', s);
                        if (window.innerWidth <= 820) onCloseSidebar?.();
                      }}
                    >
                      <span style={{ fontWeight: 600, fontSize: 11.5 }}>{isZh ? s.zh : s.en || s.zh}</span>
                      <span className="search-tag">{COUNTY_BY_ID[s.countyId]?.name_zh?.slice(0, 2) || s.level}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Medical Hub quick drawer button */}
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
          {activeHub === 'transport' && (overlays.thsr || overlays.tra || overlays.mrt || overlays.lrt) && (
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
                        if (window.innerWidth <= 820) onCloseSidebar?.();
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
                        if (window.innerWidth <= 820) onCloseSidebar?.();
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
