// Comprehensive All-Taiwan Rail Joint Interchange Hubs (五鐵／四鐵／三鐵／雙鐵／捷運平行轉乘)
// Combines official THSR, TRA, Taipei/Airport/Taichung/Kaohsiung MRT & LRT schedules + authentic track platforms.

import {
  RAIL_LINE_BY_CODE,
  RAIL_STATION_LIST,
  estimateLiveRailDepartures,
  formatTaipeiHHMM,
  normalizeTwStationName,
} from './twRailData';
import { RAIL_LINE_SHORT, getRailTextColor } from '../utils/railPlatform';
import { haversineKm } from '../utils/metrics';

export { RAIL_LINE_SHORT, getRailTextColor };

export const RAIL_INTERCHANGE_HUBS = [
  // ===== 北北基桃 Super-Hubs & Metro Interchanges =====
  {
    id: 'hub_taipei',
    region: 'north',
    countyId: 'tpe',
    zh: '台北車站（五鐵共構）',
    en: 'Taipei Main Station (5-Rail Hub)',
    shortZh: '台北五鐵',
    tier: 'multi',
    badgeZh: '五鐵共構',
    lat: 25.0478,
    lng: 121.517,
    walkNoteZh: '地下B1–B4連通道貫通高鐵/台鐵/北捷紅藍線；西側步行約5分鐘接機捷A1直達/普通及北門綠線',
    walkNoteEn: 'Underground concourse links THSR, TRA, MRT Blue/Red; 5m walk to Airport MRT A1 & Beimen',
    lineCodes: ['THSR', 'TRA_WEST', 'TPE_BL', 'TPE_R', 'TY_AIR', 'TY_COM', 'TPE_G'],
    members: [
      { code: 'THSR_TPE', altCodes: ['THSR_n3933501987'], nameNorm: '台北', lineCodes: ['THSR'], walkMins: 0 },
      { code: 'TRA_1000', altCodes: ['TRA_TPE'], nameNorm: '台北', lineCodes: ['TRA_WEST'], walkMins: 0 },
      { code: 'TPE_MRT_R10BL12', altCodes: ['MRT_BL12'], nameNorm: '台北', lineCodes: ['TPE_BL', 'TPE_R'], walkMins: 2 },
      { code: 'TY_MRT_A1', altCodes: ['TY_A1'], nameNorm: '台北', lineCodes: ['TY_AIR', 'TY_COM'], walkMins: 5 },
      { code: 'TPE_MRT_G13', altCodes: [], nameNorm: '北門', lineCodes: ['TPE_G'], walkMins: 6 },
    ],
  },
  {
    id: 'hub_banqiao',
    region: 'north',
    countyId: 'ntpc',
    zh: '板橋車站（四鐵共構）',
    en: 'Banqiao Station (4-Rail Hub)',
    shortZh: '板橋四鐵',
    tier: 'multi',
    badgeZh: '四鐵共構',
    lat: 25.01395,
    lng: 121.46412,
    walkNoteZh: '高鐵/台鐵與板南線地下直通，經天橋或地下連通道約3分鐘達新北環狀線板橋站',
    walkNoteEn: 'THSR/TRA/Blue direct; 3m concourse walk to Circular Line',
    lineCodes: ['THSR', 'TRA_WEST', 'TPE_BL', 'TPE_Y'],
    members: [
      { code: 'THSR_BNQ', altCodes: ['THSR_n3933530681'], nameNorm: '板橋', lineCodes: ['THSR'], walkMins: 0 },
      { code: 'TRA_1020', altCodes: ['TRA_BNQ'], nameNorm: '板橋', lineCodes: ['TRA_WEST'], walkMins: 0 },
      { code: 'TPE_MRT_Y16', altCodes: ['MRT_BL07'], nameNorm: '板橋', lineCodes: ['TPE_BL', 'TPE_Y'], walkMins: 3 },
    ],
  },
  {
    id: 'hub_nangang',
    region: 'north',
    countyId: 'tpe',
    zh: '南港車站（三鐵共構）',
    en: 'Nangang Station (3-Rail Hub)',
    shortZh: '南港三鐵',
    tier: 'multi',
    badgeZh: '三鐵共構',
    lat: 25.0528,
    lng: 121.6067,
    walkNoteZh: 'B1–B3 站內電梯直通高鐵南港、台鐵南港與北捷板南線，轉乘約2分鐘',
    walkNoteEn: 'Direct 2m vertical transfer across THSR, TRA & MRT Blue Line',
    lineCodes: ['THSR', 'TRA_WEST', 'TPE_BL'],
    members: [
      { code: 'THSR_NAG', altCodes: ['THSR_n4275358087'], nameNorm: '南港', lineCodes: ['THSR'], walkMins: 0 },
      { code: 'TRA_980', altCodes: ['TRA_NAG'], nameNorm: '南港', lineCodes: ['TRA_WEST'], walkMins: 0 },
      { code: 'TPE_MRT_BL22', altCodes: ['MRT_BL22'], nameNorm: '南港', lineCodes: ['TPE_BL'], walkMins: 2 },
    ],
  },
  {
    id: 'hub_songshan',
    region: 'north',
    countyId: 'tpe',
    zh: '松山車站（雙鐵共構）',
    en: 'Songshan Station (TRA + Green Line)',
    shortZh: '松山雙鐵',
    tier: 'multi',
    badgeZh: '雙鐵轉乘',
    lat: 25.0496,
    lng: 121.578,
    walkNoteZh: '台鐵地下大廳直通北捷松山新店線終點站，轉乘約2分鐘',
    walkNoteEn: 'Underground hall directly links TRA & MRT Green Line',
    lineCodes: ['TRA_WEST', 'TPE_G'],
    members: [
      { code: 'TRA_990', altCodes: ['TRA_SON'], nameNorm: '松山', lineCodes: ['TRA_WEST'], walkMins: 0 },
      { code: 'TPE_MRT_G19', altCodes: ['MRT_G19'], nameNorm: '松山', lineCodes: ['TPE_G'], walkMins: 2 },
    ],
  },
  {
    id: 'hub_taoyuan_hsr',
    region: 'north',
    countyId: 'tyn',
    zh: '高鐵桃園 / A18（雙鐵轉乘）',
    en: 'THSR Taoyuan / Airport MRT A18',
    shortZh: '桃園高鐵',
    tier: 'multi',
    badgeZh: '雙鐵轉乘',
    lat: 25.0124,
    lng: 121.2134,
    walkNoteZh: '高鐵桃園站B1連通道步行約3分鐘直達桃捷普通車／尖峰延伸直達車A18站（通往機場約16分鐘）',
    walkNoteEn: '3m walkway connects THSR Taoyuan & Taoyuan Metro A18',
    lineCodes: ['THSR', 'TY_AIR', 'TY_COM'],
    members: [
      { code: 'THSR_TYN', altCodes: ['THSR_n6073153485'], nameNorm: '桃園', lineCodes: ['THSR'], walkMins: 0 },
      { code: 'TY_MRT_A18', altCodes: ['TY_A18'], nameNorm: '高鐵桃園', lineCodes: ['TY_AIR', 'TY_COM'], walkMins: 3 },
    ],
  },
  {
    id: 'hub_xinbei_ind',
    region: 'north',
    countyId: 'ntpc',
    zh: '新北產業園區（環狀＋機捷）',
    en: 'New Taipei Ind. Park (Circular + Airport MRT)',
    shortZh: '新北產園',
    tier: 'multi',
    badgeZh: '雙捷直通',
    lat: 25.0616,
    lng: 121.4596,
    walkNoteZh: '高架轉乘天橋步行2分鐘直達機捷A3預辦登機（直達車／普通車皆停靠）與環狀線',
    walkNoteEn: '2m elevated skybridge between Circular Line Y20 & Airport MRT A3',
    lineCodes: ['TY_AIR', 'TY_COM', 'TPE_Y'],
    members: [
      { code: 'TY_MRT_A3', altCodes: ['TY_A3'], nameNorm: '新北產業園區', lineCodes: ['TY_AIR', 'TY_COM'], walkMins: 0 },
      { code: 'TPE_MRT_Y20', altCodes: ['MRT_Y20', 'MRT_Y17'], nameNorm: '新北產業園區', lineCodes: ['TPE_Y'], walkMins: 2 },
    ],
  },
  {
    id: 'hub_sanchong',
    region: 'north',
    countyId: 'ntpc',
    zh: '三重站（中和新蘆＋桃捷普通A2）',
    en: 'Sanchong (Orange + Taoyuan Metro A2)',
    shortZh: '三重雙捷',
    tier: 'metro',
    badgeZh: '雙捷轉乘',
    lat: 25.0558,
    lng: 121.4839,
    walkNoteZh: '付費區連通道約2分鐘往來中和新蘆線與桃捷藍線普通車A2站（紫線直達車過站不停）',
    walkNoteEn: '2m concourse link between Orange Line & Taoyuan Commuter A2 (Express skips)',
    lineCodes: ['TPE_O', 'TY_COM'],
    members: [
      { code: 'TPE_MRT_O15', altCodes: ['MRT_O15'], nameNorm: '三重', lineCodes: ['TPE_O'], walkMins: 0 },
      { code: 'TY_MRT_A2', altCodes: ['TY_A2'], nameNorm: '三重', lineCodes: ['TY_COM'], walkMins: 2 },
    ],
  },
  {
    id: 'hub_ximen',
    region: 'north',
    countyId: 'tpe',
    zh: '西門（板南／綠線 平行轉乘）',
    en: 'Ximen (Cross-Platform Transfer)',
    shortZh: '西門',
    tier: 'metro',
    badgeZh: '平行轉乘',
    lat: 25.0421,
    lng: 121.5083,
    walkNoteZh: '同月台跨邊平行轉乘（1⇄2月台、3⇄4月台免上下樓）',
    walkNoteEn: 'Same-level cross-platform transfer across Blue & Green lines',
    lineCodes: ['TPE_BL', 'TPE_G'],
    members: [
      { code: 'TPE_MRT_G12BL11', altCodes: ['MRT_BL11'], nameNorm: '西門', lineCodes: ['TPE_BL', 'TPE_G'], walkMins: 1 },
    ],
  },
  {
    id: 'hub_cks',
    region: 'north',
    countyId: 'tpe',
    zh: '中正紀念堂（紅／綠線 平行轉乘）',
    en: 'CKS Memorial Hall (Cross-Platform)',
    shortZh: '中正紀念堂',
    tier: 'metro',
    badgeZh: '平行轉乘',
    lat: 25.0327,
    lng: 121.5183,
    walkNoteZh: '淡水信義線與松山新店線同月台平行轉乘（1⇄2月台、3⇄4月台）',
    walkNoteEn: 'Same-level cross-platform transfer across Red & Green lines',
    lineCodes: ['TPE_R', 'TPE_G'],
    members: [
      { code: 'TPE_MRT_R08G10', altCodes: ['MRT_R08'], nameNorm: '中正紀念堂', lineCodes: ['TPE_R', 'TPE_G'], walkMins: 1 },
    ],
  },
  {
    id: 'hub_guting',
    region: 'north',
    countyId: 'tpe',
    zh: '古亭（綠／橘線 平行轉乘）',
    en: 'Guting (Cross-Platform Transfer)',
    shortZh: '古亭',
    tier: 'metro',
    badgeZh: '平行轉乘',
    lat: 25.0263,
    lng: 121.5229,
    walkNoteZh: '松山新店線與中和新蘆線同月台平行轉乘（1⇄2月台、3⇄4月台）',
    walkNoteEn: 'Same-level cross-platform transfer across Green & Orange lines',
    lineCodes: ['TPE_G', 'TPE_O'],
    members: [
      { code: 'TPE_MRT_O05G09', altCodes: ['MRT_G09'], nameNorm: '古亭', lineCodes: ['TPE_G', 'TPE_O'], walkMins: 1 },
    ],
  },
  {
    id: 'hub_dongmen',
    region: 'north',
    countyId: 'tpe',
    zh: '東門（紅／橘線 平行轉乘）',
    en: 'Dongmen (Cross-Platform Transfer)',
    shortZh: '東門',
    tier: 'metro',
    badgeZh: '平行轉乘',
    lat: 25.0338,
    lng: 121.5287,
    walkNoteZh: '淡水信義線與中和新蘆線同月台平行轉乘（1⇄2月台、3⇄4月台）',
    walkNoteEn: 'Same-level cross-platform transfer across Red & Orange lines',
    lineCodes: ['TPE_R', 'TPE_O'],
    members: [
      { code: 'TPE_MRT_O06R07', altCodes: ['MRT_R07'], nameNorm: '東門', lineCodes: ['TPE_R', 'TPE_O'], walkMins: 1 },
    ],
  },
  {
    id: 'hub_zhongxiao_xinsheng',
    region: 'north',
    countyId: 'tpe',
    zh: '忠孝新生（板南＋橘線）',
    en: 'Zhongxiao Xinsheng (Blue + Orange)',
    shortZh: '忠孝新生',
    tier: 'metro',
    badgeZh: '雙捷轉乘',
    lat: 25.0423,
    lng: 121.5329,
    walkNoteZh: '垂直扶梯連接B2板南線與B4中和新蘆線，轉乘約2分鐘',
    walkNoteEn: 'Vertical transfer between Blue (B2) & Orange (B4) lines',
    lineCodes: ['TPE_BL', 'TPE_O'],
    members: [
      { code: 'TPE_MRT_BL14O07', altCodes: ['MRT_BL14'], nameNorm: '忠孝新生', lineCodes: ['TPE_BL', 'TPE_O'], walkMins: 2 },
    ],
  },
  {
    id: 'hub_zhongxiao_fuxing',
    region: 'north',
    countyId: 'tpe',
    zh: '忠孝復興（板南＋文湖線）',
    en: 'Zhongxiao Fuxing (Blue + Brown)',
    shortZh: '忠孝復興',
    tier: 'metro',
    badgeZh: '雙捷轉乘',
    lat: 25.0416,
    lng: 121.5437,
    walkNoteZh: '大型手扶梯連通B3地下板南線與高架3F文湖線，約3分鐘',
    walkNoteEn: 'Long escalators link underground Blue & elevated Brown lines',
    lineCodes: ['TPE_BL', 'TPE_BR'],
    members: [
      { code: 'TPE_MRT_BR10BL15', altCodes: ['MRT_BL15'], nameNorm: '忠孝復興', lineCodes: ['TPE_BL', 'TPE_BR'], walkMins: 3 },
    ],
  },
  {
    id: 'hub_zhongshan',
    region: 'north',
    countyId: 'tpe',
    zh: '中山（紅＋綠線）',
    en: 'Zhongshan (Red + Green)',
    shortZh: '中山',
    tier: 'metro',
    badgeZh: '雙捷轉乘',
    lat: 25.0527,
    lng: 121.5204,
    walkNoteZh: '站內垂直扶梯往返淡水信義線與松山新店線，約2分鐘',
    walkNoteEn: 'Direct 2m transfer between Red & Green lines',
    lineCodes: ['TPE_R', 'TPE_G'],
    members: [
      { code: 'TPE_MRT_R11G14', altCodes: ['MRT_R11'], nameNorm: '中山', lineCodes: ['TPE_R', 'TPE_G'], walkMins: 2 },
    ],
  },
  {
    id: 'hub_minquan_w',
    region: 'north',
    countyId: 'tpe',
    zh: '民權西路（紅＋橘線）',
    en: 'Minquan W. Rd. (Red + Orange)',
    shortZh: '民權西路',
    tier: 'metro',
    badgeZh: '雙捷轉乘',
    lat: 25.0629,
    lng: 121.5193,
    walkNoteZh: '紅線高架/地下與橘線B3穿堂連通，轉乘約2分鐘',
    walkNoteEn: '2m transfer between Red & Orange lines',
    lineCodes: ['TPE_R', 'TPE_O'],
    members: [
      { code: 'TPE_MRT_R13O11', altCodes: ['MRT_R13'], nameNorm: '民權西路', lineCodes: ['TPE_R', 'TPE_O'], walkMins: 2 },
    ],
  },
  {
    id: 'hub_songjiang_nanjing',
    region: 'north',
    countyId: 'tpe',
    zh: '松江南京（綠＋橘線）',
    en: 'Songjiang Nanjing (Green + Orange)',
    shortZh: '松江南京',
    tier: 'metro',
    badgeZh: '雙捷轉乘',
    lat: 25.052,
    lng: 121.533,
    walkNoteZh: '地下穿堂層垂直轉乘綠線與橘線，約2分鐘',
    walkNoteEn: '2m transfer between Green & Orange lines',
    lineCodes: ['TPE_G', 'TPE_O'],
    members: [
      { code: 'TPE_MRT_O08G15', altCodes: ['MRT_G15'], nameNorm: '松江南京', lineCodes: ['TPE_G', 'TPE_O'], walkMins: 2 },
    ],
  },
  {
    id: 'hub_nanjing_fuxing',
    region: 'north',
    countyId: 'tpe',
    zh: '南京復興（綠＋文湖線）',
    en: 'Nanjing Fuxing (Green + Brown)',
    shortZh: '南京復興',
    tier: 'metro',
    badgeZh: '雙捷轉乘',
    lat: 25.0523,
    lng: 121.544,
    walkNoteZh: '地下綠線與高架文湖線扶梯連通，轉乘約3分鐘',
    walkNoteEn: '3m escalator transfer between Green & Brown lines',
    lineCodes: ['TPE_G', 'TPE_BR'],
    members: [
      { code: 'TPE_MRT_BR11G16', altCodes: ['MRT_G16'], nameNorm: '南京復興', lineCodes: ['TPE_G', 'TPE_BR'], walkMins: 3 },
    ],
  },
  {
    id: 'hub_daan',
    region: 'north',
    countyId: 'tpe',
    zh: '大安（紅＋文湖線）',
    en: 'Daan (Red + Brown)',
    shortZh: '大安',
    tier: 'metro',
    badgeZh: '雙捷轉乘',
    lat: 25.033,
    lng: 121.5435,
    walkNoteZh: '地下信義線與高架文湖線轉乘約2分鐘',
    walkNoteEn: '2m transfer between Red & Brown lines',
    lineCodes: ['TPE_R', 'TPE_BR'],
    members: [
      { code: 'TPE_MRT_BR09R05', altCodes: ['MRT_R05'], nameNorm: '大安', lineCodes: ['TPE_R', 'TPE_BR'], walkMins: 2 },
    ],
  },
  {
    id: 'hub_nangang_ex',
    region: 'north',
    countyId: 'tpe',
    zh: '南港展覽館（板南＋文湖線）',
    en: 'Nangang Exhibition Ctr (Blue + Brown)',
    shortZh: '南展雙捷',
    tier: 'metro',
    badgeZh: '雙捷終點',
    lat: 25.0554,
    lng: 121.6175,
    walkNoteZh: '兩大幹線終點站，地下板南線轉高架文湖線約3分鐘',
    walkNoteEn: '3m terminal transfer between Blue & Brown lines',
    lineCodes: ['TPE_BL', 'TPE_BR'],
    members: [
      { code: 'TPE_MRT_BL23', altCodes: ['MRT_BL23'], nameNorm: '南港展覽館', lineCodes: ['TPE_BL', 'TPE_BR'], walkMins: 3 },
    ],
  },
  {
    id: 'hub_dapinglin',
    region: 'north',
    countyId: 'ntpc',
    zh: '大坪林（綠＋新北環狀線）',
    en: 'Dapinglin (Green + Circular)',
    shortZh: '大坪林',
    tier: 'metro',
    badgeZh: '雙捷轉乘',
    lat: 24.9829,
    lng: 121.5414,
    walkNoteZh: '站內連通松山新店線與環狀線起點，約2分鐘',
    walkNoteEn: '2m direct transfer between Green Line & Circular Line',
    lineCodes: ['TPE_G', 'TPE_Y'],
    members: [
      { code: 'TPE_MRT_G04', altCodes: ['MRT_G04'], nameNorm: '大坪林', lineCodes: ['TPE_G', 'TPE_Y'], walkMins: 2 },
    ],
  },
  {
    id: 'hub_hongshulin',
    region: 'north',
    countyId: 'ntpc',
    zh: '紅樹林（紅線＋淡海輕軌）',
    en: 'Hongshulin (Red Line + Danhai LRT)',
    shortZh: '紅樹林',
    tier: 'multi',
    badgeZh: '捷運輕軌',
    lat: 25.1544,
    lng: 121.4589,
    walkNoteZh: '出站步行天橋約2分鐘接淡海輕軌V01站（綠山/藍海線）',
    walkNoteEn: '2m walkway connecting Red Line R27 & Danhai LRT V01',
    lineCodes: ['TPE_R', 'TPE_DLRT'],
    members: [
      { code: 'TPE_MRT_R27', altCodes: ['MRT_R27'], nameNorm: '紅樹林', lineCodes: ['TPE_R'], walkMins: 0 },
      { code: 'LRT_V01', altCodes: [], nameNorm: '紅樹林', lineCodes: ['TPE_DLRT'], walkMins: 2 },
    ],
  },
  {
    id: 'hub_shisizhang',
    region: 'north',
    countyId: 'ntpc',
    zh: '十四張（環狀線＋安坑輕軌）',
    en: 'Shisizhang (Circular + Ankeng LRT)',
    shortZh: '十四張',
    tier: 'multi',
    badgeZh: '捷運輕軌',
    lat: 24.98418,
    lng: 121.52749,
    walkNoteZh: '高架轉乘天橋步行2分鐘直通環狀線與安坑輕軌K09',
    walkNoteEn: '2m skybridge links Circular Line Y08 & Ankeng LRT K09',
    lineCodes: ['TPE_Y', 'TPE_KLRT'],
    members: [
      { code: 'TPE_MRT_Y08', altCodes: [], nameNorm: '十四張', lineCodes: ['TPE_Y'], walkMins: 0 },
      { code: 'LRT_K09', altCodes: [], nameNorm: '十四張', lineCodes: ['TPE_KLRT'], walkMins: 2 },
    ],
  },
  {
    id: 'hub_ruifang',
    region: 'north',
    countyId: 'ntpc',
    zh: '瑞芳（台鐵東部幹線＋平溪/深澳線）',
    en: 'Ruifang (Eastern Trunk + Pingxi Branch)',
    shortZh: '瑞芳',
    tier: 'tra',
    badgeZh: '台鐵支線',
    lat: 25.10911,
    lng: 121.80628,
    walkNoteZh: '同一車站跨月台轉乘台鐵東部幹線與平溪／深澳觀光支線（第3月台）',
    walkNoteEn: 'Same-station platform transfer for Eastern Trunk & Pingxi Line',
    lineCodes: ['TRA_EAST', 'TRA_PINGXI'],
    members: [
      { code: 'TRA_7360', altCodes: ['TRA_RFG'], nameNorm: '瑞芳', lineCodes: ['TRA_EAST', 'TRA_PINGXI'], walkMins: 1 },
    ],
  },

  // ===== 桃竹苗中彰 Central & Hsinchu Hubs =====
  {
    id: 'hub_hsinchu_hsr',
    region: 'central',
    countyId: 'hsq',
    zh: '高鐵新竹 / 台鐵六家（雙鐵共構）',
    en: 'THSR Hsinchu / TRA Liujia',
    shortZh: '新竹高鐵',
    tier: 'multi',
    badgeZh: '雙鐵轉乘',
    lat: 24.8176,
    lng: 121.042,
    walkNoteZh: '高架連通道步行約2分鐘直通台鐵六家站往竹北／新竹市區（約20分鐘）',
    walkNoteEn: '2m skybridge links THSR Hsinchu & TRA Liujia shuttle to Hsinchu',
    lineCodes: ['THSR', 'TRA_NEIWAN'],
    members: [
      { code: 'THSR_HSZ', altCodes: ['THSR_n3933501989'], nameNorm: '新竹', lineCodes: ['THSR'], walkMins: 0 },
      { code: 'TRA_1194', altCodes: [], nameNorm: '六家', lineCodes: ['TRA_NEIWAN'], walkMins: 2 },
    ],
  },
  {
    id: 'hub_hsinchu_tra',
    region: 'central',
    countyId: 'hsz',
    zh: '新竹車站（西部幹線＋內灣/六家線）',
    en: 'TRA Hsinchu (West Trunk + Neiwan/Liujia)',
    shortZh: '新竹台鐵',
    tier: 'tra',
    badgeZh: '幹線支線',
    lat: 24.8016,
    lng: 120.9716,
    walkNoteZh: '同站轉乘台鐵西部幹線對號／區間列車與內灣／六家支線（第3月台）',
    walkNoteEn: 'Same-station transfer for TRA West Trunk & Neiwan/Liujia Branch',
    lineCodes: ['TRA_WEST', 'TRA_NEIWAN'],
    members: [
      { code: 'TRA_1210', altCodes: ['TRA_HSZ'], nameNorm: '新竹', lineCodes: ['TRA_WEST', 'TRA_NEIWAN'], walkMins: 1 },
    ],
  },
  {
    id: 'hub_miaoli_hsr',
    region: 'central',
    countyId: 'mia',
    zh: '高鐵苗栗 / 台鐵豐富（雙鐵共構）',
    en: 'THSR Miaoli / TRA Fengfu',
    shortZh: '苗栗雙鐵',
    tier: 'multi',
    badgeZh: '雙鐵轉乘',
    lat: 24.6075,
    lng: 120.8295,
    walkNoteZh: '出高鐵站連通道步行約3分鐘直達台鐵豐富車站',
    walkNoteEn: '3m walkway connects THSR Miaoli & TRA Fengfu Station',
    lineCodes: ['THSR', 'TRA_WEST'],
    members: [
      { code: 'THSR_MIA', altCodes: ['THSR_n3870833272'], nameNorm: '苗栗', lineCodes: ['THSR'], walkMins: 0 },
      { code: 'TRA_3150', altCodes: [], nameNorm: '豐富', lineCodes: ['TRA_WEST'], walkMins: 3 },
    ],
  },
  {
    id: 'hub_taichung_hsr',
    region: 'central',
    countyId: 'txg',
    zh: '台中高鐵 / 新烏日 / 中捷（三鐵共構）',
    en: 'HSR Taichung / Xinwuri / MRT Green',
    shortZh: '台中三鐵',
    tier: 'multi',
    badgeZh: '三鐵共構',
    lat: 24.111,
    lng: 120.615,
    walkNoteZh: '二樓大廳連通道無障礙互通高鐵台中、台鐵新烏日及台中捷運綠線（約3分鐘）',
    walkNoteEn: '3m concourse connects THSR Taichung, TRA Xinwuri & MRT Green Line',
    lineCodes: ['THSR', 'TRA_WEST', 'TXG_G'],
    members: [
      { code: 'THSR_TXG', altCodes: ['THSR_n3833813273'], nameNorm: '台中', lineCodes: ['THSR'], walkMins: 0 },
      { code: 'TRA_3340', altCodes: ['TRA_XWU'], nameNorm: '新烏日', lineCodes: ['TRA_WEST'], walkMins: 3 },
      { code: 'TXG_MRT_119', altCodes: ['TXG_119'], nameNorm: '高鐵台中', lineCodes: ['TXG_G'], walkMins: 2 },
    ],
  },
  {
    id: 'hub_songzhu',
    region: 'central',
    countyId: 'txg',
    zh: '松竹（台鐵＋台中捷運綠線）',
    en: 'Songzhu (TRA + Taichung MRT)',
    shortZh: '松竹雙鐵',
    tier: 'multi',
    badgeZh: '雙鐵共構',
    lat: 24.1806,
    lng: 120.7016,
    walkNoteZh: '高架空橋約2分鐘共構轉乘台鐵山線與台中捷運綠線',
    walkNoteEn: '2m skybridge links TRA Mountain Line & Taichung MRT',
    lineCodes: ['TRA_WEST', 'TXG_G'],
    members: [
      { code: 'TRA_3270', altCodes: [], nameNorm: '松竹', lineCodes: ['TRA_WEST'], walkMins: 0 },
      { code: 'TXG_MRT_104', altCodes: ['TXG_104'], nameNorm: '松竹', lineCodes: ['TXG_G'], walkMins: 2 },
    ],
  },
  {
    id: 'hub_daqing',
    region: 'central',
    countyId: 'txg',
    zh: '大慶（台鐵＋台中捷運綠線）',
    en: 'Daqing (TRA + Taichung MRT)',
    shortZh: '大慶雙鐵',
    tier: 'multi',
    badgeZh: '雙鐵共構',
    lat: 24.1194,
    lng: 120.6478,
    walkNoteZh: '跨站天橋約2分鐘互通台鐵西部幹線與中捷綠線',
    walkNoteEn: '2m bridge links TRA & Taichung MRT Green Line',
    lineCodes: ['TRA_WEST', 'TXG_G'],
    members: [
      { code: 'TRA_3320', altCodes: [], nameNorm: '大慶', lineCodes: ['TRA_WEST'], walkMins: 0 },
      { code: 'TXG_MRT_115', altCodes: ['TXG_115'], nameNorm: '大慶', lineCodes: ['TXG_G'], walkMins: 2 },
    ],
  },
  {
    id: 'hub_changhua',
    region: 'central',
    countyId: 'cha',
    zh: '彰化車站（台鐵山線＋海線會合）',
    en: 'TRA Changhua (Mountain + Coast Hub)',
    shortZh: '彰化山海',
    tier: 'tra',
    badgeZh: '山海會合',
    lat: 24.0816,
    lng: 120.5385,
    walkNoteZh: '台灣西部幹線山線與海線南端總會合車站，各月台皆有地下道及天橋連通',
    walkNoteEn: 'Southern junction of TRA Mountain & Coastal Lines',
    lineCodes: ['TRA_WEST', 'TRA_COAST'],
    members: [
      { code: 'TRA_3360', altCodes: ['TRA_CHA'], nameNorm: '彰化', lineCodes: ['TRA_WEST', 'TRA_COAST'], walkMins: 1 },
    ],
  },

  // ===== 嘉南高屏東 Southern & Eastern Hubs =====
  {
    id: 'hub_tainan_hsr',
    region: 'south',
    countyId: 'tnn',
    zh: '高鐵台南 / 台鐵沙崙（雙鐵共構）',
    en: 'THSR Tainan / TRA Shalun',
    shortZh: '台南高鐵',
    tier: 'multi',
    badgeZh: '雙鐵轉乘',
    lat: 22.9225,
    lng: 120.2872,
    walkNoteZh: '高鐵二樓付費區外連通道約2分鐘直通台鐵沙崙站往台南市區（約22分鐘）',
    walkNoteEn: '2m skybridge links THSR Tainan & TRA Shalun Line to Tainan Main',
    lineCodes: ['THSR', 'TRA_SHALUN'],
    members: [
      { code: 'THSR_TNN', altCodes: ['THSR_n3933530679'], nameNorm: '台南', lineCodes: ['THSR'], walkMins: 0 },
      { code: 'TRA_4272', altCodes: ['TRA_SHL_T'], nameNorm: '沙崙', lineCodes: ['TRA_SHALUN'], walkMins: 2 },
    ],
  },
  {
    id: 'hub_zuoying',
    region: 'south',
    countyId: 'khh',
    zh: '左營 / 新左營（高鐵＋台鐵＋高捷 三鐵共構）',
    en: 'Zuoying / Xinzuoying (THSR + TRA + KMRT)',
    shortZh: '左營三鐵',
    tier: 'multi',
    badgeZh: '三鐵共構',
    lat: 22.6876,
    lng: 120.3075,
    walkNoteZh: '高鐵左營、台鐵新左營、高雄捷運紅線R16地下連通，轉乘約2–3分鐘',
    walkNoteEn: '2m indoor transfer uniting THSR Zuoying, TRA Xinzuoying & KMRT Red R16',
    lineCodes: ['THSR', 'TRA_WEST', 'KHH_R'],
    members: [
      { code: 'THSR_ZUY', altCodes: ['THSR_n3933501988'], nameNorm: '左營', lineCodes: ['THSR'], walkMins: 0 },
      { code: 'TRA_4340', altCodes: ['TRA_XZY'], nameNorm: '新左營', lineCodes: ['TRA_WEST'], walkMins: 2 },
      { code: 'KHH_MRT_R16', altCodes: ['KHH_R16'], nameNorm: '左營', lineCodes: ['KHH_R'], walkMins: 3 },
    ],
  },
  {
    id: 'hub_kaohsiung',
    region: 'south',
    countyId: 'khh',
    zh: '高雄車站（台鐵西部/南迴＋高捷紅線）',
    en: 'Kaohsiung Main (TRA + KMRT Red)',
    shortZh: '高雄雙鐵',
    tier: 'multi',
    badgeZh: '雙鐵共構',
    lat: 22.6396,
    lng: 120.3022,
    walkNoteZh: '下沉式中央大廳直通台鐵西部／南迴與高捷紅線R11站（約2分鐘）',
    walkNoteEn: 'Sunken concourse links TRA Western/South-Link & KMRT Red Line',
    lineCodes: ['TRA_WEST', 'TRA_SOUTH', 'KHH_R'],
    members: [
      { code: 'TRA_4400', altCodes: ['TRA_KHH'], nameNorm: '高雄', lineCodes: ['TRA_WEST', 'TRA_SOUTH'], walkMins: 0 },
      { code: 'KHH_MRT_R11', altCodes: ['KHH_R11'], nameNorm: '高雄', lineCodes: ['KHH_R'], walkMins: 2 },
    ],
  },
  {
    id: 'hub_formosa',
    region: 'south',
    countyId: 'khh',
    zh: '美麗島（高捷 紅／橘線十字轉乘）',
    en: 'Formosa Blvd (KMRT Red + Orange)',
    shortZh: '美麗島',
    tier: 'metro',
    badgeZh: '雙捷十字',
    lat: 22.6314,
    lng: 120.3019,
    walkNoteZh: '高雄捷運唯一雙線交會總樞紐，B3紅線／B2橘線電扶梯轉乘約2分鐘',
    walkNoteEn: '2m transfer at Light Dome concourse between KMRT Red & Orange lines',
    lineCodes: ['KHH_R', 'KHH_O'],
    members: [
      { code: 'KHH_MRT_O5R10', altCodes: ['KHH_R10'], nameNorm: '美麗島', lineCodes: ['KHH_R', 'KHH_O'], walkMins: 2 },
    ],
  },
  {
    id: 'hub_hamasen',
    region: 'south',
    countyId: 'khh',
    zh: '哈瑪星（高捷橘線＋高雄輕軌）',
    en: 'Hamasen (KMRT Orange + Circular LRT)',
    shortZh: '哈瑪星',
    tier: 'multi',
    badgeZh: '捷運輕軌',
    lat: 22.6215,
    lng: 120.2747,
    walkNoteZh: '出捷運O1站即達高雄環狀輕軌C14哈瑪星站，步行約2分鐘',
    walkNoteEn: '2m street-level transfer from KMRT O1 to Circular LRT C14',
    lineCodes: ['KHH_O', 'KHH_LRT'],
    members: [
      { code: 'KHH_MRT_O1', altCodes: ['KHH_O1'], nameNorm: '哈瑪星', lineCodes: ['KHH_O'], walkMins: 0 },
      { code: 'LRT_C14', altCodes: [], nameNorm: '哈瑪星', lineCodes: ['KHH_LRT'], walkMins: 2 },
    ],
  },
  {
    id: 'hub_kaohsiung_kaisyuan',
    region: 'south',
    countyId: 'khh',
    zh: '凱旋 / 前鎮之星（高捷紅線＋輕軌）',
    en: 'Kaisyuan / Cianjhen Star (KMRT Red + LRT)',
    shortZh: '凱旋輕軌',
    tier: 'multi',
    badgeZh: '捷運輕軌',
    lat: 22.59689,
    lng: 120.31504,
    walkNoteZh: '高捷紅線R6凱旋站出站對接高雄輕軌C3前鎮之星，約2分鐘',
    walkNoteEn: '2m walk between KMRT R6 Kaisyuan & Circular LRT C3',
    lineCodes: ['KHH_R', 'KHH_LRT'],
    members: [
      { code: 'KHH_MRT_R6', altCodes: ['KHH_R6'], nameNorm: '凱旋', lineCodes: ['KHH_R'], walkMins: 0 },
      { code: 'LRT_C3', altCodes: [], nameNorm: '前鎮之星', lineCodes: ['KHH_LRT'], walkMins: 2 },
    ],
  },
  {
    id: 'hub_gangshan',
    region: 'south',
    countyId: 'khh',
    zh: '岡山車站（台鐵＋高捷紅線）',
    en: 'Gangshan (TRA + KMRT Red)',
    shortZh: '岡山雙鐵',
    tier: 'multi',
    badgeZh: '雙鐵轉乘',
    lat: 22.7918,
    lng: 120.3001,
    walkNoteZh: '跨站天橋直通台鐵岡山站與高捷紅線RK1岡山車站，約2分鐘',
    walkNoteEn: '2m pedestrian bridge links TRA & KMRT RK1 Gangshan',
    lineCodes: ['TRA_WEST', 'KHH_R'],
    members: [
      { code: 'TRA_4310', altCodes: ['TRA_GSH'], nameNorm: '岡山', lineCodes: ['TRA_WEST'], walkMins: 0 },
      { code: 'KHH_MRT_RK1', altCodes: ['KHH_RK1'], nameNorm: '岡山', lineCodes: ['KHH_R'], walkMins: 2 },
    ],
  },
  {
    id: 'hub_dingpu',
    region: 'north',
    countyId: 'ntpc',
    zh: '頂埔站（板南線＋三鶯線）',
    en: 'Dingpu (Bannan + Sanying Line)',
    shortZh: '頂埔雙捷',
    tier: 'metro',
    badgeZh: '雙捷轉乘',
    lat: 24.95973,
    lng: 121.41948,
    walkNoteZh: '北捷板南線BL01與新北捷運三鶯線LB01站內通道轉乘（約2分鐘）',
    walkNoteEn: '2m indoor concourse transfer between BL01 & Sanying LB01',
    lineCodes: ['TPE_BL', 'TPE_LB'],
    members: [
      { code: 'TPE_MRT_BL01', altCodes: ['MRT_BL01'], nameNorm: '頂埔', lineCodes: ['TPE_BL', 'TPE_LB'], walkMins: 0 },
    ],
  },
  {
    id: 'hub_yingge',
    region: 'north',
    countyId: 'ntpc',
    zh: '鶯歌車站（台鐵＋三鶯線）',
    en: 'Yingge (TRA + Sanying Line)',
    shortZh: '鶯歌雙鐵',
    tier: 'multi',
    badgeZh: '雙鐵轉乘',
    lat: 24.9539,
    lng: 121.3558,
    walkNoteZh: '空橋聯通台鐵鶯歌站與三鶯線LB08鶯歌車站（約3分鐘，近陶瓷博物館）',
    walkNoteEn: '3m elevated skybridge between TRA Yingge & Sanying LB08',
    lineCodes: ['TRA_WEST', 'TPE_LB'],
    members: [
      { code: 'TRA_1070', altCodes: [], nameNorm: '鶯歌', lineCodes: ['TRA_WEST'], walkMins: 0 },
      { code: 'TPE_MRT_LB08', altCodes: [], nameNorm: '鶯歌', lineCodes: ['TPE_LB'], walkMins: 3 },
    ],
  },
  {
    id: 'hub_zoo_maokong',
    region: 'north',
    countyId: 'tpe',
    zh: '動物園／貓空纜車（文湖線＋貓纜）',
    en: 'Taipei Zoo (Wenhu + Maokong Gondola)',
    shortZh: '動物園區纜車',
    tier: 'multi',
    badgeZh: '捷運轉貓纜',
    lat: 24.9971,
    lng: 121.5778,
    walkNoteZh: '文湖線BR01動物園站2號出口沿新光路步行約5分鐘直達貓空纜車動物園站',
    walkNoteEn: '5m walk from Wenhu BR01 Taipei Zoo to Maokong Gondola station',
    lineCodes: ['TPE_BR', 'CABLE_MAOKONG'],
    members: [
      { code: 'TPE_MRT_BR01', altCodes: ['MRT_BR01'], nameNorm: '動物園', lineCodes: ['TPE_BR'], walkMins: 0 },
      { code: 'CB_MK_ZOO', altCodes: [], nameNorm: '動物園纜車', lineCodes: ['CABLE_MAOKONG'], walkMins: 5 },
    ],
  },
  {
    id: 'hub_chiayi_afr',
    region: 'central',
    countyId: 'cyi',
    zh: '嘉義車站（台鐵＋阿里山林鐵）',
    en: 'Chiayi (TRA + Alishan Forest Rail)',
    shortZh: '嘉義林鐵',
    tier: 'multi',
    badgeZh: '雙鐵轉林鐵',
    lat: 23.4801,
    lng: 120.4418,
    walkNoteZh: '台鐵嘉義站第1月台專屬通道共站轉乘阿里山林業鐵路登山本線（步行1分鐘）',
    walkNoteEn: '1m platform corridor between TRA Chiayi & Alishan Forest Railway',
    lineCodes: ['TRA_WEST', 'AFR_MAIN'],
    members: [
      { code: 'TRA_4080', altCodes: [], nameNorm: '嘉義', lineCodes: ['TRA_WEST'], walkMins: 0 },
      { code: 'SC_AFR_CHIAYI', altCodes: [], nameNorm: '嘉義', lineCodes: ['AFR_MAIN'], walkMins: 1 },
    ],
  },
  {
    id: 'hub_chiayi_hsr_sugar',
    region: 'central',
    countyId: 'cya',
    zh: '高鐵嘉義／蒜頭五分車（高鐵＋蔗埕線）',
    en: 'HSR Chiayi (THSR + Suantou Sugar Rail)',
    shortZh: '高鐵五分車',
    tier: 'multi',
    badgeZh: '最快與最慢接駁',
    lat: 23.4599,
    lng: 120.3230,
    walkNoteZh: '高鐵嘉義站出站對面搭乘全國唯一高鐵轉乘五分車直達蒜頭糖廠與故宮南院',
    walkNoteEn: '3m plaza connection from HSR Chiayi to Suantou Sugar Railway',
    lineCodes: ['THSR', 'TSR_SUANTOU'],
    members: [
      { code: 'THSR_CYI', altCodes: ['THSR_1043'], nameNorm: '嘉義', lineCodes: ['THSR'], walkMins: 0 },
      { code: 'SC_SUANTOU_HSR', altCodes: [], nameNorm: '五分車高鐵嘉義', lineCodes: ['TSR_SUANTOU'], walkMins: 3 },
    ],
  },
  {
    id: 'hub_qiaotou_sugar',
    region: 'south',
    countyId: 'khh',
    zh: '橋頭糖廠（高捷紅線＋糖廠五分車）',
    en: 'Ciaotou Sugarhouse (KMRT + Sugar Rail)',
    shortZh: '橋頭糖鐵',
    tier: 'multi',
    badgeZh: '捷運轉五分車',
    lat: 22.7533,
    lng: 120.3146,
    walkNoteZh: '高雄捷運紅線R22A橋頭糖廠站2號出口出站約2分鐘直達五分車乘車月台',
    walkNoteEn: '2m walk from KMRT R22A Ciaotou Sugarhouse Exit 2 to Sugar Rail',
    lineCodes: ['KHH_R', 'TSR_QIAOTOU'],
    members: [
      { code: 'KHH_MRT_R22A', altCodes: [], nameNorm: '橋頭糖廠', lineCodes: ['KHH_R'], walkMins: 0 },
      { code: 'SC_QT_SUGAR', altCodes: [], nameNorm: '橋頭糖廠五分車', lineCodes: ['TSR_QIAOTOU'], walkMins: 2 },
    ],
  },
];

