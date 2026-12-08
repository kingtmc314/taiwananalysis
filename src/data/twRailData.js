// Comprehensive Taiwan Rail Network: THSR (台灣高鐵), TRA Island-Wide (台鐵),
// Taipei MRT (北捷), Taoyuan Airport MRT (桃捷), Taichung MRT (中捷), Kaohsiung MRT & LRT (高捷/輕軌)

export const RAIL_SYSTEMS = [
  { id: 'thsr', zh: '台灣高鐵 THSR', en: 'Taiwan High Speed Rail', color: '#ea580c' },
  { id: 'tra', zh: '台鐵幹線 TRA', en: 'Taiwan Railways', color: '#1e3a8a' },
  { id: 'tpe_mrt', zh: '台北捷運 MRT', en: 'Taipei Metro', color: '#0284c7' },
  { id: 'ty_mrt', zh: '桃園機捷 Airport', en: 'Taoyuan Metro', color: '#7c3aed' },
  { id: 'txg_mrt', zh: '台中捷運 MRT', en: 'Taichung Metro', color: '#16a34a' },
  { id: 'khh_mrt', zh: '高雄捷運 MRT', en: 'Kaohsiung Metro', color: '#dc2626' },
  { id: 'lrt', zh: '全台輕軌 LRT', en: 'Light Rail (KH/新北)', color: '#65a30d' },
];

