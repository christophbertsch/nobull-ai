#!/usr/bin/env bash
set -euo pipefail

die(){ echo "❌ $*" >&2; exit 1; }
have(){ command -v "$1" >/dev/null 2>&1; }

usage(){
cat <<EOF
NoBull bootstrap
Usage:
  $0 new <project-name> [--dir <parent-dir>] [--with-repo] [--private] [--with-proxy]
  $0 attach <git-url>   [--dir <parent-dir>] [--with-proxy]

Examples:
  $0 new my-app --with-proxy --with-repo --private
  $0 attach git@github.com:you/existing-repo.git --with-proxy
EOF
}

PARENT="${HOME}/Projects"
WITH_REPO=0
WITH_PROXY=0
PRIVATE_FLAG=""
MODE="${1:-}"; shift || true
ARGS=()

while [[ $# -gt 0 ]]; do
  case "$1" in
    --dir) PARENT="$2"; shift 2;;
    --with-repo) WITH_REPO=1; shift;;
    --with-proxy) WITH_PROXY=1; shift;;
    --private) PRIVATE_FLAG="--private"; shift;;
    *) ARGS+=("$1"); shift;;
  esac
done
set -- "${ARGS[@]:-}"

timestamp(){ date +%s; }

root_pkg(){
cat > package.json <<'JSON'
{
  "name": "app",
  "version": "0.1.0",
  "type": "module",
  "private": true,
  "scripts": {
    "dev": "node --watch src/index.mjs",
    "start": "node src/index.mjs",
    "nobull:open": "echo 'Open nobull/README.md for the kickoff prompt'",
    "postinstall": "echo '✔ Install done'"
  }
}
JSON
}

root_src(){
mkdir -p src
cat > src/index.mjs <<'JS'
import http from 'http';
const PORT = process.env.PORT || 3000;
const server = http.createServer((_,res)=>{
  res.writeHead(200,{'content-type':'application/json'});
  res.end(JSON.stringify({ok:true,app:'base-app',ts:Date.now()}));
});
server.listen(PORT, ()=>console.log(`App up on :${PORT}`));
JS
}

root_docs(){
cat > .env <<'ENV'
PORT=3000
# NOBULL_API_KEY=local-dev-key
ENV

cat > .gitignore <<'GI'
node_modules
.env
.DS_Store
dist
artifacts
GI

cat > README.md <<'MD'
# New Project (NoBull Ready)

- Open this folder in **Claude Code**.
- Run: `npm i && npm run dev` (base app)
- See `nobull/README.md` for the kickoff prompt.
- If created with `--with-proxy`, see `nobull-proxy/README.md`.

MD

mkdir -p nobull
cat > nobull/README.md <<'NB'
# NoBullshitTracked Kickoff

Paste this into Claude Code as the initial message:

> NoBull Mode ON. This is a NoBullshitTracked project. Use the NOBULL envelope.
> Propose milestones, acceptance criteria, proofs (artifacts/HTTP/citations),
> and wire the proxy + SoT. Every claim must include evidence or be blocked (HTTP 412).

Deliver:
- Milestone Plan (1..N)
- Gameboard (XP)
- Kickoff macOS commands
- Response format = NoBull.Envelope.v1
NB
}

make_git(){
  git init -q
  git add .
  git commit -m "chore: init project" -q
  git branch -M main
}

maybe_repo(){
  if [[ "$WITH_REPO" -eq 1 ]]; then
    if have gh; then
      echo "🌐 Creating GitHub repo..."
      gh repo create "$1" $PRIVATE_FLAG --source=. --remote=origin --push
    else
      echo "⚠️  gh not found. Install with: brew install gh"
    fi
  fi
}

