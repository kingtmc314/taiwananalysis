import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Navigation,
  Plus,
  TrainFront,
  X,
} from 'lucide-react';
import { RAIL_STATIONS } from '../data/twRailData';
import { formatDurationZh } from '../utils/railTrainDetail';
import {
  getSearchableNorikaePlaces,
  planTaiwanJourneys,
} from '../utils/twJourneyPlanner';

const PRESETS = [
  {
    label: '台北→左營',
    o: { zh: '台北車站', lat: 25.0478, lng: 121.517, code: 'THSR_TPE' },
    d: { zh: '左營高鐵', lat: 22.6874, lng: 120.3075, code: 'THSR_ZUY' },
  },
  {
    label: '台北101→桃機',
    o: { zh: '台北 101', lat: 25.0339, lng: 121.5645 },
    d: { zh: '桃園國際機場', lat: 25.0797, lng: 121.2342 },
  },
  {
    label: '板橋→花蓮',
    o: { zh: '板橋車站', lat: 25.0143, lng: 121.4638, code: 'TRA_BNQ' },
    d: { zh: '花蓮車站', lat: 23.9929, lng: 121.6012, code: 'TRA_HLN' },
  },
  {
    label: '台中→台南',
    o: { zh: '台中高鐵', lat: 24.1121, lng: 120.6157, code: 'THSR_TXG' },
    d: { zh: '台南高鐵', lat: 22.9225, lng: 120.2872, code: 'THSR_TNN' },
  },
  {
    label: '西門→淡水',
    o: { zh: '西門', lat: 25.0421, lng: 121.5083, code: 'MRT_BL11' },
    d: { zh: '淡水', lat: 25.1678, lng: 121.4455, code: 'MRT_R28' },
  },
];

