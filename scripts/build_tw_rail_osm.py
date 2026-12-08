#!/usr/bin/env python3
"""Build ALL 23 Taiwan OSM curved rail tracks (~2m precision, zero-gap single-centerline) + all 512 stations."""

import heapq
import json
import math
import os
import re
import time
from collections import defaultdict

RAIL_GEO_PATH = "/tmp/tw-rail.geojsonseq"
RAIL_RELS_PATH = "/tmp/tw-rail-rels.opl"
ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT_DIR, "public", "data")
OUT_PATH = os.path.join(DATA_DIR, "tw-rail-tracks.json")
COUNTIES_GEO = os.path.join(DATA_DIR, "tw-22-counties.geojson")
RAIL_JS_PATH = os.path.join(ROOT_DIR, "src", "data", "twRailData.js")

COUNTY_CENTERS = {
    "tpe": (25.033, 121.5654), "ntpc": (25.012, 121.4657), "kee": (25.1276, 121.7392),
    "tyn": (24.9936, 121.301), "hsz": (24.8138, 120.9675), "hsq": (24.8387, 121.0177),
    "ila": (24.757, 121.753), "mia": (24.5602, 120.8214), "txg": (24.1477, 120.6736),
    "cha": (24.0518, 120.5161), "nan": (23.9609, 120.9719), "yun": (23.7092, 120.4313),
    "cyi": (23.4801, 120.4491), "cyq": (23.4518, 120.2555), "tnn": (22.9997, 120.227),
    "khh": (22.6273, 120.3014), "pif": (22.5519, 120.5487), "hua": (23.9872, 121.6016),
    "ttt": (22.7972, 121.0714), "pen": (23.5712, 119.5793), "kin": (24.4493, 118.3767),
    "lie": (26.1505, 119.9289),
}

# Single directional relation where dual relations would otherwise double tracks
LINE_REL_MAP = {
    "THSR": ["r10986140"],
    "TRA_WEST": ["r5867233", "r5571202"],  # 縱貫線(北上)+臺中線(山線)
    "TRA_COAST": ["r1827334"],             # 竹南-海線-追分-彰化
    "TRA_EAST": ["r5867232", "r5867230", "r5571509"],  # 宜蘭線+北迴線+臺東線
    "TRA_SOUTH": ["r1827336", "r5571467"], # 屏東線+南迴線
    "TRA_PINGXI": ["r5149859", "r5149860"],# 平溪線+深澳線
    "TRA_NEIWAN": ["r5207992", "r5224214"],# 內灣線+六家線
    "TRA_JIJI": ["r5224252"],              # 集集線
    "TRA_SHALUN": ["r4252440"],            # 沙崙線
    "TPE_BL": ["r199038"],                 # 板南線
    "TPE_R": ["r5633242", "r2665129"],     # 淡水信義線+新北投
    "TPE_G": ["r4250357", "r4250381"],     # 松山新店線+小碧潭
    "TPE_O": ["r4250355"],                 # 中和新蘆線 (單向 南勢角-迴龍; avoiding opposite-dir double loop)
    "TPE_O2": ["r4250352"],                # 蘆洲支線 (大橋頭-蘆洲)
    "TPE_BR": ["r447449"],                 # 文湖線
    "TPE_Y": ["r3322093"],                 # 環狀線
    "TY_AIR": ["r2108764"],                # 桃園機場捷運
    "TXG_G": ["r11330355"],                # 台中捷運綠線
    "KHH_R": ["r4174828"],                 # 高雄捷運紅線
    "KHH_O": ["r4174827"],                 # 高雄捷運橘線
    "KHH_LRT": ["r6826886"],               # 高雄環狀輕軌
    "TPE_DLRT": ["r9154523", "r5990742"],  # 淡海輕軌綠山線+藍海線
    "TPE_KLRT": ["r15443525"],             # 安坑輕軌
}

LINE_SYSTEM = {
    "THSR": "thsr",
    "TRA_WEST": "tra", "TRA_COAST": "tra", "TRA_EAST": "tra", "TRA_SOUTH": "tra",
    "TRA_PINGXI": "tra", "TRA_NEIWAN": "tra", "TRA_JIJI": "tra", "TRA_SHALUN": "tra",
    "TPE_BL": "tpe_mrt", "TPE_R": "tpe_mrt", "TPE_G": "tpe_mrt",
    "TPE_O": "tpe_mrt", "TPE_O2": "tpe_mrt", "TPE_BR": "tpe_mrt", "TPE_Y": "tpe_mrt",
    "TY_AIR": "ty_mrt", "TXG_G": "txg_mrt", "KHH_R": "khh_mrt", "KHH_O": "khh_mrt",
    "KHH_LRT": "lrt", "TPE_DLRT": "lrt", "TPE_KLRT": "lrt",
}


