import { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, Layers, Map as MapIcon, Newspaper, Search } from 'lucide-react';
import AirportDrawer from './components/AirportDrawer';
import AnalyticsView from './components/AnalyticsView';
import ChangelogModal from './components/ChangelogModal';
import CityAlertsDrawer from './components/CityAlertsDrawer';
import ComparisonView from './components/ComparisonView';
import HighwaysDrawer from './components/HighwaysDrawer';
import InspectorDrawer from './components/InspectorDrawer';
import JourneyPlannerDrawer from './components/JourneyPlannerDrawer';
import LeftControlPanel from './components/LeftControlPanel';
import NearbyLocationDrawer from './components/NearbyLocationDrawer';
import PoiDetailDrawer from './components/PoiDetailDrawer';
import RailLiveDrawer from './components/RailLiveDrawer';
import RouteSearchDrawer from './components/RouteSearchDrawer';
import SmartFinderView from './components/SmartFinderView';
import TWMapCanvas from './components/TWMapCanvas';
import TopBar from './components/TopBar';
import WeatherForecastDrawer from './components/WeatherForecastDrawer';
import { APP_VERSION } from './data/changelogData';
import { COUNTIES, COUNTY_BY_ID, computeRegionStats } from './data/twData';
import { RAIL_STATIONS, RAIL_SYSTEMS } from './data/twRailData';
import { fetchAllRealtimeData } from './services/realtimeApi';
import {
  fetchTwCityLive,
  fetchTwFlightsLive,
  mergeEarthquakes,
} from './services/twLiveApi';

const DEFAULT_OVERLAYS = {
  earthquakes: false,
  ncdr_alerts: false,
  weather: false,
  radar: false,
  aqi: false,
  live_news: false,
  thsr: false,
  tra: false,
  mrt: false,
  lrt: false,
  airports: false,
  ports: false,
  highways: false,
  traffic_incidents: false,
  youbike: false,
  carparks: false,
  energy_hubs: false,
  reservoirs: false,
  power_plants: false,
  hospitals: false,
  water_power_alerts: false,
  universities: false,
  urban_hubs: false,
  national_parks: false,
  peaks: false,
  night_markets: false,
  attractions: false,
};

