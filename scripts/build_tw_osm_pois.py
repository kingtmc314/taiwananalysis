#!/usr/bin/env python3
"""
Build comprehensive all-Taiwan 22-county OSM POI packs from /tmp/tw-pois-v3.geojsonseq
with rich structured metadata (hotels, malls, convenience stores, petrol stations,
EV chargers/battery-swap, restaurants, cafes/tea/bakeries, schools, medical, civic,
fitness, and curated webcams/events).

Pass --patch-rail only if you explicitly want to recompute station countyId in tw-rail-tracks.json.
"""

import json
import os
import re
import sys
import time
from collections import defaultdict

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT_DIR, "public", "data")
COUNTIES_GEO = os.path.join(DATA_DIR, "tw-22-counties.geojson")
RAIL_TRACKS = os.path.join(DATA_DIR, "tw-rail-tracks.json")

DEFAULT_POIS_PATH = os.environ.get("POIS_PATH") or "/tmp/tw-pois-v3.geojsonseq"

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

CUISINE_ZH = {
    "chinese": "中式料理",
    "taiwanese": "台式料理",
    "japanese": "日式料理",
    "ramen": "拉麵",
    "sushi": "壽司",
    "hotpot": "火鍋",
    "hot_pot": "火鍋",
    "korean": "韓式料理",
    "thai": "泰式料理",
    "vietnamese": "越式料理",
    "italian": "義式料理",
    "pizza": "披薩義式",
    "pasta": "義大利麵",
    "american": "美式漢堡",
    "burger": "美式漢堡",
    "steak_house": "牛排西餐",
    "steak": "牛排西餐",
    "seafood": "海鮮料理",
    "noodle": "麵食小吃",
    "noodles": "麵食小吃",
    "dumpling": "餃子點心",
    "chicken": "炸雞速食",
    "fried_chicken": "炸雞速食",
    "vegetarian": "蔬食素食",
    "vegan": "純素蔬食",
    "bbq": "燒烤炭火",
    "barbecue": "燒烤炭火",
    "breakfast": "早午餐",
    "brunch": "早午餐",
    "curry": "咖哩料理",
    "indian": "印度料理",
    "french": "法式料理",
    "mexican": "墨式料理",
    "dim_sum": "港式點心",
    "cantonese": "港粵料理",
    "teppanyaki": "鐵板燒",
    "izakaya": "居酒屋",
    "bento": "便當快餐",
    "bubble_tea": "手搖茶飲",
    "coffee_shop": "咖啡飲品",
    "dessert": "甜點冰品",
    "ice_cream": "冰品甜點",
    "bakery": "烘焙麵包",
    "cake": "蛋糕甜點",
    "regional": "在地美食",
    "asian": "亞洲料理",
    "western": "西式料理",
    "international": "異國料理",
}

MALL_KEYWORD_RE = re.compile(
    r"百貨|購物中心|購物廣場|Outlet|SOGO|新光三越|遠東|遠百|微風|漢神|夢時代|京站|誠品生活|LaLaport|MITSUI|華泰名品城|GLOBAL\s*MALL|環球購物|ATT|美麗華|統一時代|Taipei\s*101|義大|統領|大江|中友|廣三|勤美|Tiger\s*City|南紡|大遠百",
    re.I,
)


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
        with open(geojson_path, "r", encoding="utf-8") as f:
            fc = json.load(f)
        self.counties = []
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
                bbox = (min(xs), min(ys), max(xs), max(ys))
                poly_entries.append((bbox, poly))
            self.counties.append((cid, poly_entries))

    def classify(self, lat, lng):
        for cid, poly_entries in self.counties:
            for (minx, miny, maxx, maxy), rings in poly_entries:
                if lng < minx or lng > maxx or lat < miny or lat > maxy:
                    continue
                if point_in_ring(lng, lat, rings[0]):
                    in_hole = False
                    for hole in rings[1:]:
                        if point_in_ring(lng, lat, hole):
                            in_hole = True
                            break
                    if not in_hole:
                        return cid
        best_cid = "tpe"
        best_d2 = 1e9
        for cid, (clat, clng) in COUNTY_CENTERS.items():
            d2 = (lat - clat) ** 2 + (lng - clng) ** 2
            if d2 < best_d2:
                best_d2 = d2
                best_cid = cid
        return best_cid


def extract_centroid(geom):
    gt = geom.get("type")
    coords = geom.get("coordinates")
    if not coords:
        return None
    if gt == "Point":
        return float(coords[1]), float(coords[0])
    if gt == "LineString":
        pts = coords
    elif gt == "Polygon":
        pts = coords[0]
    elif gt == "MultiPolygon":
        pts = coords[0][0]
    else:
        return None
    if not pts:
        return None
    lng = sum(p[0] for p in pts) / len(pts)
    lat = sum(p[1] for p in pts) / len(pts)
    return float(lat), float(lng)


def parse_ele(val):
    if val is None:
        return None
    m = re.search(r"-?\d+(?:\.\d+)?", str(val))
    if not m:
        return None
    v = float(m.group(0))
    if 0 < v <= 4200:
        return round(v)
    return None


def parse_pos_int(val, max_v=9999):
    if val is None:
        return None
    m = re.search(r"\d+", str(val))
    if not m:
        return None
    v = int(m.group(0))
    return v if 1 <= v <= max_v else None


def make_addr(p):
    full = str(p.get("addr:full") or "").strip()
    post = str(p.get("addr:postcode") or "").strip()
    city = str(p.get("addr:city") or "").strip()
    dist = str(p.get("addr:district") or p.get("addr:town") or "").strip()
    st = str(p.get("addr:street") or p.get("addr:place") or "").strip()
    hn = str(p.get("addr:housenumber") or "").strip()
    parts = f"{city}{dist}{st}{hn}".strip()
    if post and parts and not parts.startswith(post):
        parts = f"{post}{parts}"
    if full and len(full) >= len(parts):
        return full[:64]
    if parts:
        return parts[:64]
    return full[:64] if full else ""


def clean_zh(p, fallback):
    for k in ("name:zh-Hant", "name:zh", "name", "brand:zh-Hant", "brand:zh", "brand", "operator:zh", "operator", "network:zh", "network", "name:en"):
        v = str(p.get(k) or "").strip()
        if v:
            return v[:42]
    return fallback


def normalize_brand(p, shop="", amenity=""):
    raw = ""
    for k in ("brand:zh-Hant", "brand:zh", "brand", "operator:zh", "operator", "network:zh", "network"):
        v = str(p.get(k) or "").strip()
        if v:
            raw = v
            break
    if not raw:
        return ""
    low = raw.lower()
    if "7-eleven" in low or "7-11" in low or "統一超商" in raw:
        return "7-ELEVEN"
    if "familymart" in low or "全家" in raw:
        return "全家 FamilyMart"
    if "hi-life" in low or "hilife" in low or "萊爾富" in raw:
        return "萊爾富 Hi-Life"
    if "ok mart" in low or "okmart" in low or "ok超商" in low or "來來超商" in raw or (shop == "convenience" and re.search(r"\bok\b", low)):
        return "OK超商"
    if "cpc" in low or "台灣中油" in raw or "中國石油" in raw or "中油" in raw:
        return "台灣中油 CPC"
    if "台亞" in raw or "formosa petrochemical" in low:
        return "台亞石油"
    if "台塑" in raw or "fpcc" in low:
        return "台塑石油"
    if "全國加油" in raw:
        return "全國加油站"
    if "統一速邁樂" in raw or "smile" in low:
        return "統一速邁樂"
    if "pxmart" in low or "全聯" in raw:
        return "全聯福利中心"
    if "carrefour" in low or "家樂福" in raw:
        return "家樂福 Carrefour"
    if "rt-mart" in low or "rt mart" in low or "大潤發" in raw:
        return "大潤發 RT-Mart"
    if "a.mart" in low or "愛買" in raw:
        return "愛買 a.mart"
    if "costco" in low or "好市多" in raw:
        return "好市多 Costco"
    if "simple mart" in low or "美廉社" in raw:
        return "美廉社"
    if "楓康" in raw:
        return "楓康超市"
    if "tesla" in low:
        return "Tesla"
    if "gogoro" in low or "gostation" in low:
        return "Gogoro GoStation"
    if "u-power" in low:
        return "U-POWER"
    if "evoasis" in low:
        return "EVOASIS"
    if "evalue" in low or "華城" in raw:
        return "EVALUE"
    if "ionex" in low:
        return "Ionex"
    if "starbucks" in low or "星巴克" in raw:
        return "星巴克 Starbucks"
    if "louisa" in low or "路易莎" in raw:
        return "路易莎 Louisa"
    if "cama" in low:
        return "cama café"
    if "mcdonald" in low or "麥當勞" in raw:
        return "麥當勞 McDonald's"
    if "kfc" in low or "肯德基" in raw:
        return "肯德基 KFC"
    if "mos burger" in low or "摩斯漢堡" in raw:
        return "摩斯漢堡 MOS"
    return raw[:26]


