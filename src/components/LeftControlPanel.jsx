import { useMemo, useState } from 'react';
import {
  BarChart3,
  Box,
  Bus,
  Calendar,
  ChevronDown,
  ChevronRight,
  CloudSun,
  Compass,
  Construction,
  CreditCard,
  Crosshair,
  Footprints,
  Globe,
  GraduationCap,
  HeartPulse,
  Layers,
  LayoutGrid,
  Map as MapIcon,
  MapPin,
  Mountain,
  Navigation,
  Plane,
  RotateCcw,
  Route,
  Search,
  ShieldAlert,
  Ship,
  Store,
  TrainFront,
  X,
} from 'lucide-react';
import { COUNTIES, COUNTY_BY_ID, METRICS, REGIONS, URBAN_HUBS } from '../data/twData';
import { RAIL_SYSTEMS } from '../data/twRailData';
import { flattenFutureInfraItems } from '../data/twFutureInfraData';
import {
  APP_DOMAINS,
  BASEMAP_OPTIONS,
  OVERLAY_META_BY_KEY,
  SCENARIO_PRESETS,
  SERVICE_HUB_ITEMS,
} from '../data/twAppCatalog';
import { DEFAULT_MAP_3D_OPTIONS, MAP_3D_STYLES } from '../data/twMap3dConfig';
import { geocodeTaiwanQuery, searchLocalTaiwanCatalog } from '../services/twLiveApi';

const TOTAL_OVERLAY_COUNT = Object.keys(OVERLAY_META_BY_KEY).length;

const SCENARIO_ICONS = {
  map: MapIcon,
  train: TrainFront,
  route: Route,
  alert: ShieldAlert,
  mountain: Mountain,
  store: Store,
  compass: Compass,
  heart: HeartPulse,
};

const SERVICE_ICONS = {
  navigation: Navigation,
  train: TrainFront,
  bus: Bus,
  compass: Compass,
  construction: Construction,
  creditCard: CreditCard,
  plane: Plane,
  ship: Ship,
  search: Search,
  mountain: Mountain,
  shieldAlert: ShieldAlert,
  cloudSun: CloudSun,
  calendar: Calendar,
  footprints: Footprints,
  heartPulse: HeartPulse,
  crosshair: Crosshair,
};

const METRIC_GROUPS = [
  { id: 'realtime', zh: '即時環境與災害潛勢', en: 'Real-Time & Hazard' },
  { id: 'demographics', zh: '人口結構', en: 'Demographics' },
  { id: 'economy', zh: '所得與住宅', en: 'Economy & Housing' },
  { id: 'infra', zh: '交通與生活機能', en: 'Infra & Liveability' },
];

