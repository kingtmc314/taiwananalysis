import { useMemo, useState } from 'react';
import { Activity, AlertTriangle, ExternalLink, MapPin, Newspaper, ShieldAlert, X } from 'lucide-react';
import { getEarthquakeColor } from '../utils/metrics';

const NEWS_CAT_META = {
  earthquake: { zh: '地震', en: 'Quake', bg: '#fef2f2', color: '#dc2626' },
  traffic: { zh: '交通', en: 'Traffic', bg: '#fff7ed', color: '#ea580c' },
  utility: { zh: '水電', en: 'Utility', bg: '#fefce8', color: '#ca8a04' },
  weather: { zh: '氣象', en: 'Weather', bg: '#eff6ff', color: '#0284c7' },
  civic: { zh: '地方', en: 'Local', bg: '#eef2ff', color: '#4f46e5' },
};

export default function CityAlertsDrawer({
  lang,
  initialTab = 'news',
  cityLive,
  earthquakes,
  onFocusPoi,
  onOpenSeismicDrawer,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [tab, setTab] = useState(initialTab);
  const [newsLocOnly, setNewsLocOnly] = useState(false);
  const [sheetPeek, setSheetPeek] = useState(false);

  const liveNews = cityLive?.liveNews || [];
  const geoNewsCount = useMemo(() => liveNews.filter((n) => n.hasLocation).length, [liveNews]);
  const shownNews = useMemo(
    () => (newsLocOnly ? liveNews.filter((n) => n.hasLocation) : liveNews),
    [liveNews, newsLocOnly]
  );

  const ncdrAlerts = cityLive?.ncdrAlerts || [];
  const cwaWarnings = cityLive?.weatherWarnings || [];
  const incidents = cityLive?.trafficIncidents || [];
  const roadworks = cityLive?.roadworks || [];
  const waterSusp = cityLive?.waterSuspensions || [];
  const powerOut = cityLive?.powerOutages || [];

  return (
    <aside className={`inspector ${sheetPeek ? 'sheet-peek' : ''}`} aria-label="Taiwan Live Monitoring Drawer">
      <div className="sheet-handle" onClick={() => setSheetPeek((v) => !v)} />
      <div className="inspector-header" style={sheetPeek ? { padding: '8px 12px 10px' } : undefined}>
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#0b5cab', fontWeight: 800 }}>
            <ShieldAlert size={13} />
            {isZh ? '台灣即時防災、地震與新聞中心' : 'Taiwan Live Alerts, Seismic & News'}
          </span>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setSheetPeek((v) => !v)}
              style={{
                padding: '2px 7px',
                fontSize: 11,
                fontWeight: 700,
                background: sheetPeek ? '#0f172a' : '#eff6ff',
                color: sheetPeek ? '#ffffff' : '#1d4ed8',
                borderColor: sheetPeek ? '#0f172a' : '#93c5fd',
              }}
            >
              {sheetPeek ? (isZh ? '展開 ▴' : 'Expand ▴') : (isZh ? '🗺️ 縮細睇地圖' : '🗺️ Map')}
            </button>
            <button type="button" className="btn btn-sm" onClick={onClose} style={{ padding: '2px 5px' }}>
              <X size={14} />
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 5, marginTop: 8, flexWrap: 'wrap' }}>
          {[
            { id: 'news', zh: `即時新聞 (${liveNews.length})`, en: `News (${liveNews.length})` },
            { id: 'eq', zh: `地震監察 (${earthquakes.length})`, en: `Quakes (${earthquakes.length})` },
            { id: 'ncdr', zh: `防災示警 (${ncdrAlerts.length + cwaWarnings.length})`, en: `NCDR (${ncdrAlerts.length + cwaWarnings.length})` },
            { id: 'utility', zh: `路況水電 (${incidents.length + roadworks.length + waterSusp.length + powerOut.length})`, en: `Traffic/Util` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              className={`pill-btn ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
              style={{ fontSize: 11, padding: '3px 9px' }}
            >
              {isZh ? t.zh : t.en}
            </button>
          ))}
        </div>
      </div>

      {!sheetPeek && (
        <div className="inspector-body">
          {tab === 'news' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    type="button"
                    className={`pill-btn ${!newsLocOnly ? 'active' : ''}`}
                    onClick={() => setNewsLocOnly(false)}
                    style={{ fontSize: 10.5, padding: '2px 8px' }}
                  >
                    {isZh ? `全部 (${liveNews.length})` : `All (${liveNews.length})`}
                  </button>
                  <button
                    type="button"
                    className={`pill-btn ${newsLocOnly ? 'active' : ''}`}
                    onClick={() => setNewsLocOnly(true)}
                    style={{ fontSize: 10.5, padding: '2px 8px' }}
                  >
                    <MapPin size={10} />
                    {isZh ? `已定位 (${geoNewsCount})` : `On Map (${geoNewsCount})`}
                  </button>
                </div>
                <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                  {isZh ? '來源：公視 PTS · 中央社 · 自由' : 'PTS · CNA · LTN'}
                </span>
              </div>

              {shownNews.map((n) => {
                const cm = NEWS_CAT_META[n.cat] || NEWS_CAT_META.civic;
                const canLocate = Boolean(n.hasLocation && Number.isFinite(n.lat) && Number.isFinite(n.lng));
                return (
                  <div
                    key={n.id}
                    className="child-row"
                    onClick={() => {
                      if (canLocate) {
                        onFocusPoi?.(n.lat, n.lng, 'live_news', { zh: n.title, en: n.title, ...n });
                      }
                    }}
                    style={{
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      cursor: canLocate ? 'pointer' : 'default',
                      gap: 4,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <span style={{ background: cm.bg, color: cm.color, padding: '1px 6px', borderRadius: 4, fontSize: 10, fontWeight: 700 }}>
                          {isZh ? cm.zh : cm.en}
                        </span>
                        <span style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-muted)' }}>{n.source}</span>
                        {n.locationZh && (
                          <span style={{ fontSize: 10.5, color: '#0b5cab', fontWeight: 700 }}>
                            📍 {n.locationZh}
                          </span>
                        )}
                      </div>
                      {n.link && (
                        <a
                          href={n.link}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          style={{ color: '#64748b' }}
                        >
                          <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.4 }}>
                      {n.title}
                    </div>
                    {n.desc && (
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                        {n.desc.slice(0, 110)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'eq' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {isZh ? '整合中央氣象署 (CWA) 顯著/小區域地震及 USGS 即時震源監測' : 'Merged CWA + USGS Taiwan Seismic Feed'}
              </div>
              {onOpenSeismicDrawer && (
                <div
                  className="stat-card"
                  style={{
                    background: 'linear-gradient(135deg, #fff1f2 0%, #fff7ed 100%)',
                    borderColor: '#fecdd3',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 11.5, fontWeight: 800, color: '#9f1239' }}>
                      🏔️ {isZh ? 'TEM PSHA2020 未來 50 年全臺強震機率' : 'TEM PSHA2020 50-Yr Major Quake Prob'}
                    </span>
                    <span className="num" style={{ fontSize: 11, fontWeight: 800, color: '#dc2626' }}>
                      M≥6.5: 99% · M≥7.0: 54%
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onOpenSeismicDrawer('faults')}
                    style={{
                      width: '100%',
                      justifyContent: 'center',
                      background: '#ffffff',
                      borderColor: '#fda4af',
                      color: '#9f1239',
                      fontWeight: 700,
                      fontSize: 11.5,
                    }}
                  >
                    {isZh ? '查看 36 條活動斷層、地質圖與未來發震機率 ›' : 'Inspect 36 Active Faults, Geology & Probabilities ›'}
                  </button>
                </div>
              )}
              {earthquakes.map((eq) => {
                const col = getEarthquakeColor(eq.magnitude);
                return (
                  <div
                    key={eq.id}
                    className="child-row"
                    onClick={() =>
                      onFocusPoi?.(eq.lat, eq.lng, 'earthquakes', {
                        zh: `M${eq.magnitude} ${eq.locationZh}`,
                        en: `M${eq.magnitude} Earthquake`,
                        ...eq,
                      })
                    }
                    style={{ cursor: 'pointer', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <div
                        style={{
                          width: 42,
                          height: 42,
                          borderRadius: 10,
                          background: col,
                          color: '#ffffff',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          fontWeight: 800,
                        }}
                      >
                        <span style={{ fontSize: 13 }}>M{eq.magnitude}</span>
                        <span style={{ fontSize: 9.5 }}>{eq.maxIntensity}</span>
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                          {eq.locationZh}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                          {eq.source} · {eq.eqNo} · {eq.timeStr} · 深度 {eq.depthKm} km
                        </div>
                      </div>
                    </div>
                    <Activity size={14} color={col} />
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'ncdr' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {cwaWarnings.map((w) => (
                <div key={w.code} className="stat-card" style={{ borderColor: '#fca5a5', background: '#fef2f2' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, color: '#b91c1c', fontSize: 13 }}>
                    <AlertTriangle size={14} />
                    <span>{isZh ? w.titleZh : w.titleEn}</span>
                  </div>
                  <div style={{ fontSize: 11, color: '#7f1d1d', marginTop: 3 }}>
                    發布：{w.issued} · 有效至：{w.validTo}
                  </div>
                  <div style={{ fontSize: 11.5, color: '#334155', marginTop: 5, whiteSpace: 'pre-line', lineHeight: 1.45 }}>
                    {(isZh ? w.contentZh : w.contentEn)?.slice(0, 260)}
                  </div>
                </div>
              ))}

              {ncdrAlerts.map((a) => (
                <div
                  key={a.id}
                  className="child-row"
                  onClick={() => {
                    if (a.hasLocation && Number.isFinite(a.lat)) {
                      onFocusPoi?.(a.lat, a.lng, 'ncdr_alerts', { zh: `${a.category} · ${a.locationZh}`, en: a.title, ...a });
                    }
                  }}
                  style={{
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    cursor: a.hasLocation ? 'pointer' : 'default',
                    opacity: a.dismissed ? 0.65 : 1,
                    gap: 4,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', fontSize: 11 }}>
                    <span style={{ fontWeight: 800, color: a.dismissed ? '#64748b' : '#d97706' }}>
                      {a.dismissed ? '✓ 已解除 · ' : '📢 '}
                      {a.category} · {a.locationZh}
                    </span>
                    <span style={{ color: 'var(--text-muted)' }}>{a.updated?.slice(0, 16).replace('T', ' ')}</span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-primary)', lineHeight: 1.45 }}>
                    {a.summary || a.title}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'utility' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[...incidents, ...roadworks, ...waterSusp, ...powerOut].length === 0 ? (
                <div className="stat-card" style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
                  <Newspaper size={18} style={{ marginBottom: 4 }} />
                  <div>{isZh ? '目前自動偵測無重大突發停水電或事故回報' : 'No active major traffic/utility incidents detected'}</div>
                </div>
              ) : (
                [...incidents, ...roadworks, ...waterSusp, ...powerOut].map((it) => (
                  <div
                    key={it.id}
                    className="child-row"
                    onClick={() => {
                      if (Number.isFinite(it.lat)) {
                        onFocusPoi?.(it.lat, it.lng, 'traffic_incidents', it);
                      }
                    }}
                    style={{ flexDirection: 'column', alignItems: 'flex-start', cursor: 'pointer', gap: 3 }}
                  >
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#dc2626' }}>
                      📍 {it.matchedLocation || it.locationZh || '台灣'} · {it.source}
                    </div>
                    <div style={{ fontSize: 12.5, fontWeight: 700 }}>{it.zh}</div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
