#!/usr/bin/env python3
"""Fetch official daily THSR (www.thsrc.com.tw), TRA (ods.railway.gov.tw) & Taoyuan Metro (tymetro.com.tw) timetables into public/data/tw-rail-schedule.json and rolling next-day public/data/tw-rail-schedule-next.json."""

import argparse
from concurrent.futures import ThreadPoolExecutor
import datetime
import json
import os
import re
import ssl
import sys
import time
import urllib.parse
import urllib.request

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT_DIR, "public", "data")
OUT_PATH = os.path.join(DATA_DIR, "tw-rail-schedule.json")
NEXT_OUT_PATH = os.path.join(DATA_DIR, "tw-rail-schedule-next.json")
TRACKS_PATH = os.path.join(DATA_DIR, "tw-rail-tracks.json")

THSR_SEARCH_URL = "https://www.thsrc.com.tw/TimeTable/Search"
TRA_ODS_LIST_URL = "https://ods.railway.gov.tw/tra-ods-web/ods/download/dataResource/railway_schedule/JSON/list.json"
TYMETRO_URL_TMPL = "https://www.tymetro.com.tw/tymetro-new/tw/_pages/travel-guide/timetable-{slug}"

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


def fetch_tra_daily(today_compact, tra_stations, html_list=None):
    if html_list is None:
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


TY_KIND_MAP = {
    "des01": 1,  # 直達車 (A1,A3,A8,A12,A13)
    "des02": 2,  # 尖峰增停直達車 (延駛A18/A21)
    "des03": 3,  # 普通車 (每站停靠)
    "des04": 4,  # 增開往機場服務班次
    "des05": 5,  # 尖峰跳站普通車
}


def _fetch_single_ty_station(n):
    slug = "A14a" if n == 14 else f"A{n}"
    key = "A14A" if n == 14 else f"A{n}"
    req_url = TYMETRO_URL_TMPL.format(slug=slug)
    html = None
    last_err = None
    for attempt in range(3):
        try:
            html = http_req(req_url, timeout=25)
            if html and "<table" in html:
                break
        except Exception as e:
            last_err = e
            time.sleep(0.8 * (attempt + 1))
    if not html or "<table" not in html:
        raise RuntimeError(f"TyMetro {key} failed: {last_err}")

    wd = []
    hd = []
    tbs = re.findall(r"<table.*?</table>", html, flags=re.S)
    for ti, tb in enumerate(tbs):
        trs = re.findall(r"<tr.*?</tr>", tb, flags=re.S)
        if not trs:
            continue
        hdr = re.sub(r"<[^>]+>", "", trs[0])
        if "往台北" in hdr:
            direction = 1
        elif "往機場" in hdr or "往中壢" in hdr:
            direction = 0
        else:
            continue

        bucket = wd if ti < 2 else hd
        for tr in trs:
            hm = re.search(r'<th[^>]*scope=["\']?row["\']?[^>]*>\s*(\d{1,2})\s*</th>', tr)
            if not hm:
                continue
            hr = int(hm.group(1))
            for td in re.findall(r"<td.*?</td>", tr, flags=re.S):
                td_clean = re.sub(r"<div[^>]*sr-only.*?</div>", "", td, flags=re.S)
                cls_m = re.search(r"\b(des0[1-9])\b", td_clean)
                mn_m = re.search(r">\s*(\d{1,2})\s*<", td_clean) or re.search(
                    r"\b(\d{1,2})\b", re.sub(r"<[^>]+>", " ", td_clean)
                )
                if not mn_m:
                    continue
                mn = int(mn_m.group(1))
                dep_min = (hr + 24 if hr < 4 else hr) * 60 + mn
                kind = TY_KIND_MAP.get(cls_m.group(1) if cls_m else "des03", 3)
                bucket.append([dep_min, direction, kind])

    wd.sort(key=lambda x: (x[0], x[1], x[2]))
    hd.sort(key=lambda x: (x[0], x[1], x[2]))
    return key, {"wd": wd, "hd": hd if hd and hd != wd else "same"}


def fetch_ty_mrt_timetables(prev_ty_mrt=None):
    prev_stns = (prev_ty_mrt or {}).get("stations") or {}
    stations = {}
    errors = []

    def _safe_fetch(n):
        key = "A14A" if n == 14 else f"A{n}"
        try:
            return _fetch_single_ty_station(n)
        except Exception as e:
            errors.append(f"{key}:{e}")
            return key, prev_stns.get(key)

    with ThreadPoolExecutor(max_workers=4) as ex:
        for key, rec in ex.map(_safe_fetch, range(1, 23)):
            if rec and len(rec.get("wd") or []) >= 40:
                stations[key] = rec

    if len(stations) < 20 and len(prev_stns) >= 22:
        print(
            f"[RailSchedule] TyMetro partial fetch ({len(stations)}/22, errs={errors[:3]}); keeping previous tyMrt.",
            file=sys.stderr,
        )
        return prev_ty_mrt

    if errors:
        print(f"[RailSchedule] TyMetro fallback/warnings: {errors[:4]}", file=sys.stderr)

    return {
        "source": "tymetro.com.tw Official Station Timetables (A1-A22)",
        "fetchedAt": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "kinds": {
            "1": "直達車",
            "2": "尖峰增停直達車",
            "3": "普通車",
            "4": "機場區間車",
            "5": "跳站普通車",
        },
        "stations": {k: stations[k] for k in sorted(stations.keys(), key=lambda x: (int(re.sub(r"\D", "", x) or 0), x))},
    }


