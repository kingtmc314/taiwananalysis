#!/usr/bin/env python3
"""Build ALL 23 Taiwan OSM curved rail tracks + ALL 530+ stations (incl. ALL 244+ TRA stations) into public/data/tw-rail-tracks.json."""

import json
import math
import os
import re
import time

RAIL_GEO_PATH = "/tmp/tw-rail.geojsonseq"
RAIL_RELS_PATH = "/tmp/tw-rail-rels.opl"
ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_PATH = os.path.join(ROOT_DIR, "public", "data", "tw-rail-tracks.json")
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

# Exact OSM relation IDs per line code (single mainline direction per line to keep tracks crisp & non-doubled)
LINE_REL_MAP = {
    "THSR": ["r10986140"],
    "TRA_WEST": ["r5867233", "r5571202"],  # 縱貫線(北上)+臺中線(山線) 基隆-山線-高雄
    "TRA_COAST": ["r1827334"],             # 竹南-海線-追分-彰化
    "TRA_EAST": ["r5867232", "r5867230", "r5571509"],  # 宜蘭線+北迴線+臺東線
    "TRA_SOUTH": ["r1827336", "r5571467"], # 屏東線+南迴線
    "TRA_PINGXI": ["r5149859", "r5149860"],# 平溪線+深澳線
    "TRA_NEIWAN": ["r5207992", "r5224214"],# 內灣線+六家線
    "TRA_JIJI": ["r5224252"],              # 集集線
    "TRA_SHALUN": ["r4252440"],            # 沙崙線
    "TPE_BL": ["r199038"],                 # 板南線 (補充頂埔-永寧段於後)
    "TPE_R": ["r5633242", "r2665129"],     # 淡水信義線+新北投
    "TPE_G": ["r4250357", "r4250381"],     # 松山新店線+小碧潭
    "TPE_O": ["r4250355", "r4250353"],     # 中和新蘆線 (南勢角-迴龍)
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


def decode_opl(s):
    return re.sub(r"%([0-9a-fA-F]+)%", lambda m: chr(int(m.group(1), 16)), s)


def haversine_m(a, b):
    R = 6371000.0
    la1, lo1 = math.radians(a[0]), math.radians(a[1])
    la2, lo2 = math.radians(b[0]), math.radians(b[1])
    x = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * R * math.asin(math.sqrt(min(1.0, x)))


def dp_simplify(pts, tol=0.00008):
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


def stitch_ways(way_list, max_snap_m=80.0):
    """Merge ways that share endpoints (exact or within max_snap_m)."""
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

        # Greedy connect forward & backward within max_snap_m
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
                d_te = haversine_m(chain[-1], cand[-1])
                if d_ts < best_fd:
                    best_fd = d_ts
                    best_f = (j, False)
                if d_te < best_fd:
                    best_fd = d_te
                    best_f = (j, True)

                d_hs = haversine_m(chain[0], cand[-1])
                d_he = haversine_m(chain[0], cand[0])
                if d_hs < best_bd:
                    best_bd = d_hs
                    best_b = (j, False)
                if d_he < best_bd:
                    best_bd = d_he
                    best_b = (j, True)

            if best_f is not None:
                j, rev = best_f
                used[j] = True
                seg = list(reversed(pool[j])) if rev else pool[j]
                if haversine_m(chain[-1], seg[0]) < 1.0:
                    chain.extend(seg[1:])
                else:
                    chain.extend(seg)
                changed = True
            elif best_b is not None:
                j, rev = best_b
                used[j] = True
                seg = list(reversed(pool[j])) if rev else pool[j]
                if haversine_m(seg[-1], chain[0]) < 1.0:
                    chain = seg[:-1] + chain
                else:
                    chain = seg + chain
                changed = True

        chains.append(subdivide_chords(dp_simplify(chain, 0.00008), 240.0))
    return chains


def closest_point_on_tracks(pt, track_lines):
    """Find closest point on polylines (checking segments too) and distance in meters."""
    best_d = float("inf")
    best_pt = pt
    lat0, lng0 = pt
    cos_lat = math.cos(math.radians(lat0))
    for ln in track_lines:
        for i in range(len(ln) - 1):
            a, b = ln[i], ln[i + 1]
            # Project in scaled local Euclidean space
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


def nearest_county(lat, lng):
    best_id = "tpe"
    best_d = float("inf")
    for cid, (clat, clng) in COUNTY_CENTERS.items():
        d = (lat - clat) ** 2 + (lng - clng) ** 2
        if d < best_d:
            best_d = d
            best_id = cid
    return best_id


def main():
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

    # 2. Load railway ways & station nodes from geojsonseq
    ways_by_id = {}
    hs_ways = []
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
                if rw in ("rail", "subway", "light_rail", "monorail"):
                    pts = [[c[1], c[0]] for c in (geom.get("coordinates") or [])]
                    if len(pts) >= 2 and svc not in ("yard", "spur", "alley", "parking_aisle"):
                        ways_by_id[uid] = pts
                        if p.get("highspeed") == "yes" and svc not in ("yard", "spur"):
                            hs_ways.append(pts)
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

    # 3. Build curved tracks for ALL 23 lines
    def dedup_parallel_chains(chains, tol_m=120.0):
        """Keep primary centerline and drop redundant second parallel track overlapping within tol_m."""
        if not chains:
            return []
        ordered = sorted(chains, key=lambda c: sum(haversine_m(c[i], c[i + 1]) for i in range(len(c) - 1)), reverse=True)
        kept = [ordered[0]]
        for c in ordered[1:]:
            mid = c[len(c) // 2]
            _, d = closest_point_on_tracks(mid, kept)
            if d > tol_m:
                kept.append(c)
        return kept

    lines_out = {}
    for lcode, rel_ids in LINE_REL_MAP.items():
        if lcode == "THSR":
            # Combine all-stop relation r10986162 + non-yard highspeed=yes ways to ensure zero gaps through all 12 stations
            r_wids = collect_rel_ways("r10986162")
            r_list = [ways_by_id[w] for w in r_wids if w in ways_by_id]
            chains = dedup_parallel_chains(stitch_ways(r_list + hs_ways, max_snap_m=40.0), tol_m=120.0)
        else:
            wids = []
            seen_w = set()
            for rid in rel_ids:
                for wid in collect_rel_ways(rid):
                    if wid not in seen_w:
                        seen_w.add(wid)
                        wids.append(wid)
            wlist = [ways_by_id[wid] for wid in wids if wid in ways_by_id]
            if lcode == "TPE_BL" and bl_extra_ways:
                base_chains = stitch_ways(wlist)
                for bw in bl_extra_ways:
                    mid = bw[len(bw) // 2]
                    _, d = closest_point_on_tracks(mid, base_chains)
                    if d > 150.0:
                        wlist.append(bw)
            chains = stitch_ways(wlist)
            if lcode == "TRA_WEST":
                chains = dedup_parallel_chains(chains, tol_m=120.0)

        if not chains:
            raise RuntimeError(f"No OSM rail ways extracted for {lcode}")
        lines_out[lcode] = {
            "code": lcode,
            "system": LINE_SYSTEM[lcode],
            "lineCount": len(chains),
            "pointCount": sum(len(c) for c in chains),
            "lines": chains,
        }
        print(f"  LINE {lcode:12s} chains={len(chains):2d} pts={lines_out[lcode]['pointCount']:4d}")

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
            # Ring LRT C-stations vs Red/Orange R/O
            if s["ref"].startswith("C") or "輕軌" in s["name"]:
                return "lrt"
            return "khh_mrt"
        if "臺北捷運" in txt or "台北捷運" in txt or "臺北大眾捷運" in txt or "新北捷運" in txt or "新北大眾捷運" in txt:
            return "tpe_mrt"
        return None

    stations_out = []
    seen_key = []  # (sys, clean_name, lat, lng)

    for s in raw_stations:
        sys_id = classify_station_sys(s)
        if not sys_id:
            continue
        if sys_id == "tra" and (s["ref"] in ("3192", "3193") or (s["name"] == "中興車站" and not s["ref"])):
            continue
        clean_nm = re.sub(r"\(.*?\)", "", s["name"]).replace("車站", "").replace("火車站", "").replace("高鐵", "").strip()
        # Skip duplicates of the same station within 350m in the same system
        dup = False
        for ks, kn, kla, kln in seen_key:
            if ks == sys_id and (kn == clean_nm or haversine_m([s["lat"], s["lng"]], [kla, kln]) < 240.0):
                dup = True
                break
        if dup:
            continue

        # Find matching lines within 500m & snap to closest real track if > 45m and <= 420m off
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
        final_lat, final_lng = best_snap if (45.0 < best_dist <= 450.0) else (s["lat"], s["lng"])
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
            "countyId": nearest_county(final_lat, final_lng),
        })

    # Summary by system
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
        if 35.0 < d < 1200.0:
            pat = re.compile(rf"(\n  {re.escape(scode)}: \{{[^}}]*?\blat:\s*)[0-9.-]+(,\s*lng:\s*)[0-9.-]+")
            js = pat.sub(rf"\g<1>{c_pt[0]:.5f}\g<2>{c_pt[1]:.5f}", js, count=1)
            snapped_core += 1
    with open(RAIL_JS_PATH, "w", encoding="utf-8") as f:
        f.write(js)
    print(f"Snapped {snapped_core} core STATION_DEFS in {RAIL_JS_PATH} onto real OSM tracks")


if __name__ == "__main__":
    main()
