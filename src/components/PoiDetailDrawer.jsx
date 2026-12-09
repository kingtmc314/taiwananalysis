import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Camera,
  CloudSun,
  ExternalLink,
  GraduationCap,
  MapPin,
  Navigation,
  Route,
  Ship,
  TrainFront,
  X,
} from 'lucide-react';
import { COUNTY_BY_ID } from '../data/twData';
import { RAIL_STATION_LIST } from '../data/twRailData';
import { findNearestActiveFaults, getFaultProbColor } from '../data/twSeismicHazardData';
import {
  ETC_CORRIDOR_CLASSES,
  ETC_GANTRY_GROUPS,
  ETC_VEHICLE_CLASSES,
  computeEtcToll,
} from '../data/twHighwaysData';
import { wmoCodeLabel } from '../services/realtimeApi';
import { getAqiBadgeStyle, haversineKm } from '../utils/metrics';
import { formatOpeningHoursZh, formatStarsLabel } from '../utils/poiFormatters';

const LAYER_META = {
  earthquakes: { zh: '即時地震報告', en: 'Earthquake Report', color: '#dc2626' },
  ncdr_alerts: { zh: 'NCDR 災害示警', en: 'NCDR Disaster Alert', color: '#d97706' },
  live_news: { zh: '台灣即時新聞定位', en: 'Live Geocoded News', color: '#4f46e5' },
  highways: { zh: '國道/隧道/橋樑走廊', en: 'Highway / Tunnel / Bridge', color: '#0b5cab' },
  etc_gantries: { zh: '國道 ETC 收費門架', en: 'Freeway ETC Gantry', color: '#0b5cab' },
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
  thsr: { zh: '台灣高鐵車站', en: 'THSR Station', color: '#ea580c' },
  tra: { zh: '台鐵車站', en: 'TRA Station', color: '#1e3a8a' },
  mrt: { zh: '都會捷運車站', en: 'Metro Station', color: '#0070bd' },
  lrt: { zh: '輕軌車站', en: 'Light Rail Station', color: '#65a30d' },
  scenic_rail: { zh: '觀光鐵道車站', en: 'Scenic & Heritage Rail', color: '#b91c1c' },
  cable_car: { zh: '高空纜車站', en: 'Aerial Cable Car Station', color: '#7c3aed' },
  live_vehicles: { zh: '即時動態列車與渡輪', en: 'Live Moving Vehicle', color: '#0f172a' },
  traffic_cctv: { zh: '國道/風景即時影像 (CCTV)', en: 'Live Traffic / Scenic Cam', color: '#334155' },
  petrol_stations: { zh: '全台加油站', en: 'Petrol Station', color: '#f97316' },
  ev_chargers: { zh: '電動車充換電站', en: 'EV Charger / Swap', color: '#10b981' },
  bus_terminals: { zh: '客運與公車轉運站', en: 'Bus / Coach Terminal', color: '#2563eb' },
  ferries: { zh: '離島／港灣渡輪航線', en: 'Ferry Route', color: '#0891b2' },
  events: { zh: '大型盛事與地方祭典', en: 'Major Event / Festival', color: '#db2777' },
  malls: { zh: '百貨與大型購物商場', en: 'Shopping Mall', color: '#db2777' },
  hotels: { zh: '飯店・酒店與民宿旅宿', en: 'Hotel & Accommodation', color: '#4f46e5' },
  gov_orgs: { zh: '政府機關 / 警消單位', en: 'Government & Emergency', color: '#475569' },
  commercial: { zh: '企業商辦與大型超市', en: 'Commercial & Retail', color: '#1d4ed8' },
  restaurants: { zh: '餐廳與在地美食', en: 'Restaurant & Dining', color: '#ea580c' },
  cafes: { zh: '咖啡廳・手搖飲與烘焙', en: 'Cafe, Tea & Bakery', color: '#92400e' },
  religious: { zh: '宮廟宇與宗教建築', en: 'Temple / Church', color: '#b45309' },
  welfare: { zh: '社區關懷與社福據點', en: 'Welfare & Community', color: '#0d9488' },
  trails: { zh: '慢跑 / 自行車 / 登山步道', en: 'Run / Bike / Hike Trail', color: '#ea580c' },
  camping_bbq: { zh: '露營區與郊野野餐區', en: 'Camping & Picnic', color: '#15803d' },
  sports_facilities: { zh: '運動場館與游泳池', en: 'Sports Facility', color: '#0284c7' },
  fitness_gyms: { zh: '室內健身運動中心', en: 'Fitness Gym', color: '#7c3aed' },
  toilets: { zh: '公園步道公共廁所', en: 'Public Toilet', color: '#0d9488' },
  supply_stations: { zh: '24h 便利商店補給站', en: '24h Convenience Supply', color: '#d97706' },
  drinking_water: { zh: '公共飲水補給台', en: 'Drinking Water Tap', color: '#0ea5e9' },
  schools: { zh: '台灣各級學校校區', en: 'Taiwan School Campus', color: '#7c3aed' },
  clinics: { zh: '西醫 / 中醫 / 牙醫診所', en: 'Clinic', color: '#e11d48' },
  pharmacies: { zh: '健保特約藥局', en: 'Pharmacy', color: '#059669' },
  aed: { zh: '公共場所 AED 急救站', en: 'Public AED', color: '#dc2626' },
  radar: { zh: '降雨雷達回波', en: 'Rainfall Radar', color: '#0284c7' },
  weather_cams: { zh: '氣象與高山風景即時影像', en: 'Weather / Scenic Cam', color: '#0369a1' },
  banks: { zh: '銀行與金融服務據點', en: 'Bank & Finance', color: '#1e40af' },
  libraries: { zh: '公共圖書館', en: 'Public Library', color: '#6d28d9' },
  markets: { zh: '傳統菜市場 / 早市', en: 'Traditional Market', color: '#d97706' },
  post_offices: { zh: '中華郵政服務據點', en: 'Post Office', color: '#15803d' },
  recycling: { zh: '環保資源回收站', en: 'Recycling Station', color: '#059669' },
  active_faults: { zh: '活動斷層', en: 'Active Fault', color: '#e11d48' },
  geology: { zh: '地質分區', en: 'Geological Stratum', color: '#ca8a04' },
  seismic_hazard: { zh: '地震危害潛勢', en: 'Seismic Hazard', color: '#ea580c' },
};

