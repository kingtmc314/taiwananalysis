#!/usr/bin/env python3
"""Fetch live Taiwan CWA earthquakes, weather warnings, county forecasts, NCDR alerts, CPC fuel, and news RSS."""

import html
import json
import math
import os
import re
import ssl
import time
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor

OUT_PATH = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "public",
    "data",
    "tw-city-live.json",
)

# 22 County centers + codes
COUNTY_COORDS = {
    "基隆市": ("kee", 25.1276, 121.7392),
    "台北市": ("tpe", 25.0330, 121.5654),
    "臺北市": ("tpe", 25.0330, 121.5654),
    "新北市": ("ntpc", 25.0120, 121.4657),
    "桃園市": ("tyn", 24.9936, 121.3010),
    "新竹市": ("hsz", 24.8138, 120.9675),
    "新竹縣": ("hsq", 24.8387, 121.0177),
    "宜蘭縣": ("ila", 24.7570, 121.7530),
    "苗栗縣": ("mia", 24.5602, 120.8214),
    "台中市": ("txg", 24.1477, 120.6736),
    "臺中市": ("txg", 24.1477, 120.6736),
    "彰化縣": ("cha", 24.0518, 120.5161),
    "南投縣": ("nan", 23.9609, 120.9719),
    "雲林縣": ("yun", 23.7092, 120.4313),
    "嘉義市": ("cyi", 23.4801, 120.4491),
    "嘉義縣": ("cyq", 23.4518, 120.2555),
    "台南市": ("tnn", 22.9997, 120.2270),
    "臺南市": ("tnn", 22.9997, 120.2270),
    "高雄市": ("khh", 22.6273, 120.3014),
    "屏東縣": ("pif", 22.5519, 120.5487),
    "花蓮縣": ("hua", 23.9872, 121.6016),
    "台東縣": ("ttt", 22.7972, 121.0714),
    "臺東縣": ("ttt", 22.7972, 121.0714),
    "澎湖縣": ("pen", 23.5712, 119.5793),
    "金門縣": ("kin", 24.4493, 118.3767),
    "連江縣": ("lie", 26.1505, 119.9289),
}

