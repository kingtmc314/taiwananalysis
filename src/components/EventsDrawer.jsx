import { useMemo, useState } from 'react';
import { Calendar, MapPin, Sparkles, X } from 'lucide-react';
import { TW_HIGHWAYS, evaluateHighwayLive } from '../data/twHighwaysData';

const EVENT_CATS = [
  { id: 'all', zh: '全部盛事', en: 'All' },
  { id: 'concert', zh: '演唱會/場館', en: 'Concerts' },
  { id: 'running', zh: '馬拉松/泳渡', en: 'Running' },
  { id: 'festival', zh: '民俗祭典/花火', en: 'Festivals' },
  { id: 'sports', zh: '體育/展覽', en: 'Sports/Expo' },
];

export default function EventsDrawer({
  lang,
  eventsData,
  cityLive,
  onFocusEvent,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [cat, setCat] = useState('all');
  const [sheetPeek, setSheetPeek] = useState(false);

  const events = useMemo(() => {
    const list = eventsData?.events || [];
    if (cat === 'all') return list;
    return list.filter((e) => e.cat === cat);
  }, [eventsData, cat]);

  const hwMap = useMemo(() => Object.fromEntries(TW_HIGHWAYS.map((h) => [h.id, h])), []);

  return (
    <aside className={`inspector ${sheetPeek ? 'sheet-peek' : ''}`} aria-label="Taiwan Major Events">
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
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#db2777', fontWeight: 800 }}>
            <Sparkles size={13} />
            {isZh ? `台灣大型活動與人潮路況監察 (${events.length})` : `Taiwan Major Events (${events.length})`}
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

        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 8 }}>
          {EVENT_CATS.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`pill-btn ${cat === c.id ? 'active' : ''}`}
              onClick={() => setCat(c.id)}
              style={{ fontSize: 10.5, padding: '2px 8px' }}
            >
              {isZh ? c.zh : c.en}
            </button>
          ))}
        </div>
      </div>

      <div className="inspector-body">
        {!events.length ? (
          <div className="stat-card" style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
            {isZh ? '正在載入台灣大型盛事活動資料…' : 'Loading Taiwan events…'}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {events.map((ev) => {
              const nearHw = (ev.nearbyHwIds || []).map((id) => hwMap[id]).filter(Boolean)[0];
              const hwLive = nearHw ? evaluateHighwayLive(nearHw, cityLive) : null;
              return (
                <div
                  key={ev.id}
                  className="child-row"
                  onClick={() => onFocusEvent?.(ev)}
                  style={{ cursor: 'pointer', flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontWeight: 800, fontSize: 13 }}>{isZh ? ev.zh : ev.en}</span>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 800,
                        padding: '1px 7px',
                        borderRadius: 999,
                        background: ev.crowdLevel === 'high' ? '#fdf2f8' : '#eff6ff',
                        color: ev.crowdLevel === 'high' ? '#db2777' : '#0b5cab',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {ev.crowdLevel === 'high' ? (isZh ? '高人潮' : 'High Crowd') : (isZh ? '中人潮' : 'Medium')}
                    </span>
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <span><Calendar size={11} style={{ verticalAlign: 'middle' }} /> {ev.dateRange}</span>
                    <span><MapPin size={11} style={{ verticalAlign: 'middle' }} /> {ev.venueZh}</span>
                  </div>
                  {hwLive && (
                    <div style={{ fontSize: 11, color: hwLive.color, fontWeight: 700 }}>
                      🛣️ 周邊幹線 {nearHw.routeNum}：{hwLive.labelZh} ({hwLive.estSpeedKmh} km/h)
                    </div>
                  )}
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.45 }}>
                    {ev.descZh}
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