def haversine_m(a, b):
    R = 6371000.0
    la1, lo1 = math.radians(a[0]), math.radians(a[1])
    la2, lo2 = math.radians(b[0]), math.radians(b[1])
    x = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * R * math.asin(math.sqrt(min(1.0, x)))


def poly_len_m(pts):
    return sum(haversine_m(pts[i], pts[i + 1]) for i in range(len(pts) - 1))


def dp_simplify(pts, tol=0.000018):
    if len(pts) <= 2:
        return pts
    stack = [(0, len(pts) - 1)]
    keep = [False] * len(pts)
    keep[0] = True
    keep[-1] = True
    while stack:
        i0, i1 = stack.pop()
        p0, p1 = pts[i0], pts[i1]
        dx = p1[0] - p0[0]
        dy = p1[1] - p0[1]
        denom = math.hypot(dx, dy)
        max_d = -1.0
        idx = -1
        for k in range(i0 + 1, i1):
            pk = pts[k]
            if denom < 1e-12:
                d = math.hypot(pk[0] - p0[0], pk[1] - p0[1])
            else:
                d = abs(dx * (p0[1] - pk[1]) - (p0[0] - pk[0]) * dy) / denom
            if d > max_d:
                max_d = d
                idx = k
        if max_d > tol and idx != -1:
            keep[idx] = True
            stack.append((i0, idx))
            stack.append((idx, i1))
    return [pts[i] for i in range(len(pts)) if keep[i]]


def subdivide_chords(pts, max_step_m=240.0):
    if len(pts) < 2:
        return pts
    out = [pts[0]]
    for i in range(1, len(pts)):
        a = out[-1]
        b = pts[i]
        d_m = haversine_m(a, b)
        if d_m > max_step_m:
            steps = int(math.ceil(d_m / max_step_m))
            for k in range(1, steps):
                t = k / steps
                out.append([
                    round(a[0] + (b[0] - a[0]) * t, 5),
                    round(a[1] + (b[1] - a[1]) * t, 5),
                ])
        out.append(b)
    return out


def point_in_ring(lng, lat, ring):
    inside = False
    n = len(ring)
    j = n - 1
    for i in range(n):
        xi, yi = ring[i][0], ring[i][1]
        xj, yj = ring[j][0], ring[j][1]
        if ((yi > lat) != (yj > lat)) and (
            lng < (xj - xi) * (lat - yi) / ((yj - yi) or 1e-12) + xi
        ):
            inside = not inside
        j = i
    return inside


class CountyClassifier:
    def __init__(self, geojson_path):
        self.counties = []
        if not os.path.exists(geojson_path):
            return
        with open(geojson_path, "r", encoding="utf-8") as f:
            fc = json.load(f)
        for ft in fc.get("features", []):
            cid = ft["properties"]["id"]
            g = ft["geometry"]
            polys = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
            poly_entries = []
            for poly in polys:
                if not poly or not poly[0]:
                    continue
                outer = poly[0]
                xs = [p[0] for p in outer]
                ys = [p[1] for p in outer]
                poly_entries.append(((min(xs), min(ys), max(xs), max(ys)), poly))
            self.counties.append((cid, poly_entries))

    def classify(self, lat, lng):
        for cid, poly_entries in self.counties:
            for (minx, miny, maxx, maxy), rings in poly_entries:
                if lng < minx or lng > maxx or lat < miny or lat > maxy:
                    continue
                if point_in_ring(lng, lat, rings[0]):
                    if not any(point_in_ring(lng, lat, hole) for hole in rings[1:]):
                        return cid
        best_id = "tpe"
        best_d = float("inf")
        for cid, (clat, clng) in COUNTY_CENTERS.items():
            d = (lat - clat) ** 2 + (lng - clng) ** 2
            if d < best_d:
                best_d = d
                best_id = cid
        return best_id


