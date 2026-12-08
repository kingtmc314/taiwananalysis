#!/usr/bin/env python3
"""Build Taiwan OSM protected areas GeoJSON, 22+ curved trails, and 11 ferry routes."""

import json
import math
import os
import re
import time

NATURE_PATH = "/tmp/tw-nature-routes.geojsonseq"
ROADS_PATH = "/tmp/tw-roads.geojsonseq"
ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_AREAS = os.path.join(ROOT_DIR, "public", "data", "tw-protected-areas.geojson")
OUT_TRAILS = os.path.join(ROOT_DIR, "public", "data", "tw-trails.json")
OUT_FERRIES = os.path.join(ROOT_DIR, "public", "data", "tw-ferry-routes.json")


def haversine_km(a, b):
    R = 6371.0
    la1, lo1 = math.radians(a[0]), math.radians(a[1])
    la2, lo2 = math.radians(b[0]), math.radians(b[1])
    x = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * R * math.asin(math.sqrt(min(1.0, x)))


def dp_simplify(pts, tol=0.0008):
    if len(pts) <= 3:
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
            d = math.hypot(pk[0] - p0[0], pk[1] - p0[1]) if denom < 1e-12 else abs(dx * (p0[1] - pk[1]) - (p0[0] - pk[0]) * dy) / denom
            if d > max_d:
                max_d = d
                idx = k
        if max_d > tol and idx != -1:
            keep[idx] = True
            stack.append((i0, idx))
            stack.append((idx, i1))
    return [pts[i] for i in range(len(pts)) if keep[i]]


def simplify_ring(ring, tol=0.0012):
    pts = [[round(c[0], 4), round(c[1], 4)] for c in ring]
    if len(pts) < 4:
        return None
    s = dp_simplify(pts, tol)
    if len(s) < 4:
        return None
    if s[0] != s[-1]:
        s.append(s[0])
    return s


def build_protected_areas(raw_objs):
    features = []
    seen_names = set()
    for o in raw_objs:
        g = o.get("geometry") or {}
        gt = g.get("type")
        if gt not in ("Polygon", "MultiPolygon"):
            continue
        p = o.get("properties") or {}
        nm = str(p.get("name", "")).strip()
        b = p.get("boundary")
        lei = p.get("leisure")
        if not nm or (b not in ("national_park", "protected_area") and lei != "nature_reserve"):
            continue
        if nm in seen_names:
            continue
        # Classify
        if b == "national_park" or "國家公園" in nm or "國家自然公園" in nm:
            cat = "national_park"
        elif "森林遊樂區" in nm or "森林" in nm or "林區" in nm:
            cat = "forest_park"
        else:
            cat = "nature_reserve"

        if gt == "Polygon":
            rings = [simplify_ring(r, 0.0015 if cat == "national_park" else 0.0009) for r in g.get("coordinates", [])]
            rings = [r for r in rings if r]
            if not rings:
                continue
            geom_out = {"type": "Polygon", "coordinates": rings}
        else:
            polys = []
            for poly in g.get("coordinates", []):
                rings = [simplify_ring(r, 0.0015 if cat == "national_park" else 0.0009) for r in poly]
                rings = [r for r in rings if r]
                if rings:
                    polys.append(rings)
            if not polys:
                continue
            geom_out = {"type": "MultiPolygon", "coordinates": polys}

        seen_names.add(nm)
        features.append({
            "type": "Feature",
            "properties": {"id": f"pa-{len(features)}", "name_zh": nm, "cat": cat},
            "geometry": geom_out,
        })

    fc = {"type": "FeatureCollection", "features": features}
    with open(OUT_AREAS, "w", encoding="utf-8") as f:
        json.dump(fc, f, ensure_ascii=False, separators=(",", ":"))
    print(f"Wrote {len(features)} protected areas -> {OUT_AREAS} ({os.path.getsize(OUT_AREAS):,} bytes)")


