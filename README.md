# Football-Analytics

Football data science, tactical visualization, and interactive analytics projects by **Total Football (`@totalf0otball`)**.

---

## Projects

| Project | Description | Live / Docs |
|---|---|---|
| **[ISL 2026–27 Points Matrix](ISL2026Table/)** | Interactive Indian Super League analytics dashboard featuring Live & Expected Points (`xPts` Hyb / xG / xGOT), 4-Pillar Attribution, Tactical Efficiency Quadrant, Animated Rank Bump Chart, 2,000-Run Season Simulator, and a 7-season (`82/82` reconciled) historical archive. | **[Live App (Cloudflare Pages)](https://isl-points-matrix.pages.dev/)** · [README](ISL2026Table/README.md) |
| **[Goalkeeper Profiling](Goalkeeper-Profiling/)** | Python analytics suite evaluating goalkeepers across Shot Stopping (`PSxG+/-`), Passing Reliability, and Sweeping actions with quadrant matrices and profile heatmaps. | [README](Goalkeeper-Profiling/README.md) · [`main.py`](Goalkeeper-Profiling/main.py) |

---

## Automation & Infrastructure

- **Cloudflare Pages Auto-Deploy ([`deploy-pages.yml`](.github/workflows/deploy-pages.yml)):** Automatically deploys `ISL2026Table/` (including the 60s edge-cached `/api/live` Pages Function) to [`isl-points-matrix.pages.dev`](https://isl-points-matrix.pages.dev/) on pushes to `main` and after daily snapshot updates.
- **Daily Post-Matchday Snapshot ([`sync-isl.yml`](.github/workflows/sync-isl.yml)):** Runs daily at `18:30 UTC` (`00:00 IST`) to refresh the trimmed 2026–27 ISL match snapshot (`isl_2026_27_snapshot.json`).
