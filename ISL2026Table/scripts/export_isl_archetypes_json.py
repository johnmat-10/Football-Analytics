import json
from pathlib import Path
import pandas as pd

TOTAL_ROOT = Path(r"D:\TotalFootball")
ALLTIME_CSV = TOTAL_ROOT / "Data" / "Aggregated" / "ISL_All_Time_Career_Archetypes.csv"
SEASONS_CSV = TOTAL_ROOT / "Data" / "Aggregated" / "ISL_All_Seasons_Player_Archetypes.csv"
OUT_JSON = Path(__file__).resolve().parents[1] / "isl_archetypes.json"

POOL_ARCHETYPES = {
    "CB": ["Ball_Playing_Defender", "Progressive_Stepper", "Sweeper_Cover", "Aggressive_Stopper"],
    "FB": ["Wide_Overlapper", "Inverted_Fullback", "Attacking_FB_BackPost", "Distributor_FB", "Wide_Stopper"],
    "MID": [
        "Regista", "Destroyer", "Advanced_Playmaker", "Box_to_Box_Shuttler",
        "Attacking_Free_8", "Transition_Threat", "Wide_Drifting_CM", "Shadow_Striker",
    ],
    "WING": ["Touchline_Winger", "Inside_Forward", "Wide_Creator"],
    "ST": ["Box_Predator", "Target_Man", "False_9_LinkUp", "Channel_Runner", "Second_Striker", "Complete_Forward"],
    "GK": ["Shot_Stopper", "Ball_Playing_Keeper", "Sweeper_Keeper"],
}
ARCH_TO_POOL = {arch: pool for pool, archs in POOL_ARCHETYPES.items() for arch in archs}


def _round1(val):
    try:
        if pd.isna(val):
            return None
        return round(float(val), 1)
    except (TypeError, ValueError):
        return None


def _top3_avg(scores: dict, fallback=None):
    vals = sorted([v for v in scores.values() if v is not None], reverse=True)
    if not vals:
        return fallback
    top = vals[:min(3, len(vals))]
    return round(sum(top) / len(top), 1)


def main():
    df_all = pd.read_csv(ALLTIME_CSV, low_memory=False)
    df_ssn = pd.read_csv(SEASONS_CSV, low_memory=False)

    season_records = []
    seasons_set = set()
    by_pid_seasons = {}

    for _, r in df_ssn.iterrows():
        primary = str(r.get("Primary_Archetype", ""))
        pool = ARCH_TO_POOL.get(primary, str(r.get("Primary_Position", "MID")))
        archs = POOL_ARCHETYPES.get(pool, [])
        scores = {a: _round1(r.get(a)) for a in archs if _round1(r.get(a)) is not None}
        ssn = str(r.get("Season", ""))
        seasons_set.add(ssn)
        primary_score = scores.get(primary, _round1(r.get(primary)))
        avg_score = _top3_avg(scores, primary_score)
        mins = int(round(float(r.get("Minutes", 0))))
        pid = str(r["PlayerId"])

        rec = {
            "id": pid,
            "name": str(r["PlayerName"]),
            "team": str(r.get("Team", "")),
            "season": ssn,
            "mins": mins,
            "matches": int(round(float(r.get("Matches", 0)))) if pd.notna(r.get("Matches")) else 0,
            "pool": pool,
            "pos": str(r.get("Primary_Position", pool)),
            "primary": primary,
            "secondary": str(r.get("Secondary_Archetype", "")) if pd.notna(r.get("Secondary_Archetype")) else "",
            "score": avg_score,
            "primaryScore": primary_score,
            "scores": scores,
        }
        season_records.append(rec)
        by_pid_seasons.setdefault(pid, []).append(rec)

    alltime_records = []
    for _, r in df_all.iterrows():
        pid = str(r["PlayerId"])
        primary = str(r.get("Primary_Archetype", ""))
        pool = ARCH_TO_POOL.get(primary, str(r.get("Primary_Position", "MID")))
        archs = POOL_ARCHETYPES.get(pool, [])
        scores = {a: _round1(r.get(a)) for a in archs if _round1(r.get(a)) is not None}
        teams_str = str(r.get("Teams", ""))
        latest_team = teams_str.split(" / ")[-1].strip() if " / " in teams_str else teams_str.strip()

        # Top-3 Role Average across this pool (fair to specialists & consistent across 3-to-8-role pools)
        avg_pool_score = _top3_avg(scores, _round1(r.get("Career_Score")))

        # Minutes-weighted average across seasons played (instead of taking single-season peak)
        s_recs = by_pid_seasons.get(pid, [])
        if s_recs:
            tot_m = sum(max(1, sr["mins"]) for sr in s_recs)
            season_avg = round(sum((sr["score"] or 0) * max(1, sr["mins"]) for sr in s_recs) / tot_m, 1)
        else:
            season_avg = avg_pool_score

        alltime_records.append({
            "id": pid,
            "name": str(r["PlayerName"]),
            "teams": teams_str,
            "team": latest_team,
            "seasons": str(r.get("Seasons", "")) if pd.notna(r.get("Seasons")) else "",
            "seasonsCount": len(s_recs) if s_recs else 1,
            "mins": int(round(float(r.get("Minutes", 0)))),
            "matches": int(round(float(r.get("Matches", 0)))) if pd.notna(r.get("Matches")) else 0,
            "pool": pool,
            "pos": str(r.get("Primary_Position", pool)),
            "primary": primary,
            "secondary": str(r.get("Secondary_Archetype", "")) if pd.notna(r.get("Secondary_Archetype")) else "",
            "career": avg_pool_score,
            "seasonAvg": season_avg,
            "primaryScore": scores.get(primary, _round1(r.get("Career_Score"))),
            "peak": _round1(r.get("Peak_Score")),
            "peakSeason": str(r.get("Peak_Season", "")) if pd.notna(r.get("Peak_Season")) else "",
            "scores": scores,
        })

    alltime_records.sort(key=lambda x: (x["career"] or 0, x["seasonAvg"] or 0, x["mins"]), reverse=True)
    season_records.sort(key=lambda x: (x["season"], x["score"] or 0, x["mins"]), reverse=True)

    payload = {
        "meta": {
            "scope": "ISL 2020-21 to 2026-27",
            "minCareerMins": 1500,
            "alltimeCount": len(alltime_records),
            "seasonRowsCount": len(season_records),
            "seasons": sorted(seasons_set, reverse=True),
            "pools": POOL_ARCHETYPES,
        },
        "alltime": alltime_records,
        "bySeason": season_records,
    }

    OUT_JSON.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
    size_kb = OUT_JSON.stat().st_size / 1024.0
    print(f"Exported {OUT_JSON} ({size_kb:.1f} KB): {len(alltime_records)} all-time players, {len(season_records)} season rows.")


if __name__ == "__main__":
    main()
