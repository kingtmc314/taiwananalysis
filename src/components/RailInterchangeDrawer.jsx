import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Clock,
  Footprints,
  LocateFixed,
  Layers,
  Radio,
  RefreshCw,
  TrainFront,
  X,
} from 'lucide-react';
import {
  RAIL_INTERCHANGE_BY_ID,
  RAIL_INTERCHANGE_HUBS,
  buildJointInterchangeDepartures,
} from '../data/twRailInterchange';
import { RAIL_LINE_BY_CODE } from '../data/twRailData';
import { getRailTextColor, RAIL_LINE_SHORT } from '../utils/railPlatform';

const REGION_FILTERS = [
  { id: 'all', zh: '全台灣', en: 'All' },
  { id: 'north', zh: '北北基桃', en: 'North' },
  { id: 'central', zh: '竹苗中彰', en: 'Central' },
  { id: 'south', zh: '嘉南高屏', en: 'South' },
];

const QUICK_SUPER_HUB_IDS = [
  'hub_taipei',
  'hub_banqiao',
  'hub_nangang',
  'hub_zuoying',
  'hub_taichung_hsr',
  'hub_songshan',
  'hub_hsinchu_hsr',
  'hub_ximen',
  'hub_zhongxiao_fuxing',
  'hub_formosa',
];

function formatSourceTag(source, system, isZh) {
  if (source === 'tdx_live' || source === 'tra-live' || source === 'metro-live') {
    if (system === 'tra') return isZh ? '台鐵即時' : 'TRA Live';
    return isZh ? '即時看板' : 'Live Board';
  }
  if (source === 'tdx_official' || source === 'official-tt') {
    return isZh ? '官方時刻' : 'Official TT';
  }
  return isZh ? '班距推算' : 'Headway';
}