def clean_url(p):
    for k in ("website", "contact:website", "url"):
        v = str(p.get(k) or "").strip()
        if v.startswith("http://") or v.startswith("https://"):
            return v[:100]
    return ""


def parse_cuisine_zh(raw, fallback="餐廳美食"):
    if not raw:
        return fallback
    tokens = [t.strip().lower() for t in re.split(r"[;,/]", str(raw)) if t.strip()]
    mapped = []
    for t in tokens[:2]:
        zh = CUISINE_ZH.get(t)
        if not zh and "coffee" in t:
            zh = "咖啡飲品"
        elif not zh and "tea" in t:
            zh = "手搖茶飲"
        elif not zh and "noodle" in t:
            zh = "麵食小吃"
        if zh and zh not in mapped:
            mapped.append(zh)
    return "・".join(mapped) if mapped else tokens[0][:18]


def yes_tag(val):
    return str(val or "").strip().lower() in ("yes", "designated", "customers", "public", "free", "wlan")


def has_payment_tag(p):
    for k, v in p.items():
        if k.startswith("payment:") and yes_tag(v):
            return True
    return False


def parse_common_tags(p, include_food=False, include_stay=False, include_store=False, include_fuel=False, hours=""):
    tags = []
    if hours and "24/7" in hours:
        tags.append("24H")
    if include_store and yes_tag(p.get("atm")):
        tags.append("ATM")
    if include_fuel:
        if yes_tag(p.get("self_service")):
            tags.append("自助加油")
        if yes_tag(p.get("car_wash")):
            tags.append("洗車")
        if yes_tag(p.get("shop")) or p.get("shop") == "convenience" or yes_tag(p.get("convenience")):
            tags.append("附設商店")
    if include_stay:
        if yes_tag(p.get("breakfast")):
            tags.append("含早餐")
        if yes_tag(p.get("swimming_pool")):
            tags.append("泳池")
        if yes_tag(p.get("air_conditioning")):
            tags.append("空調")
    if include_food:
        if yes_tag(p.get("takeaway")):
            tags.append("外帶")
        if yes_tag(p.get("delivery")):
            tags.append("外送")
        if yes_tag(p.get("diet:vegetarian")) or yes_tag(p.get("diet:vegan")):
            tags.append("素食選項")
        if yes_tag(p.get("outdoor_seating")):
            tags.append("戶外座位")
    if p.get("internet_access") in ("wlan", "yes", "wifi", "free"):
        tags.append("Wi-Fi")
    if p.get("parking") or yes_tag(p.get("car_park")):
        tags.append("停車場")
    if yes_tag(p.get("toilets")):
        tags.append("公廁")
    if p.get("wheelchair") in ("yes", "limited"):
        tags.append("無障礙")
    if has_payment_tag(p):
        tags.append("行動/刷卡支付")
    # Deduplicate preserving order
    return list(dict.fromkeys(tags))[:6]


def parse_fuel_grades(p):
    fuels = []
    checks = [
        ("fuel:octane_92", "92無鉛"),
        ("fuel:octane_95", "95無鉛"),
        ("fuel:octane_98", "98無鉛"),
        ("fuel:diesel", "超級柴油"),
        ("fuel:lpg", "LPG"),
    ]
    for k, label in checks:
        if yes_tag(p.get(k)):
            fuels.append(label)
    return fuels


def parse_ev_meta(p, brand):
    sockets = []
    max_kw = 0.0
    sock_map = [
        ("socket:ccs1", "CCS1"),
        ("socket:ccs2", "CCS2"),
        ("socket:type2_combo", "CCS2"),
        ("socket:chademo", "CHAdeMO"),
        ("socket:type2", "Type 2"),
        ("socket:type1", "J1772"),
        ("socket:tesla_supercharger", "Tesla"),
        ("socket:tesla_standard", "Tesla TPC"),
        ("socket:gogoro", "Gogoro 換電"),
        ("socket:ionex", "Ionex 換電"),
        ("socket:schuko", "家用插座"),
        ("socket:tw_nema", "家用插座"),
    ]
    for k, label in sock_map:
        v = p.get(k)
        if v and str(v).strip().lower() not in ("no", "0"):
            if label not in sockets:
                sockets.append(label)
    if not sockets:
        if "Gogoro" in brand:
            sockets.append("Gogoro 換電")
        elif "Ionex" in brand:
            sockets.append("Ionex 換電")
    for k, v in p.items():
        if k == "output" or (k.startswith("socket:") and k.endswith(":output")):
            m = re.search(r"(\d+(?:\.\d+)?)\s*k?w?", str(v), re.I)
            if m:
                val = float(m.group(1))
                if 1 <= val <= 1000 and val > max_kw:
                    max_kw = val
    kw_str = ""
    if max_kw > 0:
        kw_str = f"{int(max_kw) if max_kw.is_integer() else round(max_kw, 1)}kW"
    cap = parse_pos_int(p.get("capacity"), 200)
    fee_raw = str(p.get("fee") or "").strip().lower()
    charge = str(p.get("charge") or "").strip()
    fee = ""
    if fee_raw == "no":
        fee = "免費"
    elif fee_raw == "yes":
        fee = "計費"
    elif charge:
        fee = charge[:20]

    is_car = yes_tag(p.get("motorcar"))
    is_moto = yes_tag(p.get("motorcycle")) or yes_tag(p.get("scooter")) or "Gogoro" in brand or "Ionex" in brand
    veh = ""
    if is_car and is_moto:
        veh = "汽機車共用"
    elif is_moto:
        veh = "電動機車"
    elif is_car:
        veh = "電動汽車"

    network = str(p.get("network:zh") or p.get("network") or "").strip()[:24]
    return {
        "network": network,
        "cap": cap,
        "sockets": sockets,
        "kw": kw_str,
        "fee": fee,
        "veh": veh,
    }


def score_item(item, cat):
    s = 0
    if not item.get("_unnamed"):
        s += 10
    if item.get("en"):
        s += 3
    if item.get("address"):
        s += 3
    if item.get("phone"):
        s += 2
    if item.get("hours"):
        s += 2
    if item.get("website"):
        s += 2
    if item.get("brand"):
        s += 2
    if item.get("tags"):
        s += len(item["tags"])
    if item.get("stars"):
        s += int(item["stars"]) * 2
    if cat == "peaks":
        s += int(item.get("elevM") or 0)
    if cat == "hospitals" and re.search(r"醫學中心|榮總|台大|長庚|馬偕|慈濟|成大|高醫|奇美|中國醫|中山醫|彰基", item["zh"]):
        s += 500
    if cat == "schools":
        lvl = item.get("level")
        s += 200 if lvl == "university" else 40 if lvl == "high" else 20 if lvl == "junior" else 0
    return s


