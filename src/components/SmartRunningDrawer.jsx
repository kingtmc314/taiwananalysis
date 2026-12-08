import { useMemo, useState } from 'react';
import { Footprints, MapPin, X } from 'lucide-react';
import { haversineKm } from '../utils/metrics';

const TRAIL_CATS = [
  { id: 'all', zh: '全部路線', en: 'All Trails' },
  { id: 'running', zh: '河濱慢跑', en: 'Running' },
  { id: 'cycling', zh: '自行車道', en: 'Cycling' },
  { id: 'hiking', zh: '登山百岳步道', en: 'Hiking' },
];

export default function SmartRunningDrawer({
  lang,
  trailsData,
  poiPacks,
  selectedTrailId,
  onSelectTrail,
  onEnableSupportOverlays,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [cat, setCat] = useState('all');
  const [sheetPeek, setSheetPeek] = useState(false);

  const trails = useMemo(() => {
    const list = trailsData?.trails || [];
    if (cat === 'all') return list;
    return list.filter((t) => t.cat === cat);
  }, [trailsData, cat]);

  const activeTrail = useMemo(
    () => (trailsData?.trails || []).find((t) => t.id === selectedTrailId) || trails[0] || null,
    [trailsData, trails, selectedTrailId]
  );

  // Count real OSM support amenities within 1.5km of the selected trail's start/mid/end points
  const supportStats = useMemo(() => {
    if (!activeTrail?.line?.length) return { toilets: 0, stores: 0, water: 0 };
    const samplePts = [
      activeTrail.line[0],
      activeTrail.line[Math.floor(activeTrail.line.length / 2)],
      activeTrail.line[activeTrail.line.length - 1],
    ];
    const nearAny = (pts) =>
      (pts || []).filter((p) =>
        samplePts.some((sp) => haversineKm([sp[0], sp[1]], [p.lat, p.lng]) <= 1.5)
      ).length;

    return {
      toilets: nearAny(poiPacks?.fitness?.toilets),
      stores: nearAny(poiPacks?.convenience?.supply_stations || poiPacks?.fitness?.supply_stations),
      water: nearAny(poiPacks?.fitness?.drinking_water),
    };
  }, [activeTrail, poiPacks]);

  return (
    <aside className={`inspector ${sheetPeek ? 'sheet-peek' : ''}`} aria-label="Smart Running & Cycling Trails">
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
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#ea580c', fontWeight: 800 }}>
            <Footprints size={13} />
            {isZh ? `台灣智能跑步、單車與步道 (${trails.length})` : `Taiwan Trails & Support (${trails.length})`}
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

        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 8 }}>
          {TRAIL_CATS.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`pill-btn ${cat === c.id ? 'active' : ''}`}
              onClick={() => setCat(c.id)}
              style={{ fontSize: 10.5, padding: '2px 8px' }}
            >
              {isZh ? c.zh : c.en}
            </button>
          ))}
        </div>
      </div>

      <div className="inspector-body">
        {activeTrail && (
          <div className="stat-card" style={{ marginBottom: 10, borderColor: '#fdba74', background: '#fff7ed' }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#ea580c' }}>
              {isZh ? '目前選取路線補給統計 (沿線 1.5km)' : 'Along-Trail Support (1.5km)'}
            </div>
            <div style={{ fontSize: 14, fontWeight: 800, marginTop: 2 }}>{isZh ? activeTrail.zh : activeTrail.en}</div>
            <div style={{ fontSize: 11.5, color: '#475569', marginTop: 3 }}>
              距離 {activeTrail.distKm} km · 爬升 {activeTrail.elevGainM}m · {activeTrail.difficulty}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginTop: 8, textAlign: 'center' }}>
              <div style={{ background: '#ffffff', padding: 6, borderRadius: 8 }}>
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>公廁</div>
                <div className="num" style={{ fontWeight: 800, color: '#0d9488' }}>{supportStats.toilets}</div>
              </div>
              <div style={{ background: '#ffffff', padding: 6, borderRadius: 8 }}>
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>24h超商</div>
                <div className="num" style={{ fontWeight: 800, color: '#d97706' }}>{supportStats.stores}</div>
              </div>
              <div style={{ background: '#ffffff', padding: 6, borderRadius: 8 }}>
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>飲水站</div>
                <div className="num" style={{ fontWeight: 800, color: '#0284c7' }}>{supportStats.water}</div>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => onEnableSupportOverlays?.()}
              style={{ width: '100%', marginTop: 8, justifyContent: 'center' }}
            >
              {isZh ? '一鍵在地圖顯示沿線公廁、超商與飲水機' : 'Show Trail Support Pins on Map'}
            </button>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {trails.map((tr) => {
            const active = tr.id === activeTrail?.id;
            return (
              <div
                key={tr.id}
                className="child-row"
                onClick={() => onSelectTrail?.(tr)}
                style={{
                  cursor: 'pointer',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  gap: 3,
                  borderColor: active ? '#ea580c' : undefined,
                  background: active ? '#fff7ed' : undefined,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                  <span style={{ fontWeight: 800, fontSize: 12.5 }}>{isZh ? tr.zh : tr.en}</span>
                  <span className="num" style={{ fontSize: 11, fontWeight: 800, color: '#ea580c' }}>{tr.distKm} km</span>
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  <MapPin size={10} style={{ verticalAlign: 'middle' }} /> {tr.surfaceZh} · +{tr.elevGainM}m · {tr.difficulty}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