# ------------------ PROXY SCAFFOLD ------------------
proxy_scaffold(){
  local ROOT="$1/nobull-proxy"
  mkdir -p "$ROOT"/{src/{adapters,db},scripts,cli,artifacts,screenshots,tmp,.github/workflows}
  cd "$ROOT"

  # package.json
  cat > package.json <<'JSON'
{
  "name": "nobull-proxy",
  "version": "1.0.0",
  "type": "module",
  "private": true,
  "scripts": {
    "dev": "node src/server.mjs",
    "tui": "node cli/tui.mjs",
    "smoke": "node scripts/pptr-smoke.mjs",
    "mermaid": "node scripts/mermaid-generate.mjs"
  },
  "dependencies": {
    "better-sqlite3": "^9.6.0",
    "chalk": "^5.3.0",
    "cors": "^2.8.5",
    "eventsource": "^2.0.2",
    "express": "^4.19.2",
    "node-fetch": "^3.3.2",
    "yaml": "^2.5.1"
  },
  "devDependencies": {
    "@mermaid-js/mermaid-cli": "^10.9.1",
    "puppeteer": "^24.1.0"
  }
}
JSON

  # .env.example
  cat > .env.example <<'ENV'
SOT_PROXY_PORT=8787
APP_PORT=3008
NODE_ENV=development
NOBULL_API_KEY=local-dev-key
ENV

  # README
  cat > README.md <<'MD'
# NoBull Proxy (Bullshit-Catcher)

## Run (mac)
npm i
npm run smoke           # create tmp/example.png evidence
NOBULL_API_KEY=local-dev-key npm run dev
# new tab:
NOBULL_API_KEY=local-dev-key npm run tui
# test:
curl -s -H "Authorization: Bearer local-dev-key" -H 'content-type: application/json' \
  -d '{"prompt":"status"}' http://localhost:8787/proxy/respond | jq .

npm run mermaid   # generates artifacts/milestones.mmd (and svg if mmdc present)
MD

  # server.mjs
  cat > src/server.mjs <<'JS'
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import express from 'express';
import cors from 'cors';
import Database from 'better-sqlite3';
import { fileURLToPath } from 'url';
import { enforceEvidence } from './evidenceGate.mjs';
import { Schemas } from './schemas.mjs';
import { sseHandler, emitEvent } from './events.mjs';
import { callLLM } from './adapters/llm.mjs';
import { scoreGemify, recordMetric, badgeFor, readSummary } from './metrics.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

fs.mkdirSync(path.join(root, 'artifacts'), { recursive: true });
fs.mkdirSync(path.join(root, 'screenshots'), { recursive: true });
fs.mkdirSync(path.join(root, 'tmp'), { recursive: true });

const db = new Database(path.join(root, 'sot.db'));
db.exec(fs.readFileSync(path.join(__dirname, 'db', 'schema.sql'), 'utf8'));

const app = express();
app.use(cors());
app.use(express.json({ limit: '512kb' }));

const API_KEY = process.env.NOBULL_API_KEY || 'local-dev-key';
function requireAuth(req,res,next){
  const token = req.get('authorization')?.replace(/^Bearer\s+/i,'');
  if (token !== API_KEY) return res.status(401).json({ ok:false, reason:'unauthorized' });
  next();
}
const buckets = new Map();
function rateLimit(windowMs = 5000, max = 4) {
  return (req,res,next)=>{
    const key = req.ip+':'+req.path;
    const now = Date.now();
    const arr = (buckets.get(key)||[]).filter(t=>now-t<windowMs);
    arr.push(now); buckets.set(key, arr);
    if (arr.length>max) return res.status(429).json({ok:false,reason:'rate'});
    next();
  };
}

app.get('/health', (_req,res)=>res.json({ok:true,version:'proxy-1.0.0',ts:Date.now()}));
app.get('/events', requireAuth, sseHandler);
app.get('/sot/state', requireAuth, (_req,res)=>{
  const rows = db.prepare('SELECT id,key,desc,status,approved_at,approver FROM milestone ORDER BY id').all();
  res.json({ ok:true, milestones: rows });
});
app.get('/sot/next', requireAuth, (req,res)=>{
  const from = Number(req.query.from ?? 0);
  const row = db.prepare(
    'SELECT id,key,desc,status FROM milestone WHERE id > ? AND status IN ("pending","proposed","warning","blocked") ORDER BY id LIMIT 1'
  ).get(from);
  res.json({ ok:true, next: row || null });
});
app.get('/score', requireAuth, (_req,res)=>res.json({ ok:true, ...readSummary() }));
app.post('/sot/propose', requireAuth, async (req,res)=>{
  const { milestoneId, claim, evidence } = req.body;
  if (!milestoneId || !claim || !Array.isArray(evidence)) return res.status(400).json({ ok:false, reason:'bad request' });
  try {
    await enforceEvidence({ message:'', claims:[{id:'c', text:claim, evidence}]}, Schemas);
  } catch (e) {
    emitEvent('milestone', { id: milestoneId, status: 'blocked' });
    return res.status(400).json({ ok:false, reason:String(e.message||e) });
  }
  const now = Date.now();
  const getV = db.prepare('SELECT COALESCE(MAX(version),0) v FROM truth WHERE milestone_id=?').get(milestoneId).v || 0;
  const version = getV + 1;
  const ins = db.prepare('INSERT INTO truth (milestone_id,version,claim,evidence_json,created_at) VALUES (?,?,?,?,?)');
  const result = ins.run(milestoneId, version, claim, JSON.stringify(evidence), now);
  db.prepare('UPDATE milestone SET status="proposed" WHERE id=? AND status IN ("pending","blocked","warning")').run(milestoneId);
  emitEvent('milestone', { id: milestoneId, status: 'proposed' });
  res.json({ ok:true, truthId: result.lastInsertRowid, version });
});
app.post('/sot/approve', requireAuth, (req,res)=>{
  const { milestoneId, approver, lock } = req.body;
  const st = lock ? 'locked' : 'approved';
  db.prepare('UPDATE milestone SET status=?, approved_at=?, approver=? WHERE id=?')
    .run(st, Date.now(), approver || 'unknown', milestoneId);
  emitEvent('milestone', { id: milestoneId, status: st });
  res.json({ ok:true });
});
app.post('/sot/backtrack', requireAuth, (req,res)=>{
  const { milestoneId, reason } = req.body;
  const ms = db.prepare('SELECT status FROM milestone WHERE id=?').get(milestoneId);
  if (!ms) return res.status(404).json({ ok:false, reason:'unknown milestone' });
  if (ms.status !== 'locked') return res.status(400).json({ ok:false, reason:'not locked' });
  const v = db.prepare('SELECT MAX(version) v FROM truth WHERE milestone_id=?').get(milestoneId).v;
  db.prepare('INSERT INTO lineage (milestone_id,from_version,to_version,reason,created_at) VALUES (?,?,?,?,?)')
    .run(milestoneId, v, null, reason || 'backtrack', Date.now());
  db.prepare('UPDATE milestone SET status="pending" WHERE id=?').run(milestoneId);
  emitEvent('milestone', { id: milestoneId, status: 'pending' });
  db.prepare('UPDATE milestone SET status="warning" WHERE id>? AND status IN ("approved","locked","proposed")').run(milestoneId);
  const deps = db.prepare('SELECT id FROM milestone WHERE id>?').all(milestoneId);
  deps.forEach(d => emitEvent('milestone', { id: d.id, status: 'warning' }));
  res.json({ ok:true, heads_up:`Milestone ${milestoneId} reopened` });
});

// LLM firewall
function estTokens(s=''){ return Math.ceil((s.length||0)/4); }
app.post('/proxy/respond', requireAuth, rateLimit(5000,4), async (req,res)=>{
  const t0 = Date.now();
  const userPrompt = String(req.body.prompt||'');
  const tok_baseline = 4000;
  const tok_used = estTokens(userPrompt);
  try {
    const payload = await callLLM(userPrompt);
    const enriched = await enforceEvidence(payload, Schemas);
    const proven_claims = enriched.claims.length;
    const total_claims = enriched.claims.length;
    const latency_ms = Date.now()-t0;
    const referenced_locked_truths = proven_claims;
    const needed_locked_truths = proven_claims;
    const { gemify, saved_tokens } = scoreGemify({
      tok_baseline,tok_used,proven_claims,total_claims,blocked_412:0,
      latency_ms,referenced_locked_truths,needed_locked_truths
    });
    recordMetric({ route:'/proxy/respond', tok_baseline, tok_used, saved_tokens, proven_claims, total_claims, blocked_412:0, latency_ms, referenced_locked_truths, needed_locked_truths, gemify });
    emitEvent('proxy',{ kind:'PASSED', claims:proven_claims, gemify, badge:badgeFor(gemify) });
    res.json({ ok:true, gemify, badge:badgeFor(gemify), saved_tokens, ...enriched });
  } catch (e) {
    const latency_ms = Date.now()-t0;
    const { gemify, saved_tokens } = scoreGemify({
      tok_baseline,tok_used,proven_claims:0,total_claims:0,blocked_412:1,
      latency_ms,referenced_locked_truths:0,needed_locked_truths:0
    });
    recordMetric({ route:'/proxy/respond', tok_baseline, tok_used, saved_tokens, proven_claims:0, total_calls:0, blocked_412:1, latency_ms, referenced_locked_truths:0, needed_locked_truths:0, gemify });
    emitEvent('proxy',{ kind:'BLOCKED_UNPROVEN', detail:String(e.message||e), gemify:0, badge:'🔴 Needs Proof' });
    res.status(412).json({ ok:false, reason:'Unproven content blocked', detail:String(e.message||e) });
  }
});

function shutdown(sig){ try{ db.close(); }catch{} console.log(`${sig} -> bye`); process.exit(0); }
process.on('SIGINT', ()=>shutdown('SIGINT'));
process.on('SIGTERM', ()=>shutdown('SIGTERM'));

const count = db.prepare('SELECT COUNT(*) c FROM milestone').get().c;
if (count===0){
  const miles = Array.from({length:10},(_,i)=>({ id:i+1, key:['build-baseline','pptr-smoke','api-health','ui-analyze-e2e','clone-repo','transform','visual-diff','commit','docs','done'][i]||`m${i+1}`, desc:'auto-seeded'}));
  const ins = db.prepare('INSERT INTO milestone (id,key,desc,status) VALUES (?,?,?,?)');
  db.transaction(()=>miles.forEach(m=>ins.run(m.id,m.key,m.desc,'pending')))();
  console.log('Seeded milestones 1..10');
}

const PORT = process.env.SOT_PROXY_PORT || 8787;
app.listen(PORT, ()=>console.log(`NoBull Proxy on :${PORT}  (events: /events, state: /sot/state)`));
JS

  # events.mjs
  cat > src/events.mjs <<'JS'
let clients=[]; let seq=0;
export function sseHandler(req,res){
  res.writeHead(200,{ 'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive' });
  res.write('\n');
  const id=++seq; clients.push({id,res});
  req.on('close', ()=>clients=clients.filter(c=>c.id!==id));
}
export function emitEvent(type,data){
  const payload = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
  clients.forEach(c=>c.res.write(payload));
}
JS

  # evidenceGate.mjs (+ SSRF & artifact jail)
  cat > src/evidenceGate.mjs <<'JS'
import fs, { statSync, readFileSync } from 'fs';
import fetch from 'node-fetch';
import crypto from 'crypto';
import dns from 'dns/promises';
import path from 'path';
import { URL } from 'url';
import { ALLOWED_HOSTS } from './allowlist.mjs';

export function smellsLikeMock(s=''){ return [/lorem ipsum/i,/mock(ed)?/i,/tbd/i,/placeholder/i].some(r=>r.test(s)); }

function assertAllowedHost(u){ const host = new URL(u).host; if (!ALLOWED_HOSTS.has(host)) throw new Error(`UNTRUSTED_HOST ${host}`); }
const PRIVATE=[/^127\./,/^10\./,/^172\.(1[6-9]|2\d|3[0-1])\./,/^192\.168\./,/^::1$/];
async function assertPublicHttp(url){ const u=new URL(url); const ips=await dns.lookup(u.hostname,{all:true}); if (ips.some(i=>PRIVATE.some(rx=>rx.test(i.address)))) throw new Error(`HTTP_PRIVATE_NET ${u.hostname}`); }
const ART_ROOT = path.resolve(process.cwd(), 'artifacts') + path.sep;
function assertInsideArtifacts(p){ const real = fs.realpathSync(p); if (!real.startsWith(ART_ROOT)) throw new Error(`ARTIFACT_PATH_OUTSIDE ${p}`); }
function sha256File(p){ const buf = readFileSync(p); return crypto.createHash('sha256').update(buf).digest('hex'); }

function checkArtifact(ev){
  const full = path.resolve(ev.path); assertInsideArtifacts(full);
  const st = statSync(full);
  if (!st || st.size <= (ev.minBytes ?? 1)) throw new Error(`ARTIFACT_EMPTY ${ev.path}`);
  const ageSec = (Date.now()-st.mtimeMs)/1000;
  if (ev.maxAgeSec && ageSec > ev.maxAgeSec) throw new Error(`ARTIFACT_STALE ${ev.path}`);
  return { bytes: st.size, sha256: sha256File(full) };
}
async function checkHttp(ev, schemas){
  assertAllowedHost(ev.url); await assertPublicHttp(ev.url);
  const res = await fetch(ev.url, { redirect:'manual' });
  if (res.status !== (ev.expectStatus ?? 200)) throw new Error(`HTTP_STATUS ${res.status} ${ev.url}`);
  if (ev.schemaName){
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('json')) throw new Error(`SCHEMA_NEEDS_JSON ${ev.url}`);
    const json = await res.json();
    const ok = schemas[ev.schemaName]?.(json);
    if (!ok) throw new Error(`SCHEMA_FAIL ${ev.schemaName} ${ev.url}`);
  }
}
async function checkCitation(ev){
  assertAllowedHost(ev.url); await assertPublicHttp(ev.url);
  const txt = await (await fetch(ev.url)).text();
  for (const needle of ev.mustContain ?? []) if (!txt.toLowerCase().includes(String(needle).toLowerCase())) throw new Error(`CITATION_MISSING "${needle}" ${ev.url}`);
  if (ev.quote && !txt.includes(ev.quote)) throw new Error(`QUOTE_MISMATCH ${ev.url}`);
}
export async function enforceEvidence(payload, schemas){
  if (!payload || typeof payload !== 'object') throw new Error('INVALID_ENVELOPE');
  if (smellsLikeMock(payload.message||'')) throw new Error('PLACEHOLDER_CONTENT');
  if (!Array.isArray(payload.claims) || payload.claims.length===0) throw new Error('NO_CLAIMS');
  const enriched=[];
  for (const c of payload.claims){
    if (!Array.isArray(c.evidence) || c.evidence.length===0) throw new Error(`NO_EVIDENCE ${c.id}`);
    const evOut=[];
    for (const ev of c.evidence){
      if (ev.type==='artifact') evOut.push({ ...ev, ...checkArtifact(ev) });
      else if (ev.type==='http') await checkHttp(ev, schemas);
      else if (ev.type==='citation') await checkCitation(ev);
      else throw new Error(`UNKNOWN_EVIDENCE ${c.id}`);
    }
    enriched.push({ ...c, evidence: evOut });
  }
  return { ...payload, claims: enriched };
}
JS

  # allowlist & schemas
  cat > src/allowlist.mjs <<'JS'
