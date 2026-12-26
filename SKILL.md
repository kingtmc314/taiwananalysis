---
name: tw-infomap-pro
description: Development, data-pipeline, transit-geometry, geocoding, and deployment guide for TW InfoMap Pro (kingtmc314/taiwananalysis). Use whenever editing Taiwan map layers, THSR/TRA/MRT/LRT tracks, highway polylines, CWA/NCDR/USGS/YouBike/CPC feeds, Leaflet popups/drawers, or deploying to GitHub Pages and Vercel.
---

# TW InfoMap Pro (`kingtmc314/taiwananalysis`)

## 1. Repository & Live Deployments
- **Workspace**: `/home/antigravity/kingtmc314/taiwananalysis`
- **Stack**: React 19 + Vite + Leaflet (`leaflet`, 2D) + MapLibre GL JS (`maplibre-gl`, lazy-loaded 3D terrain/buildings/extrusion) + `lucide-react` + Chart.js + Python 3.12 data scripts.
- **GitHub Pages**: `https://kingtmc314.github.io/taiwananalysis/`
- **Hourly Auto-Refresh**: GitHub Actions `.github/workflows/refresh-data.yml` periodically commits refreshed `public/data/` snapshots to `main`. Run `git pull --rebase origin main && git push origin main` if a push is rejected.

## 2. Core Architecture & File Map
| Area | Key Files | Notes |
| --- | --- | --- |
| App State & Drawers | `src/App.jsx` | Central overlay toggles, `selectedPoi`, `selectedRailStation`, `poiExpanded`, `userLocation`, and data fetches. |
| Interactive Map | `src/components/TWMapCanvas.jsx` | Direct Leaflet map with custom z-ordered panes, NLSC EMAP/Light/Topo/Satellite + OSM fallback, universal `popupopen` + `MutationObserver` `"詳情 ›"` button injection, and CWA radar overlay. |
| Detail Drawers | `src/components/PoiDetailDrawer.jsx`, `src/components/RailLiveDrawer.jsx`, `src/components/RouteSearchDrawer.jsx`, `src/components/JourneyPlannerDrawer.jsx` | Full side drawers opened **only** after user clicks `"詳情 ›"` inside a map popup (2-stage UX across all layers). |
| Main Stylesheet | `src/styles/index.css` | Main CSS file (NOT `src/index.css`). Includes `.tw-popup-detail-footer`, `.tw-popup-detail-btn`, `@keyframes twPinPulse`, `.kpi-desktop-only`, `.desktop-only-tool`, `.legend-clean-hidden`. |
| Changelog & Version | `src/data/changelogData.js` | Exports `APP_VERSION`, `APP_RELEASE_DATE`, `CHANGELOG_RELEASES`. Always bump `APP_VERSION` on every deploy. |
| Taiwan Regions & 22 Counties | `src/data/twData.js`, `scripts/build_tw_counties_geojson.py` -> `public/data/tw-22-counties.geojson` | 5 Regions, 22 Counties/Cities, 48 Urban Hubs, 15 metrics. |
| Taiwan Rail Network | `scripts/build_tw_rail_osm.py` -> `public/data/tw-rail-tracks.json`, `src/data/twRailData.js` | 23 OSM-aligned lines & 512 active stations (12 THSR, 243 TRA incl. 4 branches, 119 Taipei MRT, 22 TY MRT, 18 Taichung MRT, 38 KHH MRT, 60 LRT) + `findStationByCode` + `RAIL_WALK_INTERCHANGES` + `estimateLiveRailDepartures`. |
| 54 Highways & Bridges | `scripts/build_tw_highways_osm.py` -> `public/data/tw-highway-segments.json`, `src/data/twHighwaysData.js`, `src/components/HighwaysDrawer.jsx` | 54 OSM-aligned curved freeway/expressway/tunnel/bridge corridors (218 polylines) across 4 states (`incident` `#dc2626`, `congested` `#ea580c`, `moderate` `#f59e0b`, `smooth` `#16a34a`) + ETC toll calculator. |
| Nature, Trails & Ferries | `scripts/build_tw_nature_and_ferries.py` -> `public/data/tw-protected-areas.geojson`, `public/data/tw-trails.json`, `public/data/tw-ferry-routes.json` | 177 OSM protected areas/national parks, 29 running/cycling/hiking trails, and 13 island/harbor ferry routes. |
| 6-Hub 56 Layers & POI Packs | `scripts/build_tw_osm_pois.py` -> `public/data/tw-*.json`, `scripts/verify_alignments.py` | 25,483 POIs/webcams/events balanced across all 22 counties in 7 lazy-loaded JSON packs (`transport`, `places`, `fitness`, `schools`, `medical`, `civic`, `events`), animated vehicles (`twVehicleEstimator.js`), and 4 feature drawers (`EventsDrawer`, `SmartRunningDrawer`, `MedicalWaitDrawer`, `PortsFerryDrawer`). |
| Live Feeds & Geocoder | `src/services/twLiveApi.js`, `src/services/realtimeApi.js`, `api/tw-live.js`, `scripts/fetch_tw_live.py`, `scripts/fetch_tw_flights.py` | CWA earthquakes & warnings, USGS seismic, NCDR alerts, Open-Meteo 22-county weather & AQI, Taipei YouBike 2.0 & Carparks (TWD97->WGS84), CPC fuel, TPE flights, PTS/CNA/LTN news RSS with 4-tier geocoder (`±25m` jitter). |
| Modern Vector Map Icons | `src/utils/mapPinIcons.js` | Minimalist geometric SVG pins (`buildVectorPinHtml`, `renderSvgGlyph`) with optional pulse rings. Zero OS emojis on the map. |
| Math & Projection Utilities | `src/utils/metrics.js` | `haversineKm([lat1, lon1], [lat2, lon2])` takes **two `[lat, lng]` arrays**, NOT 4 scalars! Also exports `twd97ToWgs84(x, y)`. |

## 3. Domain Rules & Invariants
1. **Clean-Start Defaults**: `activeMetric` defaults to `'none'` and ALL `overlays` default to `false` in `src/App.jsx`.
2. **Mobile HUD (`<= 820px`)**: TopBar hides secondary chips via `.kpi-desktop-only`, toolbar hides extra tools via `.desktop-only-tool`, legend hides via `.legend-clean-hidden` when `activeMetric === 'none'`, bottom bar offers 5 tabs (`地圖` / `圖層` / `新聞` / `路線` / `分析`).
3. **2-Stage Map Info Card UX**: Every marker click opens its Leaflet popup with `"詳情 ›"` first; never auto-open `PoiDetailDrawer` / `RailLiveDrawer` on first tap.
4. **Vector SVG Pins**: Always use `buildVectorPinHtml` / `renderSvgGlyph` or crisp geometric vector circle markers on the map.
5. **No Circle Traffic Halos**: Render highway traffic exclusively as curved white-cased colored polylines.

## 4. Pre-Commit & Post-Deploy Checklist
1. `npx oxlint -A all -D no-undef src/`
2. `npm run build`
3. `git push origin main || (git pull --rebase origin main && git push origin main)`
4. Watch GitHub Actions `Deploy to GitHub Pages` run and verify `https://kingtmc314.github.io/taiwananalysis/` returns HTTP 200 and current `APP_VERSION`.
