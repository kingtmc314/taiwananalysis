import { useEffect, useMemo, useState } from 'react';
import {
  Construction,
  Eye,
  EyeOff,
  MapPin,
  Route,
  Search,
  TrainFront,
  X,
} from 'lucide-react';
import {
  FUTURE_INFRA_CAT_BY_ID,
  FUTURE_INFRA_CATEGORIES,
} from '../data/twFutureInfraData';

export default function FutureInfraDrawer({
  lang,
  initialTab = 'all',
  tabTick = 0,
  futureInfraData,
  overlays,
  onToggleOverlay,
  onToggleAllFutureInfra,
  selectedProjectId,
  onSelectProject,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [tab, setTab] = useState(initialTab); // 'all' | 'rail_construction' | 'rail_planned' | 'road_construction' | 'road_planned'
  const [sheetPeek, setSheetPeek] = useState(false);
  const [query, setQuery] = useState('');
  const [tierFilter, setTierFilter] = useState('major'); // 'major' | 'all'

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab, tabTick]);

  const allItems = useMemo(() => {
    const cats = futureInfraData?.categories;
    if (!cats) return [];
    const out = [];
    FUTURE_INFRA_CATEGORIES.forEach((cat) => {
      (cats[cat.id] || []).forEach((it) => out.push(it));
    });
    return out;
  }, [futureInfraData]);

  const selectedProject = useMemo(
    () => allItems.find((x) => x.id === selectedProjectId) || null,
    [allItems, selectedProjectId]
  );

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allItems.filter((it) => {
      if (tab !== 'all' && it.cat !== tab) return false;
      if (tierFilter === 'major' && it.tier !== 'major') return false;
      if (q) {
        const hay = `${it.zh} ${it.en || ''} ${it.countiesZh || ''} ${it.agencyZh || ''} ${it.subtypeZh || ''} ${it.statusZh || ''} ${it.summaryZh || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allItems, tab, tierFilter, query]);

  const allFourOn = FUTURE_INFRA_CATEGORIES.every((c) => Boolean(overlays?.[c.id]));
  const stats = futureInfraData?.stats || {};
  const totals = futureInfraData?.totals || {};

  return (
    <aside
      className={`inspector ${sheetPeek ? 'sheet-peek' : ''}`}
      aria-label={isZh ? '興建中與規劃中鐵路・道路總覽' : 'Under-Construction & Planned Rail & Roads'}
    >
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
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#475569', fontWeight: 800 }}>
            <Construction size={13} />
            {isZh ? '興建中・規劃中鐵路與道路 (4類)' : 'Future Rail & Road Projects (4 Cats)'}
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
                background: sheetPeek ? '#0f172a' : '#f1f5f9',
                color: sheetPeek ? '#ffffff' : '#334155',
                borderColor: sheetPeek ? '#0f172a' : '#cbd5e1',
              }}
            >
              {sheetPeek ? (isZh ? '展開 ▴' : 'Expand ▴') : isZh ? '收合地圖' : 'Map'}
            </button>
            <button type="button" className="btn btn-sm" onClick={onClose} style={{ padding: '2px 5px' }}>
              <X size={14} />
            </button>
          </div>
        </div>

        {/* 5 Filter Tabs (All + 4 Strict Categories — hidden when collapsed in sheetPeek) */}
        {!sheetPeek && (
          <div style={{ display: 'flex', gap: 4, marginTop: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`pill-btn ${tab === 'all' ? 'active' : ''}`}
              onClick={() => setTab('all')}
              style={{ fontSize: 11, padding: '3px 9px', fontWeight: 700 }}
            >
              {isZh ? `全部 (${totals.majorProjects || 104})` : `All (${totals.majorProjects || 104})`}
            </button>
            {FUTURE_INFRA_CATEGORIES.map((cat) => {
              const cnt = stats[cat.id]?.majorCount ?? '';
              return (
                <button
                  key={cat.id}
                  type="button"
                  className={`pill-btn ${tab === cat.id ? 'active' : ''}`}
                  onClick={() => setTab(cat.id)}
                  style={{ fontSize: 11, padding: '3px 8px', fontWeight: 700 }}
                >
                  <span
                    style={{
                      width: 12,
                      height: 0,
                      borderTop: `2.5px dashed ${tab === cat.id ? '#ffffff' : cat.color}`,
                      display: 'inline-block',
                    }}
                  />
                  <span>{isZh ? `${cat.zh}${cnt !== '' ? ` (${cnt})` : ''}` : cat.shortEn}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {!sheetPeek && (
        <div className="inspector-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* 4-Category Light-Gray Dashed Map Layer Controls */}
          <div
            style={{
              background: '#f8fafc',
              border: '1px solid var(--border-light)',
              borderRadius: 10,
              padding: '9px 10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 7 }}>
              <span style={{ fontSize: 11, fontWeight: 800, color: '#334155' }}>
                {isZh ? '地圖圖層開關（全數採淺灰色虛線顯示）' : 'Map Layers (Light-Gray Dashed Lines)'}
              </span>
              <button
                type="button"
                className="pill-btn"
                onClick={() => onToggleAllFutureInfra?.(!allFourOn)}
                style={{ fontSize: 10.5, padding: '2px 8px', fontWeight: 700 }}
              >
                {allFourOn ? (isZh ? '4 類全關' : 'Hide All') : isZh ? '4 類全開' : 'Show All 4'}
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              {FUTURE_INFRA_CATEGORIES.map((cat) => {
                const on = Boolean(overlays?.[cat.id]);
                const st = stats[cat.id];
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onToggleOverlay?.(cat.id)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 3,
                      padding: '7px 8px',
                      borderRadius: 8,
                      border: `1.5px solid ${on ? '#64748b' : '#e2e8f0'}`,
                      background: on ? '#f1f5f9' : '#ffffff',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, fontWeight: 800, color: '#1e293b' }}>
                        <span
                          style={{
                            width: 18,
                            height: 0,
                            borderTop: `${cat.stage === 'construction' ? 3 : 2.5}px dashed ${cat.color}`,
                            display: 'inline-block',
                          }}
                        />
                        {isZh ? cat.zh : cat.shortEn}
                      </span>
                      {on ? <Eye size={13} color="#475569" /> : <EyeOff size={13} color="#94a3b8" />}
                    </div>
                    <div style={{ fontSize: 10, color: '#64748b', display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                      <span>{st ? `${st.majorCount} 重大 / ${st.segmentCount} 段` : '—'}</span>
                      <span className="num">{st ? `${st.majorKm} km` : ''}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Highlighted Selected Project Detail Card */}
          {selectedProject && (
            <div
              style={{
                borderRadius: 10,
                border: '1.5px solid #94a3b8',
                background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)',
                padding: '10px 11px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 800,
                    padding: '2px 7px',
                    borderRadius: 999,
                    background: '#e2e8f0',
                    color: '#334155',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <span
                    style={{
                      width: 14,
                      height: 0,
                      borderTop: `2.5px dashed ${FUTURE_INFRA_CAT_BY_ID[selectedProject.cat]?.color || '#94a3b8'}`,
                      display: 'inline-block',
                    }}
                  />
                  {FUTURE_INFRA_CAT_BY_ID[selectedProject.cat]?.zh} · {selectedProject.subtypeZh}
                </span>
                <span className="num" style={{ fontSize: 11, fontWeight: 800, color: '#475569' }}>
                  {selectedProject.lengthKm} km
                </span>
              </div>
              <div style={{ fontSize: 14.5, fontWeight: 900, color: '#0f172a', marginTop: 4 }}>
                {isZh ? selectedProject.zh : selectedProject.en}
              </div>
              <div style={{ fontSize: 11, color: '#475569', marginTop: 3, display: 'flex', flexWrap: 'wrap', gap: '4px 10px' }}>
                <span><b>{isZh ? '範圍：' : 'Area: '}</b>{selectedProject.countiesZh}</span>
                <span><b>{isZh ? '目標通車：' : 'Target: '}</b>{selectedProject.targetYear}</span>
              </div>
              <div style={{ fontSize: 11, color: '#334155', marginTop: 3 }}>
                <b>{isZh ? '目前進度：' : 'Status: '}</b>{selectedProject.statusZh}
              </div>
              <div style={{ fontSize: 11, color: '#475569', marginTop: 3 }}>
                <b>{isZh ? '主辦機關：' : 'Agency: '}</b>{selectedProject.agencyZh}
              </div>
              <p style={{ fontSize: 11.5, color: '#334155', margin: '6px 0 0', lineHeight: 1.5 }}>
                {selectedProject.summaryZh}
              </p>
              <div style={{ fontSize: 10, color: '#64748b', marginTop: 5 }}>
                {isZh ? `圖資來源：${selectedProject.sourceZh}（${selectedProject.lines?.length || 0} 段幾何）` : `Source: ${selectedProject.sourceZh}`}
              </div>
            </div>
          )}

          {/* Search & Tier Filter */}
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <div className="search-wrap" style={{ flex: 1 }}>
              <Search size={13} className="search-icon" />
              <input
                type="text"
                className="search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isZh ? '搜尋萬大線、國道7號、蘇花安、中捷藍線、縣市…' : 'Search project, county, agency…'}
                style={{ fontSize: 11.5, paddingTop: 6, paddingBottom: 6 }}
              />
            </div>
            <button
              type="button"
              className={`pill-btn ${tierFilter === 'all' ? 'active' : ''}`}
              onClick={() => setTierFilter((t) => (t === 'major' ? 'all' : 'major'))}
              style={{ fontSize: 10.5, padding: '5px 8px', whiteSpace: 'nowrap', flexShrink: 0 }}
              title={isZh ? '切換顯示縣市地方 OSM 計畫／施工路網群組' : 'Include local OSM road clusters'}
            >
              {tierFilter === 'all' ? (isZh ? '含地方路網' : '+ Local') : isZh ? '重大建設' : 'Major'}
            </button>
          </div>

          {/* Project List */}
          {!futureInfraData ? (
            <div style={{ padding: 24, textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
              {isZh ? '載入全台興建中與規劃中鐵路・道路資料中…' : 'Loading Taiwan future infrastructure data…'}
            </div>
          ) : filteredItems.length === 0 ? (
            <div style={{ padding: 20, textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
              {isZh ? '找不到相符的鐵路或道路計畫，請改用其他關鍵字。' : 'No matching projects found.'}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: '#64748b' }}>
                {isZh
                  ? `顯示 ${filteredItems.length} 筆計畫（點擊任一項目自動開啟圖層並飛至路廊）`
                  : `Showing ${filteredItems.length} projects (click to focus corridor)`}
              </div>
              {filteredItems.map((it) => {
                const catMeta = FUTURE_INFRA_CAT_BY_ID[it.cat];
                const isSel = it.id === selectedProjectId;
                const isRail = catMeta?.kind === 'rail';
                return (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => onSelectProject?.(it)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                      padding: '8px 10px',
                      borderRadius: 9,
                      border: `1.5px solid ${isSel ? '#64748b' : '#e2e8f0'}`,
                      background: isSel ? '#f1f5f9' : '#ffffff',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, width: '100%' }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          fontSize: 10,
                          fontWeight: 800,
                          color: '#475569',
                          background: '#f1f5f9',
                          padding: '1px 6px',
                          borderRadius: 999,
                        }}
                      >
                        {isRail ? <TrainFront size={10} /> : <Route size={10} />}
                        <span
                          style={{
                            width: 12,
                            height: 0,
                            borderTop: `2px dashed ${catMeta?.color || '#94a3b8'}`,
                            display: 'inline-block',
                          }}
                        />
                        {isZh ? catMeta?.zh : catMeta?.shortEn}
                      </span>
                      <span className="num" style={{ fontSize: 10.5, fontWeight: 700, color: '#64748b', flexShrink: 0 }}>
                        {it.lengthKm} km · {it.targetYear}
                      </span>
                    </div>

                    <div style={{ fontSize: 12.5, fontWeight: 800, color: '#0f172a', lineHeight: 1.3 }}>
                      {isZh ? it.zh : it.en}
                    </div>

                    <div style={{ fontSize: 10.5, color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, width: '100%' }}>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {it.statusZh}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, flexShrink: 0, color: '#475569', fontWeight: 700 }}>
                        <MapPin size={10} />
                        {it.countiesZh.split('・')[0]}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <div
            style={{
              fontSize: 10,
              color: '#64748b',
              lineHeight: 1.45,
              borderTop: '1px dashed var(--border-light)',
              paddingTop: 8,
            }}
          >
            {isZh
              ? '資料整合自 OpenStreetMap 2026-12 全台圖資（涵蓋 4,039 條施工與規劃路段）與交通部鐵道局、高公局、公路局及各縣市捷運工程局截至 2026 年底公開進度。地圖上 4 大類別均採淺灰色虛線繪製（長虛線＝興建中、細虛線＝規劃中），放大至近景（z≥12）自動顯示各縣市地方施工與計畫道路。'
              : 'Compiled from OpenStreetMap Taiwan (Dec 2026, 4,039 ways) and MOTC / Metro Bureau public alignments. All 4 categories render as light-gray dashed lines (long dash = under construction, fine dash = planned). Local urban planned/construction roads appear automatically at z≥12.'}
          </div>
        </div>
      )}
    </aside>
  );
}
