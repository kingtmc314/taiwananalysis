// 54 Monitored Taiwan Freeway, Expressway, Tunnel & Bridge Corridors (synced 1:1 with public/data/tw-highway-segments.json)

export const ETC_CORRIDOR_CLASSES = {
  etc_tolled: {
    id: 'etc_tolled',
    zh: 'ETC 計程收費',
    shortZh: 'ETC計程',
    en: 'ETC Tolled',
    color: '#0b5cab',
    bg: '#eff6ff',
    border: '#bfdbfe',
  },
  etc_cross_free: {
    id: 'etc_cross_free',
    zh: '橫向國道免收費',
    shortZh: '橫向免收費',
    en: 'Cross-Freeway Free',
    color: '#0f766e',
    bg: '#f0fdfa',
    border: '#99f6e4',
  },
  etc_prov_free: {
    id: 'etc_prov_free',
    zh: '省道／快道免收費',
    shortZh: '省道免收費',
    en: 'Prov./Expwy Free',
    color: '#475569',
    bg: '#f8fafc',
    border: '#cbd5e1',
  },
};

export const ETC_GANTRY_GROUPS = {
  all: { id: 'all', zh: '全部門架', shortZh: '全部', en: 'All Gantries', color: '#0f172a' },
  n1: { id: 'n1', zh: '國道1號 (平面)', shortZh: '國1平面', en: 'Freeway 1 Main', color: '#16a34a' },
  n1_elev: { id: 'n1_elev', zh: '國道1號高架 (汐五/五楊)', shortZh: '國1高架', en: 'Freeway 1 Elev.', color: '#0d9488' },
  n3: { id: 'n3', zh: '國道3號 (含國3甲)', shortZh: '國3/3甲', en: 'Freeway 3', color: '#2563eb' },
  n5: { id: 'n5', zh: '國道5號 (含雪隧)', shortZh: '國5雪隧', en: 'Freeway 5', color: '#7c3aed' },
};

export const ETC_VEHICLE_CLASSES = {
  small: {
    id: 'small',
    zh: '小型車',
    subZh: '自小客 / 小貨車',
    en: 'Small Car',
    stdRate: 1.2,
    longRate: 0.9,
    flatRate: 0.9,
  },
  large: {
    id: 'large',
    zh: '大型車',
    subZh: '大客車 / 大貨車',
    en: 'Large Bus/Truck',
    stdRate: 1.5,
    longRate: 1.12,
    flatRate: 1.12,
  },
  trailer: {
    id: 'trailer',
    zh: '聯結車',
    subZh: '曳引車 / 聯結車',
    en: 'Trailer Truck',
    stdRate: 1.8,
    longRate: 1.35,
    flatRate: 1.35,
  },
};

export const ETC_RATE_PLANS = {
  standard: {
    id: 'standard',
    zh: '平日標準費率',
    subZh: '前20km免費・逾200km 75折',
    en: 'Standard Daily',
  },
  n3_discount: {
    id: 'n3_discount',
    zh: '國3差別8折',
    subZh: '新竹系統－燕巢系統8折',
    en: 'N3 Diff. 20% Off',
  },
  holiday_flat: {
    id: 'holiday_flat',
    zh: '連假單一費率',
    subZh: '無20km免費・全程單一費率',
    en: 'Holiday Flat',
  },
};

export const HIGHWAY_CATS = [
  { id: 'all', zh: '全部走廊', en: 'All' },
  { id: 'etc_tolled', zh: 'ETC 計程收費', en: 'ETC Tolled' },
  { id: 'etc_cross_free', zh: '橫向免收費', en: 'Cross Free' },
  { id: 'etc_prov_free', zh: '省道/快道免收費', en: 'Prov. Free' },
  { id: 'tunnel', zh: '重點隧道', en: 'Tunnels' },
  { id: 'bridge', zh: '重要橋樑', en: 'Bridges' },
  { id: 'scenic', zh: '山海省道', en: 'Scenic Hwy' },
];

