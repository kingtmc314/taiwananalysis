#!/usr/bin/env python3
"""Build ALL 54 Taiwan highway, expressway, tunnel & bridge corridors strictly from real OSM ways."""

import json
import math
import os
import re
import time

ROADS_PATH = "/tmp/tw-roads.geojsonseq"
OUT_PATH = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "public",
    "data",
    "tw-highway-segments.json",
)
HIGHWAYS_JS_PATH = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "src",
    "data",
    "twHighwaysData.js",
)


def haversine_km(a, b):
    R = 6371.0
    la1, lo1 = math.radians(a[0]), math.radians(a[1])
    la2, lo2 = math.radians(b[0]), math.radians(b[1])
    x = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * R * math.asin(math.sqrt(min(1.0, x)))


def dp_simplify(pts, tol=0.000045):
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


def subdivide_chords(pts, max_step_m=220.0):
    """Subdivide straight simplified chords so every vertex step stays <= max_step_m."""
    if len(pts) < 2:
        return pts
    out = [pts[0]]
    for i in range(1, len(pts)):
        a = out[-1]
        b = pts[i]
        d_m = haversine_km(a, b) * 1000.0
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


def merge_ways(ways):
    """Merge connected LineStrings sharing exact 5-decimal endpoints."""
    pool = [[[round(p[0], 5), round(p[1], 5)] for p in w] for w in ways if len(w) >= 2]
    if not pool:
        return []
    merged = []
    used = [False] * len(pool)

    # Index endpoints -> list of (way_idx, is_start)
    ep_map = {}
    for idx, w in enumerate(pool):
        ep_map.setdefault(tuple(w[0]), []).append((idx, True))
        ep_map.setdefault(tuple(w[-1]), []).append((idx, False))

    for i in range(len(pool)):
        if used[i]:
            continue
        used[i] = True
        chain = list(pool[i])

        # Extend forward from chain[-1]
        while True:
            tail = tuple(chain[-1])
            nxt_hit = None
            for cand_idx, is_start in ep_map.get(tail, []):
                if not used[cand_idx]:
                    nxt_hit = (cand_idx, is_start)
                    break
            if not nxt_hit:
                break
            cidx, is_start = nxt_hit
            used[cidx] = True
            seg = pool[cidx] if is_start else list(reversed(pool[cidx]))
            chain.extend(seg[1:])

        # Extend backward from chain[0]
        while True:
            head = tuple(chain[0])
            nxt_hit = None
            for cand_idx, is_start in ep_map.get(head, []):
                if not used[cand_idx]:
                    nxt_hit = (cand_idx, is_start)
                    break
            if not nxt_hit:
                break
            cidx, is_start = nxt_hit
            used[cidx] = True
            seg = list(reversed(pool[cidx])) if is_start else pool[cidx]
            chain = seg[:-1] + chain

        simp = dp_simplify(chain, 0.000045)
        if len(simp) >= 2:
            merged.append(subdivide_chords(simp, 220.0))
    return merged


