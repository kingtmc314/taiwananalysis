import {
  LINE_DIRECTION_META,
  RAIL_LINE_BY_CODE,
  RAIL_STATION_LIST,
  RAIL_STATIONS,
  formatTaipeiHHMM,
  getThsrFareNt,
  normalizeTwStationName,
} from '../data/twRailData';
import { RAIL_LINE_SHORT, getRailTextColor, resolveRailPlatform } from './railPlatform';
import { haversineKm } from './metrics';
import { resolveStopDwellWindow } from './twVehicleEstimator';

export const THSR_STATION_META = {
  '01': {
    code: '01',
    thsrIdx: 0,
    stationCode: 'THSR_NAG',
    nameZh: '南港',
    km: 0.0,
    structureZh: '地下3F · 島式月台 3座6股 (1A–3B)',
    platformLayoutZh: '1A/1B–2A/2B 南下/北上待避調度、3A/3B 始發終點',
    facilitiesZh: '三鐵共構(高鐵/台鐵/北捷板南線)、CITYLINK商場、超商、哺集乳室、無障礙電梯',
  },
  '02': {
    code: '02',
    thsrIdx: 1,
    stationCode: 'THSR_TPE',
    nameZh: '台北',
    km: 9.4,
    structureZh: '地下4F · 島式月台 2座4股 (1A–2B)',
    platformLayoutZh: '第1月台(1A/1B)主要南下往左營、第2月台(2A/2B)主要北上往南港',
    facilitiesZh: '五鐵共構(高鐵/台鐵/北捷紅藍綠線/機捷A1)、台北轉運站、多語售票與旅客中心',
  },
  '03': {
    code: '03',
    thsrIdx: 2,
    stationCode: 'THSR_BNQ',
    nameZh: '板橋',
    km: 16.4,
    structureZh: '地下2F/3F · 疊式島式月台 2座4股 (1A–2B)',
    platformLayoutZh: '第1月台(1A/1B) 南下往左營、第2月台(2A/2B) 北上往南港（B2 貫通台鐵/板南線）',
    facilitiesZh: '四鐵共構(高鐵/台鐵/北捷板南/新北環狀)、板橋轉運站、大遠百連通道、電梯',
  },
  '04': {
    code: '04',
    thsrIdx: 3,
    stationCode: 'THSR_TYN',
    nameZh: '桃園',
    km: 45.6,
    structureZh: '地下2F · 側式月台 2座4股 + 中央2股通過線 (1–2月台)',
    platformLayoutZh: '第1月台(1月台) 南下往台中/左營、第2月台(2月台) 北上往台北/南港（正線中央2股通過軌）',
    facilitiesZh: '機場捷運A18直通桃園機場、華泰名品城連通、高鐵快捷公車、大型停車場與租車櫃台',
  },
  '05': {
    code: '05',
    thsrIdx: 4,
    stationCode: 'THSR_HSZ',
    nameZh: '新竹',
    km: 75.5,
    structureZh: '高架3F · 側式月台 2座2股 (1–2月台)',
    platformLayoutZh: '第1月台(1月台) 南下往台中/左營、第2月台(2月台) 北上往桃園/南港',
    facilitiesZh: '空橋直通台鐵六家站(進新竹市區)、竹科巡迴巴士、便利商店、哺集乳室與電梯',
  },
  '06': {
    code: '06',
    thsrIdx: 5,
    stationCode: 'THSR_MIA',
    nameZh: '苗栗',
    km: 108.2,
    structureZh: '高架3F · 側式月台 2座2股 (1–2月台)',
    platformLayoutZh: '第1月台(1月台) 南下往台中/左營、第2月台(2月台) 北上往新竹/台北/南港',
    facilitiesZh: '鄰近台鐵豐富站(步行約3分)、高鐵快捷公車往竹南/後龍/市區、無障礙電梯、哺乳室',
  },
  '07': {
    code: '07',
    thsrIdx: 6,
    stationCode: 'THSR_TXG',
    nameZh: '台中',
    km: 169.0,
    structureZh: '高架3F · 島式月台 2座4股 (1A–2B)',
    platformLayoutZh: '1A/1B 南下往嘉義/台南/左營、2A/2B 北上往苗栗/台北/南港',
    facilitiesZh: '三鐵共構(高鐵/台鐵新烏日/中捷綠線)、租車中心、商店街、國道與台灣好行轉運站',
  },
  '08': {
    code: '08',
    thsrIdx: 7,
    stationCode: 'THSR_CHH',
    nameZh: '彰化',
    km: 197.2,
    structureZh: '高架3F · 側式月台 2座4股 + 中央2股通過線 (1–2月台)',
    platformLayoutZh: '第1月台 南下往嘉義/左營、第2月台 北上往台中/南港（正線中央2股通過軌）',
    facilitiesZh: '花海意象綠建築站體、高鐵快捷公車往員林/田中台鐵、大型停車場與租車服務',
  },
  '09': {
    code: '09',
    thsrIdx: 8,
    stationCode: 'THSR_YUL',
    nameZh: '雲林',
    km: 221.8,
    structureZh: '高架3F · 側式月台 2座2股 (1–2月台)',
    platformLayoutZh: '第1月台 南下往嘉義/左營、第2月台 北上往台中/南港',
    facilitiesZh: '高鐵快捷公車往虎尾/斗六車站/雲林科技園區、超商與無障礙設施',
  },
  '10': {
    code: '10',
    thsrIdx: 9,
    stationCode: 'THSR_CHY',
    nameZh: '嘉義',
    km: 254.9,
    structureZh: '高架3F · 側式月台 2座2股 (1–2月台)',
    platformLayoutZh: '第1月台 南下往台南/左營、第2月台 北上往台中/南港',
    facilitiesZh: '嘉義BRT公車捷運專用道直達嘉義台鐵站及故宮南院、台灣好行阿里山線轉乘',
  },
  '11': {
    code: '11',
    thsrIdx: 10,
    stationCode: 'THSR_TNN',
    nameZh: '台南',
    km: 317.2,
    structureZh: '高架3F · 側式月台 2座2股 (1–2月台)',
    platformLayoutZh: '第1月台 南下往左營、第2月台 北上往嘉義/台中/南港',
    facilitiesZh: '連通道直達台鐵沙崙站(22分鐘進台南火車站)、MITSUI OUTLET PARK、大臺南會展中心',
  },
  '12': {
    code: '12',
    thsrIdx: 11,
    stationCode: 'THSR_ZUY',
    nameZh: '左營',
    km: 348.5,
    structureZh: '地面1F · 島式月台 3座6股 (1A–3B)',
    platformLayoutZh: '1A/1B 南下終點抵站、2A/2B–3A/3B 北上往台北/南港始發月台',
    facilitiesZh: '三鐵共構(高鐵/台鐵新左營/高捷紅線R16)、墾丁快線客運、新光三越與環球購物中心',
  },
};

export function calcTraFare2025(distKm, tier = 'local') {
  const rates =
    tier === 'tze'
      ? [3.39, 2.98, 2.81, 2.37, 2.20]
      : tier === 'chu'
        ? [2.61, 2.30, 2.17, 1.83, 1.70]
        : [2.18, 1.92, 1.81, 1.53, 1.42];
  const d = Math.max(10, Number(distKm) || 10);
  const spans = [50, 50, 100, 100, Infinity];
  let rem = d;
  let fare = 0;
  for (let i = 0; i < spans.length && rem > 0; i++) {
    const seg = Math.min(rem, spans[i]);
    fare += seg * rates[i];
    rem -= seg;
  }
  return Math.round(fare);
}

export const TY_COM_HOP_MIN = {
  'A1-A2': 5, 'A2-A3': 4, 'A3-A4': 3, 'A4-A5': 2, 'A5-A6': 4,
  'A6-A7': 6, 'A7-A8': 4, 'A8-A9': 3, 'A9-A10': 9, 'A10-A11': 3,
  'A11-A12': 5, 'A12-A13': 3, 'A13-A14A': 3, 'A14A-A15': 4, 'A15-A16': 4,
  'A16-A17': 3, 'A17-A18': 3, 'A18-A19': 4, 'A19-A20': 4, 'A20-A21': 3,
  'A21-A22': 3,
};

export const TY_EXP_HOP_MIN = {
  'A1-A3': 8, 'A3-A8': 11, 'A8-A12': 17, 'A12-A13': 3, 'A13-A18': 16, 'A18-A21': 9,
};

function extractTyCode(stn) {
  const raw = String(stn?.code || stn?.ref || stn?.name_zh || '').toUpperCase();
  const m = raw.match(/(A14A|A\d{1,2})/);
  return m ? m[1] : '';
}

export function estimateMetroHopMin(prev, curr, system, isTyExpress = false) {
  if (!prev || !curr) return 2;
  if (system === 'ty_mrt') {
    const a = extractTyCode(prev);
    const b = extractTyCode(curr);
    const tbl = isTyExpress ? TY_EXP_HOP_MIN : TY_COM_HOP_MIN;
    if (a && b) {
      const hit = tbl[`${a}-${b}`] ?? tbl[`${b}-${a}`];
      if (Number.isFinite(hit)) return hit;
    }
    const d = Number.isFinite(prev.lat) && Number.isFinite(curr.lat)
      ? haversineKm([prev.lat, prev.lng], [curr.lat, curr.lng]) * 1.15
      : 2.2;
    return isTyExpress ? Math.max(3, Math.round(d * 1.05)) : Math.max(2, Math.round(d * 1.45));
  }
  const d = Number.isFinite(prev.lat) && Number.isFinite(curr.lat)
    ? haversineKm([prev.lat, prev.lng], [curr.lat, curr.lng])
    : 1.1;
  if (system === 'scenic_rail') {
    return Math.max(2, Math.min(18, Math.round((1.5 + d * 2.8) * 2) / 2));
  }
  if (system === 'cable_car') {
    return Math.max(2, Math.min(12, Math.round((1.2 + d * 3.2) * 2) / 2));
  }
  if (system === 'lrt') {
    return Math.max(1.5, Math.min(4.5, Math.round((1.2 + d * 1.9) * 2) / 2));
  }
  return Math.max(1.5, Math.min(5, Math.round((1.05 + d * 1.1) * 2) / 2));
}

const THSR_META_BY_NORM = Object.fromEntries(
  Object.values(THSR_STATION_META).map((m) => [m.nameZh, m])
);

const SYSTEM_OPERATOR_LABEL = {
  thsr: { zh: '台灣高速鐵路 (THSR)', en: 'Taiwan High Speed Rail' },
  tra: { zh: '國營臺灣鐵路 (TRA)', en: 'Taiwan Railways (TRA)' },
  tpe_mrt: { zh: '臺北大眾捷運 (TRTC)', en: 'Taipei Metro' },
  ty_mrt: { zh: '桃園大眾捷運 (TYMC)', en: 'Taoyuan Airport MRT' },
  txg_mrt: { zh: '臺中捷運 (TMRT)', en: 'Taichung MRT' },
  khh_mrt: { zh: '高雄捷運 (KRTC)', en: 'Kaohsiung Metro' },
  lrt: { zh: '新北／高雄輕軌系統', en: 'Taiwan Light Rail (LRT)' },
  scenic_rail: { zh: '觀光鐵路・林鐵／台糖五分車／台車', en: 'Taiwan Scenic, Forest & Sugar Rail' },
  cable_car: { zh: '全台空中纜車系統', en: 'Taiwan Aerial Gondola Systems' },
};

export function formatDurationZh(mins, isZh = true) {
  const m = Math.max(0, Math.round(Number(mins) || 0));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h > 0 && rem > 0) return isZh ? `${h}小時${rem}分` : `${h}h ${rem}m`;
  if (h > 0) return isZh ? `${h}小時` : `${h}h`;
  return isZh ? `${rem}分` : `${rem}m`;
}

