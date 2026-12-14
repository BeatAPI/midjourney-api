#!/usr/bin/env node
import http from 'node:http';

const PORT = Number(process.env.PORT || 8788);

const server = http.createServer((req, res) => {
  if (req.method !== 'POST' || req.url !== '/webhooks/midjourney') {
    res.writeHead(404).end('Not found');
    return;
  }
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    try {
      const payload = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      const task = payload.data ?? payload;
      const urls = (task.output?.media ?? []).map((m) => m.url).filter(Boolean);
      console.log(
        JSON.stringify({
          receivedAt: new Date().toISOString(),
          taskId: task.id,
          status: task.status,
          images: urls,
          followUps: task.output?.data?.follow_ups ?? [],
        }),
      );
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ ok: true }));
    } catch (err) {
      res.writeHead(400, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: String(err) }));
    }
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Midjourney webhook receiver listening on http://127.0.0.1:${PORT}/webhooks/midjourney`);
});
