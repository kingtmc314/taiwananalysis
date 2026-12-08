import { useMemo, useState } from 'react';
import { Anchor, Ship, Wind, X } from 'lucide-react';
import { TW_PORTS } from '../data/twPoisData';

export default function PortsFerryDrawer({
  lang,
  ferryRoutesData,
  liveData,
  cityLive,
  onSelectFerryRoute,
  onFocusPort,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [sheetPeek, setSheetPeek] = useState(false);
  const routes = ferryRoutesData?.routes || [];

  const windWarnings = useMemo(
    () => (cityLive?.ncdrAlerts || []).filter((a) => !a.dismissed && /強風|風力|海象|長浪/.test(`${a.category} ${a.summary}`)),
    [cityLive]
  );

  // Coastal wind snapshots from Open-Meteo
  const coastalWinds = useMemo(() => {
    const map = liveData?.countyLiveMap || {};
    return [
      { id: 'pen', zh: '澎湖海象風速', wind: map.pen?.windKmh },
      { id: 'kin', zh: '金門海域風速', wind: map.kin?.windKmh },
      { id: 'lie', zh: '馬祖海域風速', wind: map.lie?.windKmh },
      { id: 'ttt', zh: '台東富岡/綠島蘭嶼', wind: map.ttt?.windKmh },
      { id: 'pif', zh: '屏東東港/小琉球', wind: map.pif?.windKmh },
    ];
  }, [liveData]);

  return (
    <aside className={`inspector ${sheetPeek ? 'sheet-peek' : ''}`} aria-label="Taiwan Ports & Offshore Ferries">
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
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#0891b2', fontWeight: 800 }}>
            <Ship size={13} />
            {isZh ? `台灣 14 商港與 ${routes.length} 條渡輪航線` : `Taiwan 14 Ports & ${routes.length} Ferries`}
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
      </div>

      <div className="inspector-body">
        {windWarnings.length > 0 && (
          <div className="stat-card" style={{ marginBottom: 10, background: '#fffbeb', borderColor: '#fde68a' }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: '#b45309' }}>
              💨 {isZh ? '海上強風示警（可能影響離島客輪開停航）' : 'Strong Wind Maritime Advisory'}
            </div>
            <div style={{ fontSize: 11, color: '#78350f', marginTop: 3 }}>{windWarnings[0].summary?.slice(0, 120)}</div>
          </div>
        )}

        <div className="stat-card" style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 5, display: 'flex', alignItems: 'center', gap: 5 }}>
            <Wind size={13} color="#0284c7" />
            <span>{isZh ? '即時沿海離島風速參考' : 'Live Offshore Wind Speeds'}</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 11.5 }}>
            {coastalWinds.map((cw) => (
              <div key={cw.id} style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>{cw.zh}</span>
                <b className="num" style={{ color: (cw.wind || 0) >= 35 ? '#dc2626' : '#0284c7' }}>
                  {cw.wind != null ? `${cw.wind} km/h` : '—'}
                </b>
              </div>
            ))}
          </div>
        </div>

        <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}>
          ⛴️ {isZh ? '離島與港灣客運渡輪航線（點擊高亮真實海線）' : 'Real Marine Ferry Routes'}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 }}>
          {routes.map((rt) => (
            <div
              key={rt.id}
              className="child-row"
              onClick={() => onSelectFerryRoute?.(rt)}
              style={{ cursor: 'pointer', flexDirection: 'column', alignItems: 'flex-start', gap: 3 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                <span style={{ fontWeight: 800, fontSize: 12.5 }}>{isZh ? rt.zh : rt.en}</span>
                <span className="num" style={{ fontSize: 11, fontWeight: 800, color: '#0284c7' }}>
                  NT${rt.fareNt} · {rt.durationMin}m
                </span>
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {rt.operatorZh} · {rt.distKm} km
              </div>
            </div>
          ))}
        </div>

        <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}>
          <Anchor size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
          {isZh ? '全台 14 座商港與渡輪碼頭' : '14 Commercial Ports & Ferry Piers'}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          {TW_PORTS.map((p) => (
            <div
              key={p.id}
              className="child-row"
              onClick={() => onFocusPort?.(p)}
              style={{ cursor: 'pointer', justifyContent: 'space-between' }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: 12 }}>{isZh ? p.zh : p.en}</div>
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{p.routes}</div>
              </div>
              <span className="pill-btn" style={{ fontSize: 10, padding: '2px 7px' }}>定位</span>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