export const TW_HIGHWAYS = [
  // 國道1號 (10) - ETC 計程收費
  { id: 'n1-keelung-wudu', routeNum: '國道1號', cat: 'freeway', etcClass: 'etc_tolled', zh: '國道1號 基隆－五堵', en: 'Freeway 1 Keelung–Wudu', connectsZh: '基隆港東岸 ⇄ 五堵交流道', connectsEn: 'Keelung Port ⇄ Wudu', lengthKm: 8.2, speedLimit: 90, lat: 25.1012, lng: 121.7109, etcTollKm: 8.2, peakCongestion: 0.45, keywords: ['國道1號', '國1', '基隆', '八堵', '五堵', '大業隧道'] },
  { id: 'n1-wudu-yuanshan', routeNum: '國道1號', cat: 'freeway', etcClass: 'etc_tolled', zh: '國道1號 汐止－圓山', en: 'Freeway 1 Xizhi–Yuanshan', connectsZh: '汐止系統 ⇄ 內湖 ⇄ 圓山', connectsEn: 'Xizhi ⇄ Neihu ⇄ Yuanshan', lengthKm: 16.4, speedLimit: 100, lat: 25.0664, lng: 121.6210, etcTollKm: 16.4, peakCongestion: 0.78, keywords: ['國道1號', '國1', '汐止', '東湖', '內湖', '堤頂', '圓山'] },
  { id: 'n1-yuanshan-taishan', routeNum: '國道1號', cat: 'freeway', etcClass: 'etc_tolled', zh: '國道1號 圓山－五股泰山', en: 'Freeway 1 Yuanshan–Wugu–Taishan', connectsZh: '圓山 ⇄ 重慶北 ⇄ 三重 ⇄ 五股', connectsEn: 'Yuanshan ⇄ Sanchong ⇄ Wugu', lengthKm: 13.8, speedLimit: 100, lat: 25.0754, lng: 121.4719, etcTollKm: 13.8, peakCongestion: 0.85, keywords: ['國道1號', '國1', '圓山', '重慶北', '三重', '五股', '泰山', '五楊'] },
  { id: 'n1-linkou-jct', routeNum: '國道1號', cat: 'freeway', etcClass: 'etc_tolled', zh: '國道1號 林口－桃園機場系統', en: 'Freeway 1 Linkou–Airport JCT', connectsZh: '林口 ⇄ 龜山 ⇄ 桃園 ⇄ 機場系統', connectsEn: 'Linkou ⇄ Taoyuan ⇄ Airport JCT', lengthKm: 17.5, speedLimit: 100, lat: 25.0632, lng: 121.3373, etcTollKm: 17.5, peakCongestion: 0.72, keywords: ['國道1號', '國1', '林口', '桃園', '南崁', '機場系統'] },
  { id: 'n1-zhongli-yangmei', routeNum: '國道1號', cat: 'freeway', etcClass: 'etc_tolled', zh: '國道1號 中壢－楊梅', en: 'Freeway 1 Zhongli–Yangmei', connectsZh: '內壢 ⇄ 中壢 ⇄ 平鎮 ⇄ 楊梅', connectsEn: 'Neili ⇄ Zhongli ⇄ Yangmei', lengthKm: 18.6, speedLimit: 100, lat: 24.9632, lng: 121.2074, etcTollKm: 18.6, peakCongestion: 0.65, keywords: ['國道1號', '國1', '內壢', '中壢', '平鎮', '幼獅', '楊梅'] },
  { id: 'n1-hukou-hsinchu', routeNum: '國道1號', cat: 'freeway', etcClass: 'etc_tolled', zh: '國道1號 湖口－新竹竹科', en: 'Freeway 1 Hukou–Hsinchu Science Park', connectsZh: '湖口 ⇄ 竹北 ⇄ 新竹公道五 ⇄ 竹科', connectsEn: 'Hukou ⇄ Zhubei ⇄ Hsinchu', lengthKm: 24.5, speedLimit: 100, lat: 24.8759, lng: 121.0300, etcTollKm: 24.5, peakCongestion: 0.82, keywords: ['國道1號', '國1', '湖口', '竹北', '新竹', '竹科', '科學園區'] },
  { id: 'n1-toufen-sanyi', routeNum: '國道1號', cat: 'freeway', etcClass: 'etc_tolled', zh: '國道1號 頭份－苗栗－三義', en: 'Freeway 1 Toufen–Miaoli–Sanyi', connectsZh: '頭份 ⇄ 頭屋 ⇄ 苗栗 ⇄ 銅鑼 ⇄ 三義', connectsEn: 'Toufen ⇄ Miaoli ⇄ Sanyi', lengthKm: 42.0, speedLimit: 110, lat: 24.6229, lng: 120.8668, etcTollKm: 42.0, peakCongestion: 0.35, keywords: ['國道1號', '國1', '頭份', '頭屋', '苗栗', '銅鑼', '三義'] },
  { id: 'n1-fengyuan-changhua', routeNum: '國道1號', cat: 'freeway', etcClass: 'etc_tolled', zh: '國道1號 豐原－台中－彰化', en: 'Freeway 1 Fengyuan–Taichung–Changhua', connectsZh: '后里 ⇄ 豐原 ⇄ 大雅 ⇄ 台灣大道 ⇄ 彰化', connectsEn: 'Fengyuan ⇄ Taichung ⇄ Changhua', lengthKm: 34.5, speedLimit: 100, lat: 24.2061, lng: 120.6573, etcTollKm: 34.5, peakCongestion: 0.74, keywords: ['國道1號', '國1', '后里', '豐原', '大雅', '中港', '南屯', '王田', '彰化'] },
  { id: 'n1-yuanlin-chiayi', routeNum: '國道1號', cat: 'freeway', etcClass: 'etc_tolled', zh: '國道1號 員林－西螺－嘉義', en: 'Freeway 1 Yuanlin–Xiluo–Chiayi', connectsZh: '員林 ⇄ 北斗 ⇄ 西螺 ⇄ 斗南 ⇄ 嘉義', connectsEn: 'Yuanlin ⇄ Xiluo ⇄ Chiayi', lengthKm: 56.0, speedLimit: 110, lat: 23.7665, lng: 120.4694, etcTollKm: 56.0, peakCongestion: 0.32, keywords: ['國道1號', '國1', '員林', '北斗', '西螺', '虎尾', '斗南', '大林', '民雄', '嘉義'] },
  { id: 'n1-tainan-kaohsiung', routeNum: '國道1號', cat: 'freeway', etcClass: 'etc_tolled', zh: '國道1號 台南－高雄小港', en: 'Freeway 1 Tainan–Kaohsiung', connectsZh: '新營 ⇄ 永康 ⇄ 仁德 ⇄ 岡山 ⇄ 鼎金 ⇄ 小港', connectsEn: 'Tainan ⇄ Gangshan ⇄ Kaohsiung', lengthKm: 106.0, speedLimit: 110, lat: 23.0410, lng: 120.2512, etcTollKm: 106.0, peakCongestion: 0.68, keywords: ['國道1號', '國1', '新營', '麻豆', '安定', '永康', '大灣', '仁德', '路竹', '岡山', '楠梓', '鼎金', '九如', '中正', '瑞隆', '五甲'] },

  // 國道2號 (2) - 橫向國道免收費
  { id: 'n2-tpe-airport', routeNum: '國道2號', cat: 'freeway', etcClass: 'etc_cross_free', zh: '國道2號 桃園機場－機場系統', en: 'Freeway 2 Taoyuan Airport–JCT', connectsZh: '桃園機場航廈 ⇄ 大園 ⇄ 機場系統', connectsEn: 'TPE Airport ⇄ Airport JCT', lengthKm: 8.5, speedLimit: 100, lat: 25.0369, lng: 121.2302, etcTollKm: 0, peakCongestion: 0.55, keywords: ['國道2號', '國2', '桃園機場', '大園', '大竹'] },
  { id: 'n2-taoyuan-yingge', routeNum: '國道2號', cat: 'freeway', etcClass: 'etc_cross_free', zh: '國道2號 南桃園－鶯歌系統', en: 'Freeway 2 Taoyuan–Yingge JCT', connectsZh: '南桃園 ⇄ 大湳 ⇄ 鶯歌系統 (接國3)', connectsEn: 'Taoyuan ⇄ Danan ⇄ Yingge JCT', lengthKm: 12.0, speedLimit: 100, lat: 24.9865, lng: 121.2819, etcTollKm: 0, peakCongestion: 0.62, keywords: ['國道2號', '國2', '南桃園', '大湳', '鶯歌系統'] },

  // 國道3號 (9) - ETC 計程收費
  { id: 'n3-jijin-xizhi', routeNum: '國道3號', cat: 'freeway', etcClass: 'etc_tolled', zh: '國道3號 基金－瑪東－汐止', en: 'Freeway 3 Jijin–Madong–Xizhi', connectsZh: '基隆基金 ⇄ 瑪東系統 ⇄ 汐止系統', connectsEn: 'Jijin ⇄ Xizhi JCT', lengthKm: 11.4, speedLimit: 90, lat: 25.1022, lng: 121.6798, etcTollKm: 11.4, peakCongestion: 0.42, keywords: ['國道3號', '國3', '基金', '瑪東', '汐止'] },
  { id: 'n3-nangang-muzha', routeNum: '國道3號', cat: 'freeway', etcClass: 'etc_tolled', zh: '國道3號 南港－木柵', en: 'Freeway 3 Nangang–Muzha', connectsZh: '汐止 ⇄ 南港系統 ⇄ 南港 ⇄ 木柵', connectsEn: 'Xizhi ⇄ Nangang ⇄ Muzha', lengthKm: 11.2, speedLimit: 100, lat: 25.0346, lng: 121.6191, etcTollKm: 11.2, peakCongestion: 0.64, keywords: ['國道3號', '國3', '南港', '福德隧道', '木柵', '深坑'] },
  { id: 'n3-ankeng-tucheng', routeNum: '國道3號', cat: 'freeway', etcClass: 'etc_tolled', zh: '國道3號 安坑－中和－土城', en: 'Freeway 3 Ankeng–Zhonghe–Tucheng', connectsZh: '新店安坑 ⇄ 中和 ⇄ 土城', connectsEn: 'Ankeng ⇄ Zhonghe ⇄ Tucheng', lengthKm: 18.6, speedLimit: 100, lat: 24.9882, lng: 121.4787, etcTollKm: 18.6, peakCongestion: 0.76, keywords: ['國道3號', '國3', '新店', '安坑', '中和', '土城', '中和隧道'] },
  { id: 'n3-sanxia-longtan', routeNum: '國道3號', cat: 'freeway', etcClass: 'etc_tolled', zh: '國道3號 三峽－鶯歌－龍潭', en: 'Freeway 3 Sanxia–Yingge–Longtan', connectsZh: '三峽 ⇄ 鶯歌系統 ⇄ 大溪 ⇄ 龍潭', connectsEn: 'Sanxia ⇄ Daxi ⇄ Longtan', lengthKm: 23.0, speedLimit: 110, lat: 24.9322, lng: 121.3141, etcTollKm: 23.0, peakCongestion: 0.58, keywords: ['國道3號', '國3', '三峽', '樹林', '鶯歌', '大溪', '龍潭'] },
  { id: 'n3-guanxi-xiangshan', routeNum: '國道3號', cat: 'freeway', etcClass: 'etc_tolled', zh: '國道3號 關西－竹林－香山', en: 'Freeway 3 Guanxi–Zhulin–Xiangshan', connectsZh: '關西 ⇄ 竹林 ⇄ 寶山 ⇄ 茄苳 ⇄ 香山', connectsEn: 'Guanxi ⇄ Baoshan ⇄ Xiangshan', lengthKm: 36.2, speedLimit: 110, lat: 24.7719, lng: 121.0863, etcTollKm: 36.2, peakCongestion: 0.48, keywords: ['國道3號', '國3', '關西', '竹林', '寶山', '茄苳', '香山'] },
  { id: 'n3-houlong-dajia', routeNum: '國道3號', cat: 'freeway', etcClass: 'etc_tolled', zh: '國道3號 後龍－通霄－大甲', en: 'Freeway 3 Houlong–Tongxiao–Dajia', connectsZh: '西濱 ⇄ 後龍 ⇄ 通霄 ⇄ 苑裡 ⇄ 大甲', connectsEn: 'Houlong ⇄ Tongxiao ⇄ Dajia', lengthKm: 49.0, speedLimit: 110, lat: 24.5522, lng: 120.7489, etcTollKm: 49.0, peakCongestion: 0.25, keywords: ['國道3號', '國3', '竹南', '後龍', '通霄', '苑裡', '大甲'] },
  { id: 'n3-qingshui-wufeng', routeNum: '國道3號', cat: 'freeway', etcClass: 'etc_tolled', zh: '國道3號 清水－快官－霧峰', en: 'Freeway 3 Qingshui–Kuaiguan–Wufeng', connectsZh: '沙鹿 ⇄ 龍井 ⇄ 彰化系統 ⇄ 快官 ⇄ 霧峰', connectsEn: 'Qingshui ⇄ Kuaiguan ⇄ Wufeng', lengthKm: 46.5, speedLimit: 110, lat: 24.2419, lng: 120.5938, etcTollKm: 46.5, peakCongestion: 0.52, keywords: ['國道3號', '國3', '清水', '沙鹿', '龍井', '和美', '快官', '烏日', '霧峰'] },
  { id: 'n3-caotun-douliu', routeNum: '國道3號', cat: 'freeway', etcClass: 'etc_tolled', zh: '國道3號 草屯－名間－斗六', en: 'Freeway 3 Caotun–Mingjian–Douliu', connectsZh: '草屯 ⇄ 南投 ⇄ 名間 ⇄ 竹山 ⇄ 斗六', connectsEn: 'Caotun ⇄ Nantou ⇄ Douliu', lengthKm: 44.0, speedLimit: 110, lat: 23.8448, lng: 120.7048, etcTollKm: 44.0, peakCongestion: 0.28, keywords: ['國道3號', '國3', '草屯', '中興', '南投', '名間', '竹山', '斗六'] },
  { id: 'n3-gukeng-linbian', routeNum: '國道3號', cat: 'freeway', etcClass: 'etc_tolled', zh: '國道3號 古坑－關廟－林邊', en: 'Freeway 3 Gukeng–Guanmiao–Linbian', connectsZh: '古坑 ⇄ 中埔 ⇄ 官田 ⇄ 關廟 ⇄ 九如 ⇄ 林邊', connectsEn: 'Gukeng ⇄ Guanmiao ⇄ Linbian', lengthKm: 158.0, speedLimit: 110, lat: 23.0622, lng: 120.3231, etcTollKm: 158.0, peakCongestion: 0.34, keywords: ['國道3號', '國3', '古坑', '梅山', '竹崎', '中埔', '白河', '官田', '關廟', '田寮', '燕巢', '九如', '麟洛', '南州', '林邊'] },

  // 國道4/5/6/8/10號 (7) - 國5計程收費，國4/6/8/10橫向免收費
  { id: 'n4-qingshui-tanzi', routeNum: '國道4號', cat: 'freeway', etcClass: 'etc_cross_free', zh: '國道4號 清水－豐原－潭子', en: 'Freeway 4 Qingshui–Fengyuan–Tanzi', connectsZh: '清水 ⇄ 神岡 ⇄ 豐原 ⇄ 潭子系統', connectsEn: 'Qingshui ⇄ Fengyuan ⇄ Tanzi', lengthKm: 28.0, speedLimit: 100, lat: 24.2777, lng: 120.7238, etcTollKm: 0, peakCongestion: 0.45, keywords: ['國道4號', '國4', '清水', '神岡', '豐原', '潭子'] },
  { id: 'n5-nangang-pinglin', routeNum: '國道5號', cat: 'freeway', etcClass: 'etc_tolled', zh: '國道5號 南港－石碇－坪林', en: 'Freeway 5 Nangang–Shiding–Pinglin', connectsZh: '南港系統 ⇄ 石碇 ⇄ 坪林', connectsEn: 'Nangang ⇄ Shiding ⇄ Pinglin', lengthKm: 15.2, speedLimit: 80, lat: 24.9819, lng: 121.6657, etcTollKm: 15.2, peakCongestion: 0.68, keywords: ['國道5號', '國5', '南港系統', '石碇', '彭山隧道', '坪林'] },
  { id: 'n5-xueshan-tunnel', routeNum: '國道5號', cat: 'tunnel', etcClass: 'etc_tolled', zh: '雪山隧道 (國道5號 坪林－頭城 12.9km)', en: 'Xueshan Tunnel (Freeway 5)', connectsZh: '新北坪林 ⇄ 雪山長隧道 ⇄ 宜蘭頭城', connectsEn: 'Pinglin ⇄ Toucheng (12.9km)', lengthKm: 12.9, speedLimit: 90, lat: 24.8986, lng: 121.7574, etcTollKm: 12.9, peakCongestion: 0.84, keywords: ['雪山隧道', '雪隧', '國道5號', '國5', '坪林', '頭城'] },
  { id: 'n5-toucheng-suao', routeNum: '國道5號', cat: 'freeway', etcClass: 'etc_tolled', zh: '國道5號 頭城－宜蘭－羅東－蘇澳', en: 'Freeway 5 Toucheng–Yilan–Suao', connectsZh: '頭城 ⇄ 宜蘭 ⇄ 羅東 ⇄ 蘇澳', connectsEn: 'Toucheng ⇄ Yilan ⇄ Suao', lengthKm: 26.2, speedLimit: 90, lat: 24.7433, lng: 121.7818, etcTollKm: 26.2, peakCongestion: 0.56, keywords: ['國道5號', '國5', '頭城', '宜蘭', '羅東', '冬山', '蘇澳'] },
  { id: 'n6-wufeng-puli', routeNum: '國道6號', cat: 'freeway', etcClass: 'etc_cross_free', zh: '國道6號 霧峰－國姓隧道群－埔里', en: 'Freeway 6 Wufeng–Guoxing–Puli', connectsZh: '霧峰系統 ⇄ 國姓 ⇄ 愛蘭 ⇄ 埔里', connectsEn: 'Wufeng ⇄ Guoxing ⇄ Puli', lengthKm: 37.6, speedLimit: 100, lat: 24.0037, lng: 120.8253, etcTollKm: 0, peakCongestion: 0.36, keywords: ['國道6號', '國6', '霧峰', '國姓', '埔里'] },
  { id: 'n8-tainan-xinhua', routeNum: '國道8號', cat: 'freeway', etcClass: 'etc_cross_free', zh: '國道8號 台南安南－新市－新化', en: 'Freeway 8 Annan–Xinshi–Xinhua', connectsZh: '安南 ⇄ 台南系統 ⇄ 新市南科 ⇄ 新化', connectsEn: 'Annan ⇄ Xinshi ⇄ Xinhua', lengthKm: 15.5, speedLimit: 100, lat: 23.0764, lng: 120.2642, etcTollKm: 0, peakCongestion: 0.54, keywords: ['國道8號', '國8', '安南', '新市', '南科', '新化'] },
  { id: 'n10-zuoying-qishan', routeNum: '國道10號', cat: 'freeway', etcClass: 'etc_cross_free', zh: '國道10號 左營－燕巢－旗山', en: 'Freeway 10 Zuoying–Yanchao–Qishan', connectsZh: '高鐵左營 ⇄ 仁武 ⇄ 燕巢 ⇄ 旗山', connectsEn: 'Zuoying ⇄ Yanchao ⇄ Qishan', lengthKm: 33.8, speedLimit: 100, lat: 22.7725, lng: 120.4114, etcTollKm: 0, peakCongestion: 0.49, keywords: ['國道10號', '國10', '左營', '鼎金', '仁武', '燕巢', '旗山'] },

  // 省道快速公路 (13) - 免收通行費
  { id: 't61-north', routeNum: '台61線', cat: 'expressway', etcClass: 'etc_prov_free', zh: '台61線 西濱快速北段 (八里－香山)', en: 'Prov. 61 West Coast Expwy North', connectsZh: '八里台北港 ⇄ 蘆竹 ⇄ 新豐 ⇄ 香山', connectsEn: 'Bali ⇄ Zhuwei ⇄ Xiangshan', lengthKm: 78.0, speedLimit: 90, lat: 25.0368, lng: 121.0633, etcTollKm: 0, peakCongestion: 0.32, keywords: ['台61', '西濱', '八里', '蘆竹', '觀音', '新豐', '竹北', '香山'] },
  { id: 't61-central', routeNum: '台61線', cat: 'expressway', etcClass: 'etc_prov_free', zh: '台61線 西濱快速中段 (通霄－鹿港－東石)', en: 'Prov. 61 West Coast Expwy Central', connectsZh: '通霄 ⇄ 台中港 ⇄ 鹿港 ⇄ 麥寮 ⇄ 東石', connectsEn: 'Tongxiao ⇄ Taichung Port ⇄ Dongshi', lengthKm: 135.0, speedLimit: 90, lat: 24.0151, lng: 120.3854, etcTollKm: 0, peakCongestion: 0.28, keywords: ['台61', '西濱', '通霄', '梧棲', '伸港', '鹿港', '芳苑', '麥寮', '口湖', '東石'] },
  { id: 't61-south', routeNum: '台61線', cat: 'expressway', etcClass: 'etc_prov_free', zh: '台61線 西濱快速南段 (布袋－七股)', en: 'Prov. 61 West Coast Expwy South', connectsZh: '布袋 ⇄ 北門 ⇄ 將軍 ⇄ 七股十份', connectsEn: 'Budai ⇄ Beimen ⇄ Qigu', lengthKm: 42.0, speedLimit: 90, lat: 23.2726, lng: 120.1188, etcTollKm: 0, peakCongestion: 0.22, keywords: ['台61', '西濱', '布袋', '北門', '將軍', '七股'] },
  { id: 't62-wanrui', routeNum: '台62線', cat: 'expressway', etcClass: 'etc_prov_free', zh: '台62線 萬瑞快速公路 (萬里－瑞芳)', en: 'Prov. 62 Wanli–Ruifang Expwy', connectsZh: '安樂大武崙 ⇄ 七堵 ⇄ 暖暖 ⇄ 瑞芳', connectsEn: 'Wanli ⇄ Qidu ⇄ Ruifang', lengthKm: 19.0, speedLimit: 80, lat: 25.1046, lng: 121.7291, etcTollKm: 0, peakCongestion: 0.44, keywords: ['台62', '萬瑞', '萬里', '七堵', '暖暖', '瑞芳'] },
  { id: 't64-bali-xindian', routeNum: '台64線', cat: 'expressway', etcClass: 'etc_prov_free', zh: '台64線 八里－三重－中和－新店', en: 'Prov. 64 Bali–Zhonghe–Xindian Expwy', connectsZh: '八里 ⇄ 五股 ⇄ 三重 ⇄ 板橋 ⇄ 新店', connectsEn: 'Bali ⇄ Banqiao ⇄ Xindian', lengthKm: 28.4, speedLimit: 80, lat: 25.0625, lng: 121.4714, etcTollKm: 0, peakCongestion: 0.72, keywords: ['台64', '八里', '觀音山隧道', '五股', '三重', '江子翠', '中和', '新店'] },
  { id: 't65-wugu-tucheng', routeNum: '台65線', cat: 'expressway', etcClass: 'etc_prov_free', zh: '台65線 五股－新莊－板橋－土城', en: 'Prov. 65 Wugu–Banqiao–Tucheng Expwy', connectsZh: '五股 ⇄ 泰山 ⇄ 新莊 ⇄ 板橋 ⇄ 土城', connectsEn: 'Wugu ⇄ Xinzhuang ⇄ Tucheng', lengthKm: 12.8, speedLimit: 80, lat: 25.0083, lng: 121.4516, etcTollKm: 0, peakCongestion: 0.76, keywords: ['台65', '五股', '新莊', '浮洲', '板橋', '土城'] },
  { id: 't66-guanyin-daxi', routeNum: '台66線', cat: 'expressway', etcClass: 'etc_prov_free', zh: '台66線 觀音－平鎮－大溪', en: 'Prov. 66 Guanyin–Pingzhen–Daxi Expwy', connectsZh: '觀音 ⇄ 新屋 ⇄ 中壢平鎮 ⇄ 大溪', connectsEn: 'Guanyin ⇄ Pingzhen ⇄ Daxi', lengthKm: 27.2, speedLimit: 90, lat: 24.9387, lng: 121.1836, etcTollKm: 0, peakCongestion: 0.58, keywords: ['台66', '觀音', '新屋', '平鎮', '中壢', '大溪'] },
  { id: 't68-nanliao-zhudong', routeNum: '台68線', cat: 'expressway', etcClass: 'etc_prov_free', zh: '台68線 南寮－竹北－竹東', en: 'Prov. 68 Nanliao–Zhudong Expwy', connectsZh: '南寮漁港 ⇄ 經國橋 ⇄ 竹科 ⇄ 竹東', connectsEn: 'Nanliao ⇄ Hsinchu ⇄ Zhudong', lengthKm: 23.0, speedLimit: 90, lat: 24.8449, lng: 120.9340, etcTollKm: 0, peakCongestion: 0.65, keywords: ['台68', '南寮', '竹北', '經國橋', '竹東'] },
  { id: 't74-taichung-north', routeNum: '台74線', cat: 'expressway', etcClass: 'etc_prov_free', zh: '台74線 台中快官－潭子－太原', en: 'Prov. 74 Taichung Ring North', connectsZh: '快官 ⇄ 高鐵烏日 ⇄ 西屯 ⇄ 潭子 ⇄ 太原', connectsEn: 'Kuaiguan ⇄ Xitun ⇄ Taiyuan', lengthKm: 23.5, speedLimit: 80, lat: 24.1948, lng: 120.6447, etcTollKm: 0, peakCongestion: 0.74, keywords: ['台74', '快官', '市政', '西屯', '崇德', '潭子', '松竹', '太原'] },
  { id: 't74-taichung-south', routeNum: '台74線', cat: 'expressway', etcClass: 'etc_prov_free', zh: '台74線 台中太原－大里－霧峰', en: 'Prov. 74 Taichung Ring South', connectsZh: '太原 ⇄ 太平 ⇄ 大里 ⇄ 霧峰系統', connectsEn: 'Taiyuan ⇄ Dali ⇄ Wufeng', lengthKm: 15.8, speedLimit: 80, lat: 24.1010, lng: 120.6922, etcTollKm: 0, peakCongestion: 0.62, keywords: ['台74', '太原', '太平', '大里', '霧峰'] },
  { id: 't76-baguashan-tunnel', routeNum: '台76線', cat: 'tunnel', etcClass: 'etc_prov_free', zh: '台76線 八卦山隧道 & 員林東西向', en: 'Baguashan Tunnel (Prov. 76)', connectsZh: '埔鹽 ⇄ 員林 ⇄ 八卦山隧道 (4.9km) ⇄ 草屯', connectsEn: 'Yuanlin ⇄ Baguashan Tunnel ⇄ Caotun', lengthKm: 32.6, speedLimit: 80, lat: 23.9798, lng: 120.5105, etcTollKm: 0, peakCongestion: 0.38, keywords: ['台76', '八卦山隧道', '員林', '埔鹽', '草屯'] },
  { id: 't86-tainan-guanmiao', routeNum: '台86線', cat: 'expressway', etcClass: 'etc_prov_free', zh: '台86線 台南黃金海岸－歸仁－關廟', en: 'Prov. 86 Tainan–Guanmiao Expwy', connectsZh: '灣裡 ⇄ 仁德系統 ⇄ 高鐵台南 ⇄ 關廟', connectsEn: 'Tainan Coast ⇄ HSR Tainan ⇄ Guanmiao', lengthKm: 20.0, speedLimit: 90, lat: 22.9398, lng: 120.2557, etcTollKm: 0, peakCongestion: 0.44, keywords: ['台86', '歸仁', '高鐵台南', '沙崙', '關廟'] },
  { id: 't88-kaohsiung-chaozhou', routeNum: '台88線', cat: 'expressway', etcClass: 'etc_prov_free', zh: '台88線 高雄五甲－大寮－潮州', en: 'Prov. 88 Kaohsiung–Chaozhou Expwy', connectsZh: '五甲系統 ⇄ 鳳山 ⇄ 大寮 ⇄ 萬丹 ⇄ 潮州', connectsEn: 'Wujia ⇄ Daliao ⇄ Chaozhou', lengthKm: 22.4, speedLimit: 90, lat: 22.5918, lng: 120.4478, etcTollKm: 0, peakCongestion: 0.56, keywords: ['台88', '五甲', '鳳山', '大寮', '大發', '萬丹', '潮州'] },

  // 山海重大走廊、隧道與跨海大橋 (13) - 除高屏溪斜張橋屬國3外均免收通行費
  { id: 't9-suhua-gai', routeNum: '台9線 蘇花改', cat: 'tunnel', etcClass: 'etc_prov_free', zh: '台9線 蘇花改 (東澳/觀音/谷風/中仁隧道)', en: 'Suhua Highway Improvement (Prov. 9)', connectsZh: '蘇澳 ⇄ 東澳隧道 ⇄ 南澳 ⇄ 和平 ⇄ 大清水', connectsEn: 'Suao ⇄ Nanao ⇄ Heping ⇄ Chongde', lengthKm: 64.0, speedLimit: 70, lat: 24.2080, lng: 121.6715, etcTollKm: 0, peakCongestion: 0.46, keywords: ['蘇花改', '蘇花公路', '台9線', '東澳隧道', '觀音隧道', '谷風隧道', '中仁隧道', '和平', '崇德'] },
  { id: 't9-huadong-valley', routeNum: '台9線 縱谷', cat: 'scenic', etcClass: 'etc_prov_free', zh: '台9線 花東縱谷幹線 (花蓮－玉里－台東)', en: 'Huadong Valley Corridor (Prov. 9)', connectsZh: '花蓮吉安 ⇄ 鳳林 ⇄ 光復 ⇄ 玉里 ⇄ 池上 ⇄ 台東', connectsEn: 'Hualien ⇄ Yuli ⇄ Chishang ⇄ Taitung', lengthKm: 162.0, speedLimit: 70, lat: 22.9585, lng: 121.1298, etcTollKm: 0, peakCongestion: 0.25, keywords: ['花東縱谷', '台9線', '壽豐', '鳳林', '光復', '瑞穗', '玉里', '池上', '關山', '鹿野'] },
  { id: 't9-nanhui-caopu', routeNum: '台9線 南迴改', cat: 'tunnel', etcClass: 'etc_prov_free', zh: '台9線 南迴改 & 草埔森永隧道 (太麻里－楓港)', en: 'South-Link Tunnel & Hwy (Prov. 9)', connectsZh: '太麻里 ⇄ 大武 ⇄ 草埔森永隧道 ⇄ 楓港', connectsEn: 'Taimali ⇄ Caopu Tunnel ⇄ Fenggang', lengthKm: 68.0, speedLimit: 70, lat: 22.2453, lng: 120.8142, etcTollKm: 0, peakCongestion: 0.30, keywords: ['南迴改', '南迴公路', '草埔森永隧道', '草埔隧道', '台9線', '太麻里', '金崙', '大武', '楓港'] },
  { id: 't11-east-coast', routeNum: '台11線', cat: 'scenic', etcClass: 'etc_prov_free', zh: '台11線 花東海岸公路 (花蓮－成功－台東)', en: 'East Coast Highway (Prov. 11)', connectsZh: '花蓮鹽寮 ⇄ 豐濱 ⇄ 長濱 ⇄ 成功 ⇄ 台東', connectsEn: 'Hualien Coast ⇄ Chenggong ⇄ Taitung', lengthKm: 168.0, speedLimit: 70, lat: 23.4943, lng: 121.5043, etcTollKm: 0, peakCongestion: 0.22, keywords: ['台11線', '花東海岸', '豐濱', '長濱', '成功', '三仙台', '東河'] },
  { id: 't8-taroko-gorge', routeNum: '台8線 中橫', cat: 'scenic', etcClass: 'etc_prov_free', zh: '台8線 中橫公路太魯閣段 (太魯閣－天祥－大禹嶺)', en: 'Central Cross-Island Hwy (Taroko)', connectsZh: '太魯閣牌樓 ⇄ 燕子口 ⇄ 天祥 ⇄ 大禹嶺', connectsEn: 'Taroko ⇄ Tianxiang ⇄ Dayuling', lengthKm: 75.0, speedLimit: 40, lat: 24.1883, lng: 121.4127, etcTollKm: 0, peakCongestion: 0.35, keywords: ['台8線', '中橫', '太魯閣', '燕子口', '天祥', '大禹嶺'] },
  { id: 't14a-hehuanshan', routeNum: '台14甲線', cat: 'scenic', etcClass: 'etc_prov_free', zh: '台14甲線 合歡山武嶺景觀公路 (清境－武嶺－大禹嶺)', en: 'Hehuanshan Wuling Alpine Hwy (Prov. 14A)', connectsZh: '清境農場 ⇄ 昆陽 ⇄ 武嶺 (3,275m) ⇄ 合歡山', connectsEn: 'Cingjing ⇄ Wuling ⇄ Hehuanshan', lengthKm: 41.5, speedLimit: 40, lat: 24.1130, lng: 121.2248, etcTollKm: 0, peakCongestion: 0.42, keywords: ['台14甲', '合歡山', '武嶺', '清境', '昆陽'] },
  { id: 't2-north-coast', routeNum: '台2線', cat: 'scenic', etcClass: 'etc_prov_free', zh: '台2線 北海岸暨東北角 (淡水－金山－基隆－福隆)', en: 'North & NE Coast Hwy (Prov. 2)', connectsZh: '淡水 ⇄ 三芝 ⇄ 金山 ⇄ 基隆 ⇄ 瑞芳 ⇄ 福隆', connectsEn: 'Tamsui ⇄ Jinshan ⇄ Keelung ⇄ Fulong', lengthKm: 98.0, speedLimit: 60, lat: 25.1384, lng: 121.7187, etcTollKm: 0, peakCongestion: 0.40, keywords: ['台2線', '北海岸', '東北角', '淡水', '金山', '萬里', '野柳', '瑞濱', '福隆'] },
  { id: 't26-kenting', routeNum: '台26線', cat: 'scenic', etcClass: 'etc_prov_free', zh: '台26線 屏東楓港－恆春－墾丁南灣', en: 'Kenting Peninsula Hwy (Prov. 26)', connectsZh: '楓港 ⇄ 車城 ⇄ 恆春 ⇄ 南灣 ⇄ 墾丁大街', connectsEn: 'Fenggang ⇄ Hengchun ⇄ Kenting', lengthKm: 36.0, speedLimit: 60, lat: 21.9051, lng: 120.8518, etcTollKm: 0, peakCongestion: 0.44, keywords: ['台26線', '屏鵝公路', '楓港', '車城', '恆春', '墾丁', '南灣'] },
  { id: 'bridge-guandu', routeNum: '台15線 關渡橋', cat: 'bridge', etcClass: 'etc_prov_free', zh: '關渡大橋 (淡水河口八里－關渡)', en: 'Guandu Bridge', connectsZh: '新北八里 ⇄ 淡水河跨河 ⇄ 台北關渡', connectsEn: 'Bali ⇄ Tamsui River ⇄ Guandu', lengthKm: 0.81, speedLimit: 60, lat: 25.1258, lng: 121.4584, etcTollKm: 0, peakCongestion: 0.65, keywords: ['關渡大橋', '關渡橋', '台15線', '八里', '關渡'] },
  { id: 'bridge-kaoping', routeNum: '國3 斜張橋', cat: 'bridge', etcClass: 'etc_tolled', zh: '高屏溪斜張橋 (國道3號 嶺口－九如)', en: 'Kaoping Cable-Stayed Bridge', connectsZh: '高雄大樹 ⇄ 高屏溪跨河 ⇄ 屏東九如', connectsEn: 'Kaohsiung Dashu ⇄ Pingtung Jiuru', lengthKm: 2.62, speedLimit: 110, lat: 22.7603, lng: 120.4627, etcTollKm: 2.6, peakCongestion: 0.25, keywords: ['斜張橋', '高屏溪斜張橋', '國道3號', '嶺口', '九如'] },
  { id: 'bridge-xiluo', routeNum: '台1線 西螺橋', cat: 'bridge', etcClass: 'etc_prov_free', zh: '西螺大橋 & 濁水溪走廊 (彰化溪州－雲林西螺)', en: 'Xiluo Bridge Corridor', connectsZh: '彰化溪州 ⇄ 濁水溪 ⇄ 雲林西螺', connectsEn: 'Xizhou ⇄ Zhuoshui River ⇄ Xiluo', lengthKm: 1.94, speedLimit: 50, lat: 23.8129, lng: 120.4609, etcTollKm: 0, peakCongestion: 0.22, keywords: ['西螺大橋', '濁水溪', '溪州', '西螺'] },
  { id: 'bridge-penghu', routeNum: '縣203 跨海大橋', cat: 'bridge', etcClass: 'etc_prov_free', zh: '澎湖跨海大橋 (白沙－西嶼 2.49km)', en: 'Penghu Cross-Sea Bridge', connectsZh: '澎湖白沙鄉通梁 ⇄ 吼門水道 ⇄ 西嶼鄉橫礁', connectsEn: 'Baisha ⇄ Xiyu (2.49km)', lengthKm: 2.49, speedLimit: 60, lat: 23.6477, lng: 119.5459, etcTollKm: 0, peakCongestion: 0.18, keywords: ['澎湖跨海大橋', '跨海大橋', '澎湖', '白沙', '西嶼'] },
  { id: 'bridge-kinmen', routeNum: '金門大橋', cat: 'bridge', etcClass: 'etc_prov_free', zh: '金門大橋 (金寧湖下－烈嶼后頭 5.4km)', en: 'Kinmen Bridge', connectsZh: '大金門金寧湖下 ⇄ 金烈水道 ⇄ 小金門烈嶼', connectsEn: 'Jinning ⇄ Lieyu (5.4km)', lengthKm: 5.41, speedLimit: 60, lat: 24.4492, lng: 118.2786, etcTollKm: 0, peakCongestion: 0.15, keywords: ['金門大橋', '金門', '烈嶼', '小金門'] },
];

