# ISL 2026–27 Points Matrix

An interactive analytics & telemetry dashboard for the **2026–27 Indian Super League** season (13 clubs · 24 matches per club · 72 maximum points), built by **Total Football (`@totalf0otball`)**.

---

## Key Features

### 1. Live & Expected Points Tables (`Actual` | `Expected (xPts)`)
- **Actual Standings:** Full 13-club table with `W / D / L` split bars, `GF:GA`, `GD`, `PPG`, `H-PPG`, `A-PPG`, form sequence, and a provisional **Live Table** toggle during active matchdays.
- **Expected Points (`xPts`):** Ranked by **Hybrid `xPts` (`xPts Hyb`)** alongside `xG`, `xGA`, `xGD`, `xGOT`, `xPts (xG)`, `xPts (xGOT)`, and `Pts − xPts` over/under-performance deltas.

### 2. Visual Analytics Suite
- **Points Ceiling & Historical Pace Matrix (`0–72`):** Tracks each club's current points and remaining mathematical ceiling against the Leader Floor, 6th-Place Playoff Cutoff, and 7-year historical Shield/Top-6 averages.
- **Tactical Efficiency Quadrant (`xG → Actual`):** Directional vector plot mapping Expected (`xG/G`, `xGA/G`) to Actual (`GF/G`, `GA/G`) performance across all four tactical quadrants, with interactive hover spotlighting.
- **Season Progression (`Points` | `Rank Bump`):**
  - **Points:** Cumulative points trajectory with auto-spotlight on the peak-momentum club and dotted extensions for games in hand.
  - **Rank Bump:** First-click matchweek-by-matchweek progression replay (`G0 → Gmax`), highlighting the biggest recent rank climber after playback, with solid lines for matches played and dotted lines for games in hand.
- **Actual vs Expected Points & 4-Pillar Bridge:** Dumbbell comparison across `Hyb`, `xG`, and `xGOT` lenses paired with a diverging **4-Pillar Attribution** chart (`Shooting Quality For`, `Shooting Quality Against`, `Goalkeeping For`, `Goalkeeping Against`).

### 3. 2,000-Run Season Simulator (`xPts Strength` | `Actual PPG`)
- Simulates every remaining 2026–27 fixture 2,000 times to project **Shield**, **Top-2 (ACL2)**, and **Top-6 (Playoff)** probabilities alongside projected final points.

### 4. Club Deep Dive Modal
Click any club row or chart badge to open a dedicated club breakdown featuring:
- Title & Playoff mathematical thresholds
- **Points Bridge** (`xPts (xG) → Actual Pts`) horizontal step-bridge across the 4 execution & goalkeeping pillars
- **Match-by-Match Performance & 4-Pillar Attribution** log with season totals
- Multi-season **Same-Stage Comparison** bar chart

### 5. 7-Season Historical Archive (`2019–20` to `2025–26`)
- **82/82 club-seasons (`839` regular-season matches)** reconciled 100% against official league tables.
- Powers the **7-Season ISL Benchmarks** chart (with 7-year Winner Avg PPG line), **Same-Stage Start Tracker**, and **2019–2027 Head-to-Head Explorer**.

---

## Architecture & Data Sync

| Layer | Purpose | Path |
|---|---|---|
| **Static Frontend** | Single-page HTML/Tailwind/Chart.js dashboard | [`index.html`](index.html) |
| **Live Edge Proxy** | Cloudflare Pages Function caching live matchday standings & scoreboard for 60s (`caches.default`) | [`functions/api/live.js`](functions/api/live.js) |
| **Daily Snapshot** | GitHub Actions workflow (`18:30 UTC` / `00:00 IST`) updating static season snapshot | [`.github/workflows/sync-isl.yml`](.github/workflows/sync-isl.yml) |
| **Season Snapshot** | Trimmed `~33 KB` 2026–27 fixture & result feed | [`isl_2026_27_snapshot.json`](isl_2026_27_snapshot.json) |
| **xPts Datasets** | Match-level & season-level Expected Points tables | [`ISL_2026-27_Season_xPts_Table.csv`](ISL_2026-27_Season_xPts_Table.csv), [`ISL_2026-27_Match_xPts.csv`](ISL_2026-27_Match_xPts.csv) |
| **Historical Archive** | 7-season reconciled match log & official standings CSV | [`isl_historical_matches_2019_20_to_2025_26.json`](isl_historical_matches_2019_20_to_2025_26.json), [`isl_points_tables_2019_20_to_2025_26.csv`](isl_points_tables_2019_20_to_2025_26.csv) |
| **Club Crests** | Local PNG crests for all 13 ISL clubs | [`logos/`](logos/) |

---

## Deployment (Cloudflare Pages)

The repository is structured for zero-build **Cloudflare Pages** deployment with GitHub as the data store:

1. **Connect Repository:** `johnmat-10/Football-Analytics` (branch: `main`)
2. **Root Directory:** `ISL2026Table`
3. **Build Command:** *(leave blank)*
4. **Build Output Directory:** `.` *(or `/`)*

Cloudflare automatically serves [`index.html`](index.html), the static CSV/JSON/logo assets, and deploys [`functions/api/live.js`](functions/api/live.js) at `/api/live`.

---

## Local Preview

Start any static HTTP server inside `ISL2026Table/`:

```bash
python -m http.server 8765
```

Then open `http://localhost:8765/index.html`.