// Coordinates & metadata for key Taiwan rail stations across all 7 systems
const STATION_DEFS = {
  // ===== 台灣高鐵 THSR (12 stations) =====
  THSR_NAG: { name_zh: '南港高鐵', name_en: 'THSR Nangang', lat: 25.05252, lng: 121.60303, countyId: 'tpe', thsrIdx: 0 },
  THSR_TPE: { name_zh: '台北高鐵', name_en: 'THSR Taipei', lat: 25.04800, lng: 121.51479, countyId: 'tpe', thsrIdx: 1 },
  THSR_BNQ: { name_zh: '板橋高鐵', name_en: 'THSR Banqiao', lat: 25.01370, lng: 121.46432, countyId: 'ntpc', thsrIdx: 2 },
  THSR_TYN: { name_zh: '桃園高鐵', name_en: 'THSR Taoyuan', lat: 25.01090, lng: 121.21272, countyId: 'tyn', thsrIdx: 3 },
  THSR_HSZ: { name_zh: '新竹高鐵', name_en: 'THSR Hsinchu', lat: 24.81769, lng: 121.04263, countyId: 'hsq', thsrIdx: 4 },
  THSR_MIA: { name_zh: '苗栗高鐵', name_en: 'THSR Miaoli', lat: 24.60816, lng: 120.83168, countyId: 'mia', thsrIdx: 5 },
  THSR_TXG: { name_zh: '台中高鐵', name_en: 'THSR Taichung', lat: 24.11207, lng: 120.61604, countyId: 'txg', thsrIdx: 6 },
  THSR_CHA: { name_zh: '彰化高鐵', name_en: 'THSR Changhua', lat: 23.87178, lng: 120.57135, countyId: 'cha', thsrIdx: 7 },
  THSR_YUN: { name_zh: '雲林高鐵', name_en: 'THSR Yunlin', lat: 23.73250, lng: 120.41466, countyId: 'yun', thsrIdx: 8 },
  THSR_CYI: { name_zh: '嘉義高鐵', name_en: 'THSR Chiayi', lat: 23.45526, lng: 120.32361, countyId: 'cyq', thsrIdx: 9 },
  THSR_TNN: { name_zh: '台南高鐵', name_en: 'THSR Tainan', lat: 22.92149, lng: 120.28806, countyId: 'tnn', thsrIdx: 10 },
  THSR_ZUY: { name_zh: '左營高鐵', name_en: 'THSR Zuoying', lat: 22.6874, lng: 120.3075, countyId: 'khh', thsrIdx: 11 },

  // ===== 台鐵環島幹線 TRA (Major Mainline Stations) =====
  TRA_KEL: { name_zh: '基隆車站', name_en: 'Keelung', lat: 25.1322, lng: 121.7388, countyId: 'kee' },
  TRA_QID: { name_zh: '七堵車站', name_en: 'Qidu', lat: 25.09308, lng: 121.71388, countyId: 'kee' },
  TRA_XIZ: { name_zh: '汐止車站', name_en: 'Xizhi', lat: 25.0681, lng: 121.6612, countyId: 'ntpc' },
  TRA_NAG: { name_zh: '南港台鐵', name_en: 'TRA Nangang', lat: 25.0531, lng: 121.6068, countyId: 'tpe' },
  TRA_SON: { name_zh: '松山車站', name_en: 'Songshan', lat: 25.0493, lng: 121.5782, countyId: 'tpe' },
  TRA_TPE: { name_zh: '台北車站', name_en: 'Taipei Main', lat: 25.0478, lng: 121.517, countyId: 'tpe' },
  TRA_BNQ: { name_zh: '板橋車站', name_en: 'Banqiao', lat: 25.01395, lng: 121.46412, countyId: 'ntpc' },
  TRA_SHL: { name_zh: '樹林車站', name_en: 'Shulin', lat: 24.9912, lng: 121.4246, countyId: 'ntpc' },
  TRA_TYN: { name_zh: '桃園車站', name_en: 'Taoyuan', lat: 24.98869, lng: 121.31368, countyId: 'tyn' },
  TRA_ZHL: { name_zh: '中壢車站', name_en: 'Zhongli', lat: 24.95468, lng: 121.22904, countyId: 'tyn' },
  TRA_YME: { name_zh: '楊梅車站', name_en: 'Yangmei', lat: 24.9144, lng: 121.1462, countyId: 'tyn' },
  TRA_ZHB: { name_zh: '竹北車站', name_en: 'Zhubei', lat: 24.8391, lng: 121.0094, countyId: 'hsq' },
  TRA_HSZ: { name_zh: '新竹車站', name_en: 'Hsinchu', lat: 24.8016, lng: 120.9716, countyId: 'hsz' },
  TRA_ZHN: { name_zh: '竹南車站', name_en: 'Zhunan', lat: 24.6865, lng: 120.8808, countyId: 'mia' },
  TRA_MIA: { name_zh: '苗栗車站', name_en: 'Miaoli', lat: 24.56994, lng: 120.82216, countyId: 'mia' },
  TRA_SANY: { name_zh: '三義車站', name_en: 'Sanyi', lat: 24.42040, lng: 120.77421, countyId: 'mia' },
  TRA_FYU: { name_zh: '豐原車站', name_en: 'Fengyuan', lat: 24.2542, lng: 120.7232, countyId: 'txg' },
  TRA_TXG: { name_zh: '台中車站', name_en: 'Taichung', lat: 24.13633, lng: 120.68510, countyId: 'txg' },
  TRA_XWU: { name_zh: '新烏日台鐵', name_en: 'Xinwuri', lat: 24.10985, lng: 120.61364, countyId: 'txg' },
  TRA_HOL: { name_zh: '後龍車站', name_en: 'Houlong', lat: 24.6164, lng: 120.7874, countyId: 'mia' },
  TRA_DJIA: { name_zh: '大甲車站', name_en: 'Dajia', lat: 24.3444, lng: 120.6272, countyId: 'txg' },
  TRA_SHL_C: { name_zh: '沙鹿車站', name_en: 'Shalu', lat: 24.23720, lng: 120.55741, countyId: 'txg' },
  TRA_CHA: { name_zh: '彰化車站', name_en: 'Changhua', lat: 24.0816, lng: 120.5385, countyId: 'cha' },
  TRA_YLI: { name_zh: '員林車站', name_en: 'Yuanlin', lat: 23.9593, lng: 120.5698, countyId: 'cha' },
  TRA_ERS: { name_zh: '二水車站', name_en: 'Ershui', lat: 23.8132, lng: 120.6181, countyId: 'cha' },
  TRA_DLU: { name_zh: '斗六車站', name_en: 'Douliu', lat: 23.7118, lng: 120.5411, countyId: 'yun' },
  TRA_CYI: { name_zh: '嘉義車站', name_en: 'Chiayi', lat: 23.4791, lng: 120.4411, countyId: 'cyi' },
  TRA_XYI: { name_zh: '新營車站', name_en: 'Xinying', lat: 23.30652, lng: 120.32335, countyId: 'tnn' },
  TRA_SHH: { name_zh: '善化車站', name_en: 'Shanhua', lat: 23.1333, lng: 120.3065, countyId: 'tnn' },
  TRA_YKA: { name_zh: '永康車站', name_en: 'Yongkang', lat: 23.0384, lng: 120.2535, countyId: 'tnn' },
  TRA_TNN: { name_zh: '台南車站', name_en: 'Tainan', lat: 22.99483, lng: 120.21278, countyId: 'tnn' },
  TRA_SHL_T: { name_zh: '沙崙車站', name_en: 'Shalun', lat: 22.92381, lng: 120.28632, countyId: 'tnn' },
  TRA_GSH: { name_zh: '岡山車站', name_en: 'Gangshan', lat: 22.79171, lng: 120.30063, countyId: 'khh' },
  TRA_XZY: { name_zh: '新左營台鐵', name_en: 'Xinzuoying', lat: 22.68731, lng: 120.30709, countyId: 'khh' },
  TRA_KHH: { name_zh: '高雄車站', name_en: 'Kaohsiung', lat: 22.6396, lng: 120.3021, countyId: 'khh' },
  TRA_FSH: { name_zh: '鳳山車站', name_en: 'Fengshan', lat: 22.6314, lng: 120.3578, countyId: 'khh' },
  TRA_PIF: { name_zh: '屏東車站', name_en: 'Pingtung', lat: 22.66891, lng: 120.48616, countyId: 'pif' },
  TRA_CHZ: { name_zh: '潮州車站', name_en: 'Chaozhou', lat: 22.55, lng: 120.5359, countyId: 'pif' },
  TRA_FAL: { name_zh: '枋寮車站', name_en: 'Fangliao', lat: 22.36818, lng: 120.59539, countyId: 'pif' },
  TRA_DAW: { name_zh: '大武車站', name_en: 'Dawu', lat: 22.36546, lng: 120.90063, countyId: 'ttt' },
  TRA_ZHB_E: { name_zh: '知本車站', name_en: 'Zhiben', lat: 22.70960, lng: 121.06083, countyId: 'ttt' },
  TRA_TTT: { name_zh: '台東車站', name_en: 'Taitung', lat: 22.79369, lng: 121.12236, countyId: 'ttt' },
  TRA_GSH_E: { name_zh: '關山車站', name_en: 'Guanshan', lat: 23.0457, lng: 121.1643, countyId: 'ttt' },
  TRA_CHS: { name_zh: '池上車站', name_en: 'Chishang', lat: 23.1261, lng: 121.2194, countyId: 'ttt' },
  TRA_YUL: { name_zh: '玉里車站', name_en: 'Yuli', lat: 23.3315, lng: 121.3117, countyId: 'hua' },
  TRA_RSU: { name_zh: '瑞穗車站', name_en: 'Ruisui', lat: 23.4972, lng: 121.3766, countyId: 'hua' },
  TRA_GFU: { name_zh: '光復車站', name_en: 'Guangfu', lat: 23.66637, lng: 121.42089, countyId: 'hua' },
  TRA_SHF: { name_zh: '壽豐車站', name_en: 'Shoufeng', lat: 23.8691, lng: 121.5108, countyId: 'hua' },
  TRA_HUA: { name_zh: '花蓮車站', name_en: 'Hualien', lat: 23.9929, lng: 121.6012, countyId: 'hua' },
  TRA_XCH: { name_zh: '新城太魯閣', name_en: 'Xincheng (Taroko)', lat: 24.12782, lng: 121.64053, countyId: 'hua' },
  TRA_HEP: { name_zh: '和平車站', name_en: 'Heping', lat: 24.29783, lng: 121.75479, countyId: 'hua' },
  TRA_SUX: { name_zh: '蘇澳新站', name_en: 'Suaoxin', lat: 24.60913, lng: 121.82759, countyId: 'ila' },
  TRA_LUO: { name_zh: '羅東車站', name_en: 'Luodong', lat: 24.6778, lng: 121.7745, countyId: 'ila' },
  TRA_ILA: { name_zh: '宜蘭車站', name_en: 'Yilan', lat: 24.7544, lng: 121.7582, countyId: 'ila' },
  TRA_JXI: { name_zh: '礁溪車站', name_en: 'Jiaoxi', lat: 24.82688, lng: 121.77559, countyId: 'ila' },
  TRA_TCH: { name_zh: '頭城車站', name_en: 'Toucheng', lat: 24.8588, lng: 121.8226, countyId: 'ila' },
  TRA_FUL: { name_zh: '福隆車站', name_en: 'Fulong', lat: 25.01566, lng: 121.94492, countyId: 'ntpc' },
  TRA_RFG: { name_zh: '瑞芳車站', name_en: 'Ruifang', lat: 25.10911, lng: 121.80628, countyId: 'ntpc' },

  // ===== 台北捷運 Taipei MRT =====
  MRT_BL01: { name_zh: '頂埔', name_en: 'Dingpu', lat: 24.9601, lng: 121.4205, countyId: 'ntpc' },
  MRT_BL05: { name_zh: '亞東醫院', name_en: 'Far Eastern Hospital', lat: 24.99766, lng: 121.45240, countyId: 'ntpc' },
  MRT_BL07: { name_zh: '板橋', name_en: 'Banqiao', lat: 25.01469, lng: 121.46320, countyId: 'ntpc' },
  MRT_BL08: { name_zh: '新埔', name_en: 'Xinpu', lat: 25.0238, lng: 121.4683, countyId: 'ntpc' },
  MRT_BL10: { name_zh: '龍山寺', name_en: 'Longshan Temple', lat: 25.0352, lng: 121.4998, countyId: 'tpe' },
  MRT_BL11: { name_zh: '西門', name_en: 'Ximen', lat: 25.0421, lng: 121.5083, countyId: 'tpe' },
  MRT_BL12: { name_zh: '台北車站', name_en: 'Taipei Main Station', lat: 25.04727, lng: 121.51821, countyId: 'tpe' },
  MRT_BL14: { name_zh: '忠孝新生', name_en: 'Zhongxiao Xinsheng', lat: 25.0423, lng: 121.5329, countyId: 'tpe' },
  MRT_BL15: { name_zh: '忠孝復興', name_en: 'Zhongxiao Fuxing', lat: 25.0416, lng: 121.5437, countyId: 'tpe' },
  MRT_BL16: { name_zh: '忠孝敦化', name_en: 'Zhongxiao Dunhua', lat: 25.04143, lng: 121.55070, countyId: 'tpe' },
  MRT_BL18: { name_zh: '市政府', name_en: 'Taipei City Hall', lat: 25.0412, lng: 121.5656, countyId: 'tpe' },
  MRT_BL22: { name_zh: '南港', name_en: 'Nangang', lat: 25.0521, lng: 121.6067, countyId: 'tpe' },
  MRT_BL23: { name_zh: '南港展覽館', name_en: 'Taipei Nangang Exhibition Ctr', lat: 25.0554, lng: 121.6175, countyId: 'tpe' },

  MRT_R02: { name_zh: '象山', name_en: 'Xiangshan', lat: 25.0329, lng: 121.5701, countyId: 'tpe' },
  MRT_R03: { name_zh: '台北101/世貿', name_en: 'Taipei 101/World Trade Ctr', lat: 25.0331, lng: 121.5633, countyId: 'tpe' },
  MRT_R05: { name_zh: '大安', name_en: 'Daan', lat: 25.033, lng: 121.5435, countyId: 'tpe' },
  MRT_R07: { name_zh: '東門', name_en: 'Dongmen', lat: 25.0338, lng: 121.5287, countyId: 'tpe' },
  MRT_R08: { name_zh: '中正紀念堂', name_en: 'Chiang Kai-Shek Memorial Hall', lat: 25.0327, lng: 121.5183, countyId: 'tpe' },
  MRT_R11: { name_zh: '中山', name_en: 'Zhongshan', lat: 25.0527, lng: 121.5204, countyId: 'tpe' },
  MRT_R13: { name_zh: '民權西路', name_en: 'Minquan W. Rd.', lat: 25.0629, lng: 121.5193, countyId: 'tpe' },
  MRT_R14: { name_zh: '圓山', name_en: 'Yuanshan', lat: 25.0714, lng: 121.5201, countyId: 'tpe' },
  MRT_R16: { name_zh: '士林', name_en: 'Shilin', lat: 25.0936, lng: 121.5262, countyId: 'tpe' },
  MRT_R22: { name_zh: '北投', name_en: 'Beitou', lat: 25.1318, lng: 121.4986, countyId: 'tpe' },
  MRT_R25: { name_zh: '關渡', name_en: 'Guandu', lat: 25.1256, lng: 121.4671, countyId: 'tpe' },
  MRT_R28: { name_zh: '淡水', name_en: 'Tamsui', lat: 25.1678, lng: 121.4456, countyId: 'ntpc' },

  MRT_G01: { name_zh: '新店', name_en: 'Xindian', lat: 24.9578, lng: 121.5376, countyId: 'ntpc' },
  MRT_G04: { name_zh: '大坪林', name_en: 'Dapinglin', lat: 24.9829, lng: 121.5414, countyId: 'ntpc' },
  MRT_G07: { name_zh: '公館', name_en: 'Gongguan', lat: 25.0149, lng: 121.5342, countyId: 'tpe' },
  MRT_G09: { name_zh: '古亭', name_en: 'Guting', lat: 25.0263, lng: 121.5229, countyId: 'tpe' },
  MRT_G15: { name_zh: '松江南京', name_en: 'Songjiang Nanjing', lat: 25.052, lng: 121.533, countyId: 'tpe' },
  MRT_G16: { name_zh: '南京復興', name_en: 'Nanjing Fuxing', lat: 25.0523, lng: 121.544, countyId: 'tpe' },
  MRT_G19: { name_zh: '松山', name_en: 'Songshan', lat: 25.0499, lng: 121.5777, countyId: 'tpe' },

  MRT_O01: { name_zh: '南勢角', name_en: 'Nanshijiao', lat: 24.99, lng: 121.5092, countyId: 'ntpc' },
  MRT_O02: { name_zh: '景安', name_en: 'Jingan', lat: 24.9939, lng: 121.505, countyId: 'ntpc' },
  MRT_O12: { name_zh: '大橋頭', name_en: 'Daqiaotou', lat: 25.0631, lng: 121.5128, countyId: 'tpe' },
  MRT_O15: { name_zh: '三重', name_en: 'Sanchong', lat: 25.0558, lng: 121.4839, countyId: 'ntpc' },
  MRT_O18: { name_zh: '新莊', name_en: 'Xinzhuang', lat: 25.0361, lng: 121.4525, countyId: 'ntpc' },
  MRT_O21: { name_zh: '迴龍', name_en: 'Huilong', lat: 25.0218, lng: 121.4117, countyId: 'ntpc' },
  MRT_O54: { name_zh: '蘆洲', name_en: 'Luzhou', lat: 25.0915, lng: 121.4644, countyId: 'ntpc' },

  MRT_BR01: { name_zh: '動物園', name_en: 'Taipei Zoo', lat: 24.9982, lng: 121.5793, countyId: 'tpe' },
  MRT_BR09: { name_zh: '科技大樓', name_en: 'Technology Bldg.', lat: 25.02566, lng: 121.54343, countyId: 'tpe' },
  MRT_BR13: { name_zh: '松山機場', name_en: 'Songshan Airport', lat: 25.063, lng: 121.5519, countyId: 'tpe' },
  MRT_BR15: { name_zh: '劍南路', name_en: 'Jiannan Rd.', lat: 25.0848, lng: 121.5556, countyId: 'tpe' },
  MRT_BR18: { name_zh: '港墘', name_en: 'Gangqian', lat: 25.08, lng: 121.5751, countyId: 'tpe' },

  MRT_Y11: { name_zh: '中和', name_en: 'Zhonghe', lat: 25.0021, lng: 121.4962, countyId: 'ntpc' },
  MRT_Y17: { name_zh: '新北產業園區', name_en: 'New Taipei Industrial Park', lat: 25.0615, lng: 121.4596, countyId: 'ntpc' },

  // ===== 桃園機場捷運 Taoyuan Airport MRT =====
  TY_A1: { name_zh: 'A1 台北車站', name_en: 'A1 Taipei Main', lat: 25.0488, lng: 121.5142, countyId: 'tpe' },
  TY_A3: { name_zh: 'A3 新北產業園區', name_en: 'A3 New Taipei Ind. Park', lat: 25.06178, lng: 121.45956, countyId: 'ntpc' },
  TY_A8: { name_zh: 'A8 長庚醫院', name_en: 'A8 Chang Gung Hospital', lat: 25.0609, lng: 121.3704, countyId: 'tyn' },
  TY_A9: { name_zh: 'A9 林口', name_en: 'A9 Linkou', lat: 25.0659, lng: 121.3612, countyId: 'ntpc' },
  TY_A12: { name_zh: 'A12 機場第一航廈', name_en: 'A12 Airport Terminal 1', lat: 25.08055, lng: 121.23834, countyId: 'tyn' },
  TY_A13: { name_zh: 'A13 機場第二航廈', name_en: 'A13 Airport Terminal 2', lat: 25.07716, lng: 121.23205, countyId: 'tyn' },
  TY_A18: { name_zh: 'A18 高鐵桃園站', name_en: 'A18 Taoyuan HSR', lat: 25.01361, lng: 121.21398, countyId: 'tyn' },
  TY_A22: { name_zh: 'A22 老街溪', name_en: 'A22 Laojie River', lat: 24.96558, lng: 121.22041, countyId: 'tyn' },

  // ===== 台中捷運綠線 Taichung MRT =====
  TXG_103A: { name_zh: '北屯總站', name_en: 'Beitun Main', lat: 24.18916, lng: 120.70872, countyId: 'txg' },
  TXG_104: { name_zh: '松竹', name_en: 'Songzhu', lat: 24.1806, lng: 120.7016, countyId: 'txg' },
  TXG_107: { name_zh: '文心中清', name_en: 'Wenxin Zhongqing', lat: 24.17370, lng: 120.67506, countyId: 'txg' },
  TXG_110: { name_zh: '市政府', name_en: 'Taichung City Hall', lat: 24.1622, lng: 120.6494, countyId: 'txg' },
  TXG_113: { name_zh: '文心森林公園', name_en: 'Wenxin Forest Park', lat: 24.14055, lng: 120.64665, countyId: 'txg' },
  TXG_115: { name_zh: '大慶', name_en: 'Daqing', lat: 24.1194, lng: 120.6478, countyId: 'txg' },
  TXG_119: { name_zh: '高鐵台中站', name_en: 'HSR Taichung Station', lat: 24.10994, lng: 120.61539, countyId: 'txg' },

  // ===== 高雄捷運紅橘線 Kaohsiung MRT =====
  KHH_R3: { name_zh: '小港', name_en: 'Siaogang', lat: 22.56441, lng: 120.35401, countyId: 'khh' },
  KHH_R4: { name_zh: '高雄國際機場', name_en: 'Kaohsiung Int’l Airport', lat: 22.57017, lng: 120.34117, countyId: 'khh' },
  KHH_R6: { name_zh: '凱旋', name_en: 'Kaisyuan', lat: 22.59689, lng: 120.31504, countyId: 'khh' },
  KHH_R8: { name_zh: '三多商圈', name_en: 'Sanduo Shopping Dist.', lat: 22.6139, lng: 120.3046, countyId: 'khh' },
  KHH_R10: { name_zh: '美麗島', name_en: 'Formosa Boulevard', lat: 22.6314, lng: 120.3019, countyId: 'khh' },
  KHH_R11: { name_zh: '高雄車站', name_en: 'Kaohsiung Main', lat: 22.63955, lng: 120.30267, countyId: 'khh' },
  KHH_R14: { name_zh: '巨蛋', name_en: 'Kaohsiung Arena', lat: 22.66586, lng: 120.30341, countyId: 'khh' },
  KHH_R16: { name_zh: '左營', name_en: 'Zuoying', lat: 22.68847, lng: 120.30871, countyId: 'khh' },
  KHH_R22A: { name_zh: '橋頭糖廠', name_en: 'Ciaotou Sugar Refinery', lat: 22.7534, lng: 120.3144, countyId: 'khh' },
  KHH_R24: { name_zh: '岡山高醫', name_en: 'Gangshan Medical', lat: 22.78059, lng: 120.30188, countyId: 'khh' },
  KHH_RK1: { name_zh: '岡山車站', name_en: 'Gangshan Station', lat: 22.79204, lng: 120.29913, countyId: 'khh' },

  KHH_O1: { name_zh: '哈瑪星', name_en: 'Hamasen (Sizihwan)', lat: 22.6215, lng: 120.2747, countyId: 'khh' },
  KHH_O2: { name_zh: '鹽埕埔', name_en: 'Yanchengpu', lat: 22.62424, lng: 120.28418, countyId: 'khh' },
  KHH_O10: { name_zh: '衛武營', name_en: 'Weiwuying', lat: 22.62488, lng: 120.34176, countyId: 'khh' },
  KHH_OT1: { name_zh: '大寮', name_en: 'Daliao', lat: 22.62184, lng: 120.39070, countyId: 'khh' },

  // ===== 輕軌 Light Rail (高雄環狀 + 淡海 + 安坑) =====
  LRT_C1: { name_zh: 'C1 籬仔內', name_en: 'C1 Lizihnei', lat: 22.6048, lng: 120.3245, countyId: 'khh' },
  LRT_C7: { name_zh: 'C7 軟體園區', name_en: 'C7 Software Tech Park', lat: 22.6054, lng: 120.3008, countyId: 'khh' },
  LRT_C11: { name_zh: 'C11 真愛碼頭', name_en: 'C11 Love Pier', lat: 22.6194, lng: 120.2896, countyId: 'khh' },
  LRT_C12: { name_zh: 'C12 駁二大義', name_en: 'C12 Pier-2 Dayi', lat: 22.61871, lng: 120.28379, countyId: 'khh' },
  LRT_C21: { name_zh: 'C21 美術館', name_en: 'C21 Museum of Fine Arts', lat: 22.65496, lng: 120.28641, countyId: 'khh' },
  LRT_C24: { name_zh: 'C24 愛河之心', name_en: 'C24 Heart of Love River', lat: 22.65620, lng: 120.30353, countyId: 'khh' },
  LRT_C32: { name_zh: 'C32 凱旋公園', name_en: 'C32 Kaisyuan Park', lat: 22.62934, lng: 120.32277, countyId: 'khh' },

  LRT_V01: { name_zh: 'V01 紅樹林輕軌', name_en: 'V01 Hongshulin LRT', lat: 25.15500, lng: 121.45899, countyId: 'ntpc' },
  LRT_V09: { name_zh: 'V09 濱海沙崙', name_en: 'V09 Binhai Shalun', lat: 25.19033, lng: 121.43293, countyId: 'ntpc' },
  LRT_V26: { name_zh: 'V26 淡水漁人碼頭', name_en: 'V26 Tamsui Fisherman Wharf', lat: 25.18612, lng: 121.41744, countyId: 'ntpc' },

  LRT_K01: { name_zh: 'K01 雙城', name_en: 'K01 Shuangcheng', lat: 24.94891, lng: 121.49197, countyId: 'ntpc' },
  LRT_K09: { name_zh: 'K09 十四張', name_en: 'K09 Shisizhang', lat: 24.98418, lng: 121.52749, countyId: 'ntpc' },
};

