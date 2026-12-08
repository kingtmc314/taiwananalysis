import { useMemo, useState } from 'react';
import { Compass, Search, X } from 'lucide-react';
import {
  HIGHWAY_CATS,
  TW_HIGHWAYS,
  computeEtcToll,
  evaluateHighwayLive,
} from '../data/twHighwaysData';

const ROUTE_PILLS = ['國道1號', '國道3號', '國道5號', '台61線', '台74線', '台9線'];

export default function HighwaysDrawer({
  lang,
  cityLive,
  onFocusHighway,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [catFilter, setCatFilter] = useState('all');
  const [routeFilter, setRouteFilter] = useState('');
  const [query, setQuery] = useState('');
  const [tollKm, setTollKm] = useState(120);
  const [sheetPeek, setSheetPeek] = useState(false);

  const enriched = useMemo(
    () => TW_HIGHWAYS.map((h) => ({ ...h, live: evaluateHighwayLive(h, cityLive) })),
    [cityLive]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enriched.filter((it) => {
      if (catFilter !== 'all' && it.cat !== catFilter) return false;
      if (routeFilter && !it.routeNum.includes(routeFilter.replace('線', ''))) return false;
      if (q) {
        const hay = `${it.zh} ${it.en} ${it.connectsZh} ${it.routeNum}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enriched, catFilter, routeFilter, query]);

  const incidentCount = enriched.filter((x) => x.live.flowKey === 'incident').length;
  const congestedCount = enriched.filter((x) => x.live.flowKey === 'congested').length;
  const etcSample = computeEtcToll(tollKm, 'small');

  return (
    <aside className={`inspector ${sheetPeek ? 'sheet-peek' : ''}`} aria-label="Taiwan Highways Live Status">
      <div className="sheet-handle" onClick={() => setSheetPeek((v) => !v)} />
      <div className="inspector-header" style={sheetPeek ? { padding: '8px 12px 10px' } : undefined}>
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#0b5cab', fontWeight: 800 }}>
            <Compass size={13} />
            {isZh ? `全台國道、快道與隧道橋樑 (${enriched.length})` : `Taiwan Highways & Tunnels (${enriched.length})`}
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

        {!sheetPeek && (
          <>
            <h2 className="inspector-title" style={{ fontSize: 15.5 }}>
              {isZh ? '🛣️ 4段色級路況 · 雪隧/蘇花改/南迴 · ETC費率' : '🛣️ 4-State Live Polylines · Tunnels · ETC'}
            </h2>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
              {isZh
                ? `🚨 ${incidentCount} 段事故 · 🟠 ${congestedCount} 段壅塞 · 54 段全覆蓋曲面路網`
                : `🚨 ${incidentCount} Incident · 🟠 ${congestedCount} Congested · 54 OSRM Segments`}
            </div>

            <div style={{ position: 'relative', marginTop: 7 }}>
              <Search size={13} style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="text"
                className="search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isZh ? '搜尋國1、雪山隧道、台74、蘇花改…' : 'Search Freeway 1, Xueshan, Prov. 74…'}
                style={{ paddingLeft: 28, fontSize: 12 }}
              />
            </div>

            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 7 }}>
              {HIGHWAY_CATS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`pill-btn ${catFilter === c.id ? 'active' : ''}`}
                  onClick={() => setCatFilter(c.id)}
                  style={{ fontSize: 10.5, padding: '2px 8px' }}
                >
                  {isZh ? c.zh : c.en}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 5 }}>
              {ROUTE_PILLS.map((rp) => (
                <button
                  key={rp}
                  type="button"
                  className={`pill-btn ${routeFilter === rp ? 'active' : ''}`}
                  onClick={() => setRouteFilter((cur) => (cur === rp ? '' : rp))}
                  style={{ fontSize: 10, padding: '2px 7px' }}
                >
                  {rp}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {!sheetPeek && (
        <div className="inspector-body">
          {/* Quick Taiwan ETC eTag Estimator */}
          <div className="stat-card" style={{ marginBottom: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, fontWeight: 700 }}>
              <span>💳 {isZh ? '國道 ETC 計程通行費試算' : 'Taiwan ETC Toll Calculator'}</span>
              <span className="num" style={{ color: '#0b5cab' }}>
                {tollKm} km → NT${etcSample.afterFree20Nt}
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={400}
              step={5}
              value={tollKm}
              onChange={(e) => setTollKm(Number(e.target.value))}
              style={{ width: '100%', marginTop: 6, accentColor: '#0b5cab' }}
            />
            <div style={{ fontSize: 10.5, color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
              <span>{isZh ? '每日優惠：前 20km 免費' : '20km daily free'}</span>
              <span>{isZh ? `原價 NT$${etcSample.rawNt} (小型車)` : `Raw NT$${etcSample.rawNt}`}</span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {filtered.map((item) => (
              <div
                key={item.id}
                className="child-row"
                onClick={() => onFocusHighway?.(item)}
                style={{ cursor: 'pointer', flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 6 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--text-primary)' }}>
                    {isZh ? item.zh : item.en}
                  </span>
                  <span
                    style={{
                      background: item.live.color,
                      color: '#ffffff',
                      padding: '1px 7px',
                      borderRadius: 999,
                      fontSize: 10,
                      fontWeight: 800,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {isZh ? item.live.labelZh : item.live.labelEn} · {item.live.estSpeedKmh}km/h
                  </span>
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                  {isZh ? item.connectsZh : item.connectsEn} · {item.lengthKm} km
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}
