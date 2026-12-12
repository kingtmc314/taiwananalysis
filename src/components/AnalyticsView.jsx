import { useMemo, useState } from 'react';
import { BarElement, CategoryScale, Chart as ChartJS, Legend, LinearScale, Tooltip } from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { ArrowUpDown, MapPin } from 'lucide-react';
import { REGIONS } from '../data/twData';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

export default function AnalyticsView({
  lang,
  regions,
  enrichedCounties,
  onInspectOnMap,
}) {
  const isZh = lang === 'zh';
  const [sortKey, setSortKey] = useState('population');
  const [sortAsc, setSortAsc] = useState(false);

  const sorted = useMemo(() => {
    return [...enrichedCounties].sort((a, b) => {
      const av = Number(a[sortKey] ?? -Infinity);
      const bv = Number(b[sortKey] ?? -Infinity);
      return sortAsc ? av - bv : bv - av;
    });
  }, [enrichedCounties, sortKey, sortAsc]);

  const toggleSort = (key) => {
    if (sortKey === key) setSortAsc((v) => !v);
    else {
      setSortKey(key);
      setSortAsc(false);
    }
  };

  const chartData = {
    labels: sorted.map((c) => (isZh ? c.name_zh : c.name_en)),
    datasets: [
      {
        label: isZh ? '即時氣溫 (°C)' : 'Live Temp (°C)',
        data: sorted.map((c) => c.liveTemp ?? 0),
        backgroundColor: '#0b5cab',
      },
      {
        label: isZh ? '空氣品質 US AQI' : 'Live AQI',
        data: sorted.map((c) => c.liveAqi ?? 0),
        backgroundColor: '#10b981',
      },
    ],
  };

  return (
    <div className="view-page">
      <div className="view-header">
        <div>
          <h2 style={{ margin: 0, fontSize: 20 }}>
            {isZh ? '全台 5 大區 22 縣市綜合數據儀表板' : 'Taiwan 5-Region & 22-County Analytics'}
          </h2>
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 3 }}>
            {isZh ? '整合即時氣象、空氣品質與社經住宅統計資料表' : 'Live weather, AQI & socioeconomic county table'}
          </div>
        </div>
      </div>

      {/* 5 Regions Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10, marginBottom: 16 }}>
        {regions.map((r) => (
          <div key={r.id} className="stat-card" style={{ padding: 12, borderTop: `3px solid ${r.color}` }}>
            <div style={{ fontWeight: 800, fontSize: 14, color: r.color }}>{isZh ? r.name_zh : r.name_en}</div>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>{r.countyCount} {isZh ? '縣市' : 'counties'}</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 12 }}>
              <span>人口：<b>{(r.population / 10000).toFixed(0)}萬</b></span>
              <span>均溫：<b>{r.liveTemp ?? '—'}°C</b></span>
              <span>AQI：<b>{r.liveAqi ?? '—'}</b></span>
            </div>
          </div>
        ))}
      </div>

      <div className="stat-card" style={{ padding: 16, marginBottom: 16 }}>
        <h3 style={{ margin: '0 0 10px', fontSize: 14.5 }}>{isZh ? '22 縣市即時氣溫與 AQI 對照' : '22-County Live Temp & AQI'}</h3>
        <div style={{ height: 270 }}>
          <Bar data={chartData} options={{ responsive: true, maintainAspectRatio: false }} />
        </div>
      </div>

      <div className="stat-card" style={{ padding: 12, overflowX: 'auto' }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>{isZh ? '縣市' : 'County'}</th>
              <th onClick={() => toggleSort('liveTemp')} style={{ cursor: 'pointer' }}>氣溫 <ArrowUpDown size={11} /></th>
              <th onClick={() => toggleSort('liveAqi')} style={{ cursor: 'pointer' }}>AQI <ArrowUpDown size={11} /></th>
              <th onClick={() => toggleSort('population')} style={{ cursor: 'pointer' }}>人口 <ArrowUpDown size={11} /></th>
              <th onClick={() => toggleSort('housingPriceWan')} style={{ cursor: 'pointer' }}>房價(萬/坪) <ArrowUpDown size={11} /></th>
              <th onClick={() => toggleSort('medianIncome')} style={{ cursor: 'pointer' }}>戶所得(千) <ArrowUpDown size={11} /></th>
              <th onClick={() => toggleSort('transitScore')} style={{ cursor: 'pointer' }}>{isZh ? '交通指數' : 'Transit'} <ArrowUpDown size={11} /></th>
              <th onClick={() => toggleSort('seismicProb50')} style={{ cursor: 'pointer' }}>{isZh ? '50年震度6弱' : '50y Int6 Prob'} <ArrowUpDown size={11} /></th>
              <th onClick={() => toggleSort('elderlyPct')} style={{ cursor: 'pointer' }}>{isZh ? '高齡%' : 'Elderly%'} <ArrowUpDown size={11} /></th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((c) => {
              const reg = REGIONS.find((r) => r.id === c.regionId);
              const probColor =
                c.seismicProb50 >= 45
                  ? '#b91c1c'
                  : c.seismicProb50 >= 25
                    ? '#d97706'
                    : '#475569';
              return (
                <tr key={c.id}>
                  <td style={{ fontWeight: 700 }}>
                    <span style={{ display: 'inline-block', width: 7, height: 7, borderRadius: '50%', background: reg?.color, marginRight: 6 }} />
                    {isZh ? c.name_zh : c.name_en}
                  </td>
                  <td className="num">{c.liveTemp != null ? `${c.liveTemp}°C` : '—'}</td>
                  <td className="num">{c.liveAqi ?? '—'}</td>
                  <td className="num">{c.population.toLocaleString()}</td>
                  <td className="num">{c.housingPriceWan}</td>
                  <td className="num">{c.medianIncome.toLocaleString()}</td>
                  <td className="num">{c.transitScore}</td>
                  <td className="num" style={{ fontWeight: 700, color: probColor }}>
                    {c.seismicProb50 != null ? `${c.seismicProb50}%` : '—'}
                  </td>
                  <td className="num">{c.elderlyPct}%</td>
                  <td>
                    <button type="button" className="btn btn-sm" onClick={() => onInspectOnMap?.(c.id)}>
                      <MapPin size={11} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
