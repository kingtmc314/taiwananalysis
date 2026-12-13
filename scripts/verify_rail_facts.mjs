import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_RAIL_LINES,
  LINE_DIRECTION_META,
  RAIL_LINE_BY_CODE,
  RAIL_STATIONS,
  RAIL_WALK_INTERCHANGES,
  estimateLiveRailDepartures,
} from '../src/data/twRailData.js';
import { resolveRailPlatform } from '../src/utils/railPlatform.js';
import {
  THSR_STATION_META,
  TY_COM_HOP_MIN,
  TY_EXP_HOP_MIN,
  calcTraFare2025,
  estimateRailFare,
  getStationDetailedInfo,
  getStationFullSchedule,
  getTrainSpecs,
  lookupTrainDetail,
} from '../src/utils/railTrainDetail.js';
import { planTaiwanJourneys } from '../src/utils/twJourneyPlanner.js';
import {
  buildRealTrainTrackPolyline,
  estimateLiveTaiwanVehicles,
  matchRealTrackLeg,
} from '../src/utils/twVehicleEstimator.js';
import { computeParallelRailTracks } from '../src/utils/parallelTrackOffset.js';
import { haversineKm } from '../src/utils/metrics.js';

const tracksPath = path.resolve(process.cwd(), 'public/data/tw-rail-tracks.json');
const railTracks = JSON.parse(fs.readFileSync(tracksPath, 'utf8'));
const daytime = new Date('2026-12-08T02:30:00Z'); // 10:30 Asia/Taipei

let passed = 0;
async function check(label, fn) {
  await fn();
  passed++;
}

// 1. Taoyuan MRT platforms across all 22 stations
check('Taoyuan MRT A1 Express (Airport vs Huanbei) & Commuter 3/4', () => {
  assert.equal(resolveRailPlatform('TY_A1', 'TY_AIR', 0, '直達車', '201', '南下', '機場第二航廈').short, '1');
  assert.equal(resolveRailPlatform('TY_A1', 'TY_AIR', 0, '直達車', '203', '南下', '環北').short, '2');
  assert.equal(resolveRailPlatform('TY_A1', 'TY_COM', 0, '普通車', '101', '南下', 'A22 老街溪').short, '3/4');
  assert.equal(resolveRailPlatform('TY_A1', 'TY_COM', 1, '普通車', '102', '北上', 'A1 台北車站').short, '3/4');
});

check('Taoyuan MRT pocket/crossing hubs A3, A8, A11, A17, A18, A22 & standard 1/2', () => {
  assert.equal(resolveRailPlatform('TY_A3', 'TY_COM', 0, '普通車', '101', '南下', '老街溪').short, '2');
  assert.equal(resolveRailPlatform('TY_A3', 'TY_COM', 1, '普通車', '102', '北上', '台北').short, '3');

  assert.equal(resolveRailPlatform('TY_A8', 'TY_COM', 0, '普通車', '101', '南下', '老街溪').short, '1');
  assert.equal(resolveRailPlatform('TY_A8', 'TY_AIR', 0, '直達車', '201', '南下', '機場').short, '2');
  assert.equal(resolveRailPlatform('TY_A8', 'TY_AIR', 1, '直達車', '202', '北上', '台北').short, '3');
  assert.equal(resolveRailPlatform('TY_A8', 'TY_COM', 1, '普通車', '102', '北上', '台北').short, '4');

  for (const code of ['TY_A11', 'TY_A17', 'TY_A18']) {
    assert.equal(resolveRailPlatform(code, 'TY_COM', 0, '普通車', '101', '南下', '老街溪').short, '2', code);
    assert.equal(resolveRailPlatform(code, 'TY_COM', 1, '普通車', '102', '北上', '台北').short, '3', code);
  }
  assert.equal(resolveRailPlatform('TY_A22', 'TY_COM', 1, '普通車', '102', '北上', '台北').short, '1/2');

  for (const code of ['TY_A2', 'TY_A9', 'TY_A12', 'TY_A13']) {
    assert.equal(resolveRailPlatform(code, 'TY_COM', 0, '普通車', '101', '南下', '老街溪').short, '1', code);
    assert.equal(resolveRailPlatform(code, 'TY_COM', 1, '普通車', '102', '北上', '台北').short, '2', code);
  }
});

// 2. Taipei MRT cross-platform & multi-level hubs + R01
check('Taipei MRT hubs: 台北 / 西門 / 東門 / 中正紀念堂 / 古亭 + R01', () => {
  assert.equal(resolveRailPlatform('台北車站', 'TPE_R', 1, '', '', '北上', '淡水').short, '1');
  assert.equal(resolveRailPlatform('台北車站', 'TPE_R', 0, '', '', '南下', '廣慈/奉天宮').short, '2');
  assert.equal(resolveRailPlatform('台北車站', 'TPE_BL', 0, '', '', '東行', '南港展覽館').short, '3');
  assert.equal(resolveRailPlatform('台北車站', 'TPE_BL', 1, '', '', '西行', '頂埔').short, '4');

  assert.equal(resolveRailPlatform('西門', 'TPE_BL', 0, '', '', '東行', '南港展覽館').short, '1');
  assert.equal(resolveRailPlatform('西門', 'TPE_BL', 1, '', '', '西行', '頂埔').short, '3');
  assert.equal(resolveRailPlatform('西門', 'TPE_G', 1, '', '', '北上', '松山').short, '2');
  assert.equal(resolveRailPlatform('西門', 'TPE_G', 0, '', '', '南下', '新店').short, '4');

  assert.equal(resolveRailPlatform('東門', 'TPE_O', 1, '', '', '北上', '迴龍').short, '1');
  assert.equal(resolveRailPlatform('東門', 'TPE_O', 0, '', '', '南下', '南勢角').short, '3');
  assert.equal(resolveRailPlatform('東門', 'TPE_R', 1, '', '', '北上', '淡水').short, '2');
  assert.equal(resolveRailPlatform('東門', 'TPE_R', 0, '', '', '南下', '廣慈/奉天宮').short, '4');

  assert.equal(resolveRailPlatform('中正紀念堂', 'TPE_R', 1, '', '', '北上', '淡水').short, '1');
  assert.equal(resolveRailPlatform('中正紀念堂', 'TPE_R', 0, '', '', '南下', '象山').short, '3');
  assert.equal(resolveRailPlatform('中正紀念堂', 'TPE_G', 1, '', '', '北上', '松山').short, '2');
  assert.equal(resolveRailPlatform('中正紀念堂', 'TPE_G', 0, '', '', '南下', '新店').short, '4');

  assert.equal(resolveRailPlatform('古亭', 'TPE_G', 1, '', '', '北上', '松山').short, '1');
  assert.equal(resolveRailPlatform('古亭', 'TPE_G', 0, '', '', '南下', '新店').short, '3');
  assert.equal(resolveRailPlatform('古亭', 'TPE_O', 1, '', '', '北上', '蘆洲').short, '2');
  assert.equal(resolveRailPlatform('古亭', 'TPE_O', 0, '', '', '南下', '南勢角').short, '4');
});

// 3. THSR 12 official cumulative km & platforms
check('THSR 12 official km and 桃園/彰化 side platforms + 台北/板橋/台中 1A-2B', () => {
  const expectedKm = {
    '01': 0.0, '02': 9.4, '03': 16.4, '04': 45.6, '05': 75.5, '06': 108.2,
    '07': 169.0, '08': 197.2, '09': 221.8, '10': 254.9, '11': 317.2, '12': 348.5,
  };
  for (const [k, km] of Object.entries(expectedKm)) {
    assert.equal(THSR_STATION_META[k]?.km, km, `THSR ${k} km`);
  }
  assert.ok(THSR_STATION_META['04'].structureZh.includes('側式月台'));
  assert.ok(THSR_STATION_META['08'].structureZh.includes('側式月台'));
  assert.ok(THSR_STATION_META['03'].structureZh.includes('疊式島式'));

  for (const sideStn of ['桃園', '新竹', '苗栗', '彰化', '雲林', '嘉義', '台南']) {
    assert.equal(resolveRailPlatform(sideStn, 'THSR', 0, '標準車', '0601', '南下', '左營').platform, '1月台', `${sideStn} S`);
    assert.equal(resolveRailPlatform(sideStn, 'THSR', 1, '標準車', '0602', '北上', '南港').platform, '2月台', `${sideStn} N`);
  }
  for (const hubStn of ['台北', '板橋', '台中']) {
    assert.match(resolveRailPlatform(hubStn, 'THSR', 0, '直達車', '0101', '南下', '左營').short, /^1[AB]$/);
    assert.match(resolveRailPlatform(hubStn, 'THSR', 1, '直達車', '0102', '北上', '南港').short, /^2[AB]$/);
  }
});

