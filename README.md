# 台脈通 TW Pulse (`kingtmc314/taiwananalysis`)

台灣全能地理與實時監察分析平台 — 支援 **2D 平面（Leaflet）與 3D 立體（MapLibre GL JS + AWS Terrarium DEM + OpenFreeMap 3D 建築）自由切換視覺化**，涵蓋 **5 大區域、22 縣市、48 個都會生活圈與 68 項即時圖層**，整合實時地震、活動斷層、氣象警特報、雷達回波、NCDR 防災示警、雙鐵四捷輕軌纜車、興建與規劃中鐵路道路、54 段國道隧道大橋曲面路況、桃園機場航班、台北 YouBike 2.0 與即時停車場、中油牌價及全台水庫/電廠/醫院/百岳/夜市圖層。

## 開發與建置

```bash
npm install
npm run dev
npm run lint
npm run build
```

## 即時資料擷取腳本 (`scripts/`)

- `python3 scripts/build_tw_counties_geojson.py` — 產生 22 縣市界線 GeoJSON (`public/data/tw-22-counties.geojson`)
- `python3 scripts/build_tw_highways.py` — 透過 OSRM 產生 54 段國道/快道/隧道/大橋曲面線 (`public/data/tw-highway-segments.json`)
- `python3 scripts/fetch_tw_live.py` — 擷取 CWA 地震與警特報、NCDR 災害示警、中油牌價及即時定位新聞 (`public/data/tw-city-live.json`)
- `python3 scripts/fetch_tw_flights.py` — 擷取桃園機場 TPE 實時航班 (`public/data/tw-flights-live.json`)