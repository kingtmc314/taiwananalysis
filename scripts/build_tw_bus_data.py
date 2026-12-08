#!/usr/bin/env python3
"""
Build all-Taiwan Bus Routes, Timetables & Road-Following Route Maps for TW InfoMap Pro v2.3.0.

Sources:
1. Official Taipei & New Taipei Open Data Blobs (zero API key, complete stops, WKT road shapes,
   fixed departures & semi-timetable headways):
   - https://tcgbusfs.blob.core.windows.net/blobbus/
   - https://tcgbusfs.blob.core.windows.net/ntpcbus/
2. Official TDX API (<= 10 requests total, graceful fallback if rate-limited) for Taoyuan,
   Taichung, Tainan, Kaohsiung & InterCity routes + schedules.
3. OpenStreetMap Taiwan (/tmp/tw-bus.osm.pbf, all 4,174 route=bus relations) for all 22 counties
   and highway/intercity coaches road-following way geometries & ordered stop nodes.

Outputs:
- public/data/tw-bus-index.json  (compact all-Taiwan searchable catalog)
- public/data/bus/<pack>.json    (11 lazy-loaded regional detail packs with Google polylines,
                                  ordered go/back stops & weekday/holiday timetables)
"""

import collections
import datetime
import gzip
import json
import math
import os
import re
import ssl
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT_DIR, "public", "data")
BUS_DIR = os.path.join(DATA_DIR, "bus")
COUNTIES_GEO = os.path.join(DATA_DIR, "tw-22-counties.geojson")
CACHE_DIR = "/tmp/tw-bus-cache"
OSM_BUS_PBF = "/tmp/tw-bus.osm.pbf"
OSM_FULL_PBF = "/tmp/taiwan-latest.osm.pbf"

PACK_BY_COUNTY = {
    "tpe": "tpe",
    "ntpc": "ntpc",
    "tyn": "tyn",
    "txg": "txg",
    "tnn": "tnn",
    "khh": "khh",
    "kee": "north",
    "hsz": "north",
    "hsq": "north",
    "ila": "north",
    "mia": "central",
    "cha": "central",
    "nan": "central",
    "yun": "central",
    "cyi": "south",
    "cyq": "south",
    "pif": "south",
    "hua": "east_islands",
    "ttt": "east_islands",
    "pen": "east_islands",
    "kin": "east_islands",
    "lie": "east_islands",
    "intercity": "intercity",
}

ALL_PACKS = [
    "tpe",
    "ntpc",
    "tyn",
    "txg",
    "tnn",
    "khh",
    "north",
    "central",
    "south",
    "east_islands",
    "intercity",
]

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

NETWORK_COUNTY_RULES = [
    ("國道客運", "intercity"),
    ("公路客運", "intercity"),
    ("國道", "intercity"),
    ("臺北市", "tpe"),
    ("台北市", "tpe"),
    ("新北市", "ntpc"),
    ("基隆市", "kee"),
    ("桃園市", "tyn"),
    ("桃園", "tyn"),
    ("新竹市", "hsz"),
    ("新竹縣", "hsq"),
    ("竹北", "hsq"),
    ("尖石", "hsq"),
    ("新埔", "hsq"),
    ("寶山", "hsq"),
    ("湖口", "hsq"),
    ("關西", "hsq"),
    ("五峰", "hsq"),
    ("芎林", "hsq"),
    ("清大", "hsz"),
    ("陽明交大", "hsz"),
    ("園區巡迴", "hsz"),
    ("宜蘭縣", "ila"),
    ("宜蘭", "ila"),
    ("苗栗縣", "mia"),
    ("竹南", "mia"),
    ("頭份", "mia"),
    ("臺中市", "txg"),
    ("台中市", "txg"),
    ("彰化縣", "cha"),
    ("彰化", "cha"),
    ("南投縣", "nan"),
    ("南投", "nan"),
    ("雲林縣", "yun"),
    ("嘉義市", "cyi"),
    ("嘉義縣", "cyq"),
    ("嘉義公車捷運", "cyi"),
    ("臺南市", "tnn"),
    ("台南市", "tnn"),
    ("高雄市", "khh"),
    ("屏東縣", "pif"),
    ("花蓮縣", "hua"),
    ("臺東", "ttt"),
    ("台東", "ttt"),
    ("澎湖縣", "pen"),
    ("金門縣", "kin"),
    ("連江縣", "lie"),
    ("馬祖", "lie"),
]

# Regional baseline reference timetable templates when an OSM-only route has no fixed TDX/blob feed
REGIONAL_REF_SCHEDULE = {
    "urban": ("06:00", "22:00", "15-25分", "25-40分", "06:00", "22:00", "20-35分", "30-45分"),
    "trunk": ("05:40", "22:30", "10-15分", "15-25分", "06:00", "22:30", "15-20分", "20-30分"),
    "county": ("06:20", "20:30", "30-45分", "45-60分", "06:30", "20:00", "40-60分", "60-90分"),
    "rural": ("06:30", "18:30", "固定班次", "每日約6-12班", "07:00", "18:00", "固定班次", "假日部分減班"),
    "intercity": ("05:30", "22:30", "15-30分", "30-60分", "06:00", "22:30", "20-40分", "30-60分"),
    "shuttle": ("08:00", "18:00", "30-60分", "60分", "08:00", "18:30", "30-60分", "45-60分"),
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
                poly_entries.append(((min(xs), min(ys), max(xs), max(ys)), poly))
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


def in_tw(lat, lng):
    return 21.6 <= lat <= 26.5 and 118.1 <= lng <= 122.3


def haversine_m(a, b):
    r = 6371000.0
    la1, lo1 = math.radians(a[0]), math.radians(a[1])
    la2, lo2 = math.radians(b[0]), math.radians(b[1])
    x = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * r * math.asin(math.sqrt(min(1.0, x)))


def _perp_dist(pt, a, b):
    ax, ay = a
    bx, by = b
    px, py = pt
    dx, dy = bx - ax, by - ay
    denom = dx * dx + dy * dy
    if denom < 1e-18:
        return math.hypot(px - ax, py - ay)
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / denom))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


