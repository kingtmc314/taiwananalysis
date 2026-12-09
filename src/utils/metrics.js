// Geospatial, TWD97-TM2, Choropleth Color & Metric Formatting Utilities for TW InfoMap Pro

/**
 * Haversine distance in km.
 * IMPORTANT: Accepts two [lat, lng] arrays: haversineKm([lat1, lon1], [lat2, lon2])
 */
export function haversineKm([lat1, lon1], [lat2, lon2]) {
  if (
    !Number.isFinite(lat1) ||
    !Number.isFinite(lon1) ||
    !Number.isFinite(lat2) ||
    !Number.isFinite(lon2)
  ) {
    return 0;
  }
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Convert Taiwan TWD97 TM2 (121°E central meridian, GRS80) meters (x, y) to WGS84 [lat, lng].
 */
export function twd97ToWgs84(x, y) {
  const numX = Number(x);
  const numY = Number(y);
  if (!Number.isFinite(numX) || !Number.isFinite(numY)) return null;

  const a = 6378137.0;
  const b = 6356752.3142451;
  const lon0 = (121 * Math.PI) / 180;
  const k0 = 0.9999;
  const dx = 250000;
  const dy = 0;

  const e = Math.sqrt(1 - (b * b) / (a * a));
  const e2 = (e * e) / (1 - e * e);

  const xx = numX - dx;
  const yy = numY - dy;

  const M = yy / k0;
  const mu =
    M /
    (a *
      (1 -
        (e * e) / 4 -
        (3 * Math.pow(e, 4)) / 64 -
        (5 * Math.pow(e, 6)) / 256));

  const e1 = (1 - Math.sqrt(1 - e * e)) / (1 + Math.sqrt(1 - e * e));
  const J1 = (3 * e1) / 2 - (27 * Math.pow(e1, 3)) / 32;
  const J2 = (21 * e1 * e1) / 16 - (55 * Math.pow(e1, 4)) / 32;
  const J3 = (151 * Math.pow(e1, 3)) / 96;
  const J4 = (1097 * Math.pow(e1, 4)) / 512;

  const fp =
    mu +
    J1 * Math.sin(2 * mu) +
    J2 * Math.sin(4 * mu) +
    J3 * Math.sin(6 * mu) +
    J4 * Math.sin(8 * mu);

  const sinFp = Math.sin(fp);
  const cosFp = Math.cos(fp);
  const tanFp = Math.tan(fp);

  const C1 = e2 * cosFp * cosFp;
  const T1 = tanFp * tanFp;
  const R1 = (a * (1 - e * e)) / Math.pow(1 - e * e * sinFp * sinFp, 1.5);
  const N1 = a / Math.sqrt(1 - e * e * sinFp * sinFp);
  const D = xx / (N1 * k0);

  const Q1 = (N1 * tanFp) / R1;
  const Q2 = (D * D) / 2;
  const Q3 =
    ((5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * e2) * Math.pow(D, 4)) / 24;
  const Q4 =
    ((61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 3 * C1 * C1 - 252 * e2) *
      Math.pow(D, 6)) /
    720;

  const latRad = fp - Q1 * (Q2 - Q3 + Q4);
  const Q5 = D;
  const Q6 = ((1 + 2 * T1 + C1) * Math.pow(D, 3)) / 6;
  const Q7 =
    ((5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * e2 + 24 * T1 * T1) *
      Math.pow(D, 5)) /
    120;

  const lonRad = lon0 + (Q5 - Q6 + Q7) / cosFp;
  const lat = Number(((latRad * 180) / Math.PI).toFixed(5));
  const lng = Number(((lonRad * 180) / Math.PI).toFixed(5));

  if (lat < 20.5 || lat > 27.0 || lng < 117.5 || lng > 123.5) return null;
  return [lat, lng];
}

export function getAqiBadgeStyle(aqi) {
  const val = Number(aqi);
  if (!Number.isFinite(val)) {
    return { bg: '#f1f5f9', color: '#475569', border: '#cbd5e1', zh: '暫無', en: 'N/A', dot: '#94a3b8' };
  }
  if (val <= 50) {
    return { bg: '#ecfdf5', color: '#047857', border: '#6ee7b7', zh: '良好', en: 'Good', dot: '#10b981' };
  }
  if (val <= 100) {
    return { bg: '#fefce8', color: '#a16207', border: '#fde047', zh: '普通', en: 'Moderate', dot: '#eab308' };
  }
  if (val <= 150) {
    return { bg: '#fff7ed', color: '#c2410c', border: '#fdba74', zh: '敏感不適', en: 'USG', dot: '#f97316' };
  }
  if (val <= 200) {
    return { bg: '#fef2f2', color: '#b91c1c', border: '#fca5a5', zh: '不健康', en: 'Unhealthy', dot: '#ef4444' };
  }
  if (val <= 300) {
    return { bg: '#faf5ff', color: '#7e22ce', border: '#d8b4fe', zh: '非常不健康', en: 'Very Unhealthy', dot: '#9333ea' };
  }
  return { bg: '#450a0a', color: '#fecaca', border: '#991b1b', zh: '危害', en: 'Hazardous', dot: '#7f1d1d' };
}

export function getEarthquakeColor(mag) {
  const m = Number(mag) || 0;
  if (m >= 6.0) return '#991b1b';
  if (m >= 5.0) return '#dc2626';
  if (m >= 4.0) return '#ea580c';
  if (m >= 3.0) return '#d97706';
  return '#0284c7';
}

const CHOROPLETH_RAMPS = {
  blue: ['#eff6ff', '#bfdbfe', '#60a5fa', '#2563eb', '#1e40af'],
  warm: ['#fef3c7', '#fcd34d', '#f59e0b', '#dc2626', '#991b1b'],
  emerald: ['#ecfdf5', '#a7f3d0', '#34d399', '#059669', '#065f46'],
  purple: ['#f5f3ff', '#ddd6fe', '#a78bfa', '#7c3aed', '#5b21b6'],
};

export function getChoroplethColor(value, min, max, metricId) {
  if (!Number.isFinite(value)) return '#e2e8f0';
  const span = max - min || 1;
  const t = Math.max(0, Math.min(1, (value - min) / span));
  const rampKey =
    metricId === 'liveTemp' ||
    metricId === 'liveEqCount' ||
    metricId === 'housingPriceWan' ||
    metricId === 'seismicProb50'
      ? 'warm'
      : metricId === 'greenSpacePct' || metricId === 'homeOwnershipPct'
        ? 'emerald'
        : metricId === 'liveAqi' || metricId === 'elderlyPct'
          ? 'purple'
          : 'blue';
  const ramp = CHOROPLETH_RAMPS[rampKey];
  const idx = Math.min(ramp.length - 1, Math.floor(t * ramp.length));
  return ramp[idx];
}

export function formatMetricValue(metric, val, lang = 'zh') {
  if (val === null || val === undefined || !Number.isFinite(Number(val))) return '—';
  const num = Number(val);
  const dec = metric?.decimals ?? 0;
  const formatted = dec > 0 ? num.toFixed(dec) : Math.round(num).toLocaleString();
  if (!metric?.unit) return formatted;
  return `${formatted} ${lang === 'zh' ? metric.unit : metric.unit}`;
}