export const ALL_RAIL_LINES = [
  {
    code: 'THSR',
    system: 'thsr',
    name_zh: '台灣高鐵 (南港－左營)',
    name_en: 'Taiwan High Speed Rail',
    color: '#ea580c',
    headwayMin: 12,
    serviceHours: '06:00–24:00',
    stations: ['THSR_NAG', 'THSR_TPE', 'THSR_BNQ', 'THSR_TYN', 'THSR_HSZ', 'THSR_MIA', 'THSR_TXG', 'THSR_CHA', 'THSR_YUN', 'THSR_CYI', 'THSR_TNN', 'THSR_ZUY'],
  },
  {
    code: 'TRA_WEST',
    system: 'tra',
    name_zh: '台鐵西部幹線 (基隆－山線－高雄)',
    name_en: 'TRA Western Trunk (Mountain)',
    color: '#1e3a8a',
    headwayMin: 18,
    serviceHours: '05:10–23:55',
    stations: ['TRA_KEL', 'TRA_QID', 'TRA_XIZ', 'TRA_NAG', 'TRA_SON', 'TRA_TPE', 'TRA_BNQ', 'TRA_SHL', 'TRA_TYN', 'TRA_ZHL', 'TRA_YME', 'TRA_ZHB', 'TRA_HSZ', 'TRA_ZHN', 'TRA_MIA', 'TRA_SANY', 'TRA_FYU', 'TRA_TXG', 'TRA_XWU', 'TRA_CHA', 'TRA_YLI', 'TRA_ERS', 'TRA_DLU', 'TRA_CYI', 'TRA_XYI', 'TRA_SHH', 'TRA_YKA', 'TRA_TNN', 'TRA_GSH', 'TRA_XZY', 'TRA_KHH'],
  },
  {
    code: 'TRA_COAST',
    system: 'tra',
    name_zh: '台鐵西部海線 (竹南－大甲－彰化)',
    name_en: 'TRA Coastal Line',
    color: '#2563eb',
    headwayMin: 40,
    serviceHours: '05:30–22:45',
    stations: ['TRA_ZHN', 'TRA_HOL', 'TRA_DJIA', 'TRA_SHL_C', 'TRA_CHA'],
  },
  {
    code: 'TRA_EAST',
    system: 'tra',
    name_zh: '台鐵東部幹線 (七堵－宜蘭－花蓮－台東)',
    name_en: 'TRA Eastern Trunk',
    color: '#0369a1',
    headwayMin: 25,
    serviceHours: '05:00–23:30',
    stations: ['TRA_QID', 'TRA_RFG', 'TRA_FUL', 'TRA_TCH', 'TRA_JXI', 'TRA_ILA', 'TRA_LUO', 'TRA_SUX', 'TRA_HEP', 'TRA_XCH', 'TRA_HUA', 'TRA_SHF', 'TRA_GFU', 'TRA_RSU', 'TRA_YUL', 'TRA_CHS', 'TRA_GSH_E', 'TRA_TTT'],
  },
  {
    code: 'TRA_SOUTH',
    system: 'tra',
    name_zh: '台鐵南迴 & 屏東線 (高雄－屏東－台東)',
    name_en: 'TRA South-Link Line',
    color: '#0f766e',
    headwayMin: 35,
    serviceHours: '05:40–22:30',
    stations: ['TRA_KHH', 'TRA_FSH', 'TRA_PIF', 'TRA_CHZ', 'TRA_FAL', 'TRA_DAW', 'TRA_ZHB_E', 'TRA_TTT'],
  },
  {
    code: 'TRA_PINGXI',
    system: 'tra',
    name_zh: '台鐵平溪 / 深澳支線 (瑞芳－十分－菁桐)',
    name_en: 'TRA Pingxi / Shenao Branch',
    color: '#0284c7',
    headwayMin: 45,
    serviceHours: '05:30–22:30',
    stations: ['TRA_RFG'],
  },
  {
    code: 'TRA_NEIWAN',
    system: 'tra',
    name_zh: '台鐵內灣 / 六家支線 (新竹－六家/內灣)',
    name_en: 'TRA Neiwan / Liujia Branch',
    color: '#0891b2',
    headwayMin: 30,
    serviceHours: '05:40–23:00',
    stations: ['TRA_HSZ'],
  },
  {
    code: 'TRA_JIJI',
    system: 'tra',
    name_zh: '台鐵集集支線 (二水－集集－車埕)',
    name_en: 'TRA Jiji Branch',
    color: '#15803d',
    headwayMin: 60,
    serviceHours: '06:30–21:30',
    stations: ['TRA_ERS'],
  },
  {
    code: 'TRA_SHALUN',
    system: 'tra',
    name_zh: '台鐵沙崙支線 (台南－中洲－高鐵台南)',
    name_en: 'TRA Shalun Branch',
    color: '#0d9488',
    headwayMin: 30,
    serviceHours: '05:50–23:45',
    stations: ['TRA_TNN', 'TRA_SHL_T'],
  },
  {
    code: 'TPE_BL',
    system: 'tpe_mrt',
    name_zh: '北捷 板南線 (頂埔－南港展覽館)',
    name_en: 'Taipei MRT Bannan (Blue)',
    color: '#0070bd',
    headwayMin: 4,
    serviceHours: '06:00–24:00',
    stations: ['MRT_BL01', 'MRT_BL05', 'MRT_BL07', 'MRT_BL08', 'MRT_BL10', 'MRT_BL11', 'MRT_BL12', 'MRT_BL14', 'MRT_BL15', 'MRT_BL16', 'MRT_BL18', 'MRT_BL22', 'MRT_BL23'],
  },
  {
    code: 'TPE_R',
    system: 'tpe_mrt',
    name_zh: '北捷 淡水信義線 (淡水－象山)',
    name_en: 'Taipei MRT Tamsui-Xinyi (Red)',
    color: '#e3002c',
    headwayMin: 4,
    serviceHours: '06:00–24:00',
    stations: ['MRT_R28', 'MRT_R25', 'MRT_R22', 'MRT_R16', 'MRT_R14', 'MRT_R13', 'MRT_R11', 'MRT_BL12', 'MRT_R08', 'MRT_R07', 'MRT_R05', 'MRT_R03', 'MRT_R02'],
  },
  {
    code: 'TPE_G',
    system: 'tpe_mrt',
    name_zh: '北捷 松山新店線 (新店－松山)',
    name_en: 'Taipei MRT Songshan-Xindian (Green)',
    color: '#008659',
    headwayMin: 5,
    serviceHours: '06:00–24:00',
    stations: ['MRT_G01', 'MRT_G04', 'MRT_G07', 'MRT_G09', 'MRT_R08', 'MRT_BL11', 'MRT_R11', 'MRT_G15', 'MRT_G16', 'MRT_G19'],
  },
  {
    code: 'TPE_O',
    system: 'tpe_mrt',
    name_zh: '北捷 中和新蘆線 (南勢角－迴龍/蘆洲)',
    name_en: 'Taipei MRT Zhonghe-Xinlu (Orange)',
    color: '#f8b61c',
    headwayMin: 5,
    serviceHours: '06:00–24:00',
    stations: ['MRT_O01', 'MRT_O02', 'MRT_G09', 'MRT_R07', 'MRT_BL14', 'MRT_G15', 'MRT_R13', 'MRT_O12', 'MRT_O15', 'MRT_O18', 'MRT_O21'],
  },
  {
    code: 'TPE_O2',
    system: 'tpe_mrt',
    name_zh: '北捷 蘆洲支線 (大橋頭－蘆洲)',
    name_en: 'Taipei MRT Luzhou Branch',
    color: '#f59e0b',
    headwayMin: 6,
    serviceHours: '06:00–24:00',
    stations: ['MRT_O12', 'MRT_O54'],
  },
  {
    code: 'TPE_BR',
    system: 'tpe_mrt',
    name_zh: '北捷 文湖線 (動物園－南港展覽館)',
    name_en: 'Taipei MRT Wenhu (Brown)',
    color: '#c48c31',
    headwayMin: 4,
    serviceHours: '06:00–24:00',
    stations: ['MRT_BR01', 'MRT_BR09', 'MRT_R05', 'MRT_BL15', 'MRT_G16', 'MRT_BR13', 'MRT_BR15', 'MRT_BR18', 'MRT_BL23'],
  },
  {
    code: 'TPE_Y',
    system: 'tpe_mrt',
    name_zh: '新北環狀線 (大坪林－新北產業園區)',
    name_en: 'Circular Line (Yellow)',
    color: '#ffdb00',
    headwayMin: 7,
    serviceHours: '06:00–24:00',
    stations: ['MRT_G04', 'LRT_K09', 'MRT_O02', 'MRT_Y11', 'MRT_BL07', 'MRT_BL08', 'MRT_Y17'],
  },
  {
    code: 'TY_AIR',
    system: 'ty_mrt',
    name_zh: '桃園機場捷運 (A1 台北－桃園機場－中壢)',
    name_en: 'Taoyuan Airport MRT',
    color: '#8246af',
    headwayMin: 15,
    serviceHours: '06:00–23:30',
    stations: ['TY_A1', 'MRT_O15', 'TY_A3', 'TY_A8', 'TY_A9', 'TY_A12', 'TY_A13', 'TY_A18', 'TY_A22'],
  },
  {
    code: 'TXG_G',
    system: 'txg_mrt',
    name_zh: '台中捷運 綠線 (北屯總站－高鐵台中)',
    name_en: 'Taichung MRT Green Line',
    color: '#16a34a',
    headwayMin: 7,
    serviceHours: '06:00–24:00',
    stations: ['TXG_103A', 'TXG_104', 'TXG_107', 'TXG_110', 'TXG_113', 'TXG_115', 'TXG_119'],
  },
  {
    code: 'KHH_R',
    system: 'khh_mrt',
    name_zh: '高雄捷運 紅線 (小港－岡山車站)',
    name_en: 'Kaohsiung MRT Red Line',
    color: '#e11d48',
    headwayMin: 6,
    serviceHours: '05:55–24:00',
    stations: ['KHH_R3', 'KHH_R4', 'KHH_R6', 'KHH_R8', 'KHH_R10', 'KHH_R11', 'KHH_R14', 'KHH_R16', 'KHH_R22A', 'KHH_R24', 'KHH_RK1'],
  },
  {
    code: 'KHH_O',
    system: 'khh_mrt',
    name_zh: '高雄捷運 橘線 (哈瑪星－大寮)',
    name_en: 'Kaohsiung MRT Orange Line',
    color: '#f97316',
    headwayMin: 7,
    serviceHours: '05:55–24:00',
    stations: ['KHH_O1', 'KHH_O2', 'KHH_R10', 'KHH_O10', 'KHH_OT1'],
  },
  {
    code: 'KHH_LRT',
    system: 'lrt',
    name_zh: '高雄環狀輕軌 (成圓全線 C1–C37)',
    name_en: 'Kaohsiung Circular Light Rail',
    color: '#65a30d',
    headwayMin: 10,
    serviceHours: '06:30–22:30',
    stations: ['LRT_C1', 'LRT_C7', 'LRT_C11', 'LRT_C12', 'KHH_O1', 'LRT_C21', 'LRT_C24', 'LRT_C32', 'LRT_C1'],
  },
  {
    code: 'TPE_DLRT',
    system: 'lrt',
    name_zh: '淡海輕軌 (紅樹林－漁人碼頭)',
    name_en: 'Danhai Light Rail',
    color: '#0ea5e9',
    headwayMin: 12,
    serviceHours: '06:00–24:00',
    stations: ['LRT_V01', 'LRT_V09', 'LRT_V26'],
  },
  {
    code: 'TPE_KLRT',
    system: 'lrt',
    name_zh: '安坑輕軌 (雙城－十四張)',
    name_en: 'Ankeng Light Rail',
    color: '#b45309',
    headwayMin: 15,
    serviceHours: '06:00–24:00',
    stations: ['LRT_K01', 'LRT_K09'],
  },
];