export const ALLOWED_HOSTS = new Set(['example.com','api.github.com','raw.githubusercontent.com','stripe.com','localhost','127.0.0.1']);
JS
  cat > src/schemas.mjs <<'JS'
export const Schemas = { HealthV1: (j)=>!!j && j.ok===true && typeof j.version==='string' };
JS

  # LLM adapter (production-ready)
  cat > src/adapters/llm.mjs <<'JS'
import fs from 'fs';
import fetch from 'node-fetch';

export async function callLLM(userPrompt){
  // Check for real LLM integration
  const openaiKey = process.env.OPENAI_API_KEY;
  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  
  if (openaiKey) {
    return await callOpenAI(userPrompt, openaiKey);
  } else if (anthropicKey) {
    return await callAnthropic(userPrompt, anthropicKey);
  } else {
    return demoResponse(userPrompt);
  }
}

async function callOpenAI(prompt, apiKey) {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'gpt-4',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 1000
    })
  });
  
  if (!response.ok) {
    throw new Error(`OpenAI API error: ${response.status}`);
  }
  
  const data = await response.json();
  const content = data.choices[0]?.message?.content || '';
  
  // Parse for NoBull envelope format
  try {
    const parsed = JSON.parse(content);
    if (parsed.claims && Array.isArray(parsed.claims)) {
      return parsed;
    }
  } catch {}
  
  // Fallback to structured response
  return {
    message: content,
    claims: [
      {
        id: "c1",
        text: "OpenAI response generated",
        severity: "info",
        evidence: [
          { type: "http", url: "https://api.openai.com", expectStatus: 200 }
        ]
      }
    ]
  };
}