def finalize_all(items, cat, dedup_scale=4500):
    """Deduplicate by fine grid cell + name without truncating any item."""
    if not items:
        return []
    dedup = {}
    for it in items:
        key = (round(it["lat"] * dedup_scale), round(it["lng"] * dedup_scale), it["zh"])
        sc = score_item(it, cat)
        prev = dedup.get(key)
        if prev is None or sc > prev[0]:
            dedup[key] = (sc, it)

    selected = [x[1] for x in dedup.values()]
    selected.sort(key=lambda it: (it["countyId"], -score_item(it, cat), it["zh"]))
    out = []
    for i, it in enumerate(selected):
        clean = {k: v for k, v in it.items() if not k.startswith("_") and v not in ("", None, [])}
        clean["id"] = f"{cat}-{i}"
        out.append(clean)
    return out


def balanced_cap(items, cap, cat, min_floor=10, dedup_scale=4500):
    """Deduplicate by grid cell + name, then allocate with 22-county balance."""
    if not items:
        return []
    dedup = {}
    for it in items:
        key = (round(it["lat"] * dedup_scale), round(it["lng"] * dedup_scale), it["zh"])
        sc = score_item(it, cat)
        prev = dedup.get(key)
        if prev is None or sc > prev[0]:
            dedup[key] = (sc, it)

    by_county = defaultdict(list)
    for sc, it in dedup.values():
        by_county[it["countyId"]].append((sc, it))
    for cid in by_county:
        by_county[cid].sort(key=lambda x: x[0], reverse=True)

    selected = []
    leftovers = []
    for cid in sorted(by_county.keys()):
        bucket = by_county[cid]
        take = min(len(bucket), min_floor)
        selected.extend(x[1] for x in bucket[:take])
        leftovers.extend((x[0], cid, x[1]) for x in bucket[take:])

    if len(selected) > cap:
        selected.sort(key=lambda it: score_item(it, cat), reverse=True)
        selected = selected[:cap]
    elif len(selected) < cap and leftovers:
        rem_by_c = defaultdict(list)
        for sc, cid, it in leftovers:
            rem_by_c[cid].append((sc, it))
        need = cap - len(selected)
        cids = list(rem_by_c.keys())
        idx = 0
        while need > 0 and cids:
            next_cids = []
            for cid in cids:
                if need <= 0:
                    break
                b = rem_by_c[cid]
                if idx < len(b):
                    selected.append(b[idx][1])
                    need -= 1
                    if idx + 1 < len(b):
                        next_cids.append(cid)
            cids = next_cids
            idx += 1

    out = []
    for i, it in enumerate(selected):
        clean = {k: v for k, v in it.items() if not k.startswith("_") and v not in ("", None, [])}
        clean["id"] = f"{cat}-{i}"
        out.append(clean)
    return out


def classify_school_level(zh, amenity):
    if amenity in ("university", "college") or re.search(r"大學|學院|專科學校", zh):
        return "university"
    if re.search(r"高中|高級中學|高級農工|高級工商|高級工業|高級商業|高級家事|高職|高工|高商|農工|工商|商工|海事|餐飲|完全中學|實驗中學|附中", zh):
        return "high"
    if re.search(r"國中|國民中學", zh):
        return "junior"
    if re.search(r"國小|國民小學|小學", zh):
        return "primary"
    return "high" if re.search(r"中學", zh) else "primary"


def build_curated_traffic_cctv(classifier):
    specs = [
        ("cctv-n1-keelung", "國道1號 基隆端 (大業隧道口)", "N1 Keelung Port / Daye Tunnel", 25.1255, 121.7372, "國道1號", "https://1968.freeway.gov.tw/n_cctv"),
        ("cctv-n1-xizhi", "國道1號 汐止五股高架系統", "N1 Xizhi-Wugu Elevated", 25.0695, 121.6352, "國道1號", "https://1968.freeway.gov.tw/n_cctv"),
        ("cctv-n1-yuanshan", "國道1號 圓山大佳段", "N1 Yuanshan / Dajia", 25.0728, 121.5315, "國道1號", "https://1968.freeway.gov.tw/n_cctv"),
        ("cctv-n1-wugu", "國道1號 五股轉接道 (五楊起點)", "N1 Wugu Transfer", 25.0722, 121.4425, "國道1號", "https://1968.freeway.gov.tw/n_cctv"),
        ("cctv-n1-linkou", "國道1號 林口爬坡道 (41K)", "N1 Linkou Uphill", 25.0685, 121.3712, "國道1號", "https://1968.freeway.gov.tw/n_cctv"),
        ("cctv-n1-zhongli", "國道1號 內壢中壢服務區 (55K)", "N1 Zhongli Service Area", 24.9942, 121.2422, "國道1號", "https://1968.freeway.gov.tw/n_cctv"),
        ("cctv-n1-hsinchu", "國道1號 新竹竹科交流道 (95K)", "N1 Hsinchu Science Park", 24.7918, 121.0085, "國道1號", "https://1968.freeway.gov.tw/n_cctv"),
        ("cctv-n1-sanyi", "國道1號 三義火焰山爬坡段", "N1 Sanyi Grade", 24.4024, 120.7685, "國道1號", "https://1968.freeway.gov.tw/n_cctv"),
        ("cctv-n1-taichung", "國道1號 台中中港 (台灣大道)", "N1 Taichung Zhonggang", 24.1725, 120.6258, "國道1號", "https://1968.freeway.gov.tw/n_cctv"),
        ("cctv-n1-changhua", "國道1號 彰化系統－王田", "N1 Changhua JCT", 24.1012, 120.5785, "國道1號", "https://1968.freeway.gov.tw/n_cctv"),
        ("cctv-n1-xiluo", "國道1號 西螺濁水溪橋", "N1 Xiluo Bridge", 23.8165, 120.4712, "國道1號", "https://1968.freeway.gov.tw/n_cctv"),
        ("cctv-n1-yongkang", "國道1號 台南永康交流道", "N1 Tainan Yongkang", 23.0435, 120.2442, "國道1號", "https://1968.freeway.gov.tw/n_cctv"),
        ("cctv-n1-dingjin", "國道1號 高雄鼎金系統 (接國10)", "N1 Kaohsiung Dingjin JCT", 22.6752, 120.3265, "國道1號", "https://1968.freeway.gov.tw/n_cctv"),
        ("cctv-n2-airport", "國道2號 桃園機場端 (T1/T2 聯絡道)", "N2 TPE Airport Terminal", 25.0725, 121.2368, "國道2號", "https://1968.freeway.gov.tw/n_cctv"),
        ("cctv-n3-nangang", "國道3號 南港系統 (接國5)", "N3 Nangang JCT", 25.0398, 121.6278, "國道3號", "https://1968.freeway.gov.tw/n_cctv"),
        ("cctv-n3-zhonghe", "國道3號 中和安坑隧道北口", "N3 Zhonghe / Ankeng", 24.9858, 121.4912, "國道3號", "https://1968.freeway.gov.tw/n_cctv"),
        ("cctv-n3-guanxi", "國道3號 關西服務區段", "N3 Guanxi", 24.7945, 121.1865, "國道3號", "https://1968.freeway.gov.tw/n_cctv"),
        ("cctv-n3-qingshui", "國道3號 清水服務區大度山", "N3 Qingshui Service Area", 24.2865, 120.6022, "國道3號", "https://1968.freeway.gov.tw/n_cctv"),
        ("cctv-n3-wufeng", "國道3號 霧峰系統 (接國6)", "N3 Wufeng JCT", 24.0418, 120.6842, "國道3號", "https://1968.freeway.gov.tw/n_cctv"),
        ("cctv-n3-kaoping", "國道3號 高屏溪斜張橋全景", "N3 Kaoping Cable Bridge", 22.7584, 120.4689, "國道3號", "https://1968.freeway.gov.tw/n_cctv"),
        ("cctv-n5-pinglin", "國道5號 坪林行控 / 雪隧北口", "N5 Pinglin / Xueshan North", 24.9385, 121.7112, "國道5號", "https://1968.freeway.gov.tw/n_cctv"),
        ("cctv-n5-toucheng", "國道5號 頭城收費站 / 雪隧南口", "N5 Toucheng / Xueshan South", 24.8425, 121.7928, "國道5號", "https://1968.freeway.gov.tw/n_cctv"),
        ("cctv-n5-suao", "國道5號 蘇澳終點 / 蘇花改入口", "N5 Suao / Suhua Entrance", 24.6142, 121.8258, "國道5號", "https://1968.freeway.gov.tw/n_cctv"),
        ("cctv-n6-puli", "國道6號 國姓一號高架 / 埔里端", "N6 Guoxing Viaduct / Puli", 23.9895, 120.8924, "國道6號", "https://1968.freeway.gov.tw/n_cctv"),
        ("cctv-t61-wuqi", "台61線 西濱台中港高美路廊", "Prov.61 Taichung Port", 24.2885, 120.5312, "台61線", "https://168.thb.gov.tw/"),
        ("cctv-t64-guandu", "台64線 八里觀音山隧道口 / 關渡橋", "Prov.64 Bali / Guandu", 25.1258, 121.4584, "台64線", "https://168.thb.gov.tw/"),
        ("cctv-t74-xitun", "台74線 台中市政路 / 崇德路高架", "Prov.74 Taichung Ring", 24.1682, 120.6318, "台74線", "https://168.thb.gov.tw/"),
        ("cctv-t9-suhua", "台9線 蘇花改崇德清水斷崖北口", "Suhua Chongde Qingshui Cliffs", 24.1735, 121.6585, "台9線 蘇花改", "https://168.thb.gov.tw/"),
        ("cctv-t9-caopu", "台9線 南迴改草埔森永隧道東口", "South-Link Caopu Tunnel", 22.2485, 120.8312, "台9線 南迴改", "https://168.thb.gov.tw/"),
        ("cctv-t14a-wuling", "台14甲線 合歡山武嶺亭 (3,275m即時雪況)", "Wuling 3275m Live Cam", 24.1372, 121.2756, "台14甲線", "https://tw.live/cam/?id=T14A-Wuling"),
        ("cctv-t18-alishan", "台18線 阿里山國家森林遊樂區入口", "Alishan Prov.18 Entry", 23.5105, 120.8027, "台18線", "https://tw.live/cam/?id=Alishan"),
        ("cctv-t26-kenting", "台26線 屏東南灣－墾丁大街", "Prov.26 Kenting Nanwan", 21.9585, 120.7642, "台26線", "https://tw.live/"),
        ("cctv-t2-fulong", "台2線 東北角福隆鼻頭角彎道", "Prov.2 Fulong / Bitou", 25.0185, 121.9462, "台2線", "https://tw.live/"),
        ("cctv-pen-bridge", "澎湖跨海大橋 通梁端即時路況", "Penghu Cross-Sea Bridge", 23.6512, 119.5584, "澎湖跨海大橋", "https://tw.live/"),
        ("cctv-kin-bridge", "金門大橋 慈湖端即時影像", "Kinmen Bridge Live Cam", 24.4485, 118.2952, "金門大橋", "https://tw.live/"),
        ("cctv-lie-nangan", "馬祖南竿福澳港大道即時影像", "Matsu Nangan Fuao Cam", 26.1614, 119.9444, "連江縣道", "https://tw.live/"),
    ]
    return [
        {
            "id": cid,
            "zh": zh,
            "en": en,
            "lat": lat,
            "lng": lng,
            "countyId": classifier.classify(lat, lng),
            "route": route,
            "url": url,
            "streamType": "official_cctv",
        }
        for cid, zh, en, lat, lng, route, url in specs
    ]


