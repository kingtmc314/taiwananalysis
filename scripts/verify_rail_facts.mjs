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
  getTrainSpecs,
  lookupTrainDetail,
} from '../src/utils/railTrainDetail.js';
import { planTaiwanJourneys } from '../src/utils/twJourneyPlanner.js';
import { estimateLiveTaiwanVehicles } from '../src/utils/twVehicleEstimator.js';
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

console.log(`ALL ${passed} RAIL FACT VERIFICATION CHECKS PASSED!`);
