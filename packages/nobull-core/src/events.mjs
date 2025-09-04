let clients = [];
let seq = 0;

export function sseHandler(req, res) {
  res.writeHead(200, {
    'Content-Type':'text/event-stream',
    'Cache-Control':'no-cache',
    'Connection':'keep-alive'
  });
  res.write('\n');
  const id = ++seq;
  clients.push({ id, res });
  req.on('close', () => clients = clients.filter(c => c.id !== id));
}

export function emitEvent(type, data) {
  const payload = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
  clients.forEach(c => c.res.write(payload));
}