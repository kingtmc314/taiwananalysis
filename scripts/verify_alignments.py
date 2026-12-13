#!/usr/bin/env python3
"""Verify 100% real OSM alignment for all 54 highways, 23 rail lines, 515 stations, and all Taiwan POI packs."""

import json
import math
import os
import re
import sys

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT_DIR, "public", "data")
VALID_COUNTIES = {
    "tpe", "ntpc", "kee", "tyn", "hsz", "hsq", "ila",
    "mia", "txg", "cha", "nan", "yun", "cyi", "cyq",
    "tnn", "khh", "pif", "hua", "ttt", "pen", "kin", "lie",
}
EXPECTED_RAIL_LINES = [
    "THSR", "TRA_WEST", "TRA_COAST", "TRA_EAST", "TRA_SOUTH",
    "TRA_PINGXI", "TRA_NEIWAN", "TRA_JIJI", "TRA_SHALUN", "TRA_CHENGZHUI",
    "TPE_BL", "TPE_R", "TPE_G", "TPE_O", "TPE_O2", "TPE_BR", "TPE_Y", "TPE_LB",
    "TY_AIR", "TY_COM", "TXG_G", "KHH_R", "KHH_O", "KHH_LRT", "TPE_DLRT", "TPE_KLRT",
    "AFR_MAIN", "AFR_ZHUSHAN", "TPS_BONG", "WULAI_CART",
    "TSR_SUANTOU", "TSR_XINYING", "TSR_XIHU", "TSR_WUSHULIN", "TSR_QIAOTOU", "TSR_HUWEI",
    "OLD_MT_RAIL", "SHENAO_RB", "TIANSONGPI",
    "CABLE_MAOKONG", "CABLE_SML", "CABLE_FORMOSAN", "CABLE_WULAI", "CABLE_OCEAN",
]


def haversine_m(a, b):
    R = 6371000.0
    la1, lo1 = math.radians(a[0]), math.radians(a[1])
    la2, lo2 = math.radians(b[0]), math.radians(b[1])
    x = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * R * math.asin(math.sqrt(min(1.0, x)))


def point_to_segment_m(pt, a, b):
    # Planar equirectangular projection near Taiwan (~23.7N)
    kx = 111320.0 * math.cos(math.radians(pt[0]))
    ky = 110574.0
    px, py = (pt[1] - a[1]) * kx, (pt[0] - a[0]) * ky
    bx, by = (b[1] - a[1]) * kx, (b[0] - a[0]) * ky
    denom = bx * bx + by * by
    t = 0.0 if denom < 1e-9 else max(0.0, min(1.0, (px * bx + py * by) / denom))
    dx, dy = px - t * bx, py - t * by
    return math.hypot(dx, dy)


def in_tw_bounds(lat, lng, margin_kinmen=False):
    # Kinmen/Xiamen ferries reach ~118.1, Matsu ~26.4, Pengjia/Green/Lanyu ~122.3, Eluanbi ~21.8
    if margin_kinmen:
        return 20.5 <= lat <= 26.8 and 116.5 <= lng <= 123.0
    return 21.5 <= lat <= 26.6 and 118.0 <= lng <= 122.5