def simplify_dp(pts, eps=0.00012):
    """Iterative Douglas-Peucker line simplification."""
    n = len(pts)
    if n <= 2:
        return pts
    keep = [False] * n
    keep[0] = True
    keep[n - 1] = True
    stack = [(0, n - 1)]
    while stack:
        s, e = stack.pop()
        max_d = 0.0
        idx = -1
        a, b = pts[s], pts[e]
        for i in range(s + 1, e):
            d = _perp_dist(pts[i], a, b)
            if d > max_d:
                max_d = d
                idx = i
        if max_d > eps and idx != -1:
            keep[idx] = True
            stack.append((s, idx))
            stack.append((idx, e))
    return [pts[i] for i in range(n) if keep[i]]


def encode_polyline(pts):
    """Encode [[lat, lng], ...] with standard 5-decimal Google Polyline algorithm."""
    out = []
    prev_lat = 0
    prev_lng = 0

    def _enc(v):
        v = ~(v << 1) if v < 0 else (v << 1)
        chunks = []
        while v >= 0x20:
            chunks.append(chr((0x20 | (v & 0x1F)) + 63))
            v >>= 5
        chunks.append(chr(v + 63))
        return "".join(chunks)

    for pt in pts:
        ilat = int(round(pt[0] * 1e5))
        ilng = int(round(pt[1] * 1e5))
        out.append(_enc(ilat - prev_lat))
        out.append(_enc(ilng - prev_lng))
        prev_lat = ilat
        prev_lng = ilng
    return "".join(out)


def decode_polyline(encoded):
    pts = []
    idx = 0
    lat = 0
    lng = 0
    n = len(encoded)
    while idx < n:
        for is_lng in (False, True):
            shift = 0
            result = 0
            while idx < n:
                b = ord(encoded[idx]) - 63
                idx += 1
                result |= (b & 0x1F) << shift
                shift += 5
                if b < 0x20:
                    break
            delta = ~(result >> 1) if (result & 1) else (result >> 1)
            if is_lng:
                lng += delta
            else:
                lat += delta
        pts.append([round(lat * 1e-5, 5), round(lng * 1e-5, 5)])
    return pts


def norm_ref(s):
    if not s:
        return ""
    s = str(s).strip()
    # Normalize fullwidth/variant Chinese Tai and strip whitespace
    s = s.replace("台", "臺").replace(" ", "").upper()
    return s


def fmt_hhmm(s):
    s = str(s or "").strip()
    if not s or s in ("0000", "9999", "-"):
        return ""
    if ":" in s:
        parts = s.split(":")
        if len(parts) >= 2 and parts[0].isdigit() and parts[1][:2].isdigit():
            return f"{int(parts[0]):02d}:{int(parts[1][:2]):02d}"
        return ""
    digits = re.sub(r"\D", "", s)
    if len(digits) == 4:
        return f"{digits[:2]}:{digits[2:]}"
    if len(digits) == 3:
        return f"0{digits[0]}:{digits[1:]}"
    return ""


def fmt_headway(s):
    s = str(s or "").strip()
    if not s or s in ("0000", "0", "-"):
        return ""
    digits = re.sub(r"\D", "", s)
    if len(digits) == 4:
        a, b = int(digits[:2]), int(digits[2:])
        if a == 0 and b == 0:
            return ""
        if a == b or b == 0:
            return f"{a or b}分"
        return f"{min(a, b)}-{max(a, b)}分"
    if digits.isdigit() and int(digits) > 0:
        return f"{int(digits)}分"
    return s[:16]


def classify_bus_cat(ref, name="", network="", county_id=""):
    comb = f"{ref} {name} {network}"
    if "好行" in comb or "接駁" in comb or "觀光" in comb or "巡迴" in comb:
        return "shuttle"
    if county_id == "intercity" or "國道" in comb or "公路" in comb or (re.fullmatch(r"\d{4}[A-Z]?", str(ref or "").strip())):
        return "intercity"
    if "幹線" in comb or "先導" in comb or "BRT" in comb.upper():
        return "trunk"
    return "city"


def bus_badge_color(ref, cat):
    r = str(ref or "")
    if cat == "intercity":
        return "#7c3aed"
    if cat == "shuttle":
        return "#db2777"
    if cat == "trunk" or "幹線" in r:
        return "#0f766e"
    if r.startswith("紅") or r.upper().startswith("R"):
        return "#dc2626"
    if r.startswith("藍") or r.upper().startswith("BL"):
        return "#0284c7"
    if r.startswith("綠") or r.upper().startswith("G"):
        return "#16a34a"
    if r.startswith("棕") or r.upper().startswith("BR"):
        return "#92400e"
    if r.startswith("橘") or r.upper().startswith("O"):
        return "#ea580c"
    if r.startswith("黃"):
        return "#ca8a04"
    if r.upper().startswith(("F", "市民", "小")):
        return "#0d9488"
    return "#0b5cab"


def cached_fetch_bytes(url, cache_name, timeout=25, headers=None):
    os.makedirs(CACHE_DIR, exist_ok=True)
    cpath = os.path.join(CACHE_DIR, cache_name)
    if os.path.exists(cpath) and os.path.getsize(cpath) > 0:
        with open(cpath, "rb") as f:
            return f.read()
    ctx = ssl.create_default_context()
    req_headers = {"User-Agent": "TWInfoMapPro/2.3"}
    if headers:
        req_headers.update(headers)
    req = urllib.request.Request(url, headers=req_headers)
    with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp:
        data = resp.read()
    with open(cpath, "wb") as f:
        f.write(data)
    return data


def load_gz_json(url, cache_name):
    raw = cached_fetch_bytes(url, cache_name, timeout=30)
    data = json.loads(gzip.decompress(raw).decode("utf-8", errors="replace"))
    if isinstance(data, list):
        return data
    for k in ("BusInfo", "list"):
        if isinstance(data.get(k), list):
            return data[k]
    return []


def parse_wkt_coords(wkt):
    """Parse LINESTRING (...) or MULTILINESTRING ((...)) into list of polyline point lists [[lat, lng], ...]."""
    if not wkt:
        return []
    groups = re.findall(r"\(([^()]+)\)", str(wkt))
    polylines = []
    for g in groups:
        pts = []
        for token in g.split(","):
            parts = token.strip().split()
            if len(parts) >= 2:
                try:
                    lng = float(parts[0])
                    lat = float(parts[1])
                    if in_tw(lat, lng):
                        pts.append([round(lat, 5), round(lng, 5)])
                except ValueError:
                    continue
        if len(pts) >= 2:
            polylines.append(pts)
    return polylines


