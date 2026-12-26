import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, Bell, Layers, LayoutGrid, Map as MapIcon } from 'lucide-react';
import AirportDrawer from './components/AirportDrawer';
import BusRoutesDrawer from './components/BusRoutesDrawer';
import ChangelogModal from './components/ChangelogModal';
import CityAlertsDrawer from './components/CityAlertsDrawer';
import ErrorBoundary from './components/ErrorBoundary';
import HighwaysDrawer from './components/HighwaysDrawer';
import InsightsStudioView from './components/InsightsStudioView';
import InspectorDrawer from './components/InspectorDrawer';
import JourneyPlannerDrawer from './components/JourneyPlannerDrawer';
import LeftControlPanel from './components/LeftControlPanel';
import NearbyLocationDrawer from './components/NearbyLocationDrawer';
import PoiDetailDrawer from './components/PoiDetailDrawer';
import RailInterchangeDrawer from './components/RailInterchangeDrawer';
import RailLiveDrawer from './components/RailLiveDrawer';
import RouteSearchDrawer from './components/RouteSearchDrawer';
import ServiceHubModal from './components/ServiceHubModal';
import TWMapCanvas from './components/TWMapCanvas';
import TopBar from './components/TopBar';
import TrainDetailDrawer from './components/TrainDetailDrawer';
import WeatherForecastDrawer from './components/WeatherForecastDrawer';
import EventsDrawer from './components/EventsDrawer';
import SmartRunningDrawer from './components/SmartRunningDrawer';
import MedicalWaitDrawer from './components/MedicalWaitDrawer';
import PortsFerryDrawer from './components/PortsFerryDrawer';
import SeismicGeologyDrawer from './components/SeismicGeologyDrawer';
import FutureInfraDrawer from './components/FutureInfraDrawer';
import { APP_VERSION } from './data/changelogData';
import { DEFAULT_MAP_3D_OPTIONS } from './data/twMap3dConfig';

const TWMap3DCanvas = lazy(() => import('./components/TWMap3DCanvas'));
import { COUNTIES, COUNTY_BY_ID, REGIONS, computeRegionStats } from './data/twData';
import { COUNTY_SEISMIC_HAZARD } from './data/twSeismicHazardData';
import {
  RAIL_SYSTEMS,
  findStationByCode,
} from './data/twRailData';
import {
  RAIL_INTERCHANGE_BY_ID,
  RAIL_INTERCHANGE_HUBS,
  findInterchangeHubForStation,
} from './data/twRailInterchange';
import { lookupTrainDetail } from './utils/railTrainDetail';
import { fetchAllRealtimeData } from './services/realtimeApi';
import {
  fetchBusIndex,
  fetchBusPack,
  fetchTaipeiNtpcBusLive,
} from './services/twBusApi';
import {
  fetchTwCityLive,
  fetchTwFlightsLive,
  mergeEarthquakes,
} from './services/twLiveApi';
import {
  fetchTwMetroLiveBoard,
  fetchTwRailScheduleSnapshot,
  fetchTwTraLiveBoard,
  resolveMetroOperator,
} from './services/twRailLiveApi';
import {
  buildShareHash,
  loadSavedPrefs,
  parseUrlState,
  saveUserPrefs,
} from './utils/urlSync';

const DEFAULT_OVERLAYS = {
  // 交通 Transit (23)
  thsr: false,
  tra: false,
  mrt: false,
  lrt: false,
  scenic_rail: false,
  cable_car: false,
  live_vehicles: false,
  rail_construction: false,
  rail_planned: false,
  road_construction: false,
  road_planned: false,
  highways: false,
  etc_gantries: false,
  traffic_incidents: false,
  traffic_cctv: false,
  youbike: false,
  carparks: false,
  airports: false,
  ports: false,
  petrol_stations: false,
  ev_chargers: false,
  bus_terminals: false,
  energy_hubs: false,
  // 城建/景點 Places (12)
  urban_hubs: false,
  attractions: false,
  night_markets: false,
  events: false,
  malls: false,
  hotels: false,
  gov_orgs: false,
  commercial: false,
  restaurants: false,
  cafes: false,
  religious: false,
  welfare: false,
  reservoirs: false,
  power_plants: false,
  // 郊野/運動 Outdoors (9)
  national_parks: false,
  trails: false,
  peaks: false,
  camping_bbq: false,
  sports_facilities: false,
  fitness_gyms: false,
  toilets: false,
  supply_stations: false,
  drinking_water: false,
  // 學校 Schools (2)
  schools: false,
  universities: false,
  // 醫療 Medical (4)
  hospitals: false,
  clinics: false,
  pharmacies: false,
  aed: false,
  // 新聞/民生 News & Civic (13)
  earthquakes: false,
  ncdr_alerts: false,
  weather: false,
  radar: false,
  aqi: false,
  weather_cams: false,
  live_news: false,
  water_power_alerts: false,
  geology: false,
  active_faults: false,
  seismic_hazard: false,
  banks: false,
  libraries: false,
  markets: false,
  post_offices: false,
  recycling: false,
};

const VALID_OVERLAY_KEYS = new Set(Object.keys(DEFAULT_OVERLAYS));

