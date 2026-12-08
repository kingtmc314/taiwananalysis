import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  CreditCard,
  Info,
  LocateFixed,
  MapPin,
  Radio,
  TrainFront,
  X,
} from 'lucide-react';
import { formatDurationZh, lookupTrainDetail } from '../utils/railTrainDetail';

export default function TrainDetailDrawer({
  lang = 'zh',
  trainRef,
  railTracks,
  railSchedule,
  traLiveBoard,
  onSelectStation,
  onFocusTrain,
  onBack,
  backLabel,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [sheetPeek, setSheetPeek] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 15000);
    return () => clearInterval(id);
  }, []);

  const detail = useMemo(
    () => lookupTrainDetail(trainRef, new Date(nowTick), railSchedule, traLiveBoard, railTracks),
    [trainRef, nowTick, railSchedule, traLiveBoard, railTracks]
  );

  if (!detail) return null;

  const statusTag = detail.hasLiveBoard
    ? detail.delayMin > 0
      ? isZh ? `實時晚 ${detail.delayMin} 分` : `+${detail.delayMin}m Delay`
      : isZh ? '實時準點' : 'Live On Time'
    : detail.hasOfficial
      ? isZh ? '官方時刻表' : 'Official Timetable'
      : isZh ? '班距推算' : 'Estimated';

  return (
    <aside
      className={`inspector train-detail-drawer ${sheetPeek ? 'sheet-peek' : ''}`}
      aria-label={isZh ? '列車班次與沿途停靠詳情' : 'Train Details & Calling Stops'}
    >
      <div className="sheet-handle" onClick={() => setSheetPeek((v) => !v)} />

      <div className="inspector-header compact-sticky" style={sheetPeek ? { padding: '8px 12px 10px' } : undefined}>
        <div className="inspector-breadcrumb">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
            {onBack && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={onBack}
                style={{ padding: '2px 7px', fontSize: 11, fontWeight: 700 }}
              >
                <ArrowLeft size={12} />
                <span>{backLabel || (isZh ? '返回' : 'Back')}</span>
              </button>
            )}
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                color: '#0b5cab',
                fontWeight: 800,
                fontSize: 11.5,
                whiteSpace: 'nowrap',
              }}
            >
              <TrainFront size={13} />
              <span>{isZh ? '車次完整詳情' : 'Train Detail'}</span>
            </span>
          </div>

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
              aria-label={isZh ? '關閉列車詳情' : 'Close'}
              style={{ padding: '2px 5px' }}
            >
              <X size={14} />
            </button>
          </div>
        </div>

        {!sheetPeek && (
          <>
            {/* Official Line-Colored Hero Banner */}
            <div
              style={{
                marginTop: 4,
                padding: '9px 11px',
                borderRadius: 10,
                background: detail.color,
                color: detail.textColor,
                boxShadow: '0 2px 8px rgba(15, 23, 42, 0.14)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span style={{ fontSize: 11, fontWeight: 800, opacity: 0.92 }}>
                  {isZh ? detail.lineZh : detail.lineCode}
                </span>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 800,
                    padding: '1px 7px',
                    borderRadius: 999,
                    background: detail.delayMin > 0
                      ? '#fee2e2'
                      : detail.textColor === '#0f172a'
                        ? 'rgba(15,23,42,0.14)'
                        : 'rgba(255,255,255,0.22)',
                    color: detail.delayMin > 0 ? '#b91c1c' : detail.textColor,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {statusTag}
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'baseline', gap: 7, flexWrap: 'wrap', marginTop: 3 }}>
                <span style={{ fontSize: 19, fontWeight: 900, letterSpacing: '-0.02em' }}>
                  {detail.trainNo}
                </span>
                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 800,
                    padding: '1px 7px',
                    borderRadius: 5,
                    background: detail.textColor === '#0f172a' ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.2)',
                  }}
                >
                  {detail.serviceClass}
                  {detail.tripLineTag ? ` · ${detail.tripLineTag}` : ''}
                </span>
              </div>

              <div style={{ fontSize: 12.5, fontWeight: 800, marginTop: 4, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span>{detail.directionZh}</span>
                <span className="num" style={{ fontSize: 11.5, opacity: 0.95 }}>
                  {detail.originDepTime} ➔ {detail.finalArrTime}
                </span>
              </div>
            </div>

            {/* 3-Pill Summary + Map Locate CTA */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 5, marginTop: 7, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                <span className="chip-pill" style={{ fontSize: 10.5, padding: '2px 7px' }}>
                  ⏱️ {formatDurationZh(detail.totalDurationMin, isZh)}
                </span>
                <span className="chip-pill" style={{ fontSize: 10.5, padding: '2px 7px' }}>
                  🚉 {isZh ? `停靠 ${detail.stops.length} 站` : `${detail.stops.length} stops`}
                </span>
                <span className="chip-pill" style={{ fontSize: 10.5, padding: '2px 7px' }}>
                  📍 {detail.callingPatternZh}
                </span>
              </div>

              {onFocusTrain && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onFocusTrain(detail)}
                  style={{
                    padding: '3px 8px',
                    fontSize: 11,
                    fontWeight: 800,
                    color: '#0b5cab',
                    borderColor: '#93c5fd',
                    background: '#eff6ff',
                  }}
                >
                  <LocateFixed size={12} />
                  <span>{isZh ? '地圖定位此班次' : 'Locate'}</span>
                </button>
              )}
            </div>
          </>
        )}
      </div>

      <div className="inspector-body" style={{ gap: 11 }}>
        {/* LIVE RUNNING PROGRESS BANNER */}
        {detail.isRunning && (
          <div
            className="stat-card"
            style={{
              background: 'linear-gradient(135deg, #f0f9ff 0%, #ecfdf5 100%)',
              borderColor: '#bae6fd',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5, fontWeight: 800, color: '#0369a1' }}>
                <Radio size={13} />
                <span>{isZh ? `目前區間：${detail.prevStationZh} ➔ ${detail.nextStationZh}` : `${detail.prevStationZh} ➔ ${detail.nextStationZh}`}</span>
              </span>
              <span className="num" style={{ fontSize: 11, fontWeight: 800, color: '#0f172a' }}>
                ~{detail.speedKmh} km/h
              </span>
            </div>

            {detail.nextStationZh && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 5, fontSize: 11.5 }}>
                <span style={{ color: '#334155', fontWeight: 700 }}>
                  {isZh ? `下一站 ${detail.nextStationZh}` : `Next: ${detail.nextStationZh}`}
                  {detail.nextPlatform && (
                    <span
                      className="rail-plat-badge"
                      style={{ borderColor: detail.color, marginLeft: 5 }}
                    >
                      {detail.nextPlatform}
                    </span>
                  )}
                </span>
                <span style={{ fontWeight: 900, color: '#15803d' }}>
                  {detail.etaMin !== null
                    ? detail.etaMin <= 1
                      ? isZh ? '即將進站' : 'Arriving'
                      : isZh ? `約 ${detail.etaMin} 分進站` : `~${detail.etaMin}m`
                    : ''}
                </span>
              </div>
            )}

            <div className="train-progress-bar" style={{ marginTop: 7 }}>
              <div
                className="train-progress-fill"
                style={{ width: `${detail.progressPct}%`, background: detail.color }}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#64748b', marginTop: 3 }}>
              <span>{detail.originZh} ({detail.originDepTime})</span>
              <span>{detail.progressPct}%</span>
              <span>{detail.destZh} ({detail.finalArrTime})</span>
            </div>
          </div>
        )}

        {/* TRAIN SPECS & FARE INFORMATION CARD */}
        <section className="stat-card" style={{ background: '#f8fafc' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 900, color: '#0f172a', marginBottom: 7 }}>
            <Info size={13} color="#0b5cab" />
            <span>{isZh ? '詳細列車資訊、編組與票價規定' : 'Rolling Stock, Fare & Seat Info'}</span>
          </div>
          <div className="station-meta-grid">
            <div className="station-meta-item">
              <div className="station-meta-k">{isZh ? '車型與編組' : 'Rolling Stock'}</div>
              <div className="station-meta-v">{detail.specs.rollingStock} · {detail.specs.cars}</div>
            </div>
            <div className="station-meta-item">
              <div className="station-meta-k">{isZh ? '座位／自由座規定' : 'Seating Policy'}</div>
              <div className="station-meta-v">{detail.specs.seatPolicy}</div>
            </div>
            <div className="station-meta-item">
              <div className="station-meta-k">{isZh ? '電子票證 / 月票' : 'IC Card & Pass'}</div>
              <div className="station-meta-v">{detail.specs.icCardPolicy}</div>
            </div>
            <div className="station-meta-item">
              <div className="station-meta-k" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <CreditCard size={11} color="#0b5cab" />
                <span>{isZh ? '全程參考票價' : 'Reference Fare'}</span>
              </div>
              <div className="station-meta-v" style={{ color: '#0b5cab', fontWeight: 800 }}>
                {detail.fare.summaryZh}
              </div>
            </div>
            <div className="station-meta-item">
              <div className="station-meta-k">{isZh ? '車廂設施與服務' : 'Amenities'}</div>
              <div className="station-meta-v">{detail.specs.amenities}</div>
            </div>
          </div>
        </section>

        {/* FULL STOP-BY-STOP CALLING TIMETABLE */}
        <section>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 7 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.5, fontWeight: 900, color: '#0f172a' }}>
              <Clock size={13} color="#0b5cab" />
              <span>{isZh ? `沿途停靠站與完整時刻表 (${detail.stops.length} 站)` : `Calling Stops (${detail.stops.length})`}</span>
            </span>
            <span style={{ fontSize: 10, color: '#64748b' }}>
              {isZh ? '點擊車站切換查看時刻' : 'Tap station'}
            </span>
          </div>

          <div className="train-stop-timeline" style={{ '--rail-color': detail.color }}>
            {detail.stops.map((st) => {
              const isCurrent = st.status === 'current';
              const isNext = st.status === 'next';
              const isPassed = st.status === 'passed';
              const rowCls = [
                'train-stop-row',
                isPassed ? 'is-passed' : '',
                isCurrent || isNext || st.isFocused ? 'is-active' : '',
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <button
                  key={`${st.index}-${st.sid}-${st.nameZh}`}
                  type="button"
                  className={rowCls}
                  onClick={() =>
                    onSelectStation?.({
                      code: st.stationCode,
                      ref: st.sid,
                      name_zh: st.nameZh,
                      lat: st.lat,
                      lng: st.lng,
                      system: detail.system,
                      lines: [detail.lineCode],
                    })
                  }
                >
                  <span
                    className="train-stop-dot"
                    style={{
                      borderColor: detail.color,
                      background: isCurrent || isNext ? detail.color : isPassed ? '#cbd5e1' : '#ffffff',
                    }}
                  />

                  <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 12.5, fontWeight: 800, color: isPassed ? '#64748b' : '#0f172a' }}>
                        {st.nameZh}
                      </span>
                      {st.isOrigin && (
                        <span className="tw-rail-class-pill" style={{ background: '#dcfce7', color: '#15803d' }}>
                          起點
                        </span>
                      )}
                      {st.isTerminus && (
                        <span className="tw-rail-class-pill" style={{ background: '#fee2e2', color: '#b91c1c' }}>
                          終點
                        </span>
                      )}
                      {isCurrent && (
                        <span className="tw-rail-class-pill" style={{ background: detail.color, color: detail.textColor }}>
                          目前進站
                        </span>
                      )}
                      {isNext && (
                        <span className="tw-rail-class-pill" style={{ background: '#eff6ff', color: '#1d4ed8', border: '1px solid #93c5fd' }}>
                          下一站
                        </span>
                      )}
                      {st.isFocused && !isCurrent && !isNext && (
                        <span className="tw-rail-class-pill" style={{ background: '#fef3c7', color: '#92400e' }}>
                          <MapPin size={9} style={{ marginRight: 2, verticalAlign: '-1px' }} />
                          本站
                        </span>
                      )}
                    </div>

                    <div style={{ fontSize: 10.5, color: '#64748b', marginTop: 2, display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                      <span className="rail-plat-badge" style={{ borderColor: detail.color }}>
                        {st.platform || st.trackShort}
                      </span>
                      {st.cumMin > 0 && (
                        <span className="num">+{formatDurationZh(st.cumMin, isZh)}</span>
                      )}
                      {st.dwellMin > 0 && !st.isOrigin && !st.isTerminus && (
                        <span>停 {st.dwellMin} 分</span>
                      )}
                    </div>
                  </div>

                  <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {!st.isOrigin && !st.isTerminus && st.arrTime !== st.depTime ? (
                      <>
                        <div className="num" style={{ fontSize: 12.5, fontWeight: 900, color: detail.delayMin > 0 ? '#dc2626' : '#0f172a' }}>
                          {st.depTime} 發
                        </div>
                        <div className="num" style={{ fontSize: 10, color: '#64748b' }}>
                          {st.arrTime} 到
                        </div>
                      </>
                    ) : (
                      <div className="num" style={{ fontSize: 12.5, fontWeight: 900, color: detail.delayMin > 0 ? '#dc2626' : '#0f172a' }}>
                        {st.isTerminus ? `${st.arrTime} 抵` : `${st.depTime} 發`}
                      </div>
                    )}
                    {detail.delayMin > 0 && (
                      <div style={{ fontSize: 9.5, fontWeight: 800, color: '#dc2626' }}>
                        含誤點+{detail.delayMin}分
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </aside>
  );
}