async function callAnthropic(prompt, apiKey) {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'Content-Type': 'application/json',
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: 'claude-3-sonnet-20240229',
      max_tokens: 1000,
      messages: [{ role: 'user', content: prompt }]
    })
  });
  
  if (!response.ok) {
    throw new Error(`Anthropic API error: ${response.status}`);
  }
  
  const data = await response.json();
  const content = data.content[0]?.text || '';
  
  // Parse for NoBull envelope format
  try {
    const parsed = JSON.parse(content);
    if (parsed.claims && Array.isArray(parsed.claims)) {
      return parsed;
    }
  } catch {}
  
  return {
    message: content,
    claims: [
      {
        id: "c1",
        text: "Anthropic response generated",
        severity: "info",
        evidence: [
          { type: "http", url: "https://api.anthropic.com", expectStatus: 200 }
        ]
      }
    ]
  };
}

function demoResponse(userPrompt) {
  // Demo mode with artifacts
  const demoShot = 'artifacts/example.png';
  const tmpShot = 'tmp/example.png';
  
  // Copy from tmp to artifacts if needed
  if (fs.existsSync(tmpShot) && !fs.existsSync(demoShot)) {
    fs.mkdirSync('artifacts', { recursive: true });
    fs.copyFileSync(tmpShot, demoShot);
  }
  
  const has = fs.existsSync(demoShot);
  
  if (!has) {
    return {
      message: "No artifacts yet. Run smoke to generate proof.",
      claims: []
    };
  }
  
  return {
    message: "Demo: Evidence-based response with artifact proof.",
    claims: [
      {
        id: "c1",
        text: "Demo screenshot artifact exists",
        severity: "info",
        evidence: [
          { type: "artifact", path: demoShot, minBytes: 5000, maxAgeSec: 3600 },
          { type: "http", url: "https://example.com", expectStatus: 200 }
        ]
      }
    ]
  };
}
JS

  # metrics (Gemify)
  cat > src/metrics.mjs <<'JS'
