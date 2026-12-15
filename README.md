# Receipts

Don't trust the demo. Bring receipts.

Receipts turns an AI tool's marketing claim into a measured scorecard:
claim → test protocol → timed run → attempted / correct / missed /
silently-corrupted counts → verdict (Holds up / Partly / Doesn't hold up).

## Run it
Static site, no build step, no accounts, no paid APIs.
Open `index.html` in a browser, or serve the folder:
`python3 -m http.server` then visit http://localhost:8000

Data lives in your browser's local storage; use Export/Import JSON
to share or back up scorecards. The three seed scorecards are real
measured tests (last30days research engine, AI CSV cleaner, skills.sh search).

Built for Merry Shipmas (Open build), Dec 2026.
