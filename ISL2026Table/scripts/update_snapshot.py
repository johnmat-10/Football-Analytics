#!/usr/bin/env python3
"""Centralized ISL 2026-27 trimmed snapshot updater (~25 KB instead of 1.3 MB)."""
import json
import os
import urllib.request
from datetime import datetime, timezone

BASE = "https://site.api.espn.com/apis"
OUT_PATH = os.path.join(os.path.dirname(os.path.dirname(__file__)), "isl_2026_27_snapshot.json")


def fetch_json(url):
    req = urllib.request.Request(url, headers={"User-Agent": "ISL-Matrix-Snapshotter/2.0"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        return json.loads(resp.read().decode("utf-8"))


def safe_int(val):
    try:
        return int(val)
    except (TypeError, ValueError):
        return 0


def trim_standings(entries):
    out = []
    for e in entries:
        t = e.get("team", {})
        st = {s["name"]: safe_int(s.get("value", s.get("displayValue", 0))) for s in e.get("stats", [])}
        out.append({
            "id": t.get("id", ""),
            "name": t.get("displayName", ""),
            "p": st.get("gamesPlayed", 0),
            "w": st.get("wins", 0),
            "d": st.get("ties", 0),
            "l": st.get("losses", 0),
            "gf": st.get("pointsFor", 0),
            "ga": st.get("pointsAgainst", 0),
            "gd": st.get("pointDifferential", 0),
            "pts": st.get("points", 0),
        })
    return out


def trim_event(ev):
    comp = (ev.get("competitions") or [{}])[0]
    comps = comp.get("competitors") or []
    h = next((c for c in comps if c.get("homeAway") == "home"), {})
    a = next((c for c in comps if c.get("homeAway") == "away"), {})
    st_type = (comp.get("status") or {}).get("type") or (ev.get("status") or {}).get("type") or {}
    state = st_type.get("state", "pre")

    def parse_score(c):
        if state == "pre" or c.get("score") is None:
            return None
        sc = c.get("score")
        val = sc.get("value") if isinstance(sc, dict) else sc
        return int(val) if val is not None else None

    return {
        "id": ev.get("id"),
        "date": ev.get("date", ""),
        "venue": (comp.get("venue") or {}).get("fullName", "ISL Venue"),
        "state": state,
        "detail": st_type.get("shortDetail", ""),
        "home": (h.get("team") or {}).get("displayName", ""),
        "away": (a.get("team") or {}).get("displayName", ""),
        "hScore": parse_score(h),
        "aScore": parse_score(a),
    }


def main():
    st = fetch_json(f"{BASE}/v2/sports/soccer/ind.1/standings")
    sb = fetch_json(f"{BASE}/site/v2/sports/soccer/ind.1/scoreboard")
    entries = st.get("children", [{}])[0].get("standings", {}).get("entries", [])
    tids = [e["team"]["id"] for e in entries if e.get("team", {}).get("id")]

    evs_by_id = {}
    for ev in sb.get("events", []):
        if ev.get("id"):
            evs_by_id[ev["id"]] = trim_event(ev)

    for tid in tids:
        for suffix in ("", "?fixture=true"):
            try:
                sc = fetch_json(f"{BASE}/site/v2/sports/soccer/ind.1/teams/{tid}/schedule{suffix}")
                for ev in sc.get("events", []):
                    if ev.get("id"):
                        evs_by_id[ev["id"]] = trim_event(ev)
            except Exception:
                pass

    events = sorted(evs_by_id.values(), key=lambda x: x.get("date", ""))
    snap = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "standings": trim_standings(entries),
        "events": events,
    }
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(snap, f, separators=(",", ":"))
    print(f"Updated {OUT_PATH}: {len(snap['standings'])} teams, {len(events)} events, {os.path.getsize(OUT_PATH)} bytes")


if __name__ == "__main__":
    main()