// 4. TRA hubs & Taichung / Kaohsiung MRT
check('TRA hubs & Taichung/Kaohsiung MRT platforms', () => {
  assert.match(resolveRailPlatform('台北車站', 'TRA_WEST', 0, '自強(3000)', '101', '逆行 · 南下', '高雄').short, /^3[AB]$/);
  assert.match(resolveRailPlatform('台北車站', 'TRA_WEST', 1, '自強號', '102', '順行 · 北上', '七堵').short, /^4[AB]$/);
  assert.match(resolveRailPlatform('板橋', 'TRA_WEST', 1, '區間車', '1102', '順行 · 北上', '基隆').short, /^1[AB]$/);
  assert.match(resolveRailPlatform('板橋', 'TRA_WEST', 0, '區間車', '1101', '逆行 · 南下', '新竹').short, /^2[AB]$/);
  assert.match(resolveRailPlatform('南港', 'TRA_EAST', 0, '自強', '402', '順行 · 東行', '花蓮').short, /^1[AB]$/);
  assert.match(resolveRailPlatform('南港', 'TRA_WEST', 1, '區間車', '1103', '逆行 · 西行', '樹林').short, /^2[AB]$/);
  assert.match(resolveRailPlatform('松山', 'TRA_WEST', 0, '區間車', '1103', '逆行', '樹林').short, /^1[AB]$/);
  assert.match(resolveRailPlatform('台中', 'TRA_WEST', 1, '自強', '102', '順行', '七堵').short, /^2[AB]$/);
  assert.equal(resolveRailPlatform('彰化', 'TRA_WEST', 0, '自強', '101', '逆行 · 南下', '高雄').short, '1');
  assert.match(resolveRailPlatform('彰化', 'TRA_COAST', 1, '區間車', '2502', '順行', '大甲').short, /^2[AB]$/);
  assert.match(resolveRailPlatform('彰化', 'TRA_WEST', 1, '自強', '102', '順行', '台中').short, /^3[AB]$/);
  assert.match(resolveRailPlatform('新左營', 'TRA_WEST', 1, '區間車', '3102', '順行', '嘉義').short, /^2[AB]$/);
  assert.match(resolveRailPlatform('新左營', 'TRA_WEST', 0, '區間車', '3101', '逆行', '屏東').short, /^3[AB]$/);
  assert.match(resolveRailPlatform('高雄', 'TRA_WEST', 0, '區間車', '3101', '逆行', '潮州').short, /^1[AB]$/);
  assert.match(resolveRailPlatform('高雄', 'TRA_WEST', 1, '自強', '102', '順行', '台南').short, /^2[AB]$/);

  assert.equal(resolveRailPlatform('市政府', 'TXG_G', 1, '', '', '北上', '北屯總站').short, '1');
  assert.equal(resolveRailPlatform('市政府', 'TXG_G', 0, '', '', '南下', '高鐵台中站').short, '2');
  assert.equal(resolveRailPlatform('美麗島', 'KHH_R', 0, '', '', '南下', '小港').short, '1');
  assert.equal(resolveRailPlatform('美麗島', 'KHH_R', 1, '', '', '北上', '岡山車站').short, '2');
  assert.equal(resolveRailPlatform('美麗島', 'KHH_O', 1, '', '', '西行', '哈瑪星').short, '1');
  assert.equal(resolveRailPlatform('美麗島', 'KHH_O', 0, '', '', '東行', '大寮').short, '2');
});

// 5. Real Taoyuan Metro running times via lookupTrainDetail + tw-rail-tracks.json
check('TY_COM northbound from A11 (22 stops, 82m, A10->A9 9m, platforms & NT$20-150)', () => {
  const detail = lookupTrainDetail(
    {
      trainNo: 'A普-102次',
      lineCode: 'TY_COM',
      system: 'ty_mrt',
      serviceClass: '普通車',
      dirLabel: '北上 · 往台北',
      destZh: 'A1 台北車站',
      originZh: 'A22 老街溪',
      focusStationZh: 'A11 坑口',
      etaMin: 3,
    },
    daytime,
    null,
    null,
    railTracks
  );
  assert.ok(detail, 'TY_COM detail exists');
  assert.equal(detail.stops.length, 22);
  assert.equal(detail.totalDurationMin, 82);
  const byName = (frag) => detail.stops.find((s) => s.nameZh.includes(frag));
  const a11 = byName('坑口');
  const a10 = byName('山鼻');
  const a9 = byName('林口');
  const a8 = byName('長庚醫院');
  const a3 = byName('新北產業園區');
  const a1 = byName('台北');
  assert.ok(a11 && a10 && a9 && a8 && a3 && a1, 'All key TY stations resolved');
  assert.equal(a9.cumMin - a10.cumMin, 9, 'A10 -> A9 exact 9 min');
  assert.equal(a11.platform, '3月台');
  assert.equal(a8.platform, '4月台');
  assert.equal(a3.platform, '3月台');
  assert.equal(a1.platform, '3/4月台');
  assert.ok(detail.fare.summaryZh.includes('NT$20–150'));
  assert.ok(!detail.fare.summaryZh.includes('160'));
});

check('TY_AIR Express running times (A1->A13 = 39m, A1->A21 = 64m) & hop sum parity', () => {
  const sumCom = Object.values(TY_COM_HOP_MIN).reduce((a, b) => a + b, 0);
  const sumExp = Object.values(TY_EXP_HOP_MIN).reduce((a, b) => a + b, 0);
  assert.equal(sumCom, 82);
  assert.equal(sumExp, 64);

  const exp13 = lookupTrainDetail(
    {
      trainNo: 'A直-201次',
      lineCode: 'TY_AIR',
      system: 'ty_mrt',
      serviceClass: '直達車',
      dirLabel: '南下 · 往機場',
      destZh: 'A13 機場第二航廈',
      focusStationZh: 'A1 台北車站',
      etaMin: 5,
    },
    daytime,
    null,
    null,
    railTracks
  );
  assert.equal(exp13.stops.length, 5);
  assert.equal(exp13.totalDurationMin, 39);

  const exp21 = lookupTrainDetail(
    {
      trainNo: 'A直-203次',
      lineCode: 'TY_AIR',
      system: 'ty_mrt',
      serviceClass: '直達車',
      dirLabel: '南下 · 往機場',
      destZh: 'A21 環北',
      focusStationZh: 'A1 台北車站',
      etaMin: 5,
    },
    daytime,
    null,
    null,
    railTracks
  );
  assert.equal(exp21.stops.length, 7);
  assert.equal(exp21.totalDurationMin, 64);
});

// 6. TRA 2025/06 fares, TPASS 1200, station codes & vehicle prefixes
check('TRA 2025/06/23 tapering fares & no deprecated 1280/160/9折 claims', () => {
  assert.equal(calcTraFare2025(10, 'local'), 22);
  assert.equal(calcTraFare2025(10, 'chu'), 26);
  assert.equal(calcTraFare2025(10, 'tze'), 34);
  assert.equal(calcTraFare2025(371.8, 'tze'), 994);
  assert.ok(!estimateRailFare('tpe_mrt').summaryZh.includes('1280'));
  assert.ok(!estimateRailFare('ty_mrt').summaryZh.includes('160'));
  assert.ok(!getTrainSpecs('tra', '自強號').icCardPolicy.includes('依區間里程9折'));
  const tpeInfo = getStationDetailedInfo(RAIL_STATIONS.MRT_BL12, railTracks);
  assert.ok(!tpeInfo.ticketPolicyZh.includes('1280'));
  const traInfo = getStationDetailedInfo(RAIL_STATIONS.TRA_TPE, railTracks);
  assert.ok(traInfo.ticketPolicyZh.includes('無9折'));
});

