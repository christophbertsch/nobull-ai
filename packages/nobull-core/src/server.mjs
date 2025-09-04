import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import express from 'express';
import cors from 'cors';
import fetch from 'node-fetch';
import Database from 'better-sqlite3';
import { enforceEvidence } from './evidenceGate.mjs';
import { Schemas } from './schemas.mjs';
import { sseHandler, emitEvent } from './events.mjs';
import { fileURLToPath } from 'url';
import { callLLM } from './adapters/llm.mjs';
import { scoreGemify, recordMetric, badgeFor, readSummary } from './metrics.mjs';

const API_KEY = process.env.NOBULL_API_KEY || 'local-dev-key';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

fs.mkdirSync(path.join(root, 'artifacts'), { recursive: true });
fs.mkdirSync(path.join(root, 'screenshots'), { recursive: true });
fs.mkdirSync(path.join(root, 'tmp'), { recursive: true });

const db = new Database(path.join(root, 'sot.db'));
db.exec(fs.readFileSync(path.join(__dirname, 'db', 'schema.sql'), 'utf8'));

const buckets = new Map();
function rateLimit(windowMs = 5000, max = 5) {
  return (req,res,next)=>{
    const key = req.ip+':'+req.path;
    const now = Date.now();
    const arr = (buckets.get(key)||[]).filter(t=>now-t<windowMs);
    arr.push(now); buckets.set(key, arr);
    if (arr.length>max) return res.status(429).json({ok:false,reason:'rate'});
    next();
  }
}

function requireAuth(req, res, next) {
  const token = req.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (token !== API_KEY) return res.status(401).json({ ok:false, reason:'unauthorized' });
  next();
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '512kb' }));
app.use('/proxy/respond', rateLimit(5000, 4));

// Seed milestones on first run if empty
const count = db.prepare('SELECT COUNT(*) c FROM milestone').get().c;
if (count === 0) {
  const miles = Array.from({ length: 10 }, (_, i) => ({
    id: i + 1,
    key: ['build-baseline','pptr-smoke','api-health','ui-analyze-e2e','clone-repo','transform','visual-diff','commit','docs','done'][i] || `m${i+1}`,
    desc: 'auto-seeded'
  }));
  const ins = db.prepare('INSERT INTO milestone (id,key,desc,status) VALUES (?,?,?,?)');
  db.transaction(() => miles.forEach(m => ins.run(m.id, m.key, m.desc, 'pending')))();
  console.log('Seeded milestones 1..10');
}

app.get('/health', (_req, res) => {
  res.json({ ok: true, version: 'proxy-1.0.0', ts: Date.now() });
});

app.get('/events', requireAuth, sseHandler);

app.get('/sot/state', requireAuth, (_req, res) => {
  const rows = db.prepare('SELECT id,key,desc,status,approved_at,approver FROM milestone ORDER BY id').all();
  res.json({ ok: true, milestones: rows });
});

app.get('/sot/next', requireAuth, (req, res) => {
  const from = Number(req.query.from ?? 0);
  const row = db.prepare(
    'SELECT id,key,desc,status FROM milestone WHERE id > ? AND status IN ("pending","proposed","warning","blocked") ORDER BY id LIMIT 1'
  ).get(from);
  res.json({ ok: true, next: row || null });
});

app.post('/sot/propose', requireAuth, async (req, res) => {
  const { milestoneId, claim, evidence } = req.body;
  if (!milestoneId || !claim || !Array.isArray(evidence)) return res.status(400).json({ ok: false, reason: 'bad request' });

  try {
    await enforceEvidence({ message: '', claims: [{ id: 'c', text: claim, evidence }] }, Schemas);
  } catch (e) {
    emitEvent('milestone', { id: milestoneId, status: 'blocked' });
    return res.status(400).json({ ok: false, reason: e.message });
  }

  const now = Date.now();
  const getV = db.prepare('SELECT COALESCE(MAX(version),0) v FROM truth WHERE milestone_id=?').get(milestoneId).v || 0;
  const version = getV + 1;

  const ins = db.prepare('INSERT INTO truth (milestone_id,version,claim,evidence_json,created_at) VALUES (?,?,?,?,?)');
  const result = ins.run(milestoneId, version, claim, JSON.stringify(evidence), now);

  const upd = db.prepare('UPDATE milestone SET status="proposed" WHERE id=? AND status IN ("pending","blocked","warning")');
  upd.run(milestoneId);

  emitEvent('milestone', { id: milestoneId, status: 'proposed' });
  res.json({ ok: true, truthId: result.lastInsertRowid, version });
});