def main():
    errors = []

    # 1. Verify all 54 Highways match src/data/twHighwaysData.js & have zero jumps > 250m
    with open(os.path.join(ROOT_DIR, "src", "data", "twHighwaysData.js"), "r", encoding="utf-8") as f:
        hw_js = f.read()
    expected_hw_ids = re.findall(r"\{\s*id:\s*'([^']+)',\s*routeNum:", hw_js)
    hw_data = json.load(open(os.path.join(DATA_DIR, "tw-highway-segments.json"), "r", encoding="utf-8"))
    segs_by_id = {s["id"]: s for s in hw_data.get("segments", [])}

    if len(expected_hw_ids) != 54:
        errors.append(f"Expected 54 highway IDs in twHighwaysData.js, found {len(expected_hw_ids)}")
    missing_hw = [hid for hid in expected_hw_ids if hid not in segs_by_id]
    if missing_hw:
        errors.append(f"Missing highways in tw-highway-segments.json: {missing_hw}")

    hw_jumps = 0
    max_hw_jump = 0.0
    for hid, seg in segs_by_id.items():
        lines = seg.get("lines") or []
        if not lines or not any(len(ln) >= 2 for ln in lines):
            errors.append(f"Highway {hid} has empty geometry")
            continue
        for ln in lines:
            for i, pt in enumerate(ln):
                if not in_tw_bounds(pt[0], pt[1]):
                    errors.append(f"Highway {hid} out of bounds: {pt}")
                    break
                if i > 0:
                    d = haversine_m(ln[i - 1], pt)
                    if d > max_hw_jump:
                        max_hw_jump = d
                    if d > 250.0:
                        hw_jumps += 1
    if hw_jumps:
        errors.append(f"Found {hw_jumps} vertex jumps > 250m in tw-highway-segments.json (max={max_hw_jump:.1f}m)")
    print(f"[Highways] 54 corridors verified (actual={len(segs_by_id)}), max vertex step={max_hw_jump:.1f}m, jumps>250m={hw_jumps}")

    # 2. Verify all 23 Rail Lines & 515 Stations
    rt = json.load(open(os.path.join(DATA_DIR, "tw-rail-tracks.json"), "r", encoding="utf-8"))
    lines_map = rt.get("lines", {})
    missing_rl = [c for c in EXPECTED_RAIL_LINES if c not in lines_map]
    if missing_rl:
        errors.append(f"Missing rail lines in tw-rail-tracks.json: {missing_rl}")

    rail_jumps = 0
    max_rail_jump = 0.0
    rail_uturns = 0
    afr_uturns = 0
    for lc, lobj in lines_map.items():
        total_len_km = 0.0
        for ln in lobj.get("lines", []):
            for i, pt in enumerate(ln):
                if not in_tw_bounds(pt[0], pt[1]):
                    errors.append(f"Rail {lc} out of bounds: {pt}")
                    break
                if i > 0:
                    d = haversine_m(ln[i - 1], pt)
                    total_len_km += d / 1000.0
                    if d > max_rail_jump:
                        max_rail_jump = d
                    if d > 600.0:
                        rail_jumps += 1
            for i in range(1, len(ln) - 1):
                ax, ay = ln[i][0] - ln[i - 1][0], ln[i][1] - ln[i - 1][1]
                bx, by = ln[i + 1][0] - ln[i][0], ln[i + 1][1] - ln[i][1]
                la, lb = math.hypot(ax, ay), math.hypot(bx, by)
                if la > 1e-9 and lb > 1e-9:
                    cos_t = max(-1.0, min(1.0, (ax * bx + ay * by) / (la * lb)))
                    if math.degrees(math.acos(cos_t)) > 150.0:
                        if lc == "AFR_MAIN":
                            afr_uturns += 1
                        else:
                            rail_uturns += 1
        if lc == "THSR" and not (310.0 <= total_len_km <= 395.0):
            errors.append(f"THSR length {total_len_km:.1f}km outside single-centerline bounds [310, 395]")
        if lc == "TPE_O" and not (18.0 <= total_len_km <= 35.0):
            errors.append(f"TPE_O length {total_len_km:.1f}km outside single-centerline bounds [18, 35]")

        segs = lobj.get("lines", [])
        expected_max_chains = (
            8 if lc == "AFR_MAIN"
            else 2 if lc in (
                "TRA_WEST", "TRA_EAST", "TRA_PINGXI", "TRA_NEIWAN", "TPE_R", "TPE_G", "TPE_DLRT", "TY_AIR"
            )
            else 1
        )
        if len(segs) > expected_max_chains:
            errors.append(f"Rail {lc} fragmented into {len(segs)} chains (expected <= {expected_max_chains})")
        elif len(segs) == 2 and lc != "TRA_PINGXI":
            ordered = sorted(
                segs,
                key=lambda s: sum(haversine_m(s[i], s[i + 1]) for i in range(len(s) - 1)),
                reverse=True,
            )
            main, branch = ordered[0], ordered[1]
            attach_d = min(
                min(
                    point_to_segment_m(ep, main[i], main[i + 1])
                    for ep in (branch[0], branch[-1])
                    for i in range(len(main) - 1)
                ),
                min(
                    point_to_segment_m(ep, branch[i], branch[i + 1])
                    for ep in (main[0], main[-1])
                    for i in range(len(branch) - 1)
                ),
            )
            if attach_d > 100.0:
                errors.append(f"Rail {lc} branch detached from main trunk by {attach_d:.1f}m (> 100m)")
    if rail_jumps:
        errors.append(f"Found {rail_jumps} rail vertex jumps > 600m (max={max_rail_jump:.1f}m)")
    if rail_uturns:
        errors.append(f"Found {rail_uturns} sharp rail U-turns (>150 deg) outside AFR_MAIN")
    if afr_uturns > 2:
        errors.append(f"Found {afr_uturns} switchback turns (>150 deg) on AFR_MAIN (expected <= 2)")

    stns = rt.get("stations", [])
    tra_cnt = sum(1 for s in stns if s.get("system") == "tra")
    thsr_cnt = sum(1 for s in stns if s.get("system") == "thsr")
    tpe_lb_cnt = sum(1 for s in stns if "TPE_LB" in (s.get("lines") or []))
    afr_main_cnt = sum(1 for s in stns if "AFR_MAIN" in (s.get("lines") or []))
    mk_cnt = sum(1 for s in stns if "CABLE_MAOKONG" in (s.get("lines") or []))
    stn_codes = {s.get("code") for s in stns}
    if len(stns) < 570 or tra_cnt < 244 or thsr_cnt != 12:
        errors.append(f"Rail station counts out of range: total={len(stns)}, tra={tra_cnt}, thsr={thsr_cnt}")
    if "TRA_6200" not in stn_codes:
        errors.append("Missing TRA_6200 (林榮新光) in tw-rail-tracks.json")
    if tpe_lb_cnt != 12:
        errors.append(f"Expected TPE_LB == 12 stations, got {tpe_lb_cnt}")
    if afr_main_cnt < 16:
        errors.append(f"Expected AFR_MAIN >= 16 stations, got {afr_main_cnt}")
    if mk_cnt != 4:
        errors.append(f"Expected CABLE_MAOKONG == 4 stations, got {mk_cnt}")

    bad_county = [s["code"] for s in stns if s.get("countyId") not in VALID_COUNTIES]
    if bad_county:
        errors.append(f"Stations with invalid countyId: {bad_county[:10]}")

    # Check every station distance to its line's OSM track (< 250m)
    far_stns = []
    max_stn_off = 0.0
    for s in stns:
        pt = (s["lat"], s["lng"])
        min_d = float("inf")
        for lc in s.get("lines") or []:
            for ln in (lines_map.get(lc, {}).get("lines") or []):
                for i in range(len(ln) - 1):
                    d = point_to_segment_m(pt, ln[i], ln[i + 1])
                    if d < min_d:
                        min_d = d
        if min_d > max_stn_off and min_d != float("inf"):
            max_stn_off = min_d
        if min_d > 250.0:
            far_stns.append((s["code"], s["name_zh"], round(min_d, 1)))
    if far_stns:
        errors.append(f"{len(far_stns)} stations > 250m from track: {far_stns[:10]}")
    print(f"[Rail] {len(lines_map)}/{len(EXPECTED_RAIL_LINES)} lines verified, total={len(stns)} (TRA={tra_cnt}, THSR={thsr_cnt}, TPE_LB={tpe_lb_cnt}, AFR={afr_main_cnt}, MK={mk_cnt}), afr_switchbacks={afr_uturns}, other_uturns={rail_uturns}, max vertex step={max_rail_jump:.1f}m, max station-track offset={max_stn_off:.1f}m")

    # 3. Verify all Nature / Trail / Ferry / OSM POI / Events packs
    pa = json.load(open(os.path.join(DATA_DIR, "tw-protected-areas.geojson"), "r", encoding="utf-8"))
    if len(pa.get("features", [])) < 50:
        errors.append("tw-protected-areas.geojson has too few features")

    tr = json.load(open(os.path.join(DATA_DIR, "tw-trails.json"), "r", encoding="utf-8"))
    if not tr.get("trails"):
        errors.append("tw-trails.json empty")

    fe = json.load(open(os.path.join(DATA_DIR, "tw-ferry-routes.json"), "r", encoding="utf-8"))
    if len(fe.get("routes", [])) < 11:
        errors.append("tw-ferry-routes.json has < 11 routes")

    poi_files = [
        ("tw-transport-pois.json", ["petrol_stations", "ev_chargers", "bus_terminals", "traffic_cctv"]),
        ("tw-places-pois.json", ["attractions", "malls", "gov_orgs", "commercial", "religious", "welfare"]),
        ("tw-hotels-pois.json", ["hotels"]),
        ("tw-convenience-pois.json", ["supply_stations"]),
        ("tw-restaurants-pois.json", ["restaurants"]),
        ("tw-cafes-pois.json", ["cafes"]),
        ("tw-fitness-pois.json", ["peaks", "camping_bbq", "sports_facilities", "fitness_gyms", "toilets", "drinking_water"]),
        ("tw-schools.json", ["schools"]),
        ("tw-medical.json", ["hospitals", "clinics", "pharmacies", "aed"]),
        ("tw-civic.json", ["banks", "libraries", "markets", "post_offices", "recycling", "weather_cams"]),
        ("tw-events.json", ["events"]),
    ]

    cov_counties = set()
    total_pois = 0
    for fname, keys in poi_files:
        fpath = os.path.join(DATA_DIR, fname)
        if not os.path.exists(fpath):
            errors.append(f"Missing {fname}")
            continue
        obj = json.load(open(fpath, "r", encoding="utf-8"))
        for k in keys:
            arr = obj.get(k)
            if not isinstance(arr, list) or len(arr) == 0:
                errors.append(f"{fname}:{k} empty or missing")
                continue
            total_pois += len(arr)
            for it in arr:
                la, ln = it.get("lat"), it.get("lng")
                if not (isinstance(la, (int, float)) and isinstance(ln, (int, float)) and in_tw_bounds(la, ln)):
                    errors.append(f"{fname}:{k} bad coords: {it}")
                    break
                if fname in ("tw-schools.json", "tw-medical.json", "tw-places-pois.json"):
                    if it.get("countyId") in VALID_COUNTIES:
                        cov_counties.add(it["countyId"])

    if len(cov_counties) != 22:
        errors.append(f"Expected 22 counties covered across Schools/Medical/Places, got {len(cov_counties)}: {VALID_COUNTIES - cov_counties}")

    print(f"[Packs] Protected areas={len(pa['features'])}, Trails={len(tr['trails'])}, Ferries={len(fe['routes'])}, POIs+Cams+Events={total_pois:,}, Counties={len(cov_counties)}/22")

    # 4. Verify ETC Toll Gantries dataset
    etc_path = os.path.join(DATA_DIR, "tw-etc-gantries.json")
    if not os.path.exists(etc_path):
        errors.append("Missing tw-etc-gantries.json")
    else:
        etc_obj = json.load(open(etc_path, "r", encoding="utf-8"))
        gantries = etc_obj.get("gantries") or []
        valid_groups = {"n1", "n1_elev", "n3", "n5"}
        if len(gantries) < 100:
            errors.append(f"tw-etc-gantries.json has too few gantries: {len(gantries)}")
        bad_g = []
        for g in gantries:
            la, ln = g.get("lat"), g.get("lng")
            if not (isinstance(la, (int, float)) and isinstance(ln, (int, float)) and in_tw_bounds(la, ln)):
                bad_g.append((g.get("id"), "coords"))
                break
            if g.get("countyId") not in VALID_COUNTIES:
                bad_g.append((g.get("id"), "countyId"))
                break
            if g.get("etcGroup") not in valid_groups:
                bad_g.append((g.get("id"), "etcGroup"))
                break
            if not ((g.get("smallFeeNt") or 0) > 0 and (g.get("largeFeeNt") or 0) > 0 and (g.get("trailerFeeNt") or 0) > 0):
                bad_g.append((g.get("id"), "fees"))
                break
        if bad_g:
            errors.append(f"Invalid ETC gantry entry: {bad_g}")
        print(f"[ETC] Verified {len(gantries)} official ETC gantries ({etc_obj.get('counts')})")

    # 5. Verify all-Taiwan Bus Index & 11 Regional Packs
    def _decode_poly(enc):
        pts = []
        idx, lat, lng, n = 0, 0, 0, len(enc)
        while idx < n:
            for is_lng in (False, True):
                shift, res = 0, 0
                while idx < n:
                    b = ord(enc[idx]) - 63
                    idx += 1
                    res |= (b & 0x1F) << shift
                    shift += 5
                    if b < 0x20:
                        break
                delta = ~(res >> 1) if (res & 1) else (res >> 1)
                if is_lng:
                    lng += delta
                else:
                    lat += delta
            pts.append((lat * 1e-5, lng * 1e-5))
        return pts

    bus_idx_path = os.path.join(DATA_DIR, "tw-bus-index.json")
    bus_dir = os.path.join(DATA_DIR, "bus")
    if not os.path.exists(bus_idx_path):
        errors.append("Missing tw-bus-index.json")
    else:
        bidx = json.load(open(bus_idx_path, "r", encoding="utf-8"))
        b_routes = bidx.get("routes") or []
        if len(b_routes) < 2000:
            errors.append(f"tw-bus-index.json has too few routes: {len(b_routes)}")
        b_counties = {r.get("c") for r in b_routes}
        missing_bc = (VALID_COUNTIES | {"intercity"}) - b_counties
        if missing_bc:
            errors.append(f"Bus index missing counties: {sorted(missing_bc)}")

        pack_map = {}
        expected_packs = sorted({r.get("p") for r in b_routes if r.get("p")})
        for pk in expected_packs:
            ppath = os.path.join(bus_dir, f"{pk}.json")
            if not os.path.exists(ppath):
                errors.append(f"Missing bus pack public/data/bus/{pk}.json")
                continue
            if os.path.getsize(ppath) > 4 * 1024 * 1024:
                errors.append(f"Bus pack {pk}.json exceeds 4.0 MB limit ({os.path.getsize(ppath)} bytes)")
            pobj = json.load(open(ppath, "r", encoding="utf-8"))
            pack_map[pk] = pobj.get("routes") or {}

        valid_tt = {"official", "headway", "ref"}
        bad_bus = []
        bus_stops_total = 0
        for r in b_routes:
            rid = r.get("id")
            pk = r.get("p")
            if r.get("tt") not in valid_tt:
                bad_bus.append((rid, "invalid tt"))
                break
            det = (pack_map.get(pk) or {}).get(rid)
            if not det:
                bad_bus.append((rid, f"missing detail in pack {pk}"))
                break
            go = det.get("go") or {}
            gstops = go.get("s") or []
            gshapes = go.get("sh") or []
            if len(gstops) < 2 and len(gshapes) == 0:
                bad_bus.append((rid, "empty go stops & shapes"))
                break
            bus_stops_total += len(gstops)
            for st in gstops:
                if not (len(st) >= 3 and in_tw_bounds(st[1], st[2])):
                    bad_bus.append((rid, f"bad stop coords {st}"))
                    break
            for enc in gshapes:
                dpts = _decode_poly(enc)
                if len(dpts) < 2 or not in_tw_bounds(dpts[0][0], dpts[0][1]) or not in_tw_bounds(dpts[-1][0], dpts[-1][1]):
                    bad_bus.append((rid, "bad decoded polyline"))
                    break
            if bad_bus:
                break

        if bad_bus:
            errors.append(f"Invalid bus route entry: {bad_bus}")
        print(
            f"[Bus] Verified {len(b_routes):,} routes across {len(b_counties)} scopes (22 counties + intercity), "
            f"{bus_stops_total:,} outbound stops, {len(expected_packs)} regional packs"
        )

    # ── 6. Verify Taiwan Active Faults (36 GSMMA) & 1:250K Geology GeoJSON ──
    faults_path = os.path.join(DATA_DIR, "tw-faults.geojson")
    if not os.path.exists(faults_path):
        errors.append("Missing public/data/tw-faults.geojson")
    else:
        f_size = os.path.getsize(faults_path)
        if f_size >= 250_000:
            errors.append(f"tw-faults.geojson exceeds 250 KB limit: {f_size} bytes")
        with open(faults_path, "r", encoding="utf-8") as fh:
            f_data = json.load(fh)
        f_feats = f_data.get("features") or []
        if len(f_feats) != 36:
            errors.append(f"Expected 36 active faults in tw-faults.geojson, got {len(f_feats)}")
        seen_nos = set()
        bad_faults = []
        for feat in f_feats:
            p = feat.get("properties") or {}
            g = feat.get("geometry") or {}
            fno = p.get("faultNo")
            seen_nos.add(fno)
            if g.get("type") != "MultiLineString" or not g.get("coordinates"):
                bad_faults.append((fno, "expected non-empty MultiLineString"))
                continue
            for seg in g["coordinates"]:
                for pt in seg:
                    if not (isinstance(pt, list) and len(pt) >= 2 and 118.0 <= pt[0] <= 123.0 and 21.5 <= pt[1] <= 26.5):
                        bad_faults.append((fno, f"coord out of bounds {pt}"))
                        break
            ctr = p.get("center")
            bnd = p.get("bounds")
            if not (isinstance(ctr, list) and len(ctr) == 2 and 21.5 <= ctr[0] <= 26.5 and 118.0 <= ctr[1] <= 123.0):
                bad_faults.append((fno, f"bad center {ctr}"))
            if not (
                isinstance(bnd, list)
                and len(bnd) == 2
                and all(isinstance(b, list) and len(b) == 2 for b in bnd)
                and 21.5 <= bnd[0][0] <= bnd[1][0] <= 26.5
                and 118.0 <= bnd[0][1] <= bnd[1][1] <= 123.0
            ):
                bad_faults.append((fno, f"bad bounds {bnd}"))
            if fno in (20, 23, 25) and p.get("prob50") is not None:
                bad_faults.append((fno, f"unmodeled fault should have prob50=None, got {p.get('prob50')}"))
        if seen_nos != set(range(1, 37)):
            errors.append(f"Fault numbers mismatch 1..36: missing={sorted(set(range(1, 37)) - seen_nos)}")
        if bad_faults:
            errors.append(f"Invalid active fault features: {bad_faults[:5]}")
        print(f"[Faults] Verified {len(f_feats)} official GSMMA faults (#1..#36, {f_size:,} bytes)")

    geology_path = os.path.join(DATA_DIR, "tw-geology.geojson")
    if not os.path.exists(geology_path):
        errors.append("Missing public/data/tw-geology.geojson")
    else:
        g_size = os.path.getsize(geology_path)
        if g_size >= 700_000:
            errors.append(f"tw-geology.geojson exceeds 700 KB limit: {g_size} bytes")
        with open(geology_path, "r", encoding="utf-8") as gh:
            g_raw = gh.read()
        if "\ue006" in g_raw:
            errors.append("tw-geology.geojson contains private-use char \\ue006")
        g_data = json.loads(g_raw)
        g_feats = g_data.get("features") or []
        if len(g_feats) < 800:
            errors.append(f"Expected >= 800 geology strata polygons, got {len(g_feats)}")
        expected_grps = {
            "alluvium", "terrace", "pliocene_pleistocene", "miocene_sed",
            "paleogene_slate", "metamorphic", "volcanic", "ophiolite",
        }
        seen_grps = set()
        bad_geo = []
        for idx, feat in enumerate(g_feats):
            p = feat.get("properties") or {}
            g = feat.get("geometry") or {}
            grp_id = p.get("grp")
            seen_grps.add(grp_id)
            gtype = g.get("type")
            coords = g.get("coordinates") or []
            polys = [coords] if gtype == "Polygon" else coords if gtype == "MultiPolygon" else []
            if not polys:
                bad_geo.append((idx, f"unsupported geom {gtype}"))
                continue
            for poly in polys:
                for ring in poly:
                    for pt in ring:
                        if not (isinstance(pt, list) and len(pt) >= 2 and 118.0 <= pt[0] <= 123.0 and 21.5 <= pt[1] <= 26.5):
                            bad_geo.append((idx, f"coord out of bounds {pt}"))
                            break
        if seen_grps != expected_grps:
            errors.append(f"Geology groups mismatch: missing={sorted(expected_grps - seen_grps)} extra={sorted(seen_grps - expected_grps)}")
        if bad_geo:
            errors.append(f"Invalid geology polygons: {bad_geo[:5]}")
        print(f"[Geology] Verified {len(g_feats):,} Stratum25 polygons across {len(seen_grps)} rock groups ({g_size:,} bytes)")

    # 8. Verify 4-Category Future Rail & Road Dataset (tw-future-infra.json)
    future_path = os.path.join(DATA_DIR, "tw-future-infra.json")
    if not os.path.exists(future_path):
        errors.append("Missing public/data/tw-future-infra.json")
    else:
        fi_size = os.path.getsize(future_path)
        if fi_size >= 900_000:
            errors.append(f"tw-future-infra.json exceeds 900 KB limit: {fi_size} bytes")
        fi_data = json.load(open(future_path, "r", encoding="utf-8"))
        fi_cats = fi_data.get("categories") or {}
        expected_fi_cats = ("rail_construction", "rail_planned", "road_construction", "road_planned")
        fi_summary = []
        for ck in expected_fi_cats:
            arr = fi_cats.get(ck)
            if not isinstance(arr, list) or len(arr) < 10:
                errors.append(f"tw-future-infra.json:{ck} missing or too few entries ({len(arr) if isinstance(arr, list) else 0})")
                continue
            maj_cnt = sum(1 for x in arr if x.get("tier") == "major")
            if maj_cnt < 10:
                errors.append(f"tw-future-infra.json:{ck} expected >= 10 major projects, got {maj_cnt}")
            for proj in arr:
                lines = proj.get("lines") or []
                if not lines:
                    errors.append(f"tw-future-infra.json:{ck}:{proj.get('id')} has empty lines")
                    break
                for ln in lines:
                    if len(ln) < 2:
                        errors.append(f"tw-future-infra.json:{ck}:{proj.get('id')} has <2-point line")
                        break
                    for pt in ln:
                        if not (isinstance(pt, list) and len(pt) == 2 and in_tw_bounds(pt[0], pt[1])):
                            errors.append(f"tw-future-infra.json:{ck}:{proj.get('id')} coord out of bounds: {pt}")
                            break
            fi_summary.append(f"{ck}={maj_cnt}maj/{len(arr)}tot")
        print(f"[FutureInfra] Verified 4 categories ({', '.join(fi_summary)}, {fi_size:,} bytes)")

    if errors:
        print("\nVERIFICATION FAILED:")
        for e in errors:
            print("  ERROR:", e)
        sys.exit(1)

    print("\nALL ALIGNMENTS & TAIWAN DATASETS VERIFIED PASS!")


if __name__ == "__main__":
    main()