check('ALL_RAIL_LINES consistency, fixed station codes, R01 & Taoyuan 1XX/2XX prefixes', () => {
  ALL_RAIL_LINES.forEach((ln) => {
    assert.ok(ln.stations.length >= 1, `${ln.code} has stations`);
    const osmStops = railTracks.stations.filter((s) => (s.lines || []).includes(ln.code));
    assert.ok(ln.stations.length >= 2 || osmStops.length >= 2, `${ln.code} has multi-stop OSM geometry`);
    ln.stations.forEach((sc) => {
      assert.ok(RAIL_STATIONS[sc], `Missing station ${sc} in ALL_RAIL_LINES ${ln.code}`);
    });
    assert.ok(LINE_DIRECTION_META[ln.code], `Missing LINE_DIRECTION_META for ${ln.code}`);
  });
  assert.ok(RAIL_LINE_BY_CODE.TPE_R.stations.includes('MRT_R01'));
  for (const code of ['MRT_R01', 'MRT_BR08', 'MRT_BR17', 'MRT_Y12', 'MRT_Y20', 'TXG_112']) {
    assert.ok(RAIL_STATIONS[code], `${code} present in RAIL_STATIONS`);
  }
  assert.ok(RAIL_WALK_INTERCHANGES.some((w) => w.from === 'MRT_Y20' && w.to === 'TY_A3'));

  const depsA8 = estimateLiveRailDepartures(RAIL_STATIONS.TY_A8, daytime, railTracks);
  const expGrp = depsA8.find((g) => g.lineCode === 'TY_AIR');
  const comGrp = depsA8.find((g) => g.lineCode === 'TY_COM');
  assert.ok(expGrp && comGrp, 'A8 has both Express and Commuter');
  expGrp.directions.forEach((d) =>
    d.trains.forEach((t) => assert.match(t.trainNo, /^A直-2\d{2}次$/))
  );
  comGrp.directions.forEach((d) =>
    d.trains.forEach((t) => assert.match(t.trainNo, /^A普-1\d{2}次$/))
  );
});

await check('Journey planner uses verified Taoyuan timings and NT$20-150 fare', async () => {
  const plans = await planTaiwanJourneys(
    { ...RAIL_STATIONS.TY_A1, zh: 'A1 台北車站' },
    { ...RAIL_STATIONS.TY_A11, zh: 'A11 坑口' },
    railTracks,
    { useDriving: false, useThsr: false }
  );
  assert.ok(plans.length >= 1, 'Produces Taoyuan route plans');
  const railPlan = plans.find((p) => p.legs.some((l) => l.mode === 'ty_mrt'));
  assert.ok(railPlan, 'Contains ty_mrt leg');
  assert.ok(railPlan.icFareNt >= 20 && railPlan.icFareNt <= 150 && railPlan.fareNt <= 150);
  assert.ok(railPlan.legs.every((l) => !String(l.boardingHint || '').includes('A1 3/4月台') || l.lineCode === 'TY_COM'));
});

// 7. v2.9.1 Track-Locking across 6 timestamps & all 1,464 daily TRA stop pairs
const schedulePath = path.resolve(process.cwd(), 'public/data/tw-rail-schedule.json');
const railSchedule = JSON.parse(fs.readFileSync(schedulePath, 'utf8'));

const allRailSegs = [];
Object.entries(railTracks.lines).forEach(([lc, obj]) => {
  (obj.lines || []).forEach((seg) => allRailSegs.push({ lc, sys: obj.system, seg }));
});

function minTrackDistM(lat, lng, sys) {
  let best = Infinity;
  let bestLc = '';
  for (const { lc, sys: s, seg } of allRailSegs) {
    if (sys && s !== sys) continue;
    for (let i = 0; i < seg.length; i++) {
      if (Math.abs(seg[i][0] - lat) > 0.15 || Math.abs(seg[i][1] - lng) > 0.15) continue;
      const d = haversineKm([lat, lng], seg[i]) * 1000;
      if (d < best) {
        best = d;
        bestLc = lc;
      }
    }
  }
  return { dM: Math.round(best), lc: bestLc };
}

await check('Zero off-track vehicles across 6 timestamps (incl. 154, 439, 441, 445, 448, 248, 281, 168)', async () => {
  const timestamps = [
    '2026-12-07T23:30:00Z', // 07:30 Taipei
    '2026-12-08T02:30:00Z', // 10:30 Taipei
    '2026-12-08T05:00:00Z', // 13:00 Taipei
    '2026-12-08T09:45:00Z', // 17:45 Taipei
    '2026-12-08T13:03:36Z', // 21:03:36 Taipei (user screenshot!)
    '2026-12-08T14:15:00Z', // 22:15 Taipei
  ];
  const allSys = ['thsr', 'tra', 'tpe_mrt', 'ty_mrt', 'txg_mrt', 'khh_mrt', 'lrt'];
  for (const iso of timestamps) {
    const vehs = estimateLiveTaiwanVehicles({
      railTracks,
      railSchedule,
      traLiveBoard: null,
      ferryRoutesData: null,
      overlays: { thsr: true, tra: true, mrt: true, lrt: true, live_vehicles: true },
      selectedRailSystems: allSys,
      nowMs: Date.parse(iso),
    });
    assert.ok(vehs.length >= 100, `${iso} has active vehicles`);
    for (const v of vehs) {
      const { dM } = minTrackDistM(v.lat, v.lng, v.system);
      assert.ok(dM <= 150, `Off-track at ${iso}: ${v.trainNo} (${v.prevStationZh}->${v.nextStationZh}) dM=${dM}`);
    }
    if (iso === '2026-12-08T13:03:36Z') {
      const t154 = vehs.find((v) => v.shortNo === '154');
      assert.ok(t154, 'Train 154 active at 21:03:36');
      const d154 = minTrackDistM(t154.lat, t154.lng, 'tra');
      assert.ok(d154.dM <= 120 && d154.lc === 'TRA_WEST', `154 on TRA_WEST Mountain track (dM=${d154.dM})`);
      assert.ok(t154.lng < 120.715, `154 not floating east in Beitun mountains (lng=${t154.lng})`);
      for (const no of ['439', '441', '445', '448', '248', '281', '168']) {
        const tv = vehs.find((v) => v.shortNo === no);
        if (tv) {
          const dt = minTrackDistM(tv.lat, tv.lng, 'tra');
          assert.ok(dt.dM <= 150, `Train ${no} locked on track (dM=${dt.dM})`);
        }
      }
    }
  }
});

await check('All unique daily TRA stop pairs lock onto real tracks at midpoint (zero crow-flight fallbacks)', async () => {
  const seenPairs = new Set();
  const syntheticTrains = [];
  let seq = 1;
  railSchedule.tra.forEach(([, dir, typeZh, tripLine, startZh, endZh, stops]) => {
    for (let i = 0; i < stops.length - 1; i++) {
      const a = stops[i];
      const b = stops[i + 1];
      const key = `${tripLine}:${a[0]}:${b[0]}`;
      if (seenPairs.has(key)) continue;
      seenPairs.add(key);
      syntheticTrains.push([`S${seq++}`, dir, typeZh, tripLine, startZh, endZh, [[a[0], 600, 600], [b[0], 610, 610]]]);
    }
  });
  const vehs = estimateLiveTaiwanVehicles({
    railTracks,
    railSchedule: { ...railSchedule, tra: syntheticTrains },
    traLiveBoard: null,
    ferryRoutesData: null,
    overlays: { tra: true, live_vehicles: true },
    selectedRailSystems: ['tra'],
    nowMs: Date.parse('2026-12-08T02:05:00Z'), // 10:05 Taipei -> frac = 0.5
  });
  assert.ok(vehs.length >= 1400, `Evaluated ${vehs.length} unique TRA stop pairs`);
  const offTrack = vehs.filter((v) => minTrackDistM(v.lat, v.lng, 'tra').dM > 150);
  assert.equal(
    offTrack.length,
    0,
    `Off-track TRA stop pairs: ${offTrack.slice(0, 5).map((v) => `${v.prevStationZh}->${v.nextStationZh}(${minTrackDistM(v.lat, v.lng, 'tra').dM}m)`).join(', ')}`
  );
});

