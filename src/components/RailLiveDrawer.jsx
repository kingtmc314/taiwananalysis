import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Calendar,
  Clock,
  Footprints,
  Info,
  Layers,
  Navigation,
  TrainFront,
  X,
} from 'lucide-react';
import { COUNTY_BY_ID } from '../data/twData';
import { TW_HOSPITALS, TW_NIGHT_MARKETS } from '../data/twPoisData';
import {
  RAIL_LINE_BY_CODE,
  RAIL_STATIONS,
  RAIL_WALK_INTERCHANGES,
  estimateLiveRailDepartures,
  findStationByCode,
} from '../data/twRailData';
import {
  buildJointInterchangeDepartures,
  findInterchangeHubForStation,
} from '../data/twRailInterchange';
import { getRailTextColor, RAIL_LINE_SHORT } from '../utils/railPlatform';
import {
  formatDurationZh,
  getStationDetailedInfo,
  getStationFullSchedule,
} from '../utils/railTrainDetail';
import { haversineKm } from '../utils/metrics';

function classBadgeColor(svc) {
  const s = String(svc || '');
  if (s.includes('3000') || s.includes('普悠瑪') || s.includes('太魯閣') || s === '直達車') {
    return { bg: '#fef2f2', fg: '#b91c1c' };
  }
  if (s.includes('自強') || s === '標準車') return { bg: '#fff7ed', fg: '#c2410c' };
  if (s.includes('莒光') || s === '區間快') return { bg: '#eff6ff', fg: '#1d4ed8' };
  return { bg: '#f1f5f9', fg: '#334155' };
}

