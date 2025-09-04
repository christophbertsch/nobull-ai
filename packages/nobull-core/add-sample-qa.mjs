// Quick script to add sample Q&A data for testing
import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const db = new Database(path.join(__dirname, 'sot.db'));

const sampleQAs = [
  {
    user_prompt: "What is evidence-based AI and how does it improve response quality compared to traditional AI systems?",
    ai_response: "Evidence-based AI is a methodology that requires all AI-generated claims to be backed by verifiable proof sources. Unlike traditional AI systems that may hallucinate or produce unsubstantiated content, evidence-based AI validates every assertion through structured evidence validation including artifacts, citations, and real-time verification. This approach significantly improves response quality by ensuring factual accuracy, reducing hallucinations, and providing transparent reasoning paths that users can audit and trust.",
    blocked_412: 0,
    gemify: 94.2,
    proven_claims: 3,
    total_claims: 3
  },
  {
    user_prompt: "How does the Gemify scoring system work and what metrics contribute to the final score?",
    ai_response: "The Gemify scoring system evaluates AI responses across five key dimensions: Evidence Coverage (30% weight), Token Efficiency (25%), Proof Latency (20%), Truth Reuse (20%), and Hallucination Prevention (5%). Scores range from 0-100%, with Diamond tier (92%+) representing exceptional evidence coverage, Gold (85%+) for strong backing, Silver (75%+) for good support, and Bronze (60%+) for basic proof. Responses below 60% or with insufficient evidence are blocked.",
    blocked_412: 0,
    gemify: 87.5,
    proven_claims: 2,
    total_claims: 2
  },
  {
    user_prompt: "Can you explain quantum computing without proper evidence?",
    ai_response: null,
    blocked_412: 1,
    gemify: 0,
    proven_claims: 0,
    total_claims: 0
  }
];

const ins = db.prepare(`
  INSERT INTO metric_event
  (ts, route, user_prompt, ai_response, tok_baseline, tok_used, saved_tokens, proven_claims, total_claims, blocked_412,
   latency_ms, referenced_locked_truths, needed_locked_truths, gemify)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

console.log('Adding sample Q&A data...');

sampleQAs.forEach((qa, index) => {
  const ts = Date.now() - (index * 300000); // Spread over last 15 minutes
  const tok_used = qa.user_prompt ? Math.ceil(qa.user_prompt.length / 4) : 5;
  const saved_tokens = qa.blocked_412 ? 0 : 4000 - tok_used;
  
  ins.run(
    ts,
    '/proxy/respond',
    qa.user_prompt,
    qa.ai_response,
    4000,
    tok_used,
    saved_tokens,
    qa.proven_claims,
    qa.total_claims,
    qa.blocked_412,
    Math.floor(Math.random() * 2000) + 500, // Random latency 500-2500ms
    qa.proven_claims,
    qa.proven_claims,
    qa.gemify
  );
});

console.log('Sample Q&A data added successfully!');
console.log('You can now see real conversation logs in the frontend.');

db.close();