// Cartographic parallel track offset engine for co-running / overlapping Taiwan rail lines
// Automatically offsets parallel rail corridors side-by-side in screen pixels across zoom levels
// with leader-aligned normals (preventing curve crossings) and 2-pass turnout smoothing.

const COS_TW = Math.cos((23.75 * Math.PI) / 180);
const KX = 111320.0 * COS_TW;
const KY = 110574.0;

export const PARALLEL_LANE_RANK = {
  THSR: 10,
  TRA_WEST: 20,
  TRA_COAST: 22,
  TRA_EAST: 24,
  TRA_SOUTH: 26,
  TRA_PINGXI: 27,
  TRA_NEIWAN: 28,
  TRA_JIJI: 29,
  TRA_SHALUN: 30,
  TY_AIR: 40,
  TY_COM: 42,
  TPE_BL: 50,
  TPE_R: 52,
  TPE_G: 54,
  TPE_O: 56,
  TPE_O2: 58,
  TPE_BR: 60,
  TPE_Y: 62,
  TXG_G: 64,
  KHH_R: 66,
  KHH_O: 68,
  KHH_LRT: 70,
  TPE_DLRT: 72,
  TPE_KLRT: 74,
  TPE_LB: 76,
  TRA_CHENGZHUI: 32,
  AFR_MAIN: 100,
  AFR_ZHUSHAN: 102,
  TPS_BONG: 104,
  WULAI_CART: 106,
  TSR_SUANTOU: 108,
  TSR_XINYING: 110,
  TSR_XIHU: 112,
  TSR_WUSHULIN: 114,
  TSR_QIAOTOU: 116,
  TSR_HUWEI: 118,
  OLD_MT_RAIL: 120,
  SHENAO_RB: 122,
  TIANSONGPI: 124,
  CABLE_MAOKONG: 140,
  CABLE_SML: 142,
  CABLE_FORMOSAN: 144,
  CABLE_WULAI: 146,
  CABLE_OCEAN: 148,
};

function laneRank(code) {
  return PARALLEL_LANE_RANK[code] ?? 90;
}

const TRUE_CORUNNING_PAIRS = new Set([
  'TY_AIR|TY_COM',
  'TPE_O|TPE_O2',
  'THSR|TRA_WEST',
  'TRA_EAST|TRA_PINGXI',
]);

function isTrueCorunningPair(codeA, codeB, lat = null) {
  if (!codeA || !codeB || codeA === codeB) return false;
  const key = codeA < codeB ? `${codeA}|${codeB}` : `${codeB}|${codeA}`;
  if (!TRUE_CORUNNING_PAIRS.has(key)) return false;
  if (key === 'THSR|TRA_WEST' && Number.isFinite(lat) && lat < 24.97) return false;
  return true;
}

function toMeters(pt) {
  return [pt[1] * KX, pt[0] * KY];
}

function fromMeters(mx, my) {
  return [my / KY, mx / KX];
}

function distPtToSegM(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-6) {
    return { dist: Math.hypot(px - ax, py - ay), tx: 1, ty: 0 };
  }
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  const len = Math.sqrt(len2);
  return {
    dist: Math.hypot(px - cx, py - cy),
    tx: dx / len,
    ty: dy / len,
  };
}

function smoothOffsets(arr, passes = 2) {
  let cur = arr;
  for (let p = 0; p < passes; p++) {
    const nxt = new Array(cur.length);
    for (let i = 0; i < cur.length; i++) {
      let sum = 0;
      let wSum = 0;
      const weights = [1, 2, 3, 2, 1];
      for (let d = -2; d <= 2; d++) {
        const j = i + d;
        if (j >= 0 && j < cur.length) {
          const w = weights[d + 2];
          sum += cur[j] * w;
          wSum += w;
        }
      }
      nxt[i] = wSum > 0 ? sum / wSum : cur[i];
    }
    cur = nxt;
  }
  return cur;
}

const layoutCache = new Map();

/**
 * Compute parallel-offset polylines for all currently visible rail lines.
 *
 * @param {Array<{code: string, paths: Array<Array<[number, number]>>}>} visibleEntries
 * @param {number} zoomLevel
 * @returns {Object<string, Array<Array<[number, number]>>>} Map of lineCode -> offset polylines
 */
