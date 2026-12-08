import { useMemo, useState } from 'react';
import { Plane, Search, X } from 'lucide-react';
import { TW_AIRPORTS } from '../data/twPoisData';

export default function AirportDrawer({
  lang,
  flightsData,
  onFocusAirport,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [dirTab, setDirTab] = useState('departures'); // 'departures' | 'arrivals' | 'all_airports'
  const [query, setQuery] = useState('');
  const [terminalFilter, setTerminalFilter] = useState('ALL');
  const [sheetPeek, setSheetPeek] = useState(false);

  const rows = useMemo(() => {
    if (dirTab === 'all_airports') return [];
    const list = dirTab === 'departures' ? flightsData?.departures || [] : flightsData?.arrivals || [];
    const q = query.trim().toLowerCase();
    return list.filter((r) => {
      if (terminalFilter !== 'ALL' && r.terminal !== terminalFilter) return false;
      if (q) {
        const hay = `${r.flight} ${r.airlineZh} ${r.iata} ${r.cityZh} ${r.cityEn} ${r.status}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).slice(0, 80);
  }, [dirTab, flightsData, query, terminalFilter]);

  const summary = flightsData?.summary || {};

  return (
    <aside className={`inspector ${sheetPeek ? 'sheet-peek' : ''}`} aria-label="Taoyuan Airport & Taiwan Airports">
      <div
        className="sheet-handle"
        role="button"
        tabIndex={0}
        onClick={() => setSheetPeek((v) => !v)}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setSheetPeek((v) => !v)}
        aria-label={isZh ? '縮合或展開詳情面板' : 'Toggle sheet height'}
      />
      <div className="inspector-header" style={sheetPeek ? { padding: '8px 12px 10px' } : undefined}>
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#0369a1', fontWeight: 800 }}>
            <Plane size={13} />
            {isZh ? '桃園機場 (TPE) 實時航班 & 全台 12 機場' : 'TPE Live Flights & 12 Taiwan Airports'}
          </span>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <button type="button" className="btn btn-sm mobile-peek-btn" onClick={() => setSheetPeek((v) => !v)}>
              {sheetPeek ? (isZh ? '展開' : 'Expand') : (isZh ? '🗺️ 睇地圖' : 'Map')}
            </button>
            <button type="button" className="btn btn-sm" onClick={onClose} style={{ padding: '2px 5px' }}>
              <X size={14} />
            </button>
          </div>
        </div>

        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
          {isZh
            ? `總離境 ${summary.totalDepartures ?? '—'} · 總入境 ${summary.totalArrivals ?? '—'} · 延誤 ${summary.delayed ?? 0} · 取消 ${summary.cancelled ?? 0}`
            : `Dep ${summary.totalDepartures ?? '—'} · Arr ${summary.totalArrivals ?? '—'} · Delayed ${summary.delayed ?? 0}`}
        </div>

        <div style={{ display: 'flex', gap: 5, marginTop: 8, flexWrap: 'wrap' }}>
          {[
            { id: 'departures', zh: '出發 Departures', en: 'Departures' },
            { id: 'arrivals', zh: '抵達 Arrivals', en: 'Arrivals' },
            { id: 'all_airports', zh: '全台 12 機場', en: '12 Airports' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              className={`pill-btn ${dirTab === t.id ? 'active' : ''}`}
              onClick={() => setDirTab(t.id)}
              style={{ fontSize: 11, padding: '3px 9px' }}
            >
              {isZh ? t.zh : t.en}
            </button>
          ))}
        </div>

        {dirTab !== 'all_airports' && (
          <div style={{ display: 'flex', gap: 6, marginTop: 7, alignItems: 'center' }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <Search size={13} style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="text"
                className="search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isZh ? '搜尋航班 BR867、東京 NRT、香港 HKG…' : 'Search flight, IATA, city…'}
                style={{ paddingLeft: 28, fontSize: 12 }}
              />
            </div>
            {['ALL', 'T1', 'T2'].map((tm) => (
              <button
                key={tm}
                type="button"
                className={`pill-btn ${terminalFilter === tm ? 'active' : ''}`}
                onClick={() => setTerminalFilter(tm)}
                style={{ fontSize: 10.5, padding: '3px 8px' }}
              >
                {tm}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="inspector-body">
        {dirTab === 'all_airports' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {TW_AIRPORTS.map((apt) => (
              <div
                key={apt.id}
                className="child-row"
                onClick={() => onFocusAirport?.(apt)}
                style={{ cursor: 'pointer', justifyContent: 'space-between', alignItems: 'center' }}
              >
                <div>
                  <div style={{ fontWeight: 800, fontSize: 13 }}>
                    <span style={{ color: '#0369a1', marginRight: 6 }}>{apt.iata}</span>
                    {isZh ? apt.zh : apt.en}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{apt.kind}</div>
                </div>
                <span className="pill-btn" style={{ fontSize: 10.5, padding: '2px 7px' }}>
                  {isZh ? '定位' : 'Map'}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {rows.map((f, idx) => {
              const stBad = /延誤|取消|DELAY|CANCEL/i.test(f.status);
              const stGood = /準時|已到|已起飛|登機|ON TIME|ARRIVED|DEPARTED|BOARDING/i.test(f.status);
              return (
                <div key={`${f.flight}-${idx}`} className="child-row" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 3 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                    <span style={{ fontWeight: 800, fontSize: 12.5 }}>
                      <span className="num" style={{ color: '#0369a1', marginRight: 6 }}>{f.flight}</span>
                      {f.cityZh || f.cityEn} ({f.iata})
                    </span>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 800,
                        padding: '1px 6px',
                        borderRadius: 999,
                        background: stBad ? '#fef2f2' : stGood ? '#ecfdf5' : '#f1f5f9',
                        color: stBad ? '#dc2626' : stGood ? '#047857' : '#475569',
                      }}
                    >
                      {f.status}
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', display: 'flex', gap: 10 }}>
                    <span>{f.terminal} {f.gate ? `Gate ${f.gate}` : ''}</span>
                    <span className="num">{f.schedDate} {f.schedTime}</span>
                    <span>{f.airlineZh}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
