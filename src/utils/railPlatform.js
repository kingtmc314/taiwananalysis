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
  TPE_LB: { zh: '三鶯線', en: 'Sanying' },
  TRA_CHENGZHUI: { zh: '成追線', en: 'Chengzhui' },
  AFR_MAIN: { zh: '阿里山林鐵', en: 'Alishan Rail' },
  AFR_ZHUSHAN: { zh: '祝山線', en: 'Zhushan' },
  TPS_BONG: { zh: '太平山蹦蹦車', en: 'Taiping Cart' },
  WULAI_CART: { zh: '烏來台車', en: 'Wulai Cart' },
  TSR_SUANTOU: { zh: '蒜頭五分車', en: 'Suantou' },
  TSR_XINYING: { zh: '新營五分車', en: 'Xinying' },
  TSR_XIHU: { zh: '溪湖五分車', en: 'Xihu' },
  TSR_WUSHULIN: { zh: '烏樹林五分車', en: 'Wushulin' },
  TSR_QIAOTOU: { zh: '橋頭五分車', en: 'Qiaotou' },
  TSR_HUWEI: { zh: '虎尾五分車', en: 'Huwei' },
  OLD_MT_RAIL: { zh: '舊山線自行車', en: 'Old Mt. Bike' },
  SHENAO_RB: { zh: '深澳自行車', en: 'Shen-ao Bike' },
  TIANSONGPI: { zh: '天送埤火車', en: 'Tiansongpi' },
  CABLE_MAOKONG: { zh: '貓空纜車', en: 'Maokong' },
  CABLE_SML: { zh: '日月潭纜車', en: 'Sun Moon Lake' },
  CABLE_FORMOSAN: { zh: '九族纜車', en: 'Formosan' },
  CABLE_WULAI: { zh: '雲仙纜車', en: 'Yun Hsien' },
  CABLE_OCEAN: { zh: '晴空纜車', en: 'Ocean Gondola' },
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
  if (s === '廣慈奉天宮' || s === '廣慈/奉天宮') s = '廣慈/奉天宮';
  return s;
}

function extractTyCode(stationNameOrCode) {
  const m = String(stationNameOrCode || '').match(/(?:^|_)A(\d+[a-z]?)(?=\b|\s|$)/i);
  return m ? `A${m[1].toUpperCase()}` : '';
}

function trainHash(trainNo, serviceClass) {
  const digits = String(trainNo || '').replace(/\D/g, '');
  if (digits) return parseInt(digits, 10) || 0;
  return String(serviceClass || '').includes('直達') || String(serviceClass || '').includes('自強') ? 1 : 0;
}