export function computeParallelRailTracks(visibleEntries, zoomLevel = 10) {
  const out = {};
  if (!Array.isArray(visibleEntries) || visibleEntries.length === 0) return out;
  if (visibleEntries.length === 1) {
    out[visibleEntries[0].code] = visibleEntries[0].paths || [];
    return out;
  }

  const zBucket = Math.round((zoomLevel || 10) * 2) / 2;
  const cacheKey = `${zBucket}|${visibleEntries.map((e) => `${e.code}:${e.paths?.length || 0}:${e.paths?.[0]?.length || 0}`).join(',')}`;
  if (layoutCache.has(cacheKey)) {
    return layoutCache.get(cacheKey);
  }

  const metersPerPx = (156543.03392 * COS_TW) / Math.pow(2, zoomLevel || 10);
  const overlapDistM = 35;
  const laneSpacingPx = zoomLevel >= 14 ? 4.4 : zoomLevel >= 12 ? 4.0 : 3.2;
  const laneSpacingM = Math.min(260, laneSpacingPx * metersPerPx);
  const cellSize = 60;

  // 1. Pre-project all line vertices & compute tangents + clamped miter normals
  const prepared = [];
  const grid = new Map();

  const insertSegToGrid = (rec) => {
    const minGx = Math.floor(Math.min(rec.ax, rec.bx) / cellSize);
    const maxGx = Math.floor(Math.max(rec.ax, rec.bx) / cellSize);
    const minGy = Math.floor(Math.min(rec.ay, rec.by) / cellSize);
    const maxGy = Math.floor(Math.max(rec.ay, rec.by) / cellSize);
    for (let gx = minGx; gx <= maxGx; gx++) {
      for (let gy = minGy; gy <= maxGy; gy++) {
        const key = `${gx},${gy}`;
        let list = grid.get(key);
        if (!list) {
          list = [];
          grid.set(key, list);
        }
        list.push(rec);
      }
    }
  };

  visibleEntries.forEach((entry) => {
    const segs = (entry.paths || []).map((pts) => {
      if (!Array.isArray(pts) || pts.length < 2) {
        return { origPts: pts || [], mPts: [], tangents: [], normals: [] };
      }
      const mPts = pts.map(toMeters);
      const n = mPts.length;
      const eTx = new Array(n - 1);
      const eTy = new Array(n - 1);

      for (let i = 0; i < n - 1; i++) {
        const ax = mPts[i][0];
        const ay = mPts[i][1];
        const bx = mPts[i + 1][0];
        const by = mPts[i + 1][1];
        const dx = bx - ax;
        const dy = by - ay;
        const len = Math.hypot(dx, dy);
        eTx[i] = len > 1e-4 ? dx / len : 1;
        eTy[i] = len > 1e-4 ? dy / len : 0;
        insertSegToGrid({ code: entry.code, ax, ay, bx, by });
      }

      const tangents = new Array(n);
      const normals = new Array(n);
      for (let i = 0; i < n; i++) {
        const t1x = i > 0 ? eTx[i - 1] : eTx[0];
        const t1y = i > 0 ? eTy[i - 1] : eTy[0];
        const t2x = i < n - 1 ? eTx[i] : eTx[n - 2];
        const t2y = i < n - 1 ? eTy[i] : eTy[n - 2];

        const mx = t1x + t2x;
        const my = t1y + t2y;
        const mLen = Math.hypot(mx, my);
        const tx = mLen > 1e-4 ? mx / mLen : t1x;
        const ty = mLen > 1e-4 ? my / mLen : t1y;
        tangents[i] = [tx, ty];

        // Right-hand perpendicular normal + bounded miter expansion on bends
        const nx1 = t1y;
        const ny1 = -t1x;
        const nx2 = t2y;
        const ny2 = -t2x;
        const bnx = nx1 + nx2;
        const bny = ny1 + ny2;
        const bLen = Math.hypot(bnx, bny);
        const ux = bLen > 1e-4 ? bnx / bLen : ty;
        const uy = bLen > 1e-4 ? bny / bLen : -tx;
        const miter = bLen > 1e-4 ? Math.min(1.42, 2 / bLen) : 1;
        normals[i] = [ux * miter, uy * miter];
      }

      return { origPts: pts, mPts, tangents, normals };
    });

    prepared.push({ code: entry.code, segs });
  });

  // 2. Compute leader-aligned signed lateral offsets & smooth turnout ramps
  prepared.forEach((entry) => {
    out[entry.code] = entry.segs.map((seg) => {
      const n = seg.mPts.length;
      if (n < 2) return seg.origPts;

      const rawOffsets = new Array(n).fill(0);
      for (let i = 0; i < n; i++) {
        const [px, py] = seg.mPts[i];
        const [tx, ty] = seg.tangents[i];
        const [nx, ny] = seg.normals[i];
        const gx = Math.floor(px / cellSize);
        const gy = Math.floor(py / cellSize);

        // Find closest parallel-aligned segment per distinct other line code
        const bestByCode = new Map();
        for (let dx = -1; dx <= 1; dx++) {
          for (let dy = -1; dy <= 1; dy++) {
            const cell = grid.get(`${gx + dx},${gy + dy}`);
            if (!cell) continue;
            for (let k = 0; k < cell.length; k++) {
              const cand = cell[k];
              if (cand.code === entry.code || !isTrueCorunningPair(entry.code, cand.code, seg.origPts[i]?.[0])) continue;
              const hit = distPtToSegM(px, py, cand.ax, cand.ay, cand.bx, cand.by);
              if (hit.dist > overlapDistM) continue;
              const align = Math.abs(tx * hit.tx + ty * hit.ty);
              if (align < 0.85) continue;
              const prev = bestByCode.get(cand.code);
              if (!prev || hit.dist < prev.dist) {
                bestByCode.set(cand.code, hit);
              }
            }
          }
        }

        if (bestByCode.size === 0) continue;

        const coCodes = [entry.code, ...bestByCode.keys()].sort((a, b) => laneRank(a) - laneRank(b));
        const lanePos = coCodes.indexOf(entry.code) - (coCodes.length - 1) / 2;
        if (Math.abs(lanePos) < 1e-4) continue;

        const leaderCode = coCodes[0];
        let dirSign = 1;
        if (leaderCode !== entry.code) {
          const lHit = bestByCode.get(leaderCode);
          if (lHit) {
            const lnx = lHit.ty;
            const lny = -lHit.tx;
            dirSign = nx * lnx + ny * lny >= 0 ? 1 : -1;
          }
        }
        rawOffsets[i] = lanePos * laneSpacingM * dirSign;
      }

      // Suppress isolated 1-2 vertex crossing blips
      let runStart = 0;
      while (runStart < n) {
        if (Math.abs(rawOffsets[runStart]) < 1e-4) {
          runStart += 1;
          continue;
        }
        let runEnd = runStart;
        while (runEnd < n && Math.abs(rawOffsets[runEnd]) >= 1e-4) runEnd += 1;
        if (runEnd - runStart < 3) {
          for (let r = runStart; r < runEnd; r++) rawOffsets[r] = 0;
        }
        runStart = runEnd;
      }

      if (!rawOffsets.some((v) => Math.abs(v) >= 1e-4)) {
        return seg.origPts;
      }

      const smoothed = smoothOffsets(rawOffsets, 2);
      return seg.mPts.map(([mx, my], i) => {
        const off = smoothed[i];
        if (Math.abs(off) < 0.05) return seg.origPts[i];
        const [nx, ny] = seg.normals[i];
        return fromMeters(mx + nx * off, my + ny * off);
      });
    });
  });

  if (layoutCache.size > 40) {
    const firstKey = layoutCache.keys().next().value;
    layoutCache.delete(firstKey);
  }
  layoutCache.set(cacheKey, out);
  return out;
}