export function getTrainSpecs(system, serviceClass = '', lineCode = '', tripLineTag = '') {
  const svc = String(serviceClass || '');
  if (system === 'thsr') {
    const isExpress = svc === '直達車';
    const isAllStop = svc === '各站停';
    return {
      rollingStock: '700T 電聯車（川崎/日立新幹線改良型，最高營運時速 300 km/h）',
      rollingStockEn: '700T Shinkansen EMU (12 Cars, up to 300 km/h)',
      cars: '12 節車廂編成',
      seatPolicy: isExpress
        ? '1–9 車對號座（第6車商務車廂），10–12 車自由座'
        : isAllStop
          ? '1–9 車對號座（第6車商務車廂），10–12 車常態自由座（尖峰加開第9車）'
          : '1–9 車對號座（第6車商務車廂），10–12 車自由座',
      icCardPolicy: '支援悠遊聯名卡（開自動加值）/ 一卡通聯名卡 直接感應進站搭自由座',
      amenities: '全車免費 Wi-Fi、商務車廂專屬飲品點心與插座、4/12車大型行李區、7車無障礙座位',
      serviceTypeLabel: isExpress ? '直達車（僅停重點大站）' : isAllStop ? '各站停靠列車' : '標準跳蛙班次',
    };
  }

  if (system === 'tra') {
    if (svc.includes('3000')) {
      return {
        rollingStock: `EMU3000 新自強號城際列車${tripLineTag ? `（經${tripLineTag}）` : ''}`,
        rollingStockEn: 'EMU3000 InterCity Express (12 Cars)',
        cars: '12 節編組（第6車騰雲座艙商務車廂）',
        seatPolicy: '全車對號座（需預購指定席車票，不適用電子票證直接乘車）',
        icCardPolicy: '不可使用悠遊卡／一卡通／icash（未持當次對號票乘車需補票加收50%）',
        amenities: '每座配備 USB + AC110V 插座、全車免費 Wi-Fi、第6車騰雲座艙餐飲服務',
        serviceTypeLabel: `自強(3000)${tripLineTag ? ` · 經${tripLineTag}` : ''}`,
      };
    }
    if (svc.includes('普悠瑪') || svc.includes('太魯閣')) {
      const isP = svc.includes('普悠瑪');
      return {
        rollingStock: isP ? 'TEMU2000 普悠瑪傾斜式列車' : 'TEMU1000 太魯閣傾斜式列車',
        rollingStockEn: isP ? 'TEMU2000 Puyuma Express (8 Cars)' : 'TEMU1000 Taroko Express (8 Cars)',
        cars: '8 節編組',
        seatPolicy: '全車對號入座（彎道傾斜高速通過，限乘當次對號車票）',
        icCardPolicy: '禁止刷電子票證乘車（違規乘車依規定補票並加收50%票價）',
        amenities: '四人對座桌型區(普悠瑪)、頭枕靠墊與腳踏墊、商務級空調',
        serviceTypeLabel: `${svc}${tripLineTag ? ` · 經${tripLineTag}` : ''}`,
      };
    }
    if (svc.includes('自強')) {
      return {
        rollingStock: `推拉式 PP 自強號 / EMU 自強號${tripLineTag ? `（經${tripLineTag}）` : ''}`,
        rollingStockEn: 'Tze-Chiang Limited Express (12 Cars)',
        cars: '12 節編組（親子車廂或無障礙車廂）',
        seatPolicy: '提供對號座位，另開放電子票證刷卡乘車之無座站票（部分加班車除外）',
        icCardPolicy: '可使用悠遊卡／一卡通／icash 乘車（2025/06起無9折，50km內按區間計費、逾50km按自強里程計費，享常客回饋10%–20%）',
        amenities: '沿途停靠一等／特等大站，附設飲料販賣與洗手間',
        serviceTypeLabel: `${svc}${tripLineTag ? ` · 經${tripLineTag}` : ''}`,
      };
    }
    if (svc.includes('莒光')) {
      return {
        rollingStock: `莒光號對號快車${tripLineTag ? `（經${tripLineTag}）` : ''}`,
        rollingStockEn: 'Chu-Kuang Express',
        cars: '8–11 節客車編組（部分附觀光/商務車廂）',
        seatPolicy: '對號入座為主，開放持悠遊卡／一卡通／區間票無座搭乘',
        icCardPolicy: '電子票證按復興／區間車里程計費（免加價，超程照計）',
        amenities: '手動/自動門懷舊車廂與大面車窗、沿線中型站點皆停靠',
        serviceTypeLabel: `${svc}${tripLineTag ? ` · 經${tripLineTag}` : ''}`,
      };
    }
    return {
      rollingStock: `EMU900 / EMU800 / EMU700 電聯車${tripLineTag ? `（經${tripLineTag}）` : ''}`,
      rollingStockEn: 'TRA Local / Fast Local EMU',
      cars: svc.includes('區間快') ? '8–10 節通勤電聯車' : '8–10 節通勤電聯車（支線4節柴油/電聯）',
      seatPolicy: '全車自由入座（先到先坐，免劃位對號）',
      icCardPolicy: '支援悠遊卡／一卡通／icash 2.0、TPASS 都會通勤月票直接刷卡進出',
      amenities: '自行車兩鐵車廂、好孕專座、動態車廂跑馬燈、多門上下快速',
      serviceTypeLabel: `${svc || '區間車'}${tripLineTag ? ` · 經${tripLineTag}` : ''}`,
    };
  }

  if (system === 'ty_mrt') {
    const isPeakExt = svc.includes('延駛');
    const isExp = lineCode === 'TY_AIR' || svc.includes('直達車');
    return {
      rollingStock: isExp
        ? isPeakExt
          ? '紫色 2000 型尖峰延駛直達車（台北↔A18/A21）'
          : '紫色 2000 型直達電聯車（A1↔A13 · 預辦登機行李車廂）'
        : '藍色 1000 型普通電聯車（A1–A22 老街溪站站皆停）',
      rollingStockEn: isExp ? 'Taoyuan Airport MRT Express (5 Cars)' : 'Taoyuan Metro Commuter (4 Cars)',
      cars: isExp ? '5 節（含1節行李專用車廂）' : '4 節通勤車廂',
      seatPolicy: isExp
        ? '自由入座 · 直達車配置航空級對座、桌板與無線充電'
        : '自由入座（標準捷運對向縱排座椅 · 全站停靠不跳站）',
      icCardPolicy: '支援悠遊卡／一卡通／icash／TPASS 基北北桃 1200 月票，閘門感應進出（直達與普通同價）',
      amenities: isExp
        ? isPeakExt
          ? 'A1 預辦登機行李與 USB 充電 · 尖峰延駛停靠 A1–A3–A8–A12–A13–A18–A21 環北終點'
          : 'A1 預辦登機行李掛載、USB 充電與航班動態 · 常態班次往返 A1 台北–A13 機場第二航廈（5 站）'
        : '全線 A1 台北－A22 老街溪共 22 站皆停 · A23 中壢延伸線施工中預計 2028 通車',
      serviceTypeLabel: isPeakExt ? '機捷延駛直達車（A1↔A21）' : isExp ? '機捷直達車（A1↔A13）' : '桃捷普通車（A1↔A22）',
    };
  }

  if (system === 'scenic_rail') {
    const isAlishan = lineCode.startsWith('AFR_');
    const isRailBike = lineCode === 'OLD_MT_RAIL' || lineCode === 'SHENAO_RB';
    const isCart = lineCode === 'WULAI_CART' || lineCode === 'TPS_BONG';
    return {
      rollingStock: isAlishan
        ? '阿里山森林鐵路（762mm 窄軌柴油機關車＋檜木/阿里山號車廂）'
        : isRailBike
          ? '電動輔助四輪鐵道自行車 RailBike（隧道光影／山海景觀路線）'
          : isCart
            ? `${lineCode === 'WULAI_CART' ? '烏來觀光台車（雙向軌電動客車）' : '太平山森林蹦蹦車（開放式山地觀光台車）'}`
            : '台糖 762mm 窄軌觀光五分車（百年蔗埕／糖廠小火車）',
      rollingStockEn: isAlishan ? 'Alishan 762mm Forest Railway' : isRailBike ? 'Taiwan Scenic RailBike' : 'Taiwan Heritage Narrow-Gauge Rail',
      cars: isRailBike ? '雙人／四人座觀光腳踏車編組' : isAlishan ? '4–5 節山地景觀客車' : '2–4 節露天觀光車廂',
      seatPolicy: isAlishan ? '對號入座為主（需提前於林鐵官網或車站購票）' : '現場／線上依梯次劃位搭乘',
      icCardPolicy: '獨立觀光購票路線（部分台糖五分車／烏來台車支援現金及現場掃碼購票，不適用 TPASS）',
      amenities: isAlishan
        ? 'Z 字形之字坡攀升與獨立山螺旋登山體驗 · 阿里山線終點海拔 2,216m、祝山線 2,451m'
        : isRailBike
          ? '沿百年舊鐵道騎行（勝興–魚藤坪斷橋–六號隧道鯉魚潭 / 八斗子–深澳海岸）'
          : '開放式景觀山林／田園車窗，行經糖廠老車站與森林橋樑',
      serviceTypeLabel: isAlishan ? '阿里山林業鐵路' : isRailBike ? '鐵道自行車觀光線' : isCart ? '山地觀光小火車' : '台糖五分車觀光線',
    };
  }

  if (system === 'cable_car') {
    return {
      rollingStock: `${lineCode === 'CABLE_MAOKONG' ? '貓空纜車 Poma 單線自動循環 Gondola 車廂' : '高空景觀循環／往復式空中纜車車廂'}`,
      rollingStockEn: 'Taiwan Aerial Gondola / Cable Car',
      cars: lineCode === 'CABLE_WULAI' ? '大型往復式空中纜車吊廂' : '6–8 人座高空景觀纜車車廂（部分配水晶透明車底）',
      seatPolicy: '現場排隊／預約梯次連續登車（2–5 分鐘內高頻接駁）',
      icCardPolicy: lineCode === 'CABLE_MAOKONG'
        ? '支援悠遊卡／一卡通（台北市民優惠）／一日票（不適用 TPASS）'
        : '園區套票／車站獨立購買纜車乘車券',
      amenities: '全景透明觀景窗俯瞰茶園／潭面／山谷瀑布與太平洋海岸線，強風雷雨期間暫停營運',
      serviceTypeLabel: '高空觀光空中纜車',
    };
  }

  if (lineCode === 'TPE_BR' || lineCode === 'TPE_Y') {
    return {
      rollingStock: lineCode === 'TPE_BR' ? '文湖線中運量無人駕駛膠輪列車（VAL/BT370）' : '新北環狀線鋼輪無人駕駛中運量列車（日立）',
      rollingStockEn: 'Automated Medium-Capacity Metro (4 Cars)',
      cars: '4 節全自動無人駕駛車廂',
      seatPolicy: '全車自由席 · 前後端全視野景觀窗',
      icCardPolicy: '悠遊卡／一卡通／icash／TPASS 基北北桃都會通，轉乘雙北公車享雙向優惠',
      amenities: '全高架景觀視野、全線月台門、空調車廂與輪椅專用區',
      serviceTypeLabel: '中運量無人駕駛捷運',
    };
  }

  if (system === 'txg_mrt') {
    return {
      rollingStock: '台中捷運綠線無人駕駛鋼軌電聯車（川崎重工）',
      rollingStockEn: 'Taichung MRT Green Line (2 Cars)',
      cars: '2 節連通無人駕駛車廂',
      seatPolicy: '全車自由席',
      icCardPolicy: '支援悠遊卡／一卡通／icash 2.0 及中彰投苗 TPASS 通勤月票',
      amenities: '全線月台門、貫通大視窗車廂、高鐵台中/松竹/大慶直轉台鐵高鐵',
      serviceTypeLabel: '中運量自動駕駛',
    };
  }

  if (system === 'khh_mrt') {
    return {
      rollingStock: '高雄捷運西門子高運量電聯車',
      rollingStockEn: 'Kaohsiung Metro (3 Cars)',
      cars: '3 節高運量編組',
      seatPolicy: '全車自由席',
      icCardPolicy: '一卡通／悠遊卡／icash／信用卡感應乘車與高雄 MeNGo TPASS 月票',
      amenities: '高架與地下雙景觀路段、全站月台門、美麗島十字雙線轉乘',
      serviceTypeLabel: '高雄都會高運量捷運',
    };
  }

  if (system === 'lrt') {
    return {
      rollingStock: '100% 低地板輕軌電車（5節模組化）',
      rollingStockEn: 'Taiwan Modern Low-Floor LRT (5 Modules)',
      cars: '5 節低地板連通車廂',
      seatPolicy: '全車自由席（上下車或車站依系統刷卡）',
      icCardPolicy: '一卡通／悠遊卡／icash 感應收費，支援當地都會 TPASS 月票',
      amenities: '無架空線超級電容供電、與地面公園景觀共生、無障礙平順乘降',
      serviceTypeLabel: '低地板地面輕軌',
    };
  }

  if (lineCode === 'TPE_LB') {
    return {
      rollingStock: '新北捷運三鶯線無人駕駛中運量電聯車（日立義製 2 節連通）',
      rollingStockEn: 'New Taipei Metro Sanying Line (2 Cars)',
      cars: '2 節無人駕駛連通車廂',
      seatPolicy: '全車自由席 · 高架全覽三峽鶯歌溪谷與陶藝老街景觀',
      icCardPolicy: '支援悠遊卡／一卡通／icash 2.0／基北北桃 TPASS 1200 月票',
      amenities: '全高架路線、全站月台門、LB01 頂埔站內轉乘板南線及 LB08 轉台鐵鶯歌',
      serviceTypeLabel: '新北中運量無人駕駛捷運',
    };
  }

  return {
    rollingStock: '臺北捷運高運量電聯車（C301/C371/C381）',
    rollingStockEn: 'Taipei Metro High-Capacity EMU (6 Cars)',
    cars: '6 節高運量連通編組',
    seatPolicy: '全車自由入座 · 車頭/車尾配置自行車與大型推車空間',
    icCardPolicy: '悠遊卡／一卡通／icash／Samsung Pay／TPASS 基北北桃 1200 月票，轉乘公車半價',
    amenities: '動態LCD路線圖、全站防墜月台門、無障礙電梯與哺集乳室',
    serviceTypeLabel: '都會高運量捷運',
  };
}

export function estimateRailFare(system, serviceClass = '', originZh = '', destZh = '', stopsCount = 8, lineCode = '') {
  if (system === 'thsr') {
    const oMeta = THSR_META_BY_NORM[normalizeTwStationName(originZh)];
    const dMeta = THSR_META_BY_NORM[normalizeTwStationName(destZh)];
    if (oMeta && dMeta && oMeta.stationCode !== dMeta.stationCode) {
      const std = getThsrFareNt(oMeta.stationCode, dMeta.stationCode);
      if (std) {
        const free = Math.max(35, Math.round((std * 0.97) / 5) * 5);
        const biz = Math.round((std * 1.48 + 200) / 10) * 10;
        const distKm = Math.round(Math.abs(oMeta.km - dMeta.km) * 10) / 10;
        return {
          summaryZh: `標準車廂 NT$${std.toLocaleString()} · 自由座 NT$${free.toLocaleString()} · 商務 NT$${biz.toLocaleString()}`,
          standardNt: std,
          freeNt: free,
          businessNt: biz,
          distKm,
        };
      }
    }
    return {
      summaryZh: '高鐵標準 NT$40–1,530（自由座約97折，依實際起訖區間）',
      standardNt: null,
    };
  }

  if (system === 'tra') {
    // Approximate haversine rail distance * 1.15 route curvature factor
    const oNorm = normalizeTwStationName(originZh);
    const dNorm = normalizeTwStationName(destZh);
    const oStn = RAIL_STATION_LIST.find((s) => s.system === 'tra' && normalizeTwStationName(s.name_zh) === oNorm);
    const dStn = RAIL_STATION_LIST.find((s) => s.system === 'tra' && normalizeTwStationName(s.name_zh) === dNorm);
    let distKm = Math.max(6, (stopsCount - 1) * 7.5);
    if (oStn && dStn) {
      distKm = Math.max(4, Math.round(haversineKm([oStn.lat, oStn.lng], [dStn.lat, dStn.lng]) * 1.18 * 10) / 10);
    }
    const svc = String(serviceClass || '');
    const isRestrictedTze = svc.includes('3000') || svc.includes('普悠瑪') || svc.includes('太魯閣');
    const isTzeChiang = svc.includes('自強') || isRestrictedTze;
    const isChu = svc.includes('莒光');
    const tier = isTzeChiang ? 'tze' : isChu ? 'chu' : 'local';
    const baseFare = calcTraFare2025(distKm, tier);
    const localFare = calcTraFare2025(distKm, 'local');
    const summaryZh = isRestrictedTze
      ? `全程對號全票約 NT$${baseFare}（2025/06新制 · 約 ${Math.round(distKm)} km，不適用電子票證）`
      : isTzeChiang || isChu
        ? distKm <= 50
          ? `參考票價約 NT$${baseFare}（電子票證50km內計區間約 NT$${localFare} · 常客回饋10%–20% · 約 ${Math.round(distKm)} km）`
          : `參考票價約 NT$${baseFare}（2025/06新制無9折，享常客回饋10%–20% · 約 ${Math.round(distKm)} km）`
        : `參考票價約 NT$${baseFare}（電子票證原價 · 享常客回饋10%–20% · 約 ${Math.round(distKm)} km）`;
    return {
      summaryZh,
      standardNt: baseFare,
      distKm,
    };
  }

  if (system === 'ty_mrt') {
    return {
      summaryZh: '區間票價 NT$20–150（A1–A13/A22 依里程計價，直達與普通同價，支持 TPASS 1200）',
      standardNt: 150,
    };
  }

  if (system === 'scenic_rail') {
    if (lineCode === 'AFR_MAIN') {
      return { summaryZh: '嘉義↔阿里山全程全票約 NT$600（對號觀光列車分區間售票）', standardNt: 600 };
    }
    if (lineCode === 'AFR_ZHUSHAN') {
      return { summaryZh: '阿里山↔祝山單程 NT$150（觀日專列・依當日日出時刻發車）', standardNt: 150 };
    }
    if (lineCode === 'OLD_MT_RAIL' || lineCode === 'SHENAO_RB') {
      return { summaryZh: '鐵道自行車單程/套票 NT$150–300（依 A/B/C 路線與梯次預約）', standardNt: 220 };
    }
    if (lineCode === 'WULAI_CART' || lineCode === 'TPS_BONG') {
      return { summaryZh: lineCode === 'WULAI_CART' ? '烏來台車單程全票 NT$50（半票 NT$30）' : '太平山蹦蹦車全票約 NT$180（往返茂興懷舊步道）', standardNt: lineCode === 'WULAI_CART' ? 50 : 180 };
    }
    return { summaryZh: '台糖觀光五分車／園區小火車全票約 NT$80–150（現場購票搭乘）', standardNt: 100 };
  }

  if (system === 'cable_car') {
    if (lineCode === 'CABLE_MAOKONG') {
      return { summaryZh: '貓空纜車單程 NT$70–120（悠遊卡刷卡／台北市民優待機製，水上水晶車廂另計）', standardNt: 120 };
    }
    if (lineCode === 'CABLE_SML') {
      return { summaryZh: '日月潭纜車來回全票約 NT$380（連接日月潭與九族文化村）', standardNt: 380 };
    }
    return { summaryZh: '空中纜車單程／套票乘車（依觀光園區及搭乘路段計價）', standardNt: 250 };
  }

  if (system === 'lrt') {
    return {
      summaryZh: lineCode === 'KHH_LRT'
        ? '里程計費 NT$20–35（起跳20元，上限35元）'
        : '單程票 NT$20–25（電子票證享轉乘優惠）',
      standardNt: 25,
    };
  }

  if (system === 'khh_mrt') {
    return {
      summaryZh: '單程里程計費 NT$20–60（刷一卡通／悠遊卡同價，支持 TPASS）',
      standardNt: 35,
    };
  }

  if (system === 'txg_mrt') {
    return {
      summaryZh: '單程里程計費 NT$20–50（高鐵台中–北屯總站全程 NT$50）',
      standardNt: 35,
    };
  }

  return {
    summaryZh: '單程里程計費 NT$20–65（支持基北北桃 TPASS 1200 月票與常客回饋）',
    standardNt: 30,
  };
}