export default function LeftControlPanel({
  lang,
  railTracks,
  busIndex,
  onEnsureBusIndex,
  futureInfraData,
  onEnsureFutureInfra,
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
  mapMode = '2d',
  onChangeMapMode,
  map3dOptions = DEFAULT_MAP_3D_OPTIONS,
  onChangeMap3dOptions,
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
  onSelectFaultFromSearch,
  onSelectFutureInfraFromSearch,
  onOpenServiceAction,
  desktopCollapsed = false,
  sidebarOpen = false,
  onCloseSidebar,
  searchInputRef = null,
}) {
  const isZh = lang === 'zh';
  const [panelTab, setPanelTab] = useState('layers'); // 'layers' | 'explore' | 'services'
  const [activeDomainId, setActiveDomainId] = useState('mobility');
  const [query, setQuery] = useState('');
  const [geoResults, setGeoResults] = useState([]);
  const [geoLoading, setGeoLoading] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState(() => {
    const init = {};
    APP_DOMAINS.forEach((d) => {
      d.groups.forEach((g) => {
        if (g.defaultOpen) init[g.id] = true;
      });
    });
    return init;
  });
  const [schoolSearch, setSchoolSearch] = useState('');
  const [geoLevel, setGeoLevel] = useState('region'); // 'region' | 'county' | 'hub'

  const futureInfraMajorList = useMemo(
    () => flattenFutureInfraItems(futureInfraData, { includeLocal: false }),
    [futureInfraData]
  );

  const localResults = useMemo(
    () =>
      searchLocalTaiwanCatalog(query, {
        railStations: railTracks?.stations,
        busRoutes: busIndex?.routes,
        futureInfraProjects: futureInfraMajorList,
        poiPacks,
        events: eventsData?.events,
      }),
    [query, railTracks, busIndex, futureInfraMajorList, poiPacks, eventsData]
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

  const handleSwitchDomain = (domId) => {
    setActiveDomainId(domId);
    onHubChange?.(domId);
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
    } else if (item.type === 'future_infra') {
      onSelectFutureInfraFromSearch?.(item.data || item);
    } else if (item.type === 'highway') {
      setOverlays((p) => ({ ...p, highways: true }));
      onFocusLocation?.(item.lat, item.lng, 11, 'highways', item.data);
    } else if (item.type === 'poi') {
      setOverlays((p) => ({ ...p, [item.layer]: true }));
      onFocusLocation?.(item.lat, item.lng, 14, item.layer, item.data);
    } else {
      onFocusLocation?.(item.lat, item.lng, 14, null, null);
    }
    if (window.innerWidth <= 1099) onCloseSidebar?.();
  };

  const triggerService = (serviceId) => {
    onOpenServiceAction?.(serviceId);
    if (window.innerWidth <= 1099) onCloseSidebar?.();
  };

  const currentDomain = APP_DOMAINS.find((d) => d.id === activeDomainId) || APP_DOMAINS[0];
  const domainServices = useMemo(
    () => SERVICE_HUB_ITEMS.filter((s) => s.domain === activeDomainId),
    [activeDomainId]
  );

  return (
    <>
      {sidebarOpen && <div className="mobile-backdrop" onClick={onCloseSidebar} />}
      <aside
        className={`sidebar ${sidebarOpen ? 'open' : ''} ${desktopCollapsed ? 'desktop-collapsed' : ''}`}
        aria-label={isZh ? '地圖圖層與探索面板' : 'Map Explorer Panel'}
      >
        {/* Sticky Top Universal Search + 3-Tab Switcher */}
        <div className="sidebar-sticky-head">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-muted)', letterSpacing: '0.03em' }}>
              {isZh ? '全台灣地標・車站・公車・斷層搜尋' : 'Search Taiwan'}
            </span>
            {sidebarOpen && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={onCloseSidebar}
                style={{ padding: '2px 7px', fontSize: 11 }}
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="search-wrap">
            <Search size={14} className="search-icon" />
            <input
              ref={searchInputRef}
              type="text"
              className="search-input"
              value={query}
              onFocus={() => {
                onEnsureBusIndex?.();
                onEnsureFutureInfra?.();
              }}
              onChange={(e) => {
                onEnsureBusIndex?.();
                onEnsureFutureInfra?.();
                setQuery(e.target.value);
                if (!e.target.value.trim()) setGeoResults([]);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleNominatimSearch();
              }}
              placeholder={isZh ? '搜尋縣市、車站、萬大線、國道7號、斷層…' : 'Search city, station, bus, planned road/rail…'}
            />
          </div>

          {query.trim().length >= 2 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {isZh ? `站點/地標符合 ${localResults.length} 筆` : `${localResults.length} matches`}
              </span>
              <button
                type="button"
                className="pill-btn"
                onClick={handleNominatimSearch}
                style={{ fontSize: 10.5, padding: '2px 8px' }}
              >
                {geoLoading ? (isZh ? '查詢中…' : 'Searching…') : isZh ? 'OSM 地理定位' : 'OSM Geocode'}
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
                    {r.type === 'rail'
                      ? '車站'
                      : r.type === 'bus'
                        ? '公車'
                        : r.type === 'fault'
                          ? isZh
                            ? '活動斷層'
                            : 'Fault'
                          : r.type === 'future_infra'
                            ? isZh
                              ? '未來建設'
                              : 'Future'
                            : r.type}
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
                    if (window.innerWidth <= 1099) onCloseSidebar?.();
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

          {/* 3-Tab Panel Switcher */}
          <div className="sidebar-tabs" role="tablist" aria-label="Explorer Panel Sections">
            <button
              type="button"
              role="tab"
              aria-selected={panelTab === 'layers'}
              className={`sidebar-tab-btn ${panelTab === 'layers' ? 'active' : ''}`}
              onClick={() => setPanelTab('layers')}
            >
              <Layers size={13} />
              <span>{isZh ? '圖層' : 'Layers'}</span>
              {activeLayerCount > 0 && (
                <span className="domain-count-badge" style={{ background: 'var(--accent-primary)' }}>
                  {activeLayerCount}
                </span>
              )}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={panelTab === 'explore'}
              className={`sidebar-tab-btn ${panelTab === 'explore' ? 'active' : ''}`}
              onClick={() => setPanelTab('explore')}
            >
              <Globe size={13} />
              <span>{isZh ? '探索' : 'Explore'}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={panelTab === 'services'}
              className={`sidebar-tab-btn ${panelTab === 'services' ? 'active' : ''}`}
              onClick={() => setPanelTab('services')}
            >
              <LayoutGrid size={13} />
              <span>{isZh ? '服務' : 'Services'}</span>
            </button>
          </div>
        </div>

        {/* Tab 1: Layers (Scenarios + Active Tray + 5 Domains & 68 Overlays) */}
        {panelTab === 'layers' && (
          <div className="sidebar-scroll-body">
            {/* Active Dismissible Layers Tray + Quick Clear */}
            {(activeLayerCount > 0 || activeMetric !== 'none') && (
              <div className="sidebar-section" style={{ paddingTop: 9, paddingBottom: 9 }}>
                <div className="active-layers-tray" style={{ marginTop: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                    <span style={{ fontSize: 10.5, fontWeight: 800, color: 'var(--accent-primary)' }}>
                      {isZh
                        ? `使用中圖層 (${activeLayerCount}${activeMetric !== 'none' ? ' + 色塊' : ''})`
                        : `Active (${activeLayerCount})`}
                    </span>
                    <button
                      type="button"
                      onClick={onClearAllLayers}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: '#dc2626',
                        fontSize: 10.5,
                        fontWeight: 800,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3,
                        padding: 0,
                      }}
                    >
                      <RotateCcw size={10} />
                      <span>{isZh ? '全部清空' : 'Reset'}</span>
                    </button>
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
                        {meta?.dashed ? (
                          <span
                            style={{
                              width: 12,
                              height: 0,
                              borderTop: `2px dashed ${meta.dot || '#94a3b8'}`,
                              display: 'inline-block',
                              flexShrink: 0,
                            }}
                          />
                        ) : (
                          <span
                            style={{
                              width: 6,
                              height: 6,
                              borderRadius: '50%',
                              background: meta?.dot || 'var(--accent-primary)',
                            }}
                          />
                        )}
                        <span>{meta?.short || k}</span>
                        <X size={10} />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 8 Quick Scenario Presets */}
            <div className="sidebar-section">
              <div className="section-title">
                <span>{isZh ? '一鍵情境組合' : 'Scenario Presets'}</span>
                <span style={{ fontSize: 10, fontWeight: 600, textTransform: 'none' }}>
                  {isZh ? '點擊套用 / 再按清空' : '1-Tap Toggle'}
                </span>
              </div>
              <div className="scenario-grid">
                {SCENARIO_PRESETS.map((sc) => {
                  const Icon = SCENARIO_ICONS[sc.iconKey] || Compass;
                  const active = activeScenario === sc.id;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      className={`scenario-tile ${active ? 'active' : ''}`}
                      onClick={() => {
                        if (active && sc.id !== 'overview') {
                          onClearAllLayers?.();
                        } else {
                          onSelectScenario?.(sc.id);
                          const mappedDomain =
                            sc.id === 'transit' || sc.id === 'highways'
                              ? 'mobility'
                              : sc.id === 'disaster' || sc.id === 'seismic'
                                ? 'hazards'
                                : sc.id === 'lifestyle'
                                  ? 'living'
                                  : sc.id === 'explore'
                                    ? 'explore'
                                    : sc.id === 'civic'
                                      ? 'civic'
                                      : null;
                          if (mappedDomain) handleSwitchDomain(mappedDomain);
                        }
                      }}
                    >
                      <span
                        className="scenario-tile-icon"
                        style={{
                          background: active ? 'var(--accent-primary)' : `${sc.color}16`,
                          color: active ? '#ffffff' : sc.color,
                        }}
                      >
                        <Icon size={13} />
                      </span>
                      <span>{isZh ? sc.zh : sc.en}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 5-Domain Map Overlay Switcher */}
            <div className="sidebar-section" style={{ borderBottom: 'none' }}>
              <div className="section-title">
                <span>{isZh ? `五大領域地圖圖層 (${TOTAL_OVERLAY_COUNT})` : `5-Domain Overlays (${TOTAL_OVERLAY_COUNT})`}</span>
              </div>

              <div className="domain-tabs-grid">
                {APP_DOMAINS.map((dom) => {
                  const onCnt = dom.groups
                    .flatMap((g) => g.items)
                    .filter((it) => overlays[it.key]).length;
                  const active = activeDomainId === dom.id;
                  return (
                    <button
                      key={dom.id}
                      type="button"
                      className={`domain-tab-btn ${active ? 'active' : ''}`}
                      onClick={() => handleSwitchDomain(dom.id)}
                      style={active ? { borderColor: dom.color, color: dom.color } : undefined}
                    >
                      <span
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: '50%',
                          background: dom.color,
                        }}
                      />
                      <span>{isZh ? dom.shortZh : dom.shortEn}</span>
                      {onCnt > 0 && (
                        <span className="domain-count-badge num" style={{ background: dom.color }}>
                          {onCnt}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                {currentDomain.groups.map((grp) => {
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
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {isZh ? grp.zh : grp.en}
                          </span>
                          <span
                            className="num"
                            style={{
                              fontSize: 10,
                              fontWeight: 800,
                              padding: '1px 6px',
                              borderRadius: 999,
                              background: onCount > 0 ? '#e6f4f7' : '#e2e8f0',
                              color: onCount > 0 ? '#0c6478' : '#475569',
                              flexShrink: 0,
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
                            color: allOn ? '#dc2626' : 'var(--accent-primary)',
                            cursor: 'pointer',
                            padding: '2px 5px',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {allOn ? (isZh ? '全關' : 'Off') : isZh ? '全開' : 'All'}
                        </button>
                      </div>

                      {isOpen && (
                        <div className="toggle-list" style={{ padding: '4px 6px 6px' }}>
                          {grp.items.map((item) => (
                            <label key={item.key} className="toggle-row">
                              <span className="toggle-left" style={{ minWidth: 0, flex: 1 }}>
                                {item.dashed ? (
                                  <span
                                    style={{
                                      width: 16,
                                      height: 0,
                                      borderTop: `${item.dashHeavy ? 3 : 2.2}px dashed ${item.dot}`,
                                      display: 'inline-block',
                                      flexShrink: 0,
                                    }}
                                  />
                                ) : (
                                  <span
                                    style={{
                                      width: 8,
                                      height: 8,
                                      borderRadius: '50%',
                                      background: item.dot,
                                      flexShrink: 0,
                                    }}
                                  />
                                )}
                                <span style={{ lineHeight: 1.35 }}>{isZh ? item.zh : item.en}</span>
                                {item.live && <span className="live-tag">LIVE</span>}
                              </span>
                              <span className="tw-switch">
                                <input
                                  type="checkbox"
                                  checked={!!overlays[item.key]}
                                  onChange={() => toggleOverlay(item.key)}
                                />
                                <span className="tw-switch-slider" />
                              </span>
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
                                        if (window.innerWidth <= 1099) onCloseSidebar?.();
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

              {/* Rail system sub-filters when any rail layer is active */}
              {activeDomainId === 'mobility' &&
                (overlays.thsr || overlays.tra || overlays.mrt || overlays.lrt || overlays.scenic_rail || overlays.cable_car) && (
                  <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px dashed var(--border-light)' }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 5 }}>
                      {isZh ? '軌道系統篩選' : 'Rail System Filter'}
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

              {/* Contextual Specialized Dashboards for Active Domain */}
              {domainServices.length > 0 && (
                <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px dashed var(--border-light)' }}>
                  <div style={{ fontSize: 10.5, fontWeight: 800, color: 'var(--text-muted)', marginBottom: 6 }}>
                    {isZh ? '相關功能看板' : 'Domain Dashboards'}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {domainServices.map((srv) => {
                      const Icon = SERVICE_ICONS[srv.iconKey] || Compass;
                      return (
                        <button
                          key={srv.id}
                          type="button"
                          className="btn btn-sm"
                          onClick={() => triggerService(srv.id)}
                          style={{
                            fontSize: 11,
                            padding: '4px 9px',
                            color: srv.color,
                            borderColor: `${srv.color}33`,
                            background: `${srv.color}0a`,
                          }}
                        >
                          <Icon size={12} />
                          <span>{isZh ? srv.zh : srv.en}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Explore (Geo Switcher, County Choropleth Metrics, 5 Basemaps) */}
        {panelTab === 'explore' && (
          <div className="sidebar-scroll-body">
            <div className="sidebar-section">
              <div className="section-title">
                <span>{isZh ? '三層級地理快速切換' : '3-Level Taiwan Navigation'}</span>
              </div>
              <div className="segmented-control" style={{ marginBottom: 9 }}>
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
                <div className="region-pills" style={{ marginTop: 0 }}>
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
                        if (window.innerWidth <= 1099) onCloseSidebar?.();
                      }}
                    >
                      <span className="region-swatch" style={{ background: reg.color }} />
                      <span>{isZh ? reg.short_zh : reg.short_en}</span>
                    </button>
                  ))}
                </div>
              )}

              {geoLevel === 'county' && (
                <div className="region-pills" style={{ marginTop: 0, maxHeight: 190, overflowY: 'auto' }}>
                  {COUNTIES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className="pill-btn"
                      onClick={() => {
                        onSelectCounty?.(c.id);
                        if (window.innerWidth <= 1099) onCloseSidebar?.();
                      }}
                      style={{ fontSize: 11, padding: '4px 9px' }}
                    >
                      {isZh ? c.name_zh : c.name_en}
                    </button>
                  ))}
                </div>
              )}

              {geoLevel === 'hub' && (
                <div className="region-pills" style={{ marginTop: 0, maxHeight: 190, overflowY: 'auto' }}>
                  {URBAN_HUBS.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      className="pill-btn"
                      onClick={() => {
                        setOverlays((p) => ({ ...p, urban_hubs: true }));
                        onFocusLocation?.(h.center[0], h.center[1], 13, 'urban_hubs', { ...h, lat: h.center[0], lng: h.center[1] });
                        if (window.innerWidth <= 1099) onCloseSidebar?.();
                      }}
                      style={{ fontSize: 10.5, padding: '3px 8px' }}
                    >
                      {isZh ? h.name_zh : h.name_en}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="sidebar-section">
              <div className="section-title">
                <span>{isZh ? '縣市主題統計色塊' : 'County Choropleth Metric'}</span>
              </div>

              <button
                type="button"
                className={`metric-btn ${activeMetric === 'none' ? 'active' : ''}`}
                onClick={() => setActiveMetric('none')}
                style={{ marginBottom: 8 }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <MapIcon size={13} />
                  <span>{isZh ? '無色塊（純淨台灣底圖）' : 'None (Clean Basemap)'}</span>
                </span>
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

            <div className="sidebar-section" style={{ borderBottom: 'none' }}>
              <div className="section-title">
                <span>{isZh ? '地圖維度 (2D 平面 / 3D 立體)' : 'Map Dimension (2D / 3D)'}</span>
              </div>
              <div className="segmented-control" style={{ gridTemplateColumns: 'repeat(2, 1fr)', marginBottom: 10 }}>
                <button
                  type="button"
                  className={`seg-btn ${mapMode === '2d' ? 'active' : ''}`}
                  onClick={() => onChangeMapMode?.('2d')}
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
                >
                  <MapIcon size={12} />
                  <span>{isZh ? '2D 平面地圖' : '2D Flat Map'}</span>
                </button>
                <button
                  type="button"
                  className={`seg-btn ${mapMode === '3d' ? 'active' : ''}`}
                  onClick={() => onChangeMapMode?.('3d')}
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
                >
                  <Box size={12} />
                  <span>{isZh ? '3D 立體地圖' : '3D Terrain Map'}</span>
                </button>
              </div>

              {mapMode === '3d' ? (
                <>
                  <div className="section-title" style={{ marginTop: 4 }}>
                    <span>{isZh ? '3D 開源底圖風格選擇' : '3D Open-Source Style'}</span>
                  </div>
                  <div className="basemap-grid">
                    {MAP_3D_STYLES.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        className={`seg-btn ${map3dOptions?.style3d === st.id ? 'active' : ''}`}
                        style={{
                          border:
                            map3dOptions?.style3d === st.id
                              ? '1.5px solid var(--accent-primary)'
                              : '1px solid var(--border-light)',
                          background: map3dOptions?.style3d === st.id ? 'var(--bg-active)' : 'var(--bg-subtle)',
                          padding: '8px 6px',
                          textAlign: 'left',
                        }}
                        onClick={() =>
                          onChangeMap3dOptions?.((prev) => ({
                            ...DEFAULT_MAP_3D_OPTIONS,
                            ...(prev || {}),
                            style3d: st.id,
                          }))
                        }
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span
                            style={{
                              width: 11,
                              height: 11,
                              borderRadius: 4,
                              background: st.swatch,
                              flexShrink: 0,
                              border: '1px solid rgba(15,23,42,0.18)',
                            }}
                          />
                          <span style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--text-primary)' }}>
                            {isZh ? st.zh : st.en}
                          </span>
                        </div>
                        <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 3, lineHeight: 1.3 }}>
                          {isZh ? st.descZh : st.descEn}
                        </div>
                      </button>
                    ))}
                  </div>
                  <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 8, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Box size={11} />
                    <span>{isZh ? '引擎：MapLibre GL + AWS DEM 地形 + OpenFreeMap 3D 建築' : 'Engine: MapLibre GL + AWS DEM + OpenFreeMap'}</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="section-title" style={{ marginTop: 4 }}>
                    <span>{isZh ? '台灣測繪底圖切換 (2D)' : 'Taiwan Basemap (2D)'}</span>
                  </div>
                  <div className="basemap-grid">
                    {BASEMAP_OPTIONS.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        className={`seg-btn ${basemap === b.id ? 'active' : ''}`}
                        style={{
                          border: basemap === b.id ? '1.5px solid var(--accent-primary)' : '1px solid var(--border-light)',
                          background: basemap === b.id ? 'var(--bg-active)' : 'var(--bg-subtle)',
                          padding: '8px 6px',
                          textAlign: 'left',
                        }}
                        onClick={() => setBasemap(b.id)}
                      >
                        <div style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--text-primary)' }}>
                          {isZh ? b.zh : b.en}
                        </div>
                        <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>
                          {b.descZh}
                        </div>
                      </button>
                    ))}
                  </div>
                  <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 8, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <MapPin size={11} />
                    <span>{isZh ? '圖磚來源：內政部國土測繪中心 (NLSC) / OSM' : 'Tiles: NLSC Taiwan & OSM'}</span>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Tab 3: All 15 Specialized Live Services Organized by Domain */}
        {panelTab === 'services' && (
          <div className="sidebar-scroll-body">
            {APP_DOMAINS.map((dom) => {
              const items = SERVICE_HUB_ITEMS.filter((s) => s.domain === dom.id);
              if (!items.length) return null;
              return (
                <div key={dom.id} className="sidebar-section">
                  <div className="section-title">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: dom.color }}>
                      <span style={{ width: 7, height: 7, borderRadius: '50%', background: dom.color }} />
                      <span>{isZh ? dom.zh : dom.en}</span>
                    </span>
                    <BarChart3 size={11} color="var(--text-muted)" />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {items.map((srv) => {
                      const Icon = SERVICE_ICONS[srv.iconKey] || Compass;
                      return (
                        <button
                          key={srv.id}
                          type="button"
                          className="child-row"
                          onClick={() => triggerService(srv.id)}
                          style={{ padding: '8px 10px' }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                            <span
                              style={{
                                width: 30,
                                height: 30,
                                borderRadius: 8,
                                background: `${srv.color}16`,
                                color: srv.color,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                              }}
                            >
                              <Icon size={15} />
                            </span>
                            <div style={{ minWidth: 0, textAlign: 'left' }}>
                              <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--text-primary)' }}>
                                {isZh ? srv.zh : srv.en}
                              </div>
                              <div style={{ fontSize: 10.5, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {isZh ? srv.descZh : srv.descEn}
                              </div>
                            </div>
                          </div>
                          <ChevronRight size={14} color="var(--text-muted)" style={{ flexShrink: 0 }} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </aside>
    </>
  );
}