def build_blob_city(tag, base_url, default_county):
    """Build official routes, stops, shapes, and fixed/semi timetables from TPE/NTPC Azure blobs."""
    print(f"Fetching official {tag.upper()} bus blob feeds...")
    routes_raw = load_gz_json(base_url + "GetRoute.gz", f"{tag}_GetRoute.gz")
    stops_raw = load_gz_json(base_url + "GetStop.gz", f"{tag}_GetStop.gz")
    shapes_raw = load_gz_json(base_url + "GetBusShape.gz", f"{tag}_GetBusShape.gz")
    tt_raw = load_gz_json(base_url + "GetTimeTable.gz", f"{tag}_GetTimeTable.gz")
    semi_raw = load_gz_json(base_url + "GetSemiTimeTable.gz", f"{tag}_GetSemiTimeTable.gz")

    # Group GetRoute rows by integer Id
    routes_by_id = collections.defaultdict(list)
    for r in routes_raw:
        rid = r.get("Id")
        if rid is not None:
            routes_by_id[int(rid)].append(r)

    stops_by_rid = collections.defaultdict(lambda: {0: [], 1: []})
    for s in stops_raw:
        rid = s.get("routeId")
        if rid is None:
            continue
        try:
            lat = float(s.get("latitude") or 0)
            lng = float(s.get("longitude") or 0)
            seq = int(s.get("seqNo") or 0)
        except (TypeError, ValueError):
            continue
        if not in_tw(lat, lng):
            continue
        gb = 1 if str(s.get("goBack")) == "1" else 0
        sid = int(s.get("Id") or 0)
        stops_by_rid[int(rid)][gb].append((seq, str(s.get("nameZh") or "").strip(), round(lat, 5), round(lng, 5), sid))

    shapes_by_rid = collections.defaultdict(lambda: {0: [], 1: [], -1: []})
    shapes_by_nid = collections.defaultdict(lambda: {0: [], 1: [], -1: []})
    for sh in shapes_raw:
        wkt = sh.get("wkt") or ""
        polylines = parse_wkt_coords(wkt)
        if not polylines:
            continue
        gb_raw = sh.get("GoBack")
        gb = 1 if str(gb_raw) == "1" else (0 if str(gb_raw) == "0" else -1)
        rid = sh.get("RouteID")
        nid = str(sh.get("UniRouteId") or "")
        for poly in polylines:
            if rid is not None:
                shapes_by_rid[int(rid)][gb].append(poly)
            if nid:
                shapes_by_nid[nid][gb].append(poly)

    tt_by_paid = collections.defaultdict(lambda: {"wd": set(), "hd": set()})
    for x in tt_raw:
        paid = x.get("PathAttributeId")
        dep = fmt_hhmm(x.get("DepartureTime"))
        if not paid or not dep:
            continue
        dv = str(x.get("DateValue") or "")
        # Standard Taiwan/TPE/NTPC DateType='0': DateValue '1'=Sun, '2'-'6'=Mon-Fri, '7'=Sat
        bucket = "hd" if dv in ("1", "7") else "wd"
        tt_by_paid[int(paid)][bucket].add(dep)

    semi_by_paid = collections.defaultdict(lambda: {"wd": set(), "hd": set()})
    for x in semi_raw:
        paid = x.get("PathAttributeId")
        st = fmt_hhmm(x.get("StartTime"))
        et = fmt_hhmm(x.get("EndTime"))
        if not paid or not st or not et:
            continue
        lo = str(x.get("LongHeadway") or "").strip()
        hi = str(x.get("LowHeadway") or "").strip()
        dv = str(x.get("DateValue") or "")
        bucket = "hd" if dv in ("1", "7") else "wd"
        semi_by_paid[int(paid)][bucket].add((st, et, lo, hi))

    built = []
    seen_refs = set()

    for rid, rows in routes_by_id.items():
        # Pick canonical row where pathAttributeName matches nameZh, else first
        canon = next((r for r in rows if (r.get("pathAttributeName") or "") == (r.get("nameZh") or "")), rows[0])
        ref = str(canon.get("nameZh") or "").strip()
        if not ref:
            continue
        nref = norm_ref(ref)
        seen_refs.add(nref)

        origin = str(canon.get("departureZh") or "").strip()
        dest = str(canon.get("destinationZh") or "").strip()
        origin_en = str(canon.get("departureEn") or "").strip()
        dest_en = str(canon.get("destinationEn") or "").strip()
        op = str(canon.get("providerName") or "").strip()
        fare = str(canon.get("ticketPriceDescriptionZh") or "").strip()
        buf = str(canon.get("segmentBufferZh") or "").strip()
        try:
            dist = round(float(canon.get("distance") or 0), 1)
        except (TypeError, ValueError):
            dist = 0.0

        go_stops_raw = sorted(stops_by_rid[rid][0], key=lambda t: t[0])
        back_stops_raw = sorted(stops_by_rid[rid][1], key=lambda t: t[0])
        go_stops = [[nm, la, ln, sid] for _, nm, la, ln, sid in go_stops_raw]
        back_stops = [[nm, la, ln, sid] for _, nm, la, ln, sid in back_stops_raw]

        if not go_stops and not back_stops:
            continue

        # Infer missing origin/dest from stop names
        if not origin and go_stops:
            origin = go_stops[0][0]
        if not dest and go_stops:
            dest = go_stops[-1][0]

        sh_entry = shapes_by_rid.get(rid) or shapes_by_nid.get(str(canon.get("NId") or ""), {0: [], 1: [], -1: []})
        go_polys = sh_entry[0] or sh_entry[-1]
        back_polys = sh_entry[1] or []

        def encode_best_shapes(polys, fallback_stops):
            if polys:
                enc = []
                for p in polys:
                    sp = simplify_dp(p, 0.00012)
                    if len(sp) >= 2:
                        enc.append(encode_polyline(sp))
                if enc:
                    return enc
            if len(fallback_stops) >= 2:
                return [encode_polyline([[s[1], s[2]] for s in fallback_stops])]
            return []

        go_shapes = encode_best_shapes(go_polys, go_stops)
        back_shapes = encode_best_shapes(back_polys, back_stops)

        paids = sorted({int(r["pathAttributeId"]) for r in rows if r.get("pathAttributeId") is not None})
        wd_times_set = set()
        hd_times_set = set()
        wd_semi_set = set()
        hd_semi_set = set()
        for pid in paids:
            wd_times_set.update(tt_by_paid[pid]["wd"])
            hd_times_set.update(tt_by_paid[pid]["hd"])
            wd_semi_set.update(semi_by_paid[pid]["wd"])
            hd_semi_set.update(semi_by_paid[pid]["hd"])

        wd_times = sorted(wd_times_set)
        hd_times = sorted(hd_times_set)
        wd_semi = [list(x) for x in sorted(wd_semi_set)]
        hd_semi = [list(x) for x in sorted(hd_semi_set)]

        fb_go = fmt_hhmm(canon.get("goFirstBusTime")) or (wd_times[0] if wd_times else "06:00")
        lb_go = fmt_hhmm(canon.get("goLastBusTime")) or (wd_times[-1] if wd_times else "22:00")
        fb_back = fmt_hhmm(canon.get("backFirstBusTime")) or fb_go
        lb_back = fmt_hhmm(canon.get("backLastBusTime")) or lb_go

        h_fb_go = fmt_hhmm(canon.get("holidayGoFirstBusTime")) or (hd_times[0] if hd_times else fb_go)
        h_lb_go = fmt_hhmm(canon.get("holidayGoLastBusTime")) or (hd_times[-1] if hd_times else lb_go)
        h_fb_back = fmt_hhmm(canon.get("holidayBackFirstBusTime")) or h_fb_go
        h_lb_back = fmt_hhmm(canon.get("holidayBackLastBusTime")) or h_lb_go

        peak_hw = fmt_headway(canon.get("peakHeadway"))
        off_hw = fmt_headway(canon.get("offPeakHeadway"))
        h_peak_hw = fmt_headway(canon.get("holidayPeakHeadway")) or peak_hw
        h_off_hw = fmt_headway(canon.get("holidayOffPeakHeadway")) or off_hw

        hw_desc = str(canon.get("headwayDesc") or "").strip()
        h_hw_desc = str(canon.get("holidayHeadwayDesc") or "").strip()

        if wd_times or hd_times:
            tt_kind = "official"
        elif wd_semi or hd_semi or peak_hw or off_hw:
            tt_kind = "headway"
        else:
            tt_kind = "headway"
            peak_hw = peak_hw or "15-25分"
            off_hw = off_hw or "25-40分"

        cat = classify_bus_cat(ref, f"{origin} {dest}", default_county, default_county)
        color = bus_badge_color(ref, cat)

        hw_summary = peak_hw or (f"{wd_semi[0][2]}-{wd_semi[0][3]}分" if wd_semi else "固定班次")
        if wd_times and not peak_hw:
            hw_summary = f"固定{len(wd_times)}班"

        route_id = f"{tag}_{rid}"
        meta = {
            "id": route_id,
            "ref": ref,
            "zh": f"{ref} ({origin}－{dest})" if origin and dest else ref,
            "en": str(canon.get("nameEn") or ref),
            "c": default_county,
            "p": PACK_BY_COUNTY[default_county],
            "cat": cat,
            "col": color,
            "o": origin,
            "d": dest,
            "op": op or ("台北聯營公車" if tag == "tpe" else "新北市公車"),
            "sc": len(go_stops) or len(back_stops),
            "dir": 2 if (go_stops and back_stops) else 1,
            "fb": fb_go,
            "lb": lb_go,
            "hw": hw_summary,
            "tt": tt_kind,
            "live": tag,
        }
        detail = {
            **meta,
            "oEn": origin_en,
            "dEn": dest_en,
            "fare": fare or "一段票/依段次收費",
            "buf": buf,
            "dist": dist,
            "liveRid": rid,
            "pids": paids,
            "go": {"s": go_stops, "sh": go_shapes},
            "back": {"s": back_stops, "sh": back_shapes} if back_stops else None,
            "sched": {
                "fbGo": fb_go,
                "lbGo": lb_go,
                "fbBack": fb_back,
                "lbBack": lb_back,
                "hFbGo": h_fb_go,
                "hLbGo": h_lb_go,
                "hFbBack": h_fb_back,
                "hLbBack": h_lb_back,
                "peak": peak_hw,
                "off": off_hw,
                "hPeak": h_peak_hw,
                "hOff": h_off_hw,
                "desc": hw_desc,
                "hDesc": h_hw_desc,
                "wdTimes": wd_times,
                "hdTimes": hd_times,
                "wdSemi": wd_semi,
                "hdSemi": hd_semi,
            },
        }
        built.append((meta, detail))

    print(f"  -> Built {len(built)} official {tag.upper()} routes ({sum(1 for m,_ in built if m['tt']=='official')} with exact fixed departures)")
    return built, seen_refs


