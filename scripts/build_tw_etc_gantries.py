#!/usr/bin/env python3
"""
Build official Taiwan Freeway ETC Toll Gantries dataset (`public/data/tw-etc-gantries.json`)
from real OSM `highway=toll_gantry` nodes (tagged with MOTC Freeway Bureau `01F`/`01H`/`03F`/`03A`/`05F` codes).

Also deletes any `/tmp/taiwan-latest.osm.pbf` and `/tmp/tw-etc*` temporary artifacts afterwards.
"""

import argparse
import json
import math
import os
import re
import subprocess
import time
from collections import defaultdict

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT_DIR, "public", "data")
COUNTIES_GEO = os.path.join(DATA_DIR, "tw-22-counties.geojson")
OUT_PATH = os.path.join(DATA_DIR, "tw-etc-gantries.json")

GEOFABRIK_URL = "https://download.geofabrik.de/asia/taiwan-latest.osm.pbf"
TMP_PBF = "/tmp/taiwan-latest.osm.pbf"
TMP_ETC_PBF = "/tmp/tw-etc.osm.pbf"
TMP_ETC_SEQ = "/tmp/tw-etc.geojsonseq"

COUNTY_CENTERS = {
    "tpe": (25.0330, 121.5654),
    "ntpc": (25.0120, 121.4657),
    "kee": (25.1276, 121.7392),
    "tyn": (24.9936, 121.3010),
    "hsz": (24.8138, 120.9675),
    "hsq": (24.8387, 121.0177),
    "ila": (24.7570, 121.7530),
    "mia": (24.5602, 120.8214),
    "txg": (24.1477, 120.6736),
    "cha": (24.0518, 120.5161),
    "nan": (23.9609, 120.9719),
    "yun": (23.7092, 120.4313),
    "cyi": (23.4801, 120.4491),
    "cyq": (23.4518, 120.2555),
    "tnn": (22.9997, 120.2270),
    "khh": (22.6273, 120.3014),
    "pif": (22.5519, 120.5487),
    "hua": (23.9872, 121.6016),
    "ttt": (22.7972, 121.0714),
    "pen": (23.5712, 119.5793),
    "kin": (24.4321, 118.3171),
    "lie": (26.1506, 119.9289),
}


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


def load_county_polygons():
    geo = json.load(open(COUNTIES_GEO, "r", encoding="utf-8"))
    polys = []
    for feat in geo.get("features", []):
        cid = feat.get("properties", {}).get("id")
        geom = feat.get("geometry", {})
        rings_list = []
        if geom.get("type") == "Polygon":
            rings_list = [geom["coordinates"][0]]
        elif geom.get("type") == "MultiPolygon":
            rings_list = [poly[0] for poly in geom["coordinates"] if poly]
        bbox = []
        for r in rings_list:
            lngs = [pt[0] for pt in r]
            lats = [pt[1] for pt in r]
            bbox.append((min(lngs), max(lngs), min(lats), max(lats), r))
        polys.append((cid, bbox))
    return polys


def assign_county(lat, lng, county_polys):
    for cid, bboxes in county_polys:
        for min_x, max_x, min_y, max_y, ring in bboxes:
            if min_x <= lng <= max_x and min_y <= lat <= max_y:
                if point_in_ring(lng, lat, ring):
                    return cid
    best_cid = "tpe"
    best_d = 1e18
    for cid, (clat, clng) in COUNTY_CENTERS.items():
        d = (lat - clat) ** 2 + (lng - clng) ** 2
        if d < best_d:
            best_d = d
            best_cid = cid
    return best_cid


def haversine_m(a, b):
    R = 6371000.0
    la1, lo1 = math.radians(a[0]), math.radians(a[1])
    la2, lo2 = math.radians(b[0]), math.radians(b[1])
    x = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * R * math.asin(math.sqrt(min(1.0, x)))


def classify_etc_gantry(props):
    ref = str(props.get("ref") or props.get("name") or "").strip()
    upper = ref.upper()
    etc_group = None
    route_num = None
    route_en = None
    if upper.startswith("01H"):
        etc_group = "n1_elev"
        route_num = "國道1號高架"
        route_en = "Freeway 1 Elev."
    elif upper.startswith("01F"):
        etc_group = "n1"
        route_num = "國道1號"
        route_en = "Freeway 1"
    elif upper.startswith("03A"):
        etc_group = "n3"
        route_num = "國道3甲"
        route_en = "Freeway 3A"
    elif upper.startswith("03F"):
        etc_group = "n3"
        route_num = "國道3號"
        route_en = "Freeway 3"
    elif upper.startswith("05F"):
        etc_group = "n5"
        route_num = "國道5號"
        route_en = "Freeway 5"

    if not etc_group:
        return None

    # Parse direction
    if ";" in upper:
        direction = "B"
        dir_zh = "雙向"
        dir_en = "Bi-dir"
    elif upper.endswith("S"):
        direction = "S"
        dir_zh = "南下 (匝道)" if "-R" in upper else "南下"
        dir_en = "Southbound"
    elif upper.endswith("N"):
        direction = "N"
        dir_zh = "北上 (匝道)" if "-R" in upper else "北上"
        dir_en = "Northbound"
    else:
        direction = "B"
        dir_zh = "雙向"
        dir_en = "Bi-dir"

    # Parse milestone km from ref e.g. 03F-013.6S or 05F-R11.3S
    km_val = None
    m = re.search(r"-[A-Z]?(\d+(?:\.\d+)?)", upper)
    if m:
        km_val = round(float(m.group(1)), 1)

    return {
        "ref": ref,
        "etcGroup": etc_group,
        "routeNum": route_num,
        "routeEn": route_en,
        "dir": direction,
        "dirZh": dir_zh,
        "dirEn": dir_en,
        "km": km_val,
    }


