import {
  AlertTriangle,
  BarChart3,
  Box,
  CloudSun,
  Globe,
  History,
  LayoutGrid,
  Map as MapIcon,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Share2,
} from 'lucide-react';
import { APP_VERSION } from '../data/changelogData';
import { APP_BRAND } from '../data/twAppCatalog';
import { getAqiBadgeStyle } from '../utils/metrics';

export default function TopBar({
  lang,
  setLang,
  activeView,
  setActiveView,
  mapMode = '2d',
  onChangeMapMode,
  activeDrawer,
  serviceHubOpen = false,
  onToggleServiceHub,
  onCloseServiceHub,
  liveData,
  cityLive,
  earthquakes,
  loadingLive,
  hasUnreadVersion,
  activeLayerCount = 0,
  desktopSidebarCollapsed = false,
  onToggleDesktopSidebar,
  onToggleSidebar,
  onRefreshLive,
  onShareView,
  onOpenChangelog,
  onOpenWeatherDrawer,
  onOpenAlertsDrawer,
}) {
  const isZh = lang === 'zh';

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
  const latestEq = earthquakes?.[0] || null;
  const hasUrgentAlert = alertTotalCount > 0 || (latestEq && latestEq.magnitude >= 4.5);

  const isInsightsActive = ['analytics', 'compare', 'finder'].includes(activeView);
  const isServicesActive = serviceHubOpen || (activeView === 'map' && Boolean(activeDrawer));
  const isMapActive = activeView === 'map' && !serviceHubOpen && !activeDrawer;

  return (
    <header className="topbar">
      <div className="brand">
        {/* Desktop Sidebar Collapse Toggle */}
        <button
          id="btn-toggle-desktop-sidebar"
          type="button"
          className="btn btn-sm desktop-sidebar-toggle-btn"
          onClick={onToggleDesktopSidebar}
          title={
            desktopSidebarCollapsed
              ? isZh
                ? '展開左側圖層面板'
                : 'Show Explorer Panel'
              : isZh
                ? '收合左側面板放大地圖'
                : 'Collapse Panel for Full Map'
          }
          aria-label={isZh ? '切換左側圖層面板' : 'Toggle explorer sidebar'}
        >
          {desktopSidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          {desktopSidebarCollapsed && activeLayerCount > 0 && (
            <span className="sidebar-toggle-badge">{activeLayerCount}</span>
          )}
        </button>

        {/* Tablet & Mobile Slide-Over Sidebar Toggle */}
        <button
          id="btn-toggle-sidebar"
          type="button"
          className="btn btn-sm mobile-toggle-btn"
          onClick={onToggleSidebar}
          aria-label={isZh ? '開啟圖層與搜尋選單' : 'Toggle layers menu'}
        >
          <Menu size={16} />
          {activeLayerCount > 0 && <span className="sidebar-toggle-badge">{activeLayerCount}</span>}
        </button>

        {/* Custom Inline SVG Taiwan Pulse Brand Mark */}
        <span className="brand-mark-svg" aria-hidden="true">
          <svg width="32" height="32" viewBox="0 0 64 64" fill="none">
            <defs>
              <linearGradient id="topTpBg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#0c6478" />
                <stop offset="100%" stopColor="#0d9488" />
              </linearGradient>
            </defs>
            <rect width="64" height="64" rx="16" fill="url(#topTpBg)" />
            <path
              d="M36.5 11.2C39.8 12.8 41.6 16.4 41.4 21.2C41.2 26.2 39.2 32.4 36.4 39.1C34.2 44.4 31.8 49.4 29.8 53.1C28.2 52.3 26.8 49.6 25.8 46.1C24 39.8 22.8 34.1 22.9 29.1C23 23.7 25.8 17.8 30.1 13.5C32.1 11.5 34.4 10.4 36.5 11.2Z"
              fill="#ffffff"
              fillOpacity="0.96"
            />
            <path
              d="M10 34H22L25.5 27L30.5 39.5L35 24L38.5 34H54"
              stroke="#5eead4"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="35" cy="24" r="3" fill="#fb7185" />
          </svg>
        </span>

        <div className="brand-text-wrap">
          <div className="brand-title-line">
            <h1 className="brand-title">{isZh ? APP_BRAND.zh : APP_BRAND.en}</h1>
            <span className="topbar-brand-tag">{APP_BRAND.shortTag}</span>
          </div>
          <div className="brand-subtitle">
            {isZh ? APP_BRAND.subtitleZh : APP_BRAND.subtitleEn}
          </div>
        </div>
      </div>

      {/* Unified 3-Mode Primary Navigation */}
      <nav className="nav-tabs" aria-label="Main Navigation">
        <button
          id="tab-map"
          type="button"
          className={`nav-tab ${isMapActive ? 'active' : ''}`}
          onClick={() => {
            onCloseServiceHub?.();
            setActiveView('map');
          }}
        >
          <MapIcon size={14} />
          <span>{isZh ? '互動地圖' : 'Map'}</span>
        </button>

        <button
          id="tab-services"
          type="button"
          className={`nav-tab ${isServicesActive ? 'active' : ''}`}
          onClick={() => {
            if (activeView !== 'map') setActiveView('map');
            onToggleServiceHub?.();
          }}
        >
          <LayoutGrid size={14} />
          <span>{isZh ? '即時服務' : 'Services'}</span>
          {alertTotalCount > 0 && <span className="nav-tab-badge-alert">{alertTotalCount}</span>}
        </button>

        <button
          id="tab-insights"
          type="button"
          className={`nav-tab ${isInsightsActive ? 'active' : ''}`}
          onClick={() => {
            onCloseServiceHub?.();
            if (!isInsightsActive) setActiveView('analytics');
          }}
        >
          <BarChart3 size={14} />
          <span>{isZh ? '數據中心' : 'Insights'}</span>
        </button>
      </nav>

      {/* Compact Right Utility Bar */}
      <div className="topbar-actions">
        {onChangeMapMode && (
          <button
            id="btn-topbar-3d-toggle"
            type="button"
            className={`btn btn-sm topbar-3d-pill ${mapMode === '3d' ? 'is-3d-active' : ''}`}
            onClick={() => {
              onCloseServiceHub?.();
              if (activeView !== 'map') setActiveView('map');
              onChangeMapMode(mapMode === '3d' ? '2d' : '3d');
            }}
            title={
              mapMode === '3d'
                ? isZh
                  ? '目前為 3D 立體地圖，點擊切回 2D 平面'
                  : '3D Active — click for 2D'
                : isZh
                  ? '開啟 3D 立體地形與建築地圖視覺化'
                  : 'Enable 3D Terrain & Buildings Map'
            }
          >
            <Box size={13} />
            <span>{mapMode === '3d' ? (isZh ? '3D 中' : '3D On') : isZh ? '3D' : '3D'}</span>
          </button>
        )}

        {hasUrgentAlert && (
          <button
            type="button"
            className="topbar-alert-pill"
            onClick={() => {
              onCloseServiceHub?.();
              if (activeView !== 'map') setActiveView('map');
              onOpenAlertsDrawer?.(latestEq?.magnitude >= 4.5 && alertTotalCount === 0 ? 'eq' : 'ncdr');
            }}
            title={isZh ? '點擊查看即時警特報與地震速報' : 'View active alerts & earthquakes'}
          >
            <span className="topbar-alert-dot" />
            <AlertTriangle size={12} />
            <span className="num">
              {alertTotalCount > 0 ? (
                <>
                  {alertTotalCount}
                  <span className="topbar-alert-text">{isZh ? ' 警特報' : ' Alerts'}</span>
                </>
              ) : (
                `M${latestEq?.magnitude}`
              )}
            </span>
          </button>
        )}

        {tpeWeather?.liveTemp != null && (
          <button
            type="button"
            className="topbar-wx-pill"
            onClick={() => {
              onCloseServiceHub?.();
              if (activeView !== 'map') setActiveView('map');
              onOpenWeatherDrawer?.('tpe');
            }}
            title={isZh ? '台北即時氣象與空品 (點擊展開22縣市)' : 'Taipei Weather & AQI'}
          >
            <CloudSun size={13} color="var(--accent-primary)" />
            <span className="num">{tpeWeather.liveTemp}°C</span>
            {tpeAqi != null && (
              <span className="num" style={{ color: aqiStyle.color, fontSize: 11 }}>
                · AQI {tpeAqi}
              </span>
            )}
          </button>
        )}

        <button
          id="btn-sync-live"
          type="button"
          className="btn btn-sm"
          onClick={onRefreshLive}
          disabled={loadingLive}
          title={isZh ? '重新同步即時開放資料' : 'Sync live open feeds'}
        >
          <span className="live-dot" />
          <RefreshCw size={13} className={loadingLive ? 'spin' : ''} />
          <span className="live-indicator-label">{isZh ? '同步' : 'Sync'}</span>
        </button>

        <button
          id="btn-share-view"
          type="button"
          className="btn btn-sm"
          onClick={onShareView}
          title={isZh ? '複製跨裝置同步連結' : 'Share view link'}
        >
          <Share2 size={13} />
          <span>{isZh ? '跨裝置' : 'Share'}</span>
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
          id="btn-version-history"
          type="button"
          className="btn btn-sm ver-badge-btn"
          onClick={() => onOpenChangelog?.('changelog')}
          title={isZh ? '版本日誌與開放資料來源' : 'Release Notes & Data Sources'}
        >
          <History size={13} />
          <span>{APP_VERSION}</span>
          {hasUnreadVersion && <span className="ver-unread-dot" />}
        </button>
      </div>
    </header>
  );
}
