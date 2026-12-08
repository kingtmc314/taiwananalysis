import { useMemo, useState } from 'react';
import { GitCompareArrows, MapPin, Sparkles } from 'lucide-react';
import { REGIONS } from '../data/twData';

export default function SmartFinderView({
  lang,
  enrichedCounties,
  onInspectOnMap,
  onCompareTop,
}) {
  const isZh = lang === 'zh';
  const [weights, setWeights] = useState({
    transit: 4,
    affordability: 4,
    air: 3,
    income: 3,
    green: 3,
  });

  const ranked = useMemo(() => {
    const maxPrice = Math.max(...enrichedCounties.map((c) => c.housingPriceWan));
    const maxInc = Math.max(...enrichedCounties.map((c) => c.medianIncome));
    const totalW = Object.values(weights).reduce((a, b) => a + b, 0) || 1;

    return enrichedCounties
      .map((c) => {
        const sTransit = c.transitScore;
        const sAfford = ((maxPrice - c.housingPriceWan) / maxPrice) * 100;
        const sAir = c.liveAqi != null ? Math.max(0, 100 - c.liveAqi * 0.6) : 70;
        const sInc = (c.medianIncome / maxInc) * 100;
        const sGreen = c.greenSpacePct;

        const score =
          (sTransit * weights.transit +
            sAfford * weights.affordability +
            sAir * weights.air +
            sInc * weights.income +
            sGreen * weights.green) /
          totalW;

        return { ...c, score: Number(score.toFixed(1)) };
      })
      .sort((a, b) => b.score - a.score);
  }, [enrichedCounties, weights]);

  const sliders = [
    { key: 'transit', zh: '軌道與交通便利性', en: 'Rail & Transit Access' },
    { key: 'affordability', zh: '住宅可負擔性 (較低房價)', en: 'Housing Affordability' },
    { key: 'air', zh: '即時空氣品質 (低 AQI)', en: 'Clean Air (Live AQI)' },
    { key: 'income', zh: '家庭所得水平', en: 'Household Income' },
    { key: 'green', zh: '森林與綠地覆蓋率', en: 'Forest & Green Cover' },
  ];

  return (
    <div className="view-page">
      <div className="view-header">
        <div>
          <h2 style={{ margin: 0, fontSize: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={19} color="#0b5cab" />
            <span>{isZh ? '台灣 22 縣市智慧宜居配對引擎' : 'Taiwan 22-County Smart Livability Finder'}</span>
          </h2>
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 3 }}>
            {isZh ? '自訂權重即時計算最適合您移居或投資的台灣縣市' : 'Adjust preference weights to rank all 22 Taiwan counties'}
          </div>
        </div>
        <button
          type="button"
          className="btn btn-sm btn-primary"
          onClick={() => onCompareTop?.(ranked.slice(0, 3).map((c) => c.id))}
        >
          <GitCompareArrows size={13} />
          <span>{isZh ? '比較前三名縣市' : 'Compare Top 3'}</span>
        </button>
      </div>

      <div className="stat-card" style={{ padding: 14, marginBottom: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
          {sliders.map((s) => (
            <div key={s.key}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>
                <span>{isZh ? s.zh : s.en}</span>
                <span className="num" style={{ color: '#0b5cab' }}>{weights[s.key]}/5</span>
              </div>
              <input
                type="range"
                min={0}
                max={5}
                value={weights[s.key]}
                onChange={(e) => setWeights((p) => ({ ...p, [s.key]: Number(e.target.value) }))}
                style={{ width: '100%', accentColor: '#0b5cab' }}
              />
            </div>
          ))}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: 12 }}>
        {ranked.map((c, idx) => {
          const reg = REGIONS.find((r) => r.id === c.regionId);
          return (
            <div key={c.id} className="stat-card" style={{ padding: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <span style={{ fontSize: 11, fontWeight: 800, color: reg?.color }}>
                    #{idx + 1} · {isZh ? reg?.name_zh : reg?.name_en}
                  </span>
                  <div style={{ fontSize: 16.5, fontWeight: 800, marginTop: 2 }}>{isZh ? c.name_zh : c.name_en}</div>
                </div>
                <span
                  className="num"
                  style={{
                    background: '#eff6ff',
                    color: '#0b5cab',
                    border: '1px solid #bfdbfe',
                    padding: '3px 9px',
                    borderRadius: 999,
                    fontSize: 13,
                    fontWeight: 800,
                  }}
                >
                  {c.score}
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 8 }}>
                <div>交通：<b>{c.transitScore}</b></div>
                <div>均價：<b>{c.housingPriceWan}萬/坪</b></div>
                <div>即時AQI：<b>{c.liveAqi ?? '—'}</b></div>
                <div>綠覆率：<b>{c.greenSpacePct}%</b></div>
              </div>

              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onInspectOnMap?.(c.id)}
                style={{ width: '100%', marginTop: 10, justifyContent: 'center' }}
              >
                <MapPin size={12} />
                <span>{isZh ? '在地圖檢視' : 'Inspect on Map'}</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