function findTrackStationCoords(nameOrSid, system, lineCode, railTracks, stationMap) {
  const pool = railTracks?.stations?.length ? railTracks.stations : RAIL_STATION_LIST;
  const raw = String(nameOrSid || '').trim();
  const mappedName = stationMap?.[raw] || raw;
  const norm = normalizeTwStationName(mappedName);

  const byRef = pool.find(
    (s) =>
      (s.system === system || (lineCode && (s.lines || []).includes(lineCode))) &&
      (s.ref === raw || s.ref === raw.replace(/^0+/, '') || s.code === raw)
  );
  if (byRef) return { station: byRef, nameZh: mappedName };

  const byNorm = pool.find(
    (s) =>
      (s.system === system || (lineCode && (s.lines || []).includes(lineCode))) &&
      normalizeTwStationName(s.name_zh) === norm
  );
  if (byNorm) return { station: byNorm, nameZh: mappedName };

  const fallback = RAIL_STATION_LIST.find(
    (s) =>
      (s.system === system || (lineCode && (s.lines || []).includes(lineCode))) &&
      (s.ref === raw || normalizeTwStationName(s.name_zh) === norm)
  );
  return { station: fallback || null, nameZh: mappedName };
}

function findBestTrainRecord(rawNo, system, trainRef, railSchedule) {
  if (!railSchedule) return null;
  const cleanNo = String(rawNo || '').replace(/次$/, '').trim();
  if (!cleanNo) return null;

  if (system === 'thsr' && Array.isArray(railSchedule.thsr)) {
    const exact = railSchedule.thsr.find((r) => r[0] === cleanNo || r[0] === cleanNo.padStart(4, '0'));
    if (exact) return { type: 'thsr', rec: exact };
  }

  if (system === 'tra' && Array.isArray(railSchedule.tra)) {
    const exact = railSchedule.tra.find((r) => r[0] === cleanNo);
    if (exact) return { type: 'tra', rec: exact };
  }

  // Fallback match by depTime + destZh if trainNo had minor formatting difference
  if (system === 'thsr' && Array.isArray(railSchedule.thsr) && trainRef?.destZh) {
    const dNorm = normalizeTwStationName(trainRef.destZh);
    const byDest = railSchedule.thsr.find((r) => normalizeTwStationName(r[3]) === dNorm);
    if (byDest) return { type: 'thsr', rec: byDest };
  }

  return null;
}