await check('Live Metro TXG_G map-clicked vehicle syncs timeline (arriving + dwelling), progressPct, 上一站 & 下一站', async () => {
  const tNow = new Date('2026-12-08T13:04:11Z'); // 21:04:11 Asia/Taipei
  const detailArr = lookupTrainDetail(
    {
      id: 'veh-TXG_G-0-1',
      trainNo: 'TXG_G-138次',
      lineCode: 'TXG_G',
      system: 'txg_mrt',
      serviceClass: '一般列車',
      directionZh: '南下',
      originZh: '北屯總站',
      destZh: '高鐵台中站',
      prevStationZh: '文心崇德',
      nextStationZh: '文心中清',
      etaMin: 1,
      anchorArrMin: 21 * 60 + 5.1,
      dwelling: false,
      arriving: true,
    },
    tNow,
    railSchedule,
    null,
    railTracks
  );
  assert.ok(detailArr.isRunning, 'TXG_G arriving train isRunning');
  assert.notEqual(detailArr.originDepTime, '21:05', 'Origin departed in the past, not anchored at 21:05');
  assert.ok(detailArr.progressPct > 20 && detailArr.progressPct < 80, `Dynamic progressPct (${detailArr.progressPct}%)`);
  assert.ok(detailArr.prevStationZh.includes('文心崇德'), `prevStationZh=${detailArr.prevStationZh}`);
  assert.ok(detailArr.nextStationZh.includes('文心中清'), `nextStationZh=${detailArr.nextStationZh}`);
  assert.equal(detailArr.stops.find((s) => s.nameZh.includes('文心崇德'))?.status, 'prev');
  assert.equal(detailArr.stops.find((s) => s.nameZh.includes('文心中清'))?.status, 'arriving');
  assert.equal(detailArr.stops[0].status, 'passed');

  const detailDwell = lookupTrainDetail(
    {
      id: 'veh-TXG_G-0-2',
      trainNo: 'TXG_G-140次',
      lineCode: 'TXG_G',
      system: 'txg_mrt',
      serviceClass: '一般列車',
      directionZh: '南下',
      originZh: '北屯總站',
      destZh: '高鐵台中站',
      atStationZh: '文心中清',
      prevStationZh: '文心崇德',
      nextStationZh: '文華高中',
      etaMin: 2,
      anchorArrMin: 21 * 60 + 4.18,
      dwelling: true,
    },
    tNow,
    railSchedule,
    null,
    railTracks
  );
  assert.equal(detailDwell.livePhase, 'dwelling', 'Dwelling phase matched for exact station stop');
  assert.equal(detailDwell.stops.find((s) => s.nameZh.includes('文心中清'))?.status, 'current');
  assert.equal(detailDwell.stops.find((s) => s.nameZh.includes('文心崇德'))?.status, 'prev');
  assert.equal(detailDwell.stops.find((s) => s.nameZh.includes('文華高中'))?.status, 'next');
});

await check('Station departure boards emit livePrevZh/liveNextZh/livePhase across MRT, TRA, and THSR', async () => {
  const txgDeps = estimateLiveRailDepartures(RAIL_STATIONS.TXG_107, daytime, railTracks, { railSchedule });
  const txgTrain = txgDeps[0]?.directions?.[0]?.trains?.[0];
  assert.ok(txgTrain && txgTrain.livePhase, 'Taichung MRT departure has livePhase');
  assert.ok(txgTrain.livePrevZh || txgTrain.liveNextZh, 'Taichung MRT departure has live station position');

  const traDeps = estimateLiveRailDepartures(RAIL_STATIONS.TRA_TPE, daytime, railTracks, { railSchedule });
  const traTrain = traDeps[0]?.directions?.[0]?.trains?.[0];
  assert.ok(traTrain && traTrain.livePhase, 'TRA departure has livePhase');
  const traDetail = lookupTrainDetail(
    { ...traTrain, focusStationZh: RAIL_STATIONS.TRA_TPE.name_zh },
    daytime,
    railSchedule,
    null,
    railTracks
  );
  assert.ok(traDetail.livePhase && ['dwelling', 'arriving', 'enroute', 'upcoming'].includes(traDetail.livePhase));

  const thsrDeps = estimateLiveRailDepartures(RAIL_STATIONS.THSR_TXG, daytime, railTracks, { railSchedule });
  const thsrTrain = thsrDeps[0]?.directions?.[0]?.trains?.[0];
  assert.ok(thsrTrain && thsrTrain.livePhase, 'THSR departure has livePhase');
});

await check('THSR inspected routes lock onto real curved THSR track (no straight chords)', async () => {
  const expRec = railSchedule.thsr.find((r) => r[2] === '南港' && r[3] === '左營' && r[5].length <= 6);
  assert.ok(expRec, 'Found THSR full-corridor express train <=6 stops');
  for (const no of ['0857', expRec[0]]) {
    const detail = lookupTrainDetail(
      { trainNo: `${no}次`, lineCode: 'THSR', system: 'thsr' },
      daytime,
      railSchedule,
      null,
      railTracks
    );
    assert.ok(detail && detail.stops.length >= 2, `THSR ${no} detail resolved`);
    const geom = buildRealTrainTrackPolyline(detail, railTracks);
    assert.equal(geom.isRealTrack, true, `THSR ${no} full real-track matched (${geom.matchedLegs}/${geom.legCount})`);
    assert.ok(geom.fullCoords.length >= 1000, `THSR ${no} dense curved coords (${geom.fullCoords.length})`);
    for (let i = 0; i < geom.fullCoords.length; i += 3) {
      const pt = geom.fullCoords[i];
      const { dM } = minTrackDistM(pt[0], pt[1], 'thsr');
      assert.ok(dM <= 120, `THSR ${no} vertex #${i} off-track dM=${dM}m`);
    }
  }
});

await check('ALL 906 daily TRA trains trace 100% along real curved TRA tracks', async () => {
  let unmatchedTrains = [];
  let maxOffTrackM = 0;
  for (const rec of railSchedule.tra) {
    const [trainNo] = rec;
    const detail = lookupTrainDetail(
      { trainNo: `${trainNo}次`, lineCode: 'TRA_WEST', system: 'tra' },
      daytime,
      railSchedule,
      null,
      railTracks
    );
    assert.ok(detail && detail.stops.length >= 2, `TRA ${trainNo} has stops`);
    const geom = buildRealTrainTrackPolyline(detail, railTracks);
    if (!geom.isRealTrack) {
      unmatchedTrains.push(`${trainNo}(${geom.matchedLegs}/${geom.legCount})`);
      continue;
    }
    const lastIdx = geom.fullCoords.length - 1;
    for (let i = 0; i <= lastIdx; i += 10) {
      const pt = geom.fullCoords[i];
      const { dM } = minTrackDistM(pt[0], pt[1], 'tra');
      if (dM > maxOffTrackM) maxOffTrackM = dM;
      assert.ok(dM <= 150, `TRA ${trainNo} pt[${i}] off-track dM=${dM}m`);
    }
  }
  assert.equal(
    unmatchedTrains.length,
    0,
    `Unmatched TRA train routes: ${unmatchedTrains.slice(0, 8).join(', ')}`
  );
  assert.ok(railSchedule.tra.length >= 900, `Evaluated all ${railSchedule.tra.length} daily TRA trains (max dM=${maxOffTrackM}m)`);
});