def build_curated_weather_cams(classifier):
    specs = [
        ("wcam-taipei-101", "台北象山看 101 即時天際線影像", "Taipei Xiangshan 101 Live", 25.0274, 121.5764, "北部氣象風景", "https://travel.taipei/zh-tw/live-cam"),
        ("wcam-yms", "陽明山擎天崗大草原氣象影像", "Yangmingshan Qingtiangang Cam", 25.1672, 121.5742, "北部高山雲霧", "https://www.cwa.gov.tw/"),
        ("wcam-tamsui", "淡水漁人碼頭河海夕照實況", "Tamsui Fisherman Wharf Cam", 25.1835, 121.4112, "北部海岸能見度", "https://tour.ntpc.gov.tw/"),
        ("wcam-fulong", "東北角福隆海灘暨三貂角燈塔影像", "Fulong & Sandiaojiao Cam", 25.0195, 121.9468, "東北角太平洋海象", "https://www.necoast-nsa.gov.tw/"),
        ("wcam-taoyuan-daxi", "桃園石門水庫大壩蓄水全景影像", "Shihmen Reservoir Live Cam", 24.8124, 121.2442, "北水局水情實況", "https://www.wra.gov.tw/"),
        ("wcam-yilan-waiao", "宜蘭外澳沙灘看龜山島日出影像", "Yilan Waiao & Guishan Island", 24.8778, 121.8412, "蘭陽海岸波浪", "https://www.necoast-nsa.gov.tw/"),
        ("wcam-taichung-gaomei", "台中高美濕地木棧道潮汐實況", "Gaomei Wetlands Tide Cam", 24.3124, 120.5494, "中台灣夕照與風力", "https://travel.taichung.gov.tw/"),
        ("wcam-sunmoon", "日月潭伊達邵朝霧碼頭氣象影像", "Sun Moon Lake Live Cam", 23.8664, 120.9034, "日月潭國家風景區", "https://www.sunmoonlake.gov.tw/"),
        ("wcam-hehuanshan", "合歡山昆陽 / 松雪樓高山氣象站影像", "Hehuanshan Songsyue Cam", 24.1424, 121.2845, "百岳高山天候實況", "https://tw.live/cam/?id=T14A-Wuling"),
        ("wcam-cingjing", "清境農場高空觀景步道雲海影像", "Cingjing Skywalk Cloud Sea", 24.0574, 121.1624, "中部山區霧氣能見度", "https://tw.live/"),
        ("wcam-alishan", "阿里山二萬平雲海 / 祝山日出實況", "Alishan Sunrise & Cloud Sea", 23.5105, 120.8027, "阿里山國家風景區", "https://www.ali-nsa.net/"),
        ("wcam-yushan", "玉山塔塔加 / 鹿林山氣象觀測影像", "Yushan Tataka Observatory", 23.4872, 120.8885, "中央氣象署高山站", "https://www.cwa.gov.tw/"),
        ("wcam-tainan-qigu", "台南北門井仔腳 / 七股潟湖影像", "Tainan Qigu Lagoon Cam", 23.2584, 120.1072, "雲嘉南濱海風景區", "https://swcoast-nsa.travel/"),
        ("wcam-kaohsiung-shoushan", "高雄壽山情人觀景台港灣實況", "Kaohsiung Shoushan Harbor Cam", 22.6258, 120.2735, "高雄港與西子灣天色", "https://khh.travel/"),
        ("wcam-kenting", "屏東墾丁南灣 / 鵝鑾鼻海象影像", "Kenting Nanwan & Eluanbi Cam", 21.9585, 120.7642, "巴士海峽風浪實況", "https://www.ktnp.gov.tw/"),
        ("wcam-liuqiu", "小琉球花瓶岩即時海岸影像", "Xiaoliuqiu Vase Rock Cam", 22.3554, 120.3814, "大鵬灣風景區實況", "https://www.dbnsa.gov.tw/"),
        ("wcam-taroko", "花蓮太魯閣山月吊橋 / 七星潭實況", "Hualien Chishingtan Pacific Cam", 24.0284, 121.6284, "太平洋長浪觀測", "https://tour-hualien.hl.gov.tw/"),
        ("wcam-shihtiping", "花蓮石梯坪 / 豐濱海蝕平台影像", "Hualien Shitiping Coast Cam", 23.4835, 121.5125, "東部海岸國家風景區", "https://www.eastcoast-nsa.gov.tw/"),
        ("wcam-sanxiantai", "台東三仙台八拱橋晨曦即時影像", "Taitung Sanxiantai Sunrise", 23.1244, 121.4124, "東海岸浪高與日照", "https://www.eastcoast-nsa.gov.tw/"),
        ("wcam-duoliang", "台東多良觀光車站太平洋海景影像", "Taitung Duoliang Rail Coast", 22.5068, 120.9614, "南迴鐵路最美海岸", "https://tour.taitung.gov.tw/"),
        ("wcam-lanyu", "蘭嶼氣象站 / 開元港太平洋氣象影像", "Orchid Island Weather Cam", 22.0372, 121.5582, "台灣東南外海海象", "https://www.cwa.gov.tw/"),
        ("wcam-penghu", "澎湖觀音亭西瀛虹橋 & 跨海天色影像", "Penghu Xiying Rainbow Bridge", 23.5688, 119.5612, "澎湖海風潮汐實況", "https://www.penghu-nsa.gov.tw/"),
        ("wcam-kinmen", "金門建功嶼 / 水頭碼頭海象影像", "Kinmen Jiangong Islet Cam", 24.4215, 118.3065, "金門國家公園實況", "https://kinmen.travel/"),
        ("wcam-matsu", "馬祖南竿北海坑道 / 藍眼淚海況影像", "Matsu Beihai & Blue Tears Cam", 26.1432, 119.9275, "馬祖國家風景區", "https://www.matsu-nsa.gov.tw/"),
    ]
    return [
        {
            "id": wid,
            "zh": zh,
            "en": en,
            "lat": lat,
            "lng": lng,
            "countyId": classifier.classify(lat, lng),
            "cat": cat,
            "url": url,
        }
        for wid, zh, en, lat, lng, cat, url in specs
    ]


