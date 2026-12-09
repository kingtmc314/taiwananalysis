export const APP_VERSION = 'v2.10.0';
export const APP_RELEASE_DATE = '2026-12-09';

export const CHANGELOG_RELEASES = [
  {
    version: 'v2.10.0',
    date: '2026-12-09',
    title_zh: 'TW InfoMap Pro v2.10.0 — 台灣 1:25 萬地質圖、36 條活動斷層 (2025統一標準) 與 TEM 未來地震發生機率',
    title_en: 'TW InfoMap Pro v2.10.0 — 1:250K Geological Map, 36 Active Faults (2025 Unified Standard) & TEM PSHA2020 Earthquake Probabilities',
    highlights_zh: [
      '新增「台灣 1:25 萬地質圖（岩性與地層）」圖層：採經濟部地質調查及礦業管理中心（GSMMA）官方地層幾何，整合沖積層、紅土台地、上新／更新世、中新世、古近紀板岩、大南澳變質雜岩、火山岩與混同層外來岩塊等 8 大地質分區，支援地圖點擊檢視岩性年代與場址液化放大效應，及分區互動篩選。',
      '全面收錄官方「台灣 36 條活動斷層」（依 GSMMA 2025 年 10 月最新修訂：統一稱呼活動斷層，不再區分第一類／第二類；完整含 2021 新增初鄉、口宵里、車瓜林斷層與三義斷層分支），支援確認／推測／掩覆線型區分與點擊查看長度、性質、滑移速率、再現週期與歷史地震。',
      '整合「台灣地震模型 TEM PSHA2020」官方未來 20 年／30 年／50 年發震機率：提供各斷層破裂機率分級著色與動態時間視窗切換（含米崙斷層 88%、中洲構造 39%、初鄉 37%、木屐寮－六甲 35%、花東縱谷 28% 及 8 組複合斷層聯合破裂情境），並同步納入全臺與北／中／南／東四區強震機率及 22 縣市未來 50 年遭遇震度六弱機率潛勢圖與最近活動斷層距離檢索。',
    ],
    highlights_en: [
      'Added GSMMA 1:250,000 Taiwan Geological Map overlay grouped into 8 lithology/epoch classes with interactive filtering, stratum popup inspection, and seismic site-amplification / liquefaction context.',
      'Mapped all 36 official GSMMA active faults reflecting the Oct 2025 unified policy revision (removing Cat 1/Cat 2 split; including 2021 additions Chushiang, Kouhsiaoli, Chekualin and Sanyi branch), complete with physical slip rates, characteristic Mw, and recurrence intervals.',
      'Integrated official TEM PSHA2020 20/30/50-year fault rupture probabilities, regional M≥6.5/6.7/7.0 probabilities (North/Central/South/East Taiwan), blind/offshore structures, 8 multi-fault rupture pairs, 22-county 50-year CWB Intensity 6-weak hazard overlay, and nearest-fault lookup for POIs and live earthquakes.',
    ],
  },
  {
    version: 'v2.9.5',
    date: '2026-12-09',
    title_zh: 'TW InfoMap Pro v2.9.5 — 車站路線零誤判校驗、9 大軌道系統全日時刻表與全自動雙日數據保鮮',
    title_en: 'TW InfoMap Pro v2.9.5 — Exact Station-Line Membership, Full Daily Timetables Across All 9 Systems & Automated Freshness',
    highlights_zh: [
      '徹底修正過去 500 公尺鄰近半徑造成的跨線誤掛（如中正紀念堂僅屬淡水信義/松山新店線、新埔/新埔民生及台鐵海線各站共 25 站精準淨化），並新增板南新埔↔環狀新埔民生、北門↔機捷 A1 地下連通道轉乘標示。',
      '全臺 9 大系統（高鐵、臺鐵、北捷/新北三鶯、桃園機捷 A1–A22 官方網站時刻表、中捷、高捷、三大輕軌、13 條觀光/林鐵/糖鐵及 5 座高空纜車）全數支援「全日時刻 / 全部班次」完整列表、多線轉乘站路線篩選與點擊任一班次檢視全線停靠。',
      '全面升級全自動實時更新管線：每日同步抓取「今日＋明日」滾動雙日官方高鐵/臺鐵/桃捷時刻表與健康清單 (`tw-data-manifest.json`)，搭配每小時自動建置部署及前端跨午夜自動切換、5 分鐘定時刷新與回頁觸發同步。',
    ],
    highlights_en: [
      'Replaced 500m proximity bleed with deterministic authoritative station-to-line rules across all 589 stations (eliminating phantom lines on Chiang Kai-shek Memorial Hall, Xinpu, Songjiang Nanjing, TRA Coast stations, etc.) and added Xinpu⇄Xinpu Minsheng and Beimen⇄A1 walk interchanges.',
      'Enabled complete, filterable, clickable Daily Timetables across all 9 systems — scraping official A1–A22 Taoyuan Metro weekday/holiday schedules from tymetro.com.tw and generating full multi-line schedules for all Taipei/New Taipei/Taichung/Kaohsiung MRT, 3 LRTs, 13 scenic railways, and 5 cable cars.',
      'Upgraded automatic freshness with rolling 2-day schedule snapshots (`tw-rail-schedule.json` + `tw-rail-schedule-next.json`), `tw-data-manifest.json`, hourly GitHub Pages sync + 4x daily commit workflow, midnight browser rollover, visibility-change refresh, and no-cache busting.',
    ],
  },
  {
    version: 'v2.9.4',
    date: '2026-12-08',
    title_zh: 'TW InfoMap Pro v2.9.4 — 觀光鐵道/高空纜車/三鶯成追全路網補完 (44線・589站) 與機捷終點站精準校驗',
    title_en: 'TW InfoMap Pro v2.9.4 — 44 Rail/Scenic/Cable Lines (589 Stations) & Taoyuan Airport MRT Terminus Parity',
    highlights_zh: [
      '全面補齊全臺鐵道與空中纜車至 9 大系統・44 條路線・589 座車站：納入新北捷運三鶯線（LB01–LB12）、台鐵成追線、林榮新光車站、13 條觀光/林鐵/糖鐵/台車/鐵道自行車（阿里山林鐵本線與祝山沼平、太平山蹦蹦車、烏來台車、蒜頭/新營/溪湖/烏樹林/橋頭/虎尾五分車、舊山線/深澳 Rail Bike、天送埤）及 5 座高空纜車（貓空、日月潭、九族、烏來雲仙、花蓮遠雄）。',
      '所有非共軌新建路網維持 0.0 公尺 100% 貼合 OSM 實軌幾何，纜車路線採專屬高空虛線樣式與纜車圖示，並新增 7 條跨系統轉乘步行連通（含北捷動物園↔貓纜、台鐵嘉義↔阿里山林鐵、高鐵嘉義↔蒜頭五分車、台鐵鶯歌↔三鶯線 LB08 等）。',
      '重新檢視並全面統一桃園機捷終點站：常態紫線直達車（A1↔A13 機場第二航廈，5 站）與尖峰延駛直達車（A1↔A18↔A21 環北，7 站，實軌精準止於 A21 消除 56.8m 過衝）、藍線普通車（A1↔A22 老街溪，22 站）於路線、車站月台、發車看板、動態列車及詳情抽屜完全同步。',
    ],
    highlights_en: [
      'Expanded network coverage to 9 systems, 44 lines, and 589 OSM-grounded stations: recovered New Taipei Metro Sanying Line (LB01–LB12), TRA Chengzhui Line, and Linrong Xinguang station, plus 13 scenic/forest/sugar/rail-bike railways (Alishan Forest Main & Zhushan/Zhaoping, Taipingshan Bong-Bong, Wulai Cart, 6 Taiwan Sugar railways, Old Mountain/Shenao Rail Bikes, Tiansongpi) and all 5 aerial cable cars (Maokong, Sun Moon Lake, Formosan Village, Wulai Yun Hsien, Farglory Ocean Park).',
      'Maintained strict 0.0m OSM geometry adherence on all non-shared routes, added 7 multimodal walking interchanges, dedicated scenic/cable overlay toggles and live vehicle glyphs.',
      'Re-audited and aligned Taoyuan Airport MRT termini across tracks, live departures, vehicles, and station/train details: regular Express A1↔A13 (5 stops), peak extended Express A1↔A18↔A21 Huanbei (7 stops, trimming the 56.8m A21 track overshoot), and Commuter A1↔A22 Laojie Creek (22 stops).',
    ],
  },
  {
    version: 'v2.9.3',
    date: '2026-12-08',
    title_zh: 'TW InfoMap Pro v2.9.3 — 全非共軌鐵路 0m 精準貼合 OSM・免金鑰極速底圖替換',
    title_en: 'TW InfoMap Pro v2.9.3 — Strict 0m OSM Alignment for Non-Shared Railways & Clean OSM/Esri Tiles',
    highlights_zh: [
      '徹底消除「非共軌卻出現並行偏移」：將平行分軌演算法由隨縮放擴大搜尋（最高達 1.3 公里誤吸）收緊至僅針對全臺四大真實物理共軌區段（機捷紫/藍直達普通共用段、北捷中和新蘆大橋頭共用段、台北地下段高鐵/台鐵、瑞芳—三貂嶺東部幹線/平溪支線）於 35 公尺內進行側並排偏移，全數非共軌線路與彰化以南高鐵/海線於 z6–z19 均維持 0.0 公尺完全貼合 OSM 實軌。',
      '更換快速緩衝底圖來源為免費無浮水印繁體中文 OpenStreetMap 與 Esri World Street Map，徹底消除偶發顯示 CARTO「API KEY REQUIRED」字樣的狀況，確保 NLSC 台灣圖磚載入或備援時畫面永遠清晰乾淨。',
    ],
    highlights_en: [
      'Restricted parallel rail separation strictly to the 4 genuine shared physical corridors (TY_AIR/TY_COM, TPE_O/TPE_O2, Taipei THSR/TRA_WEST, Ruifang–Sandiaoling TRA_EAST/TRA_PINGXI) within 35m & high tangent alignment, keeping all 16 non-shared railways 0.0m locked to OSM at every zoom level.',
      'Replaced CartoDB tile underlay with free, watermark-free OpenStreetMap and Esri World Street Map layers to guarantee clean basemap fallback when NLSC tiles experience latency or blocking.',
    ],
  },
  {
    version: 'v2.9.2',
    date: '2026-12-08',
    title_zh: 'TW InfoMap Pro v2.9.2 — 全鐵路檢視路線貼合實軌・全車種真實停站・雙層極速地圖載入',
    title_en: 'TW InfoMap Pro v2.9.2 — Real-Track Route Inspection, True Station Stops & Fast Tile Loading',
    highlights_zh: [
      '徹底修正檢視高鐵／台鐵／捷運／輕軌車次及規劃乘換路線時出現直線穿田走位的問題：新增統一實軌擷取引擎，無論高鐵各站/直達車、台鐵 906 班山海成追花東南迴支線、機捷延伸段（A18/A21 正確排序）、北捷新北投／小碧潭支線、淡海藍海線與高雄環狀輕軌，沿途軌跡 100% 貼合真實曲折路網，並區分已行駛段與前方路段。',
      '全面實作「真實進站停車與加減速」：針對高鐵及台鐵時刻表到發同時（0 分停等）的中間站自動建立合理進站停靠窗口（高鐵 ~1.2 分、台鐵 ~0.75 分），並將全臺捷運與輕軌從等速連續滑行改為真實「月台停靠 25–45 秒＋站間平滑加減速」；地圖列車圖標同步顯示綠色「停靠」徽章與發車秒數倒數。',
      '解決地圖放大／平移時部分底圖載入不及顯示灰底的問題：於 NLSC 測繪圖層下方常駐全球 CDN 底圖緩衝層（Voyager / Esri），配合 8 格邊緣預載與單格逾時 6.5 秒自動重試機制，拖曳縮放流暢不留白。',
    ],
    highlights_en: [
      'Fixed straight stop-to-stop chords when inspecting THSR, TRA, MRT, LRT trains or journey plans: unified OSM rail-track geometry slicing now renders every route strictly along curved real tracks across all 906 TRA trips, THSR expresses, Airport MRT A1–A21 ordering, MRT/DLRT branches, and Kaohsiung Circular LRT.',
      'Implemented realistic station stopping and dwelling across all rail systems: official THSR/TRA zero-dwell timestamps receive realistic platform stop windows synced with TrainDetailDrawer, and all MRT/LRT lines run true stop-and-go dwell cycles with trapezoidal acceleration/braking and live green 停靠 badges.',
      'Eliminated blank gray tiles during fast panning/zooming by mounting an instant global CDN underlay beneath NLSC WMTS with keepBuffer=8, stall watchdogs, and per-tile backoff retries.',
    ],
  },
  {
    version: 'v2.9.1',
    date: '2026-12-08',
    title_zh: 'TW InfoMap Pro v2.9.1 — 全路網實時位置精準貼軌修正・進站/上一站/下一站即時追蹤升級',
    title_en: 'TW InfoMap Pro v2.9.1 — Junction-Stitched Track Locking & Live At/Prev/Next Station Tracker',
    highlights_zh: [
      '徹底修正台鐵跨線列車「走位飛出路軌」問題：為台鐵西部山海線（經竹南/彰化跨軌）、北迴東部幹線（經八堵/蘇澳新）、南迴環島、成追線與沙崙／六家／平溪／集集四大支線建立接縫拼接完整軌道路網，消除如 `154 自強(3000)`、`441` 等跨樞紐班次以直線插補漂離軌道的狀況（全數 1,464 條每日區間與各時段列車 100% 貼軌行駛）。',
      '修復點擊地圖即時捷運／輕軌班次後時間線與進度條不對位問題：列車時刻精準對齊當前停靠／下一進站時刻（出發時間依實際已行駛時間推算），不再鎖定首站為未來發車或寫死 50% 進度。',
      '全面升級「進站停靠 / 上一站 / 下一站」即時呈現：列車詳情新增三欄式實時位置看板（上一站｜進站狀態｜下一站）、停靠時間軸明確標示「已過站 / 上一站 / 進站停靠 / 即將進站 / 下一站」與「跳至目前站 ↓」快速定位；車站看板與地圖列車彈窗同步顯示目前進站與前後站別。',
    ],
    highlights_en: [
      'Fixed off-track live TRA trains across junction boundaries (such as train 154 crossing Zhunan between Mountain & Mainline, or Taipei–Yilan–Hualien trains via Badu/Su’aoxin) by stitching continuous multi-junction rail corridors and adding anti-detour path scoring — 100% of daily TRA stop pairs lock cleanly onto OSM rail tracks.',
      'Fixed map-clicked live MRT/LRT train timelines and progress percentages to anchor cleanly to the live train’s real in-progress station and arrival time rather than shifting future origin times or hardcoding 50%.',
      'Added a clear 3-column live position tracker (Prev | At/Status | Next) with "Jump to Active Stop ↓", 5-state stop timeline pills (Passed, Prev Station, Dwelling, Arriving, Next Station), and live Prev/Next indicators across station departure boards and map popups.',
    ],
  },
  {
    version: 'v2.9.0',
    date: '2026-12-08',
    title_zh: 'TW InfoMap Pro v2.9.0 — 觸控熱區大幅放大・防誤觸放細鎖定・全臺鐵道官方數據校正',
    title_en: 'TW InfoMap Pro v2.9.0 — Enlarged Tap Targets, Anti-Zoom-Out Guard & Verified Taiwan Rail Facts',
    highlights_zh: [
      '觸控與點擊熱區全面放大：全臺軌道車站改用 38×38px 透明點擊熱區（手機粗觸控外擴至 46×46px）並放大圓點層級（高鐵 15–22px、轉乘站 13–20px、一般/台鐵站 10–18px）；所有生活圖層 SVG 圖標放大至 28px/36–38px 熱區，YouBike/停車場徽章與公車、列車沿線站點同步加入透明觸控熱區，指尖點擊準確率大幅提升。',
      '徹底解決點擊誤觸放細地圖問題：修正開啟圖層或高倍縮放時點擊圖標旁空白處／關閉彈窗誤觸縣市多邊形而縮回全台或 z10 的問題；聚焦車站／定位列車保留使用者當前高縮放倍率不主動拉遠；點擊快速路線篩選若該線已在視野內亦不強行縮放；手機版列車詳情抽屜標題列改為捲動固定。',
      '全臺軌道官方資料 100% 校準：更新臺鐵 2025/06/23 新制里程遞減票價（取消全面 9 折、50 km 內電子票證按區間計費與常客 10%–20% 回饋）、桃園機場捷運全線 22 站與台北/板橋/桃園/新竹/彰化等高鐵里程月台配置、桃捷普通車（A普-1XX次，A1–A22 全程 82 分、A9–A10 林口山鼻 9 分）與直達車（A直-2XX次，39/64 分）真實站間行車時間與 NT$20–150 票價、北捷 R01 廣慈/奉天宮及轉乘站月台、基北北桃 TPASS 1200 與車站代碼校正。',
    ],
    highlights_en: [
      'Enlarged clickable & touch targets across all map layers: rail stations now render with 38×38px hit areas (46×46px coarse-touch halos on mobile) and larger hierarchical dots (THSR 15–22px, interchange 13–20px, standard/TRA 10–18px); all POI icons enlarged to 28px/36–38px targets plus invisible tap halos for zoomed-out dots, bus stops, and train route stops.',
      'Eliminated accidental map zoom-outs: guarded county polygon clicks behind popup state, 260ms popup-close cooldown, and active-overlay/zoom checks; focusTarget and highlighted rail lines preserve the user’s current high zoom instead of snapping back to z10/13; made TrainDetailDrawer header sticky on mobile scroll.',
      'Verified Taiwan rail facts overhaul: updated TRA 2025/06/23 tapering fare tiers (removing deprecated 10% IC discount in favor of the 50km local-rate IC rule & 10%–20% frequent-rider cashback), official THSR cumulative km and side/stacked platform layouts, exact Taoyuan Metro Commuter (1XX series, 82m end-to-end, A9–A10 9m hop) & Express (2XX series, 39m/64m) timings and NT$20–150 fares, Taipei MRT R01 Guangci/Fengtian Temple extension, station platforms across Taipei MRT hubs & Taoyuan A1–A22, TPASS 1200 wording, and BR08/BR17/Y12/Y20/TXG_112 station codes.',
    ],
  },
  {
    version: 'v2.8.0',
    date: '2026-12-08',
    title_zh: 'TW InfoMap Pro v2.8.0 — 跨裝置全平台自適應・PWA 安裝・一鍵同步分享連結',
    title_en: 'TW InfoMap Pro v2.8.0 — Full Cross-Device Adaptation, Installable PWA & Instant View Sync Links',
    highlights_zh: [
      '五大裝置自適應排版全面升級：支援桌面寬螢幕、平板直／橫向（821–1080px 側欄自動收納＋右側浮動雙欄視圖讓地圖與詳情同步顯示）、手機直向（全系列 12 種抽屜皆備「🗺️ 睇地圖」縮放把手）、手機橫向（自動轉為右側半欄＋精簡頂底導航列，橫屏瀏覽不遮地圖）。',
      '原生態 PWA 跨平台支援：新增 Web App Manifest 與 iOS/Android/桌面高解析圖示（apple-touch-icon & maskable），iPhone／iPad Safari、Android Chrome 與桌機皆可「加入主畫面」全螢幕 App 啟動，並完整適配劉海／動態島 Safe-Area、觸控熱區與防誤觸回彈捲動。',
      '一鍵跨裝置分享同步連結（頂部「跨裝置」按鈕）：自動封裝當前經緯度、縮放、開啟圖層、底圖、語系與車站／轉乘面板狀態至網址（#lat/lng/z/layers），支援手機系統原生分享與桌機剪貼簿複製；語系與底圖偏好亦會記憶於本機瀏覽器。',
      '一併修復手機版區域總覽面板在預設狀態下隱藏內容之顯示問題，以及多裝置彈窗自動避讓距離。',
    ],
    highlights_en: [
      'Full 5-device adaptive layout engine: Desktop widescreen, Tablet Portrait & Landscape (auto-collapsing 821–1080px layer drawer + floating side-by-side detail card), Mobile Portrait (unified swipe/tap peek handle across all 12 drawers), and Mobile Landscape (auto-docks drawers to the right half with compact bars).',
      'Native installable PWA support via Web App Manifest and high-res iOS/Android/Desktop icons with notch/Dynamic Island safe-area insets, coarse-pointer touch targets, and scroll containment.',
      'One-tap Cross-Device Share & Sync ("Share" button in TopBar) encoding viewport, active layers, basemap, language, and station/hub deep-links via Web Share API or clipboard, plus local preference persistence for language & basemap.',
      'Fixed mobile region inspector initial visibility and dynamic popup auto-pan clearance across all screen heights.',
    ],
  },
  {
    version: 'v2.7.0',
    date: '2026-12-08',
    title_zh: 'TW InfoMap Pro v2.7.0 — 全台商場百貨・酒店旅宿・便利店・油站・充電站與餐廳完整資料版',
    title_en: 'TW InfoMap Pro v2.7.0 — Complete All-Taiwan Malls, Hotels, Convenience Stores, Petrol, EV Chargers & Dining Packs',
    highlights_zh: [
      '全面擴充並獨立懶載全台商業與生活 POI 資料庫（合計 83,999 筆圖資・22 縣市全覆蓋）：收錄全台 458 座百貨公司與大型商場、4,362 間飯店／酒店與旅宿、13,588 間 24h 便利超商（7-11／全家／萊爾富／OK）、2,370 座加油站、336 座 EV 充電／Gogoro 換電站、25,000 間餐廳美食與 10,937 間咖啡茶飲烘焙。',
      '全面顯示結構化詳細營業資訊：點擊地圖圖標彈窗與右／底部「PoiDetailDrawer」皆顯示地址、營業時間（如 24 小時／每日時段）、電話（一鍵撥號）、官網、品牌標籤、酒店星級／客房數、加油站油品與即時中油 92/95/98/柴油油價、充電站規格（CCS1/CCS2/Type 2/Tesla/Gogoro/Ionex、最大 kW、車位與收費），以及料理種類／外帶／Wi-Fi／ATM／無障礙等服務標籤。',
      '升級 24×24 空間網格平衡取樣繪圖與潔淨預設（圖層按需載入，最大檔依舊低於 4.5 MB）並於圖層面板新增「🛍️ 商圈旅宿」一鍵情境模式與搜尋支援。',
    ],
    highlights_en: [
      'Expanded and split on-demand all-Taiwan OSM POI packs (83,999 items across all 22 counties): 458 malls/department stores, 4,362 hotels/stays, 13,588 convenience stores, 2,370 petrol stations, 336 EV chargers/battery-swap stations, 25,000 restaurants, and 10,937 cafes/tea/bakeries.',
      'Added rich structured popups and dedicated PoiDetailDrawer cards showing addresses, opening hours, clickable phone links, websites, hotel stars/rooms, petrol grades + live CPC fuel prices, EV socket specs/kW/capacity, cuisines, and amenity tags.',
      'Upgraded viewport renderer with 24x24 grid spatial sampling and added a 1-tap "Shop/Stay" scenario preset plus full POI search support.',
    ],
  },
  {
    version: 'v2.6.0',
    date: '2026-12-08',
    title_zh: 'TW InfoMap Pro v2.6.0 — 桃捷普通/直達分流、共軌平行渲染、按方向篩選與精度校正',
    title_en: 'TW InfoMap Pro v2.6.0 — Taoyuan Express/Commuter Split, Parallel Rail Tracks, Direction Filter & Data Accuracy Fixes',
    highlights_zh: [
      '桃園捷運雙線完整分流：新增藍線「桃捷普通車 (TY_COM)」停靠 A1 台北－A22 老街溪全線 22 站，與紫線「機捷直達車 (TY_AIR)」A1－A3－A8－A12－A13（尖峰延伸 A18/A21 虛線）共軌跳停；普通車站點僅顯示普通車班次並標示直達車過站不停。',
      '全台灣鐵路「重疊路線平行繪製引擎 (Parallel Track Offset Engine)」：共廊鐵道（如高鐵 ↔ 台鐵西部、機捷直達 ↔ 桃捷普通、北捷紅/綠/橘/蘆洲線等）依縮放比例自動計算像素級平行偏移、2 階段道岔平滑過渡並採全線白邊底襯＋路線彩線雙通道繪製。',
      '車站時刻抽屜 (RailLiveDrawer) 與共同轉乘看板 (RailInterchangeDrawer) 全面加入「按方向篩選」膠囊列，支援依路線／時間順或單線實質終點方向（如順行往新北產業園區 vs 逆行往大坪林）一鍵過濾。',
      '修正多項實務資料與行動版細節：校正中正紀念堂 (#R08;G10) 等 9 座北捷及海線車站所屬路線標籤、修正板南線往頂埔／藍線與終點站反向發車方向、錯開多線發車時刻與車次號避免重覆，並優化手機彈窗定位防遮擋與中文不斷字。',
    ],
    highlights_en: [
      'Split Taoyuan Metro into Airport MRT Express (Purple, 7 skip-stop hubs + peak A18/A21 extension) and Taoyuan Commuter (Blue, all 22 stops A1–A22) with commuter-only notices and Express-only dimming.',
      'Introduced Cartographic Parallel Track Offset Engine across all co-running Taiwan rail corridors (THSR/TRA, TY_AIR/TY_COM, Taipei Metro shared tunnels) with leader-aligned normals, turnout smoothing, and 2-pass white casing + colored centerlines.',
      'Added interactive Direction Filter pill bars across RailLiveDrawer (Next departures & Joint Interchange) and RailInterchangeDrawer (By Line & Chronological).',
      'Fixed 9 Taipei Metro station line tags (including Chiang Kai-Shek Memorial Hall #R08;G10), Bannan Line terminus platform mapping, terminus departure pruning, staggered multi-line timetables, and mobile popup wrapping/auto-pan.',
    ],
  },
  {
    version: 'v2.5.0',
    date: '2026-12-08',
    title_zh: 'TW InfoMap Pro v2.5.0 — 台灣乘換案內、全班次列車詳情、向量車體圖示與圖層重組',
    title_en: 'TW InfoMap Pro v2.5.0 — Taiwan Norikae Planner, Train Detail Drawer, SVG Vehicle Pods & 4-Pillar UI',
    highlights_zh: [
      '全新 TrainDetailDrawer「車次完整詳情」：點擊車站時刻表、共同轉乘看板、乘換案內班次，或地圖列車追蹤彈窗「詳情 ›」，即可檢視列車全線停靠站時刻、月台番線、編組規格、自由座／電子票證規定與沿途路線高亮。',
      '升級台灣乘換案內（Norikae Annai）：串連全台 37 座高鐵／台鐵／捷運共同轉乘樞紐，支援出發／經由／抵達搜尋、現在／出發／抵達／首末班時間與「◀ 前1班／後1班 ▶」、官方時刻表與台鐵誤點連動、「早／樂／安」三維排序、IC 卡 vs 現金票價、可展開途經車站及 OSRM+ETC 自駕比較。',
      '全新 6 款客製向量 SVG 移動載具圖示（高鐵子彈頭／對號城際列車／區間電聯車／都會捷運／輕軌電車／離島渡輪），搭配動態方位指向箭頭與霧面膠囊車次標記。',
      '全面重組圖層與行動版排版：左側面板整理為 3 鍵出行快捷列、已開啟圖層膠囊管理與 4 大分類摺疊手風琴；精簡頂部 KPI 指標並優化手機底部抽屜視高與車站編號（如高鐵 06 站）。',
    ],
    highlights_en: [
      'Added TrainDetailDrawer with stop-by-stop calling times, platform tracks, rolling stock specs, IC/reserved-seat policies, fare summary, and live map route highlight from timetables, joint boards, Norikae routes, and live train popups.',
      'Upgraded JourneyPlannerDrawer into full Taiwan Norikae Annai across all 37 multi-rail hubs with Via support, Now/Depart/Arrive/First/Last modes, Earlier/Later +/-15m steps, official THSR/TRA schedule & delay sync, Fast/Easy/Cheap sorting, IC vs Cash fares, and expandable calling stops.',
      'Replaced plain live vehicle boxes with 6 custom SVG vehicle silhouettes (THSR bullet, express rail, local EMU, metro car, LRT tram, ferry) with heading triangles and frosted callsign pills.',
      'Reorganized LeftControlPanel into a 3-button transit dock, active-layer chip tray, and 4 collapsible Layer Pillars; streamlined TopBar KPI chips and fixed mobile bottom-sheet scrolling.',
    ],
  },
  {
    version: 'v2.4.0',
    date: '2026-12-08',
    title_zh: 'TW InfoMap Pro v2.4.0 — 全台鐵路共同轉乘看板、多線一次總覽與番線月台資訊',
    title_en: 'TW InfoMap Pro v2.4.0 — Unified Taiwan Rail Joint Interchange Board, Official Line Colors & Platforms',
    highlights_zh: [
      '全新 RailInterchangeDrawer「全台鐵路共同轉乘總覽」收錄全台 37 座高鐵／台鐵／北捷／機捷／中捷／高捷／輕軌共構與連通轉乘樞紐（如台北車站五鐵共構、板橋四鐵、南港／新左營三鐵、西門／松江南京／美麗島等），支援「依路線一次總覽」與「共同發車時間順」雙視圖。',
      '每條鐵道路線嚴格採用官方標準路線色並搭配 WCAG 高對比前景文字（含環狀線黃底黑字與中和新蘆線橘黃底黑字），同時顯示行駛方向、開往終點、車次編號／車種、表定與倒數時刻，以及台灣實務月台／番線（高鐵 1A–3B、台鐵台北 3A–4B、北捷同月台轉乘 1–4 月台、機捷 A1 直達/普通分流月台）。',
      '點擊地圖任意多鐵車站即可開啟 Station 彈窗預覽路線色標與月台，並在右側 RailLiveDrawer 直接切換「本站時刻」與「共同轉乘一次睇曬」。',
    ],
    highlights_en: [
      'Introduced RailInterchangeDrawer with 37 Taiwan multi-rail hubs (Taipei 5-Rail, Banqiao 4-Rail, Nangang/Zuoying 3-Rail, Taichung, Ximen, Formosa Blvd) supporting both grouped-by-line and unified chronological departure boards.',
      'Color-coded every departure row and header with authentic operator line colors and high-contrast text, including direction, destination, train number/service class, HH:MM + countdown + live punctuality, and station-specific track/platform numbers.',
      'Added platform badges directly inside map station popups and an inline Joint Interchange toggle inside RailLiveDrawer.',
    ],
  },
  {
    version: 'v2.3.0',
    date: '2026-12-08',
    title_zh: 'TW InfoMap Pro v2.3.0 — 全台 22 縣市與國道客運公車路線圖、時刻表與即時動態',
    title_en: 'TW InfoMap Pro v2.3.0 — All-Taiwan Bus Routes, Timetables & Road-Following Route Maps',
    highlights_zh: [
      '收錄全台灣 22 縣市市區公車、幹線公車、台灣好行暨國道／公路客運超過 2,600 條完整公車路線，依 11 個區域包延遲按需載入，維持潔淨模式零負擔啟動。',
      '雙北（台北市／新北市）串接官方公運處開放資料提供官方固定時刻表、分時段班距及即時到站／車輛 GPS 動態；其餘各縣市與客運路線依循真實 OSM 道路曲線繪製去／返程路線圖、有序停靠站點、高鐵／台鐵／捷運轉乘提示與時刻表推估。',
      '全新 BusRoutesDrawer 支援縣市與車種快速篩選、雙向切換、點站定位彈窗與平日／假日時刻表檢視，並整合至 TopBar、左側搜尋及 RouteSearchDrawer。',
    ],
    highlights_en: [
      'Added 2,600+ bus routes across all 22 Taiwan counties/cities, trunk lines, Taiwan Tourist Shuttles, and highway/intercity coaches using 11 lazy-loaded regional packs.',
      'Integrated official Taipei & New Taipei open data for official fixed departures, headway bands, and live GPS/ETA feeds, alongside OSM road-following geometries, ordered stops, rail transfer hints, and weekday/holiday schedules nationwide.',
      'Launched BusRoutesDrawer with directional Go/Return switching, clickable stop map popups, and integration in TopBar, universal sidebar search, and RouteSearchDrawer.',
    ],
  },
  {
    version: 'v2.2.0',
    date: '2026-12-08',
    title_zh: 'TW InfoMap Pro v2.2.0 — 國道 ETC 分類體系與介面圖層全面精簡重整',
    title_en: 'TW InfoMap Pro v2.2.0 — Official Freeway ETC Classification & Streamlined UI',
    highlights_zh: [
      '依據高速公路局官方標準建立完整 ETC 分類：54 條走廊明確區分「ETC 計程收費（國1／國3／國5）」、「橫向國道免收費（國2／4／6／8／10）」與「省道／快道免收費」，並新增全台真實 OSM ETC 感應門架圖層（支援國1平面／國1高架／國3／國5分群與南北向篩選）。',
      '國道看板升級雙分頁「路況走廊」與「ETC 分類與門架」，支援官方三車種（小型車／大型車／聯結車）、三費率方案（平日標準／國3八折／連假單一）與 eTag 9 折即時試算。',
      '全面精簡排版與圖層架構：地圖軌道篩選條改為單列系統頁籤、頂部 KPI 列濃縮為 7 項核心指標並修正重複警示膠囊、左側面板按功能子分組並摺疊地理／底圖區塊、純淨模式下自動隱藏圖例避免遮擋比例尺。',
    ],
    highlights_en: [
      'Added official Freeway Bureau ETC classification: corridors labeled ETC Tolled (N1/N3/N5), Cross-Freeway Toll-Free (N2/4/6/8/10), and Provincial Toll-Free, plus a full OSM ETC Toll Gantry layer grouped by N1 Main, N1 Elevated, N3, and N5.',
      'Upgraded HighwaysDrawer with a dedicated ETC Classification & Gantries tab supporting Small Car / Large Vehicle / Trailer rates, Standard / N3 Discount / Holiday Flat plans, and eTag 10% discount toggles.',
      'Decluttered UI & layers: collapsed multi-row rail pill walls into a clean single-row system bar, trimmed KPI strip to 7 core chips with deduplicated alerts, added sub-grouped layer headers and collapsible accordions, and hid empty map legend over the scale bar.',
    ],
  },
  {
    version: 'v2.1.0',
    date: '2026-12-08',
    title_zh: 'TW InfoMap Pro v2.1.0 — 官方 TDX 實時車次、車種、方向與線上時刻表系統',
    title_en: 'TW InfoMap Pro v2.1.0 — Official TDX Train Numbers, Directions & Live Schedule Tracker',
    highlights_zh: [
      '串接交通部 TDX 官方每日時刻表與台鐵／捷運實時動態，線上運行列車圖示直接顯示車次編號、車種（自強3000／普悠瑪／直達車／區間車）與真實行駛方向（南下／北上／順行／逆行）。',
      '點擊地圖上移動中的列車標記即可開啟追蹤彈窗（支援 2.5 秒自動刷新不關閉），檢視起訖站、目前區間、下一停靠站表定時刻與誤點狀態。',
      '車站點擊彈窗與右側 RailLiveDrawer 時刻面板同步呈現雙向近期車次、車種膠囊、開往終點、表定 HH:MM、即時倒數與準誤點資訊。',
    ],
    highlights_en: [
      'Integrated official MOTC TDX daily THSR/TRA timetables and TRA/Metro live boards: moving map markers now show real train numbers, service classes, and true geographic directions.',
      'Clicking a moving train opens a persistent popup that updates in-place every 2.5s with origin/destination, current section, next stop ETA, and live delay.',
      'Upgraded station popups and RailLiveDrawer with dual-direction schedules, train numbers, service classes, scheduled HH:MM, countdowns, and live delay badges.',
    ],
  },
  {
    version: 'v2.0.1',
    date: '2026-12-08',
    title_zh: 'TW InfoMap Pro v2.0.1 — 高精度零斷點 OSM 鐵路曲線與全圖示點擊修復',
    title_en: 'TW InfoMap Pro v2.0.1 — 2m-Precision Zero-Gap Rail Curves & Full Map Clickability',
    highlights_zh: [
      '升級 23 條鐵路軌道精度至約 2m（0.000018°），消除雙向複線迴圈與高鐵/海線/東部幹/北捷/中捷橋隧斷點，並於大台北共同路廊讓高鐵清楚顯示於台鐵上方。',
      '全面改用 Leaflet 原生 SVG 圖層並解除全螢幕 <canvas> 遮罩問題、穩定地圖選擇回呼參考與點擊事件停止冒泡，所有車站、氣象溫度、AQI、地震與 POI 圖示 100% 可順暢點擊與展開詳情。',
      '修復地圖上方「軌道快選條」單線篩選與自動聚焦視野功能。',
    ],
    highlights_en: [
      'Refined all 23 OSM rail geometries to ~2m precision, eliminated double-track loops and bridge/tunnel gaps, and layered THSR visibly above shared corridors.',
      'Switched vector layers to SVG with stabilized callbacks and stopPropagation so 100% of rail stations, weather/AQI badges, earthquake pins, and POI icons click and open popups cleanly.',
      'Fixed floating quick rail line pill filtering and auto-fit bounds.',
    ],
  },
  {
    version: 'v2.0.0',
    date: '2026-12-08',
    title_zh: 'TW InfoMap Pro v2.0.0 — 全台 OSM 真實軌道路網、512 站雙鐵四捷與 56 圖層大升級',
    title_en: 'TW InfoMap Pro v2.0.0 — Full OSM Geometry Alignment, 512 Rail Stations & 56-Layer Hub',
    highlights_zh: [
      '全島 54 條國道/快道/隧道/橋樑（218 條折線）與 23 條鐵路軌道（高鐵、台鐵環島山海花東暨 4 條支線、北捷/機捷/中捷/高捷/3 輕軌）100% 貼合真實 OSM 幾何。',
      '完整收錄全台 512 座高鐵/台鐵/捷運/輕軌現役車站（包含 243 座台鐵全線與支線車站），並於路線上即時顯示動態列車與渡輪標記。',
      '左側工具列升級 6 大分類與 56 個監察圖層、載入 22 縣市均衡 25,483 筆 OSM 生活圈/學校/醫療/運動 POI 與 60 座路況氣象即時影像，搭配 4 大專題抽屜與持續 GPS 追蹤。',
    ],
    highlights_en: [
      '100% OSM geometry alignment across 54 highways/bridges/tunnels (218 polylines) and 23 rail lines including THSR, TRA ring-island & 4 branches, Metro, and LRT.',
      'Complete 512 active Taiwan rail stations including 243 active TRA stations, plus live path-locked animated trains and ferries.',
      'Upgraded 6-hub 56-layer sidebar, 25,483 county-balanced POIs/webcams/events across all 22 counties, 4 new drawers (Events, Trails, Medical, Ferries), and continuous GPS watch.',
    ],
  },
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
  {
    name_zh: 'Geofabrik OpenStreetMap 台灣全島圖資 (OSM)',
    name_en: 'Geofabrik OpenStreetMap Taiwan Extract',
    desc_zh: '提供 54 條國道/快道/隧道/橋樑真實線形、23 條鐵路軌道暨 512 座高鐵/台鐵/捷運/輕軌站點、177 處保護區、29 條步道、13 條渡輪線及 22 縣市均衡 25,000+ 生活 POI。',
    desc_en: 'Supplies real-world OSM geometries for 54 highway corridors, 23 rail lines & 512 stations, 177 protected areas, 29 trails, 13 ferry routes, and 25,000+ county-balanced POIs.',
  },
];
