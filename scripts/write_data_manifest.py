#!/usr/bin/env python3
"""Build public/data/tw-data-manifest.json summarizing freshness and coverage across all live & rail datasets."""

import datetime
import json
import os
import sys

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT_DIR, "public", "data")
OUT_PATH = os.path.join(DATA_DIR, "tw-data-manifest.json")


def read_json(path):
    if not os.path.exists(path):
        return None
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return None


def main():
    tz_tw = datetime.timezone(datetime.timedelta(hours=8))
    now_tw = datetime.datetime.now(tz_tw)
    now_utc = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    sched = read_json(os.path.join(DATA_DIR, "tw-rail-schedule.json")) or {}
    sched_next = read_json(os.path.join(DATA_DIR, "tw-rail-schedule-next.json")) or {}
    city_live = read_json(os.path.join(DATA_DIR, "tw-city-live.json")) or {}
    flights = read_json(os.path.join(DATA_DIR, "tw-flights-live.json")) or {}
    tracks = read_json(os.path.join(DATA_DIR, "tw-rail-tracks.json")) or {}

    ty_stns = (sched.get("tyMrt") or {}).get("stations") or {}
    manifest = {
        "schemaVersion": 2,
        "generatedAt": now_utc,
        "taipeiDate": now_tw.strftime("%Y-%m-%d"),
        "taipeiTime": now_tw.strftime("%H:%M:%S"),
        "datasets": {
            "railSchedule": {
                "file": "tw-rail-schedule.json",
                "date": sched.get("date"),
                "nextDate": sched.get("nextDate") or sched_next.get("date"),
                "generatedAt": sched.get("generatedAt"),
                "thsrCount": len(sched.get("thsr") or []),
                "traCount": len(sched.get("tra") or []),
                "tyMrtStations": len(ty_stns),
            },
            "railScheduleNext": {
                "file": "tw-rail-schedule-next.json",
                "date": sched_next.get("date"),
                "generatedAt": sched_next.get("generatedAt"),
                "thsrCount": len(sched_next.get("thsr") or []),
                "traCount": len(sched_next.get("tra") or []),
                "tyMrtStations": len((sched_next.get("tyMrt") or {}).get("stations") or {}),
            },
            "railTracks": {
                "file": "tw-rail-tracks.json",
                "lineCount": len(tracks.get("lines") or {}),
                "stationCount": len(tracks.get("stations") or []),
            },
            "cityLive": {
                "file": "tw-city-live.json",
                "updatedAt": city_live.get("updatedAt"),
                "earthquakes": len(city_live.get("earthquakes") or []),
                "warnings": len(city_live.get("weatherWarnings") or []),
                "ncdrAlerts": len(city_live.get("ncdrAlerts") or []),
                "news": len(city_live.get("liveNews") or []),
            },
            "flightsLive": {
                "file": "tw-flights-live.json",
                "updatedAt": flights.get("updatedAt"),
                "arrivals": len(flights.get("arrivals") or []),
                "departures": len(flights.get("departures") or []),
            },
        },
    }

    os.makedirs(DATA_DIR, exist_ok=True)
    tmp = OUT_PATH + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    os.replace(tmp, OUT_PATH)
    print(
        f"Wrote {OUT_PATH}: date={manifest['taipeiDate']} "
        f"next={manifest['datasets']['railSchedule']['nextDate']} "
        f"tyMrt={manifest['datasets']['railSchedule']['tyMrtStations']} "
        f"THSR={manifest['datasets']['railSchedule']['thsrCount']} "
        f"TRA={manifest['datasets']['railSchedule']['traCount']}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