export default function App() {
  const [lang, setLang] = useState('zh');
  const [activeView, setActiveView] = useState('map'); // 'map' | 'compare' | 'finder' | 'analytics'
  const [regionFilter, setRegionFilter] = useState('all');
  const [activeMetric, setActiveMetric] = useState('none'); // Clean-start invariant: 'none'
  const [basemap, setBasemap] = useState('nlsc_emap');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Clean-start invariant: ALL map overlays default to false
  const [overlays, setOverlays] = useState(() => ({ ...DEFAULT_OVERLAYS }));
  const [selectedRailSystems, setSelectedRailSystems] = useState(() =>
    RAIL_SYSTEMS.map((s) => s.id)
  );
  const [activeScenario, setActiveScenario] = useState('overview');

  // Static GeoJSON & Highway Segment data
  const [countiesGeo, setCountiesGeo] = useState(null);
  const [highwaySegments, setHighwaySegments] = useState(null);

  // Live API Data
  const [liveData, setLiveData] = useState(null);
  const [cityLive, setCityLive] = useState(null);
  const [flightsData, setFlightsData] = useState(null);
  const [loadingLive, setLoadingLive] = useState(true);

  // Drawers & 2-Stage Map Selection State
  const [selectedCountyId, setSelectedCountyId] = useState(null);
  const [selectedRailStation, setSelectedRailStation] = useState(null);
  const [selectedPoi, setSelectedPoi] = useState(null);
  const [poiExpanded, setPoiExpanded] = useState(false); // 2-stage invariant: opens drawer ONLY after clicking "詳情 ›"
  const [activeDrawer, setActiveDrawer] = useState(null); // null | 'alerts' | 'highways' | 'weather' | 'airport' | 'route' | 'journey' | 'nearby'
  const [alertsTab, setAlertsTab] = useState('news');
  const [weatherCountyId, setWeatherCountyId] = useState('tpe');
  const [journeyDest, setJourneyDest] = useState(null);
  const [activeJourneyOverlay, setActiveJourneyOverlay] = useState(null);
  const [highlightedLineCode, setHighlightedLineCode] = useState(null);
  const [focusTarget, setFocusTarget] = useState(null);
  const [userLocation, setUserLocation] = useState(null);

  const [compareIds, setCompareIds] = useState(['tpe', 'txg', 'khh']);
  const [changelogModal, setChangelogModal] = useState({ open: false, tab: 'changelog' });
  const [hasUnreadVersion, setHasUnreadVersion] = useState(() => {
    try {
      return localStorage.getItem('tw_infomap_seen_ver') !== APP_VERSION;
    } catch {
      return true;
    }
  });

  // Load GeoJSON & Highway segments once
  useEffect(() => {
    fetch('./data/tw-22-counties.geojson')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setCountiesGeo(d))
      .catch(() => {});

    fetch('./data/tw-highway-segments.json?v=1')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setHighwaySegments(d))
      .catch(() => {});
  }, []);

  const refreshAllLive = useCallback(async () => {
    setLoadingLive(true);
    try {
      const [rt, cl, fl] = await Promise.all([
        fetchAllRealtimeData(),
        fetchTwCityLive(),
        fetchTwFlightsLive(),
      ]);
      setLiveData(rt);
      setCityLive(cl);
      if (fl) setFlightsData(fl);
    } finally {
      setLoadingLive(false);
    }
  }, []);

  useEffect(() => {
    refreshAllLive();
    const timer = setInterval(refreshAllLive, 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, [refreshAllLive]);

  const earthquakes = useMemo(
    () => mergeEarthquakes(cityLive?.earthquakes, liveData?.usgsEarthquakes),
    [cityLive, liveData]
  );

  const enrichedCounties = useMemo(() => {
    const map = liveData?.countyLiveMap || {};
    return COUNTIES.map((c) => ({ ...c, ...(map[c.id] || {}) }));
  }, [liveData]);

  const enrichedRegions = useMemo(
    () => computeRegionStats(enrichedCounties),
    [enrichedCounties]
  );

  const taipeiSummary = useMemo(() => {
    const cps = liveData?.carparks || [];
    return {
      count: cps.length,
      totalVacancy: cps.reduce((s, c) => s + (c.vacancy || 0), 0),
    };
  }, [liveData]);

  const closeAllDrawers = useCallback(() => {
    setActiveDrawer(null);
    setSelectedCountyId(null);
    setSelectedRailStation(null);
    setSelectedPoi(null);
    setPoiExpanded(false);
  }, []);

  const handleOpenChangelog = useCallback((tab = 'changelog') => {
    setChangelogModal({ open: true, tab });
    setHasUnreadVersion(false);
    try {
      localStorage.setItem('tw_infomap_seen_ver', APP_VERSION);
    } catch {
      // ignore
    }
  }, []);

  const handleClearAllLayers = useCallback(() => {
    setOverlays({ ...DEFAULT_OVERLAYS });
    setActiveMetric('none');
    setActiveScenario('overview');
    setHighlightedLineCode(null);
    setActiveJourneyOverlay(null);
  }, []);

  const handleSelectScenario = useCallback((scenarioId) => {
    setActiveScenario(scenarioId);
    const next = { ...DEFAULT_OVERLAYS };
    if (scenarioId === 'disaster') {
      next.earthquakes = true;
      next.ncdr_alerts = true;
      next.weather = true;
      next.radar = true;
      next.live_news = true;
    } else if (scenarioId === 'transit') {
      next.thsr = true;
      next.tra = true;
      next.mrt = true;
      next.lrt = true;
    } else if (scenarioId === 'highways') {
      next.highways = true;
      next.traffic_incidents = true;
      next.energy_hubs = true;
    } else if (scenarioId === 'civic') {
      next.reservoirs = true;
      next.power_plants = true;
      next.hospitals = true;
      next.youbike = true;
      next.carparks = true;
    } else if (scenarioId === 'explore') {
      next.national_parks = true;
      next.peaks = true;
      next.night_markets = true;
      next.attractions = true;
    }
    setOverlays(next);
  }, []);

  const handleSelectCounty = useCallback((countyId) => {
    const c = COUNTY_BY_ID[countyId];
    if (!c) return;
    setActiveDrawer(null);
    setSelectedRailStation(null);
    setSelectedPoi(null);
    setPoiExpanded(false);
    setSelectedCountyId(countyId);
    setFocusTarget({ lat: c.center[0], lng: c.center[1], zoom: 10, t: Date.now() });
  }, []);

  // 2-stage station selection: first click -> popup only (`expand=false`); clicking "詳情 ›" -> drawer (`expand=true`)
  const handleSelectRailStation = useCallback((code, expand = false) => {
    const stn = RAIL_STATIONS[code];
    if (!stn) return;
    setSelectedPoi(null);
    setSelectedCountyId(null);
    setSelectedRailStation(code);
    if (expand) {
      setActiveDrawer(null);
      setPoiExpanded(true);
    } else {
      setPoiExpanded(false);
    }
    setFocusTarget({ lat: stn.lat, lng: stn.lng, zoom: Math.max(12, expand ? 14 : 13), t: Date.now() });
  }, []);

  const handleSelectPoi = useCallback((poiObj, expand = false) => {
    if (!poiObj) return;
    setSelectedRailStation(null);
    setSelectedCountyId(null);
    setSelectedPoi(poiObj);
    if (expand) {
      setActiveDrawer(null);
      setPoiExpanded(true);
    } else {
      setPoiExpanded(false);
    }
  }, []);

  const handleFocusLocation = useCallback((lat, lng, zoom = 14, poiLayer = null, poiData = null) => {
    setActiveView('map');
    setFocusTarget({ lat, lng, zoom, t: Date.now() });
    if (poiLayer && poiData) {
      setOverlays((p) => ({ ...p, [poiLayer]: true }));
      setSelectedRailStation(null);
      setSelectedCountyId(null);
      setActiveDrawer(null);
      setSelectedPoi({ layer: poiLayer, ...poiData });
      setPoiExpanded(true);
    }
  }, []);

  const handleLocateMe = useCallback(() => {
    setActiveView('map');
    const applyLoc = (lat, lng, simulated = false) => {
      setUserLocation({ lat, lng, simulated });
      setActiveDrawer('nearby');
      setSelectedCountyId(null);
      setSelectedRailStation(null);
      setSelectedPoi(null);
      setPoiExpanded(false);
      setFocusTarget({ lat, lng, zoom: 14, t: Date.now() });
    };
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords;
          // If user is outside Taiwan bounds, demo Taipei Main Station
          if (latitude < 21.5 || latitude > 26.5 || longitude < 118.0 || longitude > 123.0) {
            applyLoc(25.0478, 121.517, true);
          } else {
            applyLoc(latitude, longitude, false);
          }
        },
        () => applyLoc(25.0478, 121.517, true),
        { timeout: 5000 }
      );
    } else {
      applyLoc(25.0478, 121.517, true);
    }
  }, []);

  const handleQuickAction = useCallback((key) => {
    setActiveView('map');
    if (key === 'aqi') {
      setOverlays((p) => ({ ...p, aqi: true }));
    } else if (key === 'youbike') {
      setOverlays((p) => ({ ...p, youbike: true }));
      setFocusTarget({ lat: 25.042, lng: 121.535, zoom: 14, t: Date.now() });
    } else if (key === 'carparks') {
      setOverlays((p) => ({ ...p, carparks: true }));
      setFocusTarget({ lat: 25.042, lng: 121.535, zoom: 13, t: Date.now() });
    } else if (key === 'reservoirs') {
      setOverlays((p) => ({ ...p, reservoirs: true }));
      setFocusTarget({ reset: true, t: Date.now() });
    } else if (key === 'energy') {
      setOverlays((p) => ({ ...p, energy_hubs: true }));
      setFocusTarget({ reset: true, t: Date.now() });
    }
  }, []);

  const selectedCounty = selectedCountyId
    ? enrichedCounties.find((c) => c.id === selectedCountyId)
    : null;

  const activeLayerCount = Object.values(overlays).filter(Boolean).length;

  return (
    <div className="app-shell">
      <TopBar
        lang={lang}
        setLang={setLang}
        activeView={activeView}
        setActiveView={setActiveView}
        activeDrawer={activeDrawer}
        overlays={overlays}
        setOverlays={setOverlays}
        liveData={liveData}
        cityLive={cityLive}
        earthquakes={earthquakes}
        flightsData={flightsData}
        taipeiSummary={taipeiSummary}
        loadingLive={loadingLive}
        hasUnreadVersion={hasUnreadVersion}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
        onRefreshLive={refreshAllLive}
        onOpenChangelog={handleOpenChangelog}
        onOpenRouteSearch={() => {
          closeAllDrawers();
          setActiveDrawer('route');
        }}
        onOpenJourneyPlanner={() => {
          closeAllDrawers();
          setActiveDrawer('journey');
        }}
        onLocateMe={handleLocateMe}
        onOpenAirportDrawer={() => {
          closeAllDrawers();
          setOverlays((p) => ({ ...p, airports: true }));
          setActiveDrawer('airport');
        }}
        onOpenHighwaysDrawer={() => {
          closeAllDrawers();
          setOverlays((p) => ({ ...p, highways: true }));
          setActiveDrawer('highways');
        }}
        onOpenWeatherDrawer={() => {
          closeAllDrawers();
          setActiveDrawer('weather');
        }}
        onOpenAlertsDrawer={(tab = 'news') => {
          closeAllDrawers();
          setAlertsTab(tab);
          setActiveDrawer('alerts');
        }}
        onQuickAction={handleQuickAction}
      />

      {activeView === 'map' && (
        <main className="workspace">
          <LeftControlPanel
            lang={lang}
            regionFilter={regionFilter}
            setRegionFilter={setRegionFilter}
            activeMetric={activeMetric}
            setActiveMetric={setActiveMetric}
            overlays={overlays}
            setOverlays={setOverlays}
            basemap={basemap}
            setBasemap={setBasemap}
            selectedRailSystems={selectedRailSystems}
            setSelectedRailSystems={setSelectedRailSystems}
            activeScenario={activeScenario}
            onSelectScenario={handleSelectScenario}
            onClearAllLayers={handleClearAllLayers}
            onFocusLocation={handleFocusLocation}
            onSelectCounty={handleSelectCounty}
            onSelectRailStation={(c) => {
              setOverlays((p) => ({ ...p, thsr: true, tra: true, mrt: true, lrt: true }));
              handleSelectRailStation(c, true);
            }}
            onOpenJourneyPlanner={() => {
              closeAllDrawers();
              setActiveDrawer('journey');
            }}
            onOpenWeatherDrawer={() => {
              closeAllDrawers();
              setActiveDrawer('weather');
            }}
            onOpenHighwaysDrawer={() => {
              closeAllDrawers();
              setOverlays((p) => ({ ...p, highways: true }));
              setActiveDrawer('highways');
            }}
            sidebarOpen={sidebarOpen}
            onCloseSidebar={() => setSidebarOpen(false)}
          />

          <TWMapCanvas
            lang={lang}
            countiesGeo={countiesGeo}
            enrichedCounties={enrichedCounties}
            highwaySegments={highwaySegments}
            regionFilter={regionFilter}
            activeMetric={activeMetric}
            basemap={basemap}
            overlays={overlays}
            selectedRailSystems={selectedRailSystems}
            liveData={liveData}
            cityLive={cityLive}
            earthquakes={earthquakes}
            selectedCountyId={selectedCountyId}
            selectedRailStation={selectedRailStation}
            selectedPoi={selectedPoi}
            focusTarget={focusTarget}
            userLocation={userLocation}
            activeJourneyOverlay={activeJourneyOverlay}
            highlightedLineCode={highlightedLineCode}
            onSelectCounty={handleSelectCounty}
            onSelectRailStation={handleSelectRailStation}
            onExpandRailStation={(c) => handleSelectRailStation(c, true)}
            onSelectPoi={handleSelectPoi}
            onExpandPoi={() => {
              setActiveDrawer(null);
              setPoiExpanded(true);
            }}
            onLocateMe={handleLocateMe}
            onOpenJourneyPlanner={() => {
              closeAllDrawers();
              setActiveDrawer('journey');
            }}
            onToggleOverlay={(k) => setOverlays((p) => ({ ...p, [k]: !p[k] }))}
            onResetView={() => {
              setHighlightedLineCode(null);
              setFocusTarget({ reset: true, t: Date.now() });
            }}
          />

          {/* Side Drawers (2-stage UX: POI/Station drawers open ONLY when poiExpanded === true) */}
          {poiExpanded && selectedPoi && (
            <PoiDetailDrawer
              lang={lang}
              poi={selectedPoi}
              onSelectRailStation={(c) => {
                setOverlays((p) => ({ ...p, thsr: true, tra: true, mrt: true, lrt: true }));
                handleSelectRailStation(c, true);
              }}
              onPlanJourneyTo={(destObj) => {
                closeAllDrawers();
                setJourneyDest(destObj);
                setActiveDrawer('journey');
              }}
              onClose={() => {
                setSelectedPoi(null);
                setPoiExpanded(false);
              }}
            />
          )}

          {poiExpanded && !selectedPoi && selectedRailStation && (
            <RailLiveDrawer
              lang={lang}
              stationCode={selectedRailStation}
              liveData={liveData}
              onSelectStation={(c) => handleSelectRailStation(c, true)}
              onPlanJourneyTo={(destObj) => {
                closeAllDrawers();
                setJourneyDest(destObj);
                setActiveDrawer('journey');
              }}
              onClose={() => {
                setSelectedRailStation(null);
                setPoiExpanded(false);
              }}
            />
          )}

          {!poiExpanded && activeDrawer === 'alerts' && (
            <CityAlertsDrawer
              lang={lang}
              initialTab={alertsTab}
              cityLive={cityLive}
              earthquakes={earthquakes}
              onFocusPoi={(lat, lng, layer, obj) => handleFocusLocation(lat, lng, 12, layer, obj)}
              onClose={() => setActiveDrawer(null)}
            />
          )}

          {!poiExpanded && activeDrawer === 'highways' && (
            <HighwaysDrawer
              lang={lang}
              cityLive={cityLive}
              onFocusHighway={(item) => {
                setOverlays((p) => ({ ...p, highways: true }));
                setHighlightedLineCode(item.id);
                setFocusTarget({ lat: item.lat, lng: item.lng, zoom: 11, t: Date.now() });
              }}
              onClose={() => setActiveDrawer(null)}
            />
          )}

          {!poiExpanded && activeDrawer === 'weather' && (
            <WeatherForecastDrawer
              lang={lang}
              liveData={liveData}
              cityLive={cityLive}
              initialCountyId={weatherCountyId}
              overlays={overlays}
              onToggleRadar={() => setOverlays((p) => ({ ...p, radar: !p.radar }))}
              onClose={() => setActiveDrawer(null)}
            />
          )}

          {!poiExpanded && activeDrawer === 'airport' && (
            <AirportDrawer
              lang={lang}
              flightsData={flightsData}
              onFocusAirport={(apt) => handleFocusLocation(apt.lat, apt.lng, 13, 'airports', apt)}
              onClose={() => setActiveDrawer(null)}
            />
          )}

          {!poiExpanded && activeDrawer === 'route' && (
            <RouteSearchDrawer
              lang={lang}
              onSelectLine={(ln) => {
                setOverlays((p) => ({ ...p, thsr: true, tra: true, mrt: true, lrt: true }));
                setHighlightedLineCode(ln.code);
                const mid = RAIL_STATIONS[ln.stations[Math.floor(ln.stations.length / 2)]];
                if (mid) setFocusTarget({ lat: mid.lat, lng: mid.lng, zoom: 11, t: Date.now() });
              }}
              onSelectRailStation={(c) => {
                setOverlays((p) => ({ ...p, thsr: true, tra: true, mrt: true, lrt: true }));
                handleSelectRailStation(c, true);
              }}
              onFocusHighway={(h) => {
                setOverlays((p) => ({ ...p, highways: true }));
                setHighlightedLineCode(h.id);
                setFocusTarget({ lat: h.lat, lng: h.lng, zoom: 11, t: Date.now() });
              }}
              onClose={() => setActiveDrawer(null)}
            />
          )}

          {!poiExpanded && activeDrawer === 'journey' && (
            <JourneyPlannerDrawer
              lang={lang}
              userLocation={userLocation}
              initialDest={journeyDest}
              onShowRouteOverlay={setActiveJourneyOverlay}
              onClose={() => setActiveDrawer(null)}
            />
          )}

          {!poiExpanded && activeDrawer === 'nearby' && (
            <NearbyLocationDrawer
              lang={lang}
              userLocation={userLocation}
              liveData={liveData}
              onSelectRailStation={(c) => {
                setOverlays((p) => ({ ...p, thsr: true, tra: true, mrt: true, lrt: true }));
                handleSelectRailStation(c, true);
              }}
              onFocusPoi={(lat, lng, layer, obj) => handleFocusLocation(lat, lng, 15, layer, obj)}
              onClose={() => setActiveDrawer(null)}
            />
          )}

          {!poiExpanded && !activeDrawer && selectedCounty && (
            <InspectorDrawer
              lang={lang}
              county={selectedCounty}
              cityLive={cityLive}
              compareIds={compareIds}
              onToggleCompare={(id) =>
                setCompareIds((prev) =>
                  prev.includes(id) ? prev.filter((x) => x !== id) : [...prev.slice(-3), id]
                )
              }
              onOpenWeatherForCounty={(cid) => {
                setWeatherCountyId(cid);
                setSelectedCountyId(null);
                setActiveDrawer('weather');
              }}
              onOpenCompareView={() => setActiveView('compare')}
              onOpenFinderView={() => setActiveView('finder')}
              onSelectRailStation={(c) => {
                setOverlays((p) => ({ ...p, thsr: true, tra: true, mrt: true, lrt: true }));
                handleSelectRailStation(c, true);
              }}
              onPlanJourneyTo={(destObj) => {
                closeAllDrawers();
                setJourneyDest(destObj);
                setActiveDrawer('journey');
              }}
              onClose={() => setSelectedCountyId(null)}
            />
          )}
        </main>
      )}

      {activeView === 'compare' && (
        <ComparisonView
          lang={lang}
          enrichedCounties={enrichedCounties}
          compareIds={compareIds}
          setCompareIds={setCompareIds}
          onInspectOnMap={(cid) => {
            setActiveView('map');
            handleSelectCounty(cid);
          }}
        />
      )}

      {activeView === 'finder' && (
        <SmartFinderView
          lang={lang}
          enrichedCounties={enrichedCounties}
          onInspectOnMap={(cid) => {
            setActiveView('map');
            handleSelectCounty(cid);
          }}
          onCompareTop={(ids) => {
            setCompareIds(ids);
            setActiveView('compare');
          }}
        />
      )}

      {activeView === 'analytics' && (
        <AnalyticsView
          lang={lang}
          regions={enrichedRegions}
          enrichedCounties={enrichedCounties}
          onInspectOnMap={(cid) => {
            setActiveView('map');
            handleSelectCounty(cid);
          }}
        />
      )}

      {/* Mobile Bottom 5-Tab Navigation Bar */}
      <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
        <button
          type="button"
          className={`mobile-nav-btn ${activeView === 'map' && !sidebarOpen && activeDrawer !== 'alerts' && activeDrawer !== 'route' ? 'active' : ''}`}
          onClick={() => {
            setActiveView('map');
            setSidebarOpen(false);
            closeAllDrawers();
          }}
        >
          <MapIcon size={18} />
          <span>{lang === 'zh' ? '地圖' : 'Map'}</span>
        </button>

        <button
          type="button"
          className={`mobile-nav-btn ${activeView === 'map' && sidebarOpen ? 'active' : ''}`}
          onClick={() => {
            setActiveView('map');
            setSidebarOpen((v) => !v);
          }}
        >
          <Layers size={18} />
          <span>{lang === 'zh' ? '圖層' : 'Layers'}</span>
          {activeLayerCount > 0 && <span className="mobile-nav-badge">{activeLayerCount}</span>}
        </button>

        <button
          type="button"
          className={`mobile-nav-btn ${activeView === 'map' && activeDrawer === 'alerts' ? 'active' : ''}`}
          onClick={() => {
            setActiveView('map');
            setSidebarOpen(false);
            closeAllDrawers();
            setAlertsTab('news');
            setActiveDrawer('alerts');
          }}
        >
          <Newspaper size={18} />
          <span>{lang === 'zh' ? '新聞' : 'News'}</span>
          {(cityLive?.liveNews?.length || 0) > 0 && (
            <span className="mobile-nav-badge" style={{ background: '#4f46e5' }}>
              {cityLive.liveNews.length}
            </span>
          )}
        </button>

        <button
          type="button"
          className={`mobile-nav-btn ${activeView === 'map' && activeDrawer === 'route' ? 'active' : ''}`}
          onClick={() => {
            setActiveView('map');
            setSidebarOpen(false);
            closeAllDrawers();
            setActiveDrawer('route');
          }}
        >
          <Search size={18} />
          <span>{lang === 'zh' ? '路線' : 'Routes'}</span>
        </button>

        <button
          type="button"
          className={`mobile-nav-btn ${['analytics', 'compare', 'finder'].includes(activeView) ? 'active' : ''}`}
          onClick={() => {
            setSidebarOpen(false);
            setActiveView(
              activeView === 'analytics'
                ? 'compare'
                : activeView === 'compare'
                  ? 'finder'
                  : 'analytics'
            );
          }}
        >
          <BarChart3 size={18} />
          <span>{lang === 'zh' ? '分析' : 'Stats'}</span>
        </button>
      </nav>

      <ChangelogModal
        lang={lang}
        isOpen={changelogModal.open}
        initialTab={changelogModal.tab}
        liveUpdatedAt={liveData?.status?.fetchedAt}
        onClose={() => setChangelogModal((p) => ({ ...p, open: false }))}
      />
    </div>
  );
}
