import blessed from 'blessed';
import chalk from 'chalk';
import EventSource from 'eventsource';
import fetch from 'node-fetch';

const BASE = process.env.SOT_PROXY_PORT ? `http://localhost:${process.env.SOT_PROXY_PORT}` : 'http://localhost:8787';

const screen = blessed.screen({ smartCSR: true, title: 'LLM Proxy Control Room' });

// Header for Gemify metrics
let summary = { total_requests:0, total_blocked:0, total_tokens:0, total_saved_tokens:0, gemify_avg:0 };
const header = blessed.box({ top:0, left:0, width:'100%', height:3, tags:true, style:{ bg:'black' }});
screen.append(header);

const box = blessed.box({ top:3, left:0, width:'100%', height:'100%-3', tags:true, scrollable:true, keys:true, mouse:true, border:'line' });
screen.append(box);

const legend = `{bold}Legend{/bold}  {green-fg}✔ locked{/green-fg}  {cyan-fg}◷ running{/cyan-fg}  {yellow-fg}! warned{/yellow-fg}  {red-fg}✖ blocked{/red-fg}\n`;
let rows = [];
let state = [];

function pad(s='', n=18) { return (s.length>n ? s.slice(0,n-1)+'…' : s.padEnd(n)); }
function lineFor(m) {
  const sym = m.status==='locked'||m.status==='approved' ? chalk.green('✔')
           : m.status==='running'  ? chalk.cyan('◷')
           : m.status==='warning'  ? chalk.yellow('!')
           : m.status==='blocked'  ? chalk.red('✖')
           : '•';
  return `${sym}  #${String(m.id).padStart(3)}  ${pad(m.key)}  ${m.status}`;
}
function render() { box.setContent(legend + rows.join('\n')); screen.render(); }

// Helper to refresh summary from /score endpoint
async function refreshSummary(){
  try {
    const s = await fetch(`${BASE}/score`, {
      headers: { 'Authorization': `Bearer ${process.env.NOBULL_API_KEY}` }
    }).then(r=>r.json());
    if (s.ok) summary = s;
    const eff = summary.total_tokens ? Math.round((summary.total_saved_tokens/summary.total_tokens)*100) : 0;
    header.setContent(`  {bold}Gemify Avg:{/bold} ${Math.round(summary.gemify_avg)}  |  {bold}Saved Tokens:{/bold} ${summary.total_saved_tokens} (${eff}%)
  {bold}Reqs:{/bold} ${summary.total_requests}  {bold}Blocked:{/bold} ${summary.total_blocked}`);
    screen.render();
  } catch (e) {
    // Ignore errors during refresh
  }
}

async function bootstrap() {
  try {
    const s = await fetch(`${BASE}/sot/state`, {
      headers: { 'Authorization': `Bearer ${process.env.NOBULL_API_KEY}` }
    }).then(r=>r.json());
    state = s.milestones || [];
    rows = state.map(lineFor);
  } catch (e) {
    state = [];
    rows = [`Error connecting to proxy: ${e.message}`];
  }
  render();

  // Start refreshing summary every 2 seconds
  setInterval(refreshSummary, 2000);
  refreshSummary(); // Initial load

  function connect() {
    const es = new EventSource(`${BASE}/events`, { 
      headers: { 'Authorization': `Bearer ${process.env.NOBULL_API_KEY||'local-dev-key'}` }
    });
    es.onopen = () => { rows.unshift(chalk.cyan('◷ events connected')); render(); };
    es.onerror = () => { 
      rows.unshift(chalk.yellow('! events disconnected — retrying...')); 
      render(); 
      es.close(); 
      setTimeout(connect, 1500); 
    };
    es.addEventListener('milestone', (ev) => {
      const msg = JSON.parse(ev.data);
      const ix = state.findIndex(x => x.id === msg.id);
      if (ix >= 0) {
        state[ix] = { ...state[ix], status: msg.status };
        rows[ix] = lineFor(state[ix]);
        render();
      }
    });
    es.addEventListener('proxy', (ev) => {
      const { kind, detail, gemify, badge } = JSON.parse(ev.data);
      rows.unshift(kind === 'PASSED'
        ? chalk.green(`✔ PROXY PASSED  Gemify ${gemify}  ${badge}`)
        : chalk.red(`✖ BLOCKED  ${detail}`));
      if (rows.length > 200) rows.pop();
      render();
      // Refresh summary after proxy events
      setTimeout(refreshSummary, 100);
    });
  }
  connect();
}

screen.key(['q','C-c'], () => process.exit(0));
bootstrap();