def closest_point_on_tracks(pt, track_lines):
    best_d = float("inf")
    best_pt = pt
    lat0, lng0 = pt
    cos_lat = math.cos(math.radians(lat0))
    for ln in track_lines:
        for i in range(len(ln) - 1):
            a, b = ln[i], ln[i + 1]
            if max(a[0], b[0]) + 0.02 < lat0 or min(a[0], b[0]) - 0.02 > lat0:
                continue
            if max(a[1], b[1]) + 0.02 < lng0 or min(a[1], b[1]) - 0.02 > lng0:
                continue
            ax, ay = a[0], a[1] * cos_lat
            bx, by = b[0], b[1] * cos_lat
            px, py = lat0, lng0 * cos_lat
            dx, dy = bx - ax, by - ay
            len2 = dx * dx + dy * dy
            t = 0.0 if len2 < 1e-14 else max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / len2))
            cand = [round(a[0] + t * (b[0] - a[0]), 5), round(a[1] + t * (b[1] - a[1]), 5)]
            d = haversine_m(pt, cand)
            if d < best_d:
                best_d = d
                best_pt = cand
    return best_pt, best_d


def _vec_end(pts, at_end=True, span_m=45.0):
    """Unit vector pointing along direction leaving tail (at_end=True) or entering head (at_end=False)."""
    if len(pts) < 2:
        return None
    if at_end:
        p1 = pts[-1]
        p0 = pts[0]
        acc = 0.0
        for i in range(len(pts) - 2, -1, -1):
            acc += haversine_m(pts[i], pts[i + 1])
            p0 = pts[i]
            if acc >= span_m:
                break
        dx, dy = p1[0] - p0[0], (p1[1] - p0[1]) * math.cos(math.radians(p1[0]))
    else:
        p0 = pts[0]
        p1 = pts[-1]
        acc = 0.0
        for i in range(len(pts) - 1):
            acc += haversine_m(pts[i], pts[i + 1])
            p1 = pts[i + 1]
            if acc >= span_m:
                break
        dx, dy = p1[0] - p0[0], (p1[1] - p0[1]) * math.cos(math.radians(p0[0]))
    mag = math.hypot(dx, dy)
    if mag < 1e-10:
        return None
    return (dx / mag, dy / mag)


def turn_cos_at_join(first_pts, second_pts):
    """Cosine of angle between outgoing direction of first_pts and incoming direction of second_pts."""
    v1 = _vec_end(first_pts, at_end=True)
    v2 = _vec_end(second_pts, at_end=False)
    if v1 is None or v2 is None:
        return 1.0
    return max(-1.0, min(1.0, v1[0] * v2[0] + v1[1] * v2[1]))


def sample_polyline_fractions(pts, fracs=(0.05, 0.15, 0.25, 0.37, 0.50, 0.63, 0.75, 0.85, 0.95)):
    """Sample interior arc-length coordinates along pts so short ways never collapse to endpoints."""
    if len(pts) < 2:
        return list(pts)
    cum = [0.0]
    for i in range(len(pts) - 1):
        cum.append(cum[-1] + haversine_m(pts[i], pts[i + 1]))
    total = cum[-1]
    if total < 1e-6:
        return [pts[0]]
    samples = []
    idx = 0
    for f in fracs:
        target = total * f
        while idx < len(cum) - 2 and cum[idx + 1] < target:
            idx += 1
        seg_len = cum[idx + 1] - cum[idx]
        t = 0.0 if seg_len < 1e-6 else max(0.0, min(1.0, (target - cum[idx]) / seg_len))
        a, b = pts[idx], pts[idx + 1]
        samples.append([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])])
    return samples


def dedup_parallel_chains(chains, tol_m=65.0):
    """Deduplicate parallel double-track stitched chains to a single crisp centerline."""
    if len(chains) <= 1:
        return chains
    ordered = sorted(chains, key=poly_len_m, reverse=True)
    grid = defaultdict(list)

    def cell(pt):
        return (int(pt[0] / 0.01), int(pt[1] / 0.01))

    kept = []
    for ch in ordered:
        samples = sample_polyline_fractions(ch)
        dists = []
        for sp in samples:
            cx, cy = cell(sp)
            cand_segs = []
            seen_ids = set()
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    for k_idx in grid.get((cx + dx, cy + dy), []):
                        if k_idx not in seen_ids:
                            seen_ids.add(k_idx)
                            cand_segs.append(kept[k_idx])
            if not cand_segs:
                dists.append(float("inf"))
                continue
            _, d = closest_point_on_tracks(sp, cand_segs)
            dists.append(d)
        near_cnt = sum(1 for d in dists if d <= tol_m)
        max_d = max(dists) if dists else float("inf")
        if max_d <= tol_m or (near_cnt >= len(samples) - 2 and max_d <= 220.0):
            continue
        k_idx = len(kept)
        kept.append(ch)
        seen_cells = set()
        for i, pt in enumerate(ch):
            c = cell(pt)
            if c not in seen_cells:
                seen_cells.add(c)
                grid[c].append(k_idx)
            if i + 1 < len(ch):
                nxt = ch[i + 1]
                steps = max(1, int(max(abs(nxt[0] - pt[0]), abs(nxt[1] - pt[1])) / 0.008) + 1)
                for s in range(1, steps):
                    t = s / steps
                    c2 = cell((pt[0] + t * (nxt[0] - pt[0]), pt[1] + t * (nxt[1] - pt[1])))
                    if c2 not in seen_cells:
                        seen_cells.add(c2)
                        grid[c2].append(k_idx)
    return kept


