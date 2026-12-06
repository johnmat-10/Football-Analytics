#!/usr/bin/env python3
"""Centralized ISL 2026-27 snapshot updater for GitHub Actions."""
import json
import os
import urllib.request
from datetime import datetime, timezone

BASE = "https://site.api.espn.com/apis"
OUT_PATH = os.path.join(os.path.dirname(os.path.dirname(__file__)), "isl_2026_27_snapshot.json")


def fetch_json(url):
    req = urllib.request.Request(url, headers={"User-Agent": "ISL-Matrix-Snapshotter/1.0"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        return json.loads(resp.read().decode("utf-8"))


def main():
    st = fetch_json(f"{BASE}/v2/sports/soccer/ind.1/standings")
    sb = fetch_json(f"{BASE}/site/v2/sports/soccer/ind.1/scoreboard")
    entries = st.get("children", [{}])[0].get("standings", {}).get("entries", [])
    tids = [e["team"]["id"] for e in entries if e.get("team", {}).get("id")]

    evs_by_id = {}
    for ev in sb.get("events", []):
        if ev.get("id"):
            evs_by_id[ev["id"]] = ev

    for tid in tids:
        for suffix in ("", "?fixture=true"):
            try:
                sc = fetch_json(f"{BASE}/site/v2/sports/soccer/ind.1/teams/{tid}/schedule{suffix}")
                for ev in sc.get("events", []):
                    if ev.get("id"):
                        evs_by_id[ev["id"]] = ev
            except Exception:
                pass

    events = sorted(evs_by_id.values(), key=lambda x: x.get("date", ""))
    snap = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "standings": entries,
        "events": events,
    }
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(snap, f, separators=(",", ":"))
    print(f"Updated {OUT_PATH}: {len(entries)} teams, {len(events)} events")


if __name__ == "__main__":
    main()