await check('ALL 15 Metro & LRT lines (plus Xinbeitou/Xiaobitan/BlueOcean/TY_AIR A21 branches & KHH_LRT loop) trace real tracks', async () => {
  const cases = [
    { lineCode: 'TPE_BL', system: 'tpe_mrt' },
    { lineCode: 'TPE_R', system: 'tpe_mrt', destZh: '象山', exclude: '新北投' },
    { lineCode: 'TPE_R', system: 'tpe_mrt', focusStationZh: '新北投', destZh: '新北投', mustInclude: '新北投' },
    { lineCode: 'TPE_G', system: 'tpe_mrt', destZh: '松山', exclude: '小碧潭' },
    { lineCode: 'TPE_G', system: 'tpe_mrt', focusStationZh: '小碧潭', destZh: '小碧潭', mustInclude: '小碧潭' },
    { lineCode: 'TPE_O', system: 'tpe_mrt' },
    { lineCode: 'TPE_O2', system: 'tpe_mrt' },
    { lineCode: 'TPE_BR', system: 'tpe_mrt' },
    { lineCode: 'TPE_Y', system: 'tpe_mrt' },
    { lineCode: 'TY_AIR', system: 'ty_mrt', serviceClass: '直達車', destZh: '環北' },
    { lineCode: 'TY_COM', system: 'ty_mrt', serviceClass: '普通車', destZh: '中壢' },
    { lineCode: 'TXG_G', system: 'txg_mrt' },
    { lineCode: 'KHH_R', system: 'khh_mrt' },
    { lineCode: 'KHH_O', system: 'khh_mrt' },
    { lineCode: 'KHH_LRT', system: 'lrt' },
    { lineCode: 'TPE_DLRT', system: 'lrt', exclude: '漁人碼頭' },
    { lineCode: 'TPE_DLRT', system: 'lrt', destZh: '淡水漁人碼頭', mustInclude: '漁人碼頭' },
    { lineCode: 'TPE_KLRT', system: 'lrt' },
  ];
  for (const tc of cases) {
    const d = lookupTrainDetail(
      {
        trainNo: `${tc.lineCode}-101次`,
        lineCode: tc.lineCode,
        system: tc.system,
        serviceClass: tc.serviceClass,
        destZh: tc.destZh,
        focusStationZh: tc.focusStationZh,
      },
      daytime,
      railSchedule,
      null,
      railTracks
    );
    assert.ok(d && d.stops.length >= 2, `${tc.lineCode} stops resolved`);
    if (tc.exclude) {
      assert.equal(
        d.stops.some((s) => s.nameZh.includes(tc.exclude)),
        false,
        `${tc.lineCode} main excluded branch station ${tc.exclude}`
      );
    }
    if (tc.mustInclude) {
      assert.equal(
        d.stops.some((s) => s.nameZh.includes(tc.mustInclude)),
        true,
        `${tc.lineCode} branch includes ${tc.mustInclude}`
      );
    }
    if (tc.lineCode === 'TY_AIR') {
      const a18 = d.stops.findIndex((s) => s.nameZh.includes('高鐵桃園'));
      const a21 = d.stops.findIndex((s) => s.nameZh.includes('環北'));
      assert.ok(a18 > 0 && a21 > a18, `TY_AIR A18(${a18}) ordered strictly before A21(${a21})`);
    }
    const geom = buildRealTrainTrackPolyline(d, railTracks);
    assert.equal(geom.isRealTrack, true, `${tc.lineCode} (${tc.destZh || 'main'}) real-track (${geom.matchedLegs}/${geom.legCount})`);
    assert.ok(geom.fullCoords.length >= 15, `${tc.lineCode} curved vertices (${geom.fullCoords.length})`);
    for (let i = 0; i < geom.fullCoords.length; i += 2) {
      const pt = geom.fullCoords[i];
      const { dM } = minTrackDistM(pt[0], pt[1], d.system);
      assert.ok(dM <= 150, `${tc.lineCode} vertex #${i} off-track dM=${dM}m`);
    }
  }
  // Verify direct leg match for KHH_LRT across C37->C1 loop seam
  const c1 = RAIL_STATIONS.LRT_C1;
  const c36 = railTracks.stations.find((s) => s.lines?.includes('KHH_LRT') && s.name_zh.includes('凱旋公園'));
  if (c1 && c36) {
    const wrapPts = matchRealTrackLeg(railTracks, { system: 'lrt', lineCode: 'KHH_LRT', stnA: c36, stnB: c1 });
    assert.ok(Array.isArray(wrapPts) && wrapPts.length >= 5 && wrapPts.length <= 40, `KHH_LRT wrap C36->C1 short arc (${wrapPts?.length} pts)`);
  }
});

await check('Journey Planner rail legs produce dense curved real-track polylines', async () => {
  const thsrPlan = await planTaiwanJourneys(
    { zh: '台北車站', lat: RAIL_STATIONS.THSR_TPE.lat, lng: RAIL_STATIONS.THSR_TPE.lng },
    { zh: '左營', lat: RAIL_STATIONS.THSR_ZUY.lat, lng: RAIL_STATIONS.THSR_ZUY.lng },
    railTracks,
    { useDriving: false, useThsr: true, railSchedule }
  );
  const railRoute1 = thsrPlan.find((p) => p.isRail && p.legs.some((l) => l.mode === 'thsr'));
  assert.ok(railRoute1 && railRoute1.polyline.length >= 800, `Taipei->Zuoying THSR curved polyline (${railRoute1?.polyline?.length} pts)`);

  const airPlan = await planTaiwanJourneys(
    { zh: '台北車站', lat: RAIL_STATIONS.TY_A1.lat, lng: RAIL_STATIONS.TY_A1.lng },
    { zh: '機場第二航廈', lat: RAIL_STATIONS.TY_A13.lat, lng: RAIL_STATIONS.TY_A13.lng },
    railTracks,
    { useDriving: false, useThsr: false, useExpress: true, railSchedule }
  );
  const railRoute2 = airPlan.find((p) => p.isRail);
  assert.ok(railRoute2 && railRoute2.polyline.length >= 120, `Taipei->T2 Airport MRT curved polyline (${railRoute2?.polyline?.length} pts)`);
});

await check('Physical stopping & dwelling across THSR, TRA, MRT, and LRT (zero moving-through-stops, 0 detailNotRunning)', async () => {
  // 1. THSR 0857 at 21:54:40 Taipei (just before 21:55 Chiayi departure) -> stopped at Chiayi!
  const tChiayi = Date.parse('2026-12-08T13:54:40Z');
  const vehsChy = estimateLiveTaiwanVehicles({
    railTracks,
    railSchedule,
    traLiveBoard: null,
    ferryRoutesData: null,
    overlays: { thsr: true, live_vehicles: true },
    selectedRailSystems: ['thsr'],
    nowMs: tChiayi,
  });
  const v0857 = vehsChy.find((v) => v.shortNo === '0857');
  assert.ok(v0857, 'THSR 0857 active at 21:54:40 Taipei');
  assert.equal(v0857.dwelling, true, 'THSR 0857 physically dwelling at 21:54:40');
  assert.equal(v0857.speedKmh, 0, 'THSR 0857 speedKmh=0 while dwelling');
  assert.ok(v0857.atStationZh.includes('嘉義'), `THSR 0857 at Chiayi (got ${v0857.atStationZh})`);
  const d0857 = lookupTrainDetail(v0857, new Date(tChiayi), railSchedule, null, railTracks);
  assert.equal(d0857.livePhase, 'dwelling', 'TrainDetailDrawer synced livePhase=dwelling for THSR 0857');
  assert.ok(d0857.atStationZh.includes('嘉義'), `TrainDetailDrawer at Chiayi (${d0857.atStationZh})`);

  // 2. Across all 7 rail systems at 22:02 Taipei, zero detailNotRunning and real dwelling stops
  const t2202 = Date.parse('2026-12-08T14:02:00Z');
  const allSys = ['thsr', 'tra', 'tpe_mrt', 'ty_mrt', 'txg_mrt', 'khh_mrt', 'lrt'];
  const vehs2202 = estimateLiveTaiwanVehicles({
    railTracks,
    railSchedule,
    traLiveBoard: null,
    ferryRoutesData: null,
    overlays: { thsr: true, tra: true, mrt: true, lrt: true, live_vehicles: true },
    selectedRailSystems: allSys,
    nowMs: t2202,
  });
  let mrtLrtDwell = null;
  let mrtDwellCount = 0;
  let traDwellCount = 0;
  for (const v of vehs2202) {
    if (v.dwelling && v.system === 'tra') traDwellCount += 1;
    if (v.dwelling && ['tpe_mrt', 'ty_mrt', 'txg_mrt', 'khh_mrt', 'lrt'].includes(v.system)) {
      mrtDwellCount += 1;
      if (!mrtLrtDwell && v.dwellRemSec >= 10) mrtLrtDwell = v;
    }
    const d = lookupTrainDetail(v, new Date(t2202), railSchedule, null, railTracks);
    assert.ok(d && d.isRunning, `Live ${v.id} (${v.trainNo}) detail isRunning=true (got phase=${d?.livePhase})`);
  }
  assert.ok(traDwellCount >= 5, `Multiple TRA trains dwelling (${traDwellCount})`);
  assert.ok(mrtDwellCount >= 5 && mrtLrtDwell, `Multiple MRT/LRT trains physically dwelling (${mrtDwellCount})`);

  // 3. Confirm dwelling MRT/LRT train has 0m physical movement across 5 seconds
  const vehsPlus5s = estimateLiveTaiwanVehicles({
    railTracks,
    railSchedule,
    traLiveBoard: null,
    ferryRoutesData: null,
    overlays: { thsr: true, tra: true, mrt: true, lrt: true, live_vehicles: true },
    selectedRailSystems: allSys,
    nowMs: t2202 + 5000,
  });
  const movedDwell = vehsPlus5s.find((v) => v.id === mrtLrtDwell.id);
  assert.ok(movedDwell && movedDwell.dwelling && movedDwell.speedKmh === 0, `${mrtLrtDwell.id} still dwelling 5s later`);
  const dispM = haversineKm([mrtLrtDwell.lat, mrtLrtDwell.lng], [movedDwell.lat, movedDwell.lng]) * 1000;
  assert.ok(dispM < 0.1, `Dwelling ${mrtLrtDwell.id} stationary on platform (moved ${dispM.toFixed(3)}m)`);
});