export const RAIL_LINE_BY_CODE = Object.fromEntries(ALL_RAIL_LINES.map((l) => [l.code, l]));

// Build RAIL_STATIONS with attached lines[] & system[]
const stnLinesMap = {};
ALL_RAIL_LINES.forEach((ln) => {
  ln.stations.forEach((code) => {
    if (!stnLinesMap[code]) stnLinesMap[code] = [];
    if (!stnLinesMap[code].includes(ln.code)) stnLinesMap[code].push(ln.code);
  });
});

export const RAIL_STATIONS = Object.fromEntries(
  Object.entries(STATION_DEFS).map(([code, def]) => [
    code,
    {
      code,
      ...def,
      lines: stnLinesMap[code] || [],
      systems: Array.from(
        new Set((stnLinesMap[code] || []).map((lc) => RAIL_LINE_BY_CODE[lc]?.system).filter(Boolean))
      ),
    },
  ])
);

export const RAIL_STATION_LIST = Object.values(RAIL_STATIONS);

const SYSTEM_FALLBACK_LINE = {
  thsr: 'THSR',
  tra: 'TRA_WEST',
  tpe_mrt: 'TPE_BL',
  ty_mrt: 'TY_AIR',
  txg_mrt: 'TXG_G',
  khh_mrt: 'KHH_R',
  lrt: 'KHH_LRT',
};