export function lookupTrainDetail(
  trainRef,
  now = new Date(),
  railSchedule = null,
  traLiveBoard = null,
  railTracks = null
) {
  if (!trainRef) return null;
  const twHour = (now.getUTCHours() + 8) % 24;
  const twMin = now.getUTCMinutes();
  const twSec = now.getUTCSeconds();
  const curMin = twHour * 60 + twMin + twSec / 60;

  const lineCode = trainRef.lineCode || (trainRef.system === 'thsr' ? 'THSR' : trainRef.system === 'tra' ? 'TRA_WEST' : 'TPE_BL');
  const lineMeta = RAIL_LINE_BY_CODE[lineCode] || {};
  const system = trainRef.system || lineMeta.system || (lineCode === 'THSR' ? 'thsr' : lineCode.startsWith('TRA_') ? 'tra' : 'tpe_mrt');
  const color = trainRef.color || trainRef.lineColor || lineMeta.color || '#0b5cab';
  const textColor = trainRef.textColor || trainRef.lineTextColor || getRailTextColor(color);
  const shortLineZh = RAIL_LINE_SHORT[lineCode]?.zh || lineMeta.name_zh?.split(' ')[0] || lineCode;
  const rawNo = String(trainRef.rawTrainNo || trainRef.shortNo || trainRef.trainNo || '').replace(/次$/, '').trim();
  const focusNorm = normalizeTwStationName(trainRef.focusStationZh || trainRef.stationZh || '');

  // 1. Official THSR Schedule Lookup
  const matched = findBestTrainRecord(rawNo, system, trainRef, railSchedule);
  if (matched?.type === 'thsr') {
    const [trainNo, dir, startZh, endZh, serviceClass, rawStops] = matched.rec;
    const dKey = dir === 1 ? 1 : 0;
    const dLabel = dKey === 0 ? '南下' : '北上';
    const stnMap = railSchedule?.thsrStations || {};
    const firstDepM = rawStops[0]?.[2] ?? rawStops[0]?.[1] ?? 0;
    const lastArrM = rawStops[rawStops.length - 1]?.[1] ?? rawStops[rawStops.length - 1]?.[2] ?? firstDepM;
    const totalDurationMin = Math.max(1, lastArrM - firstDepM);

    const thsrWins = rawStops.map((_, i) => resolveStopDwellWindow(rawStops, i, 1.2, 0));
    const firstWinArr = thsrWins[0]?.effArr ?? firstDepM - 1;
    const lastWinDep = thsrWins[rawStops.length - 1]?.effDep ?? lastArrM + 1;
    const effNowThsr =
      curMin < firstWinArr && curMin + 1440 >= firstWinArr && curMin + 1440 <= lastWinDep
        ? curMin + 1440
        : curMin;
    let isRunning = false;
    let livePhase = 'upcoming';
    let dwellingIdx = -1;
    let prevIdx = -1;
    let nextIdx = -1;
    let progressPct = 0;

    if (effNowThsr >= firstWinArr && effNowThsr <= lastWinDep) {
      isRunning = true;
      for (let i = 0; i < rawStops.length; i++) {
        if (effNowThsr >= thsrWins[i].effArr && effNowThsr <= thsrWins[i].effDep) {
          dwellingIdx = i;
          prevIdx = i > 0 ? i - 1 : -1;
          nextIdx = i < rawStops.length - 1 ? i + 1 : -1;
          livePhase = 'dwelling';
          break;
        }
      }
      if (dwellingIdx === -1) {
        for (let i = 0; i < rawStops.length - 1; i++) {
          if (effNowThsr > thsrWins[i].effDep && effNowThsr < thsrWins[i + 1].effArr) {
            prevIdx = i;
            nextIdx = i + 1;
            livePhase = rawStops[i + 1][1] - effNowThsr <= 1.2 ? 'arriving' : 'enroute';
            break;
          }
        }
      }
      progressPct = Math.max(0, Math.min(100, Math.round(((effNowThsr - firstDepM) / totalDurationMin) * 100)));
    } else if (effNowThsr > lastWinDep) {
      livePhase = 'finished';
      progressPct = 100;
    } else {
      livePhase = 'upcoming';
      nextIdx = 0;
      progressPct = 0;
    }

    const stops = rawStops.map(([sid, arrM, depM], i) => {
      const { station, nameZh } = findTrackStationCoords(sid, 'thsr', 'THSR', railTracks, stnMap);
      const tMeta = THSR_STATION_META[sid] || THSR_META_BY_NORM[normalizeTwStationName(nameZh)];
      const plat = resolveRailPlatform(nameZh, 'THSR', dKey, serviceClass || '標準車', trainNo, dLabel, endZh);
      const dwellMin = Math.max(0, (depM ?? arrM) - arrM);
      const cumMin = Math.max(0, arrM - firstDepM);
      let status = 'upcoming';
      if (livePhase === 'dwelling') {
        if (i === dwellingIdx) status = 'current';
        else if (prevIdx >= 0 && i === prevIdx) status = 'prev';
        else if (nextIdx >= 0 && i === nextIdx) status = 'next';
        else if (i < dwellingIdx) status = 'passed';
      } else if (livePhase === 'arriving' || livePhase === 'enroute') {
        if (i < prevIdx) status = 'passed';
        else if (i === prevIdx) status = 'prev';
        else if (i === nextIdx) status = livePhase === 'arriving' ? 'arriving' : 'next';
      } else if (livePhase === 'finished') {
        status = 'passed';
      } else if (i === 0) {
        status = 'next';
      }
      return {
        index: i,
        sid,
        stationCode: station?.code || tMeta?.stationCode || `THSR_${sid}`,
        nameZh,
        lat: station?.lat ?? null,
        lng: station?.lng ?? null,
        arrM,
        depM,
        arrTime: formatTaipeiHHMM(arrM),
        depTime: formatTaipeiHHMM(depM ?? arrM),
        dwellMin,
        cumMin,
        platform: plat.platform,
        trackShort: plat.short,
        platformNote: plat.note,
        status,
        isOrigin: i === 0,
        isTerminus: i === rawStops.length - 1,
        isFocused: Boolean(focusNorm && normalizeTwStationName(nameZh) === focusNorm),
      };
    });

    const atStop = livePhase === 'dwelling' && dwellingIdx >= 0 ? stops[dwellingIdx] : null;
    const pStop = prevIdx >= 0 ? stops[prevIdx] : null;
    const nStop = nextIdx >= 0 ? stops[nextIdx] : null;
    const etaMin =
      livePhase === 'upcoming'
        ? Math.max(1, Math.round(firstDepM - effNowThsr))
        : nStop
          ? Math.max(0, Math.round(nStop.arrM - effNowThsr))
          : null;

    const callingPatternZh =
      stops.length >= 11 ? '各站停靠' : stops.length <= 6 ? `直達跳蛙 (停靠 ${stops.length} 站)` : `標準停靠 (共 ${stops.length} 站)`;
    const specs = getTrainSpecs('thsr', serviceClass || '標準車', 'THSR', '');
    const fare = estimateRailFare('thsr', serviceClass || '標準車', startZh, endZh, stops.length, 'THSR');

    return {
      id: `thsr-${trainNo}`,
      system: 'thsr',
      lineCode: 'THSR',
      lineZh: lineMeta.name_zh || '台灣高鐵 (南港－左營)',
      shortLineZh,
      color,
      textColor,
      trainNo: `${trainNo}次`,
      rawTrainNo: trainNo,
      serviceClass: serviceClass || '標準車',
      tripLineTag: '',
      dirKey: dKey,
      directionZh: `${dLabel} · ${startZh} ➔ ${endZh}`,
      dirLabel: dLabel,
      originZh: startZh,
      destZh: endZh,
      originDepTime: formatTaipeiHHMM(firstDepM),
      finalArrTime: formatTaipeiHHMM(lastArrM),
      totalDurationMin,
      callingPatternZh,
      isRunning,
      livePhase,
      hasLiveBoard: Boolean(trainRef.hasLiveBoard),
      hasOfficial: true,
      delayMin: 0,
      atStationZh: atStop ? `${atStop.nameZh}站` : '',
      atPlatform: atStop?.platform || '',
      prevStationZh: pStop ? `${pStop.nameZh}站` : '',
      prevDepTime: pStop?.depTime || '',
      nextStationZh: nStop ? `${nStop.nameZh}站` : '',
      nextPlatform: nStop?.platform || '',
      nextArrTime: nStop ? (livePhase === 'upcoming' ? nStop.depTime : nStop.arrTime) : '',
      etaMin,
      progressPct,
      speedKmh: livePhase === 'dwelling' ? 0 : serviceClass === '直達車' ? 285 : 245,
      specs,
      fare,
      stops,
    };
  }

  // 2. Official TRA Schedule Lookup (+ LiveBoard Delay Overlay)
  if (matched?.type === 'tra') {
    const [trainNo, dir, typeZh, tripLine, startZh, endZh, rawStops] = matched.rec;
    const dKey = dir === 1 ? 1 : 0;
    const dirLabel = dKey === 0 ? '順行' : '逆行';
    const tripLineTag = tripLine === 1 ? '山線' : tripLine === 2 ? '海線' : tripLine === 3 ? '成追線' : '';
    const stnMap = railSchedule?.traStations || {};
    const liveInfo = traLiveBoard?.byTrainNo?.[trainNo];
    const delayMin = liveInfo ? liveInfo.delayMin || 0 : trainRef.delayMin || 0;

    const firstDepM = (rawStops[0]?.[2] ?? rawStops[0]?.[1] ?? 0) + delayMin;
    const lastArrM = (rawStops[rawStops.length - 1]?.[1] ?? rawStops[rawStops.length - 1]?.[2] ?? firstDepM) + delayMin;
    const totalDurationMin = Math.max(1, (rawStops[rawStops.length - 1]?.[1] ?? 0) - (rawStops[0]?.[2] ?? 0));

    const traWins = rawStops.map((_, i) => resolveStopDwellWindow(rawStops, i, 0.75, delayMin));
    const firstWinArr = traWins[0]?.effArr ?? firstDepM - 1;
    const lastWinDep = traWins[rawStops.length - 1]?.effDep ?? lastArrM + 1;
    const effNowTra =
      curMin < firstWinArr && curMin + 1440 >= firstWinArr && curMin + 1440 <= lastWinDep
        ? curMin + 1440
        : curMin;
    let isRunning = false;
    let livePhase = 'upcoming';
    let dwellingIdx = -1;
    let prevIdx = -1;
    let nextIdx = -1;
    let progressPct = 0;

    if (effNowTra >= firstWinArr && effNowTra <= lastWinDep) {
      isRunning = true;
      for (let i = 0; i < rawStops.length; i++) {
        if (effNowTra >= traWins[i].effArr && effNowTra <= traWins[i].effDep) {
          dwellingIdx = i;
          prevIdx = i > 0 ? i - 1 : -1;
          nextIdx = i < rawStops.length - 1 ? i + 1 : -1;
          livePhase = 'dwelling';
          break;
        }
      }
      if (dwellingIdx === -1) {
        for (let i = 0; i < rawStops.length - 1; i++) {
          if (effNowTra > traWins[i].effDep && effNowTra < traWins[i + 1].effArr) {
            prevIdx = i;
            nextIdx = i + 1;
            const bArr = rawStops[i + 1][1] + delayMin;
            livePhase = bArr - effNowTra <= 1.2 ? 'arriving' : 'enroute';
            break;
          }
        }
      }
      progressPct = Math.max(0, Math.min(100, Math.round(((effNowTra - firstDepM) / Math.max(1, lastArrM - firstDepM)) * 100)));
    } else if (effNowTra > lastWinDep) {
      livePhase = 'finished';
      progressPct = 100;
    } else {
      livePhase = 'upcoming';
      nextIdx = 0;
      progressPct = 0;
    }

    const stops = rawStops.map(([sid, arrM, depM], i) => {
      const { station, nameZh } = findTrackStationCoords(sid, 'tra', lineCode, railTracks, stnMap);
      const effArr = arrM + delayMin;
      const effDep = (depM ?? arrM) + delayMin;
      const plat = resolveRailPlatform(nameZh, lineCode, dKey, typeZh || '區間車', trainNo, dirLabel, endZh || '');
      const dwellMin = Math.max(0, (depM ?? arrM) - arrM);
      const cumMin = Math.max(0, arrM - (rawStops[0]?.[2] ?? rawStops[0]?.[1] ?? 0));
      let status = 'upcoming';
      if (livePhase === 'dwelling') {
        if (i === dwellingIdx) status = 'current';
        else if (prevIdx >= 0 && i === prevIdx) status = 'prev';
        else if (nextIdx >= 0 && i === nextIdx) status = 'next';
        else if (i < dwellingIdx) status = 'passed';
      } else if (livePhase === 'arriving' || livePhase === 'enroute') {
        if (i < prevIdx) status = 'passed';
        else if (i === prevIdx) status = 'prev';
        else if (i === nextIdx) status = livePhase === 'arriving' ? 'arriving' : 'next';
      } else if (livePhase === 'finished') {
        status = 'passed';
      } else if (i === 0) {
        status = 'next';
      }
      return {
        index: i,
        sid,
        stationCode: station?.code || `TRA_${sid}`,
        nameZh: nameZh.replace(/車站$/, ''),
        lat: station?.lat ?? null,
        lng: station?.lng ?? null,
        arrM: effArr,
        depM: effDep,
        arrTime: formatTaipeiHHMM(effArr),
        depTime: formatTaipeiHHMM(effDep),
        schedDepTime: formatTaipeiHHMM(depM ?? arrM),
        dwellMin,
        cumMin,
        platform: plat.platform,
        trackShort: plat.short,
        platformNote: plat.note,
        status,
        isOrigin: i === 0,
        isTerminus: i === rawStops.length - 1,
        isFocused: Boolean(focusNorm && normalizeTwStationName(nameZh) === focusNorm),
      };
    });

    const atStop = livePhase === 'dwelling' && dwellingIdx >= 0 ? stops[dwellingIdx] : null;
    const pStop = prevIdx >= 0 ? stops[prevIdx] : null;
    const nStop = nextIdx >= 0 ? stops[nextIdx] : null;
    const specs = getTrainSpecs('tra', typeZh || '區間車', lineCode, tripLineTag);
    const fare = estimateRailFare('tra', typeZh || '區間車', startZh, endZh, stops.length, lineCode);

    return {
      id: `tra-${trainNo}`,
      system: 'tra',
      lineCode,
      lineZh: lineMeta.name_zh || '台鐵幹線',
      shortLineZh,
      color,
      textColor,
      trainNo: `${trainNo}次`,
      rawTrainNo: trainNo,
      serviceClass: typeZh || '區間車',
      tripLine: tripLine || 0,
      tripLineTag,
      dirKey: dKey,
      directionZh: `${dirLabel}${tripLineTag ? ` (${tripLineTag})` : ''} · ${startZh} ➔ ${endZh}`,
      dirLabel,
      originZh: startZh,
      destZh: endZh,
      originDepTime: formatTaipeiHHMM(firstDepM),
      finalArrTime: formatTaipeiHHMM(lastArrM),
      totalDurationMin,
      callingPatternZh: `共停靠 ${stops.length} 站${tripLineTag ? ` · 經${tripLineTag}` : ''}`,
      isRunning,
      livePhase,
      hasLiveBoard: Boolean(liveInfo),
      hasOfficial: true,
      delayMin,
      atStationZh: atStop ? `${atStop.nameZh}站` : '',
      atPlatform: atStop?.platform || '',
      prevStationZh: pStop ? `${pStop.nameZh}站` : '',
      prevDepTime: pStop?.depTime || '',
      nextStationZh: nStop ? `${nStop.nameZh}站` : '',
      nextPlatform: nStop?.platform || '',
      nextArrTime: nStop ? (livePhase === 'upcoming' ? nStop.depTime : nStop.arrTime) : '',
      etaMin:
        livePhase === 'upcoming'
          ? Math.max(1, Math.round(firstDepM - effNowTra))
          : nStop
            ? Math.max(0, Math.round(nStop.arrM - effNowTra))
            : null,
      progressPct,
      speedKmh: livePhase === 'dwelling' ? 0 : (typeZh || '').includes('自強') || (typeZh || '').includes('普悠瑪') || (typeZh || '').includes('太魯閣') ? 110 : 75,
      specs,
      fare,
      stops,
    };
  }

  // 3. Metro / Airport MRT / LRT / Fallback Line Stop Synthesis along authentic line station order
  const stnCodes = [...(lineMeta.stations || [])];
  const destNorm = normalizeTwStationName(trainRef.destZh || '');
  const pool = railTracks?.stations?.length ? railTracks.stations : RAIL_STATION_LIST;

  let lineStations = [];
  const lineOsmStations = pool.filter((s) => (s.lines || []).includes(lineCode));
  const rawTrackSegs = railTracks?.lines?.[lineCode]?.lines || [];
  let sortSeg = rawTrackSegs[0];
  let stationPool = lineOsmStations;
  let maxDegSq = Infinity;

  if (lineCode === 'TY_AIR' && rawTrackSegs.length >= 2) {
    sortSeg = [...rawTrackSegs[0], ...rawTrackSegs[1].slice(1)];
  } else if (lineCode === 'TPE_R') {
    const wantXinbeitou = /新北投/.test(`${focusNorm}${destNorm}${trainRef.originZh || ''}`);
    if (wantXinbeitou && rawTrackSegs.length >= 2) {
      sortSeg = rawTrackSegs[1];
      stationPool = lineOsmStations.filter((s) => /北投|新北投/.test(s.name_zh));
    } else if (Array.isArray(rawTrackSegs[0])) {
      sortSeg = rawTrackSegs[0];
      maxDegSq = 0.0035 ** 2;
    }
  } else if (lineCode === 'TPE_G') {
    const wantXiaobitan = /小碧潭/.test(`${focusNorm}${destNorm}${trainRef.originZh || ''}`);
    if (wantXiaobitan && rawTrackSegs.length >= 2) {
      sortSeg = rawTrackSegs[1];
      stationPool = lineOsmStations.filter((s) => /七張|小碧潭/.test(s.name_zh));
    } else if (Array.isArray(rawTrackSegs[0])) {
      sortSeg = rawTrackSegs[0];
      maxDegSq = 0.0035 ** 2;
    }
  } else if (lineCode === 'TPE_DLRT') {
    const wantBlueOcean = /漁人碼頭|沙崙|海洋大學|藍海/.test(`${focusNorm}${destNorm}${trainRef.originZh || ''}`);
    if (wantBlueOcean && rawTrackSegs.length >= 2) {
      let joinIdx = 0;
      let bestJoinD = Infinity;
      const pJoin = rawTrackSegs[1][0];
      for (let i = 0; i < rawTrackSegs[0].length; i++) {
        const d = (rawTrackSegs[0][i][0] - pJoin[0]) ** 2 + (rawTrackSegs[0][i][1] - pJoin[1]) ** 2;
        if (d < bestJoinD) {
          bestJoinD = d;
          joinIdx = i;
        }
      }
      sortSeg = [...rawTrackSegs[0].slice(0, joinIdx + 1), ...rawTrackSegs[1]];
      maxDegSq = 0.0035 ** 2;
    } else if (Array.isArray(rawTrackSegs[0])) {
      sortSeg = rawTrackSegs[0];
      maxDegSq = 0.0035 ** 2;
    }
  } else if (lineCode === 'AFR_MAIN' && rawTrackSegs.length >= 2) {
    const startRef = lineOsmStations[0] ? [lineOsmStations[0].lat, lineOsmStations[0].lng] : [23.48043, 120.44213];
    const sqD = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
    let bestI = 0;
    let bestRev = false;
    let bestD = Infinity;
    rawTrackSegs.forEach((s, idx) => {
      if (!Array.isArray(s) || s.length < 2) return;
      const d0 = sqD(startRef, s[0]);
      const d1 = sqD(startRef, s[s.length - 1]);
      if (d0 < bestD) { bestD = d0; bestI = idx; bestRev = false; }
      if (d1 < bestD) { bestD = d1; bestI = idx; bestRev = true; }
    });
    const stitched = bestRev ? [...rawTrackSegs[bestI]].reverse() : [...rawTrackSegs[bestI]];
    const used = new Set([bestI]);
    while (used.size < rawTrackSegs.length) {
      const tail = stitched[stitched.length - 1];
      let nI = -1;
      let nRev = false;
      let nD = Infinity;
      rawTrackSegs.forEach((s, idx) => {
        if (used.has(idx) || !Array.isArray(s) || s.length < 2) return;
        const d0 = sqD(tail, s[0]);
        const d1 = sqD(tail, s[s.length - 1]);
        if (d0 < nD) { nD = d0; nI = idx; nRev = false; }
        if (d1 < nD) { nD = d1; nI = idx; nRev = true; }
      });
      if (nI === -1 || nD > 0.0028 ** 2) break;
      used.add(nI);
      const part = nRev ? [...rawTrackSegs[nI]].reverse() : rawTrackSegs[nI];
      stitched.push(...part);
    }
    sortSeg = stitched;
    maxDegSq = Infinity;
  }

  if (lineOsmStations.length >= stnCodes.length && Array.isArray(sortSeg) && sortSeg.length >= 2 && stationPool.length >= 2) {
    lineStations = stationPool
      .map((s) => {
        let bestI = 0;
        let bestD = Infinity;
        for (let i = 0; i < sortSeg.length; i++) {
          const d = (s.lat - sortSeg[i][0]) ** 2 + (s.lng - sortSeg[i][1]) ** 2;
          if (d < bestD) {
            bestD = d;
            bestI = i;
          }
        }
        return { s, bestI, bestD };
      })
      .filter((x) => x.bestD <= maxDegSq)
      .sort((a, b) => a.bestI - b.bestI)
      .map((x) => x.s);
  }
  if (lineStations.length < 2) {
    lineStations = stnCodes
      .map((sc) => RAIL_STATIONS[sc] || pool.find((s) => s.code === sc || s.ref === sc))
      .filter(Boolean);
  }

  // Filter Airport Express stops: A1–A3–A8–A12–A13 core (5 stops) vs A18/A21 peak extension (7 stops)
  const svcStr = String(trainRef.serviceClass || '');
  const isTyExpress = lineCode === 'TY_AIR' || (system === 'ty_mrt' && svcStr.includes('直達車'));
  const tyRouteContext = `${focusNorm} ${destNorm} ${normalizeTwStationName(trainRef.originZh || '')} ${String(trainRef.originZh || '')} ${String(trainRef.destZh || '')} ${String(trainRef.focusStationZh || '')}`;
  const includeTyPeakExt =
    svcStr.includes('延駛') ||
    svcStr.includes('增停') ||
    /高鐵桃園|桃園高鐵|環北|A18|A21/i.test(tyRouteContext);
  const expressCoreCodes = new Set(['A1', 'A3', 'A8', 'A12', 'A13']);
  const expressPeakCodes = new Set(['A1', 'A3', 'A8', 'A12', 'A13', 'A18', 'A21']);
  const expressCoreNorms = new Set(['A1台北', '台北', 'A3新北產業園區', '新北產業園區', 'A8長庚醫院', '長庚醫院', 'A12機場第一航廈', '機場第一航廈', 'A13機場第二航廈', '機場第二航廈']);
  const expressPeakNorms = new Set([...expressCoreNorms, 'A18高鐵桃園', '高鐵桃園', '桃園', 'A21環北', '環北']);
  let filteredStations = lineStations;
  if (system === 'ty_mrt' && isTyExpress) {
    const allowedCodes = includeTyPeakExt ? expressPeakCodes : expressCoreCodes;
    const allowedSet = includeTyPeakExt ? expressPeakNorms : expressCoreNorms;
    const aNum = (s) => {
      const m = String(s.ref || s.code || '').match(/A(\d+)/i);
      return m ? parseInt(m[1], 10) : 99;
    };
    const expFiltered = (lineOsmStations.length >= 5 ? lineOsmStations : lineStations)
      .filter((s) =>
        allowedCodes.has(extractTyCode(s)) ||
        allowedSet.has(normalizeTwStationName(s.name_zh)) ||
        allowedSet.has(s.name_zh?.replace(/\s+/g, ''))
      )
      .sort((a, b) => aNum(a) - aNum(b));
    if (expFiltered.length >= 2) filteredStations = expFiltered;
  }

  const normClean = (v) => normalizeTwStationName(String(v || '').replace(/／/g, '/'));
  const matchStopIdx = (list, rawName) => {
    const target = normClean(rawName);
    if (!target) return -1;
    const exact = list.findIndex((s) => normClean(s.name_zh) === target);
    if (exact !== -1) return exact;
    if (target.length >= 2) {
      return list.findIndex((s) => {
        const sn = normClean(s.name_zh);
        return sn.includes(target) || target.includes(sn);
      });
    }
    return -1;
  };

  // Orient filteredStations along direction of travel (prefer live prev->next order when clicked from map, else destNorm)
  if (filteredStations.length >= 2) {
    const pLiveIdx = trainRef.prevStationZh ? matchStopIdx(filteredStations, trainRef.prevStationZh) : -1;
    const nLiveIdx = trainRef.nextStationZh ? matchStopIdx(filteredStations, trainRef.nextStationZh) : -1;
    if (pLiveIdx !== -1 && nLiveIdx !== -1 && pLiveIdx !== nLiveIdx) {
      const half = filteredStations.length / 2;
      const isWrapForward = lineCode === 'KHH_LRT' && pLiveIdx - nLiveIdx > half;
      const isWrapBackward = lineCode === 'KHH_LRT' && nLiveIdx - pLiveIdx > half;
      if ((pLiveIdx > nLiveIdx && !isWrapForward) || isWrapBackward) {
        filteredStations.reverse();
      }
    } else if (destNorm) {
      const destIdx = filteredStations.findIndex(
        (s) => normClean(s.name_zh).includes(destNorm) || destNorm.includes(normClean(s.name_zh))
      );
      if (destIdx !== -1 && destIdx < Math.floor(filteredStations.length / 2)) {
        filteredStations.reverse();
      }
    }
  }

  const cumOffsets = [0];
  for (let i = 1; i < filteredStations.length; i++) {
    cumOffsets.push(
      cumOffsets[i - 1] + estimateMetroHopMin(filteredStations[i - 1], filteredStations[i], system, isTyExpress)
    );
  }

  // Anchor timeline accurately: station-board depTime around focusNorm, or live map vehicle around atStationZh/nextStationZh
  let anchorFinalIdx = 0;
  let anchorMin = Math.round(curMin) + (trainRef.min ?? trainRef.etaMin ?? 3);
  if (focusNorm) {
    anchorFinalIdx = Math.max(0, matchStopIdx(filteredStations, trainRef.focusStationZh || trainRef.stationZh));
    if (Number.isFinite(trainRef.schedDepM)) {
      anchorMin = trainRef.schedDepM;
    } else if (typeof trainRef.depTime === 'string' && /^\d{2}:\d{2}$/.test(trainRef.depTime)) {
      const [hh, mm] = trainRef.depTime.split(':').map(Number);
      if (Number.isFinite(hh) && Number.isFinite(mm)) {
        anchorMin = hh * 60 + mm;
        if (anchorMin < curMin - 720) anchorMin += 1440;
      }
    }
  } else if (trainRef.atStationZh || trainRef.nextStationZh || trainRef.prevStationZh) {
    const atIdx = trainRef.dwelling && trainRef.atStationZh ? matchStopIdx(filteredStations, trainRef.atStationZh) : -1;
    const nIdx = trainRef.nextStationZh ? matchStopIdx(filteredStations, trainRef.nextStationZh) : -1;
    const pIdx = trainRef.prevStationZh ? matchStopIdx(filteredStations, trainRef.prevStationZh) : -1;
    if (atIdx !== -1) {
      anchorFinalIdx = atIdx;
      anchorMin =
        atIdx > 0 && atIdx < filteredStations.length - 1 && Number.isFinite(trainRef.anchorArrMin)
          ? trainRef.anchorArrMin
          : curMin;
    } else if (nIdx > 0) {
      anchorFinalIdx = nIdx;
      anchorMin = Number.isFinite(trainRef.anchorArrMin) ? trainRef.anchorArrMin : curMin + (trainRef.etaMin ?? 1);
    } else if (pIdx !== -1) {
      anchorFinalIdx = pIdx;
      anchorMin = curMin - 0.5;
    } else if (nIdx === 0) {
      anchorFinalIdx = 0;
      anchorMin = curMin;
    }
  }

  const anchorOffsetExact = cumOffsets[anchorFinalIdx] || 0;
  const startDepExact = anchorMin - anchorOffsetExact;
  const startDepM = Math.round(startDepExact);
  const totalDurationMin = Math.max(5, Math.round(cumOffsets[cumOffsets.length - 1] || 0));
  const endArrExact = startDepExact + (cumOffsets[cumOffsets.length - 1] || 0);
  const effNow =
    curMin < startDepExact - 60 && curMin + 1440 >= startDepExact - 60 && curMin + 1440 <= endArrExact + 60
      ? curMin + 1440
      : curMin;

  let isRunning = false;
  let livePhase = 'upcoming';
  let dwellingIdx = -1;
  let prevIdx = -1;
  let nextIdx = -1;
  let progressPct = 0;

  if (effNow >= startDepExact - 0.6 && effNow <= endArrExact + 0.8 && filteredStations.length >= 2) {
    isRunning = true;
    const elapsed = effNow - startDepExact;
    progressPct = Math.max(0, Math.min(100, Math.round((elapsed / Math.max(1, cumOffsets[cumOffsets.length - 1] || 1)) * 100)));

    if (elapsed <= 0.45) {
      livePhase = 'dwelling';
      dwellingIdx = 0;
      prevIdx = -1;
      nextIdx = 1;
    } else if (elapsed >= (cumOffsets[cumOffsets.length - 1] || 0) - 0.45) {
      livePhase = 'dwelling';
      dwellingIdx = filteredStations.length - 1;
      prevIdx = filteredStations.length - 2;
      nextIdx = -1;
    } else {
      // Pass 1: detect station dwell before checking inter-station legs
      for (let i = 0; i < cumOffsets.length; i++) {
        if (Math.abs(elapsed - cumOffsets[i]) <= 0.4) {
          livePhase = 'dwelling';
          dwellingIdx = i;
          prevIdx = i > 0 ? i - 1 : -1;
          nextIdx = i < cumOffsets.length - 1 ? i + 1 : -1;
          break;
        }
      }
      // Pass 2: if not dwelling at any stop, find the active inter-station leg
      if (dwellingIdx === -1) {
        for (let i = 0; i < cumOffsets.length - 1; i++) {
          if (elapsed > cumOffsets[i] && elapsed < cumOffsets[i + 1]) {
            prevIdx = i;
            nextIdx = i + 1;
            const remM = startDepExact + cumOffsets[nextIdx] - effNow;
            livePhase = remM <= 1.2 ? 'arriving' : 'enroute';
            break;
          }
        }
      }
    }
  } else if (effNow > endArrExact + 0.8) {
    livePhase = 'finished';
    progressPct = 100;
  } else {
    livePhase = 'upcoming';
    nextIdx = 0;
    progressPct = 0;
  }

  const dLabel = trainRef.dirLabel || trainRef.directionZh?.split('·')[0]?.trim() || '順行';
  const destTitle = trainRef.destZh || filteredStations[filteredStations.length - 1]?.name_zh || '終點站';
  const origTitle = trainRef.originZh || filteredStations[0]?.name_zh || '起點站';
  const dKeyFallback = dLabel.includes('逆') || dLabel.includes('北') || dLabel.includes('西') ? 1 : 0;

  const stops = filteredStations.map((s, i) => {
    const cumMin = Math.round(cumOffsets[i] || 0);
    const tM = startDepM + cumMin;
    const plat = resolveRailPlatform(s.name_zh || s.code, lineCode, dKeyFallback, trainRef.serviceClass || '', rawNo, dLabel, destTitle);
    let status = 'upcoming';
    if (livePhase === 'dwelling') {
      if (i === dwellingIdx) status = 'current';
      else if (prevIdx >= 0 && i === prevIdx) status = 'prev';
      else if (nextIdx >= 0 && i === nextIdx) status = 'next';
      else if (i < dwellingIdx) status = 'passed';
    } else if (livePhase === 'arriving' || livePhase === 'enroute') {
      if (i < prevIdx) status = 'passed';
      else if (i === prevIdx) status = 'prev';
      else if (i === nextIdx) status = livePhase === 'arriving' ? 'arriving' : 'next';
    } else if (livePhase === 'finished') {
      status = 'passed';
    } else if (i === 0) {
      status = 'next';
    }
    return {
      index: i,
      sid: s.ref || s.code,
      stationCode: s.code,
      nameZh: s.name_zh,
      lat: s.lat,
      lng: s.lng,
      arrM: tM,
      depM: tM,
      dwellMin: 0,
      cumMin,
      arrTime: formatTaipeiHHMM(tM),
      depTime: formatTaipeiHHMM(tM),
      platform: plat.platform,
      trackShort: plat.short,
      platformNote: plat.note,
      status,
      isOrigin: i === 0,
      isTerminus: i === filteredStations.length - 1,
      isFocused: Boolean(focusNorm && normClean(s.name_zh) === focusNorm),
    };
  });

  const atStop = livePhase === 'dwelling' && dwellingIdx >= 0 ? stops[dwellingIdx] : null;
  const pStop = prevIdx >= 0 ? stops[prevIdx] : null;
  const nStop = nextIdx >= 0 ? stops[nextIdx] : null;
  const etaMin =
    livePhase === 'upcoming'
      ? Math.max(1, Math.round(startDepExact - effNow))
      : nStop
        ? Math.max(0, Math.round(startDepExact + (cumOffsets[nStop.index] || 0) - effNow))
        : 0;

  const specs = getTrainSpecs(system, trainRef.serviceClass, lineCode, trainRef.tripLineTag);
  const fare = estimateRailFare(system, trainRef.serviceClass, origTitle, destTitle, stops.length, lineCode);
  const callingPatternZh =
    system === 'ty_mrt' && isTyExpress
      ? includeTyPeakExt
        ? '延駛直達車（停靠 A1–A3–A8–A12–A13–A18–A21，共 7 站）'
        : '常態直達車（停靠 A1–A3–A8–A12–A13，共 5 站）'
      : lineCode === 'TY_COM'
        ? `普通車全線停靠 ${stops.length} 站（A1 台北－A22 老街溪）`
        : system === 'scenic_rail'
          ? `觀光鐵道全程停靠 ${stops.length} 站`
          : system === 'cable_car'
            ? `空中纜車沿途停靠 ${stops.length} 站`
            : `全線停靠 ${stops.length} 站`;

  return {
    id: trainRef.id || `est-${lineCode}-${rawNo}`,
    system,
    lineCode,
    lineZh: trainRef.lineZh || lineMeta.name_zh || shortLineZh,
    shortLineZh,
    color,
    textColor,
    trainNo: trainRef.trainNo || `${rawNo || '區間'}次`,
    rawTrainNo: rawNo,
    serviceClass: trainRef.serviceClass || (lineCode === 'TY_AIR' ? (includeTyPeakExt ? '延駛直達車' : '直達車') : lineCode === 'TY_COM' ? '普通車' : '一般列車'),
    tripLineTag: trainRef.tripLineTag || '',
    dirKey: dKeyFallback,
    directionZh: `${dLabel} · 往 ${destTitle}`,
    dirLabel: dLabel,
    originZh: origTitle,
    destZh: destTitle,
    originDepTime: stops[0]?.depTime || '--:--',
    finalArrTime: stops[stops.length - 1]?.arrTime || '--:--',
    totalDurationMin,
    callingPatternZh,
    isRunning,
    livePhase,
    hasLiveBoard: Boolean(trainRef.hasLiveBoard),
    hasOfficial: Boolean(trainRef.isOfficial || trainRef.hasOfficial),
    delayMin: trainRef.delayMin || 0,
    atStationZh: atStop?.nameZh || '',
    atPlatform: atStop?.platform || '',
    prevStationZh: pStop?.nameZh || '',
    prevDepTime: pStop?.depTime || '',
    nextStationZh: nStop?.nameZh || '',
    nextPlatform: nStop?.platform || '',
    nextArrTime: nStop?.arrTime || '',
    etaMin,
    progressPct,
    speedKmh:
      livePhase === 'dwelling'
        ? 0
        : trainRef.speedKmh ||
          (lineCode === 'TY_AIR'
            ? 72
            : lineCode === 'TY_COM'
              ? 47
              : system === 'scenic_rail'
                ? 24
                : system === 'cable_car'
                  ? 16
                  : 46),
    specs,
    fare,
    stops,
  };
}

