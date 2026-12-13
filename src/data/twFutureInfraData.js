// 4-Category Taiwan Under-Construction & Planned Rail / Road Metadata & Light-Gray Dashed Styling
// 1. rail_construction  — 興建中鐵路
// 2. rail_planned       — 規劃中鐵路
// 3. road_construction  — 興建中道路
// 4. road_planned       — 規劃中道路

export const FUTURE_INFRA_CATEGORIES = [
  {
    id: 'rail_construction',
    zh: '興建中鐵路',
    en: 'Rail Under Construction',
    shortZh: '興建鐵路',
    shortEn: 'Const. Rail',
    kind: 'rail',
    stage: 'construction',
    color: '#8c98a8',
    selectedColor: '#475569',
    casingColor: 'rgba(255, 255, 255, 0.78)',
    dashArray: '10, 5',
    cssBorderStyle: 'dashed',
    weight: 3.6,
    localWeight: 2.3,
    opacity: 0.94,
    badgeBg: '#f1f5f9',
    badgeFg: '#475569',
    descZh: '萬大線、環狀線南北東環、汐東、基隆捷運、三鶯八德、桃捷綠/棕線、中捷藍線、高捷黃線/林園/路竹、台鐵地下化/高架化/花東雙軌等',
    descEn: 'Wanda, Circular N/S/E, Xidong, Keelung MRT, Taoyuan Green/Brown, Taichung Blue, Kaohsiung Yellow/Linyuan & TRA upgrades',
  },
  {
    id: 'rail_planned',
    zh: '規劃中鐵路',
    en: 'Planned Railways & MRT',
    shortZh: '規劃鐵路',
    shortEn: 'Plan. Rail',
    kind: 'rail',
    stage: 'planned',
    color: '#a8b3c2',
    selectedColor: '#475569',
    casingColor: 'rgba(255, 255, 255, 0.68)',
    dashArray: '4, 6',
    cssBorderStyle: 'dashed',
    weight: 3.1,
    localWeight: 2.0,
    opacity: 0.9,
    badgeBg: '#f8fafc',
    badgeFg: '#64748b',
    descZh: '高鐵延伸宜蘭/屏東、民生汐止、五泰/泰板/社子/八里/深坑輕軌、新竹輕軌、中捷橘/紫/紅/綠延伸、彰化/嘉義/台南/高雄各線、台鐵海線雙軌與宜蘭彰化高架',
    descEn: 'THSR Yilan/Pingtung, Minsheng-Xizhi, LRT lines, Hsinchu LRT, Taichung Orange/Purple/Red, Tainan/Kaohsiung MRT & TRA plans',
  },
  {
    id: 'road_construction',
    zh: '興建中道路',
    en: 'Roads Under Construction',
    shortZh: '興建道路',
    shortEn: 'Const. Road',
    kind: 'road',
    stage: 'construction',
    color: '#98a1ae',
    selectedColor: '#475569',
    casingColor: 'rgba(255, 255, 255, 0.78)',
    dashArray: '11, 5',
    cssBorderStyle: 'dashed',
    weight: 3.6,
    localWeight: 2.2,
    opacity: 0.94,
    badgeBg: '#f1f5f9',
    badgeFg: '#475569',
    descZh: '國道1號甲線、高屏二快、淡北道路、台61曾文溪橋及竹苗高架化、台66高架化、東豐快、台南北外環、台27甲延伸里港、市政路延伸及全台施工路網',
    descEn: 'Freeway 1A, Kaohsiung-Pingtung 2nd Expwy, Danbei Rd, Prov. Hwy 61/66 upgrades, Dongfeng, Tainan Ring & local roadworks',
  },
  {
    id: 'road_planned',
    zh: '規劃中道路',
    en: 'Planned Roads & Freeways',
    shortZh: '規劃道路',
    shortEn: 'Plan. Road',
    kind: 'road',
    stage: 'planned',
    color: '#b2bac6',
    selectedColor: '#475569',
    casingColor: 'rgba(255, 255, 255, 0.65)',
    dashArray: '4, 6',
    cssBorderStyle: 'dashed',
    weight: 3.0,
    localWeight: 1.8,
    opacity: 0.88,
    badgeBg: '#f8fafc',
    badgeFg: '#64748b',
    descZh: '國道7號高雄段、楊梅頭份高架、國5銜接蘇花改、蘇花安、花東快、屏南快、台61南延高雄、台62延宜蘭、台86延內門、馬祖大橋及全台計畫道路',
    descEn: 'Freeway 7, Yangmei-Toufen Elevated, N5-Suhua, Suhua-An, Hualien-Taitung & Pingnan Expwys, Matsu Bridge & urban road plans',
  },
];

export const FUTURE_INFRA_CAT_BY_ID = Object.fromEntries(
  FUTURE_INFRA_CATEGORIES.map((c) => [c.id, c])
);

export const FUTURE_INFRA_OVERLAY_KEYS = FUTURE_INFRA_CATEGORIES.map((c) => c.id);

export function flattenFutureInfraItems(futureInfraData, { includeLocal = false } = {}) {
  const cats = futureInfraData?.categories;
  if (!cats) return [];
  const out = [];
  FUTURE_INFRA_CATEGORIES.forEach((catMeta) => {
    const arr = cats[catMeta.id] || [];
    arr.forEach((item) => {
      if (!includeLocal && item.tier !== 'major') return;
      out.push(item);
    });
  });
  return out;
}

export function findFutureInfraById(futureInfraData, id) {
  if (!id || !futureInfraData?.categories) return null;
  for (const catMeta of FUTURE_INFRA_CATEGORIES) {
    const found = (futureInfraData.categories[catMeta.id] || []).find((x) => x.id === id);
    if (found) return found;
  }
  return null;
}