await check('Non-co-running rail tracks stay 0.0m locked to OSM across zooms 10-15 while true shared corridors separate', async () => {
  const allEntries = Object.entries(railTracks.lines).map(([code, obj]) => ({
    code,
    paths: obj.lines,
  }));
  const nonShared = [
    'TPE_BL', 'TPE_R', 'TPE_G', 'TPE_BR', 'TPE_Y',
    'TXG_G', 'KHH_R', 'KHH_O', 'KHH_LRT', 'TPE_DLRT', 'TPE_KLRT',
    'TRA_COAST', 'TRA_SOUTH', 'TRA_NEIWAN', 'TRA_JIJI', 'TRA_SHALUN',
  ];

  for (const z of [10, 12, 13, 14, 15]) {
    const shifted = computeParallelRailTracks(allEntries, z);
    for (const lc of nonShared) {
      const origSegs = railTracks.lines[lc]?.lines || [];
      const outSegs = shifted[lc] || [];
      let maxShiftM = 0;
      origSegs.forEach((seg, si) => {
        seg.forEach((pt, pi) => {
          const sp = outSegs[si]?.[pi];
          assert.ok(sp, `${lc}[${si}][${pi}] present`);
          const d = haversineKm(pt, sp) * 1000;
          if (d > maxShiftM) maxShiftM = d;
        });
      });
      assert.ok(maxShiftM < 0.001, `Non-co-running ${lc} at z=${z} stayed 0m on OSM (got ${maxShiftM.toFixed(2)}m)`);
    }

    // THSR south of Shulin (lat < 24.95) does not co-run and must remain 0.0m on OSM
    const thsrOrig = railTracks.lines.THSR.lines;
    const thsrOut = shifted.THSR || [];
    let maxThsrSouthM = 0;
    thsrOrig.forEach((seg, si) => {
      seg.forEach((pt, pi) => {
        if (pt[0] >= 24.95) return;
        const d = haversineKm(pt, thsrOut[si][pi]) * 1000;
        if (d > maxThsrSouthM) maxThsrSouthM = d;
      });
    });
    assert.ok(maxThsrSouthM < 0.001, `THSR south of Shulin at z=${z} stayed 0m on OSM (got ${maxThsrSouthM.toFixed(2)}m)`);
  }

  // All 4 genuine co-running corridors separate cleanly at z=13
  const z13 = computeParallelRailTracks(allEntries, 13);
  for (const lc of ['TY_AIR', 'TY_COM', 'TPE_O', 'TPE_O2', 'THSR', 'TRA_WEST', 'TRA_EAST', 'TRA_PINGXI']) {
    const origSegs = railTracks.lines[lc].lines;
    const outSegs = z13[lc] || [];
    let maxD = 0;
    origSegs.forEach((seg, si) => {
      seg.forEach((pt, pi) => {
        const d = haversineKm(pt, outSegs[si][pi]) * 1000;
        if (d > maxD) maxD = d;
      });
    });
    assert.ok(maxD > 5, `Genuine shared corridor ${lc} separates at z=13 (maxD=${maxD.toFixed(1)}m)`);
  }
});

// 21. Taoyuan Airport MRT terminus parity (A13 reg express, A21 peak express w/ 0m overshoot, A22 commuter)
await check('Taoyuan Airport MRT terminus parity across tracks, departures, live vehicles, and detail', async () => {
  const stnByCode = Object.fromEntries((railTracks.stations || []).map((s) => [s.code, s]));
  const a13 = stnByCode.TY_MRT_A13;
  const a18 = stnByCode.TY_MRT_A18;
  const a21 = stnByCode.TY_MRT_A21;
  const a22 = stnByCode.TY_MRT_A22;
  assert.ok(a13 && a18 && a21 && a22, 'TY_MRT A13/A18/A21/A22 present in tw-rail-tracks.json');

  const airSegs = railTracks.lines.TY_AIR?.lines || [];
  const comSegs = railTracks.lines.TY_COM?.lines || [];
  assert.equal(airSegs.length, 2, 'TY_AIR has 2 segments (A1-A13 regular + A13-A21 peak extension)');
  assert.equal(comSegs.length, 1, 'TY_COM has 1 continuous segment (A1-A22)');

  const regEndDistM = haversineKm(airSegs[0][airSegs[0].length - 1], [a13.lat, a13.lng]) * 1000;
  const peakEndDistM = haversineKm(airSegs[1][airSegs[1].length - 1], [a21.lat, a21.lng]) * 1000;
  const comEndDistM = haversineKm(comSegs[0][comSegs[0].length - 1], [a22.lat, a22.lng]) * 1000;
  assert.ok(regEndDistM <= 200, `TY_AIR seg0 ends at A13 (${regEndDistM.toFixed(1)}m <= 200m)`);
  assert.ok(peakEndDistM <= 25, `TY_AIR seg1 terminates cleanly at A21 with zero overshoot (${peakEndDistM.toFixed(1)}m <= 25m)`);
  assert.ok(comEndDistM <= 25, `TY_COM terminates cleanly at A22 Laojie Creek (${comEndDistM.toFixed(1)}m <= 25m)`);

  assert.ok(!RAIL_LINE_BY_CODE.TY_AIR.name_zh.includes('老街溪'), 'TY_AIR title must not claim 老街溪');
  assert.ok(RAIL_LINE_BY_CODE.TY_COM.name_zh.includes('老街溪'), 'TY_COM title ends at 老街溪');
  assert.ok(LINE_DIRECTION_META.TY_COM.endDestZh.includes('老街溪'), 'TY_COM meta ends at 老街溪');

  const depsA13 = estimateLiveRailDepartures(a13, daytime, railTracks);
  const depsA18 = estimateLiveRailDepartures(a18, daytime, railTracks);
  const depsA21 = estimateLiveRailDepartures(a21, daytime, railTracks);
  const depsA22 = estimateLiveRailDepartures(a22, daytime, railTracks);
  assert.ok(depsA13.some((g) => g.lineCode === 'TY_AIR') && depsA13.some((g) => g.lineCode === 'TY_COM'), 'A13 serves both TY_AIR and TY_COM');
  assert.ok(depsA18.some((g) => g.lineCode === 'TY_AIR'), 'A18 shows peak-extended TY_AIR');
  assert.ok(depsA21.some((g) => g.lineCode === 'TY_AIR'), 'A21 shows peak-extended TY_AIR terminus');
  assert.ok(!depsA22.some((g) => g.lineCode === 'TY_AIR'), 'A22 must NOT show TY_AIR express departures');
  assert.ok(depsA22.some((g) => g.lineCode === 'TY_COM'), 'A22 shows TY_COM commuter departures');

  const tyVehs = estimateLiveTaiwanVehicles({
    railTracks,
    railSchedule,
    traLiveBoard: null,
    ferryRoutesData: null,
    overlays: { mrt: true, live_vehicles: true },
    selectedRailSystems: ['ty_mrt'],
    nowMs: daytime.getTime(),
  });
  const tyAirVehs = tyVehs.filter((v) => v.lineCode === 'TY_AIR');
  const tyComVehs = tyVehs.filter((v) => v.lineCode === 'TY_COM');
  assert.ok(
    tyAirVehs.some((v) => (v.destZh || '').includes('第二航廈') || (v.originZh || '').includes('第二航廈')),
    'Live TY_AIR includes regular A1<->A13 vehicles'
  );
  assert.ok(
    tyAirVehs.some((v) => (v.destZh || '').includes('環北') || (v.originZh || '').includes('環北')),
    'Live TY_AIR includes peak-extended A1<->A21 vehicles'
  );
  assert.ok(
    tyComVehs.some((v) => (v.destZh || '').includes('老街溪') || (v.originZh || '').includes('老街溪')),
    'Live TY_COM includes A1<->A22 Laojie Creek vehicles'
  );

  const regDetail = lookupTrainDetail(
    { trainNo: 'TY-A直201次', lineCode: 'TY_AIR', system: 'ty_mrt', serviceClass: '直達車', destZh: '機場第二航廈' },
    daytime,
    railSchedule,
    null,
    railTracks
  );
  assert.equal(regDetail.stops.length, 5, 'Regular TY_AIR A1<->A13 has exactly 5 stops');
  const extDetail = lookupTrainDetail(
    { trainNo: 'TY-A延203次', lineCode: 'TY_AIR', system: 'ty_mrt', serviceClass: '直達車', destZh: '環北' },
    daytime,
    railSchedule,
    null,
    railTracks
  );
  assert.equal(extDetail.stops.length, 7, 'Extended TY_AIR A1<->A21 has 7 stops');
  const comDetail = lookupTrainDetail(
    { trainNo: 'TY-A普101次', lineCode: 'TY_COM', system: 'ty_mrt', serviceClass: '普通車', destZh: '老街溪' },
    daytime,
    railSchedule,
    null,
    railTracks
  );
  assert.equal(comDetail.stops.length, 22, 'TY_COM A1<->A22 has all 22 stops');
  assert.equal(buildRealTrainTrackPolyline(regDetail, railTracks).isRealTrack, true, 'Regular TY_AIR real-track');
  assert.equal(buildRealTrainTrackPolyline(extDetail, railTracks).isRealTrack, true, 'Extended TY_AIR real-track');
  assert.equal(buildRealTrainTrackPolyline(comDetail, railTracks).isRealTrack, true, 'TY_COM real-track');
});