export const RAIL_INTERCHANGE_BY_ID = Object.fromEntries(RAIL_INTERCHANGE_HUBS.map((h) => [h.id, h]));

function resolveMemberStation(mem, railTracks) {
  const pool = railTracks?.stations?.length ? railTracks.stations : RAIL_STATION_LIST;
  const codeSet = new Set([mem.code, ...(mem.altCodes || [])]);
  let found = pool.find((s) => codeSet.has(s.code));
  if (!found && mem.nameNorm) {
    found = pool.find(
      (s) =>
        normalizeTwStationName(s.name_zh) === mem.nameNorm &&
        (mem.lineCodes || []).some((lc) => (s.lines || []).includes(lc))
    );
  }
  if (!found) {
    found = RAIL_STATION_LIST.find((s) => codeSet.has(s.code));
  }
  return found || null;
}

/**
 * Find the curated or dynamic interchange hub for any clicked rail station.
 */
export function findInterchangeHubForStation(stn, railTracks = null) {
  if (!stn) return null;
  const stnNorm = normalizeTwStationName(stn.name_zh);
  const stnLines = stn.lines || [];

  // 1. Direct match against curated hubs
  for (const hub of RAIL_INTERCHANGE_HUBS) {
    for (const mem of hub.members) {
      if (mem.code === stn.code || (mem.altCodes || []).includes(stn.code)) {
        return hub;
      }
      if (
        mem.nameNorm === stnNorm &&
        mem.lineCodes.some((lc) => stnLines.includes(lc))
      ) {
        return hub;
      }
    }
    if (haversineKm([stn.lat, stn.lng], [hub.lat, hub.lng]) <= 0.35) {
      return hub;
    }
  }

  // 2. Dynamic spatial clustering within 380m across all Taiwan stations
  const pool = railTracks?.stations?.length ? railTracks.stations : RAIL_STATION_LIST;
  const nearby = pool.filter(
    (o) =>
      Number.isFinite(o.lat) &&
      Number.isFinite(o.lng) &&
      haversineKm([stn.lat, stn.lng], [o.lat, o.lng]) <= 0.38
  );

  const lineCodes = [];
  const members = [];
  const seenLines = new Set();
  nearby.forEach((o) => {
    const oLines = (o.lines || []).filter((lc) => {
      if (lc === 'TPE_O2' && (nearby.some((x) => (x.lines || []).includes('TPE_O')))) return false;
      return Boolean(RAIL_LINE_BY_CODE[lc]);
    });
    const uniqueNew = oLines.filter((lc) => !seenLines.has(lc));
    if (uniqueNew.length) {
      uniqueNew.forEach((lc) => {
        seenLines.add(lc);
        lineCodes.push(lc);
      });
      members.push({
        code: o.code,
        altCodes: [],
        nameNorm: normalizeTwStationName(o.name_zh),
        lineCodes: uniqueNew,
        walkMins: o.code === stn.code ? 0 : Math.max(1, Math.round((haversineKm([stn.lat, stn.lng], [o.lat, o.lng]) * 1000) / 70)),
      });
    }
  });

  if (lineCodes.length < 2) return null;

  const sysCount = new Set(lineCodes.map((lc) => RAIL_LINE_BY_CODE[lc]?.system)).size;
  return {
    id: `dyn_${stn.code}`,
    region: 'dynamic',
    countyId: stn.countyId || 'tpe',
    zh: `${stn.name_zh}（${lineCodes.length} 線轉乘樞紐）`,
    en: `${stn.name_en || stn.name_zh} (${lineCodes.length}-Line Interchange)`,
    shortZh: stn.name_zh,
    tier: sysCount >= 2 ? 'multi' : 'metro',
    badgeZh: sysCount >= 2 ? `${sysCount}系統共構` : `${lineCodes.length}線轉乘`,
    lat: stn.lat,
    lng: stn.lng,
    walkNoteZh: `半徑 380m 內匯集 ${lineCodes.map((lc) => RAIL_LINE_SHORT[lc]?.zh || lc).join('、')}，站內／步行即可無縫轉乘`,
    walkNoteEn: `Connects ${lineCodes.join(', ')} within 380m walk`,
    lineCodes,
    members,
  };
}

