#!/usr/bin/env python3
"""Fetch live Taoyuan International Airport (TPE) departures & arrivals into public/data/tw-flights-live.json."""

import json
import os
import ssl
import time
import urllib.request

FEED_URL = "https://www.taoyuan-airport.com/uploads/flightx/a_flight_v4.txt"
OUT_PATH = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "public",
    "data",
    "tw-flights-live.json",
)


def main():
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    req = urllib.request.Request(FEED_URL, headers={"User-Agent": "TW-InfoMap-Pro/1.0"})
    with urllib.request.urlopen(req, timeout=15, context=ctx) as resp:
        raw = resp.read().decode("big5", errors="replace")

    arrivals = []
    departures = []
    delayed = 0
    cancelled = 0

    for line in raw.splitlines():
        parts = [p.strip() for p in line.split(",")]
        if len(parts) < 14:
            continue
        terminal, kind, airline_code, airline_zh, flight_no, gate = parts[:6]
        sched_date, sched_time, act_date, act_time = parts[6:10]
        iata, city_en, city_zh, status = parts[10:14]
        aircraft = parts[14] if len(parts) > 14 else ""
        if kind not in ("A", "D") or not iata:
            continue

        st_upper = status.upper()
        if "CANCEL" in st_upper or "取消" in status:
            cancelled += 1
        elif "DELAY" in st_upper or "延誤" in status or "改時" in status:
            delayed += 1

        row = {
            "terminal": f"T{terminal}",
            "airlineCode": airline_code,
            "airlineZh": airline_zh,
            "flight": f"{airline_code}{flight_no}".strip(),
            "gate": gate,
            "schedDate": sched_date,
            "schedTime": sched_time[:5],
            "actualTime": act_time[:5] if act_time else sched_time[:5],
            "iata": iata,
            "cityEn": city_en,
            "cityZh": city_zh,
            "status": status,
            "aircraft": aircraft,
        }
        if kind == "A":
            arrivals.append(row)
        else:
            departures.append(row)

    # Prioritize today's / latest active flights (Taipei UTC+8)
    tw_today = time.strftime("%Y/%m/%d", time.gmtime(time.time() + 8 * 3600))
    today_arr = [r for r in arrivals if r["schedDate"] >= tw_today]
    today_dep = [r for r in departures if r["schedDate"] >= tw_today]
    shown_arr = (today_arr if len(today_arr) >= 60 else arrivals[-240:])[:240]
    shown_dep = (today_dep if len(today_dep) >= 60 else departures[-240:])[:240]

    payload = {
        "updatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "airport": "TPE",
        "summary": {
            "totalArrivals": len(arrivals),
            "totalDepartures": len(departures),
            "delayed": delayed,
            "cancelled": cancelled,
        },
        "arrivals": shown_arr,
        "departures": shown_dep,
    }
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))

    print(
        f"Wrote TPE flights: {len(arrivals)} arrivals, {len(departures)} departures "
        f"({os.path.getsize(OUT_PATH):,} bytes)"
    )


if __name__ == "__main__":
    main()
