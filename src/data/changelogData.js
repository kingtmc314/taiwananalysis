export const APP_VERSION = 'v1.0.0';
export const APP_RELEASE_DATE = '2026-12-08';

export const CHANGELOG_RELEASES = [
  {
    version: 'v1.0.0',
    date: '2026-12-08',
    title_zh: 'TW InfoMap Pro 正式發布 — 全台 22 縣市實時監察與交通地理分析平台',
    title_en: 'TW InfoMap Pro Launch — Taiwan Island-Wide GIS & Real-Time Monitoring',
    highlights_zh: [
      '完整覆蓋台灣 5 大區域、22 縣市及 48 個都會生活圈熱點，內建 15 項實時與人口社經統計指標色塊圖層。',
      '雙階段地圖互動卡片（先顯示精簡 Leaflet 資訊彈窗，點選「詳情 ›」才展開右側完整面板），全圖層統一使用幾何向量 SVG 地圖圖標。',
      '整合中央氣象署 (CWA) 實時有感地震報告與雷達回波、USGS 地震即時流、NCDR 災害示警、Open-Meteo 22 縣市氣象與空品 (AQI)。',
      '高鐵 (THSR)、台鐵環島幹線 (TRA)、北中桃高四都捷運、淡海/安坑/高雄輕軌與跨系統步行轉乘連通道，支援多運具車程車資規劃。',
      '54 段國道、省道快速公路、雪山隧道、蘇花改、南迴改及跨海大橋 Google Maps 風格實時曲面路況線與 ETC 通行費估算。',
      '整合桃園機場 (TPE) 實時航班、台北 YouBike 2.0 (1,800+站)、台北即時停車場、中油牌價、21 座水庫、電廠、醫院、國家公園、百岳及全台夜市。',
    ],
    highlights_en: [
      'Full coverage of 5 Regions, 22 Counties/Cities, and 48 Urban Hubs with 15 live & socioeconomic choropleth metrics.',
      '2-stage map popup UX (concise Leaflet popup first, expanding full side drawer only on "Details ›") with crisp geometric vector SVG markers.',
      'Integrates CWA felt earthquakes & live radar overlay, USGS Taiwan seismic stream, NCDR CAP alerts, and Open-Meteo 22-county weather & AQI.',
      'THSR, TRA island-wide rail, Taipei/Taoyuan/Taichung/Kaohsiung MRT, LRT lines, and multimodal Taiwan journey planner.',
      '54 curved highway, tunnel & bridge corridors with 4-state live traffic polylines and Taiwan ETC toll estimation.',
      'Live Taoyuan Airport (TPE) flights, Taipei YouBike 2.0, Taipei live carparks, CPC fuel prices, 21 reservoirs, power plants, hospitals, parks, peaks & night markets.',
    ],
  },
];

export const DATA_SOURCES_CATALOG = [
  {
    name_zh: '內政部國土測繪中心 (NLSC)',
    name_en: 'NLSC WMTS & Taiwan Atlas',
    desc_zh: '台灣通用電子地圖、淡色底圖、地形圖、正射影像圖磚及 22 縣市界線。',
    desc_en: 'Taiwan EMAP, light, topo, satellite WMTS tiles & 22 county boundaries.',
  },
  {
    name_zh: '交通部中央氣象署 (CWA)',
    name_en: 'Central Weather Administration (CWA)',
    desc_zh: '顯著/小區域有感地震報告、天氣警特報、各縣市逐時天氣預報及全台降雨雷達回波圖。',
    desc_en: 'Felt earthquake catalog, bilingual weather warnings, county bulletins & radar echo.',
  },
  {
    name_zh: '國家災害防救科技中心 (NCDR)',
    name_en: 'NCDR Disaster CAP Alerts',
    desc_zh: '全台降雨、強風、地震、海嘯及水庫放水等民生防災示警推播。',
    desc_en: 'Island-wide emergency CAP alerts covering rainfall, wind, seismic & water.',
  },
  {
    name_zh: 'Open-Meteo & 美國地質調查局 (USGS)',
    name_en: 'Open-Meteo Weather/AQI & USGS Seismic',
    desc_zh: '22 縣市逐時氣溫/濕度/雨量/風速/UV、US AQI/PM2.5 及台灣海域即時地震監測。',
    desc_en: '22-county live weather/7-day forecast, US AQI/PM2.5 & Taiwan seismic stream.',
  },
  {
    name_zh: '桃園國際機場 (TPE) & 台灣中油 (CPC)',
    name_en: 'Taoyuan Airport (TPE) & CPC Fuel',
    desc_zh: 'T1/T2 實時客貨運起降航班動態與中油 92/95/98 無鉛及超級柴油官方牌價。',
    desc_en: 'Live TPE Terminal 1/2 departures & arrivals and official CPC retail fuel prices.',
  },
  {
    name_zh: '台北市交通局 & 台灣公共新聞 RSS',
    name_en: 'Taipei DOT Open Data & Taiwan News RSS',
    desc_zh: '1,800+ 站 YouBike 2.0 實時車位、台北市即時停車場剩餘車位，以及公視/中央社/自由即時新聞地理定位。',
    desc_en: '1,800+ live YouBike 2.0 docks, Taipei live parking vacancies, and geocoded PTS/CNA/LTN news.',
  },
];
