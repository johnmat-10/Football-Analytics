# ISL 2026–27 Points Matrix

Interactive analytics dashboard for the **2026–27 Indian Super League** season (13 clubs, 24 matches per club, 72 max points), built by **Total Football (`@totalf0otball`)**.

---

## Core Features

- **Live Standings & Expected Points (`Actual` | `Expected (xPts)`):**
  - Live table with `W/D/L` split bar, `GF:GA`, `GD`, `PPG`, `H-PPG`, `A-PPG`, form dots, and provisional live-score `Live Table` toggle during active matches.
  - Expected Points table sorted by **Hybrid `xPts` (`xPts Hyb`)** alongside `xG`, `xGA`, `xGD`, `xGOT`, `xPts (xG)`, `xPts (xGOT)`, and `Pts − xPts` deltas.
- **Points Ceiling & Historical Pace Matrix (`0–72`):**
  - Tracks current points and remaining mathematical ceilings against Leader Floor, 6th-Place Playoff Line, and 7-year historical Shield/Top-6 averages.
- **Attack vs Defense (`xG → Actual`) Vector Quadrant:**
  - Plots Expected (`xG/G`, `xGA/G`) → Actual (`GF/G`, `GA/G`) directional arrows across all four quadrants.
- **Season Progression (`Points` | `Rank Bump`):**
  - Cumulative points trajectory and `G0` alphabetical-start Rank Bump chart with club logos at endpoints.
- **Actual vs Expected Points & 4-Pillar Bridge:**
  - Dumbbell plot across `Hyb`, `xG`, and `xGOT` lenses, plus a diverging **4-Pillar Bridge** (`Shooting Quality For`, `Shooting Quality Against`, `Goalkeeping For`, `Goalkeeping Against`) and a Chart.js **Waterfall Bridge** inside each club's Deep Dive modal.
- **2,000-Run Fixture Simulation (`xPts Strength` | `Actual PPG`):**
  - Simulates remaining 2026–27 fixtures for Shield, Top-2 (ACL2), and Top-6 (Playoff) probabilities.
- **7-Season Historical Archive (`2019–20` to `2025–26`):**
  - `82/82` club-seasons (`839` regular-season matches) reconciled 100% against official tables, powering same-game start comparisons and the **2019–2027 Head-to-Head Explorer**.

---

## Architecture & Cloudflare Pages Setup

- **Build Output Directory:** `ISL2026Table`
- **Live Edge Proxy (`functions/api/live.js`):** Caches the 2-endpoint live feed (`standings` + `scoreboard`) at Cloudflare's edge for **60 seconds** (`Cache-Control: s-maxage=60`), so all concurrent viewers share 1 upstream poll/min during active match windows (`[kickoff - 30m, kickoff + 150m]`).
- **Daily Post-Matchday Snapshot (`.github/workflows/sync-isl.yml`):** Runs once daily at `18:30 UTC` (`00:00 IST`) via `scripts/update_snapshot.py` to persist a trimmed `~33 KB` `isl_2026_27_snapshot.json`.
- **Matchweek `xPts` Sync (`scripts/push_xpts.ps1`):** Copies updated `ISL_2026-27_Season_xPts_Table.csv` and `ISL_2026-27_Match_xPts.csv` after each matchweek.
- **Local Logos (`logos/`):** See `logos/README.md` for the 13 club PNG filenames (`USE_LOCAL_LOGOS = true` in `index.html`).