// 22. All 20 new lines keep 0.0m OSM alignment across z10-z15
await check('All 20 new rail/scenic/cable lines maintain 0.0m exact OSM alignment across zooms 10-15', async () => {
  const newLines = [
    'TPE_LB', 'TRA_CHENGZHUI',
    'AFR_MAIN', 'AFR_ZHUSHAN', 'TPS_BONG', 'WULAI_CART',
    'TSR_SUANTOU', 'TSR_XINYING', 'TSR_XIHU', 'TSR_WUSHULIN', 'TSR_QIAOTOU', 'TSR_HUWEI',
    'OLD_MT_RAIL', 'SHENAO_RB', 'TIANSONGPI',
    'CABLE_MAOKONG', 'CABLE_SML', 'CABLE_FORMOSAN', 'CABLE_WULAI', 'CABLE_OCEAN',
  ];
  const allEntries = ALL_RAIL_LINES.map((ln) => ({
    code: ln.code,
    paths: railTracks.lines[ln.code]?.lines || [],
  }));
  for (const z of [10, 12, 13, 15]) {
    const shifted = computeParallelRailTracks(allEntries, z);
    for (const lc of newLines) {
      const origSegs = railTracks.lines[lc]?.lines || [];
      const outSegs = shifted[lc] || [];
      assert.ok(origSegs.length > 0 && outSegs.length === origSegs.length, `${lc} present at z=${z}`);
      let maxM = 0;
      origSegs.forEach((seg, si) => {
        seg.forEach((pt, pi) => {
          const d = haversineKm(pt, outSegs[si][pi]) * 1000;
          if (d > maxM) maxM = d;
        });
      });
      assert.ok(maxM < 0.001, `New line ${lc} at z=${z} shifted by ${maxM.toFixed(4)}m (expected 0.0m)`);
    }
  }
});

// 23. All 9 systems (incl. scenic_rail & cable_car) produce live vehicles & curved routes
await check('All 9 systems (incl. TPE_LB, scenic_rail, cable_car) render live track-locked vehicles & curved routes', async () => {
  const allSys = ['thsr', 'tra', 'tpe_mrt', 'ty_mrt', 'txg_mrt', 'khh_mrt', 'lrt', 'scenic_rail', 'cable_car'];
  const vehs = estimateLiveTaiwanVehicles({
    railTracks,
    railSchedule,
    traLiveBoard: null,
    ferryRoutesData: null,
    overlays: { thsr: true, tra: true, mrt: true, lrt: true, scenic_rail: true, cable_car: true, live_vehicles: true },
    selectedRailSystems: allSys,
    nowMs: daytime.getTime(),
  });
  for (const sys of allSys) {
    const cnt = vehs.filter((v) => v.system === sys).length;
    assert.ok(cnt >= 1, `System ${sys} has >= 1 active live vehicle (got ${cnt})`);
  }
  for (const lc of ['TPE_LB', 'AFR_MAIN', 'TSR_SUANTOU', 'CABLE_MAOKONG', 'CABLE_SML']) {
    assert.ok(vehs.some((v) => v.lineCode === lc), `Line ${lc} has live vehicle`);
  }
  for (const v of vehs) {
    const { dM } = minTrackDistM(v.lat, v.lng, v.system);
    assert.ok(dM <= 150, `Live vehicle ${v.trainNo} (${v.lineCode}/${v.system}) off-track dM=${dM}m`);
  }

  for (const tc of [
    { lineCode: 'TPE_LB', system: 'tpe_mrt' },
    { lineCode: 'AFR_MAIN', system: 'scenic_rail' },
    { lineCode: 'TSR_SUANTOU', system: 'scenic_rail' },
    { lineCode: 'CABLE_MAOKONG', system: 'cable_car' },
    { lineCode: 'CABLE_SML', system: 'cable_car' },
  ]) {
    const d = lookupTrainDetail({ trainNo: `${tc.lineCode}-1`, lineCode: tc.lineCode, system: tc.system }, daytime, railSchedule, null, railTracks);
    assert.ok(d && d.stops.length >= 2, `${tc.lineCode} detail has >=2 stops`);
    const geom = buildRealTrainTrackPolyline(d, railTracks);
    assert.equal(geom.isRealTrack, true, `${tc.lineCode} builds curved real track (${geom.fullCoords.length} pts)`);
    const minCoords = tc.system === 'cable_car' ? 3 : 10;
    assert.ok(geom.fullCoords.length >= minCoords, `${tc.lineCode} has >= ${minCoords} track coords (got ${geom.fullCoords.length})`);
    for (let i = 0; i < geom.fullCoords.length; i += Math.max(1, Math.floor(geom.fullCoords.length / 40))) {
      const pt = geom.fullCoords[i];
      const { dM } = minTrackDistM(pt[0], pt[1], tc.system);
      assert.ok(dM <= 150, `${tc.lineCode} route pt[${i}] off-track dM=${dM}m`);
    }
  }
});

// 24. TRA Chengzhui Line (tripLine === 3) locks to TRA_CHENGZHUI spur
await check('TRA Chengzhui (tripLine=3) trains route & run strictly along TRA_CHENGZHUI spur', async () => {
  const czRec = railSchedule.tra.find(
    (r) => r[3] === 3 && r[6].some((s) => s[0] === '2260') && r[6].some((s) => s[0] === '3350')
  );
  assert.ok(czRec, 'Found TRA Chengzhui tripLine=3 train passing 2260 and 3350');
  const czSegs = railTracks.lines.TRA_CHENGZHUI?.lines?.[0] || [];
  assert.ok(czSegs.length >= 10, 'TRA_CHENGZHUI track has geometry');
  const midPt = czSegs[Math.floor(czSegs.length / 2)];

  const s2260 = czRec[6].find((s) => s[0] === '2260');
  const s3350 = czRec[6].find((s) => s[0] === '3350');
  const midMin = Math.round(((s2260[2] || s2260[1]) + (s3350[1] || s3350[2])) / 2);
  // Convert Taipei minutes since 00:00 (2026-12-08) into UTC ms (UTC+8 = -480 min)
  const midUtcMs = Date.UTC(2026, 11, 8, 0, 0, 0) + (midMin - 480) * 60000;

  const detail = lookupTrainDetail({ trainNo: `${czRec[0]}次`, lineCode: 'TRA_WEST', system: 'tra' }, new Date(midUtcMs), railSchedule, null, railTracks);
  const geom = buildRealTrainTrackPolyline(detail, railTracks);
  assert.equal(geom.isRealTrack, true, `Chengzhui train ${czRec[0]} route matched real track`);
  const minDistToSpurMidM = Math.min(...geom.fullCoords.map((pt) => haversineKm(pt, midPt) * 1000));
  assert.ok(minDistToSpurMidM <= 80, `Chengzhui ${czRec[0]} route passes through TRA_CHENGZHUI spur midpoint (${minDistToSpurMidM.toFixed(1)}m <= 80m)`);

  const liveVehs = estimateLiveTaiwanVehicles({
    railTracks,
    railSchedule,
    traLiveBoard: null,
    ferryRoutesData: null,
    overlays: { tra: true, live_vehicles: true },
    selectedRailSystems: ['tra'],
    nowMs: midUtcMs,
  });
  const liveCz = liveVehs.find((v) => v.shortNo === String(czRec[0]));
  assert.ok(liveCz, `Chengzhui ${czRec[0]} active in live estimator at midpoint min=${midMin}`);
  const spurDistM = Math.min(...czSegs.map((pt) => haversineKm([liveCz.lat, liveCz.lng], pt) * 1000));
  assert.ok(spurDistM <= 250, `Chengzhui ${czRec[0]} live vehicle locked onto TRA_CHENGZHUI spur (${spurDistM.toFixed(1)}m <= 250m)`);
});

