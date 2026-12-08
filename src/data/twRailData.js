// Comprehensive Taiwan Rail Network: THSR (台灣高鐵), TRA Island-Wide (台鐵),
// Taipei MRT (北捷), Taoyuan Airport MRT (桃捷), Taichung MRT (中捷), Kaohsiung MRT & LRT (高捷/輕軌)
import { getRailTextColor, resolveRailPlatform } from '../utils/railPlatform';

export const RAIL_SYSTEMS = [
  { id: 'thsr', zh: '台灣高鐵 THSR', en: 'Taiwan High Speed Rail', color: '#ea580c' },
  { id: 'tra', zh: '台鐵幹線 TRA', en: 'Taiwan Railways', color: '#1e3a8a' },
  { id: 'tpe_mrt', zh: '台北捷運 MRT', en: 'Taipei Metro', color: '#0284c7' },
  { id: 'ty_mrt', zh: '桃園機捷 Airport', en: 'Taoyuan Metro', color: '#7c3aed' },
  { id: 'txg_mrt', zh: '台中捷運 MRT', en: 'Taichung Metro', color: '#16a34a' },
  { id: 'khh_mrt', zh: '高雄捷運 MRT', en: 'Kaohsiung Metro', color: '#dc2626' },
  { id: 'lrt', zh: '全台輕軌 LRT', en: 'Light Rail (KH/新北)', color: '#65a30d' },
  { id: 'scenic_rail', zh: '觀光鐵路・林鐵五分車', en: 'Scenic, Forest & Sugar Rail', color: '#15803d' },
  { id: 'cable_car', zh: '全台空中纜車', en: 'Aerial Gondolas & Cable Cars', color: '#0891b2' },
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

  MRT_R01: { name_zh: '廣慈/奉天宮', name_en: 'Guangci/Fengtian Temple', lat: 25.03747, lng: 121.58231, countyId: 'tpe' },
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
  MRT_G13: { name_zh: '北門', name_en: 'Beimen', lat: 25.0494, lng: 121.51033, countyId: 'tpe' },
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
  MRT_BR08: { name_zh: '科技大樓', name_en: 'Technology Bldg.', lat: 25.02610, lng: 121.54346, countyId: 'tpe' },
  MRT_BR13: { name_zh: '松山機場', name_en: 'Songshan Airport', lat: 25.063, lng: 121.5519, countyId: 'tpe' },
  MRT_BR15: { name_zh: '劍南路', name_en: 'Jiannan Rd.', lat: 25.0848, lng: 121.5556, countyId: 'tpe' },
  MRT_BR17: { name_zh: '港墘', name_en: 'Gangqian', lat: 25.08, lng: 121.5751, countyId: 'tpe' },

  MRT_Y12: { name_zh: '中和', name_en: 'Zhonghe', lat: 25.00232, lng: 121.49585, countyId: 'ntpc' },
  MRT_Y17: { name_zh: '新埔民生', name_en: 'Xinpu Minsheng', lat: 25.02613, lng: 121.46667, countyId: 'ntpc' },
  MRT_Y20: { name_zh: '新北產業園區', name_en: 'New Taipei Industrial Park', lat: 25.06127, lng: 121.45981, countyId: 'ntpc' },

  // ===== 桃園捷運 / 機場捷運 Taoyuan Metro (Express + Commuter A1–A22) =====
  TY_A1: { name_zh: 'A1 台北車站', name_en: 'A1 Taipei Main', lat: 25.04870, lng: 121.51434, countyId: 'tpe' },
  TY_A2: { name_zh: 'A2 三重', name_en: 'A2 Sanchong', lat: 25.05466, lng: 121.48281, countyId: 'ntpc' },
  TY_A3: { name_zh: 'A3 新北產業園區', name_en: 'A3 New Taipei Ind. Park', lat: 25.06171, lng: 121.45894, countyId: 'ntpc' },
  TY_A4: { name_zh: 'A4 新莊副都心', name_en: 'A4 Xinzhuang Fuduxin', lat: 25.05921, lng: 121.44579, countyId: 'ntpc' },
  TY_A5: { name_zh: 'A5 泰山', name_en: 'A5 Taishan', lat: 25.05326, lng: 121.43955, countyId: 'ntpc' },
  TY_A6: { name_zh: 'A6 泰山貴和', name_en: 'A6 Taishan Guihe', lat: 25.03335, lng: 121.42296, countyId: 'ntpc' },
  TY_A7: { name_zh: 'A7 體育大學', name_en: 'A7 National Taiwan Sport Univ.', lat: 25.04133, lng: 121.38541, countyId: 'tyn' },
  TY_A8: { name_zh: 'A8 長庚醫院', name_en: 'A8 Chang Gung Hospital', lat: 25.06047, lng: 121.37080, countyId: 'tyn' },
  TY_A9: { name_zh: 'A9 林口', name_en: 'A9 Linkou', lat: 25.06578, lng: 121.36144, countyId: 'ntpc' },
  TY_A10: { name_zh: 'A10 山鼻', name_en: 'A10 Shanbi', lat: 25.08081, lng: 121.28478, countyId: 'tyn' },
  TY_A11: { name_zh: 'A11 坑口', name_en: 'A11 Kengkou', lat: 25.08649, lng: 121.26636, countyId: 'tyn' },
  TY_A12: { name_zh: 'A12 機場第一航廈', name_en: 'A12 Airport Terminal 1', lat: 25.08050, lng: 121.23840, countyId: 'tyn' },
  TY_A13: { name_zh: 'A13 機場第二航廈', name_en: 'A13 Airport Terminal 2', lat: 25.07723, lng: 121.23226, countyId: 'tyn' },
  TY_A14A: { name_zh: 'A14a 機場旅館', name_en: 'A14a Airport Hotel', lat: 25.06918, lng: 121.22063, countyId: 'tyn' },
  TY_A15: { name_zh: 'A15 大園', name_en: 'A15 Dayuan', lat: 25.05581, lng: 121.21065, countyId: 'tyn' },
  TY_A16: { name_zh: 'A16 橫山', name_en: 'A16 Hengshan', lat: 25.03649, lng: 121.21580, countyId: 'tyn' },
  TY_A17: { name_zh: 'A17 領航', name_en: 'A17 Linghang', lat: 25.02410, lng: 121.22109, countyId: 'tyn' },
  TY_A18: { name_zh: 'A18 高鐵桃園站', name_en: 'A18 Taoyuan HSR', lat: 25.01372, lng: 121.21414, countyId: 'tyn' },
  TY_A19: { name_zh: 'A19 桃園體育園區', name_en: 'A19 Taoyuan Sports Park', lat: 25.00174, lng: 121.20327, countyId: 'tyn' },
  TY_A20: { name_zh: 'A20 興南', name_en: 'A20 Xingnan', lat: 24.98003, lng: 121.21644, countyId: 'tyn' },
  TY_A21: { name_zh: 'A21 環北', name_en: 'A21 Huanbei', lat: 24.96717, lng: 121.22080, countyId: 'tyn' },
  TY_A22: { name_zh: 'A22 老街溪', name_en: 'A22 Laojie River', lat: 24.95858, lng: 121.21937, countyId: 'tyn' },

  // ===== 台中捷運綠線 Taichung MRT =====
  TXG_103A: { name_zh: '北屯總站', name_en: 'Beitun Main', lat: 24.18916, lng: 120.70872, countyId: 'txg' },
  TXG_104: { name_zh: '松竹', name_en: 'Songzhu', lat: 24.1806, lng: 120.7016, countyId: 'txg' },
  TXG_107: { name_zh: '文心中清', name_en: 'Wenxin Zhongqing', lat: 24.17370, lng: 120.67506, countyId: 'txg' },
  TXG_110: { name_zh: '市政府', name_en: 'Taichung City Hall', lat: 24.1622, lng: 120.6494, countyId: 'txg' },
  TXG_112: { name_zh: '文心森林公園', name_en: 'Wenxin Forest Park', lat: 24.14543, lng: 120.64672, countyId: 'txg' },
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
  TPE_LB12: { name_zh: 'LB12 鶯桃福德', name_en: 'LB12 Yingtao Fude', lat: 24.96677, lng: 121.32987, countyId: 'ntpc' },
  TRA_3350: { name_zh: '成功', name_en: 'Chenggong', lat: 24.11434, lng: 120.59056, countyId: 'txg' },
  TRA_2260: { name_zh: '追分', name_en: 'Zhuifen', lat: 24.12023, lng: 120.57012, countyId: 'txg' },
  TRA_1070: { name_zh: '鶯歌車站', name_en: 'Yingge', lat: 24.95455, lng: 121.35516, countyId: 'ntpc' },
  TPE_LB08: { name_zh: 'LB08 鶯歌車站', name_en: 'LB08 Yingge', lat: 24.95320, lng: 121.35647, countyId: 'ntpc' },

  // ===== 觀光鐵路與林鐵 Scenic & Forest Rail =====
  SC_AFR_CHIAYI: { name_zh: '嘉義 (林鐵)', name_en: 'Chiayi Forest', lat: 23.48043, lng: 120.44213, countyId: 'cyi' },
  SC_AFR_FENQIHU: { name_zh: '奮起湖', name_en: 'Fenqihu', lat: 23.50534, lng: 120.69492, countyId: 'cya' },
  SC_AFR_ALISHAN: { name_zh: '阿里山', name_en: 'Alishan', lat: 23.51000, lng: 120.80434, countyId: 'cya' },
  SC_AFR_ZHUSHAN: { name_zh: '祝山', name_en: 'Zhushan', lat: 23.51018, lng: 120.82300, countyId: 'cya' },
  SC_TPS_TAIPING: { name_zh: '太平山', name_en: 'Taipingshan', lat: 24.49289, lng: 121.53509, countyId: 'ila' },
  SC_TPS_MAOXING: { name_zh: '茂興', name_en: 'Maoxing', lat: 24.47834, lng: 121.53590, countyId: 'ila' },
  SC_WULAI_STN: { name_zh: '烏來台車站', name_en: 'Wulai Cart', lat: 24.86090, lng: 121.55117, countyId: 'ntpc' },
  SC_SUANTOU_HSR: { name_zh: '五分車高鐵嘉義', name_en: 'HSR Chiayi Sugar', lat: 23.46049, lng: 120.32274, countyId: 'cya' },
  SC_XY_ZHONGXING: { name_zh: '中興車站', name_en: 'Zhongxing', lat: 23.30013, lng: 120.31646, countyId: 'tnn' },
  SC_XY_BALAOYE: { name_zh: '八老爺', name_en: 'Balaoye', lat: 23.27789, lng: 120.29644, countyId: 'tnn' },
  SC_XH_XIHU: { name_zh: '溪湖糖廠', name_en: 'Xihu Sugar Mill', lat: 23.95205, lng: 120.48176, countyId: 'cha' },
  SC_XH_ZHUOSHUI: { name_zh: '濁水站', name_en: 'Zhuoshui', lat: 23.93079, lng: 120.46570, countyId: 'cha' },
  SC_WSL_MAIN: { name_zh: '烏樹林車站', name_en: 'Wushulin', lat: 23.32866, lng: 120.37378, countyId: 'tnn' },
  SC_WSL_XINDINGPI: { name_zh: '新頂埤', name_en: 'Xindingpi', lat: 23.34148, lng: 120.36184, countyId: 'tnn' },
  SC_QT_SUGAR: { name_zh: '橋頭糖廠五分車', name_en: 'Qiaotou Sugar', lat: 22.75303, lng: 120.31468, countyId: 'khh' },
  SC_QT_FLOWER: { name_zh: '高雄花卉農園中心', name_en: 'KH Flower Center', lat: 22.74304, lng: 120.32428, countyId: 'khh' },
  SC_HW_HUWEI: { name_zh: '虎尾糖廠', name_en: 'Huwei Sugar Mill', lat: 23.70411, lng: 120.43656, countyId: 'yun' },
  SC_HW_MAGONGCUO: { name_zh: '馬公厝', name_en: 'Magongcuo', lat: 23.72892, lng: 120.28948, countyId: 'yun' },
  SC_OLDMT_SHENGXING: { name_zh: '勝興', name_en: 'Shengxing', lat: 24.38803, lng: 120.78174, countyId: 'mia' },
  SC_SHENAO_BADOUZI: { name_zh: '八斗子 RailBike', name_en: 'Badouzi RailBike', lat: 25.13470, lng: 121.80432, countyId: 'kee' },
  SC_SHENAO_MAIN: { name_zh: '深澳 RailBike', name_en: "Shen'ao RailBike", lat: 25.12958, lng: 121.81392, countyId: 'ntpc' },
  SC_TSP_MAIN: { name_zh: '天送埤車站', name_en: 'Tiansongpi', lat: 24.66254, lng: 121.61982, countyId: 'ila' },
  SC_TSP_TURN: { name_zh: '伐木園區折返點', name_en: 'Logging Park', lat: 24.66240, lng: 121.61899, countyId: 'ila' },

  // ===== 全台空中纜車 Aerial Gondolas =====
  CB_MK_ZOO: { name_zh: '動物園纜車站', name_en: 'Taipei Zoo Gondola', lat: 24.99596, lng: 121.57629, countyId: 'tpe' },
  CB_MK_MAOKONG: { name_zh: '貓空站', name_en: 'Maokong', lat: 24.96914, lng: 121.58817, countyId: 'tpe' },
  CB_SML_LAKE: { name_zh: '日月潭纜車站', name_en: 'Sun Moon Lake', lat: 23.85226, lng: 120.93482, countyId: 'nan' },
  CB_SML_FACV: { name_zh: '九族纜車站', name_en: 'Formosan Village', lat: 23.86015, lng: 120.95094, countyId: 'nan' },
  CB_FA_WORLD: { name_zh: '歡樂世界站', name_en: 'Culture Plaza', lat: 23.86867, lng: 120.94934, countyId: 'nan' },
  CB_FA_GUANSHAN: { name_zh: '觀山樓站', name_en: 'Guanshanlou', lat: 23.86071, lng: 120.95124, countyId: 'nan' },
  CB_WL_LOW: { name_zh: '烏來纜車站', name_en: 'Wulai Gondola', lat: 24.84895, lng: 121.55129, countyId: 'ntpc' },
  CB_WL_YUNXIAN: { name_zh: '雲仙樂園站', name_en: 'Yun Hsien Resort', lat: 24.84597, lng: 121.55316, countyId: 'ntpc' },
  CB_OC_PLAZA: { name_zh: '海洋廣場站', name_en: 'Ocean Plaza', lat: 23.90112, lng: 121.60267, countyId: 'hua' },
  CB_OC_CASTLE: { name_zh: '水晶城堡站', name_en: 'Crystal Castle', lat: 23.90114, lng: 121.59980, countyId: 'hua' },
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
    name_zh: '北捷 淡水信義線 (淡水－廣慈/奉天宮)',
    name_en: 'Taipei MRT Tamsui-Xinyi (Red)',
    color: '#e3002c',
    headwayMin: 4,
    serviceHours: '06:00–24:00',
    stations: ['MRT_R28', 'MRT_R25', 'MRT_R22', 'MRT_R16', 'MRT_R14', 'MRT_R13', 'MRT_R11', 'MRT_BL12', 'MRT_R08', 'MRT_R07', 'MRT_R05', 'MRT_R03', 'MRT_R02', 'MRT_R01'],
  },
  {
    code: 'TPE_G',
    system: 'tpe_mrt',
    name_zh: '北捷 松山新店線 (新店－松山)',
    name_en: 'Taipei MRT Songshan-Xindian (Green)',
    color: '#008659',
    headwayMin: 5,
    serviceHours: '06:00–24:00',
    stations: ['MRT_G19', 'MRT_G16', 'MRT_G15', 'MRT_R11', 'MRT_BL11', 'MRT_R08', 'MRT_G09', 'MRT_G07', 'MRT_G04', 'MRT_G01'],
  },
  {
    code: 'TPE_O',
    system: 'tpe_mrt',
    name_zh: '北捷 中和新蘆線 (南勢角－迴龍)',
    name_en: 'Taipei MRT Zhonghe-Xinlu (Orange)',
    color: '#f8b61c',
    headwayMin: 5,
    serviceHours: '06:00–24:00',
    stations: ['MRT_O21', 'MRT_O18', 'MRT_O15', 'MRT_O12', 'MRT_R13', 'MRT_G15', 'MRT_BL14', 'MRT_R07', 'MRT_G09', 'MRT_O02', 'MRT_O01'],
  },
  {
    code: 'TPE_O2',
    system: 'tpe_mrt',
    name_zh: '北捷 中和新蘆線・蘆洲支線 (南勢角－蘆洲)',
    name_en: 'Taipei MRT Luzhou Branch',
    color: '#f59e0b',
    headwayMin: 6,
    serviceHours: '06:00–24:00',
    stations: ['MRT_O54', 'MRT_O12'],
  },
  {
    code: 'TPE_BR',
    system: 'tpe_mrt',
    name_zh: '北捷 文湖線 (動物園－南港展覽館)',
    name_en: 'Taipei MRT Wenhu (Brown)',
    color: '#c48c31',
    headwayMin: 4,
    serviceHours: '06:00–24:00',
    stations: ['MRT_BL23', 'MRT_BR17', 'MRT_BR15', 'MRT_BR13', 'MRT_G16', 'MRT_BL15', 'MRT_R05', 'MRT_BR08', 'MRT_BR01'],
  },
  {
    code: 'TPE_Y',
    system: 'tpe_mrt',
    name_zh: '新北環狀線 (大坪林－新北產業園區)',
    name_en: 'Circular Line (Yellow)',
    color: '#ffdb00',
    headwayMin: 7,
    serviceHours: '06:00–24:00',
    stations: ['MRT_G04', 'LRT_K09', 'MRT_O02', 'MRT_Y12', 'MRT_BL07', 'MRT_BL08', 'MRT_Y20'],
  },
  {
    code: 'TY_AIR',
    system: 'ty_mrt',
    name_zh: '機捷 直達車 (紫線 · A1↔A13 / 尖峰延駛 A21)',
    name_en: 'Taoyuan Airport MRT Express (Purple · A1–A13 / Peak A21)',
    color: '#8246af',
    headwayMin: 15,
    serviceHours: '06:00–23:00',
    stations: ['TY_A1', 'TY_A3', 'TY_A8', 'TY_A12', 'TY_A13', 'TY_A18', 'TY_A21'],
  },
  {
    code: 'TY_COM',
    system: 'ty_mrt',
    name_zh: '桃捷 普通車 (藍線 · A1↔A22 老街溪全線 22 站)',
    name_en: 'Taoyuan Metro Commuter (Blue · A1–A22 All 22 Stops)',
    color: '#0072ce',
    headwayMin: 15,
    serviceHours: '05:57–23:37',
    stations: [
      'TY_A1', 'TY_A2', 'TY_A3', 'TY_A4', 'TY_A5', 'TY_A6', 'TY_A7', 'TY_A8',
      'TY_A9', 'TY_A10', 'TY_A11', 'TY_A12', 'TY_A13', 'TY_A14A', 'TY_A15', 'TY_A16',
      'TY_A17', 'TY_A18', 'TY_A19', 'TY_A20', 'TY_A21', 'TY_A22',
    ],
  },
  {
    code: 'TXG_G',
    system: 'txg_mrt',
    name_zh: '台中捷運 綠線 (北屯總站－高鐵台中)',
    name_en: 'Taichung MRT Green Line',
    color: '#16a34a',
    headwayMin: 7,
    serviceHours: '06:00–24:00',
    stations: ['TXG_103A', 'TXG_104', 'TXG_107', 'TXG_110', 'TXG_112', 'TXG_115', 'TXG_119'],
  },
  {
    code: 'KHH_R',
    system: 'khh_mrt',
    name_zh: '高雄捷運 紅線 (小港－岡山車站)',
    name_en: 'Kaohsiung MRT Red Line',
    color: '#e11d48',
    headwayMin: 6,
    serviceHours: '05:55–24:00',
    stations: ['KHH_RK1', 'KHH_R24', 'KHH_R22A', 'KHH_R16', 'KHH_R14', 'KHH_R11', 'KHH_R10', 'KHH_R8', 'KHH_R6', 'KHH_R4', 'KHH_R3'],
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
  {
    code: 'TPE_LB',
    system: 'tpe_mrt',
    name_zh: '新北捷運 三鶯線 (頂埔－鶯桃福德 LB01–LB12)',
    name_en: 'New Taipei Metro Sanying Line',
    color: '#6db7d0',
    headwayMin: 8,
    serviceHours: '06:00–24:00',
    stations: ['MRT_BL01', 'TPE_LB12'],
  },
  {
    code: 'TRA_CHENGZHUI',
    system: 'tra',
    name_zh: '台鐵 成追線 (成功－追分 連絡支線)',
    name_en: 'TRA Chengzhui Line',
    color: '#2563eb',
    headwayMin: 60,
    serviceHours: '06:00–22:30',
    stations: ['TRA_3350', 'TRA_2260'],
  },
  {
    code: 'AFR_MAIN',
    system: 'scenic_rail',
    name_zh: '阿里山林業鐵路 (嘉義－奮起湖－阿里山)',
    name_en: 'Alishan Forest Railway Main Line',
    color: '#b91c1c',
    headwayMin: 60,
    serviceHours: '08:30–16:30',
    stations: ['SC_AFR_CHIAYI', 'SC_AFR_FENQIHU', 'SC_AFR_ALISHAN'],
  },
  {
    code: 'AFR_ZHUSHAN',
    system: 'scenic_rail',
    name_zh: '阿里山 祝山／沼平線 (阿里山－沼平－對高岳－祝山)',
    name_en: 'Alishan Zhushan & Zhaoping Line',
    color: '#ea580c',
    headwayMin: 30,
    serviceHours: '05:00–16:00',
    stations: ['SC_AFR_ALISHAN', 'SC_AFR_ZHUSHAN'],
  },
  {
    code: 'TPS_BONG',
    system: 'scenic_rail',
    name_zh: '太平山森林 蹦蹦車 (太平山－茂興)',
    name_en: 'Taipingshan Bong-Bong Train',
    color: '#d97706',
    headwayMin: 60,
    serviceHours: '07:30–15:30',
    stations: ['SC_TPS_TAIPING', 'SC_TPS_MAOXING'],
  },
  {
    code: 'WULAI_CART',
    system: 'scenic_rail',
    name_zh: '烏來台車 (烏來－瀑布台車站)',
    name_en: 'Wulai Scenic Log Cart',
    color: '#0d9488',
    headwayMin: 15,
    serviceHours: '08:00–17:00',
    stations: ['SC_WULAI_STN'],
  },
  {
    code: 'TSR_SUANTOU',
    system: 'scenic_rail',
    name_zh: '蒜頭糖廠 五分車 (故宮南院－蒜頭－高鐵嘉義)',
    name_en: 'Suantou Sugar Factory 5-fen Train',
    color: '#92400e',
    headwayMin: 45,
    serviceHours: '09:30–16:30',
    stations: ['SC_SUANTOU_HSR'],
  },
  {
    code: 'TSR_XINYING',
    system: 'scenic_rail',
    name_zh: '新營糖廠 八翁線五分車 (中興－火燒店－八老爺)',
    name_en: 'Xinying Ba-Weng Sugar Rail',
    color: '#b45309',
    headwayMin: 60,
    serviceHours: '09:00–16:30',
    stations: ['SC_XY_ZHONGXING', 'SC_XY_BALAOYE'],
  },
  {
    code: 'TSR_XIHU',
    system: 'scenic_rail',
    name_zh: '溪湖糖廠 觀光五分車 (溪湖－草埔－濁水)',
    name_en: 'Xihu Sugar Factory Train',
    color: '#a16207',
    headwayMin: 60,
    serviceHours: '09:00–16:30',
    stations: ['SC_XH_XIHU', 'SC_XH_ZHUOSHUI'],
  },
  {
    code: 'TSR_WUSHULIN',
    system: 'scenic_rail',
    name_zh: '烏樹林糖廠 五分車 (烏樹林－新頂埤)',
    name_en: 'Wushulin Sugar Factory Train',
    color: '#92400e',
    headwayMin: 60,
    serviceHours: '09:30–16:30',
    stations: ['SC_WSL_MAIN', 'SC_WSL_XINDINGPI'],
  },
  {
    code: 'TSR_QIAOTOU',
    system: 'scenic_rail',
    name_zh: '橋頭糖廠 五分車 (橋頭糖廠－高雄花卉中心)',
    name_en: 'Qiaotou Sugar Factory Train',
    color: '#b45309',
    headwayMin: 40,
    serviceHours: '10:00–16:30',
    stations: ['SC_QT_SUGAR', 'SC_QT_FLOWER'],
  },
  {
    code: 'TSR_HUWEI',
    system: 'scenic_rail',
    name_zh: '虎尾糖廠 馬公厝線 (虎尾－後壁寮－馬公厝)',
    name_en: 'Huwei Sugar Mill Rail',
    color: '#78350f',
    headwayMin: 60,
    serviceHours: '08:00–17:00',
    stations: ['SC_HW_HUWEI', 'SC_HW_MAGONGCUO'],
  },
  {
    code: 'OLD_MT_RAIL',
    system: 'scenic_rail',
    name_zh: '舊山線 鐵道自行車 (勝興－龍騰－鯉魚潭)',
    name_en: 'Old Mountain Line RailBike',
    color: '#15803d',
    headwayMin: 30,
    serviceHours: '08:30–17:30',
    stations: ['SC_OLDMT_SHENGXING'],
  },
  {
    code: 'SHENAO_RB',
    system: 'scenic_rail',
    name_zh: '深澳 鐵道自行車 (八斗子－深澳)',
    name_en: "Shen'ao RailBike",
    color: '#0284c7',
    headwayMin: 30,
    serviceHours: '09:00–17:30',
    stations: ['SC_SHENAO_BADOUZI', 'SC_SHENAO_MAIN'],
  },
  {
    code: 'TIANSONGPI',
    system: 'scenic_rail',
    name_zh: '天送埤 森鐵小火車 (宜蘭三星懷舊園區)',
    name_en: 'Tiansongpi Heritage Mini Train',
    color: '#4d7c0f',
    headwayMin: 30,
    serviceHours: '09:30–17:00',
    stations: ['SC_TSP_MAIN', 'SC_TSP_TURN'],
  },
  {
    code: 'CABLE_MAOKONG',
    system: 'cable_car',
    name_zh: '貓空纜車 (動物園－指南宮－貓空)',
    name_en: 'Maokong Gondola',
    color: '#0891b2',
    headwayMin: 3,
    serviceHours: '09:00–21:00',
    stations: ['CB_MK_ZOO', 'CB_MK_MAOKONG'],
  },
  {
    code: 'CABLE_SML',
    system: 'cable_car',
    name_zh: '日月潭纜車 (伊達邵－九族文化村)',
    name_en: 'Sun Moon Lake Ropeway',
    color: '#0e7490',
    headwayMin: 3,
    serviceHours: '10:30–16:00',
    stations: ['CB_SML_LAKE', 'CB_SML_FACV'],
  },
  {
    code: 'CABLE_FORMOSAN',
    system: 'cable_car',
    name_zh: '九族文化村 空中纜車 (歡樂世界－觀山樓)',
    name_en: 'Formosan Cultural Village Skyway',
    color: '#7c3aed',
    headwayMin: 3,
    serviceHours: '09:30–16:30',
    stations: ['CB_FA_WORLD', 'CB_FA_GUANSHAN'],
  },
  {
    code: 'CABLE_WULAI',
    system: 'cable_car',
    name_zh: '烏來雲仙 空中纜車 (烏來－雲仙樂園)',
    name_en: 'Wulai Yun-Hsien Cable Car',
    color: '#059669',
    headwayMin: 10,
    serviceHours: '08:30–22:00',
    stations: ['CB_WL_LOW', 'CB_WL_YUNXIAN'],
  },
  {
    code: 'CABLE_OCEAN',
    system: 'cable_car',
    name_zh: '花蓮遠雄海洋公園 晴空纜車',
    name_en: 'Farglory Ocean Park Gondola',
    color: '#0369a1',
    headwayMin: 3,
    serviceHours: '09:30–17:00',
    stations: ['CB_OC_PLAZA', 'CB_OC_CASTLE'],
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
  Object.entries(STATION_DEFS).map(([code, def]) => {
    const lines = stnLinesMap[code] || [];
    const systems = Array.from(
      new Set(lines.map((lc) => RAIL_LINE_BY_CODE[lc]?.system).filter(Boolean))
    );
    const system =
      systems[0] ||
      (code.startsWith('THSR_')
        ? 'thsr'
        : code.startsWith('TRA_')
          ? 'tra'
          : code.startsWith('TY_')
            ? 'ty_mrt'
            : code.startsWith('TXG_')
              ? 'txg_mrt'
              : code.startsWith('KHH_')
                ? 'khh_mrt'
                : code.startsWith('LRT_')
                  ? 'lrt'
                  : code.startsWith('SC_')
                    ? 'scenic_rail'
                    : code.startsWith('CB_')
                      ? 'cable_car'
                      : 'tpe_mrt');
    return [
      code,
      {
        code,
        ...def,
        system,
        lines,
        systems,
      },
    ];
  })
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
      return {
        ...codeOrObj,
        ...core,
        system: core.system || codeOrObj.system || core.systems?.[0],
      };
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
  { from: 'THSR_TPE', to: 'TY_A1', walkMins: 5, zh: '台北車站地下連通道 (高鐵/台鐵/北捷 ↔ 桃捷/機捷A1)', en: 'Taipei Main Underground Passage ↔ Taoyuan MRT A1' },
  { from: 'MRT_O15', to: 'TY_A2', walkMins: 2, zh: '三重站付費區連通道 (中和新蘆線 ↔ 桃捷A2普通車)', en: 'Sanchong Link (Orange ↔ TY Commuter A2)' },
  { from: 'MRT_Y20', to: 'TY_A3', walkMins: 2, zh: '新北產業園區轉乘天橋 (環狀線 ↔ 機捷A3直達/普通)', en: 'New Taipei Ind. Park Skybridge (Y ↔ A3)' },
  { from: 'THSR_NAG', to: 'MRT_BL22', walkMins: 2, zh: '南港三鐵共構連通道 (高鐵/台鐵 ↔ 北捷南港)', en: 'Nangang Tri-Rail Transfer' },
  { from: 'THSR_BNQ', to: 'MRT_BL07', walkMins: 3, zh: '板橋三鐵共構連通道 (高鐵/台鐵 ↔ 北捷板橋)', en: 'Banqiao Tri-Rail Transfer' },
  { from: 'THSR_TXG', to: 'TXG_119', walkMins: 3, zh: '高鐵台中站 ⇄ 中捷/台鐵新烏日連通道', en: 'HSR Taichung ⇄ Taichung MRT / Xinwuri' },
  { from: 'THSR_ZUY', to: 'KHH_R16', walkMins: 2, zh: '左營三鐵共構 (高鐵 ↔ 台鐵新左營 ↔ 高捷左營)', en: 'Zuoying Tri-Rail Transfer' },
  { from: 'TRA_TNN', to: 'THSR_TNN', walkMins: 2, zh: '台鐵沙崙線 ⇄ 高鐵台南站連通道', en: 'TRA Shalun ⇄ HSR Tainan', virtualTo: 'TRA_SHL_T' },
  { from: 'MRT_BR01', to: 'CB_MK_ZOO', walkMins: 4, zh: '北捷文湖線動物園站 ⇄ 貓空纜車動物園站連通道', en: 'Taipei Zoo MRT ⇄ Maokong Gondola', matchFrom: 'TPE_MRT_BR01' },
  { from: 'TRA_CYI', to: 'SC_AFR_CHIAYI', walkMins: 2, zh: '台鐵嘉義站前站 ⇄ 阿里山林鐵嘉義站月台', en: 'TRA Chiayi ⇄ Alishan Forest Railway', matchFrom: 'TRA_4080' },
  { from: 'THSR_CYI', to: 'SC_SUANTOU_HSR', walkMins: 5, zh: '高鐵嘉義站3號出口 ⇄ 蒜頭糖廠五分車延駛站', en: 'HSR Chiayi ⇄ Suantou Sugar Rail', matchFrom: 'THSR_n3933530680' },
  { from: 'KHH_R22A', to: 'SC_QT_SUGAR', walkMins: 3, zh: '高捷橋頭糖廠站2號出口 ⇄ 台糖五分車乘車站', en: 'KMRT Ciaotou Sugar ⇄ Qiaotou Sugar Rail', matchFrom: 'KHH_MRT_R22A' },
  { from: 'SC_WULAI_STN', to: 'CB_WL_LOW', walkMins: 5, zh: '烏來台車瀑布段 ⇄ 雲仙樂園空中纜車站', en: 'Wulai Scenic Cart ⇄ Wulai Cable Car' },
  { from: 'CB_SML_FACV', to: 'CB_FA_GUANSHAN', walkMins: 2, zh: '日月潭纜車九族站 ⇄ 九族園內纜車觀山樓站', en: 'SML Ropeway ⇄ Formosan Village Cableway' },
  { from: 'TRA_1070', to: 'TPE_LB08', walkMins: 3, zh: '台鐵鶯歌車站 ⇄ 北捷三鶯線 LB08 鶯歌車站轉乘天橋', en: 'TRA Yingge ⇄ Sanying Line LB08', matchTo: 'TPE_MRT_LB08' },
  { from: 'MRT_BL08', to: 'MRT_Y17', walkMins: 4, zh: '板南線新埔站 ⇄ 環狀線新埔民生站站外轉乘步道', en: 'Bannan Xinpu ⇄ Circular Xinpu Minsheng Walk', matchFrom: 'TPE_MRT_BL08', matchTo: 'TPE_MRT_Y17' },
  { from: 'MRT_G13', to: 'TY_A1', walkMins: 5, zh: '松山新店線北門站 ⇄ 機場捷運 A1 台北車站地下連通道', en: 'Songshan-Xindian Beimen ⇄ Airport MRT A1', matchFrom: 'TPE_MRT_G13', matchTo: 'TY_MRT_A1' },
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

export function formatTaipeiHHMM(totalMin) {
  const m = ((Math.round(Number(totalMin) || 0) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function normalizeTwStationName(name) {
  let s = String(name || '')
    .replace(/\(.*?\)/g, '')
    .replace(/（.*?）/g, '')
    .replace(/^[A-Za-z]+\d+[A-Za-z]?\s*/g, '')
    .replace(/臺/g, '台')
    .replace(/太魯閣/g, '')
    .replace(/火車站|高鐵站|台鐵站|車站|高鐵|台鐵|站/g, '')
    .replace(/\s+/g, '')
    .trim();
  if (s === '林榮新光') s = '林榮';
  return s;
}

export const LINE_DIRECTION_META = {
  THSR: {
    startCoord: [25.05252, 121.60303], endCoord: [22.6874, 120.3075],
    dir0Zh: '南下', dir1Zh: '北上', dir0Short: '南', dir1Short: '北',
    startDestZh: '南港', startDestEn: 'Nangang', endDestZh: '左營', endDestEn: 'Zuoying',
  },
  TRA_WEST: {
    startCoord: [25.1322, 121.7388], endCoord: [22.6396, 120.3021],
    dir0Zh: '逆行 · 南下', dir1Zh: '順行 · 北上', dir0Short: '南', dir1Short: '北',
    startDestZh: '基隆 / 七堵', startDestEn: 'Keelung / Qidu', endDestZh: '高雄 / 潮州', endDestEn: 'Kaohsiung',
  },
  TRA_COAST: {
    startCoord: [24.6865, 120.8808], endCoord: [24.0816, 120.5385],
    dir0Zh: '逆行 · 南下', dir1Zh: '順行 · 北上', dir0Short: '南', dir1Short: '北',
    startDestZh: '竹南 / 七堵', startDestEn: 'Zhunan', endDestZh: '彰化', endDestEn: 'Changhua',
  },
  TRA_EAST: {
    startCoord: [25.10911, 121.80628], endCoord: [22.79369, 121.12236],
    dir0Zh: '順行 · 南下', dir1Zh: '逆行 · 北上', dir0Short: '南', dir1Short: '北',
    startDestZh: '宜蘭 / 樹林', startDestEn: 'Yilan / Taipei', endDestZh: '花蓮 / 台東', endDestEn: 'Hualien / Taitung',
  },
  TRA_SOUTH: {
    startCoord: [22.6396, 120.3021], endCoord: [22.79369, 121.12236],
    dir0Zh: '逆行 · 東行', dir1Zh: '順行 · 西行', dir0Short: '東', dir1Short: '西',
    startDestZh: '高雄 / 新左營', startDestEn: 'Kaohsiung', endDestZh: '台東', endDestEn: 'Taitung',
  },
  TRA_PINGXI: {
    startCoord: [25.10911, 121.80628], endCoord: [25.02355, 121.72267],
    dir0Zh: '往菁桐', dir1Zh: '往瑞芳', dir0Short: '西', dir1Short: '東',
    startDestZh: '瑞芳 / 八斗子', startDestEn: 'Ruifang', endDestZh: '菁桐', endDestEn: 'Jingtong',
  },
  TRA_NEIWAN: {
    startCoord: [24.8016, 120.9716], endCoord: [24.70406, 121.18323],
    dir0Zh: '往內灣', dir1Zh: '往新竹', dir0Short: '東', dir1Short: '西',
    startDestZh: '新竹', startDestEn: 'Hsinchu', endDestZh: '內灣 / 六家', endDestEn: 'Neiwan / Liujia',
  },
  TRA_JIJI: {
    startCoord: [23.8132, 120.6181], endCoord: [23.83393, 120.86745],
    dir0Zh: '往車埕', dir1Zh: '往二水', dir0Short: '東', dir1Short: '西',
    startDestZh: '二水 / 彰化', startDestEn: 'Ershui', endDestZh: '車埕', endDestEn: 'Checheng',
  },
  TRA_SHALUN: {
    startCoord: [22.90582, 120.25211], endCoord: [22.92381, 120.28632],
    dir0Zh: '往沙崙', dir1Zh: '往台南', dir0Short: '東', dir1Short: '西',
    startDestZh: '台南', startDestEn: 'Tainan', endDestZh: '沙崙 (高鐵台南)', endDestEn: 'Shalun',
  },
  TPE_BL: {
    startCoord: [24.9601, 121.4205], endCoord: [25.0554, 121.6175],
    dir0Zh: '東行', dir1Zh: '西行', dir0Short: '東', dir1Short: '西',
    startDestZh: '頂埔', startDestEn: 'Dingpu', endDestZh: '南港展覽館', endDestEn: 'Nangang Ex.',
  },
  TPE_R: {
    startCoord: [25.1678, 121.4456], endCoord: [25.03747, 121.58231],
    dir0Zh: '南下', dir1Zh: '北上', dir0Short: '南', dir1Short: '北',
    startDestZh: '淡水 / 北投', startDestEn: 'Tamsui', endDestZh: '廣慈/奉天宮', endDestEn: 'Guangci/Fengtian Temple',
  },
  TPE_G: {
    startCoord: [25.0499, 121.5777], endCoord: [24.9578, 121.5376],
    dir0Zh: '南下', dir1Zh: '北上', dir0Short: '南', dir1Short: '北',
    startDestZh: '松山', startDestEn: 'Songshan', endDestZh: '新店', endDestEn: 'Xindian',
  },
  TPE_O: {
    startCoord: [25.0218, 121.4117], endCoord: [24.99, 121.5092],
    dir0Zh: '南下', dir1Zh: '北上', dir0Short: '南', dir1Short: '北',
    startDestZh: '迴龍', startDestEn: 'Huilong', endDestZh: '南勢角', endDestEn: 'Nanshijiao',
  },
  TPE_O2: {
    startCoord: [25.0915, 121.4644], endCoord: [24.99, 121.5092],
    dir0Zh: '南下', dir1Zh: '北上', dir0Short: '南', dir1Short: '北',
    startDestZh: '蘆洲', startDestEn: 'Luzhou', endDestZh: '南勢角', endDestEn: 'Nanshijiao',
  },
  TPE_BR: {
    startCoord: [25.0554, 121.6175], endCoord: [24.9982, 121.5793],
    dir0Zh: '南下', dir1Zh: '北上', dir0Short: '南', dir1Short: '北',
    startDestZh: '南港展覽館', startDestEn: 'Nangang Ex.', endDestZh: '動物園', endDestEn: 'Taipei Zoo',
  },
  TPE_Y: {
    startCoord: [24.9829, 121.5414], endCoord: [25.06127, 121.45981],
    dir0Zh: '順行', dir1Zh: '逆行', dir0Short: '北', dir1Short: '南',
    startDestZh: '大坪林', startDestEn: 'Dapinglin', endDestZh: '新北產業園區', endDestEn: 'New Taipei Ind.',
  },
  TY_AIR: {
    startCoord: [25.04874, 121.51435], endCoord: [25.07728, 121.23220],
    dir0Zh: '南下 · 往機場二航(A13)', dir1Zh: '北上 · 往台北(A1)', dir0Short: '南', dir1Short: '北',
    startDestZh: 'A1 台北車站', startDestEn: 'A1 Taipei Main', endDestZh: 'A13 機場第二航廈', endDestEn: 'Airport Terminal 2',
    peakEndDestZh: 'A21 環北', peakEndDestEn: 'A21 Huanbei',
  },
  TY_COM: {
    startCoord: [25.04874, 121.51435], endCoord: [24.95859, 121.21933],
    dir0Zh: '南下 · 往中壢老街溪(A22)', dir1Zh: '北上 · 往台北(A1)', dir0Short: '南', dir1Short: '北',
    startDestZh: 'A1 台北車站', startDestEn: 'A1 Taipei Main', endDestZh: 'A22 老街溪', endDestEn: 'A22 Laojie River',
  },
  TXG_G: {
    startCoord: [24.18916, 120.70872], endCoord: [24.10994, 120.61539],
    dir0Zh: '南下', dir1Zh: '北上', dir0Short: '南', dir1Short: '北',
    startDestZh: '北屯總站', startDestEn: 'Beitun Main', endDestZh: '高鐵台中站', endDestEn: 'HSR Taichung',
  },
  KHH_R: {
    startCoord: [22.79204, 120.29913], endCoord: [22.56441, 120.35401],
    dir0Zh: '南下', dir1Zh: '北上', dir0Short: '南', dir1Short: '北',
    startDestZh: '岡山車站', startDestEn: 'Gangshan', endDestZh: '小港', endDestEn: 'Siaogang',
  },
  KHH_O: {
    startCoord: [22.6215, 120.2747], endCoord: [22.62184, 120.3907],
    dir0Zh: '東行', dir1Zh: '西行', dir0Short: '東', dir1Short: '西',
    startDestZh: '哈瑪星', startDestEn: 'Hamasen', endDestZh: '大寮', endDestEn: 'Daliao',
  },
  KHH_LRT: {
    startCoord: [22.62959, 120.32297], endCoord: [22.62959, 120.32297],
    dir0Zh: '順時針', dir1Zh: '逆時針', dir0Short: '順', dir1Short: '逆',
    startDestZh: '逆行循環', startDestEn: 'CCW Loop', endDestZh: '順行循環', endDestEn: 'CW Loop',
  },
  TPE_DLRT: {
    startCoord: [25.155, 121.45899], endCoord: [25.20127, 121.43482],
    dir0Zh: '北上', dir1Zh: '南下', dir0Short: '北', dir1Short: '南',
    startDestZh: '紅樹林', startDestEn: 'Hongshulin', endDestZh: '崁頂 / 漁人碼頭', endDestEn: 'Kanding / Wharf',
  },
  TPE_KLRT: {
    startCoord: [24.94891, 121.49197], endCoord: [24.98418, 121.52749],
    dir0Zh: '北上', dir1Zh: '南下', dir0Short: '北', dir1Short: '南',
    startDestZh: '雙城', startDestEn: 'Shuangcheng', endDestZh: '十四張', endDestEn: 'Shisizhang',
  },
  TPE_LB: {
    startCoord: [24.95959, 121.41937], endCoord: [24.96679, 121.32986],
    dir0Zh: '西行 · 往鶯桃福德(LB12)', dir1Zh: '東行 · 往頂埔(LB01)', dir0Short: '西', dir1Short: '東',
    startDestZh: '頂埔 (LB01)', startDestEn: 'Dingpu', endDestZh: '鶯桃福德 (LB12)', endDestEn: 'Yingtao Fude',
  },
  TRA_CHENGZHUI: {
    startCoord: [24.11434, 120.59056], endCoord: [24.12023, 120.57012],
    dir0Zh: '西行 · 往追分/海線', dir1Zh: '東行 · 往成功/台中', dir0Short: '追分', dir1Short: '成功',
    startDestZh: '成功', startDestEn: 'Chenggong', endDestZh: '追分', endDestEn: 'Zhuifen',
  },
  AFR_MAIN: {
    startCoord: [23.48043, 120.44213], endCoord: [23.51000, 120.80434],
    dir0Zh: '上山 · 往阿里山', dir1Zh: '下山 · 往嘉義', dir0Short: '上山', dir1Short: '下山',
    startDestZh: '嘉義 (林鐵)', startDestEn: 'Chiayi', endDestZh: '阿里山', endDestEn: 'Alishan',
  },
  AFR_ZHUSHAN: {
    startCoord: [23.51000, 120.80434], endCoord: [23.51018, 120.82300],
    dir0Zh: '上行 · 往祝山(觀日)', dir1Zh: '下行 · 往阿里山', dir0Short: '往祝山', dir1Short: '返阿里山',
    startDestZh: '阿里山', startDestEn: 'Alishan', endDestZh: '祝山', endDestEn: 'Zhushan',
  },
  TPS_BONG: {
    startCoord: [24.49289, 121.53509], endCoord: [24.47834, 121.53590],
    dir0Zh: '去程 · 往茂興', dir1Zh: '回程 · 往太平山', dir0Short: '往茂興', dir1Short: '返太平山',
    startDestZh: '太平山', startDestEn: 'Taipingshan', endDestZh: '茂興', endDestEn: 'Maoxing',
  },
  WULAI_CART: {
    startCoord: [24.86090, 121.55117], endCoord: [24.84921, 121.55177],
    dir0Zh: '上行 · 往瀑布台車站', dir1Zh: '下行 · 往烏來台車站', dir0Short: '往瀑布', dir1Short: '返烏來',
    startDestZh: '烏來台車站', startDestEn: 'Wulai Cart', endDestZh: '瀑布台車站', endDestEn: 'Waterfall',
  },
  TSR_SUANTOU: {
    startCoord: [23.47660, 120.29228], endCoord: [23.46049, 120.32274],
    dir0Zh: '東行 · 往高鐵嘉義', dir1Zh: '西行 · 往故宮南院', dir0Short: '往高鐵', dir1Short: '往故宮',
    startDestZh: '故宮南院', startDestEn: 'NPM Southern', endDestZh: '五分車高鐵嘉義', endDestEn: 'HSR Chiayi',
  },
  TSR_XINYING: {
    startCoord: [23.30013, 120.31646], endCoord: [23.27789, 120.29644],
    dir0Zh: '南行 · 往八老爺(乳牛的家)', dir1Zh: '北行 · 往中興車站', dir0Short: '往八老爺', dir1Short: '返中興',
    startDestZh: '中興車站', startDestEn: 'Zhongxing', endDestZh: '八老爺', endDestEn: 'Balaoye',
  },
  TSR_XIHU: {
    startCoord: [23.95205, 120.48176], endCoord: [23.93079, 120.46570],
    dir0Zh: '南行 · 往濁水站', dir1Zh: '北行 · 往溪湖糖廠', dir0Short: '往濁水', dir1Short: '返溪湖',
    startDestZh: '溪湖糖廠', startDestEn: 'Xihu Mill', endDestZh: '濁水站', endDestEn: 'Zhuoshui',
  },
  TSR_WUSHULIN: {
    startCoord: [23.32866, 120.37378], endCoord: [23.34148, 120.36184],
    dir0Zh: '去程 · 往新頂埤', dir1Zh: '回程 · 往烏樹林', dir0Short: '往新頂埤', dir1Short: '返烏樹林',
    startDestZh: '烏樹林車站', startDestEn: 'Wushulin', endDestZh: '新頂埤', endDestEn: 'Xindingpi',
  },
  TSR_QIAOTOU: {
    startCoord: [22.75303, 120.31468], endCoord: [22.74304, 120.32428],
    dir0Zh: '南行 · 往花卉農園中心', dir1Zh: '北行 · 往橋頭糖廠', dir0Short: '往花卉中心', dir1Short: '返橋頭糖廠',
    startDestZh: '橋頭糖廠五分車', startDestEn: 'Qiaotou Mill', endDestZh: '高雄花卉農園中心', endDestEn: 'Flower Center',
  },
  TSR_HUWEI: {
    startCoord: [23.70411, 120.43656], endCoord: [23.72892, 120.28948],
    dir0Zh: '西行 · 往馬公厝', dir1Zh: '東行 · 往虎尾糖廠', dir0Short: '往馬公厝', dir1Short: '返虎尾',
    startDestZh: '虎尾糖廠', startDestEn: 'Huwei Mill', endDestZh: '馬公厝', endDestEn: 'Magongcuo',
  },
  OLD_MT_RAIL: {
    startCoord: [24.38803, 120.78174], endCoord: [24.33969, 120.76639],
    dir0Zh: '南行 · 往龍騰／鯉魚潭', dir1Zh: '北行 · 往勝興車站', dir0Short: '往鯉魚潭', dir1Short: '返勝興',
    startDestZh: '勝興', startDestEn: 'Shengxing', endDestZh: '鯉魚潭／內社川', endDestEn: 'Liyutan',
  },
  SHENAO_RB: {
    startCoord: [25.13470, 121.80432], endCoord: [25.12958, 121.81392],
    dir0Zh: '東行 · 往深澳站', dir1Zh: '西行 · 往八斗子站', dir0Short: '往深澳', dir1Short: '返八斗子',
    startDestZh: '八斗子 RailBike', startDestEn: 'Badouzi', endDestZh: '深澳 RailBike', endDestEn: "Shen'ao",
  },
  TIANSONGPI: {
    startCoord: [24.66254, 121.61982], endCoord: [24.66210, 121.61845],
    dir0Zh: '園區巡禮 · 繞行折返', dir1Zh: '回程 · 往天送埤站', dir0Short: '園區巡迴', dir1Short: '返天送埤',
    startDestZh: '天送埤車站', startDestEn: 'Tiansongpi', endDestZh: '伐木園區折返點', endDestEn: 'Logging Park',
  },
  CABLE_MAOKONG: {
    startCoord: [24.99596, 121.57629], endCoord: [24.96914, 121.58817],
    dir0Zh: '上山 · 往貓空站', dir1Zh: '下山 · 往動物園站', dir0Short: '往貓空', dir1Short: '返動物園',
    startDestZh: '動物園纜車站', startDestEn: 'Taipei Zoo', endDestZh: '貓空站', endDestEn: 'Maokong',
  },
  CABLE_SML: {
    startCoord: [23.85226, 120.93482], endCoord: [23.86015, 120.95094],
    dir0Zh: '去程 · 往九族端纜車站', dir1Zh: '回程 · 往日月潭端', dir0Short: '往九族', dir1Short: '返日月潭',
    startDestZh: '日月潭纜車站', startDestEn: 'Sun Moon Lake', endDestZh: '九族纜車站', endDestEn: 'Formosan Village',
  },
  CABLE_FORMOSAN: {
    startCoord: [23.86867, 120.94934], endCoord: [23.86071, 120.95124],
    dir0Zh: '上山 · 往觀山樓站', dir1Zh: '下山 · 往歡樂世界', dir0Short: '往觀山樓', dir1Short: '返歡樂世界',
    startDestZh: '歡樂世界站', startDestEn: 'Culture Plaza', endDestZh: '觀山樓站', endDestEn: 'Guanshanlou',
  },
  CABLE_WULAI: {
    startCoord: [24.84895, 121.55129], endCoord: [24.84597, 121.55316],
    dir0Zh: '上山 · 往雲仙樂園站', dir1Zh: '下山 · 往烏來纜車站', dir0Short: '往雲仙', dir1Short: '返烏來',
    startDestZh: '烏來纜車站', startDestEn: 'Wulai Gondola', endDestZh: '雲仙樂園站', endDestEn: 'Yun Hsien',
  },
  CABLE_OCEAN: {
    startCoord: [23.90112, 121.60267], endCoord: [23.90114, 121.59980],
    dir0Zh: '上山 · 往水晶城堡站', dir1Zh: '下山 · 往海洋廣場站', dir0Short: '往城堡', dir1Short: '返海洋廣場',
    startDestZh: '海洋廣場站', startDestEn: 'Ocean Plaza', endDestZh: '水晶城堡站', endDestEn: 'Crystal Castle',
  },
};

function metroOpForLine(lineCode) {
  if (lineCode === 'TPE_Y' || lineCode === 'TPE_LB' || lineCode === 'TPE_DLRT' || lineCode === 'TPE_KLRT') return 'NTMC';
  if (lineCode === 'KHH_LRT') return 'KLRT';
  if (lineCode.startsWith('TPE_')) return 'TRTC';
  if (lineCode === 'TY_AIR' || lineCode === 'TY_COM') return 'TYMC';
  if (lineCode.startsWith('KHH_')) return 'KRTC';
  return null;
}

function computeScheduleLiveSnippet(stops, stopIdx, nowMin, stnMap, delayMin = 0) {
  if (!Array.isArray(stops) || !stops.length) {
    return { livePhase: 'upcoming', liveAtZh: '', livePrevZh: '', liveNextZh: '', stopsAway: stopIdx };
  }
  const cleanNm = (sid) => String(stnMap?.[sid] || sid).replace(/車站$/, '');
  const firstDep = (stops[0]?.[2] ?? stops[0]?.[1] ?? 0) + delayMin;
  const lastArr = (stops[stops.length - 1]?.[1] ?? stops[stops.length - 1]?.[2] ?? 0) + delayMin;
  const effNow = nowMin < firstDep - 2 && nowMin + 1440 >= firstDep - 2 && nowMin + 1440 <= lastArr + 1
    ? nowMin + 1440
    : nowMin;

  if (effNow < firstDep - 2) {
    return {
      livePhase: 'upcoming',
      liveAtZh: '',
      livePrevZh: '',
      liveNextZh: cleanNm(stops[0][0]),
      stopsAway: stopIdx,
    };
  }
  if (effNow <= firstDep) {
    return {
      livePhase: 'dwelling',
      liveAtZh: cleanNm(stops[0][0]),
      livePrevZh: '',
      liveNextZh: stops.length > 1 ? cleanNm(stops[1][0]) : '',
      stopsAway: stopIdx,
    };
  }
  for (let i = 0; i < stops.length - 1; i++) {
    const aArr = stops[i][1] + delayMin;
    const aDep = (stops[i][2] ?? stops[i][1]) + delayMin;
    const bArr = stops[i + 1][1] + delayMin;
    if (effNow >= aArr - 0.15 && effNow <= aDep + 0.35) {
      return {
        livePhase: 'dwelling',
        liveAtZh: cleanNm(stops[i][0]),
        livePrevZh: i > 0 ? cleanNm(stops[i - 1][0]) : '',
        liveNextZh: cleanNm(stops[i + 1][0]),
        stopsAway: Math.max(0, stopIdx - i),
      };
    }
    if (effNow > aDep + 0.35 && effNow <= bArr) {
      return {
        livePhase: bArr - effNow <= 1.2 ? 'arriving' : 'enroute',
        liveAtZh: '',
        livePrevZh: cleanNm(stops[i][0]),
        liveNextZh: cleanNm(stops[i + 1][0]),
        stopsAway: Math.max(0, stopIdx - i),
      };
    }
  }
  return {
    livePhase: 'dwelling',
    liveAtZh: cleanNm(stops[stops.length - 1][0]),
    livePrevZh: stops.length >= 2 ? cleanNm(stops[stops.length - 2][0]) : '',
    liveNextZh: '',
    stopsAway: 0,
  };
}

function buildOfficialThsrDepartures(stn, nowMin, railSchedule) {
  const thsrTrains = railSchedule?.thsr;
  if (!Array.isArray(thsrTrains) || !thsrTrains.length) return null;
  const stnNorm = normalizeTwStationName(stn.name_zh);
  const stnMap = railSchedule.thsrStations || {};
  const matchingIds = new Set(
    Object.entries(stnMap)
      .filter(([, nm]) => normalizeTwStationName(nm) === stnNorm)
      .map(([sid]) => sid)
  );
  if (!matchingIds.size) return null;

  const byDir = { 0: [], 1: [] };
  const line = RAIL_LINE_BY_CODE.THSR;
  const lineColor = line.color;
  const lineTextColor = getRailTextColor(lineColor);
  thsrTrains.forEach((rec) => {
    const [trainNo, dir, startZh, endZh, serviceClass, stops] = rec;
    const stopIdx = stops.findIndex(([sid]) => matchingIds.has(sid));
    if (stopIdx === -1 || stopIdx === stops.length - 1) return;
    const depM = stops[stopIdx][2];
    let diff = depM - nowMin;
    if (diff < -2) diff += 1440;
    if (diff < -1 || diff > 360) return;
    const min = Math.max(0, Math.round(diff));
    const dKey = dir === 1 ? 1 : 0;
    const dLabel = dKey === 0 ? '南下' : '北上';
    const dZh = endZh || (dKey === 0 ? '左營' : '南港');
    const plat = resolveRailPlatform(stn.name_zh || stn.code, 'THSR', dKey, serviceClass || '標準車', trainNo, dLabel, dZh);
    const snippet = computeScheduleLiveSnippet(stops, stopIdx, nowMin, stnMap, 0);
    byDir[dKey].push({
      min,
      dirIdx: dKey,
      labelZh: min <= 1 ? '進站中' : `${min} 分鐘`,
      labelEn: min <= 1 ? 'Arriving' : `${min} min`,
      trainNo: `${trainNo}次`,
      rawTrainNo: trainNo,
      serviceClass: serviceClass || '標準車',
      dirLabel: dLabel,
      originZh: startZh || (dKey === 0 ? '南港' : '左營'),
      destZh: dZh,
      destEn: dKey === 0 ? 'Zuoying' : 'Nangang',
      arrTime: formatTaipeiHHMM(stops[stopIdx][1]),
      depTime: formatTaipeiHHMM(depM),
      delayMin: 0,
      hasLiveBoard: false,
      source: 'tdx_official',
      tag: `${serviceClass} · ${dLabel}`,
      stopsCount: stops.length,
      remainingStops: Math.max(1, stops.length - 1 - stopIdx),
      totalDurationMin: Math.max(1, (stops[stops.length - 1]?.[1] ?? depM) - (stops[0]?.[2] ?? depM)),
      lineCode: 'THSR',
      system: 'thsr',
      platform: plat.platform,
      trackShort: plat.short,
      platformNote: plat.note,
      lineColor,
      lineTextColor,
      ...snippet,
    });
  });

  const directions = [];
  if (byDir[0].length) {
    byDir[0].sort((a, b) => a.min - b.min);
    directions.push({ dest: '左營', dirLabel: '南下', dirIdx: 0, trains: byDir[0].slice(0, 8) });
  }
  if (byDir[1].length) {
    byDir[1].sort((a, b) => a.min - b.min);
    directions.push({ dest: '南港', dirLabel: '北上', dirIdx: 1, trains: byDir[1].slice(0, 8) });
  }
  if (!directions.length) return null;
  return {
    lineCode: 'THSR',
    system: 'thsr',
    lineZh: line.name_zh,
    lineEn: line.name_en,
    color: lineColor,
    textColor: lineTextColor,
    source: 'tdx_official',
    directions,
  };
}

function buildOfficialTraDepartures(stn, nowMin, railSchedule, traLiveBoard) {
  const traTrains = railSchedule?.tra;
  if (!Array.isArray(traTrains) || !traTrains.length) return null;
  const traMap = railSchedule.traStations || {};
  const matchingIds = new Set();
  if (stn.ref) {
    const rawRef = String(stn.ref).trim();
    const paddedRef = /^\d+$/.test(rawRef) ? rawRef.padStart(4, '0') : rawRef;
    if (traMap[rawRef]) matchingIds.add(rawRef);
    if (traMap[paddedRef]) matchingIds.add(paddedRef);
  }
  const stnNorm = normalizeTwStationName(stn.name_zh);
  Object.entries(traMap).forEach(([sid, nm]) => {
    if (normalizeTwStationName(nm) === stnNorm) matchingIds.add(sid);
  });
  if (!matchingIds.size) return null;

  const primaryTraLine = (stn.lines || []).find((lc) => lc.startsWith('TRA_')) || 'TRA_WEST';
  const line = RAIL_LINE_BY_CODE[primaryTraLine] || RAIL_LINE_BY_CODE.TRA_WEST;
  const lineColor = line.color;
  const lineTextColor = getRailTextColor(lineColor);

  const liveByNo = traLiveBoard?.byTrainNo || {};
  const byDir = { 0: [], 1: [] };
  traTrains.forEach((rec) => {
    const [trainNo, dir, typeZh, tripLine, startZh, endZh, stops] = rec;
    const stopIdx = stops.findIndex(([sid]) => matchingIds.has(sid));
    if (stopIdx === -1 || stopIdx === stops.length - 1) return;
    const schedDepM = stops[stopIdx][2];
    const liveInfo = liveByNo[trainNo];
    const delayMin = liveInfo ? liveInfo.delayMin || 0 : 0;
    const effDepM = schedDepM + delayMin;
    let diff = effDepM - nowMin;
    if (diff < -2) diff += 1440;
    if (diff < -1 || diff > 360) return;
    const min = Math.max(0, Math.round(diff));
    const dKey = dir === 1 ? 1 : 0;
    const tripLineTag = tripLine === 1 ? '山線' : tripLine === 2 ? '海線' : tripLine === 3 ? '成追線' : '';
    const dirLabel = dKey === 0 ? '順行' : '逆行';
    const plat = resolveRailPlatform(stn.name_zh || stn.code, primaryTraLine, dKey, typeZh || '區間車', trainNo, dirLabel, endZh || '');
    const snippet = computeScheduleLiveSnippet(stops, stopIdx, nowMin, traMap, delayMin);
    byDir[dKey].push({
      min,
      dirIdx: dKey,
      labelZh: min <= 1 ? '進站中' : `${min} 分鐘`,
      labelEn: min <= 1 ? 'Arriving' : `${min} min`,
      trainNo: `${trainNo}次`,
      rawTrainNo: trainNo,
      serviceClass: typeZh || '區間車',
      tripLineTag,
      dirLabel,
      originZh: startZh || '',
      destZh: endZh || '',
      destEn: endZh || '',
      arrTime: formatTaipeiHHMM(stops[stopIdx][1]),
      depTime: formatTaipeiHHMM(schedDepM),
      delayMin,
      hasLiveBoard: Boolean(liveInfo),
      source: liveInfo ? 'tdx_live' : 'tdx_official',
      tag: `${typeZh}${tripLineTag ? ` · ${tripLineTag}` : ''}`,
      stopsCount: stops.length,
      remainingStops: Math.max(1, stops.length - 1 - stopIdx),
      totalDurationMin: Math.max(1, (stops[stops.length - 1]?.[1] ?? schedDepM) - (stops[0]?.[2] ?? schedDepM)),
      lineCode: primaryTraLine,
      system: 'tra',
      platform: plat.platform,
      trackShort: plat.short,
      platformNote: plat.note,
      lineColor,
      lineTextColor,
      ...snippet,
    });
  });

  const directions = [];
  if (byDir[0].length) {
    byDir[0].sort((a, b) => a.min - b.min);
    directions.push({ dest: byDir[0][0].destZh, dirLabel: '順行', dirIdx: 0, trains: byDir[0].slice(0, 8) });
  }
  if (byDir[1].length) {
    byDir[1].sort((a, b) => a.min - b.min);
    directions.push({ dest: byDir[1][0].destZh, dirLabel: '逆行', dirIdx: 1, trains: byDir[1].slice(0, 8) });
  }
  if (!directions.length) return null;

  return {
    lineCode: primaryTraLine,
    system: 'tra',
    lineZh: line.name_zh,
    lineEn: line.name_en,
    color: lineColor,
    textColor: lineTextColor,
    source: Object.keys(liveByNo).length ? 'tdx_live' : 'tdx_official',
    directions,
  };
}

/**
 * Estimates live upcoming departures for ANY of the 512+ Taiwan rail stations
 * combining official TDX daily THSR/TRA timetables + live TRA/Metro LiveBoards + schedule fallback.
 */
export function estimateLiveRailDepartures(stationOrCode, now = new Date(), railTracks = null, liveOpts = {}) {
  const stn = findStationByCode(stationOrCode, railTracks);
  if (!stn) return [];
  const twHour = (now.getUTCHours() + 8) % 24;
  const twMin = now.getUTCMinutes();
  const nowMin = twHour * 60 + twMin;
  const isNightClosed = twHour >= 0 && twHour < 5;
  const isPeak = (twHour >= 7 && twHour <= 9) || (twHour >= 17 && twHour <= 19);

  const lineCodes = stn.lines?.length
    ? stn.lines
    : [SYSTEM_FALLBACK_LINE[stn.system]].filter(Boolean);

  const { railSchedule, traLiveBoard, metroLiveBoards } = liveOpts || {};
  const groups = [];
  let officialTraAdded = false;

  lineCodes.forEach((lineCode) => {
    const line = RAIL_LINE_BY_CODE[lineCode];
    if (!line) return;

    if (line.system === 'thsr') {
      const offThsr = buildOfficialThsrDepartures(stn, nowMin, railSchedule);
      if (offThsr) {
        groups.push(offThsr);
        return;
      }
    }

    if (line.system === 'tra') {
      if (officialTraAdded) return;
      const offTra = buildOfficialTraDepartures(stn, nowMin, railSchedule, traLiveBoard);
      if (offTra) {
        officialTraAdded = true;
        groups.push(offTra);
        return;
      }
    }

    const realStopsCount =
      Math.max(
        line.stations?.length || 0,
        (railTracks?.stations || []).filter((s) => (s.lines || []).includes(lineCode)).length
      ) || 14;

    const buildOrientedNamesForDir = (dIdx, peakExtended = true) => {
      const meta = LINE_DIRECTION_META[lineCode];
      let baseList = [];
      const osmPool = (railTracks?.stations || []).filter((s) => (s.lines || []).includes(lineCode));
      const rawSeg = railTracks?.lines?.[lineCode]?.lines?.[0];
      if (lineCode === 'TY_AIR') {
        const aNum = (s) => {
          const m = String(s.ref || s.code || '').match(/A(\d+)/i);
          return m ? parseInt(m[1], 10) : 99;
        };
        const poolSrc = osmPool.length >= 2
          ? osmPool
          : (line.stations || []).map((sc) => RAIL_STATIONS[sc]).filter(Boolean);
        baseList = [...poolSrc]
          .filter((s) => peakExtended || aNum(s) <= 13)
          .sort((a, b) => aNum(a) - aNum(b))
          .map((s) => String(s.name_zh || s.code).replace(/車站$/, ''));
      } else if (osmPool.length >= (line.stations?.length || 0) && Array.isArray(rawSeg) && rawSeg.length >= 2) {
        let segOrdered = rawSeg;
        if (meta && haversineKmApprox(meta.startCoord, meta.endCoord) > 0.4) {
          const dDirect = haversineKmApprox(rawSeg[0], meta.startCoord) + haversineKmApprox(rawSeg[rawSeg.length - 1], meta.endCoord);
          const dRev = haversineKmApprox(rawSeg[rawSeg.length - 1], meta.startCoord) + haversineKmApprox(rawSeg[0], meta.endCoord);
          if (dRev < dDirect) segOrdered = [...rawSeg].reverse();
        }
        baseList = osmPool
          .map((s) => {
            let bestI = 0;
            let bestD = Infinity;
            for (let i = 0; i < segOrdered.length; i++) {
              const d = (s.lat - segOrdered[i][0]) ** 2 + (s.lng - segOrdered[i][1]) ** 2;
              if (d < bestD) { bestD = d; bestI = i; }
            }
            return { name: String(s.name_zh || s.code).replace(/車站$/, ''), bestI };
          })
          .sort((a, b) => a.bestI - b.bestI)
          .map((x) => x.name);
      } else {
        baseList = (line.stations || [])
          .map((sc) => RAIL_STATIONS[sc]?.name_zh || sc)
          .filter(Boolean);
      }
      if (dIdx === 1 && baseList.length >= 2) baseList = [...baseList].reverse();
      return baseList;
    };

    const haversineKmApprox = (c1, c2) => {
      if (!c1 || !c2) return 0;
      return Math.hypot((c1[0] - c2[0]) * 111, (c1[1] - c2[1]) * 101.7);
    };

    const estimateMetroLiveSnippet = (dIdx, etaMinVal, peakExtended = true) => {
      if (etaMinVal === null || etaMinVal === undefined) {
        return { livePhase: 'upcoming', liveAtZh: '', livePrevZh: '', liveNextZh: '', stopsAway: null };
      }
      const dirList = buildOrientedNamesForDir(dIdx, peakExtended);
      if (dirList.length < 2) {
        return { livePhase: etaMinVal <= 1 ? 'arriving' : 'enroute', liveAtZh: '', livePrevZh: '', liveNextZh: '', stopsAway: null };
      }
      const stnNorm = normalizeTwStationName(stn.name_zh);
      let posIdx = dirList.findIndex((nm) => normalizeTwStationName(nm) === stnNorm);
      if (posIdx === -1 && stnNorm.length >= 2) {
        posIdx = dirList.findIndex((nm) => {
          const n2 = normalizeTwStationName(nm);
          return n2.includes(stnNorm) || stnNorm.includes(n2);
        });
      }
      if (posIdx === -1) posIdx = Math.floor(dirList.length / 2);

      if (etaMinVal <= 1) {
        return {
          livePhase: 'arriving',
          liveAtZh: '',
          livePrevZh: posIdx > 0 ? dirList[posIdx - 1] : '',
          liveNextZh: dirList[posIdx] || stn.name_zh,
          stopsAway: posIdx > 0 ? 1 : 0,
        };
      }
      if (posIdx === 0) {
        return {
          livePhase: 'upcoming',
          liveAtZh: '',
          livePrevZh: '',
          liveNextZh: dirList[0] || stn.name_zh,
          stopsAway: 0,
        };
      }
      const avgHop = lineCode === 'TY_AIR' ? 6 : line.system === 'ty_mrt' ? 3.5 : 2;
      const stepsBack = Math.max(1, Math.round(etaMinVal / avgHop));
      if (stepsBack > posIdx) {
        return {
          livePhase: 'upcoming',
          liveAtZh: '',
          livePrevZh: '',
          liveNextZh: dirList[0] || '',
          stopsAway: posIdx,
        };
      }
      const nextI = Math.max(1, posIdx - stepsBack + 1);
      const prevI = Math.max(0, nextI - 1);
      return {
        livePhase: 'enroute',
        liveAtZh: '',
        livePrevZh: dirList[prevI] || '',
        liveNextZh: dirList[nextI] || '',
        stopsAway: Math.max(1, posIdx - prevI),
      };
    };

    // Check official Metro LiveBoard for TRTC / TYMC / NTMC / KRTC / KLRT
    const op = metroOpForLine(lineCode);
    const metroBoard = op ? metroLiveBoards?.[op] : null;
    if (metroBoard?.byStationId) {
      const sidCandidates = [
        stn.ref,
        String(stn.code || '').replace(/^(TPE_MRT_|TY_MRT_|KHH_MRT_|LRT_|MRT_|TY_|KHH_)/, ''),
      ].filter(Boolean);
      let rows = [];
      for (const sid of sidCandidates) {
        if (Array.isArray(metroBoard.byStationId[sid]) && metroBoard.byStationId[sid].length) {
          rows = metroBoard.byStationId[sid];
          break;
        }
      }
      if (rows.length) {
        const lineShort = lineCode
          .replace('TPE_', '')
          .replace('KHH_', '')
          .replace('TY_AIR', 'A直')
          .replace('TY_COM', 'A普')
          .replace('_LRT', '');
        const matchingRows = rows.filter(
          (r) => !r.lineId || lineShort.startsWith(r.lineId) || r.lineId === lineShort || lineCode.endsWith(r.lineId)
        );
        const usable = matchingRows.length ? matchingRows : rows;
        const groupedByDest = new Map();
        const lineTextColor = getRailTextColor(line.color);
        usable.forEach((r, ri) => {
          const dZh = r.destZh || r.headsign.replace(/^往/, '') || '終點站';
          const est = r.estMin ?? 3;
          const runNum = `${lineShort}-${String(101 + ((twHour * 13 + ri * 4 + est) % 88)).padStart(3, '0')}次`;
          const meta = LINE_DIRECTION_META[lineCode];
          const isRev = meta && normalizeTwStationName(dZh).includes(normalizeTwStationName(meta.startDestZh.split('/')[0]));
          const dIdx = isRev ? 1 : 0;
          const isTyPeakExtRow = lineCode === 'TY_AIR' && /環北|高鐵桃園|A18|A21/.test(dZh);
          const dLabel = isRev
            ? meta.dir1Zh
            : isTyPeakExtRow
              ? '南下 · 延駛環北(A21)'
              : meta?.dir0Zh || '運行';
          const svcClass =
            lineCode === 'TY_AIR'
              ? isTyPeakExtRow
                ? '延駛直達車'
                : '直達車'
              : lineCode === 'TY_COM'
                ? '普通車'
                : line.system === 'lrt'
                  ? '輕軌列車'
                  : '一般列車';
          const plat = resolveRailPlatform(stn.name_zh || stn.code, lineCode, dIdx, svcClass, runNum, dLabel, dZh);
          const snippet = estimateMetroLiveSnippet(dIdx, est, isTyPeakExtRow);
          const entry = {
            min: est,
            dirIdx: dIdx,
            labelZh: est <= 1 ? '進站中' : `${est} 分鐘`,
            labelEn: est <= 1 ? 'Arriving' : `${est} min`,
            trainNo: runNum,
            rawTrainNo: runNum.replace(/次$/, ''),
            serviceClass: svcClass,
            dirLabel: dLabel,
            originZh: isRev ? (isTyPeakExtRow ? 'A21 環北' : meta?.endDestZh) : meta?.startDestZh,
            destZh: dZh,
            destEn: dZh,
            depTime: formatTaipeiHHMM(nowMin + est),
            delayMin: 0,
            hasLiveBoard: true,
            source: 'tdx_live',
            tag: dLabel,
            stopsCount: lineCode === 'TY_AIR' ? (isTyPeakExtRow ? 7 : 5) : realStopsCount,
            lineCode: line.code,
            system: line.system,
            platform: plat.platform,
            trackShort: plat.short,
            platformNote: plat.note,
            lineColor: line.color,
            lineTextColor,
            ...snippet,
          };
          const gKey = `${dIdx}::${dLabel}::${dZh}`;
          if (!groupedByDest.has(gKey)) groupedByDest.set(gKey, { dest: dZh, dirLabel: dLabel, dirIdx: dIdx, trains: [] });
          groupedByDest.get(gKey).trains.push(entry);
        });
        if (groupedByDest.size) {
          const directions = Array.from(groupedByDest.values()).map((g) => ({
            ...g,
            trains: g.trains.sort((a, b) => a.min - b.min).slice(0, 3),
          }));
          groups.push({
            lineCode: line.code,
            system: line.system,
            lineZh: line.name_zh,
            lineEn: line.name_en,
            color: line.color,
            textColor: lineTextColor,
            source: 'tdx_live',
            directions,
          });
          return;
        }
      }
    }

    // Official Taoyuan Airport MRT scraped station timetable (A1-A22 weekday / holiday)
    const tyStationsMap = railSchedule?.tyMrt?.stations;
    if (line.system === 'ty_mrt' && tyStationsMap) {
      const tyMatch = String(stn.ref || stn.code || stn.name_zh || '').toUpperCase().match(/(A14A|A\d{1,2})/);
      const tyKey = tyMatch ? tyMatch[1] : '';
      const tyRec = tyKey ? tyStationsMap[tyKey] : null;
      if (tyRec) {
        const twDt = new Date(now.getTime() + 8 * 3600000);
        const dow = twDt.getUTCDay();
        const isHol = dow === 0 || dow === 6;
        const allRows = (isHol && Array.isArray(tyRec.hd)) ? tyRec.hd : tyRec.wd || [];
        const matchRows = allRows.filter(([, , kind]) =>
          lineCode === 'TY_AIR' ? kind === 1 || kind === 2 : kind === 3 || kind === 4 || kind === 5
        );
        if (!matchRows.length) return;
        const lineTextColor = getRailTextColor(line.color);
        const dirs = [];
        [0, 1].forEach((dIdx) => {
          const dRows = matchRows
            .filter(([, d]) => d === dIdx)
            .slice()
            .sort((a, b) => a[0] - b[0]);
          if (!dRows.length) return;
          const upRows = isNightClosed ? [] : dRows.filter(([depM]) => depM >= nowMin - 1).slice(0, 3);
          const pick = upRows.length
            ? upRows.map((r, k) => ({ row: r, wrapDay: false, k }))
            : dRows.slice(0, 2).map((r, k) => ({ row: r, wrapDay: true, k }));
          const trains = pick.map(({ row: [depM, , kind], wrapDay, k }) => {
            const diffMin = wrapDay ? depM + 1440 - nowMin : Math.max(0, depM - nowMin);
            const svc =
              kind === 1 ? '直達車' : kind === 2 ? '延駛直達車' : kind === 4 ? '機場區間車' : kind === 5 ? '跳站普通車' : '普通車';
            const isPeakExt = kind === 2;
            const dLbl =
              dIdx === 1
                ? '北上 · 往台北(A1)'
                : kind === 1 || kind === 4
                  ? '南下 · 往機場二航(A13)'
                  : kind === 2
                    ? '南下 · 延駛環北(A21)'
                    : '南下 · 往中壢老街溪(A22)';
            const destZh =
              dIdx === 1
                ? 'A1 台北車站'
                : kind === 1 || kind === 4
                  ? 'A13 機場第二航廈'
                  : kind === 2
                    ? 'A21 環北'
                    : 'A22 老街溪';
            const destEn =
              dIdx === 1
                ? 'A1 Taipei Main'
                : kind === 1 || kind === 4
                  ? 'Airport Terminal 2'
                  : kind === 2
                    ? 'A21 Huanbei'
                    : 'A22 Laojie River';
            const originZh =
              dIdx === 1
                ? kind === 1 || kind === 4
                  ? 'A13 機場第二航廈'
                  : kind === 2
                    ? 'A21 環北'
                    : 'A22 老街溪'
                : 'A1 台北車站';
            const trainNo = `${lineCode === 'TY_AIR' ? 'A直' : 'A普'}-${String(100 + k * 2 + (Math.floor(depM / 5) % 80) + dIdx).padStart(3, '0')}次`;
            const plat = resolveRailPlatform(stn.name_zh || stn.code, lineCode, dIdx, svc, trainNo, dLbl, destZh);
            const snippet = estimateMetroLiveSnippet(dIdx, diffMin, lineCode === 'TY_AIR' ? isPeakExt : true);
            const depStr = formatTaipeiHHMM(depM);
            return {
              min: isNightClosed ? null : diffMin,
              dirIdx: dIdx,
              labelZh: isNightClosed
                ? `收班時段 (首班 ${depStr})`
                : wrapDay
                  ? `明日首班 ${depStr}`
                  : diffMin <= 1
                    ? '進站中'
                    : `${diffMin} 分鐘`,
              labelEn: isNightClosed ? `Closed (First ${depStr})` : diffMin <= 1 ? 'Arriving' : `${diffMin} min`,
              trainNo,
              rawTrainNo: trainNo.replace(/次$/, ''),
              serviceClass: svc,
              dirLabel: dLbl,
              originZh,
              destZh,
              destEn,
              depTime: depStr,
              schedDepM: depM,
              delayMin: 0,
              hasLiveBoard: false,
              isOfficial: true,
              source: 'tymetro_official',
              tag: dLbl,
              stopsCount: kind === 1 ? 5 : kind === 2 ? 7 : kind === 4 ? 13 : 22,
              lineCode: line.code,
              system: line.system,
              platform: plat.platform,
              trackShort: plat.short,
              platformNote: plat.note,
              lineColor: line.color,
              lineTextColor,
              ...snippet,
            };
          });
          dirs.push({
            dest: trains[0].destZh,
            dirLabel: trains[0].dirLabel,
            dirIdx: dIdx,
            trains,
          });
        });
        if (dirs.length) {
          groups.push({
            lineCode: line.code,
            system: line.system,
            lineZh: line.name_zh,
            lineEn: line.name_en,
            color: line.color,
            textColor: lineTextColor,
            source: 'tymetro_official',
            directions: dirs,
          });
          return;
        }
      }
    }

    // Fallback: synchronized timetable with realistic odd/even train numbers, classes, & clock HH:MM
    const strHash = (str) => {
      const s = String(str || '');
      let h = 2166136261;
      for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return h >>> 0;
    };
    const meta = LINE_DIRECTION_META[lineCode];
    const idx = line.stations.indexOf(stn.code);
    const hw = isNightClosed
      ? null
      : Math.max(3, Math.round(line.headwayMin * (isPeak ? 0.85 : 1.15)));
    const stnKey = String(stn.code || stn.name_zh || 'X');
    const stnLineHash = strHash(`${stnKey}:${lineCode}`);
    const lineHash = strHash(lineCode);
    const seed = hw ? (stnLineHash + twMin) % hw : 0;
    const lineTag = lineCode
      .replace('TPE_', '')
      .replace('KHH_', '')
      .replace('TY_AIR', 'A直')
      .replace('TY_COM', 'A普')
      .replace('AFR_', '林鐵')
      .replace('TSR_', '糖鐵')
      .replace('CABLE_', '纜車');
    const lineTextColor = getRailTextColor(line.color);
    const tyNumMatch = String(stn.ref || stn.code || '').match(/A(\d+)/i);
    const tyANum = line.system === 'ty_mrt' && tyNumMatch ? parseInt(tyNumMatch[1], 10) : null;
    if (lineCode === 'TY_AIR' && tyANum === 22) return;

    const makeTrains = (destCodeOrLabel, dirLabel, dirIdx) => {
      const destObj = typeof destCodeOrLabel === 'object' ? destCodeOrLabel : null;
      const baseDestZh = destObj ? destObj.zh : RAIL_STATIONS[destCodeOrLabel]?.name_zh || destCodeOrLabel;
      const baseDestEn = destObj ? destObj.en : RAIL_STATIONS[destCodeOrLabel]?.name_en || destCodeOrLabel;
      if (isNightClosed) {
        const plat = resolveRailPlatform(stn.name_zh || stn.code, lineCode, dirIdx, '首班車', '001', dirLabel, baseDestZh);
        return [{
          min: null,
          dirIdx,
          labelZh: '收班時段 (首班 06:00)',
          labelEn: 'Closed (First 06:00)',
          trainNo: '--',
          rawTrainNo: '',
          serviceClass: '營運休息',
          dirLabel,
          destZh: baseDestZh,
          destEn: baseDestEn,
          depTime: '06:00',
          delayMin: 0,
          source: 'estimated',
          tag: dirLabel,
          stopsCount: realStopsCount,
          lineCode: line.code,
          system: line.system,
          platform: plat.platform,
          trackShort: plat.short,
          platformNote: plat.note,
          lineColor: line.color,
          lineTextColor,
        }];
      }
      const dirShift = dirIdx === 0 ? 0 : Math.max(1, Math.floor(hw / 2) + (lineHash % 2));
      const m1 = ((hw - seed + dirShift) % hw) || hw;
      const m2 = m1 + hw;
      const m3 = m2 + hw;
      return [m1, m2, m3].map((m, k) => {
        const baseSeq = twHour * 4 + (idx >= 0 ? idx : (strHash(stnKey) % 19) + 1) + (lineHash % 23) + k;
        let trainNo;
        let serviceClass;
        let effDestZh = baseDestZh;
        let effDestEn = baseDestEn;
        let effDirLabel = dirLabel;
        let effOriginZh = dirIdx === 0 ? meta?.startDestZh || '' : meta?.endDestZh || '';
        let effStopsCount = realStopsCount;
        let tyPeakExtFlag = false;

        if (line.system === 'thsr') {
          const isDir = k % 2 === 0;
          const num = 600 + ((baseSeq * 2) % 90) + (dirIdx === 0 ? 1 : 0);
          trainNo = `${String(num).padStart(4, '0')}次`;
          serviceClass = isDir ? '直達車' : '標準車';
        } else if (line.system === 'tra') {
          const classes = ['區間車', '區間快', '自強(3000)'];
          serviceClass = classes[k % classes.length];
          const num = (k === 2 ? 400 : 1100) + ((baseSeq * 2) % 80) + (dirIdx === 0 ? 2 : 1);
          trainNo = `${num}次`;
        } else if (lineCode === 'TY_AIR') {
          const forceExt =
            (dirIdx === 0 && (tyANum === 13 || tyANum === 18)) ||
            (dirIdx === 1 && (tyANum === 18 || tyANum === 21));
          tyPeakExtFlag = forceExt || k % 3 === 2;
          serviceClass = tyPeakExtFlag ? '延駛直達車' : '直達車';
          effStopsCount = tyPeakExtFlag ? 7 : 5;
          if (dirIdx === 0) {
            effOriginZh = 'A1 台北車站';
            if (tyPeakExtFlag) {
              effDestZh = meta?.peakEndDestZh || 'A21 環北';
              effDestEn = meta?.peakEndDestEn || 'A21 Huanbei';
              effDirLabel = '南下 · 延駛環北(A21)';
            } else {
              effDestZh = 'A13 機場第二航廈';
              effDestEn = 'Airport Terminal 2';
              effDirLabel = '南下 · 往機場二航(A13)';
            }
          } else {
            effOriginZh = tyPeakExtFlag ? 'A21 環北' : 'A13 機場第二航廈';
            effDestZh = 'A1 台北車站';
            effDestEn = 'A1 Taipei Main';
            effDirLabel = '北上 · 往台北(A1)';
          }
          const num = 200 + ((baseSeq * 2) % 88) + dirIdx;
          trainNo = `A直-${num}次`;
        } else if (lineCode === 'TY_COM') {
          serviceClass = '普通車';
          const num = 100 + ((baseSeq * 2) % 88) + dirIdx;
          trainNo = `A普-${num}次`;
        } else if (line.system === 'scenic_rail') {
          serviceClass = '觀光列車';
          const num = 10 + ((baseSeq + k) % 40) + dirIdx;
          trainNo = `${lineTag}-${num}號`;
        } else if (line.system === 'cable_car') {
          serviceClass = '空中纜車';
          const num = 1 + ((k + dirIdx * 2) % 24);
          trainNo = `${lineTag}-${String(num).padStart(2, '0')}號`;
        } else if (line.system === 'lrt') {
          serviceClass = '輕軌列車';
          const num = 10 + ((baseSeq * 2) % 70) + dirIdx;
          trainNo = `${lineTag}-${String(num).padStart(2, '0')}次`;
        } else {
          serviceClass = '一般列車';
          const num = 100 + ((baseSeq * 2) % 88) + dirIdx;
          trainNo = `${lineTag}-${num}次`;
        }
        const plat = resolveRailPlatform(stn.name_zh || stn.code, lineCode, dirIdx, serviceClass, trainNo, effDirLabel, effDestZh);
        const snippet = estimateMetroLiveSnippet(dirIdx, m, lineCode === 'TY_AIR' ? tyPeakExtFlag : true);
        return {
          min: m,
          dirIdx,
          labelZh: m <= 1 ? '進站中' : `${m} 分鐘`,
          labelEn: m <= 1 ? 'Arriving' : `${m} min`,
          trainNo,
          rawTrainNo: trainNo.replace(/[次號]$/, ''),
          serviceClass,
          dirLabel: effDirLabel,
          originZh: effOriginZh,
          destZh: effDestZh,
          destEn: effDestEn,
          depTime: formatTaipeiHHMM(nowMin + m),
          delayMin: 0,
          hasLiveBoard: false,
          source: 'estimated',
          tag: effDirLabel,
          stopsCount: effStopsCount,
          lineCode: line.code,
          system: line.system,
          platform: plat.platform,
          trackShort: plat.short,
          platformNote: plat.note,
          lineColor: line.color,
          lineTextColor,
          ...snippet,
        };
      });
    };

    const branchOverride = BRANCH_TERMINI_OVERRIDES[lineCode];
    const startDest = branchOverride
      ? branchOverride[0]
      : meta
        ? { zh: meta.startDestZh, en: meta.startDestEn }
        : line.stations[0];
    const endDest = branchOverride
      ? branchOverride[1]
      : meta
        ? { zh: meta.endDestZh, en: meta.endDestEn }
        : line.stations[line.stations.length - 1];
    const dir1Lbl = meta?.dir1Zh || '北上 / 逆行';
    const dir0Lbl = meta?.dir0Zh || '南下 / 順行';

    const distMApprox = (c1, c2) => {
      if (!c1 || !c2) return Infinity;
      return Math.hypot((c1[0] - c2[0]) * 110574, (c1[1] - c2[1]) * 101750);
    };
    const isLoopLine = lineCode === 'KHH_LRT' || lineCode === 'TIANSONGPI';
    const atStart = !isLoopLine && meta?.startCoord && Number.isFinite(stn.lat)
      ? distMApprox([stn.lat, stn.lng], meta.startCoord) < 320
      : false;
    const atEnd = !isLoopLine && meta?.endCoord && Number.isFinite(stn.lat)
      ? distMApprox([stn.lat, stn.lng], meta.endCoord) < 320
      : false;

    const dirs = [];
    if (lineCode === 'TY_AIR') {
      const tyAtStart = tyANum === 1 || atStart;
      const tyAtEnd = tyANum === 21 || distMApprox([stn.lat, stn.lng], [24.96717, 121.2208]) < 320;
      if (!tyAtEnd) {
        const isA13OrA18 = tyANum === 13 || tyANum === 18;
        const southDest = isA13OrA18 ? { zh: meta?.peakEndDestZh || 'A21 環北', en: 'A21 Huanbei' } : endDest;
        const southLbl = isA13OrA18 ? '南下 · 延駛環北(A21)' : dir0Lbl;
        dirs.push({ dest: southDest.zh, dirLabel: southLbl, dirIdx: 0, trains: makeTrains(southDest, southLbl, 0) });
      }
      if (!tyAtStart) {
        dirs.push({ dest: startDest.zh, dirLabel: dir1Lbl, dirIdx: 1, trains: makeTrains(startDest, dir1Lbl, 1) });
      }
    } else if (branchOverride) {
      dirs.push({ dest: endDest.zh, dirLabel: dir0Lbl, dirIdx: 0, trains: makeTrains(endDest, dir0Lbl, 0) });
      dirs.push({ dest: startDest.zh, dirLabel: dir1Lbl, dirIdx: 1, trains: makeTrains(startDest, dir1Lbl, 1) });
    } else if (idx === -1) {
      if (!atEnd) {
        dirs.push({ dest: endDest.zh, dirLabel: dir0Lbl, dirIdx: 0, trains: makeTrains(endDest, dir0Lbl, 0) });
      }
      if (!atStart) {
        dirs.push({ dest: startDest.zh, dirLabel: dir1Lbl, dirIdx: 1, trains: makeTrains(startDest, dir1Lbl, 1) });
      }
      if (!dirs.length) {
        dirs.push({ dest: endDest.zh, dirLabel: dir0Lbl, dirIdx: 0, trains: makeTrains(endDest, dir0Lbl, 0) });
        dirs.push({ dest: startDest.zh, dirLabel: dir1Lbl, dirIdx: 1, trains: makeTrains(startDest, dir1Lbl, 1) });
      }
    } else {
      if (idx < line.stations.length - 1) {
        dirs.push({ dest: endDest.zh, dirLabel: dir0Lbl, dirIdx: 0, trains: makeTrains(endDest, dir0Lbl, 0) });
      }
      if (idx > 0) {
        dirs.push({ dest: startDest.zh, dirLabel: dir1Lbl, dirIdx: 1, trains: makeTrains(startDest, dir1Lbl, 1) });
      }
    }

    groups.push({
      lineCode: line.code,
      system: line.system,
      lineZh: line.name_zh,
      lineEn: line.name_en,
      color: line.color,
      textColor: lineTextColor,
      source: 'estimated',
      directions: dirs,
    });
  });

  return groups;
}