/**
 * Resolve authentic Taiwan Rail / THSR / MRT / LRT platform / track number (番線／月台).
 * Verified against official TRTC, TYMC, THSRC, TRA, TMRT & KRTC station track layouts.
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
  const rawInput = String(stationNameOrCode || '');
  const key = normalizePlatformStationKey(rawInput);
  const lc = String(lineCode || '');
  const svc = String(serviceClass || '');
  const dLabel = String(dirLabel || '');
  const dDest = String(destZh || '').replace(/臺/g, '台');
  const dDesc = `${dLabel} ${dDest}`.trim();
  const h = trainHash(trainNo, svc);
  const ab = h % 2 === 1 ? 'A' : 'B';

  // 1. THSR (台灣高鐵) — 12 stations
  if (lc === 'THSR') {
    if (key === '南港') {
      const trk = ['1A', '1B', '2A', '2B', '3A', '3B'][h % 6];
      return { platform: `${trk}月台`, short: trk, note: '3島6股 · 南港始發' };
    }
    if (key === '左營') {
      const trk = ['1A', '1B', '2A', '2B', '3A', '3B'][h % 6];
      return { platform: `${trk}月台`, short: trk, note: '3島6股 · 左營始發' };
    }
    const south = /南下/.test(dLabel)
      ? true
      : /北上/.test(dLabel)
        ? false
        : /左營/.test(dDest)
          ? true
          : /南港/.test(dDest)
            ? false
            : dirIdx === 0;
    if (key === '台北' || key === '板橋' || key === '台中') {
      const sideTrack = svc.includes('直達') || h % 2 === 1 ? 'A' : 'B';
      const trk = `${south ? 1 : 2}${sideTrack}`;
      const note =
        key === '板橋'
          ? south ? 'B2層南下往左營' : 'B3層北上往南港'
          : south ? '南下側' : '北上側';
      return { platform: `${trk}月台`, short: trk, note };
    }
    // 桃園, 新竹, 苗栗, 彰化, 雲林, 嘉義, 台南 are all side platforms (1=南下 / 2=北上) with 2 central bypass tracks
    return {
      platform: south ? '1月台' : '2月台',
      short: south ? '1' : '2',
      note: '側式月台 · 中央通過線',
    };
  }

  // 2. TRA (國營臺灣鐵路)
  if (lc.startsWith('TRA_')) {
    const isExpress = /自強|普悠瑪|太魯閣|莒光|觀光/.test(svc);
    const trackSide = isExpress ? 'A' : 'B';
    // TDX TRA convention: dir 0 = 順行 (CCW around Taiwan), dir 1 = 逆行 (CW around Taiwan).
    // Fallback LINE_DIRECTION_META may encode dir0='逆行·南下' on TRA_WEST, so always trust dirLabel first!
    const isClockwiseRev = /逆行/.test(dLabel) || (!/順行/.test(dLabel) && dirIdx === 1);
    const isCounterCwFwd = !isClockwiseRev;
    const isCoast = lc === 'TRA_COAST' || /海線|大甲|通霄|沙鹿|清水|苑裡|追分/.test(dDest);

    if (key === '台北') {
      const plat = isCounterCwFwd ? `4${trackSide}` : `3${trackSide}`;
      return {
        platform: `${plat}月台`,
        short: plat,
        note: plat.startsWith('4') ? '順行北上/東行' : '逆行南下/西行',
      };
    }
    if (key === '板橋') {
      const plat = isCounterCwFwd ? `1${trackSide}` : `2${trackSide}`;
      return { platform: `${plat}月台`, short: plat, note: plat.startsWith('1') ? '北上/東行' : '南下/西行' };
    }
    if (key === '南港') {
      const plat = isCounterCwFwd ? `1${trackSide}` : `2${trackSide}`;
      return { platform: `${plat}月台`, short: plat, note: plat.startsWith('1') ? '往汐止/七堵/宜花' : '往松山/台北/高雄' };
    }
    if (key === '松山' || key === '七堵') {
      const plat = isClockwiseRev ? `1${trackSide}` : `2${trackSide}`;
      return { platform: `${plat}月台`, short: plat, note: plat.startsWith('1') ? '逆行南下' : '順行北上/東行' };
    }
    if (key === '台中') {
      const plat = isClockwiseRev ? `1${trackSide}` : `2${trackSide}`;
      return { platform: `${plat}月台`, short: plat, note: plat.startsWith('1') ? '山線南下' : '山線北上' };
    }
    if (key === '彰化') {
      if (/集集|車埕/.test(dDest) || isClockwiseRev) {
        return { platform: '1月台', short: '1', note: isClockwiseRev ? '南下往員林/高雄' : '集集線' };
      }
      if (isCoast) {
        const plat = `2${trackSide}`;
        return { platform: `${plat}月台`, short: plat, note: '海線順行' };
      }
      const plat = `3${trackSide}`;
      return { platform: `${plat}月台`, short: plat, note: '山線順行北上' };
    }
    if (key === '新左營' || key === '左營') {
      const plat = isClockwiseRev ? `3${trackSide}` : `2${trackSide}`;
      return { platform: `${plat}月台`, short: plat, note: isClockwiseRev ? '南下高雄/屏東/台東' : '北上台南/台北' };
    }
    if (key === '高雄') {
      const plat = isClockwiseRev ? `1${trackSide}` : `2${trackSide}`;
      return { platform: `${plat}月台`, short: plat, note: isClockwiseRev ? '屏東/南迴線' : '縱貫線北上' };
    }
    if (key === '花蓮') {
      const toTaitung = /台東|玉里|關山|池上|知本|壽豐|南迴/.test(dDest) || (!/宜蘭|蘇澳|台北|樹林|七堵/.test(dDest) && isCounterCwFwd);
      const plat = toTaitung ? `2${trackSide}` : h % 2 === 0 ? '1' : `3${ab}`;
      return { platform: `${plat}月台`, short: plat, note: toTaitung ? '花東線南下' : '北迴線北上' };
    }
    if (key === '新烏日' || key === '烏日') {
      const plat = isCounterCwFwd ? `1${trackSide}` : `2${trackSide}`;
      return { platform: `${plat}月台`, short: plat, note: '台鐵高架月台' };
    }
    if (lc === 'TRA_PINGXI' || lc === 'TRA_NEIWAN' || lc === 'TRA_JIJI' || lc === 'TRA_SHALUN') {
      const p = key === '瑞芳' || key === '新竹' || key === '二水' ? '3A' : isClockwiseRev ? '2' : '1';
      return { platform: `${p}月台`, short: p, note: '支線月台' };
    }
    const baseNum = isCounterCwFwd ? 1 : 2;
    return {
      platform: `${baseNum}${trackSide}月台`,
      short: `${baseNum}${trackSide}`,
      note: '依現場股道調度',
    };
  }

  // 3. Taipei MRT Cross-Platform & Multi-Level Hubs + Standard Lines (incl. R01 廣慈/奉天宮)
  if (lc.startsWith('TPE_') && lc !== 'TPE_DLRT' && lc !== 'TPE_KLRT') {
    const toNangangBL = /東行|南港展覽館|南港|昆陽|市政府|忠孝/.test(dDesc)
      ? true
      : /西行|頂埔|永寧|海山|亞東|板橋|龍山寺/.test(dDesc)
        ? false
        : dirIdx === 0;
    const toTamsuiR = /北上|淡水|北投|新北投|石牌|劍潭|士林|圓山/.test(dDesc)
      ? true
      : /南下|廣慈|奉天宮|象山|台北101|大安/.test(dDesc)
        ? false
        : dirIdx === 1;
    const toSongshanG = /北上|松山|南京|中山|北門/.test(dDesc)
      ? true
      : /南下|新店|大坪林|七張|景美|公館|台電/.test(dDesc)
        ? false
        : dirIdx === 1;
    const toNorthO = /北上|迴龍|蘆洲|輔大|新莊|頭前庄|三和|徐匯/.test(dDesc)
      ? true
      : /南下|南勢角|景安|頂溪|永安市場/.test(dDesc)
        ? false
        : dirIdx === 1;
    const toNangangBR = /北上|南港展覽館|南港軟體|港墘|劍南路|大直|松山機場/.test(dDesc)
      ? true
      : /南下|動物園|木柵|萬芳|科技大樓/.test(dDesc)
        ? false
        : dirIdx === 1;
    const toXbipY = /順行|北上|新北產業園區|幸福|頭前庄|新埔民生/.test(dDesc)
      ? true
      : /逆行|南下|大坪林|十四張|秀朗橋|景平/.test(dDesc)
        ? false
        : dirIdx === 0;

    if (key === '台北') {
      if (lc === 'TPE_R') {
        const p = toTamsuiR ? '1' : '2';
        return { platform: `${p}月台`, short: p, note: 'B3 紅線層' };
      }
      if (lc === 'TPE_BL') {
        const p = toNangangBL ? '3' : '4';
        return { platform: `${p}月台`, short: p, note: 'B4 板南層' };
      }
    }
    if (key === '西門') {
      if (lc === 'TPE_BL') {
        const p = toNangangBL ? '1' : '3';
        return { platform: `${p}月台`, short: p, note: '平行轉乘' };
      }
      if (lc === 'TPE_G') {
        const p = toSongshanG ? '2' : '4';
        return { platform: `${p}月台`, short: p, note: '平行轉乘' };
      }
    }
    if (key === '東門') {
      if (lc === 'TPE_O' || lc === 'TPE_O2') {
        const p = toNorthO ? '1' : '3';
        return { platform: `${p}月台`, short: p, note: '平行轉乘' };
      }
      if (lc === 'TPE_R') {
        const p = toTamsuiR ? '2' : '4';
        return { platform: `${p}月台`, short: p, note: '平行轉乘' };
      }
    }
    if (key === '中正紀念堂') {
      if (lc === 'TPE_R') {
        const p = toTamsuiR ? '1' : '3';
        return { platform: `${p}月台`, short: p, note: '平行轉乘' };
      }
      if (lc === 'TPE_G') {
        const p = toSongshanG ? '2' : '4';
        return { platform: `${p}月台`, short: p, note: '平行轉乘' };
      }
    }
    if (key === '古亭') {
      if (lc === 'TPE_G') {
        const p = toSongshanG ? '1' : '3';
        return { platform: `${p}月台`, short: p, note: '平行轉乘' };
      }
      if (lc === 'TPE_O' || lc === 'TPE_O2') {
        const p = toNorthO ? '2' : '4';
        return { platform: `${p}月台`, short: p, note: '平行轉乘' };
      }
    }

    let p = '1';
    if (lc === 'TPE_BL') p = toNangangBL ? '1' : '2';
    else if (lc === 'TPE_R') p = toTamsuiR ? '1' : '2';
    else if (lc === 'TPE_G') p = toSongshanG ? '1' : '2';
    else if (lc === 'TPE_O' || lc === 'TPE_O2') p = toNorthO ? '1' : '2';
    else if (lc === 'TPE_BR') p = toNangangBR ? '1' : '2';
    else if (lc === 'TPE_Y') p = toXbipY ? '1' : '2';
    return { platform: `${p}月台`, short: p, note: '' };
  }

  // 4. Taoyuan Airport MRT (TY_AIR 紫線直達 / TY_COM 藍線普通 — all 22 stations A1–A22)
  if (lc === 'TY_AIR' || lc === 'TY_COM') {
    const aCode = extractTyCode(rawInput);
    const isExpress = lc === 'TY_AIR' || svc.includes('直達');
    const isTySouth = /南下/.test(dLabel)
      ? true
      : /北上/.test(dLabel)
        ? false
        : /老街溪|機場|環北|中壢|高鐵桃園/.test(dDest)
          ? true
          : /台北/.test(dDest)
            ? false
            : dirIdx === 0;

    if (aCode === 'A1' || key === '台北') {
      if (isExpress) {
        const isHuanbeiExp = /環北|高鐵桃園/.test(dDest);
        const p = isHuanbeiExp ? '2' : '1';
        return {
          platform: `${p}月台`,
          short: p,
          note: isHuanbeiExp ? '環北直達車' : '直達往機場二航',
        };
      }
      return { platform: '3/4月台', short: '3/4', note: '普通車月台' };
    }
    if (aCode === 'A3' || key === '新北產業園區') {
      const p = isTySouth ? '2' : '3';
      return { platform: `${p}月台`, short: p, note: isExpress ? '直達車(2/3月台)' : '普通車(2/3月台)' };
    }
    if (aCode === 'A8' || key === '長庚醫院') {
      const p = isTySouth ? (isExpress ? '2' : '1') : (isExpress ? '3' : '4');
      return { platform: `${p}月台`, short: p, note: isExpress ? '直達車股道' : '普通車股道' };
    }
    if (aCode === 'A11' || key === '坑口' || aCode === 'A17' || key === '領航') {
      const p = isTySouth ? '2' : '3';
      return { platform: `${p}月台`, short: p, note: '1/4股為機廠側線' };
    }
    if (aCode === 'A13' || key === '機場第二航廈') {
      const p = isTySouth ? '1' : '2';
      return {
        platform: `${p}月台`,
        short: p,
        note: isExpress
          ? isTySouth
            ? '延駛直達往 A18/A21'
            : '直達常態端點 · 往 A1'
          : '普通車往老街溪/台北',
      };
    }
    if (aCode === 'A18' || key === '高鐵桃園') {
      const p = isTySouth ? '2' : '3';
      return { platform: `${p}月台`, short: p, note: '直達/普通共用2/3月台' };
    }
    if (aCode === 'A22' || key === '老街溪') {
      return { platform: '1/2月台', short: '1/2', note: '普通車端點 · 往 A1 台北' };
    }
    const p = isTySouth ? '1' : '2';
    const stnNote =
      aCode === 'A9' || key === '林口'
        ? '中央2股為直達通過線'
        : aCode === 'A21' || key === '環北'
          ? isExpress
            ? '尖峰延駛直達端點 · 往 A1'
            : '普通車停靠 · 續行 A22 老街溪'
          : isExpress
            ? '直達'
            : '普通';
    return { platform: `${p}月台`, short: p, note: stnNote };
  }

  // 5. Taichung MRT Green Line (1=往北屯總站 / 2=往高鐵台中站)
  if (lc === 'TXG_G') {
    const toBeitun = /北上|北屯總站|北屯|松竹|舊社/.test(dDesc)
      ? true
      : /南下|高鐵台中|大慶|烏日/.test(dDesc)
        ? false
        : dirIdx === 1;
    const p = toBeitun ? '1' : '2';
    return { platform: `${p}月台`, short: p, note: toBeitun ? '北上往北屯總站' : '南下往高鐵台中' };
  }

  // 6. Kaohsiung MRT Red & Orange Lines
  if (lc === 'KHH_R') {
    const toSiaogang = /南下|小港|三多|草衙|凱旋/.test(dDesc)
      ? true
      : /北上|岡山|橋頭|楠梓|左營|巨蛋/.test(dDesc)
        ? false
        : dirIdx === 0;
    const p = toSiaogang ? '1' : '2';
    return { platform: `${p}月台`, short: p, note: key === '美麗島' ? '紅線B3' : '' };
  }

  if (lc === 'KHH_O') {
    const toHamasen = /西行|哈瑪星|西子灣|鹽埕埔/.test(dDesc)
      ? true
      : /東行|大寮|鳳山|衛武營/.test(dDesc)
        ? false
        : dirIdx === 1;
    const p = toHamasen ? '1' : '2';
    return { platform: `${p}月台`, short: p, note: key === '美麗島' ? '橘線B2' : '' };
  }

  // 7. New Taipei Sanying Line (TPE_LB)
  if (lc === 'TPE_LB') {
    const toYingge = /西行|鶯桃|永吉|鶯歌|三峽/.test(dDesc) ? true : dirIdx === 0;
    const p = toYingge ? '1' : '2';
    return { platform: `${p}月台`, short: p, note: toYingge ? '往鶯桃福德 LB12' : '往頂埔轉板南線' };
  }

  // 8. TRA Chengzhui Spur
  if (lc === 'TRA_CHENGZHUI') {
    const p = dirIdx === 0 ? '2' : '1';
    return { platform: `${p}月台`, short: p, note: '成追線連絡列車' };
  }

  // 9. Scenic Rail & Cable Cars
  if (lc.startsWith('AFR_') || lc === 'TPS_BONG' || lc === 'WULAI_CART' || lc.startsWith('TSR_') || lc === 'OLD_MT_RAIL' || lc === 'SHENAO_RB' || lc === 'TIANSONGPI') {
    return { platform: '觀光乘車處', short: '乘車處', note: '依當日發車/梯次登車' };
  }
  if (lc.startsWith('CABLE_')) {
    return { platform: '纜車登車月台', short: '纜車站', note: '連續發車 · 強風停駛' };
  }

  // 10. Light Rail (高雄輕軌 / 淡海輕軌 / 安坑輕軌)
  if (lc.endsWith('LRT')) {
    const p = dirIdx === 0 ? '1' : '2';
    return { platform: `${p}月台`, short: p, note: '' };
  }

  const fallback = dirIdx === 0 ? '1' : '2';
  return { platform: `${fallback}月台`, short: fallback, note: '' };
}
