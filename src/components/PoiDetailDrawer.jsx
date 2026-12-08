import { useMemo } from 'react';
import { ExternalLink, MapPin, Navigation, TrainFront, X } from 'lucide-react';
import { COUNTY_BY_ID } from '../data/twData';
import { RAIL_STATION_LIST } from '../data/twRailData';
import { computeEtcToll } from '../data/twHighwaysData';
import { wmoCodeLabel } from '../services/realtimeApi';
import { getAqiBadgeStyle, haversineKm } from '../utils/metrics';

const LAYER_META = {
  earthquakes: { zh: '即時地震報告', en: 'Earthquake Report', color: '#dc2626' },
  ncdr_alerts: { zh: 'NCDR 災害示警', en: 'NCDR Disaster Alert', color: '#d97706' },
  live_news: { zh: '台灣即時新聞定位', en: 'Live Geocoded News', color: '#4f46e5' },
  highways: { zh: '國道/隧道/橋樑走廊', en: 'Highway / Tunnel / Bridge', color: '#0b5cab' },
  traffic_incidents: { zh: '道路事故 / 施工', en: 'Traffic / Roadworks', color: '#dc2626' },
  water_power_alerts: { zh: '停水 / 停電通知', en: 'Water / Power Alert', color: '#ca8a04' },
  weather: { zh: '縣市即時氣象站', en: 'Live Weather Station', color: '#0b5cab' },
  aqi: { zh: '空氣品質 (US AQI)', en: 'Air Quality Station', color: '#10b981' },
  youbike: { zh: 'YouBike 2.0 實時站點', en: 'Live YouBike 2.0', color: '#16a34a' },
  carparks: { zh: '台北市即時停車場', en: 'Taipei Live Carpark', color: '#0284c7' },
  reservoirs: { zh: '水利署重要水庫', en: 'Taiwan Reservoir', color: '#0284c7' },
  power_plants: { zh: '電力機組 / 綠能場域', en: 'Power & Green Energy', color: '#ca8a04' },
  hospitals: { zh: '急救責任醫院 / 醫學中心', en: 'Emergency Hospital', color: '#b91c1c' },
  airports: { zh: '台灣航空站 / 國際機場', en: 'Taiwan Airport', color: '#0369a1' },
  ports: { zh: '商港與離島渡輪碼頭', en: 'Port & Ferry Pier', color: '#0891b2' },
  national_parks: { zh: '國家公園 / 自然公園', en: 'National Park', color: '#15803d' },
  peaks: { zh: '台灣百岳與經典步道', en: 'Baiyue Peak & Trail', color: '#0f766e' },
  night_markets: { zh: '台灣知名觀光夜市', en: 'Iconic Night Market', color: '#db2777' },
  attractions: { zh: '文化景點 / 博物館', en: 'Landmark & Museum', color: '#9333ea' },
  universities: { zh: '頂尖大學與科學園區', en: 'University / Science Park', color: '#7c3aed' },
  energy_hubs: { zh: '國道服務區 / EV 超充', en: 'Freeway Service & EV Hub', color: '#ea580c' },
  urban_hubs: { zh: '都會生活圈核心', en: 'Urban Hub', color: '#c2410c' },
};

