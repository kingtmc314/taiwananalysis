import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Compass,
  Crosshair,
  Maximize2,
  Navigation,
  Radar,
  Ruler,
} from 'lucide-react';
import { METRIC_BY_ID, TERRITORY_CENTER, TERRITORY_ZOOM, URBAN_HUBS } from '../data/twData';
import { TW_HIGHWAYS, evaluateHighwayLive } from '../data/twHighwaysData';
import {
  TW_AIRPORTS,
  TW_ATTRACTIONS,
  TW_BAIYUE_PEAKS,
  TW_ENERGY_HUBS,
  TW_HOSPITALS,
  TW_NATIONAL_PARKS,
  TW_NIGHT_MARKETS,
  TW_PORTS,
  TW_POWER_PLANTS,
  TW_RESERVOIRS,
  TW_UNIVERSITIES_PARKS,
} from '../data/twPoisData';
import {
  ALL_RAIL_LINES,
  RAIL_STATIONS,
  RAIL_STATION_LIST,
  RAIL_WALK_INTERCHANGES,
  estimateLiveRailDepartures,
} from '../data/twRailData';
import { wmoCodeLabel } from '../services/realtimeApi';
import { buildVectorPinHtml } from '../utils/mapPinIcons';
import {
  formatMetricValue,
  getAqiBadgeStyle,
  getChoroplethColor,
  getEarthquakeColor,
  haversineKm,
} from '../utils/metrics';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default function TWMapCanvas({
  lang,
  countiesGeo,
  enrichedCounties,
  highwaySegments,
  regionFilter,
  activeMetric,
  basemap,
  overlays,
  selectedRailSystems,
  liveData,
  cityLive,
  earthquakes,
  selectedCountyId,
  selectedRailStation,
  selectedPoi,
  focusTarget,
  userLocation,
  activeJourneyOverlay,
  highlightedLineCode,
  onSelectCounty,
  onSelectRailStation,
  onExpandRailStation,
  onSelectPoi,
  onExpandPoi,
  onLocateMe,
  onOpenJourneyPlanner,
  onToggleOverlay,
  onResetView,
}) {
  const isZh = lang === 'zh';
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const tileRef = useRef(null);
  const labelTileRef = useRef(null);
  const layerRefs = useRef({});
  const activeDetailCallbackRef = useRef(null);

  const [hoveredCounty, setHoveredCounty] = useState(null);
  const [measureMode, setMeasureMode] = useState(false);
  const [measurePts, setMeasurePts] = useState([]);
  const [zoomLevel, setZoomLevel] = useState(TERRITORY_ZOOM);

  const countyById = useMemo(
    () => Object.fromEntries((enrichedCounties || []).map((c) => [c.id, c])),
    [enrichedCounties]
  );

  // Metric min/max for choropleth ramp
  const metricStats = useMemo(() => {
    if (activeMetric === 'none') return { min: 0, max: 1 };
    const vals = (enrichedCounties || [])
      .map((c) => Number(c[activeMetric]))
      .filter((v) => Number.isFinite(v));
    if (!vals.length) return { min: 0, max: 1 };
    return { min: Math.min(...vals), max: Math.max(...vals) };
  }, [enrichedCounties, activeMetric]);

  // Keep current detail expand callback accessible for universal popup button
  useEffect(() => {
    if (selectedRailStation) {
      activeDetailCallbackRef.current = () => onExpandRailStation?.(selectedRailStation);
    } else if (selectedPoi) {
      activeDetailCallbackRef.current = () => onExpandPoi?.();
    } else {
      activeDetailCallbackRef.current = null;
    }
  }, [selectedRailStation, selectedPoi, onExpandRailStation, onExpandPoi]);

  // 1. Initialize Leaflet Map once
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;
    const map = L.map(mapElRef.current, {
      center: TERRITORY_CENTER,
      zoom: TERRITORY_ZOOM,
      minZoom: 6,
      maxZoom: 19,
      zoomControl: false,
      preferCanvas: true,
    });

    // Custom z-ordered panes
    map.createPane('countyPane').style.zIndex = 310;
    map.createPane('radarPane').style.zIndex = 360;
    map.createPane('highwayPane').style.zIndex = 410;
    map.createPane('railTrackPane').style.zIndex = 440;
    map.createPane('railStationPane').style.zIndex = 470;
    map.createPane('poiBadgePane').style.zIndex = 510;
    map.createPane('alertPane').style.zIndex = 560;

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.control.scale({ position: 'bottomleft', imperial: false }).addTo(map);

    // Prepare LayerGroups
    const keys = [
      'counties',
      'radar',
      'highways',
      'railTracks',
      'railStations',
      'earthquakes',
      'ncdrAlerts',
      'weather',
      'aqi',
      'liveNews',
      'trafficIncidents',
      'waterPowerAlerts',
      'youbike',
      'carparks',
      'reservoirs',
      'powerPlants',
      'hospitals',
      'airports',
      'ports',
      'parks',
      'peaks',
      'nightMarkets',
      'attractions',
      'universities',
      'energyHubs',
      'urbanHubs',
      'journey',
      'measure',
      'userGps',
    ];
    keys.forEach((k) => {
      layerRefs.current[k] = L.layerGroup().addTo(map);
    });

    const onZoom = () => setZoomLevel(map.getZoom());
    map.on('zoomend', onZoom);

    // Universal 2-stage Popup "詳情 ›" button injection + MutationObserver
    let popupObs = null;
    const ensurePopupDetailButton = (contentEl) => {
      if (!contentEl) return;
      // Only inject if there's an active detail target and popup didn't opt out
      if (contentEl.querySelector('.tw-popup-no-detail')) return;
      if (contentEl.querySelector('.tw-popup-detail-footer')) return;
      if (!activeDetailCallbackRef.current) return;

      const footer = document.createElement('div');
      footer.className = 'tw-popup-detail-footer';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tw-popup-detail-btn';
      btn.textContent = isZh ? '詳情 ›' : 'Details ›';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        map.closePopup();
        activeDetailCallbackRef.current?.();
      });
      footer.appendChild(btn);
      contentEl.appendChild(footer);
    };

    const onPopupOpen = (ev) => {
      if (popupObs) {
        popupObs.disconnect();
        popupObs = null;
      }
      const contentEl = ev.popup?.getElement?.()?.querySelector('.leaflet-popup-content');
      if (!contentEl) return;
      // Wait 1 microtask so React state updates (onSelectPoi) land before reading activeDetailCallbackRef
      setTimeout(() => {
        ensurePopupDetailButton(contentEl);
        if (typeof MutationObserver !== 'undefined') {
          popupObs = new MutationObserver(() => ensurePopupDetailButton(contentEl));
          popupObs.observe(contentEl, { childList: true });
        }
      }, 0);
    };

    const onPopupClose = () => {
      if (popupObs) {
        popupObs.disconnect();
        popupObs = null;
      }
    };

    map.on('popupopen', onPopupOpen);
    map.on('popupclose', onPopupClose);

    let resizeTimer = null;
    const handleResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        try {
          map.invalidateSize({ animate: false });
        } catch {
          // ignore
        }
      }, 100);
    };
    window.addEventListener('resize', handleResize);
    const resizeObs =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    if (resizeObs) resizeObs.observe(mapElRef.current);

    mapRef.current = map;
    return () => {
      map.off('zoomend', onZoom);
      map.off('popupopen', onPopupOpen);
      map.off('popupclose', onPopupClose);
      if (popupObs) popupObs.disconnect();
      window.removeEventListener('resize', handleResize);
      if (resizeObs) resizeObs.disconnect();
      if (resizeTimer) clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
    };
  }, [isZh]);

  // 2. Basemap switcher (NLSC EMAP / Light / Topo / Satellite + OSM fallback)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) {
      map.removeLayer(tileRef.current);
      tileRef.current = null;
    }
    if (labelTileRef.current) {
      map.removeLayer(labelTileRef.current);
      labelTileRef.current = null;
    }

    const nlscAttr = '© <a href="https://maps.nlsc.gov.tw/" target="_blank">國土測繪中心 NLSC</a>';
    const osmAttr = '© <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>';

    let url = 'https://wmts.nlsc.gov.tw/wmts/EMAP/default/GoogleMapsCompatible/{z}/{y}/{x}';
    let attr = nlscAttr;
    if (basemap === 'nlsc_light') {
      url = 'https://wmts.nlsc.gov.tw/wmts/EMAP2/default/GoogleMapsCompatible/{z}/{y}/{x}';
    } else if (basemap === 'nlsc_topo') {
      url = 'https://wmts.nlsc.gov.tw/wmts/EMAP5/default/GoogleMapsCompatible/{z}/{y}/{x}';
    } else if (basemap === 'nlsc_sat') {
      url = 'https://wmts.nlsc.gov.tw/wmts/PHOTO2/default/GoogleMapsCompatible/{z}/{y}/{x}';
    } else if (basemap === 'osm') {
      url = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
      attr = osmAttr;
    }

    const baseLayer = L.tileLayer(url, { attribution: attr, maxZoom: 19, crossOrigin: true });
    let switchedFallback = false;
    baseLayer.on('tileerror', () => {
      if (!switchedFallback && basemap !== 'osm') {
        switchedFallback = true;
        baseLayer.setUrl('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png');
      }
    });
    baseLayer.addTo(map);
    tileRef.current = baseLayer;

    if (basemap === 'nlsc_sat') {
      const lbl = L.tileLayer(
        'https://wmts.nlsc.gov.tw/wmts/EMAP2/default/GoogleMapsCompatible/{z}/{y}/{x}',
        { opacity: 0.68, maxZoom: 19, crossOrigin: true }
      );
      lbl.addTo(map);
      labelTileRef.current = lbl;
    }
  }, [basemap]);

  // 3. Focus map when parent triggers a jump / reset
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget) return;
    if (focusTarget.reset) {
      map.flyTo(TERRITORY_CENTER, TERRITORY_ZOOM, { duration: 0.65 });
      return;
    }
    if (Number.isFinite(focusTarget.lat) && Number.isFinite(focusTarget.lng)) {
      map.flyTo([focusTarget.lat, focusTarget.lng], focusTarget.zoom || 13, { duration: 0.65 });
    }
  }, [focusTarget]);

  // 4. Measure distance clicks
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const onClick = (e) => {
      if (!measureMode) return;
      setMeasurePts((prev) => [...prev, [e.latlng.lat, e.latlng.lng]]);
    };
    map.on('click', onClick);
    return () => map.off('click', onClick);
  }, [measureMode]);

  useEffect(() => {
    const grp = layerRefs.current.measure;
    if (!grp) return;
    grp.clearLayers();
    if (!measurePts.length) return;
    if (measurePts.length >= 2) {
      L.polyline(measurePts, { color: '#0f172a', weight: 3, dashArray: '6 5' }).addTo(grp);
    }
    measurePts.forEach((pt, idx) => {
      L.circleMarker(pt, {
        radius: 5,
        color: '#ffffff',
        weight: 2,
        fillColor: idx === 0 ? '#16a34a' : '#dc2626',
        fillOpacity: 1,
      }).addTo(grp);
    });
  }, [measurePts]);

  // 5. 22 Counties Choropleth / Clean Outlines
  useEffect(() => {
    const grp = layerRefs.current.counties;
    if (!grp) return;
    grp.clearLayers();
    if (!countiesGeo?.features?.length) return;

    const geoLayer = L.geoJSON(countiesGeo, {
      pane: 'countyPane',
      style: (feature) => {
        const cid = feature.properties?.id;
        const cObj = countyById[cid];
        const inRegion = regionFilter === 'all' || cObj?.regionId === regionFilter;
        const isSelected = selectedCountyId === cid;
        const hasMetric = activeMetric !== 'none';
        const val = hasMetric ? Number(cObj?.[activeMetric]) : null;
        const fillColor = hasMetric
          ? getChoroplethColor(val, metricStats.min, metricStats.max, activeMetric)
          : '#0b5cab';

        return {
          color: isSelected ? '#0f172a' : inRegion ? '#334155' : '#94a3b8',
          weight: isSelected ? 2.6 : hasMetric ? 1.4 : 1.0,
          opacity: inRegion ? 0.72 : 0.28,
          fillColor,
          fillOpacity: hasMetric ? (inRegion ? 0.56 : 0.14) : isSelected ? 0.12 : 0.01,
        };
      },
      onEachFeature: (feature, layer) => {
        const cid = feature.properties?.id;
        layer.on('mouseover', () => {
          const cObj = countyById[cid];
          if (cObj) setHoveredCounty(cObj);
          layer.setStyle({ weight: 2.4, color: '#0b5cab' });
        });
        layer.on('mouseout', () => {
          setHoveredCounty(null);
          geoLayer.resetStyle(layer);
        });
        layer.on('click', () => {
          if (measureMode) return;
          onSelectCounty?.(cid);
        });
      },
    });
    geoLayer.addTo(grp);
  }, [countiesGeo, countyById, regionFilter, activeMetric, metricStats, selectedCountyId, measureMode, onSelectCounty]);

  // 6. CWA Live Rainfall Radar Image Overlay
  useEffect(() => {
    const grp = layerRefs.current.radar;
    if (!grp) return;
    grp.clearLayers();
    if (!overlays.radar) return;

    // CWA CV1_3600 Radar composite coverage bounds around Taiwan
    const bounds = [
      [19.0, 117.3],
      [27.0, 125.3],
    ];
    L.imageOverlay(
      `https://www.cwa.gov.tw/Data/radar/CV1_3600.png?t=${Math.floor(Date.now() / 300000)}`,
      bounds,
      { opacity: 0.58, pane: 'radarPane', interactive: false }
    ).addTo(grp);
  }, [overlays.radar]);

  // 7. 54 Curved Highway, Tunnel & Bridge Traffic Polylines (Google Maps Style, NO circle halos)
  useEffect(() => {
    const grp = layerRefs.current.highways;
    if (!grp) return;
    grp.clearLayers();
    if (!overlays.highways || !highwaySegments?.segments?.length) return;

    highwaySegments.segments.forEach((seg) => {
      const meta = TW_HIGHWAYS.find((h) => h.id === seg.id) || seg;
      const ev = evaluateHighwayLive(meta, cityLive);
      const isHighlighted = highlightedLineCode === seg.id;

      (seg.lines || []).forEach((lineCoords) => {
        if (!lineCoords || lineCoords.length < 2) return;
        // White outer casing for crisp separation over NLSC basemap
        L.polyline(lineCoords, {
          pane: 'highwayPane',
          color: '#ffffff',
          weight: isHighlighted ? 9 : 6.5,
          opacity: 0.92,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(grp);

        const line = L.polyline(lineCoords, {
          pane: 'highwayPane',
          color: ev.color,
          weight: isHighlighted ? 6 : 4,
          opacity: 0.96,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(grp);

        const openHighwayPopup = () => {
          onSelectPoi?.(
            {
              layer: 'highways',
              ...meta,
              live: ev,
            },
            false
          );
        };

        line.bindPopup(
          `<div style="min-width:210px;font-family:Inter,'Noto Sans TC',sans-serif;">
            <div style="font-size:11px;font-weight:800;color:${ev.color};">${escapeHtml(ev.labelZh)} · 預估時速 ${ev.estSpeedKmh} km/h</div>
            <div style="font-size:13.5px;font-weight:800;margin:2px 0;">${escapeHtml(meta.zh)}</div>
            <div style="font-size:11.5px;color:#475569;">${escapeHtml(meta.connectsZh || '')}</div>
            <div style="font-size:11px;color:#64748b;margin-top:4px;">長度 ${meta.lengthKm || '—'} km · 速限 ${meta.speedLimit || '—'} km/h</div>
          </div>`
        );
        line.on('click', openHighwayPopup);
      });

      // Vector badge for tunnels & cross-sea bridges
      if (meta.cat === 'tunnel' || meta.cat === 'bridge') {
        const icon = L.divIcon({
          className: '',
          iconSize: [26, 26],
          iconAnchor: [13, 13],
          html: buildVectorPinHtml({
            type: meta.cat === 'tunnel' ? 'tunnel' : 'bridge',
            bg: ev.color,
            size: 24,
            pulse: ev.flowKey === 'incident',
          }),
        });
        const m = L.marker([meta.lat, meta.lng], { icon, pane: 'poiBadgePane' }).addTo(grp);
        m.bindPopup(
          `<div style="min-width:205px;">
            <div style="font-size:11px;font-weight:800;color:${ev.color};">${escapeHtml(ev.labelZh)} · ${ev.estSpeedKmh} km/h</div>
            <div style="font-size:13.5px;font-weight:800;margin:2px 0;">${escapeHtml(meta.zh)}</div>
            <div style="font-size:11.5px;color:#475569;">${escapeHtml(meta.connectsZh || '')}</div>
          </div>`
        );
        m.on('click', () => onSelectPoi?.({ layer: 'highways', ...meta, live: ev }, false));
      }
    });
  }, [overlays.highways, highwaySegments, cityLive, highlightedLineCode, onSelectPoi]);

  // 8. Rail Tracks, Walk Interchanges & Stations (THSR, TRA, 4 MRTs, LRT)
  useEffect(() => {
    const trackGrp = layerRefs.current.railTracks;
    const stnGrp = layerRefs.current.railStations;
    if (!trackGrp || !stnGrp) return;
    trackGrp.clearLayers();
    stnGrp.clearLayers();

    const wantSys = new Set();
    if (overlays.thsr) wantSys.add('thsr');
    if (overlays.tra) wantSys.add('tra');
    if (overlays.mrt) {
      wantSys.add('tpe_mrt');
      wantSys.add('ty_mrt');
      wantSys.add('txg_mrt');
      wantSys.add('khh_mrt');
    }
    if (overlays.lrt) wantSys.add('lrt');

    const visibleSys = Array.from(wantSys).filter((s) => selectedRailSystems.includes(s));
    if (!visibleSys.length && !highlightedLineCode) return;

    const visibleStationCodes = new Set();

    ALL_RAIL_LINES.forEach((ln) => {
      const showLine = visibleSys.includes(ln.system) || highlightedLineCode === ln.code;
      if (!showLine) return;
      const pts = ln.stations.map((code) => RAIL_STATIONS[code]).filter(Boolean).map((s) => [s.lat, s.lng]);
      if (pts.length < 2) return;

      const isHi = highlightedLineCode === ln.code;
      L.polyline(pts, {
        pane: 'railTrackPane',
        color: '#ffffff',
        weight: isHi ? 8 : ln.system === 'thsr' ? 6.5 : 5,
        opacity: 0.9,
      }).addTo(trackGrp);

      L.polyline(pts, {
        pane: 'railTrackPane',
        color: ln.color,
        weight: isHi ? 5 : ln.system === 'thsr' ? 4 : 3,
        opacity: 0.95,
        dashArray: ln.system === 'thsr' ? '10 4' : undefined,
      }).addTo(trackGrp);

      ln.stations.forEach((c) => visibleStationCodes.add(c));
    });

    // Draw direct underground/paid-area walk interchanges
    RAIL_WALK_INTERCHANGES.forEach((x) => {
      const a = RAIL_STATIONS[x.from];
      const b = RAIL_STATIONS[x.virtualTo || x.to];
      if (!a || !b) return;
      if (!visibleStationCodes.has(x.from) && !visibleStationCodes.has(x.to)) return;
      L.polyline(
        [
          [a.lat, a.lng],
          [b.lat, b.lng],
        ],
        { pane: 'railTrackPane', color: '#ffffff', weight: 5, opacity: 0.9 }
      ).addTo(trackGrp);
      L.polyline(
        [
          [a.lat, a.lng],
          [b.lat, b.lng],
        ],
        { pane: 'railTrackPane', color: '#0f172a', weight: 2.5, dashArray: '4 4' }
      ).addTo(trackGrp);
    });

    // Clickable station nodes (Stage 1 popup first, NEVER auto-open drawer!)
    RAIL_STATION_LIST.forEach((stn) => {
      if (!visibleStationCodes.has(stn.code)) return;
      const primaryLine = ALL_RAIL_LINES.find((l) => stn.lines.includes(l.code));
      const isXfer = stn.lines.length > 1 || stn.systems.length > 1;
      const isSelected = selectedRailStation === stn.code;

      const marker = L.circleMarker([stn.lat, stn.lng], {
        pane: 'railStationPane',
        radius: isSelected ? 7.5 : isXfer ? 6 : 4.5,
        color: isSelected ? '#0f172a' : '#ffffff',
        weight: isSelected ? 2.5 : 1.8,
        fillColor: primaryLine?.color || '#0b5cab',
        fillOpacity: 1,
      }).addTo(stnGrp);

      marker.on('click', () => {
        onSelectRailStation?.(stn.code, false);
        const liveGroups = estimateLiveRailDepartures(stn.code, new Date());
        const pills = stn.lines
          .map((lc) => {
            const line = ALL_RAIL_LINES.find((l) => l.code === lc);
            return `<span style="display:inline-block;padding:1px 6px;border-radius:999px;background:${line?.color || '#334155'};color:#fff;font-size:10px;font-weight:800;margin-right:3px;">${escapeHtml(line?.code || lc)}</span>`;
          })
          .join('');
        const etaRows = liveGroups
          .slice(0, 2)
          .map((g) => {
            const d0 = g.directions[0];
            const t0 = d0?.trains?.[0];
            if (!t0) return '';
            return `<div style="font-size:11px;color:#334155;margin-top:3px;">• ${escapeHtml(g.lineZh.split(' ')[0])} 往 ${escapeHtml(t0.destZh)}：<b>${escapeHtml(t0.labelZh)}</b></div>`;
          })
          .join('');

        marker
          .bindPopup(
            `<div style="min-width:215px;">
              <div style="margin-bottom:4px;">${pills}</div>
              <div style="font-size:14px;font-weight:800;">${escapeHtml(stn.name_zh)}</div>
              <div style="font-size:11px;color:#64748b;">${escapeHtml(stn.name_en)}</div>
              ${etaRows}
            </div>`
          )
          .openPopup();
      });
    });
  }, [overlays.thsr, overlays.tra, overlays.mrt, overlays.lrt, selectedRailSystems, highlightedLineCode, selectedRailStation, onSelectRailStation]);

  // 9. Earthquakes Layer (CWA + USGS)
  useEffect(() => {
    const grp = layerRefs.current.earthquakes;
    if (!grp) return;
    grp.clearLayers();
    if (!overlays.earthquakes || !earthquakes?.length) return;

    earthquakes.forEach((eq, idx) => {
      if (!Number.isFinite(eq.lat) || !Number.isFinite(eq.lng)) return;
      const color = getEarthquakeColor(eq.magnitude);
      const radiusM = Math.max(8000, (eq.magnitude || 3) * 9000);
      L.circle([eq.lat, eq.lng], {
        pane: 'alertPane',
        radius: radiusM,
        color,
        weight: 1.4,
        opacity: 0.55,
        fillColor: color,
        fillOpacity: 0.1,
        interactive: false,
      }).addTo(grp);

      const icon = L.divIcon({
        className: '',
        iconSize: [72, 24],
        iconAnchor: [36, 12],
        html: buildVectorPinHtml({
          type: 'earthquake',
          bg: color,
          pulse: idx === 0 || eq.magnitude >= 4.5,
          label: `M${eq.magnitude}`,
        }),
      });
      const m = L.marker([eq.lat, eq.lng], { icon, pane: 'alertPane' }).addTo(grp);
      m.bindPopup(
        `<div style="min-width:215px;">
          <div style="font-size:11px;font-weight:800;color:${color};">${escapeHtml(eq.source)} · ${escapeHtml(eq.eqNo)}</div>
          <div style="font-size:14px;font-weight:800;margin:2px 0;">規模 ${eq.magnitude} · 最大震度 ${escapeHtml(eq.maxIntensity)}</div>
          <div style="font-size:11.5px;color:#334155;">${escapeHtml(eq.locationZh)}</div>
          <div style="font-size:11px;color:#64748b;margin-top:3px;">時間 ${escapeHtml(eq.timeStr)} · 深度 ${eq.depthKm} km</div>
        </div>`
      );
      m.on('click', () => onSelectPoi?.({ layer: 'earthquakes', zh: `M${eq.magnitude} ${eq.locationZh}`, en: `M${eq.magnitude} Earthquake`, ...eq }, false));
    });
  }, [overlays.earthquakes, earthquakes, onSelectPoi]);

  // 10. NCDR Alerts, Live News, Traffic Incidents & Water/Power Alerts
  useEffect(() => {
    const ncdrGrp = layerRefs.current.ncdrAlerts;
    const newsGrp = layerRefs.current.liveNews;
    const incGrp = layerRefs.current.trafficIncidents;
    const utilGrp = layerRefs.current.waterPowerAlerts;
    if (!ncdrGrp || !newsGrp || !incGrp || !utilGrp) return;
    ncdrGrp.clearLayers();
    newsGrp.clearLayers();
    incGrp.clearLayers();
    utilGrp.clearLayers();

    if (overlays.ncdr_alerts) {
      (cityLive?.ncdrAlerts || [])
        .filter((a) => a.hasLocation && Number.isFinite(a.lat) && Number.isFinite(a.lng))
        .forEach((a) => {
          const bg = a.dismissed ? '#64748b' : '#d97706';
          const icon = L.divIcon({
            className: '',
            iconSize: [28, 28],
            iconAnchor: [14, 14],
            html: buildVectorPinHtml({ type: a.dismissed ? 'cleared' : 'alert', bg, size: 26, pulse: !a.dismissed }),
          });
          const m = L.marker([a.lat, a.lng], { icon, pane: 'alertPane' }).addTo(ncdrGrp);
          m.bindPopup(
            `<div style="min-width:215px;">
              <div style="font-size:11px;font-weight:800;color:${bg};">NCDR 災害示警 · ${escapeHtml(a.category)}</div>
              <div style="font-size:13px;font-weight:800;margin:2px 0;">${escapeHtml(a.locationZh)}</div>
              <div style="font-size:11.5px;color:#334155;line-height:1.45;">${escapeHtml(a.summary?.slice(0, 140) || a.title)}</div>
            </div>`
          );
          m.on('click', () => onSelectPoi?.({ layer: 'ncdr_alerts', zh: `${a.category} · ${a.locationZh}`, en: a.title, ...a }, false));
        });
    }

    if (overlays.live_news) {
      (cityLive?.liveNews || [])
        .filter((n) => n.hasLocation && Number.isFinite(n.lat) && Number.isFinite(n.lng))
        .forEach((n) => {
          const bg =
            n.cat === 'earthquake'
              ? '#dc2626'
              : n.cat === 'traffic'
                ? '#ea580c'
                : n.cat === 'weather'
                  ? '#0284c7'
                  : '#4f46e5';
          const icon = L.divIcon({
            className: '',
            iconSize: [26, 26],
            iconAnchor: [13, 13],
            html: buildVectorPinHtml({ type: 'news', bg, size: 24 }),
          });
          const m = L.marker([n.lat, n.lng], { icon, pane: 'poiBadgePane' }).addTo(newsGrp);
          m.bindPopup(
            `<div style="min-width:220px;">
              <div style="font-size:11px;font-weight:800;color:${bg};">${escapeHtml(n.source)} · ${escapeHtml(n.locationZh)}</div>
              <div style="font-size:13px;font-weight:800;margin:3px 0;line-height:1.35;">${escapeHtml(n.title)}</div>
              <div style="font-size:11px;color:#64748b;">${escapeHtml(n.pubDate || '')}</div>
            </div>`
          );
          m.on('click', () => onSelectPoi?.({ layer: 'live_news', zh: n.title, en: n.title, ...n }, false));
        });
    }

    if (overlays.traffic_incidents) {
      [...(cityLive?.trafficIncidents || []), ...(cityLive?.roadworks || [])].forEach((inc) => {
        if (!Number.isFinite(inc.lat) || !Number.isFinite(inc.lng)) return;
        const isRw = inc.id?.startsWith('rw-');
        const bg = isRw ? '#d97706' : '#dc2626';
        const icon = L.divIcon({
          className: '',
          iconSize: [26, 26],
          iconAnchor: [13, 13],
          html: buildVectorPinHtml({ type: isRw ? 'roadworks' : 'accident', bg, size: 25, pulse: !isRw }),
        });
        const m = L.marker([inc.lat, inc.lng], { icon, pane: 'alertPane' }).addTo(incGrp);
        m.bindPopup(
          `<div style="min-width:210px;">
            <div style="font-size:11px;font-weight:800;color:${bg};">${isRw ? '道路施工養護' : '道路事故/路況'} · ${escapeHtml(inc.matchedLocation || inc.locationZh || '')}</div>
            <div style="font-size:13px;font-weight:800;margin:2px 0;">${escapeHtml(inc.zh)}</div>
          </div>`
        );
        m.on('click', () => onSelectPoi?.({ layer: 'traffic_incidents', ...inc }, false));
      });
    }

    if (overlays.water_power_alerts) {
      (cityLive?.waterSuspensions || []).forEach((w) => {
        if (!Number.isFinite(w.lat)) return;
        const icon = L.divIcon({
          className: '',
          iconSize: [26, 26],
          iconAnchor: [13, 13],
          html: buildVectorPinHtml({ type: 'water', bg: '#0284c7', size: 25, pulse: true }),
        });
        const m = L.marker([w.lat, w.lng], { icon, pane: 'alertPane' }).addTo(utilGrp);
        m.bindPopup(`<div><b style="color:#0284c7;">停水通知</b><div style="font-weight:700;margin-top:2px;">${escapeHtml(w.zh)}</div></div>`);
        m.on('click', () => onSelectPoi?.({ layer: 'water_power_alerts', ...w }, false));
      });
      (cityLive?.powerOutages || []).forEach((p) => {
        if (!Number.isFinite(p.lat)) return;
        const icon = L.divIcon({
          className: '',
          iconSize: [26, 26],
          iconAnchor: [13, 13],
          html: buildVectorPinHtml({ type: 'power', bg: '#ca8a04', size: 25, pulse: true }),
        });
        const m = L.marker([p.lat, p.lng], { icon, pane: 'alertPane' }).addTo(utilGrp);
        m.bindPopup(`<div><b style="color:#ca8a04;">電力異常/停電</b><div style="font-weight:700;margin-top:2px;">${escapeHtml(p.zh)}</div></div>`);
        m.on('click', () => onSelectPoi?.({ layer: 'water_power_alerts', ...p }, false));
      });
    }
  }, [overlays.ncdr_alerts, overlays.live_news, overlays.traffic_incidents, overlays.water_power_alerts, cityLive, onSelectPoi]);

  // 11. 22-County Weather & AQI Badges
  useEffect(() => {
    const wxGrp = layerRefs.current.weather;
    const aqiGrp = layerRefs.current.aqi;
    if (!wxGrp || !aqiGrp) return;
    wxGrp.clearLayers();
    aqiGrp.clearLayers();

    if (overlays.weather && liveData?.weatherStations?.length) {
      liveData.weatherStations.forEach((w) => {
        const icon = L.divIcon({
          className: '',
          iconSize: [68, 24],
          iconAnchor: [34, 12],
          html: `<div class="tw-weather-badge">${escapeHtml(w.zh.slice(0, 2))} ${w.temp}°</div>`,
        });
        const m = L.marker([w.lat, w.lng], { icon, pane: 'poiBadgePane' }).addTo(wxGrp);
        m.bindPopup(
          `<div style="min-width:190px;">
            <div style="font-size:13.5px;font-weight:800;">${escapeHtml(w.zh)} 即時氣象</div>
            <div style="font-size:12px;margin-top:4px;">氣溫 <b>${w.temp}°C</b> (體感 ${w.apparentTemp ?? w.temp}°C)</div>
            <div style="font-size:11.5px;color:#475569;">${escapeHtml(wmoCodeLabel(w.weatherCode, 'zh'))} · 濕度 ${w.humidity ?? '—'}% · 雨量 ${w.rain} mm</div>
          </div>`
        );
        m.on('click', () => onSelectPoi?.({ layer: 'weather', ...w }, false));
      });
    }

    if (overlays.aqi && liveData?.aqiStations?.length) {
      liveData.aqiStations.forEach((a) => {
        const st = getAqiBadgeStyle(a.aqi);
        const icon = L.divIcon({
          className: '',
          iconSize: [52, 22],
          iconAnchor: [26, 11],
          html: `<div class="tw-aqi-badge" style="background:${st.dot};color:#fff;">AQI ${a.aqi}</div>`,
        });
        const m = L.marker([a.lat, a.lng], { icon, pane: 'poiBadgePane' }).addTo(aqiGrp);
        m.bindPopup(
          `<div style="min-width:190px;">
            <div style="font-size:11px;font-weight:800;color:${st.color};">空氣品質 ${escapeHtml(st.zh)}</div>
            <div style="font-size:13.5px;font-weight:800;">${escapeHtml(a.zh)}</div>
            <div style="font-size:12px;margin-top:4px;">US AQI <b>${a.aqi}</b> · PM2.5 <b>${a.pm25 ?? '—'}</b> μg/m³</div>
          </div>`
        );
        m.on('click', () => onSelectPoi?.({ layer: 'aqi', ...a }, false));
      });
    }
  }, [overlays.weather, overlays.aqi, liveData, onSelectPoi]);

  // 12. Taipei YouBike 2.0 (Zoom-smart vector circles + detailed pins >= z14) & Live Carparks
  useEffect(() => {
    const ybGrp = layerRefs.current.youbike;
    const cpGrp = layerRefs.current.carparks;
    if (!ybGrp || !cpGrp) return;
    ybGrp.clearLayers();
    cpGrp.clearLayers();

    if (overlays.youbike && liveData?.youbikeStations?.length) {
      const showPins = zoomLevel >= 14;
      const bounds = mapRef.current?.getBounds?.();
      liveData.youbikeStations.forEach((yb) => {
        if (showPins && bounds && !bounds.pad(0.2).contains([yb.lat, yb.lng])) return;
        const color = yb.bikes === 0 ? '#dc2626' : yb.bikes <= 4 ? '#ea580c' : '#16a34a';
        const marker = showPins
          ? L.marker([yb.lat, yb.lng], {
              pane: 'poiBadgePane',
              icon: L.divIcon({
                className: '',
                iconSize: [44, 22],
                iconAnchor: [22, 11],
                html: buildVectorPinHtml({ type: 'youbike', bg: color, label: `${yb.bikes}` }),
              }),
            }).addTo(ybGrp)
          : L.circleMarker([yb.lat, yb.lng], {
              pane: 'poiBadgePane',
              radius: 4,
              color: '#ffffff',
              weight: 1,
              fillColor: color,
              fillOpacity: 0.9,
            }).addTo(ybGrp);

        marker.bindPopup(
          `<div style="min-width:200px;">
            <div style="font-size:11px;font-weight:800;color:${color};">YouBike 2.0 · ${escapeHtml(yb.area)}</div>
            <div style="font-size:13.5px;font-weight:800;margin:2px 0;">${escapeHtml(yb.zh)}</div>
            <div style="font-size:12px;">可借車輛：<b>${yb.bikes}</b> 輛 · 可還空位：<b>${yb.docks}</b> 格</div>
            <div style="font-size:11px;color:#64748b;margin-top:2px;">${escapeHtml(yb.address)}</div>
          </div>`
        );
        marker.on('click', () => onSelectPoi?.({ layer: 'youbike', ...yb }, false));
      });
    }

    if (overlays.carparks && liveData?.carparks?.length) {
      const showPins = zoomLevel >= 13;
      liveData.carparks.forEach((cp) => {
        const color = cp.vacancy === 0 ? '#dc2626' : cp.vacancy <= 10 ? '#ea580c' : '#0284c7';
        const marker = showPins
          ? L.marker([cp.lat, cp.lng], {
              pane: 'poiBadgePane',
              icon: L.divIcon({
                className: '',
                iconSize: [48, 22],
                iconAnchor: [24, 11],
                html: buildVectorPinHtml({ type: 'carpark', bg: color, label: `${cp.vacancy}` }),
              }),
            }).addTo(cpGrp)
          : L.circleMarker([cp.lat, cp.lng], {
              pane: 'poiBadgePane',
              radius: 4.5,
              color: '#ffffff',
              weight: 1.2,
              fillColor: color,
              fillOpacity: 0.9,
            }).addTo(cpGrp);

        marker.bindPopup(
          `<div style="min-width:205px;">
            <div style="font-size:11px;font-weight:800;color:${color};">台北市即時停車場 · ${escapeHtml(cp.area)}</div>
            <div style="font-size:13.5px;font-weight:800;margin:2px 0;">${escapeHtml(cp.zh)}</div>
            <div style="font-size:12px;">剩餘小型車位：<b>${cp.vacancy}</b> / 總 ${cp.totalcar || '—'} 格</div>
            <div style="font-size:11px;color:#64748b;margin-top:2px;">${escapeHtml(cp.address)}</div>
          </div>`
        );
        marker.on('click', () => onSelectPoi?.({ layer: 'carparks', ...cp }, false));
      });
    }
  }, [overlays.youbike, overlays.carparks, liveData, zoomLevel, onSelectPoi]);

  // 13. Static & Curated Taiwan POI Layers (all vector SVG pins)
  useEffect(() => {
    const renderPoiLayer = (key, enabled, items, glyph, bg, subFn) => {
      const grp = layerRefs.current[key];
      if (!grp) return;
      grp.clearLayers();
      if (!enabled) return;

      items.forEach((it) => {
        const lat = it.lat ?? it.center?.[0];
        const lng = it.lng ?? it.center?.[1];
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
        const icon = L.divIcon({
          className: '',
          iconSize: [26, 26],
          iconAnchor: [13, 13],
          html: buildVectorPinHtml({ type: glyph, bg, size: 25 }),
        });
        const m = L.marker([lat, lng], { icon, pane: 'poiBadgePane' }).addTo(grp);
        const zh = it.zh || it.name_zh;
        const en = it.en || it.name_en || zh;
        const sub = subFn ? subFn(it) : '';
        m.bindPopup(
          `<div style="min-width:195px;">
            <div style="font-size:13.5px;font-weight:800;">${escapeHtml(zh)}</div>
            <div style="font-size:11px;color:#64748b;">${escapeHtml(en)}</div>
            ${sub ? `<div style="font-size:11.5px;color:#334155;margin-top:4px;">${escapeHtml(sub)}</div>` : ''}
          </div>`
        );
        m.on('click', () => onSelectPoi?.({ layer: key, zh, en, lat, lng, ...it }, false));
      });
    };

    renderPoiLayer('reservoirs', overlays.reservoirs, TW_RESERVOIRS, 'reservoir', '#0284c7', (r) => `${r.river} · 有效蓄水量 ${r.capacityWanM3.toLocaleString()} 萬m³`);
    renderPoiLayer('powerPlants', overlays.power_plants, TW_POWER_PLANTS, 'power', '#ca8a04', (p) => `${p.fuel} · 裝置容量 ${p.capacityMw.toLocaleString()} MW`);
    renderPoiLayer('hospitals', overlays.hospitals, TW_HOSPITALS, 'hospital', '#b91c1c', (h) => `${h.level} · ${h.phone}`);
    renderPoiLayer('airports', overlays.airports, TW_AIRPORTS, 'airport', '#0369a1', (a) => `${a.iata} · ${a.kind}`);
    renderPoiLayer('ports', overlays.ports, TW_PORTS, 'port', '#0891b2', (p) => p.routes);
    renderPoiLayer('parks', overlays.national_parks, TW_NATIONAL_PARKS, 'park', '#15803d', (p) => `面積 ${p.areaKm2} km² · ${p.highlights}`);
    renderPoiLayer('peaks', overlays.peaks, TW_BAIYUE_PEAKS, 'peak', '#0f766e', (p) => `海拔 ${p.elevM}m · ${p.diff}`);
    renderPoiLayer('nightMarkets', overlays.night_markets, TW_NIGHT_MARKETS, 'nightmarket', '#db2777', (n) => `${n.open} · ${n.signature}`);
    renderPoiLayer('attractions', overlays.attractions, TW_ATTRACTIONS, 'attraction', '#9333ea', (a) => a.cat);
    renderPoiLayer('universities', overlays.universities, TW_UNIVERSITIES_PARKS, 'university', '#7c3aed', (u) => u.kind);
    renderPoiLayer('energyHubs', overlays.energy_hubs, TW_ENERGY_HUBS, 'fuel', '#ea580c', (e) => e.chargers);
    renderPoiLayer('urbanHubs', overlays.urban_hubs, URBAN_HUBS, 'notice', '#c2410c', (u) => u.tag);
  }, [overlays, onSelectPoi]);

  // 14. Active Journey Polyline & User GPS Beacon
  useEffect(() => {
    const jGrp = layerRefs.current.journey;
    const uGrp = layerRefs.current.userGps;
    if (!jGrp || !uGrp) return;
    jGrp.clearLayers();
    uGrp.clearLayers();

    if (activeJourneyOverlay?.polyline?.length >= 2) {
      L.polyline(activeJourneyOverlay.polyline, {
        pane: 'alertPane',
        color: '#ffffff',
        weight: 8,
        opacity: 0.9,
      }).addTo(jGrp);
      L.polyline(activeJourneyOverlay.polyline, {
        pane: 'alertPane',
        color: '#0b5cab',
        weight: 4.5,
        opacity: 0.95,
      }).addTo(jGrp);
      const start = activeJourneyOverlay.polyline[0];
      const end = activeJourneyOverlay.polyline[activeJourneyOverlay.polyline.length - 1];
      L.circleMarker(start, { pane: 'alertPane', radius: 7, color: '#ffffff', weight: 2, fillColor: '#16a34a', fillOpacity: 1 }).addTo(jGrp);
      L.circleMarker(end, { pane: 'alertPane', radius: 7, color: '#ffffff', weight: 2, fillColor: '#dc2626', fillOpacity: 1 }).addTo(jGrp);
      mapRef.current?.fitBounds(L.latLngBounds(activeJourneyOverlay.polyline), { padding: [44, 44] });
    }

    if (userLocation && Number.isFinite(userLocation.lat)) {
      const icon = L.divIcon({
        className: '',
        iconSize: [20, 20],
        iconAnchor: [10, 10],
        html: '<div class="tw-gps-beacon"></div>',
      });
      L.marker([userLocation.lat, userLocation.lng], { icon, pane: 'alertPane' })
        .bindPopup(`<div class="tw-popup-no-detail"><b>${isZh ? '我的目前位置' : 'My Location'}</b><br/>${userLocation.lat.toFixed(4)}, ${userLocation.lng.toFixed(4)}</div>`)
        .addTo(uGrp);
    }
  }, [activeJourneyOverlay, userLocation, isZh]);

  const measureKm = useMemo(() => {
    let total = 0;
    for (let i = 1; i < measurePts.length; i++) {
      total += haversineKm(measurePts[i - 1], measurePts[i]);
    }
    return total;
  }, [measurePts]);

  const activeMetricMeta = METRIC_BY_ID[activeMetric];

  return (
    <div className="map-stage">
      <div ref={mapElRef} className="leaflet-container" />

      {/* Top-Left Floating Toolbar (Mobile keeps ONLY Locate, Journey, Reset) */}
      <div className="map-toolbar-top">
        <button
          type="button"
          className="btn btn-sm hud-card"
          onClick={onLocateMe}
          title={isZh ? '定位目前座標並探索附近' : 'Locate Me & Nearby'}
        >
          <Crosshair size={14} color="#0b5cab" />
          <span>{isZh ? '定位' : 'Locate'}</span>
        </button>

        <button
          type="button"
          className="btn btn-sm hud-card"
          onClick={onOpenJourneyPlanner}
          title={isZh ? '高鐵/台鐵/捷運/自駕車程規劃' : 'Journey Planner'}
        >
          <Navigation size={14} color="#ea580c" />
          <span>{isZh ? '車程' : 'Route'}</span>
        </button>

        <button
          type="button"
          className="btn btn-sm hud-card"
          onClick={onResetView}
          title={isZh ? '縮放至台灣全島視野' : 'Reset Taiwan View'}
        >
          <Maximize2 size={14} />
          <span>{isZh ? '全台' : 'Taiwan'}</span>
        </button>

        <button
          type="button"
          className={`btn btn-sm hud-card desktop-only-tool ${overlays.highways ? 'btn-primary' : ''}`}
          onClick={() => onToggleOverlay?.('highways')}
          title={isZh ? '切換 54 段國道/隧道/大橋實時路況線' : 'Toggle 54 Highway Corridors'}
        >
          <Compass size={14} />
          <span>{isZh ? '國道路況' : 'Highways'}</span>
        </button>

        <button
          type="button"
          className={`btn btn-sm hud-card desktop-only-tool ${overlays.radar ? 'btn-primary' : ''}`}
          onClick={() => onToggleOverlay?.('radar')}
          title={isZh ? '疊加中央氣象署即時降雨雷達回波' : 'Toggle CWA Radar Overlay'}
        >
          <Radar size={14} />
          <span>{isZh ? '降雨雷達' : 'Radar'}</span>
        </button>

        <button
          type="button"
          className={`btn btn-sm hud-card desktop-only-tool ${measureMode ? 'btn-primary' : ''}`}
          onClick={() => {
            setMeasureMode((v) => !v);
            if (measureMode) setMeasurePts([]);
          }}
          title={isZh ? '點擊地圖測量兩點直線距離' : 'Measure distance on map'}
        >
          <Ruler size={14} />
          <span>
            {measureMode
              ? `${measureKm.toFixed(1)} km`
              : isZh
                ? '測距'
                : 'Measure'}
          </span>
        </button>
      </div>

      {/* Hover County Quick HUD */}
      {hoveredCounty && (
        <div className="hover-hud hud-card desktop-only-tool">
          <div className="hover-hud-title">
            {isZh ? hoveredCounty.name_zh : hoveredCounty.name_en}
          </div>
          <div className="hover-hud-sub">
            {isZh ? '點擊查看完整縣市即時監察報告' : 'Click for full county profile'}
          </div>
          <div className="hover-hud-metric">
            <span>{isZh ? '即時氣溫 / AQI' : 'Temp / AQI'}</span>
            <b className="num">
              {hoveredCounty.liveTemp != null ? `${hoveredCounty.liveTemp}°C` : '—'} ·{' '}
              {hoveredCounty.liveAqi ?? '—'}
            </b>
          </div>
          {activeMetricMeta && (
            <div className="hover-hud-metric" style={{ marginTop: 4 }}>
              <span>{isZh ? activeMetricMeta.zh : activeMetricMeta.en}</span>
              <b className="num">
                {formatMetricValue(activeMetricMeta, hoveredCounty[activeMetric], lang)}
              </b>
            </div>
          )}
        </div>
      )}

      {/* Choropleth Legend (Hidden on mobile when activeMetric === 'none') */}
      <div className={`map-legend hud-card ${activeMetric === 'none' ? 'legend-clean-hidden' : ''}`}>
        {activeMetricMeta ? (
          <>
            <div className="legend-title">{isZh ? activeMetricMeta.zh : activeMetricMeta.en}</div>
            <div className="legend-ramp">
              {[0, 0.25, 0.5, 0.75, 1].map((t) => (
                <span
                  key={t}
                  style={{
                    background: getChoroplethColor(
                      metricStats.min + t * (metricStats.max - metricStats.min),
                      metricStats.min,
                      metricStats.max,
                      activeMetric
                    ),
                  }}
                />
              ))}
            </div>
            <div className="legend-labels num">
              <span>{formatMetricValue(activeMetricMeta, metricStats.min, lang)}</span>
              <span>{formatMetricValue(activeMetricMeta, metricStats.max, lang)}</span>
            </div>
          </>
        ) : (
          <div style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600 }}>
            {isZh ? '台灣 22 縣市純淨底圖 · 點擊縣市或開啟左側圖層' : 'Clean Taiwan Basemap · Click county or enable layers'}
          </div>
        )}
      </div>
    </div>
  );
}