const BRANCH_TERMINI_OVERRIDES = {
  TRA_PINGXI: [{ zh: '瑞芳 / 八斗子', en: 'Ruifang / Badouzi' }, { zh: '菁桐', en: 'Jingtong' }],
  TRA_NEIWAN: [{ zh: '新竹', en: 'Hsinchu' }, { zh: '內灣 / 六家', en: 'Neiwan / Liujia' }],
  TRA_JIJI: [{ zh: '二水 / 彰化', en: 'Ershui' }, { zh: '集集 / 車埕', en: 'Jiji / Checheng' }],
  TRA_SHALUN: [{ zh: '台南', en: 'Tainan' }, { zh: '沙崙 (高鐵台南)', en: 'Shalun (HSR Tainan)' }],
};

export function findStationByCode(codeOrObj, railTracks = null) {
  if (!codeOrObj) return null;
  if (typeof codeOrObj === 'object') {
    const core = RAIL_STATIONS[codeOrObj.code];
    if (core && (!Array.isArray(codeOrObj.lines) || core.lines.length >= codeOrObj.lines.length)) {
      return { ...codeOrObj, ...core };
    }
    const lines = Array.isArray(codeOrObj.lines) && codeOrObj.lines.length
      ? codeOrObj.lines
      : [SYSTEM_FALLBACK_LINE[codeOrObj.system]].filter(Boolean);
    const systems = codeOrObj.systems || Array.from(
      new Set([codeOrObj.system, ...lines.map((lc) => RAIL_LINE_BY_CODE[lc]?.system)].filter(Boolean))
    );
    return {
      code: codeOrObj.code || codeOrObj.ref || codeOrObj.name_zh,
      name_zh: codeOrObj.name_zh || codeOrObj.zh,
      name_en: codeOrObj.name_en || codeOrObj.en || codeOrObj.name_zh || codeOrObj.zh,
      lat: codeOrObj.lat,
      lng: codeOrObj.lng,
      countyId: codeOrObj.countyId,
      ref: codeOrObj.ref,
      system: codeOrObj.system || systems[0],
      lines,
      systems,
    };
  }
  if (RAIL_STATIONS[codeOrObj]) return RAIL_STATIONS[codeOrObj];
  const osmMatch = (railTracks?.stations || []).find(
    (s) => s.code === codeOrObj || s.ref === codeOrObj || s.name_zh === codeOrObj
  );
  return osmMatch ? findStationByCode(osmMatch) : null;
}