export default function PoiDetailDrawer({
  lang,
  poi,
  onSelectRailStation,
  onPlanJourneyTo,
  onClose,
}) {
  const isZh = lang === 'zh';

  const nearestRail = useMemo(() => {
    if (!poi || !Number.isFinite(poi.lat) || !Number.isFinite(poi.lng)) return [];
    return RAIL_STATION_LIST.map((s) => ({
      ...s,
      distKm: haversineKm([poi.lat, poi.lng], [s.lat, s.lng]),
    }))
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 3);
  }, [poi]);

  if (!poi) return null;
  const meta = LAYER_META[poi.layer] || { zh: '地理資訊點', en: 'Map Feature', color: '#0b5cab' };
  const county = poi.countyId ? COUNTY_BY_ID[poi.countyId] : null;
  const title = isZh ? poi.zh || poi.name_zh || poi.title : poi.en || poi.name_en || poi.zh;

  return (
    <aside className="inspector" aria-label="POI Full Details">
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: meta.color, fontWeight: 800 }}>
            <MapPin size={13} />
            {isZh ? meta.zh : meta.en}
            {county ? ` · ${isZh ? county.name_zh : county.name_en}` : ''}
          </span>
          <button type="button" className="btn btn-sm" onClick={onClose} style={{ padding: '2px 5px' }}>
            <X size={14} />
          </button>
        </div>

        <h2 className="inspector-title" style={{ fontSize: 16.5 }}>{title}</h2>
        {poi.en && poi.en !== title && <div className="inspector-subtitle">{poi.en}</div>}

        <div className="inspector-actions">
          {Number.isFinite(poi.lat) && Number.isFinite(poi.lng) && (
            <>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => onPlanJourneyTo?.({ zh: title, lat: poi.lat, lng: poi.lng })}
              >
                <Navigation size={12} />
                <span>{isZh ? '規劃車程至此' : 'Plan Route Here'}</span>
              </button>
              <a
                className="btn btn-sm"
                href={`https://www.google.com/maps/search/?api=1&query=${poi.lat},${poi.lng}`}
                target="_blank"
                rel="noreferrer"
              >
                Google Maps
              </a>
            </>
          )}
          {(poi.url || poi.link) && (
            <a className="btn btn-sm" href={poi.url || poi.link} target="_blank" rel="noreferrer">
              <ExternalLink size={12} />
              <span>{isZh ? '官方來源' : 'Source'}</span>
            </a>
          )}
        </div>
      </div>

      <div className="inspector-body">
        {/* Layer-specific detailed attributes */}
        {poi.layer === 'earthquakes' && (
          <div className="stat-grid" style={{ marginBottom: 12 }}>
            <div className="stat-card">
              <div className="stat-label">{isZh ? '芮氏規模' : 'Magnitude'}</div>
              <div className="stat-value num" style={{ color: '#dc2626' }}>M {poi.magnitude}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">{isZh ? '最大震度' : 'Max Intensity'}</div>
              <div className="stat-value">{poi.maxIntensity}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">{isZh ? '震源深度' : 'Depth'}</div>
              <div className="stat-value num">{poi.depthKm} km</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">{isZh ? '發生時間' : 'Time'}</div>
              <div className="stat-value" style={{ fontSize: 13 }}>{poi.timeStr}</div>
            </div>
          </div>
        )}

        {poi.layer === 'highways' && (
          <div className="stat-card" style={{ marginBottom: 12 }}>
            <div style={{ fontWeight: 800, color: poi.live?.color || '#0b5cab', marginBottom: 4 }}>
              {poi.live?.labelZh} · 預估時速 {poi.live?.estSpeedKmh} km/h
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{poi.connectsZh}</div>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 6 }}>
              全長 {poi.lengthKm} km · 速限 {poi.speedLimit} km/h · ETC 估算約 NT${computeEtcToll(poi.etcTollKm).rawNt}
            </div>
          </div>
        )}

        {poi.layer === 'youbike' && (
          <div className="stat-grid" style={{ marginBottom: 12 }}>
            <div className="stat-card">
              <div className="stat-label">{isZh ? '可借車輛' : 'Bikes Available'}</div>
              <div className="stat-value num" style={{ color: '#16a34a' }}>{poi.bikes}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">{isZh ? '可還空位' : 'Docks Free'}</div>
              <div className="stat-value num" style={{ color: '#0b5cab' }}>{poi.docks}</div>
            </div>
          </div>
        )}

        {poi.layer === 'carparks' && (
          <div className="stat-card" style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: '#0284c7' }}>
              剩餘小型車位：{poi.vacancy} / 總 {poi.totalcar || '—'} 格
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 4 }}>{poi.address}</div>
            {poi.payex && (
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6, lineHeight: 1.45 }}>
                費率：{poi.payex}
              </div>
            )}
          </div>
        )}

        {poi.layer === 'weather' && (
          <div className="stat-grid" style={{ marginBottom: 12 }}>
            <div className="stat-card">
              <div className="stat-label">{isZh ? '即時氣溫' : 'Temp'}</div>
              <div className="stat-value num">{poi.temp}°C</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">{isZh ? '天候與濕度' : 'Sky / RH'}</div>
              <div className="stat-value" style={{ fontSize: 14 }}>{wmoCodeLabel(poi.weatherCode, lang)} · {poi.humidity}%</div>
            </div>
          </div>
        )}

        {poi.layer === 'aqi' && (
          <div className="stat-card" style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: getAqiBadgeStyle(poi.aqi).color }}>
              US AQI {poi.aqi} ({getAqiBadgeStyle(poi.aqi).zh})
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
              PM2.5：{poi.pm25 ?? '—'} μg/m³ · PM10：{poi.pm10 ?? '—'} μg/m³
            </div>
          </div>
        )}

        {(poi.desc || poi.summary || poi.highlights || poi.signature || poi.chargers || poi.routes || poi.supplyZh || poi.level) && (
          <div className="stat-card" style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 12.5, lineHeight: 1.6, color: 'var(--text-secondary)' }}>
              {poi.desc || poi.summary || poi.highlights || poi.signature || poi.chargers || poi.routes || poi.supplyZh || poi.level}
            </div>
            {poi.capacityWanM3 && (
              <div style={{ fontSize: 11.5, color: '#0284c7', fontWeight: 700, marginTop: 5 }}>
                河川流域：{poi.river} · 有效蓄水量：{poi.capacityWanM3.toLocaleString()} 萬立方公尺
              </div>
            )}
            {poi.capacityMw && (
              <div style={{ fontSize: 11.5, color: '#ca8a04', fontWeight: 700, marginTop: 5 }}>
                燃料類型：{poi.fuel} · 裝置容量：{poi.capacityMw.toLocaleString()} MW
              </div>
            )}
            {poi.elevM && (
              <div style={{ fontSize: 11.5, color: '#0f766e', fontWeight: 700, marginTop: 5 }}>
                海拔高度：{poi.elevM} m · {poi.diff}
              </div>
            )}
            {poi.phone && (
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                聯絡電話：{poi.phone}
              </div>
            )}
          </div>
        )}

        {/* Nearest Rail Stations */}
        {nearestRail.length > 0 && (
          <div>
            <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}>
              <TrainFront size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              {isZh ? '周邊最近高鐵 / 台鐵 / 捷運站' : 'Nearest Rail Stations'}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {nearestRail.map((st) => (
                <div
                  key={st.code}
                  className="child-row"
                  onClick={() => onSelectRailStation?.(st.code)}
                  style={{ cursor: 'pointer', justifyContent: 'space-between' }}
                >
                  <span style={{ fontWeight: 700, fontSize: 12.5 }}>{isZh ? st.name_zh : st.name_en}</span>
                  <span className="num" style={{ fontSize: 11.5, color: '#0b5cab', fontWeight: 700 }}>
                    {st.distKm.toFixed(1)} km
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