// 25. Authoritative station-to-line memberships across all 589 stations (zero proximity bleed)
await check('All 589 stations have exact authoritative lines without 500m proximity bleed', async () => {
  assert.equal(railTracks.stations.length, 589, 'Total OSM stations == 589');
  for (const s of railTracks.stations) {
    assert.ok(Array.isArray(s.lines) && s.lines.length >= 1, `Station ${s.code} (${s.name_zh}) has non-empty lines`);
  }
  const byCode = Object.fromEntries(railTracks.stations.map((s) => [s.code, s]));
  const assertExactLines = (code, expected) => {
    const st = byCode[code];
    assert.ok(st, `Station ${code} exists in railTracks`);
    assert.deepEqual([...st.lines].sort(), [...expected].sort(), `${code} (${st.name_zh}) exact lines`);
  };
  assertExactLines('TPE_MRT_R08G10', ['TPE_R', 'TPE_G']);
  assertExactLines('TPE_MRT_BL08', ['TPE_BL']);
  assertExactLines('TPE_MRT_Y17', ['TPE_Y']);
  assertExactLines('TPE_MRT_G13', ['TPE_G']);
  assertExactLines('TPE_MRT_G08', ['TPE_G']);
  assertExactLines('TPE_MRT_G11', ['TPE_G']);
  assertExactLines('TPE_MRT_O01', ['TPE_O', 'TPE_O2']);
  assertExactLines('TPE_MRT_O12', ['TPE_O', 'TPE_O2']);
  assertExactLines('TPE_MRT_O13', ['TPE_O']);
  assertExactLines('TPE_MRT_R06', ['TPE_R']);
  assertExactLines('TRA_2200', ['TRA_COAST']);
  assertExactLines('TRA_2260', ['TRA_COAST', 'TRA_CHENGZHUI']);
});

// 26. Full daily timetable across ALL 9 systems + click-through lookup without 24h wrap
await check('All 9 rail/scenic/cable systems expose full clickable daily timetables + late-evening non-wrap lookup', async () => {
  const schedPath = path.resolve(process.cwd(), 'public/data/tw-rail-schedule.json');
  const liveSchedule = JSON.parse(fs.readFileSync(schedPath, 'utf8'));
  const eveningTw = new Date('2026-12-09T14:00:00Z'); // 22:00 Asia/Taipei
  const targetCodes = [
    'THSR_n3933501987',
    'TRA_1000',
    'TY_MRT_A1',
    'TY_MRT_A13',
    'TY_MRT_A22',
    'TPE_MRT_R08G10',
    'TXG_110',
    'KHH_R10',
    'LRT_C12',
    'SC_AFR_CHIAYI',
    'CB_MK_ZOO',
  ];
  for (const code of targetCodes) {
    const stn = railTracks.stations.find((s) => s.code === code) || RAIL_STATIONS[code];
    assert.ok(stn, `Target station ${code} found`);
    const fsData = getStationFullSchedule(stn, eveningTw, liveSchedule, null, railTracks);
    assert.ok(fsData && fsData.totalToday > 0 && fsData.trains.length > 0, `${code} (${stn.name_zh}) has full daily trains (${fsData?.totalToday})`);

    const sampleTrain = fsData.trains[0];
    assert.ok(sampleTrain.schedDepM < 900, `${code} first daily train is morning (${sampleTrain.depTime})`);
    const clicked = lookupTrainDetail(
      { ...sampleTrain, focusStationZh: stn.name_zh },
      eveningTw,
      liveSchedule,
      null,
      railTracks
    );
    assert.ok(clicked && clicked.stops.length >= 2, `${code} clicking ${sampleTrain.trainNo} resolves >=2 stops`);
    if (clicked.system !== 'thsr' && clicked.system !== 'tra') {
      assert.equal(clicked.livePhase, 'finished', `${code} morning train at 22:00 does not wrap +24h (phase=${clicked.livePhase})`);
    }
  }

  const cksStn = railTracks.stations.find((s) => s.code === 'TPE_MRT_R08G10');
  const cksSched = getStationFullSchedule(cksStn, eveningTw, liveSchedule, null, railTracks);
  assert.deepEqual(
    cksSched.lines.map((l) => l.code).sort(),
    ['TPE_G', 'TPE_R'],
    '中正紀念堂 daily schedule contains strictly TPE_R & TPE_G'
  );

  const a13Stn = railTracks.stations.find((s) => s.code === 'TY_MRT_A13');
  const a13Sched = getStationFullSchedule(a13Stn, eveningTw, liveSchedule, null, railTracks);
  assert.equal(a13Sched.isOfficialDaily, true, 'TY_MRT_A13 uses official tymetro daily schedule');
  assert.ok(a13Sched.trains.some((t) => t.lineCode === 'TY_AIR') && a13Sched.trains.some((t) => t.lineCode === 'TY_COM'), 'TY_MRT_A13 has both TY_AIR & TY_COM');

  const a22Stn = railTracks.stations.find((s) => s.code === 'TY_MRT_A22');
  const a22Sched = getStationFullSchedule(a22Stn, eveningTw, liveSchedule, null, railTracks);
  assert.equal(a22Sched.isOfficialDaily, true, 'TY_MRT_A22 uses official tymetro daily schedule');
  assert.equal(a22Sched.dir0Count, 0, 'TY_MRT_A22 has 0 southbound departures');
  assert.ok(a22Sched.dir1Count > 40 && a22Sched.trains.every((t) => t.lineCode === 'TY_COM'), 'TY_MRT_A22 runs northbound TY_COM only');
});

// 27. Automated freshness artifacts (rolling 2-day schedule + 22 TyMetro + manifest)
await check('Rolling 2-day official schedule snapshots, 22 TyMetro stations & tw-data-manifest.json are fresh', async () => {
  const schedPath = path.resolve(process.cwd(), 'public/data/tw-rail-schedule.json');
  const nextPath = path.resolve(process.cwd(), 'public/data/tw-rail-schedule-next.json');
  const manPath = path.resolve(process.cwd(), 'public/data/tw-data-manifest.json');
  const cur = JSON.parse(fs.readFileSync(schedPath, 'utf8'));
  const nxt = JSON.parse(fs.readFileSync(nextPath, 'utf8'));
  const man = JSON.parse(fs.readFileSync(manPath, 'utf8'));

  const isoRe = /^\d{4}-\d{2}-\d{2}$/;
  assert.match(cur.date, isoRe, 'tw-rail-schedule.json has valid ISO date');
  assert.match(cur.nextDate, isoRe, 'tw-rail-schedule.json has valid ISO nextDate');
  assert.equal(Object.keys(cur.tyMrt?.stations || {}).length, 22, 'tw-rail-schedule.json has 22 tyMrt stations');
  assert.equal(nxt.date, cur.nextDate, 'tw-rail-schedule-next.json date matches cur.nextDate');
  assert.ok(cur.thsr.length >= 120 && cur.tra.length >= 700, 'Today THSR & TRA counts complete');
  assert.ok(nxt.thsr.length >= 120 && nxt.tra.length >= 700, 'Tomorrow THSR & TRA counts complete');
  assert.equal(man.taipeiDate, cur.date, 'Manifest taipeiDate matches schedule cur.date');
  assert.equal(man.datasets?.railSchedule?.tyMrtStations, 22, 'Manifest reports 22 tyMrtStations');
});

console.log(`ALL ${passed} RAIL FACT VERIFICATION CHECKS PASSED!`);
