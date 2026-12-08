import { useEffect, useMemo, useState } from 'react';
import { Navigation, TrainFront, X } from 'lucide-react';
import { COUNTY_BY_ID } from '../data/twData';
import { TW_HOSPITALS, TW_NIGHT_MARKETS } from '../data/twPoisData';
import {
  RAIL_LINE_BY_CODE,
  RAIL_STATIONS,
  RAIL_WALK_INTERCHANGES,
  estimateLiveRailDepartures,
  findStationByCode,
} from '../data/twRailData';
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
  onFocusPoi,
  onPlanJourneyTo,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [nowTick, setNowTick] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 15000);
    return () => clearInterval(id);
  }, []);

  const stn = useMemo(
    () => findStationByCode(station || stationCode, railTracks),
    [station, stationCode, railTracks]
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
      ...(poiPacks?.fitness?.supply_stations || []).map((x) => ({ ...x, _layer: 'supply_stations', _tag: '24h超商' })),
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
      (x) => x.from === stn.code || x.to === stn.code || x.virtualTo === stn.code
    );
  }, [stn]);

  if (!stn) return null;
  const county = COUNTY_BY_ID[stn.countyId];
  const hasOfficial = departures.some((g) => g.source === 'tdx_official' || g.source === 'tdx_live');
  const hasLiveBoard = departures.some((g) => g.source === 'tdx_live');
  const sysBadgeLabel =
    stn.system === 'thsr'
      ? isZh ? '台灣高鐵' : 'THSR'
      : stn.system === 'tra'
        ? isZh ? '台鐵' : 'TRA'
        : isZh ? '捷運／輕軌' : 'Metro / LRT';
  const cleanCode =
    stn.ref || (!/_N\d+$/.test(String(stn.code || '')) ? stn.code : '') || sysBadgeLabel;

  return (
    <aside className="inspector" aria-label="Rail Station Live Schedule">
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#0b5cab', fontWeight: 800 }}>
            <TrainFront size={13} />
            {county ? (isZh ? county.name_zh : county.name_en) : '台灣軌道'} · {cleanCode}
          </span>
          <button type="button" className="btn btn-sm" onClick={onClose} style={{ padding: '2px 5px' }}>
            <X size={14} />
          </button>
        </div>

        <h2 className="inspector-title">{isZh ? stn.name_zh : stn.name_en}</h2>
        <div className="inspector-subtitle">{isZh ? stn.name_en : stn.name_zh}</div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 7 }}>
          {(stn.lines || []).map((lc) => {
            const line = RAIL_LINE_BY_CODE[lc];
            return (
              <span
                key={lc}
                className="rail-interchange-pill"
                style={{ background: line?.color || '#334155' }}
              >
                {isZh ? line?.name_zh?.split(' ')[0] || lc : lc}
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
      </div>

      <div className="inspector-body">
        {interchanges.length > 0 && (
          <div className="stat-card" style={{ marginBottom: 10, background: '#f0fdf4', borderColor: '#bbf7d0' }}>
            <div style={{ fontSize: 11.5, fontWeight: 800, color: '#15803d', marginBottom: 4 }}>
              🚶 {isZh ? '站內 / 地下連通道轉乘' : 'Direct Walk Interchange'}
            </div>
            {interchanges.map((x, i) => {
              const targetCode = x.from === stn.code ? x.virtualTo || x.to : x.from;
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

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
          <span style={{ fontSize: 12, fontWeight: 800 }}>
            {isZh ? '近期車次、方向與到離站時刻' : 'Upcoming Trains & Directions'}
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
              : hasOfficial
                ? `TDX 官方時刻 (${railSchedule?.date || '今日'})`
                : '即時班距推估'}
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {departures.map((grp) => (
            <div key={grp.lineCode} className="stat-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: grp.color }} />
                  <span style={{ fontWeight: 800, fontSize: 12.5 }}>{isZh ? grp.lineZh : grp.lineEn}</span>
                </div>
              </div>
              {grp.directions.map((dir, di) => (
                <div
                  key={`${dir.dirLabel || ''}-${dir.dest}-${di}`}
                  style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed var(--border-light)' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <span className="tw-rail-dir-pill">{dir.dirLabel || '方向'}</span>
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-secondary)' }}>
                      {isZh ? '往' : 'To'} {RAIL_STATIONS[dir.dest]?.name_zh || dir.dest}
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {dir.trains.map((tr, idx) => {
                      const cStyle = classBadgeColor(tr.serviceClass);
                      return (
                        <div
                          key={idx}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 6,
                            fontSize: 11.5,
                            padding: '3px 0',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0, flexWrap: 'wrap' }}>
                            <span className="num" style={{ fontWeight: 800, color: '#0f172a' }}>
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

                          <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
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
                              <span
                                style={{
                                  fontSize: 9.5,
                                  fontWeight: 700,
                                  color: '#15803d',
                                }}
                              >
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
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>

        {nearbyYouBike.length > 0 && (
          <div style={{ marginTop: 12 }}>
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
          <div style={{ marginTop: 12 }}>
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
    </aside>
  );
}
