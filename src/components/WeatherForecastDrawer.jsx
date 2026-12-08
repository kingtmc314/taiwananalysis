import { useState } from 'react';
import { CloudSun, Radar, Wind, X } from 'lucide-react';
import { COUNTIES, COUNTY_BY_ID } from '../data/twData';
import { wmoCodeLabel } from '../services/realtimeApi';
import { getAqiBadgeStyle } from '../utils/metrics';

export default function WeatherForecastDrawer({
  lang,
  liveData,
  cityLive,
  initialCountyId = 'tpe',
  overlays,
  onToggleRadar,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [countyId, setCountyId] = useState(initialCountyId);

  const county = COUNTY_BY_ID[countyId] || COUNTIES[0];
  const live = liveData?.countyLiveMap?.[county.id] || {};
  const forecast = liveData?.forecastByCounty?.[county.id] || [];
  const cwaFcst = cityLive?.countyForecasts?.[county.countyCode];
  const warnings = cityLive?.weatherWarnings || [];
  const aqiStyle = getAqiBadgeStyle(live.liveAqi);

  return (
    <aside className="inspector" aria-label="Taiwan Weather, Radar & Forecast">
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#0b5cab', fontWeight: 800 }}>
            <CloudSun size={13} />
            {isZh ? '22 縣市氣象、雷達與 7 日預報' : '22-County Weather, Radar & Forecast'}
          </span>
          <button type="button" className="btn btn-sm" onClick={onClose} style={{ padding: '2px 5px' }}>
            <X size={14} />
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8 }}>
          <select
            value={countyId}
            onChange={(e) => setCountyId(e.target.value)}
            style={{
              flex: 1,
              padding: '6px 8px',
              borderRadius: 8,
              border: '1px solid var(--border-med)',
              fontSize: 13,
              fontWeight: 700,
              background: '#ffffff',
            }}
          >
            {COUNTIES.map((c) => (
              <option key={c.id} value={c.id}>
                {isZh ? c.name_zh : c.name_en}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={`pill-btn ${overlays?.radar ? 'active' : ''}`}
            onClick={onToggleRadar}
            style={{ padding: '5px 10px', fontSize: 11.5 }}
          >
            <Radar size={13} />
            <span>{isZh ? '地圖雷達' : 'Map Radar'}</span>
          </button>
        </div>
      </div>

      <div className="inspector-body">
        {/* Active CWA Warnings */}
        {warnings.length > 0 && (
          <div className="stat-card" style={{ marginBottom: 10, borderColor: '#fca5a5', background: '#fef2f2' }}>
            <div style={{ fontWeight: 800, fontSize: 12.5, color: '#b91c1c' }}>
              ⚠️ {isZh ? '中央氣象署生效中警特報' : 'Active CWA Weather Warnings'}
            </div>
            {warnings.map((w) => (
              <div key={w.code} style={{ fontSize: 11.5, marginTop: 4, color: '#334155' }}>
                <b>{isZh ? w.titleZh : w.titleEn}</b> ({w.validTo})
              </div>
            ))}
          </div>
        )}

        {/* Current Live Conditions */}
        <div className="stat-grid" style={{ marginBottom: 10 }}>
          <div className="stat-card">
            <div className="stat-label">{isZh ? '即時氣溫' : 'Temp'}</div>
            <div className="stat-value num">{live.liveTemp != null ? `${live.liveTemp}°C` : '—'}</div>
            <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
              {wmoCodeLabel(live.weatherCode, lang)} · 體感 {live.apparentTemp ?? '—'}°C
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-label">{isZh ? '空氣品質 AQI' : 'Air Quality'}</div>
            <div className="stat-value num" style={{ color: aqiStyle.color }}>
              {live.liveAqi ?? '—'} <span style={{ fontSize: 12 }}>{isZh ? aqiStyle.zh : aqiStyle.en}</span>
            </div>
            <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
              <Wind size={10} /> PM2.5 {live.livePm25 ?? '—'} μg/m³
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-label">{isZh ? '相對濕度 / 風速' : 'Humidity / Wind'}</div>
            <div className="stat-value num" style={{ fontSize: 15 }}>
              {live.humidity ?? '—'}% · {live.windKmh ?? '—'} km/h
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-label">{isZh ? '即時降雨量' : 'Rain'}</div>
            <div className="stat-value num" style={{ fontSize: 15 }}>
              {live.liveRainfall ?? 0} mm
            </div>
          </div>
        </div>

        {/* CWA Official County Text Forecast */}
        {cwaFcst && (
          <div className="stat-card" style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: '#0b5cab', marginBottom: 4 }}>
              📢 {isZh ? `氣象署 ${county.name_zh} 天氣概況` : `CWA ${county.name_en} Bulletin`}
            </div>
            <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>{cwaFcst.title}</div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              {(cwaFcst.content || []).slice(0, 3).join(' ')}
            </div>
          </div>
        )}

        {/* CWA Live Radar Echo Thumbnail */}
        <div className="stat-card" style={{ marginBottom: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 800 }}>📡 {isZh ? '中央氣象署全台降雨雷達回波' : 'CWA Taiwan Radar Echo'}</span>
            <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>CV1_3600</span>
          </div>
          <img
            src={`https://www.cwa.gov.tw/Data/radar/CV1_3600.png?t=${Math.floor(Date.now() / 300000)}`}
            alt="CWA Taiwan Weather Radar"
            style={{ width: '100%', borderRadius: 8, border: '1px solid var(--border-light)', background: '#0f172a' }}
          />
        </div>

        {/* 7-Day Daily Forecast */}
        <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}>
          {isZh ? '未來 7 日氣溫與降雨機率預報' : '7-Day Forecast'}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          {forecast.map((d) => (
            <div key={d.date} className="child-row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 700, fontSize: 12 }}>{d.date.slice(5)}</span>
              <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                {wmoCodeLabel(d.code, lang)}
              </span>
              <span className="num" style={{ fontSize: 11.5, color: '#0284c7', fontWeight: 700 }}>
                💧{d.rainProb ?? 0}%
              </span>
              <span className="num" style={{ fontSize: 12, fontWeight: 800 }}>
                {d.minTemp != null ? Math.round(d.minTemp) : '—'}–{d.maxTemp != null ? Math.round(d.maxTemp) : '—'}°C
              </span>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