function resolveStationSystem(stn) {
  if (!stn) return 'tpe_mrt';
  if (stn.system) return stn.system;
  if (Array.isArray(stn.systems) && stn.systems.length) return stn.systems[0];
  const firstLine = Array.isArray(stn.lines) ? stn.lines[0] : '';
  if (firstLine && RAIL_LINE_BY_CODE[firstLine]?.system) return RAIL_LINE_BY_CODE[firstLine].system;
  const code = String(stn.code || '').toUpperCase();
  if (code.startsWith('THSR') || stn.thsrIdx != null) return 'thsr';
  if (code.startsWith('TRA')) return 'tra';
  if (code.startsWith('TY_')) return 'ty_mrt';
  if (code.startsWith('TXG_')) return 'txg_mrt';
  if (code.startsWith('KHH_')) return 'khh_mrt';
  if (code.startsWith('LRT_')) return 'lrt';
  if (code.startsWith('SC_')) return 'scenic_rail';
  if (code.startsWith('CB_')) return 'cable_car';
  return 'tpe_mrt';
}

export function getStationFullSchedule(
  stn,
  now = new Date(),
  railSchedule = null,
  traLiveBoard = null,
  railTracks = null
) {
  if (!stn) return null;
  const sys = resolveStationSystem(stn);
  const twHour = (now.getUTCHours() + 8) % 24;
  const twMin = now.getUTCMinutes();
  const nowMin = twHour * 60 + twMin;
  const stnNorm = normalizeTwStationName(stn.name_zh);

  // THSR Official Daily Full Timetable
  if (sys === 'thsr' && Array.isArray(railSchedule?.thsr)) {
    const stnMap = railSchedule.thsrStations || {};
    const matchingIds = new Set(
      Object.entries(stnMap)
        .filter(([, nm]) => normalizeTwStationName(nm) === stnNorm)
        .map(([sid]) => sid)
    );
    const trains = [];
    const classes = new Set();
    const lineColor = RAIL_LINE_BY_CODE.THSR?.color || '#ea580c';
    const textColor = getRailTextColor(lineColor);

    railSchedule.thsr.forEach((rec) => {
      const [trainNo, dir, startZh, endZh, serviceClass, stops] = rec;
      const stopIdx = stops.findIndex(([sid]) => matchingIds.has(sid));
      if (stopIdx === -1) return;
      const isTerminusOnly = stopIdx === stops.length - 1;
      if (isTerminusOnly) return;
      const [sid, arrM, depM] = stops[stopIdx];
      const schedDepM = depM ?? arrM;
      const dKey = dir === 1 ? 1 : 0;
      const dLabel = dKey === 0 ? '南下' : '北上';
      const plat = resolveRailPlatform(stn.name_zh || stn.code, 'THSR', dKey, serviceClass || '標準車', trainNo, dLabel, endZh);
      const isPast = schedDepM < nowMin - 1;
      classes.add(serviceClass || '標準車');
      trains.push({
        rawTrainNo: trainNo,
        trainNo: `${trainNo}次`,
        serviceClass: serviceClass || '標準車',
        tripLineTag: '',
        dirKey: dKey,
        dirLabel: dLabel,
        originZh: startZh,
        destZh: endZh,
        arrTime: formatTaipeiHHMM(arrM),
        depTime: formatTaipeiHHMM(schedDepM),
        schedDepM,
        delayMin: 0,
        hasLiveBoard: false,
        isPast,
        minUntil: schedDepM - nowMin,
        platform: plat.platform,
        trackShort: plat.short,
        stopsCount: stops.length,
        remainingStops: stops.length - 1 - stopIdx,
        totalDurationMin: (stops[stops.length - 1]?.[1] ?? schedDepM) - (stops[0]?.[2] ?? schedDepM),
        lineCode: 'THSR',
        system: 'thsr',
        color: lineColor,
        textColor,
        sid,
      });
    });

    trains.sort((a, b) => a.schedDepM - b.schedDepM);
    const dir0Count = trains.filter((t) => t.dirKey === 0).length;
    const dir1Count = trains.filter((t) => t.dirKey === 1).length;
    return {
      isOfficialDaily: true,
      isFullDaily: true,
      isMetroHeadway: false,
      sourceLabelZh: '台灣高鐵官方每日時刻表',
      totalToday: trains.length,
      dir0Count,
      dir1Count,
      dir0Label: '南下',
      dir1Label: '北上',
      firstDep: trains[0]?.depTime || '--:--',
      lastDep: trains[trains.length - 1]?.depTime || '--:--',
      classes: Array.from(classes),
      lines: [
        {
          code: 'THSR',
          shortZh: RAIL_LINE_SHORT.THSR?.zh || '高鐵',
          color: lineColor,
          textColor,
          count: trains.length,
        },
      ],
      color: lineColor,
      textColor,
      trains,
    };
  }

  // TRA Official Daily Full Timetable
  if (sys === 'tra' && Array.isArray(railSchedule?.tra)) {
    const traMap = railSchedule.traStations || {};
    const matchingIds = new Set();
    if (stn.ref) {
      const rawRef = String(stn.ref).trim();
      const padded = /^\d+$/.test(rawRef) ? rawRef.padStart(4, '0') : rawRef;
      if (traMap[rawRef]) matchingIds.add(rawRef);
      if (traMap[padded]) matchingIds.add(padded);
    }
    Object.entries(traMap).forEach(([sid, nm]) => {
      if (normalizeTwStationName(nm) === stnNorm) matchingIds.add(sid);
    });

    const primaryTraLine = (stn.lines || []).find((lc) => lc.startsWith('TRA_')) || 'TRA_WEST';
    const lineColor = RAIL_LINE_BY_CODE[primaryTraLine]?.color || '#1e3a8a';
    const textColor = getRailTextColor(lineColor);
    const liveByNo = traLiveBoard?.byTrainNo || {};
    const trains = [];
    const classes = new Set();

    railSchedule.tra.forEach((rec) => {
      const [trainNo, dir, typeZh, tripLine, startZh, endZh, stops] = rec;
      const stopIdx = stops.findIndex(([sid]) => matchingIds.has(sid));
      if (stopIdx === -1 || stopIdx === stops.length - 1) return;
      const [sid, arrM, depM] = stops[stopIdx];
      const liveInfo = liveByNo[trainNo];
      const delayMin = liveInfo ? liveInfo.delayMin || 0 : 0;
      const schedDepM = depM ?? arrM;
      const effDepM = schedDepM + delayMin;
      const dKey = dir === 1 ? 1 : 0;
      const dLabel = dKey === 0 ? '順行' : '逆行';
      const tripLineTag = tripLine === 1 ? '山線' : tripLine === 2 ? '海線' : tripLine === 3 ? '成追線' : '';
      const plat = resolveRailPlatform(stn.name_zh || stn.code, primaryTraLine, dKey, typeZh || '區間車', trainNo, dLabel, endZh || '');
      const svc = typeZh || '區間車';
      classes.add(svc);
      trains.push({
        rawTrainNo: trainNo,
        trainNo: `${trainNo}次`,
        serviceClass: svc,
        tripLineTag,
        dirKey: dKey,
        dirLabel: dLabel,
        originZh: startZh,
        destZh: endZh,
        arrTime: formatTaipeiHHMM(arrM),
        depTime: formatTaipeiHHMM(schedDepM),
        schedDepM,
        delayMin,
        hasLiveBoard: Boolean(liveInfo),
        isOfficial: true,
        isPast: effDepM < nowMin - 1,
        minUntil: effDepM - nowMin,
        platform: plat.platform,
        trackShort: plat.short,
        stopsCount: stops.length,
        remainingStops: stops.length - 1 - stopIdx,
        totalDurationMin: (stops[stops.length - 1]?.[1] ?? schedDepM) - (stops[0]?.[2] ?? schedDepM),
        lineCode: primaryTraLine,
        lineShortZh: RAIL_LINE_SHORT[primaryTraLine]?.zh || '台鐵',
        system: 'tra',
        color: lineColor,
        textColor,
        sid,
      });
    });

    trains.sort((a, b) => a.schedDepM - b.schedDepM);
    const dir0Count = trains.filter((t) => t.dirKey === 0).length;
    const dir1Count = trains.filter((t) => t.dirKey === 1).length;
    return {
      isOfficialDaily: true,
      isFullDaily: true,
      isMetroHeadway: false,
      sourceLabelZh: '臺鐵局官方每日時刻表',
      totalToday: trains.length,
      dir0Count,
      dir1Count,
      dir0Label: '順行',
      dir1Label: '逆行',
      firstDep: trains[0]?.depTime || '--:--',
      lastDep: trains[trains.length - 1]?.depTime || '--:--',
      classes: Array.from(classes),
      lines: [
        {
          code: primaryTraLine,
          shortZh: RAIL_LINE_SHORT[primaryTraLine]?.zh || '台鐵',
          color: lineColor,
          textColor,
          count: trains.length,
        },
      ],
      color: lineColor,
      textColor,
      emptyReasonZh:
        trains.length === 0
          ? '此站今日臺鐵官方時刻表無定期客運列車停靠（可能為號誌站、無定期班次招呼站或季節性專車停靠站）。'
          : '',
      trains,
    };
  }

  // Official Taoyuan Airport MRT Daily Timetable (tymetro.com.tw A1-A22)
  if (sys === 'ty_mrt' && railSchedule?.tyMrt?.stations) {
    const tyKey = extractTyCode(stn);
    const tyRec = tyKey ? railSchedule.tyMrt.stations[tyKey] : null;
    const twDate = new Date(now.getTime() + 8 * 3600000);
    const dow = twDate.getUTCDay();
    const isHoliday = dow === 0 || dow === 6;
    const rawRows = tyRec ? (isHoliday && Array.isArray(tyRec.hd) ? tyRec.hd : tyRec.wd) : null;

    if (Array.isArray(rawRows) && rawRows.length > 0) {
      const aNumMatch = tyKey.match(/(\d+)/);
      const aNum = aNumMatch ? parseInt(aNumMatch[1], 10) : 1;
      const svcMap = { 1: '直達車', 2: '延駛直達車', 3: '普通車', 4: '機場區間車', 5: '跳站普通車' };
      const trains = [];
      const classes = new Set();
      const byLineCount = { TY_AIR: 0, TY_COM: 0 };

      rawRows
        .slice()
        .sort((a, b) => a[0] - b[0] || a[1] - b[1])
        .forEach(([depM, dir, kind], idx) => {
          const isExpress = kind === 1 || kind === 2;
          const lc = isExpress ? 'TY_AIR' : 'TY_COM';
          const lcColor = RAIL_LINE_BY_CODE[lc]?.color || (isExpress ? '#7c3aed' : '#2563eb');
          const lcTextColor = getRailTextColor(lcColor);
          const serviceClass = svcMap[kind] || '普通車';
          const dKey = dir === 1 ? 1 : 0;
          const originZh =
            dKey === 1
              ? kind === 1 || kind === 4
                ? 'A13 機場第二航廈'
                : kind === 2
                  ? 'A21 環北'
                  : 'A22 老街溪'
              : 'A1 台北車站';
          const destZh =
            dKey === 1
              ? 'A1 台北車站'
              : kind === 1 || kind === 4
                ? 'A13 機場第二航廈'
                : kind === 2
                  ? 'A21 環北'
                  : 'A22 老街溪';
          const dirLabel =
            dKey === 1
              ? '北上 · 往台北(A1)'
              : kind === 1 || kind === 4
                ? '南下 · 往機場二航(A13)'
                : kind === 2
                  ? '南下 · 延駛環北(A21)'
                  : '南下 · 往中壢老街溪(A22)';
          const stopsCount = kind === 1 ? 5 : kind === 2 ? 7 : kind === 4 ? 13 : 22;
          const totalDurationMin = kind === 1 ? 39 : kind === 2 ? 62 : kind === 4 ? 50 : 82;
          const trainNo = `${isExpress ? 'A直' : 'A普'}-${String(100 + idx * 2 + dKey).padStart(3, '0')}次`;
          const rawTrainNo = trainNo.replace(/次$/, '');
          const depTime = formatTaipeiHHMM(depM);
          const plat = resolveRailPlatform(stn.name_zh || stn.code, lc, dKey, serviceClass, trainNo, dirLabel, destZh);
          const estPos = Math.min(stopsCount - 2, Math.max(0, Math.round(((aNum - 1) * (stopsCount - 1)) / 21)));
          const remainingStops = dKey === 0 ? Math.max(1, stopsCount - 1 - estPos) : Math.max(1, estPos);
          classes.add(serviceClass);
          byLineCount[lc] += 1;
          trains.push({
            rawTrainNo,
            trainNo,
            serviceClass,
            tripLineTag: '',
            dirKey: dKey,
            dirLabel,
            originZh,
            destZh,
            arrTime: depTime,
            depTime,
            schedDepM: depM,
            delayMin: 0,
            hasLiveBoard: false,
            isOfficial: true,
            isPast: depM < nowMin - 1,
            minUntil: depM - nowMin,
            platform: plat.platform,
            trackShort: plat.short,
            stopsCount,
            remainingStops,
            totalDurationMin,
            lineCode: lc,
            lineShortZh: RAIL_LINE_SHORT[lc]?.zh || (isExpress ? '機捷直達' : '機捷普通'),
            system: 'ty_mrt',
            color: lcColor,
            textColor: lcTextColor,
          });
        });

      const dir0Count = trains.filter((t) => t.dirKey === 0).length;
      const dir1Count = trains.filter((t) => t.dirKey === 1).length;
      const linesSummary = ['TY_AIR', 'TY_COM']
        .filter((lc) => byLineCount[lc] > 0)
        .map((lc) => ({
          code: lc,
          shortZh: RAIL_LINE_SHORT[lc]?.zh || lc,
          color: RAIL_LINE_BY_CODE[lc]?.color || '#2563eb',
          textColor: getRailTextColor(RAIL_LINE_BY_CODE[lc]?.color || '#2563eb'),
          count: byLineCount[lc],
        }));
      const primaryColor = byLineCount.TY_AIR > 0 ? RAIL_LINE_BY_CODE.TY_AIR?.color || '#7c3aed' : RAIL_LINE_BY_CODE.TY_COM?.color || '#2563eb';
      const firstDep = trains[0]?.depTime || '--:--';
      const lastDep = trains[trains.length - 1]?.depTime || '--:--';

      return {
        isOfficialDaily: true,
        isFullDaily: true,
        isMetroHeadway: false,
        sourceLabelZh: '桃園捷運官方時刻表',
        totalToday: trains.length,
        dir0Count,
        dir1Count,
        dir0Label: '南下 · 往機場/老街溪',
        dir1Label: '北上 · 往台北(A1)',
        firstDep,
        lastDep,
        operatingHoursZh: `${firstDep} – ${lastDep}（${isHoliday ? '假日' : '平日'}官方時刻）`,
        peakHeadwayZh: '15 分鐘/班（直達/普通交錯約 7.5 分）',
        offPeakHeadwayZh: '15 分鐘/班',
        lateHeadwayZh: '15 分鐘/班',
        classes: Array.from(classes),
        lines: linesSummary,
        color: primaryColor,
        textColor: getRailTextColor(primaryColor),
        trains,
      };
    }
  }

  // Full Multi-Line Daily Timetable Generator across TPE/TXG/KHH MRT, All 3 LRTs, 13 Scenic Railways & 5 Cable Cars (+ TyMetro fallback)
  const buildSlots = (startM, endM, stepFn) => {
    const out = [];
    let t = startM;
    while (t <= endM + 0.01) {
      out.push(Math.round(t));
      const step = typeof stepFn === 'function' ? stepFn(t) : stepFn;
      t += Math.max(2, step);
    }
    return out;
  };

  const getLineDailyProfile = (lineCode, lSys, baseHw) => {
    const hw = Math.max(3, baseHw || 6);
    if (lSys === 'txg_mrt') {
      const fn = (m) => (m >= 1380 ? 12 : (m >= 420 && m <= 540) || (m >= 1020 && m <= 1170) ? 6 : 9);
      const s0 = buildSlots(360, 1440, fn);
      return {
        originTimes0: s0,
        originTimes1: s0.map((m, i) => m + (i % 2 === 0 ? 1 : 2)),
        operatingHoursZh: '06:00 – 00:00（每日營運）',
        peakHeadwayZh: '6 分鐘/班',
        offPeakHeadwayZh: '9 分鐘/班',
        lateHeadwayZh: '12 分鐘/班（23:00 後）',
        serviceClass: '一般列車',
        prefix: 'TC',
        suffix: '次',
      };
    }
    if (lSys === 'khh_mrt') {
      const fn = (m) => (m >= 1380 ? 12 : (m >= 420 && m <= 540) || (m >= 1020 && m <= 1170) ? 5 : 8);
      const s0 = buildSlots(355, 1440, fn);
      return {
        originTimes0: s0,
        originTimes1: s0.map((m) => m + 2),
        operatingHoursZh: '05:55 – 00:00（全年無休）',
        peakHeadwayZh: '5 分鐘/班',
        offPeakHeadwayZh: '8 分鐘/班',
        lateHeadwayZh: '12 分鐘/班（23:00 後）',
        serviceClass: '一般列車',
        prefix: lineCode.replace('KHH_', 'KH'),
        suffix: '次',
      };
    }
    if (lSys === 'lrt') {
      const isKhh = lineCode === 'KHH_LRT';
      const firstM = isKhh ? 390 : 360;
      const lastM = isKhh ? 1330 : 1440;
      const fn = (m) => ((m >= 420 && m <= 540) || (m >= 1020 && m <= 1170) ? 10 : 15);
      const s0 = buildSlots(firstM, lastM, fn);
      return {
        originTimes0: s0,
        originTimes1: s0.map((m) => m + 4),
        operatingHoursZh: isKhh ? '06:30 – 22:10（環狀營運）' : '06:00 – 00:00（每日營運）',
        peakHeadwayZh: '10 分鐘/班',
        offPeakHeadwayZh: '15 分鐘/班',
        lateHeadwayZh: '15 分鐘/班',
        serviceClass: '輕軌列車',
        prefix: lineCode.replace('TPE_', '').replace('KHH_', ''),
        suffix: '次',
      };
    }
    if (lSys === 'scenic_rail') {
      if (lineCode === 'AFR_MAIN') {
        return {
          originTimes0: [540, 600, 690],
          originTimes1: [600, 780, 870],
          operatingHoursZh: '09:00 – 16:30（對號林鐵班次）',
          peakHeadwayZh: '每日固定 3 往返',
          offPeakHeadwayZh: '需事先訂票乘車',
          lateHeadwayZh: '夜間停駛',
          serviceClass: '阿里山號',
          prefix: 'AFR',
          suffix: '次',
        };
      }
      if (lineCode === 'AFR_ZHUSHAN') {
        const s0 = [270, 300, 330, ...buildSlots(540, 960, 30)];
        return {
          originTimes0: s0,
          originTimes1: s0.map((m) => m + 15),
          operatingHoursZh: '04:30 – 16:30（觀日＋日間支線）',
          peakHeadwayZh: '觀日梯次 / 30 分鐘',
          offPeakHeadwayZh: '30 分鐘/班',
          lateHeadwayZh: '16:30 後收班',
          serviceClass: '觀日／支線列車',
          prefix: 'ZHU',
          suffix: '次',
        };
      }
      if (lineCode === 'TPS_BONG') {
        const s0 = buildSlots(450, 930, 60);
        return {
          originTimes0: s0,
          originTimes1: s0.map((m) => m + 30),
          operatingHoursZh: '07:30 – 16:00（整點／半點發車）',
          peakHeadwayZh: '60 分鐘/班',
          offPeakHeadwayZh: '60 分鐘/班',
          lateHeadwayZh: '16:00 後收班',
          serviceClass: '蹦蹦車',
          prefix: 'TPS',
          suffix: '號',
        };
      }
      if (lineCode === 'WULAI_CART') {
        const s0 = buildSlots(480, 1020, 15);
        return {
          originTimes0: s0,
          originTimes1: s0.map((m) => m + 7),
          operatingHoursZh: '08:00 – 17:00（每日營運）',
          peakHeadwayZh: '10–15 分鐘/班',
          offPeakHeadwayZh: '15 分鐘/班',
          lateHeadwayZh: '17:00 後收班',
          serviceClass: '觀光台車',
          prefix: 'WL',
          suffix: '號',
        };
      }
      if (lineCode === 'OLD_MT_RAIL') {
        const slots = [510, 600, 690, 810, 900, 990];
        return {
          originTimes0: slots,
          originTimes1: slots.map((m) => m + 30),
          operatingHoursZh: '08:30 – 17:00（預約梯次制）',
          peakHeadwayZh: '每日 6 預約梯次',
          offPeakHeadwayZh: '每梯次約 90 分鐘',
          lateHeadwayZh: '17:00 後收班',
          serviceClass: 'Rail Bike',
          prefix: 'OMR',
          suffix: '梯',
        };
      }
      if (lineCode === 'SHENAO_RB') {
        const s0 = buildSlots(540, 1020, 30);
        return {
          originTimes0: s0,
          originTimes1: s0.map((m) => m + 15),
          operatingHoursZh: '09:00 – 17:00（半小時梯次）',
          peakHeadwayZh: '30 分鐘/班',
          offPeakHeadwayZh: '30 分鐘/班',
          lateHeadwayZh: '17:00 後收班',
          serviceClass: 'Rail Bike',
          prefix: 'SAR',
          suffix: '梯',
        };
      }
      if (lineCode === 'TIANSONGPI') {
        const s0 = buildSlots(570, 1020, 30);
        return {
          originTimes0: s0,
          originTimes1: [],
          operatingHoursZh: '09:30 – 17:00（園區小火車）',
          peakHeadwayZh: '30 分鐘/班',
          offPeakHeadwayZh: '30 分鐘/班',
          lateHeadwayZh: '17:00 後收班',
          serviceClass: '園區小火車',
          prefix: 'TSP',
          suffix: '號',
        };
      }
      const stepSugar = lineCode === 'TSR_SUANTOU' ? 30 : 60;
      const s0 = buildSlots(540, 990, stepSugar);
      return {
        originTimes0: s0,
        originTimes1: s0.map((m) => m + 15),
        operatingHoursZh: '09:00 – 16:30（糖鐵五分車）',
        peakHeadwayZh: `${stepSugar} 分鐘/班`,
        offPeakHeadwayZh: `${stepSugar} 分鐘/班`,
        lateHeadwayZh: '16:30 後收班',
        serviceClass: '五分車',
        prefix: 'TSR',
        suffix: '次',
      };
    }
    if (lSys === 'cable_car') {
      const cfg =
        lineCode === 'CABLE_MAOKONG'
          ? { start: 540, end: 1260, step: 10, hours: '09:00 – 21:00（週一保養休園除外）' }
          : lineCode === 'CABLE_SML'
            ? { start: 600, end: 960, step: 12, hours: '10:00 – 16:00（視天候調整）' }
            : lineCode === 'CABLE_FORMOSAN'
              ? { start: 570, end: 990, step: 12, hours: '09:30 – 16:30（園區營運）' }
              : lineCode === 'CABLE_WULAI'
                ? { start: 510, end: 1020, step: 15, hours: '08:30 – 17:00（高空往復）' }
                : { start: 570, end: 1005, step: 15, hours: '09:30 – 16:45（園區營運）' };
      const s0 = buildSlots(cfg.start, cfg.end, cfg.step);
      return {
        originTimes0: s0,
        originTimes1: s0.map((m) => m + Math.floor(cfg.step / 2)),
        operatingHoursZh: cfg.hours,
        peakHeadwayZh: `${cfg.step} 分鐘/班`,
        offPeakHeadwayZh: `${cfg.step} 分鐘/班`,
        lateHeadwayZh: '收班後暫停載客',
        serviceClass: '空中纜車',
        prefix: lineCode.replace('CABLE_', 'CB').slice(0, 5),
        suffix: '號',
      };
    }
    if (lSys === 'ty_mrt') {
      const s0 = buildSlots(360, 1410, 15);
      return {
        originTimes0: s0,
        originTimes1: s0.map((m) => m + 7),
        operatingHoursZh: '06:00 – 23:30',
        peakHeadwayZh: '15 分鐘/班',
        offPeakHeadwayZh: '15 分鐘/班',
        lateHeadwayZh: '15 分鐘/班',
        serviceClass: lineCode === 'TY_AIR' ? '直達車' : '普通車',
        prefix: lineCode === 'TY_AIR' ? 'A直' : 'A普',
        suffix: '次',
      };
    }
    // tpe_mrt (default metro lines + Xinbeitou/Xiaobitan branch shuttles)
    const peakHw = Math.max(3, Math.round(hw * 0.7));
    const lateHw = Math.min(12, hw + 4);
    const fn = (m) => (m >= 1380 ? lateHw : (m >= 420 && m <= 540) || (m >= 1020 && m <= 1170) ? peakHw : hw);
    const s0 = buildSlots(360, 1440, fn);
    return {
      originTimes0: s0,
      originTimes1: s0.map((m, i) => m + (i % 2 === 0 ? 1 : 2)),
      operatingHoursZh: '06:00 – 00:00（全年無休）',
      peakHeadwayZh: `${peakHw}–${Math.max(peakHw + 1, hw)} 分鐘/班`,
      offPeakHeadwayZh: `${hw}–${hw + 2} 分鐘/班`,
      lateHeadwayZh: `${lateHw}–15 分鐘/班（23:00 後）`,
      serviceClass: '一般列車',
      prefix: lineCode.replace('TPE_', ''),
      suffix: '次',
    };
  };

  const resolveLineOrderedStations = (lc) => {
    const lMeta = RAIL_LINE_BY_CODE[lc] || {};
    const dMeta = LINE_DIRECTION_META[lc] || {};
    const pool = railTracks?.stations?.length ? railTracks.stations : RAIL_STATION_LIST;
    if (lc === 'TPE_R' && stnNorm === '新北投') {
      const bt = pool.find((s) => normalizeTwStationName(s.name_zh) === '北投') || RAIL_STATIONS.MRT_R22;
      return { ordered: [bt, stn].filter(Boolean), isBranchShuttle: true };
    }
    if (lc === 'TPE_G' && stnNorm === '小碧潭') {
      const qz = pool.find((s) => normalizeTwStationName(s.name_zh) === '七張') || {
        code: 'TPE_MRT_G03',
        ref: 'G03',
        name_zh: '七張',
        lat: 24.9752,
        lng: 121.5435,
      };
      return { ordered: [qz, stn].filter(Boolean), isBranchShuttle: true };
    }

    const lineOsm = pool.filter((s) => (s.lines || []).includes(lc));
    const segs = railTracks?.lines?.[lc]?.lines || [];
    let sortSeg = segs[0];
    let maxDegSq = Infinity;
    if (lc === 'TY_AIR' && segs.length >= 2) {
      sortSeg = [...segs[0], ...segs[1].slice(1)];
    } else if (lc === 'TPE_DLRT' && segs.length >= 2) {
      const onBlueOcean = /漁人碼頭|沙崙|海洋大學|台北海洋|V26|V27|V28/.test(`${stnNorm} ${stn.ref || ''} ${stn.code || ''}`);
      if (onBlueOcean) {
        let joinIdx = 0;
        let bestJoinD = Infinity;
        const pJoin = segs[1][0];
        for (let i = 0; i < segs[0].length; i++) {
          const d = (segs[0][i][0] - pJoin[0]) ** 2 + (segs[0][i][1] - pJoin[1]) ** 2;
          if (d < bestJoinD) {
            bestJoinD = d;
            joinIdx = i;
          }
        }
        sortSeg = [...segs[0].slice(0, joinIdx + 1), ...segs[1]];
        maxDegSq = 0.0035 ** 2;
      } else {
        maxDegSq = 0.0035 ** 2;
      }
    } else if ((lc === 'TPE_R' || lc === 'TPE_G') && Array.isArray(segs[0])) {
      maxDegSq = 0.0035 ** 2;
    } else if (lc === 'AFR_MAIN' && segs.length >= 2) {
      const sqD = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
      const startRef = [23.48043, 120.44213];
      let bestI = 0;
      let bestRev = false;
      let bestD = Infinity;
      segs.forEach((s, idx) => {
        if (!Array.isArray(s) || s.length < 2) return;
        const d0 = sqD(startRef, s[0]);
        const d1 = sqD(startRef, s[s.length - 1]);
        if (d0 < bestD) { bestD = d0; bestI = idx; bestRev = false; }
        if (d1 < bestD) { bestD = d1; bestI = idx; bestRev = true; }
      });
      const stitched = bestRev ? [...segs[bestI]].reverse() : [...segs[bestI]];
      const used = new Set([bestI]);
      while (used.size < segs.length) {
        const tail = stitched[stitched.length - 1];
        let nI = -1;
        let nRev = false;
        let nD = Infinity;
        segs.forEach((s, idx) => {
          if (used.has(idx) || !Array.isArray(s) || s.length < 2) return;
          const d0 = sqD(tail, s[0]);
          const d1 = sqD(tail, s[s.length - 1]);
          if (d0 < nD) { nD = d0; nI = idx; nRev = false; }
          if (d1 < nD) { nD = d1; nI = idx; nRev = true; }
        });
        if (nI === -1 || nD > 0.0028 ** 2) break;
        used.add(nI);
        stitched.push(...(nRev ? [...segs[nI]].reverse() : segs[nI]));
      }
      sortSeg = stitched;
      maxDegSq = Infinity;
    }

    let ordered = [];
    if (lineOsm.length >= 2 && Array.isArray(sortSeg) && sortSeg.length >= 2) {
      ordered = lineOsm
        .map((s) => {
          let bestI = 0;
          let bestD = Infinity;
          for (let i = 0; i < sortSeg.length; i++) {
            const d = (s.lat - sortSeg[i][0]) ** 2 + (s.lng - sortSeg[i][1]) ** 2;
            if (d < bestD) {
              bestD = d;
              bestI = i;
            }
          }
          return { s, bestI, bestD };
        })
        .filter((x) => x.bestD <= maxDegSq)
        .sort((a, b) => a.bestI - b.bestI)
        .map((x) => x.s);
    }
    if (ordered.length < 2) {
      ordered = (lMeta.stations || [])
        .map((sc) => RAIL_STATIONS[sc] || pool.find((s) => s.code === sc || s.ref === sc))
        .filter(Boolean);
    }
    if (ordered.length >= 2 && lc !== 'KHH_LRT' && lc !== 'TIANSONGPI' && dMeta.startCoord && dMeta.endCoord) {
      const first = ordered[0];
      const dToStart = haversineKm([first.lat, first.lng], dMeta.startCoord);
      const dToEnd = haversineKm([first.lat, first.lng], dMeta.endCoord);
      if (dToEnd < dToStart) ordered = [...ordered].reverse();
    }
    return { ordered, isBranchShuttle: false };
  };

  const primaryLc = (stn.lines || [])[0] || 'TPE_BL';
  const stnLines = stn.lines?.length ? stn.lines : [primaryLc];
  const allTrains = [];
  const classSet = new Set();
  const linesSummary = [];
  let primaryProfile = null;

  stnLines.forEach((lc) => {
    const lMeta = RAIL_LINE_BY_CODE[lc] || RAIL_LINE_BY_CODE[primaryLc] || {};
    const dMeta = LINE_DIRECTION_META[lc] || {};
    const lSys = lMeta.system || sys;
    const lcColor = lMeta.color || '#0070bd';
    const lcTextColor = getRailTextColor(lcColor);
    const { ordered, isBranchShuttle } = resolveLineOrderedStations(lc);
    const profile = getLineDailyProfile(lc, lSys, lMeta.headwayMin || 6);
    if (!primaryProfile) primaryProfile = profile;

    const cum = [0];
    for (let i = 1; i < ordered.length; i++) {
      cum.push(cum[i - 1] + estimateMetroHopMin(ordered[i - 1], ordered[i], lSys, lc === 'TY_AIR'));
    }
    let posIdx = ordered.findIndex(
      (s) => s.code === stn.code || (stn.ref && s.ref === stn.ref) || normalizeTwStationName(s.name_zh) === stnNorm
    );
    if (posIdx === -1 && ordered.length > 0 && Number.isFinite(stn.lat)) {
      let bestIdx = 0;
      let bestDist = Infinity;
      ordered.forEach((s, idx) => {
        const d = haversineKm([stn.lat, stn.lng], [s.lat, s.lng]);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = idx;
        }
      });
      posIdx = bestIdx;
    }
    if (posIdx === -1) posIdx = 0;

    const totalDur = Math.max(4, Math.round(cum[cum.length - 1] || 15));
    const offset0 = Math.round(cum[posIdx] || 0);
    const offset1 = Math.max(0, totalDur - offset0);
    const stopsCount = Math.max(2, ordered.length);

    const isLoop = lc === 'KHH_LRT' || lc === 'TIANSONGPI';
    const atStart =
      !isLoop &&
      (posIdx === 0 || (dMeta.startCoord && Number.isFinite(stn.lat) && haversineKm([stn.lat, stn.lng], dMeta.startCoord) < 0.32));
    const atEnd =
      !isLoop &&
      (posIdx === ordered.length - 1 ||
        (dMeta.endCoord && Number.isFinite(stn.lat) && haversineKm([stn.lat, stn.lng], dMeta.endCoord) < 0.32));

    const startName = dMeta.startDestZh || ordered[0]?.name_zh || stn.name_zh;
    const endName = dMeta.endDestZh || ordered[ordered.length - 1]?.name_zh || stn.name_zh;
    const dir0Label = isBranchShuttle ? `支線 · 往${endName}` : dMeta.dir0Zh || `往${endName}`;
    const dir1Label = isBranchShuttle ? `本線轉乘 · 往${startName}` : dMeta.dir1Zh || `往${startName}`;

    let lineTrainCount = 0;
    const addSlot = (origM, dKey, idx) => {
      const depM = Math.round(origM + (dKey === 0 ? offset0 : offset1));
      if (depM < 240 || depM > 1520) return;
      const dLabel = dKey === 0 ? dir0Label : dir1Label;
      const originZh = dKey === 0 ? startName : endName;
      const destZh = isLoop
        ? dKey === 0
          ? dMeta.endDestZh || '順行循環'
          : dMeta.startDestZh || '逆行循環'
        : dKey === 0
          ? endName
          : startName;
      const trainNo = `${profile.prefix}-${String(101 + idx * 2 + dKey).padStart(3, '0')}${profile.suffix}`;
      const rawTrainNo = trainNo.replace(/[次號梯]$/, '');
      const depTime = formatTaipeiHHMM(depM);
      const plat = resolveRailPlatform(stn.name_zh || stn.code, lc, dKey, profile.serviceClass, trainNo, dLabel, destZh);
      const remainingStops = isLoop
        ? Math.max(1, stopsCount - 1)
        : dKey === 0
          ? Math.max(1, stopsCount - 1 - posIdx)
          : Math.max(1, posIdx);
      classSet.add(profile.serviceClass);
      lineTrainCount += 1;
      allTrains.push({
        rawTrainNo,
        trainNo,
        serviceClass: profile.serviceClass,
        tripLineTag: '',
        dirKey: dKey,
        dirLabel: dLabel,
        originZh,
        destZh,
        arrTime: depTime,
        depTime,
        schedDepM: depM,
        delayMin: 0,
        hasLiveBoard: false,
        isOfficial: false,
        isPast: depM < nowMin - 1,
        minUntil: depM - nowMin,
        platform: plat.platform,
        trackShort: plat.short,
        stopsCount,
        remainingStops,
        totalDurationMin: totalDur,
        lineCode: lc,
        lineShortZh: RAIL_LINE_SHORT[lc]?.zh || lMeta.name_zh || lc,
        system: lSys,
        color: lcColor,
        textColor: lcTextColor,
      });
    };

    if (!atEnd || isLoop) {
      profile.originTimes0.forEach((m, idx) => addSlot(m, 0, idx));
    }
    if (!atStart || (isLoop && profile.originTimes1.length)) {
      profile.originTimes1.forEach((m, idx) => addSlot(m, 1, idx));
    }
    if (!allTrains.some((t) => t.lineCode === lc)) {
      profile.originTimes0.forEach((m, idx) => addSlot(m, 0, idx));
    }

    linesSummary.push({
      code: lc,
      shortZh: RAIL_LINE_SHORT[lc]?.zh || lMeta.name_zh || lc,
      color: lcColor,
      textColor: lcTextColor,
      count: lineTrainCount,
    });
  });

  allTrains.sort((a, b) => a.schedDepM - b.schedDepM || a.lineCode.localeCompare(b.lineCode));
  const primaryMeta = RAIL_LINE_BY_CODE[primaryLc] || {};
  const color = primaryMeta.color || '#0070bd';
  const textColor = getRailTextColor(color);
  const dir0Count = allTrains.filter((t) => t.dirKey === 0).length;
  const dir1Count = allTrains.filter((t) => t.dirKey === 1).length;
  const primaryDmeta = LINE_DIRECTION_META[primaryLc] || {};
  const sourceLabelZh =
    sys === 'scenic_rail'
      ? '觀光鐵道每日營運班次推估'
      : sys === 'cable_car'
        ? '空中纜車每日營運班次表'
        : sys === 'lrt'
          ? '輕軌全線全日班距時刻表'
          : '捷運全線全日班距時刻表';

  return {
    isOfficialDaily: false,
    isFullDaily: true,
    isMetroHeadway: true,
    sourceLabelZh,
    totalToday: allTrains.length,
    dir0Count,
    dir1Count,
    dir0Label: primaryDmeta.dir0Short ? `${primaryDmeta.dir0Short}行` : '南下 / 順行',
    dir1Label: primaryDmeta.dir1Short ? `${primaryDmeta.dir1Short}行` : '北上 / 逆行',
    firstDep: allTrains[0]?.depTime || '--:--',
    lastDep: allTrains[allTrains.length - 1]?.depTime || '--:--',
    operatingHoursZh: primaryProfile?.operatingHoursZh || '06:00 – 00:00（全年無休）',
    peakHeadwayZh: primaryProfile?.peakHeadwayZh || '4–6 分鐘/班',
    offPeakHeadwayZh: primaryProfile?.offPeakHeadwayZh || '6–9 分鐘/班',
    lateHeadwayZh: primaryProfile?.lateHeadwayZh || '10–15 分鐘/班（23:00 後）',
    totalLineStations: primaryMeta.stations?.length || 20,
    classes: Array.from(classSet),
    lines: linesSummary,
    color,
    textColor,
    trains: allTrains,
  };
}

