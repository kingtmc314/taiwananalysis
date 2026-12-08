import { useMemo } from 'react';
import { Navigation, TrainFront, X } from 'lucide-react';
import { COUNTY_BY_ID } from '../data/twData';
import {
  RAIL_LINE_BY_CODE,
  RAIL_STATIONS,
  RAIL_WALK_INTERCHANGES,
  estimateLiveRailDepartures,
} from '../data/twRailData';
import { haversineKm } from '../utils/metrics';

export default function RailLiveDrawer({
  lang,
  stationCode,
  liveData,
  onSelectStation,
  onPlanJourneyTo,
  onClose,
}) {
  const isZh = lang === 'zh';
  const stn = RAIL_STATIONS[stationCode];

  const departures = useMemo(
    () => (stn ? estimateLiveRailDepartures(stn.code, new Date()) : []),
    [stn]
  );

  const nearbyYouBike = useMemo(() => {
    if (!stn || !liveData?.youbikeStations?.length) return [];
    return liveData.youbikeStations
      .map((y) => ({ ...y, distKm: haversineKm([stn.lat, stn.lng], [y.lat, y.lng]) }))
      .filter((y) => y.distKm <= 1.2)
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 4);
  }, [stn, liveData]);

  const interchanges = useMemo(() => {
    if (!stn) return [];
    return RAIL_WALK_INTERCHANGES.filter(
      (x) => x.from === stn.code || x.to === stn.code || x.virtualTo === stn.code
    );
  }, [stn]);

  if (!stn) return null;
  const county = COUNTY_BY_ID[stn.countyId];

  return (
    <aside className="inspector" aria-label="Rail Station Live Schedule">
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#0b5cab', fontWeight: 800 }}>
            <TrainFront size={13} />
            {county ? (isZh ? county.name_zh : county.name_en) : '台灣軌道'} · {stn.code}
          </span>
          <button type="button" className="btn btn-sm" onClick={onClose} style={{ padding: '2px 5px' }}>
            <X size={14} />
          </button>
        </div>

        <h2 className="inspector-title">{isZh ? stn.name_zh : stn.name_en}</h2>
        <div className="inspector-subtitle">{isZh ? stn.name_en : stn.name_zh}</div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 7 }}>
          {stn.lines.map((lc) => {
            const line = RAIL_LINE_BY_CODE[lc];
            return (
              <span
                key={lc}
                className="rail-interchange-pill"
                style={{ background: line?.color || '#334155' }}
              >
                {isZh ? line?.name_zh?.split(' ')[0] : lc}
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
                  onClick={() => target && onSelectStation?.(target.code)}
                  style={{ fontSize: 12, fontWeight: 700, cursor: 'pointer', color: '#0b5cab', marginTop: 2 }}
                >
                  • {isZh ? x.zh : x.en} ({x.walkMins} 分) →
                </div>
              );
            })}
          </div>
        )}

        <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}>
          {isZh ? '預估近期班次與到離站時刻' : 'Estimated Next Departures'}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {departures.map((grp) => (
            <div key={grp.lineCode} className="stat-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: grp.color }} />
                <span style={{ fontWeight: 800, fontSize: 12.5 }}>{isZh ? grp.lineZh : grp.lineEn}</span>
              </div>
              {grp.directions.map((dir) => (
                <div key={dir.dest} style={{ marginTop: 5, paddingTop: 5, borderTop: '1px dashed var(--border-light)' }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 3 }}>
                    {isZh ? '往' : 'To'} {RAIL_STATIONS[dir.dest]?.name_zh || dir.dest}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    {dir.trains.map((tr, idx) => (
                      <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                        <span style={{ color: 'var(--text-secondary)' }}>{tr.trainNo || tr.tag}</span>
                        <span className="num" style={{ fontWeight: 800, color: tr.min <= 3 ? '#16a34a' : '#0f172a' }}>
                          {isZh ? tr.labelZh : tr.labelEn}
                        </span>
                      </div>
                    ))}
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
      </div>
    </aside>
  );
}
