import { useMemo, useState } from 'react';
import { Search, TrainFront, X } from 'lucide-react';
import { TW_HIGHWAYS } from '../data/twHighwaysData';
import { ALL_RAIL_LINES, RAIL_STATIONS } from '../data/twRailData';

export default function RouteSearchDrawer({
  lang,
  onSelectLine,
  onSelectRailStation,
  onFocusHighway,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState('all'); // 'all' | 'rail' | 'highway'

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [];

    if (mode === 'all' || mode === 'rail') {
      ALL_RAIL_LINES.forEach((ln) => {
        if (!q || `${ln.name_zh} ${ln.name_en} ${ln.code}`.toLowerCase().includes(q)) {
          list.push({ type: 'rail_line', id: ln.code, color: ln.color, zh: ln.name_zh, en: ln.name_en, sub: `${ln.stations.length} 站 · ${ln.serviceHours}`, data: ln });
        }
      });
      if (q.length >= 1) {
        Object.values(RAIL_STATIONS).forEach((s) => {
          if (`${s.name_zh} ${s.name_en} ${s.code}`.toLowerCase().includes(q)) {
            list.push({ type: 'station', id: s.code, color: '#0b5cab', zh: s.name_zh, en: s.name_en, sub: s.lines.join(' · '), data: s });
          }
        });
      }
    }

    if (mode === 'all' || mode === 'highway') {
      TW_HIGHWAYS.forEach((h) => {
        if (!q || `${h.zh} ${h.en} ${h.routeNum} ${h.connectsZh}`.toLowerCase().includes(q)) {
          list.push({ type: 'highway', id: h.id, color: '#16a34a', zh: h.zh, en: h.en, sub: h.connectsZh, data: h });
        }
      });
    }

    return list.slice(0, 60);
  }, [query, mode]);

  return (
    <aside className="inspector" aria-label="Search Taiwan Rail & Highways">
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#0b5cab', fontWeight: 800 }}>
            <TrainFront size={13} />
            {isZh ? '全台雙鐵、四都捷運及國道路線搜尋' : 'Search All Taiwan Rail & Highways'}
          </span>
          <button type="button" className="btn btn-sm" onClick={onClose} style={{ padding: '2px 5px' }}>
            <X size={14} />
          </button>
        </div>

        <div style={{ position: 'relative', marginTop: 8 }}>
          <Search size={13} style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            className="search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isZh ? '搜尋高鐵、板南線、機捷、國道5號、雪山隧道…' : 'Search THSR, Bannan, Freeway 5…'}
            style={{ paddingLeft: 28, fontSize: 12.5 }}
          />
        </div>

        <div style={{ display: 'flex', gap: 5, marginTop: 7 }}>
          {[
            { id: 'all', zh: '全部路線', en: 'All' },
            { id: 'rail', zh: '軌道系統', en: 'Rail' },
            { id: 'highway', zh: '國道省道', en: 'Highways' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              className={`pill-btn ${mode === t.id ? 'active' : ''}`}
              onClick={() => setMode(t.id)}
              style={{ fontSize: 11, padding: '3px 9px' }}
            >
              {isZh ? t.zh : t.en}
            </button>
          ))}
        </div>
      </div>

      <div className="inspector-body">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {results.map((r) => (
            <div
              key={`${r.type}-${r.id}`}
              className="child-row"
              onClick={() => {
                if (r.type === 'rail_line') onSelectLine?.(r.data);
                else if (r.type === 'station') onSelectRailStation?.(r.id);
                else onFocusHighway?.(r.data);
              }}
              style={{ cursor: 'pointer', flexDirection: 'column', alignItems: 'flex-start', gap: 3 }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, width: '100%' }}>
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: r.color, flexShrink: 0 }} />
                <span style={{ fontWeight: 800, fontSize: 12.5 }}>{isZh ? r.zh : r.en}</span>
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{r.sub}</div>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
