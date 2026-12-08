import { useMemo } from 'react';
import { Bike, Crosshair, Hospital, TrainFront, X } from 'lucide-react';
import { TW_HOSPITALS, TW_NIGHT_MARKETS } from '../data/twPoisData';
import { RAIL_STATION_LIST } from '../data/twRailData';
import { haversineKm } from '../utils/metrics';

export default function NearbyLocationDrawer({
  lang,
  userLocation,
  liveData,
  onSelectRailStation,
  onFocusPoi,
  onClose,
}) {
  const isZh = lang === 'zh';

  const nearbyRail = useMemo(() => {
    if (!userLocation) return [];
    return RAIL_STATION_LIST.map((s) => ({
      ...s,
      distKm: haversineKm([userLocation.lat, userLocation.lng], [s.lat, s.lng]),
    }))
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 5);
  }, [userLocation]);

  const nearbyYouBike = useMemo(() => {
    if (!userLocation || !liveData?.youbikeStations?.length) return [];
    return liveData.youbikeStations
      .map((y) => ({ ...y, distKm: haversineKm([userLocation.lat, userLocation.lng], [y.lat, y.lng]) }))
      .filter((y) => y.distKm <= 3.0)
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 5);
  }, [userLocation, liveData]);

  const nearbyHospitals = useMemo(() => {
    if (!userLocation) return [];
    return TW_HOSPITALS.map((h) => ({
      ...h,
      distKm: haversineKm([userLocation.lat, userLocation.lng], [h.lat, h.lng]),
    }))
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 3);
  }, [userLocation]);

  const nearbyMarkets = useMemo(() => {
    if (!userLocation) return [];
    return TW_NIGHT_MARKETS.map((n) => ({
      ...n,
      distKm: haversineKm([userLocation.lat, userLocation.lng], [n.lat, n.lng]),
    }))
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 3);
  }, [userLocation]);

  if (!userLocation) return null;

  return (
    <aside className="inspector" aria-label="My Location & Nearby Facilities">
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#2563eb', fontWeight: 800 }}>
            <Crosshair size={13} />
            {isZh ? '我的定位與周邊設施雷達' : 'My Location & Nearby'}
          </span>
          <button type="button" className="btn btn-sm" onClick={onClose} style={{ padding: '2px 5px' }}>
            <X size={14} />
          </button>
        </div>

        <h2 className="inspector-title" style={{ fontSize: 16 }}>
          {userLocation.simulated ? (isZh ? '模擬座標：台北車站核心區' : 'Taipei Main Demo Location') : (isZh ? '目前 GPS 所在位置' : 'Current GPS Location')}
        </h2>
        <div className="inspector-subtitle num">
          {userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)}
        </div>
      </div>

      <div className="inspector-body">
        <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}>
          <TrainFront size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
          {isZh ? '最近高鐵 / 台鐵 / 捷運站' : 'Nearest Rail Stations'}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginBottom: 12 }}>
          {nearbyRail.map((s) => (
            <div
              key={s.code}
              className="child-row"
              onClick={() => onSelectRailStation?.(s.code)}
              style={{ cursor: 'pointer', justifyContent: 'space-between' }}
            >
              <span style={{ fontWeight: 700, fontSize: 12.5 }}>{isZh ? s.name_zh : s.name_en}</span>
              <span className="num" style={{ fontWeight: 800, color: '#0b5cab', fontSize: 11.5 }}>{s.distKm.toFixed(2)} km</span>
            </div>
          ))}
        </div>

        {nearbyYouBike.length > 0 && (
          <>
            <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}>
              <Bike size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              {isZh ? '3km 內實時 YouBike 2.0' : 'Live YouBike 2.0 (<3km)'}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginBottom: 12 }}>
              {nearbyYouBike.map((y) => (
                <div
                  key={y.id}
                  className="child-row"
                  onClick={() => onFocusPoi?.(y.lat, y.lng, 'youbike', y)}
                  style={{ cursor: 'pointer', justifyContent: 'space-between' }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 12 }}>{y.zh}</div>
                    <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{(y.distKm * 1000).toFixed(0)}m</div>
                  </div>
                  <span className="num" style={{ fontWeight: 800, color: '#16a34a', fontSize: 12 }}>可借 {y.bikes}</span>
                </div>
              ))}
            </div>
          </>
        )}

        <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}>
          <Hospital size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
          {isZh ? '最近急救責任醫院' : 'Nearest Emergency Hospitals'}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginBottom: 12 }}>
          {nearbyHospitals.map((h) => (
            <div
              key={h.id}
              className="child-row"
              onClick={() => onFocusPoi?.(h.lat, h.lng, 'hospitals', h)}
              style={{ cursor: 'pointer', justifyContent: 'space-between' }}
            >
              <span style={{ fontWeight: 700, fontSize: 12.5 }}>{isZh ? h.zh : h.en}</span>
              <span className="num" style={{ fontSize: 11.5, color: '#b91c1c', fontWeight: 700 }}>{h.distKm.toFixed(1)} km</span>
            </div>
          ))}
        </div>

        <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}>
          🏮 {isZh ? '附近人氣夜市' : 'Nearest Night Markets'}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          {nearbyMarkets.map((m) => (
            <div
              key={m.id}
              className="child-row"
              onClick={() => onFocusPoi?.(m.lat, m.lng, 'night_markets', m)}
              style={{ cursor: 'pointer', justifyContent: 'space-between' }}
            >
              <span style={{ fontWeight: 700, fontSize: 12.5 }}>{isZh ? m.zh : m.en}</span>
              <span className="num" style={{ fontSize: 11.5, color: '#db2777', fontWeight: 700 }}>{m.distKm.toFixed(1)} km</span>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