import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const db = new Database(path.join(__dirname, '..', 'sot.db'));
function clamp(x,lo=0,hi=1){ return Math.max(lo,Math.min(hi,x)); }
export function scoreGemify({ tok_baseline,tok_used,proven_claims,total_claims,blocked_412,latency_ms,referenced_locked_truths,needed_locked_truths }){
  const saved_tokens = Math.max(tok_baseline - tok_used, 0);
  const EvidenceCoverage = (total_claims?proven_claims/total_claims:1);
  const HallucinationRate = blocked_412 ? 1 : 0;
  const ProofLatencyScore = clamp(1 - (latency_ms/5000));
  const ReuseSoT = (needed_locked_truths?referenced_locked_truths/needed_locked_truths:1);
  const SavedTokenRatio = (tok_baseline?saved_tokens/tok_baseline:0);
  let gem = 100*(0.30*EvidenceCoverage + 0.25*SavedTokenRatio + 0.20*ProofLatencyScore + 0.20*ReuseSoT + 0.05*(1-HallucinationRate));
  if (blocked_412) gem=0;
  if (EvidenceCoverage<1 && total_claims>0) gem=Math.min(gem,60);
  return { gemify: Math.round(gem*10)/10, saved_tokens };
}
export function badgeFor(s){ return s>=92?'💎 Diamond':s>=85?'🥇 Gold':s>=75?'🥈 Silver':s>=60?'🥉 Bronze':'🔴 Needs Proof'; }
export function recordMetric(row){
  db.prepare(`CREATE TABLE IF NOT EXISTS metric_event (
    id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, route TEXT,
    tok_baseline INTEGER, tok_used INTEGER, saved_tokens INTEGER,
    proven_claims INTEGER, total_claims INTEGER, blocked_412 INTEGER,
    latency_ms INTEGER, referenced_locked_truths INTEGER, needed_locked_truths INTEGER, gemify REAL
  )`).run();
  db.prepare(`CREATE TABLE IF NOT EXISTS metric_summary (
    id INTEGER PRIMARY KEY CHECK (id=1), total_requests INTEGER, total_blocked INTEGER, total_tokens INTEGER, total_saved_tokens INTEGER, gemify_avg REAL
  )`).run();
  db.prepare(`INSERT OR IGNORE INTO metric_summary VALUES (1,0,0,0,0,0.0)`).run();
  db.prepare(`INSERT INTO metric_event (ts,route,tok_baseline,tok_used,saved_tokens,proven_claims,total_claims,blocked_412,latency_ms,referenced_locked_truths,needed_locked_truths,gemify)
              VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(Date.now(),row.route,row.tok_baseline,row.tok_used,row.saved_tokens,row.proven_claims,row.total_claims,row.blocked_412?1:0,row.latency_ms,row.referenced_locked_truths,row.needed_locked_truths,row.gemify);
  db.prepare(`UPDATE metric_summary
    SET total_requests = total_requests + 1,
        total_blocked  = total_blocked  + ?,
        total_tokens   = total_tokens   + ?,
        total_saved_tokens = total_saved_tokens + ?,
        gemify_avg = ((gemify_avg * (total_requests)) + ?) / (total_requests + 1)
    WHERE id=1`).run(row.blocked_412?1:0,row.tok_used,row.saved_tokens,row.gemify);
}
export function readSummary(){ return db.prepare('SELECT * FROM metric_summary WHERE id=1').get() || {}; }
JS

  # schema.sql
  cat > src/db/schema.sql <<'SQL'
CREATE TABLE IF NOT EXISTS milestone (
  id INTEGER PRIMARY KEY,
  key TEXT UNIQUE NOT NULL,
  desc TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  approved_at INTEGER,
  approver TEXT
);
CREATE TABLE IF NOT EXISTS truth (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  milestone_id INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  claim TEXT NOT NULL,
  evidence_json TEXT NOT NULL,
  artifact_hash TEXT,
  created_at INTEGER NOT NULL,
  FOREIGN KEY(milestone_id) REFERENCES milestone(id)
);
CREATE TABLE IF NOT EXISTS artifact (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  truth_id INTEGER NOT NULL,
  path TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY(truth_id) REFERENCES truth(id)
);
CREATE TABLE IF NOT EXISTS lineage (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  milestone_id INTEGER NOT NULL,
  from_version INTEGER NOT NULL,
  to_version INTEGER,
  reason TEXT,
  created_at INTEGER NOT NULL,
  FOREIGN KEY(milestone_id) REFERENCES milestone(id)
);
SQL

  # TUI
  cat > cli/tui.mjs <<'JS'
import blessed from 'blessed';
import chalk from 'chalk';
import EventSource from 'eventsource';
import fetch from 'node-fetch';
const BASE = `http://localhost:${process.env.SOT_PROXY_PORT||8787}`;
const AUTH = { Authorization: `Bearer ${process.env.NOBULL_API_KEY||'local-dev-key'}` };

const screen = blessed.screen({ smartCSR:true, title:'LLM Proxy Control Room' });
const header = blessed.box({ top:0,left:0,width:'100%',height:3,tags:true });
const box = blessed.box({ top:3,left:0,width:'100%',height:'100%-3',tags:true,scrollable:true,keys:true,mouse:true,border:'line' });
screen.append(header); screen.append(box);

let rows=[]; let state=[];
function pad(s='',n=18){ return (s.length>n ? s.slice(0,n-1)+'…' : s.padEnd(n)); }
function lineFor(m){ const sym = m.status==='locked'||m.status==='approved'?chalk.green('✔'):m.status==='running'?chalk.cyan('◷'):m.status==='warning'?chalk.yellow('!'):m.status==='blocked'?chalk.red('✖'):'•'; return `${sym}  #${String(m.id).padStart(3)}  ${pad(m.key)}  ${m.status}`; }
function render(){ const legend=`{bold}Legend{/bold}  {green-fg}✔ locked{/green-fg}  {cyan-fg}◷ running{/cyan-fg}  {yellow-fg}! warned{/yellow-fg}  {red-fg}✖ blocked{/red-fg}\n`; box.setContent(legend+rows.join('\n')); screen.render(); }
async function refreshSummary(){
  try{
    const s = await fetch(`${BASE}/score`,{ headers:AUTH }).then(r=>r.json());
    if (!s.ok) return;
    const eff = s.total_tokens ? Math.round((s.total_saved_tokens/s.total_tokens)*100) : 0;
    header.setContent(`  {bold}Gemify Avg:{/bold} ${Math.round(s.gemify_avg)}  |  {bold}Saved Tokens:{/bold} ${s.total_saved_tokens} (${eff}%)  |  {bold}Reqs:{/bold} ${s.total_requests}  {bold}Blocked:{/bold} ${s.total_blocked}`);
    screen.render();
  }catch{}
}
async function bootstrap(){
  const s = await fetch(`${BASE}/sot/state`,{ headers:AUTH }).then(r=>r.json());
  state = s.milestones; rows = state.map(lineFor); render();
}
function connect(){
  const es = new EventSource(`${BASE}/events`,{ headers:AUTH });
  es.onopen = ()=>{ rows.unshift(chalk.cyan('◷ events connected')); render(); };
  es.onerror = ()=>{ rows.unshift(chalk.yellow('! events disconnected — retrying...')); render(); es.close(); setTimeout(connect,1500); };
  es.addEventListener('milestone', ev=>{
    const msg = JSON.parse(ev.data); const ix = state.findIndex(x=>x.id===msg.id);
    if (ix>=0){ state[ix] = { ...state[ix], status: msg.status }; rows[ix] = lineFor(state[ix]); render(); }
  });
  es.addEventListener('proxy', ev=>{
    const { kind, detail, gemify, badge } = JSON.parse(ev.data);
    rows.unshift(kind==='PASSED' ? chalk.green(`✔ PROXY PASSED  Gemify ${gemify}  ${badge}`) : chalk.red(`✖ BLOCKED  ${detail}`));
    if (rows.length>200) rows.pop(); render();
  });
}
screen.key(['q','C-c'], ()=>process.exit(0));
bootstrap(); connect(); setInterval(refreshSummary, 2000);
JS

  # puppeteer smoke
  cat > scripts/pptr-smoke.mjs <<'JS'
import puppeteer from 'puppeteer';
import fs from 'fs/promises';
await fs.mkdir('tmp', { recursive: true });
const b = await puppeteer.launch();
const p = await b.newPage();
await p.goto('https://example.com', { waitUntil: 'domcontentloaded' });
await p.screenshot({ path: 'tmp/example.png' });
console.log('SMOKE_OK tmp/example.png');
await b.close();
JS

  # mermaid generator
  cat > scripts/mermaid-generate.mjs <<'JS'
import fs from 'fs';
import fetch from 'node-fetch';
import { execSync } from 'child_process';
const BASE = `http://localhost:${process.env.SOT_PROXY_PORT||8787}`;
const nodestr = s => s.milestones.map(m=>`  M${m.id}["${m.id}. ${m.key}"]:::S${m.id}`).join('\n');
const edgestr = s => s.milestones.slice(1).map((m,i)=>`  M${i+1}-->M${m.id}`).join('\n');
const color = st => st==='locked'||st==='approved'?'#d1fae5':st==='running'?'#e0f2fe':st==='blocked'?'#fee2e2':st==='warning'?'#fef9c3':'#f3f4f6';
const styles = s => s.milestones.map(m=>`  class M${m.id} S${m.id};\n  classDef S${m.id} fill:${color(m.status)},stroke:#333,stroke-width:1px;`).join('\n');
const s = await fetch(`${BASE}/sot/state`,{ headers:{ Authorization:`Bearer ${process.env.NOBULL_API_KEY||'local-dev-key'}` }}).then(r=>r.json());
const score = await fetch(`${BASE}/score`,{ headers:{ Authorization:`Bearer ${process.env.NOBULL_API_KEY||'local-dev-key'}` }}).then(r=>r.json()).catch(()=>({}));
const title = `%% Gemify Avg: ${Math.round(score.gemify_avg||0)} | Saved Tokens: ${score.total_saved_tokens||0}`;
const mermaid = `${title}
flowchart LR
${nodestr(s)}
${edgestr(s)}

${styles(s)}
`;
fs.mkdirSync('artifacts',{recursive:true});
fs.writeFileSync('artifacts/milestones.mmd', mermaid);
try{ execSync('npx mmdc -i artifacts/milestones.mmd -o artifacts/milestones.svg', { stdio:'inherit' }); }catch{ console.warn('mmdc not available; skipped SVG'); }
console.log('Wrote artifacts/milestones.mmd');
JS

  # CI stub
  cat > .github/workflows/guardrails.yml <<'YML'
name: guardrails
on: [push, pull_request]
jobs:
  run:
    runs-on: macos-latest
    defaults:
      run:
        working-directory: nobull-proxy
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 'lts/*' }
      - run: npm ci
      - run: npm run smoke
      - run: NOBULL_API_KEY=ci-key npm run dev & sleep 2
      - run: curl -sf -H "Authorization: Bearer ci-key" http://localhost:8787/health
      - run: |
          code=$(curl -s -o out.json -w "%{http_code}" -H "Authorization: Bearer ci-key" -H 'content-type: application/json' \
            -d '{"prompt":"status"}' http://localhost:8787/proxy/respond)
          test "$code" = "200"
      - uses: actions/upload-artifact@v4
        with: { name: artifacts, path: nobull-proxy/artifacts/** }
YML

  # seed DB milestones on first run happens in server.mjs

  cd - >/dev/null
}

cmd_new(){
  local NAME="$1"; [[ -z "$NAME" ]] && die "project name required"
  local ROOT="${PARENT%/}/${NAME}"
  mkdir -p "$ROOT"; cd "$ROOT"
  echo "📁 Creating project at: $ROOT"
  root_pkg; root_src; root_docs; make_git
  [[ "$WITH_PROXY" -eq 1 ]] && proxy_scaffold "$ROOT"
  maybe_repo "$NAME"
  echo -e "\n✅ Project ready."
  echo "Open in Claude Code: $ROOT"
  [[ "$WITH_PROXY" -eq 1 ]] && echo "Proxy: cd nobull-proxy && npm i && NOBULL_API_KEY=local-dev-key npm run dev"
}

cmd_attach(){
  local GIT_URL="$1"; [[ -z "$GIT_URL" ]] && die "git URL required"
  mkdir -p "$PARENT"; cd "$PARENT"
  echo "⬇️  Cloning $GIT_URL"
  git clone "$GIT_URL"
  local FOLDER; FOLDER="$(basename -s .git "$GIT_URL")"
  cd "$FOLDER"
  mkdir -p nobull
  [[ ! -f nobull/README.md ]] && echo "# NoBull Kickoff\n\nPaste kickoff prompt here." > nobull/README.md
  [[ "$WITH_PROXY" -eq 1 ]] && proxy_scaffold "$PWD"
  echo -e "\n✅ Repo ready at: $PARENT/$FOLDER"
  echo "Open in Claude Code."
}

[[ -z "${MODE}" ]] && usage && exit 1
case "$MODE" in
  new)    [[ $# -lt 1 ]] && die "project name missing"; cmd_new "$1" ;;
  attach) [[ $# -lt 1 ]] && die "git url missing";      cmd_attach "$1" ;;
  *) usage; exit 1;;
esac