export const HIGHWAY_BY_ID = Object.fromEntries(TW_HIGHWAYS.map((h) => [h.id, h]));

// Official Taiwan Freeway Bureau ETC eTag toll calculator (vehicle classes + 3 rate plans + optional eTag 90%)
export function computeEtcToll(km = 0, vehicleType = 'small', ratePlan = 'standard', etag90 = true) {
  const dist = Math.max(0, Number(km) || 0);
  const veh = ETC_VEHICLE_CLASSES[vehicleType] || ETC_VEHICLE_CLASSES.small;
  if (dist <= 0) {
    return {
      rawNt: 0,
      afterFree20Nt: 0,
      etag90Nt: 0,
      finalNt: 0,
      stdRate: veh.stdRate,
      longRate: veh.longRate,
      flatRate: veh.flatRate,
      vehicleType: veh.id,
      ratePlan,
    };
  }
  const stdCalc = (d) =>
    d <= 200 ? d * veh.stdRate : 200 * veh.stdRate + (d - 200) * veh.longRate;

  let raw = 0;
  let afterFree = 0;
  if (ratePlan === 'holiday_flat') {
    raw = dist * veh.flatRate;
    afterFree = raw;
  } else {
    raw = stdCalc(dist);
    const freeCredit = Math.min(dist, 20) * veh.stdRate;
    afterFree = Math.max(0, raw - freeCredit);
    if (ratePlan === 'n3_discount') {
      afterFree *= 0.8;
    }
  }
  const rawNt = Math.round(raw);
  const afterFree20Nt = Math.round(afterFree);
  const etag90Nt = Math.round(afterFree * 0.9);
  const finalNt = etag90 ? etag90Nt : afterFree20Nt;
  return {
    rawNt,
    afterFree20Nt,
    etag90Nt,
    finalNt,
    stdRate: veh.stdRate,
    longRate: veh.longRate,
    flatRate: veh.flatRate,
    vehicleType: veh.id,
    ratePlan,
  };
}