app.post('/sot/approve', requireAuth, (req, res) => {
  const { milestoneId, approver, lock } = req.body;
  const st = lock ? 'locked' : 'approved';
  db.prepare('UPDATE milestone SET status=?, approved_at=?, approver=? WHERE id=?')
    .run(st, Date.now(), approver || 'unknown', milestoneId);
  emitEvent('milestone', { id: milestoneId, status: st });
  res.json({ ok: true });
});

app.post('/sot/backtrack', requireAuth, (req, res) => {
  const { milestoneId, reason } = req.body;
  const ms = db.prepare('SELECT status FROM milestone WHERE id=?').get(milestoneId);
  if (!ms) return res.status(404).json({ ok: false, reason: 'unknown milestone' });
  if (ms.status !== 'locked') return res.status(400).json({ ok: false, reason: 'not locked' });

  const v = db.prepare('SELECT MAX(version) v FROM truth WHERE milestone_id=?').get(milestoneId).v;
  db.prepare('INSERT INTO lineage (milestone_id,from_version,to_version,reason,created_at) VALUES (?,?,?,?,?)')
    .run(milestoneId, v, null, reason || 'backtrack', Date.now());
  db.prepare('UPDATE milestone SET status="pending" WHERE id=?').run(milestoneId);
  emitEvent('milestone', { id: milestoneId, status: 'pending' });
  // naive dependents: any id greater than this becomes 'warning'
  db.prepare('UPDATE milestone SET status="warning" WHERE id>? AND status IN ("approved","locked","proposed")').run(milestoneId);
  const deps = db.prepare('SELECT id FROM milestone WHERE id>?').all(milestoneId);
  deps.forEach(d => emitEvent('milestone', { id: d.id, status: 'warning' }));

  res.json({ ok: true, heads_up: `Milestone ${milestoneId} reopened` });
});

// Frontend API endpoints
app.get('/score', requireAuth, (_req, res) => {
  res.json({ ok: true, ...readSummary() });
});

app.get('/milestones', requireAuth, (_req, res) => {
  // Return milestones from existing table, map to expected format
  const rows = db.prepare('SELECT * FROM milestone ORDER BY id DESC').all();
  const milestones = rows.map(row => ({
    id: row.id,
    title: row.key || row.desc || `Milestone ${row.id}`,
    description: row.desc,
    source_of_truth: '',
    status: row.status,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  }));
  res.json(milestones);
});