// Direct paid-area / underground pedestrian transfer walkways (drawn as white-cased dashed connectors)
export const RAIL_WALK_INTERCHANGES = [
  { from: 'THSR_TPE', to: 'TY_A1', walkMins: 5, zh: '台北車站地下連通道 (高鐵/台鐵/北捷 ↔ 機捷A1)', en: 'Taipei Main Underground Passage ↔ Airport MRT A1' },
  { from: 'THSR_NAG', to: 'MRT_BL22', walkMins: 2, zh: '南港三鐵共構連通道 (高鐵/台鐵 ↔ 北捷南港)', en: 'Nangang Tri-Rail Transfer' },
  { from: 'THSR_BNQ', to: 'MRT_BL07', walkMins: 3, zh: '板橋三鐵共構連通道 (高鐵/台鐵 ↔ 北捷板橋)', en: 'Banqiao Tri-Rail Transfer' },
  { from: 'THSR_TXG', to: 'TXG_119', walkMins: 3, zh: '高鐵台中站 ⇄ 中捷/台鐵新烏日連通道', en: 'HSR Taichung ⇄ Taichung MRT / Xinwuri' },
  { from: 'THSR_ZUY', to: 'KHH_R16', walkMins: 2, zh: '左營三鐵共構 (高鐵 ↔ 台鐵新左營 ↔ 高捷左營)', en: 'Zuoying Tri-Rail Transfer' },
  { from: 'TRA_TNN', to: 'THSR_TNN', walkMins: 2, zh: '台鐵沙崙線 ⇄ 高鐵台南站連通道', en: 'TRA Shalun ⇄ HSR Tainan', virtualTo: 'TRA_SHL_T' },
];

