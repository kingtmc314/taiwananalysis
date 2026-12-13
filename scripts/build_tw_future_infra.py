#!/usr/bin/env python3
"""
Build public/data/tw-future-infra.json from:
  1. Geofabrik Taiwan OSM extract (/tmp/tw-cp-ways.geojsonseq + /tmp/tw-cp-extra.geojsonseq)
     covering ALL railway=construction, railway=proposed, highway=construction, highway=proposed,
     and prefixed proposed:railway=light_rail / construction:railway=* ways across Taiwan.
  2. Real-track / real-highway geometry slicing from public/data/tw-rail-tracks.json and
     public/data/tw-highway-segments.json for major undergrounding, elevation, double-tracking,
     and freeway widening projects along existing corridors.
  3. Curated authoritative December 2026 official MOTC / Railway Bureau / Freeway Bureau /
     Highway Bureau / Metro Bureau corridors not yet digitized in OSM.

Output strictly organizes all data into 4 categories:
  - rail_construction  (興建中鐵路)
  - rail_planned       (規劃中鐵路)
  - road_construction  (興建中道路)
  - road_planned       (規劃中道路)
"""

import json
import math
import os
import re
from collections import defaultdict
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_PATH = os.path.join(ROOT, "public", "data", "tw-future-infra.json")
RAIL_TRACKS_PATH = os.path.join(ROOT, "public", "data", "tw-rail-tracks.json")
HW_SEGS_PATH = os.path.join(ROOT, "public", "data", "tw-highway-segments.json")
OSM_WAYS_PATH = "/tmp/tw-cp-ways.geojsonseq"
OSM_EXTRA_PATH = "/tmp/tw-cp-extra.geojsonseq"

# Taiwan bounds (including Penghu, Kinmen, Matsu, Green Island, Orchid Island)
def in_tw_bounds(lat, lng):
    return 21.7 <= lat <= 26.5 and 118.0 <= lng <= 122.4


def haversine_km(p1, p2):
    lat1, lng1 = math.radians(p1[0]), math.radians(p1[1])
    lat2, lng2 = math.radians(p2[0]), math.radians(p2[1])
    dlat = lat2 - lat1
    dlng = lng2 - lng1
    a = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlng / 2) ** 2
    return 6371.0 * 2 * math.asin(min(1.0, math.sqrt(a)))


def polyline_km(pts):
    if len(pts) < 2:
        return 0.0
    return sum(haversine_km(pts[i], pts[i + 1]) for i in range(len(pts) - 1))


def dp_simplify(pts, tol):
    if len(pts) <= 2:
        return pts
    start, end = pts[0], pts[-1]
    dx = end[1] - start[1]
    dy = end[0] - start[0]
    denom = math.hypot(dx, dy)
    max_d = -1.0
    max_i = 0
    for i in range(1, len(pts) - 1):
        if denom == 0:
            d = math.hypot(pts[i][0] - start[0], pts[i][1] - start[1])
        else:
            d = abs(dy * pts[i][1] - dx * pts[i][0] + end[1] * start[0] - end[0] * start[1]) / denom
        if d > max_d:
            max_d = d
            max_i = i
    if max_d > tol:
        left = dp_simplify(pts[: max_i + 1], tol)
        right = dp_simplify(pts[max_i:], tol)
        return left[:-1] + right
    return [start, end]


def round_line(pts, digits=5):
    out = []
    for p in pts:
        la = round(float(p[0]), digits)
        ln = round(float(p[1]), digits)
        if not out or out[-1][0] != la or out[-1][1] != ln:
            out.append([la, ln])
    return out


def catmull_rom_smooth(pts, max_step_km=0.45):
    """Densify curated waypoint corridors smoothly without sharp polygonal kinks."""
    if len(pts) < 2:
        return pts
    out = [pts[0]]
    for i in range(len(pts) - 1):
        p0 = pts[max(0, i - 1)]
        p1 = pts[i]
        p2 = pts[i + 1]
        p3 = pts[min(len(pts) - 1, i + 2)]
        dist = haversine_km(p1, p2)
        steps = max(1, int(math.ceil(dist / max_step_km)))
        for s in range(1, steps + 1):
            t = s / steps
            t2 = t * t
            t3 = t2 * t
            lat = 0.5 * (
                (2 * p1[0])
                + (-p0[0] + p2[0]) * t
                + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2
                + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3
            )
            lng = 0.5 * (
                (2 * p1[1])
                + (-p0[1] + p2[1]) * t
                + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2
                + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3
            )
            out.append([lat, lng])
    return round_line(dp_simplify(out, 0.00008))


def merge_connected_lines(lines, snap_deg=0.00018):
    """Greedy endpoint stitching to reduce segment fragmentation while preserving topology."""
    segs = [list(ln) for ln in lines if len(ln) >= 2]
    if len(segs) <= 1:
        return segs

    def close(a, b):
        return abs(a[0] - b[0]) <= snap_deg and abs(a[1] - b[1]) <= snap_deg

    merged = []
    used = [False] * len(segs)
    for i in range(len(segs)):
        if used[i]:
            continue
        used[i] = True
        chain = list(segs[i])
        changed = True
        while changed:
            changed = False
            for j in range(len(segs)):
                if used[j]:
                    continue
                s = segs[j]
                if close(chain[-1], s[0]):
                    chain.extend(s[1:])
                    used[j] = True
                    changed = True
                elif close(chain[-1], s[-1]):
                    chain.extend(reversed(s[:-1]))
                    used[j] = True
                    changed = True
                elif close(chain[0], s[-1]):
                    chain = s[:-1] + chain
                    used[j] = True
                    changed = True
                elif close(chain[0], s[0]):
                    chain = list(reversed(s[1:])) + chain
                    used[j] = True
                    changed = True
        merged.append(chain)
    return merged


def slice_track_between(lines, start_pt, end_pt):
    """Slice real OSM rail/highway polylines closest to start_pt and end_pt."""
    best = None
    best_score = float("inf")
    for ln in lines:
        if len(ln) < 2:
            continue
        i1 = min(range(len(ln)), key=lambda i: haversine_km(ln[i], start_pt))
        i2 = min(range(len(ln)), key=lambda i: haversine_km(ln[i], end_pt))
        d1 = haversine_km(ln[i1], start_pt)
        d2 = haversine_km(ln[i2], end_pt)
        score = d1 + d2
        if score < best_score and abs(i2 - i1) >= 1:
            best_score = score
            lo, hi = (i1, i2) if i1 < i2 else (i2, i1)
            seg = ln[lo : hi + 1]
            if i1 > i2:
                seg = list(reversed(seg))
            best = seg
    if best is None:
        return []
    return [round_line(dp_simplify(best, 0.00009))]