// 4-state live traffic evaluator matching HK InfoMap Pro's incident/congested/moderate/smooth palette
export function evaluateHighwayLive(item, cityLive) {
  const incidents = cityLive?.trafficIncidents || [];
  const roadworks = cityLive?.roadworks || [];
  const liveNews = cityLive?.liveNews || [];
  const kws = item.keywords || [];

  const matchesText = (txt) => {
    if (!txt) return false;
    // Require routeNum or strong landmark match
    const rMatch = item.routeNum && txt.includes(item.routeNum.replace('線', ''));
    const kwHits = kws.filter((k) => txt.includes(k)).length;
    return (rMatch && kwHits >= 1) || kwHits >= 2;
  };

  const matchedAlerts = [];
  incidents.forEach((inc) => {
    const txt = `${inc.zh || ''} ${inc.desc || ''}`;
    if (matchesText(txt)) matchedAlerts.push({ ...inc, alertKind: inc.kind || 'accident' });
  });
  roadworks.forEach((rw) => {
    const txt = `${rw.zh || ''} ${rw.desc || ''}`;
    if (matchesText(txt)) matchedAlerts.push({ ...rw, alertKind: 'roadwork' });
  });
  liveNews.forEach((n) => {
    if (n.cat === 'traffic') {
      const txt = `${n.title || ''} ${n.desc || ''}`;
      if (matchesText(txt) && !matchedAlerts.some((m) => m.zh === n.title)) {
        matchedAlerts.push({ id: n.id, zh: n.title, desc: n.desc, alertKind: 'news', link: n.link });
      }
    }
  });

  if (matchedAlerts.some((a) => a.alertKind === 'accident' || a.alertKind === 'closure')) {
    return {
      flowKey: 'incident',
      color: '#dc2626',
      labelZh: '事故 / 管制',
      labelEn: 'Incident',
      estSpeedKmh: Math.max(20, Math.round((item.speedLimit || 90) * 0.35)),
      matchedAlerts,
    };
  }
  if (matchedAlerts.length > 0) {
    return {
      flowKey: 'congested',
      color: '#ea580c',
      labelZh: '車多 / 施工',
      labelEn: 'Congested',
      estSpeedKmh: Math.max(35, Math.round((item.speedLimit || 90) * 0.52)),
      matchedAlerts,
    };
  }

  // Time-of-day Taiwan commute curve (Taipei time UTC+8)
  const now = new Date();
  const twHour = (now.getUTCHours() + 8) % 24;
  const isRush = (twHour >= 7 && twHour <= 9) || (twHour >= 17 && twHour <= 19);
  const peak = item.peakCongestion ?? 0.35;

  if (isRush && peak >= 0.72) {
    return {
      flowKey: 'congested',
      color: '#ea580c',
      labelZh: '尖峰壅塞',
      labelEn: 'Peak Congested',
      estSpeedKmh: Math.max(38, Math.round((item.speedLimit || 90) * 0.5)),
      matchedAlerts,
    };
  }
  if ((isRush && peak >= 0.48) || peak >= 0.78) {
    return {
      flowKey: 'moderate',
      color: '#f59e0b',
      labelZh: '車流稍多',
      labelEn: 'Moderate',
      estSpeedKmh: Math.max(52, Math.round((item.speedLimit || 90) * 0.72)),
      matchedAlerts,
    };
  }
  return {
    flowKey: 'smooth',
    color: '#16a34a',
    labelZh: '行車順暢',
    labelEn: 'Smooth',
    estSpeedKmh: Math.round((item.speedLimit || 90) * 0.94),
    matchedAlerts,
  };
}