/**
 * Snap a Commuter-only TY_COM station onto the offset Blue TY_COM track whenever
 * both TY_AIR (Purple) and TY_COM (Blue) are rendered in parallel.
 */
export function computeParallelStationShift(stn, offsetPathsByCode, visibleLineCodes) {
  if (!stn) return [stn?.lat, stn?.lng];
  const orig = [stn.lat, stn.lng];
  if (
    stn.system !== 'ty_mrt' ||
    (stn.lines || []).includes('TY_AIR') ||
    !visibleLineCodes?.has?.('TY_AIR') ||
    !visibleLineCodes?.has?.('TY_COM')
  ) {
    return orig;
  }

  const comSegs = offsetPathsByCode?.TY_COM;
  if (!Array.isArray(comSegs) || !comSegs.length) return orig;

  const [px, py] = toMeters(orig);
  let bestD2 = Infinity;
  let bestMx = px;
  let bestMy = py;

  for (let s = 0; s < comSegs.length; s++) {
    const seg = comSegs[s];
    for (let i = 0; i < seg.length - 1; i++) {
      const [ax, ay] = toMeters(seg[i]);
      const [bx, by] = toMeters(seg[i + 1]);
      const dx = bx - ax;
      const dy = by - ay;
      const len2 = dx * dx + dy * dy;
      let t = len2 < 1e-6 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
      const cx = ax + t * dx;
      const cy = ay + t * dy;
      const d2 = (px - cx) ** 2 + (py - cy) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestMx = cx;
        bestMy = cy;
      }
    }
  }

  // Safety guard so station marker only shifts modestly within local corridor scale
  if (bestD2 > 2200 * 2200) return orig;
  return fromMeters(bestMx, bestMy);
}
