import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const db = new Database(path.join(__dirname, '..', 'sot.db'));

function clamp(x, lo=0, hi=1){ return Math.max(lo, Math.min(hi, x)); }

export function scoreGemify({
  tok_baseline, tok_used, proven_claims, total_claims,
  blocked_412, latency_ms, referenced_locked_truths, needed_locked_truths
}) {
  const saved_tokens = Math.max(tok_baseline - tok_used, 0);
  const EvidenceCoverage = (total_claims ? proven_claims/total_claims : 1);
  const HallucinationRate = blocked_412 ? 1 : 0;
  const ProofLatencyScore = clamp(1 - (latency_ms/5000));
  const ReuseSoT = (needed_locked_truths ? referenced_locked_truths/needed_locked_truths : 1);
  const SavedTokenRatio = (tok_baseline ? saved_tokens/tok_baseline : 0);

  let gem = 100 * (
    0.30*EvidenceCoverage +
    0.25*SavedTokenRatio +
    0.20*ProofLatencyScore +
    0.20*ReuseSoT +
    0.05*(1 - HallucinationRate)
  );

  if (blocked_412) gem = 0;
  if (EvidenceCoverage < 1 && total_claims > 0) gem = Math.min(gem, 60);
  return { gemify: Math.round(gem * 10) / 10, saved_tokens };
}

export function badgeFor(score){
  if (score >= 92) return '💎 Diamond';
  if (score >= 85) return '🥇 Gold';
  if (score >= 75) return '🥈 Silver';
  if (score >= 60) return '🥉 Bronze';
  return '🔴 Needs Proof';
}

export function recordMetric(row){
  const ins = db.prepare(`
    INSERT INTO metric_event
    (ts,route,github_username,user_prompt,ai_response,tok_baseline,tok_used,saved_tokens,proven_claims,total_claims,blocked_412,
     latency_ms,referenced_locked_truths,needed_locked_truths,gemify)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
  `);
  ins.run(
    Date.now(), row.route, row.github_username || null, row.user_prompt || null, row.ai_response || null, 
    row.tok_baseline, row.tok_used, row.saved_tokens,
    row.proven_claims, row.total_claims, row.blocked_412 ? 1 : 0, row.latency_ms,
    row.referenced_locked_truths, row.needed_locked_truths, row.gemify
  );

  const up = db.prepare(`
    UPDATE metric_summary
      SET total_requests = total_requests + 1,
          total_blocked  = total_blocked  + ?,
          total_tokens   = total_tokens   + ?,
          total_saved_tokens = total_saved_tokens + ?,
          gemify_avg = (
            (gemify_avg * (total_requests)) + ?
          ) / (total_requests + 1)
      WHERE id = 1
  `);
  up.run(row.blocked_412 ? 1 : 0, row.tok_used, row.saved_tokens, row.gemify);
}

export function readSummary(){
  return db.prepare('SELECT * FROM metric_summary WHERE id=1').get();
}