export default function RailInterchangeDrawer({
  lang = 'zh',
  hubId,
  onSelectHub,
  railTracks,
  railSchedule,
  traLiveBoard,
  metroLiveBoards,
  onSelectTrain,
  onFocusHub,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [region, setRegion] = useState('all');
  const [viewMode, setViewMode] = useState('byLine'); // 'byLine' | 'chrono'
  const [activeLines, setActiveLines] = useState([]); // empty = all lines
  const [dirFilter, setDirFilter] = useState('all'); // 'all' | '0' | '1'
  const [sheetPeek, setSheetPeek] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, []);

  const currentHub = useMemo(() => {
    if (hubId && RAIL_INTERCHANGE_BY_ID[hubId]) {
      return RAIL_INTERCHANGE_BY_ID[hubId];
    }
    return RAIL_INTERCHANGE_HUBS[0];
  }, [hubId]);

  useEffect(() => {
    setActiveLines([]);
    setDirFilter('all');
  }, [currentHub?.id]);

  const filteredHubs = useMemo(() => {
    if (region === 'all') return RAIL_INTERCHANGE_HUBS;
    return RAIL_INTERCHANGE_HUBS.filter((h) => h.region === region);
  }, [region]);

  const jointBoard = useMemo(
    () =>
      buildJointInterchangeDepartures(currentHub, now, railTracks, {
        railSchedule,
        traLiveBoard,
        metroLiveBoards,
      }),
    [currentHub, now, railTracks, railSchedule, traLiveBoard, metroLiveBoards]
  );

  const dirFilterOptions = useMemo(() => {
    if (activeLines.length === 1) {
      const target = (jointBoard?.byLine || []).find((l) => l.lineCode === activeLines[0]);
      const dirs = target?.directions || [];
      if (dirs.length === 2 && String(dirs[0].dirIdx ?? 0) !== String(dirs[1].dirIdx ?? 1)) {
        return [
          { id: 'all', label: isZh ? '全部方向' : 'All Dir' },
          ...dirs.map((d, di) => ({
            id: String(d.dirIdx ?? di),
            label: isZh ? `${d.dirLabel || '方向'} 往${d.dest}` : `${d.dirLabel || 'Dir'} → ${d.dest}`,
          })),
        ];
      }
    }
    return [
      { id: 'all', label: isZh ? '全部方向' : 'All Dir' },
      { id: '0', label: isZh ? '南下 / 順行 / 東行' : 'South / CW / E' },
      { id: '1', label: isZh ? '北上 / 逆行 / 西行' : 'North / CCW / W' },
    ];
  }, [activeLines, jointBoard, isZh]);

  const visibleByLine = useMemo(() => {
    const list = jointBoard?.byLine || [];
    const byLn = activeLines.length ? list.filter((item) => activeLines.includes(item.lineCode)) : list;
    if (dirFilter === 'all') return byLn;
    return byLn
      .map((item) => ({
        ...item,
        directions: (item.directions || []).filter((d, di) => String(d.dirIdx ?? di) === dirFilter),
      }))
      .filter((item) => item.directions.length > 0);
  }, [jointBoard, activeLines, dirFilter]);

  const visibleChrono = useMemo(() => {
    const list = jointBoard?.chronological || [];
    const byLn = activeLines.length ? list.filter((row) => activeLines.includes(row.lineCode)) : list;
    if (dirFilter === 'all') return byLn;
    return byLn.filter((row) => String(row.dirIdx ?? 0) === dirFilter);
  }, [jointBoard, activeLines, dirFilter]);

  const toggleLineFilter = (lineCode) => {
    setActiveLines((prev) =>
      prev.includes(lineCode) ? prev.filter((c) => c !== lineCode) : [...prev, lineCode]
    );
  };

  if (!currentHub) return null;

  return (
    <aside
      className={`inspector rail-interchange-drawer ${sheetPeek ? 'sheet-peek' : ''}`}
      aria-label={isZh ? '全台鐵路共同轉乘看板' : 'Taiwan Joint Rail Interchange Board'}
    >
      <div className="sheet-handle" onClick={() => setSheetPeek((v) => !v)} />

      <div className="inspector-header" style={sheetPeek ? { padding: '8px 12px 10px' } : undefined}>
        <div className="inspector-breadcrumb">
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              color: '#0b5cab',
              fontWeight: 800,
              fontSize: 12.5,
              whiteSpace: 'nowrap',
            }}
          >
            <ArrowRightLeft size={14} />
            <span>
              {isZh
                ? `鐵路共同轉乘總覽 (${RAIL_INTERCHANGE_HUBS.length}樞紐)`
                : `Rail Joint Interchange (${RAIL_INTERCHANGE_HUBS.length})`}
            </span>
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
            <button
              type="button"
              className="btn btn-sm"
              onClick={onClose}
              aria-label={isZh ? '關閉轉乘總覽' : 'Close'}
              style={{ padding: '2px 5px' }}
            >
              <X size={14} />
            </button>
          </div>
        </div>

        {!sheetPeek && (
          <>
            {/* Quick Super-Hub Pills */}
            <div
              style={{
                display: 'flex',
                gap: 4,
                marginTop: 7,
                overflowX: 'auto',
                scrollbarWidth: 'none',
                paddingBottom: 2,
              }}
            >
              {QUICK_SUPER_HUB_IDS.map((id) => {
                const h = RAIL_INTERCHANGE_BY_ID[id];
                if (!h) return null;
                const active = h.id === currentHub.id;
                return (
                  <button
                    key={h.id}
                    type="button"
                    className={`pill-btn ${active ? 'active' : ''}`}
                    onClick={() => onSelectHub?.(h.id)}
                    style={{
                      fontSize: 10.5,
                      padding: '2px 8px',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                      fontWeight: active ? 800 : 600,
                    }}
                  >
                    {isZh ? h.shortZh || h.zh : h.en}
                  </button>
                );
              })}
            </div>

            {/* Region Filter + 32-Hub Select + Focus Button */}
            <div style={{ display: 'flex', gap: 5, marginTop: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <div style={{ display: 'flex', gap: 3 }}>
                {REGION_FILTERS.map((rf) => (
                  <button
                    key={rf.id}
                    type="button"
                    className={`chip-pill ${region === rf.id ? 'active' : ''}`}
                    onClick={() => setRegion(rf.id)}
                    style={{ fontSize: 10, padding: '2px 7px' }}
                  >
                    {isZh ? rf.zh : rf.en}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 6, marginTop: 6, alignItems: 'center' }}>
              <select
                value={currentHub.id}
                onChange={(e) => onSelectHub?.(e.target.value)}
                className="search-input"
                style={{ padding: '4px 8px', fontSize: 12, fontWeight: 700, flex: 1, height: 30 }}
                aria-label={isZh ? '選擇共構或共同轉乘樞紐' : 'Select Interchange Hub'}
              >
                {filteredHubs.map((h) => (
                  <option key={h.id} value={h.id}>
                    {isZh ? `${h.zh} — ${h.badgeZh} (${h.lineCodes.length}線)` : `${h.en} (${h.lineCodes.length} lines)`}
                  </option>
                ))}
                {!filteredHubs.some((h) => h.id === currentHub.id) && (
                  <option value={currentHub.id}>
                    {isZh
                      ? `${currentHub.zh} — ${currentHub.badgeZh} (${currentHub.lineCodes.length}線)`
                      : `${currentHub.en} (${currentHub.lineCodes.length} lines)`}
                  </option>
                )}
              </select>

              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onFocusHub?.(currentHub)}
                title={isZh ? '在地圖定位此轉乘樞紐' : 'Focus hub on map'}
                style={{
                  height: 30,
                  padding: '0 9px',
                  fontSize: 11.5,
                  fontWeight: 700,
                  color: '#0b5cab',
                  borderColor: '#93c5fd',
                  background: '#eff6ff',
                  whiteSpace: 'nowrap',
                }}
              >
                <LocateFixed size={13} />
                <span>{isZh ? '聚焦地圖' : 'Map'}</span>
              </button>
            </div>

            {/* Hub Title Banner + Official Line Color Filter Pills */}
            <div
              style={{
                marginTop: 8,
                padding: '8px 10px',
                borderRadius: 8,
                background: 'linear-gradient(135deg, #f8fafc 0%, #eff6ff 100%)',
                border: '1px solid #cbd5e1',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 900, color: '#0f172a', lineHeight: 1.2 }}>
                    {isZh ? currentHub.zh : currentHub.en}
                  </div>
                  <div style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
                    {isZh ? currentHub.en : currentHub.zh}
                  </div>
                </div>
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 800,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: '#0f172a',
                    color: '#ffffff',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {currentHub.badgeZh}
                </span>
              </div>

              {/* Line Color Interactive Pills */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 7, alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={() => setActiveLines([])}
                  style={{
                    padding: '2px 8px',
                    borderRadius: 999,
                    fontSize: 10.5,
                    fontWeight: 800,
                    cursor: 'pointer',
                    border: activeLines.length === 0 ? '1.5px solid #0f172a' : '1px solid #cbd5e1',
                    background: activeLines.length === 0 ? '#0f172a' : '#ffffff',
                    color: activeLines.length === 0 ? '#ffffff' : '#475569',
                  }}
                >
                  {isZh ? `全線 (${jointBoard.byLine.length})` : `All (${jointBoard.byLine.length})`}
                </button>
                {jointBoard.byLine.map((line) => {
                  const selected = activeLines.includes(line.lineCode);
                  const dimmed = activeLines.length > 0 && !selected;
                  return (
                    <button
                      key={line.lineCode}
                      type="button"
                      onClick={() => toggleLineFilter(line.lineCode)}
                      title={isZh ? `篩選 ${line.lineZh}` : `Filter ${line.lineCode}`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        padding: '2px 8px',
                        borderRadius: 999,
                        fontSize: 10.5,
                        fontWeight: 800,
                        cursor: 'pointer',
                        background: line.color,
                        color: line.textColor,
                        border: selected ? '2px solid #0f172a' : '1.5px solid rgba(15,23,42,0.18)',
                        opacity: dimmed ? 0.38 : 1,
                        boxShadow: selected ? '0 1px 4px rgba(15,23,42,0.28)' : 'none',
                        transition: 'opacity 0.15s ease, transform 0.12s ease',
                      }}
                    >
                      <span>{line.lineShortZh}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Direction Filter Bar */}
            <div className="tt-filter-row" style={{ marginTop: 6 }}>
              {dirFilterOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`chip-pill ${dirFilter === opt.id ? 'active' : ''}`}
                  onClick={() => setDirFilter(opt.id)}
                  style={{ fontSize: 10.5, padding: '2px 8px' }}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Mode Switcher + Status */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginTop: 7 }}>
              <div className="segmented-control" style={{ flex: 1, gridTemplateColumns: 'repeat(2, 1fr)' }}>
                <button
                  type="button"
                  className={viewMode === 'byLine' ? 'active' : ''}
                  onClick={() => setViewMode('byLine')}
                  style={{ fontSize: 11.5, padding: '5px 6px' }}
                >
                  <Layers size={12} style={{ marginRight: 4, verticalAlign: '-2px' }} />
                  {isZh ? '依路線一次總覽' : 'By Rail Line'}
                </button>
                <button
                  type="button"
                  className={viewMode === 'chrono' ? 'active' : ''}
                  onClick={() => setViewMode('chrono')}
                  style={{ fontSize: 11.5, padding: '5px 6px' }}
                >
                  <Clock size={12} style={{ marginRight: 4, verticalAlign: '-2px' }} />
                  {isZh ? '共同發車時間順' : 'Chronological'}
                </button>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setNow(new Date())}
                title={isZh ? '立即刷新時刻與月台' : 'Refresh departures'}
                style={{ padding: '4px 7px', fontSize: 11, whiteSpace: 'nowrap' }}
              >
                <RefreshCw size={12} />
                <span>{jointBoard.updatedHHMM}</span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* BODY */}
      <div className="inspector-body" style={{ gap: 10 }}>
        {/* Transfer Walk Guidance Banner */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 8,
            padding: '8px 10px',
            borderRadius: 8,
            background: '#fffbeb',
            border: '1px solid #fde68a',
            fontSize: 11.5,
            color: '#78350f',
            lineHeight: 1.45,
          }}
        >
          <Footprints size={15} style={{ flexShrink: 0, marginTop: 1, color: '#b45309' }} />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 800, color: '#92400e', marginBottom: 1 }}>
              {isZh ? '站內轉乘／番線指引' : 'Interchange & Track Guidance'}
            </div>
            <div>{isZh ? currentHub.walkNoteZh : currentHub.walkNoteEn}</div>
          </div>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 3,
              fontSize: 10,
              fontWeight: 800,
              padding: '2px 6px',
              borderRadius: 999,
              background: jointBoard.hasLiveBoard ? '#dcfce7' : '#e0f2fe',
              color: jointBoard.hasLiveBoard ? '#15803d' : '#0369a1',
              border: `1px solid ${jointBoard.hasLiveBoard ? '#86efac' : '#bae6fd'}`,
              whiteSpace: 'nowrap',
            }}
          >
            <Radio size={10} />
            <span>
              {jointBoard.hasLiveBoard
                ? isZh
                  ? '即時看板連動'
                  : 'Live Board'
                : isZh
                  ? '時刻＋番線'
                  : 'Schedule'}
            </span>
          </span>
        </div>

        {/* VIEW 1: ALL LINES TOGETHER (GROUPED BY RAIL COLOR BOARD) */}
        {viewMode === 'byLine' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {visibleByLine.map((line) => (
              <section
                key={line.lineCode}
                className="rail-board-card"
                style={{ '--rail-color': line.color }}
              >
                <header
                  className="rail-board-header"
                  style={{
                    background: line.color,
                    color: line.textColor,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                    <TrainFront size={15} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 900, lineHeight: 1.15 }}>
                        {isZh ? line.lineZh : line.lineCode}
                      </div>
                      <div style={{ fontSize: 10, opacity: 0.88, fontWeight: 700 }}>
                        {line.stationZh}
                        {line.walkMins > 0
                          ? isZh
                            ? ` · 轉乘步行約 ${line.walkMins} 分`
                            : ` · Walk ~${line.walkMins}m`
                          : isZh
                            ? ' · 同站轉乘'
                            : ' · In-station'}
                      </div>
                    </div>
                  </div>
                  <span
                    style={{
                      fontSize: 10,
                      fontWeight: 800,
                      padding: '2px 7px',
                      borderRadius: 999,
                      background:
                        line.textColor === '#0f172a'
                          ? 'rgba(15,23,42,0.14)'
                          : 'rgba(255,255,255,0.22)',
                      color: line.textColor,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {formatSourceTag(line.source, line.system, isZh)}
                  </span>
                </header>

                <div style={{ padding: '6px 8px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {(line.directions || []).map((dirObj, dIdx) => (
                    <div
                      key={`${line.lineCode}-${dirObj.dirLabel}-${dirObj.dest}-${dIdx}`}
                      style={{
                        borderTop: dIdx > 0 ? '1px dashed #e2e8f0' : 'none',
                        paddingTop: dIdx > 0 ? 6 : 0,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          fontSize: 11,
                          fontWeight: 800,
                          color: '#334155',
                          marginBottom: 4,
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <span
                            className="rail-dir-chip"
                            style={{
                              background: `${line.color}1a`,
                              borderColor: line.color,
                              color: '#0f172a',
                            }}
                          >
                            {dirObj.dirLabel || (isZh ? '班次' : 'Dir')}
                          </span>
                          <span>
                            {isZh ? `往 ${dirObj.dest}` : `To ${dirObj.dest}`}
                          </span>
                        </span>
                        {dirObj.trains?.[0]?.platform && (
                          <span
                            className="rail-plat-badge"
                            style={{ borderColor: line.color }}
                            title={dirObj.trains[0].platformNote || ''}
                          >
                            {dirObj.trains[0].platform}
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        {(dirObj.trains || []).slice(0, 3).map((tr, tIdx) => {
                          const isImminent = tr.min !== null && tr.min <= 3;
                          return (
                            <button
                              key={`${tr.trainNo}-${tr.depTime}-${tIdx}`}
                              type="button"
                              className="rail-board-row rail-row-clickable"
                              onClick={() =>
                                onSelectTrain?.({
                                  ...tr,
                                  lineCode: tr.lineCode || line.lineCode,
                                  system: tr.system || line.system,
                                  lineZh: tr.lineZh || line.lineZh,
                                  color: tr.color || line.color,
                                  textColor: tr.textColor || line.textColor,
                                  focusStationZh: line.stationZh || currentHub.shortZh || currentHub.zh,
                                })
                              }
                            >
                              <span
                                className="rail-line-badge"
                                style={{
                                  background: line.color,
                                  color: line.textColor,
                                }}
                              >
                                {line.lineShortZh}
                              </span>

                              <span
                                className="rail-plat-badge"
                                style={{ borderColor: line.color }}
                                title={tr.platformNote || tr.platform}
                              >
                                {tr.trackShort || tr.platform || '1月台'}
                              </span>

                              <div style={{ minWidth: 0, flex: 1, textAlign: 'left' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                                  <span style={{ fontSize: 12, fontWeight: 800, color: '#0f172a' }}>
                                    {tr.trainNo || (isZh ? '列車' : 'Train')}
                                  </span>
                                  {tr.serviceClass && (
                                    <span
                                      className="tw-rail-class-pill"
                                      style={{
                                        background: `${line.color}20`,
                                        color: '#0f172a',
                                        border: `1px solid ${line.color}55`,
                                      }}
                                    >
                                      {tr.serviceClass}
                                    </span>
                                  )}
                                  <span style={{ fontSize: 11, color: '#475569', fontWeight: 600 }}>
                                    {isZh ? `往${tr.destZh}` : `→ ${tr.destZh}`}
                                  </span>
                                </div>
                              </div>

                              <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                                <div
                                  style={{
                                    fontSize: 12.5,
                                    fontWeight: 900,
                                    color: isImminent ? '#15803d' : '#0f172a',
                                    fontVariantNumeric: 'tabular-nums',
                                  }}
                                >
                                  {tr.depTime || '--:--'}{' '}
                                  <span style={{ fontSize: 11, fontWeight: 800 }}>
                                    {isZh ? tr.labelZh : tr.labelEn}
                                  </span>
                                </div>
                                <div style={{ fontSize: 10, fontWeight: 700 }}>
                                  {tr.delayMin > 0 ? (
                                    <span style={{ color: '#dc2626' }}>
                                      {isZh ? `誤點 +${tr.delayMin}分` : `+${tr.delayMin}m late`}
                                    </span>
                                  ) : tr.hasLiveBoard ? (
                                    <span style={{ color: '#16a34a' }}>{isZh ? '準點' : 'On time'}</span>
                                  ) : (
                                    <span style={{ color: '#64748b' }}>
                                      {tr.platformNote || (isZh ? '預計發車' : 'Sched')}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <span style={{ color: '#94a3b8', fontWeight: 800 }}>›</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        {/* VIEW 2: UNIFIED CHRONOLOGICAL BOARD (ALL RAIL SYSTEMS INTERLEAVED BY DEPARTURE) */}
        {viewMode === 'chrono' && (
          <div className="rail-chrono-list">
            {visibleChrono.map((row, idx) => {
              const lcObj = RAIL_LINE_BY_CODE[row.lineCode];
              const bg = row.color || row.lineColor || lcObj?.color || '#334155';
              const fg = row.textColor || row.lineTextColor || getRailTextColor(bg);
              const shortLabel = row.lineShortZh || RAIL_LINE_SHORT[row.lineCode]?.zh || row.lineCode;
              const isImminent = row.min !== null && row.min <= 3;

              return (
                <button
                  key={`${row.lineCode}-${row.trainNo}-${row.depTime}-${idx}`}
                  type="button"
                  className="rail-board-row rail-chrono-row rail-row-clickable"
                  style={{ borderLeft: `4px solid ${bg}` }}
                  onClick={() =>
                    onSelectTrain?.({
                      ...row,
                      focusStationZh: row.stationZh || currentHub.shortZh || currentHub.zh,
                    })
                  }
                >
                  <span className="rail-line-badge" style={{ background: bg, color: fg }}>
                    {shortLabel}
                  </span>

                  <span
                    className="rail-plat-badge"
                    style={{ borderColor: bg }}
                    title={row.platformNote || row.platform}
                  >
                    {row.platform || row.trackShort || '1月台'}
                  </span>

                  <div style={{ minWidth: 0, flex: 1, textAlign: 'left' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                      <span
                        className="rail-dir-chip"
                        style={{
                          background: `${bg}1c`,
                          borderColor: bg,
                          color: '#0f172a',
                        }}
                      >
                        {row.dirLabel || ''}
                      </span>
                      <span style={{ fontSize: 12, fontWeight: 800, color: '#0f172a' }}>
                        {row.trainNo}
                      </span>
                      {row.serviceClass && (
                        <span
                          className="tw-rail-class-pill"
                          style={{
                            background: `${bg}1a`,
                            color: '#0f172a',
                            border: `1px solid ${bg}55`,
                          }}
                        >
                          {row.serviceClass}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 11, color: '#475569', marginTop: 1, fontWeight: 600 }}>
                      {isZh ? `往 ${row.destZh}` : `To ${row.destZh}`}
                      {row.walkMins > 0 && (
                        <span style={{ color: '#94a3b8', marginLeft: 5 }}>
                          ({isZh ? `步行${row.walkMins}分` : `${row.walkMins}m walk`})
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 900,
                        color: isImminent ? '#15803d' : '#0f172a',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {row.depTime || '--:--'}
                    </div>
                    <div
                      style={{
                        fontSize: 10.5,
                        fontWeight: 800,
                        color: row.delayMin > 0 ? '#dc2626' : isImminent ? '#16a34a' : '#0b5cab',
                      }}
                    >
                      {isZh ? row.labelZh : row.labelEn}
                      {row.delayMin > 0 ? (isZh ? ` 晚${row.delayMin}分` : ` +${row.delayMin}m`) : ''}
                    </div>
                  </div>
                  <span style={{ color: '#94a3b8', fontWeight: 800 }}>›</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
