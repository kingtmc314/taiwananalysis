import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  RadialLinearScale,
  Tooltip,
} from 'chart.js';
import { Bar, Radar } from 'react-chartjs-2';
import { MapPin, X } from 'lucide-react';
import { COUNTIES, REGIONS } from '../data/twData';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend
);

const PALETTE = ['#0b5cab', '#ea580c', '#0d9468', '#7c3aed', '#db2777'];

export default function ComparisonView({
  lang,
  enrichedCounties,
  compareIds,
  setCompareIds,
  onInspectOnMap,
}) {
  const isZh = lang === 'zh';
  const selected = enrichedCounties.filter((c) => compareIds.includes(c.id));

  const addCounty = (id) => {
    if (!id || compareIds.includes(id)) return;
    setCompareIds((prev) => [...prev.slice(-3), id]);
  };

  const radarData = {
    labels: isZh
      ? ['交通指數', '商業活絡', '綠覆率', '自有住宅率', '大專學歷%']
      : ['Transit', 'Commercial', 'Green%', 'Ownership%', 'Degree%'],
    datasets: selected.map((c, i) => ({
      label: isZh ? c.name_zh : c.name_en,
      data: [c.transitScore, c.commercialIndex, c.greenSpacePct, c.homeOwnershipPct, c.degreePct],
      backgroundColor: `${PALETTE[i % PALETTE.length]}22`,
      borderColor: PALETTE[i % PALETTE.length],
      borderWidth: 2,
    })),
  };

  const barData = {
    labels: selected.map((c) => (isZh ? c.name_zh : c.name_en)),
    datasets: [
      {
        label: isZh ? '每戶可支配所得 (萬元)' : 'Income (10k NT$)',
        data: selected.map((c) => Number((c.medianIncome / 10).toFixed(1))),
        backgroundColor: '#0b5cab',
      },
      {
        label: isZh ? '住宅均價 (萬/坪)' : 'Housing (10k/Ping)',
        data: selected.map((c) => c.housingPriceWan),
        backgroundColor: '#ea580c',
      },
    ],
  };

  return (
    <div className="view-page">
      <div className="view-header">
        <div>
          <h2 style={{ margin: 0, fontSize: 20 }}>
            {isZh ? '台灣 22 縣市跨區多維度比較' : 'Taiwan 22-County Comparison'}
          </h2>
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 3 }}>
            {isZh ? '可選擇最多 4 個縣市同場對比氣象、房價、所得與機能' : 'Select up to 4 counties to compare side-by-side'}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <select
            value=""
            onChange={(e) => addCounty(e.target.value)}
            style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border-med)', fontSize: 13 }}
          >
            <option value="">+ {isZh ? '新增縣市比較…' : 'Add County…'}</option>
            {COUNTIES.filter((c) => !compareIds.includes(c.id)).map((c) => (
              <option key={c.id} value={c.id}>
                {isZh ? c.name_zh : c.name_en}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
        {selected.map((c, idx) => (
          <span
            key={c.id}
            className="pill-btn active"
            style={{ background: PALETTE[idx % PALETTE.length], borderColor: PALETTE[idx % PALETTE.length] }}
          >
            <span>{isZh ? c.name_zh : c.name_en}</span>
            <X
              size={12}
              style={{ cursor: 'pointer' }}
              onClick={() => setCompareIds((prev) => prev.filter((x) => x !== c.id))}
            />
          </span>
        ))}
      </div>

      <div className="compare-grid" style={{ marginBottom: 16 }}>
        {selected.map((c) => {
          const reg = REGIONS.find((r) => r.id === c.regionId);
          return (
            <div key={c.id} className="stat-card" style={{ padding: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: reg?.color }}>{isZh ? reg?.name_zh : reg?.name_en}</div>
                  <div style={{ fontSize: 17, fontWeight: 800 }}>{isZh ? c.name_zh : c.name_en}</div>
                </div>
                <button type="button" className="btn btn-sm" onClick={() => onInspectOnMap?.(c.id)}>
                  <MapPin size={12} />
                  <span>{isZh ? '地圖' : 'Map'}</span>
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, fontSize: 12 }}>
                <div>氣溫：<b>{c.liveTemp ?? '—'}°C</b></div>
                <div>AQI：<b>{c.liveAqi ?? '—'}</b></div>
                <div>人口：<b>{(c.population / 10000).toFixed(1)}萬</b></div>
                <div>高齡：<b>{c.elderlyPct}%</b></div>
                <div>均價：<b>{c.housingPriceWan}萬/坪</b></div>
                <div>所得：<b>{(c.medianIncome / 10).toFixed(1)}萬</b></div>
                <div>交通：<b>{c.transitScore}/100</b></div>
                <div>綠覆：<b>{c.greenSpacePct}%</b></div>
              </div>
            </div>
          );
        })}
      </div>

      {selected.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
          <div className="stat-card" style={{ padding: 16 }}>
            <h3 style={{ margin: '0 0 10px', fontSize: 14.5 }}>{isZh ? '生活機能五力雷達圖' : 'Liveability Radar'}</h3>
            <div style={{ height: 290 }}>
              <Radar data={radarData} options={{ responsive: true, maintainAspectRatio: false, scales: { r: { min: 0, max: 100 } } }} />
            </div>
          </div>
          <div className="stat-card" style={{ padding: 16 }}>
            <h3 style={{ margin: '0 0 10px', fontSize: 14.5 }}>{isZh ? '戶所得與住宅均價比較' : 'Income vs Housing Price'}</h3>
            <div style={{ height: 290 }}>
              <Bar data={barData} options={{ responsive: true, maintainAspectRatio: false }} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