def load_geojsonseq(path):
    feats = []
    if not os.path.exists(path):
        return feats
    with open(path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            if line[0] == "\x1e":
                line = line[1:]
            try:
                ft = json.loads(line)
                if ft.get("geometry", {}).get("type") == "LineString":
                    feats.append(ft)
            except Exception:
                continue
    return feats


# County centers for fast regional assignment of local OSM road clusters
COUNTY_CENTERS = [
    ("kee", "基隆市", "Keelung", 25.128, 121.742),
    ("tpe", "台北市", "Taipei", 25.048, 121.532),
    ("ntpc", "新北市", "New Taipei", 25.012, 121.465),
    ("tyn", "桃園市", "Taoyuan", 24.993, 121.301),
    ("hsz", "新竹市", "Hsinchu City", 24.804, 120.968),
    ("hsq", "新竹縣", "Hsinchu County", 24.827, 121.013),
    ("mia", "苗栗縣", "Miaoli", 24.560, 120.821),
    ("txg", "台中市", "Taichung", 24.161, 120.647),
    ("cha", "彰化縣", "Changhua", 24.052, 120.516),
    ("nan", "南投縣", "Nantou", 23.916, 120.684),
    ("yun", "雲林縣", "Yunlin", 23.709, 120.431),
    ("cyi", "嘉義市", "Chiayi City", 23.480, 120.449),
    ("cyq", "嘉義縣", "Chiayi County", 23.452, 120.255),
    ("tnn", "台南市", "Tainan", 22.999, 120.227),
    ("khh", "高雄市", "Kaohsiung", 22.627, 120.301),
    ("pif", "屏東縣", "Pingtung", 22.552, 120.549),
    ("ila", "宜蘭縣", "Yilan", 24.702, 121.738),
    ("hua", "花蓮縣", "Hualien", 23.987, 121.602),
    ("ttt", "台東縣", "Taitung", 22.758, 121.144),
    ("pen", "澎湖縣", "Penghu", 23.571, 119.579),
    ("kin", "金門縣", "Kinmen", 24.437, 118.318),
    ("lie", "連江縣", "Lienchiang", 26.158, 119.951),
]


def nearest_county(lat, lng):
    if lng < 119.0:
        return ("kin", "金門縣", "Kinmen")
    if lat > 25.8:
        return ("lie", "連江縣", "Lienchiang")
    if lng < 119.9 and 23.0 <= lat <= 24.0:
        return ("pen", "澎湖縣", "Penghu")
    best = min(COUNTY_CENTERS, key=lambda c: (c[3] - lat) ** 2 + (c[4] - lng) ** 2)
    return (best[0], best[1], best[2])


NON_DRIVABLE_HW = {
    "footway",
    "steps",
    "steps:no",
    "pedestrian",
    "cycleway",
    "path",
    "bridleway",
    "corridor",
    "elevator",
    "platform",
    "track",
}

EXCLUDE_NAME_PATTERNS = [
    "非正式",
    "請勿相信",
    "無限期擱置",
    "原本路線",
    "蘇花高速公路計畫路線",
    "戰備鐵路延伸預留線",
    "北宜直鐵",
    "淡江大橋",
    "自然步道",
    "登山步道",
    "自行車道",
]


def is_excluded_osm_way(props, raw_name):
    text = f"{raw_name} {props.get('description', '')} {props.get('note', '')}"
    if raw_name == "6" and props.get("highway") == "proposed":
        return True
    for pat in EXCLUDE_NAME_PATTERNS:
        if pat in text:
            return True
    # Already opened Nov 2026: 台76芳苑-埔鹽
    if "台76" in text or "東西向快速公路 漢寶草屯線" in text:
        return True
    # Already opened Jun 2026: 三鶯線主線 & 信義線東延段
    if "信義線東延" in text or "廣慈" in text:
        return True
    return False


# ==============================================================================
# Authoritative Major Project Metadata Registry (December 2026 Official Status)
# ==============================================================================
MAJOR_PROJECTS = {
    # ---------------- 1. 興建中鐵路 (rail_construction) ----------------
    "rc_tpe_wanda": {
        "cat": "rail_construction",
        "zh": "萬大－中和－樹林線（一、二期）",
        "en": "Wanda-Zhonghe-Shulin Line (Phases 1 & 2)",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "臺北市政府捷運工程局",
        "countiesZh": "台北市・新北市",
        "statusZh": "興建中（一期 88.2%・二期 49.3%）",
        "targetYear": "2027–2031",
        "officialKm": 22.8,
        "summaryZh": "由中正紀念堂經萬華、永和、中和、土城至迴龍，全線分兩期施工；一期預計 2027 年底完工通車。",
    },
    "rc_tpe_ring_ns": {
        "cat": "rail_construction",
        "zh": "臺北捷運環狀線北環段・南環段",
        "en": "Taipei Circular Line (North & South Rings)",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "臺北市政府捷運工程局",
        "countiesZh": "台北市・新北市",
        "statusZh": "興建中（整體進度 34.7%）",
        "targetYear": "2031",
        "officialKm": 20.66,
        "summaryZh": "南環段（動物園－大坪林 5.73km）與北環段（新北產業園區－劍南路 14.93km）全數區段標發包施工中。",
    },
    "rc_tpe_ring_east": {
        "cat": "rail_construction",
        "zh": "臺北捷運環狀線東環段",
        "en": "Taipei Circular Line (East Ring)",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "臺北市政府捷運工程局",
        "countiesZh": "台北市",
        "statusZh": "興建中（整體進度 21.4%）",
        "targetYear": "2034",
        "officialKm": 13.25,
        "summaryZh": "串聯劍南路、內湖科技園區、松山、信義計畫區至動物園，補齊大台北全環捷運網最後一哩。",
    },
    "rc_ntpc_xidong": {
        "cat": "rail_construction",
        "zh": "新北捷運汐止東湖線",
        "en": "Xizhi-Donghu MRT Line",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "新北市政府捷運工程局",
        "countiesZh": "新北市・台北市",
        "statusZh": "興建中（整體進度 35.1%）",
        "targetYear": "2032",
        "officialKm": 5.56,
        "summaryZh": "自東湖站延伸至汐止區公所，共設 6 座高架車站，並預留銜接基隆捷運與民生汐止線。",
    },
    "rc_kl_mrt_p1": {
        "cat": "rail_construction",
        "zh": "基隆捷運第一階段（南港－八堵）",
        "en": "Keelung MRT Phase 1 (Nangang–Badu)",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "新北市政府捷運工程局（主辦）",
        "countiesZh": "台北市・新北市・基隆市",
        "statusZh": "興建中（2026-11 主體開工）",
        "targetYear": "2033",
        "officialKm": 15.6,
        "summaryZh": "由南港經南陽大橋、汐科、樟樹灣、百福至八堵共 13 站，與汐東線共用機電與社后機廠。",
    },
    "rc_ntpc_sanying_bade": {
        "cat": "rail_construction",
        "zh": "新北捷運三鶯線延伸桃園八德段",
        "en": "Sanying Line Extension to Bade",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "新北市／桃園市政府捷運工程局",
        "countiesZh": "新北市・桃園市",
        "statusZh": "興建中（2026-11 動工）",
        "targetYear": "2034",
        "officialKm": 4.03,
        "summaryZh": "自鶯桃福德站（LB12）向西延伸至桃園捷運綠線大湳站（G04），串聯雙北與桃園捷運路網。",
    },
    "rc_ty_green": {
        "cat": "rail_construction",
        "zh": "桃園捷運綠線主線・航空城支線",
        "en": "Taoyuan MRT Green Line & Aerotropolis Branch",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "桃園市政府捷運工程局",
        "countiesZh": "桃園市",
        "statusZh": "興建中（進度 73.7%・北段優先試車）",
        "targetYear": "2026底–2030",
        "officialKm": 27.8,
        "summaryZh": "八德－桃園－蘆竹－坑口主線及大園航空城支線（銜接機捷 A11/A16），全線 21 站加速完工中。",
    },
    "rc_ty_green_zl": {
        "cat": "rail_construction",
        "zh": "桃園捷運綠線延伸中壢段",
        "en": "Taoyuan MRT Green Line Zhongli Extension",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "桃園市政府捷運工程局",
        "countiesZh": "桃園市",
        "statusZh": "興建中（2026-08 動工）",
        "targetYear": "2031",
        "officialKm": 7.2,
        "summaryZh": "由八德 G01 建德興豐站延伸至中壢火車站（GE05/A23），形成桃園市中心捷運環狀骨幹。",
    },
    "rc_ty_air_a23": {
        "cat": "rail_construction",
        "zh": "桃園機場捷運延伸中壢車站（A22－A23）",
        "en": "Taoyuan Airport MRT Extension (A22–A23)",
        "subtype": "mrt",
        "subtypeZh": "機場捷運",
        "agencyZh": "交通部鐵道局",
        "countiesZh": "桃園市",
        "statusZh": "興建中（進度 89.6%）",
        "targetYear": "2028",
        "officialKm": 2.06,
        "summaryZh": "自 A22 老街溪站延伸至地下化新中壢車站 A23，配合台鐵中壢站地下化共構介面施工。",
    },
    "rc_ty_brown": {
        "cat": "rail_construction",
        "zh": "桃園捷運棕線主線（桃園－龜山－迴龍）",
        "en": "Taoyuan MRT Brown Line (Taoyuan–Huilong)",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "桃園市政府捷運工程局",
        "countiesZh": "桃園市・新北市",
        "statusZh": "興建中（進度 16.8%）",
        "targetYear": "2032",
        "officialKm": 11.38,
        "summaryZh": "自桃園火車站（BRH01）沿台1線經龜山至迴龍站（BRH07），轉乘北捷中和新蘆線與萬大線。",
    },
    "rc_txg_blue": {
        "cat": "rail_construction",
        "zh": "臺中捷運藍線（臺中港－帝國糖廠）",
        "en": "Taichung MRT Blue Line",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "臺中市政府捷運工程局",
        "countiesZh": "台中市",
        "statusZh": "興建中（2026-08 動工）",
        "targetYear": "2034",
        "officialKm": 24.78,
        "summaryZh": "貫穿臺灣大道東西向黃金軸線，設 20 座車站（8 高架、12 地下），於市政府站與中捷綠線十字交會。",
    },
    "rc_khh_yellow": {
        "cat": "rail_construction",
        "zh": "高雄捷運黃線（都會線：建工民族・澄清五甲）",
        "en": "Kaohsiung MRT Yellow Line (Metropolitan)",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "高雄市政府捷運工程局",
        "countiesZh": "高雄市",
        "statusZh": "興建中（進度 16.6%）",
        "targetYear": "2034",
        "officialKm": 22.91,
        "summaryZh": "Y 字型全地下中運量捷運，串聯鳥松、澄清湖、鳳山、三民、苓雅、前鎮與亞洲新灣區共 23 站。",
    },
    "rc_khh_rk_2a": {
        "cat": "rail_construction",
        "zh": "高雄捷運紅線岡山路竹延伸線（第二A階段）",
        "en": "Kaohsiung MRT Red Line Gangshan–Luzhu Ph 2A",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "高雄市政府捷運工程局",
        "countiesZh": "高雄市",
        "statusZh": "興建中（進度 30.3%）",
        "targetYear": "2028",
        "officialKm": 7.84,
        "summaryZh": "自岡山車站（RK1）北延經本洲產業園區、高雄科學園區至南路竹（RK6），強化北高雄科技走廊。",
    },
    "rc_khh_red_ly": {
        "cat": "rail_construction",
        "zh": "高雄捷運紅線小港林園線（RL1－RL7）",
        "en": "Kaohsiung MRT Xiaogang–Linyuan Line",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "高雄市政府捷運工程局",
        "countiesZh": "高雄市",
        "statusZh": "興建中（進度 12.3%）",
        "targetYear": "2030",
        "officialKm": 11.59,
        "summaryZh": "由 R3 小港站往南延伸至林園工業區共 7 站（6 地下、1 高架），服務大林蒲與林園石化產業重鎮。",
    },
    "rc_tra_taoyuan_ug": {
        "cat": "rail_construction",
        "zh": "台鐵桃園都會區鐵路地下化計畫",
        "en": "TRA Taoyuan Railway Undergrounding",
        "subtype": "tra",
        "subtypeZh": "台鐵重大建設",
        "agencyZh": "交通部鐵道局",
        "countiesZh": "新北市・桃園市",
        "statusZh": "興建中（全線主體標施工中）",
        "targetYear": "2030–2033",
        "officialKm": 17.95,
        "summaryZh": "鳳鳴至平鎮共改建桃園、內壢、中壢 3 座既有站並增設鳳鳴、中路、桃園醫院、中原、平鎮 5 座通勤站。",
    },
    "rc_tra_chiayi_elev": {
        "cat": "rail_construction",
        "zh": "台鐵嘉義市區鐵路高架化計畫",
        "en": "TRA Chiayi Railway Elevation",
        "subtype": "tra",
        "subtypeZh": "台鐵重大建設",
        "agencyZh": "交通部鐵道局",
        "countiesZh": "嘉義市・嘉義縣",
        "statusZh": "興建中（高架橋體與新站施工）",
        "targetYear": "2029",
        "officialKm": 10.9,
        "summaryZh": "牛稠溪北至北回站區改建嘉北、嘉義 2 站並新增北回車站，消除嘉義市區鐵路平交道隔閡。",
    },
    "rc_tra_tainan_ug": {
        "cat": "rail_construction",
        "zh": "台鐵臺南市區鐵路地下化計畫",
        "en": "TRA Tainan Railway Undergrounding",
        "subtype": "tra",
        "subtypeZh": "台鐵重大建設",
        "agencyZh": "交通部鐵道局",
        "countiesZh": "台南市",
        "statusZh": "興建中（進度 >90%・完工倒數）",
        "targetYear": "2026底–2028",
        "officialKm": 8.23,
        "summaryZh": "大橋以南至大林路平交道南側全面地下化，新建林森、南臺南 2 座通勤站並改造臺南車站。",
    },
    "rc_tra_tianzhong": {
        "cat": "rail_construction",
        "zh": "台鐵集集線田中支線（高鐵彰化轉乘）",
        "en": "TRA Tianzhong Branch Line (HSR Changhua Link)",
        "subtype": "tra",
        "subtypeZh": "台鐵支線工程",
        "agencyZh": "交通部鐵道局",
        "countiesZh": "彰化縣",
        "statusZh": "興建中（土建與高架段施工）",
        "targetYear": "2029",
        "officialKm": 3.0,
        "summaryZh": "自台鐵田中站分岔新建支線至高鐵彰化站（新田中站），無縫串聯高鐵與台鐵集集觀光支線。",
    },
    "rc_tra_pingtung_dbl": {
        "cat": "rail_construction",
        "zh": "台鐵屏東線潮州－枋寮雙軌／改善工程",
        "en": "TRA Pingtung Line Double-Tracking (Chaozhou–Fangliao)",
        "subtype": "tra",
        "subtypeZh": "台鐵幹線工程",
        "agencyZh": "交通部鐵道局",
        "countiesZh": "屏東縣",
        "statusZh": "興建中（路基與號誌工程）",
        "targetYear": "2029",
        "officialKm": 25.2,
        "summaryZh": "提升南臺灣潮州至枋寮間單線瓶頸路段運能與班距穩定度，並銜接南迴鐵路。",
    },
    "rc_tra_nanhui_dbl": {
        "cat": "rail_construction",
        "zh": "台鐵南迴線知本－太麻里雙軌化工程",
        "en": "TRA South-Link Line Double-Tracking",
        "subtype": "tra",
        "subtypeZh": "台鐵幹線工程",
        "agencyZh": "交通部鐵道局",
        "countiesZh": "台東縣",
        "statusZh": "興建中（花東／南迴雙軌介面）",
        "targetYear": "2028",
        "officialKm": 11.4,
        "summaryZh": "台鐵知本－太麻里段路廊雙軌化，搭配花東鐵路雙軌電氣化大幅縮短環島列車交會停等。",
    },
    "rc_tra_huadong_dbl": {
        "cat": "rail_construction",
        "zh": "台鐵花東地區鐵路雙軌電氣化計畫",
        "en": "TRA Hualien–Taitung Double-Tracking Project",
        "subtype": "tra",
        "subtypeZh": "台鐵幹線工程",
        "agencyZh": "交通部鐵道局",
        "countiesZh": "花蓮縣・台東縣",
        "statusZh": "興建中（各標段陸續施工）",
        "targetYear": "2027–2032",
        "officialKm": 162.5,
        "summaryZh": "將花蓮至知本全線 112.6 公里單軌瓶頸全面雙軌化，解決東部幹線一票難求與交會延誤問題。",
    },

    # ---------------- 2. 規劃中鐵路 (rail_planned) ----------------
    "rp_thsr_yilan": {
        "cat": "rail_planned",
        "zh": "台灣高鐵延伸宜蘭計畫",
        "en": "THSR Extension to Yilan",
        "subtype": "thsr",
        "subtypeZh": "高鐵延伸",
        "agencyZh": "交通部鐵道局",
        "countiesZh": "台北市・新北市・宜蘭縣",
        "statusZh": "規劃中（環評通過・綜合規劃報核）",
        "targetYear": "2036+",
        "officialKm": 60.6,
        "summaryZh": "自高鐵南港站東延穿越雪山山脈北側至宜蘭縣政中心南側高鐵宜蘭站，台北至宜蘭縮短至約 20 分鐘。",
    },
    "rp_thsr_pingtung": {
        "cat": "rail_planned",
        "zh": "台灣高鐵延伸屏東計畫（高雄方案）",
        "en": "THSR Extension to Pingtung (Kaohsiung Alignment)",
        "subtype": "thsr",
        "subtypeZh": "高鐵延伸",
        "agencyZh": "交通部鐵道局",
        "countiesZh": "高雄市・屏東縣",
        "statusZh": "規劃中（行政院拍板高雄方案・綜合規劃中）",
        "targetYear": "2039+",
        "officialKm": 26.2,
        "summaryZh": "由左營向南地下化進入高雄火車站再東延至屏東六塊厝高鐵屏東站，帶動高雄都心與屏東科技園區。",
    },
    "rp_tpe_minxi": {
        "cat": "rail_planned",
        "zh": "臺北捷運民生汐止線（臺北市段）",
        "en": "Taipei MRT Minsheng–Xizhi Line (Taipei Sec.)",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "臺北市政府捷運工程局",
        "countiesZh": "台北市",
        "statusZh": "規劃中（綜合規劃送審中）",
        "targetYear": "2036+",
        "officialKm": 11.02,
        "summaryZh": "自大稻埕沿民生東西路、民權東路經內湖銜接東湖汐東線，貫通台北都會東西中軸。",
    },
    "rp_kl_mrt_p2": {
        "cat": "rail_planned",
        "zh": "基隆捷運第二階段（八堵－基隆市區）",
        "en": "Keelung MRT Phase 2 (Badu–Keelung)",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "交通部鐵道局／基隆市政府",
        "countiesZh": "基隆市",
        "statusZh": "規劃中（路廊與台鐵競合評估中）",
        "targetYear": "待定",
        "officialKm": 4.75,
        "summaryZh": "自八堵站續延進入三坑與基隆車站港區，評估台鐵轉型或並行路廊方案。",
    },
    "rp_ntpc_wutai": {
        "cat": "rail_planned",
        "zh": "新北五股泰山輕軌",
        "en": "Wugu–Taishan Light Rail",
        "subtype": "lrt",
        "subtypeZh": "輕軌系統",
        "agencyZh": "新北市政府捷運工程局",
        "countiesZh": "新北市",
        "statusZh": "規劃中（綜合規劃審查中）",
        "targetYear": "2032+",
        "officialKm": 11.64,
        "summaryZh": "自環狀線分子尾站經蘆洲、五股洲子洋重劃區至泰山塭仔圳銜接機捷 A5a，全線 14 站。",
    },
    "rp_ntpc_taiban": {
        "cat": "rail_planned",
        "zh": "新北泰山板橋輕軌",
        "en": "Taishan–Banqiao Light Rail",
        "subtype": "lrt",
        "subtypeZh": "輕軌系統",
        "agencyZh": "新北市政府捷運工程局",
        "countiesZh": "新北市",
        "statusZh": "規劃中（可行性研究送審）",
        "targetYear": "2034+",
        "officialKm": 10.38,
        "summaryZh": "延續五泰輕軌由泰山南行經新莊、浮洲、板橋亞東醫院至土城莒光站，串聯西側南北生活圈。",
    },
    "rp_tpe_zhgf": {
        "cat": "rail_planned",
        "zh": "捷運中和光復線（中和公館・光復南北路）",
        "en": "Zhonghe–Guangfu MRT Line",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "新北市／臺北市捷運局",
        "countiesZh": "新北市・台北市",
        "statusZh": "規劃中（可行性研究）",
        "targetYear": "遠期",
        "officialKm": 8.1,
        "summaryZh": "由中和秀朗橋經公館、台大、國父紀念館至松山機場／大直，紓解中和新蘆與文湖線運量。",
    },
    "rp_tpe_shezi": {
        "cat": "rail_planned",
        "zh": "臺北社子輕軌（東西線・南北線）",
        "en": "Shezi Light Rail (East-West & North-South)",
        "subtype": "lrt",
        "subtypeZh": "輕軌系統",
        "agencyZh": "臺北市政府捷運工程局",
        "countiesZh": "台北市",
        "statusZh": "規劃中（配合社子島開發推動）",
        "targetYear": "遠期",
        "officialKm": 9.7,
        "summaryZh": "服務社子島、士林與天母地區，東西線銜接北捷芝山站、南北線連接大橋頭站。",
    },
    "rp_ntpc_dlrt_b2": {
        "cat": "rail_planned",
        "zh": "淡海輕軌藍海線第二期（淡水老街段）",
        "en": "Danhai LRT Blue Coast Line Phase 2",
        "subtype": "lrt",
        "subtypeZh": "輕軌系統",
        "agencyZh": "新北市政府捷運工程局",
        "countiesZh": "新北市",
        "statusZh": "規劃中（修正計畫核定・準備發包）",
        "targetYear": "2031+",
        "officialKm": 3.32,
        "summaryZh": "自 V26 漁人碼頭沿河岸路廊至北捷淡水站，串聯淡水老街與淡海新市鎮觀光通勤。",
    },
    "rp_ntpc_bali": {
        "cat": "rail_planned",
        "zh": "新北八里輕軌",
        "en": "Bali Light Rail",
        "subtype": "lrt",
        "subtypeZh": "輕軌系統",
        "agencyZh": "新北市政府捷運工程局",
        "countiesZh": "新北市",
        "statusZh": "規劃中（可行性研究審查中）",
        "targetYear": "2033+",
        "officialKm": 6.0,
        "summaryZh": "行經淡江大橋預留輕軌路權跨越淡水河，深入八里左岸、十三行博物館至臺北港特定區。",
    },
    "rp_ntpc_shenkeng": {
        "cat": "rail_planned",
        "zh": "新北深坑輕軌",
        "en": "Shenkeng Light Rail",
        "subtype": "lrt",
        "subtypeZh": "輕軌系統",
        "agencyZh": "新北市政府捷運工程局",
        "countiesZh": "新北市・台北市",
        "statusZh": "規劃中（可行性研究修正中）",
        "targetYear": "2034+",
        "officialKm": 5.81,
        "summaryZh": "起自動物園站沿景美溪至深坑老街與石碇服務區，服務東南側通勤與觀光走廊。",
    },
    "rp_ty_taolin": {
        "cat": "rail_planned",
        "zh": "桃園新桃林輕軌（林口線鐵路活化）",
        "en": "New Taolin Light Rail (Former Linkou Branch)",
        "subtype": "lrt",
        "subtypeZh": "輕軌系統",
        "agencyZh": "桃園市政府捷運工程局",
        "countiesZh": "桃園市",
        "statusZh": "規劃中（路廊保留・遠期規劃）",
        "targetYear": "遠期",
        "officialKm": 18.4,
        "summaryZh": "活化台鐵原林口線（桃林鐵路園道）既有路權，串聯桃園車站、南崁與海湖工業區。",
    },
    "rp_ty_orange": {
        "cat": "rail_planned",
        "zh": "桃園捷運橘線（桃園－中壢－平鎮－龍潭）",
        "en": "Taoyuan MRT Orange Line",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "桃園市政府捷運工程局",
        "countiesZh": "桃園市",
        "statusZh": "規劃中（可行性研究）",
        "targetYear": "遠期",
        "officialKm": 30.17,
        "summaryZh": "桃園第二階段核心幹線，行經桃園巨蛋、中路、中壢工業區、平鎮至龍潭。",
    },
    "rp_ty_cyan": {
        "cat": "rail_planned",
        "zh": "桃園捷運青線（桃園－青埔高鐵）",
        "en": "Taoyuan MRT Cyan Line (Taoyuan–Qingpu)",
        "subtype": "lrt",
        "subtypeZh": "輕軌系統",
        "agencyZh": "桃園市政府捷運工程局",
        "countiesZh": "桃園市",
        "statusZh": "規劃中（可行性研究）",
        "targetYear": "遠期",
        "officialKm": 15.76,
        "summaryZh": "直接串聯桃園火車站生活圈、大竹與高鐵桃園站青埔特區，縮短市區至高鐵接駁時間。",
    },
    "rp_ty_green_daxi": {
        "cat": "rail_planned",
        "zh": "桃園捷運綠線延伸大溪段",
        "en": "Taoyuan MRT Green Line Daxi Extension",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "桃園市政府捷運工程局",
        "countiesZh": "桃園市",
        "statusZh": "規劃中（可行性研究送審中）",
        "targetYear": "2034+",
        "officialKm": 4.33,
        "summaryZh": "自八德 G01 站南延至大溪埔頂轉運站，共設 3 站，紓解大溪老街假日觀光車潮。",
    },
    "rp_hsz_red": {
        "cat": "rail_planned",
        "zh": "大新竹輕軌紅線（新竹市區－竹科－高鐵）",
        "en": "Greater Hsinchu Light Rail Red Line",
        "subtype": "lrt",
        "subtypeZh": "輕軌系統",
        "agencyZh": "新竹市政府／新竹縣政府",
        "countiesZh": "新竹市・新竹縣",
        "statusZh": "規劃中（整合路網可行性研究）",
        "targetYear": "2035+",
        "officialKm": 14.0,
        "summaryZh": "串聯新竹舊城車站、光復路、清大交大、新竹科學園區至高鐵新竹站及竹北核心。",
    },
    "rp_txg_green_cha": {
        "cat": "rail_planned",
        "zh": "臺中捷運綠線延伸彰化段",
        "en": "Taichung MRT Green Line Changhua Extension",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "臺中市政府捷運工程局",
        "countiesZh": "台中市・彰化縣",
        "statusZh": "規劃中（綜合規劃核定作業中）",
        "targetYear": "2034+",
        "officialKm": 7.57,
        "summaryZh": "自高鐵台中站跨越大肚溪延伸至彰化市東區金馬站，與台鐵彰化高架化共構轉乘。",
    },
    "rp_txg_green_dk": {
        "cat": "rail_planned",
        "zh": "臺中捷運綠線延伸大坑段",
        "en": "Taichung MRT Green Line Dakeng Extension",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "臺中市政府捷運工程局",
        "countiesZh": "台中市",
        "statusZh": "規劃中（綜合規劃核定作業中）",
        "targetYear": "2033+",
        "officialKm": 2.46,
        "summaryZh": "自北屯舊社站往東跨越旱溪至大坑經補庫，串聯大坑風景區並銜接未來屯區紫線。",
    },
    "rp_txg_orange": {
        "cat": "rail_planned",
        "zh": "臺中捷運橘線（臺中機場捷運線）",
        "en": "Taichung MRT Orange Line (Airport Line)",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "臺中市政府捷運工程局",
        "countiesZh": "台中市",
        "statusZh": "規劃中（綜合規劃推動中）",
        "targetYear": "2036+",
        "officialKm": 29.23,
        "summaryZh": "由臺中國際機場經大雅、水湳經貿園區、一中商圈、臺中車站、大里至霧峰，全線 26 站。",
    },
    "rp_txg_blue_taiping": {
        "cat": "rail_planned",
        "zh": "臺中捷運藍線延伸太平段",
        "en": "Taichung MRT Blue Line Taiping Extension",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "臺中市政府捷運工程局",
        "countiesZh": "台中市",
        "statusZh": "規劃中（可行性研究）",
        "targetYear": "2036+",
        "officialKm": 4.66,
        "summaryZh": "自藍線東端帝國糖廠站向東延伸至太平區公所，強化東區與太平人口稠密區軌道服務。",
    },
    "rp_txg_purple": {
        "cat": "rail_planned",
        "zh": "臺中捷運屯區紫線（大平霧線）",
        "en": "Taichung MRT Purple Line (Tun District)",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "臺中市政府捷運工程局",
        "countiesZh": "台中市",
        "statusZh": "規劃中（可行性研究）",
        "targetYear": "遠期",
        "officialKm": 16.17,
        "summaryZh": "沿台74線周邊串聯北屯大坑、太平、大里至大慶／烏日，與綠線、橘線、藍線形成雙環路網。",
    },
    "rp_txg_red": {
        "cat": "rail_planned",
        "zh": "臺中捷運崇德豐原紅線",
        "en": "Taichung MRT Red Line (Chongde–Fengyuan)",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "臺中市政府捷運工程局",
        "countiesZh": "台中市",
        "statusZh": "規劃中（可行性研究）",
        "targetYear": "遠期",
        "officialKm": 15.42,
        "summaryZh": "沿崇德路經臺中巨蛋、洲際棒球場、潭子至豐原大道，強化北台中南北向捷運走廊。",
    },
    "rp_txg_jiahou": {
        "cat": "rail_planned",
        "zh": "大臺中山海環線甲后線（大甲－后里）",
        "en": "Taichung Mountain-Coast Ring: Jiahou Line",
        "subtype": "tra",
        "subtypeZh": "台鐵環線",
        "agencyZh": "交通部鐵道局／臺中市政府",
        "countiesZh": "台中市",
        "statusZh": "規劃中（可行性研究審查）",
        "targetYear": "遠期",
        "officialKm": 14.3,
        "summaryZh": "東西向串聯台鐵海線大甲站與山線后里站，構成大臺中完整山海環狀鐵路網。",
    },
    "rp_cha_lukang": {
        "cat": "rail_planned",
        "zh": "彰化捷運大竹鹿港線",
        "en": "Changhua MRT Dazhu–Lukang Line",
        "subtype": "lrt",
        "subtypeZh": "輕軌系統",
        "agencyZh": "彰化縣政府",
        "countiesZh": "彰化縣",
        "statusZh": "規劃中（可行性研究修正中）",
        "targetYear": "遠期",
        "officialKm": 21.2,
        "summaryZh": "由彰化市大竹銜接中捷綠線金馬站、彰化車站至鹿港轉運站，串聯彰北生活圈與鹿港古蹟區。",
    },
    "rp_yun_sugar_hsr": {
        "cat": "rail_planned",
        "zh": "虎尾糖鐵延伸高鐵雲林站計畫",
        "en": "Huwei Sugar Rail Extension to HSR Yunlin",
        "subtype": "scenic",
        "subtypeZh": "觀光鐵道",
        "agencyZh": "雲林縣政府／台糖公司",
        "countiesZh": "雲林縣",
        "statusZh": "規劃中（規劃評估中）",
        "targetYear": "遠期",
        "officialKm": 4.2,
        "summaryZh": "將百年虎尾糖廠五分車路網延伸至高鐵雲林站與農博生態園區，打造文化觀光鐵道接駁。",
    },
    "rp_cyi_blue": {
        "cat": "rail_planned",
        "zh": "嘉義捷運藍線（高鐵嘉義－台鐵嘉義）",
        "en": "Chiayi Light Rail Blue Line",
        "subtype": "lrt",
        "subtypeZh": "輕軌系統",
        "agencyZh": "嘉義市政府／交通部鐵道局",
        "countiesZh": "嘉義市・嘉義縣",
        "statusZh": "規劃中（可行性研究審議中）",
        "targetYear": "2034+",
        "officialKm": 15.0,
        "summaryZh": "升級現有嘉義 BRT 路廊為輕軌系統，直接串聯高鐵嘉義站、故宮南院生活圈與台鐵嘉義站。",
    },
    "rp_tnn_blue": {
        "cat": "rail_planned",
        "zh": "臺南捷運第一期藍線（含仁德支線）",
        "en": "Tainan MRT Phase 1 Blue Line",
        "subtype": "mrt",
        "subtypeZh": "單軌捷運",
        "agencyZh": "臺南市政府捷運工程處",
        "countiesZh": "台南市",
        "statusZh": "規劃中（行政院核定・細部設計中・預定2026底動工）",
        "targetYear": "2031",
        "officialKm": 8.39,
        "summaryZh": "臺南首條跨座式單軌捷運，自大橋沿中華東路至文化中心與仁德轉運站，全線 10 站。",
    },
    "rp_tnn_blue_ext": {
        "cat": "rail_planned",
        "zh": "臺南捷運第一期藍線延伸線（歸仁－高鐵－關廟）",
        "en": "Tainan MRT Blue Line Extension",
        "subtype": "mrt",
        "subtypeZh": "單軌捷運",
        "agencyZh": "臺南市政府捷運工程處",
        "countiesZh": "台南市",
        "statusZh": "規劃中（綜合規劃送審中）",
        "targetYear": "2034+",
        "officialKm": 15.09,
        "summaryZh": "自仁德機廠往東延伸至歸仁、關廟及南行支線至高鐵臺南站（沙崙綠能科學城）。",
    },
    "rp_tnn_green": {
        "cat": "rail_planned",
        "zh": "臺南捷運綠線（府城東西軸線）",
        "en": "Tainan MRT Green Line",
        "subtype": "mrt",
        "subtypeZh": "單軌捷運",
        "agencyZh": "臺南市政府捷運工程處",
        "countiesZh": "台南市",
        "statusZh": "規劃中（可行性研究修正中）",
        "targetYear": "2036+",
        "officialKm": 17.23,
        "summaryZh": "由平實轉運站貫穿臺南火車站、中西區舊城地下段至安平地方法院與億載金城。",
    },
    "rp_tnn_red": {
        "cat": "rail_planned",
        "zh": "臺南捷運紅線（臺南－嘉藥－高雄湖內）",
        "en": "Tainan MRT Red Line",
        "subtype": "mrt",
        "subtypeZh": "單軌捷運",
        "agencyZh": "臺南市政府捷運工程處",
        "countiesZh": "台南市・高雄市",
        "statusZh": "規劃中（可行性研究送審中）",
        "targetYear": "2035+",
        "officialKm": 6.8,
        "summaryZh": "自文化中心／大林南下沿台1線經臺南機場、奇美博物館、嘉南藥理大學銜接高捷大湖站。",
    },
    "rp_tnn_darkgreen": {
        "cat": "rail_planned",
        "zh": "臺南捷運深綠線（高鐵－新化－南科）",
        "en": "Tainan MRT Deep Green Line (HSR–TSMC/STSP)",
        "subtype": "mrt",
        "subtypeZh": "單軌捷運",
        "agencyZh": "臺南市政府捷運工程處",
        "countiesZh": "台南市",
        "statusZh": "規劃中（可行性研究）",
        "targetYear": "遠期",
        "officialKm": 21.3,
        "summaryZh": "連結沙崙高鐵特區、歸仁、新化至南部科學園區與台鐵善化站，服務南科科技廊帶。",
    },
    "rp_khh_rk_2b": {
        "cat": "rail_planned",
        "zh": "高雄捷運紅線岡山路竹延伸線（第二B階段）",
        "en": "Kaohsiung MRT Red Line Gangshan–Luzhu Ph 2B",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "高雄市政府捷運工程局",
        "countiesZh": "高雄市",
        "statusZh": "規劃中（細部設計・銜接第二A階段）",
        "targetYear": "2029–2030",
        "officialKm": 3.87,
        "summaryZh": "自 RK6 南路竹向北延伸經路竹站（RK7）至大湖站（RK8），並預留銜接臺南捷運紅線。",
    },
    "rp_khh_daliao": {
        "cat": "rail_planned",
        "zh": "高雄捷運大寮林園線（橘線延伸）",
        "en": "Kaohsiung MRT Daliao–Linyuan Line",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "高雄市政府捷運工程局",
        "countiesZh": "高雄市",
        "statusZh": "規劃中（路網遠期規劃）",
        "targetYear": "遠期",
        "officialKm": 15.2,
        "summaryZh": "自橘線大寮站南延經大發工業區至林園，串聯紅線小港林園線與高屏溪沿岸。",
    },
    "rp_khh_purple": {
        "cat": "rail_planned",
        "zh": "高雄捷運紫線（燕巢學園・北高雄線）",
        "en": "Kaohsiung MRT Purple Line",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "高雄市政府捷運工程局",
        "countiesZh": "高雄市",
        "statusZh": "規劃中（可行性研究提報中央）",
        "targetYear": "遠期",
        "officialKm": 36.0,
        "summaryZh": "串聯三民民族、左營高鐵、楠梓台積電園區、高雄大學、高科大、樹德科大、義大醫院至佛光山。",
    },
    "rp_khh_qijin": {
        "cat": "rail_planned",
        "zh": "高雄捷運旗津線（輕軌過港延伸）",
        "en": "Kaohsiung MRT Qijin Line",
        "subtype": "lrt",
        "subtypeZh": "輕軌系統",
        "agencyZh": "高雄市政府捷運工程局",
        "countiesZh": "高雄市",
        "statusZh": "規劃中（可行性研究修正中）",
        "targetYear": "遠期",
        "officialKm": 7.39,
        "summaryZh": "自環狀輕軌凱旋中華站結合第二過港隧道跨入旗津半島，串聯旗津海水浴場與亞灣區。",
    },
    "rp_khh_donggang": {
        "cat": "rail_planned",
        "zh": "高雄捷運林園東港線（高屏跨縣延伸）",
        "en": "Kaohsiung–Pingtung Linyuan–Donggang Line",
        "subtype": "mrt",
        "subtypeZh": "都會捷運",
        "agencyZh": "高雄市政府／屏東縣政府",
        "countiesZh": "高雄市・屏東縣",
        "statusZh": "規劃中（可行性研究）",
        "targetYear": "遠期",
        "officialKm": 11.07,
        "summaryZh": "自小港林園線 RL7 林園工業區站跨越高屏溪至新園、東港與大鵬灣，接軌小琉球觀光。",
    },
    "rp_tra_hengchun": {
        "cat": "rail_planned",
        "zh": "台鐵恆春觀光鐵路計畫（內獅－恆春）",
        "en": "TRA Hengchun Scenic Railway",
        "subtype": "tra",
        "subtypeZh": "台鐵新線",
        "agencyZh": "交通部鐵道局",
        "countiesZh": "屏東縣",
        "statusZh": "規劃中（可行性研究滾動檢討）",
        "targetYear": "遠期",
        "officialKm": 37.7,
        "summaryZh": "自南迴線內獅站分岔南行經枋山、楓港、車城、海生館至恆春，沿台灣海峽海岸打造慢旅支線。",
    },
    "rp_tra_coast_dbl": {
        "cat": "rail_planned",
        "zh": "台鐵海線雙軌化計畫（談文－追分）",
        "en": "TRA Coast Line Double-Tracking (Tanwen–Zhuifen)",
        "subtype": "tra",
        "subtypeZh": "台鐵幹線工程",
        "agencyZh": "交通部鐵道局",
        "countiesZh": "苗栗縣・台中市",
        "statusZh": "規劃中（綜合規劃核定作業中）",
        "targetYear": "2034+",
        "officialKm": 45.9,
        "summaryZh": "將苗栗談文至台中追分剩餘單軌海線全面雙軌化，並整合大台中海線高架化工程。",
    },
    "rp_tra_yilan_elev": {
        "cat": "rail_planned",
        "zh": "台鐵宜蘭至羅東鐵路高架化計畫",
        "en": "TRA Yilan–Luodong Railway Elevation",
        "subtype": "tra",
        "subtypeZh": "台鐵立體化",
        "agencyZh": "交通部鐵道局／宜蘭縣政府",
        "countiesZh": "宜蘭縣",
        "statusZh": "規劃中（綜合規劃審議中）",
        "targetYear": "2034+",
        "officialKm": 15.8,
        "summaryZh": "四城至冬山間 15.8 公里高架化（改建宜蘭、二結、中里、羅東 4 站並新增縣政中心站與高鐵轉乘）。",
    },
    "rp_tra_changhua_elev": {
        "cat": "rail_planned",
        "zh": "台鐵彰化市區鐵路高架化計畫",
        "en": "TRA Changhua Railway Elevation",
        "subtype": "tra",
        "subtypeZh": "台鐵立體化",
        "agencyZh": "交通部鐵道局",
        "countiesZh": "彰化縣",
        "statusZh": "規劃中（綜合規劃推動中）",
        "targetYear": "2033+",
        "officialKm": 9.5,
        "summaryZh": "大肚溪南至大埔截水溝高架化，新增金馬站（銜接中捷綠線延伸）及中央通勤站，並保存扇形車庫。",
    },
    "rp_tra_txg_mtn_elev": {
        "cat": "rail_planned",
        "zh": "台鐵山線大慶－烏日高架化＆大安溪橋改善",
        "en": "TRA Taichung Daqing–Wuri Elevation & Daan River Bridge",
        "subtype": "tra",
        "subtypeZh": "台鐵立體化",
        "agencyZh": "交通部鐵道局／臺中市政府",
        "countiesZh": "台中市",
        "statusZh": "規劃中（綜合規劃審查）",
        "targetYear": "2033+",
        "officialKm": 5.2,
        "summaryZh": "接續臺中鐵路高架化南延至烏日站並配合大安溪鐵路橋改建，消除山線平交道瓶頸。",
    },

    # ---------------- 3. 興建中道路 (road_construction) ----------------
    "rdc_n1a": {
        "cat": "road_construction",
        "zh": "國道1號甲線（桃園航空城北側高速公路）",
        "en": "National Freeway No. 1A (Taoyuan Aerotropolis)",
        "subtype": "freeway",
        "subtypeZh": "國道高速公路",
        "agencyZh": "交通部高速公路局",
        "countiesZh": "桃園市",
        "statusZh": "興建中（全線主體標施工中）",
        "targetYear": "2029–2030",
        "officialKm": 11.0,
        "summaryZh": "自台61線竹圍系統向東經桃園機場北側、大園支線銜接國道1號桃園系統，分流機場與航空城龐大車流。",
    },
    "rdc_kp2": {
        "cat": "road_construction",
        "zh": "高雄－屏東間東西向第二快速公路（高屏二快）",
        "en": "Kaohsiung–Pingtung 2nd East-West Expressway",
        "subtype": "expressway",
        "subtypeZh": "省道快速公路",
        "agencyZh": "交通部公路局",
        "countiesZh": "高雄市・屏東縣",
        "statusZh": "興建中（2026-09 屏東端動工）",
        "targetYear": "2033",
        "officialKm": 22.6,
        "summaryZh": "由左營高鐵周邊沿高鐵路廊經國1仁武、國7系統、跨高屏溪至國3九如與屏東台3線，紓解台88與台1瓶頸。",
    },
    "rdc_danbei": {
        "cat": "road_construction",
        "zh": "淡北道路（淡水河北側沿河平面道路）",
        "en": "Danbei Road (Tamsui North-Bank Corridor)",
        "subtype": "expressway",
        "subtypeZh": "都會快速道路",
        "agencyZh": "新北市政府工務局",
        "countiesZh": "新北市・台北市",
        "statusZh": "興建中（全線高架橋與地下道施工）",
        "targetYear": "2029",
        "officialKm": 5.45,
        "summaryZh": "北起淡金路／中正東路口、南至台北大度路，有效分流台2線竹圍至關渡長期塞車瓶頸。",
    },
    "rdc_t61_zengwen": {
        "cat": "road_construction",
        "zh": "台61線西濱快速公路曾文溪橋新建工程",
        "en": "Prov. Hwy 61 Zengwen River Bridge",
        "subtype": "expressway",
        "subtypeZh": "省道快速公路",
        "agencyZh": "交通部公路局",
        "countiesZh": "台南市",
        "statusZh": "興建中（主橋鋼箱梁施工）",
        "targetYear": "2028",
        "officialKm": 3.38,
        "summaryZh": "跨越曾文溪口銜接七股與台南安南台江大道，補齊台61線台南段關鍵跨溪斷點。",
    },
    "rdc_t61_north_elev": {
        "cat": "road_construction",
        "zh": "台61線西濱快速公路鳳鼻香山・竹苗平交高架化",
        "en": "Prov. Hwy 61 Fengbi–Xiangshan & Hsinchu–Miaoli Elevation",
        "subtype": "expressway",
        "subtypeZh": "省道快速公路",
        "agencyZh": "交通部公路局",
        "countiesZh": "桃園市・新竹市・新竹縣・苗栗縣",
        "statusZh": "興建中（立體化與缺口銜接工程）",
        "targetYear": "2028–2031",
        "officialKm": 24.5,
        "summaryZh": "消除林口、鳳鼻至香山及竹南後龍等處平交路口與斷點，達成西濱快速公路全線無紅綠燈高架化。",
    },
    "rdc_t66_elev": {
        "cat": "road_construction",
        "zh": "台66線東西向快速公路高架化及國3系統銜接",
        "en": "Prov. Hwy 66 Elevation & Freeway 3 Interchange",
        "subtype": "expressway",
        "subtypeZh": "省道快速公路",
        "agencyZh": "交通部公路局",
        "countiesZh": "桃園市",
        "statusZh": "興建中（觀音－新屋平交立體化）",
        "targetYear": "2028",
        "officialKm": 9.8,
        "summaryZh": "消除台66線觀音至平鎮平交路口並增設觀音交流道與系統匝道，全面提升橫向快道行車效率。",
    },
    "rdc_dongfeng": {
        "cat": "road_construction",
        "zh": "臺中東豐快速道路（豐原－石岡－東勢）",
        "en": "Taichung Dongfeng Expressway",
        "subtype": "expressway",
        "subtypeZh": "都會快速道路",
        "agencyZh": "臺中市政府建設局",
        "countiesZh": "台中市",
        "statusZh": "興建中（東勢石岡已通車・豐原段與公老坪隧道施工）",
        "targetYear": "2029",
        "officialKm": 9.6,
        "summaryZh": "銜接國道4號豐勢交流道、穿越公老坪山隧道直達石岡與東勢，大幅縮短台中山城聯外時間。",
    },
    "rdc_tnn_north_ring": {
        "cat": "road_construction",
        "zh": "臺南都會區北外環道路（二期・四期工程）",
        "en": "Tainan North Outer Ring Expressway",
        "subtype": "expressway",
        "subtypeZh": "都會快速道路",
        "agencyZh": "內政部國土署／臺南市政府",
        "countiesZh": "台南市",
        "statusZh": "興建中（二期高架施工中）",
        "targetYear": "2027–2029",
        "officialKm": 13.5,
        "summaryZh": "沿鹽水溪打造東西向快速路廊，直通南科、永康、北區與安平，大幅舒緩國道1號永康段。",
    },
    "rdc_t27a_ligang": {
        "cat": "road_construction",
        "zh": "台27甲線新威大橋延伸國道10號里港交流道",
        "en": "Prov. Hwy 27A Extension to N10 Ligang",
        "subtype": "primary",
        "subtypeZh": "省道新闢工程",
        "agencyZh": "交通部公路局",
        "countiesZh": "高雄市・屏東縣",
        "statusZh": "興建中（高屏溪沿岸高架與路堤施工）",
        "targetYear": "2029",
        "officialKm": 18.1,
        "summaryZh": "串聯六龜、美濃、茂林與國道10號里港交流道，打造高雄山城安全防汛與觀光快速聯外道路。",
    },
    "rdc_n1_interchanges": {
        "cat": "road_construction",
        "zh": "國道1號林口・造橋・楠梓交流道改善與增設工程",
        "en": "Freeway 1 Linkou, Zaoqiao & Nanzi Interchange Upgrades",
        "subtype": "freeway",
        "subtypeZh": "國道交流道工程",
        "agencyZh": "交通部高速公路局",
        "countiesZh": "新北市・桃園市・苗栗縣・高雄市",
        "statusZh": "興建中（立體高架匝道施工中）",
        "targetYear": "2027–2029",
        "officialKm": 8.4,
        "summaryZh": "包含林口南出北入立體高架匝道、苗栗造橋增設交流道及高雄楠梓產業園區專屬匝道。",
    },
    "rdc_t1_alt_p1": {
        "cat": "road_construction",
        "zh": "新竹台1線替代道路（第一期工程）",
        "en": "Hsinchu Prov. Hwy 1 Bypass (Phase 1)",
        "subtype": "primary",
        "subtypeZh": "區域幹道",
        "agencyZh": "新竹縣政府",
        "countiesZh": "新竹縣・新竹市",
        "statusZh": "興建中（頭前溪大橋段施工）",
        "targetYear": "2028",
        "officialKm": 1.8,
        "summaryZh": "新闢竹北118縣道往南跨頭前溪銜接台68線武陵交流道，分擔竹北至新竹市區龐大通勤車流。",
    },
    "rdc_txg_shizheng": {
        "cat": "road_construction",
        "zh": "臺中市政路延伸工程（工業區一路至安和路）",
        "en": "Taichung Shizheng Rd Extension",
        "subtype": "arterial",
        "subtypeZh": "都會幹道",
        "agencyZh": "臺中市政府建設局",
        "countiesZh": "台中市",
        "statusZh": "興建中（第二標跨越筏子溪高架橋施工）",
        "targetYear": "2027",
        "officialKm": 1.95,
        "summaryZh": "打通七期市政路直達台中工業區與中科生活圈，成為臺灣大道南側重要平行紓解幹道。",
    },
    "rdc_c105_linkou": {
        "cat": "road_construction",
        "zh": "市道105線林口－八里蜿蜒路段改善工程",
        "en": "City Rd 105 Linkou–Bali Realignment",
        "subtype": "arterial",
        "subtypeZh": "市道改善",
        "agencyZh": "新北市政府工務局",
        "countiesZh": "新北市",
        "statusZh": "興建中（環狀高架橋截彎取直）",
        "targetYear": "2029",
        "officialKm": 2.46,
        "summaryZh": "以雙環高架橋克服陡坡急彎，打通林口新市鎮直達臺北港與淡江大橋核心聯外動脈。",
    },
    "rdc_aerotropolis_rds": {
        "cat": "road_construction",
        "zh": "桃園航空城核心幹道（航空城大道・群英大道）",
        "en": "Taoyuan Aerotropolis Main Boulevards",
        "subtype": "arterial",
        "subtypeZh": "區域幹道",
        "agencyZh": "桃園市政府／民航局",
        "countiesZh": "桃園市",
        "statusZh": "興建中（優先區與主幹道鋪設）",
        "targetYear": "2027–2029",
        "officialKm": 14.2,
        "summaryZh": "配合桃園機場第三跑道與航空城區段徵收新建之 50 米主幹道與聯外路網。",
    },
    "rdc_hsr_bridge_khh": {
        "cat": "road_construction",
        "zh": "高雄高鐵橋下台39線延伸優先路段（橋科聯外）",
        "en": "Prov. Hwy 39 Extension (Bridgehead Science Park)",
        "subtype": "primary",
        "subtypeZh": "省道新闢工程",
        "agencyZh": "內政部國土署／高雄市政府",
        "countiesZh": "高雄市",
        "statusZh": "興建中（優先段施工中）",
        "targetYear": "2027",
        "officialKm": 1.4,
        "summaryZh": "沿高鐵橋下打通橋頭科學園區至仁武與岡山，完善北高雄半導體 S 廊帶聯外動線。",
    },
    "rdc_anping_bridge": {
        "cat": "road_construction",
        "zh": "臺南安平漁港跨港大橋",
        "en": "Tainan Anping Harbor Cross-Port Bridge",
        "subtype": "arterial",
        "subtypeZh": "重大橋梁",
        "agencyZh": "臺南市政府工務局",
        "countiesZh": "台南市",
        "statusZh": "興建中（主橋塔施工中）",
        "targetYear": "2027",
        "officialKm": 1.01,
        "summaryZh": "連接城平路與永華路跨越安平漁港出海口，串聯四草大道與台86線完成安平觀光環線。",
    },
    "rdc_shuidiliao": {
        "cat": "road_construction",
        "zh": "台1線屏東水底寮外環道新闢工程",
        "en": "Pingtung Shuidiliao Bypass",
        "subtype": "primary",
        "subtypeZh": "省道外環道",
        "agencyZh": "交通部公路局",
        "countiesZh": "屏東縣",
        "statusZh": "興建中",
        "targetYear": "2027",
        "officialKm": 3.4,
        "summaryZh": "分流台1線與台17線匯流之水底寮瓶頸路段，改善前往恆春墾丁與台東方向假日壅塞。",
    },
    "rdc_east_bridges": {
        "cat": "road_construction",
        "zh": "花東重大橋梁改建（台東寶華大橋・花蓮崙天大橋）",
        "en": "Hualien–Taitung Major Bridge Reconstructions",
        "subtype": "arterial",
        "subtypeZh": "重大橋梁",
        "agencyZh": "交通部公路局／縣市政府",
        "countiesZh": "花蓮縣・台東縣",
        "statusZh": "興建中（0918震後復建與耐洪改建）",
        "targetYear": "2027",
        "officialKm": 2.3,
        "summaryZh": "重建花蓮玉里崙天大橋與台東卑南溪寶華大橋，大幅強化花東縱谷跨溪抗震與防洪韌性。",
    },

    # ---------------- 4. 規劃中道路 (road_planned) ----------------
    "rdp_n7_khh": {
        "cat": "road_planned",
        "zh": "國道7號高雄路段（小港南星－仁武國10）",
        "en": "National Freeway No. 7 (Kaohsiung Section)",
        "subtype": "freeway",
        "subtypeZh": "國道高速公路",
        "agencyZh": "交通部高速公路局",
        "countiesZh": "高雄市",
        "statusZh": "規劃中（行政院核定・用地取得與細設中・預計2027動工）",
        "targetYear": "2031–2033",
        "officialKm": 23.0,
        "summaryZh": "自小港南星路沿臨海、大坪頂、大寮系統（接台88）、鳳寮、鳥松至仁武系統（接國10），分流高雄港重車。",
    },
    "rdp_n1_yangtou": {
        "cat": "road_planned",
        "zh": "國道1號五楊高架南延（楊梅－頭份高架道路）",
        "en": "Freeway 1 Yangmei–Toufen Elevated Extension",
        "subtype": "freeway",
        "subtypeZh": "國道高架",
        "agencyZh": "交通部高速公路局",
        "countiesZh": "桃園市・新竹縣・新竹市・苗栗縣",
        "statusZh": "規劃中（行政院核定・細部設計與環評推進）",
        "targetYear": "2033",
        "officialKm": 36.0,
        "summaryZh": "接續五楊高架自楊梅端南延經湖口隧道、竹北轉接道、新竹系統至頭份，徹底紓解湖口與竹科塞車。",
    },
    "rdp_n5_suhua": {
        "cat": "road_planned",
        "zh": "國道5號銜接蘇花改計畫（蘇澳端直通永樂）",
        "en": "Freeway 5 Direct Connector to Suhua Improvement",
        "subtype": "freeway",
        "subtypeZh": "國道延伸",
        "agencyZh": "交通部高速公路局",
        "countiesZh": "宜蘭縣",
        "statusZh": "規劃中（行政院核定・招標作業中・預計2027動工）",
        "targetYear": "2032",
        "officialKm": 6.8,
        "summaryZh": "自國5蘇澳端以高架與隧道直通台9線蘇花改白米高架橋與東澳隧道，省去穿越蘇澳市區之壅塞。",
    },
    "rdp_suhua_an": {
        "cat": "road_planned",
        "zh": "台9線蘇花公路安全提升計畫（蘇花安：東澳南澳・和平和中・和仁崇德）",
        "en": "Suhua Highway Safety Enhancement (Suhua-An)",
        "subtype": "expressway",
        "subtypeZh": "省道安全提升",
        "agencyZh": "交通部公路局",
        "countiesZh": "宜蘭縣・花蓮縣",
        "statusZh": "規劃中（行政院核定・工程招標中・目標2032通車）",
        "targetYear": "2032",
        "officialKm": 29.9,
        "summaryZh": "針對蘇花改未改善之東澳－南澳（9.3km）、和平－和中（5.5km）及和仁－崇德長隧道（15.1km）三大易坍方路段全面截彎取直與隧道化。",
    },
    "rdp_huadong_exp": {
        "cat": "road_planned",
        "zh": "花東快速公路計畫（崇德－吉安－玉里－台東）",
        "en": "Hualien–Taitung Expressway Corridor",
        "subtype": "expressway",
        "subtypeZh": "省道快速公路",
        "agencyZh": "交通部公路局",
        "countiesZh": "花蓮縣・台東縣",
        "statusZh": "規劃中（重啟可行性評估・崇德－吉安列優先路段）",
        "targetYear": "遠期",
        "officialKm": 173.7,
        "summaryZh": "北起花蓮崇德銜接蘇花安、縱貫花東縱谷直達台東市，提供東部高標準全天候醫療與防救災走廊。",
    },
    "rdp_pingnan_exp": {
        "cat": "road_planned",
        "zh": "屏南快速公路計畫（竹田台88－潮州－枋寮－恆春）",
        "en": "Southern Pingtung Expressway (Pingnan)",
        "subtype": "expressway",
        "subtypeZh": "省道快速公路",
        "agencyZh": "交通部公路局",
        "countiesZh": "屏東縣",
        "statusZh": "規劃中（可行性研究核定・綜合規劃與環評中）",
        "targetYear": "2035+",
        "officialKm": 65.55,
        "summaryZh": "自國道3號／台88線竹田系統南延至恆春鎮北端，縮短屏東市至恆春半島車程約 45–60 分鐘。",
    },
    "rdp_n2a_t61": {
        "cat": "road_planned",
        "zh": "國道2號甲線延伸至台61線（大園－西濱）",
        "en": "Freeway 2A Extension to Prov. Hwy 61",
        "subtype": "freeway",
        "subtypeZh": "國道延伸",
        "agencyZh": "交通部高速公路局",
        "countiesZh": "桃園市",
        "statusZh": "規劃中（綜合規劃・環評推進中）",
        "targetYear": "2031",
        "officialKm": 2.9,
        "summaryZh": "接續已通車之國2甲由大園台15線延伸銜接台61線，消除「天空斷橋」直達西濱快速公路。",
    },
    "rdp_n1_houli_daya": {
        "cat": "road_planned",
        "zh": "國道1號后里至大雅路段拓寬工程",
        "en": "Freeway 1 Houli–Daya Widening",
        "subtype": "freeway",
        "subtypeZh": "國道拓寬",
        "agencyZh": "交通部高速公路局",
        "countiesZh": "台中市",
        "statusZh": "規劃中（行政院核定・細部設計中）",
        "targetYear": "2031",
        "officialKm": 12.5,
        "summaryZh": "將國道1號后里至大雅雙向 6 車道拓寬為 8 車道，解決臺中系統與豐原段長期回堵瓶頸。",
    },
    "rdp_n1_wudu_xizhi": {
        "cat": "road_planned",
        "zh": "國道1號五堵至汐止路段拓寬工程",
        "en": "Freeway 1 Wudu–Xizhi Widening",
        "subtype": "freeway",
        "subtypeZh": "國道拓寬",
        "agencyZh": "交通部高速公路局",
        "countiesZh": "基隆市・新北市",
        "statusZh": "規劃中（綜合規劃與細部設計）",
        "targetYear": "2030",
        "officialKm": 4.8,
        "summaryZh": "配合汐止交流道南下增設匝道與五堵－汐止主線拓寬，改善基隆與汐止進入臺北尖峰壅塞。",
    },
    "rdp_t61_south_khh": {
        "cat": "road_planned",
        "zh": "台61線西濱快速公路南延高雄計畫",
        "en": "Prov. Hwy 61 South Extension to Kaohsiung",
        "subtype": "expressway",
        "subtypeZh": "省道快速公路",
        "agencyZh": "交通部公路局",
        "countiesZh": "台南市・高雄市",
        "statusZh": "規劃中（可行性評估推動中）",
        "targetYear": "2036+",
        "officialKm": 48.0,
        "summaryZh": "由台南曾文溪橋續往南沿安南、茄萣、永安、彌陀、梓官延伸至高雄楠梓台17線，完善西濱完整縱貫線。",
    },
    "rdp_t62_yilan": {
        "cat": "road_planned",
        "zh": "台62線瑞濱延伸至宜蘭頭城快速公路",
        "en": "Prov. Hwy 62 Extension to Yilan Toucheng",
        "subtype": "expressway",
        "subtypeZh": "省道快速公路",
        "agencyZh": "交通部公路局",
        "countiesZh": "新北市・宜蘭縣",
        "statusZh": "規劃中（可行性評估中）",
        "targetYear": "遠期",
        "officialKm": 45.0,
        "summaryZh": "由瑞芳往東南經貢寮銜接頭城，作為國道5號雪山隧道外之北宜第二條高標準快速分流走廊。",
    },
    "rdp_t86_neimen": {
        "cat": "road_planned",
        "zh": "台86線向東延伸至高雄內門台3線",
        "en": "Prov. Hwy 86 East Extension to Neimen",
        "subtype": "expressway",
        "subtypeZh": "省道快速公路",
        "agencyZh": "交通部公路局",
        "countiesZh": "台南市・高雄市",
        "statusZh": "規劃中（綜合規劃報核中）",
        "targetYear": "2032+",
        "officialKm": 10.0,
        "summaryZh": "自台86關廟端往東經龍崎銜接台3線內門，縮短旗山、內門至臺南都會區與高鐵站車程。",
    },
    "rdp_t82_chukou": {
        "cat": "road_planned",
        "zh": "台82線向東延伸至番路觸口地區",
        "en": "Prov. Hwy 82 Extension to Chukou (Alishan Gateway)",
        "subtype": "expressway",
        "subtypeZh": "省道快速公路",
        "agencyZh": "交通部公路局",
        "countiesZh": "嘉義縣",
        "statusZh": "規劃中（可行性評估）",
        "targetYear": "遠期",
        "officialKm": 12.6,
        "summaryZh": "由水上／中埔往東延伸直達阿里山公路起點觸口，分擔假日進出阿里山風景區車潮。",
    },
    "rdp_t72_t61": {
        "cat": "road_planned",
        "zh": "台72線後龍汶水快速公路西延銜接台61線",
        "en": "Prov. Hwy 72 West Extension to Prov. Hwy 61",
        "subtype": "expressway",
        "subtypeZh": "省道快速公路",
        "agencyZh": "交通部公路局",
        "countiesZh": "苗栗縣",
        "statusZh": "規劃中（綜合規劃推進中）",
        "targetYear": "2031+",
        "officialKm": 3.7,
        "summaryZh": "跨越後龍溪打通台72線起點至台61線西濱快速公路，完成苗栗山海快速立體連結。",
    },
    "rdp_t2g_jiaoxi": {
        "cat": "road_planned",
        "zh": "台2庚延伸線暨礁溪外環道計畫",
        "en": "Prov. Hwy 2G Extension & Jiaoxi Bypass",
        "subtype": "primary",
        "subtypeZh": "省道新闢",
        "agencyZh": "交通部公路局",
        "countiesZh": "宜蘭縣",
        "statusZh": "規劃中（分標設計與用地取得）",
        "targetYear": "2030+",
        "officialKm": 9.8,
        "summaryZh": "串聯頭城烏石港、二城至礁溪外環山腳路廊，避開礁溪溫泉鬧區大幅改善台9線壅塞。",
    },
    "rdp_guandu_bridge": {
        "cat": "road_planned",
        "zh": "關渡新橋及聯外改善計畫",
        "en": "New Guandu Bridge",
        "subtype": "expressway",
        "subtypeZh": "重大橋梁",
        "agencyZh": "交通部公路局／雙北市政府",
        "countiesZh": "台北市・新北市",
        "statusZh": "規劃中（路廊評估）",
        "targetYear": "遠期",
        "officialKm": 1.6,
        "summaryZh": "於既有關渡大橋旁規劃新橋與立體匝道，分散八里、五股與淡水北投跨河車流。",
    },
    "rdp_ankeng_no1": {
        "cat": "road_planned",
        "zh": "新北安坑一號道路（第三期預定路段）",
        "en": "New Taipei Ankeng No. 1 Road (Phase 3)",
        "subtype": "arterial",
        "subtypeZh": "都會幹道",
        "agencyZh": "新北市政府工務局",
        "countiesZh": "新北市",
        "statusZh": "規劃中（路段延伸規劃）",
        "targetYear": "2030+",
        "officialKm": 4.2,
        "summaryZh": "續延安坑一號道路經安泰路至安康路三段及向東銜接新店安坑區域路網。",
    },
    "rdp_touqian_alt": {
        "cat": "road_planned",
        "zh": "新竹跨越頭前溪替代道路・台1替代道二三期",
        "en": "Hsinchu Cross-Touqian River Bypass & Prov. Hwy 1 Alt Ph 2-3",
        "subtype": "arterial",
        "subtypeZh": "區域幹道",
        "agencyZh": "新竹縣市政府",
        "countiesZh": "新竹縣・新竹市",
        "statusZh": "規劃中（設計與用地審查）",
        "targetYear": "2030+",
        "officialKm": 7.4,
        "summaryZh": "新增跨越頭前溪新橋、光明六路延伸西濱、高鐵橋下道路二期及台1線替代道路二三期，強化竹科竹北聯外。",
    },
    "rdp_tnn_yanshui": {
        "cat": "road_planned",
        "zh": "臺南鹽水溪環河快速道路（北外環西延段）",
        "en": "Tainan Yanshui River Ring Expressway Extension",
        "subtype": "expressway",
        "subtypeZh": "都會快速道路",
        "agencyZh": "臺南市政府工務局",
        "countiesZh": "台南市",
        "statusZh": "規劃中（綜合規劃・細設中）",
        "targetYear": "2030+",
        "officialKm": 5.8,
        "summaryZh": "延續北外環快速道路向西延伸至安平、觀海橋與台17線，完善大臺南濱海快速路網。",
    },
    "rdp_nanke_zengwen": {
        "cat": "road_planned",
        "zh": "南科烏橋中路跨曾文溪大橋（接市道173線）",
        "en": "STSP Wuqiao Cross-Zengwen River Bridge",
        "subtype": "arterial",
        "subtypeZh": "重大橋梁",
        "agencyZh": "臺南市政府工務局",
        "countiesZh": "台南市",
        "statusZh": "規劃中（設計作業中）",
        "targetYear": "2029+",
        "officialKm": 3.1,
        "summaryZh": "新建跨曾文溪大橋直接串聯南科園區與麻豆、西港，縮短曾文溪北側通勤至南科時間。",
    },
    "rdp_changnan_bridge": {
        "cat": "road_planned",
        "zh": "彰南大橋（彰化田中－南投名間跨濁水溪）",
        "en": "Changnan Bridge (Changhua–Nantou)",
        "subtype": "arterial",
        "subtypeZh": "重大橋梁",
        "agencyZh": "彰化縣／南投縣政府",
        "countiesZh": "彰化縣・南投縣",
        "statusZh": "規劃中（綜合規劃推動）",
        "targetYear": "2031+",
        "officialKm": 2.4,
        "summaryZh": "跨越濁水溪強化高鐵彰化站與南投集集、竹山、名間生活圈之跨縣快速通行。",
    },
    "rdp_matsu_bridge": {
        "cat": "road_planned",
        "zh": "馬祖大橋建設計畫（南竿－北竿跨海大橋）",
        "en": "Matsu Cross-Sea Bridge (Nangan–Beigan)",
        "subtype": "arterial",
        "subtypeZh": "離島跨海大橋",
        "agencyZh": "交通部公路局／連江縣政府",
        "countiesZh": "連江縣",
        "statusZh": "規劃中（綜合規劃與環評審議中）",
        "targetYear": "2035+",
        "officialKm": 3.16,
        "summaryZh": "跨越馬祖南北竿海峽之跨海大橋，整合兩島醫療、機場與生活圈，徹底解決海象停航困境。",
    },
    "rdp_hsinchu_regional": {
        "cat": "road_planned",
        "zh": "新竹關西外環道・埔東隧道・竹東聯外新闢道路",
        "en": "Hsinchu Guanxi Bypass & Pudong Tunnel Corridors",
        "subtype": "arterial",
        "subtypeZh": "區域幹道",
        "agencyZh": "新竹縣政府",
        "countiesZh": "新竹縣",
        "statusZh": "規劃中",
        "targetYear": "2030+",
        "officialKm": 9.2,
        "summaryZh": "整合關西外環道、竹東埔東隧道、內灣聯外與公道五東延工研院支線等區域改善路廊。",
    },
    "rdp_central_bypasses": {
        "cat": "road_planned",
        "zh": "中南部生活圈外環道（溪湖・斗南・六甲・北港）",
        "en": "Central–South Regional Bypasses (Xihu/Dounan/Liujia)",
        "subtype": "arterial",
        "subtypeZh": "區域外環道",
        "agencyZh": "地方政府／國土署",
        "countiesZh": "彰化縣・雲林縣・台南市",
        "statusZh": "規劃中",
        "targetYear": "2030+",
        "officialKm": 11.8,
        "summaryZh": "包含彰化溪湖外環道、雲林斗南東外環道與北港特一號道路、台南六甲外環道第三期等。",
    },
}


def classify_osm_rail(raw_cat, name, props, coords):
    """Map an OSM railway=construction/proposed way to a curated major project ID."""
    lat_avg = sum(c[1] for c in coords) / len(coords)
    lng_avg = sum(c[0] for c in coords) / len(coords)

    if is_excluded_osm_way(props, name):
        return None

    # Exact & fuzzy matching against authoritative Dec 2026 status
    if any(k in name for k in ("萬大", "LG08", "LG09")):
        return "rc_tpe_wanda"
    if "環狀線" in name:
        if "東環" in name:
            return "rc_tpe_ring_east"
        return "rc_tpe_ring_ns"
    if "汐止東湖" in name:
        return "rc_ntpc_xidong"
    if "南港基隆" in name or "基隆南港" in name:
        return "rc_kl_mrt_p1"
    if "三鶯線八德" in name:
        return "rc_ntpc_sanying_bade"
    if "桃園捷運綠線中壢" in name:
        return "rc_ty_green_zl"
    if name == "G" or "桃園捷運綠線" in name or "航空城支線" in name:
        return "rc_ty_green"
    if "桃園機場捷運中壢" in name:
        return "rc_ty_air_a23"
    if "臺中捷運藍線" in name:
        return "rc_txg_blue"
    if "捷運黃線" in name:
        return "rc_khh_yellow"
    if "岡山路竹" in name:
        if "第二B" in name:
            return "rp_khh_rk_2b"
        return "rc_khh_rk_2a"
    if "小港林園" in name:
        return "rc_khh_red_ly"
    if "縱貫線" in name and 23.4 <= lat_avg <= 23.56:
        return "rc_tra_chiayi_elev"
    if "田中線" in name:
        return "rc_tra_tianzhong"
    if "屏東線" in name:
        return "rc_tra_pingtung_dbl"
    if "南迴線雙線化" in name:
        return "rc_tra_nanhui_dbl"

    # Planned railways
    if "台灣高鐵" in name or "台灣高速鐵路" in name:
        return "rp_thsr_yilan"
    if "民生汐止" in name:
        return "rp_tpe_minxi"
    if "五股泰山" in name:
        return "rp_ntpc_wutai"
    if "泰山板橋" in name:
        return "rp_ntpc_taiban"
    if "桃林" in name or "林口線" in name or "坑子溪橋" in name or props.get("proposed:railway") == "light_rail":
        if 24.98 <= lat_avg <= 25.13 and 121.22 <= lng_avg <= 121.35:
            return "rp_ty_taolin"
    if "綠線彰化延伸" in name:
        return "rp_txg_green_cha"
    if "綠線大坑延伸" in name:
        return "rp_txg_green_dk"
    if "甲后線" in name:
        return "rp_txg_jiahou"
    if "下大安溪橋" in name or "臺中線" in name:
        return "rp_tra_txg_mtn_elev"
    if "糖鐵延伸高鐵雲林" in name:
        return "rp_yun_sugar_hsr"
    if "台南捷運藍線" in name:
        return "rp_tnn_blue"
    if "大寮林園" in name:
        return "rp_khh_daliao"
    if "恆春線" in name:
        return "rp_tra_hengchun"

    # Spatial attribution for unnamed OSM construction/proposed rail ways
    if 25.055 <= lat_avg <= 25.080 and 121.570 <= lng_avg <= 121.588:
        return "rc_tpe_ring_east"
    if 24.980 <= lat_avg <= 25.035 and 121.405 <= lng_avg <= 121.522:
        return "rc_tpe_wanda"
    if 25.060 <= lat_avg <= 25.105 and 121.445 <= lng_avg <= 121.560:
        return "rc_tpe_ring_ns"
    if 24.925 <= lat_avg <= 25.090 and 121.210 <= lng_avg <= 121.320:
        return "rc_ty_green"
    if 22.580 <= lat_avg <= 22.670 and 120.290 <= lng_avg <= 120.390:
        return "rc_khh_yellow"
    if 22.495 <= lat_avg <= 22.565 and 120.350 <= lng_avg <= 120.415:
        return "rc_khh_red_ly"
    if 22.360 <= lat_avg <= 22.510 and 120.505 <= lng_avg <= 120.610:
        return "rc_tra_pingtung_dbl"

    return "__local_rail_construction__" if raw_cat == "rail_construction" else "__local_rail_planned__"


def classify_osm_road(raw_cat, name, props, coords):
    """Map an OSM highway=construction/proposed way to either a major project ID or local bucket."""
    if is_excluded_osm_way(props, name):
        return None

    sub = (props.get("construction") if raw_cat == "road_construction" else props.get("proposed")) or ""
    if sub in NON_DRIVABLE_HW:
        return None
    if props.get("footway") or props.get("cycleway") == "track" and not sub:
        return None

    lat_avg = sum(c[1] for c in coords) / len(coords)
    lng_avg = sum(c[0] for c in coords) / len(coords)

    # Relocated Dec 2026 official status: 國5銜接蘇花改 & 蘇花安 -> road_planned
    if "國道五號銜接蘇花改" in name or ("蔣渭水高速公路" in name and lat_avg < 24.64):
        return "rdp_n5_suhua"
    if "蘇花安" in name:
        return "rdp_suhua_an"

    # Promoted Dec 2026 official status: 高屏二快 -> road_construction
    if "高雄屏東第二快速公路" in name:
        return "rdc_kp2"

    # Major construction roads
    if any(k in name for k in ("國道一號甲線", "竹圍系統交流道", "機場聯絡道", "貨櫃園區聯絡道", "大園支線", "2號隧道", "竹圍大橋")):
        if 25.03 <= lat_avg <= 25.13 and 121.19 <= lng_avg <= 121.33:
            return "rdc_n1a"
    if "淡北道路" in name:
        return "rdc_danbei"
    if "曾文溪橋" in name and "台61" in name:
        return "rdc_t61_zengwen"
    if any(k in name for k in ("西部濱海快速公路", "西濱", "香山出口匝道", "鹽港溪橋", "浸水橋", "大庄橋", "大庄入口", "大庄出口", "美山入口", "美山出口", "內湖入口", "內湖出口", "溪州交流道", "鳳岡交流道")):
        if raw_cat == "road_construction":
            return "rdc_t61_north_elev"
    if "觀音大溪線" in name or "觀音交流道" in name:
        return "rdc_t66_elev"
    if any(k in name for k in ("東豐快速道路", "公老坪山隧道", "豐勢交流道")):
        return "rdc_dongfeng"
    if "臺南都會區北外環" in name:
        return "rdc_tnn_north_ring"
    if "台27甲線延伸" in name:
        return "rdc_t27a_ligang"
    if any(k in name for k in ("林口交流道", "造橋交流道", "楠梓交流道")):
        return "rdc_n1_interchanges"
    if "台一線替代道路第1期" in name:
        return "rdc_t1_alt_p1"
    if "市政路延伸" in name:
        return "rdc_txg_shizheng"
    if "105市道" in name:
        return "rdc_c105_linkou"
    if any(k in name for k in ("航空城大道", "群英大道")):
        return "rdc_aerotropolis_rds"
    if "高鐵橋下道路延伸優先路段" in name:
        return "rdc_hsr_bridge_khh"
    if "安平漁港跨港大橋" in name:
        return "rdc_anping_bridge"
    if "水底寮外環道" in name:
        return "rdc_shuidiliao"
    if "寶華大橋" in name or "崙天大橋" in name:
        return "rdc_east_bridges"

    # Major planned roads
    if any(k in name for k in ("國道7號", "大寮系統交流道", "大坪頂交流道", "臨海交流道", "鳥松交流道")):
        return "rdp_n7_khh"
    if any(k in name for k in ("楊梅頭份高架", "湖口隧道", "湖新隧道", "竹北轉接道", "湖口第二交流道", "新竹系統交流道")):
        return "rdp_n1_yangtou"
    if "花東高/花東快" in name or "花東快" in name or "吉安系統" in name or "崇德服務區" in name:
        return "rdp_huadong_exp"
    if "屏南快速公路" in name:
        return "rdp_pingnan_exp"
    if "台82線延伸" in name:
        return "rdp_t82_chukou"
    if "後龍汶水線延伸" in name or "新東大橋接台72" in name:
        return "rdp_t72_t61"
    if "台2庚延伸" in name or "礁溪外環道" in name:
        return "rdp_t2g_jiaoxi"
    if "關渡新橋" in name:
        return "rdp_guandu_bridge"
    if "安坑一號道路" in name:
        return "rdp_ankeng_no1"
    if any(k in name for k in ("跨越頭前溪", "台一線替代道路第2期", "台一線替代道路第3期", "光明六路延伸至西濱", "高鐵橋下道路第二期", "高鐵橋下道路第一期")):
        return "rdp_touqian_alt"
    if "鹽水溪環河快速" in name:
        return "rdp_tnn_yanshui"
    if "跨曾文溪大橋" in name or "南科烏橋中路" in name:
        return "rdp_nanke_zengwen"
    if "彰南大橋" in name:
        return "rdp_changnan_bridge"
    if "馬祖大橋" in name:
        return "rdp_matsu_bridge"
    if any(k in name for k in ("關西外環道", "埔東隧道", "內灣地區聯外", "工研院中興院區支線", "經國大橋", "客雅大道", "R1 道路")):
        return "rdp_hsinchu_regional"
    if any(k in name for k in ("溪湖外環道", "斗南東外環", "六甲外環道", "北港特一號")):
        return "rdp_central_bypasses"

    return "__local_road_construction__" if raw_cat == "road_construction" else "__local_road_planned__"


def build_supplemented_geometries(rail_tracks, hw_segs):
    """Exact real-track slices + authoritative smooth alignments for major official corridors missing from OSM."""
    supp = defaultdict(list)

    tra_west = rail_tracks["lines"]["TRA_WEST"]["lines"]
    tra_east = rail_tracks["lines"]["TRA_EAST"]["lines"]
    tra_coast = rail_tracks["lines"]["TRA_COAST"]["lines"]
    tra_south = rail_tracks["lines"]["TRA_SOUTH"]["lines"]

    hw_by_id = {s["id"]: s["lines"] for s in hw_segs["segments"]}

    # --- 1. Exact real-track slices for rail_construction ---
    # 台鐵桃園都會區鐵路地下化 (鳳鳴 24.972,121.335 -> 平鎮 24.922,121.204)
    supp["rc_tra_taoyuan_ug"].extend(slice_track_between(tra_west, [24.972, 121.335], [24.922, 121.204]))
    # 台鐵臺南市區鐵路地下化 (大橋 23.019,120.224 -> 南臺南 22.952,120.225)
    supp["rc_tra_tainan_ug"].extend(slice_track_between(tra_west, [23.019, 120.224], [22.952, 120.225]))
    # 台鐵花東鐵路雙軌電氣化 (花蓮 23.993,121.601 -> 知本 22.710,121.060)
    supp["rc_tra_huadong_dbl"].extend(slice_track_between(tra_east, [23.993, 121.601], [22.710, 121.060]))
    # 台鐵屏東線潮州－枋寮雙軌化 (潮州 22.550,120.536 -> 枋寮 22.368,120.595)
    supp["rc_tra_pingtung_dbl"].extend(slice_track_between(tra_south, [22.550, 120.536], [22.368, 120.595]))

    # 桃園捷運棕線主線 (桃園火車站 -> 龜山 -> 迴龍)
    supp["rc_ty_brown"].append(catmull_rom_smooth([
        [24.9892, 121.3135],  # BRH01 桃園車站
        [24.9929, 121.3204],  # BRH02 桃園巨蛋
        [24.9951, 121.3340],  # BRH03 龜山工業區/山鶯
        [25.0011, 121.3484],  # BRH04 龜山國中
        [25.0079, 121.3646],  # BRH05 嶺頂
        [25.0165, 121.3847],  # BRH06 龍華科大
        [25.0218, 121.4117],  # BRH07 迴龍站 (接中和新蘆線/萬大線)
    ]))

    # --- 2. Exact real-track slices + authoritative corridors for rail_planned ---
    # 基隆捷運第二階段 (八堵 25.108,121.729 -> 基隆 25.134,121.739)
    supp["rp_kl_mrt_p2"].extend(slice_track_between(tra_west, [25.1085, 121.7290], [25.1342, 121.7390]))
    # 台鐵海線雙軌化 (談文 24.656,120.858 -> 追分 24.121,120.570)
    supp["rp_tra_coast_dbl"].extend(slice_track_between(tra_coast, [24.656, 120.858], [24.121, 120.570]))
    # 台鐵宜蘭至羅東鐵路高架化 (四城 24.787,121.763 -> 冬山 24.636,121.792)
    supp["rp_tra_yilan_elev"].extend(slice_track_between(tra_east, [24.787, 121.763], [24.636, 121.792]))
    # 台鐵彰化市區鐵路高架化 (大肚溪南 24.104,120.556 -> 花壇北 24.041,120.539)
    supp["rp_tra_changhua_elev"].extend(slice_track_between(tra_west, [24.104, 120.556], [24.041, 120.539]))
    # 台鐵大慶至烏日高架化 (24.119,120.648 -> 24.109,120.618)
    supp["rp_tra_txg_mtn_elev"].extend(slice_track_between(tra_west, [24.119, 120.648], [24.109, 120.618]))

    # 高鐵延伸屏東計畫 (高雄方案: 左營 -> 高雄車站 -> 仁武/鳳山北 -> 屏東六塊厝)
    supp["rp_thsr_pingtung"].append(catmull_rom_smooth([
        [22.6873, 120.3075],  # 高鐵左營站
        [22.6620, 120.2960],  # 內惟/美術館地下段
        [22.6397, 120.3021],  # 高雄車站共構
        [22.6382, 120.3360],  # 科工館/鳳山北
        [22.6425, 120.3820],  # 後庄/大樹南
        [22.6510, 120.4220],  # 跨高屏溪
        [22.6650, 120.4648],  # 高鐵屏東站 (六塊厝)
    ]))

    # 中和光復線 (中和秀朗橋 -> 公館 -> 國父紀念館 -> 松山機場)
    supp["rp_tpe_zhgf"].append(catmull_rom_smooth([
        [24.9906, 121.5245],  # 秀朗橋
        [25.0040, 121.5290],  # 永和/福和橋
        [25.0149, 121.5342],  # 公館
        [25.0255, 121.5520],  # 基隆路/通化
        [25.0413, 121.5576],  # 國父紀念館
        [25.0525, 121.5576],  # 光復北路
        [25.0630, 121.5520],  # 松山機場
    ]))

    # 社子輕軌 (東西線 + 南北線)
    supp["rp_tpe_shezi"].append(catmull_rom_smooth([
        [25.1078, 121.4712],  # 社子島西端
        [25.1025, 121.4875],  # 社子島核心
        [25.0955, 121.5060],  # 社子中正路
        [25.1030, 121.5225],  # 芝山站
        [25.1135, 121.5310],  # 天母
    ]))
    supp["rp_tpe_shezi"].append(catmull_rom_smooth([
        [25.1025, 121.4875],  # 社子島核心
        [25.0865, 121.5055],  # 社子街
        [25.0752, 121.5112],  # 延平北路
        [25.0630, 121.5129],  # 大橋頭站
    ]))

    # 淡海輕軌藍海線二期 (V26 漁人碼頭 -> 老街 -> 淡水站)
    supp["rp_ntpc_dlrt_b2"].append(catmull_rom_smooth([
        [25.1823, 121.4160],  # V26 漁人碼頭
        [25.1795, 121.4255],  # 沙崙/油車口
        [25.1745, 121.4342],  # 紅毛城
        [25.1705, 121.4408],  # 淡水老街
        [25.1678, 121.4455],  # 淡水站
    ]))

    # 八里輕軌 (V26 -> 淡江大橋 -> 八里左岸 -> 台北港)
    supp["rp_ntpc_bali"].append(catmull_rom_smooth([
        [25.1823, 121.4160],  # 漁人碼頭
        [25.1765, 121.4125],  # 淡江大橋北端
        [25.1660, 121.4120],  # 淡江大橋南端 (八里)
        [25.1580, 121.4045],  # 十三行文化公園
        [25.1495, 121.3945],  # 八里市區
        [25.1480, 121.3840],  # 臺北港特區
    ]))

    # 深坑輕軌 (動物園 -> 深坑 -> 石碇服務區)
    supp["rp_ntpc_shenkeng"].append(catmull_rom_smooth([
        [24.9982, 121.5794],  # 動物園站
        [25.0020, 121.5920],  # 景美溪北側
        [25.0028, 121.6085],  # 深坑文化街
        [25.0012, 121.6225],  # 深坑老街
        [25.0025, 121.6400],  # 石碇服務區
    ]))

    # 桃園捷運橘線 (桃園巨蛋 -> 中路 -> 中壢工業區 -> 平鎮 -> 龍潭)
    supp["rp_ty_orange"].append(catmull_rom_smooth([
        [24.9929, 121.3204],  # 桃園巨蛋
        [24.9940, 121.2980],  # 中路特區
        [24.9780, 121.2620],  # 內壢北
        [24.9675, 121.2420],  # 中壢工業區
        [24.9495, 121.2255],  # 中壢/平鎮北
        [24.9180, 121.2130],  # 平鎮市區
        [24.8880, 121.2140],  # 山仔頂
        [24.8640, 121.2155],  # 龍潭轉運站
    ]))

    # 桃園捷運青線 (桃園車站 -> 大竹 -> 青埔高鐵 A18)
    supp["rp_ty_cyan"].append(catmull_rom_smooth([
        [24.9892, 121.3135],  # 桃園車站
        [25.0010, 121.2960],  # 藝文南/中路
        [25.0160, 121.2640],  # 大竹
        [25.0135, 121.2145],  # 高鐵桃園站 A18
    ]))

    # 桃園捷運綠線延伸大溪 (八德 G01 -> 埔頂轉運站)
    supp["rp_ty_green_daxi"].append(catmull_rom_smooth([
        [24.9300, 121.2810],  # 八德 G01
        [24.9160, 121.2815],  # 仁德公園
        [24.9010, 121.2810],  # 埔頂轉運站
    ]))

    # 大新竹輕軌紅線 (新竹車站 -> 光復路 -> 竹科 -> 高鐵新竹站 -> 竹北)
    supp["rp_hsz_red"].append(catmull_rom_smooth([
        [24.8016, 120.9716],  # 新竹車站
        [24.7970, 120.9925],  # 清大光復路
        [24.7875, 121.0075],  # 交大/光復園區門戶
        [24.7820, 121.0205],  # 竹科新莊站
        [24.7955, 121.0315],  # 慈雲路/經國橋
        [24.8080, 121.0402],  # 高鐵新竹站
        [24.8268, 121.0210],  # 竹北縣政特區
    ]))

    # 台中捷運橘線 (台中國際機場 -> 大雅 -> 水湳 -> 台中車站 -> 大里 -> 霧峰)
    supp["rp_txg_orange"].append(catmull_rom_smooth([
        [24.2640, 120.6205],  # 臺中國際機場
        [24.2470, 120.6350],  # 清泉崗/沙鹿東
        [24.2260, 120.6480],  # 大雅
        [24.1940, 120.6580],  # 水湳經貿園區
        [24.1720, 120.6690],  # 文心中清 (接綠線)
        [24.1510, 120.6845],  # 一中/中國醫
        [24.1368, 120.6850],  # 臺中車站
        [24.1170, 120.6850],  # 中興大學/國光路
        [24.0985, 120.6870],  # 大里
        [24.0640, 120.6990],  # 霧峰
    ]))

    # 台中捷運藍線延伸太平 (帝國糖廠 -> 太平)
    supp["rp_txg_blue_taiping"].append(catmull_rom_smooth([
        [24.1355, 120.6930],  # 帝國糖廠 B20
        [24.1325, 120.7080],  # 樂業路/太平橋
        [24.1265, 120.7205],  # 太平中平路
        [24.1245, 120.7330],  # 太平區公所
    ]))

    # 台中捷運屯區紫線 (大坑 -> 太平 -> 大里 -> 烏日大慶)
    supp["rp_txg_purple"].append(catmull_rom_smooth([
        [24.1815, 120.7295],  # 大坑經補庫
        [24.1560, 120.7220],  # 祥順路/廍子
        [24.1310, 120.7180],  # 太平中山/中平
        [24.1045, 120.7020],  # 大里十九甲
        [24.0980, 120.6780],  # 大里德芳南路
        [24.1185, 120.6480],  # 大慶站 (接綠線/台鐵)
    ]))

    # 台中捷運崇德豐原紅線 (豐原 -> 潭子 -> 洲際 -> 北屯崇德)
    supp["rp_txg_red"].append(catmull_rom_smooth([
        [24.2525, 120.7205],  # 豐原中正路
        [24.2340, 120.6960],  # 社口
        [24.2120, 120.6920],  # 潭子西/崇德北
        [24.1980, 120.6865],  # 洲際棒球場/臺中巨蛋
        [24.1720, 120.6855],  # 文心崇德 (接綠線)
        [24.1535, 120.6845],  # 新民高中
    ]))

    # 彰化捷運大竹鹿港線 (大竹 -> 金馬 -> 彰化車站 -> 和美 -> 鹿港)
    supp["rp_cha_lukang"].append(catmull_rom_smooth([
        [24.0845, 120.5795],  # 大竹
        [24.0890, 120.5585],  # 金馬站 (接中捷綠線)
        [24.0815, 120.5385],  # 彰化火車站
        [24.0920, 120.5060],  # 彰美/和美南
        [24.0720, 120.4640],  # 頂番婆
        [24.0565, 120.4355],  # 鹿港轉運站
    ]))

    # 嘉義捷運藍線 (高鐵嘉義 -> 太保 -> 嘉義車站)
    supp["rp_cyi_blue"].append(catmull_rom_smooth([
        [23.4595, 120.3232],  # 高鐵嘉義站
        [23.4625, 120.3650],  # 太保/嘉義交流道
        [23.4730, 120.4120],  # 世賢八德
        [23.4791, 120.4411],  # 台鐵嘉義站
    ]))

    # 台南捷運藍線延伸線 (仁德 -> 歸仁 -> 高鐵台南站 + 關廟)
    supp["rp_tnn_blue_ext"].append(catmull_rom_smooth([
        [22.9715, 120.2385],  # 仁德轉運站
        [22.9685, 120.2680],  # 仁德市區
        [22.9675, 120.2940],  # 歸仁市區
        [22.9620, 120.3315],  # 關廟
    ]))
    supp["rp_tnn_blue_ext"].append(catmull_rom_smooth([
        [22.9675, 120.2940],  # 歸仁分岔
        [22.9420, 120.2890],  # 歸仁南
        [22.9248, 120.2857],  # 高鐵臺南站
    ]))

    # 台南捷運綠線 (平實轉運站 -> 台南車站 -> 安平)
    supp["rp_tnn_green"].append(catmull_rom_smooth([
        [22.9965, 120.2355],  # 平實轉運站
        [22.9972, 120.2128],  # 臺南車站
        [22.9925, 120.1975],  # 西門圓環/美術館
        [22.9910, 120.1755],  # 市政府/永華路
        [22.9915, 120.1590],  # 安平億載金城
    ]))

    # 台南捷運紅線 (大林 -> 台南機場 -> 奇美 -> 嘉藥 -> 湖內)
    supp["rp_tnn_red"].append(catmull_rom_smooth([
        [22.9735, 120.2170],  # 大林/文化中心
        [22.9505, 120.2145],  # 臺南機場
        [22.9345, 120.2260],  # 奇美博物館/保安
        [22.9210, 120.2285],  # 嘉南藥理大學
        [22.8890, 120.2420],  # 高捷大湖站轉乘
    ]))

    # 台南捷運深綠線 (高鐵台南站 -> 新化 -> 南科 -> 善化)
    supp["rp_tnn_darkgreen"].append(catmull_rom_smooth([
        [22.9248, 120.2857],  # 高鐵臺南站
        [22.9740, 120.3040],  # 歸仁北
        [23.0355, 120.3080],  # 新化
        [23.0810, 120.2950],  # 新市
        [23.1095, 120.2785],  # 南部科學園區
        [23.1332, 120.3065],  # 善化車站
    ]))

    # 高雄捷運紫線 (民族 -> 左營高鐵 -> 楠梓 -> 高雄大學 -> 燕巢 -> 義大 -> 佛光山)
    supp["rp_khh_purple"].append(catmull_rom_smooth([
        [22.6395, 120.3155],  # 民族車站
        [22.6873, 120.3075],  # 左營高鐵
        [22.7160, 120.2960],  # 楠梓產業園區
        [22.7340, 120.2840],  # 高雄大學
        [22.7525, 120.3260],  # 高科大第一校區
        [22.7650, 120.3690],  # 樹德科大/燕巢
        [22.7640, 120.4025],  # 義大醫院/義大世界
        [22.7495, 120.4430],  # 佛光山
    ]))

    # 高雄捷運旗津線 (凱旋中華 -> 旗津 -> 哈瑪星)
    supp["rp_khh_qijin"].append(catmull_rom_smooth([
        [22.5960, 120.3075],  # 凱旋中華
        [22.5870, 120.2940],  # 跨港隧道
        [22.5960, 120.2795],  # 旗津中洲
        [22.6125, 120.2685],  # 旗津老街/海水浴場
        [22.6215, 120.2740],  # 哈瑪星
    ]))

    # 高雄捷運林園東港線 (RL7 -> 新園 -> 東港 -> 大鵬灣)
    supp["rp_khh_donggang"].append(catmull_rom_smooth([
        [22.4985, 120.4055],  # RL7 林園工業區
        [22.4900, 120.4320],  # 跨高屏溪/新園烏龍
        [22.4680, 120.4495],  # 東港市區
        [22.4525, 120.4785],  # 大鵬灣
    ]))

    # --- 3. Road Construction Supplements / Completions ---
    # 高屏二快完整 22.6km 路廊 (補齊高屏溪西側至左營高鐵段，與 OSM 屏東端銜接)
    supp["rdc_kp2"].append(catmull_rom_smooth([
        [22.6880, 120.3085],  # 左營高鐵/國10起點
        [22.6950, 120.3350],  # 國1仁武系統
        [22.7030, 120.3710],  # 仁武/國7系統
        [22.7120, 120.4150],  # 大樹
        [22.7195, 120.4580],  # 跨高屏溪新橋
        [22.7195, 120.4840],  # 銜接 OSM 國3九如屏東端
    ]))

    # --- 4. Road Planned Supplements / Completions ---
    # 蘇花安第3段：和仁－崇德 (15.1km 長隧道，補齊 OSM 未畫的南段)
    supp["rdp_suhua_an"].append(catmull_rom_smooth([
        [24.2535, 121.7205],  # 和仁北端 (接中仁隧道)
        [24.2220, 121.6910],  # 清水山長隧道段
        [24.1910, 121.6670],  # 大清水/崇德北
        [24.1650, 121.6525],  # 崇德服務區/太魯閣口
    ]))

    # 屏南快速公路南段補完 (銜接 OSM 潮州/枋寮端一路南延至楓港、車城、恆春)
    supp["rdp_pingnan_exp"].append(catmull_rom_smooth([
        [22.5700, 120.5390],  # 竹田/台88系統
        [22.5120, 120.5620],  # 潮州東
        [22.4495, 120.5735],  # 銜接 OSM 終點 (新埤/佳冬)
        [22.3750, 120.6060],  # 枋寮東
        [22.2780, 120.6580],  # 枋山
        [22.1935, 120.6920],  # 楓港
        [22.0760, 120.7205],  # 車城
        [22.0125, 120.7420],  # 恆春鎮北端
    ]))

    # 國道2號甲線延伸至台61線 (大園 -> 台61)
    supp["rdp_n2a_t61"].append(catmull_rom_smooth([
        [25.0690, 121.1965],  # 國2甲大園端
        [25.0755, 121.1810],  # 圳頭
        [25.0815, 121.1685],  # 台61線大園系統
    ]))

    # 國道1號后里－大雅拓寬 (slice real Freeway 1 geometry)
    n1_fc = hw_by_id.get("n1-fengyuan-changhua", [])
    supp["rdp_n1_houli_daya"].extend(slice_track_between(n1_fc, [24.335, 120.717], [24.216, 120.650]))

    # 國道1號五堵－汐止拓寬 (slice real Freeway 1 geometry)
    n1_kw = hw_by_id.get("n1-keelung-wudu", [])
    n1_wy = hw_by_id.get("n1-wudu-yuanshan", [])
    supp["rdp_n1_wudu_xizhi"].extend(slice_track_between(n1_kw + n1_wy, [25.084, 121.682], [25.066, 121.640]))

    # 台61線西濱快速公路南延高雄 (曾文溪橋南 -> 安南 -> 茄萣 -> 永安 -> 彌陀 -> 梓官 -> 楠梓台17)
    supp["rdp_t61_south_khh"].append(catmull_rom_smooth([
        [23.0710, 120.0980],  # 曾文溪橋南端
        [23.0300, 120.1180],  # 台南安南/鹿耳門
        [22.9780, 120.1510],  # 四草/安平外海側
        [22.9310, 120.1745],  # 黃金海岸/茄萣北
        [22.8850, 120.1840],  # 興達港/茄萣
        [22.8250, 120.2120],  # 永安
        [22.7760, 120.2360],  # 彌陀
        [22.7420, 120.2510],  # 梓官
        [22.7120, 120.2810],  # 楠梓/左營台17線
    ]))

    # 台62線瑞濱延伸至宜蘭頭城
    supp["rdp_t62_yilan"].append(catmull_rom_smooth([
        [25.1255, 121.8165],  # 台62瑞濱端
        [25.0650, 121.8620],  # 雙溪/貢寮西
        [24.9920, 121.8740],  # 大溪山區隧道段
        [24.9180, 121.8550],  # 梗枋/外澳西
        [24.8550, 121.8180],  # 頭城交流道周邊
    ]))

    # 台86線向東延伸內門台3線
    supp["rdp_t86_neimen"].append(catmull_rom_smooth([
        [22.9565, 120.3380],  # 台86關廟東端
        [22.9590, 120.3760],  # 龍崎牛埔
        [22.9480, 120.4190],  # 內門台3線
    ]))

    return supp


def main():
    with open(RAIL_TRACKS_PATH, "r", encoding="utf-8") as f:
        rail_tracks = json.load(f)
    with open(HW_SEGS_PATH, "r", encoding="utf-8") as f:
        hw_segs = json.load(f)

    ways = load_geojsonseq(OSM_WAYS_PATH)
    extra = load_geojsonseq(OSM_EXTRA_PATH)
    print(f"Loaded OSM ways={len(ways)}, extra={len(extra)}")

    major_lines = defaultdict(list)
    major_way_counts = defaultdict(int)
    local_buckets = defaultdict(list)  # (cat, county_id) -> list of (line, name)

    seen_osm_geom = set()

    def add_line_to_bucket(pid, coords, raw_name):
        # Convert [lng, lat] -> [lat, lng] & validate bounds
        pts = [[c[1], c[0]] for c in coords if in_tw_bounds(c[1], c[0])]
        if len(pts) < 2:
            return
        sig = (pid, round(pts[0][0], 5), round(pts[0][1], 5), round(pts[-1][0], 5), round(pts[-1][1], 5), len(pts))
        if sig in seen_osm_geom:
            return
        seen_osm_geom.add(sig)

        if pid.startswith("__local_"):
            cat = pid.replace("__local_", "").rstrip("_")
            mid = pts[len(pts) // 2]
            cid, _, _ = nearest_county(mid[0], mid[1])
            local_buckets[(cat, cid)].append((pts, raw_name))
        else:
            major_lines[pid].append(pts)
            major_way_counts[pid] += 1

    # 1. Process primary OSM ways
    for ft in ways:
        p = ft.get("properties", {})
        coords = ft["geometry"]["coordinates"]
        name = p.get("name") or p.get("ref") or p.get("description") or ""

        r = p.get("railway")
        if r in ("construction", "proposed"):
            raw_cat = "rail_construction" if r == "construction" else "rail_planned"
            pid = classify_osm_rail(raw_cat, name, p, coords)
            if pid:
                add_line_to_bucket(pid, coords, name)
            continue

        h = p.get("highway")
        if h in ("construction", "proposed"):
            raw_cat = "road_construction" if h == "construction" else "road_planned"
            pid = classify_osm_road(raw_cat, name, p, coords)
            if pid:
                add_line_to_bucket(pid, coords, name)

    # 2. Process prefixed extra ways (e.g., proposed:railway=light_rail for 桃林輕軌)
    for ft in extra:
        p = ft.get("properties", {})
        coords = ft["geometry"]["coordinates"]
        name = p.get("name") or p.get("ref") or p.get("description") or ""
        if p.get("proposed:railway") in ("light_rail", "subway", "rail", "monorail") and p.get("railway") not in ("construction", "proposed"):
            pid = classify_osm_rail("rail_planned", name, p, coords)
            if pid:
                add_line_to_bucket(pid, coords, name)
        elif p.get("construction:railway") in ("light_rail", "subway", "rail", "monorail") and p.get("railway") not in ("construction", "proposed"):
            pid = classify_osm_rail("rail_construction", name, p, coords)
            if pid:
                add_line_to_bucket(pid, coords, name)

    # 3. Merge supplemented authoritative geometries
    supp = build_supplemented_geometries(rail_tracks, hw_segs)
    for pid, slines in supp.items():
        for sl in slines:
            if len(sl) >= 2:
                major_lines[pid].append(sl)

    # 4. Assemble final 4-category catalog
    categories_out = {
        "rail_construction": [],
        "rail_planned": [],
        "road_construction": [],
        "road_planned": [],
    }

    for pid, meta in MAJOR_PROJECTS.items():
        raw_segs = major_lines.get(pid, [])
        if not raw_segs:
            print(f"WARNING: Major project {pid} ({meta['zh']}) has no geometry!")
            continue
        merged = merge_connected_lines(raw_segs, snap_deg=0.00022)
        simplified = []
        for seg in merged:
            s = round_line(dp_simplify(seg, 0.00009))
            if len(s) >= 2:
                simplified.append(s)
        if not simplified:
            continue

        all_pts = [pt for ln in simplified for pt in ln]
        lats = [p[0] for p in all_pts]
        lngs = [p[1] for p in all_pts]
        center = [round((min(lats) + max(lats)) / 2, 5), round((min(lngs) + max(lngs)) / 2, 5)]
        geom_km = round(sum(polyline_km(ln) for ln in simplified), 1)
        length_km = meta.get("officialKm") or geom_km

        src = "OSM實軌" if major_way_counts[pid] > 0 and pid not in supp else (
            "OSM實軌＋官方路廊" if major_way_counts[pid] > 0 and pid in supp else "交通部／捷運局官方核定路廊"
        )

        categories_out[meta["cat"]].append({
            "id": pid,
            "cat": meta["cat"],
            "tier": "major",
            "zh": meta["zh"],
            "en": meta["en"],
            "subtype": meta["subtype"],
            "subtypeZh": meta["subtypeZh"],
            "agencyZh": meta["agencyZh"],
            "countiesZh": meta["countiesZh"],
            "statusZh": meta["statusZh"],
            "targetYear": meta["targetYear"],
            "lengthKm": length_km,
            "geomKm": geom_km,
            "osmWays": major_way_counts[pid],
            "sourceZh": src,
            "summaryZh": meta["summaryZh"],
            "center": center,
            "bbox": [round(min(lats), 5), round(min(lngs), 5), round(max(lats), 5), round(max(lngs), 5)],
            "lines": simplified,
        })

    # 5. Assemble county-grouped local OSM construction/proposed segments (visible at zoom >= 12)
    county_meta_map = {c[0]: (c[1], c[2]) for c in COUNTY_CENTERS}
    local_cat_labels = {
        "rail_construction": ("興建中地方軌道段", "Local Rail Under Construction", "軌道施工", "興建中（OSM 實測）"),
        "rail_planned": ("規劃中地方軌道段", "Local Planned Rail Segments", "軌道規劃", "規劃中（OSM 標註）"),
        "road_construction": ("興建中地方道路與市區開闢路網", "Local Roads Under Construction", "地方道路施工", "興建中（OSM 實測道路）"),
        "road_planned": ("規劃中都市計畫道路與聯外路網", "Local Urban Planned Roads", "計畫道路", "規劃中（OSM 計畫道路）"),
    }

    for (cat, cid), items in sorted(local_buckets.items()):
        if not items:
            continue
        czh, cen = county_meta_map.get(cid, ("台灣", "Taiwan"))
        lbl_zh, lbl_en, sub_zh, status_zh = local_cat_labels[cat]
        segs = [it[0] for it in items]
        names = sorted({it[1].strip() for it in items if it[1] and it[1].strip()})
        merged = merge_connected_lines(segs, snap_deg=0.00014)
        simplified = []
        for seg in merged:
            s = round_line(dp_simplify(seg, 0.00012))
            if len(s) >= 2 and polyline_km(s) >= 0.02:
                simplified.append(s)
        if not simplified:
            continue

        all_pts = [pt for ln in simplified for pt in ln]
        lats = [p[0] for p in all_pts]
        lngs = [p[1] for p in all_pts]
        center = [round((min(lats) + max(lats)) / 2, 5), round((min(lngs) + max(lngs)) / 2, 5)]
        geom_km = round(sum(polyline_km(ln) for ln in simplified), 1)
        sample_names = "、".join(names[:8]) + (" 等" if len(names) > 8 else "")

        categories_out[cat].append({
            "id": f"local_{cat}_{cid}",
            "cat": cat,
            "tier": "local",
            "zh": f"{czh}{lbl_zh}（{len(simplified)}段）",
            "en": f"{cen} {lbl_en} ({len(simplified)} segs)",
            "subtype": "local",
            "subtypeZh": sub_zh,
            "agencyZh": f"{czh}政府／各區公所（OSM 路網）",
            "countiesZh": czh,
            "statusZh": status_zh,
            "targetYear": "分期推動",
            "lengthKm": geom_km,
            "geomKm": geom_km,
            "osmWays": len(items),
            "sourceZh": "OpenStreetMap 2026-12 全台圖資",
            "summaryZh": (f"涵蓋 {sample_names} 等 {len(items)} 筆 OSM 標註路段，放大至近景自動顯示。" if sample_names else f"涵蓋 {czh} 轄內 {len(items)} 筆 OSM 標註施工／計畫路段，放大至近景自動顯示。"),
            "center": center,
            "bbox": [round(min(lats), 5), round(min(lngs), 5), round(max(lats), 5), round(max(lngs), 5)],
            "lines": simplified,
        })

    # Summary statistics per category
    stats = {}
    total_projects = 0
    total_major = 0
    total_segments = 0
    total_points = 0
    for cat, items in categories_out.items():
        major_cnt = sum(1 for x in items if x["tier"] == "major")
        local_cnt = sum(1 for x in items if x["tier"] == "local")
        seg_cnt = sum(len(x["lines"]) for x in items)
        pt_cnt = sum(len(ln) for x in items for ln in x["lines"])
        km_sum = round(sum(x["lengthKm"] for x in items if x["tier"] == "major"), 1)
        osm_ways_sum = sum(x["osmWays"] for x in items)
        stats[cat] = {
            "majorCount": major_cnt,
            "localClusterCount": local_cnt,
            "segmentCount": seg_cnt,
            "pointCount": pt_cnt,
            "majorKm": km_sum,
            "osmWayCount": osm_ways_sum,
        }
        total_projects += len(items)
        total_major += major_cnt
        total_segments += seg_cnt
        total_points += pt_cnt

    payload = {
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source": "OpenStreetMap Taiwan (2026-12) + MOTC / Railway Bureau / Freeway Bureau / Highway Bureau / Metro Bureaus",
        "stats": stats,
        "totals": {
            "majorProjects": total_major,
            "totalEntries": total_projects,
            "totalSegments": total_segments,
            "totalPoints": total_points,
        },
        "categories": categories_out,
    }

    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))

    size_kb = os.path.getsize(OUT_PATH) / 1024
    print(f"\nWrote {OUT_PATH} ({size_kb:.1f} KB)")
    for cat, st in stats.items():
        print(f"  {cat:18s}: major={st['majorCount']:2d} ({st['majorKm']:6.1f} km), localClusters={st['localClusterCount']:2d}, segs={st['segmentCount']:4d}, pts={st['pointCount']:5d}, osmWays={st['osmWayCount']:4d}")
    print(f"  TOTAL: major={total_major}, entries={total_projects}, segs={total_segments}, pts={total_points}")


if __name__ == "__main__":
    main()
