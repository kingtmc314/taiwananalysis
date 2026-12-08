import { useEffect, useState } from 'react';
import { CloudSun, Crosshair, GitCompareArrows, MapPin, Navigation, Sparkles, X } from 'lucide-react';
import { REGIONS, URBAN_HUBS } from '../data/twData';
import { TW_HOSPITALS, TW_RESERVOIRS } from '../data/twPoisData';
import { RAIL_STATION_LIST } from '../data/twRailData';
import { getAqiBadgeStyle } from '../utils/metrics';

export default function InspectorDrawer({
  lang,
  county,
  region: activeRegion,
  enrichedCounties,
  railTracks,
  cityLive,
  compareIds,
  onToggleCompare,
  onSelectCounty,
  onSimulateLocationHere,
  onOpenWeatherForCounty,
  onOpenCompareView,
  onOpenFinderView,
  onSelectRailStation,
  onPlanJourneyTo,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [sheetPeek, setSheetPeek] = useState(false);

  useEffect(() => {
    setSheetPeek(false);
  }, [county?.id, activeRegion?.id]);

  if (!county && activeRegion) {
    const memberCounties = (enrichedCounties || []).filter((c) => activeRegion.countyIds?.includes(c.id));
    const totalPop = memberCounties.reduce((sum, c) => sum + (c.population || 0), 0);
    const temps = memberCounties.map((c) => c.liveTemp).filter((t) => Number.isFinite(t));
    const avgTemp = temps.length ? (temps.reduce((a, b) => a + b, 0) / temps.length).toFixed(1) : null;
    const aqis = memberCounties.map((c) => c.liveAqi).filter((a) => Number.isFinite(a));
    const avgAqi = aqis.length ? Math.round(aqis.reduce((a, b) => a + b, 0) / aqis.length) : null;
    const regName = isZh ? (activeRegion.name_zh || activeRegion.zh) : (activeRegion.name_en || activeRegion.en);
    return (
      <aside className={`inspector ${sheetPeek ? 'sheet-peek' : ''}`} aria-label={isZh ? '區域詳細資料' : 'Region inspector'}>
        <div
          className="sheet-handle"
          role="button"
          tabIndex={0}
          onClick={() => setSheetPeek((v) => !v)}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setSheetPeek((v) => !v)}
          aria-label={isZh ? '縮合或展開詳情面板' : 'Toggle sheet height'}
        />
        <div className="inspector-header" style={sheetPeek ? { padding: '8px 12px 10px' } : undefined}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="pill-btn" style={{ padding: '2px 8px', fontSize: 10 }}>
              {isZh ? `區域總覽 · ${memberCounties.length} 縣市` : `Region · ${memberCounties.length} Counties`}
            </span>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <button type="button" className="btn btn-sm mobile-peek-btn" onClick={() => setSheetPeek((v) => !v)}>
                {sheetPeek ? (isZh ? '展開' : 'Expand') : (isZh ? '🗺️ 睇地圖' : 'Map')}
              </button>
              <button type="button" className="btn btn-sm" onClick={onClose} style={{ padding: '2px 5px' }} aria-label={isZh ? '關閉' : 'Close'}>
                <X size={14} />
              </button>
            </div>
          </div>
          <h2 className="inspector-title" style={{ marginTop: 6 }}>
            {regName}
          </h2>
          <div className="inspector-subtitle">
            {isZh ? activeRegion.description_zh : activeRegion.description_en}
          </div>
        </div>

        <div className="inspector-body">
          <div className="stat-grid" style={{ marginBottom: 12 }}>
            <div className="stat-card">
              <div className="stat-label">{isZh ? '區域總人口' : 'Population'}</div>
              <div className="stat-value num">{totalPop > 0 ? `${(totalPop / 10000).toFixed(1)}萬` : '—'}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">{isZh ? '均溫 / AQI' : 'Temp / AQI'}</div>
              <div className="stat-value num">
                {avgTemp ? `${avgTemp}°` : '—'} / {avgAqi ?? '—'}
              </div>
            </div>
          </div>

          {onSimulateLocationHere && activeRegion.center && (
            <div className="inspector-actions" style={{ marginBottom: 12 }}>
              <button
                type="button"
                className="pill-btn"
                onClick={() => onSimulateLocationHere(activeRegion.center[0], activeRegion.center[1])}
              >
                <Crosshair size={14} /> {isZh ? '模擬定位至此區域中心' : 'Simulate GPS Here'}
              </button>
            </div>
          )}

          <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}>
            {isZh ? '轄下縣市（點擊查看詳情）' : 'Member Counties'}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {memberCounties.map((c) => {
              const aqiSt = getAqiBadgeStyle(c.liveAqi);
              return (
                <div
                  key={c.id}
                  className="child-row"
                  onClick={() => onSelectCounty?.(c.id)}
                >
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ fontSize: 13 }}>{isZh ? c.name_zh : c.name_en}</strong>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {c.countyCode || ''} {c.population ? `· ${(c.population / 10000).toFixed(1)}萬人` : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }} className="num">
                    <span style={{ fontSize: 12, fontWeight: 700 }}>{Number.isFinite(c.liveTemp) ? `${c.liveTemp}°` : '—'}</span>
                    {Number.isFinite(c.liveAqi) && (
                      <span
                        className="pill-btn"
                        style={{ padding: '1px 6px', fontSize: 10, background: aqiSt.dot, color: '#fff', borderColor: aqiSt.dot }}
                      >
                        AQI {c.liveAqi}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </aside>
    );
  }
  if (!county) return null;

  const region = REGIONS.find((r) => r.id === county.regionId);
  const inCompare = compareIds.includes(county.id);
  const aqiStyle = getAqiBadgeStyle(county.liveAqi);
  const cwaFcst = cityLive?.countyForecasts?.[county.countyCode];

  const hubs = URBAN_HUBS.filter((h) => h.countyId === county.id);
  const railPool = railTracks?.stations?.length ? railTracks.stations : RAIL_STATION_LIST;
  const stations = railPool.filter((s) => s.countyId === county.id).slice(0, 18);
  const reservoirs = TW_RESERVOIRS.filter((r) => r.countyId === county.id);
  const hospitals = TW_HOSPITALS.filter((h) => h.countyId === county.id);

  return (
    <aside className={`inspector ${sheetPeek ? 'sheet-peek' : ''}`} aria-label="County Inspector">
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
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: region?.color || '#0b5cab', fontWeight: 800 }}>
            <MapPin size={13} />
            {isZh ? region?.name_zh : region?.name_en} · {county.countyCode}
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

        <h2 className="inspector-title">{isZh ? county.name_zh : county.name_en}</h2>
        <div className="inspector-subtitle">{isZh ? county.name_en : county.name_zh}</div>

        <div className="inspector-actions">
          <button
            type="button"
            className={`btn btn-sm ${inCompare ? 'btn-primary' : ''}`}
            onClick={() => onToggleCompare?.(county.id)}
          >
            <GitCompareArrows size={12} />
            <span>{inCompare ? (isZh ? '已加入比較' : 'In Compare') : (isZh ? '加入比較' : 'Compare')}</span>
          </button>
          <button type="button" className="btn btn-sm" onClick={() => onOpenWeatherForCounty?.(county.id)}>
            <CloudSun size={12} />
            <span>{isZh ? '7日預報' : 'Forecast'}</span>
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onPlanJourneyTo?.({ zh: county.name_zh, lat: county.center[0], lng: county.center[1] })}
          >
            <Navigation size={12} />
            <span>{isZh ? '規劃車程' : 'Route'}</span>
          </button>
          {onSimulateLocationHere && county.center && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onSimulateLocationHere(county.center[0], county.center[1])}
            >
              <Crosshair size={12} />
              <span>{isZh ? '模擬定位至此' : 'Sim GPS'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="inspector-body">
        <div className="stat-grid" style={{ marginBottom: 12 }}>
          <div className="stat-card">
            <div className="stat-label">{isZh ? '即時氣溫 / 雨量' : 'Live Temp / Rain'}</div>
            <div className="stat-value num">
              {county.liveTemp != null ? `${county.liveTemp}°C` : '—'}
            </div>
            <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
              {isZh ? '雨量' : 'Rain'} {county.liveRainfall ?? 0} mm · {county.humidity ?? '—'}%
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-label">{isZh ? '空氣品質 AQI' : 'Air Quality'}</div>
            <div className="stat-value num" style={{ color: aqiStyle.color }}>
              {county.liveAqi ?? '—'} <span style={{ fontSize: 12 }}>{isZh ? aqiStyle.zh : aqiStyle.en}</span>
            </div>
            <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
              {isZh ? '周邊地震' : 'Nearby EQ'}: {county.liveEqCount ?? 0} {isZh ? '次' : ''}
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-label">{isZh ? '人口 / 面積' : 'Pop / Area'}</div>
            <div className="stat-value num" style={{ fontSize: 15 }}>
              {(county.population / 10000).toFixed(1)} 萬
            </div>
            <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
              {county.areaKm2} km² · {county.density.toLocaleString()}/km²
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-label">{isZh ? '均價 / 戶所得' : 'Price / Income'}</div>
            <div className="stat-value num" style={{ fontSize: 15 }}>
              {county.housingPriceWan} 萬/坪
            </div>
            <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
              所得 {county.medianIncome.toLocaleString()} 千元/戶
            </div>
          </div>
        </div>

        {cwaFcst && (
          <div className="stat-card" style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 11.5, fontWeight: 800, color: '#0b5cab', marginBottom: 4 }}>
              📢 {isZh ? '氣象署今日預報概要' : 'CWA Daily Forecast'}
            </div>
            <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 3 }}>{cwaFcst.title}</div>
            <div style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
              {cwaFcst.content?.[0]}
            </div>
          </div>
        )}

        {hubs.length > 0 && (
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 5 }}>
              {isZh ? '重點都會生活圈 / 科學園區' : 'Urban Hubs & Tech Parks'}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
              {hubs.map((h) => (
                <span key={h.id} className="pill-btn" style={{ fontSize: 11 }}>
                  {isZh ? h.name_zh : h.name_en} ({h.tag})
                </span>
              ))}
            </div>
          </div>
        )}

        {stations.length > 0 && (
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 5 }}>
              {isZh ? '主要軌道車站' : 'Key Rail Stations'}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {stations.map((s) => (
                <div
                  key={s.code}
                  className="child-row"
                  onClick={() => onSelectRailStation?.(s)}
                  style={{ cursor: 'pointer', justifyContent: 'space-between' }}
                >
                  <span style={{ fontWeight: 700, fontSize: 12 }}>{isZh ? s.name_zh : s.name_en}</span>
                  <span style={{ fontSize: 10.5, color: '#0b5cab' }}>{s.lines.join(' · ')}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {(reservoirs.length > 0 || hospitals.length > 0) && (
          <div className="stat-card" style={{ marginBottom: 12, fontSize: 11.5 }}>
            {reservoirs.length > 0 && (
              <div>💧 {isZh ? '境內水庫：' : 'Reservoirs: '}{reservoirs.map((r) => r.zh).join('、')}</div>
            )}
            {hospitals.length > 0 && (
              <div style={{ marginTop: 4 }}>🏥 {isZh ? '急救核心醫院：' : 'Hospitals: '}{hospitals.map((h) => h.zh).join('、')}</div>
            )}
          </div>
        )}

        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className="btn btn-sm" style={{ flex: 1 }} onClick={onOpenCompareView}>
            <GitCompareArrows size={12} />
            <span>{isZh ? '前往比較頁面' : 'Open Compare'}</span>
          </button>
          <button type="button" className="btn btn-sm" style={{ flex: 1 }} onClick={onOpenFinderView}>
            <Sparkles size={12} />
            <span>{isZh ? '宜居評分篩選' : 'Smart Finder'}</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