# Corridor definitions matching src/data/twHighwaysData.js 1:1
# (id, routeNum, cat, zh, en, matcher_fn)
def in_box(pts, lat_lo=-90, lat_hi=90, lng_lo=-180, lng_hi=180):
    mid = pts[len(pts) // 2]
    return lat_lo <= mid[0] <= lat_hi and lng_lo <= mid[1] <= lng_hi


CORRIDOR_SPECS = [
    # 國道1號 (10)
    ("n1-keelung-wudu", "國道1號", "freeway", "國道1號 基隆－五堵", "Freeway 1 Keelung–Wudu",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "1" and in_box(pts, 25.084, 25.15, 121.68, 121.76)),
    ("n1-wudu-yuanshan", "國道1號", "freeway", "國道1號 汐止－圓山", "Freeway 1 Xizhi–Yuanshan",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "1" and in_box(pts, 25.055, 25.095, 121.525, 121.696)),
    ("n1-yuanshan-taishan", "國道1號", "freeway", "國道1號 圓山－五股泰山", "Freeway 1 Yuanshan–Wugu–Taishan",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "1" and in_box(pts, 25.055, 25.090, 121.413, 121.526)),
    ("n1-linkou-jct", "國道1號", "freeway", "國道1號 林口－桃園機場系統", "Freeway 1 Linkou–Airport JCT",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "1" and in_box(pts, 25.018, 25.080, 121.258, 121.414)),
    ("n1-zhongli-yangmei", "國道1號", "freeway", "國道1號 中壢－楊梅", "Freeway 1 Zhongli–Yangmei",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "1" and in_box(pts, 24.909, 25.019, 121.148, 121.262)),
    ("n1-hukou-hsinchu", "國道1號", "freeway", "國道1號 湖口－新竹竹科", "Freeway 1 Hukou–Hsinchu Science Park",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "1" and in_box(pts, 24.780, 24.910, 120.95, 121.155)),
    ("n1-toufen-sanyi", "國道1號", "freeway", "國道1號 頭份－苗栗－三義", "Freeway 1 Toufen–Miaoli–Sanyi",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "1" and in_box(pts, 24.405, 24.781, 120.70, 121.02)),
    ("n1-fengyuan-changhua", "國道1號", "freeway", "國道1號 豐原－台中－彰化", "Freeway 1 Fengyuan–Taichung–Changhua",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "1" and in_box(pts, 24.070, 24.406, 120.48, 120.80)),
    ("n1-yuanlin-chiayi", "國道1號", "freeway", "國道1號 員林－西螺－嘉義", "Freeway 1 Yuanlin–Xiluo–Chiayi",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "1" and in_box(pts, 23.480, 24.071, 120.38, 120.56)),
    ("n1-tainan-kaohsiung", "國道1號", "freeway", "國道1號 台南－高雄小港", "Freeway 1 Tainan–Kaohsiung",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "1" and in_box(pts, 22.54, 23.481, 120.20, 120.43)),

    # 國道2號 (2)
    ("n2-tpe-airport", "國道2號", "freeway", "國道2號 桃園機場－機場系統", "Freeway 2 Taoyuan Airport–JCT",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "2" and in_box(pts, 25.00, 25.10, 121.20, 121.260)),
    ("n2-taoyuan-yingge", "國道2號", "freeway", "國道2號 南桃園－鶯歌系統", "Freeway 2 Taoyuan–Yingge JCT",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "2" and in_box(pts, 24.93, 25.04, 121.258, 121.36)),

    # 國道3號 (9)
    ("n3-jijin-xizhi", "國道3號", "freeway", "國道3號 基金－瑪東－汐止", "Freeway 3 Jijin–Madong–Xizhi",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "3" and in_box(pts, 25.068, 25.17, 121.62, 121.75)),
    ("n3-nangang-muzha", "國道3號", "freeway", "國道3號 南港－木柵", "Freeway 3 Nangang–Muzha",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "3" and in_box(pts, 25.003, 25.069, 121.57, 121.66)),
    ("n3-ankeng-tucheng", "國道3號", "freeway", "國道3號 安坑－中和－土城", "Freeway 3 Ankeng–Zhonghe–Tucheng",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "3" and in_box(pts, 24.960, 25.004, 121.425, 121.595)),
    ("n3-sanxia-longtan", "國道3號", "freeway", "國道3號 三峽－鶯歌－龍潭", "Freeway 3 Sanxia–Yingge–Longtan",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "3" and in_box(pts, 24.855, 24.965, 121.215, 121.426)),
    ("n3-guanxi-xiangshan", "國道3號", "freeway", "國道3號 關西－竹林－香山", "Freeway 3 Guanxi–Zhulin–Xiangshan",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "3" and in_box(pts, 24.738, 24.856, 120.88, 121.225)),
    ("n3-houlong-dajia", "國道3號", "freeway", "國道3號 後龍－通霄－大甲", "Freeway 3 Houlong–Tongxiao–Dajia",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "3" and in_box(pts, 24.335, 24.739, 120.58, 120.92)),
    ("n3-qingshui-wufeng", "國道3號", "freeway", "國道3號 清水－快官－霧峰", "Freeway 3 Qingshui–Kuaiguan–Wufeng",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "3" and in_box(pts, 24.050, 24.336, 120.53, 120.72)),
    ("n3-caotun-douliu", "國道3號", "freeway", "國道3號 草屯－名間－斗六", "Freeway 3 Caotun–Mingjian–Douliu",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "3" and in_box(pts, 23.702, 24.051, 120.55, 120.75)),
    ("n3-gukeng-linbian", "國道3號", "freeway", "國道3號 古坑－關廟－林邊", "Freeway 3 Gukeng–Guanmiao–Linbian",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "3" and in_box(pts, 22.40, 23.703, 120.30, 120.62)),

    # 國道4/5/6/8/10 (7)
    ("n4-qingshui-tanzi", "國道4號", "freeway", "國道4號 清水－豐原－潭子", "Freeway 4 Qingshui–Fengyuan–Tanzi",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "4"),
    ("n5-nangang-pinglin", "國道5號", "freeway", "國道5號 南港－石碇－坪林", "Freeway 5 Nangang–Shiding–Pinglin",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "5" and "雪山隧道" not in nm and in_box(pts, 24.92, 25.05, 121.60, 121.716)),
    ("n5-xueshan-tunnel", "國道5號", "tunnel", "雪山隧道 (國道5號 坪林－頭城 12.9km)", "Xueshan Tunnel (Freeway 5)",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "5" and "雪山隧道" in nm),
    ("n5-toucheng-suao", "國道5號", "freeway", "國道5號 頭城－宜蘭－羅東－蘇澳", "Freeway 5 Toucheng–Yilan–Suao",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "5" and "雪山隧道" not in nm and in_box(pts, 24.58, 24.87, 121.74, 121.86)),
    ("n6-wufeng-puli", "國道6號", "freeway", "國道6號 霧峰－國姓隧道群－埔里", "Freeway 6 Wufeng–Guoxing–Puli",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "6"),
    ("n8-tainan-xinhua", "國道8號", "freeway", "國道8號 台南安南－新市－新化", "Freeway 8 Annan–Xinshi–Xinhua",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "8"),
    ("n10-zuoying-qishan", "國道10號", "freeway", "國道10號 左營－燕巢－旗山", "Freeway 10 Zuoying–Yanchao–Qishan",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "10"),

    # 省道快速公路 (13)
    ("t61-north", "台61線", "expressway", "台61線 西濱快速北段 (八里－香山)", "Prov. 61 West Coast Expwy North",
     lambda hw, ref, nm, pts: hw in ("trunk", "primary") and ref == "61" and in_box(pts, 24.72, 25.18, 120.85, 121.45)),
    ("t61-central", "台61線", "expressway", "台61線 西濱快速中段 (通霄－鹿港－東石)", "Prov. 61 West Coast Expwy Central",
     lambda hw, ref, nm, pts: hw in ("trunk", "primary") and ref == "61" and in_box(pts, 23.43, 24.60, 120.12, 120.72)),
    ("t61-south", "台61線", "expressway", "台61線 西濱快速南段 (布袋－七股)", "Prov. 61 West Coast Expwy South",
     lambda hw, ref, nm, pts: hw in ("trunk", "primary") and ref == "61" and in_box(pts, 23.02, 23.431, 120.02, 120.22)),
    ("t62-wanrui", "台62線", "expressway", "台62線 萬瑞快速公路 (萬里－瑞芳)", "Prov. 62 Wanli–Ruifang Expwy",
     lambda hw, ref, nm, pts: hw == "trunk" and ref == "62"),
    ("t64-bali-xindian", "台64線", "expressway", "台64線 八里－三重－中和－新店", "Prov. 64 Bali–Zhonghe–Xindian Expwy",
     lambda hw, ref, nm, pts: hw == "trunk" and ref == "64"),
    ("t65-wugu-tucheng", "台65線", "expressway", "台65線 五股－新莊－板橋－土城", "Prov. 65 Wugu–Banqiao–Tucheng Expwy",
     lambda hw, ref, nm, pts: hw == "trunk" and ref == "65"),
    ("t66-guanyin-daxi", "台66線", "expressway", "台66線 觀音－平鎮－大溪", "Prov. 66 Guanyin–Pingzhen–Daxi Expwy",
     lambda hw, ref, nm, pts: hw == "trunk" and ref == "66"),
    ("t68-nanliao-zhudong", "台68線", "expressway", "台68線 南寮－竹北－竹東", "Prov. 68 Nanliao–Zhudong Expwy",
     lambda hw, ref, nm, pts: hw == "trunk" and ref == "68"),
    ("t74-taichung-north", "台74線", "expressway", "台74線 台中快官－潭子－太原", "Prov. 74 Taichung Ring North",
     lambda hw, ref, nm, pts: hw == "trunk" and ref == "74" and (in_box(pts, 24.158, 24.24, 120.56, 120.76) or in_box(pts, 24.08, 24.16, 120.56, 120.66))),
    ("t74-taichung-south", "台74線", "expressway", "台74線 台中太原－大里－霧峰", "Prov. 74 Taichung Ring South",
     lambda hw, ref, nm, pts: hw == "trunk" and ref == "74" and in_box(pts, 24.04, 24.159, 120.661, 120.76)),
    ("t76-baguashan-tunnel", "台76線", "tunnel", "台76線 八卦山隧道 & 員林東西向", "Baguashan Tunnel (Prov. 76)",
     lambda hw, ref, nm, pts: hw == "trunk" and ref == "76"),
    ("t86-tainan-guanmiao", "台86線", "expressway", "台86線 台南黃金海岸－歸仁－關廟", "Prov. 86 Tainan–Guanmiao Expwy",
     lambda hw, ref, nm, pts: hw == "trunk" and ref == "86"),
    ("t88-kaohsiung-chaozhou", "台88線", "expressway", "台88線 高雄五甲－大寮－潮州", "Prov. 88 Kaohsiung–Chaozhou Expwy",
     lambda hw, ref, nm, pts: hw == "trunk" and ref == "88"),

    # 山海省道、隧道與跨海大橋 (13)
    ("t9-suhua-gai", "台9線 蘇花改", "tunnel", "台9線 蘇花改 (東澳/觀音/谷風/中仁隧道)", "Suhua Highway Improvement (Prov. 9)",
     lambda hw, ref, nm, pts: hw in ("trunk", "primary") and ref == "9" and in_box(pts, 24.13, 24.615, 121.60, 121.90)),
    ("t9-huadong-valley", "台9線 縱谷", "scenic", "台9線 花東縱谷幹線 (花蓮－玉里－台東)", "Huadong Valley Corridor (Prov. 9)",
     lambda hw, ref, nm, pts: hw in ("trunk", "primary") and ref == "9" and in_box(pts, 22.74, 24.02, 121.08, 121.66)),
    ("t9-nanhui-caopu", "台9線 南迴改", "tunnel", "台9線 南迴改 & 草埔森永隧道 (太麻里－楓港)", "South-Link Tunnel & Hwy (Prov. 9)",
     lambda hw, ref, nm, pts: hw in ("trunk", "primary") and ref == "9" and in_box(pts, 22.17, 22.741, 120.66, 121.15)),
    ("t11-east-coast", "台11線", "scenic", "台11線 花東海岸公路 (花蓮－成功－台東)", "East Coast Highway (Prov. 11)",
     lambda hw, ref, nm, pts: hw in ("trunk", "primary") and ref == "11" and in_box(pts, 22.70, 24.02, 121.10, 121.66)),
    ("t8-taroko-gorge", "台8線 中橫", "scenic", "台8線 中橫公路太魯閣段 (太魯閣－天祥－大禹嶺)", "Central Cross-Island Hwy (Taroko)",
     lambda hw, ref, nm, pts: hw in ("primary", "secondary") and ref == "8" and in_box(pts, 24.10, 24.25, 121.28, 121.66)),
    ("t14a-hehuanshan", "台14甲線", "scenic", "台14甲線 合歡山武嶺景觀公路 (清境－武嶺－大禹嶺)", "Hehuanshan Wuling Alpine Hwy (Prov. 14A)",
     lambda hw, ref, nm, pts: hw in ("primary", "secondary") and ref in ("14甲", "台14甲")),
    ("t2-north-coast", "台2線", "scenic", "台2線 北海岸暨東北角 (淡水－金山－基隆－福隆)", "North & NE Coast Hwy (Prov. 2)",
     lambda hw, ref, nm, pts: hw in ("trunk", "primary") and ref == "2" and in_box(pts, 24.98, 25.32, 121.42, 122.02)),
    ("t26-kenting", "台26線", "scenic", "台26線 屏東楓港－恆春－墾丁南灣", "Kenting Peninsula Hwy (Prov. 26)",
     lambda hw, ref, nm, pts: hw in ("primary", "secondary") and ref == "26"),
    ("bridge-guandu", "台15線 關渡橋", "bridge", "關渡大橋 (淡水河口八里－關渡)", "Guandu Bridge",
     lambda hw, ref, nm, pts: "關渡大橋" in nm),
    ("bridge-kaoping", "國3 斜張橋", "bridge", "高屏溪斜張橋 (國道3號 嶺口－九如)", "Kaoping Cable-Stayed Bridge",
     lambda hw, ref, nm, pts: hw == "motorway" and ref == "3" and "斜張橋" in nm),
    ("bridge-xiluo", "台1線 西螺橋", "bridge", "西螺大橋 & 濁水溪走廊 (彰化溪州－雲林西螺)", "Xiluo Bridge Corridor",
     lambda hw, ref, nm, pts: "西螺大橋" in nm),
    ("bridge-penghu", "縣203 跨海大橋", "bridge", "澎湖跨海大橋 (白沙－西嶼 2.49km)", "Penghu Cross-Sea Bridge",
     lambda hw, ref, nm, pts: "澎湖跨海大橋" in nm),
    ("bridge-kinmen", "金門大橋", "bridge", "金門大橋 (金寧湖下－烈嶼后頭 5.4km)", "Kinmen Bridge",
     lambda hw, ref, nm, pts: "金門大橋" in nm),
]


def main():
    buckets = {spec[0]: [] for spec in CORRIDOR_SPECS}
    with open(ROADS_PATH, "r", encoding="utf-8") as f:
        for line in f:
            line = line.lstrip("\x1e").strip()
            if not line:
                continue
            obj = json.loads(line)
            geom = obj.get("geometry") or {}
            gtype = geom.get("type")
            if gtype == "LineString":
                coord_lists = [geom.get("coordinates") or []]
            elif gtype == "MultiLineString":
                coord_lists = geom.get("coordinates") or []
            else:
                continue
            p = obj.get("properties") or {}
            hw = p.get("highway", "")
            if not hw or "_link" in hw or hw in ("construction", "proposed", "service"):
                continue
            ref = str(p.get("ref", "")).strip()
            nm = str(p.get("name", "")).strip()
            for coords in coord_lists:
                if len(coords) < 2:
                    continue
                pts = [[c[1], c[0]] for c in coords]
                for cid, _, _, _, _, fn in CORRIDOR_SPECS:
                    if fn(hw, ref, nm, pts):
                        buckets[cid].append(pts)

    segments = []
    center_updates = {}
    for cid, rnum, cat, zh, en, _ in CORRIDOR_SPECS:
        raw_ways = buckets[cid]
        merged_lines = merge_ways(raw_ways)
        if not merged_lines:
            raise RuntimeError(f"No OSM ways matched for corridor: {cid}")

        # Keep longest line's midpoint for updating twHighwaysData.js
        longest = max(merged_lines, key=lambda ln: sum(haversine_km(ln[i], ln[i + 1]) for i in range(len(ln) - 1)))
        mid_pt = longest[len(longest) // 2]
        center_updates[cid] = mid_pt
        pt_count = sum(len(ln) for ln in merged_lines)
        total_km = sum(
            sum(haversine_km(ln[i], ln[i + 1]) for i in range(len(ln) - 1))
            for ln in merged_lines
        )

        segments.append(
            {
                "id": cid,
                "routeNum": rnum,
                "cat": cat,
                "zh": zh,
                "en": en,
                "lineCount": len(merged_lines),
                "pointCount": pt_count,
                "lines": merged_lines,
            }
        )
        print(f"  {cid:24s} rawWays={len(raw_ways):4d} mergedLines={len(merged_lines):3d} pts={pt_count:4d} totalDeckKm={total_km:6.1f}")

    payload = {
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "source": "OpenStreetMap Taiwan (Geofabrik)",
        "count": len(segments),
        "osmAligned": len(segments),
        "totalLines": sum(s["lineCount"] for s in segments),
        "segments": segments,
    }
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
    print(f"Wrote {len(segments)} OSM-aligned highway segments ({payload['totalLines']} polylines) -> {OUT_PATH} ({os.path.getsize(OUT_PATH):,} bytes)")

    # Sync shifted corridor lat/lng midpoints into src/data/twHighwaysData.js
    with open(HIGHWAYS_JS_PATH, "r", encoding="utf-8") as f:
        js = f.read()
    updated = 0
    for cid, (mlat, mlng) in center_updates.items():
        pat = re.compile(rf"(\{{\s*id:\s*'{re.escape(cid)}'[^}}]*?\blat:\s*)([0-9.-]+)(,\s*lng:\s*)([0-9.-]+)")
        m = pat.search(js)
        if m:
            old_lat, old_lng = float(m.group(2)), float(m.group(4))
            if haversine_km([old_lat, old_lng], [mlat, mlng]) > 0.4:
                js = pat.sub(rf"\g<1>{mlat:.4f}\g<3>{mlng:.4f}", js, count=1)
                updated += 1
    with open(HIGHWAYS_JS_PATH, "w", encoding="utf-8") as f:
        f.write(js)
    print(f"Synced {updated} shifted highway pin centers in {HIGHWAYS_JS_PATH}")


if __name__ == "__main__":
    main()