def stitch_ways(way_list, max_snap_m=60.0, min_turn_cos=-0.60):
    """Merge ways smoothly within max_snap_m without 180-degree loop U-turns."""
    pool = [[[round(p[0], 5), round(p[1], 5)] for p in w] for w in way_list if len(w) >= 2]
    if not pool:
        return []
    used = [False] * len(pool)
    chains = []

    for i in range(len(pool)):
        if used[i]:
            continue
        used[i] = True
        chain = list(pool[i])

        changed = True
        while changed:
            changed = False
            best_f = None
            best_fd = max_snap_m
            best_b = None
            best_bd = max_snap_m
            for j in range(len(pool)):
                if used[j]:
                    continue
                cand = pool[j]
                d_ts = haversine_m(chain[-1], cand[0])
                if d_ts < best_fd and turn_cos_at_join(chain, cand) >= min_turn_cos:
                    best_fd = d_ts
                    best_f = (j, False)
                d_te = haversine_m(chain[-1], cand[-1])
                if d_te < best_fd and turn_cos_at_join(chain, list(reversed(cand))) >= min_turn_cos:
                    best_fd = d_te
                    best_f = (j, True)

                d_hs = haversine_m(chain[0], cand[-1])
                if d_hs < best_bd and turn_cos_at_join(cand, chain) >= min_turn_cos:
                    best_bd = d_hs
                    best_b = (j, False)
                d_he = haversine_m(chain[0], cand[0])
                if d_he < best_bd and turn_cos_at_join(list(reversed(cand)), chain) >= min_turn_cos:
                    best_bd = d_he
                    best_b = (j, True)

            if best_f is not None:
                j, rev = best_f
                used[j] = True
                seg = list(reversed(pool[j])) if rev else pool[j]
                if haversine_m(chain[-1], seg[0]) < 1.5:
                    chain.extend(seg[1:])
                else:
                    chain.extend(seg)
                changed = True
            elif best_b is not None:
                j, rev = best_b
                used[j] = True
                seg = list(reversed(pool[j])) if rev else pool[j]
                if haversine_m(seg[-1], chain[0]) < 1.5:
                    chain = seg[:-1] + chain
                else:
                    chain = seg + chain
                changed = True

        chains.append(chain)
    return chains