// Official THSR Standard Car Base Fares (NT$) between station indices 0..11
const THSR_STATION_FARES = [
  [0, 40, 70, 200, 330, 480, 750, 870, 970, 1120, 1390, 1530],
  [40, 0, 40, 160, 290, 430, 700, 820, 930, 1080, 1350, 1490],
  [70, 40, 0, 130, 260, 400, 670, 790, 900, 1050, 1320, 1460],
  [200, 160, 130, 0, 130, 280, 540, 670, 780, 920, 1190, 1330],
  [330, 290, 260, 130, 0, 140, 410, 540, 640, 790, 1060, 1200],
  [480, 430, 400, 280, 140, 0, 270, 390, 500, 640, 920, 1060],
  [750, 700, 670, 540, 410, 270, 0, 130, 230, 380, 650, 790],
  [870, 820, 790, 670, 540, 390, 130, 0, 110, 250, 530, 670],
  [970, 930, 900, 780, 640, 500, 230, 110, 0, 150, 420, 560],
  [1120, 1080, 1050, 920, 790, 640, 380, 250, 150, 0, 280, 410],
  [1390, 1350, 1320, 1190, 1060, 920, 650, 530, 420, 280, 0, 140],
  [1530, 1490, 1460, 1330, 1200, 1060, 790, 670, 560, 410, 140, 0],
];

