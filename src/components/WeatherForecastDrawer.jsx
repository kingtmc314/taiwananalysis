import { useEffect, useState } from 'react';
import { Camera, CloudSun, ExternalLink, MapPin, Radar, Wind, X } from 'lucide-react';
import { COUNTIES, COUNTY_BY_ID } from '../data/twData';
import { wmoCodeLabel } from '../services/realtimeApi';
import { getAqiBadgeStyle } from '../utils/metrics';

export default function WeatherForecastDrawer({
  lang,
  liveData,
  cityLive,
  poiPacks,
  initialCountyId = 'tpe',
  overlays,
  onToggleRadar,
  onFocusCam,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [countyId, setCountyId] = useState(initialCountyId);
  const [tab, setTab] = useState('forecast');
  const [sheetPeek, setSheetPeek] = useState(false);
  useEffect(() => {
    if (initialCountyId) setCountyId(initialCountyId);
  }, [initialCountyId]);
  const cams = poiPacks?.civic?.weather_cams || [];

  const county = COUNTY_BY_ID[countyId] || COUNTIES[0];
  const live = liveData?.countyLiveMap?.[county.id] || {};
  const forecast = liveData?.forecastByCounty?.[county.id] || [];
  const cwaFcst = cityLive?.countyForecasts?.[county.countyCode];
  const warnings = cityLive?.weatherWarnings || [];
  const aqiStyle = getAqiBadgeStyle(live.liveAqi);

  return (
    <aside className={`inspector ${sheetPeek ? 'sheet-peek' : ''}`} aria-label="Taiwan Weather, Radar & Forecast">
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
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#0b5cab', fontWeight: 800 }}>
            <CloudSun size={13} />
            {isZh ? '22 縣市氣象、雷達與 7 日預報' : '22-County Weather, Radar & Forecast'}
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
        <div className="segmented" style={{ marginBottom: 12 }}>
          <button
            type="button"
            className={`seg-btn ${tab === 'forecast' ? 'active' : ''}`}
            onClick={() => setTab('forecast')}
          >
            <CloudSun size={14} /> {isZh ? '預報與雷達' : 'Forecast & Radar'}
          </button>
          <button
            type="button"
            className={`seg-btn ${tab === 'cams' ? 'active' : ''}`}
            onClick={() => setTab('cams')}
          >
            <Camera size={14} /> {isZh ? `全台即時影像 (${cams.length})` : `Webcams (${cams.length})`}
          </button>
        </div>

        {tab === 'cams' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="stat-card" style={{ padding: '10px 12px', fontSize: 12, color: 'var(--text-secondary)' }}>
              {isZh
                ? '氣象署與國家公園全島精選即時觀測影像，點擊可飛往該觀測點或開啟即時串流。'
                : 'Selected island-wide weather & scenic webcams. Tap to focus or open live stream.'}
            </div>
            {cams.length === 0 ? (
              <div className="stat-card" style={{ padding: 14, textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
                {isZh ? '正在載入全台天氣即時影像資料...' : 'Loading weather webcams...'}
              </div>
            ) : (
              cams.map((cam) => {
                const cObj = COUNTY_BY_ID[cam.countyId];
                return (
                  <div key={cam.id} className="child-row" style={{ cursor: 'default', gap: 10 }}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span className="pill-btn" style={{ padding: '1px 7px', fontSize: 10 }}>
                          {cObj ? (isZh ? cObj.name_zh : cObj.name_en) : cam.countyId}
                        </span>
                        <strong style={{ fontSize: 13 }}>{isZh ? cam.zh : cam.en}</strong>
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }} className="num">
                        {cam.cat || 'Weather Cam'} · {cam.lat?.toFixed(3)}, {cam.lng?.toFixed(3)}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                      <button
                        type="button"
                        className="pill-btn"
                        style={{ padding: '4px 8px', fontSize: 11 }}
                        onClick={() => onFocusCam?.(cam)}
                      >
                        <MapPin size={12} /> {isZh ? '定位' : 'Focus'}
                      </button>
                      {cam.url && (
                        <a
                          href={cam.url}
                          target="_blank"
                          rel="noreferrer"
                          className="pill-btn"
                          style={{ padding: '4px 8px', fontSize: 11, textDecoration: 'none' }}
                        >
                          <ExternalLink size={12} /> {isZh ? '影像' : 'Live'}
                        </a>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <>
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
          </>
        )}
      </div>
    </aside>
  );
}
