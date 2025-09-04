import fs from 'fs';
import fetch from 'node-fetch';

function color(status) {
  if (status === 'locked' || status === 'approved') return '#d1fae5';
  if (status === 'running') return '#e0f2fe';
  if (status === 'blocked') return '#fee2e2';
  if (status === 'warning') return '#fef9c3';
  return '#f3f4f6';
}

const s = await fetch('http://localhost:8787/sot/state').then(r => r.json());
const nodes = s.milestones.map(m => `  M${m.id}["${m.id}. ${m.key}"]:::S${m.id}`).join('\n');
const edges = s.milestones.slice(1).map((m,i) => `  M${i+1}-->M${m.id}`).join('\n');
const styles = s.milestones.map(m => `  class M${m.id} S${m.id};
  classDef S${m.id} fill:${color(m.status)},stroke:#333,stroke-width:1px;`).join('\n');

const mermaid = `flowchart LR
${nodes}
${edges}

${styles}
`;

fs.mkdirSync('artifacts', { recursive: true });
fs.writeFileSync('artifacts/milestones.mmd', mermaid);
console.log('Wrote artifacts/milestones.mmd');
// optional: render to SVG with mmdc if installed