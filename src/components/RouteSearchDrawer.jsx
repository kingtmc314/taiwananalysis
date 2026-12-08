import { useEffect, useMemo, useState } from 'react';
import { Search, TrainFront, X } from 'lucide-react';
import { COUNTY_BY_ID } from '../data/twData';
import { TW_HIGHWAYS } from '../data/twHighwaysData';
import { ALL_RAIL_LINES, RAIL_LINE_BY_CODE, RAIL_STATION_LIST } from '../data/twRailData';

export default function RouteSearchDrawer({
  lang,
  railTracks,
  busIndex,
  onEnsureBusIndex,
  onSelectLine,
  onSelectRailStation,
  onFocusHighway,
  onSelectBusRoute,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState('all'); // 'all' | 'rail' | 'bus' | 'highway'
  const [sheetPeek, setSheetPeek] = useState(false);

  useEffect(() => {
    onEnsureBusIndex?.();
  }, [onEnsureBusIndex]);

  const allStations = useMemo(() => {
    const map = new Map();
    RAIL_STATION_LIST.forEach((s) => map.set(s.code, s));
    (railTracks?.stations || []).forEach((s) => {
      if (!map.has(s.code)) map.set(s.code, s);
    });
    return Array.from(map.values());
  }, [railTracks]);

  const lineStationCounts = useMemo(() => {
    const cnt = {};
    allStations.forEach((s) => {
      (s.lines || []).forEach((lc) => {
        cnt[lc] = (cnt[lc] || 0) + 1;
      });
    });
    return cnt;
  }, [allStations]);

  const busRoutes = useMemo(() => busIndex?.routes || [], [busIndex]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [];

    if (mode === 'all' || mode === 'rail') {
      ALL_RAIL_LINES.forEach((ln) => {
        if (!q || `${ln.name_zh} ${ln.name_en} ${ln.code}`.toLowerCase().includes(q)) {
          const cnt = lineStationCounts[ln.code] || ln.stations.length;
          list.push({
            type: 'rail_line',
            id: ln.code,
            color: ln.color,
            zh: ln.name_zh,
            en: ln.name_en,
            sub: `${cnt} 站 · ${ln.serviceHours}`,
            data: ln,
          });
        }
      });

      if (q.length >= 1) {
        allStations.forEach((s) => {
          if (`${s.name_zh || ''} ${s.name_en || ''} ${s.code || ''} ${s.ref || ''}`.toLowerCase().includes(q)) {
            const firstLine = RAIL_LINE_BY_CODE[s.lines?.[0]];
            const countyNm = COUNTY_BY_ID[s.countyId]?.name_zh || '';
            list.push({
              type: 'station',
              id: s.code,
              color: firstLine?.color || '#0b5cab',
              zh: `${s.name_zh}${countyNm ? ` (${countyNm})` : ''}`,
              en: s.name_en || s.name_zh,
              sub: `${(s.lines || []).join(' · ')}${s.ref ? ` · #${s.ref}` : ''}`,
              data: s,
            });
          }
        });
      }
    }

    if (mode === 'bus' || (mode === 'all' && q.length >= 1)) {
      const matched = [];
      for (let i = 0; i < busRoutes.length; i++) {
        const b = busRoutes[i];
        const refL = String(b.ref || '').toLowerCase();
        if (!q || `${b.ref} ${b.zh} ${b.en || ''} ${b.o || ''} ${b.d || ''} ${b.op || ''}`.toLowerCase().includes(q)) {
          const rank = !q ? 2 : refL === q ? 0 : refL.startsWith(q) ? 1 : 2;
          matched.push({ rank, b });
          if (!q && matched.length >= 40) break;
        }
      }
      matched
        .sort((a, b) => a.rank - b.rank)
        .slice(0, mode === 'bus' ? 50 : 25)
        .forEach(({ b }) => {
          const cLabel = b.c === 'intercity' ? '國道公路' : COUNTY_BY_ID[b.c]?.name_zh?.slice(0, 3) || b.c;
          list.push({
            type: 'bus',
            id: b.id,
            color: b.col || '#0284c7',
            zh: `🚌 ${b.zh}`,
            en: b.en || b.ref,
            sub: `${cLabel} · ${b.op} · ${b.sc}站 · ${b.fb}-${b.lb}`,
            data: b,
          });
        });
    }

    if (mode === 'all' || mode === 'highway') {
      TW_HIGHWAYS.forEach((h) => {
        if (!q || `${h.zh} ${h.en} ${h.routeNum} ${h.connectsZh}`.toLowerCase().includes(q)) {
          list.push({
            type: 'highway',
            id: h.id,
            color: '#16a34a',
            zh: h.zh,
            en: h.en,
            sub: `${h.connectsZh} · ${h.lengthKm} km`,
            data: h,
          });
        }
      });
    }

    return list.slice(0, 75);
  }, [query, mode, allStations, lineStationCounts, busRoutes]);

  return (
    <aside className={`inspector ${sheetPeek ? 'sheet-peek' : ''}`} aria-label="Search Taiwan Rail, Bus & Highways">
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
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#0b5cab', fontWeight: 800 }}>
            <TrainFront size={13} />
            {isZh ? `全台車站、2,600+公車及 54國道搜尋` : 'Search Rail, Buses & Hwys'}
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

        <div style={{ position: 'relative', marginTop: 8 }}>
          <Search size={13} style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            className="search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isZh ? '搜尋高鐵、板南線、307公車、1818客運、國5…' : 'Search THSR, 307 bus, 1818 coach, N5…'}
            style={{ paddingLeft: 28, fontSize: 12.5 }}
          />
        </div>

        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 7 }}>
          {[
            { id: 'all', zh: '全部路線', en: 'All' },
            { id: 'rail', zh: '軌道 (512站)', en: 'Rail' },
            { id: 'bus', zh: `公車客運 (${busRoutes.length || '2.6k+'})`, en: 'Buses' },
            { id: 'highway', zh: '國道 (54段)', en: 'Highways' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              className={`pill-btn ${mode === t.id ? 'active' : ''}`}
              onClick={() => setMode(t.id)}
              style={{ fontSize: 10.5, padding: '3px 8px' }}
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
                else if (r.type === 'station') onSelectRailStation?.(r.data);
                else if (r.type === 'bus') onSelectBusRoute?.(r.data);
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
