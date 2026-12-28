# ⚔️ FINAL BOSS

Interactive tracker for my **Backend Engineer + Applied AI job-switch roadmap (Feb–Jul 2027)**, generated from my planning workbook.

**Live site:** https://venom00007.github.io/FINAL-BOSS/

## What it does
- **Daily Plan** — all 181 days, expandable. Check off each day, log a redo/recall note per day. Filter by month, phase, status, or upcoming-only; full-text search across every block.
- **Weekly Milestones**, **Start Here** (operating rules + weekly rhythm), **Resources**, **Interview Tracker** — straight from the workbook.
- Overall + per-phase progress bars.
- Dark/light theme.

## Data & privacy
- 100% static (HTML/CSS/JS). No backend, no accounts.
- Progress and redo notes are saved **only in your browser** (localStorage). Clearing site data or using another device starts fresh.

## Regenerating the data
`plan.json` is extracted from the source `.xlsx`. Re-run the extractor if the workbook changes, then commit the new `plan.json`.

## Run locally
```bash
python3 -m http.server 8080   # then open http://localhost:8080
```
