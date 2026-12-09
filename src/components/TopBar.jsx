import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  ChevronDown,
  CloudSun,
  Compass,
  GitCompareArrows,
  Globe,
  History,
  Map as MapIcon,
  Menu,
  RefreshCw,
  Share2,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { APP_VERSION } from '../data/changelogData';
import { TW_HIGHWAYS, evaluateHighwayLive } from '../data/twHighwaysData';
import { RAIL_INTERCHANGE_HUBS } from '../data/twRailInterchange';
import { getAqiBadgeStyle } from '../utils/metrics';

export default function TopBar({
  lang,
  setLang,
  activeView,
  setActiveView,
  activeDrawer,
  overlays,
  setOverlays,
  liveData,
  cityLive,
  earthquakes,
  flightsData,
  eventsData,
  ferryRoutesData,
  loadingLive,
  hasUnreadVersion,
  activeLayerCount = 0,
  onToggleSidebar,
  onRefreshLive,
  onShareView,
  onOpenChangelog,
  onOpenRouteSearch,
  onOpenJourneyPlanner,
  onLocateMe,
  onOpenAirportDrawer,
  onOpenHighwaysDrawer,
  onOpenEtcDrawer,
  onOpenInterchangeDrawer,
  onOpenBusDrawer,
  busIndex,
  onOpenPortsDrawer,
  onOpenRunningDrawer,
  onOpenEventsDrawer,
  onOpenMedicalDrawer,
  onOpenWeatherDrawer,
  onOpenAlertsDrawer,
  onOpenSeismicDrawer,
}) {
  const isZh = lang === 'zh';
  const [openMenu, setOpenMenu] = useState(null);
  const navRef = useRef(null);

  useEffect(() => {
    const onDocDown = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) setOpenMenu(null);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', onDocDown);
    document.addEventListener('touchstart', onDocDown, { passive: true });
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      document.removeEventListener('touchstart', onDocDown);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const runNavAction = (fn) => {
    setOpenMenu(null);
    if (activeView !== 'map') setActiveView('map');
    fn?.();
  };

  const toggleOverlay = (key) => {
    setOpenMenu(null);
    if (activeView !== 'map') setActiveView('map');
    setOverlays?.((p) => ({ ...p, [key]: !p[key] }));
  };

  const liveSourceCount =
    (liveData?.status?.weather ? 1 : 0) +
    (liveData?.status?.aqi ? 1 : 0) +
    (liveData?.status?.usgs ? 1 : 0) +
    (liveData?.status?.youbike ? 1 : 0) +
    (liveData?.status?.carparks ? 1 : 0) +
    (cityLive?.earthquakes?.length ? 1 : 0) +
    (cityLive?.liveNews?.length ? 1 : 0) +
    (flightsData ? 1 : 0);

  const tpeWeather = liveData?.countyLiveMap?.tpe;
  const tpeAqi = tpeWeather?.liveAqi;
  const aqiStyle = getAqiBadgeStyle(tpeAqi);

  const rawWarnings = cityLive?.weatherWarnings || [];
  const rawNcdr = (cityLive?.ncdrAlerts || []).filter((a) => !a.dismissed);

  const seenWarnKeys = new Set();
  const dedupWarnings = rawWarnings.filter((w) => {
    const k = String(w.titleZh || w.titleEn || w.code || '').trim();
    if (!k || seenWarnKeys.has(k)) return false;
    seenWarnKeys.add(k);
    return true;
  });

  const seenNcdrKeys = new Set();
  const dedupNcdr = rawNcdr.filter((a) => {
    const k = `${a.category || ''}|${a.locationZh || ''}`;
    if (seenNcdrKeys.has(k)) return false;
    seenNcdrKeys.add(k);
    return true;
  });

  const alertTotalCount = dedupWarnings.length + dedupNcdr.length;
  const eqCount = earthquakes?.length || 0;
  const latestEq = earthquakes?.[0] || null;
  const newsCount = cityLive?.liveNews?.length || 0;
  const totalFlights =
    (flightsData?.summary?.totalArrivals || 0) + (flightsData?.summary?.totalDepartures || 0);
  const eventsCount = eventsData?.events?.length || eventsData?.count || 28;
  const ferryCount = ferryRoutesData?.routes?.length || ferryRoutesData?.count || 13;
  const busRouteCount = busIndex?.totalRoutes || 2667;

  // Live highway incidents/congested count
  const hwAlerts = TW_HIGHWAYS.filter((h) => {
    const ev = evaluateHighwayLive(h, cityLive);
    return ev.flowKey === 'incident' || ev.flowKey === 'congested';
  }).length;

  const transitDrawerActive = ['route', 'journey', 'nearby', 'airport', 'highways', 'interchange', 'train', 'bus', 'ports', 'running'].includes(activeDrawer);
  const monitorDrawerActive = ['alerts', 'weather', 'events', 'medical', 'seismic'].includes(activeDrawer);

  const hasSevereBanner =
    alertTotalCount > 0 ||
    (latestEq && latestEq.magnitude >= 4.5);

  const visibleWarnings = dedupWarnings.slice(0, 2);
  const visibleNcdr = dedupNcdr.slice(0, Math.max(1, 4 - visibleWarnings.length));

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <button
            id="btn-toggle-sidebar"
            className="btn btn-sm mobile-toggle-btn"
            onClick={onToggleSidebar}
            aria-label="Toggle controls"
          >
            <Menu size={16} />
            {activeLayerCount > 0 && (
              <span className="sidebar-toggle-badge">{activeLayerCount}</span>
            )}
          </button>
          <div className="brand-mark">TW</div>
          <div>
            <h1 className="brand-title">
              {isZh ? '台灣全能地理與實時監察平台' : 'TW InfoMap Pro'}
            </h1>
            <div className="brand-subtitle">
              {isZh
                ? '22縣市 · 589車站 · 44軌道/纜車 · 2,600+公車 · 54國道/ETC'
                : '22 Counties · 589 Rail/Cable · 2.6k+ Buses · 54 Hwys'}
            </div>
          </div>
        </div>

        <nav className="nav-tabs" ref={navRef} aria-label="Main Navigation">
          <button
            id="tab-map"
            type="button"
            className={`nav-tab ${activeView === 'map' && !transitDrawerActive && !monitorDrawerActive ? 'active' : ''}`}
            onClick={() => {
              setOpenMenu(null);
              setActiveView('map');
            }}
          >
            <MapIcon size={14} />
            <span>{isZh ? '互動地圖' : 'Map'}</span>
          </button>

          {/* Transit Dropdown */}
          <div className="nav-dropdown-wrap">
            <button
              type="button"
              className={`nav-tab ${openMenu === 'transit' || transitDrawerActive ? 'active' : ''}`}
              onClick={() => setOpenMenu((m) => (m === 'transit' ? null : 'transit'))}
            >
              <Compass size={14} />
              <span>{isZh ? '交通出行' : 'Transit'}</span>
              <ChevronDown size={12} />
            </button>
            {openMenu === 'transit' && (
              <div className="nav-dropdown-menu" role="menu">
                <button
                  type="button"
                  className={`nav-dropdown-item ${activeDrawer === 'journey' ? 'active' : ''}`}
                  onClick={() => runNavAction(onOpenJourneyPlanner)}
                >
                  <span>🧭 {isZh ? '台灣乘換案內（班次・月台・早/樂/安）' : 'Taiwan Norikae Journey Planner'}</span>
                  <span className="nav-dropdown-badge on">NEW</span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${activeDrawer === 'interchange' ? 'active' : ''}`}
                  onClick={() => runNavAction(() => onOpenInterchangeDrawer?.())}
                >
                  <span>🚉 {isZh ? '鐵路共同轉乘總覽（多線／月台／車次）' : 'Rail Joint Interchange Board'}</span>
                  <span className="nav-dropdown-badge num">{RAIL_INTERCHANGE_HUBS.length}樞紐</span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${activeDrawer === 'bus' ? 'active' : ''}`}
                  onClick={() => runNavAction(onOpenBusDrawer)}
                >
                  <span>🚌 {isZh ? '全台公車路線、時刻表與路線圖' : 'All-Taiwan Bus Routes & Schedules'}</span>
                  <span className="nav-dropdown-badge num">{busRouteCount.toLocaleString()}</span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${activeDrawer === 'route' ? 'active' : ''}`}
                  onClick={() => runNavAction(onOpenRouteSearch)}
                >
                  <span>🔍 {isZh ? '搜尋車站 / 公車 / 國道走廊' : 'Search Rail, Bus & Hwys'}</span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${activeDrawer === 'nearby' ? 'active' : ''}`}
                  onClick={() => runNavAction(onLocateMe)}
                >
                  <span>📍 {isZh ? '我的定位與連續 GPS 追蹤' : 'My Location & Live GPS'}</span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${activeDrawer === 'highways' ? 'active' : ''}`}
                  onClick={() => runNavAction(() => onOpenHighwaysDrawer?.('corridors'))}
                >
                  <span>🛣️ {isZh ? '全台國道 / 隧道 / 大橋 (54)' : '54 Highways, Tunnels & Bridges'}</span>
                  <span className="nav-dropdown-badge on">LIVE</span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${overlays?.etc_gantries ? 'active' : ''}`}
                  onClick={() => runNavAction(onOpenEtcDrawer)}
                >
                  <span>💳 {isZh ? '國道 ETC 門架與費率分類' : 'Freeway ETC Gantries & Tolls'}</span>
                  <span className={`nav-dropdown-badge ${overlays?.etc_gantries ? 'on' : ''}`}>ETC</span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${activeDrawer === 'ports' ? 'active' : ''}`}
                  onClick={() => runNavAction(onOpenPortsDrawer)}
                >
                  <span>🚢 {isZh ? `商港與 ${ferryCount} 條離島渡輪航線` : `14 Ports & ${ferryCount} Ferries`}</span>
                  <span className="nav-dropdown-badge num">{ferryCount}</span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${activeDrawer === 'running' ? 'active' : ''}`}
                  onClick={() => runNavAction(onOpenRunningDrawer)}
                >
                  <span>🏃 {isZh ? '智能跑步、單車與步道補給' : 'Running, Cycling & Trails'}</span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${activeDrawer === 'airport' ? 'active' : ''}`}
                  onClick={() => runNavAction(onOpenAirportDrawer)}
                >
                  <span>✈️ {isZh ? '桃園機場 TPE 實時航班' : 'Taoyuan (TPE) Live Flights'}</span>
                  {totalFlights > 0 && <span className="nav-dropdown-badge num">{totalFlights}</span>}
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${overlays?.live_vehicles ? 'active' : ''}`}
                  onClick={() => toggleOverlay('live_vehicles')}
                >
                  <span>🚆 {isZh ? '實時動態列車 / 渡輪位置' : 'Live Trains & Ferries'}</span>
                  <span className={`nav-dropdown-badge ${overlays?.live_vehicles ? 'on' : ''}`}>
                    {overlays?.live_vehicles ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${overlays?.traffic_cctv ? 'active' : ''}`}
                  onClick={() => toggleOverlay('traffic_cctv')}
                >
                  <span>📹 {isZh ? '國道與風景區即時影像 (36)' : 'Live Traffic CCTV (36)'}</span>
                  <span className={`nav-dropdown-badge ${overlays?.traffic_cctv ? 'on' : ''}`}>
                    {overlays?.traffic_cctv ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${overlays?.youbike ? 'active' : ''}`}
                  onClick={() => toggleOverlay('youbike')}
                >
                  <span>🚲 {isZh ? '台北 YouBike 2.0 實時站點' : 'Taipei YouBike 2.0 Live'}</span>
                  <span className={`nav-dropdown-badge ${overlays?.youbike ? 'on' : ''}`}>
                    {overlays?.youbike ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Disaster, Events & Weather Monitoring Dropdown */}
          <div className="nav-dropdown-wrap">
            <button
              type="button"
              className={`nav-tab ${openMenu === 'monitor' || monitorDrawerActive ? 'active' : ''}`}
              onClick={() => setOpenMenu((m) => (m === 'monitor' ? null : 'monitor'))}
            >
              <ShieldAlert size={14} />
              <span>{isZh ? '防災監察' : 'Monitor'}</span>
              {alertTotalCount > 0 && (
                <span className="nav-tab-badge-alert">{alertTotalCount}</span>
              )}
              <ChevronDown size={12} />
            </button>
            {openMenu === 'monitor' && (
              <div className="nav-dropdown-menu" role="menu">
                <button
                  type="button"
                  className={`nav-dropdown-item ${activeDrawer === 'alerts' ? 'active' : ''}`}
                  onClick={() => runNavAction(() => onOpenAlertsDrawer('eq'))}
                >
                  <span>🌋 {isZh ? '即時地震監察 (CWA + USGS)' : 'Live Earthquakes'}</span>
                  <span className="nav-dropdown-badge num">{eqCount}</span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${activeDrawer === 'seismic' ? 'active' : ''}`}
                  onClick={() => runNavAction(() => onOpenSeismicDrawer?.('faults'))}
                >
                  <span>🏔️ {isZh ? '地質、36 條活動斷層與發震機率' : 'Geology, 36 Faults & Quake Prob'}</span>
                  <span className="nav-dropdown-badge on">36斷層</span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${activeDrawer === 'alerts' ? 'active' : ''}`}
                  onClick={() => runNavAction(() => onOpenAlertsDrawer('news'))}
                >
                  <span>📰 {isZh ? '台灣即時新聞與路況定位' : 'Live Taiwan News'}</span>
                  <span className="nav-dropdown-badge num">{newsCount}</span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${activeDrawer === 'events' ? 'active' : ''}`}
                  onClick={() => runNavAction(onOpenEventsDrawer)}
                >
                  <span>🎉 {isZh ? `全台大型盛事與人潮路況 (${eventsCount})` : `Major Events (${eventsCount})`}</span>
                  <span className="nav-dropdown-badge num">{eventsCount}</span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${activeDrawer === 'medical' ? 'active' : ''}`}
                  onClick={() => runNavAction(onOpenMedicalDrawer)}
                >
                  <span>🏥 {isZh ? '急救醫院、診所、藥局與 AED' : 'Medical, Clinics & AED'}</span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${activeDrawer === 'weather' ? 'active' : ''}`}
                  onClick={() => runNavAction(onOpenWeatherDrawer)}
                >
                  <span>🌦️ {isZh ? '22縣市天氣 · 雷達 · 空品' : 'Weather, Radar & AQI'}</span>
                  <span className="nav-dropdown-badge on">LIVE</span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${overlays?.weather_cams ? 'active' : ''}`}
                  onClick={() => toggleOverlay('weather_cams')}
                >
                  <span>📷 {isZh ? '全台氣象與風景即時影像 (24)' : 'Weather Webcams (24)'}</span>
                  <span className={`nav-dropdown-badge ${overlays?.weather_cams ? 'on' : ''}`}>
                    {overlays?.weather_cams ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${overlays?.radar ? 'active' : ''}`}
                  onClick={() => toggleOverlay('radar')}
                >
                  <span>📡 {isZh ? '中央氣象署降雨雷達疊加' : 'CWA Rainfall Radar Overlay'}</span>
                  <span className={`nav-dropdown-badge ${overlays?.radar ? 'on' : ''}`}>
                    {overlays?.radar ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${overlays?.reservoirs ? 'active' : ''}`}
                  onClick={() => toggleOverlay('reservoirs')}
                >
                  <span>💧 {isZh ? '全台 21 座重要水庫水情圖層' : '21 Major Reservoirs'}</span>
                  <span className={`nav-dropdown-badge ${overlays?.reservoirs ? 'on' : ''}`}>
                    {overlays?.reservoirs ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            className={`nav-tab ${activeView === 'compare' ? 'active' : ''}`}
            onClick={() => {
              setOpenMenu(null);
              setActiveView('compare');
            }}
          >
            <GitCompareArrows size={14} />
            <span>{isZh ? '縣市比較' : 'Compare'}</span>
          </button>

          <button
            type="button"
            className={`nav-tab ${activeView === 'finder' ? 'active' : ''}`}
            onClick={() => {
              setOpenMenu(null);
              setActiveView('finder');
            }}
          >
            <Sparkles size={14} />
            <span>{isZh ? '宜居推薦' : 'Finder'}</span>
          </button>

          <button
            type="button"
            className={`nav-tab ${activeView === 'analytics' ? 'active' : ''}`}
            onClick={() => {
              setOpenMenu(null);
              setActiveView('analytics');
            }}
          >
            <BarChart3 size={14} />
            <span>{isZh ? '數據分析' : 'Analytics'}</span>
          </button>
        </nav>

        <div className="topbar-actions">
          <div className="live-indicator" title={isZh ? '多源即時開放數據連線數' : 'Active Live Feeds'}>
            <span className="live-dot" />
            <span>{isZh ? `${liveSourceCount} 源即時` : `${liveSourceCount} Live`}</span>
          </div>

          <button
            id="btn-version-history"
            type="button"
            className="btn btn-sm ver-badge-btn"
            onClick={() => onOpenChangelog?.('changelog')}
            title={isZh ? '版本日誌與資料來源' : 'Changelog & Data Sources'}
          >
            <History size={13} />
            <span>{APP_VERSION}</span>
            {hasUnreadVersion && <span className="ver-unread-dot" />}
          </button>

          <button
            id="btn-lang-toggle"
            type="button"
            className="btn btn-sm"
            onClick={() => setLang((l) => (l === 'zh' ? 'en' : 'zh'))}
            title={isZh ? 'Switch to English' : '切換至繁體中文'}
          >
            <Globe size={13} />
            <span>{isZh ? 'EN' : '中文'}</span>
          </button>

          <button
            id="btn-share-view"
            type="button"
            className="btn btn-sm"
            onClick={onShareView}
            title={isZh ? '複製跨裝置同步連結（手機／平板／電腦開啟相同視角與圖層）' : 'Copy cross-device sync link'}
          >
            <Share2 size={13} />
            <span>{isZh ? '跨裝置' : 'Share'}</span>
          </button>

          <button
            type="button"
            className="btn btn-sm"
            onClick={onRefreshLive}
            disabled={loadingLive}
            title={isZh ? '重新擷取所有即時資料' : 'Refresh all live feeds'}
          >
            <RefreshCw size={13} className={loadingLive ? 'spin' : ''} />
            <span>{isZh ? '同步' : 'Sync'}</span>
          </button>
        </div>
      </header>

      {/* Unified Compact 7-Chip Core Live KPI Ribbon */}
      <div className="kpi-ribbon" aria-label="Live Taiwan KPI Ribbon">
        <button
          type="button"
          className="kpi-chip"
          onClick={() => runNavAction(onOpenJourneyPlanner)}
          title={isZh ? '開啟台灣乘換案內（班次・轉乘・月台・早/樂/安）' : 'Open Taiwan Norikae Journey Planner'}
          style={activeDrawer === 'journey' ? { borderColor: '#0b5cab', background: '#eff6ff' } : undefined}
        >
          <Compass size={12} color="#0b5cab" />
          <span className="kpi-label">{isZh ? '乘換案內' : 'Norikae'}</span>
          <span className="kpi-value" style={{ color: '#0b5cab' }}>
            {isZh ? '早/樂/安' : 'Plan'}
          </span>
        </button>

        <button
          type="button"
          className="kpi-chip"
          onClick={() => runNavAction(() => onOpenInterchangeDrawer?.())}
          title={isZh
            ? `開啟全台 ${RAIL_INTERCHANGE_HUBS.length} 座高鐵/台鐵/捷運共同轉乘看板（路線色／月台／車次／方向）`
            : `Open Taiwan ${RAIL_INTERCHANGE_HUBS.length}-Hub Joint Rail Interchange Board`}
          style={activeDrawer === 'interchange' ? { borderColor: '#0b5cab', background: '#eff6ff' } : undefined}
        >
          <span className="kpi-label">{isZh ? '🚉 轉乘看板' : '🚉 Hubs'}</span>
          <span className="kpi-value num" style={{ color: '#0b5cab' }}>{RAIL_INTERCHANGE_HUBS.length}樞紐</span>
        </button>

        <button
          type="button"
          className="kpi-chip kpi-desktop-only"
          onClick={() => runNavAction(onOpenBusDrawer)}
          title={isZh ? '開啟全台 22 縣市公車路線圖、時刻表與動態' : 'Open All-Taiwan Bus Routes & Schedules'}
          style={activeDrawer === 'bus' ? { borderColor: '#0b5cab', background: '#eff6ff' } : undefined}
        >
          <span className="kpi-label">{isZh ? '🚌 全台公車' : '🚌 Buses'}</span>
          <span className="kpi-value num" style={{ color: '#0284c7' }}>{busRouteCount.toLocaleString()}</span>
        </button>

        <button
          type="button"
          className="kpi-chip"
          onClick={() => runNavAction(() => onOpenHighwaysDrawer?.('corridors'))}
          title={isZh ? '查看全台 54 段國道、ETC 門架與費率分類' : 'View 54 Highways, ETC & Tolls'}
          style={activeDrawer === 'highways' ? { borderColor: '#0b5cab', background: '#eff6ff' } : undefined}
        >
          <span className="kpi-label">{isZh ? '🛣️ 國道 / ETC' : '🛣️ Hwy / ETC'}</span>
          <span className="kpi-value num" style={{ color: hwAlerts > 0 ? '#ea580c' : '#0b5cab' }}>
            54{hwAlerts > 0 ? ` (${hwAlerts}擠)` : ''}
          </span>
        </button>

        <button
          type="button"
          className="kpi-chip"
          onClick={() => runNavAction(onOpenWeatherDrawer)}
          title={isZh ? '查看 22 縣市實時天氣、雷達與空品 AQI' : 'View 22 Counties Weather, Radar & AQI'}
        >
          <CloudSun size={12} color="#0b5cab" />
          <span className="kpi-label">{isZh ? '天氣 / AQI' : 'Wx / AQI'}</span>
          <span className="kpi-value num">
            {tpeWeather?.liveTemp != null ? `${tpeWeather.liveTemp}°C` : '—'}
          </span>
          {tpeAqi != null && (
            <span className="kpi-value num" style={{ color: aqiStyle.color, fontSize: 10.5 }}>
              · {tpeAqi}
            </span>
          )}
        </button>

        <button
          type="button"
          className={`kpi-chip ${latestEq?.magnitude >= 4.5 ? 'kpi-chip-warn' : ''}`}
          onClick={() => runNavAction(() => onOpenAlertsDrawer('eq'))}
          title={isZh ? '查看中央氣象署與 USGS 台灣即時地震報告' : 'View CWA + USGS Earthquakes'}
        >
          <Activity size={12} color={latestEq?.magnitude >= 4.5 ? '#dc2626' : '#ea580c'} />
          <span className="kpi-label">{isZh ? '地震' : 'Quake'}</span>
          <span className="kpi-value num" style={{ color: latestEq?.magnitude >= 4.5 ? '#dc2626' : '#ea580c' }}>
            {latestEq ? `M${latestEq.magnitude} (${eqCount})` : eqCount}
          </span>
        </button>

        <button
          type="button"
          className={`kpi-chip ${alertTotalCount > 0 ? 'kpi-chip-warn' : ''}`}
          onClick={() => runNavAction(() => onOpenAlertsDrawer('ncdr'))}
          title={isZh ? '查看氣象署警特報及 NCDR 災害示警' : 'View CWA & NCDR Alerts'}
        >
          <AlertTriangle
            size={12}
            color={alertTotalCount > 0 ? '#dc2626' : '#0284c7'}
          />
          <span className="kpi-label">{isZh ? '警特報' : 'Alerts'}</span>
          <span
            className="kpi-value num"
            style={{
              color: alertTotalCount > 0 ? '#dc2626' : '#0f766e',
            }}
          >
            {alertTotalCount > 0
              ? `${alertTotalCount}則`
              : isZh
                ? '正常'
                : 'Clear'}
          </span>
        </button>
      </div>

      {/* Prominent Deduplicated Active Weather Warning / NCDR / Major Quake Banner */}
      {hasSevereBanner && (
        <div
          role="button"
          tabIndex={0}
          onClick={() => runNavAction(() => onOpenAlertsDrawer(latestEq?.magnitude >= 4.5 ? 'eq' : 'ncdr'))}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              runNavAction(() => onOpenAlertsDrawer('ncdr'));
            }
          }}
          className="weather-alert-banner"
          style={{
            background:
              latestEq?.magnitude >= 5.0 || dedupWarnings.some((w) => /颱風|豪雨|海上|陸上/.test(w.titleZh))
                ? 'linear-gradient(90deg, #991b1b 0%, #dc2626 100%)'
                : 'linear-gradient(90deg, #b45309 0%, #d97706 100%)',
          }}
        >
          <span className="weather-alert-pulse">⚠️</span>
          <div className="weather-alert-items">
            {visibleWarnings.map((w) => (
              <span key={w.code || w.titleZh} className="weather-alert-pill">
                🌩️ {isZh ? w.titleZh : w.titleEn}
              </span>
            ))}
            {visibleNcdr.map((a) => (
              <span key={a.id} className="weather-alert-pill">
                📢 {a.category} · {a.locationZh}
              </span>
            ))}
            {latestEq && latestEq.magnitude >= 4.5 && (
              <span className="weather-alert-pill">
                🌋 M{latestEq.magnitude} {latestEq.locationZh}
              </span>
            )}
          </div>
          <span className="weather-alert-cta">{isZh ? '詳情 ›' : 'Details ›'}</span>
        </div>
      )}
    </>
  );
}
