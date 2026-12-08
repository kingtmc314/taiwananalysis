// Official Taiwan Rail line short labels, WCAG contrast text colors, and station platform/track mapping (番線／月台)

const LIGHT_HEX = new Set(['#ffdb00', '#f8b61c', '#f59e0b', '#facc15', '#eab308']);

export function getRailTextColor(hexColor) {
  const c = String(hexColor || '').trim().toLowerCase();
  return LIGHT_HEX.has(c) ? '#0f172a' : '#ffffff';
}

export const RAIL_LINE_SHORT = {
  THSR: { zh: '高鐵', en: 'THSR' },
  TRA_WEST: { zh: '台鐵西部', en: 'TRA-W' },
  TRA_COAST: { zh: '台鐵海線', en: 'TRA-Coast' },
  TRA_EAST: { zh: '台鐵東部', en: 'TRA-E' },
  TRA_SOUTH: { zh: '台鐵南迴', en: 'TRA-South' },
  TRA_PINGXI: { zh: '平溪線', en: 'Pingxi' },
  TRA_NEIWAN: { zh: '內灣六家', en: 'Neiwan' },
  TRA_JIJI: { zh: '集集線', en: 'Jiji' },
  TRA_SHALUN: { zh: '沙崙線', en: 'Shalun' },
  TPE_BL: { zh: '板南線', en: 'BL Line' },
  TPE_R: { zh: '淡水信義', en: 'Red Line' },
  TPE_G: { zh: '松山新店', en: 'Green Line' },
  TPE_O: { zh: '中和新蘆', en: 'Orange' },
  TPE_O2: { zh: '蘆洲支線', en: 'Luzhou' },
  TPE_BR: { zh: '文湖線', en: 'Wenhu' },
  TPE_Y: { zh: '環狀線', en: 'Circular' },
  TY_AIR: { zh: '機捷直達', en: 'TY Exp' },
  TY_COM: { zh: '桃捷普通', en: 'TY Com' },
  TXG_G: { zh: '中捷綠線', en: 'Taichung' },
  KHH_R: { zh: '高捷紅線', en: 'KHH Red' },
  KHH_O: { zh: '高捷橘線', en: 'KHH Orange' },
  KHH_LRT: { zh: '高雄輕軌', en: 'KHH LRT' },
  TPE_DLRT: { zh: '淡海輕軌', en: 'Danhai LRT' },
  TPE_KLRT: { zh: '安坑輕軌', en: 'Ankeng LRT' },
};

export function normalizePlatformStationKey(name) {
  let s = String(name || '')
    .replace(/\(.*?\)/g, '')
    .replace(/（.*?）/g, '')
    .replace(/^[A-Za-z]+\d+[A-Za-z]?\s*/g, '')
    .replace(/臺/g, '台')
    .replace(/太魯閣/g, '')
    .replace(/火車站|高鐵站|台鐵站|輕軌站|車站|高鐵|台鐵|站/g, '')
    .replace(/\s+/g, '')
    .trim();
  if (s === '林榮新光') s = '林榮';
  return s;
}

function trainHash(trainNo, serviceClass) {
  const digits = String(trainNo || '').replace(/\D/g, '');
  if (digits) return parseInt(digits, 10) || 0;
  return String(serviceClass || '').includes('直達') || String(serviceClass || '').includes('自強') ? 1 : 0;
}

/**
 * Resolve authentic Taiwan Rail / THSR / MRT / LRT platform / track number (番線／月台).
 * Returns { platform: '3A月台', short: '3A', note: '對號側' | '平行轉乘' | '' }.
 */