/**
 * Compute joint all-line departures for an interchange hub, keeping each line's own official color & platforms.
 */
export function buildJointInterchangeDepartures(hub, now = new Date(), railTracks = null, liveOpts = {}) {
  if (!hub) {
    return { hub: null, byLine: [], chronological: [], hasLiveBoard: false, hasOfficial: false, totalTrains: 0, updatedHHMM: '' };
  }

  const twHour = (now.getUTCHours() + 8) % 24;
  const twMin = now.getUTCMinutes();
  const updatedHHMM = formatTaipeiHHMM(twHour * 60 + twMin);

  const byLine = [];
  const chronological = [];
  const addedLines = new Set();
  let hasLiveBoard = false;
  let hasOfficial = false;

  (hub.members || []).forEach((mem) => {
    const stnObj = resolveMemberStation(mem, railTracks);
    if (!stnObj) return;
    const rawGroups = estimateLiveRailDepartures(stnObj, now, railTracks, liveOpts);

    // Ensure every declared lineCode on this member is looked up
    (mem.lineCodes || []).forEach((targetLc) => {
      if (addedLines.has(targetLc)) return;
      const lineMeta = RAIL_LINE_BY_CODE[targetLc];
      if (!lineMeta) return;

      // Match exact lineCode first; for TRA lines, accept official TRA group even if group.lineCode is another TRA branch on the same shared station
      let grp = rawGroups.find((g) => g.lineCode === targetLc);
      if (!grp && targetLc.startsWith('TRA_')) {
        const traGrp = rawGroups.find((g) => g.system === 'tra');
        if (traGrp) {
          grp = { ...traGrp, lineCode: targetLc, lineZh: lineMeta.name_zh, lineEn: lineMeta.name_en, color: lineMeta.color };
        }
      }
      if (!grp) return;

      addedLines.add(targetLc);
      const color = lineMeta.color || grp.color || '#0b5cab';
      const textColor = getRailTextColor(color);
      const shortMeta = RAIL_LINE_SHORT[targetLc] || { zh: lineMeta.name_zh.split(' ')[0], en: targetLc };

      if (grp.source === 'tdx_live') hasLiveBoard = true;
      if (grp.source === 'tdx_official' || grp.source === 'tdx_live') hasOfficial = true;

      const enrichedDirs = (grp.directions || []).map((dir, dIdx) => {
        const resolvedDirIdx = dir.dirIdx ?? dIdx;
        return {
          ...dir,
          dirIdx: resolvedDirIdx,
          trains: (dir.trains || []).map((tr) => {
            const row = {
              ...tr,
              dirIdx: tr.dirIdx ?? resolvedDirIdx,
              lineCode: targetLc,
              lineShortZh: shortMeta.zh,
              lineShortEn: shortMeta.en,
              lineZh: lineMeta.name_zh,
              lineEn: lineMeta.name_en,
              color,
              textColor,
              system: lineMeta.system,
              walkMins: mem.walkMins || 0,
              stationZh: stnObj.name_zh,
              stationCode: stnObj.code,
            };
            chronological.push(row);
            return row;
          }),
        };
      });

      byLine.push({
        lineCode: targetLc,
        lineShortZh: shortMeta.zh,
        lineShortEn: shortMeta.en,
        lineZh: lineMeta.name_zh,
        lineEn: lineMeta.name_en,
        color,
        textColor,
        system: lineMeta.system,
        source: grp.source,
        walkMins: mem.walkMins || 0,
        stationZh: stnObj.name_zh,
        stationCode: stnObj.code,
        directions: enrichedDirs,
      });
    });
  });

  // Order byLine according to hub.lineCodes preference
  const orderMap = Object.fromEntries((hub.lineCodes || []).map((lc, i) => [lc, i]));
  byLine.sort((a, b) => (orderMap[a.lineCode] ?? 99) - (orderMap[b.lineCode] ?? 99));

  chronological.sort((a, b) => (a.min ?? 999) - (b.min ?? 999));

  return {
    hub,
    byLine,
    chronological: chronological.slice(0, 42),
    hasLiveBoard,
    hasOfficial,
    totalTrains: chronological.length,
    updatedHHMM,
  };
}
