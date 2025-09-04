# Bullshit-Catcher Proxy (Mac)

## Quick Start
```bash
# 1) install
npm i

# 2) start proxy
npm run dev
# -> http://localhost:8787  (health: /health, state: /sot/state, events: /events)

# 3) open TUI in another terminal
npm run tui

# 4) run a proof (Puppeteer smoke) so the proxy has evidence
npm run smoke    # creates tmp/example.png

# 5) call the proxy (will pass once evidence exists)
curl -s -X POST http://localhost:8787/proxy/respond \
  -H 'Authorization: Bearer local-dev-key' \
  -H 'content-type: application/json' \
  -d '{"prompt":"status please"}' | jq .

# 6) generate Mermaid chart
npm run mermaid
# -> artifacts/milestones.mmd
```

## Endpoints
- `GET  /health` → { ok, version, ts }
- `GET  /events` (SSE) → emits milestone and proxy events
- `GET  /sot/state` → milestone table
- `GET  /sot/next?from=<id>`
- `POST /sot/propose` { milestoneId, claim, evidence[] } (validates evidence)
- `POST /sot/approve` { milestoneId, approver, lock }
- `POST /sot/backtrack` { milestoneId, reason }
- `POST /proxy/respond` { prompt } → 412 if unproven

## Evidence Types
- `artifact`: { type:'artifact', path, minBytes?, maxAgeSec? }
- `http`: { type:'http', url, expectStatus?, schemaName? }
- `citation`: { type:'citation', url, mustContain[], quote? }

## Acceptance Checks
- `npm run smoke` creates tmp/example.png (>5KB).
- `POST /proxy/respond` returns 200 with claims[0].evidence[0].sha256 and a green event in TUI.
- Delete tmp/example.png and call /proxy/respond → returns 412 and TUI shows BLOCKED.
- `npm run mermaid` outputs artifacts/milestones.mmd with colored nodes.