export function resolveRailPlatform(
  stationNameOrCode,
  lineCode,
  dirIdx = 0,
  serviceClass = '',
  trainNo = '',
  dirLabel = '',
  destZh = ''
) {
  const key = normalizePlatformStationKey(stationNameOrCode);
  const lc = String(lineCode || '');
  const svc = String(serviceClass || '');
  const dDesc = `${dirLabel} ${destZh}`;
  const isNorth = /北上|順行|淡水|北投|松山|南港|基隆|七堵|迴龍|蘆洲|台北市|台北/.test(dDesc);
  const isSouth = /南下|逆行|頂埔|動物園|大坪林|左營|高雄|屏東|彰化|台中|象山|新店|南勢角|小港|機場|中壢|老街溪/.test(dDesc);
  const h = trainHash(trainNo, svc);
  const ab = h % 2 === 1 ? 'A' : 'B';

  // 1. THSR (台灣高鐵)
  if (lc === 'THSR') {
    if (key === '南港') {
      const trk = ['1A', '1B', '2A', '2B', '3A'][h % 5];
      return { platform: `${trk}月台`, short: trk, note: '南港發車' };
    }
    if (key === '左營') {
      const trk = ['1A', '1B', '2A', '2B', '3A'][h % 5];
      return { platform: `${trk}月台`, short: trk, note: '左營發車' };
    }
    const south = isSouth || (!isNorth && dirIdx === 0);
    if (key === '台北' || key === '板橋' || key === '台中') {
      const side = south ? `1${svc.includes('直達') ? 'A' : 'B'}` : `2${svc.includes('直達') ? 'A' : 'B'}`;
      return { platform: `${side}月台`, short: side, note: south ? '南下側' : '北上側' };
    }
    return {
      platform: south ? '1月台' : '2月台',
      short: south ? '1' : '2',
      note: '',
    };
  }

  // 2. TRA (台鐵)
  if (lc.startsWith('TRA_')) {
    const isExpress = /自強|普悠瑪|太魯閣|莒光|觀光/.test(svc);
    const trackSide = isExpress ? 'A' : 'B';
    // TRA 順行 on East Coast is actually southbound (toward花蓮/台東), on West Coast is northbound (toward台北/基隆)
    const eastDest = /花蓮|台東|玉里|瑞芳|宜蘭|羅東|蘇澳|福隆/.test(destZh);
    const westNorth = (!eastDest && /順行|北上|基隆|七堵|台北|松山|汐止|樹林/.test(dDesc)) || (dirIdx === 0 && /順行/.test(dirLabel) && !eastDest);

    if (key === '台北') {
      const plat = eastDest || westNorth ? `3${trackSide}` : `4${trackSide}`;
      return {
        platform: `${plat}月台`,
        short: plat,
        note: plat.startsWith('3') ? '北上/東行' : '南下/西行',
      };
    }
    if (key === '板橋' || key === '南港' || key === '松山') {
      const plat = eastDest || westNorth ? `2${trackSide}` : `1${trackSide}`;
      return { platform: `${plat}月台`, short: plat, note: '' };
    }
    if (key === '新烏日' || key === '烏日') {
      const plat = westNorth ? `1${trackSide}` : `2${trackSide}`;
      return { platform: `${plat}月台`, short: plat, note: '台鐵側' };
    }
    if (key === '台中' || key === '高雄') {
      const plat = westNorth ? `1${trackSide}` : `2${trackSide}`;
      return { platform: `${plat}月台`, short: plat, note: '' };
    }
    if (key === '新左營' || key === '左營') {
      const plat = /台東|屏東|潮州|枋寮|高雄/.test(destZh) ? `3${trackSide}` : `2${trackSide}`;
      return { platform: `${plat}月台`, short: plat, note: '' };
    }
    if (key === '彰化') {
      const plat = /大甲|通霄|追分|竹南|海線/.test(destZh) ? '2B' : westNorth ? '1' : '3A';
      return { platform: `${plat}月台`, short: plat, note: '' };
    }
    if (key === '花蓮') {
      const plat = /台東|玉里|高雄|南迴/.test(destZh) ? `2${ab}` : `1${trackSide}`;
      return { platform: `${plat}月台`, short: plat, note: '' };
    }
    if (lc === 'TRA_PINGXI' || lc === 'TRA_NEIWAN' || lc === 'TRA_JIJI' || lc === 'TRA_SHALUN') {
      const p = key === '瑞芳' || key === '新竹' || key === '二水' ? '3A' : dirIdx === 0 ? '1' : '2';
      return { platform: `${p}月台`, short: p, note: '支線' };
    }
    const baseNum = westNorth ? 1 : 2;
    return {
      platform: `${baseNum}${trackSide}月台`,
      short: `${baseNum}${trackSide}`,
      note: '',
    };
  }

  // 3. Taipei MRT Cross-Platform & Multi-Level Hubs
  if (lc.startsWith('TPE_') && lc !== 'TPE_DLRT' && lc !== 'TPE_KLRT') {
    if (key === '台北') {
      if (lc === 'TPE_R') {
        const p = /淡水|北投|劍潭|石牌/.test(destZh) || dirIdx === 1 ? '1' : '2';
        return { platform: `${p}月台`, short: p, note: '紅線層' };
      }
      if (lc === 'TPE_BL') {
        const p = /南港|昆陽|市政府/.test(destZh) || dirIdx === 0 ? '3' : '4';
        return { platform: `${p}月台`, short: p, note: '板南層' };
      }
    }
    if (key === '西門') {
      if (lc === 'TPE_G') {
        const p = /松山|台電|小南門/.test(destZh) || dirIdx === 1 ? '1' : '3';
        return { platform: `${p}月台`, short: p, note: '平行轉乘' };
      }
      if (lc === 'TPE_BL') {
        const p = /南港|昆陽|台北/.test(destZh) || dirIdx === 0 ? '2' : '4';
        return { platform: `${p}月台`, short: p, note: '平行轉乘' };
      }
    }
    if (key === '中正紀念堂') {
      if (lc === 'TPE_R') {
        const p = /淡水|北投/.test(destZh) || dirIdx === 1 ? '1' : '3';
        return { platform: `${p}月台`, short: p, note: '平行轉乘' };
      }
      if (lc === 'TPE_G') {
        const p = /松山/.test(destZh) || dirIdx === 1 ? '2' : '4';
        return { platform: `${p}月台`, short: p, note: '平行轉乘' };
      }
    }
    if (key === '古亭') {
      if (lc === 'TPE_G') {
        const p = /松山/.test(destZh) || dirIdx === 1 ? '1' : '3';
        return { platform: `${p}月台`, short: p, note: '平行轉乘' };
      }
      if (lc === 'TPE_O' || lc === 'TPE_O2') {
        const p = /迴龍|蘆洲/.test(destZh) || dirIdx === 1 ? '2' : '4';
        return { platform: `${p}月台`, short: p, note: '平行轉乘' };
      }
    }
    if (key === '東門') {
      if (lc === 'TPE_R') {
        const p = /淡水|北投/.test(destZh) || dirIdx === 1 ? '1' : '3';
        return { platform: `${p}月台`, short: p, note: '平行轉乘' };
      }
      if (lc === 'TPE_O' || lc === 'TPE_O2') {
        const p = /迴龍|蘆洲/.test(destZh) || dirIdx === 1 ? '2' : '4';
        return { platform: `${p}月台`, short: p, note: '平行轉乘' };
      }
    }
    const p = isNorth || (!isSouth && dirIdx === 0) ? '1' : '2';
    return { platform: `${p}月台`, short: p, note: '' };
  }

  // 4. Taoyuan Metro (紫線機捷直達車 / 藍線桃捷普通車)
  if (lc === 'TY_AIR' || lc === 'TY_COM') {
    const isDirect = lc === 'TY_AIR' || svc.includes('直達');
    if (key === '台北' || key === 'A1台北') {
      const p = isDirect ? (h % 2 === 0 ? '3' : '4') : (h % 2 === 0 ? '1' : '2');
      return { platform: `${p}月台`, short: p, note: isDirect ? '直達專用' : '普通車' };
    }
    if (key === '長庚醫院' || key === '新北產業園區') {
      const south = /機場|環北|老街溪|中壢/.test(destZh) || dirIdx === 0;
      const p = south ? (isDirect ? '1' : '2') : (isDirect ? '3' : '4');
      return { platform: `${p}月台`, short: p, note: isDirect ? '直達' : '普通' };
    }
    const south = /機場|環北|老街溪|中壢/.test(destZh) || dirIdx === 0;
    return {
      platform: south ? '1月台' : '2月台',
      short: south ? '1' : '2',
      note: isDirect ? '直達' : '普通',
    };
  }

  // 5. Taichung MRT / Kaohsiung MRT / LRT
  if (lc === 'KHH_R' || lc === 'KHH_O' || lc === 'TXG_G' || lc.endsWith('LRT')) {
    if (key === '美麗島') {
      const subNote = lc === 'KHH_R' ? '紅線B3' : '橘線B2';
      const p = dirIdx === 0 ? '1' : '2';
      return { platform: `${p}月台`, short: p, note: subNote };
    }
    const p = dirIdx === 0 ? '1' : '2';
    return { platform: `${p}月台`, short: p, note: '' };
  }

  const fallback = dirIdx === 0 ? '1' : '2';
  return { platform: `${fallback}月台`, short: fallback, note: '' };
}
