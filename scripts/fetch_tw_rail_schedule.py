#!/usr/bin/env python3
"""Fetch official daily THSR (www.thsrc.com.tw) & TRA (ods.railway.gov.tw) timetables into public/data/tw-rail-schedule.json."""

import argparse
import datetime
import json
import os
import re
import ssl
import sys
import urllib.parse
import urllib.request

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT_DIR, "public", "data")
OUT_PATH = os.path.join(DATA_DIR, "tw-rail-schedule.json")
TRACKS_PATH = os.path.join(DATA_DIR, "tw-rail-tracks.json")

THSR_SEARCH_URL = "https://www.thsrc.com.tw/TimeTable/Search"
TRA_ODS_LIST_URL = "https://ods.railway.gov.tw/tra-ods-web/ods/download/dataResource/railway_schedule/JSON/list.json"

MISSING_TRA_REFS = {
    "0900": "基隆",
    "0910": "三坑",
    "0920": "八堵",
    "0930": "七堵",
    "0940": "百福",
    "0950": "五堵",
    "0960": "汐止",
    "0970": "汐科",
    "0980": "南港",
    "0990": "松山",
    "6200": "林榮新光",
}

CAR_CLASS_MAP = {
    "1107": "普悠瑪",
    "1108": "太魯閣",
    "110G": "自強(3000)",
    "110H": "自強(3000)",
    "110K": "自強(3000)",
    "1100": "自強號",
    "1101": "自強號",
    "1102": "自強號",
    "1103": "自強號",
    "1104": "自強號",
    "1109": "自強號",
    "110A": "自強號",
    "110F": "自強號",
    "1110": "莒光號",
    "1111": "莒光號",
    "1114": "莒光號",
    "1115": "莒光號",
    "1120": "莒光號",
    "1132": "區間快",
    "1130": "區間車",
    "1131": "區間車",
    "1140": "區間車",
    "1150": "觀光列車",
}


def taipei_now():
    tz = datetime.timezone(datetime.timedelta(hours=8))
    return datetime.datetime.now(tz)


def http_req(url, form=None, timeout=25):
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}
    data = None
    if form is not None:
        data = urllib.parse.urlencode(form).encode("utf-8")
        headers["X-Requested-With"] = "XMLHttpRequest"
    req = urllib.request.Request(url, data=data, headers=headers)
    with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp:
        return resp.read().decode("utf-8", errors="ignore")


def hhmm_to_min(s, prev_min=None):
    if not s or ":" not in str(s):
        return prev_min if prev_min is not None else -1
    parts = str(s).strip().split(":")
    try:
        h, m = int(parts[0]), int(parts[1])
    except ValueError:
        return prev_min if prev_min is not None else -1
    val = h * 60 + m
    if prev_min is not None and val < prev_min - 60:
        val += 1440
    return val


def fetch_thsr_daily(today_slash):
    od_pairs = [
        ("NanGang", "ZuoYing", 0),
        ("NanGang", "TaiZhong", 0),
        ("TaiZhong", "ZuoYing", 0),
        ("ZuoYing", "NanGang", 1),
        ("ZuoYing", "TaiZhong", 1),
        ("TaiZhong", "NanGang", 1),
    ]
    thsr_stations = {}
    trains_by_no = {}

    for start_s, end_s, direction in od_pairs:
        raw = json.loads(
            http_req(
                THSR_SEARCH_URL,
                form={
                    "SearchType": "S",
                    "Lang": "TW",
                    "StartStation": start_s,
                    "EndStation": end_s,
                    "OutWardSearchDate": today_slash,
                    "OutWardSearchTime": "05:30",
                },
            )
        )
        items = ((raw.get("data") or {}).get("DepartureTable") or {}).get("TrainItem") or []
        for it in items:
            tno = str(it.get("TrainNumber") or "").strip()
            if not tno or tno in trains_by_no:
                continue
            stops = []
            prev_m = None
            for st in it.get("StationInfo") or []:
                sid = str(st.get("StationNo") or "").strip()
                snm = str(st.get("StationName") or "").strip()
                if sid and snm:
                    thsr_stations[sid] = snm
                if not (st.get("Show") and st.get("DepartureTime")):
                    continue
                dep_m = hhmm_to_min(st.get("DepartureTime"), prev_m)
                prev_m = dep_m
                if sid and dep_m >= 0:
                    stops.append([sid, dep_m, dep_m])
            if len(stops) < 2:
                continue
            start_zh = thsr_stations.get(stops[0][0], stops[0][0])
            end_zh = thsr_stations.get(stops[-1][0], stops[-1][0])
            svc = "直達車" if len(stops) <= 5 else ("標準車" if len(stops) <= 9 else "各站停")
            trains_by_no[tno] = [tno, direction, start_zh, end_zh, svc, stops]

    ordered = sorted(trains_by_no.values(), key=lambda x: (x[5][0][2], x[0]))
    return thsr_stations, ordered