export function getStationDetailedInfo(stn, railTracks = null, railSchedule = null) {
  if (!stn) return null;
  const sys = resolveStationSystem(stn);
  const stnNorm = normalizeTwStationName(stn.name_zh);
  const fullSched = getStationFullSchedule(stn, new Date(), railSchedule, null, railTracks);
  const cleanRef = stn.ref && !/^_[nN]\d+$/.test(stn.ref) ? String(stn.ref).trim() : '';
  const cleanCodeToken = stn.code && !/_[nN]\d+$/i.test(String(stn.code)) ? stn.code : '';
  const opMeta = SYSTEM_OPERATOR_LABEL[sys] || SYSTEM_OPERATOR_LABEL.tpe_mrt;

  if (sys === 'thsr') {
    const tMeta = THSR_META_BY_NORM[stnNorm];
    const displayCode = tMeta ? `高鐵 ${tMeta.code} 站` : cleanRef ? `高鐵 ${cleanRef} 站` : '台灣高鐵車站';
    return {
      displayCode,
      operatorZh: opMeta.zh,
      operatorEn: opMeta.en,
      kmLabel: tMeta ? `南港起點 ${tMeta.km} km` : '',
      structureZh: tMeta?.structureZh || '高鐵高架／地下車站',
      platformLayoutZh: tMeta?.platformLayoutZh || '第1月台 南下往左營、第2月台 北上往南港',
      ticketPolicyZh: '支援高鐵對號座、10–12車自由座、T Express 手機QR進站及悠遊/一卡通聯名卡（開自動加值）直刷',
      facilitiesZh: tMeta?.facilitiesZh || '人工與自動售票機、超商、哺乳室、無障礙電梯、計程車與快捷公車接駁區',
      firstLastSummary: fullSched?.totalToday
        ? `今日共 ${fullSched.totalToday} 班（首班 ${fullSched.firstDep} / 末班 ${fullSched.lastDep}）`
        : '營運時間 06:00 – 24:00',
      dailyTrainCount: fullSched?.totalToday || null,
    };
  }

  if (sys === 'tra') {
    let traSid = cleanRef;
    if (!traSid && railSchedule?.traStations) {
      const hit = Object.entries(railSchedule.traStations).find(([, nm]) => normalizeTwStationName(nm) === stnNorm);
      if (hit) traSid = hit[0];
    }
    const displayCode = traSid ? `台鐵 ${traSid}` : cleanCodeToken || '台鐵車站';
    return {
      displayCode,
      operatorZh: opMeta.zh,
      operatorEn: opMeta.en,
      kmLabel: '',
      structureZh: '臺鐵環島鐵路車站（含岸式/島式月台，依站等設有地下道或跨站天橋）',
      platformLayoutZh: '台北/萬華/板橋/松山採南北向獨立股道；一般站依南下(逆行)/北上(順行)月台候車',
      ticketPolicyZh: '2025/06新制里程遞減費率；電子票證無9折，享常客回饋 10%–20% 及 TPASS 月票（EMU3000／普悠瑪／太魯閣須持對號車票）',
      facilitiesZh: '自動售票機與驗票閘門、無障礙電梯、候車大廳，重點大站設有無障礙服務台與便當販賣',
      firstLastSummary: fullSched?.isOfficialDaily
        ? fullSched.totalToday > 0
          ? `今日表定停靠 ${fullSched.totalToday} 班（首班 ${fullSched.firstDep} / 末班 ${fullSched.lastDep}）`
          : '今日臺鐵官方時刻表無定期客運列車停靠（號誌/專車/季節站）'
        : '依各線每日首末班車時刻營運',
      dailyTrainCount: fullSched?.totalToday || null,
    };
  }

  if (sys === 'scenic_rail') {
    const lineSet = new Set(stn.lines || []);
    const isAfr = [...lineSet].some((c) => c.startsWith('AFR_'));
    const isWulai = lineSet.has('WULAI_CART');
    const isSugar = [...lineSet].some((c) => c.startsWith('TSR_'));
    const isRailBike = lineSet.has('OLD_MT_RAIL') || lineSet.has('SHENAO_RB');
    const isTaipingshan = lineSet.has('TPS_BONG');
    const isTiansongpi = lineSet.has('TIANSONGPI');
    const displayCode = cleanRef || cleanCodeToken || '觀光鐵道';
    const structureZh = isAfr
      ? '阿里山林業鐵路 762mm 窄軌登山車站（含森林月台／高山折返段）'
      : isWulai
        ? '烏來觀光台車（545mm 輕便山地軌道）風景區乘車站'
        : isSugar
          ? '台糖五分車（762mm 窄軌文化觀光小火車）乘車站'
          : isRailBike
            ? '廢線活化鐵道自行車（Rail Bike）觀光報到發車站'
            : isTaipingshan
              ? '太平山森林山地運材蹦蹦車觀光車站'
              : isTiansongpi
                ? '羅東林鐵天送埤複刻懷舊園區小火車站'
                : '台灣文化觀光輕便鐵道車站';
    const platformLayoutZh = isAfr
      ? '單線／會車交會森林月台（各支線或本線請依當日對號車票與現場站務引導候車）'
      : isRailBike
        ? '預約時段發車軌道月台（請提前 20 分鐘現場報到領取電動踏板車）'
        : '單線簡易觀光木造／遮棚月台，依現場公告梯次排隊登車';
    return {
      displayCode,
      operatorZh: opMeta.zh,
      operatorEn: opMeta.en,
      kmLabel: '',
      structureZh,
      platformLayoutZh,
      ticketPolicyZh: '觀光體驗專線（依林鐵／糖鐵／台車／Rail Bike 公告現場購票或預約，不適用一般捷運 TPASS）',
      facilitiesZh: '售票與觀光報到亭、導覽解說牌、遮陽休憩座椅與無障礙協助',
      firstLastSummary: fullSched?.totalToday
        ? `今日共 ${fullSched.totalToday} 班（首班 ${fullSched.firstDep} / 末班 ${fullSched.lastDep}）`
        : fullSched?.operatingHoursZh || '日間觀光營運時段（約 08:30 – 17:30，依季節與路線公告調整）',
      dailyTrainCount: fullSched?.totalToday || null,
    };
  }

  if (sys === 'cable_car') {
    const lineSet = new Set(stn.lines || []);
    const isMaokong = lineSet.has('CABLE_MAOKONG');
    const displayCode = cleanRef || cleanCodeToken || '空中纜車';
    return {
      displayCode,
      operatorZh: opMeta.zh,
      operatorEn: opMeta.en,
      kmLabel: '',
      structureZh: isMaokong
        ? '自動循環式高空觀光纜車站（支援一般車廂與水晶透視車廂）'
        : '景區高空觀光空中纜車站（單循環或往復式鋼索吊廂系統）',
      platformLayoutZh: isMaokong
        ? '上車月台分流「一般車廂」與「貓纜之眼水晶車廂」雙排隊動線，工作人員引導依序登廂'
        : '纜車升降進出月台（由現場站務人員引導登廂與安全關門；遇強風雷雨依規暫停）',
      ticketPolicyZh: isMaokong
        ? '支援悠遊卡、一卡通、單程票及貓纜暢遊一日票／套票'
        : '依園區／風景區售票規定購票乘車（含單程、來回或園區聯票）',
      facilitiesZh: '纜車售票機、無障礙電梯與登車通道、高空氣象警示看板與休憩大廳',
      firstLastSummary: fullSched?.totalToday
        ? `今日共 ${fullSched.totalToday} 梯次（首班 ${fullSched.firstDep} / 末班 ${fullSched.lastDep}）`
        : fullSched?.operatingHoursZh || (isMaokong ? '週二至日日間至夜間營運（週一保養休園，含國定假日除外）' : '景區日間營運時段（約 09:00 – 17:00，視天候與季節調整）'),
      dailyTrainCount: fullSched?.totalToday || null,
    };
  }

  const isTyMrt = sys === 'ty_mrt';
  const tyHasExp = isTyMrt && (stn.lines || []).includes('TY_AIR');
  const displayCode = cleanRef || cleanCodeToken || (sys === 'lrt' ? 'LRT 車站' : 'MRT 車站');
  const stnKeyNorm = normalizeTwStationName(stn.name_zh);
  const codeUp = (cleanRef || cleanCodeToken || '').toUpperCase();
  const isA13 = codeUp === 'A13' || stnKeyNorm === '機場第二航廈';
  const isA18 = codeUp === 'A18' || stnKeyNorm === '高鐵桃園' || stnKeyNorm === '高鐵桃園站';
  const isA21 = codeUp === 'A21' || stnKeyNorm === '環北';
  const isA22 = codeUp === 'A22' || stnKeyNorm === '老街溪';
  const structureZh = isTyMrt
    ? isA13
      ? '常態直達車(紫線 A1↔A13) 南端終點站｜普通車與尖峰延駛直達車續往高鐵桃園/環北/老街溪'
      : isA21
        ? '尖峰延駛直達車(紫線 A1↔A21) 南端終點站＋普通車(藍線 A1↔A22) 停靠站'
        : isA22
          ? '桃捷普通車(藍線 A1↔A22) 全線唯一南端終點站（紫線直達車止於 A13／A21，不達本站）'
          : tyHasExp
            ? `直達車(紫)＋普通車(藍) 共同停靠站${stn.expressPeakOnly ? '（直達車於尖峰時段延伸停靠）' : ''}`
            : '桃捷普通車(藍線) 專用停靠站（紫線機捷直達車過站不停）'
    : sys === 'lrt'
      ? '地面無障礙低地板月台車站'
      : '地下／高架捷運車站（配備全罩/半罩式月台門）';
  const platformLayoutZh = isTyMrt
    ? stnKeyNorm === '台北' || stnKeyNorm === 'A1台北' || codeUp === 'A1'
      ? '第1–2月台：紫色機捷直達車（第1月台常態往A13／第2月台往A13或尖峰延駛A21，附預辦登機）｜ 第3–4月台：藍色桃捷普通車（每站停至A22老街溪）'
      : stnKeyNorm === '長庚醫院' || codeUp === 'A8'
        ? '1/4月台：藍色普通車（1月台往老街溪 / 4月台往台北）｜ 2/3月台：紫色直達車（2月台往機場/延駛環北 / 3月台往台北，同向跨月台轉乘）'
        : isA13
          ? '島式雙向月台：常態直達車(A1↔A13) 於此終端折返；尖峰延駛直達車(至A21)與普通車(至A22)續行往南'
          : isA21
            ? '島式雙向月台：尖峰延駛直達車(A1↔A21) 於此終點折返；普通車(A1↔A22) 第1月台續往 A22 老街溪、第2月台北上往台北'
            : isA22
              ? '島式終端月台：普通車(A1↔A22) 唯一南端起訖終點（無直達車班次，需轉乘直達車請於 A21/A18/A13 換乘）'
              : isA18 || stnKeyNorm === '新北產業園區' || stnKeyNorm === '坑口' || stnKeyNorm === '領航' || stnKeyNorm === '高鐵桃園'
                ? `第2月台(南下) 往機場/A22老街溪、第3月台(北上) 往A1台北（${tyHasExp ? '直達車／普通車共同停靠 · 袋型待避月台' : '僅普通車停靠 · 中央為直達車通過軌'}）`
                : tyHasExp
                  ? '第1月台(南下) 往A13機場/A21環北/A22老街溪、第2月台(北上) 往A1台北（直達車／普通車共同停靠）'
                  : '第1月台(南下) 往A22老街溪、第2月台(北上) 往A1台北（僅普通車停靠 · 直達車過站不停）'
    : '雙向獨立或平行跨線月台（見時刻表各方向月台編號）';

  return {
    displayCode,
    operatorZh: opMeta.zh,
    operatorEn: opMeta.en,
    kmLabel: '',
    structureZh,
    platformLayoutZh,
    ticketPolicyZh: sys === 'lrt'
      ? '支援一卡通／悠遊卡／icash 與在地 TPASS 月票'
      : isTyMrt
        ? '悠遊卡／一卡通／icash／TPASS 基北北桃 1200 月票（直達車與普通車採相同里程票價，最高單程 NT$150）'
        : '單程代幣／QR 乘車碼／悠遊卡／一卡通／icash 2.0 及 TPASS 通勤月票全線適用，轉乘市區公車享折扣',
    facilitiesZh: '自動加值售票機、無障礙電梯、哺乳室、充電座、緊急通話對講機與洗手間',
    firstLastSummary: fullSched?.totalToday
      ? `今日共 ${fullSched.totalToday} 班（首班 ${fullSched.firstDep} / 末班 ${fullSched.lastDep}）`
      : fullSched?.operatingHoursZh || '營運時間 06:00 – 00:00',
    dailyTrainCount: fullSched?.totalToday || null,
  };
}