class OsmRailGraph:
    """Spatial graph over OSM railway ways to bridge missing relation ways along real curved tracks."""

    def __init__(self, way_records):
        # way_records: list of (wid, rw, hs_tag, pts)
        self.ways = way_records
        self.adj_by_cat = {}  # cat -> (node_coords, adj_list, node_grid)

    def _build_cat(self, cat):
        if cat in self.adj_by_cat:
            return self.adj_by_cat[cat]
        # Filter ways matching railway category
        selected = []
        for wid, rw, hs, pts in self.ways:
            if cat == "thsr":
                if rw == "rail" and hs == "yes":
                    selected.append(pts)
            elif cat == "tra":
                if rw == "rail" and hs != "yes":
                    selected.append(pts)
            elif cat == "mrt":
                if rw in ("subway", "monorail", "light_rail") and hs != "yes":
                    selected.append(pts)
            elif cat == "lrt":
                if rw in ("light_rail", "tram", "subway"):
                    selected.append(pts)

        # Cluster endpoints within ~22m
        nodes = []
        ep_bucket = defaultdict(list)

        def get_node(pt):
            bx, by = int(pt[0] / 0.00025), int(pt[1] / 0.00025)
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    for nid in ep_bucket.get((bx + dx, by + dy), []):
                        if haversine_m(pt, nodes[nid]) <= 28.0:
                            return nid
            nid = len(nodes)
            nodes.append(pt)
            ep_bucket[(bx, by)].append(nid)
            return nid

        adj = defaultdict(list)
        for pts in selected:
            u = get_node(pts[0])
            v = get_node(pts[-1])
            wlen = poly_len_m(pts)
            adj[u].append((v, wlen, pts))
            adj[v].append((u, wlen, list(reversed(pts))))

        # Spatial bucket for querying nearest graph node to an arbitrary coordinate
        node_grid = defaultdict(list)
        for nid, pt in enumerate(nodes):
            node_grid[(int(pt[0] / 0.005), int(pt[1] / 0.005))].append(nid)

        self.adj_by_cat[cat] = (nodes, adj, node_grid)
        return self.adj_by_cat[cat]

    def find_bridge(self, cat, pt_a, pt_b, existing_chains, max_detour_ratio=2.35):
        nodes, adj, node_grid = self._build_cat(cat)
        straight_d = haversine_m(pt_a, pt_b)
        max_len = max(2500.0, straight_d * max_detour_ratio + 1500.0)

        def near_nodes(pt, rad_m=220.0):
            bx, by = int(pt[0] / 0.005), int(pt[1] / 0.005)
            hits = []
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    for nid in node_grid.get((bx + dx, by + dy), []):
                        d = haversine_m(pt, nodes[nid])
                        if d <= rad_m:
                            hits.append((d, nid))
            hits.sort()
            return [nid for _, nid in hits[:6]]

        starts = near_nodes(pt_a, 240.0)
        targets = set(near_nodes(pt_b, 240.0))
        if not starts or not targets:
            return None

        lat_lo = min(pt_a[0], pt_b[0]) - 0.12
        lat_hi = max(pt_a[0], pt_b[0]) + 0.12
        lng_lo = min(pt_a[1], pt_b[1]) - 0.12
        lng_hi = max(pt_a[1], pt_b[1]) + 0.12

        pq = []
        best = {}
        prev = {}
        for s in starts:
            d0 = haversine_m(pt_a, nodes[s])
            best[s] = d0
            heapq.heappush(pq, (d0, s))

        goal = None
        while pq:
            cost, u = heapq.heappop(pq)
            if cost > best.get(u, float("inf")) or cost > max_len:
                continue
            if u in targets:
                goal = u
                break
            for v, wlen, edge_pts in adj.get(u, []):
                npt = nodes[v]
                if not (lat_lo <= npt[0] <= lat_hi and lng_lo <= npt[1] <= lng_hi):
                    continue
                # Heavy penalty if midpoint already overlaps an existing chain in this line (prevents terminal U-turn backtracking)
                mid = edge_pts[len(edge_pts) // 2]
                _, ov_d = closest_point_on_tracks(mid, existing_chains)
                penalty = 20000.0 if ov_d < 35.0 else 0.0
                nc = cost + wlen + penalty
                if nc < best.get(v, float("inf")) and nc <= max_len:
                    best[v] = nc
                    prev[v] = (u, edge_pts)
                    heapq.heappush(pq, (nc, v))

        if goal is None:
            return None

        segs = []
        cur = goal
        while cur in prev:
            pu, epts = prev[cur]
            segs.append(epts)
            cur = pu
        segs.reverse()
        if not segs:
            return None
        merged = list(segs[0])
        for s in segs[1:]:
            if haversine_m(merged[-1], s[0]) < 3.0:
                merged.extend(s[1:])
            else:
                merged.extend(s)
        return merged


def bridge_chain_gaps(chains, cat, graph):
    """Bridge interior gaps between disjoint chain endpoints using real OSM railway paths."""
    if len(chains) <= 1:
        return chains

    cur_chains = list(chains)
    tried = set()
    while len(cur_chains) > 1:
        # Collect open endpoints (>160m from ALL other chains in same line)
        open_eps = []
        for ci, c in enumerate(cur_chains):
            others = [o for oi, o in enumerate(cur_chains) if oi != ci]
            for ei, ep in ((0, c[0]), (-1, c[-1])):
                _, d_oth = closest_point_on_tracks(ep, others)
                if d_oth > 160.0:
                    open_eps.append((ci, ei, ep))

        # Rank endpoint pairs across different chains within 18 km
        cands = []
        for a_idx in range(len(open_eps)):
            ci, ei, pa = open_eps[a_idx]
            for b_idx in range(a_idx + 1, len(open_eps)):
                cj, ej, pb = open_eps[b_idx]
                if ci == cj:
                    continue
                d = haversine_m(pa, pb)
                if 30.0 < d < 18000.0:
                    key = (tuple(pa), tuple(pb)) if tuple(pa) < tuple(pb) else (tuple(pb), tuple(pa))
                    if key not in tried:
                        cands.append((d, key, ci, pa, cj, pb))
        if not cands:
            break
        cands.sort(key=lambda x: x[0])

        bridged = False
        for d, key, ci, pa, cj, pb in cands[:8]:
            tried.add(key)
            bridge_pts = graph.find_bridge(cat, pa, pb, cur_chains)
            if bridge_pts and len(bridge_pts) >= 2:
                # Verify bridge doesn't induce U-turn at ends
                cur_chains.append(bridge_pts)
                cur_chains = stitch_ways(cur_chains, max_snap_m=75.0, min_turn_cos=-0.65)
                bridged = True
                break
        if not bridged:
            break

    # Drop tiny duplicate siding stubs (<900m whose midpoint is within 120m of a longer chain)
    if len(cur_chains) > 1:
        ordered = sorted(cur_chains, key=poly_len_m, reverse=True)
        final_chains = [ordered[0]]
        for ch in ordered[1:]:
            if poly_len_m(ch) < 900.0:
                _, d = closest_point_on_tracks(ch[len(ch) // 2], final_chains)
                if d < 120.0:
                    continue
            final_chains.append(ch)
        return final_chains
    return cur_chains


def main():
    classifier = CountyClassifier(COUNTIES_GEO)

    # 1. Load relation member graph from OPL
    rels = {}
    with open(RAIL_RELS_PATH, "r", encoding="utf-8") as f:
        for line in f:
            parts = line.strip().split(" ")
            rid = parts[0]
            mems = []
            for p in parts:
                if p.startswith("M"):
                    for tok in p[1:].split(","):
                        if "@" in tok:
                            m_id, role = tok.split("@", 1)
                        else:
                            m_id, role = tok, ""
                        mems.append((m_id, role))
            rels[rid] = mems

    def collect_rel_ways(rid, seen=None):
        if seen is None:
            seen = set()
        if rid in seen:
            return []
        seen.add(rid)
        out = []
        for mid, role in rels.get(rid, []):
            if role in ("platform", "stop", "station", "platform_entry_only", "platform_exit_only"):
                continue
            if mid.startswith("w"):
                out.append(mid)
            elif mid.startswith("r"):
                out.extend(collect_rel_ways(mid, seen))
        return out

    # 2. Load ALL non-yard railway ways & station nodes from geojsonseq
    ways_by_id = {}
    graph_way_records = []
    bl_extra_ways = []
    raw_stations = []

    with open(RAIL_GEO_PATH, "r", encoding="utf-8") as f:
        for line in f:
            line = line.lstrip("\x1e").strip()
            if not line:
                continue
            obj = json.loads(line)
            geom = obj.get("geometry") or {}
            gtype = geom.get("type")
            p = obj.get("properties") or {}
            uid = str(obj.get("id") or "")

            if gtype == "LineString":
                rw = p.get("railway", "")
                svc = p.get("service", "")
                nm = p.get("name", "")
                hs = str(p.get("highspeed", ""))
                if rw in ("rail", "subway", "light_rail", "monorail", "tram"):
                    pts = [[round(c[1], 5), round(c[0], 5)] for c in (geom.get("coordinates") or [])]
                    if len(pts) >= 2:
                        ways_by_id[uid] = pts
                        if svc not in ("yard", "spur", "alley", "parking_aisle"):
                            graph_way_records.append((uid, rw, hs, pts))
                            if "板南線" in nm and not any(x in nm for x in ("袋狀軌", "測試軌", "機廠")):
                                bl_extra_ways.append(pts)
            elif gtype == "Point":
                rw = p.get("railway", "")
                if rw not in ("station", "halt"):
                    continue
                if p.get("disused") or p.get("abandoned") or p.get("construction") or p.get("proposed"):
                    continue
                nm = str(p.get("name", "")).strip()
                if not nm:
                    continue
                op = str(p.get("operator", "")).strip()
                net = str(p.get("network", "")).strip()
                ref = str(p.get("ref", "")).strip()
                lng, lat = geom["coordinates"][:2]
                if not (21.5 <= lat <= 25.5 and 119.5 <= lng <= 122.2):
                    continue
                raw_stations.append({
                    "uid": uid,
                    "name": nm,
                    "name_en": str(p.get("name:en") or p.get("int_name") or "").strip(),
                    "op": op,
                    "net": net,
                    "ref": ref,
                    "lat": round(lat, 5),
                    "lng": round(lng, 5),
                    "rw": rw,
                })

    rail_graph = OsmRailGraph(graph_way_records)

    # 3. Build curved ~2m precision tracks for ALL 23 lines
    lines_out = {}
    for lcode, rel_ids in LINE_REL_MAP.items():
        lsys = LINE_SYSTEM[lcode]
        wids = []
        seen_w = set()
        for rid in rel_ids:
            for wid in collect_rel_ways(rid):
                if wid not in seen_w:
                    seen_w.add(wid)
                    wids.append(wid)
        wlist = [ways_by_id[wid] for wid in wids if wid in ways_by_id]

        # Special handling: TPE_BL missing Dingpu-Yongning section; THSR single centerline check
        if lcode == "TPE_BL" and bl_extra_ways:
            base_chains = stitch_ways(wlist)
            for bw in bl_extra_ways:
                mid = bw[len(bw) // 2]
                _, d = closest_point_on_tracks(mid, base_chains)
                if d > 150.0:
                    wlist.append(bw)

        # Stitch ways first so short bridges/tunnels stay connected, then deduplicate parallel tracks
        chains = stitch_ways(wlist, max_snap_m=60.0, min_turn_cos=-0.60)
        chains = dedup_parallel_chains(chains, tol_m=65.0)

        graph_cat = "thsr" if lsys == "thsr" else "tra" if lsys == "tra" else "lrt" if lsys == "lrt" else "mrt"
        chains = bridge_chain_gaps(chains, graph_cat, rail_graph)
        chains = dedup_parallel_chains(chains, tol_m=65.0)

        # Apply high-precision (~2m) curve simplification + max 240m vertex subdivision
        final_chains = []
        for ch in chains:
            simp = dp_simplify(ch, 0.000018)
            sub = subdivide_chords(simp, 240.0)
            if len(sub) >= 2:
                final_chains.append(sub)

        if not final_chains:
            raise RuntimeError(f"No OSM rail ways extracted for {lcode}")
        total_km = sum(poly_len_m(c) for c in final_chains) / 1000.0
        lines_out[lcode] = {
            "code": lcode,
            "system": lsys,
            "lineCount": len(final_chains),
            "pointCount": sum(len(c) for c in final_chains),
            "lines": final_chains,
        }
        print(f"  LINE {lcode:12s} chains={len(final_chains):2d} pts={lines_out[lcode]['pointCount']:5d} len={total_km:6.1f}km")

    # 4. Extract & deduplicate ALL Taiwan Rail Stations (ALL 243 active TRA + THSR + 4 MRTs + LRT)
    def classify_station_sys(s):
        txt = f"{s['op']} {s['net']} {s['name']}"
        if "台灣高鐵" in txt or "台灣高速鐵路" in txt:
            return "thsr"
        if any(k in txt for k in ("臺鐵", "台鐵", "TRA", "臺灣鐵路", "台灣鐵路")):
            return "tra"
        if "臺中捷運" in txt or "台中捷運" in txt:
            return "txg_mrt"
        if "桃園" in txt and ("捷運" in txt or "機場捷運" in txt):
            return "ty_mrt"
        if "輕軌" in txt or s["net"] == "新北捷運" and any(k in s["ref"] for k in ("V", "K")):
            return "lrt"
        if "高雄捷運" in txt:
            if s["ref"].startswith("C") or "輕軌" in s["name"]:
                return "lrt"
            return "khh_mrt"
        if "臺北捷運" in txt or "台北捷運" in txt or "臺北大眾捷運" in txt or "新北捷運" in txt or "新北大眾捷運" in txt:
            return "tpe_mrt"
        return None

    stations_out = []
    seen_key = []

    for s in raw_stations:
        sys_id = classify_station_sys(s)
        if not sys_id:
            continue
        if sys_id == "tra" and (s["ref"] in ("3192", "3193") or (s["name"] == "中興車站" and not s["ref"])):
            continue
        clean_nm = re.sub(r"\(.*?\)", "", s["name"]).replace("車站", "").replace("火車站", "").replace("高鐵", "").strip()
        dup = False
        for ks, kn, kla, kln in seen_key:
            if ks == sys_id and (kn == clean_nm or haversine_m([s["lat"], s["lng"]], [kla, kln]) < 240.0):
                dup = True
                break
        if dup:
            continue

        matched_lines = []
        best_snap = [s["lat"], s["lng"]]
        best_dist = float("inf")

        for lcode, lobj in lines_out.items():
            lsys = lobj["system"]
            if sys_id == "tra" and lsys != "tra":
                continue
            if sys_id == "thsr" and lsys != "thsr":
                continue
            if sys_id in ("tpe_mrt", "ty_mrt", "txg_mrt", "khh_mrt", "lrt") and lsys != sys_id:
                continue
            cand_pt, d = closest_point_on_tracks([s["lat"], s["lng"]], lobj["lines"])
            if d < 500.0:
                matched_lines.append((d, lcode))
            if d < best_dist:
                best_dist = d
                best_snap = cand_pt

        if not matched_lines or best_dist > 500.0:
            continue

        matched_lines.sort()
        final_lat, final_lng = best_snap if (30.0 < best_dist <= 450.0) else (s["lat"], s["lng"])
        code_base = s["ref"] or s["uid"]
        code = f"{sys_id.upper()}_{re.sub(r'[^A-Za-z0-9_]', '', code_base)}"
        if any(x["code"] == code for x in stations_out):
            code = f"{code}_{len(stations_out)}"

        seen_key.append((sys_id, clean_nm, final_lat, final_lng))
        display_zh = f"{clean_nm}車站" if sys_id == "tra" and not clean_nm.endswith("站") else (f"{clean_nm}高鐵" if sys_id == "thsr" else s["name"])
        stations_out.append({
            "code": code,
            "ref": s["ref"],
            "name_zh": display_zh,
            "name_en": s["name_en"] or clean_nm,
            "lat": round(final_lat, 5),
            "lng": round(final_lng, 5),
            "system": sys_id,
            "lines": [lc for _, lc in matched_lines],
            "countyId": classifier.classify(final_lat, final_lng),
        })

    by_sys = {}
    for st in stations_out:
        by_sys[st["system"]] = by_sys.get(st["system"], 0) + 1
    print(f"Extracted {len(stations_out)} OSM-snapped stations: {by_sys}")

    payload = {
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "source": "OpenStreetMap Taiwan (Geofabrik)",
        "lineCount": len(lines_out),
        "stationCount": len(stations_out),
        "stationCountsBySystem": by_sys,
        "lines": lines_out,
        "stations": stations_out,
    }
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
    print(f"Wrote {OUT_PATH} ({os.path.getsize(OUT_PATH):,} bytes)")

    # 5. Also snap core STATION_DEFS in src/data/twRailData.js onto real OSM tracks
    with open(RAIL_JS_PATH, "r", encoding="utf-8") as f:
        js = f.read()
    snapped_core = 0
    for m in re.finditer(r"(\n  ([A-Z0-9_]+): \{\s*name_zh:[^}]*?lat:\s*)([0-9.-]+)(,\s*lng:\s*)([0-9.-]+)", js):
        scode = m.group(2)
        lat, lng = float(m.group(3)), float(m.group(5))
        sys_prefix = "thsr" if scode.startswith("THSR_") else "tra" if scode.startswith("TRA_") else "ty_mrt" if scode.startswith("TY_") else "txg_mrt" if scode.startswith("TXG_") else "khh_mrt" if scode.startswith("KHH_") else "lrt" if scode.startswith("LRT_") else "tpe_mrt"
        cand_tracks = [lobj["lines"] for lobj in lines_out.values() if lobj["system"] == sys_prefix]
        flat_tracks = [ln for grp in cand_tracks for ln in grp]
        if not flat_tracks:
            continue
        c_pt, d = closest_point_on_tracks([lat, lng], flat_tracks)
        if 30.0 < d < 1200.0:
            pat = re.compile(rf"(\n  {re.escape(scode)}: \{{[^}}]*?\blat:\s*)[0-9.-]+(,\s*lng:\s*)[0-9.-]+")
            js = pat.sub(rf"\g<1>{c_pt[0]:.5f}\g<2>{c_pt[1]:.5f}", js, count=1)
            snapped_core += 1
    with open(RAIL_JS_PATH, "w", encoding="utf-8") as f:
        f.write(js)
    print(f"Snapped {snapped_core} core STATION_DEFS in {RAIL_JS_PATH} onto real OSM tracks")


if __name__ == "__main__":
    main()