app.post('/milestones', requireAuth, (req, res) => {
  const { title, description } = req.body;
  
  const result = db.prepare(`
    INSERT INTO milestone (key, desc, status)
    VALUES (?, ?, ?)
  `).run(title, description || title, 'pending');
  
  const row = db.prepare('SELECT * FROM milestone WHERE id = ?').get(result.lastInsertRowid);
  const milestone = {
    id: row.id,
    title: row.key,
    description: row.desc,
    source_of_truth: '',
    status: row.status,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
  res.json(milestone);
});

app.put('/milestones/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  
  db.prepare('UPDATE milestone SET status = ? WHERE id = ?').run(status, id);
  const row = db.prepare('SELECT * FROM milestone WHERE id = ?').get(id);
  const milestone = {
    id: row.id,
    title: row.key,
    description: row.desc,
    source_of_truth: '',
    status: row.status,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
  res.json(milestone);
});

app.post('/llm', requireAuth, async (req, res) => {
  try {
    const payload = await callLLM(req.body.prompt || '');
    const enriched = await enforceEvidence(payload, Schemas);
    emitEvent('proxy', { kind: 'PASSED', claims: enriched.claims.length });
    res.json({ ok: true, ...enriched });
  } catch (e) {
    emitEvent('proxy', { kind: 'BLOCKED_UNPROVEN', detail: e.message });
    res.status(412).json({ ok: false, reason: 'Unproven content blocked', detail: e.message });
  }
});

// Get recent Q&A pairs from metrics
app.get('/qa-history', requireAuth, (_req, res) => {
  try {
    // Get recent metric events with actual Q&A content
    const recentQA = db.prepare(`
      SELECT 
        id,
        ts,
        route,
        github_username,
        user_prompt,
        ai_response,
        tok_baseline,
        tok_used,
        saved_tokens,
        proven_claims,
        total_claims,
        blocked_412,
        latency_ms,
        gemify
      FROM metric_event 
      WHERE route = '/proxy/respond'
      ORDER BY ts DESC 
      LIMIT 50
    `).all();

    // Transform to Q&A format with readable previews
    const qaData = recentQA.map(event => {
      const truncateText = (text, maxLength = 120) => {
        if (!text) return null;
        return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
      };

      return {
        id: event.id,
        timestamp: new Date(event.ts).toISOString(),
        github_username: event.github_username || null,
        question_preview: event.user_prompt ? 
          truncateText(event.user_prompt, 120) : 
          `AI request processed (${event.tok_used} tokens)`,
        answer_preview: event.blocked_412 ? 
          'Request blocked - insufficient evidence' : 
          (event.ai_response ? 
            truncateText(event.ai_response, 150) : 
            `Evidence-validated response (${event.proven_claims}/${event.total_claims} claims proven)`),
        status: event.blocked_412 ? 'blocked' : 'validated',
        gemify_score: Math.round(event.gemify),
        tokens_saved: event.saved_tokens,
        latency_ms: event.latency_ms,
        badge: event.gemify >= 92 ? '💎' : 
               event.gemify >= 85 ? '🥇' : 
               event.gemify >= 75 ? '🥈' : 
               event.gemify >= 60 ? '🥉' : '🔴'
      };
    });

    res.json({ ok: true, qa_history: qaData });
  } catch (error) {
    console.error('Failed to fetch Q&A history:', error);
    res.status(500).json({ ok: false, reason: 'Database error' });
  }
});

// naive token estimates; replace with provider usage if available
function estimateTokens(str=''){ return Math.ceil((str.length || 0) / 4); } // ~4 chars/token

// The LLM "bullshit firewall"
app.post('/proxy/respond', requireAuth, async (req, res) => {
  const t0 = Date.now();
  try {
    const userPrompt = String(req.body.prompt || '');
    const githubUsername = String(req.body.github_username || req.get('x-github-username') || '');
    // Baseline: include all truths vs only needed ones
    // For demo, pretend baseline is 4000, used is based on prompt size
    const tok_baseline = 4000; 
    const tok_used = estimateTokens(userPrompt);

    const payload = await callLLM(userPrompt);
    const enriched = await enforceEvidence(payload, Schemas);

    const proven_claims = enriched.claims.length;
    const total_claims = enriched.claims.length;
    const blocked_412 = 0;
    const latency_ms = Date.now() - t0;
    const referenced_locked_truths = proven_claims; // demo heuristic
    const needed_locked_truths = proven_claims;

    const { gemify, saved_tokens } = scoreGemify({
      tok_baseline, tok_used, proven_claims, total_claims,
      blocked_412, latency_ms, referenced_locked_truths, needed_locked_truths
    });

    recordMetric({
      route:'/proxy/respond', 
      github_username: githubUsername || null,
      user_prompt: userPrompt.substring(0, 500), // Limit to 500 chars
      ai_response: enriched.message?.substring(0, 1000) || null, // Limit to 1000 chars
      tok_baseline, tok_used, saved_tokens,
      proven_claims, total_claims, blocked_412, latency_ms,
      referenced_locked_truths, needed_locked_truths, gemify
    });

    emitEvent('proxy', { kind: 'PASSED', claims: proven_claims, gemify, saved_tokens, badge: badgeFor(gemify) });
    res.json({ ok: true, gemify, badge: badgeFor(gemify), saved_tokens, ...enriched });
  } catch (e) {
    const tok_baseline = 4000;
    const tok_used = estimateTokens(String(req.body.prompt || ''));
    const latency_ms = Date.now() - t0;

    const { gemify, saved_tokens } = scoreGemify({
      tok_baseline, tok_used, proven_claims:0, total_claims:0,
      blocked_412:1, latency_ms, referenced_locked_truths:0, needed_locked_truths:0
    });
    recordMetric({
      route:'/proxy/respond', 
      github_username: String(req.body.github_username || req.get('x-github-username') || '') || null,
      user_prompt: String(req.body.prompt || '').substring(0, 500), // Limit to 500 chars
      ai_response: null, // No response when blocked
      tok_baseline, tok_used, saved_tokens,
      proven_claims:0, total_claims:0, blocked_412:1, latency_ms,
      referenced_locked_truths:0, needed_locked_truths:0, gemify
    });

    emitEvent('proxy', { kind: 'BLOCKED_UNPROVEN', detail: e.message, gemify: 0, badge: '🔴 Needs Proof' });
    res.status(412).json({ ok: false, reason: 'Unproven content blocked', detail: e.message });
  }
});

function shutdown(sig) {
  console.log(`\n${sig} received, shutting down...`);
  try { db.close(); } catch {}
  process.exit(0);
}
process.on('SIGINT', ()=>shutdown('SIGINT'));
process.on('SIGTERM', ()=>shutdown('SIGTERM'));

const PORT = process.env.SOT_PROXY_PORT || 8787;
app.listen(PORT, () => {
  console.log(`\nLLM Bullshit-Catcher Proxy up on :${PORT}`);
  console.log(`Events: http://localhost:${PORT}/events`);
  console.log(`State : http://localhost:${PORT}/sot/state\n`);
  console.log(`Auth  : Bearer ${API_KEY}\n`);
});