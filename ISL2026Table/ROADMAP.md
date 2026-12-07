# ISL Points Matrix — Future Updates & Roadmap

Living backlog of planned features, visual upgrades, and data-engineering improvements for [`ISL2026Table`](https://github.com/johnmat-10/Football-Analytics/tree/main/ISL2026Table).

---

## 1. Visual Storytelling & Analytics (Planned)
- **Fixture Difficulty / Strength of Schedule (SOS):**
  - Color-coded upcoming difficulty ratings (next 5 matches & full remaining schedule) based on opponent PPG, GD/G, and Home/Away venue.
- **Season-Wide Team Style Radars (Match-Level Stats):**
  - Aggregate the 23 per-match team stats (`possessionPct`, `passPct`, `totalShots`, `shotsOnTarget`, `effectiveTackles`, `wonCorners`, `foulsCommitted`) across the season into multi-team style comparison radars.
- **Shot Conversion & Goal Timing Profiles:**
  - Clinical vs wasteful scatter (`goals / totalShots`, `shotsOnTarget / totalShots`).
  - Goal-timing distribution (`0–15'`, `16–30'`, `31–45+'`, `46–60'`, `61–75'`, `76–90+'`) rebuilt from `keyEvents` timelines.
- **Golden Boot, Playmaker & Discipline Leaderboards:**
  - Pull `seasons/2026/types/1/leaders` (12 player categories) or aggregate from match `keyEvents` timelines.
- **Lineup Rotation & Squad Stability:**
  - Measure starting XI continuity, average age, and minutes/appearances from `rosters`.
- **Shot-Based xG Proxy (Clearly Labelled):**
  - Lightweight team-level expected-goals proxy derived from shots, shots on target, blocked shots, and penalty kicks (explicitly labelled as a proxy, not event-level xG).
- **Attendance Analytics:**
  - Stadium attendance trends for `2022–23` onwards (excluding `2020–21` and `2021–22` COVID bubble seasons).

---

## 2. Data Engineering & Request Optimization (Planned)
- **Lean Live Sync (2 Requests / Poll):**
  - Update `scripts/update_snapshot.py` so live-match-window runs only fetch `standings` + `scoreboard` (2 requests per 5 min = ~0.4 req/min) instead of re-fetching all 26 team schedules every cycle.
- **Migrate Hosting to Cloudflare Pages + Worker (Planned):**
  - Host `ISL2026Table` on **Cloudflare Pages** (connected to `johnmat-10/Football-Analytics`) for faster CDN delivery and unlimited free bandwidth.
  - Add a lightweight **Cloudflare Worker** (60-second edge cache, `100k` free req/day) in front of the live matchday feed during `[kickoff - 30m, kickoff + 150m]` so all concurrent viewers share 1 cached API call/min without cluttering Git history with snapshot commits.
- **Code Modularization:**
  - Split `index.html` into clean ES modules (`data.js`, `math.js`, `charts.js`, `matchCenter.js`) once the feature set stabilizes.
- **Automated Reconciliation CI Check:**
  - Run the `82/82` historical reconciliation check in GitHub Actions whenever historical data files are touched.
