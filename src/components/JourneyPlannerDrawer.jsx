import { useEffect, useState } from 'react';
import { ArrowUpDown, Navigation, X } from 'lucide-react';
import { planTaiwanJourneys } from '../utils/twJourneyPlanner';

const PRESETS = [
  { label: '台北車站 → 左營高鐵', o: { zh: '台北車站', lat: 25.0478, lng: 121.517 }, d: { zh: '高鐵左營站', lat: 22.6874, lng: 120.3075 } },
  { label: '台北101 → 桃園機場', o: { zh: '台北 101', lat: 25.0339, lng: 121.5645 }, d: { zh: '桃園國際機場', lat: 25.0797, lng: 121.2342 } },
  { label: '台中車站 → 日月潭', o: { zh: '台中車站', lat: 24.1368, lng: 120.6849 }, d: { zh: '日月潭水社', lat: 23.8664, lng: 120.9034 } },
  { label: '板橋 → 花蓮車站', o: { zh: '板橋車站', lat: 25.0143, lng: 121.4638 }, d: { zh: '花蓮車站', lat: 23.9929, lng: 121.6012 } },
];

const ANCHORS = [
  { zh: '台北車站', lat: 25.0478, lng: 121.517 },
  { zh: '台北 101', lat: 25.0339, lng: 121.5645 },
  { zh: '板橋車站', lat: 25.0143, lng: 121.4638 },
  { zh: '桃園國際機場', lat: 25.0797, lng: 121.2342 },
  { zh: '新竹科學園區', lat: 24.782, lng: 121.007 },
  { zh: '台中車站', lat: 24.1368, lng: 120.6849 },
  { zh: '高鐵台中站', lat: 24.1121, lng: 120.6157 },
  { zh: '日月潭水社', lat: 23.8664, lng: 120.9034 },
  { zh: '嘉義車站', lat: 23.4791, lng: 120.4411 },
  { zh: '台南車站', lat: 22.9971, lng: 120.2129 },
  { zh: '高鐵左營站', lat: 22.6874, lng: 120.3075 },
  { zh: '高雄駁二特區', lat: 22.6199, lng: 120.2818 },
  { zh: '花蓮車站', lat: 23.9929, lng: 121.6012 },
  { zh: '台東車站', lat: 22.7936, lng: 121.1232 },
  { zh: '墾丁大街', lat: 21.9454, lng: 120.7974 },
];

export default function JourneyPlannerDrawer({
  lang,
  railTracks,
  userLocation,
  initialDest,
  onShowRouteOverlay,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [origin, setOrigin] = useState(
    userLocation
      ? { zh: '我的目前位置', lat: userLocation.lat, lng: userLocation.lng }
      : ANCHORS[0]
  );
  const [dest, setDest] = useState(initialDest || ANCHORS[10]);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState(null);

  useEffect(() => {
    if (initialDest) setDest(initialDest);
  }, [initialDest]);

  useEffect(() => {
    let active = true;
    if (!origin || !dest) return;
    setLoading(true);
    planTaiwanJourneys(origin, dest, railTracks).then((res) => {
      if (!active) return;
      setPlans(res);
      setLoading(false);
      if (res[0]) {
        setSelectedPlanId(res[0].id);
        onShowRouteOverlay?.(res[0]);
      }
    });
    return () => {
      active = false;
    };
  }, [origin, dest, railTracks, onShowRouteOverlay]);

  const allChoices = userLocation
    ? [{ zh: '我的目前位置', lat: userLocation.lat, lng: userLocation.lng }, ...ANCHORS]
    : ANCHORS;

  return (
    <aside className="inspector" aria-label="Multimodal Taiwan Journey Planner">
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#ea580c', fontWeight: 800 }}>
            <Navigation size={13} />
            {isZh ? '全台多運具車程 / 車資 / ETC 規劃' : 'Taiwan Multimodal Journey Planner'}
          </span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              onShowRouteOverlay?.(null);
              onClose?.();
            }}
            style={{ padding: '2px 5px' }}
          >
            <X size={14} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
          <select
            value={origin.zh}
            onChange={(e) => {
              const f = allChoices.find((a) => a.zh === e.target.value);
              if (f) setOrigin(f);
            }}
            style={{ padding: '6px 8px', borderRadius: 8, border: '1px solid var(--border-med)', fontSize: 12.5, fontWeight: 700 }}
          >
            {allChoices.map((a) => (
              <option key={`o-${a.zh}`} value={a.zh}>
                🟢 起點：{a.zh}
              </option>
            ))}
          </select>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="pill-btn"
              onClick={() => {
                setOrigin(dest);
                setDest(origin);
              }}
              style={{ fontSize: 10.5, padding: '2px 8px' }}
            >
              <ArrowUpDown size={11} />
              <span>{isZh ? '起訖互換' : 'Swap'}</span>
            </button>
          </div>

          <select
            value={dest.zh}
            onChange={(e) => {
              const f = [...allChoices, ...(initialDest ? [initialDest] : [])].find((a) => a.zh === e.target.value);
              if (f) setDest(f);
            }}
            style={{ padding: '6px 8px', borderRadius: 8, border: '1px solid var(--border-med)', fontSize: 12.5, fontWeight: 700 }}
          >
            {[...allChoices, ...(initialDest && !allChoices.some((a) => a.zh === initialDest.zh) ? [initialDest] : [])].map((a) => (
              <option key={`d-${a.zh}`} value={a.zh}>
                🔴 終點：{a.zh}
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 7 }}>
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              className="pill-btn"
              onClick={() => {
                setOrigin(p.o);
                setDest(p.d);
              }}
              style={{ fontSize: 10, padding: '2px 7px' }}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="inspector-body">
        {loading && (
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
            {isZh ? '正在計算高鐵/台鐵/捷運與 OSRM 真實路網…' : 'Calculating multimodal routes…'}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          {plans.map((pl) => {
            const active = selectedPlanId === pl.id;
            return (
              <div
                key={pl.id}
                className="stat-card"
                onClick={() => {
                  setSelectedPlanId(pl.id);
                  onShowRouteOverlay?.(pl);
                }}
                style={{
                  cursor: 'pointer',
                  borderColor: active ? '#0b5cab' : 'var(--border-light)',
                  background: active ? '#f8fafc' : '#ffffff',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                  <span style={{ fontWeight: 800, fontSize: 13 }}>{isZh ? pl.titleZh : pl.titleEn}</span>
                  <span
                    style={{
                      fontSize: 10,
                      fontWeight: 800,
                      padding: '2px 7px',
                      borderRadius: 999,
                      background: '#eff6ff',
                      color: '#0b5cab',
                    }}
                  >
                    {pl.badgeZh}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 14, fontSize: 12.5, fontWeight: 800, marginBottom: 6 }}>
                  <span className="num" style={{ color: '#0f172a' }}>⏱ {pl.totalMin} 分鐘</span>
                  <span className="num" style={{ color: '#ea580c' }}>NT$ {pl.fareNt}</span>
                  <span className="num" style={{ color: 'var(--text-muted)' }}>{pl.distKm} km</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {pl.legs.map((leg, idx) => (
                    <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'var(--text-secondary)' }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: leg.color, flexShrink: 0 }} />
                      <span style={{ flex: 1 }}>{isZh ? leg.labelZh : leg.labelEn}</span>
                      <span className="num" style={{ fontWeight: 700 }}>{leg.durationMin}m</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