def unescape_opl(s):
    if "%" not in s:
        return s
    return re.sub(r"%([0-9a-fA-F]+)%", lambda m: chr(int(m.group(1), 16)), s)


def ensure_osm_bus_pbf():
    if os.path.exists(OSM_BUS_PBF) and os.path.getsize(OSM_BUS_PBF) > 100000:
        return
    if not os.path.exists(OSM_FULL_PBF) or os.path.getsize(OSM_FULL_PBF) < 50_000_000:
        print("Downloading Geofabrik taiwan-latest.osm.pbf...")
        subprocess.check_call(["curl", "-fsSL", "-o", OSM_FULL_PBF, "https://download.geofabrik.de/asia/taiwan-latest.osm.pbf"])
    print("Filtering r/route=bus from taiwan-latest.osm.pbf...")
    subprocess.check_call(["osmium", "tags-filter", OSM_FULL_PBF, "r/route=bus", "-o", OSM_BUS_PBF, "--overwrite"])


def stitch_ways(way_node_lists, nodes_xy):
    """Order & orient OSM way node sequences into continuous coordinate chains."""
    chains = []
    cur = []
    last_nid = None
    last_pt = None

    for w_nids in way_node_lists:
        valid = [nid for nid in w_nids if nid in nodes_xy]
        if len(valid) < 2:
            continue
        if not cur:
            cur = [nodes_xy[nid] for nid in valid]
            last_nid = valid[-1]
            last_pt = cur[-1]
            continue

        start_nid, end_nid = valid[0], valid[-1]
        start_pt, end_pt = nodes_xy[start_nid], nodes_xy[end_nid]
        if start_nid == last_nid:
            seq = valid[1:]
        elif end_nid == last_nid:
            seq = list(reversed(valid))[1:]
        else:
            d_start = haversine_m(last_pt, start_pt)
            d_end = haversine_m(last_pt, end_pt)
            if min(d_start, d_end) <= 350.0:
                seq = valid if d_start <= d_end else list(reversed(valid))
            else:
                if len(cur) >= 2:
                    chains.append(cur)
                cur = [nodes_xy[nid] for nid in valid]
                last_nid = valid[-1]
                last_pt = cur[-1]
                continue

        for nid in seq:
            cur.append(nodes_xy[nid])
        if seq:
            last_nid = seq[-1]
            last_pt = cur[-1]

    if len(cur) >= 2:
        chains.append(cur)

    # Simplify & encode
    encoded = []
    for ch in chains:
        sp = simplify_dp(ch, 0.00012)
        if len(sp) >= 2:
            encoded.append(encode_polyline(sp))
    return encoded