# Tier 1: Exact Taiwan landmarks, interchanges, tunnels, parks, stations, ports
EXACT_LANDMARKS = [
    ("雪山隧道", "ila", 24.898, 121.758),
    ("蘇花改", "hua", 24.462, 121.805),
    ("蘇花公路", "hua", 24.365, 121.762),
    ("南迴改", "ttt", 22.248, 120.822),
    ("南迴公路", "ttt", 22.346, 120.892),
    ("中橫公路", "hua", 24.182, 121.495),
    ("八卦山隧道", "cha", 23.962, 120.618),
    ("合歡山", "nan", 24.142, 121.281),
    ("武嶺", "nan", 24.1372, 121.2752),
    ("玉山", "nan", 23.4700, 120.9573),
    ("阿里山", "cyq", 23.5105, 120.8027),
    ("日月潭", "nan", 23.8515, 120.9159),
    ("太魯閣", "hua", 24.1584, 121.6224),
    ("墾丁", "pif", 21.9464, 120.7984),
    ("台北101", "tpe", 25.0339, 121.5645),
    ("臺北101", "tpe", 25.0339, 121.5645),
    ("台北車站", "tpe", 25.0478, 121.5170),
    ("臺北車站", "tpe", 25.0478, 121.5170),
    ("松山機場", "tpe", 25.0697, 121.5524),
    ("桃園機場", "tyn", 25.0797, 121.2342),
    ("桃園國際機場", "tyn", 25.0797, 121.2342),
    ("竹科", "hsz", 24.7820, 121.0070),
    ("新竹科學園區", "hsz", 24.7820, 121.0070),
    ("中科", "txg", 24.2082, 120.6174),
    ("南科", "tnn", 23.1066, 120.2738),
    ("內湖科學園區", "tpe", 25.0796, 121.5754),
    ("高鐵左營", "khh", 22.6874, 120.3075),
    ("高鐵台中", "txg", 24.1121, 120.6157),
    ("高鐵板橋", "ntpc", 25.0143, 121.4638),
    ("基隆港", "kee", 25.1342, 121.7442),
    ("高雄港", "khh", 22.6164, 120.2684),
    ("台中港", "txg", 24.2654, 120.5154),
    ("花蓮港", "hua", 23.9884, 121.6254),
    ("蘇澳港", "ila", 24.5964, 121.8624),
    ("翡翠水庫", "ntpc", 24.9102, 121.5802),
    ("石門水庫", "tyn", 24.8124, 121.2442),
    ("曾文水庫", "cyq", 23.2494, 120.5358),
    ("德基水庫", "txg", 24.2564, 121.1642),
    ("五股交流道", "ntpc", 25.0734, 121.4452),
    ("圓山交流道", "tpe", 25.0728, 121.5256),
    ("汐止系統", "ntpc", 25.0694, 121.6382),
    ("鼎金系統", "khh", 22.6714, 120.3324),
    ("北海岸", "ntpc", 25.2764, 121.5824),
    ("恆春半島", "pif", 22.0042, 120.7464),
    ("信義區", "tpe", 25.0330, 121.5654),
    ("大安區", "tpe", 25.0264, 121.5436),
    ("中山區", "tpe", 25.0644, 121.5334),
    ("中正區", "tpe", 25.0324, 121.5182),
    ("萬華區", "tpe", 25.0342, 121.4998),
    ("內湖區", "tpe", 25.0694, 121.5892),
    ("士林區", "tpe", 25.0924, 121.5244),
    ("北投區", "tpe", 25.1324, 121.5012),
    ("南港區", "tpe", 25.0548, 121.6068),
    ("文山區", "tpe", 24.9892, 121.5704),
    ("板橋", "ntpc", 25.0120, 121.4657),
    ("三重", "ntpc", 25.0615, 121.4882),
    ("中和", "ntpc", 24.9994, 121.4984),
    ("永和", "ntpc", 25.0078, 121.5162),
    ("新莊", "ntpc", 25.0358, 121.4504),
    ("新店", "ntpc", 24.9678, 121.5418),
    ("淡水", "ntpc", 25.1682, 121.4454),
    ("汐止", "ntpc", 25.0672, 121.6584),
    ("土城", "ntpc", 24.9724, 121.4434),
    ("林口", "ntpc", 25.0772, 121.3884),
    ("三峽", "ntpc", 24.9344, 121.3688),
    ("瑞芳", "ntpc", 25.1088, 121.8062),
    ("九份", "ntpc", 25.1098, 121.8452),
    ("中壢", "tyn", 24.9538, 121.2254),
    ("蘆竹", "tyn", 25.0464, 121.2924),
    ("龜山", "tyn", 25.0024, 121.3384),
    ("大溪", "tyn", 24.8804, 121.2874),
    ("竹北", "hsq", 24.8387, 121.0177),
    ("竹東", "hsq", 24.7364, 121.0884),
    ("頭份", "mia", 24.6854, 120.9084),
    ("豐原", "txg", 24.2524, 120.7224),
    ("沙鹿", "txg", 24.2364, 120.5664),
    ("大甲", "txg", 24.3484, 120.6224),
    ("西屯", "txg", 24.1654, 120.6384),
    ("北屯", "txg", 24.1824, 120.6864),
    ("員林", "cha", 23.9584, 120.5742),
    ("鹿港", "cha", 24.0564, 120.4354),
    ("埔里", "nan", 23.9664, 120.9694),
    ("草屯", "nan", 23.9784, 120.6844),
    ("斗六", "yun", 23.7092, 120.5414),
    ("虎尾", "yun", 23.7084, 120.4342),
    ("新營", "tnn", 23.3104, 120.3164),
    ("永康", "tnn", 23.0264, 120.2564),
    ("安平", "tnn", 22.9994, 120.1604),
    ("左營", "khh", 22.6874, 120.2954),
    ("鳳山", "khh", 22.6274, 120.3584),
    ("岡山", "khh", 22.7964, 120.2954),
    ("旗山", "khh", 22.8884, 120.4824),
    ("小港", "khh", 22.5654, 120.3544),
    ("東港", "pif", 22.4654, 120.4484),
    ("潮州", "pif", 22.5504, 120.5424),
    ("恆春", "pif", 22.0042, 120.7464),
    ("羅東", "ila", 24.6774, 121.7694),
    ("蘇澳", "ila", 24.5964, 121.8484),
    ("礁溪", "ila", 24.8234, 121.7714),
    ("玉里", "hua", 23.3364, 121.3144),
    ("光復", "hua", 23.6614, 121.4224),
    ("卓溪", "hua", 23.3464, 121.3044),
    ("壽豐", "hua", 23.8694, 121.5084),
    ("成功", "ttt", 23.1004, 121.3794),
    ("池上", "ttt", 23.1244, 121.2194),
    ("太麻里", "ttt", 22.6124, 121.0054),
    ("綠島", "ttt", 22.6614, 121.4884),
    ("蘭嶼", "ttt", 22.0544, 121.5384),
    ("馬公", "pen", 23.5694, 119.5664),
    ("小琉球", "pif", 22.3404, 120.3694),
    ("馬祖", "lie", 26.1584, 119.9384),
]

