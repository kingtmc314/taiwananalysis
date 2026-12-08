#!/usr/bin/env python3
"""Build public/data/tw-22-counties.geojson from NLSC taiwan-atlas TopoJSON."""

import json
import os
import ssl
import urllib.request

TOPO_URL = "https://cdn.jsdelivr.net/npm/taiwan-atlas/counties-10t.json"
OUT_PATH = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "public",
    "data",
    "tw-22-counties.geojson",
)

CODE_TO_ID = {
    "10017": ("kee", "north", "基隆市", "Keelung City"),
    "63000": ("tpe", "north", "台北市", "Taipei City"),
    "65000": ("ntpc", "north", "新北市", "New Taipei City"),
    "68000": ("tyn", "north", "桃園市", "Taoyuan City"),
    "10018": ("hsz", "north", "新竹市", "Hsinchu City"),
    "10004": ("hsq", "north", "新竹縣", "Hsinchu County"),
    "10002": ("ila", "north", "宜蘭縣", "Yilan County"),
    "10005": ("mia", "central", "苗栗縣", "Miaoli County"),
    "66000": ("txg", "central", "台中市", "Taichung City"),
    "10007": ("cha", "central", "彰化縣", "Changhua County"),
    "10008": ("nan", "central", "南投縣", "Nantou County"),
    "10009": ("yun", "central", "雲林縣", "Yunlin County"),
    "10020": ("cyi", "south", "嘉義市", "Chiayi City"),
    "10010": ("cyq", "south", "嘉義縣", "Chiayi County"),
    "67000": ("tnn", "south", "台南市", "Tainan City"),
    "64000": ("khh", "south", "高雄市", "Kaohsiung City"),
    "10013": ("pif", "south", "屏東縣", "Pingtung County"),
    "10015": ("hua", "east", "花蓮縣", "Hualien County"),
    "10014": ("ttt", "east", "台東縣", "Taitung County"),
    "10016": ("pen", "islands", "澎湖縣", "Penghu County"),
    "09020": ("kin", "islands", "金門縣", "Kinmen County"),
    "09007": ("lie", "islands", "連江縣", "Lienchiang County"),
}


def decode_arcs(topo):
    tf = topo.get("transform") or {}
    sx, sy = tf.get("scale", [1.0, 1.0])
    tx, ty = tf.get("translate", [0.0, 0.0])
    decoded = []
    for arc in topo.get("arcs", []):
        pts = []
        x = 0
        y = 0
        for pt in arc:
            x += pt[0]
            y += pt[1]
            lng = round(x * sx + tx, 4)
            lat = round(y * sy + ty, 4)
            pts.append([lng, lat])
        decoded.append(pts)
    return decoded


def stitch_ring(arc_indices, decoded_arcs):
    ring = []
    for idx in arc_indices:
        pts = decoded_arcs[idx] if idx >= 0 else list(reversed(decoded_arcs[~idx]))
        if not pts:
            continue
        if ring and ring[-1] == pts[0]:
            ring.extend(pts[1:])
        else:
            ring.extend(pts)
    if ring and ring[0] != ring[-1]:
        ring.append(ring[0])
    return ring


def main():
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    req = urllib.request.Request(TOPO_URL, headers={"User-Agent": "TW-InfoMap-Pro/1.0"})
    with urllib.request.urlopen(req, timeout=20, context=ctx) as resp:
        topo = json.loads(resp.read().decode("utf-8"))

    decoded_arcs = decode_arcs(topo)
    geoms = topo["objects"]["counties"]["geometries"]
    features = []

    for g in geoms:
        props = g.get("properties") or {}
        code = str(props.get("COUNTYCODE", "")).zfill(5)
        if code not in CODE_TO_ID:
            print(f"WARN: unmapped COUNTYCODE {code} {props}")
            continue
        cid, region_id, name_zh, name_en = CODE_TO_ID[code]
        gtype = g.get("type")
        if gtype == "Polygon":
            coords = [stitch_ring(r, decoded_arcs) for r in g["arcs"]]
            coords = [r for r in coords if len(r) >= 4]
            geometry = {"type": "Polygon", "coordinates": coords}
        elif gtype == "MultiPolygon":
            polys = []
            for poly in g["arcs"]:
                rings = [stitch_ring(r, decoded_arcs) for r in poly]
                rings = [r for r in rings if len(r) >= 4]
                if rings:
                    polys.append(rings)
            geometry = {"type": "MultiPolygon", "coordinates": polys}
        else:
            continue

        features.append(
            {
                "type": "Feature",
                "id": cid,
                "properties": {
                    "id": cid,
                    "regionId": region_id,
                    "countyCode": code,
                    "countyId": props.get("COUNTYID", ""),
                    "name_zh": name_zh,
                    "name_en": name_en,
                },
                "geometry": geometry,
            }
        )

    fc = {"type": "FeatureCollection", "features": features}
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(fc, f, ensure_ascii=False, separators=(",", ":"))

    print(f"Wrote {len(features)} Taiwan counties to {OUT_PATH} ({os.path.getsize(OUT_PATH):,} bytes)")


if __name__ == "__main__":
    main()