function nowTimeInputVal() {
  const dt = new Date();
  const hh = String((dt.getUTCHours() + 8) % 24).padStart(2, '0');
  const mm = String(dt.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function parseTimeValToMin(str) {
  const m = String(str || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

function PlaceAutocompleteInput({
  prefixDot,
  placeholder,
  valueObj,
  allPlaces,
  userLocation,
  onSelect,
  onClear,
  isZh,
}) {
  const [text, setText] = useState(valueObj?.zh || '');
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    setText(valueObj?.zh || '');
  }, [valueObj?.zh]);

  const matches = useMemo(() => {
    const q = text.trim().toLowerCase();
    const base = userLocation
      ? [{ id: 'gps-me', zh: isZh ? '我的目前位置 (GPS)' : 'My GPS Location', lat: userLocation.lat, lng: userLocation.lng, tag: 'GPS' }, ...allPlaces]
      : allPlaces;
    if (!q || (valueObj?.zh && q === valueObj.zh.toLowerCase())) {
      return base.slice(0, 8);
    }
    return base
      .filter((p) => {
        const hay = `${p.zh} ${p.en || ''} ${p.code || ''} ${p.tag || ''}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 10);
  }, [text, allPlaces, userLocation, valueObj?.zh, isZh]);

  return (
    <div style={{ position: 'relative' }}>
      <div style={{ display: 'flex', alignItems: 'center', position: 'relative' }}>
        <span style={{ position: 'absolute', left: 9, fontSize: 11, pointerEvents: 'none' }}>
          {prefixDot}
        </span>
        <input
          type="text"
          className="search-input"
          value={text}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 160)}
          onChange={(e) => {
            setText(e.target.value);
            setFocused(true);
          }}
          placeholder={placeholder}
          style={{
            paddingLeft: 26,
            paddingRight: onClear && text ? 24 : 8,
            height: 32,
            fontSize: 12,
            fontWeight: 700,
          }}
        />
        {onClear && text && (
          <button
            type="button"
            onClick={() => {
              setText('');
              onClear();
            }}
            style={{
              position: 'absolute',
              right: 6,
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
              color: '#64748b',
              padding: 2,
            }}
          >
            <X size={12} />
          </button>
        )}
      </div>

      {focused && matches.length > 0 && (
        <div
          className="search-results"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 34,
            zIndex: 40,
            maxHeight: 190,
            boxShadow: '0 8px 20px rgba(15,23,42,0.16)',
          }}
        >
          {matches.map((p) => (
            <button
              key={p.id}
              type="button"
              className="search-result-row"
              onMouseDown={(e) => {
                e.preventDefault();
                setText(p.zh);
                setFocused(false);
                onSelect(p);
              }}
            >
              <span style={{ fontWeight: 700, fontSize: 11.5 }}>{p.zh}</span>
              <span className="search-tag">{p.tag}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function JourneyPlannerDrawer({
  lang = 'zh',
  railTracks,
  railSchedule,
  traLiveBoard,
  userLocation,
  initialDest,
  onShowRouteOverlay,
  onSelectTrain,
  onSelectStation,
  onClose,
}) {
  const isZh = lang === 'zh';
  const allPlaces = useMemo(() => getSearchableNorikaePlaces(), []);
  const [sheetPeek, setSheetPeek] = useState(false);

  const [origin, setOrigin] = useState(() =>
    userLocation
      ? { zh: '我的目前位置', lat: userLocation.lat, lng: userLocation.lng }
      : { zh: '台北車站', lat: 25.0478, lng: 121.517, code: 'THSR_TPE' }
  );
  const [via, setVia] = useState(null);
  const [showVia, setShowVia] = useState(false);
  const [dest, setDest] = useState(
    () => initialDest || { zh: '左營高鐵', lat: 22.6874, lng: 120.3075, code: 'THSR_ZUY' }
  );

  const [timeMode, setTimeMode] = useState('now'); // 'now' | 'depart' | 'arrive' | 'first' | 'last'
  const [timeInput, setTimeInput] = useState(() => nowTimeInputVal());
  const [timeOffsetMin, setTimeOffsetMin] = useState(0);
  const [sortBy, setSortBy] = useState('fast'); // 'fast' | 'fewest' | 'cheap'
  const [useThsr, setUseThsr] = useState(true);
  const [useExpress, setUseExpress] = useState(true);
  const [useDriving, setUseDriving] = useState(true);
  const [fareType, setFareType] = useState('ic'); // 'ic' | 'cash'

  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [expandedStopsMap, setExpandedStopsMap] = useState({});

  useEffect(() => {
    if (initialDest) setDest(initialDest);
  }, [initialDest]);

  useEffect(() => {
    let active = true;
    if (!origin || !dest) return undefined;
    setLoading(true);
    const tMin = parseTimeValToMin(timeInput);
    planTaiwanJourneys(origin, dest, railTracks, {
      via,
      timeMode,
      targetMin: tMin,
      timeOffsetMin,
      sortBy,
      useThsr,
      useExpress,
      useDriving,
      railSchedule,
      traLiveBoard,
    }).then((res) => {
      if (!active) return;
      setPlans(res);
      setLoading(false);
      if (res[0]) {
        setSelectedPlanId((prev) => {
          const nextId = prev && res.some((p) => p.id === prev) ? prev : res[0].id;
          const pick = res.find((p) => p.id === nextId) || res[0];
          onShowRouteOverlay?.(pick);
          return nextId;
        });
      }
    });
    return () => {
      active = false;
    };
  }, [
    origin,
    dest,
    via,
    railTracks,
    timeMode,
    timeInput,
    timeOffsetMin,
    sortBy,
    useThsr,
    useExpress,
    useDriving,
    railSchedule,
    traLiveBoard,
    onShowRouteOverlay,
  ]);

  const activePlan = useMemo(
    () => plans.find((p) => p.id === selectedPlanId) || plans[0] || null,
    [plans, selectedPlanId]
  );

  const toggleLegStops = (idx) => {
    setExpandedStopsMap((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const renderNorikaeTag = (tag) => {
    const cls =
      tag.key === 'fast'
        ? 'norikae-badge-fast'
        : tag.key === 'easy'
          ? 'norikae-badge-easy'
          : tag.key === 'cheap'
            ? 'norikae-badge-cheap'
            : '';
    return (
      <span key={tag.key} className={`norikae-tag ${cls}`}>
        {tag.zh}
      </span>
    );
  };

  return (
    <aside
      className={`inspector ${sheetPeek ? 'sheet-peek' : ''}`}
      aria-label="Taiwan Norikae Annai Multimodal Journey Planner"
    >
      <div className="sheet-handle" onClick={() => setSheetPeek((v) => !v)} />

      <div className="inspector-header" style={sheetPeek ? { padding: '8px 12px 10px' } : undefined}>
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#ea580c', fontWeight: 900, fontSize: 12 }}>
            <Navigation size={13} />
            <span>{isZh ? '台灣乘換案內 · 班次／轉乘／票價' : 'Taiwan Norikae Annai Planner'}</span>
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
              onClick={() => {
                onShowRouteOverlay?.(null);
                onClose?.();
              }}
              style={{ padding: '2px 5px' }}
            >
              <X size={14} />
            </button>
          </div>
        </div>

        {!sheetPeek && (
          <>
            {/* Searchable Origin / Via / Destination */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 6 }}>
              <PlaceAutocompleteInput
                prefixDot="🟢"
                placeholder={isZh ? '輸入出發站或地標（台北車站、西門…）' : 'Origin station or landmark'}
                valueObj={origin}
                allPlaces={allPlaces}
                userLocation={userLocation}
                onSelect={(p) => setOrigin(p)}
                isZh={isZh}
              />

              {showVia && (
                <PlaceAutocompleteInput
                  prefixDot="🟡"
                  placeholder={isZh ? '輸入經由轉乘站（板橋、台中…）' : 'Via station'}
                  valueObj={via}
                  allPlaces={allPlaces}
                  userLocation={null}
                  onSelect={(p) => setVia(p)}
                  onClear={() => {
                    setVia(null);
                    setShowVia(false);
                  }}
                  isZh={isZh}
                />
              )}

              <PlaceAutocompleteInput
                prefixDot="🔴"
                placeholder={isZh ? '輸入目的車站或地標（左營高鐵、花蓮…）' : 'Destination station or landmark'}
                valueObj={dest}
                allPlaces={allPlaces}
                userLocation={userLocation}
                onSelect={(p) => setDest(p)}
                isZh={isZh}
              />

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <button
                  type="button"
                  className="pill-btn"
                  onClick={() => setShowVia((v) => !v)}
                  style={{ fontSize: 10.5, padding: '2px 7px' }}
                >
                  <Plus size={10} />
                  <span>{showVia ? '隱藏經由' : '加入經由站'}</span>
                </button>
                <button
                  type="button"
                  className="pill-btn"
                  onClick={() => {
                    setOrigin(dest);
                    setDest(origin);
                  }}
                  style={{ fontSize: 10.5, padding: '2px 8px' }}
                >
                  <ArrowUpDown size={11} />
                  <span>{isZh ? '起訖互換' : 'Swap'}</span>
                </button>
              </div>
            </div>

            {/* Time Mode Segmented Strip + Custom Clock */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 6 }}>
              <div className="segmented-control" style={{ flex: 1, gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' }}>
                {[
                  { id: 'now', zh: '現在' },
                  { id: 'depart', zh: '出發' },
                  { id: 'arrive', zh: '抵達' },
                  { id: 'first', zh: '首班' },
                  { id: 'last', zh: '末班' },
                ].map((tm) => (
                  <button
                    key={tm.id}
                    type="button"
                    className={timeMode === tm.id ? 'active' : ''}
                    onClick={() => {
                      setTimeMode(tm.id);
                      setTimeOffsetMin(0);
                    }}
                    style={{ fontSize: 10.5, padding: '4px 2px' }}
                  >
                    {tm.zh}
                  </button>
                ))}
              </div>
              {(timeMode === 'depart' || timeMode === 'arrive') && (
                <input
                  type="time"
                  value={timeInput}
                  onChange={(e) => {
                    setTimeInput(e.target.value);
                    setTimeOffsetMin(0);
                  }}
                  style={{
                    height: 27,
                    padding: '0 4px',
                    borderRadius: 6,
                    border: '1px solid #cbd5e1',
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                />
              )}
            </div>

            {/* Sort Priority (早/樂/安) + Mode Check Chips */}
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 6, alignItems: 'center' }}>
              {[
                { id: 'fast', zh: '🚀 早·最快' },
                { id: 'fewest', zh: '🧘 樂·少轉乘' },
                { id: 'cheap', zh: '💰 安·最省' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`chip-pill ${sortBy === s.id ? 'active' : ''}`}
                  onClick={() => setSortBy(s.id)}
                  style={{ fontSize: 10, padding: '2px 7px' }}
                >
                  {s.zh}
                </button>
              ))}
              <button
                type="button"
                className={`pill-btn ${useThsr ? 'active' : ''}`}
                onClick={() => setUseThsr((v) => !v)}
                style={{ fontSize: 10, padding: '2px 6px' }}
              >
                高鐵
              </button>
              <button
                type="button"
                className={`pill-btn ${useExpress ? 'active' : ''}`}
                onClick={() => setUseExpress((v) => !v)}
                style={{ fontSize: 10, padding: '2px 6px' }}
              >
                對號車
              </button>
              <button
                type="button"
                className={`pill-btn ${useDriving ? 'active' : ''}`}
                onClick={() => setUseDriving((v) => !v)}
                style={{ fontSize: 10, padding: '2px 6px' }}
              >
                自駕
              </button>
              <button
                type="button"
                className="pill-btn"
                onClick={() => setFareType((v) => (v === 'ic' ? 'cash' : 'ic'))}
                style={{ fontSize: 10, padding: '2px 6px', background: '#eff6ff', borderColor: '#93c5fd', color: '#1d4ed8' }}
              >
                {fareType === 'ic' ? '💳 IC票價' : '🎫 現金價'}
              </button>
            </div>

            {/* 1-Tap Popular Presets */}
            <div style={{ display: 'flex', gap: 4, overflowX: 'auto', scrollbarWidth: 'none', marginTop: 6 }}>
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className="pill-btn"
                  onClick={() => {
                    setOrigin(p.o);
                    setDest(p.d);
                    setTimeOffsetMin(0);
                  }}
                  style={{ fontSize: 10, padding: '2px 7px', whiteSpace: 'nowrap', flexShrink: 0 }}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="inspector-body" style={{ gap: 9 }}>
        {loading && (
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
            {isZh ? '正在演算高鐵/台鐵/捷運真實班次時刻與轉乘月台…' : 'Calculating Norikae schedules…'}
          </div>
        )}

        {/* Route Comparison Selector Tabs */}
        {plans.length > 0 && (
          <div className="norikae-route-tabs">
            {plans.map((pl, idx) => {
              const isAct = activePlan?.id === pl.id;
              const dispFare = fareType === 'ic' ? (pl.icFareNt ?? pl.fareNt) : pl.fareNt;
              return (
                <button
                  key={pl.id}
                  type="button"
                  className={`norikae-tab ${isAct ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedPlanId(pl.id);
                    onShowRouteOverlay?.(pl);
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 3, justifyContent: 'center' }}>
                    <span style={{ fontWeight: 900, fontSize: 11 }}>
                      {pl.isRail ? `路徑${idx + 1}` : '自駕'}
                    </span>
                    {(pl.norikaeTags || []).slice(0, 2).map(renderNorikaeTag)}
                  </div>
                  <div className="num" style={{ fontSize: 10.5, fontWeight: 800, marginTop: 2 }}>
                    {formatDurationZh(pl.totalMin, isZh)} · NT${dispFare}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Step Earlier / Later Train Controls */}
        {activePlan?.isRail && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 5 }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setTimeOffsetMin((v) => v - 15)}
              style={{ fontSize: 11, padding: '3px 8px' }}
            >
              <ChevronLeft size={12} />
              <span>前1班 (-15分)</span>
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setTimeMode('now');
                setTimeOffsetMin(0);
              }}
              style={{ fontSize: 10.5, padding: '3px 7px', color: '#64748b' }}
            >
              <Clock size={11} />
              <span>重設現在</span>
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setTimeOffsetMin((v) => v + 15)}
              style={{ fontSize: 11, padding: '3px 8px' }}
            >
              <span>後1班 (+15分)</span>
              <ChevronRight size={12} />
            </button>
          </div>
        )}

        {/* Active Selected Route Hero Card & Authentic Norikae Vertical Timeline */}
        {activePlan && (
          <div className="stat-card" style={{ padding: '10px 11px', background: '#ffffff' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 14, fontWeight: 900, color: '#0f172a' }}>
                  {activePlan.depTime} 發 ➔ {activePlan.arrTime} 抵
                </span>
                {(activePlan.norikaeTags || []).map(renderNorikaeTag)}
              </div>
              <span className="num" style={{ fontSize: 13.5, fontWeight: 900, color: '#ea580c' }}>
                NT$ {(fareType === 'ic' ? (activePlan.icFareNt ?? activePlan.fareNt) : activePlan.fareNt).toLocaleString()}
                <span style={{ fontSize: 10, color: '#64748b', marginLeft: 3 }}>
                  ({fareType === 'ic' ? 'IC' : '現金'})
                </span>
              </span>
            </div>

            <div style={{ display: 'flex', gap: 10, fontSize: 11.5, color: '#475569', fontWeight: 700, marginTop: 3, marginBottom: 8 }}>
              <span>⏱️ {formatDurationZh(activePlan.totalMin, isZh)}</span>
              <span>🔄 {activePlan.isRail ? `轉乘 ${activePlan.transferCount} 次` : '國道/省道直達'}</span>
              <span>📏 {activePlan.distKm} km</span>
            </div>

            {/* Vertical Colored Station & Leg Timeline */}
            <div className="norikae-timeline">
              {activePlan.legs.map((leg, idx) => {
                const isRailLeg = leg.mode !== 'walk' && leg.mode !== 'walk_xfer' && leg.mode !== 'drive';
                const expanded = Boolean(expandedStopsMap[idx]);
                const legFare = fareType === 'ic' ? (leg.icFareNt ?? leg.fareNt) : leg.fareNt;
                const interList = leg.intermediateStops || [];

                if (!isRailLeg) {
                  return (
                    <div
                      key={idx}
                      style={{
                        padding: '6px 8px',
                        borderRadius: 7,
                        background: leg.mode === 'drive' ? '#eff6ff' : '#f8fafc',
                        border: '1px dashed #cbd5e1',
                        fontSize: 11.5,
                        color: '#334155',
                        margin: '4px 0',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                        <span>
                          {leg.mode === 'drive' ? '🚗' : '🚶'} {isZh ? leg.labelZh : leg.labelEn}
                        </span>
                        <span className="num" style={{ color: '#0b5cab' }}>
                          {leg.durationMin} 分
                        </span>
                      </div>
                      {leg.waitMin > 0 && (
                        <div style={{ fontSize: 10.5, color: '#64748b', marginTop: 1 }}>
                          等候下一班列車約 {leg.waitMin} 分
                        </div>
                      )}
                    </div>
                  );
                }

                return (
                  <div key={idx} style={{ margin: '5px 0' }}>
                    {/* Boarding Station Node */}
                    <div className="norikae-station-node">
                      <span className="num" style={{ fontWeight: 900, fontSize: 12, color: '#0f172a', minWidth: 42 }}>
                        {leg.depTime}
                      </span>
                      <span
                        className="norikae-node-dot"
                        style={{ borderColor: leg.color, background: '#ffffff' }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const sObj = RAIL_STATIONS[leg.fromCode];
                          if (sObj) onSelectStation?.(sObj);
                        }}
                        style={{
                          border: 'none',
                          background: 'transparent',
                          fontWeight: 900,
                          fontSize: 12.5,
                          color: '#0f172a',
                          cursor: 'pointer',
                          padding: 0,
                          textAlign: 'left',
                          flex: 1,
                        }}
                      >
                        {leg.fromZh}
                      </button>
                      {leg.depPlatform && (
                        <span className="rail-plat-badge" style={{ borderColor: leg.color }}>
                          {leg.depPlatform}發
                        </span>
                      )}
                    </div>

                    {/* Thick Colored Track Segment */}
                    <div className="norikae-leg-bar" style={{ borderLeftColor: leg.color }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 5, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() =>
                            onSelectTrain?.({
                              ...leg,
                              focusStationZh: leg.fromZh,
                            })
                          }
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            padding: '3px 7px',
                            borderRadius: 6,
                            border: 'none',
                            background: leg.color,
                            color: leg.textColor,
                            fontSize: 11,
                            fontWeight: 900,
                            cursor: 'pointer',
                          }}
                        >
                          <TrainFront size={11} />
                          <span>
                            {leg.lineShortZh} {leg.trainNo} · {leg.serviceClass}
                          </span>
                          <span>›</span>
                        </button>

                        <span className="num" style={{ fontSize: 11, fontWeight: 800, color: '#0f172a' }}>
                          {formatDurationZh(leg.durationMin, isZh)} · NT${legFare}
                        </span>
                      </div>

                      <div style={{ fontSize: 11, color: '#334155', marginTop: 4, fontWeight: 700 }}>
                        {leg.dirLabel} 往 {leg.destZh}
                        {leg.tripLineTag ? ` (${leg.tripLineTag})` : ''}
                        {leg.delayMin > 0 && (
                          <span style={{ color: '#dc2626', marginLeft: 5 }}>晚{leg.delayMin}分</span>
                        )}
                        {leg.waitMin > 0 && (
                          <span style={{ color: '#64748b', marginLeft: 6, fontWeight: 600 }}>
                            候車 {leg.waitMin}分
                          </span>
                        )}
                      </div>

                      {leg.carHintZh && (
                        <div style={{ fontSize: 10.5, color: '#0369a1', marginTop: 2 }}>
                          🚪 {leg.carHintZh}
                        </div>
                      )}

                      {interList.length > 0 && (
                        <div style={{ marginTop: 4 }}>
                          <button
                            type="button"
                            onClick={() => toggleLegStops(idx)}
                            style={{
                              border: 'none',
                              background: '#f1f5f9',
                              color: '#334155',
                              borderRadius: 5,
                              padding: '2px 7px',
                              fontSize: 10.5,
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 3,
                            }}
                          >
                            <span>{expanded ? `收合途經 ${interList.length} 站` : `途經 ${interList.length} 站 (展開時刻)`}</span>
                            <ChevronDown size={11} style={{ transform: expanded ? 'rotate(180deg)' : 'none' }} />
                          </button>
                          {expanded && (
                            <div style={{ marginTop: 4, paddingLeft: 6, borderLeft: '1.5px dashed #cbd5e1', display: 'flex', flexDirection: 'column', gap: 2 }}>
                              {interList.map((st, si) => (
                                <div key={si} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: '#475569' }}>
                                  <span>• {st.nameZh}</span>
                                  <span className="num">{st.arrTime}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Alighting Station Node */}
                    <div className="norikae-station-node">
                      <span className="num" style={{ fontWeight: 900, fontSize: 12, color: '#0f172a', minWidth: 42 }}>
                        {leg.arrTime}
                      </span>
                      <span
                        className="norikae-node-dot"
                        style={{ borderColor: leg.color, background: leg.color }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const sObj = RAIL_STATIONS[leg.toCode];
                          if (sObj) onSelectStation?.(sObj);
                        }}
                        style={{
                          border: 'none',
                          background: 'transparent',
                          fontWeight: 900,
                          fontSize: 12.5,
                          color: '#0f172a',
                          cursor: 'pointer',
                          padding: 0,
                          textAlign: 'left',
                          flex: 1,
                        }}
                      >
                        {leg.toZh}
                      </button>
                      {leg.arrPlatform && (
                        <span className="rail-plat-badge" style={{ borderColor: leg.color }}>
                          {leg.arrPlatform}抵
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