SHORT_COUNTY_ALIASES = [
    ("台北", "tpe", 25.0330, 121.5654, "台北市"),
    ("臺北", "tpe", 25.0330, 121.5654, "台北市"),
    ("新北", "ntpc", 25.0120, 121.4657, "新北市"),
    ("基隆", "kee", 25.1276, 121.7392, "基隆市"),
    ("桃園", "tyn", 24.9936, 121.3010, "桃園市"),
    ("新竹", "hsz", 24.8138, 120.9675, "新竹市"),
    ("苗栗", "mia", 24.5602, 120.8214, "苗栗縣"),
    ("台中", "txg", 24.1477, 120.6736, "台中市"),
    ("臺中", "txg", 24.1477, 120.6736, "台中市"),
    ("彰化", "cha", 24.0518, 120.5161, "彰化縣"),
    ("南投", "nan", 23.9609, 120.9719, "南投縣"),
    ("雲林", "yun", 23.7092, 120.4313, "雲林縣"),
    ("嘉義", "cyi", 23.4801, 120.4491, "嘉義市"),
    ("台南", "tnn", 22.9997, 120.2270, "台南市"),
    ("臺南", "tnn", 22.9997, 120.2270, "台南市"),
    ("高雄", "khh", 22.6273, 120.3014, "高雄市"),
    ("屏東", "pif", 22.5519, 120.5487, "屏東縣"),
    ("宜蘭", "ila", 24.7570, 121.7530, "宜蘭縣"),
    ("花蓮", "hua", 23.9872, 121.6016, "花蓮縣"),
    ("台東", "ttt", 22.7972, 121.0714, "台東縣"),
    ("臺東", "ttt", 22.7972, 121.0714, "台東縣"),
    ("澎湖", "pen", 23.5712, 119.5793, "澎湖縣"),
    ("金門", "kin", 24.4493, 118.3767, "金門縣"),
    ("連江", "lie", 26.1505, 119.9289, "連江縣"),
]


def fetch_bytes(url, timeout=10):
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (compatible; TW-InfoMap-Pro/1.0)",
            "Accept": "*/*",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp:
        return resp.read()


