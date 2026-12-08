import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bus,
  Clock,
  LocateFixed,
  MapPin,
  Radio,
  RefreshCw,
  Search,
  TrainFront,
  X,
} from 'lucide-react';
import { COUNTIES, COUNTY_BY_ID } from '../data/twData';
import { RAIL_STATION_LIST } from '../data/twRailData';
import {
  BUS_CATEGORIES,
  BUS_QUICK_COUNTIES,
  computeBusScheduleView,
  formatEtaSec,
} from '../services/twBusApi';
import { haversineKm } from '../utils/metrics';

const TT_BADGE_MAP = {
  official: { zh: '官方時刻表', en: 'Official TT', bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' },
  headway: { zh: '官方班距', en: 'Official Freq', bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' },
  ref: { zh: '參考班距', en: 'Ref Sched', bg: '#fff7ed', color: '#c2410c', border: '#fed7aa' },
};

export default function BusRoutesDrawer({
  lang,
  busIndex,
  busIndexLoading,
  activeRouteMeta,
  activeRouteDetail,
  activeRouteLoading,
  activeDir = 0,
  onChangeDir,
  liveData,
  railTracks,
  onSelectRoute,
  onBackToBrowse,
  onFocusRoute,
  onFocusStop,
  onFocusVehicle,
  onRefreshLive,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [query, setQuery] = useState('');
  const [countyFilter, setCountyFilter] = useState('all');
  const [catFilter, setCatFilter] = useState('all');
  const [visibleLimit, setVisibleLimit] = useState(60);
  const [detailTab, setDetailTab] = useState('stops'); // 'stops' | 'timetable' | 'live'
  const [holidayMode, setHolidayMode] = useState(null); // null (auto) | false (weekday) | true (holiday)
  const [sheetPeek, setSheetPeek] = useState(false);

  useEffect(() => {
    setVisibleLimit(60);
  }, [query, countyFilter, catFilter]);

  useEffect(() => {
    setHolidayMode(null);
  }, [activeRouteMeta?.id]);

  const routes = useMemo(() => busIndex?.routes || [], [busIndex]);
  const countyCounts = useMemo(() => {
    const counts = { ...(busIndex?.countyCounts || {}) };
    routes.forEach((r) => {
      (r.tc || []).forEach((tcId) => {
        if (tcId !== r.c) counts[tcId] = (counts[tcId] || 0) + 1;
      });
    });
    return counts;
  }, [busIndex, routes]);

  const filteredRoutes = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = routes.filter((r) => {
      if (countyFilter !== 'all') {
        const matchesCounty = r.c === countyFilter || (r.tc && r.tc.includes(countyFilter));
        if (!matchesCounty) return false;
      }
      if (catFilter !== 'all' && r.cat !== catFilter) return false;
      if (q) {
        const hay = `${r.ref} ${r.zh} ${r.en || ''} ${r.o || ''} ${r.d || ''} ${r.op || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (q) {
      return [...list].sort((a, b) => {
        const ae = a.ref.toLowerCase() === q ? 0 : a.ref.toLowerCase().startsWith(q) ? 1 : 2;
        const be = b.ref.toLowerCase() === q ? 0 : b.ref.toLowerCase().startsWith(q) ? 1 : 2;
        return ae - be;
      });
    }
    return list;
  }, [routes, countyFilter, catFilter, query]);

  const detailObj = activeRouteDetail || activeRouteMeta;
  const hasBack = Boolean(activeRouteDetail?.back?.s?.length || activeRouteDetail?.back?.sh?.length);
  const effectiveDir = activeDir === 1 && hasBack ? 1 : 0;

  const activeDirObj = useMemo(() => {
    if (!activeRouteDetail) return null;
    if (effectiveDir === 1 && activeRouteDetail.back) return activeRouteDetail.back;
    return activeRouteDetail.go;
  }, [activeRouteDetail, effectiveDir]);

  const stops = useMemo(() => activeDirObj?.s || [], [activeDirObj]);

  const schedView = useMemo(
    () => computeBusScheduleView(activeRouteDetail || detailObj, effectiveDir, holidayMode),
    [activeRouteDetail, detailObj, effectiveDir, holidayMode]
  );

  // Nearest rail stations (< 250m) per stop along the active bus direction
  const railPool = useMemo(
    () => (railTracks?.stations?.length ? railTracks.stations : RAIL_STATION_LIST),
    [railTracks]
  );

  const stopTransfers = useMemo(() => {
    if (!stops.length || !railPool.length) return [];
    return stops.map((st) => {
      const lat = st[1];
      const lng = st[2];
      let best = null;
      let bestKm = 0.25;
      for (let i = 0; i < railPool.length; i++) {
        const rs = railPool[i];
        if (Math.abs(rs.lat - lat) > 0.003 || Math.abs(rs.lng - lng) > 0.003) continue;
        const dKm = haversineKm([lat, lng], [rs.lat, rs.lng]);
        if (dKm < bestKm) {
          bestKm = dKm;
          best = rs;
        }
      }
      return best;
    });
  }, [stops, railPool]);

  const liveBuses = useMemo(() => {
    const real = (liveData?.buses || []).filter((b) => b.goBack === effectiveDir || b.goBack === 2);
    if (real.length) return real;
    return schedView.estimatedBuses || [];
  }, [liveData, effectiveDir, schedView.estimatedBuses]);

  const hasRealLive = Boolean(liveData?.isRealLive && (detailObj?.live === 'tpe' || detailObj?.live === 'ntpc'));

  return (
    <aside className={`inspector ${sheetPeek ? 'sheet-peek' : ''}`} aria-label="Taiwan Bus Routes & Timetables">
      <div className="sheet-handle" onClick={() => setSheetPeek((v) => !v)} />

      <div className="inspector-header" style={sheetPeek ? { padding: '8px 12px 10px' } : undefined}>
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#0b5cab', fontWeight: 800 }}>
            {activeRouteMeta ? (
              <button
                type="button"
                className="btn btn-sm"
                onClick={onBackToBrowse}
                style={{ padding: '2px 7px', fontSize: 11 }}
              >
                <ArrowLeft size={12} />
                <span>{isZh ? '返回列表' : 'All Buses'}</span>
              </button>
            ) : (
              <>
                <Bus size={13} />
                <span>
                  {isZh
                    ? `全台公車路線與時刻表 (${routes.length.toLocaleString()})`
                    : `Taiwan Bus Routes (${routes.length.toLocaleString()})`}
                </span>
              </>
            )}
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
              {sheetPeek ? (isZh ? '展開 ▴' : 'Expand ▴') : isZh ? '🗺️ 縮細睇地圖' : '🗺️ Map'}
            </button>
            <button type="button" className="btn btn-sm" onClick={onClose} style={{ padding: '2px 5px' }}>
              <X size={14} />
            </button>
          </div>
        </div>

        {/* BROWSE MODE HEADER */}
        {!sheetPeek && !activeRouteMeta && (
          <>
            <div style={{ position: 'relative', marginTop: 8 }}>
              <Search
                size={13}
                style={{
                  position: 'absolute',
                  left: 9,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              />
              <input
                type="text"
                className="search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isZh ? '搜尋 307、藍1、1818、台中、台灣好行…' : 'Search 307, 1818, Taichung, operator…'}
                style={{ paddingLeft: 28, paddingRight: query ? 26 : 10, fontSize: 12.5 }}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  style={{
                    position: 'absolute',
                    right: 7,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    color: '#64748b',
                  }}
                >
                  <X size={12} />
                </button>
              )}
            </div>

            {/* Quick 8 Region Pills + Full 22-County Select */}
            <div style={{ display: 'flex', gap: 5, marginTop: 7, overflowX: 'auto', scrollbarWidth: 'none' }}>
              {BUS_QUICK_COUNTIES.map((qc) => (
                <button
                  key={qc.id}
                  type="button"
                  className={`pill-btn ${countyFilter === qc.id ? 'active' : ''}`}
                  onClick={() => setCountyFilter(qc.id)}
                  style={{ fontSize: 10.5, padding: '2px 8px', whiteSpace: 'nowrap', flexShrink: 0 }}
                >
                  {isZh ? qc.zh : qc.en}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 6, marginTop: 6, alignItems: 'center' }}>
              <select
                value={countyFilter}
                onChange={(e) => setCountyFilter(e.target.value)}
                className="search-input"
                style={{ padding: '4px 8px', fontSize: 11.5, flex: 1, height: 28 }}
                aria-label="Filter Bus County"
              >
                <option value="all">
                  {isZh ? `全台灣 22 縣市 + 客運 (${routes.length})` : `All Taiwan (${routes.length})`}
                </option>
                <option value="intercity">
                  {isZh
                    ? `國道 / 公路客運 (${countyCounts.intercity || 0})`
                    : `InterCity / Highway (${countyCounts.intercity || 0})`}
                </option>
                {COUNTIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {isZh ? c.name_zh : c.name_en} ({countyCounts[c.id] || 0})
                  </option>
                ))}
              </select>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#0b5cab', whiteSpace: 'nowrap' }}>
                {filteredRoutes.length} {isZh ? '條' : 'rts'}
              </span>
            </div>

            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 6 }}>
              {BUS_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`chip-pill ${catFilter === cat.id ? 'active' : ''}`}
                  onClick={() => setCatFilter(cat.id)}
                  style={{ fontSize: 10.5, padding: '2px 8px' }}
                >
                  {isZh ? cat.zh : cat.en}
                </button>
              ))}
            </div>
          </>
        )}

        {/* DETAIL MODE HEADER */}
        {!sheetPeek && activeRouteMeta && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
              <span className="bus-route-badge" style={{ background: detailObj.col || '#0b5cab' }}>
                {detailObj.ref}
              </span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a', lineHeight: 1.25 }}>
                  {detailObj.o && detailObj.d ? `${detailObj.o} ⇄ ${detailObj.d}` : detailObj.zh}
                </div>
                <div style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
                  {detailObj.c === 'intercity'
                    ? isZh
                      ? '國道 / 公路客運'
                      : 'InterCity Coach'
                    : COUNTY_BY_ID[detailObj.c]?.name_zh || detailObj.c}{' '}
                  · {detailObj.op}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginTop: 7 }}>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                <span className="fare-pill">{activeRouteDetail?.fare || (isZh ? '依里程/段次' : 'Standard Fare')}</span>
                {activeRouteDetail?.dist > 0 && (
                  <span className="fare-pill" style={{ background: '#f8fafc', borderColor: '#cbd5e1', color: '#334155' }}>
                    {activeRouteDetail.dist} km
                  </span>
                )}
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={onFocusRoute}
                style={{ padding: '2px 8px', fontSize: 11 }}
              >
                <LocateFixed size={12} />
                <span>{isZh ? '置中路線' : 'Fit Map'}</span>
              </button>
            </div>

            {/* Direction Toggle (去程 / 返程) */}
            <div className="segmented-control" style={{ gridTemplateColumns: 'repeat(2, 1fr)', marginTop: 8 }}>
              <button
                type="button"
                className={`seg-btn ${effectiveDir === 0 ? 'active' : ''}`}
                onClick={() => onChangeDir?.(0)}
              >
                {isZh ? `去程 往 ${detailObj.d || '終點'}` : `Outbound → ${detailObj.d || 'End'}`}
              </button>
              <button
                type="button"
                className={`seg-btn ${effectiveDir === 1 ? 'active' : ''}`}
                disabled={!hasBack}
                onClick={() => hasBack && onChangeDir?.(1)}
                style={!hasBack ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}
              >
                {hasBack
                  ? isZh
                    ? `返程 往 ${detailObj.o || '起點'}`
                    : `Return → ${detailObj.o || 'Origin'}`
                  : isZh
                    ? '單向 / 循環線'
                    : 'Loop / 1-Way'}
              </button>
            </div>

            {/* 3 Detail Tabs */}
            <div className="segmented-control" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginTop: 6 }}>
              <button
                type="button"
                className={`seg-btn ${detailTab === 'stops' ? 'active' : ''}`}
                onClick={() => setDetailTab('stops')}
              >
                🗺️ {isZh ? `站序 (${stops.length})` : `Stops (${stops.length})`}
              </button>
              <button
                type="button"
                className={`seg-btn ${detailTab === 'timetable' ? 'active' : ''}`}
                onClick={() => setDetailTab('timetable')}
              >
                🕒 {isZh ? '時刻表' : 'Schedule'}
              </button>
              <button
                type="button"
                className={`seg-btn ${detailTab === 'live' ? 'active' : ''}`}
                onClick={() => setDetailTab('live')}
              >
                📍 {isZh ? `動態 (${liveBuses.length})` : `Live (${liveBuses.length})`}
              </button>
            </div>
          </>
        )}
      </div>

      {/* DRAWER BODY */}
      {!sheetPeek && (
        <div className="inspector-body">
          {/* BROWSE LIST */}
          {!activeRouteMeta && (
            <>
              {busIndexLoading && !routes.length ? (
                <div style={{ padding: 24, textAlign: 'center', fontSize: 12.5, color: 'var(--text-muted)' }}>
                  {isZh ? '正在載入全台 22 縣市公車索引…' : 'Loading Taiwan bus index…'}
                </div>
              ) : filteredRoutes.length === 0 ? (
                <div style={{ padding: 20, textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
                  {isZh ? '找不到符合條件的公車路線' : 'No matching bus routes'}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {filteredRoutes.slice(0, visibleLimit).map((r) => {
                    const ttMeta = TT_BADGE_MAP[r.tt] || TT_BADGE_MAP.ref;
                    const cLabel =
                      r.c === 'intercity'
                        ? isZh
                          ? '國道公路'
                          : 'InterCity'
                        : COUNTY_BY_ID[r.c]?.name_zh?.slice(0, 3) || r.c;
                    return (
                      <div
                        key={r.id}
                        className="child-row"
                        onClick={() => onSelectRoute?.(r)}
                        style={{ cursor: 'pointer', flexDirection: 'column', alignItems: 'stretch', gap: 4 }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                          <span className="bus-route-badge" style={{ background: r.col || '#0b5cab', fontSize: 11, padding: '2px 7px' }}>
                            {r.ref}
                          </span>
                          <span style={{ fontWeight: 800, fontSize: 12.5, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {r.o && r.d ? `${r.o} ⇄ ${r.d}` : r.zh}
                          </span>
                          {r.live && <span className="live-tag">LIVE</span>}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, fontSize: 10.5, color: 'var(--text-muted)' }}>
                          <span>
                            {cLabel} · {r.op} · {r.sc}站
                          </span>
                          <span
                            style={{
                              padding: '1px 6px',
                              borderRadius: 999,
                              fontWeight: 700,
                              background: ttMeta.bg,
                              color: ttMeta.color,
                              border: `1px solid ${ttMeta.border}`,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {isZh ? ttMeta.zh : ttMeta.en}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                  {filteredRoutes.length > visibleLimit && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setVisibleLimit((v) => v + 80)}
                      style={{ justifyContent: 'center', marginTop: 4 }}
                    >
                      {isZh
                        ? `顯示更多路線 (還有 ${filteredRoutes.length - visibleLimit} 條)`
                        : `Show More (${filteredRoutes.length - visibleLimit} left)`}
                    </button>
                  )}
                </div>
              )}
            </>
          )}

          {/* DETAIL MODE LOADING */}
          {activeRouteMeta && activeRouteLoading && !activeRouteDetail && (
            <div style={{ padding: 24, textAlign: 'center', fontSize: 12.5, color: 'var(--text-muted)' }}>
              {isZh ? '正在載入路線圖幾何、站序與時刻表…' : 'Loading route map, stops & schedule…'}
            </div>
          )}

          {/* TAB 1: ROUTE MAP & ORDERED STOPS */}
          {activeRouteMeta && activeRouteDetail && detailTab === 'stops' && (
            <div className="bus-stop-timeline">
              {stops.map((st, idx) => {
                const name = st[0];
                const stopId = st[3] != null ? String(st[3]) : null;
                const liveEst = stopId && liveData?.estByStopId?.[stopId];
                const sec = liveEst ? liveEst.sec : schedView.estimatedStopSec[idx];
                const eta = formatEtaSec(sec, isZh);
                const xfer = stopTransfers[idx];
                const isFirst = idx === 0;
                const isLast = idx === stops.length - 1;

                return (
                  <button
                    key={`${idx}-${name}`}
                    type="button"
                    className="bus-stop-item"
                    onClick={() => onFocusStop?.(idx, st)}
                  >
                    <div
                      className="bus-stop-num"
                      style={{
                        background: isFirst
                          ? '#16a34a'
                          : isLast
                            ? '#dc2626'
                            : detailObj.col || '#0b5cab',
                      }}
                    >
                      {isFirst ? '起' : isLast ? '訖' : idx + 1}
                    </div>
                    <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                      <div style={{ fontSize: 12.5, fontWeight: 700, color: '#0f172a' }}>{name}</div>
                      {xfer && (
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10, color: '#0b5cab', marginTop: 2 }}>
                          <TrainFront size={10} />
                          <span>
                            {isZh ? `轉乘 ${xfer.name_zh}站` : `Transfer: ${xfer.name_en || xfer.name_zh}`}
                          </span>
                        </div>
                      )}
                    </div>
                    <span className={`bus-eta-pill ${eta.tone}`}>
                      {eta.text}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* TAB 2: TIMETABLE & HEADWAYS */}
          {activeRouteMeta && activeRouteDetail && detailTab === 'timetable' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {/* Weekday vs Holiday toggle */}
              <div className="segmented-control" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
                <button
                  type="button"
                  className={`seg-btn ${!schedView.holiday ? 'active' : ''}`}
                  onClick={() => setHolidayMode(false)}
                >
                  📅 {isZh ? '平日（週一至五）' : 'Weekday'}
                </button>
                <button
                  type="button"
                  className={`seg-btn ${schedView.holiday ? 'active' : ''}`}
                  onClick={() => setHolidayMode(true)}
                >
                  🗓️ {isZh ? '假日（週六日/國定）' : 'Weekend / Holiday'}
                </button>
              </div>

              {/* Next Departure Countdown Card */}
              <div className="child-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 4, background: '#f8fafc' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11, fontWeight: 800, color: '#0b5cab' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Clock size={12} />
                    {isZh ? `台灣時間 ${schedView.nowStr} · 近期發車` : `TW Time ${schedView.nowStr}`}
                  </span>
                  <span style={{ color: schedView.inService ? '#15803d' : '#64748b' }}>
                    {schedView.inService ? (isZh ? '營運中' : 'In Service') : isZh ? '非營運時段' : 'Off Hours'}
                  </span>
                </div>
                {schedView.nextDepartures.length > 0 ? (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
                    {schedView.nextDepartures.map((nd, idx) => (
                      <span
                        key={nd.time}
                        style={{
                          padding: '3px 9px',
                          borderRadius: 8,
                          fontSize: 12,
                          fontWeight: 800,
                          background: idx === 0 ? '#0b5cab' : '#e2e8f0',
                          color: idx === 0 ? '#ffffff' : '#0f172a',
                        }}
                      >
                        {nd.time} ({nd.diffMin === 0 ? (isZh ? '即將' : 'Now') : `${nd.diffMin}分後`})
                      </span>
                    ))}
                  </div>
                ) : (
                  <div style={{ fontSize: 11.5, color: '#64748b' }}>
                    {isZh ? '今日表定發車班次已結束' : 'No more scheduled departures today'}
                  </div>
                )}
              </div>

              {/* Service Window & Headway Metrics */}
              <div className="detail-grid">
                <div className="detail-cell">
                  <div className="detail-label">{isZh ? '首班車 / 末班車' : 'First / Last Bus'}</div>
                  <div className="detail-value num">{schedView.firstBus} – {schedView.lastBus}</div>
                </div>
                <div className="detail-cell">
                  <div className="detail-label">{isZh ? '尖峰 / 離峰班距' : 'Peak / Off-Peak'}</div>
                  <div className="detail-value">{schedView.peakHw || '—'} / {schedView.offHw || '—'}</div>
                </div>
              </div>

              {(activeRouteDetail.buf || schedView.desc) && (
                <div style={{ fontSize: 11, color: '#334155', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '7px 10px', lineHeight: 1.45 }}>
                  {activeRouteDetail.buf && <div>💳 {activeRouteDetail.buf}</div>}
                  {schedView.desc && <div>ℹ️ {schedView.desc}</div>}
                </div>
              )}

              {/* Semi-timetable time-band table */}
              {schedView.semiBands.length > 0 && (
                <div>
                  <div style={{ fontSize: 11.5, fontWeight: 800, color: '#0f172a', marginBottom: 5 }}>
                    {isZh ? '分時段班距表' : 'Headway Schedule by Time Band'}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {schedView.semiBands.map((b, i) => (
                      <div key={i} className="child-row" style={{ padding: '5px 9px', fontSize: 11.5 }}>
                        <span className="num" style={{ fontWeight: 700 }}>{b[0]} – {b[1]}</span>
                        <span style={{ fontWeight: 700, color: '#0b5cab' }}>
                          {isZh ? `每 ${b[2]}${b[3] && b[3] !== b[2] ? `-${b[3]}` : ''} 分一班` : `Every ${b[2]}-${b[3]}m`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Fixed departure 5-column HH:MM grid */}
              {schedView.fixedTimes.length > 0 && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <span style={{ fontSize: 11.5, fontWeight: 800, color: '#0f172a' }}>
                      {schedView.isSyntheticGrid
                        ? isZh
                          ? `參考發車時刻表 (${schedView.fixedTimes.length} 班)`
                          : `Reference Departures (${schedView.fixedTimes.length})`
                        : isZh
                          ? `表定發車時刻表 (${schedView.fixedTimes.length} 班)`
                          : `Fixed Departures (${schedView.fixedTimes.length})`}
                    </span>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        color: (TT_BADGE_MAP[detailObj.tt] || TT_BADGE_MAP.ref).color,
                      }}
                    >
                      {isZh
                        ? (TT_BADGE_MAP[detailObj.tt] || TT_BADGE_MAP.ref).zh
                        : (TT_BADGE_MAP[detailObj.tt] || TT_BADGE_MAP.ref).en}
                    </span>
                  </div>
                  <div className="bus-tt-grid">
                    {schedView.fixedTimes.map((t, i) => {
                      const past = schedView.nextIdx === -1 || i < schedView.nextIdx;
                      const isNext = i === schedView.nextIdx;
                      return (
                        <span
                          key={`${t}-${i}`}
                          className={`bus-tt-cell num ${isNext ? 'next' : past ? 'past' : ''}`}
                        >
                          {t}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: LIVE GPS & PREDICTIONS */}
          {activeRouteMeta && activeRouteDetail && detailTab === 'live' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              <div className="child-row" style={{ background: hasRealLive ? '#ecfdf5' : '#f8fafc', borderColor: hasRealLive ? '#a7f3d0' : '#e2e8f0' }}>
                <div style={{ fontSize: 11.5, lineHeight: 1.4 }}>
                  <div style={{ fontWeight: 800, color: hasRealLive ? '#047857' : '#334155', display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Radio size={12} />
                    {hasRealLive
                      ? isZh
                        ? `${detailObj.live === 'ntpc' ? '新北市' : '臺北市'}公運處官方即時動態`
                        : 'Official Live Bus Feed'
                      : isZh
                        ? '依時刻表動態推估位置與到站時間'
                        : 'Schedule-Synchronized Live Estimate'}
                  </div>
                  <div style={{ fontSize: 10.5, color: '#64748b', marginTop: 2 }}>
                    {hasRealLive
                      ? isZh
                        ? `每 30 秒自動更新 · 偵測到 ${liveBuses.length} 輛線上車輛`
                        : `30s auto-refresh · ${liveBuses.length} active buses`
                      : isZh
                        ? '非雙北即時動態路線，依據官方/參考時刻與站距推算目前進度'
                        : 'Live GPS available for Taipei & New Taipei; schedule estimate shown'}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={onRefreshLive}
                  style={{ padding: '4px 8px', flexShrink: 0 }}
                >
                  <RefreshCw size={12} />
                </button>
              </div>

              <div style={{ fontSize: 11.5, fontWeight: 800, color: '#0f172a' }}>
                {isZh ? `線上執勤車輛 (${liveBuses.length})` : `Active Vehicles (${liveBuses.length})`}
              </div>

              {liveBuses.length === 0 ? (
                <div style={{ fontSize: 11.5, color: '#64748b', padding: '10px 0' }}>
                  {isZh ? '此方向目前暫無回傳運行車輛' : 'No active vehicles on this direction right now'}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {liveBuses.map((b, i) => (
                    <button
                      key={`${b.plate}-${i}`}
                      type="button"
                      className="child-row"
                      onClick={() => onFocusVehicle?.(b)}
                      style={{ cursor: 'pointer', width: '100%' }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                        <MapPin size={13} color={b.isRealLive ? '#16a34a' : '#0284c7'} />
                        <div style={{ textAlign: 'left' }}>
                          <div style={{ fontWeight: 800, fontSize: 12.5 }}>{b.plate}</div>
                          <div style={{ fontSize: 10.5, color: '#64748b' }}>
                            {b.stopName
                              ? isZh
                                ? `目前約在：${b.stopName}`
                                : `Near ${b.stopName}`
                              : b.speed > 0
                                ? `${Math.round(b.speed)} km/h`
                                : isZh
                                  ? '營運執勤中'
                                  : 'In Service'}
                          </div>
                        </div>
                      </div>
                      <span className={`bus-eta-pill ${b.isRealLive ? 'hot' : 'normal'}`}>
                        {b.isRealLive ? (isZh ? '真實GPS' : 'GPS') : isZh ? '時刻推估' : 'Est.'}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <div style={{ fontSize: 11.5, fontWeight: 800, color: '#0f172a', marginTop: 4 }}>
                {isZh ? '各站即時到站倒數' : 'Stop-by-Stop ETA'}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {stops.map((st, idx) => {
                  const stopId = st[3] != null ? String(st[3]) : null;
                  const liveEst = stopId && liveData?.estByStopId?.[stopId];
                  const sec = liveEst ? liveEst.sec : schedView.estimatedStopSec[idx];
                  const eta = formatEtaSec(sec, isZh);
                  return (
                    <button
                      key={`${idx}-${st[0]}`}
                      type="button"
                      className="child-row"
                      onClick={() => onFocusStop?.(idx, st)}
                      style={{ cursor: 'pointer', padding: '5px 9px', width: '100%' }}
                    >
                      <span style={{ fontSize: 12, fontWeight: 700, textAlign: 'left' }}>
                        <span className="num" style={{ color: '#64748b', marginRight: 5 }}>#{idx + 1}</span>
                        {st[0]}
                      </span>
                      <span className={`bus-eta-pill ${eta.tone}`}>{eta.text}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