def build_curated_events(classifier):
    specs = [
        ("evt-taipei-dome", "台北大巨蛋大型演唱會／國際棒球賽", "Taipei Dome Concerts & Baseball", "concert", "台北大巨蛋 Taipei Dome", 25.0422, 121.5598, "全年檔期 · 晚間散場人潮", "high", ["n1-wudu-yuanshan", "n3-nangang-muzha"], "散場時段國父紀念館站與忠孝東路四段車多，建議搭北捷板南線或接國道1號。"),
        ("evt-taipei-arena", "台北小巨蛋巡迴演唱會", "Taipei Arena Live Concert Series", "concert", "台北小巨蛋 Taipei Arena", 25.0512, 121.5502, "週末及指定檔期 19:30", "high", ["n1-wudu-yuanshan"], "南京東路四段與敦化北路周邊交通管制，北捷松山新店線直達台北小巨蛋站。"),
        ("evt-taipei-marathon", "臺北馬拉松 Taipei Marathon", "Taipei City Marathon (World Athletics Gold)", "running", "台北市政府市民廣場 ⇄ 河濱", 25.0376, 121.5642, "每年12月中旬 06:00–12:30", "high", ["n1-wudu-yuanshan", "n3-nangang-muzha"], "仁愛路、中山南北路及環東大道分時封路管制，2.8萬名跑者參賽。"),
        ("evt-computex", "COMPUTEX 台北國際電腦展 & 智慧城市展", "COMPUTEX Taipei Tech Expo", "sports", "南港展覽館 1/2 館", 25.0564, 121.6182, "每年5–6月", "high", ["n1-wudu-yuanshan", "n3-nangang-muzha", "n5-nangang-pinglin"], "南港經貿園區湧入十萬國際買主，國1東湖與國3南港交流道尖峰較壅塞。"),
        ("evt-newtaipei-xmas", "新北歡樂耶誕城", "New Taipei Christmasland", "festival", "板橋市民廣場 / 四鐵共構", 25.0124, 121.4658, "11月中旬–元旦 17:30–24:00", "high", ["t64-bali-xindian", "t65-wugu-tucheng", "n3-ankeng-tucheng"], "縣民大道及台65板橋一出口車流集中，強烈建議搭乘台鐵/高鐵/北捷板南線/環狀線。"),
        ("evt-pingxi-lantern", "新北市平溪天燈節 (十分／平溪)", "Pingxi Sky Lantern Festival", "festival", "十分廣場 & 平溪國中", 25.0428, 121.7748, "元宵前後週末 10:00–24:00", "high", ["t62-wanrui", "n5-nangang-pinglin"], "106縣道實施全面車輛管制，需於木柵、瑞芳、基隆轉乘台鐵平溪支線或接駁專車。"),
        ("evt-hohaiyan", "貢寮國際海洋音樂祭", "Ho-Hai-Yan Rock Festival", "concert", "新北貢寮福隆海水浴場", 25.0185, 121.9462, "每年7–8月盛夏", "high", ["t2-north-coast"], "台2線福隆段車流較多，台鐵東部幹線區間車大量加開停靠福隆車站。"),
        ("evt-keelung-ghost", "雞籠中元祭放水燈花車遊行", "Keelung Mid-Summer Ghost Festival", "festival", "基隆市區 & 望海巷海濱", 25.1312, 121.7418, "農曆七月十四、十五", "medium", ["n1-keelung-wudu", "n3-jijin-xizhi"], "基隆港區晚間實施封街花車繞境，往望海巷漁港看放水燈建議搭台鐵深澳線。"),
        ("evt-taoyuan-lantern", "桃園青埔台灣燈會 / 樂天桃園棒球賽", "Taoyuan Qingpu Lantern & Rakuten Baseball", "sports", "高鐵桃園站前 / 樂天棒球場", 25.0012, 121.2014, "賽季及燈會檔期", "high", ["n1-zhongli-yangmei", "n2-tpe-airport"], "大竹交流道與高鐵南路散場車潮明顯，機場捷運 A18/A19 無縫疏運。"),
        ("evt-wanjinshi", "新北市萬金石馬拉松 (金標籤)", "New Taipei Wan Jin Shi Marathon", "running", "萬里翡翠灣 ⇄ 金山 ⇄ 石門", 25.1885, 121.6852, "每年3月中旬清晨", "medium", ["t2-north-coast", "t62-wanrui"], "台2線基金公路北海岸段清晨至上午單線調撥，享受無敵太平洋晨光海景。"),
        ("evt-taichung-dome", "台中洲際棒球場／台中巨蛋大型賽事演場會", "Taichung Intercontinental Stadium", "sports", "北屯區崇德環中路口", 24.1998, 120.6848, "職棒賽季與週末演唱會", "high", ["t74-taichung-north", "n1-fengyuan-changhua"], "台74線崇德及潭子出口車潮集中，可轉乘台中捷運文心崇德站接駁車。"),
        ("evt-taichung-jazz", "台中爵士音樂節 (市民廣場/草悟道)", "Taichung Jazz Festival", "concert", "台中市民廣場 & 草悟道", 24.1512, 120.6638, "每年10月中旬 10天", "high", ["n1-fengyuan-changhua", "t74-taichung-north"], "公益路及台灣大道周邊建議停放外圍捷運站停車場，搭公車前往草悟道。"),
        ("evt-dajia-mazu", "大甲鎮瀾宮媽祖國際觀光文化節繞境", "Dajia Mazu Pilgrimage", "festival", "大甲鎮瀾宮 ⇄ 彰化 ⇄ 新港", 24.3446, 120.6238, "每年農曆三月 (九天八夜)", "high", ["n3-houlong-dajia", "n1-yuanlin-chiayi", "t61-central"], "世界三大宗教盛事之一，起駕與回鑾當日國3大甲交流道及台1線湧入數十萬信眾。"),
        ("evt-lugang-dragon", "鹿港慶端陽國際龍舟錦標賽", "Lukang Dragon Boat Festival", "festival", "福鹿溪水道 & 鹿港老街", 24.0512, 120.4318, "端午連假 3 天", "medium", ["t61-central", "n1-fengyuan-changhua"], "全台歷史最悠久的夜間龍舟賽，台61線鹿港出口結合老街市集與燈海。"),
        ("evt-sunmoon-swim", "日月潭國際萬人泳渡嘉年華", "Sun Moon Lake Int'l Swimming Carnival", "running", "朝霧碼頭 ⇄ 伊達邵碼頭 (3km)", 23.8615, 120.9165, "每年9月中旬週日", "high", ["n6-wufeng-puli"], "逾兩萬名泳客齊聚橫渡日月潭，台21線與國道6號愛蘭交流道清晨實施單向交通疏導。"),
        ("evt-alishan-cherry", "阿里山櫻花季與日出觀光疏運", "Alishan Cherry Blossom Season", "festival", "阿里山森林遊樂區", 23.5105, 120.8027, "每年3月中旬–4月中旬", "high", ["n3-gukeng-linbian"], "台18線阿里山公路假日清晨預約入園管制，建議高鐵嘉義站或台鐵轉乘台灣好行。"),
        ("evt-yanshui-beehive", "台南鹽水蜂炮 / 月津港燈節", "Yanshui Beehive Fireworks", "festival", "鹽水武廟 & 月津港親水公園", 23.3198, 120.2664, "元宵節前夕", "high", ["n1-tainan-kaohsiung", "n3-gukeng-linbian"], "鹽水市區全區徒步管制，鄰近國1新營交流道及台19線需留意夜間散場車流。"),
        ("evt-tainan-tsmc-concert", "大臺南會展中心 & 歸仁沙崙展演", "ICC Tainan Expo & Concerts", "concert", "高鐵台南站旁", 22.9235, 120.2892, "全年展演檔期", "medium", ["t86-tainan-guanmiao", "n1-tainan-kaohsiung"], "緊鄰高鐵台南站與台鐵沙崙線，台86歸仁交流道可快速銜接國1/國3。"),
        ("evt-kaohsiung-stadium", "高雄世運主場館世界級演唱會 (5萬人)", "Kaohsiung National Stadium Mega Concert", "concert", "左營區世運大道 5.5萬席", 22.7028, 120.2948, "週末演唱會檔期", "high", ["n10-zuoying-qishan", "n1-tainan-kaohsiung"], "世運大道全面封路行人徒步，高捷紅線世運站3分鐘發車加密與高鐵左營完美接駁。"),
        ("evt-kaohsiung-megaport", "高雄大港開唱 (駁二 & 高流)", "Megaport Festival (Kaohsiung Pier-2)", "concert", "駁二藝術特區 / 高流中心", 22.6194, 120.2848, "每年3月下旬週六日", "high", ["n1-tainan-kaohsiung", "n10-zuoying-qishan"], "港濱數萬樂迷齊聚，高雄輕軌駁二大義站、真愛碼頭站與高捷鹽埕埔站高密度接駁。"),
        ("evt-kaohsiung-arena", "高雄巨蛋巡迴演唱會 / 漢神巨蛋商圈", "Kaohsiung Arena Concerts & Sports", "concert", "左營區博愛二路", 22.6672, 120.3025, "全年週末檔期", "high", ["n10-zuoying-qishan", "n1-tainan-kaohsiung"], "博愛二路尖峰車多，緊鄰高捷紅線 R14 巨蛋站免塞車直達。"),
        ("evt-pingtung-donggang", "東港迎王平安祭典 / 黑鮪魚季", "Donggang King Boat & Bluefin Tuna Festival", "festival", "屏東東港東隆宮 & 華僑市場", 22.4648, 120.4492, "魚季4–6月 / 迎王三年一科", "medium", ["t88-kaohsiung-chaozhou", "n3-gukeng-linbian"], "台17線雙園大橋至東港端假日車流量增，小琉球遊客同步湧入東琉線碼頭。"),
        ("evt-yilan-children", "宜蘭國際童玩藝術節", "Yilan Int'l Children's Folklore Festival", "festival", "冬山河親水公園", 24.6732, 121.8154, "每年7–8月", "high", ["n5-toucheng-suao", "n5-xueshan-tunnel"], "雪山隧道週末北返車流常回堵至頭城，建議利用台鐵或國道客運轉乘接駁車。"),
        ("evt-hualien-austronesian", "花蓮太平洋南島聯合豐年節 & 夏戀嘉年華", "Hualien Summer & Austronesian Festival", "festival", "花蓮德興大草坪 / 東大門廣場", 23.9736, 121.6114, "每年7月", "medium", ["t9-suhua-gai", "t9-huadong-valley"], "結合太魯閣觀光與七星潭夏日市集，蘇花改沿線及台鐵新自強3000疏運。"),
        ("evt-taitung-balloon", "臺灣國際熱氣球嘉年華 (鹿野高台)", "Taiwan Int'l Balloon Festival", "festival", "台東鹿野高台", 22.9125, 121.1235, "每年7–8月清早及傍晚", "high", ["t9-huadong-valley", "t9-nanhui-caopu"], "台9線鹿野段清晨追球與夜間光雕車陣長，台鐵鹿野站設有接駁車。"),
        ("evt-penghu-fireworks", "澎湖國際海上花火節", "Penghu Int'l Fireworks Festival", "festival", "馬公觀音亭園區 / 西瀛虹橋", 23.5688, 119.5612, "每年5–7月週一、四施放", "high", ["bridge-penghu"], "無人機秀與海上高空煙火齊放，建議提早預訂澎湖航空/布袋-馬公客輪及跨海大橋單車行程。"),
        ("evt-kinmen-marathon", "金門馬拉松 (金門大橋跨海賽道)", "Kinmen Int'l Marathon", "running", "金寧田浦 ⇄ 金門大橋 ⇄ 烈嶼", 24.4491, 118.2713, "每年1月冬季", "medium", ["bridge-kinmen"], "全台唯一跑上5.4公里跨海金門大橋並贈送高粱紀念酒的離島認證馬拉松。"),
        ("evt-matsu-bluetears", "馬祖藍眼淚生態觀光季", "Matsu Blue Tears Bioluminescence Season", "festival", "南竿北海坑道 / 北竿芹壁 / 東莒", 26.1432, 119.9275, "每年4–9月夜間", "medium", [], "夜間海濱追淚潮，南竿至北竿/東莒班船及臺馬之星訂位需提前規劃。"),
    ]
    return [
        {
            "id": eid,
            "zh": zh,
            "en": en,
            "cat": cat,
            "venueZh": venue,
            "countyId": classifier.classify(float(lat), float(lng)),
            "lat": float(lat),
            "lng": float(lng),
            "dateRange": dates,
            "crowdLevel": crowd,
            "nearbyHwIds": hws,
            "descZh": desc,
        }
        for eid, zh, en, cat, venue, lat, lng, dates, crowd, hws, desc in specs
    ]