def clean_text(val):
    if not val:
        return ""
    s = html.unescape(str(val))
    s = re.sub(r"<[^>]+>", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def geocode_tw_text(text, seen_slots):
    """4-tier Taiwan geocoder with tiny +/-25m de-overlap jitter."""
    if not text:
        return None
    s = str(text)
    loc_zh = None
    county_id = None
    lat = None
    lng = None

    # Tier 1: specific landmark / interchange / tunnel / township
    for name, cid, la, ln in EXACT_LANDMARKS:
        if name in s:
            loc_zh, county_id, lat, lng = name, cid, la, ln
            break

    # Tier 2: full county/city names
    if lat is None:
        for cname, (cid, la, ln) in COUNTY_COORDS.items():
            if cname in s:
                loc_zh, county_id, lat, lng = cname.replace("臺", "台"), cid, la, ln
                break

    # Tier 3: short county names
    if lat is None:
        for alias, cid, la, ln, canon in SHORT_COUNTY_ALIASES:
            if alias in s:
                loc_zh, county_id, lat, lng = canon, cid, la, ln
                break

    if lat is None or lng is None:
        return None

    # Tier 4: tiny +/-25m spiral de-overlap jitter (never +/-600-800m!)
    key = (round(lat, 3), round(lng, 3))
    slot = seen_slots.get(key, 0)
    seen_slots[key] = slot + 1
    if slot > 0:
        angle = slot * 2.39996  # golden angle
        radius_deg = min(0.00022, 0.00009 * math.sqrt(slot))  # ~10-24m
        lat = round(lat + math.sin(angle) * radius_deg, 5)
        lng = round(lng + math.cos(angle) * radius_deg, 5)
    return {
        "locationZh": loc_zh,
        "countyId": county_id,
        "lat": lat,
        "lng": lng,
        "hasLocation": True,
    }


def fetch_cwa_earthquakes():
    raw = fetch_bytes("https://www.cwa.gov.tw/V8/C/E/MOD/EQ_ROW.html", timeout=10).decode(
        "utf-8", errors="replace"
    )
    rows = re.findall(r'<tr id="eq-\d+".*?</tr>', raw, re.S)
    out = []
    for idx, row in enumerate(rows[:20]):
        lat_m = re.search(r'data-lat="([^"]+)"', row)
        lon_m = re.search(r'data-lon="([^"]+)"', row)
        num_m = re.search(r'data-num="([^"]+)"', row)
        date_m = re.search(r'data-date="([^"]+)"', row)
        href_m = re.search(r'href="(/V8/C/E/EQ/[^"]+)"', row)
        max_m = re.search(r'headers="maximum"[^>]*>([^<]+)<', row)
        time_m = re.search(r'<div class="eq-detail">\s*<span>([^<]+)</span>', row)
        loc_m = re.search(r'<span>地點</span>(.*?)</li>', row, re.S)
        dep_m = re.search(r'<span>深度</span>\s*([0-9.]+)\s*km', row)
        mag_m = re.search(r'<span>地震規模</span>\s*([0-9.]+)', row)

        if not (lat_m and lon_m):
            continue
        lat = float(lat_m.group(1))
        lng = float(lon_m.group(1))
        loc_text = clean_text(loc_m.group(1)) if loc_m else "台灣東部海域"
        max_int = clean_text(max_m.group(1)) if max_m else "—"
        mag = float(mag_m.group(1)) if mag_m else 0.0
        depth = float(dep_m.group(1)) if dep_m else 0.0
        eq_num = num_m.group(1) if num_m else "000"
        t_str = clean_text(time_m.group(1)) if time_m else (date_m.group(1) if date_m else "")
        out.append(
            {
                "id": f"cwa-eq-{idx}-{eq_num}",
                "source": "CWA 中央氣象署",
                "eqNo": "小區域" if eq_num == "000" else f"第{eq_num}號",
                "magnitude": mag,
                "depthKm": depth,
                "maxIntensity": max_int,
                "timeStr": t_str,
                "locationZh": loc_text,
                "lat": lat,
                "lng": lng,
                "url": f"https://www.cwa.gov.tw{href_m.group(1)}" if href_m else "https://www.cwa.gov.tw/V8/C/E/index.html",
            }
        )
    return out


def fetch_cwa_warnings():
    raw = fetch_bytes("https://www.cwa.gov.tw/Data/js/warn/Warning_Content.js", timeout=10).decode(
        "utf-8", errors="replace"
    )
    active = []
    dismissed = []
    # Match blocks per warning code
    code_blocks = re.findall(r"'([A-Z0-9_]+)'\s*:\s*\{\s*'C'\s*:\s*\{(.*?)\}\s*,\s*'E'\s*:\s*\{(.*?)\}\s*\}", raw, re.S)
    for code, c_blk, e_blk in code_blocks:
        def pick(blk, k):
            m = re.search(rf"'{k}'\s*:\s*'((?:\\'|[^'])*)'", blk)
            return m.group(1).replace("\\n", "\n").replace("\\'", "'") if m else ""

        title_zh = pick(c_blk, "title")
        title_en = pick(e_blk, "title")
        issued = pick(c_blk, "issued")
        validto = pick(c_blk, "validto")
        content_zh = pick(c_blk, "content")
        content_en = pick(e_blk, "content")
        if not title_zh:
            continue
        item = {
            "code": code,
            "titleZh": title_zh,
            "titleEn": title_en or title_zh,
            "issued": issued,
            "validTo": validto,
            "contentZh": content_zh,
            "contentEn": content_en,
        }
        if "解除" in title_zh or "Dismiss" in title_en:
            dismissed.append(item)
        else:
            active.append(item)
    return active, dismissed


def fetch_cwa_county_forecasts():
    raw = fetch_bytes("https://www.cwa.gov.tw/Data/js/fcst/W50_Data.js", timeout=10).decode(
        "utf-8", errors="replace"
    )
    # Convert JS object literal to JSON safely
    m = re.search(r"var\s+W50_County\s*=\s*(\{.*\})\s*;?", raw, re.S)
    if not m:
        return {}
    js_obj = m.group(1)
    # Replace single quotes with double quotes carefully line-by-line
    out = {}
    blocks = re.findall(r"'(\d{5})'\s*:\s*\{\s*'Title'\s*:\s*'([^']*)'\s*,\s*'Content'\s*:\s*\[(.*?)\]\s*,\s*'DataTime'\s*:\s*'([^']*)'\s*\}", js_obj, re.S)
    for code, title, content_raw, dt in blocks:
        lines = re.findall(r"'([^']*)'", content_raw)
        out[code] = {"title": title, "content": lines, "dataTime": dt}
    return out


def fetch_ncdr_alerts(seen_slots):
    raw = fetch_bytes("https://alerts.ncdr.nat.gov.tw/JSONAtomFeed.ashx", timeout=10).decode(
        "utf-8-sig", errors="replace"
    )
    data = json.loads(raw)
    entries = data.get("entry") or []
    if isinstance(entries, dict):
        entries = [entries]
    alerts = []
    for idx, e in enumerate(entries[:40]):
        title = clean_text(e.get("title"))
        cat_raw = e.get("category")
        cat = cat_raw.get("@term", "") if isinstance(cat_raw, dict) else clean_text(cat_raw)
        summ_raw = e.get("summary")
        summary = clean_text(summ_raw.get("#text", "") if isinstance(summ_raw, dict) else summ_raw)
        updated = e.get("updated") or ""
        link_raw = e.get("link")
        link = link_raw.get("@href", "") if isinstance(link_raw, dict) else ""
        if isinstance(link_raw, list) and link_raw:
            link = link_raw[0].get("@href", "")
        is_dismissed = "解除" in summary or "解除" in title
        geo = geocode_tw_text(f"{title} {summary}", seen_slots)
        alerts.append(
            {
                "id": f"ncdr-{idx}",
                "category": cat or title or "示警",
                "title": title or cat or "防災示警",
                "summary": summary,
                "updated": updated,
                "link": link or "https://alerts.ncdr.nat.gov.tw/",
                "dismissed": is_dismissed,
                **(geo or {"hasLocation": False, "locationZh": "台灣地區", "countyId": None, "lat": None, "lng": None}),
            }
        )
    return alerts


def fetch_cpc_fuel():
    raw = fetch_bytes(
        "https://vipmbr.cpc.com.tw/CPCSTN/ListPriceWebService.asmx/getCPCMainProdListPrice_XML",
        timeout=10,
    ).decode("utf-8", errors="replace")
    root = ET.fromstring(raw)
    products = {}
    effective_date = None
    for tbl in root.findall(".//Table"):
        name = clean_text(tbl.findtext("產品名稱"))
        price_str = clean_text(tbl.findtext("參考牌價_金額"))
        eff = clean_text(tbl.findtext("牌價生效日期"))
        unit = clean_text(tbl.findtext("計價單位"))
        if name and price_str:
            try:
                p = round(float(price_str), 1)
            except ValueError:
                continue
            if name in ("98無鉛汽油", "95無鉛汽油", "92無鉛汽油", "超級柴油"):
                products[name] = {"price": p, "unit": unit or "元/公升"}
                if eff and not effective_date:
                    effective_date = eff
    return {"effectiveDate": effective_date, "products": products, "source": "台灣中油 CPC"}


def classify_news(text):
    if re.search(r"地震|震央|有感|規模|餘震", text):
        return "earthquake"
    if re.search(r"國道|事故|車禍|追撞|壅塞|塞車|台鐵|高鐵|捷運|封閉|交通", text):
        return "traffic"
    if re.search(r"停電|跳電|台電|供電|水庫|停水|自來水", text):
        return "utility"
    if re.search(r"豪雨|大雨|颱風|強風|低溫|高溫|氣象署|特報|濃霧", text):
        return "weather"
    return "civic"


def fetch_rss_feed(source_name, url, seen_slots):
    raw = fetch_bytes(url, timeout=9).decode("utf-8", errors="replace")
    raw = re.sub(r"&(?!amp;|lt;|gt;|quot;|apos;|#)", "&amp;", raw)
    root = ET.fromstring(raw)
    items = []
    # Handle both RSS <item> and Atom <entry>
    ns = {"atom": "http://www.w3.org/2005/Atom"}
    rss_items = root.findall(".//item")
    atom_entries = root.findall(".//atom:entry", ns) or root.findall(".//entry")

    for node in rss_items[:25]:
        title = clean_text(node.findtext("title"))
        desc = clean_text(node.findtext("description"))
        pub = clean_text(node.findtext("pubDate"))
        link = clean_text(node.findtext("link"))
        if title:
            items.append((source_name, title, desc, pub, link))

    for node in atom_entries[:25]:
        title = clean_text(node.findtext("atom:title", namespaces=ns) or node.findtext("title"))
        desc = clean_text(
            node.findtext("atom:summary", namespaces=ns)
            or node.findtext("atom:content", namespaces=ns)
            or node.findtext("summary")
        )
        pub = clean_text(node.findtext("atom:updated", namespaces=ns) or node.findtext("updated"))
        link_el = node.find("atom:link", ns)
        if link_el is None:
            link_el = node.find("link")
        link = link_el.attrib.get("href", "") if link_el is not None else ""
        if title:
            items.append((source_name, title, desc, pub, link))

    out = []
    for idx, (src, title, desc, pub, link) in enumerate(items):
        geo = geocode_tw_text(f"{title} {desc[:120]}", seen_slots)
        cat = classify_news(f"{title} {desc[:120]}")
        out.append(
            {
                "id": f"news-{src}-{idx}-{abs(hash(title)) % 100000}",
                "source": src,
                "title": title,
                "desc": desc[:220],
                "pubDate": pub,
                "link": link,
                "cat": cat,
                **(geo or {"hasLocation": False, "locationZh": None, "countyId": None, "lat": None, "lng": None}),
            }
        )
    return out


def main():
    seen_slots = {}
    results = {
        "updatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "earthquakes": [],
        "weatherWarnings": [],
        "dismissedWarnings": [],
        "countyForecasts": {},
        "ncdrAlerts": [],
        "fuelPrices": None,
        "liveNews": [],
        "trafficIncidents": [],
        "roadworks": [],
        "waterSuspensions": [],
        "powerOutages": [],
    }

    rss_sources = [
        ("公視 PTS", "https://news.pts.org.tw/xml/newsfeed.xml"),
        ("中央社地方", "https://feeds.feedburner.com/rsscna/local"),
        ("中央社社會", "https://feeds.feedburner.com/rsscna/social"),
        ("自由生活", "https://news.ltn.com.tw/rss/life.xml"),
    ]

    with ThreadPoolExecutor(max_workers=8) as ex:
        fut_eq = ex.submit(fetch_cwa_earthquakes)
        fut_warn = ex.submit(fetch_cwa_warnings)
        fut_fcst = ex.submit(fetch_cwa_county_forecasts)
        fut_ncdr = ex.submit(fetch_ncdr_alerts, {})
        fut_fuel = ex.submit(fetch_cpc_fuel)
        fut_rss = [ex.submit(fetch_rss_feed, name, u, {}) for name, u in rss_sources]

        try:
            results["earthquakes"] = fut_eq.result()
        except Exception as e:
            print("WARN CWA EQ:", e)

        try:
            act, dis = fut_warn.result()
            results["weatherWarnings"] = act
            results["dismissedWarnings"] = dis
        except Exception as e:
            print("WARN CWA Warn:", e)

        try:
            results["countyForecasts"] = fut_fcst.result()
        except Exception as e:
            print("WARN CWA Forecast:", e)

        try:
            results["ncdrAlerts"] = fut_ncdr.result()
        except Exception as e:
            print("WARN NCDR:", e)

        try:
            results["fuelPrices"] = fut_fuel.result()
        except Exception as e:
            print("WARN CPC Fuel:", e)

        raw_news = []
        for f in fut_rss:
            try:
                raw_news.extend(f.result())
            except Exception as e:
                print("WARN RSS:", e)

    # Deduplicate news and apply unified tiny +/-25m de-overlap jitter
    seen_titles = set()
    news_dedup = []
    for n in raw_news:
        norm = re.sub(r"[\W_]+", "", n["title"])[:24]
        if norm in seen_titles:
            continue
        seen_titles.add(norm)
        geo = geocode_tw_text(f"{n['title']} {n.get('desc', '')}", seen_slots)
        if geo:
            n.update(geo)
        news_dedup.append(n)
    results["liveNews"] = news_dedup[:75]

    # Derive traffic incidents, roadworks, water & power notices from geocoded news + NCDR
    for n in results["liveNews"]:
        txt = f"{n['title']} {n.get('desc', '')}"
        if not n.get("hasLocation"):
            continue
        if re.search(r"車禍|追撞|翻覆|事故|散落物|回堵|壅塞|交通管制|封閉", txt):
            kind = "closure" if re.search(r"封閉|管制|中斷", txt) else ("congestion" if re.search(r"回堵|壅塞", txt) else "accident")
            results["trafficIncidents"].append(
                {
                    "id": f"inc-{n['id']}",
                    "kind": kind,
                    "zh": n["title"],
                    "en": n["title"],
                    "desc": n["desc"],
                    "matchedLocation": n["locationZh"],
                    "countyId": n["countyId"],
                    "lat": n["lat"],
                    "lng": n["lng"],
                    "source": n["source"],
                    "pubDate": n["pubDate"],
                    "link": n["link"],
                }
            )
        elif re.search(r"施工|道路工程|路面養護|管線工程", txt):
            results["roadworks"].append(
                {
                    "id": f"rw-{n['id']}",
                    "zh": n["title"],
                    "desc": n["desc"],
                    "locationZh": n["locationZh"],
                    "countyId": n["countyId"],
                    "lat": n["lat"],
                    "lng": n["lng"],
                    "source": n["source"],
                    "link": n["link"],
                }
            )
        if re.search(r"停水|減壓供水|爆管|自來水搶修", txt):
            results["waterSuspensions"].append(
                {
                    "id": f"wat-{n['id']}",
                    "zh": n["title"],
                    "desc": n["desc"],
                    "locationZh": n["locationZh"],
                    "countyId": n["countyId"],
                    "lat": n["lat"],
                    "lng": n["lng"],
                    "source": n["source"],
                    "link": n["link"],
                }
            )
        if re.search(r"停電|跳電|饋線|台電搶修|供電異常", txt):
            results["powerOutages"].append(
                {
                    "id": f"pwr-{n['id']}",
                    "zh": n["title"],
                    "desc": n["desc"],
                    "locationZh": n["locationZh"],
                    "countyId": n["countyId"],
                    "lat": n["lat"],
                    "lng": n["lng"],
                    "source": n["source"],
                    "link": n["link"],
                }
            )

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(results, f, ensure_ascii=False, separators=(",", ":"))

    print(
        f"Wrote tw-city-live.json: eq={len(results['earthquakes'])}, "
        f"warn={len(results['weatherWarnings'])} (+{len(results['dismissedWarnings'])} dismissed), "
        f"ncdr={len(results['ncdrAlerts'])}, news={len(results['liveNews'])}, "
        f"fuel={bool(results['fuelPrices'])} ({os.path.getsize(OUT_PATH):,} bytes)"
    )


if __name__ == "__main__":
    main()
