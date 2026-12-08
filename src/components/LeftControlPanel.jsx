import { useMemo, useState } from 'react';
import {
  CloudLightning,
  Compass,
  Layers,
  MapPin,
  RotateCcw,
  Search,
  TrainFront,
  X,
} from 'lucide-react';
import { METRICS, REGIONS } from '../data/twData';
import { RAIL_SYSTEMS } from '../data/twRailData';
import { geocodeTaiwanQuery, searchLocalTaiwanCatalog } from '../services/twLiveApi';

const SCENARIOS = [
  { id: 'overview', zh: '乾淨總覽', en: 'Clean Map', icon: '🗺️' },
  { id: 'disaster', zh: '防災地震天氣', en: 'Disaster & Wx', icon: '🌋' },
  { id: 'transit', zh: '高鐵台鐵捷運', en: 'Rail Transit', icon: '🚄' },
  { id: 'highways', zh: '國道自駕路況', en: 'Highways', icon: '🛣️' },
  { id: 'civic', zh: '水電醫療車位', en: 'Civic & Water', icon: '💧' },
  { id: 'explore', zh: '山海觀光夜市', en: 'Parks & Food', icon: '🏔️' },
];

const OVERLAY_HUBS = [
  {
    id: 'disaster',
    zh: '防災氣象',
    en: 'Disaster',
    items: [
      { key: 'earthquakes', zh: '即時有感地震 (CWA + USGS)', en: 'Live Earthquakes', dot: '#dc2626', live: true },
      { key: 'ncdr_alerts', zh: 'NCDR 災害示警 & 氣象特報', en: 'NCDR & CWA Warnings', dot: '#d97706', live: true },
      { key: 'weather', zh: '22 縣市即時氣溫天氣站', en: '22-County Live Weather', dot: '#0b5cab', live: true },
      { key: 'radar', zh: '中央氣象署降雨雷達回波圖', en: 'CWA Live Rainfall Radar', dot: '#0284c7', live: true },
      { key: 'aqi', zh: '全台空氣品質 (US AQI)', en: 'Taiwan Live Air Quality', dot: '#10b981', live: true },
      { key: 'live_news', zh: '台灣即時新聞地理定位', en: 'Live Geocoded News', dot: '#4f46e5', live: true },
    ],
  },
  {
    id: 'rail',
    zh: '軌道交通',
    en: 'Rail',
    items: [
      { key: 'thsr', zh: '台灣高鐵 (南港－左營 12 站)', en: 'THSR High Speed Rail', dot: '#ea580c' },
      { key: 'tra', zh: '台鐵環島幹線 (西部/東部/南迴)', en: 'TRA Island-Wide Rail', dot: '#1e3a8a' },
      { key: 'mrt', zh: '都會捷運 (北捷/機捷/中捷/高捷)', en: 'Metro (TPE/TY/TXG/KHH)', dot: '#0070bd' },
      { key: 'lrt', zh: '全台輕軌 (高雄環狀/淡海/安坑)', en: 'Light Rail (KHH/Danhai/Ankeng)', dot: '#65a30d' },
      { key: 'airports', zh: '全台機場 (桃園/松山/小港/離島 12 場)', en: 'Taiwan Airports (12)', dot: '#0369a1' },
      { key: 'ports', zh: '商港與離島渡輪碼頭 (14 港)', en: 'Ports & Ferry Piers (14)', dot: '#0891b2' },
    ],
  },
  {
    id: 'road',
    zh: '國道共享',
    en: 'Road',
    items: [
      { key: 'highways', zh: '54 段國道/快道/隧道/大橋實時路況線', en: '54 Live Highway Polylines', dot: '#16a34a', live: true },
      { key: 'traffic_incidents', zh: '道路事故 / 施工 / 封閉通報', en: 'Traffic Incidents & Roadworks', dot: '#dc2626', live: true },
      { key: 'youbike', zh: '台北 YouBike 2.0 實時租借站 (1,800+)', en: 'Taipei YouBike 2.0 Live', dot: '#16a34a', live: true },
      { key: 'carparks', zh: '台北市實時空位停車場', en: 'Taipei Live Carparks', dot: '#0284c7', live: true },
      { key: 'energy_hubs', zh: '國道服務區 / EV 超充 / 中油樞紐', en: 'Freeway Service & EV Hubs', dot: '#ea580c' },
    ],
  },
  {
    id: 'civic',
    zh: '水電醫療',
    en: 'Civic',
    items: [
      { key: 'reservoirs', zh: '全台 21 座重要水庫水情位置', en: '21 Major Reservoirs', dot: '#0284c7' },
      { key: 'power_plants', zh: '發電廠暨離岸風電/光電專區 (16)', en: 'Power & Green Energy Plants', dot: '#eab308' },
      { key: 'hospitals', zh: '醫學中心與重度急救責任醫院 (34)', en: 'Emergency Medical Centers (34)', dot: '#b91c1c' },
      { key: 'water_power_alerts', zh: '停水 / 停電突發監察通報', en: 'Water & Power Outage Monitor', dot: '#ca8a04', live: true },
      { key: 'universities', zh: '頂尖大學與三大科學園區 (15)', en: 'Top Universities & Science Parks', dot: '#7c3aed' },
      { key: 'urban_hubs', zh: '全台 48 個都會生活圈熱點', en: '48 Urban Hub Nodes', dot: '#c2410c' },
    ],
  },
  {
    id: 'explore',
    zh: '山海觀光',
    en: 'Explore',
    items: [
      { key: 'national_parks', zh: '國家公園與自然公園 (10)', en: 'National Parks (10)', dot: '#15803d' },
      { key: 'peaks', zh: '台灣百岳高山與經典步道 (20)', en: 'Baiyue Peaks & Trails (20)', dot: '#0f766e' },
      { key: 'night_markets', zh: '全台知名觀光夜市美食 (26)', en: 'Iconic Night Markets (26)', dot: '#db2777' },
      { key: 'attractions', zh: '文化古蹟、博物館與離島地標 (23)', en: 'Landmarks & Culture (23)', dot: '#9333ea' },
    ],
  },
];

