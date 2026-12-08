import { useEffect, useMemo, useState } from 'react';
import { Compass, MapPin, Search, X } from 'lucide-react';
import { COUNTY_BY_ID } from '../data/twData';
import {
  ETC_CORRIDOR_CLASSES,
  ETC_GANTRY_GROUPS,
  ETC_RATE_PLANS,
  ETC_VEHICLE_CLASSES,
  HIGHWAY_CATS,
  TW_HIGHWAYS,
  computeEtcToll,
  evaluateHighwayLive,
} from '../data/twHighwaysData';

const ROUTE_PILLS = ['國道1號', '國道3號', '國道5號', '台61線', '台74線', '台9線'];

export default function HighwaysDrawer({
  lang,
  cityLive,
  etcGantriesData,
  etcGroupFilter = 'all',
  onSelectEtcGroup,
  overlays,
  onToggleEtcLayer,
  initialTab = 'corridors',
  onFocusHighway,
  onFocusEtcGantry,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [activeTab, setActiveTab] = useState(initialTab);
  const [catFilter, setCatFilter] = useState('all');
  const [routeFilter, setRouteFilter] = useState('');
  const [query, setQuery] = useState('');
  const [tollKm, setTollKm] = useState(120);
  const [vehicleType, setVehicleType] = useState('small');
  const [ratePlan, setRatePlan] = useState('standard');
  const [etag90, setEtag90] = useState(true);
  const [dirFilter, setDirFilter] = useState('all'); // 'all' | 'S' | 'N'
  const [gantryQuery, setGantryQuery] = useState('');
  const [sheetPeek, setSheetPeek] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab || 'corridors');
  }, [initialTab]);

  const enriched = useMemo(
    () => TW_HIGHWAYS.map((h) => ({ ...h, live: evaluateHighwayLive(h, cityLive) })),
    [cityLive]
  );

  const classCounts = useMemo(
    () => ({
      etc_tolled: enriched.filter((x) => x.etcClass === 'etc_tolled').length,
      etc_cross_free: enriched.filter((x) => x.etcClass === 'etc_cross_free').length,
      etc_prov_free: enriched.filter((x) => x.etcClass === 'etc_prov_free').length,
    }),
    [enriched]
  );

  const filteredCorridors = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enriched.filter((it) => {
      if (catFilter !== 'all') {
        if (['etc_tolled', 'etc_cross_free', 'etc_prov_free'].includes(catFilter)) {
          if (it.etcClass !== catFilter) return false;
        } else if (it.cat !== catFilter) {
          return false;
        }
      }
      if (routeFilter && !it.routeNum.includes(routeFilter.replace('線', ''))) return false;
      if (q) {
        const hay = `${it.zh} ${it.en} ${it.connectsZh} ${it.routeNum}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enriched, catFilter, routeFilter, query]);

  const allGantries = useMemo(() => etcGantriesData?.gantries || [], [etcGantriesData]);

  const filteredGantries = useMemo(() => {
    const q = gantryQuery.trim().toLowerCase();
    return allGantries.filter((g) => {
      if (etcGroupFilter !== 'all' && g.etcGroup !== etcGroupFilter) return false;
      if (dirFilter !== 'all' && g.dir !== dirFilter) return false;
      if (q) {
        const cName = COUNTY_BY_ID[g.countyId]?.name_zh || '';
        const hay = `${g.zh} ${g.en || ''} ${g.ref || ''} ${g.routeNum || ''} ${cName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allGantries, etcGroupFilter, dirFilter, gantryQuery]);

  const incidentCount = enriched.filter((x) => x.live.flowKey === 'incident').length;
  const congestedCount = enriched.filter((x) => x.live.flowKey === 'congested').length;
  const etcCalc = computeEtcToll(tollKm, vehicleType, ratePlan, etag90);

  return (
    <aside className={`inspector ${sheetPeek ? 'sheet-peek' : ''}`} aria-label="Taiwan Highways & ETC Status">
      <div className="sheet-handle" onClick={() => setSheetPeek((v) => !v)} />
      <div className="inspector-header" style={sheetPeek ? { padding: '8px 12px 10px' } : undefined}>
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#0b5cab', fontWeight: 800 }}>
            <Compass size={13} />
            {isZh ? `全台國道、快道與 ETC 分類 (${enriched.length})` : `Highways & ETC (${enriched.length})`}
          </span>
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
              {sheetPeek ? (isZh ? '展開 ▴' : 'Expand ▴') : (isZh ? '🗺️ 縮細睇地圖' : '🗺️ Map')}
            </button>
            <button type="button" className="btn btn-sm" onClick={onClose} style={{ padding: '2px 5px' }}>
              <X size={14} />
            </button>
          </div>
        </div>

        {!sheetPeek && (
          <>
            <h2 className="inspector-title" style={{ fontSize: 15 }}>
              {isZh ? '🛣️ 54 段實時路況 · 💳 官方 ETC 收費與門架' : '🛣️ 54 Live Corridors · 💳 ETC & Gantries'}
            </h2>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
              {isZh
                ? `🚨 ${incidentCount} 事故 · 🟠 ${congestedCount} 壅塞 · 門架 ${allGantries.length || '—'} 座`
                : `🚨 ${incidentCount} Incident · 🟠 ${congestedCount} Congested · ${allGantries.length || '—'} Gantries`}
            </div>

            <div className="segmented-control" style={{ gridTemplateColumns: 'repeat(2, 1fr)', marginTop: 8 }}>
              <button
                type="button"
                className={`seg-btn ${activeTab === 'corridors' ? 'active' : ''}`}
                onClick={() => setActiveTab('corridors')}
              >
                🛣️ {isZh ? `路況走廊 (${enriched.length})` : `Corridors (${enriched.length})`}
              </button>
              <button
                type="button"
                className={`seg-btn ${activeTab === 'etc' ? 'active' : ''}`}
                onClick={() => setActiveTab('etc')}
              >
                💳 {isZh ? 'ETC 分類與門架' : 'ETC & Gantries'}
              </button>
            </div>

            {activeTab === 'corridors' && (
              <>
                <div style={{ position: 'relative', marginTop: 8 }}>
                  <Search size={13} style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  <input
                    type="text"
                    className="search-input"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={isZh ? '搜尋國1、雪隧、橫向國道、台74、蘇花改…' : 'Search Freeway 1, N2/N4/N6, Xueshan…'}
                    style={{ paddingLeft: 28, fontSize: 12 }}
                  />
                </div>

                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 7 }}>
                  {HIGHWAY_CATS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className={`pill-btn ${catFilter === c.id ? 'active' : ''}`}
                      onClick={() => setCatFilter(c.id)}
                      style={{ fontSize: 10.5, padding: '2px 8px' }}
                    >
                      {isZh ? c.zh : c.en}
                    </button>
                  ))}
                </div>

                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 5 }}>
                  {ROUTE_PILLS.map((rp) => (
                    <button
                      key={rp}
                      type="button"
                      className={`pill-btn ${routeFilter === rp ? 'active' : ''}`}
                      onClick={() => setRouteFilter((cur) => (cur === rp ? '' : rp))}
                      style={{ fontSize: 10, padding: '2px 7px' }}
                    >
                      {rp}
                    </button>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>

      {!sheetPeek && activeTab === 'corridors' && (
        <div className="inspector-body" style={{ paddingTop: 10 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {filteredCorridors.map((item) => {
              const etcMeta = ETC_CORRIDOR_CLASSES[item.etcClass] || ETC_CORRIDOR_CLASSES.etc_prov_free;
              const estToll = item.etcClass === 'etc_tolled' && item.etcTollKm > 0
                ? computeEtcToll(item.etcTollKm, 'small', 'standard', true).rawNt
                : 0;
              return (
                <div
                  key={item.id}
                  className="child-row"
                  onClick={() => onFocusHighway?.(item)}
                  style={{ cursor: 'pointer', flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 6 }}>
                    <span style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--text-primary)' }}>
                      {isZh ? item.zh : item.en}
                    </span>
                    <span
                      style={{
                        background: item.live.color,
                        color: '#ffffff',
                        padding: '1px 7px',
                        borderRadius: 999,
                        fontSize: 10,
                        fontWeight: 800,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {isZh ? item.live.labelZh : item.live.labelEn} · {item.live.estSpeedKmh}km/h
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 6 }}>
                    <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                      {isZh ? item.connectsZh : item.connectsEn} · {item.lengthKm} km
                    </span>
                    <span
                      className="etc-pill"
                      style={{
                        background: etcMeta.bg,
                        color: etcMeta.color,
                        borderColor: etcMeta.border,
                      }}
                    >
                      {estToll > 0
                        ? `${isZh ? etcMeta.shortZh : etcMeta.en} · NT$${estToll}`
                        : isZh
                          ? etcMeta.shortZh
                          : etcMeta.en}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {!sheetPeek && activeTab === 'etc' && (
        <div className="inspector-body" style={{ paddingTop: 10, gap: 12 }}>
          {/* 1. Official ETC Network Classification Summary Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
            {[
              { id: 'etc_tolled', count: classCounts.etc_tolled, subZh: '國1・國3・國5', ...ETC_CORRIDOR_CLASSES.etc_tolled },
              { id: 'etc_cross_free', count: classCounts.etc_cross_free, subZh: '國2・4・6・8・10', ...ETC_CORRIDOR_CLASSES.etc_cross_free },
              { id: 'etc_prov_free', count: classCounts.etc_prov_free, subZh: '台61-88・山海橋', ...ETC_CORRIDOR_CLASSES.etc_prov_free },
            ].map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => {
                  setCatFilter(card.id);
                  setRouteFilter('');
                  setActiveTab('corridors');
                }}
                style={{
                  border: `1px solid ${card.border}`,
                  background: card.bg,
                  borderRadius: 8,
                  padding: '7px 6px',
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
                title={isZh ? '點擊切換至該分類路廊' : 'Filter corridors by class'}
              >
                <div style={{ fontSize: 10, fontWeight: 800, color: card.color }}>{isZh ? card.shortZh : card.en}</div>
                <div style={{ fontSize: 15, fontWeight: 900, color: '#0f172a', margin: '1px 0' }} className="num">
                  {card.count} {isZh ? '段' : ''}
                </div>
                <div style={{ fontSize: 9.5, color: '#475569' }}>{card.subZh}</div>
              </button>
            ))}
          </div>

          {/* 2. Official Vehicle Class + Rate Plan Toll Calculator */}
          <div className="stat-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: 12, fontWeight: 800, color: '#0f172a' }}>
                💳 {isZh ? '高公局官方 ETC 計程費率試算' : 'Official ETC Toll Calculator'}
              </span>
              <span className="num" style={{ fontSize: 13.5, fontWeight: 900, color: '#0b5cab' }}>
                {tollKm}km → NT${etcCalc.finalNt}
              </span>
            </div>

            <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 3 }}>
              {isZh ? '車種分類' : 'Vehicle Class'}
            </div>
            <div className="segmented-control" style={{ marginBottom: 7 }}>
              {Object.values(ETC_VEHICLE_CLASSES).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  className={`seg-btn ${vehicleType === v.id ? 'active' : ''}`}
                  onClick={() => setVehicleType(v.id)}
                  style={{ fontSize: 11, padding: '4px 3px' }}
                >
                  {isZh ? v.zh : v.en}
                </button>
              ))}
            </div>

            <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 3 }}>
              {isZh ? '計費費率方案' : 'Rate Plan'}
            </div>
            <div className="segmented-control" style={{ marginBottom: 7 }}>
              {Object.values(ETC_RATE_PLANS).map((rp) => (
                <button
                  key={rp.id}
                  type="button"
                  className={`seg-btn ${ratePlan === rp.id ? 'active' : ''}`}
                  onClick={() => setRatePlan(rp.id)}
                  style={{ fontSize: 10.5, padding: '4px 3px' }}
                >
                  {isZh ? rp.zh : rp.en}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-secondary)', marginBottom: 4 }}>
              <span>{isZh ? ETC_RATE_PLANS[ratePlan]?.subZh : ETC_RATE_PLANS[ratePlan]?.en}</span>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer', fontWeight: 700, color: '#0f766e' }}>
                <input
                  type="checkbox"
                  checked={etag90}
                  onChange={(e) => setEtag90(e.target.checked)}
                  style={{ accentColor: '#0f766e' }}
                />
                <span>{isZh ? 'eTag 9折' : 'eTag 10% Off'}</span>
              </label>
            </div>

            <input
              type="range"
              min={5}
              max={400}
              step={5}
              value={tollKm}
              onChange={(e) => setTollKm(Number(e.target.value))}
              style={{ width: '100%', accentColor: '#0b5cab' }}
            />

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: 'var(--text-muted)', marginTop: 3 }} className="num">
              <span>{isZh ? `標準 NT$${etcCalc.stdRate}/km` : `$${etcCalc.stdRate}/km`}</span>
              <span>{isZh ? `長途 NT$${etcCalc.longRate}/km` : `>${200}k $${etcCalc.longRate}`}</span>
              <span>{isZh ? `未折 NT$${etcCalc.afterFree20Nt}` : `Base $${etcCalc.afterFree20Nt}`}</span>
            </div>
          </div>

          {/* 3. OSM Real ETC Gantries Classification & Map Layer Controls */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ fontSize: 12, fontWeight: 800, color: '#0f172a' }}>
                📡 {isZh ? `全台 ETC 感應門架 (${filteredGantries.length})` : `ETC Gantries (${filteredGantries.length})`}
              </span>
              <button
                type="button"
                className={`pill-btn ${overlays?.etc_gantries ? 'active' : ''}`}
                onClick={onToggleEtcLayer}
                style={{ fontSize: 10.5, padding: '2px 8px' }}
              >
                <MapPin size={10} />
                <span>{overlays?.etc_gantries ? (isZh ? '地圖已顯示' : 'Layer ON') : (isZh ? '顯示門架圖層' : 'Show Gantries')}</span>
              </button>
            </div>

            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 6 }}>
              {Object.values(ETC_GANTRY_GROUPS).map((grp) => (
                <button
                  key={grp.id}
                  type="button"
                  className={`pill-btn ${etcGroupFilter === grp.id ? 'active' : ''}`}
                  onClick={() => onSelectEtcGroup?.(grp.id)}
                  style={{ fontSize: 10.5, padding: '2px 7px' }}
                >
                  {isZh ? grp.shortZh : grp.en}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 5, alignItems: 'center', marginBottom: 7 }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <Search size={12} style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  className="search-input"
                  value={gantryQuery}
                  onChange={(e) => setGantryQuery(e.target.value)}
                  placeholder={isZh ? '搜尋門架名稱、編號 01F / 03F / 縣市…' : 'Search gantry, ref 01F…'}
                  style={{ paddingLeft: 25, fontSize: 11.5, paddingTop: 5, paddingBottom: 5 }}
                />
              </div>
              <div style={{ display: 'flex', gap: 3 }}>
                {[
                  { id: 'all', zh: '雙向' },
                  { id: 'S', zh: '南下' },
                  { id: 'N', zh: '北上' },
                ].map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    className={`pill-btn ${dirFilter === d.id ? 'active' : ''}`}
                    onClick={() => setDirFilter(d.id)}
                    style={{ fontSize: 10, padding: '3px 7px' }}
                  >
                    {d.zh}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {filteredGantries.slice(0, 60).map((g) => {
                const grpMeta = ETC_GANTRY_GROUPS[g.etcGroup] || ETC_GANTRY_GROUPS.n1;
                const activeFee = vehicleType === 'trailer' ? g.trailerFeeNt : vehicleType === 'large' ? g.largeFeeNt : g.smallFeeNt;
                const dispFee = etag90 ? (Number(activeFee || 0) * 0.9).toFixed(1) : activeFee;
                return (
                  <div
                    key={g.id}
                    className="child-row"
                    onClick={() => onFocusEtcGantry?.(g)}
                    style={{ cursor: 'pointer', flexDirection: 'column', alignItems: 'flex-start', gap: 3, padding: '7px 10px' }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 6 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 800 }}>
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: grpMeta.color, flexShrink: 0 }} />
                        <span>{isZh ? g.zh : g.en || g.zh}</span>
                      </span>
                      <span className="num" style={{ fontSize: 11, fontWeight: 800, color: '#0b5cab', whiteSpace: 'nowrap' }}>
                        NT${dispFee}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', fontSize: 10.5, color: 'var(--text-muted)' }}>
                      <span className="num">
                        {g.ref} · {g.dirZh} {g.km != null ? `· ${g.km}K` : ''}
                      </span>
                      <span>{COUNTY_BY_ID[g.countyId]?.name_zh || grpMeta.shortZh}</span>
                    </div>
                  </div>
                );
              })}
              {filteredGantries.length > 60 && (
                <div style={{ fontSize: 11, textAlign: 'center', color: 'var(--text-muted)', padding: '4px 0' }}>
                  {isZh ? `僅顯示前 60 筆，請輸入關鍵字縮小範圍 (共 ${filteredGantries.length} 座)` : `Showing top 60 of ${filteredGantries.length}`}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
