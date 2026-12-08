import { useMemo, useState } from 'react';
import { ExternalLink, HeartPulse, Phone, Search, X } from 'lucide-react';
import { COUNTY_BY_ID } from '../data/twData';
import { TW_HOSPITALS } from '../data/twPoisData';

export default function MedicalWaitDrawer({
  lang,
  poiPacks,
  onFocusHospital,
  onEnableMedicalLayers,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [query, setQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState('all');
  const [sheetPeek, setSheetPeek] = useState(false);

  const hospitals = useMemo(() => {
    const extra = poiPacks?.medical?.hospitals || [];
    const merged = [...TW_HOSPITALS];
    extra.forEach((h) => {
      if (!merged.some((m) => m.zh === h.zh || (Math.abs(m.lat - h.lat) < 0.005 && Math.abs(m.lng - h.lng) < 0.005))) {
        merged.push({ ...h, level: h.level || '區域/地區醫院', phone: h.phone || '' });
      }
    });
    const q = query.trim().toLowerCase();
    return merged.filter((h) => {
      if (levelFilter === 'center' && !String(h.level).includes('醫學中心')) return false;
      if (levelFilter === 'heavy' && !String(h.level).includes('重度')) return false;
      if (q) {
        const cName = COUNTY_BY_ID[h.countyId]?.name_zh || '';
        if (!`${h.zh} ${h.en || ''} ${cName} ${h.level}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [poiPacks, query, levelFilter]);

  const clinicsCnt = poiPacks?.medical?.clinics?.length || 0;
  const pharmCnt = poiPacks?.medical?.pharmacies?.length || 0;
  const aedCnt = poiPacks?.medical?.aed?.length || 0;

  return (
    <aside className={`inspector ${sheetPeek ? 'sheet-peek' : ''}`} aria-label="Taiwan Emergency Hospitals & Medical Hub">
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
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#b91c1c', fontWeight: 800 }}>
            <HeartPulse size={13} />
            {isZh ? `全台急救醫院、診所與 AED 醫療中心` : `Taiwan Emergency Medical Hub`}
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

        <div style={{ position: 'relative', marginTop: 8 }}>
          <Search size={13} style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            className="search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isZh ? '搜尋台大、長庚、榮總、成大或縣市…' : 'Search hospital or county…'}
            style={{ paddingLeft: 28, fontSize: 12 }}
          />
        </div>

        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 7 }}>
          {[
            { id: 'all', zh: `全部醫院 (${hospitals.length})`, en: 'All' },
            { id: 'center', zh: '醫學中心', en: 'Medical Centers' },
            { id: 'heavy', zh: '重度急救', en: 'Critical ER' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              className={`pill-btn ${levelFilter === f.id ? 'active' : ''}`}
              onClick={() => setLevelFilter(f.id)}
              style={{ fontSize: 10.5, padding: '2px 8px' }}
            >
              {isZh ? f.zh : f.en}
            </button>
          ))}
        </div>
      </div>

      <div className="inspector-body">
        <div className="stat-card" style={{ marginBottom: 10, background: '#fef2f2', borderColor: '#fecaca' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, fontWeight: 800, color: '#b91c1c' }}>
            <span>🚑 衛福部重度級急救醫院急診即時看板</span>
            <a
              href="https://www.mohw.gov.tw/"
              target="_blank"
              rel="noreferrer"
              style={{ color: '#b91c1c', display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 11 }}
            >
              <span>衛福部</span>
              <ExternalLink size={11} />
            </a>
          </div>
          <div style={{ fontSize: 11, color: '#7f1d1d', marginTop: 4 }}>
            全台 OSM 醫療圖層：診所 {clinicsCnt || '1,500+'} · 藥局 {pharmCnt || '1,400+'} · AED {aedCnt || '500+'}
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={onEnableMedicalLayers}
            style={{ marginTop: 6, width: '100%', justifyContent: 'center', borderColor: '#fca5a5', color: '#b91c1c' }}
          >
            {isZh ? '在地圖同時顯示醫院、診所、藥局與 AED' : 'Show Hospitals, Clinics, Pharmacies & AED'}
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {hospitals.slice(0, 60).map((h) => {
            const c = COUNTY_BY_ID[h.countyId];
            return (
              <div
                key={h.id}
                className="child-row"
                onClick={() => onFocusHospital?.(h)}
                style={{ cursor: 'pointer', flexDirection: 'column', alignItems: 'flex-start', gap: 3 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                  <span style={{ fontWeight: 800, fontSize: 12.5 }}>{isZh ? h.zh : h.en || h.zh}</span>
                  <span
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      padding: '1px 6px',
                      borderRadius: 999,
                      background: String(h.level).includes('醫學中心') ? '#fef2f2' : '#f1f5f9',
                      color: String(h.level).includes('醫學中心') ? '#b91c1c' : '#475569',
                    }}
                  >
                    {h.level}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', fontSize: 11, color: 'var(--text-muted)' }}>
                  <span>{c ? (isZh ? c.name_zh : c.name_en) : '台灣'}</span>
                  {h.phone && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                      <Phone size={10} /> {h.phone}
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
