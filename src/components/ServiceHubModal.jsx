import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bus,
  Calendar,
  CloudSun,
  Compass,
  Construction,
  CreditCard,
  Crosshair,
  Footprints,
  HeartPulse,
  Map as MapIcon,
  Mountain,
  Navigation,
  Plane,
  Route,
  Search,
  ShieldAlert,
  Ship,
  Store,
  TrainFront,
  X,
} from 'lucide-react';
import { APP_DOMAINS, SCENARIO_PRESETS, SERVICE_HUB_ITEMS } from '../data/twAppCatalog';
import { RAIL_INTERCHANGE_HUBS } from '../data/twRailInterchange';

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

export default function ServiceHubModal({
  lang,
  isOpen,
  onClose,
  liveData,
  cityLive,
  earthquakes,
  flightsData,
  eventsData,
  ferryRoutesData,
  busIndex,
  activeScenario,
  onSelectScenario,
  onClearAllLayers,
  onSelectService,
}) {
  const isZh = lang === 'zh';
  const [query, setQuery] = useState('');
  const [activeDomain, setActiveDomain] = useState('all');

  const rawWarnings = cityLive?.weatherWarnings || [];
  const rawNcdr = (cityLive?.ncdrAlerts || []).filter((a) => !a.dismissed);
  const alertTotalCount = rawWarnings.length + rawNcdr.length;
  const eqCount = earthquakes?.length || 0;
  const latestEq = earthquakes?.[0] || null;
  const tpeWeather = liveData?.countyLiveMap?.tpe;
  const totalFlights =
    (flightsData?.summary?.totalArrivals || 0) + (flightsData?.summary?.totalDepartures || 0);
  const eventsCount = eventsData?.events?.length || eventsData?.count || 28;
  const ferryCount = ferryRoutesData?.routes?.length || ferryRoutesData?.count || 13;
  const busRouteCount = busIndex?.totalRoutes || 2667;

  const badgeById = useMemo(
    () => ({
      journey: isZh ? '早 / 樂 / 安' : 'Fast / Easy',
      interchange: `${RAIL_INTERCHANGE_HUBS.length} ${isZh ? '樞紐' : 'Hubs'}`,
      future_infra: isZh ? '4 類・104 案' : '4 Cats · 104',
      bus: `${busRouteCount.toLocaleString()} ${isZh ? '路線' : 'Routes'}`,
      highways: '54 LIVE',
      etc: '326',
      airport: totalFlights > 0 ? `${totalFlights} ${isZh ? '架次' : 'Flights'}` : 'TPE LIVE',
      ports: `${ferryCount} ${isZh ? '航線' : 'Ferries'}`,
      route: '589+',
      seismic: isZh ? '36斷層 + TEM' : '36 Faults',
      alerts_eq: alertTotalCount > 0 ? `${alertTotalCount} ${isZh ? '警報' : 'Alerts'}` : `M${latestEq?.magnitude ?? '—'} (${eqCount})`,
      weather: tpeWeather?.liveTemp != null ? `${tpeWeather.liveTemp}°C · AQI ${tpeWeather.liveAqi ?? '—'}` : '22 LIVE',
      events: `${eventsCount} ${isZh ? '場' : 'Evts'}`,
      running: '29',
      medical: '520+',
      nearby: 'GPS LIVE',
    }),
    [isZh, busRouteCount, totalFlights, ferryCount, alertTotalCount, latestEq, eqCount, tpeWeather, eventsCount]
  );

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SERVICE_HUB_ITEMS.filter((item) => {
      if (activeDomain !== 'all' && item.domain !== activeDomain) return false;
      if (!q) return true;
      return `${item.zh} ${item.en} ${item.descZh} ${item.descEn}`.toLowerCase().includes(q);
    });
  }, [query, activeDomain]);

  if (!isOpen) return null;

  const groupedDomains = APP_DOMAINS.filter((d) =>
    filteredItems.some((it) => it.domain === d.id)
  );

  return (
    <div className="service-hub-backdrop" onClick={onClose}>
      <section
        className="service-hub-panel"
        role="dialog"
        aria-modal="true"
        aria-label={isZh ? '台脈通即時服務中心' : 'TW Pulse Service Hub'}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="service-hub-head">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-primary)' }}>
                {isZh ? `台脈通 TW Pulse · ${SERVICE_HUB_ITEMS.length} 大即時功能中心` : 'TW Pulse · Live Services Directory'}
              </div>
              <h2 style={{ margin: '2px 0 0', fontSize: 18, fontWeight: 800 }}>
                {isZh ? '選擇即時服務與分析看板' : 'Launch Live Service or Dashboard'}
              </h2>
            </div>
            <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close service hub">
              <X size={16} />
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="search-wrap" style={{ flex: '1 1 220px' }}>
              <Search size={14} className="search-icon" />
              <input
                type="text"
                className="search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isZh ? '篩選功能（例如：乘換、興建中、公車、斷層、醫院…）' : 'Filter services (rail, construction, bus, fault, medical…)'}
                style={{ paddingTop: 7, paddingBottom: 7, fontSize: 12.5 }}
              />
            </div>

            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`pill-btn ${activeDomain === 'all' ? 'active' : ''}`}
                onClick={() => setActiveDomain('all')}
              >
                {isZh ? `全部 (${SERVICE_HUB_ITEMS.length})` : `All (${SERVICE_HUB_ITEMS.length})`}
              </button>
              {APP_DOMAINS.filter((d) => SERVICE_HUB_ITEMS.some((i) => i.domain === d.id)).map((dom) => (
                <button
                  key={dom.id}
                  type="button"
                  className={`pill-btn ${activeDomain === dom.id ? 'active' : ''}`}
                  onClick={() => setActiveDomain(dom.id)}
                >
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: dom.color }} />
                  <span>{isZh ? dom.shortZh : dom.shortEn}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="service-hub-body">
          {/* Compact Live Alert Strip Inside Hub (never blocks map) */}
          {(alertTotalCount > 0 || (latestEq && latestEq.magnitude >= 4.5)) && (
            <button
              type="button"
              onClick={() => onSelectService?.(latestEq?.magnitude >= 4.5 ? 'alerts_eq' : 'alerts_ncdr')}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                padding: '10px 13px',
                borderRadius: 12,
                border: '1px solid #fecaca',
                background: 'linear-gradient(90deg, #fef2f2 0%, #fff7ed 100%)',
                color: '#991b1b',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                <AlertTriangle size={16} color="#dc2626" style={{ flexShrink: 0 }} />
                <div style={{ fontSize: 12, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {isZh
                    ? `目前有效警特報 ${alertTotalCount} 則${latestEq ? ` · 最新地震 M${latestEq.magnitude} ${latestEq.locationZh}` : ''}`
                    : `${alertTotalCount} Active Weather/NCDR Alerts${latestEq ? ` · M${latestEq.magnitude} ${latestEq.locationEn || latestEq.locationZh}` : ''}`}
                </div>
              </div>
              <span style={{ fontSize: 11.5, fontWeight: 800, whiteSpace: 'nowrap', color: '#dc2626' }}>
                {isZh ? '查看即時防災 ›' : 'Open Alerts ›'}
              </span>
            </button>
          )}

          {/* Quick 1-Tap Map Scenario Presets */}
          {!query.trim() && activeDomain === 'all' && (
            <div>
              <div className="service-hub-domain-title">
                <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-secondary)' }}>
                  {isZh ? '一鍵情境圖層組合' : '1-Tap Map Scenarios'}
                </span>
                {activeScenario && activeScenario !== 'overview' && (
                  <button
                    type="button"
                    className="pill-btn"
                    onClick={() => {
                      onClearAllLayers?.();
                      onClose?.();
                    }}
                    style={{ fontSize: 10.5, padding: '2px 8px', color: '#dc2626', borderColor: '#fecaca' }}
                  >
                    {isZh ? '清空圖層' : 'Clear Map'}
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {SCENARIO_PRESETS.map((sc) => {
                  const Icon = SCENARIO_ICONS[sc.iconKey] || Compass;
                  const active = activeScenario === sc.id;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      className={`pill-btn ${active ? 'active' : ''}`}
                      onClick={() => {
                        onSelectScenario?.(sc.id);
                        onClose?.();
                      }}
                      style={{
                        padding: '5px 10px',
                        fontSize: 11.5,
                        fontWeight: 700,
                      }}
                    >
                      <Icon size={12} color={active ? '#ffffff' : sc.color} />
                      <span>{isZh ? sc.zh : sc.en}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Categorized 5-Domain Service Tiles */}
          {groupedDomains.map((dom) => {
            const items = filteredItems.filter((it) => it.domain === dom.id);
            return (
              <div key={dom.id}>
                <div className="service-hub-domain-title">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 3,
                        background: dom.color,
                        display: 'inline-block',
                      }}
                    />
                    <span style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--text-primary)' }}>
                      {isZh ? dom.zh : dom.en}
                    </span>
                  </div>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {items.length} {isZh ? '項工具' : 'tools'}
                  </span>
                </div>

                <div className="service-hub-grid">
                  {items.map((item) => {
                    const Icon = SERVICE_ICONS[item.iconKey] || Compass;
                    const badge = badgeById[item.id];
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className="service-hub-tile"
                        onClick={() => onSelectService?.(item.id)}
                      >
                        <span
                          className="service-hub-icon-box"
                          style={{ background: `${item.color}16`, color: item.color }}
                        >
                          <Icon size={18} />
                        </span>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div className="service-hub-tile-title">
                            <span>{isZh ? item.zh : item.en}</span>
                            {badge && <span className="service-hub-badge num">{badge}</span>}
                          </div>
                          <div className="service-hub-tile-desc">
                            {isZh ? item.descZh : item.descEn}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {filteredItems.length === 0 && (
            <div style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)', fontSize: 13 }}>
              {isZh ? '找不到相符的即時服務，請改用其他關鍵字。' : 'No matching services found.'}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