export default function PoiDetailDrawer({
  lang,
  poi,
  railTracks,
  cityLive,
  onSelectRailStation,
  onPlanJourneyTo,
  onOpenFaultInSeismicDrawer,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [sheetPeek, setSheetPeek] = useState(false);

  useEffect(() => {
    setSheetPeek(false);
  }, [poi]);

  const nearestRail = useMemo(() => {
    if (!poi || !Number.isFinite(poi.lat) || !Number.isFinite(poi.lng)) return [];
    const pool = railTracks?.stations?.length ? railTracks.stations : RAIL_STATION_LIST;
    return pool
      .map((s) => ({
        ...s,
        distKm: haversineKm([poi.lat, poi.lng], [s.lat, s.lng]),
      }))
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 3);
  }, [poi, railTracks]);

  const nearestFaults = useMemo(() => {
    if (!poi || !Number.isFinite(poi.lat) || !Number.isFinite(poi.lng)) return [];
    return findNearestActiveFaults(poi.lat, poi.lng, 2);
  }, [poi]);

  if (!poi) return null;
  const meta = LAYER_META[poi.layer] || { zh: '地理資訊點', en: 'Map Feature', color: '#0b5cab' };
  const county = poi.countyId ? COUNTY_BY_ID[poi.countyId] : null;
  const title = isZh ? poi.zh || poi.name_zh || poi.title : poi.en || poi.name_en || poi.zh;

  return (
    <aside className={`inspector ${sheetPeek ? 'sheet-peek' : ''}`} aria-label="POI Full Details">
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
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: meta.color, fontWeight: 800 }}>
            <MapPin size={13} />
            {isZh ? meta.zh : meta.en}
            {county ? ` · ${isZh ? county.name_zh : county.name_en}` : ''}
          </span>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <button
              type="button"
              className="btn btn-sm mobile-peek-btn"
              onClick={() => setSheetPeek((v) => !v)}
            >
              {sheetPeek ? (isZh ? '展開' : 'Expand') : (isZh ? '🗺️ 睇地圖' : 'Map')}
            </button>
            <button type="button" className="btn btn-sm" onClick={onClose} style={{ padding: '2px 5px' }}>
              <X size={14} />
            </button>
          </div>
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
          {(poi.url || poi.link || poi.website) && (
            <a className="btn btn-sm" href={poi.url || poi.link || poi.website} target="_blank" rel="noreferrer">
              <ExternalLink size={12} />
              <span>{poi.website && !poi.url && !poi.link ? (isZh ? '官方網站' : 'Website') : isZh ? '官方來源' : 'Source'}</span>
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

        {poi.layer === 'earthquakes' && nearestFaults.length > 0 && (
          <div className="stat-card" style={{ marginBottom: 12, background: '#fff5f5', borderColor: '#fecaca' }}>
            <div style={{ fontSize: 11.5, fontWeight: 800, color: '#991b1b', marginBottom: 6 }}>
              {isZh ? '震央最近官方活動斷層 (GSMMA + TEM 50年機率)' : 'Nearest Official Active Faults'}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {nearestFaults.map((f) => {
                const col = getFaultProbColor(f.prob50);
                return (
                  <button
                    key={f.id}
                    type="button"
                    className="child-row"
                    onClick={() => onOpenFaultInSeismicDrawer?.(f)}
                    style={{ cursor: 'pointer', justifyContent: 'space-between', padding: '6px 8px', background: '#ffffff' }}
                  >
                    <span style={{ fontWeight: 700, fontSize: 12, color: '#0f172a' }}>
                      #{f.faultNo} {isZh ? f.nameZh : f.nameEn}
                    </span>
                    <span className="num" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11 }}>
                      <span style={{ color: '#475569', fontWeight: 700 }}>{f.distKm.toFixed(1)} km</span>
                      <span
                        style={{
                          padding: '1px 6px',
                          borderRadius: 999,
                          background: col,
                          color: '#ffffff',
                          fontWeight: 800,
                        }}
                      >
                        50年 {f.prob50Label}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {poi.layer === 'highways' && (() => {
          const etcMeta = ETC_CORRIDOR_CLASSES[poi.etcClass] || ETC_CORRIDOR_CLASSES.etc_prov_free;
          const isTolled = poi.etcClass === 'etc_tolled' && (poi.etcTollKm || 0) > 0;
          return (
            <div className="stat-card" style={{ marginBottom: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 5 }}>
                <span style={{ fontWeight: 800, color: poi.live?.color || '#0b5cab', fontSize: 13 }}>
                  {isZh ? poi.live?.labelZh : poi.live?.labelEn} · {poi.live?.estSpeedKmh} km/h
                </span>
                <span
                  className="etc-pill"
                  style={{
                    background: etcMeta.bg,
                    color: etcMeta.color,
                    borderColor: etcMeta.border,
                  }}
                >
                  {isZh ? etcMeta.zh : etcMeta.en}
                </span>
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                {isZh ? poi.connectsZh : poi.connectsEn}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 6 }} className="num">
                {isZh ? `全長 ${poi.lengthKm} km · 速限 ${poi.speedLimit} km/h` : `${poi.lengthKm} km · Limit ${poi.speedLimit} km/h`}
              </div>
              {isTolled ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginTop: 8 }}>
                  {Object.values(ETC_VEHICLE_CLASSES).map((v) => {
                    const calc = computeEtcToll(poi.etcTollKm, v.id, 'standard', true);
                    return (
                      <div key={v.id} style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-light)', borderRadius: 6, padding: '6px 8px' }}>
                        <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 700 }}>{isZh ? v.zh : v.en}</div>
                        <div style={{ fontSize: 13, fontWeight: 800, color: '#0b5cab' }} className="num">NT${calc.rawNt}</div>
                        <div style={{ fontSize: 9.5, color: '#0f766e' }} className="num">eTag9折 NT${Math.round(calc.rawNt * 0.9)}</div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div style={{ marginTop: 7, fontSize: 11, fontWeight: 700, color: '#0f766e' }}>
                  ✓ {isZh ? '本路段全線免收 ETC 通行費' : 'Toll-free corridor (NT$0 ETC)'}
                </div>
              )}
            </div>
          );
        })()}

        {poi.layer === 'etc_gantries' && (() => {
          const grpMeta = ETC_GANTRY_GROUPS[poi.etcGroup] || ETC_GANTRY_GROUPS.n1;
          return (
            <div className="stat-card" style={{ marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 6 }}>
                <span className="etc-pill" style={{ background: '#eff6ff', color: grpMeta.color, borderColor: '#bfdbfe' }}>
                  {isZh ? grpMeta.zh : grpMeta.en}
                </span>
                <span className="num" style={{ fontSize: 11.5, fontWeight: 800, color: '#334155' }}>
                  {poi.ref} · {poi.dirZh || '雙向'} {poi.km != null ? `· ${poi.km}K` : ''}
                </span>
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginBottom: 8 }}>
                {isZh
                  ? `計費代表區間約 ${poi.segmentKm || '5.5'} km（依鄰近同向門架間距估算）`
                  : `Estimated section length ~${poi.segmentKm || '5.5'} km`}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                <div style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-light)', borderRadius: 6, padding: '6px 8px' }}>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 700 }}>{isZh ? '小型車' : 'Small'}</div>
                  <div style={{ fontSize: 13.5, fontWeight: 800, color: '#0b5cab' }} className="num">NT${poi.smallFeeNt}</div>
                  <div style={{ fontSize: 9.5, color: '#0f766e' }} className="num">9折 ${(Number(poi.smallFeeNt || 0) * 0.9).toFixed(1)}</div>
                </div>
                <div style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-light)', borderRadius: 6, padding: '6px 8px' }}>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 700 }}>{isZh ? '大型車' : 'Large'}</div>
                  <div style={{ fontSize: 13.5, fontWeight: 800, color: '#0369a1' }} className="num">NT${poi.largeFeeNt}</div>
                  <div style={{ fontSize: 9.5, color: '#0f766e' }} className="num">9折 ${(Number(poi.largeFeeNt || 0) * 0.9).toFixed(1)}</div>
                </div>
                <div style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-light)', borderRadius: 6, padding: '6px 8px' }}>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 700 }}>{isZh ? '聯結車' : 'Trailer'}</div>
                  <div style={{ fontSize: 13.5, fontWeight: 800, color: '#7c3aed' }} className="num">NT${poi.trailerFeeNt}</div>
                  <div style={{ fontSize: 9.5, color: '#0f766e' }} className="num">9折 ${(Number(poi.trailerFeeNt || 0) * 0.9).toFixed(1)}</div>
                </div>
              </div>
            </div>
          );
        })()}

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

        {poi.layer === 'hotels' && (
          <div className="stat-card" style={{ marginBottom: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
              <span className="etc-pill" style={{ background: '#eef2ff', color: '#4338ca', borderColor: '#c7d2fe' }}>
                {poi.cat || (isZh ? '飯店 / 酒店旅宿' : 'Hotel')}
              </span>
              {poi.stars && (
                <span style={{ fontSize: 12, fontWeight: 800, color: '#b45309' }}>
                  {formatStarsLabel(poi.stars, isZh)}
                </span>
              )}
              {poi.rooms && (
                <span className="num" style={{ fontSize: 11.5, fontWeight: 700, color: '#334155' }}>
                  {poi.rooms} {isZh ? '間客房' : 'rooms'}
                </span>
              )}
            </div>
            {Array.isArray(poi.tags) && poi.tags.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {poi.tags.map((tg) => (
                  <span key={tg} className="tw-rail-class-pill" style={{ background: '#f8fafc', color: '#334155', border: '1px solid #cbd5e1' }}>
                    {tg}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {poi.layer === 'petrol_stations' && (
          <div className="stat-card" style={{ marginBottom: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
              <span className="etc-pill" style={{ background: '#fff7ed', color: '#c2410c', borderColor: '#fed7aa' }}>
                {poi.brand || (isZh ? '加油站' : 'Petrol Station')}
              </span>
              {poi.hours && (
                <span style={{ fontSize: 11, fontWeight: 700, color: '#0f766e' }}>
                  {formatOpeningHoursZh(poi.hours, isZh)}
                </span>
              )}
            </div>
            {Array.isArray(poi.fuels) && poi.fuels.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 6 }}>
                {poi.fuels.map((f) => (
                  <span key={f} className="tw-rail-class-pill" style={{ background: '#ffedd5', color: '#9a3412', border: '1px solid #fdba74' }}>
                    {f}
                  </span>
                ))}
              </div>
            )}
            {Array.isArray(poi.tags) && poi.tags.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 6 }}>
                {poi.tags.map((tg) => (
                  <span key={tg} className="tw-rail-class-pill" style={{ background: '#f8fafc', color: '#334155', border: '1px solid #cbd5e1' }}>
                    {tg}
                  </span>
                ))}
              </div>
            )}
            {cityLive?.fuelPrices?.products && (
              <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed var(--border-light)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, fontWeight: 800, color: '#475569', marginBottom: 5 }}>
                  <span>⛽ {isZh ? '台灣中油本週參考油價' : 'CPC Live Fuel Prices'}</span>
                  <span className="num">{cityLive.fuelPrices.effectiveDate || ''}</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 5 }}>
                  {Object.entries(cityLive.fuelPrices.products).map(([name, info]) => (
                    <div key={name} style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-light)', borderRadius: 6, padding: '5px 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#334155' }}>{name.replace('無鉛汽油', '')}</span>
                      <span className="num" style={{ fontSize: 12.5, fontWeight: 900, color: '#ea580c' }}>NT${info.price}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {poi.layer === 'ev_chargers' && (
          <div className="stat-card" style={{ marginBottom: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
              <span className="etc-pill" style={{ background: '#ecfdf5', color: '#047857', borderColor: '#a7f3d0' }}>
                {poi.network || poi.brand || (isZh ? 'EV 充電／換電站' : 'EV Charging')}
              </span>
              {poi.veh && (
                <span style={{ fontSize: 11, fontWeight: 700, color: '#0f172a' }}>{poi.veh}</span>
              )}
            </div>
            {(poi.kw || poi.cap || poi.fee) && (
              <div className="stat-grid" style={{ marginBottom: 6 }}>
                <div style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-light)', borderRadius: 6, padding: '5px 8px' }}>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{isZh ? '最大功率 / 計費' : 'Power / Fee'}</div>
                  <div style={{ fontSize: 13, fontWeight: 800, color: '#059669' }} className="num">
                    {poi.kw || poi.fee || '—'}{poi.kw && poi.fee ? ` · ${poi.fee}` : ''}
                  </div>
                </div>
                <div style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-light)', borderRadius: 6, padding: '5px 8px' }}>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{isZh ? '車位 / 電池格數' : 'Capacity'}</div>
                  <div style={{ fontSize: 13, fontWeight: 800, color: '#0f172a' }} className="num">
                    {poi.cap ? `${poi.cap} ${isZh ? '席/格' : 'ports'}` : '—'}
                  </div>
                </div>
              </div>
            )}
            {Array.isArray(poi.sockets) && poi.sockets.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {poi.sockets.map((sk) => (
                  <span key={sk} className="tw-rail-class-pill" style={{ background: '#d1fae5', color: '#065f46', border: '1px solid #6ee7b7' }}>
                    ⚡ {sk}
                  </span>
                ))}
              </div>
            )}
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
                海拔高度：{poi.elevM} m{poi.diff ? ` · ${poi.diff}` : ''}
              </div>
            )}
          </div>
        )}

        {poi.layer !== 'schools' &&
          (poi.address || poi.hours || poi.phone || poi.website || poi.brand || poi.cat || poi.levels || (Array.isArray(poi.tags) && poi.tags.length > 0)) && (
            <div className="stat-card" style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: meta.color, marginBottom: 6 }}>
                {isZh ? '據點詳細營業資訊' : 'Place Details & Services'}
              </div>
              {(poi.brand || poi.cat || poi.levels) && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 6 }}>
                  {poi.brand && poi.brand !== title && (
                    <span className="tw-rail-class-pill" style={{ background: '#f1f5f9', color: '#0f172a', border: '1px solid #cbd5e1' }}>
                      {poi.brand}
                    </span>
                  )}
                  {poi.cat && poi.layer !== 'hotels' && (
                    <span className="tw-rail-class-pill" style={{ background: `${meta.color}18`, color: '#0f172a', border: `1px solid ${meta.color}44` }}>
                      {poi.cat}
                    </span>
                  )}
                  {poi.levels && (
                    <span className="tw-rail-class-pill" style={{ background: '#fdf2f8', color: '#be185d', border: '1px solid #fbcfe8' }}>
                      {poi.levels} {isZh ? '層樓' : 'Floors'}
                    </span>
                  )}
                </div>
              )}
              {poi.layer !== 'hotels' && poi.layer !== 'petrol_stations' && Array.isArray(poi.tags) && poi.tags.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 7 }}>
                  {poi.tags.map((tg) => (
                    <span key={tg} className="tw-rail-class-pill" style={{ background: '#f8fafc', color: '#334155', border: '1px solid #cbd5e1' }}>
                      {tg}
                    </span>
                  ))}
                </div>
              )}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                {poi.address && (
                  <div>
                    <b style={{ color: '#0f172a' }}>📍 {isZh ? '地址：' : 'Address: '}</b>
                    <span>{poi.address}</span>
                  </div>
                )}
                {poi.hours && poi.layer !== 'petrol_stations' && (
                  <div>
                    <b style={{ color: '#0f172a' }}>🕒 {isZh ? '營業時間：' : 'Hours: '}</b>
                    <span>{formatOpeningHoursZh(poi.hours, isZh)}</span>
                  </div>
                )}
                {poi.phone && (
                  <div>
                    <b style={{ color: '#0f172a' }}>☎ {isZh ? '聯絡電話：' : 'Phone: '}</b>
                    <a href={`tel:${poi.phone}`} style={{ color: '#0b5cab', fontWeight: 700, textDecoration: 'none' }} className="num">
                      {poi.phone}
                    </a>
                  </div>
                )}
                {poi.website && (
                  <div style={{ overflowWrap: 'anywhere' }}>
                    <b style={{ color: '#0f172a' }}>🌐 {isZh ? '網站：' : 'Website: '}</b>
                    <a href={poi.website} target="_blank" rel="noreferrer" style={{ color: '#0b5cab', fontWeight: 600 }}>
                      {poi.website}
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}

        {(poi.layer === 'traffic_cctv' || poi.layer === 'weather_cams') && (
          <div className="stat-card" style={{ marginBottom: 10 }}>
            <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Camera size={13} color={meta.color} />
              <span>{isZh ? '即時攝影機與串流資訊' : 'Live Camera Stream'}</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
              {[poi.route, poi.cat, COUNTY_BY_ID[poi.countyId]?.[isZh ? 'name_zh' : 'name_en']].filter(Boolean).join(' · ') || 'TW Live Monitor'}
            </div>
            {poi.url && (
              <a
                href={poi.url}
                target="_blank"
                rel="noreferrer"
                className="btn btn-sm btn-primary"
                style={{ marginTop: 8, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 5 }}
              >
                <ExternalLink size={12} /> {isZh ? '開啟即時影像串流' : 'Open Live Feed'}
              </a>
            )}
          </div>
        )}

        {poi.layer === 'events' && (
          <div className="stat-card" style={{ marginBottom: 10 }}>
            <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Calendar size={13} color="#db2777" />
              <span>{isZh ? '活動檔期與人潮評估' : 'Event Schedule & Crowd'}</span>
            </div>
            <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 4 }}>
              {poi.dateRange || '—'} · {poi.venueZh || ''}
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 3 }}>
              {isZh ? `預期人潮：${poi.crowdLevel === 'high' ? '高人潮建議多利用大眾運輸' : '一般人潮'}` : `Crowd level: ${poi.crowdLevel || 'normal'}`}
              {poi.cat ? ` · ${poi.cat}` : ''}
            </div>
          </div>
        )}

        {poi.layer === 'schools' && (
          <div className="stat-card" style={{ marginBottom: 10 }}>
            <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <GraduationCap size={13} color="#7c3aed" />
              <span>{isZh ? '學校層級與主管機關' : 'School Level & Campus Info'}</span>
            </div>
            <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 4 }}>
              {poi.level === 'university' ? (isZh ? '大專院校 / 大學' : 'University / College')
                : poi.level === 'high' ? (isZh ? '高級中等學校 / 高職' : 'Senior High School')
                : poi.level === 'junior' ? (isZh ? '國民中學' : 'Junior High School')
                : poi.level === 'primary' ? (isZh ? '國民小學' : 'Primary School')
                : poi.level || 'School'}
              {poi.brand ? ` · ${poi.brand}` : ''}
            </div>
            {poi.address && <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 3 }}>{poi.address}</div>}
            {poi.phone && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }} className="num">☎ {poi.phone}</div>}
          </div>
        )}

        {poi.layer === 'trails' && (
          <div className="stat-card" style={{ marginBottom: 10 }}>
            <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Route size={13} color="#ea580c" />
              <span>{isZh ? '運動步道規格參數' : 'Trail Metrics'}</span>
            </div>
            <div className="stat-grid" style={{ marginTop: 6 }}>
              <div>
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{isZh ? '全長' : 'Distance'}</div>
                <div style={{ fontSize: 13.5, fontWeight: 800 }} className="num">{poi.distKm} km</div>
              </div>
              <div>
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{isZh ? '爬升' : 'Elev Gain'}</div>
                <div style={{ fontSize: 13.5, fontWeight: 800 }} className="num">+{poi.elevGainM} m</div>
              </div>
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 4 }}>
              {[poi.difficulty, poi.surfaceZh].filter(Boolean).join(' · ')}
            </div>
          </div>
        )}

        {poi.layer === 'ferries' && (
          <div className="stat-card" style={{ marginBottom: 10 }}>
            <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Ship size={13} color="#0891b2" />
              <span>{isZh ? '渡輪船班與航程' : 'Ferry Route Details'}</span>
            </div>
            <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 4 }}>
              {poi.operatorZh || ''}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }} className="num">
              NT${poi.fareNt ?? '—'} · {isZh ? `航程約 ${poi.durationMin ?? '—'} 分鐘` : `~${poi.durationMin ?? '—'} min`} ({poi.distKm ?? '—'} km)
            </div>
          </div>
        )}

        {poi.countyId && cityLive?.countyForecasts?.[COUNTY_BY_ID[poi.countyId]?.countyCode]?.title && (
          <div className="stat-card" style={{ marginBottom: 10 }}>
            <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <CloudSun size={13} color="#0b5cab" />
              <span>
                {COUNTY_BY_ID[poi.countyId]?.[isZh ? 'name_zh' : 'name_en']} {isZh ? '今日預報' : 'Local Forecast'}
              </span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
              {cityLive.countyForecasts[COUNTY_BY_ID[poi.countyId].countyCode].title}
            </div>
          </div>
        )}

        {poi.layer !== 'earthquakes' && nearestFaults.length > 0 && (
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6, color: '#991b1b' }}>
              {isZh ? '⛰️ 周邊最近官方活動斷層 (GSMMA + TEM)' : '⛰️ Nearest Active Faults'}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {nearestFaults.map((f) => {
                const col = getFaultProbColor(f.prob50);
                return (
                  <button
                    key={f.id}
                    type="button"
                    className="child-row"
                    onClick={() => onOpenFaultInSeismicDrawer?.(f)}
                    style={{ cursor: 'pointer', justifyContent: 'space-between' }}
                  >
                    <span style={{ fontWeight: 700, fontSize: 12.5, color: '#0f172a' }}>
                      #{f.faultNo} {isZh ? f.nameZh : f.nameEn}
                    </span>
                    <span className="num" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5 }}>
                      <span style={{ color: '#475569', fontWeight: 700 }}>{f.distKm.toFixed(1)} km</span>
                      <span style={{ color: col, fontWeight: 800 }}>50年 {f.prob50Label}</span>
                    </span>
                  </button>
                );
              })}
            </div>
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
                  onClick={() => onSelectRailStation?.(st)}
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