def ensure_osm_extract():
    if not os.path.exists(TMP_ETC_SEQ) or os.path.getsize(TMP_ETC_SEQ) < 1000:
        if not os.path.exists(TMP_PBF):
            print(f"Downloading {GEOFABRIK_URL}...")
            subprocess.run(["curl", "-fsSL", "-o", TMP_PBF, GEOFABRIK_URL], check=True)
        print("Filtering OSM toll_gantry nodes...")
        subprocess.run(
            ["osmium", "tags-filter", TMP_PBF, "n/highway=toll_gantry", "-o", TMP_ETC_PBF, "--overwrite"],
            check=True,
        )
        subprocess.run(
            ["osmium", "export", TMP_ETC_PBF, "-f", "geojsonseq", "-u", "type_id", "-o", TMP_ETC_SEQ, "--overwrite"],
            check=True,
        )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--keep-tmp", action="store_true", help="Keep /tmp OSM files")
    args = parser.parse_args()

    ensure_osm_extract()
    county_polys = load_county_polygons()

    raw_items = []
    with open(TMP_ETC_SEQ, "r", encoding="utf-8") as f:
        for line in f:
            s = line.lstrip("\x1e").strip()
            if not s:
                continue
            feat = json.loads(s)
            geom = feat.get("geometry", {})
            if geom.get("type") != "Point":
                continue
            lng, lat = geom["coordinates"][0], geom["coordinates"][1]
            if not (21.8 <= lat <= 25.4 and 119.8 <= lng <= 122.1):
                continue
            props = feat.get("properties", {})
            if props.get("highway") != "toll_gantry":
                continue
            meta = classify_etc_gantry(props)
            if not meta:
                continue
            fid = str(feat.get("id") or f"etc_{len(raw_items)}")
            cid = assign_county(lat, lng, county_polys)
            km_label = f" {meta['km']}K" if meta["km"] is not None else ""
            raw_items.append({
                "id": f"etc_{fid}",
                "ref": meta["ref"],
                "zh": f"{meta['routeNum']} ETC門架{km_label} ({meta['dirZh']})",
                "en": f"{meta['routeEn']} Gantry{km_label} ({meta['dirEn']})",
                "routeNum": meta["routeNum"],
                "etcGroup": meta["etcGroup"],
                "dir": meta["dir"],
                "dirZh": meta["dirZh"],
                "km": meta["km"],
                "lat": round(lat, 6),
                "lng": round(lng, 6),
                "countyId": cid,
            })

    # Compute representative Freeway Bureau section km from adjacent same-group, same-dir gantries
    by_seq = defaultdict(list)
    for it in raw_items:
        # Bi-directional gantries pair with Southbound fallback spacing
        seq_dir = "S" if it["dir"] == "B" else it["dir"]
        by_seq[(it["etcGroup"], seq_dir)].append(it)

    for (_grp, _d), seq in by_seq.items():
        seq.sort(key=lambda x: (x["km"] if x["km"] is not None else (26.0 - x["lat"]) * 100.0))
        n = len(seq)
        for i, it in enumerate(seq):
            diffs = []
            if i > 0:
                if it["km"] is not None and seq[i - 1]["km"] is not None:
                    dkm = abs(it["km"] - seq[i - 1]["km"])
                else:
                    dkm = haversine_m((it["lat"], it["lng"]), (seq[i - 1]["lat"], seq[i - 1]["lng"])) / 1000.0
                if 0.5 <= dkm <= 25.0:
                    diffs.append(dkm)
            if i + 1 < n:
                if it["km"] is not None and seq[i + 1]["km"] is not None:
                    dkm = abs(seq[i + 1]["km"] - it["km"])
                else:
                    dkm = haversine_m((it["lat"], it["lng"]), (seq[i + 1]["lat"], seq[i + 1]["lng"])) / 1000.0
                if 0.5 <= dkm <= 25.0:
                    diffs.append(dkm)
            seg_km = sum(diffs) / len(diffs) if diffs else 5.5
            seg_km = max(1.2, min(20.0, round(seg_km, 1)))
            it["segmentKm"] = seg_km
            it["smallFeeNt"] = round(seg_km * 1.2, 1)
            it["largeFeeNt"] = round(seg_km * 1.5, 1)
            it["trailerFeeNt"] = round(seg_km * 1.8, 1)

    # Sort output nicely by group, km, ref
    grp_order = {"n1": 0, "n1_elev": 1, "n3": 2, "n5": 3}
    raw_items.sort(key=lambda x: (grp_order.get(x["etcGroup"], 9), x["km"] or 9999.0, x["ref"]))

    counts = {
        "n1": sum(1 for x in raw_items if x["etcGroup"] == "n1"),
        "n1_elev": sum(1 for x in raw_items if x["etcGroup"] == "n1_elev"),
        "n3": sum(1 for x in raw_items if x["etcGroup"] == "n3"),
        "n5": sum(1 for x in raw_items if x["etcGroup"] == "n5"),
    }

    payload = {
        "source": "OpenStreetMap / 交通部高速公路局 ETC電子收費門架",
        "updatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "count": len(raw_items),
        "counts": counts,
        "gantries": raw_items,
    }
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))

    size_kb = os.path.getsize(OUT_PATH) / 1024.0
    print(f"Wrote {len(raw_items)} official ETC gantries to {OUT_PATH} ({size_kb:.1f} KB) | counts={counts}")

    if not args.keep_tmp:
        for p in (TMP_PBF, TMP_ETC_PBF, TMP_ETC_SEQ):
            if os.path.exists(p):
                os.remove(p)
                print(f"Cleaned temporary file: {p}")


if __name__ == "__main__":
    main()