export default function RailLiveDrawer({
  lang,
  station,
  stationCode,
  railTracks,
  railSchedule,
  traLiveBoard,
  metroLiveBoards,
  liveData,
  poiPacks,
  onSelectStation,
  onSelectTrain,
  onOpenInterchangeHub,
  onFocusPoi,
  onPlanJourneyTo,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [tab, setTab] = useState('live'); // 'live' | 'full' | 'info' | 'joint'
  const [jointSubView, setJointSubView] = useState('byLine'); // 'byLine' | 'chrono'
  const [liveDirFilter, setLiveDirFilter] = useState('all'); // 'all' | '0' | '1'
  const [jointDirFilter, setJointDirFilter] = useState('all'); // 'all' | '0' | '1'
  const [schedDir, setSchedDir] = useState('all'); // 'all' | '0' | '1'
  const [schedBand, setSchedBand] = useState('upcoming'); // 'upcoming' | 'morning' | 'afternoon' | 'evening' | 'all'
  const [schedClass, setSchedClass] = useState('all');
  const [schedLine, setSchedLine] = useState('all');
  const [schedLimit, setSchedLimit] = useState(80);
  const [sheetPeek, setSheetPeek] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 15000);
    return () => clearInterval(id);
  }, []);

  const stn = useMemo(
    () => findStationByCode(station || stationCode, railTracks),
    [station, stationCode, railTracks]
  );

  useEffect(() => {
    setTab('live');
    setLiveDirFilter('all');
    setJointDirFilter('all');
    setSchedDir('all');
    setSchedBand('upcoming');
    setSchedClass('all');
    setSchedLine('all');
    setSchedLimit(80);
  }, [stn?.code]);

  useEffect(() => {
    setSchedLimit(80);
  }, [schedLine, schedDir, schedBand, schedClass]);

  const hub = useMemo(
    () => (stn ? findInterchangeHubForStation(stn, railTracks) : null),
    [stn, railTracks]
  );

  const departures = useMemo(
    () =>
      stn
        ? estimateLiveRailDepartures(stn, new Date(nowTick), railTracks, {
            railSchedule,
            traLiveBoard,
            metroLiveBoards,
          })
        : [],
    [stn, nowTick, railTracks, railSchedule, traLiveBoard, metroLiveBoards]
  );

  const liveDirOptions = useMemo(() => {
    const grps = departures || [];
    const totalDirs = grps.reduce((s, g) => s + (g.directions?.length || 0), 0);
    if (totalDirs < 2) return [];
    if (
      grps.length === 1 &&
      (grps[0].directions || []).length === 2 &&
      String(grps[0].directions[0].dirIdx ?? 0) !== String(grps[0].directions[1].dirIdx ?? 1)
    ) {
      return [
        { id: 'all', label: isZh ? '全部方向' : 'All Dir' },
        ...grps[0].directions.map((d, di) => ({
          id: String(d.dirIdx ?? di),
          label: isZh
            ? `${d.dirLabel || '方向'} 往${RAIL_STATIONS[d.dest]?.name_zh || d.dest}`
            : `${d.dirLabel || 'Dir'} → ${d.dest}`,
        })),
      ];
    }
    return [
      { id: 'all', label: isZh ? '全部方向' : 'All Dir' },
      { id: '0', label: isZh ? '南下 / 順行 / 東行' : 'South / CW / E' },
      { id: '1', label: isZh ? '北上 / 逆行 / 西行' : 'North / CCW / W' },
    ];
  }, [departures, isZh]);

  const filteredDepartures = useMemo(() => {
    const grps = departures || [];
    if (liveDirFilter === 'all') return grps;
    return grps
      .map((grp) => ({
        ...grp,
        directions: (grp.directions || []).filter(
          (dir, di) => String(dir.dirIdx ?? di) === liveDirFilter
        ),
      }))
      .filter((grp) => grp.directions.length > 0);
  }, [departures, liveDirFilter]);

  const stationInfo = useMemo(
    () => getStationDetailedInfo(stn, railTracks, railSchedule),
    [stn, railTracks, railSchedule]
  );

  const fullSched = useMemo(
    () => getStationFullSchedule(stn, new Date(nowTick), railSchedule, traLiveBoard, railTracks),
    [stn, nowTick, railSchedule, traLiveBoard, railTracks]
  );

  const filteredFullTrains = useMemo(() => {
    const list = fullSched?.trains || [];
    if (!list.length) return [];
    const twDt = new Date(nowTick);
    const nowMin = ((twDt.getUTCHours() + 8) % 24) * 60 + twDt.getUTCMinutes();
    return list.filter((t) => {
      if (schedLine !== 'all' && t.lineCode !== schedLine) return false;
      if (schedDir !== 'all' && String(t.dirKey) !== schedDir) return false;
      if (schedClass !== 'all' && t.serviceClass !== schedClass) return false;
      if (schedBand === 'upcoming') {
        if (t.schedDepM < nowMin - 2) return false;
      } else if (schedBand === 'morning') {
        if (t.schedDepM >= 720) return false;
      } else if (schedBand === 'afternoon') {
        if (t.schedDepM < 720 || t.schedDepM >= 1080) return false;
      } else if (schedBand === 'evening') {
        if (t.schedDepM < 1080) return false;
      }
      return true;
    });
  }, [fullSched, nowTick, schedLine, schedDir, schedBand, schedClass]);

  const jointBoard = useMemo(() => {
    if (!hub || tab !== 'joint') return null;
    return buildJointInterchangeDepartures(hub, new Date(nowTick), railTracks, {
      railSchedule,
      traLiveBoard,
      metroLiveBoards,
    });
  }, [hub, tab, nowTick, railTracks, railSchedule, traLiveBoard, metroLiveBoards]);

  const nearbyYouBike = useMemo(() => {
    if (!stn || !liveData?.youbikeStations?.length) return [];
    return liveData.youbikeStations
      .map((y) => ({ ...y, distKm: haversineKm([stn.lat, stn.lng], [y.lat, y.lng]) }))
      .filter((y) => y.distKm <= 1.2)
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 4);
  }, [stn, liveData]);

  const nearbyFacilities = useMemo(() => {
    if (!stn) return [];
    const pools = [
      ...(TW_HOSPITALS || []).map((x) => ({ ...x, _layer: 'hospitals', _tag: '急救醫院' })),
      ...(TW_NIGHT_MARKETS || []).map((x) => ({ ...x, _layer: 'night_markets', _tag: '商圈夜市' })),
      ...(poiPacks?.convenience?.supply_stations || poiPacks?.fitness?.supply_stations || []).map((x) => ({ ...x, _layer: 'supply_stations', _tag: '便利超商' })),
      ...(poiPacks?.hotels?.hotels || []).map((x) => ({ ...x, _layer: 'hotels', _tag: x.cat || '酒店旅宿' })),
      ...(poiPacks?.places?.malls || []).map((x) => ({ ...x, _layer: 'malls', _tag: x.cat || '百貨商場' })),
      ...(poiPacks?.medical?.hospitals || []).map((x) => ({ ...x, _layer: 'hospitals', _tag: '醫療院所' })),
      ...(poiPacks?.schools?.schools || []).map((x) => ({ ...x, _layer: 'schools', _tag: '校區' })),
    ];
    const seen = new Set();
    return pools
      .map((p) => ({
        ...p,
        distKm: Number.isFinite(p.lat) && Number.isFinite(p.lng) ? haversineKm([stn.lat, stn.lng], [p.lat, p.lng]) : 99,
      }))
      .filter((p) => {
        if (p.distKm > 1.2) return false;
        const k = `${p.zh}-${Math.round(p.lat * 1000)}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 6);
  }, [stn, poiPacks]);

  const interchanges = useMemo(() => {
    if (!stn) return [];
    return RAIL_WALK_INTERCHANGES.filter(
      (x) =>
        x.from === stn.code ||
        x.to === stn.code ||
        x.virtualTo === stn.code ||
        x.matchFrom === stn.code ||
        x.matchTo === stn.code
    );
  }, [stn]);

  if (!stn) return null;
  const county = COUNTY_BY_ID[stn.countyId];
  const hasTyOfficial = departures.some((g) => g.source === 'tymetro_official');
  const hasOfficial = hasTyOfficial || departures.some((g) => g.source === 'tdx_official' || g.source === 'tdx_live');
  const hasLiveBoard = departures.some((g) => g.source === 'tdx_live');
  const cleanCode = stationInfo?.displayCode || stn.ref || (isZh ? '軌道車站' : 'Rail Station');

  return (
    <aside
      className={`inspector ${sheetPeek ? 'sheet-peek' : ''}`}
      aria-label="Rail Station Live Schedule"
    >
      <div className="sheet-handle" onClick={() => setSheetPeek((v) => !v)} />

      <div className="inspector-header" style={sheetPeek ? { padding: '8px 12px 10px' } : undefined}>
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#0b5cab', fontWeight: 800 }}>
            <TrainFront size={13} />
            {county ? (isZh ? county.name_zh : county.name_en) : '台灣軌道'} · {cleanCode}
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

        {!sheetPeek && (
          <>
            <h2 className="inspector-title">{isZh ? stn.name_zh : stn.name_en}</h2>
            <div className="inspector-subtitle">
              {isZh ? stn.name_en : stn.name_zh}
              {stationInfo?.kmLabel ? ` · ${stationInfo.kmLabel}` : ''}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
              {(stn.lines || []).map((lc) => {
                const line = RAIL_LINE_BY_CODE[lc];
                const bg = line?.color || '#334155';
                const fg = getRailTextColor(bg);
                return (
                  <span
                    key={lc}
                    className="rail-interchange-pill"
                    style={{ background: bg, color: fg }}
                  >
                    {isZh ? RAIL_LINE_SHORT[lc]?.zh || line?.name_zh?.split(' ')[0] || lc : lc}
                  </span>
                );
              })}
            </div>

            <div className="inspector-actions">
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => onPlanJourneyTo?.({ zh: stn.name_zh, lat: stn.lat, lng: stn.lng })}
              >
                <Navigation size={12} />
                <span>{isZh ? '規劃車程至此站' : 'Route Here'}</span>
              </button>
              <a
                className="btn btn-sm"
                href={`https://www.google.com/maps/dir/?api=1&destination=${stn.lat},${stn.lng}`}
                target="_blank"
                rel="noreferrer"
              >
                Google Maps
              </a>
            </div>

            {/* 3 or 4-Tab Station Mode Bar */}
            <div
              className="segmented-control"
              style={{
                marginTop: 8,
                gridTemplateColumns: hub ? 'repeat(4, minmax(0, 1fr))' : 'repeat(3, minmax(0, 1fr))',
              }}
            >
              <button
                type="button"
                className={tab === 'live' ? 'active' : ''}
                onClick={() => setTab('live')}
                style={{ fontSize: 11, padding: '5px 3px' }}
              >
                {isZh ? '近期班次' : 'Next'}
              </button>
              <button
                type="button"
                className={tab === 'full' ? 'active' : ''}
                onClick={() => setTab('full')}
                style={{ fontSize: 11, padding: '5px 3px' }}
              >
                {isZh ? '全日時刻' : 'Daily TT'}
              </button>
              <button
                type="button"
                className={tab === 'info' ? 'active' : ''}
                onClick={() => setTab('info')}
                style={{ fontSize: 11, padding: '5px 3px' }}
              >
                {isZh ? '車站詳情' : 'Info'}
              </button>
              {hub && (
                <button
                  type="button"
                  className={tab === 'joint' ? 'active' : ''}
                  onClick={() => setTab('joint')}
                  style={{ fontSize: 11, padding: '5px 3px' }}
                >
                  🚉 {isZh ? `轉乘(${hub.lineCodes.length})` : `Hub(${hub.lineCodes.length})`}
                </button>
              )}
            </div>

            {hub && onOpenInterchangeHub && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onOpenInterchangeHub(hub.id)}
                style={{
                  marginTop: 6,
                  width: '100%',
                  justifyContent: 'space-between',
                  background: '#eff6ff',
                  borderColor: '#93c5fd',
                  color: '#1d4ed8',
                  fontWeight: 800,
                  fontSize: 11,
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  <ArrowRightLeft size={12} style={{ flexShrink: 0 }} />
                  <span>{isZh ? `切換全台轉乘樞紐 (${hub.shortZh || hub.zh})` : `Open Hub (${hub.en})`}</span>
                </span>
                <span>›</span>
              </button>
            )}
          </>
        )}
      </div>

      <div className="inspector-body" style={{ gap: 10 }}>
        {/* TAB 1: UPCOMING TRAINS (WITH CLICKABLE ROWS TO OPEN TrainDetailDrawer) */}
        {tab === 'live' && (
          <>
            {fullSched?.totalToday > 0 && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 6,
                  padding: '6px 9px',
                  borderRadius: 7,
                  background: '#f8fafc',
                  border: '1px solid #cbd5e1',
                  fontSize: 11,
                  color: '#334155',
                }}
              >
                <span>
                  <Calendar size={12} style={{ verticalAlign: '-2px', marginRight: 4, color: '#0b5cab' }} />
                  今日共 <b>{fullSched.totalToday}</b> 班 · 首班 {fullSched.firstDep} / 末班 {fullSched.lastDep}
                </span>
                <button
                  type="button"
                  onClick={() => setTab('full')}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: '#0b5cab',
                    fontWeight: 800,
                    fontSize: 11,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  全部班次 ›
                </button>
              </div>
            )}

            {stn.system === 'ty_mrt' && !(stn.lines || []).includes('TY_AIR') && (
              <div
                style={{
                  padding: '6px 9px',
                  borderRadius: 7,
                  background: '#eff6ff',
                  border: '1px solid #93c5fd',
                  fontSize: 11,
                  fontWeight: 700,
                  color: '#1d4ed8',
                }}
              >
                {isZh
                  ? '此站僅停靠桃捷普通車（藍線）· 紫線機捷直達車過站不停'
                  : 'Commuter Line (Blue) only — Express trains pass without stopping'}
              </div>
            )}

            {liveDirOptions.length > 0 && (
              <div className="tt-filter-row">
                {liveDirOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`chip-pill ${liveDirFilter === opt.id ? 'active' : ''}`}
                    onClick={() => setLiveDirFilter(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 11.5, fontWeight: 800, color: '#334155' }}>
                {isZh ? '點擊任一車次檢視停靠站・時刻・車廂' : 'Tap any train for full calling stops'}
              </span>
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 800,
                  padding: '2px 7px',
                  borderRadius: 999,
                  background: hasLiveBoard ? '#dcfce7' : hasOfficial ? '#e0f2fe' : '#f1f5f9',
                  color: hasLiveBoard ? '#15803d' : hasOfficial ? '#0369a1' : '#475569',
                }}
              >
                {hasLiveBoard
                  ? 'TDX 官方實時動態'
                  : hasTyOfficial
                    ? '桃園捷運官方時刻表'
                    : hasOfficial
                      ? `TDX 官方時刻 (${railSchedule?.date || '今日'})`
                      : '即時班距推估'}
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              {filteredDepartures.map((grp) => {
                const bg = grp.color || '#334155';
                const fg = grp.textColor || getRailTextColor(bg);
                const shortTag = RAIL_LINE_SHORT[grp.lineCode]?.zh || grp.lineCode;
                return (
                  <div
                    key={grp.lineCode}
                    className="rail-board-card"
                    style={{ '--rail-color': bg }}
                  >
                    <div className="rail-board-header" style={{ background: bg, color: fg }}>
                      <span style={{ fontWeight: 900, fontSize: 12.5 }}>{isZh ? grp.lineZh : grp.lineEn}</span>
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 800,
                          padding: '1px 6px',
                          borderRadius: 999,
                          background: fg === '#0f172a' ? 'rgba(15,23,42,0.14)' : 'rgba(255,255,255,0.22)',
                          color: fg,
                        }}
                      >
                        {shortTag}
                      </span>
                    </div>
                    <div style={{ padding: '6px 8px' }}>
                      {grp.directions.map((dir, di) => (
                        <div
                          key={`${dir.dirLabel || ''}-${dir.dest}-${di}`}
                          style={{
                            marginTop: di > 0 ? 6 : 0,
                            paddingTop: di > 0 ? 6 : 0,
                            borderTop: di > 0 ? '1px dashed var(--border-light)' : 'none',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 4 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <span
                                className="rail-dir-chip"
                                style={{ background: `${bg}1a`, borderColor: bg, color: '#0f172a' }}
                              >
                                {dir.dirLabel || '方向'}
                              </span>
                              <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-secondary)' }}>
                                {isZh ? '往' : 'To'} {RAIL_STATIONS[dir.dest]?.name_zh || dir.dest}
                              </span>
                            </div>
                            {dir.trains?.[0]?.platform && (
                              <span className="rail-plat-badge" style={{ borderColor: bg }}>
                                {dir.trains[0].platform}
                              </span>
                            )}
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            {dir.trains.map((tr, idx) => {
                              const cStyle = classBadgeColor(tr.serviceClass);
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  className="rail-board-row rail-row-clickable"
                                  onClick={() =>
                                    onSelectTrain?.({
                                      ...tr,
                                      lineCode: tr.lineCode || grp.lineCode,
                                      system: tr.system || grp.system,
                                      lineZh: grp.lineZh,
                                      color: bg,
                                      textColor: fg,
                                      focusStationZh: stn.name_zh,
                                    })
                                  }
                                >
                                  {tr.platform && (
                                    <span
                                      className="rail-plat-badge"
                                      style={{ borderColor: bg }}
                                      title={tr.platformNote || tr.platform}
                                    >
                                      {tr.trackShort || tr.platform}
                                    </span>
                                  )}
                                  <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1, textAlign: 'left' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                                      <span className="num" style={{ fontWeight: 800, color: '#0f172a', fontSize: 11.5 }}>
                                        {tr.trainNo || '--'}
                                      </span>
                                      {tr.serviceClass && (
                                        <span
                                          className="tw-rail-class-pill"
                                          style={{ background: cStyle.bg, color: cStyle.fg }}
                                        >
                                          {tr.serviceClass}
                                        </span>
                                      )}
                                      {tr.tripLineTag && (
                                        <span className="tw-rail-class-pill">{tr.tripLineTag}</span>
                                      )}
                                      <span style={{ fontSize: 11, color: '#475569', whiteSpace: 'nowrap' }}>
                                        往 {tr.destZh}
                                      </span>
                                    </div>
                                    {(tr.stopsCount || tr.totalDurationMin) && (
                                      <div style={{ fontSize: 10, color: '#64748b', marginTop: 1 }}>
                                        {tr.remainingStops ? `餘 ${tr.remainingStops} 站` : `共 ${tr.stopsCount} 站`}
                                        {tr.totalDurationMin ? ` · 全程 ${formatDurationZh(tr.totalDurationMin, isZh)}` : ''}
                                      </div>
                                    )}
                                    {tr.min !== null && tr.min !== undefined && (tr.livePhase || tr.livePrevZh || tr.liveNextZh) && (
                                      <div style={{ fontSize: 10, marginTop: 2, display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                                        {tr.min <= 1 || (tr.livePhase === 'arriving' && (tr.stopsAway ?? 1) <= 1) ? (
                                          <>
                                            <span style={{ padding: '0 5px', borderRadius: 4, background: '#dcfce7', color: '#15803d', fontWeight: 800 }}>
                                              {isZh ? '進站中' : 'Arriving'}
                                            </span>
                                            {tr.livePrevZh && (
                                              <span style={{ color: '#475569', fontWeight: 600 }}>
                                                {isZh ? `上一站 ${tr.livePrevZh}` : `Prev ${tr.livePrevZh}`}
                                              </span>
                                            )}
                                          </>
                                        ) : tr.livePhase === 'dwelling' && tr.liveAtZh ? (
                                          <span style={{ color: '#0369a1', fontWeight: 700 }}>
                                            {isZh
                                              ? `進站停靠：${tr.liveAtZh}${tr.liveNextZh ? ` → 下一站 ${tr.liveNextZh}` : ''}`
                                              : `At ${tr.liveAtZh}${tr.liveNextZh ? ` → ${tr.liveNextZh}` : ''}`}
                                          </span>
                                        ) : tr.livePrevZh && tr.liveNextZh ? (
                                          <span style={{ color: '#475569', fontWeight: 600 }}>
                                            {isZh
                                              ? `上一站 ${tr.livePrevZh} → 下一站 ${tr.liveNextZh}${tr.stopsAway >= 1 ? ` · 尚距 ${tr.stopsAway} 站` : ''}`
                                              : `${tr.livePrevZh} → ${tr.liveNextZh}${tr.stopsAway >= 1 ? ` · ${tr.stopsAway} stops` : ''}`}
                                          </span>
                                        ) : tr.livePhase === 'upcoming' ? (
                                          <span style={{ color: '#64748b', fontWeight: 600 }}>
                                            {isZh
                                              ? `起點待發${tr.originZh ? ` (${tr.originZh.replace(/車站$/, '')})` : ''}`
                                              : `Standby${tr.originZh ? ` (${tr.originZh})` : ''}`}
                                          </span>
                                        ) : null}
                                      </div>
                                    )}
                                  </div>

                                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                                    {tr.depTime && (
                                      <span className="num" style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>
                                        {tr.depTime}
                                      </span>
                                    )}
                                    {tr.delayMin > 0 ? (
                                      <span
                                        className="num"
                                        style={{
                                          fontSize: 10,
                                          fontWeight: 800,
                                          padding: '1px 4px',
                                          borderRadius: 4,
                                          background: '#fee2e2',
                                          color: '#b91c1c',
                                        }}
                                      >
                                        晚{tr.delayMin}分
                                      </span>
                                    ) : tr.hasLiveBoard ? (
                                      <span style={{ fontSize: 9.5, fontWeight: 700, color: '#15803d' }}>
                                        準點
                                      </span>
                                    ) : null}
                                    <span
                                      className="num"
                                      style={{
                                        fontWeight: 800,
                                        minWidth: 42,
                                        textAlign: 'right',
                                        color: tr.min !== null && tr.min <= 3 ? '#16a34a' : '#0f172a',
                                      }}
                                    >
                                      {isZh ? tr.labelZh : tr.labelEn}
                                    </span>
                                    <span style={{ color: '#94a3b8', fontWeight: 800 }}>›</span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* TAB 2: FULL DAILY SCHEDULE TABLE ACROSS ALL 9 RAIL/SCENIC/CABLE SYSTEMS */}
        {tab === 'full' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {fullSched && (fullSched.trains?.length > 0 || fullSched.isOfficialDaily) ? (
              <>
                <div className="stat-card" style={{ background: '#f8fafc', padding: '8px 10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                    <div style={{ fontSize: 12, fontWeight: 900, color: '#0f172a' }}>
                      {stn.name_zh} · 全日停靠時刻表 ({fullSched.totalToday} 班)
                    </div>
                    {fullSched.sourceLabelZh && (
                      <span
                        style={{
                          fontSize: 9.5,
                          fontWeight: 800,
                          padding: '2px 6px',
                          borderRadius: 999,
                          background: fullSched.isOfficialDaily ? '#e0f2fe' : '#f1f5f9',
                          color: fullSched.isOfficialDaily ? '#0369a1' : '#475569',
                        }}
                      >
                        {fullSched.sourceLabelZh}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
                    首班發車 {fullSched.firstDep} · 末班發車 {fullSched.lastDep} · 點擊任一班次檢視沿途停靠與票價
                  </div>
                  {fullSched.isMetroHeadway && (
                    <div style={{ fontSize: 10.5, color: '#0369a1', background: '#f0f9ff', padding: '4px 7px', borderRadius: 6, marginTop: 5 }}>
                      營運 {fullSched.operatingHoursZh} · 尖峰 {fullSched.peakHeadwayZh} · 離峰 {fullSched.offPeakHeadwayZh}
                    </div>
                  )}

                  {/* Multi-Line Filter (interchange hubs like CKS Memorial Hall) */}
                  {(fullSched.lines || []).length > 1 && (
                    <div className="tt-filter-row" style={{ marginTop: 7 }}>
                      <button
                        type="button"
                        className={`chip-pill ${schedLine === 'all' ? 'active' : ''}`}
                        onClick={() => setSchedLine('all')}
                      >
                        全部路線 ({fullSched.totalToday})
                      </button>
                      {fullSched.lines.map((ln) => {
                        const isActive = schedLine === ln.code;
                        return (
                          <button
                            key={ln.code}
                            type="button"
                            className={`chip-pill ${isActive ? 'active' : ''}`}
                            onClick={() => setSchedLine(ln.code)}
                            style={
                              isActive
                                ? { background: ln.color, borderColor: ln.color, color: ln.textColor || '#fff' }
                                : { borderColor: ln.color, color: '#0f172a' }
                            }
                          >
                            {ln.shortZh} ({ln.count})
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Direction Filter */}
                  {fullSched.totalToday > 0 && (
                    <div className="tt-filter-row" style={{ marginTop: 6 }}>
                      <button
                        type="button"
                        className={`chip-pill ${schedDir === 'all' ? 'active' : ''}`}
                        onClick={() => setSchedDir('all')}
                      >
                        全部方向 ({fullSched.totalToday})
                      </button>
                      {fullSched.dir0Count > 0 && (
                        <button
                          type="button"
                          className={`chip-pill ${schedDir === '0' ? 'active' : ''}`}
                          onClick={() => setSchedDir('0')}
                        >
                          {fullSched.dir0Label} ({fullSched.dir0Count})
                        </button>
                      )}
                      {fullSched.dir1Count > 0 && (
                        <button
                          type="button"
                          className={`chip-pill ${schedDir === '1' ? 'active' : ''}`}
                          onClick={() => setSchedDir('1')}
                        >
                          {fullSched.dir1Label} ({fullSched.dir1Count})
                        </button>
                      )}
                    </div>
                  )}

                  {/* Time Band Filter */}
                  <div className="tt-filter-row" style={{ marginTop: 5 }}>
                    {[
                      { id: 'upcoming', zh: '接下來' },
                      { id: 'morning', zh: '上午 05–12' },
                      { id: 'afternoon', zh: '下午 12–18' },
                      { id: 'evening', zh: '晚間 18–24' },
                      { id: 'all', zh: '全日全部' },
                    ].map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        className={`pill-btn ${schedBand === b.id ? 'active' : ''}`}
                        onClick={() => setSchedBand(b.id)}
                        style={{ fontSize: 10.5, padding: '2px 7px' }}
                      >
                        {b.zh}
                      </button>
                    ))}
                  </div>

                  {/* Service Class Filter */}
                  {(fullSched.classes || []).length > 1 && (
                    <div className="tt-filter-row" style={{ marginTop: 5 }}>
                      <button
                        type="button"
                        className={`chip-pill ${schedClass === 'all' ? 'active' : ''}`}
                        onClick={() => setSchedClass('all')}
                      >
                        全車種
                      </button>
                      {fullSched.classes.map((cls) => (
                        <button
                          key={cls}
                          type="button"
                          className={`chip-pill ${schedClass === cls ? 'active' : ''}`}
                          onClick={() => setSchedClass(cls)}
                        >
                          {cls}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {fullSched.totalToday === 0 && fullSched.emptyReasonZh ? (
                  <div style={{ padding: 16, textAlign: 'center', fontSize: 12, color: '#64748b', background: '#f8fafc', borderRadius: 8 }}>
                    {fullSched.emptyReasonZh}
                  </div>
                ) : filteredFullTrains.length === 0 ? (
                  <div style={{ padding: 18, textAlign: 'center', fontSize: 12, color: '#64748b' }}>
                    此時段暫無符合篩選之班次，請切換「全日全部」查看今日所有列車。
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {filteredFullTrains.slice(0, schedLimit).map((t, idx) => {
                      const cStyle = classBadgeColor(t.serviceClass);
                      return (
                        <button
                          key={`${t.lineCode}-${t.trainNo}-${t.depTime}-${idx}`}
                          type="button"
                          className="rail-board-row rail-row-clickable"
                          style={{
                            opacity: t.isPast ? 0.58 : 1,
                            borderLeft: `3.5px solid ${t.color}`,
                          }}
                          onClick={() =>
                            onSelectTrain?.({
                              ...t,
                              focusStationZh: stn.name_zh,
                            })
                          }
                        >
                          <span className="rail-plat-badge" style={{ borderColor: t.color }}>
                            {t.trackShort || t.platform}
                          </span>
                          <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                              {(fullSched.lines || []).length > 1 && t.lineShortZh && (
                                <span
                                  style={{
                                    fontSize: 9.5,
                                    fontWeight: 800,
                                    padding: '1px 5px',
                                    borderRadius: 4,
                                    background: t.color,
                                    color: t.textColor || '#fff',
                                  }}
                                >
                                  {t.lineShortZh}
                                </span>
                              )}
                              <span
                                className="rail-dir-chip"
                                style={{ background: `${t.color}1a`, borderColor: t.color, color: '#0f172a' }}
                              >
                                {t.dirLabel}
                              </span>
                              <b className="num">{t.trainNo}</b>
                              <span
                                className="tw-rail-class-pill"
                                style={{ background: cStyle.bg, color: cStyle.fg }}
                              >
                                {t.serviceClass}
                              </span>
                              {t.tripLineTag && <span className="tw-rail-class-pill">{t.tripLineTag}</span>}
                            </div>
                            <div style={{ fontSize: 10.5, color: '#475569', marginTop: 1 }}>
                              {t.originZh} ➔ <b>{t.destZh}</b> · 共 {t.stopsCount} 站
                            </div>
                          </div>
                          <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                            <div className="num" style={{ fontSize: 12.5, fontWeight: 900, color: '#0f172a' }}>
                              {t.depTime}
                            </div>
                            <div style={{ fontSize: 10, fontWeight: 700, color: t.delayMin > 0 ? '#dc2626' : t.isPast ? '#94a3b8' : '#0b5cab' }}>
                              {t.isPast
                                ? '已發車'
                                : t.minUntil <= 1
                                  ? '進站中'
                                  : `${Math.round(t.minUntil)} 分後`}
                              {t.delayMin > 0 ? ` 晚${t.delayMin}分` : ''}
                            </div>
                          </div>
                          <span style={{ color: '#94a3b8', fontWeight: 800 }}>›</span>
                        </button>
                      );
                    })}
                    {filteredFullTrains.length > schedLimit && (
                      <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ flex: 1, justifyContent: 'center', fontWeight: 700, fontSize: 11 }}
                          onClick={() => setSchedLimit((v) => v + 80)}
                        >
                          {isZh
                            ? `顯示更多 (+80 班，已顯示 ${schedLimit}/${filteredFullTrains.length})`
                            : `Load +80 (${schedLimit}/${filteredFullTrains.length})`}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ justifyContent: 'center', fontWeight: 700, fontSize: 11 }}
                          onClick={() => setSchedLimit(filteredFullTrains.length)}
                        >
                          {isZh ? `展開全部 (${filteredFullTrains.length} 班)` : `All (${filteredFullTrains.length})`}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className="stat-card" style={{ background: '#f8fafc' }}>
                <div style={{ fontSize: 12.5, fontWeight: 900, color: '#0f172a', marginBottom: 6 }}>
                  🕒 營運時間與班距總覽
                </div>
                <div className="station-meta-grid">
                  <div className="station-meta-item">
                    <div className="station-meta-k">每日營運時段</div>
                    <div className="station-meta-v">{fullSched?.operatingHoursZh || '06:00 – 00:00'}</div>
                  </div>
                  <div className="station-meta-item">
                    <div className="station-meta-k">尖峰時段班距（07–09 / 17–19）</div>
                    <div className="station-meta-v">{fullSched?.peakHeadwayZh}</div>
                  </div>
                  <div className="station-meta-item">
                    <div className="station-meta-k">日間離峰班距</div>
                    <div className="station-meta-v">{fullSched?.offPeakHeadwayZh}</div>
                  </div>
                  <div className="station-meta-item">
                    <div className="station-meta-k">深夜時段班距</div>
                    <div className="station-meta-v">{fullSched?.lateHeadwayZh}</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: STATION DETAILED ARCHITECTURE, TICKETING, FACILITIES & POIs */}
        {tab === 'info' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <section className="stat-card" style={{ background: '#f8fafc' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12.5, fontWeight: 900, color: '#0f172a', marginBottom: 7 }}>
                <Info size={13} color="#0b5cab" />
                <span>{isZh ? '車站基本規格與月台結構' : 'Station Architecture & Platforms'}</span>
              </div>
              <div className="station-meta-grid">
                <div className="station-meta-item">
                  <div className="station-meta-k">{isZh ? '營運單位與站碼' : 'Operator & Code'}</div>
                  <div className="station-meta-v">{stationInfo?.operatorZh} · {stationInfo?.displayCode}</div>
                </div>
                <div className="station-meta-item">
                  <div className="station-meta-k">{isZh ? '站體構造與型式' : 'Structure'}</div>
                  <div className="station-meta-v">{stationInfo?.structureZh}</div>
                </div>
                <div className="station-meta-item">
                  <div className="station-meta-k">{isZh ? '月台／番線配置' : 'Platform Allocation'}</div>
                  <div className="station-meta-v">{stationInfo?.platformLayoutZh}</div>
                </div>
                <div className="station-meta-item">
                  <div className="station-meta-k">{isZh ? '每日班次與首末班' : 'Daily Service'}</div>
                  <div className="station-meta-v">{stationInfo?.firstLastSummary}</div>
                </div>
                <div className="station-meta-item">
                  <div className="station-meta-k">{isZh ? '購票／自由座／電子票證規則' : 'Ticketing & IC Policy'}</div>
                  <div className="station-meta-v">{stationInfo?.ticketPolicyZh}</div>
                </div>
                <div className="station-meta-item">
                  <div className="station-meta-k">{isZh ? '無障礙、商業與轉乘設施' : 'Station Facilities'}</div>
                  <div className="station-meta-v">{stationInfo?.facilitiesZh}</div>
                </div>
              </div>
            </section>

            {interchanges.length > 0 && (
              <div className="stat-card" style={{ background: '#f0fdf4', borderColor: '#bbf7d0' }}>
                <div style={{ fontSize: 11.5, fontWeight: 800, color: '#15803d', marginBottom: 4 }}>
                  🚶 {isZh ? '站內 / 地下連通道轉乘' : 'Direct Walk Interchange'}
                </div>
                {interchanges.map((x, i) => {
                  const targetCode =
                    x.from === stn.code || x.matchFrom === stn.code ? x.virtualTo || x.to : x.from;
                  const target = RAIL_STATIONS[targetCode];
                  return (
                    <div
                      key={i}
                      onClick={() => target && onSelectStation?.(target)}
                      style={{ fontSize: 12, fontWeight: 700, cursor: 'pointer', color: '#0b5cab', marginTop: 2 }}
                    >
                      • {isZh ? x.zh : x.en} ({x.walkMins} 分) →
                    </div>
                  );
                })}
              </div>
            )}

            {nearbyYouBike.length > 0 && (
              <div>
                <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}>
                  🚲 {isZh ? '出站周邊 YouBike 2.0 實時車位' : 'Nearby Live YouBike 2.0'}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {nearbyYouBike.map((yb) => (
                    <div key={yb.id} className="child-row" style={{ justifyContent: 'space-between' }}>
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 700 }}>{yb.zh}</div>
                        <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                          {Math.round(yb.distKm * 1000)}m · {yb.area}
                        </div>
                      </div>
                      <span className="num" style={{ fontSize: 12, fontWeight: 800, color: yb.bikes > 0 ? '#16a34a' : '#dc2626' }}>
                        可借 {yb.bikes} / 還 {yb.docks}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {nearbyFacilities.length > 0 && (
              <div>
                <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}>
                  📍 {isZh ? '車站 1.2 km 生活機能與周邊設施' : 'Station Nearby Hub (<1.2 km)'}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {nearbyFacilities.map((f, i) => (
                    <div
                      key={`${f._layer}-${i}`}
                      className="child-row"
                      onClick={() => onFocusPoi?.(f.lat, f.lng, f._layer, f)}
                      style={{ cursor: 'pointer', justifyContent: 'space-between' }}
                    >
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 700 }}>{isZh ? f.zh : f.en || f.zh}</div>
                        <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{f._tag}</div>
                      </div>
                      <span className="num" style={{ fontSize: 11.5, color: '#0b5cab', fontWeight: 700 }}>
                        {Math.round(f.distKm * 1000)}m
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: JOINT MULTI-LINE INTERCHANGE */}
        {tab === 'joint' && hub && jointBoard && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 7,
                padding: '7px 9px',
                borderRadius: 8,
                background: '#fffbeb',
                border: '1px solid #fde68a',
                fontSize: 11,
                color: '#78350f',
              }}
            >
              <Footprints size={14} style={{ flexShrink: 0, marginTop: 1, color: '#b45309' }} />
              <span>{isZh ? hub.walkNoteZh : hub.walkNoteEn}</span>
            </div>

            <div className="segmented-control" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
              <button
                type="button"
                className={jointSubView === 'byLine' ? 'active' : ''}
                onClick={() => setJointSubView('byLine')}
                style={{ fontSize: 11, padding: '4px 6px' }}
              >
                <Layers size={11} style={{ marginRight: 4, verticalAlign: '-1px' }} />
                {isZh ? '依路線總覽' : 'By Line'}
              </button>
              <button
                type="button"
                className={jointSubView === 'chrono' ? 'active' : ''}
                onClick={() => setJointSubView('chrono')}
                style={{ fontSize: 11, padding: '4px 6px' }}
              >
                <Clock size={11} style={{ marginRight: 4, verticalAlign: '-1px' }} />
                {isZh ? '時間順' : 'Chrono'}
              </button>
            </div>

            <div className="tt-filter-row">
              {[
                { id: 'all', label: isZh ? '全部方向' : 'All Dir' },
                { id: '0', label: isZh ? '南下 / 順行 / 東行' : 'South / CW / E' },
                { id: '1', label: isZh ? '北上 / 逆行 / 西行' : 'North / CCW / W' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`chip-pill ${jointDirFilter === opt.id ? 'active' : ''}`}
                  onClick={() => setJointDirFilter(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {jointSubView === 'byLine' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                {jointBoard.byLine
                  .map((line) => ({
                    ...line,
                    directions: (line.directions || []).filter(
                      (dirObj, dIdx) =>
                        jointDirFilter === 'all' || String(dirObj.dirIdx ?? dIdx) === jointDirFilter
                    ),
                  }))
                  .filter((line) => line.directions.length > 0)
                  .map((line) => (
                  <div
                    key={line.lineCode}
                    className="rail-board-card"
                    style={{ '--rail-color': line.color }}
                  >
                    <div
                      className="rail-board-header"
                      style={{ background: line.color, color: line.textColor }}
                    >
                      <span style={{ fontSize: 12.5, fontWeight: 900 }}>
                        {isZh ? line.lineZh : line.lineCode}
                      </span>
                      <span style={{ fontSize: 10, fontWeight: 700, opacity: 0.9 }}>
                        {line.walkMins > 0
                          ? isZh
                            ? `步行約 ${line.walkMins} 分`
                            : `Walk ${line.walkMins}m`
                          : isZh
                            ? '同站'
                            : 'In-station'}
                      </span>
                    </div>
                    <div style={{ padding: '6px 8px', display: 'flex', flexDirection: 'column', gap: 5 }}>
                      {(line.directions || []).map((dirObj, dIdx) => (
                        <div
                          key={`${line.lineCode}-${dirObj.dirLabel}-${dIdx}`}
                          style={{
                            borderTop: dIdx > 0 ? '1px dashed #e2e8f0' : 'none',
                            paddingTop: dIdx > 0 ? 5 : 0,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 3 }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 800 }}>
                              <span
                                className="rail-dir-chip"
                                style={{ background: `${line.color}1a`, borderColor: line.color, color: '#0f172a' }}
                              >
                                {dirObj.dirLabel || '方向'}
                              </span>
                              <span>{isZh ? `往 ${dirObj.dest}` : `To ${dirObj.dest}`}</span>
                            </span>
                            {dirObj.trains?.[0]?.platform && (
                              <span className="rail-plat-badge" style={{ borderColor: line.color }}>
                                {dirObj.trains[0].platform}
                              </span>
                            )}
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                            {(dirObj.trains || []).slice(0, 3).map((tr, ti) => (
                              <button
                                key={ti}
                                type="button"
                                className="rail-board-row rail-row-clickable"
                                onClick={() =>
                                  onSelectTrain?.({
                                    ...tr,
                                    lineCode: line.lineCode,
                                    system: line.system,
                                    lineZh: line.lineZh,
                                    color: line.color,
                                    textColor: line.textColor,
                                    focusStationZh: line.stationZh || stn.name_zh,
                                  })
                                }
                              >
                                <span
                                  className="rail-line-badge"
                                  style={{ background: line.color, color: line.textColor }}
                                >
                                  {line.lineShortZh}
                                </span>
                                <span className="rail-plat-badge" style={{ borderColor: line.color }}>
                                  {tr.trackShort || tr.platform || '1月台'}
                                </span>
                                <div style={{ flex: 1, minWidth: 0, fontSize: 11.5, textAlign: 'left' }}>
                                  <b>{tr.trainNo || '--'}</b>{' '}
                                  {tr.serviceClass && (
                                    <span className="tw-rail-class-pill" style={{ background: `${line.color}1a`, color: '#0f172a' }}>
                                      {tr.serviceClass}
                                    </span>
                                  )}
                                  <span style={{ color: '#475569', marginLeft: 4 }}>往{tr.destZh}</span>
                                </div>
                                <div style={{ textAlign: 'right', whiteSpace: 'nowrap', fontSize: 11.5, fontWeight: 800 }}>
                                  <span>{tr.depTime || '--:--'}</span>{' '}
                                  <span style={{ color: tr.min !== null && tr.min <= 3 ? '#16a34a' : '#0b5cab' }}>
                                    {isZh ? tr.labelZh : tr.labelEn}
                                  </span>
                                </div>
                                <span style={{ color: '#94a3b8', fontWeight: 800 }}>›</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rail-chrono-list">
                {jointBoard.chronological
                  .filter((row) => jointDirFilter === 'all' || String(row.dirIdx ?? 0) === jointDirFilter)
                  .map((row, idx) => {
                  const bg = row.color || row.lineColor || '#334155';
                  const fg = row.textColor || row.lineTextColor || getRailTextColor(bg);
                  const shortLabel = row.lineShortZh || RAIL_LINE_SHORT[row.lineCode]?.zh || row.lineCode;
                  return (
                    <button
                      key={`${row.lineCode}-${row.trainNo}-${idx}`}
                      type="button"
                      className="rail-board-row rail-chrono-row rail-row-clickable"
                      style={{ borderLeft: `4px solid ${bg}` }}
                      onClick={() =>
                        onSelectTrain?.({
                          ...row,
                          focusStationZh: row.stationZh || stn.name_zh,
                        })
                      }
                    >
                      <span className="rail-line-badge" style={{ background: bg, color: fg }}>
                        {shortLabel}
                      </span>
                      <span className="rail-plat-badge" style={{ borderColor: bg }}>
                        {row.platform || row.trackShort || '1月台'}
                      </span>
                      <div style={{ flex: 1, minWidth: 0, fontSize: 11.5, textAlign: 'left' }}>
                        <div>
                          <span className="rail-dir-chip" style={{ background: `${bg}1a`, borderColor: bg, color: '#0f172a', marginRight: 4 }}>
                            {row.dirLabel || ''}
                          </span>
                          <b>{row.trainNo}</b>{' '}
                          {row.serviceClass && <span style={{ color: '#64748b' }}>{row.serviceClass}</span>}
                        </div>
                        <div style={{ color: '#475569', fontSize: 10.5 }}>往 {row.destZh}</div>
                      </div>
                      <div style={{ textAlign: 'right', whiteSpace: 'nowrap', fontSize: 11.5, fontWeight: 800 }}>
                        <div>{row.depTime || '--:--'}</div>
                        <div style={{ color: row.min !== null && row.min <= 3 ? '#16a34a' : '#0b5cab' }}>
                          {isZh ? row.labelZh : row.labelEn}
                        </div>
                      </div>
                      <span style={{ color: '#94a3b8', fontWeight: 800 }}>›</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