def _read_json_safe(path):
    if not os.path.exists(path):
        return None
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return None


def _write_json_atomic(path, payload):
    os.makedirs(DATA_DIR, exist_ok=True)
    tmp_path = path + ".tmp"
    with open(tmp_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp_path, path)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--if-stale", action="store_true", help="Skip fetch if today + next rolling schedules and TyMetro are valid")
    args = parser.parse_args()

    now_tw = taipei_now()
    today_dash = now_tw.strftime("%Y-%m-%d")
    today_slash = now_tw.strftime("%Y/%m/%d")
    today_compact = now_tw.strftime("%Y%m%d")

    tmr_tw = now_tw + datetime.timedelta(days=1)
    tmr_dash = tmr_tw.strftime("%Y-%m-%d")
    tmr_slash = tmr_tw.strftime("%Y/%m/%d")
    tmr_compact = tmr_tw.strftime("%Y%m%d")

    cur = _read_json_safe(OUT_PATH) or {}
    cur_next = _read_json_safe(NEXT_OUT_PATH) or {}
    prev_ty_mrt = cur.get("tyMrt")

    if args.if_stale:
        today_ok = (
            cur.get("date") == today_dash
            and cur.get("nextDate") == tmr_dash
            and len(cur.get("thsr") or []) >= 120
            and len(cur.get("tra") or []) >= 700
            and len((cur.get("tyMrt") or {}).get("stations") or {}) >= 22
        )
        next_ok = (
            cur_next.get("date") == tmr_dash
            and len(cur_next.get("thsr") or []) >= 120
            and len(cur_next.get("tra") or []) >= 700
            and len((cur_next.get("tyMrt") or {}).get("stations") or {}) >= 22
        )
        if today_ok and next_ok:
            print(
                f"[RailSchedule] {OUT_PATH} & next rolling snapshot already fresh for {today_dash}/{tmr_dash} "
                f"(THSR={len(cur['thsr'])}, TRA={len(cur['tra'])}, tyMrt=22); skipping."
            )
            return 0

    tra_stations = build_tra_station_map()
    tra_html_list = http_req(TRA_ODS_LIST_URL)

    thsr_stations, thsr_trains = fetch_thsr_daily(today_slash)
    tra_trains = fetch_tra_daily(today_compact, tra_stations, tra_html_list)
    ty_mrt = fetch_ty_mrt_timetables(prev_ty_mrt)

    if len(thsr_trains) < 120 or len(tra_trains) < 700:
        print(
            f"[RailSchedule] Warning: insufficient parsed trains "
            f"(THSR={len(thsr_trains)}, TRA={len(tra_trains)}); keeping existing snapshot.",
            file=sys.stderr,
        )
        return 1

    gen_utc = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    payload = {
        "date": today_dash,
        "nextDate": tmr_dash,
        "generatedAt": gen_utc,
        "source": "THSRC, TRA & TyMetro Official Daily Timetable",
        "thsrCount": len(thsr_trains),
        "traCount": len(tra_trains),
        "thsrStations": thsr_stations,
        "traStations": tra_stations,
        "thsr": thsr_trains,
        "tra": tra_trains,
    }
    if ty_mrt:
        payload["tyMrt"] = ty_mrt

    _write_json_atomic(OUT_PATH, payload)
    print(
        f"Wrote {OUT_PATH} ({os.path.getsize(OUT_PATH):,} bytes): "
        f"date={today_dash}, nextDate={tmr_dash}, THSR={len(thsr_trains)}, TRA={len(tra_trains)}, "
        f"tyMrtStns={len((ty_mrt or {}).get('stations') or {})}"
    )

    try:
        tmr_thsr_stns, tmr_thsr = fetch_thsr_daily(tmr_slash)
        tmr_tra = fetch_tra_daily(tmr_compact, tra_stations, tra_html_list)
        if len(tmr_thsr) >= 120 and len(tmr_tra) >= 700:
            next_payload = {
                "date": tmr_dash,
                "generatedAt": gen_utc,
                "source": "THSRC, TRA & TyMetro Official Daily Timetable (Rolling Next Day)",
                "thsrCount": len(tmr_thsr),
                "traCount": len(tmr_tra),
                "thsrStations": tmr_thsr_stns,
                "traStations": tra_stations,
                "thsr": tmr_thsr,
                "tra": tmr_tra,
            }
            if ty_mrt:
                next_payload["tyMrt"] = ty_mrt
            _write_json_atomic(NEXT_OUT_PATH, next_payload)
            print(
                f"Wrote {NEXT_OUT_PATH} ({os.path.getsize(NEXT_OUT_PATH):,} bytes): "
                f"date={tmr_dash}, THSR={len(tmr_thsr)}, TRA={len(tmr_tra)}"
            )
    except Exception as next_exc:
        print(f"[RailSchedule] Rolling next-day fetch warning ({next_exc}); today snapshot updated.", file=sys.stderr)

    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:
        print(f"[RailSchedule] Failed ({exc}); keeping any existing snapshot.", file=sys.stderr)
        sys.exit(1)

