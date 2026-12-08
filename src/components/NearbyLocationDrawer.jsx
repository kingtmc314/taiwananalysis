import { useMemo, useState } from 'react';
import { Bike, Crosshair, Droplets, HeartPulse, Hospital, Pill, Radio, Store, TrainFront, X } from 'lucide-react';
import { TW_HOSPITALS, TW_NIGHT_MARKETS } from '../data/twPoisData';
import { RAIL_STATION_LIST } from '../data/twRailData';
import { haversineKm } from '../utils/metrics';

export default function NearbyLocationDrawer({
  lang,
  userLocation,
  liveData,
  railTracks,
  poiPacks,
  gpsTracking = false,
  gpsFollow = false,
  onToggleGpsTracking,
  onToggleGpsFollow,
  onSelectRailStation,
  onFocusPoi,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [sheetPeek, setSheetPeek] = useState(false);

  const railPool = useMemo(
    () => (railTracks?.stations?.length ? railTracks.stations : RAIL_STATION_LIST),
    [railTracks]
  );

  const nearbyRail = useMemo(() => {
    if (!userLocation) return [];
    return railPool
      .map((s) => ({
        ...s,
        distKm: haversineKm([userLocation.lat, userLocation.lng], [s.lat, s.lng]),
      }))
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 6);
  }, [userLocation, railPool]);

  const nearbyAmenities = useMemo(() => {
    if (!userLocation || !poiPacks) return [];
    const groups = [
      { key: 'toilets', zh: '公廁', en: 'Toilet', items: poiPacks.fitness?.toilets || [] },
      { key: 'supply_stations', zh: '便利超商', en: 'Store', items: poiPacks.convenience?.supply_stations || poiPacks.fitness?.supply_stations || [] },
      { key: 'hotels', zh: '酒店旅宿', en: 'Hotel', items: poiPacks.hotels?.hotels || [] },
      { key: 'petrol_stations', zh: '加油站', en: 'Fuel', items: poiPacks.transport?.petrol_stations || [] },
      { key: 'ev_chargers', zh: '充電站', en: 'EV', items: poiPacks.transport?.ev_chargers || [] },
      { key: 'drinking_water', zh: '飲水台', en: 'Water', items: poiPacks.fitness?.drinking_water || [] },
      { key: 'aed', zh: 'AED急救', en: 'AED', items: poiPacks.medical?.aed || [] },
      { key: 'pharmacies', zh: '藥局', en: 'Pharmacy', items: poiPacks.medical?.pharmacies || [] },
    ];
    const results = [];
    groups.forEach((g) => {
      g.items.forEach((it) => {
        if (!Number.isFinite(it.lat) || !Number.isFinite(it.lng)) return;
        const d = haversineKm([userLocation.lat, userLocation.lng], [it.lat, it.lng]);
        if (d <= 2.5) {
          results.push({ ...it, layer: g.key, typeZh: g.zh, typeEn: g.en, distKm: d });
        }
      });
    });
    return results.sort((a, b) => a.distKm - b.distKm).slice(0, 12);
  }, [userLocation, poiPacks]);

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
    <aside className={`inspector ${sheetPeek ? 'sheet-peek' : ''}`} aria-label="My Location & Nearby Facilities">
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
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#2563eb', fontWeight: 800 }}>
            <Crosshair size={13} />
            {isZh ? '我的定位與周邊設施雷達' : 'My Location & Nearby'}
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

        <h2 className="inspector-title" style={{ fontSize: 16 }}>
          {userLocation.simulated ? (isZh ? '模擬座標：台北核心或指定位置' : 'Simulated Demo Location') : (isZh ? '目前 GPS 所在位置' : 'Current GPS Location')}
        </h2>
        <div className="inspector-subtitle num" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span>{userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)}</span>
          {gpsTracking && (
            <span className="gps-live-badge">
              <Radio size={11} /> {isZh ? '即時追蹤中' : 'GPS LIVE'}
            </span>
          )}
        </div>
      </div>

      <div className="inspector-body">
        <div className="inspector-actions" style={{ marginBottom: 10 }}>
          {onToggleGpsTracking && (
            <button
              type="button"
              className={`pill-btn ${gpsTracking ? 'active' : ''}`}
              onClick={onToggleGpsTracking}
            >
              <Crosshair size={13} /> {gpsTracking ? (isZh ? '停止即時 GPS' : 'Stop GPS Watch') : (isZh ? '開啟持續 GPS 追蹤' : 'Continuous GPS')}
            </button>
          )}
          {gpsTracking && onToggleGpsFollow && (
            <button
              type="button"
              className={`pill-btn ${gpsFollow ? 'active' : ''}`}
              onClick={onToggleGpsFollow}
            >
              <Radio size={13} /> {gpsFollow ? (isZh ? '視角跟隨中' : 'Following') : (isZh ? '跟隨地圖視角' : 'Auto Follow')}
            </button>
          )}
        </div>

        {nearbyAmenities.length > 0 && (
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}>
              {isZh ? `已載入周邊補給與醫療 (${nearbyAmenities.length})` : `Loaded Nearby Amenities (${nearbyAmenities.length})`}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {nearbyAmenities.map((am, idx) => (
                <div
                  key={`${am.layer}-${am.id || idx}`}
                  className="child-row"
                  onClick={() => onFocusPoi?.(am.lat, am.lng, am.layer, am)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                    {am.layer === 'aed' ? <HeartPulse size={14} color="#dc2626" />
                      : am.layer === 'pharmacies' ? <Pill size={14} color="#059669" />
                      : am.layer === 'drinking_water' ? <Droplets size={14} color="#0ea5e9" />
                      : <Store size={14} color="#d97706" />}
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 12.5, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {isZh ? (am.zh || am.typeZh) : (am.en || am.zh || am.typeEn)}
                      </div>
                      <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                        {isZh ? am.typeZh : am.typeEn}
                      </div>
                    </div>
                  </div>
                  <span className="num" style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent)', flexShrink: 0 }}>
                    {am.distKm < 1 ? `${Math.round(am.distKm * 1000)}m` : `${am.distKm.toFixed(1)}km`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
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