export function getThsrFareNt(codeA, codeB) {
  const a = RAIL_STATIONS[codeA]?.thsrIdx;
  const b = RAIL_STATIONS[codeB]?.thsrIdx;
  if (a === undefined || b === undefined) return null;
  return THSR_STATION_FARES[a]?.[b] ?? null;
}

/**
 * Estimates live upcoming departures for ANY of the 515 Taiwan rail stations
 * (accepts either a station code string OR an OSM station object).
 */
export function estimateLiveRailDepartures(stationOrCode, now = new Date(), railTracks = null) {
  const stn = findStationByCode(stationOrCode, railTracks);
  if (!stn) return [];
  const twHour = (now.getUTCHours() + 8) % 24;
  const twMin = now.getUTCMinutes();
  const isNightClosed = twHour >= 0 && twHour < 5;
  const isPeak = (twHour >= 7 && twHour <= 9) || (twHour >= 17 && twHour <= 19);

  const lineCodes = stn.lines?.length
    ? stn.lines
    : [SYSTEM_FALLBACK_LINE[stn.system]].filter(Boolean);

  const groups = [];
  lineCodes.forEach((lineCode) => {
    const line = RAIL_LINE_BY_CODE[lineCode];
    if (!line) return;
    const idx = line.stations.indexOf(stn.code);

    const hw = isNightClosed
      ? null
      : Math.max(3, Math.round(line.headwayMin * (isPeak ? 0.85 : 1.15)));
    const stnKey = String(stn.code || stn.name_zh || 'X');
    const seed = (stnKey.charCodeAt(stnKey.length - 1) + stnKey.charCodeAt(0) + twMin) % (hw || 10);

    const makeTrains = (destCodeOrLabel, dirTag) => {
      const destObj = typeof destCodeOrLabel === 'object' ? destCodeOrLabel : null;
      const destZh = destObj ? destObj.zh : RAIL_STATIONS[destCodeOrLabel]?.name_zh || destCodeOrLabel;
      const destEn = destObj ? destObj.en : RAIL_STATIONS[destCodeOrLabel]?.name_en || destCodeOrLabel;
      if (isNightClosed) {
        return [{ min: null, labelZh: '收班時段 (首班 06:00)', labelEn: 'Closed (First 06:00)', destZh, destEn, tag: dirTag }];
      }
      const m1 = Math.max(1, (hw - seed) % hw || 1);
      const m2 = m1 + hw;
      const m3 = m2 + hw;
      return [m1, m2, m3].map((m, k) => ({
        min: m,
        labelZh: m <= 1 ? '進站中' : `${m} 分鐘`,
        labelEn: m <= 1 ? 'Arriving' : `${m} min`,
        destZh,
        destEn,
        trainNo:
          line.system === 'thsr'
            ? `${k % 2 === 0 ? '直達' : '各站'} ${100 + ((twHour * 7 + (idx >= 0 ? idx : 3) + k) % 80)}`
            : line.system === 'tra'
              ? `${k === 0 ? '區間車' : k === 1 ? '區間快' : '自強號'}`
              : line.system === 'ty_mrt'
                ? `${k === 0 ? '直達/普通車' : '普通車'}`
                : '一般車',
        tag: dirTag,
      }));
    };

    const branchOverride = BRANCH_TERMINI_OVERRIDES[lineCode];
    const startDest = branchOverride ? branchOverride[0] : line.stations[0];
    const endDest = branchOverride ? branchOverride[1] : line.stations[line.stations.length - 1];
    const dirs = [];
    if (branchOverride) {
      dirs.push({ dest: startDest.zh, trains: makeTrains(startDest, '順行 / 往起點') });
      dirs.push({ dest: endDest.zh, trains: makeTrains(endDest, '逆行 / 往終點') });
    } else if (idx === -1) {
      dirs.push({ dest: startDest, trains: makeTrains(startDest, '北上 / 逆行') });
      dirs.push({ dest: endDest, trains: makeTrains(endDest, '南下 / 順行') });
    } else {
      if (idx > 0) dirs.push({ dest: startDest, trains: makeTrains(startDest, '北上 / 逆行') });
      if (idx < line.stations.length - 1) dirs.push({ dest: endDest, trains: makeTrains(endDest, '南下 / 順行') });
    }

    groups.push({
      lineCode: line.code,
      system: line.system,
      lineZh: line.name_zh,
      lineEn: line.name_en,
      color: line.color,
      directions: dirs,
    });
  });

  return groups;
}
