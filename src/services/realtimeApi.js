// Real-Time CORS Browser APIs for TW InfoMap Pro:
// 1. Open-Meteo 22-County Weather & 7-Day Forecast
// 2. Open-Meteo 22-County Air Quality (US AQI, PM2.5, PM10)
// 3. USGS Taiwan Live Earthquakes
// 4. Taipei City DOT Live YouBike 2.0 (1,800+ stations)
// 5. Taipei City DOT Live Carparks (TCMSV_allavailable + TCMSV_alldesc with TWD97 inverse)

import { COUNTIES } from '../data/twData';
import { haversineKm, twd97ToWgs84 } from '../utils/metrics';

const USGS_EQ_URL =
  'https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&minlatitude=21.0&maxlatitude=26.3&minlongitude=118.0&maxlongitude=123.2&limit=30&orderby=time';
const TPE_YOUBIKE_URL =
  'https://tcgbusfs.blob.core.windows.net/dotapp/youbike/v2/youbike_immediate.json';
const TPE_CARPARK_VAC_URL =
  'https://tcgbusfs.blob.core.windows.net/blobtcmsv/TCMSV_allavailable.json';
const TPE_CARPARK_DESC_URL =
  'https://tcgbusfs.blob.core.windows.net/blobtcmsv/TCMSV_alldesc.json';

async function fetchJson(url, timeoutMs = 11000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(id);
  }
}

export function wmoCodeLabel(code, lang = 'zh') {
  const c = Number(code);
  const zh =
    c === 0
      ? '晴朗'
      : c <= 3
        ? '多雲時晴'
        : c <= 48
          ? '起霧'
          : c <= 57
            ? '毛毛雨'
            : c <= 67
              ? '降雨'
              : c <= 82
                ? '陣雨'
                : c >= 95
                  ? '雷陣雨'
                  : '陰天';
  const en =
    c === 0
      ? 'Clear'
      : c <= 3
        ? 'Partly Cloudy'
        : c <= 48
          ? 'Fog'
          : c <= 57
            ? 'Drizzle'
            : c <= 67
              ? 'Rain'
              : c <= 82
                ? 'Showers'
                : c >= 95
                  ? 'Thunderstorm'
                  : 'Cloudy';
  return lang === 'zh' ? zh : en;
}