def main():
    t0 = time.time()
    pois_path = next((a for a in sys.argv[1:] if not a.startswith("--")), DEFAULT_POIS_PATH)
    patch_rail = "--patch-rail" in sys.argv

    if not os.path.exists(pois_path):
        raise SystemExit(f"POI source not found: {pois_path}")

    classifier = CountyClassifier(COUNTIES_GEO)
    print(f"Loaded 22-county polygon classifier. Reading {pois_path}...")

    if patch_rail and os.path.exists(RAIL_TRACKS):
        with open(RAIL_TRACKS, "r", encoding="utf-8") as f:
            rt = json.load(f)
        changed = 0
        for stn in rt.get("stations", []):
            new_cid = classifier.classify(stn["lat"], stn["lng"])
            if stn.get("countyId") != new_cid:
                stn["countyId"] = new_cid
                changed += 1
        with open(RAIL_TRACKS, "w", encoding="utf-8") as f:
            json.dump(rt, f, ensure_ascii=False, separators=(",", ":"))
        print(f"Patched countyId on {changed}/{len(rt.get('stations', []))} rail stations.")

    buckets = defaultdict(list)
    raw_count = 0
    with open(pois_path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.lstrip("\x1e").strip()
            if not line:
                continue
            raw_count += 1
            obj = json.loads(line)
            geom = obj.get("geometry") or {}
            pt = extract_centroid(geom)
            if not pt:
                continue
            lat, lng = pt
            if not (21.5 <= lat <= 26.6 and 118.0 <= lng <= 122.5):
                continue

            p = obj.get("properties") or {}
            amenity = p.get("amenity") or ""
            shop = p.get("shop") or ""
            tourism = p.get("tourism") or ""
            leisure = p.get("leisure") or ""
            natural = p.get("natural") or ""
            office = p.get("office") or ""
            emergency = p.get("emergency") or ""
            historic = p.get("historic") or ""
            healthcare = p.get("healthcare") or ""

            brand = normalize_brand(p, shop=shop, amenity=amenity)
            raw_zh = str(p.get("name:zh-Hant") or p.get("name:zh") or p.get("name") or "").strip()
            has_name = bool(raw_zh or brand)

            cats = []
            if amenity == "fuel":
                cats.append(("petrol_stations", brand or "加油站"))
            if amenity == "charging_station":
                cats.append(("ev_chargers", brand or "電動車充電站"))
            if amenity == "bus_station" or (p.get("public_transport") == "station" and p.get("bus") == "yes"):
                cats.append(("bus_terminals", "客運/公車轉運站"))

            if tourism in ("hotel", "motel", "guest_house", "hostel", "resort", "chalet", "apartment"):
                stay_lbl = {
                    "hotel": "飯店 / 酒店",
                    "motel": "汽車旅館",
                    "guest_house": "民宿 / 旅宿",
                    "hostel": "青年旅館",
                    "resort": "渡假村",
                    "chalet": "渡假別墅 / 木屋",
                    "apartment": "旅宿公寓",
                }[tourism]
                cats.append(("hotels", stay_lbl))

            if tourism in ("attraction", "museum", "viewpoint") or historic in ("monument", "memorial", "castle", "fort", "ruins", "temple", "heritage"):
                if p.get("name") or p.get("name:zh") or p.get("name:en"):
                    cats.append(("attractions", "景點"))

            is_mall = shop in ("mall", "department_store") or (
                shop in ("supermarket", "wholesale") and bool(MALL_KEYWORD_RE.search(raw_zh))
            )
            if is_mall and has_name:
                cats.append(("malls", "百貨商場"))

            if office == "government" or amenity in ("townhall", "police", "fire_station", "courthouse"):
                if p.get("name") or p.get("name:zh"):
                    cats.append(("gov_orgs", "政府機關/警消"))

            if (office == "company" or (shop in ("supermarket", "wholesale") and not is_mall)) and has_name:
                cats.append(("commercial", "企業/超市商辦"))

            if amenity in ("restaurant", "fast_food", "food_court") and has_name:
                cats.append(("restaurants", "餐廳美食"))

            if (amenity in ("cafe", "ice_cream") or shop in ("coffee", "tea", "bakery", "beverages")) and has_name:
                cats.append(("cafes", "咖啡茶飲烘焙"))

            if amenity == "place_of_worship" and (p.get("name") or p.get("name:zh")):
                cats.append(("religious", "寺廟教堂"))
            if amenity in ("social_facility", "community_centre") and (p.get("name") or p.get("name:zh")):
                cats.append(("welfare", "社福/活動中心"))

            if natural == "peak" and (p.get("name") or p.get("name:zh") or p.get("ele")):
                cats.append(("peaks", "山岳峰頂"))
            if tourism in ("camp_site", "caravan_site") or leisure in ("picnic_table", "bbq"):
                cats.append(("camping_bbq", "露營/野餐區"))
            if leisure in ("sports_centre", "stadium", "swimming_pool", "track", "pitch") and (p.get("name") or p.get("sport")):
                cats.append(("sports_facilities", "運動場館"))
            if leisure == "fitness_centre":
                cats.append(("fitness_gyms", "健身中心"))
            if amenity == "toilets":
                cats.append(("toilets", "公廁"))
            if shop == "convenience":
                cats.append(("supply_stations", brand or "便利商店"))
            if amenity == "drinking_water":
                cats.append(("drinking_water", "飲水台/補給站"))

            if amenity in ("university", "college", "school"):
                zh_s = clean_zh(p, "")
                if zh_s and not re.search(r"幼兒園|幼稚園|托兒所|駕訓班|補習班|安親班", zh_s):
                    cats.append(("schools", "學校"))

            if (amenity == "hospital" or healthcare == "hospital") and (p.get("name") or p.get("name:zh")):
                cats.append(("hospitals", "醫院"))
            if (amenity in ("clinic", "doctors") or healthcare in ("clinic", "doctor")) and (p.get("name") or p.get("name:zh")):
                cats.append(("clinics", "診所"))
            if (amenity == "pharmacy" or healthcare == "pharmacy") and (p.get("name") or p.get("name:zh")):
                cats.append(("pharmacies", "藥局"))
            if emergency == "defibrillator":
                cats.append(("aed", "AED 急救站"))

            if amenity == "bank" and has_name:
                cats.append(("banks", "銀行/金融"))
            if amenity == "library":
                cats.append(("libraries", "圖書館"))
            if amenity == "marketplace" and (p.get("name") or p.get("name:zh")):
                cats.append(("markets", "傳統市場"))
            if amenity == "post_office":
                cats.append(("post_offices", "中華郵政"))
            if amenity == "recycling":
                cats.append(("recycling", "資源回收站"))

            if not cats:
                continue

            cid = classifier.classify(lat, lng)
            addr = make_addr(p)
            phone = str(p.get("phone") or p.get("contact:phone") or "").strip()[:28]
            hours = str(p.get("opening_hours") or "").strip()[:48]
            website = clean_url(p)
            en_name = str(p.get("name:en") or "").strip()[:48]
            elev_m = parse_ele(p.get("ele")) if natural == "peak" else None

            for cat_key, fallback in cats:
                zh = clean_zh(p, fallback)
                if cat_key == "supply_stations" and not hours and brand in ("7-ELEVEN", "全家 FamilyMart", "萊爾富 Hi-Life", "OK超商"):
                    hours = "24/7"

                item = {
                    "zh": zh,
                    "lat": round(lat, 5),
                    "lng": round(lng, 5),
                    "countyId": cid,
                }
                if en_name and en_name != zh:
                    item["en"] = en_name
                if not has_name:
                    item["_unnamed"] = True
                if addr:
                    item["address"] = addr
                if phone:
                    item["phone"] = phone
                if hours:
                    item["hours"] = hours
                if website:
                    item["website"] = website
                if brand and brand != zh:
                    item["brand"] = brand

                if cat_key == "hotels":
                    item["cat"] = fallback
                    stars = parse_pos_int(p.get("stars"), 5)
                    rooms = parse_pos_int(p.get("rooms"), 2000)
                    if stars:
                        item["stars"] = stars
                    if rooms:
                        item["rooms"] = rooms
                    tags = parse_common_tags(p, include_stay=True, hours=hours)
                    if tags:
                        item["tags"] = tags
                elif cat_key == "malls":
                    item["cat"] = (
                        "百貨公司"
                        if (shop == "department_store" or "百貨" in zh)
                        else "大型賣場"
                        if shop == "wholesale"
                        else "購物商場"
                    )
                    lvls = parse_pos_int(p.get("building:levels") or p.get("levels"), 120)
                    if lvls:
                        item["levels"] = lvls
                    tags = parse_common_tags(p, hours=hours)
                    if tags:
                        item["tags"] = tags
                elif cat_key == "supply_stations":
                    tags = parse_common_tags(p, include_store=True, hours=hours)
                    if tags:
                        item["tags"] = tags
                elif cat_key == "petrol_stations":
                    fuels = parse_fuel_grades(p)
                    if fuels:
                        item["fuels"] = fuels
                    tags = parse_common_tags(p, include_fuel=True, hours=hours)
                    if tags:
                        item["tags"] = tags
                elif cat_key == "ev_chargers":
                    ev = parse_ev_meta(p, brand)
                    for ek in ("network", "cap", "sockets", "kw", "fee", "veh"):
                        if ev.get(ek):
                            item[ek] = ev[ek]
                elif cat_key == "restaurants":
                    dflt = "美食街" if amenity == "food_court" else "速食簡餐" if amenity == "fast_food" else "餐廳美食"
                    item["cat"] = parse_cuisine_zh(p.get("cuisine"), fallback=dflt)
                    tags = parse_common_tags(p, include_food=True, hours=hours)
                    if tags:
                        item["tags"] = tags
                elif cat_key == "cafes":
                    if shop == "tea" or "bubble_tea" in str(p.get("cuisine") or ""):
                        item["cat"] = "手搖茶飲"
                    elif shop == "bakery":
                        item["cat"] = "烘焙麵包"
                    elif amenity == "ice_cream" or "ice_cream" in str(p.get("cuisine") or ""):
                        item["cat"] = "冰品甜點"
                    else:
                        item["cat"] = "咖啡廳"
                    tags = parse_common_tags(p, include_food=True, hours=hours)
                    if tags:
                        item["tags"] = tags
                elif cat_key == "commercial":
                    item["cat"] = "大型賣場" if shop == "wholesale" else "超級市場" if shop == "supermarket" else "企業商辦"
                elif cat_key == "attractions":
                    item["cat"] = tourism or historic or "景點"
                elif cat_key == "schools":
                    item["level"] = classify_school_level(zh, amenity)

                if elev_m is not None:
                    item["elevM"] = elev_m

                buckets[cat_key].append(item)

    print(f"Scanned {raw_count:,} OSM POI records in {time.time() - t0:.1f}s.")
    now_iso = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())

    # Pack 1: Transport (ALL Taiwan petrol_stations + ev_chargers uncapped)
    transport = {
        "generatedAt": now_iso,
        "petrol_stations": finalize_all(buckets["petrol_stations"], "fuel", dedup_scale=4000),
        "ev_chargers": finalize_all(buckets["ev_chargers"], "ev", dedup_scale=4500),
        "bus_terminals": balanced_cap(buckets["bus_terminals"], 600, "bus", 8),
        "traffic_cctv": build_curated_traffic_cctv(classifier),
    }

    # Pack 2: Places & Commercial (ALL malls uncapped, supermarkets/offices up to 3500)
    places = {
        "generatedAt": now_iso,
        "attractions": balanced_cap(buckets["attractions"], 1800, "att", 20),
        "malls": finalize_all(buckets["malls"], "mall", dedup_scale=4000),
        "gov_orgs": balanced_cap(buckets["gov_orgs"], 1100, "gov", 14),
        "commercial": balanced_cap(buckets["commercial"], 3500, "com", 25, dedup_scale=5000),
        "religious": balanced_cap(buckets["religious"], 1400, "rel", 20),
        "welfare": balanced_cap(buckets["welfare"], 700, "wel", 10),
    }

    # Dedicated Uncapped / Rich Lazy Packs
    hotels_pack = {
        "generatedAt": now_iso,
        "hotels": finalize_all(buckets["hotels"], "htl", dedup_scale=4500),
    }
    convenience_pack = {
        "generatedAt": now_iso,
        "supply_stations": finalize_all(buckets["supply_stations"], "sup", dedup_scale=6500),
    }
    restaurants_pack = {
        "generatedAt": now_iso,
        "restaurants": balanced_cap(buckets["restaurants"], 25000, "rest", 60, dedup_scale=8000),
    }
    cafes_pack = {
        "generatedAt": now_iso,
        "cafes": balanced_cap(buckets["cafes"], 14000, "cafe", 40, dedup_scale=8000),
    }

    # Pack 3: Fitness & Outdoors
    peaks_sorted = sorted(buckets["peaks"], key=lambda x: x.get("elevM") or 0, reverse=True)
    fitness = {
        "generatedAt": now_iso,
        "peaks": balanced_cap(peaks_sorted, 1000, "peak", 14),
        "camping_bbq": balanced_cap(buckets["camping_bbq"], 900, "camp", 10),
        "sports_facilities": balanced_cap(buckets["sports_facilities"], 1000, "sport", 12),
        "fitness_gyms": balanced_cap(buckets["fitness_gyms"], 600, "gym", 8),
        "toilets": balanced_cap(buckets["toilets"], 1500, "toi", 18),
        "drinking_water": balanced_cap(buckets["drinking_water"], 1100, "wat", 14),
    }

    # Pack 4: Schools
    unis = [s for s in buckets["schools"] if s.get("level") == "university"]
    non_unis = [s for s in buckets["schools"] if s.get("level") != "university"]
    schools_all = balanced_cap(unis, 400, "schu", 2) + balanced_cap(non_unis, 2200, "sch", 30)
    level_counts = defaultdict(int)
    for idx, s in enumerate(schools_all):
        s["id"] = f"sch-{idx}"
        level_counts[s["level"]] += 1
    schools_pack = {
        "generatedAt": now_iso,
        "count": len(schools_all),
        "counts": dict(level_counts),
        "schools": schools_all,
    }

    # Pack 5: Medical
    medical = {
        "generatedAt": now_iso,
        "hospitals": balanced_cap(buckets["hospitals"], 750, "hosp", 12),
        "clinics": balanced_cap(buckets["clinics"], 1500, "cln", 18),
        "pharmacies": balanced_cap(buckets["pharmacies"], 1500, "phm", 18),
        "aed": balanced_cap(buckets["aed"], 1500, "aed", 18),
    }

    # Pack 6: Civic
    civic = {
        "generatedAt": now_iso,
        "banks": balanced_cap(buckets["banks"], 1200, "bnk", 14),
        "libraries": balanced_cap(buckets["libraries"], 900, "lib", 12),
        "markets": balanced_cap(buckets["markets"], 1000, "mkt", 12),
        "post_offices": balanced_cap(buckets["post_offices"], 1000, "pst", 14),
        "recycling": balanced_cap(buckets["recycling"], 700, "rcy", 8),
        "weather_cams": build_curated_weather_cams(classifier),
    }

    # Pack 7: Events
    events_list = build_curated_events(classifier)
    events_pack = {
        "generatedAt": now_iso,
        "count": len(events_list),
        "events": events_list,
    }

    outputs = [
        ("tw-transport-pois.json", transport),
        ("tw-places-pois.json", places),
        ("tw-hotels-pois.json", hotels_pack),
        ("tw-convenience-pois.json", convenience_pack),
        ("tw-restaurants-pois.json", restaurants_pack),
        ("tw-cafes-pois.json", cafes_pack),
        ("tw-fitness-pois.json", fitness),
        ("tw-schools.json", schools_pack),
        ("tw-medical.json", medical),
        ("tw-civic.json", civic),
        ("tw-events.json", events_pack),
    ]

    total_bytes = 0
    for fname, data in outputs:
        out_path = os.path.join(DATA_DIR, fname)
        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
        sz = os.path.getsize(out_path)
        total_bytes += sz
        summary = {k: (len(v) if isinstance(v, list) else v) for k, v in data.items() if k != "generatedAt"}
        print(f"Wrote {fname} ({sz / 1024:.1f} KB): {summary}")

    cov = {p["countyId"] for p in (places["attractions"] + schools_all + medical["hospitals"] + hotels_pack["hotels"])}
    print(f"Total POI pack size: {total_bytes / (1024 * 1024):.2f} MB; Counties covered: {len(cov)}/22")


if __name__ == "__main__":
    main()