def build_tra_station_map():
    stns = dict(MISSING_TRA_REFS)
    if os.path.exists(TRACKS_PATH):
        with open(TRACKS_PATH, "r", encoding="utf-8") as f:
            rt = json.load(f)
        for s in rt.get("stations") or []:
            if s.get("system") != "tra":
                continue
            ref = str(s.get("ref") or "").strip()
            if not ref.isdigit():
                continue
            sid = ref.zfill(4)
            nm = re.sub(r"車站$", "", str(s.get("name_zh") or "").strip())
            if sid and nm and sid not in stns:
                stns[sid] = nm
    return stns


def fetch_tra_daily(today_compact, tra_stations):
    html_list = http_req(TRA_ODS_LIST_URL)
    matches = re.findall(
        r'href=["\'](/tra-ods-web/ods/download/[^"\']+)["\'][^>]*>\s*([0-9]{8}\.json)\s*<',
        html_list,
        re.I,
    )
    if not matches:
        raise RuntimeError("No YYYYMMDD.json links found on TRA ODS list page")

    target_name = f"{today_compact}.json"
    chosen = next((href for href, fn in matches if fn == target_name), None)
    if not chosen:
        # Closest available schedule on/before or soonest date
        matches_sorted = sorted(matches, key=lambda x: x[1])
        chosen = next((href for href, fn in matches_sorted if fn >= target_name), matches_sorted[-1][0])

    data_url = "https://ods.railway.gov.tw" + chosen
    tra_raw = json.loads(http_req(data_url, timeout=40))
    infos = tra_raw.get("TrainInfos") or []
    tra_trains = []

    for t in infos:
        tno = str(t.get("Train") or "").strip()
        if not tno:
            continue
        direction = 0 if str(t.get("LineDir") or "1") == "1" else 1
        cc = str(t.get("CarClass") or "").strip()
        type_zh = CAR_CLASS_MAP.get(cc, "自強號" if cc.startswith("110") else "區間車")
        try:
            trip_line = int(t.get("Line") or 0)
        except (TypeError, ValueError):
            trip_line = 0

        stops = []
        prev_m = None
        for ti in t.get("TimeInfos") or []:
            sid = str(ti.get("Station") or "").strip().zfill(4)
            arr_m = hhmm_to_min(ti.get("ARRTime") or ti.get("DEPTime"), prev_m)
            dep_m = hhmm_to_min(ti.get("DEPTime") or ti.get("ARRTime"), arr_m)
            if dep_m < arr_m:
                dep_m = arr_m
            prev_m = dep_m
            if sid and arr_m >= 0:
                stops.append([sid, arr_m, dep_m])
        if len(stops) < 2:
            continue
        start_zh = tra_stations.get(stops[0][0], stops[0][0])
        end_zh = tra_stations.get(stops[-1][0], stops[-1][0])
        tra_trains.append([tno, direction, type_zh, trip_line, start_zh, end_zh, stops])

    return tra_trains


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--if-stale", action="store_true", help="Skip fetch if today's valid schedule already exists")
    args = parser.parse_args()

    now_tw = taipei_now()
    today_dash = now_tw.strftime("%Y-%m-%d")
    today_slash = now_tw.strftime("%Y/%m/%d")
    today_compact = now_tw.strftime("%Y%m%d")

    if args.if_stale and os.path.exists(OUT_PATH):
        try:
            with open(OUT_PATH, "r", encoding="utf-8") as f:
                cur = json.load(f)
            if (
                cur.get("date") == today_dash
                and len(cur.get("thsr") or []) >= 120
                and len(cur.get("tra") or []) >= 700
            ):
                print(
                    f"[RailSchedule] {OUT_PATH} already fresh for {today_dash} "
                    f"(THSR={len(cur['thsr'])}, TRA={len(cur['tra'])}); skipping."
                )
                return 0
        except Exception as e:
            print(f"[RailSchedule] Existing snapshot unreadable ({e}); refreshing.")

    thsr_stations, thsr_trains = fetch_thsr_daily(today_slash)
    tra_stations = build_tra_station_map()
    tra_trains = fetch_tra_daily(today_compact, tra_stations)

    if len(thsr_trains) < 120 or len(tra_trains) < 700:
        print(
            f"[RailSchedule] Warning: insufficient parsed trains "
            f"(THSR={len(thsr_trains)}, TRA={len(tra_trains)}); keeping existing snapshot.",
            file=sys.stderr,
        )
        return 1

    payload = {
        "date": today_dash,
        "generatedAt": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source": "THSRC & TRA Official Daily Timetable",
        "thsrCount": len(thsr_trains),
        "traCount": len(tra_trains),
        "thsrStations": thsr_stations,
        "traStations": tra_stations,
        "thsr": thsr_trains,
        "tra": tra_trains,
    }

    os.makedirs(DATA_DIR, exist_ok=True)
    tmp_path = OUT_PATH + ".tmp"
    with open(tmp_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp_path, OUT_PATH)
    print(
        f"Wrote {OUT_PATH} ({os.path.getsize(OUT_PATH):,} bytes): "
        f"date={today_dash}, THSR={len(thsr_trains)}, TRA={len(tra_trains)}, "
        f"thsrStns={len(thsr_stations)}, traStns={len(tra_stations)}"
    )
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:
        print(f"[RailSchedule] Failed ({exc}); keeping any existing snapshot.", file=sys.stderr)
        sys.exit(1)