export default function App() {
  const initialHydrationRef = useRef(null);
  if (!initialHydrationRef.current) {
    const hashStr = typeof window !== 'undefined' ? window.location.hash : '';
    initialHydrationRef.current = {
      url: parseUrlState(hashStr, VALID_OVERLAY_KEYS),
      prefs: loadSavedPrefs(),
    };
  }
  const initUrl = initialHydrationRef.current.url;
  const initPrefs = initialHydrationRef.current.prefs;

  const [lang, setLang] = useState(() => initUrl.lang || initPrefs.lang || 'zh');
  const [activeView, setActiveView] = useState(() => initUrl.view || 'map'); // 'map' | 'compare' | 'finder' | 'analytics'
  const [regionFilter, setRegionFilter] = useState('all');
  const [railTracks, setRailTracks] = useState(null);
  const [protectedAreasGeo, setProtectedAreasGeo] = useState(null);
  const [trailsData, setTrailsData] = useState(null);
  const [ferryRoutesData, setFerryRoutesData] = useState(null);
  const [eventsData, setEventsData] = useState(null);
  const [poiPacks, setPoiPacks] = useState({});
  const [leftHub, setLeftHub] = useState('mobility');
  const [selectedRegionId, setSelectedRegionId] = useState(null);
  const [selectedHighwayRoute, setSelectedHighwayRoute] = useState('all');
  const [etcGantriesData, setEtcGantriesData] = useState(null);
  const [etcGroupFilter, setEtcGroupFilter] = useState('all');
  const [highwaysDrawerTab, setHighwaysDrawerTab] = useState('corridors');
  const [schoolLevelFilter, setSchoolLevelFilter] = useState('all');
  const [highlightedTrailId, setHighlightedTrailId] = useState(null);
  const [highlightedFerryId, setHighlightedFerryId] = useState(null);
  const [gpsTracking, setGpsTracking] = useState(false);
  const [gpsFollow, setGpsFollow] = useState(false);
  const fetchedPacksRef = useRef(new Set());
  const watchIdRef = useRef(null);
  const viewportRef = useRef(initUrl.viewport || { lat: 23.6978, lng: 120.9605, zoom: 8 });
  const deepLinkAppliedRef = useRef(false);
  const [shareToast, setShareToast] = useState(null);
  const shareToastTimerRef = useRef(null);
  const [activeMetric, setActiveMetric] = useState('none'); // Clean-start invariant: 'none'
  const [basemap, setBasemap] = useState(() => initUrl.basemap || initPrefs.basemap || 'nlsc_emap');
  const [mapMode, setMapMode] = useState(() => initUrl.mapMode || initPrefs.mapMode || '2d'); // '2d' | '3d'
  const [map3dOptions, setMap3dOptions] = useState(() => ({
    ...DEFAULT_MAP_3D_OPTIONS,
    ...(initUrl.style3d
      ? { style3d: initUrl.style3d }
      : initPrefs.style3d
        ? { style3d: initPrefs.style3d }
        : {}),
  }));
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] = useState(false);
  const [serviceHubOpen, setServiceHubOpen] = useState(false);
  const sidebarSearchInputRef = useRef(null);

  // Clean-start invariant: ALL map overlays default to false unless explicitly supplied via shared URL hash
  const [overlays, setOverlays] = useState(() => {
    const base = { ...DEFAULT_OVERLAYS };
    if (initUrl.layers?.length) {
      initUrl.layers.forEach((k) => {
        if (VALID_OVERLAY_KEYS.has(k)) base[k] = true;
      });
    }
    return base;
  });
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
  const [railSchedule, setRailSchedule] = useState(null);
  const [traLiveBoard, setTraLiveBoard] = useState(null);
  const [metroLiveBoards, setMetroLiveBoards] = useState({});

  // Drawers & 2-Stage Map Selection State
  const [selectedCountyId, setSelectedCountyId] = useState(null);
  const [selectedRailStation, setSelectedRailStation] = useState(null);
  const [selectedPoi, setSelectedPoi] = useState(null);
  const [poiExpanded, setPoiExpanded] = useState(false); // 2-stage invariant: opens drawer ONLY after clicking "詳情 ›"
  const [activeDrawer, setActiveDrawer] = useState(null); // null | 'alerts' | 'highways' | 'interchange' | 'train' | 'bus' | 'weather' | 'airport' | 'route' | 'journey' | 'nearby' | 'seismic'
  const [selectedInterchangeHubId, setSelectedInterchangeHubId] = useState('hub_taipei');
  const [selectedTrainRef, setSelectedTrainRef] = useState(null);
  const [trainReturnState, setTrainReturnState] = useState(null);
  const activeInterchangeHub =
    activeDrawer === 'interchange'
      ? RAIL_INTERCHANGE_BY_ID[selectedInterchangeHubId] || RAIL_INTERCHANGE_HUBS[0]
      : null;
  const [alertsTab, setAlertsTab] = useState('news');
  const [weatherCountyId, setWeatherCountyId] = useState('tpe');
  const [journeyDest, setJourneyDest] = useState(null);
  const [activeJourneyOverlay, setActiveJourneyOverlay] = useState(null);
  const [highlightedLineCode, setHighlightedLineCode] = useState(null);
  const [focusTarget, setFocusTarget] = useState(null);
  const [userLocation, setUserLocation] = useState(null);
  const [geologyGeo, setGeologyGeo] = useState(null);
  const [faultsGeo, setFaultsGeo] = useState(null);
  const [seismicDrawerTab, setSeismicDrawerTab] = useState('faults');
  const [seismicTabTick, setSeismicTabTick] = useState(0);
  const [seismicHorizon, setSeismicHorizon] = useState(50);
  const [selectedFaultId, setSelectedFaultId] = useState(null);
  const [faultFocusTick, setFaultFocusTick] = useState(0);
  const [selectedGeologyFeature, setSelectedGeologyFeature] = useState(null);
  const [geologyGroupFilter, setGeologyGroupFilter] = useState('all');
  const [futureInfraData, setFutureInfraData] = useState(null);
  const [futureInfraDrawerTab, setFutureInfraDrawerTab] = useState('all');
  const [futureInfraTabTick, setFutureInfraTabTick] = useState(0);
  const [selectedFutureInfraId, setSelectedFutureInfraId] = useState(null);
  const [futureInfraFocusTick, setFutureInfraFocusTick] = useState(0);

  // All-Taiwan Bus State (lazy-loaded only on explicit open/search)
  const [busIndex, setBusIndex] = useState(null);
  const [busIndexLoading, setBusIndexLoading] = useState(false);
  const [activeBusRouteMeta, setActiveBusRouteMeta] = useState(null);
  const [activeBusRouteDetail, setActiveBusRouteDetail] = useState(null);
  const [activeBusLoading, setActiveBusLoading] = useState(false);
  const [activeBusDir, setActiveBusDir] = useState(0);
  const [activeBusLiveData, setActiveBusLiveData] = useState(null);
  const [focusedBusStopIdx, setFocusedBusStopIdx] = useState(null);
  const [busFitTick, setBusFitTick] = useState(0);
  const busIndexStartedRef = useRef(false);

  const [compareIds, setCompareIds] = useState(['tpe', 'txg', 'khh']);
  const [changelogModal, setChangelogModal] = useState({ open: false, tab: 'changelog' });
  const [hasUnreadVersion, setHasUnreadVersion] = useState(() => {
    try {
      return localStorage.getItem('tw_infomap_seen_ver') !== APP_VERSION;
    } catch {
      return true;
    }
  });

  // Load GeoJSON, Highway segments (v2), and ALL 23 OSM rail lines + 512 stations (v2) once
  useEffect(() => {
    fetch('./data/tw-22-counties.geojson')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setCountiesGeo(d))
      .catch(() => {});

    fetch('./data/tw-highway-segments.json?v=2')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setHighwaySegments(d))
      .catch(() => {});

    fetch('./data/tw-rail-tracks.json?v=4')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setRailTracks(d))
      .catch(() => {});

    fetchTwRailScheduleSnapshot()
      .then((d) => d && setRailSchedule(d))
      .catch(() => {});
  }, []);

  const ensureFutureInfra = useCallback(() => {
    if (fetchedPacksRef.current.has('futureInfra')) return;
    fetchedPacksRef.current.add('futureInfra');
    fetch('./data/tw-future-infra.json?v=1')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setFutureInfraData(d);
        else fetchedPacksRef.current.delete('futureInfra');
      })
      .catch(() => {
        fetchedPacksRef.current.delete('futureInfra');
      });
  }, []);

  // Lazy-load heavy POI / Nature / Trail / Ferry / Event packs on demand
  useEffect(() => {
    const loadOnce = (key, url, setter) => {
      if (fetchedPacksRef.current.has(key)) return;
      fetchedPacksRef.current.add(key);
      fetch(url)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d) setter(d);
          else fetchedPacksRef.current.delete(key);
        })
        .catch(() => {
          fetchedPacksRef.current.delete(key);
        });
    };

    if (overlays.national_parks || activeDrawer === 'running') {
      loadOnce('protectedAreas', './data/tw-protected-areas.geojson?v=2', setProtectedAreasGeo);
    }
    if (overlays.trails || activeDrawer === 'running' || highlightedTrailId) {
      loadOnce('trails', './data/tw-trails.json?v=2', setTrailsData);
    }
    if (overlays.ports || overlays.live_vehicles || activeDrawer === 'ports' || highlightedFerryId) {
      loadOnce('ferries', './data/tw-ferry-routes.json?v=2', setFerryRoutesData);
    }
    if (overlays.events || activeDrawer === 'events' || leftHub === 'explore' || leftHub === 'living' || leftHub === 'places') {
      loadOnce('events', './data/tw-events.json?v=2', setEventsData);
    }
    if (overlays.etc_gantries || activeDrawer === 'highways') {
      loadOnce('etcGantries', './data/tw-etc-gantries.json?v=1', setEtcGantriesData);
    }
    if (
      overlays.rail_construction ||
      overlays.rail_planned ||
      overlays.road_construction ||
      overlays.road_planned ||
      activeDrawer === 'future_infra'
    ) {
      loadOnce('futureInfra', './data/tw-future-infra.json?v=1', setFutureInfraData);
    }
    if (overlays.geology || activeDrawer === 'seismic') {
      loadOnce('geology', './data/tw-geology.geojson?v=1', setGeologyGeo);
    }
    if (overlays.active_faults || overlays.seismic_hazard || activeDrawer === 'seismic') {
      loadOnce('faults', './data/tw-faults.geojson?v=1', setFaultsGeo);
    }
    const railDrawerOpen = Boolean(poiExpanded && !selectedPoi && selectedRailStation);
    if (
      overlays.petrol_stations ||
      overlays.ev_chargers ||
      overlays.bus_terminals ||
      overlays.traffic_cctv ||
      activeDrawer === 'highways' ||
      activeDrawer === 'nearby' ||
      railDrawerOpen
    ) {
      loadOnce('pack_transport', './data/tw-transport-pois.json?v=3', (d) =>
        setPoiPacks((p) => ({ ...p, transport: d }))
      );
    }
    if (
      overlays.attractions ||
      overlays.malls ||
      overlays.gov_orgs ||
      overlays.commercial ||
      overlays.religious ||
      overlays.welfare ||
      railDrawerOpen
    ) {
      loadOnce('pack_places', './data/tw-places-pois.json?v=3', (d) =>
        setPoiPacks((p) => ({ ...p, places: d }))
      );
    }
    if (overlays.hotels || activeDrawer === 'nearby' || railDrawerOpen) {
      loadOnce('pack_hotels', './data/tw-hotels-pois.json?v=3', (d) =>
        setPoiPacks((p) => ({ ...p, hotels: d }))
      );
    }
    if (
      overlays.supply_stations ||
      activeDrawer === 'running' ||
      activeDrawer === 'nearby' ||
      railDrawerOpen
    ) {
      loadOnce('pack_convenience', './data/tw-convenience-pois.json?v=3', (d) =>
        setPoiPacks((p) => ({ ...p, convenience: d }))
      );
    }
    if (overlays.restaurants) {
      loadOnce('pack_restaurants', './data/tw-restaurants-pois.json?v=3', (d) =>
        setPoiPacks((p) => ({ ...p, restaurants: d }))
      );
    }
    if (overlays.cafes) {
      loadOnce('pack_cafes', './data/tw-cafes-pois.json?v=3', (d) =>
        setPoiPacks((p) => ({ ...p, cafes: d }))
      );
    }
    if (
      overlays.peaks ||
      overlays.camping_bbq ||
      overlays.sports_facilities ||
      overlays.fitness_gyms ||
      overlays.toilets ||
      overlays.drinking_water ||
      activeDrawer === 'running' ||
      activeDrawer === 'nearby'
    ) {
      loadOnce('pack_fitness', './data/tw-fitness-pois.json?v=3', (d) =>
        setPoiPacks((p) => ({ ...p, fitness: d }))
      );
    }
    if (overlays.schools || leftHub === 'civic' || leftHub === 'schools' || railDrawerOpen) {
      loadOnce('pack_schools', './data/tw-schools.json?v=3', (d) =>
        setPoiPacks((p) => ({ ...p, schools: d }))
      );
    }
    if (
      overlays.hospitals ||
      overlays.clinics ||
      overlays.pharmacies ||
      overlays.aed ||
      activeDrawer === 'medical' ||
      activeDrawer === 'nearby' ||
      railDrawerOpen
    ) {
      loadOnce('pack_medical', './data/tw-medical.json?v=3', (d) =>
        setPoiPacks((p) => ({ ...p, medical: d }))
      );
    }
    if (
      overlays.banks ||
      overlays.libraries ||
      overlays.markets ||
      overlays.post_offices ||
      overlays.recycling ||
      overlays.weather_cams ||
      activeDrawer === 'weather'
    ) {
      loadOnce('pack_civic', './data/tw-civic.json?v=3', (d) =>
        setPoiPacks((p) => ({ ...p, civic: d }))
      );
    }
  }, [
    overlays,
    activeDrawer,
    leftHub,
    highlightedTrailId,
    highlightedFerryId,
    poiExpanded,
    selectedPoi,
    selectedRailStation,
  ]);

  // Continuous live GPS watchPosition when user enables tracking
  useEffect(() => {
    if (!gpsTracking) {
      if (watchIdRef.current != null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return undefined;
    }
    if (!navigator.geolocation) return undefined;
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const nextLoc = { lat: pos.coords.latitude, lng: pos.coords.longitude, simulated: false };
        setUserLocation(nextLoc);
        if (gpsFollow) {
          setFocusTarget({ lat: nextLoc.lat, lng: nextLoc.lng, zoom: 15, t: Date.now() });
        }
      },
      () => {
        setGpsTracking(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
    watchIdRef.current = id;
    return () => {
      navigator.geolocation.clearWatch(id);
      watchIdRef.current = null;
    };
  }, [gpsTracking, gpsFollow]);

  const lastVisSyncRef = useRef(0);
  const refreshAllLive = useCallback(async (force = false) => {
    const isForce = force === true;
    setLoadingLive(true);
    try {
      const [rt, cl, fl, rs, tr] = await Promise.all([
        fetchAllRealtimeData(),
        fetchTwCityLive(isForce),
        fetchTwFlightsLive(isForce),
        fetchTwRailScheduleSnapshot(isForce),
        fetchTwTraLiveBoard(),
      ]);
      setLiveData(rt);
      setCityLive(cl);
      if (fl) setFlightsData(fl);
      if (rs) setRailSchedule(rs);
      if (tr) setTraLiveBoard(tr);
      lastVisSyncRef.current = Date.now();
    } finally {
      setLoadingLive(false);
    }
  }, []);

  useEffect(() => {
    refreshAllLive(false);
    const timer = setInterval(() => refreshAllLive(false), 5 * 60 * 1000);
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastVisSyncRef.current > 2 * 60 * 1000) {
        refreshAllLive(false);
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refreshAllLive]);

  const traLiveActive = Boolean(
    overlays.live_vehicles || overlays.tra || selectedRailStation || activeDrawer === 'interchange'
  );
  useEffect(() => {
    if (!traLiveActive) return undefined;
    let alive = true;
    const pull = () => {
      fetchTwTraLiveBoard()
        .then((d) => {
          if (alive && d) setTraLiveBoard(d);
        })
        .catch(() => {});
    };
    pull();
    const timer = setInterval(pull, 120000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [traLiveActive]);

  useEffect(() => {
    const linePool = new Set();
    if (selectedRailStation) {
      const stnObj =
        typeof selectedRailStation === 'object'
          ? selectedRailStation
          : findStationByCode(selectedRailStation, railTracks);
      (stnObj?.lines || (stnObj?.system ? [stnObj.system] : [])).forEach((lc) => linePool.add(lc));
      const hubObj = stnObj ? findInterchangeHubForStation(stnObj, railTracks) : null;
      (hubObj?.lineCodes || []).forEach((lc) => linePool.add(lc));
    }
    if (activeInterchangeHub?.lineCodes?.length) {
      activeInterchangeHub.lineCodes.forEach((lc) => linePool.add(lc));
    }
    if (linePool.size === 0) return undefined;

    const ops = new Set();
    linePool.forEach((lc) => {
      const op = resolveMetroOperator(lc);
      if (op) ops.add(op);
    });
    if (ops.size === 0) return undefined;

    let alive = true;
    ops.forEach((op) => {
      fetchTwMetroLiveBoard(op)
        .then((res) => {
          if (alive && res?.operator) {
            setMetroLiveBoards((prev) => ({ ...prev, [res.operator]: res }));
          }
        })
        .catch(() => {});
    });
    return () => {
      alive = false;
    };
  }, [selectedRailStation, railTracks, activeInterchangeHub]);

  const ensureBusIndex = useCallback(() => {
    if (busIndex || busIndexStartedRef.current) return;
    busIndexStartedRef.current = true;
    setBusIndexLoading(true);
    fetchBusIndex()
      .then((d) => {
        if (d) setBusIndex(d);
      })
      .catch(() => {
        busIndexStartedRef.current = false;
      })
      .finally(() => setBusIndexLoading(false));
  }, [busIndex]);

  // Live 30s polling for active Taipei / New Taipei bus route
  useEffect(() => {
    const feed = activeBusRouteDetail?.live;
    if (feed !== 'tpe' && feed !== 'ntpc') return undefined;
    let alive = true;
    const pull = () => {
      fetchTaipeiNtpcBusLive(feed, activeBusRouteDetail.liveRid, activeBusRouteDetail.pids)
        .then((res) => {
          if (alive && res) setActiveBusLiveData(res);
        })
        .catch(() => {});
    };
    pull();
    const timer = setInterval(pull, 30000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [activeBusRouteDetail]);

  const handleRefreshBusLive = useCallback(() => {
    const feed = activeBusRouteDetail?.live;
    if (feed !== 'tpe' && feed !== 'ntpc') return;
    fetchTaipeiNtpcBusLive(feed, activeBusRouteDetail.liveRid, activeBusRouteDetail.pids, true)
      .then((res) => {
        if (res) setActiveBusLiveData(res);
      })
      .catch(() => {});
  }, [activeBusRouteDetail]);

  const earthquakes = useMemo(
    () => mergeEarthquakes(cityLive?.earthquakes, liveData?.usgsEarthquakes),
    [cityLive, liveData]
  );

  const enrichedCounties = useMemo(() => {
    const map = liveData?.countyLiveMap || {};
    return COUNTIES.map((c) => ({
      ...c,
      ...(map[c.id] || {}),
      seismicProb50: COUNTY_SEISMIC_HAZARD[c.id]?.int6WeakProb50 ?? null,
    }));
  }, [liveData]);

  const enrichedRegions = useMemo(
    () => computeRegionStats(enrichedCounties),
    [enrichedCounties]
  );

  const closeAllDrawers = useCallback(() => {
    setActiveDrawer(null);
    setSelectedRegionId(null);
    setSelectedCountyId(null);
    setSelectedRailStation(null);
    setSelectedTrainRef(null);
    setTrainReturnState(null);
    setSelectedPoi(null);
    setPoiExpanded(false);
  }, []);

  const handleClearBusRoute = useCallback(() => {
    setActiveBusRouteMeta(null);
    setActiveBusRouteDetail(null);
    setActiveBusLiveData(null);
    setFocusedBusStopIdx(null);
  }, []);

  const handleSelectBusRoute = useCallback(
    (routeMeta) => {
      if (!routeMeta) return;
      closeAllDrawers();
      ensureBusIndex();
      setActiveBusRouteMeta(routeMeta);
      setActiveBusRouteDetail(null);
      setActiveBusDir(0);
      setFocusedBusStopIdx(null);
      setActiveBusLiveData(null);
      setActiveDrawer('bus');
      setActiveBusLoading(true);
      fetchBusPack(routeMeta.p)
        .then((pack) => {
          const detail = pack?.routes?.[routeMeta.id] || null;
          setActiveBusRouteDetail(detail);
        })
        .catch(() => {})
        .finally(() => setActiveBusLoading(false));
    },
    [closeAllDrawers, ensureBusIndex]
  );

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
    setSelectedHighwayRoute('all');
    setEtcGroupFilter('all');
    setHighlightedTrailId(null);
    setHighlightedFerryId(null);
    setActiveJourneyOverlay(null);
    setSelectedTrainRef(null);
    setTrainReturnState(null);
    setSelectedFaultId(null);
    setSelectedGeologyFeature(null);
    setGeologyGroupFilter('all');
    setSelectedFutureInfraId(null);
    handleClearBusRoute();
  }, [handleClearBusRoute]);

  const handleSelectScenario = useCallback((scenarioId) => {
    setActiveScenario(scenarioId);
    const next = { ...DEFAULT_OVERLAYS };
    if (scenarioId === 'disaster') {
      next.earthquakes = true;
      next.active_faults = true;
      next.ncdr_alerts = true;
      next.weather = true;
      next.radar = true;
      next.weather_cams = true;
      next.live_news = true;
      setLeftHub('hazards');
    } else if (scenarioId === 'seismic') {
      next.active_faults = true;
      next.geology = true;
      next.earthquakes = true;
      setLeftHub('hazards');
    } else if (scenarioId === 'transit') {
      next.thsr = true;
      next.tra = true;
      next.mrt = true;
      next.lrt = true;
      next.scenic_rail = true;
      next.cable_car = true;
      next.live_vehicles = true;
      setLeftHub('mobility');
    } else if (scenarioId === 'highways') {
      next.highways = true;
      next.etc_gantries = true;
      next.traffic_incidents = true;
      next.traffic_cctv = true;
      next.energy_hubs = true;
      setLeftHub('mobility');
    } else if (scenarioId === 'explore') {
      next.national_parks = true;
      next.trails = true;
      next.night_markets = true;
      next.events = true;
      next.attractions = true;
      next.scenic_rail = true;
      next.cable_car = true;
      setLeftHub('explore');
    } else if (scenarioId === 'lifestyle') {
      next.malls = true;
      next.hotels = true;
      next.supply_stations = true;
      next.restaurants = true;
      next.petrol_stations = true;
      next.ev_chargers = true;
      setLeftHub('living');
    } else if (scenarioId === 'civic') {
      next.hospitals = true;
      next.aed = true;
      next.schools = true;
      next.universities = true;
      setLeftHub('civic');
    }
    setOverlays(next);
  }, []);

  const handleOpenInterchangeDrawer = useCallback(
    (hubId) => {
      closeAllDrawers();
      const targetId =
        typeof hubId === 'string' && RAIL_INTERCHANGE_BY_ID[hubId]
          ? hubId
          : selectedInterchangeHubId || 'hub_taipei';
      const targetHub = RAIL_INTERCHANGE_BY_ID[targetId] || RAIL_INTERCHANGE_HUBS[0];
      setSelectedInterchangeHubId(targetHub.id);
      setOverlays((p) => ({ ...p, thsr: true, tra: true, mrt: true, lrt: true, scenic_rail: true, cable_car: true }));
      setActiveDrawer('interchange');
      if (targetHub && Number.isFinite(targetHub.lat) && Number.isFinite(targetHub.lng)) {
        setFocusTarget({ lat: targetHub.lat, lng: targetHub.lng, zoom: 14, t: Date.now() });
      }
    },
    [closeAllDrawers, selectedInterchangeHubId]
  );

  const handleOpenSeismicDrawer = useCallback(
    (tab = 'faults', opts = {}) => {
      closeAllDrawers();
      const targetTab = tab || 'faults';
      setSeismicDrawerTab(targetTab);
      setSeismicTabTick((t) => t + 1);
      setOverlays((p) => ({
        ...p,
        active_faults: true,
        ...(targetTab === 'geology' ? { geology: true } : {}),
        ...(targetTab === 'probability' ? { seismic_hazard: true } : {}),
      }));
      if (opts?.faultId) {
        setSelectedFaultId(opts.faultId);
        if (opts?.focus !== false) setFaultFocusTick((t) => t + 1);
      }
      if (opts?.geoFeature) {
        setSelectedGeologyFeature(opts.geoFeature);
      }
      setActiveDrawer('seismic');
    },
    [closeAllDrawers]
  );

  const handleSelectFaultFromDrawer = useCallback((fault) => {
    if (!fault?.id) return;
    setOverlays((p) => (p.active_faults ? p : { ...p, active_faults: true }));
    setSelectedFaultId(fault.id);
    setFaultFocusTick((t) => t + 1);
  }, []);

  const handleMapSelectFault = useCallback((faultProps) => {
    setSelectedFaultId(faultProps?.id || null);
  }, []);

  const handleMapExpandFault = useCallback(
    (faultProps) => {
      handleOpenSeismicDrawer('faults', { faultId: faultProps?.id, focus: false });
    },
    [handleOpenSeismicDrawer]
  );

  const handleMapSelectGeology = useCallback((geoProps) => {
    setSelectedGeologyFeature(geoProps || null);
  }, []);

  const handleMapExpandGeology = useCallback(
    (geoProps) => {
      handleOpenSeismicDrawer('geology', { geoFeature: geoProps });
    },
    [handleOpenSeismicDrawer]
  );

  const handleOpenFutureInfraDrawer = useCallback(
    (tab = 'all', opts = {}) => {
      closeAllDrawers();
      ensureFutureInfra();
      const targetTab = tab || 'all';
      setFutureInfraDrawerTab(targetTab);
      setFutureInfraTabTick((t) => t + 1);
      setOverlays((p) => {
        const anyOn = p.rail_construction || p.rail_planned || p.road_construction || p.road_planned;
        if (opts?.project?.cat) {
          return { ...p, [opts.project.cat]: true };
        }
        if (anyOn) return p;
        return {
          ...p,
          rail_construction: true,
          rail_planned: true,
          road_construction: true,
          road_planned: true,
        };
      });
      if (opts?.project?.id) {
        setSelectedFutureInfraId(opts.project.id);
        if (opts?.focus !== false) setFutureInfraFocusTick((t) => t + 1);
      }
      setActiveDrawer('future_infra');
    },
    [closeAllDrawers, ensureFutureInfra]
  );

  const handleSelectFutureInfraFromDrawer = useCallback((proj) => {
    if (!proj?.id) return;
    if (proj.cat) {
      setOverlays((p) => (p[proj.cat] ? p : { ...p, [proj.cat]: true }));
    }
    setSelectedFutureInfraId(proj.id);
    setFutureInfraFocusTick((t) => t + 1);
  }, []);

  const handleMapSelectFutureInfra = useCallback((proj) => {
    setSelectedFutureInfraId(proj?.id || null);
  }, []);

  const handleMapExpandFutureInfra = useCallback(
    (proj) => {
      handleOpenFutureInfraDrawer(proj?.cat || 'all', { project: proj, focus: false });
    },
    [handleOpenFutureInfraDrawer]
  );

  const handleToggleAllFutureInfra = useCallback((enable) => {
    setOverlays((p) => ({
      ...p,
      rail_construction: enable,
      rail_planned: enable,
      road_construction: enable,
      road_planned: enable,
    }));
  }, []);

  const handleSelectRegion = useCallback((regionId) => {
    const reg = REGIONS.find((r) => r.id === regionId);
    if (!reg) return;
    setActiveDrawer(null);
    setSelectedCountyId(null);
    setSelectedRailStation(null);
    setSelectedPoi(null);
    setPoiExpanded(false);
    setSelectedRegionId(regionId);
    setFocusTarget({ lat: reg.center[0], lng: reg.center[1], zoom: reg.zoom || 9, exactZoom: true, t: Date.now() });
  }, []);

  const handleSelectCounty = useCallback((countyId, opts = {}) => {
    const c = COUNTY_BY_ID[countyId];
    if (!c) return;
    setActiveDrawer(null);
    setSelectedRegionId(null);
    setSelectedRailStation(null);
    setSelectedPoi(null);
    setPoiExpanded(false);
    setSelectedCountyId(countyId);
    if (!opts?.fromMap) {
      setFocusTarget({ lat: c.center[0], lng: c.center[1], zoom: 10, t: Date.now() });
    }
  }, []);

  // 2-stage station selection across all 512 active OSM stations
  const handleSelectRailStation = useCallback(
    (codeOrObj, expand = false) => {
      const stn = findStationByCode(codeOrObj, railTracks);
      if (!stn) return;
      setSelectedPoi(null);
      setSelectedCountyId(null);
      setSelectedRegionId(null);
      setSelectedTrainRef(null);
      setTrainReturnState(null);
      setSelectedRailStation(stn);
      if (expand) {
        setActiveDrawer(null);
        setPoiExpanded(true);
        setFocusTarget({ lat: stn.lat, lng: stn.lng, zoom: 14, t: Date.now() });
      } else {
        setPoiExpanded(false);
      }
    },
    [railTracks]
  );

  const handleExpandRailStation = useCallback(
    (codeOrObj) => {
      handleSelectRailStation(codeOrObj, true);
    },
    [handleSelectRailStation]
  );

  const activeTrainDetail = useMemo(() => {
    if (activeDrawer !== 'train' || !selectedTrainRef) return null;
    return lookupTrainDetail(selectedTrainRef, new Date(), railSchedule, traLiveBoard, railTracks);
  }, [activeDrawer, selectedTrainRef, railSchedule, traLiveBoard, railTracks]);

  const handleOpenTrainDetail = useCallback((trainRef, returnMeta = null) => {
    if (!trainRef) return;
    setActiveView('map');
    setSelectedCountyId(null);
    setSelectedRegionId(null);
    setSelectedPoi(null);
    setPoiExpanded(false);
    if (returnMeta?.type !== 'station') {
      setSelectedRailStation(null);
    }
    setSelectedTrainRef(trainRef);
    setTrainReturnState(returnMeta);
    setActiveDrawer('train');
    const lineCode = String(trainRef.lineCode || '');
    const sysKey =
      trainRef.system === 'thsr' || lineCode === 'THSR'
        ? 'thsr'
        : trainRef.system === 'tra' || lineCode.startsWith('TRA_')
          ? 'tra'
          : trainRef.system === 'lrt' || trainRef.kind === 'LRT'
            ? 'lrt'
            : trainRef.system === 'scenic_rail' || trainRef.kind === 'SCENIC'
              ? 'scenic_rail'
              : trainRef.system === 'cable_car' || trainRef.kind === 'CABLE'
                ? 'cable_car'
                : 'mrt';
    setOverlays((p) => (p[sysKey] ? p : { ...p, [sysKey]: true }));
  }, []);

  const handleSelectLiveTrain = useCallback(
    (veh, expand = false) => {
      if (!veh) return;
      if (expand) {
        handleOpenTrainDetail(veh, null);
      }
    },
    [handleOpenTrainDetail]
  );

  const handleFocusTrain = useCallback(
    (detail) => {
      const sys = detail?.system;
      const sysKey =
        sys === 'thsr'
          ? 'thsr'
          : sys === 'tra'
            ? 'tra'
            : sys === 'lrt'
              ? 'lrt'
              : sys === 'scenic_rail'
                ? 'scenic_rail'
                : sys === 'cable_car'
                  ? 'cable_car'
                  : 'mrt';
      setOverlays((p) => ({ ...p, [sysKey]: true, live_vehicles: true }));
      const validStops = (detail?.stops || []).filter(
        (s) => Number.isFinite(s.lat) && Number.isFinite(s.lng)
      );
      const priorityStop =
        validStops.find((s) => s.status === 'current' || s.status === 'next' || s.isFocused) ||
        validStops[Math.floor(validStops.length / 2)];
      const lat = Number.isFinite(selectedTrainRef?.lat) ? selectedTrainRef.lat : priorityStop?.lat;
      const lng = Number.isFinite(selectedTrainRef?.lng) ? selectedTrainRef.lng : priorityStop?.lng;
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        setFocusTarget({ lat, lng, zoom: sys === 'thsr' ? 10 : 12, t: Date.now() });
      }
    },
    [selectedTrainRef]
  );

  const handleBackFromTrain = useCallback(() => {
    setSelectedTrainRef(null);
    setTrainReturnState(null);
    if (trainReturnState?.type === 'station' && trainReturnState.station) {
      setActiveDrawer(null);
      setSelectedRailStation(trainReturnState.station);
      setPoiExpanded(true);
    } else if (trainReturnState?.type === 'interchange') {
      setPoiExpanded(false);
      if (trainReturnState.hubId) setSelectedInterchangeHubId(trainReturnState.hubId);
      setActiveDrawer('interchange');
    } else if (trainReturnState?.type === 'journey') {
      setPoiExpanded(false);
      setActiveDrawer('journey');
    } else {
      setActiveDrawer(null);
    }
  }, [trainReturnState]);

  const handleSelectPoi = useCallback((poiObj, expand = false) => {
    if (!poiObj) return;
    setSelectedRailStation(null);
    setSelectedCountyId(null);
    setSelectedRegionId(null);
    setSelectedPoi(poiObj);
    if (expand) {
      setActiveDrawer(null);
      setPoiExpanded(true);
    } else {
      setPoiExpanded(false);
    }
  }, []);

  const handleExpandPoi = useCallback(() => {
    setActiveDrawer(null);
    setPoiExpanded(true);
  }, []);

  const handleSelectLine = useCallback((val) => {
    const code = typeof val === 'string' ? val : val?.code || null;
    setHighlightedLineCode((prev) => (prev === code ? null : code));
  }, []);

  const handleFocusLocation = useCallback((lat, lng, zoom = 14, poiLayer = null, poiData = null) => {
    setActiveView('map');
    setFocusTarget({ lat, lng, zoom, t: Date.now() });
    if (poiLayer && poiData) {
      setOverlays((p) => ({ ...p, [poiLayer]: true }));
      setSelectedRailStation(null);
      setSelectedCountyId(null);
      setSelectedRegionId(null);
      setActiveDrawer(null);
      setSelectedPoi({ layer: poiLayer, ...poiData });
      setPoiExpanded(true);
    }
  }, []);

  const handleSimulateLocation = useCallback((lat, lng) => {
    setActiveView('map');
    setGpsTracking(false);
    setGpsFollow(false);
    setUserLocation({ lat, lng, simulated: true });
    setActiveDrawer('nearby');
    setSelectedRegionId(null);
    setSelectedCountyId(null);
    setSelectedRailStation(null);
    setSelectedPoi(null);
    setPoiExpanded(false);
    setFocusTarget({ lat, lng, zoom: 14, t: Date.now() });
  }, []);

  const handleLocateMe = useCallback(() => {
    setActiveView('map');
    const applyLoc = (lat, lng, simulated = false) => {
      setUserLocation({ lat, lng, simulated });
      setActiveDrawer('nearby');
      setSelectedRegionId(null);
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

  const handleOpenServiceAction = useCallback(
    (serviceId) => {
      setServiceHubOpen(false);
      setSidebarOpen(false);
      setActiveView('map');
      if (serviceId === 'nearby') {
        handleLocateMe();
        return;
      }
      closeAllDrawers();
      if (serviceId === 'journey') {
        setActiveDrawer('journey');
      } else if (serviceId === 'interchange') {
        setOverlays((p) => ({
          ...p,
          thsr: true,
          tra: true,
          mrt: true,
          lrt: true,
          scenic_rail: true,
          cable_car: true,
        }));
        setActiveDrawer('interchange');
      } else if (serviceId === 'future_infra') {
        handleOpenFutureInfraDrawer('all');
      } else if (serviceId === 'bus') {
        setOverlays((p) => ({ ...p, bus_stops: true }));
        ensureBusIndex();
        setActiveDrawer('bus');
      } else if (serviceId === 'highways') {
        setOverlays((p) => ({ ...p, highways: true }));
        setHighwaysDrawerTab('corridors');
        setActiveDrawer('highways');
      } else if (serviceId === 'etc') {
        setOverlays((p) => ({ ...p, highways: true, etc_gantries: true }));
        setHighwaysDrawerTab('etc');
        setActiveDrawer('highways');
      } else if (serviceId === 'airport') {
        setOverlays((p) => ({ ...p, airports: true }));
        setFocusTarget({ lat: 25.0777, lng: 121.2328, zoom: 12, t: Date.now() });
        setActiveDrawer('airport');
      } else if (serviceId === 'ports') {
        setOverlays((p) => ({ ...p, ports: true, live_vehicles: true }));
        setActiveDrawer('ports');
      } else if (serviceId === 'route') {
        ensureBusIndex();
        setActiveDrawer('route');
      } else if (serviceId === 'alerts_eq') {
        setOverlays((p) => ({ ...p, earthquakes: true }));
        setAlertsTab('eq');
        setActiveDrawer('alerts');
      } else if (serviceId === 'alerts_ncdr') {
        setAlertsTab('ncdr');
        setActiveDrawer('alerts');
      } else if (serviceId === 'alerts_news') {
        setAlertsTab('news');
        setActiveDrawer('alerts');
      } else if (serviceId === 'seismic') {
        handleOpenSeismicDrawer('faults');
      } else if (serviceId === 'seismic_prob') {
        handleOpenSeismicDrawer('probability');
      } else if (serviceId === 'seismic_geo') {
        handleOpenSeismicDrawer('geology');
      } else if (serviceId === 'weather') {
        setWeatherCountyId('tpe');
        setActiveDrawer('weather');
      } else if (serviceId === 'events') {
        setOverlays((p) => ({ ...p, events: true, night_markets: true }));
        setActiveDrawer('events');
      } else if (serviceId === 'running') {
        setOverlays((p) => ({ ...p, trails: true }));
        setActiveDrawer('running');
      } else if (serviceId === 'medical') {
        setOverlays((p) => ({ ...p, hospitals: true, aed: true }));
        setActiveDrawer('medical');
      }
    },
    [closeAllDrawers, ensureBusIndex, handleLocateMe, handleOpenSeismicDrawer, handleOpenFutureInfraDrawer]
  );

  const selectedCounty = selectedCountyId
    ? enrichedCounties.find((c) => c.id === selectedCountyId)
    : null;

  const selectedRegion = selectedRegionId
    ? enrichedRegions.find((r) => r.id === selectedRegionId) || REGIONS.find((r) => r.id === selectedRegionId)
    : null;

  const activeLayerCount = Object.values(overlays).filter(Boolean).length;

  useEffect(() => {
    saveUserPrefs({ lang, basemap, mapMode, style3d: map3dOptions.style3d });
  }, [lang, basemap, mapMode, map3dOptions.style3d]);

  useEffect(() => {
    if (deepLinkAppliedRef.current || !railTracks) return;
    const { stn, hub } = initialHydrationRef.current?.url || {};
    if (!stn && !hub) {
      deepLinkAppliedRef.current = true;
      return;
    }
    deepLinkAppliedRef.current = true;
    if (stn) {
      const targetStn = findStationByCode(stn, railTracks);
      if (targetStn) {
        setOverlays((p) => ({ ...p, thsr: true, tra: true, mrt: true, lrt: true, scenic_rail: true, cable_car: true }));
        setSelectedRailStation(targetStn);
        setPoiExpanded(true);
        setFocusTarget({ lat: targetStn.lat, lng: targetStn.lng, zoom: 14, t: Date.now() });
      }
    } else if (hub && RAIL_INTERCHANGE_BY_ID[hub]) {
      const targetHub = RAIL_INTERCHANGE_BY_ID[hub];
      setSelectedInterchangeHubId(targetHub.id);
      setOverlays((p) => ({ ...p, thsr: true, tra: true, mrt: true, lrt: true, scenic_rail: true, cable_car: true }));
      setActiveDrawer('interchange');
      if (Number.isFinite(targetHub.lat) && Number.isFinite(targetHub.lng)) {
        setFocusTarget({ lat: targetHub.lat, lng: targetHub.lng, zoom: 14, t: Date.now() });
      }
    }
  }, [railTracks]);

  const handleViewportReport = useCallback((vp) => {
    if (vp && Number.isFinite(vp.lat) && Number.isFinite(vp.lng)) {
      viewportRef.current = vp;
    }
  }, []);

  const showToastMsg = useCallback((msg) => {
    if (shareToastTimerRef.current) clearTimeout(shareToastTimerRef.current);
    setShareToast(msg);
    shareToastTimerRef.current = setTimeout(() => setShareToast(null), 2800);
  }, []);

  const handleShareView = useCallback(async () => {
    const { hash, url } = buildShareHash({
      viewport: viewportRef.current,
      overlays,
      basemap,
      mapMode,
      style3d: map3dOptions.style3d,
      lang,
      activeView,
      selectedRailStation,
      poiExpanded,
      activeDrawer,
      selectedInterchangeHubId,
    });
    try {
      window.history.replaceState(null, '', hash || window.location.pathname);
    } catch {
      // ignore history errors
    }

    const fallbackCopy = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = url;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        // ignore clipboard fallback error
      }
    };

    const isTouchDevice =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(pointer: coarse)')?.matches;

    if (isTouchDevice && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: lang === 'zh' ? '台脈通 TW Pulse · 同步視角' : 'TW Pulse Sync View',
          text: lang === 'zh' ? '在手機／平板／電腦開啟相同的台灣地圖視角與圖層：' : 'Open this exact map view across devices:',
          url,
        });
        showToastMsg(lang === 'zh' ? '已透過系統分享並同步網址！' : 'Shared & synced link!');
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        fallbackCopy();
      }
    } catch {
      fallbackCopy();
    }
    showToastMsg(lang === 'zh' ? '已複製跨裝置分享連結！' : 'Cross-device sync link copied!');
  }, [
    overlays,
    basemap,
    mapMode,
    map3dOptions.style3d,
    lang,
    activeView,
    selectedRailStation,
    poiExpanded,
    activeDrawer,
    selectedInterchangeHubId,
    showToastMsg,
  ]);

  const handleChangeMapMode = useCallback(
    (nextMode) => {
      const normalized = nextMode === '3d' ? '3d' : '2d';
      setMapMode(normalized);
      showToastMsg(
        normalized === '3d'
          ? lang === 'zh'
            ? '已切換至 3D 立體地圖（MapLibre GL + AWS 地形 + OpenFreeMap 建築）'
            : 'Switched to 3D Interactive Map (MapLibre GL + AWS DEM + OpenFreeMap)'
          : lang === 'zh'
            ? '已切換回 2D 平面地圖 (Leaflet)'
            : 'Switched back to 2D Map (Leaflet)'
      );
    },
    [lang, showToastMsg]
  );

  return (
    <div className="app-shell">
      <TopBar
        lang={lang}
        setLang={setLang}
        activeView={activeView}
        setActiveView={(v) => {
          setServiceHubOpen(false);
          setActiveView(v);
        }}
        mapMode={mapMode}
        onChangeMapMode={handleChangeMapMode}
        liveData={liveData}
        cityLive={cityLive}
        earthquakes={earthquakes}
        loadingLive={loadingLive}
        hasUnreadVersion={hasUnreadVersion}
        activeLayerCount={activeLayerCount}
        serviceHubOpen={serviceHubOpen}
        onToggleServiceHub={() => {
          setSidebarOpen(false);
          setServiceHubOpen((v) => !v);
        }}
        onCloseServiceHub={() => setServiceHubOpen(false)}
        desktopSidebarCollapsed={desktopSidebarCollapsed}
        onToggleDesktopSidebar={() => setDesktopSidebarCollapsed((v) => !v)}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
        onRefreshLive={() => refreshAllLive(true)}
        onShareView={handleShareView}
        onOpenChangelog={handleOpenChangelog}
        onOpenWeatherDrawer={(cid = 'tpe') => {
          setServiceHubOpen(false);
          closeAllDrawers();
          if (typeof cid === 'string') setWeatherCountyId(cid);
          setActiveDrawer('weather');
        }}
        onOpenAlertsDrawer={(tab = 'news') => {
          setServiceHubOpen(false);
          closeAllDrawers();
          setAlertsTab(tab);
          setActiveDrawer('alerts');
        }}
      />

      {activeView === 'map' && (
        <main className="workspace">
          <LeftControlPanel
            lang={lang}
            railTracks={railTracks}
            busIndex={busIndex}
            onEnsureBusIndex={ensureBusIndex}
            futureInfraData={futureInfraData}
            onEnsureFutureInfra={ensureFutureInfra}
            poiPacks={poiPacks}
            eventsData={eventsData}
            regionFilter={regionFilter}
            setRegionFilter={setRegionFilter}
            activeMetric={activeMetric}
            setActiveMetric={setActiveMetric}
            overlays={overlays}
            setOverlays={setOverlays}
            basemap={basemap}
            setBasemap={setBasemap}
            mapMode={mapMode}
            onChangeMapMode={handleChangeMapMode}
            map3dOptions={map3dOptions}
            onChangeMap3dOptions={setMap3dOptions}
            selectedRailSystems={selectedRailSystems}
            setSelectedRailSystems={setSelectedRailSystems}
            schoolLevelFilter={schoolLevelFilter}
            setSchoolLevelFilter={setSchoolLevelFilter}
            activeScenario={activeScenario}
            onSelectScenario={handleSelectScenario}
            onClearAllLayers={handleClearAllLayers}
            onHubChange={setLeftHub}
            onFocusLocation={handleFocusLocation}
            onSelectRegion={handleSelectRegion}
            onSelectCounty={handleSelectCounty}
            onSelectRailStation={(c) => {
              setOverlays((p) => ({ ...p, thsr: true, tra: true, mrt: true, lrt: true, scenic_rail: true, cable_car: true }));
              handleSelectRailStation(c, true);
            }}
            onSelectBusRoute={handleSelectBusRoute}
            onSelectFaultFromSearch={(fault) =>
              handleOpenSeismicDrawer('faults', { faultId: fault?.id, focus: true })
            }
            onSelectFutureInfraFromSearch={(proj) =>
              handleOpenFutureInfraDrawer(proj?.cat || 'all', { project: proj, focus: true })
            }
            onOpenServiceAction={handleOpenServiceAction}
            desktopCollapsed={desktopSidebarCollapsed}
            sidebarOpen={sidebarOpen}
            onCloseSidebar={() => setSidebarOpen(false)}
            searchInputRef={sidebarSearchInputRef}
          />

          {mapMode === '3d' ? (
            <ErrorBoundary>
              <Suspense
                fallback={
                  <div className="map-stage map3d-fallback-stage">
                    <div className="map3d-loading-pill hud-card" role="status">
                      <span className="map3d-spinner" />
                      <span>{lang === 'zh' ? '正在載入 3D WebGL 引擎…' : 'Loading 3D WebGL Engine…'}</span>
                    </div>
                  </div>
                }
              >
                <TWMap3DCanvas
                  lang={lang}
                  countiesGeo={countiesGeo}
                  enrichedCounties={enrichedCounties}
                  highwaySegments={highwaySegments}
                  etcGantriesData={etcGantriesData}
                  etcGroupFilter={etcGroupFilter}
                  onSelectEtcGroup={setEtcGroupFilter}
                  railTracks={railTracks}
                  railSchedule={railSchedule}
                  traLiveBoard={traLiveBoard}
                  metroLiveBoards={metroLiveBoards}
                  protectedAreasGeo={protectedAreasGeo}
                  trailsData={trailsData}
                  ferryRoutesData={ferryRoutesData}
                  eventsData={eventsData}
                  poiPacks={poiPacks}
                  regionFilter={regionFilter}
                  activeMetric={activeMetric}
                  overlays={overlays}
                  selectedRailSystems={selectedRailSystems}
                  selectedHighwayRoute={selectedHighwayRoute}
                  onSelectHighwayRoute={setSelectedHighwayRoute}
                  schoolLevelFilter={schoolLevelFilter}
                  highlightedTrailId={highlightedTrailId}
                  highlightedFerryId={highlightedFerryId}
                  liveData={liveData}
                  cityLive={cityLive}
                  earthquakes={earthquakes}
                  selectedCountyId={selectedCountyId}
                  selectedRailStation={selectedRailStation}
                  focusTarget={focusTarget}
                  userLocation={userLocation}
                  activeJourneyOverlay={activeJourneyOverlay}
                  highlightedLineCode={highlightedLineCode}
                  activeInterchangeHub={activeInterchangeHub}
                  activeTrainDetail={activeTrainDetail}
                  activeBusRoute={activeBusRouteDetail}
                  activeBusDir={activeBusDir}
                  activeBusLiveData={activeBusLiveData}
                  focusedBusStopIdx={focusedBusStopIdx}
                  busFitTick={busFitTick}
                  onChangeBusDir={(d) => {
                    setFocusedBusStopIdx(null);
                    setActiveBusDir(d);
                  }}
                  onOpenBusDrawer={() => {
                    closeAllDrawers();
                    setActiveDrawer('bus');
                  }}
                  onClearBusRoute={handleClearBusRoute}
                  onSelectBusStop={(idx) => setFocusedBusStopIdx(idx)}
                  onSelectLine={handleSelectLine}
                  onSelectCounty={handleSelectCounty}
                  onSelectRailStation={handleSelectRailStation}
                  onExpandRailStation={handleExpandRailStation}
                  onSelectTrain={handleSelectLiveTrain}
                  onExpandTrain={(veh) => handleSelectLiveTrain(veh, true)}
                  onSelectPoi={handleSelectPoi}
                  onExpandPoi={handleExpandPoi}
                  onLocateMe={handleLocateMe}
                  onOpenJourneyPlanner={() => {
                    closeAllDrawers();
                    setActiveDrawer('journey');
                  }}
                  onToggleOverlay={(k) => setOverlays((p) => ({ ...p, [k]: !p[k] }))}
                  onResetView={() => {
                    setHighlightedLineCode(null);
                    setSelectedHighwayRoute('all');
                    setEtcGroupFilter('all');
                    setHighlightedTrailId(null);
                    setHighlightedFerryId(null);
                    setSelectedTrainRef(null);
                    setTrainReturnState(null);
                    setSelectedFaultId(null);
                    setSelectedGeologyFeature(null);
                    setGeologyGroupFilter('all');
                    setSelectedFutureInfraId(null);
                    handleClearBusRoute();
                    setFocusTarget({ reset: true, t: Date.now() });
                  }}
                  initialViewport={viewportRef.current}
                  onViewportReport={handleViewportReport}
                  geologyGeo={geologyGeo}
                  faultsGeo={faultsGeo}
                  seismicHorizon={seismicHorizon}
                  onChangeSeismicHorizon={setSeismicHorizon}
                  selectedFaultId={selectedFaultId}
                  faultFocusTick={faultFocusTick}
                  onSelectFault={handleMapSelectFault}
                  onExpandFault={handleMapExpandFault}
                  geologyGroupFilter={geologyGroupFilter}
                  onChangeGeologyGroupFilter={setGeologyGroupFilter}
                  onSelectGeology={handleMapSelectGeology}
                  onExpandGeology={handleMapExpandGeology}
                  onOpenSeismicDrawer={(tab) => handleOpenSeismicDrawer(tab || 'faults')}
                  futureInfraData={futureInfraData}
                  selectedFutureInfraId={selectedFutureInfraId}
                  futureInfraFocusTick={futureInfraFocusTick}
                  onSelectFutureInfra={handleMapSelectFutureInfra}
                  onExpandFutureInfra={handleMapExpandFutureInfra}
                  onOpenFutureInfraDrawer={(tab) => handleOpenFutureInfraDrawer(tab || 'all')}
                  desktopSidebarCollapsed={desktopSidebarCollapsed}
                  onExpandDesktopSidebar={() => setDesktopSidebarCollapsed(false)}
                  onOpenMobileSearch={() => {
                    setSidebarOpen(true);
                    setTimeout(() => sidebarSearchInputRef.current?.focus(), 220);
                  }}
                  hasActiveSheet={Boolean(
                    activeDrawer ||
                      poiExpanded ||
                      selectedRailStation ||
                      selectedPoi ||
                      selectedCounty ||
                      selectedRegion
                  )}
                  onChangeMapMode={handleChangeMapMode}
                  map3dOptions={map3dOptions}
                  onChangeMap3dOptions={setMap3dOptions}
                />
              </Suspense>
            </ErrorBoundary>
          ) : (
            <TWMapCanvas
              lang={lang}
              countiesGeo={countiesGeo}
              enrichedCounties={enrichedCounties}
              highwaySegments={highwaySegments}
              etcGantriesData={etcGantriesData}
              etcGroupFilter={etcGroupFilter}
              onSelectEtcGroup={setEtcGroupFilter}
              railTracks={railTracks}
              railSchedule={railSchedule}
              traLiveBoard={traLiveBoard}
              metroLiveBoards={metroLiveBoards}
              protectedAreasGeo={protectedAreasGeo}
              trailsData={trailsData}
              ferryRoutesData={ferryRoutesData}
              eventsData={eventsData}
              poiPacks={poiPacks}
              regionFilter={regionFilter}
              activeMetric={activeMetric}
              basemap={basemap}
              overlays={overlays}
              selectedRailSystems={selectedRailSystems}
              selectedHighwayRoute={selectedHighwayRoute}
              onSelectHighwayRoute={setSelectedHighwayRoute}
              schoolLevelFilter={schoolLevelFilter}
              highlightedTrailId={highlightedTrailId}
              highlightedFerryId={highlightedFerryId}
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
              activeInterchangeHub={activeInterchangeHub}
              activeTrainDetail={activeTrainDetail}
              activeBusRoute={activeBusRouteDetail}
              activeBusDir={activeBusDir}
              activeBusLiveData={activeBusLiveData}
              focusedBusStopIdx={focusedBusStopIdx}
              busFitTick={busFitTick}
              onChangeBusDir={(d) => {
                setFocusedBusStopIdx(null);
                setActiveBusDir(d);
              }}
              onOpenBusDrawer={() => {
                closeAllDrawers();
                setActiveDrawer('bus');
              }}
              onClearBusRoute={handleClearBusRoute}
              onSelectBusStop={(idx) => setFocusedBusStopIdx(idx)}
              onSelectLine={handleSelectLine}
              onSelectCounty={handleSelectCounty}
              onSelectRailStation={handleSelectRailStation}
              onExpandRailStation={handleExpandRailStation}
              onSelectTrain={handleSelectLiveTrain}
              onExpandTrain={(veh) => handleSelectLiveTrain(veh, true)}
              onSelectPoi={handleSelectPoi}
              onExpandPoi={handleExpandPoi}
              onLocateMe={handleLocateMe}
              onOpenJourneyPlanner={() => {
                closeAllDrawers();
                setActiveDrawer('journey');
              }}
              onToggleOverlay={(k) => setOverlays((p) => ({ ...p, [k]: !p[k] }))}
              onResetView={() => {
                setHighlightedLineCode(null);
                setSelectedHighwayRoute('all');
                setEtcGroupFilter('all');
                setHighlightedTrailId(null);
                setHighlightedFerryId(null);
                setSelectedTrainRef(null);
                setTrainReturnState(null);
                setSelectedFaultId(null);
                setSelectedGeologyFeature(null);
                setGeologyGroupFilter('all');
                setSelectedFutureInfraId(null);
                handleClearBusRoute();
                setFocusTarget({ reset: true, t: Date.now() });
              }}
              initialViewport={viewportRef.current}
              onViewportReport={handleViewportReport}
              geologyGeo={geologyGeo}
              faultsGeo={faultsGeo}
              seismicHorizon={seismicHorizon}
              onChangeSeismicHorizon={setSeismicHorizon}
              selectedFaultId={selectedFaultId}
              faultFocusTick={faultFocusTick}
              onSelectFault={handleMapSelectFault}
              onExpandFault={handleMapExpandFault}
              geologyGroupFilter={geologyGroupFilter}
              onChangeGeologyGroupFilter={setGeologyGroupFilter}
              onSelectGeology={handleMapSelectGeology}
              onExpandGeology={handleMapExpandGeology}
              onOpenSeismicDrawer={(tab) => handleOpenSeismicDrawer(tab || 'faults')}
              futureInfraData={futureInfraData}
              selectedFutureInfraId={selectedFutureInfraId}
              futureInfraFocusTick={futureInfraFocusTick}
              onSelectFutureInfra={handleMapSelectFutureInfra}
              onExpandFutureInfra={handleMapExpandFutureInfra}
              onOpenFutureInfraDrawer={(tab) => handleOpenFutureInfraDrawer(tab || 'all')}
              desktopSidebarCollapsed={desktopSidebarCollapsed}
              onExpandDesktopSidebar={() => setDesktopSidebarCollapsed(false)}
              onOpenMobileSearch={() => {
                setSidebarOpen(true);
                setTimeout(() => sidebarSearchInputRef.current?.focus(), 220);
              }}
              hasActiveSheet={Boolean(
                activeDrawer ||
                  poiExpanded ||
                  selectedRailStation ||
                  selectedPoi ||
                  selectedCounty ||
                  selectedRegion
              )}
              onChangeMapMode={handleChangeMapMode}
            />
          )}

          {/* Side Drawers (2-stage UX: POI/Station drawers open ONLY when poiExpanded === true) */}
          {poiExpanded && selectedPoi && (
            <PoiDetailDrawer
              lang={lang}
              poi={selectedPoi}
              railTracks={railTracks}
              cityLive={cityLive}
              onSelectRailStation={(c) => {
                setOverlays((p) => ({ ...p, thsr: true, tra: true, mrt: true, lrt: true, scenic_rail: true, cable_car: true }));
                handleSelectRailStation(c, true);
              }}
              onPlanJourneyTo={(destObj) => {
                closeAllDrawers();
                setJourneyDest(destObj);
                setActiveDrawer('journey');
              }}
              onOpenFaultInSeismicDrawer={(f) =>
                handleOpenSeismicDrawer('faults', { faultId: f?.id, focus: true })
              }
              onClose={() => {
                setSelectedPoi(null);
                setPoiExpanded(false);
              }}
            />
          )}

          {poiExpanded && !selectedPoi && selectedRailStation && (
            <RailLiveDrawer
              lang={lang}
              station={selectedRailStation}
              stationCode={typeof selectedRailStation === 'string' ? selectedRailStation : selectedRailStation?.code}
              railTracks={railTracks}
              railSchedule={railSchedule}
              traLiveBoard={traLiveBoard}
              metroLiveBoards={metroLiveBoards}
              liveData={liveData}
              poiPacks={poiPacks}
              onSelectStation={(c) => handleSelectRailStation(c, true)}
              onSelectTrain={(tr) =>
                handleOpenTrainDetail(tr, {
                  type: 'station',
                  station: selectedRailStation,
                  label: lang === 'zh' ? selectedRailStation?.name_zh || '車站' : 'Station',
                })
              }
              onOpenInterchangeHub={(hid) => handleOpenInterchangeDrawer(hid)}
              onFocusPoi={(lat, lng, layer, obj) => handleFocusLocation(lat, lng, 15, layer, obj)}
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

          {!poiExpanded && activeDrawer === 'interchange' && (
            <RailInterchangeDrawer
              lang={lang}
              hubId={selectedInterchangeHubId}
              onSelectHub={(hid) => setSelectedInterchangeHubId(hid)}
              railTracks={railTracks}
              railSchedule={railSchedule}
              traLiveBoard={traLiveBoard}
              metroLiveBoards={metroLiveBoards}
              onSelectTrain={(tr) =>
                handleOpenTrainDetail(tr, {
                  type: 'interchange',
                  hubId: selectedInterchangeHubId,
                  label: lang === 'zh' ? '轉乘看板' : 'Hubs',
                })
              }
              onFocusHub={(h) => {
                setOverlays((p) => ({ ...p, thsr: true, tra: true, mrt: true, lrt: true, scenic_rail: true, cable_car: true }));
                setFocusTarget({ lat: h.lat, lng: h.lng, zoom: 15, t: Date.now() });
              }}
              onClose={() => setActiveDrawer(null)}
            />
          )}

          {!poiExpanded && activeDrawer === 'train' && selectedTrainRef && (
            <TrainDetailDrawer
              lang={lang}
              trainRef={selectedTrainRef}
              railTracks={railTracks}
              railSchedule={railSchedule}
              traLiveBoard={traLiveBoard}
              onSelectStation={(st) => {
                setOverlays((p) => ({ ...p, thsr: true, tra: true, mrt: true, lrt: true, scenic_rail: true, cable_car: true }));
                handleSelectRailStation(st, true);
              }}
              onFocusTrain={handleFocusTrain}
              onBack={trainReturnState ? handleBackFromTrain : null}
              backLabel={trainReturnState?.label}
              onClose={() => {
                setSelectedTrainRef(null);
                setTrainReturnState(null);
                setActiveDrawer(null);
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
              onOpenSeismicDrawer={(tab) => handleOpenSeismicDrawer(tab || 'probability')}
              onClose={() => setActiveDrawer(null)}
            />
          )}

          {!poiExpanded && activeDrawer === 'seismic' && (
            <SeismicGeologyDrawer
              lang={lang}
              initialTab={seismicDrawerTab}
              tabTick={seismicTabTick}
              faultsGeo={faultsGeo}
              geologyGeo={geologyGeo}
              overlays={overlays}
              onToggleOverlay={(k) => setOverlays((p) => ({ ...p, [k]: !p[k] }))}
              seismicHorizon={seismicHorizon}
              onChangeSeismicHorizon={setSeismicHorizon}
              selectedFaultId={selectedFaultId}
              onSelectFault={handleSelectFaultFromDrawer}
              geologyGroupFilter={geologyGroupFilter}
              onChangeGeologyGroupFilter={setGeologyGroupFilter}
              selectedGeologyFeature={selectedGeologyFeature}
              userLocation={userLocation}
              onFocusLocation={(lat, lng, zoom = 11) => handleFocusLocation(lat, lng, zoom)}
              onFocusCounty={(cid) => {
                const c = COUNTY_BY_ID[cid];
                if (c?.center) {
                  setActiveView('map');
                  setFocusTarget({ lat: c.center[0], lng: c.center[1], zoom: 10, t: Date.now() });
                }
              }}
              onClose={() => setActiveDrawer(null)}
            />
          )}

          {!poiExpanded && activeDrawer === 'future_infra' && (
            <FutureInfraDrawer
              lang={lang}
              initialTab={futureInfraDrawerTab}
              tabTick={futureInfraTabTick}
              futureInfraData={futureInfraData}
              overlays={overlays}
              onToggleOverlay={(k) => setOverlays((p) => ({ ...p, [k]: !p[k] }))}
              onToggleAllFutureInfra={handleToggleAllFutureInfra}
              selectedProjectId={selectedFutureInfraId}
              onSelectProject={handleSelectFutureInfraFromDrawer}
              onClose={() => setActiveDrawer(null)}
            />
          )}

          {!poiExpanded && activeDrawer === 'highways' && (
            <HighwaysDrawer
              lang={lang}
              cityLive={cityLive}
              etcGantriesData={etcGantriesData}
              etcGroupFilter={etcGroupFilter}
              onSelectEtcGroup={setEtcGroupFilter}
              overlays={overlays}
              onToggleEtcLayer={() => setOverlays((p) => ({ ...p, etc_gantries: !p.etc_gantries }))}
              initialTab={highwaysDrawerTab}
              onFocusHighway={(item) => {
                setOverlays((p) => ({ ...p, highways: true }));
                setSelectedHighwayRoute('all');
                setHighlightedLineCode(item.id);
                setFocusTarget({ lat: item.lat, lng: item.lng, zoom: 11, t: Date.now() });
              }}
              onFocusEtcGantry={(g) => handleFocusLocation(g.lat, g.lng, 13, 'etc_gantries', g)}
              onClose={() => setActiveDrawer(null)}
            />
          )}

          {!poiExpanded && activeDrawer === 'weather' && (
            <WeatherForecastDrawer
              lang={lang}
              liveData={liveData}
              cityLive={cityLive}
              poiPacks={poiPacks}
              initialCountyId={weatherCountyId}
              overlays={overlays}
              onToggleRadar={() => setOverlays((p) => ({ ...p, radar: !p.radar }))}
              onFocusCam={(cam) => handleFocusLocation(cam.lat, cam.lng, 14, 'weather_cams', cam)}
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

          {!poiExpanded && activeDrawer === 'events' && (
            <EventsDrawer
              lang={lang}
              eventsData={eventsData}
              cityLive={cityLive}
              onFocusEvent={(ev) => handleFocusLocation(ev.lat, ev.lng, 14, 'events', ev)}
              onClose={() => setActiveDrawer(null)}
            />
          )}

          {!poiExpanded && activeDrawer === 'running' && (
            <SmartRunningDrawer
              lang={lang}
              trailsData={trailsData}
              poiPacks={poiPacks}
              selectedTrailId={highlightedTrailId}
              onSelectTrail={(tr) => {
                setHighlightedTrailId(tr.id);
                setOverlays((p) => ({ ...p, trails: true }));
                if (tr.line?.length) {
                  const mid = tr.line[Math.floor(tr.line.length / 2)];
                  setFocusTarget({ lat: mid[0], lng: mid[1], zoom: 13, t: Date.now() });
                }
              }}
              onEnableSupportOverlays={() =>
                setOverlays((p) => ({
                  ...p,
                  trails: true,
                  toilets: true,
                  supply_stations: true,
                  drinking_water: true,
                  youbike: true,
                }))
              }
              onClose={() => setActiveDrawer(null)}
            />
          )}

          {!poiExpanded && activeDrawer === 'medical' && (
            <MedicalWaitDrawer
              lang={lang}
              poiPacks={poiPacks}
              onFocusHospital={(h) => handleFocusLocation(h.lat, h.lng, 15, h.layer || 'hospitals', h)}
              onEnableMedicalLayers={(keys) => {
                setOverlays((p) => {
                  const next = { ...p };
                  if (typeof keys === 'string') next[keys] = true;
                  else if (Array.isArray(keys)) keys.forEach((k) => { next[k] = true; });
                  else ['hospitals', 'clinics', 'pharmacies', 'aed'].forEach((k) => { next[k] = true; });
                  return next;
                });
              }}
              onClose={() => setActiveDrawer(null)}
            />
          )}

          {!poiExpanded && activeDrawer === 'ports' && (
            <PortsFerryDrawer
              lang={lang}
              ferryRoutesData={ferryRoutesData}
              liveData={liveData}
              cityLive={cityLive}
              onSelectFerryRoute={(rt) => {
                setHighlightedFerryId(rt.id);
                setOverlays((p) => ({ ...p, ports: true, live_vehicles: true }));
                if (rt.line?.length) {
                  const mid = rt.line[Math.floor(rt.line.length / 2)];
                  setFocusTarget({ lat: mid[0], lng: mid[1], zoom: 10, t: Date.now() });
                }
              }}
              onFocusPort={(pt) => handleFocusLocation(pt.lat, pt.lng, 13, 'ports', pt)}
              onClose={() => setActiveDrawer(null)}
            />
          )}

          {!poiExpanded && activeDrawer === 'bus' && (
            <BusRoutesDrawer
              lang={lang}
              busIndex={busIndex}
              busIndexLoading={busIndexLoading}
              activeRouteMeta={activeBusRouteMeta}
              activeRouteDetail={activeBusRouteDetail}
              activeRouteLoading={activeBusLoading}
              activeDir={activeBusDir}
              onChangeDir={(d) => {
                setFocusedBusStopIdx(null);
                setActiveBusDir(d);
              }}
              liveData={activeBusLiveData}
              railTracks={railTracks}
              onSelectRoute={handleSelectBusRoute}
              onBackToBrowse={handleClearBusRoute}
              onFocusRoute={() => setBusFitTick((t) => t + 1)}
              onFocusStop={(idx, st) => {
                setFocusedBusStopIdx(idx);
                if (st && Number.isFinite(st[1]) && Number.isFinite(st[2])) {
                  setFocusTarget({ lat: st[1], lng: st[2], zoom: 16, t: Date.now() });
                }
              }}
              onFocusVehicle={(b) => {
                if (b && Number.isFinite(b.lat) && Number.isFinite(b.lng)) {
                  setFocusTarget({ lat: b.lat, lng: b.lng, zoom: 16, t: Date.now() });
                }
              }}
              onRefreshLive={handleRefreshBusLive}
              onClose={() => setActiveDrawer(null)}
            />
          )}

          {!poiExpanded && activeDrawer === 'route' && (
            <RouteSearchDrawer
              lang={lang}
              railTracks={railTracks}
              busIndex={busIndex}
              onEnsureBusIndex={ensureBusIndex}
              onSelectLine={(ln) => {
                setOverlays((p) => ({ ...p, thsr: true, tra: true, mrt: true, lrt: true, scenic_rail: true, cable_car: true }));
                setHighlightedLineCode(ln.code);
                const midCode = ln.stations?.[Math.floor((ln.stations?.length || 0) / 2)];
                const midStn = findStationByCode(midCode, railTracks);
                if (midStn) {
                  setFocusTarget({ lat: midStn.lat, lng: midStn.lng, zoom: 11, t: Date.now() });
                } else {
                  const trk = railTracks?.lines?.[ln.code];
                  const pt = trk?.lines?.[0]?.[0];
                  if (pt) setFocusTarget({ lat: pt[0], lng: pt[1], zoom: 11, t: Date.now() });
                }
              }}
              onSelectRailStation={(c) => {
                setOverlays((p) => ({ ...p, thsr: true, tra: true, mrt: true, lrt: true, scenic_rail: true, cable_car: true }));
                handleSelectRailStation(c, true);
              }}
              onSelectBusRoute={handleSelectBusRoute}
              onFocusHighway={(h) => {
                setOverlays((p) => ({ ...p, highways: true }));
                setSelectedHighwayRoute('all');
                setHighlightedLineCode(h.id);
                setFocusTarget({ lat: h.lat, lng: h.lng, zoom: 11, t: Date.now() });
              }}
              onClose={() => setActiveDrawer(null)}
            />
          )}

          {!poiExpanded && activeDrawer === 'journey' && (
            <JourneyPlannerDrawer
              lang={lang}
              railTracks={railTracks}
              railSchedule={railSchedule}
              traLiveBoard={traLiveBoard}
              userLocation={userLocation}
              initialDest={journeyDest}
              onShowRouteOverlay={setActiveJourneyOverlay}
              onSelectTrain={(tr) =>
                handleOpenTrainDetail(tr, {
                  type: 'journey',
                  label: lang === 'zh' ? '乘換案內' : 'Norikae',
                })
              }
              onSelectStation={(st) => {
                setOverlays((p) => ({ ...p, thsr: true, tra: true, mrt: true, lrt: true, scenic_rail: true, cable_car: true }));
                handleSelectRailStation(st, true);
              }}
              onClose={() => setActiveDrawer(null)}
            />
          )}

          {!poiExpanded && activeDrawer === 'nearby' && (
            <NearbyLocationDrawer
              lang={lang}
              userLocation={userLocation}
              liveData={liveData}
              railTracks={railTracks}
              poiPacks={poiPacks}
              gpsTracking={gpsTracking}
              gpsFollow={gpsFollow}
              onToggleGpsTracking={() => setGpsTracking((v) => !v)}
              onToggleGpsFollow={() => setGpsFollow((v) => !v)}
              onSelectRailStation={(c) => {
                setOverlays((p) => ({ ...p, thsr: true, tra: true, mrt: true, lrt: true, scenic_rail: true, cable_car: true }));
                handleSelectRailStation(c, true);
              }}
              onFocusPoi={(lat, lng, layer, obj) => handleFocusLocation(lat, lng, 15, layer, obj)}
              onClose={() => setActiveDrawer(null)}
            />
          )}

          {!poiExpanded && !activeDrawer && (selectedCounty || selectedRegion) && (
            <InspectorDrawer
              lang={lang}
              county={selectedCounty}
              region={selectedRegion}
              enrichedCounties={enrichedCounties}
              railTracks={railTracks}
              cityLive={cityLive}
              compareIds={compareIds}
              onToggleCompare={(id) =>
                setCompareIds((prev) =>
                  prev.includes(id) ? prev.filter((x) => x !== id) : [...prev.slice(-3), id]
                )
              }
              onSelectCounty={handleSelectCounty}
              onSimulateLocationHere={handleSimulateLocation}
              onOpenWeatherForCounty={(cid) => {
                setWeatherCountyId(cid);
                setSelectedCountyId(null);
                setSelectedRegionId(null);
                setActiveDrawer('weather');
              }}
              onOpenCompareView={() => setActiveView('compare')}
              onOpenFinderView={() => setActiveView('finder')}
              onSelectRailStation={(c) => {
                setOverlays((p) => ({ ...p, thsr: true, tra: true, mrt: true, lrt: true, scenic_rail: true, cable_car: true }));
                handleSelectRailStation(c, true);
              }}
              onPlanJourneyTo={(destObj) => {
                closeAllDrawers();
                setJourneyDest(destObj);
                setActiveDrawer('journey');
              }}
              onClose={() => {
                setSelectedCountyId(null);
                setSelectedRegionId(null);
              }}
            />
          )}
        </main>
      )}

      {['analytics', 'compare', 'finder'].includes(activeView) && !serviceHubOpen && (
        <InsightsStudioView
          lang={lang}
          activeTab={activeView}
          onChangeTab={(nextTab) => setActiveView(nextTab)}
          onBackToMap={() => setActiveView('map')}
          regions={enrichedRegions}
          enrichedCounties={enrichedCounties}
          compareIds={compareIds}
          setCompareIds={setCompareIds}
          onInspectOnMap={(cid) => {
            setActiveView('map');
            handleSelectCounty(cid);
          }}
        />
      )}

      <ServiceHubModal
        lang={lang}
        isOpen={serviceHubOpen}
        onClose={() => setServiceHubOpen(false)}
        liveData={liveData}
        cityLive={cityLive}
        earthquakes={earthquakes}
        flightsData={flightsData}
        eventsData={eventsData}
        ferryRoutesData={ferryRoutesData}
        busIndex={busIndex}
        activeScenario={activeScenario}
        onSelectScenario={handleSelectScenario}
        onClearAllLayers={handleClearAllLayers}
        onSelectService={handleOpenServiceAction}
      />

      {/* Mobile Bottom 5-Tab Navigation Bar */}
      <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
        <button
          type="button"
          className={`mobile-nav-btn ${activeView === 'map' && !sidebarOpen && !serviceHubOpen && activeDrawer !== 'alerts' ? 'active' : ''}`}
          onClick={() => {
            setServiceHubOpen(false);
            setSidebarOpen(false);
            setActiveView('map');
            closeAllDrawers();
          }}
        >
          <MapIcon size={18} />
          <span>{lang === 'zh' ? '地圖' : 'Map'}</span>
        </button>

        <button
          type="button"
          className={`mobile-nav-btn ${activeView === 'map' && sidebarOpen && !serviceHubOpen ? 'active' : ''}`}
          onClick={() => {
            setServiceHubOpen(false);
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
          className={`mobile-nav-btn ${serviceHubOpen ? 'active' : ''}`}
          onClick={() => {
            setSidebarOpen(false);
            setServiceHubOpen((v) => !v);
          }}
        >
          <LayoutGrid size={18} />
          <span>{lang === 'zh' ? '服務' : 'Services'}</span>
        </button>

        <button
          type="button"
          className={`mobile-nav-btn ${activeView === 'map' && !serviceHubOpen && activeDrawer === 'alerts' ? 'active' : ''}`}
          onClick={() => {
            setServiceHubOpen(false);
            setSidebarOpen(false);
            setActiveView('map');
            closeAllDrawers();
            setAlertsTab('news');
            setActiveDrawer('alerts');
          }}
        >
          <Bell size={18} />
          <span>{lang === 'zh' ? '警報' : 'Alerts'}</span>
          {(cityLive?.weatherWarnings?.length || 0) +
            (cityLive?.ncdrAlerts?.filter((a) => !a.dismissed)?.length || 0) >
            0 && (
            <span className="mobile-nav-badge" style={{ background: '#dc2626' }}>
              {(cityLive?.weatherWarnings?.length || 0) +
                (cityLive?.ncdrAlerts?.filter((a) => !a.dismissed)?.length || 0)}
            </span>
          )}
        </button>

        <button
          type="button"
          className={`mobile-nav-btn ${!serviceHubOpen && ['analytics', 'compare', 'finder'].includes(activeView) ? 'active' : ''}`}
          onClick={() => {
            setServiceHubOpen(false);
            setSidebarOpen(false);
            if (!['analytics', 'compare', 'finder'].includes(activeView)) {
              setActiveView('analytics');
            }
          }}
        >
          <BarChart3 size={18} />
          <span>{lang === 'zh' ? '分析' : 'Insights'}</span>
        </button>
      </nav>

      <ChangelogModal
        lang={lang}
        isOpen={changelogModal.open}
        initialTab={changelogModal.tab}
        liveUpdatedAt={liveData?.status?.fetchedAt}
        onClose={() => setChangelogModal((p) => ({ ...p, open: false }))}
      />

      {shareToast && (
        <div className="share-toast" role="status" aria-live="polite">
          {shareToast}
        </div>
      )}
    </div>
  );
}