const METRIC_GROUPS = [
  { id: 'realtime', zh: '即時環境監測', en: 'Real-Time Environment' },
  { id: 'demographics', zh: '人口結構', en: 'Demographics' },
  { id: 'economy', zh: '所得與住宅', en: 'Economy & Housing' },
  { id: 'infra', zh: '交通與生活機能', en: 'Infra & Liveability' },
];

export default function LeftControlPanel({
  lang,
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
  activeScenario,
  onSelectScenario,
  onClearAllLayers,
  onFocusLocation,
  onSelectCounty,
  onSelectRailStation,
  onOpenJourneyPlanner,
  onOpenWeatherDrawer,
  onOpenHighwaysDrawer,
  sidebarOpen,
  onCloseSidebar,
}) {
  const isZh = lang === 'zh';
  const [query, setQuery] = useState('');
  const [geoResults, setGeoResults] = useState([]);
  const [geoLoading, setGeoLoading] = useState(false);
  const [activeHub, setActiveHub] = useState('disaster');

  const localResults = useMemo(() => searchLocalTaiwanCatalog(query), [query]);

  const activeLayerCount = Object.values(overlays).filter(Boolean).length;

  const toggleOverlay = (key) => {
    setOverlays((prev) => ({ ...prev, [key]: !prev[key] }));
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
      onSelectRailStation?.(item.id);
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

  return (
    <>
      {sidebarOpen && <div className="mobile-backdrop" onClick={onCloseSidebar} />}
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Map Controls">
        {/* Universal Taiwan Search */}
        <div className="sidebar-section">
          <div className="section-title">
            <span>{isZh ? '全台灣地標 / 站點 / 門牌搜尋' : 'Search Taiwan'}</span>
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
              onChange={(e) => {
                setQuery(e.target.value);
                if (!e.target.value.trim()) setGeoResults([]);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleNominatimSearch();
              }}
              placeholder={isZh ? '搜尋縣市、高鐵站、夜市、水庫、國道…' : 'Search city, station, peak, highway…'}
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
                  <span className="search-tag">{r.type}</span>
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

        {/* 1-Tap Scenario Presets + Clear All */}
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
                onClick={() => onSelectScenario(sc.id)}
              >
                <span>{sc.icon}</span>
                <span>{isZh ? sc.zh : sc.en}</span>
              </button>
            ))}
          </div>

          {/* Quick Utility Actions */}
          <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
            <button type="button" className="pill-btn" onClick={onOpenWeatherDrawer}>
              <CloudLightning size={11} color="#0b5cab" />
              <span>{isZh ? '雷達與預報' : 'Radar & Wx'}</span>
            </button>
            <button type="button" className="pill-btn" onClick={onOpenHighwaysDrawer}>
              <Compass size={11} color="#16a34a" />
              <span>{isZh ? '54段國道路況' : '54 Highways'}</span>
            </button>
            <button type="button" className="pill-btn" onClick={onOpenJourneyPlanner}>
              <TrainFront size={11} color="#ea580c" />
              <span>{isZh ? '規劃車程' : 'Journey'}</span>
            </button>
          </div>
        </div>

        {/* Categorized Map Overlay Layers */}
        <div className="sidebar-section">
          <div className="section-title">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Layers size={12} />
              {isZh ? `地圖圖層 (${activeLayerCount} 開啟)` : `Map Overlays (${activeLayerCount})`}
            </span>
          </div>

          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 8 }}>
            {OVERLAY_HUBS.map((hub) => {
              const onCnt = hub.items.filter((it) => overlays[it.key]).length;
              return (
                <button
                  key={hub.id}
                  type="button"
                  className={`pill-btn ${activeHub === hub.id ? 'active' : ''}`}
                  onClick={() => setActiveHub(hub.id)}
                  style={{ fontSize: 11, padding: '3px 8px' }}
                >
                  <span>{isZh ? hub.zh : hub.en}</span>
                  {onCnt > 0 && <span style={{ fontWeight: 800 }}>({onCnt})</span>}
                </button>
              );
            })}
          </div>

          <div className="toggle-list">
            {currentHubObj.items.map((item) => (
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

          {/* Rail system sub-filters when any rail layer is active */}
          {(overlays.thsr || overlays.tra || overlays.mrt || overlays.lrt) && (
            <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px dashed var(--border-light)' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 5 }}>
                {isZh ? '軌道系統快速篩選' : 'Rail System Filter'}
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

        {/* Region Filter & 22-County Choropleth Metric */}
        <div className="sidebar-section">
          <div className="section-title">{isZh ? '區域篩選與色塊統計圖層' : 'Region & Choropleth Metric'}</div>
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
                onClick={() => setRegionFilter(reg.id)}
              >
                <span className="region-swatch" style={{ background: reg.color }} />
                <span>{isZh ? reg.short_zh : reg.short_en}</span>
              </button>
            ))}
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

        {/* Basemap Switcher */}
        <div className="sidebar-section">
          <div className="section-title">{isZh ? '台灣測繪底圖切換' : 'Taiwan Basemap'}</div>
          <div className="basemap-grid">
            {[
              { id: 'nlsc_emap', zh: '國土通用電子地圖', en: 'NLSC EMAP' },
              { id: 'nlsc_light', zh: 'NLSC 簡約淡色', en: 'NLSC Light' },
              { id: 'nlsc_topo', zh: 'NLSC 地形暈渲', en: 'NLSC Topo' },
              { id: 'nlsc_sat', zh: 'NLSC 正射衛星', en: 'NLSC Satellite' },
              { id: 'osm', zh: 'OpenStreetMap', en: 'OSM Standard' },
            ].map((b) => (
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
      </aside>
    </>
  );
}