def assign_county_from_osm(tags, pts, classifier):
    net = tags.get("network") or ""
    ref = str(tags.get("ref") or "").strip()
    name = str(tags.get("name") or "").strip()

    for kw, cid in NETWORK_COUNTY_RULES:
        if kw in net and cid != "intercity":
            return cid, []

    touched = []
    if pts:
        sample = pts[::max(1, len(pts) // 8)]
        if pts[-1] not in sample:
            sample.append(pts[-1])
        seen_c = set()
        for pt in sample:
            c = classifier.classify(pt[0], pt[1])
            if c not in seen_c:
                seen_c.add(c)
                touched.append(c)

    is_highway_ref = bool(re.fullmatch(r"\d{4}[A-Z]?", ref))
    is_freeway_coach = bool("國道" in net or "國道" in name or re.match(r"^(1\d{3}|9\d{3})", ref))

    if is_freeway_coach:
        return "intercity", touched

    if "公路" in net or is_highway_ref or "客運" in ref:
        # If intra-county (or Taipei/NTPC/Hsinchu/Chiayi urban pair) non-freeway 4-digit route, assign to its actual county
        if len(touched) == 1:
            return touched[0], touched
        return "intercity", touched

    if not pts:
        return "tpe", []
    mid = pts[len(pts) // 2]
    cid = classifier.classify(mid[0], mid[1])

    # Check if inter-county long route (> 42 km across distinct non-metro regions)
    if len(pts) >= 4:
        c_start = classifier.classify(pts[0][0], pts[0][1])
        c_end = classifier.classify(pts[-1][0], pts[-1][1])
        pair = {c_start, c_end}
        span_km = haversine_m(pts[0], pts[-1]) / 1000.0
        if c_start != c_end and span_km >= 42.0 and pair not in ({"tpe", "ntpc"}, {"hsz", "hsq"}, {"cyi", "cyq"}):
            return "intercity", touched
    return cid, touched


def try_fetch_tdx():
    """Attempt up to 10 cached TDX public v2 Bus requests (graceful no-op on 429)."""
    tdx_specs = [
        ("tyn", "Bus/Route/City/Taoyuan", "Bus/Schedule/City/Taoyuan"),
        ("txg", "Bus/Route/City/Taichung", "Bus/Schedule/City/Taichung"),
        ("tnn", "Bus/Route/City/Tainan", "Bus/Schedule/City/Tainan"),
        ("khh", "Bus/Route/City/Kaohsiung", "Bus/Schedule/City/Kaohsiung"),
        ("intercity", "Bus/Route/InterCity", "Bus/Schedule/InterCity"),
    ]
    result = {}
    for cid, route_ep, sched_ep in tdx_specs:
        r_data = []
        s_data = []
        for kind, ep, cfile in [("route", route_ep, f"tdx_{cid}_route.json"), ("sched", sched_ep, f"tdx_{cid}_sched.json")]:
            url = f"https://tdx.transportdata.tw/api/basic/v2/{ep}?%24format=JSON"
            try:
                raw = cached_fetch_bytes(url, cfile, timeout=25)
                parsed = json.loads(raw.decode("utf-8", errors="replace"))
                if isinstance(parsed, list):
                    if kind == "route":
                        r_data = parsed
                    else:
                        s_data = parsed
            except urllib.error.HTTPError as e:
                print(f"  [TDX {ep}] HTTP {e.code}, continuing gracefully without stopping pipeline")
            except Exception as e:
                print(f"  [TDX {ep}] skipped ({e})")
        result[cid] = {"routes": r_data, "schedules": s_data}
    return result


def parse_tdx_enrichment(tdx_raw):
    """Build lookup map (countyId, norm_ref) -> enriched metadata & timetables."""
    enrich = collections.defaultdict(dict)
    for cid, payload in tdx_raw.items():
        for r in payload.get("routes") or []:
            rname = str((r.get("RouteName") or {}).get("Zh_tw") or "").strip()
            if not rname:
                continue
            key = (cid, norm_ref(rname))
            entry = enrich[key]
            entry["op"] = " / ".join(
                str((op.get("OperatorName") or {}).get("Zh_tw") or "").strip()
                for op in (r.get("Operators") or [])
                if (op.get("OperatorName") or {}).get("Zh_tw")
            )
            entry["fare"] = str(r.get("TicketPriceDescriptionZh") or "").strip()
            entry["o"] = str(r.get("DepartureStopNameZh") or "").strip()
            entry["d"] = str(r.get("DestinationStopNameZh") or "").strip()
            entry["oEn"] = str(r.get("DepartureStopNameEn") or "").strip()
            entry["dEn"] = str(r.get("DestinationStopNameEn") or "").strip()
            entry["mapUrl"] = str(r.get("RouteMapImageUrl") or "").strip()
            subs = r.get("SubRoutes") or []
            for sr in subs:
                fb = fmt_hhmm(sr.get("FirstBusTime"))
                lb = fmt_hhmm(sr.get("LastBusTime"))
                hfb = fmt_hhmm(sr.get("HolidayFirstBusTime"))
                hlb = fmt_hhmm(sr.get("HolidayLastBusTime"))
                hw_d = str(sr.get("HeadwayDesc") or "").strip()
                if fb and not entry.get("fb"):
                    entry["fb"] = fb
                if lb and not entry.get("lb"):
                    entry["lb"] = lb
                if hfb and not entry.get("hFb"):
                    entry["hFb"] = hfb
                if hlb and not entry.get("hLb"):
                    entry["hLb"] = hlb
                if hw_d and not entry.get("desc"):
                    entry["desc"] = hw_d

        for sc in payload.get("schedules") or []:
            rname = str((sc.get("RouteName") or {}).get("Zh_tw") or "").strip()
            if not rname:
                continue
            key = (cid, norm_ref(rname))
            entry = enrich[key]
            wd_t = entry.setdefault("wdTimes", set())
            hd_t = entry.setdefault("hdTimes", set())
            wd_s = entry.setdefault("wdSemi", set())
            hd_s = entry.setdefault("hdSemi", set())

            for tt in sc.get("Timetables") or []:
                sts = tt.get("StopTimes") or []
                if not sts:
                    continue
                dep = fmt_hhmm(sts[0].get("DepartureTime") or sts[0].get("ArrivalTime"))
                if not dep:
                    continue
                sd = tt.get("ServiceDay") or {}
                is_wd = any(sd.get(d) for d in ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday"))
                is_hd = any(sd.get(d) for d in ("Saturday", "Sunday"))
                if is_wd or not is_hd:
                    wd_t.add(dep)
                if is_hd:
                    hd_t.add(dep)

            for fq in sc.get("Frequencys") or []:
                st = fmt_hhmm(fq.get("StartTime"))
                et = fmt_hhmm(fq.get("EndTime"))
                mn = str(fq.get("MinHeadwayMins") or "").strip()
                mx = str(fq.get("MaxHeadwayMins") or "").strip()
                if not st or not et:
                    continue
                sd = fq.get("ServiceDay") or {}
                is_wd = any(sd.get(d) for d in ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday"))
                is_hd = any(sd.get(d) for d in ("Saturday", "Sunday"))
                if is_wd or not is_hd:
                    wd_s.add((st, et, mn, mx))
                if is_hd:
                    hd_s.add((st, et, mn, mx))
    return enrich


def build_osm_routes(classifier, tpe_refs, ntpc_refs, tdx_enrich):
    ensure_osm_bus_pbf()
    print("Reading OSM bus nodes, ways, and relations...")
    nodes_xy = {}
    nodes_name = {}
    p_n = subprocess.Popen(["osmium", "cat", OSM_BUS_PBF, "-t", "node", "-f", "opl"], stdout=subprocess.PIPE, text=True)
    for line in p_n.stdout:
        parts = line.rstrip("\n").split(" ")
        nid = parts[0][1:]
        x = y = None
        t_part = ""
        for pt in parts:
            if pt.startswith("x"):
                x = float(pt[1:])
            elif pt.startswith("y"):
                y = float(pt[1:])
            elif pt.startswith("T") and len(pt) > 1:
                t_part = pt[1:]
        if x is not None and y is not None and in_tw(y, x):
            nodes_xy[nid] = (round(y, 5), round(x, 5))
            if t_part:
                nm = ""
                for kv in t_part.split(","):
                    if kv.startswith("name="):
                        nm = unescape_opl(kv[5:]).strip()
                        break
                    elif kv.startswith("name:zh=") and not nm:
                        nm = unescape_opl(kv[8:]).strip()
                if nm:
                    nodes_name[nid] = nm
    p_n.wait()

    ways = {}
    p_w = subprocess.Popen(["osmium", "cat", OSM_BUS_PBF, "-t", "way", "-f", "opl"], stdout=subprocess.PIPE, text=True)
    for line in p_w.stdout:
        n_idx = line.rfind(" N")
        if n_idx == -1:
            continue
        wid = line[:line.find(" ")][1:]
        n_str = line[n_idx + 2:].strip()
        if n_str:
            ways[wid] = [tok[1:] for tok in n_str.split(",") if tok.startswith("n")]
    p_w.wait()

    print(f"  -> Loaded {len(nodes_xy):,} nodes, {len(ways):,} ways")

    rel_out = subprocess.check_output(["osmium", "cat", OSM_BUS_PBF, "-t", "relation", "-f", "opl"], text=True)
    grouped = collections.defaultdict(list)

    for line in rel_out.splitlines():
        t_idx = line.find(" T")
        m_idx = line.find(" M")
        if t_idx == -1 or m_idx == -1:
            continue
        rid = line[:line.find(" ")][1:]
        t_str = line[t_idx + 2:m_idx]
        m_str = line[m_idx + 2:]
        tags = {}
        for kv in t_str.split(","):
            if "=" in kv:
                k, v = kv.split("=", 1)
                tags[k] = unescape_opl(v).strip()
        if tags.get("route") != "bus":
            continue

        ref = tags.get("ref") or tags.get("name") or ""
        ref = ref.strip()
        if not ref:
            continue

        stop_list = []
        way_node_lists = []
        way_pts_sample = []

        for mem in m_str.split(","):
            if not mem:
                continue
            mtype = mem[0]
            if "@" in mem:
                mid, role = mem[1:].split("@", 1)
            else:
                mid, role = mem[1:], ""
            if mtype == "n" and mid in nodes_xy:
                if role in ("stop", "platform", "stop_entry_only", "stop_exit_only", ""):
                    lat, lng = nodes_xy[mid]
                    nm = nodes_name.get(mid) or f"停靠站 #{len(stop_list) + 1}"
                    # Deduplicate adjacent same-name stop within 80m
                    if stop_list and stop_list[-1][0] == nm and haversine_m((lat, lng), (stop_list[-1][1], stop_list[-1][2])) < 80.0:
                        continue
                    stop_list.append([nm, lat, lng])
            elif mtype == "w" and mid in ways:
                wnids = ways[mid]
                way_node_lists.append(wnids)
                for nid in wnids[::max(1, len(wnids) // 2)]:
                    if nid in nodes_xy:
                        way_pts_sample.append(nodes_xy[nid])

        shapes_enc = stitch_ways(way_node_lists, nodes_xy)
        all_pts = way_pts_sample or [[s[1], s[2]] for s in stop_list]
        if not shapes_enc and len(stop_list) >= 2:
            shapes_enc = [encode_polyline([[s[1], s[2]] for s in stop_list])]
        if not shapes_enc and len(stop_list) < 2:
            continue

        cid, touched = assign_county_from_osm(tags, all_pts, classifier)
        nref = norm_ref(ref)

        # Skip Taipei / New Taipei routes already covered by official TPE/NTPC blobs
        if cid == "tpe" and nref in tpe_refs:
            continue
        if cid == "ntpc" and nref in ntpc_refs:
            continue

        # Detect outbound vs inbound direction from OSM name / role
        rname = tags.get("name") or ref
        is_back = ("返程" in rname) or ("回程" in rname) or ("逆行" in rname)
        dir_num = 1 if is_back else 0

        # Compute rough path length km
        dist_km = 0.0
        for enc in shapes_enc:
            dpts = decode_polyline(enc)
            for i in range(1, len(dpts)):
                dist_km += haversine_m(dpts[i - 1], dpts[i]) / 1000.0

        grouped[(cid, nref)].append({
            "rid": rid,
            "ref": ref,
            "name": rname,
            "en": tags.get("name:en") or ref,
            "net": tags.get("network") or "",
            "op": tags.get("operator") or "",
            "from": tags.get("from") or "",
            "to": tags.get("to") or "",
            "interval": tags.get("interval") or "",
            "oh": tags.get("opening_hours") or "",
            "dir": dir_num,
            "stops": stop_list,
            "shapes": shapes_enc,
            "tc": touched,
            "dist": round(dist_km, 1),
        })

    built = []
    used_ids = set()

    for (cid, nref), variants in grouped.items():
        go_var = next((v for v in variants if v["dir"] == 0), None)
        back_var = next((v for v in variants if v["dir"] == 1), None)
        if go_var is None and len(variants) >= 2:
            go_var, back_var = variants[0], variants[1]
        elif go_var is None:
            go_var = variants[0]
        elif back_var is None and len(variants) >= 2:
            cand = next((v for v in variants if v is not go_var), None)
            if cand:
                back_var = cand

        ref = go_var["ref"]
        # Clean suffix like (去程)/(返程) from display names
        clean_name = re.sub(r"[（(](去程|往程|返程|回程|正線_[往返]程)[)）]", "", go_var["name"]).strip()
        origin = go_var["from"] or (go_var["stops"][0][0] if go_var["stops"] else "")
        dest = go_var["to"] or (go_var["stops"][-1][0] if go_var["stops"] else "")
        if not origin and back_var and back_var["to"]:
            origin = back_var["to"]
        if not dest and back_var and back_var["from"]:
            dest = back_var["from"]

        # If a route only had way geometry and fewer than 2 stop nodes, sample 2 terminal pseudo-stops from polyline ends
        def fill_stops(var, fb_o, fb_d):
            if var["stops"]:
                return var["stops"]
            if var["shapes"]:
                dpts = decode_polyline(var["shapes"][0])
                if len(dpts) >= 2:
                    return [
                        [fb_o or "起點", dpts[0][0], dpts[0][1]],
                        [fb_d or "終點", dpts[-1][0], dpts[-1][1]],
                    ]
            return []

        go_stops = fill_stops(go_var, origin, dest)
        back_stops = fill_stops(back_var, dest, origin) if back_var else None

        cat = classify_bus_cat(ref, f"{clean_name} {go_var['net']}", go_var["net"], cid)
        color = bus_badge_color(ref, cat)

        # Merge TDX enrichment if available
        tx = tdx_enrich.get((cid, nref)) or {}
        if cid == "intercity" and not tx:
            tx = tdx_enrich.get(("intercity", nref)) or {}

        op = tx.get("op") or go_var["op"] or go_var["net"] or (
            "公路客運" if cat == "intercity" else "地方市區公車"
        )
        origin = origin or tx.get("o") or "起站"
        dest = dest or tx.get("d") or "終點站"
        fare = tx.get("fare") or ("里程計費" if cat == "intercity" else "依縣市費率收費")

        wd_times = sorted(tx.get("wdTimes") or [])
        hd_times = sorted(tx.get("hdTimes") or [])
        wd_semi = [list(x) for x in sorted(tx.get("wdSemi") or [])]
        hd_semi = [list(x) for x in sorted(tx.get("hdSemi") or [])]

        # Parse OSM interval / opening_hours fallback
        osm_iv = fmt_headway(go_var["interval"])
        if cat == "intercity":
            tpl_key = "intercity"
        elif cat == "shuttle":
            tpl_key = "shuttle"
        elif cat == "trunk":
            tpl_key = "trunk"
        elif cid in ("tyn", "txg", "tnn", "khh", "hsz", "kee"):
            tpl_key = "urban"
        elif len(go_stops) <= 8 or "幸福" in go_var["net"] or "F" in ref:
            tpl_key = "rural"
        else:
            tpl_key = "county"

        r_fb, r_lb, r_pk, r_off, r_hfb, r_hlb, r_hpk, r_hoff = REGIONAL_REF_SCHEDULE[tpl_key]

        fb_go = tx.get("fb") or (wd_times[0] if wd_times else r_fb)
        lb_go = tx.get("lb") or (wd_times[-1] if wd_times else r_lb)
        h_fb_go = tx.get("hFb") or (hd_times[0] if hd_times else r_hfb)
        h_lb_go = tx.get("hLb") or (hd_times[-1] if hd_times else r_hlb)

        if wd_times or hd_times:
            tt_kind = "official"
            peak_hw = osm_iv or f"固定{len(wd_times)}班"
            off_hw = peak_hw
            h_peak = f"固定{len(hd_times)}班" if hd_times else peak_hw
            h_off = h_peak
        elif wd_semi or hd_semi or tx.get("desc") or osm_iv:
            tt_kind = "headway"
            peak_hw = osm_iv or (f"{wd_semi[0][2]}-{wd_semi[0][3]}分" if wd_semi else r_pk)
            off_hw = r_off
            h_peak = f"{hd_semi[0][2]}-{hd_semi[0][3]}分" if hd_semi else r_hpk
            h_off = r_hoff
        else:
            tt_kind = "ref"
            peak_hw = r_pk
            off_hw = r_off
            h_peak = r_hpk
            h_off = r_hoff

        base_id = f"osm_{cid}_{re.sub(r'[^0-9A-Za-z_]', '', go_var['rid'])}"
        route_id = base_id
        suffix = 1
        while route_id in used_ids:
            suffix += 1
            route_id = f"{base_id}_{suffix}"
        used_ids.add(route_id)

        zh_title = f"{ref} ({origin}－{dest})" if origin and dest and ref not in clean_name else (
            f"{ref} ({origin}－{dest})" if origin and dest else clean_name
        )

        touched_list = [c for c in (go_var.get("tc") or []) if c != cid]
        meta = {
            "id": route_id,
            "ref": ref,
            "zh": zh_title,
            "en": go_var["en"] or ref,
            "c": cid,
            "p": PACK_BY_COUNTY[cid],
            "cat": cat,
            "col": color,
            "o": origin,
            "d": dest,
            "op": op,
            "sc": len(go_stops) or (len(back_stops) if back_stops else 0),
            "dir": 2 if (go_stops and back_stops) else 1,
            "fb": fb_go,
            "lb": lb_go,
            "hw": peak_hw,
            "tt": tt_kind,
            "live": None,
            **({"tc": touched_list} if touched_list else {}),
        }
        detail = {
            **meta,
            "oEn": tx.get("oEn") or "",
            "dEn": tx.get("dEn") or "",
            "fare": fare,
            "buf": "",
            "dist": go_var["dist"],
            "go": {"s": go_stops, "sh": go_var["shapes"]},
            "back": {"s": back_stops, "sh": back_var["shapes"]} if (back_var and back_stops) else None,
            "sched": {
                "fbGo": fb_go,
                "lbGo": lb_go,
                "fbBack": fb_go,
                "lbBack": lb_go,
                "hFbGo": h_fb_go,
                "hLbGo": h_lb_go,
                "hFbBack": h_fb_go,
                "hLbBack": h_lb_go,
                "peak": peak_hw,
                "off": off_hw,
                "hPeak": h_peak,
                "hOff": h_off,
                "desc": tx.get("desc") or (f"OSM {go_var['oh']}" if go_var["oh"] else ""),
                "hDesc": "",
                "wdTimes": wd_times,
                "hdTimes": hd_times,
                "wdSemi": wd_semi,
                "hdSemi": hd_semi,
            },
        }
        built.append((meta, detail))

    print(f"  -> Built {len(built)} OSM/TDX regional & intercity routes")
    return built


def route_sort_key(m):
    ref = str(m["ref"])
    match = re.match(r"^(\d+)", ref)
    if match:
        return (0, int(match.group(1)), ref)
    return (1, 0, ref)


def main():
    t0 = time.time()
    os.makedirs(BUS_DIR, exist_ok=True)
    classifier = CountyClassifier(COUNTIES_GEO)

    tpe_routes, tpe_refs = build_blob_city(
        "tpe", "https://tcgbusfs.blob.core.windows.net/blobbus/", "tpe"
    )
    ntpc_routes, ntpc_refs = build_blob_city(
        "ntpc", "https://tcgbusfs.blob.core.windows.net/ntpcbus/", "ntpc"
    )

    print("Checking official TDX enrichment feeds (graceful if quota exceeded)...")
    tdx_raw = try_fetch_tdx()
    tdx_enrich = parse_tdx_enrichment(tdx_raw)
    print(f"  -> TDX enrichment keys loaded: {len(tdx_enrich)}")

    osm_routes = build_osm_routes(classifier, tpe_refs, ntpc_refs, tdx_enrich)

    all_pairs = tpe_routes + ntpc_routes + osm_routes
    all_pairs.sort(key=lambda pair: (pair[0]["c"], route_sort_key(pair[0])))

    index_routes = [m for m, _ in all_pairs]
    county_counts = collections.Counter(m["c"] for m in index_routes)
    cat_counts = collections.Counter(m["cat"] for m in index_routes)
    tt_counts = collections.Counter(m["tt"] for m in index_routes)

    packs = {p: {} for p in ALL_PACKS}
    for m, d in all_pairs:
        packs[m["p"]][m["id"]] = d

    now_iso = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))).isoformat()
    index_obj = {
        "generatedAt": now_iso,
        "totalRoutes": len(index_routes),
        "countyCounts": dict(sorted(county_counts.items())),
        "categoryCounts": dict(sorted(cat_counts.items())),
        "timetableCounts": dict(sorted(tt_counts.items())),
        "routes": index_routes,
    }

    idx_path = os.path.join(DATA_DIR, "tw-bus-index.json")
    with open(idx_path, "w", encoding="utf-8") as f:
        json.dump(index_obj, f, ensure_ascii=False, separators=(",", ":"))
    idx_mb = os.path.getsize(idx_path) / (1024 * 1024)
    print(f"\nWrote {idx_path} ({idx_mb:.2f} MB), totalRoutes={len(index_routes)}")
    print("  County distribution:", dict(sorted(county_counts.items())))
    print("  Category distribution:", dict(sorted(cat_counts.items())))
    print("  Timetable tiers:", dict(sorted(tt_counts.items())))

    for pk in ALL_PACKS:
        ppath = os.path.join(BUS_DIR, f"{pk}.json")
        obj = {"pack": pk, "count": len(packs[pk]), "routes": packs[pk]}
        with open(ppath, "w", encoding="utf-8") as f:
            json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
        sz = os.path.getsize(ppath)
        print(f"  Pack {pk:13s}: {len(packs[pk]):4d} routes, {sz / 1024:7.1f} KB")

    print(f"\nCompleted in {time.time() - t0:.1f}s")


if __name__ == "__main__":
    main()
