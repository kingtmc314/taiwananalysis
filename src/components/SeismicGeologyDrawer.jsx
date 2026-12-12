import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Compass,
  Crosshair,
  Layers,
  Mountain,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import { COUNTIES } from '../data/twData';
import {
  COUNTY_SEISMIC_HAZARD,
  GEOLOGY_GROUP_BY_ID,
  GEOLOGY_GROUPS,
  GSMMA_POLICY_NOTE,
  TEM_BLIND_AND_OFFSHORE_STRUCTURES,
  TEM_MULTI_FAULT_SCENARIOS,
  TEM_NATIONAL_PROBS,
  TEM_REGIONAL_PROBS_50YR,
  TW_ACTIVE_FAULTS_INDEX,
  findNearestActiveFaults,
  getFaultHorizonLabel,
  getFaultHorizonProb,
  getFaultProbColor,
  getSeismicHazardColor,
} from '../data/twSeismicHazardData';

export default function SeismicGeologyDrawer({
  lang,
  initialTab = 'faults',
  tabTick = 0,
  faultsGeo,
  geologyGeo,
  overlays,
  onToggleOverlay,
  seismicHorizon = 50,
  onChangeSeismicHorizon,
  selectedFaultId,
  onSelectFault,
  geologyGroupFilter = 'all',
  onChangeGeologyGroupFilter,
  selectedGeologyFeature,
  userLocation,
  onFocusLocation,
  onFocusCounty,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [tab, setTab] = useState(initialTab);
  const [sheetPeek, setSheetPeek] = useState(false);
  const [query, setQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState('all');
  const [sortBy, setSortBy] = useState('prob'); // 'prob' | 'mw' | 'no'

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab, tabTick]);

  // Merge richGeoJSON properties with static 36-fault index so details always render smoothly
  const faultsList = useMemo(() => {
    const richById = {};
    (faultsGeo?.features || []).forEach((f) => {
      if (f?.properties?.id) richById[f.properties.id] = f.properties;
    });
    return TW_ACTIVE_FAULTS_INDEX.map((item) => ({
      ...item,
      ...(richById[item.id] || {}),
    }));
  }, [faultsGeo]);

  const selectedFault = useMemo(
    () => faultsList.find((f) => f.id === selectedFaultId) || null,
    [faultsList, selectedFaultId]
  );

  const filteredFaults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const arr = faultsList.filter((f) => {
      if (regionFilter !== 'all' && f.region !== regionFilter) return false;
      if (q) {
        const hay = `${f.faultNo} ${f.nameZh} ${f.nameEn} ${f.countiesZh} ${f.faultTypeZh} ${f.temSystemZh || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...arr].sort((a, b) => {
      if (sortBy === 'mw') {
        return (b.mw ?? -1) - (a.mw ?? -1) || a.faultNo - b.faultNo;
      }
      if (sortBy === 'no') {
        return a.faultNo - b.faultNo;
      }
      const pa = getFaultHorizonProb(a, seismicHorizon);
      const pb = getFaultHorizonProb(b, seismicHorizon);
      const na = pa === null || pa === undefined ? -1 : Number(pa);
      const nb = pb === null || pb === undefined ? -1 : Number(pb);
      return nb - na || (b.mw ?? -1) - (a.mw ?? -1) || a.faultNo - b.faultNo;
    });
  }, [faultsList, regionFilter, query, sortBy, seismicHorizon]);

  const countyHazardRanked = useMemo(() => {
    return COUNTIES.map((c) => ({
      ...c,
      ...(COUNTY_SEISMIC_HAZARD[c.id] || { int6WeakProb50: 0, int6WeakRangeZh: '—', hazardTier: 'low', tierZh: '—' }),
    })).sort((a, b) => b.int6WeakProb50 - a.int6WeakProb50);
  }, []);

  const nearestToUser = useMemo(() => {
    if (!userLocation || !Number.isFinite(userLocation.lat) || !Number.isFinite(userLocation.lng)) return [];
    return findNearestActiveFaults(userLocation.lat, userLocation.lng, 3);
  }, [userLocation]);

  const natProb = TEM_NATIONAL_PROBS[seismicHorizon] || TEM_NATIONAL_PROBS[50];
  const geoGroupCounts = geologyGeo?.metadata?.groups || {};
  const totalGeoPolygons = geologyGeo?.features?.length || 1331;

  return (
    <aside className={`inspector ${sheetPeek ? 'sheet-peek' : ''}`} aria-label="Taiwan Geology, Active Faults & Seismic Probability">
      <div
        className="sheet-handle"
        role="button"
        tabIndex={0}
        onClick={() => setSheetPeek((v) => !v)}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setSheetPeek((v) => !v)}
        aria-label={isZh ? '縮合或展開面板' : 'Toggle panel height'}
      />

      <div className="inspector-header" style={sheetPeek ? { padding: '8px 12px 10px' } : undefined}>
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#9f1239', fontWeight: 800 }}>
            <Mountain size={13} />
            {isZh ? '台灣地質・活動斷層與發震機率' : 'Taiwan Geology, Faults & Quake Prob'}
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
              {sheetPeek ? (isZh ? '展開 ▴' : 'Expand ▴') : (isZh ? '收合地圖' : '🗺️ Map')}
            </button>
            <button type="button" className="btn btn-sm" onClick={onClose} style={{ padding: '2px 5px' }}>
              <X size={14} />
            </button>
          </div>
        </div>

        {/* 3 Main Tabs */}
        <div style={{ display: 'flex', gap: 5, marginTop: 8, flexWrap: 'wrap' }}>
          {[
            { id: 'faults', zh: '活動斷層 (36)', en: 'Faults (36)' },
            { id: 'probability', zh: '未來發震機率 (TEM)', en: 'Quake Prob (TEM)' },
            { id: 'geology', zh: '台灣地質圖', en: 'Geology Map' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              className={`pill-btn ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
              style={{ fontSize: 11, padding: '4px 10px', fontWeight: 700 }}
            >
              {isZh ? t.zh : t.en}
            </button>
          ))}
        </div>
      </div>

      {!sheetPeek && (
        <div className="inspector-body">
          {/* Quick 3-Overlay Toggle Bar */}
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            {[
              { key: 'active_faults', zh: '36 條活動斷層', en: '36 Faults', color: '#dc2626' },
              { key: 'seismic_hazard', zh: '震度 6 弱潛勢', en: 'Intensity 6- Hazard', color: '#c026d3' },
              { key: 'geology', zh: '1:25萬地質圖', en: '1:250K Geology', color: '#d97706' },
            ].map((ov) => {
              const on = Boolean(overlays?.[ov.key]);
              return (
                <button
                  key={ov.key}
                  type="button"
                  className="pill-btn"
                  onClick={() => onToggleOverlay?.(ov.key)}
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '3px 9px',
                    background: on ? ov.color : '#f8fafc',
                    color: on ? '#ffffff' : '#334155',
                    borderColor: on ? ov.color : '#cbd5e1',
                  }}
                >
                  <Layers size={11} />
                  <span>{isZh ? ov.zh : ov.en}</span>
                  <span>{on ? '✓' : '+'}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: 36 OFFICIAL ACTIVE FAULTS */}
          {tab === 'faults' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {/* Official GSMMA 2025-10 Unified Policy Notice */}
              <div
                className="stat-card"
                style={{ background: '#fff1f2', borderColor: '#fecdd3', padding: '9px 11px' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 800, color: '#9f1239' }}>
                  <ShieldAlert size={13} />
                  <span>{isZh ? 'GSMMA 2025/10 最新修訂：不再區分第一／二類' : 'GSMMA Oct 2025 Standard: Unified Active Faults'}</span>
                </div>
                <div style={{ fontSize: 11, color: '#475569', marginTop: 4, lineHeight: 1.45 }}>
                  {isZh ? GSMMA_POLICY_NOTE.zh : GSMMA_POLICY_NOTE.en}
                </div>
              </div>

              {/* Horizon Switcher + Search + Sort */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
                    {isZh ? '發震時間窗：' : 'Horizon:'}
                  </span>
                  {[20, 30, 50].map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      className={`pill-btn ${seismicHorizon === yr ? 'active' : ''}`}
                      onClick={() => onChangeSeismicHorizon?.(yr)}
                      style={{ fontSize: 11, padding: '2px 8px', fontWeight: 800 }}
                    >
                      {yr}{isZh ? '年' : 'y'}
                    </button>
                  ))}
                </div>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="pill-btn"
                  aria-label="Sort faults"
                  style={{ fontSize: 11, padding: '2px 8px', background: '#ffffff' }}
                >
                  <option value="prob">{isZh ? '依發震機率排序' : 'Sort: Prob'}</option>
                  <option value="mw">{isZh ? '依預估規模 Mw' : 'Sort: Mw'}</option>
                  <option value="no">{isZh ? '依官方編號 #1–36' : 'Sort: #1–36'}</option>
                </select>
              </div>

              {/* Search & Region Filter */}
              <div className="search-wrap">
                <Search size={13} className="search-icon" />
                <input
                  type="text"
                  className="search-input"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={isZh ? '搜尋斷層名稱、縣市或性質（如米崙、初鄉、台南）…' : 'Search fault, county, type…'}
                  style={{ fontSize: 12 }}
                />
              </div>

              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                {[
                  { id: 'all', zh: '全臺 36' },
                  { id: 'north', zh: '北部 (4)' },
                  { id: 'central', zh: '中部 (9)' },
                  { id: 'south', zh: '南部 (15)' },
                  { id: 'east', zh: '東部 (8)' },
                ].map((rf) => (
                  <button
                    key={rf.id}
                    type="button"
                    className={`pill-btn ${regionFilter === rf.id ? 'active' : ''}`}
                    onClick={() => setRegionFilter(rf.id)}
                    style={{ fontSize: 10.5, padding: '2px 8px' }}
                  >
                    {rf.zh}
                  </button>
                ))}
              </div>

              {/* Expanded Selected Fault Card */}
              {selectedFault && (
                <div
                  className="stat-card"
                  style={{
                    borderColor: getFaultProbColor(getFaultHorizonProb(selectedFault, seismicHorizon)),
                    borderWidth: 1.5,
                    background: '#fffaf8',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                        <span
                          className="num"
                          style={{
                            fontSize: 10.5,
                            fontWeight: 800,
                            padding: '1px 6px',
                            borderRadius: 6,
                            background: '#0f172a',
                            color: '#ffffff',
                          }}
                        >
                          #{selectedFault.faultNo}
                        </span>
                        <span style={{ fontSize: 15, fontWeight: 800, color: '#0f172a' }}>
                          {isZh ? selectedFault.nameZh : selectedFault.nameEn}
                        </span>
                        {selectedFault.isNew2021 && (
                          <span
                            style={{
                              fontSize: 9.5,
                              fontWeight: 800,
                              padding: '1px 6px',
                              borderRadius: 999,
                              background: '#fef3c7',
                              color: '#b45309',
                              border: '1px solid #fcd34d',
                            }}
                          >
                            2021新增
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                        {selectedFault.countiesZh} · {selectedFault.faultTypeZh}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => onSelectFault?.(selectedFault)}
                      style={{ fontSize: 11, padding: '3px 8px', whiteSpace: 'nowrap' }}
                    >
                      <Crosshair size={11} />
                      <span>{isZh ? '聚焦地圖' : 'Focus'}</span>
                    </button>
                  </div>

                  {/* 20 / 30 / 50-Year Rupture Probability Bars */}
                  <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 5 }}>
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#334155' }}>
                      {isZh ? 'TEM PSHA2020 未來發震機率：' : 'TEM PSHA2020 Rupture Probabilities:'}
                    </div>
                    {[20, 30, 50].map((yr) => {
                      const pVal = getFaultHorizonProb(selectedFault, yr);
                      const pLabel = getFaultHorizonLabel(selectedFault, yr);
                      const col = getFaultProbColor(pVal);
                      const widthPct = pVal == null ? 0 : Math.min(100, Math.max(4, Number(pVal)));
                      return (
                        <div key={yr} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span className="num" style={{ fontSize: 11, fontWeight: 700, width: 38, color: '#475569' }}>
                            {yr}年
                          </span>
                          <div style={{ flex: 1, height: 8, background: '#e2e8f0', borderRadius: 999, overflow: 'hidden' }}>
                            <div
                              style={{
                                width: `${widthPct}%`,
                                height: '100%',
                                background: col,
                                borderRadius: 999,
                                transition: 'width 0.25s ease',
                              }}
                            />
                          </div>
                          <span
                            className="num"
                            style={{
                              fontSize: 11.5,
                              fontWeight: 800,
                              color: col,
                              minWidth: 48,
                              textAlign: 'right',
                            }}
                          >
                            {pLabel}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Physical Fault Parameters Grid */}
                  <div className="stat-grid" style={{ marginTop: 10 }}>
                    <div style={{ background: '#ffffff', padding: '6px 8px', borderRadius: 6, border: '1px solid var(--border-light)' }}>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{isZh ? '特徵地震規模' : 'Char. Mw'}</div>
                      <div className="num" style={{ fontSize: 13.5, fontWeight: 800, color: '#b91c1c' }}>
                        {selectedFault.mw != null ? `Mw ${selectedFault.mw}` : '—'}
                      </div>
                    </div>
                    <div style={{ background: '#ffffff', padding: '6px 8px', borderRadius: 6, border: '1px solid var(--border-light)' }}>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{isZh ? '官方斷層長度' : 'Length'}</div>
                      <div className="num" style={{ fontSize: 13.5, fontWeight: 800 }}>
                        {selectedFault.lengthKm} km
                      </div>
                    </div>
                    <div style={{ background: '#ffffff', padding: '6px 8px', borderRadius: 6, border: '1px solid var(--border-light)' }}>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{isZh ? '年平均滑移率' : 'Slip Rate'}</div>
                      <div className="num" style={{ fontSize: 13.5, fontWeight: 800 }}>
                        {selectedFault.slipRateMmYr != null ? `${selectedFault.slipRateMmYr} mm/yr` : '—'}
                      </div>
                    </div>
                    <div style={{ background: '#ffffff', padding: '6px 8px', borderRadius: 6, border: '1px solid var(--border-light)' }}>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{isZh ? '再現週期 / 模型' : 'Recurrence'}</div>
                      <div className="num" style={{ fontSize: 12.5, fontWeight: 800 }}>
                        {selectedFault.recurrenceYr ? `${selectedFault.recurrenceYr}年` : '—'} · {selectedFault.probModel}
                      </div>
                    </div>
                  </div>

                  {selectedFault.summaryZh && (
                    <div style={{ fontSize: 11.5, color: '#334155', marginTop: 8, lineHeight: 1.48 }}>
                      {selectedFault.summaryZh}
                    </div>
                  )}
                  {selectedFault.lastRuptureZh && (
                    <div style={{ fontSize: 11, color: '#7c2d12', marginTop: 5 }}>
                      <b>{isZh ? '近期活動：' : 'Last Activity: '}</b>
                      {selectedFault.lastRuptureZh}
                    </div>
                  )}
                  {selectedFault.probNoteZh && (
                    <div style={{ fontSize: 11, color: '#475569', marginTop: 4, lineHeight: 1.4 }}>
                      <b>{isZh ? '模型說明：' : 'Model Note: '}</b>
                      {selectedFault.probNoteZh}
                    </div>
                  )}
                </div>
              )}

              {/* Scrollable Faults List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {filteredFaults.map((f) => {
                  const active = f.id === selectedFaultId;
                  const hProb = getFaultHorizonProb(f, seismicHorizon);
                  const hLabel = getFaultHorizonLabel(f, seismicHorizon);
                  const col = getFaultProbColor(hProb);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      className="child-row"
                      onClick={() => onSelectFault?.(f)}
                      style={{
                        borderColor: active ? col : undefined,
                        background: active ? '#fff1f2' : undefined,
                        padding: '8px 10px',
                      }}
                    >
                      <div style={{ minWidth: 0, textAlign: 'left' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                          <span className="num" style={{ fontSize: 10.5, fontWeight: 800, color: '#64748b' }}>
                            #{f.faultNo}
                          </span>
                          <span style={{ fontSize: 13, fontWeight: 800, color: '#0f172a' }}>
                            {isZh ? f.nameZh : f.nameEn}
                          </span>
                          {f.isNew2021 && (
                            <span style={{ fontSize: 9, fontWeight: 800, padding: '0 5px', borderRadius: 999, background: '#fef3c7', color: '#b45309' }}>
                              2021新
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                          {f.countiesZh} · {f.faultTypeZh} · {f.lengthKm}km {f.mw ? `· Mw ${f.mw}` : ''}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <span
                          className="num"
                          style={{
                            display: 'inline-block',
                            fontSize: 11.5,
                            fontWeight: 800,
                            padding: '2px 8px',
                            borderRadius: 999,
                            background: col,
                            color: '#ffffff',
                          }}
                        >
                          {hLabel}
                        </span>
                        <div style={{ fontSize: 9.5, color: '#64748b', marginTop: 2 }}>
                          {seismicHorizon}年機率
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: TEM PSHA2020 FUTURE EARTHQUAKE PROBABILITIES */}
          {tab === 'probability' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
              {/* National Horizon Selector & Hero Probabilities */}
              <div className="stat-card" style={{ background: 'linear-gradient(135deg, #fff1f2 0%, #eff6ff 100%)', borderColor: '#fecdd3' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 12, fontWeight: 800, color: '#9f1239', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Activity size={13} />
                    {isZh ? `全臺未來 ${seismicHorizon} 年孕震發震機率` : `All-Taiwan ${seismicHorizon}-Yr Rupture Probability`}
                  </span>
                  <div style={{ display: 'flex', gap: 4 }}>
                    {[20, 30, 50].map((yr) => (
                      <button
                        key={yr}
                        type="button"
                        className={`pill-btn ${seismicHorizon === yr ? 'active' : ''}`}
                        onClick={() => onChangeSeismicHorizon?.(yr)}
                        style={{ fontSize: 10.5, padding: '2px 7px', fontWeight: 800 }}
                      >
                        {yr}年
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginTop: 8 }}>
                  {[
                    { label: 'M ≥ 6.5', val: `${natProb.m65}%`, col: '#991b1b' },
                    { label: 'M ≥ 6.7', val: `${natProb.m67}%`, col: '#c026d3' },
                    { label: 'M ≥ 7.0', val: `${natProb.m70}%`, col: '#ea580c' },
                  ].map((k) => (
                    <div
                      key={k.label}
                      style={{
                        background: '#ffffff',
                        border: '1px solid #e2e8f0',
                        borderRadius: 8,
                        padding: '7px 6px',
                        textAlign: 'center',
                      }}
                    >
                      <div style={{ fontSize: 10.5, fontWeight: 700, color: '#475569' }}>{k.label}</div>
                      <div className="num" style={{ fontSize: 18, fontWeight: 900, color: k.col, marginTop: 1 }}>
                        {k.val}
                      </div>
                    </div>
                  ))}
                </div>
                <div style={{ fontSize: 10, color: '#64748b', marginTop: 6 }}>
                  {isZh ? '依據台灣地震模型 TEM PSHA2020 (Chan et al., 2020) 44 條淺層孕震構造統計' : 'Source: TEM PSHA2020 (Chan et al., 2020)'}
                </div>
              </div>

              {/* Nearest Faults to User GPS (if available) */}
              {nearestToUser.length > 0 && (
                <div className="stat-card" style={{ borderColor: '#bfdbfe', background: '#f8fafc' }}>
                  <div style={{ fontSize: 11.5, fontWeight: 800, color: '#0b5cab', marginBottom: 6 }}>
                    📍 {isZh ? '距離您目前位置最近的活動斷層' : 'Nearest Active Faults to Your Location'}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    {nearestToUser.map((nf) => (
                      <button
                        key={nf.id}
                        type="button"
                        className="child-row"
                        onClick={() => {
                          onSelectFault?.(nf);
                          setTab('faults');
                        }}
                        style={{ padding: '6px 9px' }}
                      >
                        <span style={{ fontWeight: 700, fontSize: 12 }}>
                          #{nf.faultNo} {nf.nameZh} ({nf.prob50Label})
                        </span>
                        <span className="num" style={{ fontSize: 11.5, fontWeight: 800, color: '#dc2626' }}>
                          {nf.distKm.toFixed(1)} km
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 4 Regions 50-Year Rupture Probability */}
              <div>
                <div style={{ fontSize: 12, fontWeight: 800, color: '#0f172a', marginBottom: 6 }}>
                  {isZh ? '北 / 中 / 南 / 東 四區未來 50 年強震機率 (TEM)' : 'Regional 50-Yr Probabilities'}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 7 }}>
                  {TEM_REGIONAL_PROBS_50YR.map((reg) => (
                    <div
                      key={reg.id}
                      className="stat-card"
                      style={{ padding: '8px 9px', borderLeft: `3.5px solid ${reg.color}` }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: 12.5, fontWeight: 800, color: reg.color }}>{reg.zh}</span>
                        <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{reg.structuresCount}構造</span>
                      </div>
                      <div className="num" style={{ fontSize: 11.5, fontWeight: 800, marginTop: 4, color: '#0f172a' }}>
                        M&gt;6.5: {reg.m65}% · M&gt;7.0: {reg.m70}%
                      </div>
                      <div style={{ fontSize: 10, color: '#64748b', marginTop: 3, lineHeight: 1.35 }}>
                        {reg.keyFaultsZh}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 22 Counties Intensity 6-Weak 50-Yr Probability */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ fontSize: 12, fontWeight: 800, color: '#0f172a' }}>
                    {isZh ? '22 縣市未來 50 年遭遇「震度 6 弱」機率' : '22 Counties 50-Yr Intensity 6-Weak Prob'}
                  </span>
                  <button
                    type="button"
                    className="pill-btn"
                    onClick={() => !overlays?.seismic_hazard && onToggleOverlay?.('seismic_hazard')}
                    style={{ fontSize: 10, padding: '2px 7px' }}
                  >
                    {overlays?.seismic_hazard ? (isZh ? '已顯示地圖' : 'On Map') : (isZh ? '在地圖顯示' : 'Show Layer')}
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {countyHazardRanked.map((c) => {
                    const col = getSeismicHazardColor(c.int6WeakProb50);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        className="child-row"
                        onClick={() => {
                          if (!overlays?.seismic_hazard) onToggleOverlay?.('seismic_hazard');
                          onFocusCounty?.(c.id);
                        }}
                        style={{ padding: '7px 10px' }}
                      >
                        <div style={{ minWidth: 0, textAlign: 'left' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span
                              style={{
                                width: 10,
                                height: 10,
                                borderRadius: 3,
                                background: col,
                                border: '1px solid rgba(15,23,42,0.2)',
                                flexShrink: 0,
                              }}
                            />
                            <span style={{ fontSize: 12.5, fontWeight: 800 }}>{c.name_zh}</span>
                            <span style={{ fontSize: 10, fontWeight: 700, color: '#64748b' }}>· {c.tierZh}</span>
                          </div>
                          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {c.dominantFaultsZh}
                          </div>
                        </div>
                        <span className="num" style={{ fontSize: 12, fontWeight: 800, color: '#b91c1c', flexShrink: 0 }}>
                          {c.int6WeakRangeZh}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Blind & Offshore Structures */}
              <div>
                <div style={{ fontSize: 12, fontWeight: 800, color: '#0f172a', marginBottom: 6 }}>
                  {isZh ? 'TEM 重要盲斷層與近海孕震構造' : 'TEM Blind & Offshore Structures'}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {TEM_BLIND_AND_OFFSHORE_STRUCTURES.map((st) => {
                    const val = seismicHorizon === 20 ? st.prob20 : seismicHorizon === 30 ? st.prob30 : st.prob50;
                    const col = getFaultProbColor(val);
                    return (
                      <button
                        key={st.temId}
                        type="button"
                        className="child-row"
                        onClick={() => onFocusLocation?.(st.center[0], st.center[1], 11)}
                        style={{ padding: '7px 10px' }}
                      >
                        <div style={{ minWidth: 0, textAlign: 'left' }}>
                          <div style={{ fontSize: 12.5, fontWeight: 800 }}>
                            #{st.temId} {st.nameZh}{' '}
                            <span style={{ fontSize: 10.5, fontWeight: 600, color: '#64748b' }}>
                              (Mw {st.mw})
                            </span>
                          </div>
                          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 1 }}>
                            {st.countiesZh} · {st.typeZh}
                          </div>
                        </div>
                        <span
                          className="num"
                          style={{
                            fontSize: 11.5,
                            fontWeight: 800,
                            padding: '2px 8px',
                            borderRadius: 999,
                            background: col,
                            color: '#ffffff',
                            flexShrink: 0,
                          }}
                        >
                          {val}%
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Multi-Fault Composite Ruptures */}
              <div className="stat-card" style={{ background: '#f8fafc' }}>
                <div style={{ fontSize: 11.5, fontWeight: 800, color: '#334155', marginBottom: 6 }}>
                  <AlertTriangle size={12} style={{ verticalAlign: 'middle', marginRight: 4, color: '#d97706' }} />
                  {isZh ? `複合斷層聯合破裂機率（${seismicHorizon}年）` : `Multi-Fault Ruptures (${seismicHorizon}y)`}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {TEM_MULTI_FAULT_SCENARIOS.map((sc) => {
                    const val =
                      seismicHorizon === 20
                        ? sc.label20 || `${sc.prob20}%`
                        : seismicHorizon === 30
                          ? sc.label30 || `${sc.prob30}%`
                          : sc.label50 || `${sc.prob50}%`;
                    return (
                      <div
                        key={sc.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          fontSize: 11,
                          padding: '3px 0',
                          borderBottom: '1px dashed #e2e8f0',
                        }}
                      >
                        <span style={{ fontWeight: 600, color: '#334155' }}>
                          {sc.nameZh} <span className="num" style={{ color: '#64748b' }}>(Mw {sc.mw})</span>
                        </span>
                        <b className="num" style={{ color: '#dc2626' }}>{val}</b>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: TAIWAN GEOLOGY MAP & SITE EFFECTS */}
          {tab === 'geology' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="stat-card" style={{ background: '#fffbeb', borderColor: '#fde68a' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 800, color: '#92400e' }}>
                      🗺️ {isZh ? '經濟部 1:25 萬台灣地質圖' : 'GSMMA 1:250K Geological Map'}
                    </div>
                    <div className="num" style={{ fontSize: 11, color: '#78350f', marginTop: 2 }}>
                      {isZh ? `全臺 ${totalGeoPolygons.toLocaleString()} 個岩層與沉積多邊形` : `${totalGeoPolygons.toLocaleString()} rock units`}
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`btn btn-sm ${overlays?.geology ? 'btn-primary' : ''}`}
                    onClick={() => onToggleOverlay?.('geology')}
                  >
                    {overlays?.geology ? (isZh ? '顯示中 ✓' : 'Visible ✓') : (isZh ? '開啟地質圖' : 'Show Geology')}
                  </button>
                </div>
              </div>

              {/* Clicked Stratum Detail */}
              {selectedGeologyFeature && (() => {
                const gInfo = GEOLOGY_GROUP_BY_ID[selectedGeologyFeature.grp] || GEOLOGY_GROUPS[0];
                return (
                  <div className="stat-card" style={{ borderColor: gInfo.borderColor, borderWidth: 1.5, background: '#ffffff' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <span
                        style={{
                          fontSize: 10.5,
                          fontWeight: 800,
                          padding: '2px 7px',
                          borderRadius: 6,
                          background: gInfo.color,
                          color: '#0f172a',
                          border: `1px solid ${gInfo.borderColor}`,
                        }}
                      >
                        {selectedGeologyFeature.abbrev || selectedGeologyFeature.code} · {gInfo.zh}
                      </span>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>
                        {selectedGeologyFeature.time}
                      </span>
                    </div>
                    <div style={{ fontSize: 15, fontWeight: 800, marginTop: 6, color: '#0f172a' }}>
                      {selectedGeologyFeature.name}
                    </div>
                    <div style={{ fontSize: 12, color: '#334155', marginTop: 3 }}>
                      <b>{isZh ? '主要岩性：' : 'Lithology: '}</b>
                      {selectedGeologyFeature.note}
                    </div>
                    <div style={{ fontSize: 11.5, color: '#475569', marginTop: 5, lineHeight: 1.45, background: '#f8fafc', padding: '6px 8px', borderRadius: 6 }}>
                      <b>{isZh ? '地震場址效應：' : 'Seismic Site Response: '}</b>
                      {gInfo.siteEffectZh}
                    </div>
                  </div>
                );
              })()}

              {/* 8 Geological Groups Interactive Filter */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ fontSize: 12, fontWeight: 800, color: '#0f172a' }}>
                    {isZh ? '8 大地質分區（點擊可篩選地圖岩層）' : '8 Geological Units (Click to Filter)'}
                  </span>
                  {geologyGroupFilter !== 'all' && (
                    <button
                      type="button"
                      className="pill-btn"
                      onClick={() => onChangeGeologyGroupFilter?.('all')}
                      style={{ fontSize: 10.5, padding: '2px 7px', color: '#dc2626', borderColor: '#fecaca' }}
                    >
                      {isZh ? '顯示全部岩層 ✕' : 'Reset Filter ✕'}
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {GEOLOGY_GROUPS.map((g) => {
                    const active = geologyGroupFilter === g.id;
                    const cnt = geoGroupCounts[g.id];
                    return (
                      <button
                        key={g.id}
                        type="button"
                        className="child-row"
                        onClick={() => {
                          if (!overlays?.geology) onToggleOverlay?.('geology');
                          onChangeGeologyGroupFilter?.(active ? 'all' : g.id);
                        }}
                        style={{
                          flexDirection: 'column',
                          alignItems: 'flex-start',
                          gap: 4,
                          padding: '8px 10px',
                          borderColor: active ? g.borderColor : undefined,
                          background: active ? '#fffbeb' : undefined,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                            <span
                              style={{
                                width: 14,
                                height: 14,
                                borderRadius: 4,
                                background: g.color,
                                border: `1.5px solid ${g.borderColor}`,
                                flexShrink: 0,
                              }}
                            />
                            <span style={{ fontSize: 13, fontWeight: 800, color: '#0f172a' }}>
                              {isZh ? g.zh : g.en}
                            </span>
                          </div>
                          <span className="num" style={{ fontSize: 10.5, fontWeight: 700, color: '#64748b' }}>
                            {g.eraZh} {cnt ? `· ${cnt}` : ''}
                          </span>
                        </div>
                        <div style={{ fontSize: 11, color: '#334155', lineHeight: 1.4 }}>
                          {g.rockSummaryZh}
                        </div>
                        <div style={{ fontSize: 10.5, color: g.liquefactionLevel === 'high' ? '#b45309' : '#64748b', lineHeight: 1.4 }}>
                          {g.liquefactionLevel === 'high' ? '⚠️ ' : ''}
                          {g.siteEffectZh}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Plate Tectonics Explainer */}
              <div className="stat-card" style={{ background: '#f8fafc', fontSize: 11, color: '#475569', lineHeight: 1.5 }}>
                <div style={{ fontWeight: 800, color: '#0f172a', marginBottom: 3, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Compass size={12} color="#0b5cab" />
                  <span>{isZh ? '台灣板塊碰撞與場址放大機制' : 'Plate Tectonics & Site Amplification'}</span>
                </div>
                {isZh
                  ? '菲律賓海板塊以每年約 8 公分向西北推擠歐亞板塊，東北外海向右隱沒、南部外海向左隱沒，使台灣本島呈現自東向西的岩層變質與逆衝推覆構造：花蓮以東為變質岩與縱谷縫合帶、雪山與中央山脈為板岩帶，而西部沖積盆地（台北、台中、嘉南）因沉積厚實鬆軟土層，強震時特別需評估盆地共振與土壤液化風險。'
                  : 'Collision between the Philippine Sea Plate (~8 cm/yr NW) and the Eurasian Plate drives steep east-to-west thrust belts. Metamorphic and slate complexes form Taiwan’s high mountains, while thick Quaternary alluvium in western basins amplifies seismic waves and increases liquefaction potential.'}
              </div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