export async function fetchAllRealtimeData() {
  const lats = COUNTIES.map((c) => c.center[0]).join(',');
  const lngs = COUNTIES.map((c) => c.center[1]).join(',');

  const weatherUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,rain,weather_code,wind_speed_10m` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max` +
    `&timezone=Asia%2FTaipei&forecast_days=7`;

  const aqiUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lats}&longitude=${lngs}` +
    `&current=us_aqi,pm2_5,pm10,ozone,nitrogen_dioxide&timezone=Asia%2FTaipei`;

  const [wxRes, aqiRes, usgsRes, ybRes, cpVacRes, cpDescRes] = await Promise.allSettled([
    fetchJson(weatherUrl, 12000),
    fetchJson(aqiUrl, 12000),
    fetchJson(USGS_EQ_URL, 10000),
    fetchJson(TPE_YOUBIKE_URL, 12000),
    fetchJson(TPE_CARPARK_VAC_URL, 12000),
    fetchJson(TPE_CARPARK_DESC_URL, 14000),
  ]);

  const status = {
    weather: wxRes.status === 'fulfilled',
    aqi: aqiRes.status === 'fulfilled',
    usgs: usgsRes.status === 'fulfilled',
    youbike: ybRes.status === 'fulfilled',
    carparks: cpVacRes.status === 'fulfilled' && cpDescRes.status === 'fulfilled',
    fetchedAt: new Date().toISOString(),
  };

  // 1. 22-County Weather & 7-Day Forecast
  const weatherStations = [];
  const forecastByCounty = {};
  const wxArr =
    wxRes.status === 'fulfilled'
      ? Array.isArray(wxRes.value)
        ? wxRes.value
        : [wxRes.value]
      : [];

  COUNTIES.forEach((c, idx) => {
    const entry = wxArr[idx];
    const cur = entry?.current;
    const daily = entry?.daily;
    if (cur) {
      weatherStations.push({
        id: `wx-${c.id}`,
        countyId: c.id,
        zh: c.name_zh,
        en: c.name_en,
        lat: c.center[0],
        lng: c.center[1],
        temp: Number(cur.temperature_2m?.toFixed(1)),
        apparentTemp: Number(cur.apparent_temperature?.toFixed(1)),
        humidity: cur.relative_humidity_2m ?? null,
        rain: Number((cur.rain ?? 0).toFixed(1)),
        windKmh: Number((cur.wind_speed_10m ?? 0).toFixed(1)),
        weatherCode: cur.weather_code ?? 0,
      });
    }
    if (daily?.time) {
      forecastByCounty[c.id] = daily.time.map((dateStr, dIdx) => ({
        date: dateStr,
        code: daily.weather_code?.[dIdx] ?? 0,
        maxTemp: daily.temperature_2m_max?.[dIdx] ?? null,
        minTemp: daily.temperature_2m_min?.[dIdx] ?? null,
        rainProb: daily.precipitation_probability_max?.[dIdx] ?? null,
        uvMax: daily.uv_index_max?.[dIdx] ?? null,
      }));
    }
  });

  // 2. 22-County AQI Stations
  const aqiStations = [];
  const aqiArr =
    aqiRes.status === 'fulfilled'
      ? Array.isArray(aqiRes.value)
        ? aqiRes.value
        : [aqiRes.value]
      : [];

  COUNTIES.forEach((c, idx) => {
    const cur = aqiArr[idx]?.current;
    if (cur && Number.isFinite(cur.us_aqi)) {
      aqiStations.push({
        id: `aqi-${c.id}`,
        countyId: c.id,
        zh: `${c.name_zh}測站`,
        en: `${c.name_en} AQI`,
        lat: c.center[0],
        lng: c.center[1],
        aqi: Math.round(cur.us_aqi),
        pm25: cur.pm2_5 != null ? Number(cur.pm2_5.toFixed(1)) : null,
        pm10: cur.pm10 != null ? Number(cur.pm10.toFixed(1)) : null,
      });
    }
  });

  // 3. USGS Taiwan Earthquakes
  const usgsEarthquakes = [];
  if (usgsRes.status === 'fulfilled') {
    (usgsRes.value?.features || []).forEach((f) => {
      const coords = f.geometry?.coordinates || [];
      const props = f.properties || {};
      if (coords.length < 2) return;
      const lng = Number(coords[0]);
      const lat = Number(coords[1]);
      const depthKm = Number((coords[2] ?? 0).toFixed(1));
      const mag = Number((props.mag ?? 0).toFixed(1));
      const tMs = props.time || Date.now();
      const dt = new Date(tMs);
      const twStr = dt.toLocaleString('zh-TW', {
        timeZone: 'Asia/Taipei',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
      usgsEarthquakes.push({
        id: `usgs-${f.id}`,
        source: 'USGS',
        eqNo: 'USGS即時',
        magnitude: mag,
        depthKm,
        maxIntensity: mag >= 5.5 ? '5弱+' : mag >= 4.5 ? '3–4級' : '1–2級',
        timeStr: twStr,
        timestamp: tMs,
        locationZh: props.place || '台灣海域/陸地',
        lat: Number(lat.toFixed(3)),
        lng: Number(lng.toFixed(3)),
        url: props.url || 'https://earthquake.usgs.gov/',
      });
    });
  }

  // 4. Taipei City YouBike 2.0 (1,800+ live stations)
  const youbikeStations = [];
  if (ybRes.status === 'fulfilled' && Array.isArray(ybRes.value)) {
    ybRes.value.forEach((st) => {
      const lat = Number(st.latitude);
      const lng = Number(st.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 24.5 || lat > 25.4) return;
      youbikeStations.push({
        id: st.sno,
        zh: String(st.sna || '').replace(/^YouBike2\.0_/, ''),
        en: String(st.snaen || st.sna || '').replace(/^YouBike2\.0_/, ''),
        area: st.sarea || '',
        address: st.ar || '',
        lat,
        lng,
        bikes: Number(st.available_rent_bikes ?? 0),
        docks: Number(st.available_return_bikes ?? 0),
        total: Number(st.Quantity ?? 0),
        active: st.act === '1',
        updated: st.mday || '',
      });
    });
  }

  // 5. Taipei City Live Carparks
  const carparks = [];
  if (status.carparks) {
    const vacMap = {};
    (cpVacRes.value?.data?.park || []).forEach((v) => {
      if (v.id && Number.isFinite(Number(v.availablecar)) && Number(v.availablecar) >= 0) {
        vacMap[v.id] = Number(v.availablecar);
      }
    });
    (cpDescRes.value?.data?.park || []).forEach((info) => {
      const vac = vacMap[info.id];
      if (vac === undefined) return;
      let lat = null;
      let lng = null;
      const ent = info.EntranceCoord?.EntrancecoordInfo?.[0];
      if (ent) {
        const x = Number(ent.Xcod);
        const y = Number(ent.Ycod);
        if (x > 24 && x < 26 && y > 120 && y < 123) {
          lat = x;
          lng = y;
        }
      }
      if (lat === null && info.tw97x && info.tw97y) {
        const conv = twd97ToWgs84(info.tw97x, info.tw97y);
        if (conv) {
          lat = conv[0];
          lng = conv[1];
        }
      }
      if (lat === null || lng === null) return;
      carparks.push({
        id: info.id,
        zh: info.name,
        en: info.name,
        area: info.area || '',
        address: info.address || '',
        payex: info.payex || '',
        totalcar: Number(info.totalcar ?? 0),
        vacancy: vac,
        lat,
        lng,
        countyId: 'tpe',
      });
    });
  }

  // 6. Enrich 22 Counties map
  const wxByCounty = Object.fromEntries(weatherStations.map((w) => [w.countyId, w]));
  const aqiByCounty = Object.fromEntries(aqiStations.map((a) => [a.countyId, a]));

  const countyLiveMap = {};
  COUNTIES.forEach((c) => {
    const wx = wxByCounty[c.id];
    const aq = aqiByCounty[c.id];
    const eqNear = usgsEarthquakes.filter(
      (eq) => haversineKm([c.center[0], c.center[1]], [eq.lat, eq.lng]) <= 90
    ).length;

    countyLiveMap[c.id] = {
      liveTemp: wx?.temp ?? null,
      apparentTemp: wx?.apparentTemp ?? null,
      humidity: wx?.humidity ?? null,
      liveRainfall: wx?.rain ?? 0,
      windKmh: wx?.windKmh ?? null,
      weatherCode: wx?.weatherCode ?? 0,
      liveAqi: aq?.aqi ?? null,
      livePm25: aq?.pm25 ?? null,
      liveEqCount: eqNear,
    };
  });

  return {
    status,
    weatherStations,
    aqiStations,
    usgsEarthquakes,
    youbikeStations,
    carparks,
    forecastByCounty,
    countyLiveMap,
  };
}