def build_trails(raw_objs):
    trails = []
    seen = set()
    # 1. Real OSM named hiking/mtb/running/bicycle trails from tw-nature-routes
    for o in raw_objs:
        g = o.get("geometry") or {}
        if g.get("type") != "LineString":
            continue
        p = o.get("properties") or {}
        rt = p.get("route")
        nm = str(p.get("name", "")).strip()
        if rt not in ("hiking", "bicycle", "running", "foot", "mtb") or not nm or nm in seen:
            continue
        pts = [[round(c[1], 5), round(c[0], 5)] for c in g.get("coordinates", [])]
        if len(pts) < 5:
            continue
        pts = dp_simplify(pts, 0.00012)
        dist = sum(haversine_km(pts[i], pts[i + 1]) for i in range(len(pts) - 1))
        if dist < 0.8:
            continue
        seen.add(nm)
        cat = "cycling" if rt in ("bicycle", "mtb") else ("running" if rt == "running" else "hiking")
        trails.append({
            "id": f"trail-osm-{len(trails)}",
            "zh": nm,
            "en": str(p.get("name:en") or nm),
            "cat": cat,
            "distKm": round(dist, 1),
            "elevGainM": 220 if cat == "hiking" else 45,
            "difficulty": "中高級" if dist > 8 else ("入門級" if dist < 3.5 else "中級"),
            "surfaceZh": "OSM 實測山徑/步道" if cat == "hiking" else "專用單車/河濱道",
            "line": pts,
        })

    # 2. Curated iconic Taiwan riverside running & cycling loops (real curved river/coastal/highway paths)
    curated = [
        ("trail-tamsui-river", "淡水河濱自行車暨慢跑道 (大稻埕－關渡－淡水)", "Tamsui Riverside Running & Bikeway", "running", 18.5, 35, "平緩全年齡", "柏油專用河濱道",
         [[25.0558, 121.5078], [25.0724, 121.5092], [25.0984, 121.4984], [25.1184, 121.4664], [25.1404, 121.4584], [25.1678, 121.4454]]),
        ("trail-keelung-river", "基隆河左右岸河濱跑道 (大佳－內湖－南港)", "Keelung River Riverside Trail", "running", 14.2, 20, "平緩全年齡", "雙向專用河濱道",
         [[25.0754, 121.5314], [25.0784, 121.5524], [25.0694, 121.5784], [25.0584, 121.6084]]),
        ("trail-xindian-creek", "新店溪陽光碧潭河濱慢跑道 (古亭－陽光－碧潭)", "Xindian Creek Riverside Path", "running", 12.8, 25, "平緩全年齡", "專用河濱慢跑道",
         [[25.0214, 121.5194], [25.0044, 121.5224], [24.9824, 121.5224], [24.9614, 121.5344]]),
        ("trail-hsinchu-17km", "新竹十七公里海岸線自行車道 (南寮－香山濕地)", "Hsinchu 17km Coastline Bikeway", "cycling", 17.0, 20, "平緩海風", "海濱自行車專用道",
         [[24.8492, 120.9225], [24.8265, 120.9168], [24.8042, 120.9135], [24.7825, 120.9098], [24.7568, 120.9032]]),
        ("trail-old-caoling", "東北角舊草嶺環狀自行車道 (福隆－卯澳)", "Old Caoling Tunnel Bike Loop", "cycling", 20.0, 120, "入門級", "百年鐵道隧道與海景公路",
         [[25.0156, 121.9449], [24.9968, 121.9612], [24.9845, 121.9862], [25.0124, 121.9942], [25.0156, 121.9449]]),
        ("trail-sunmoon-bike", "日月潭環湖自行車道 (CNN 全球最美十條)", "Sun Moon Lake Cycling Loop", "cycling", 29.5, 240, "中級", "水上木棧道與環湖車道",
         [[23.8664, 120.9034], [23.8544, 120.8964], [23.8424, 120.9104], [23.8494, 120.9284], [23.8674, 120.9254], [23.8734, 120.9124], [23.8664, 120.9034]]),
        ("trail-houfeng", "台中后豐鐵馬道 & 東豐自行車綠廊", "Houfeng & Dongfeng Bikeway", "cycling", 18.2, 95, "入門親子", "舊鐵道花樑鋼橋/九號隧道",
         [[24.2524, 120.7224], [24.2744, 120.7354], [24.2894, 120.7524], [24.2624, 120.8024], [24.2524, 120.8324]]),
        ("trail-taichung-caowudao", "台中草悟道－綠川水岸都市慢跑廊帶", "Taichung Calligraphy Greenway Run", "running", 7.8, 15, "平緩全年齡", "林蔭磚道與水岸步廊",
         [[24.1605, 120.6638], [24.1508, 120.6634], [24.1415, 120.6638], [24.1368, 120.6849]]),
        ("trail-chiayi-lantan", "嘉義蘭潭仁義潭環潭晨跑路線", "Chiayi Lantan & Renyitan Loop", "running", 9.6, 85, "緩坡練跑", "環湖柏油與木棧道",
         [[23.4684, 120.4844], [23.4755, 120.4945], [23.4644, 120.5124], [23.4578, 120.4922], [23.4684, 120.4844]]),
        ("trail-tainan-anping", "台南安平運河－漁光島海堤慢跑線", "Tainan Anping Canal & Yuguang Run", "running", 11.5, 10, "平緩全年齡", "水岸綠廊與沙灘木道",
         [[22.9965, 120.1932], [22.9978, 120.1755], [22.9962, 120.1585], [22.9835, 120.1562]]),
        ("trail-loveriver", "高雄愛河蓮池潭綠園道慢跑徑", "Kaohsiung Love River & Lotus Pond Trail", "running", 13.6, 20, "平緩全年齡", "市區水岸綠廊",
         [[22.6194, 120.2896], [22.6344, 120.2884], [22.6544, 120.2964], [22.6784, 120.2954]]),
        ("trail-dapeng-bike", "屏東大鵬灣環灣跨海橋單車道", "Pingtung Dapeng Bay Bikeway", "cycling", 16.4, 25, "入門海景", "專屬環潟湖自行車道",
         [[22.4562, 120.4645], [22.4418, 120.4712], [22.4472, 120.4915], [22.4638, 120.4864], [22.4562, 120.4645]]),
        ("trail-yilan-dongshan", "宜蘭冬山河親水公園－傳藝中心單車道", "Yilan Dongshan River Bikeway", "cycling", 12.6, 10, "平緩親子", "河畔專用自行車綠帶",
         [[24.6348, 121.7924], [24.6512, 121.8028], [24.6732, 121.8154], [24.6854, 121.8258]]),
        ("trail-chishingtan", "花蓮兩潭自行車道 (七星潭－太平洋公園)", "Hualien Two-Bay Coastal Bikeway", "cycling", 19.8, 55, "入門海景", "太平洋濱海專用單車道",
         [[24.0284, 121.6284], [24.0064, 121.6354], [23.9884, 121.6254], [23.9714, 121.6134], [23.9524, 121.5924]]),
        ("trail-taitung-forest", "台東山海鐵馬道 (森林公園－琵琶湖－鐵花村)", "Taitung Mountain-Sea Bikeway", "cycling", 21.0, 45, "平緩全年齡", "森林林蔭與舊鐵道綠廊",
         [[22.7512, 121.1474], [22.7628, 121.1585], [22.7712, 121.1642], [22.7748, 121.1325], [22.7512, 121.1474]]),
        ("trail-chishang", "池上伯朗大道金城武樹環線", "Chishang Mr. Brown Avenue Loop", "cycling", 11.4, 30, "平緩全年齡", "縱谷無電線桿稻田農路",
         [[23.1244, 121.2194], [23.1054, 121.2164], [23.0954, 121.2104], [23.0974, 121.2244], [23.1164, 121.2244], [23.1244, 121.2194]]),
        ("trail-penghu-xiyu", "澎湖菊島跨海線自行車道 (白沙－西嶼漁翁島)", "Penghu Archipelago Bikeway", "cycling", 22.4, 90, "海風視野", "跨海大橋與澎203縣道",
         [[23.6584, 119.5642], [23.6437, 119.5427], [23.6195, 119.5142], [23.5882, 119.4935]]),
        ("trail-xiangshan", "台北象山－拇指山－九五峰縱走", "Xiangshan & Nangang Ridge Trail", "hiking", 6.2, 340, "中級", "花崗岩階梯與稜線土徑",
         [[25.0274, 121.5764], [25.0264, 121.5824], [25.0294, 121.5914], [25.0344, 121.5984]]),
        ("trail-qixing", "陽明山七星山主東峰登頂 (小油坑－冷水坑)", "Mt. Qixing Summit Traverse", "hiking", 5.1, 410, "中級", "火山岩階與箭竹林步道",
         [[25.1764, 121.5474], [25.1708, 121.5534], [25.1684, 121.5584], [25.1664, 121.5644]]),
    ]
    for tid, zh, en, cat, dist, elev, diff, surf, pts in curated:
        if zh not in seen:
            trails.insert(0, {
                "id": tid, "zh": zh, "en": en, "cat": cat,
                "distKm": dist, "elevGainM": elev, "difficulty": diff,
                "surfaceZh": surf, "line": pts,
            })

    with open(OUT_TRAILS, "w", encoding="utf-8") as f:
        json.dump({"generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "count": min(48, len(trails)), "trails": trails[:48]}, f, ensure_ascii=False, separators=(",", ":"))
    print(f"Wrote {min(48, len(trails))} trails -> {OUT_TRAILS} ({os.path.getsize(OUT_TRAILS):,} bytes)")


def build_ferries(raw_objs):
    # Extract OSM ferry LineStrings to match real marine alignments where available
    osm_ferries = []
    for o in raw_objs:
        g = o.get("geometry") or {}
        if g.get("type") == "LineString" and (o.get("properties") or {}).get("route") == "ferry":
            nm = str((o.get("properties") or {}).get("name", "")).strip()
            pts = [[round(c[1], 5), round(c[0], 5)] for c in g.get("coordinates", [])]
            if len(pts) >= 2:
                dist = sum(haversine_km(pts[i], pts[i + 1]) for i in range(len(pts) - 1))
                osm_ferries.append((nm, pts, dist))

    def match_osm(kws, fallback_pts):
        best_pts = None
        best_dist = -1.0
        for kw in kws:
            for nm, pts, dist in osm_ferries:
                if re.search(kw, nm) and dist > best_dist:
                    best_dist = dist
                    best_pts = pts
            if best_pts is not None:
                return dp_simplify(best_pts, 0.0005)
        return fallback_pts

    specs = [
        ("ferry-donggang-liuqiu", "東港 ⇄ 小琉球", "東港碼頭 ⇄ 小琉球白沙尾", "Donggang ⇄ Xiaoliuqiu", 25, 230, "東琉線聯營/泰富/藍白", ["東港 - 白沙尾", "東港.*小琉球"],
         [[22.4634, 120.4434], [22.418, 120.412], [22.3544, 120.3824]]),
        ("ferry-budai-penghu", "布袋 ⇄ 澎湖馬公", "嘉義布袋港 ⇄ 澎湖馬公港", "Budai ⇄ Penghu Magong", 85, 1000, "凱旋/滿天星/太吉之星", ["布袋.*澎湖", "布袋.*馬公"],
         [[23.3804, 120.1464], [23.465, 119.86], [23.5624, 119.5664]]),
        ("ferry-kaohsiung-penghu", "高雄 ⇄ 澎湖輪", "高雄港旅運 ⇄ 澎湖馬公港", "Kaohsiung ⇄ Penghu Ferry", 270, 860, "台灣航業 澎湖輪", ["高雄.*馬公"],
         [[22.6164, 120.2684], [22.88, 119.95], [23.25, 119.72], [23.5624, 119.5664]]),
        ("ferry-magong-qimei", "馬公 ⇄ 望安七美", "澎湖馬公港 ⇄ 望安 ⇄ 七美", "Magong ⇄ Wangan / Qimei", 90, 430, "南海之星 / 民營南海快艇", ["馬公.*望安.*七美"],
         [[23.5624, 119.5664], [23.356, 119.503], [23.204, 119.423]]),
        ("ferry-fugang-green", "富岡 ⇄ 綠島", "台東富岡漁港 ⇄ 綠島南寮", "Fugang ⇄ Green Island", 50, 560, "凱旋/天王星/綠島之星", ["富崗 - 綠島", "富岡.*綠島"],
         [[22.7914, 121.1924], [22.735, 121.33], [22.6654, 121.4714]]),
        ("ferry-fugang-orchid", "富岡 ⇄ 蘭嶼", "台東富岡漁港 ⇄ 蘭嶼開元港", "Fugang ⇄ Orchid Island", 140, 1200, "恆星/綠島之星", ["臺東-蘭嶼", "富岡.*蘭嶼"],
         [[22.7914, 121.1924], [22.42, 121.35], [22.0544, 121.5094]]),
        ("ferry-houbihu-orchid", "後壁湖 ⇄ 蘭嶼", "墾丁後壁湖 ⇄ 蘭嶼開元港", "Houbihu ⇄ Orchid Island", 130, 1200, "金星/綠島之星", ["後壁湖"],
         [[21.9444, 120.7454], [21.98, 121.12], [22.0544, 121.5094]]),
        ("ferry-keelung-matsu", "基隆 ⇄ 馬祖", "基隆港西岸 ⇄ 馬祖福澳/東引", "Keelung ⇄ Matsu Nangan", 480, 1100, "新臺馬輪 / 臺馬之星", ["基隆－馬祖", "基隆.*馬祖"],
         [[25.1342, 121.7442], [25.65, 120.85], [26.1614, 119.9444]]),
        ("ferry-matsu-beigan", "南竿 ⇄ 北竿", "馬祖南竿福澳 ⇄ 北竿白沙", "Nangan ⇄ Beigan", 15, 160, "南北海運交通船", ["^北竿 - 南竿$", "南竿 - 北竿"],
         [[26.1614, 119.9444], [26.192, 119.958], [26.2124, 119.9724]]),
        ("ferry-nangan-juguang", "南竿 ⇄ 東莒西莒", "馬祖南竿福澳 ⇄ 西莒青帆 ⇄ 東莒猛澳", "Nangan ⇄ Juguang", 50, 250, "連江縣交旅局交通船", ["南竿 - 西莒 - 東莒", "西莒 - 東莒"],
         [[26.1614, 119.9444], [25.975, 119.943], [25.961, 119.969]]),
        ("ferry-kinmen-xiamen", "金門小三通", "金門水頭碼頭 ⇄ 廈門五通", "Kinmen Shuitou ⇄ Xiamen", 30, 650, "金廈航線聯營", ["廈門五通", "小三通"],
         [[24.4154, 118.2884], [24.46, 118.23], [24.518, 118.192]]),
        ("ferry-gushan-cijin", "鼓山 ⇄ 旗津渡輪", "高雄鼓山輪渡站 ⇄ 旗津", "Gushan ⇄ Cijin Ferry", 8, 30, "高雄市輪船公司", ["鼓山-旗津"],
         [[22.6194, 120.2698], [22.6144, 120.2684]]),
        ("ferry-tamsui-bali", "淡水 ⇄ 八里渡輪", "淡水老街渡船頭 ⇄ 八里左岸", "Tamsui ⇄ Bali Ferry", 10, 34, "順風/台北航運", ["淡水客船 - 八里左岸", "淡水渡船頭 - 八里"],
         [[25.1694, 121.4414], [25.1604, 121.4344]]),
    ]

    routes = []
    for fid, short_zh, zh, en, dur, fare, op, kws, fb in specs:
        pts = match_osm(kws, fb)
        dist = sum(haversine_km(pts[i], pts[i + 1]) for i in range(len(pts) - 1))
        routes.append({
            "id": fid, "shortZh": short_zh, "zh": zh, "en": en,
            "durationMin": dur, "fareNt": fare, "operatorZh": op,
            "distKm": round(dist, 1), "line": pts,
        })

    with open(OUT_FERRIES, "w", encoding="utf-8") as f:
        json.dump({"generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "count": len(routes), "routes": routes}, f, ensure_ascii=False, separators=(",", ":"))
    print(f"Wrote {len(routes)} ferry routes -> {OUT_FERRIES} ({os.path.getsize(OUT_FERRIES):,} bytes)")


def main():
    raw_objs = []
    with open(NATURE_PATH, "r", encoding="utf-8") as f:
        for ln in f:
            ln = ln.lstrip("\x1e").strip()
            if ln:
                raw_objs.append(json.loads(ln))
    build_protected_areas(raw_objs)
    build_trails(raw_objs)
    build_ferries(raw_objs)


if __name__ == "__main__":
    main()
