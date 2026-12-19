import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { handleChat, MAX_BODY_BYTES } from '../lib/chat.mjs';
import { securityHeaders, normalizeHtml } from '../lib/security-headers.mjs';

const port = Number(process.env.PORT || 3000);
const server = createServer(async (req, res) => {
  try {
    const origin = `http://localhost:${port}`;
    const url = new URL(req.url, origin);
    if (url.pathname === '/api/chat') {
      let size = 0;
      const chunks = [];
      for await (const chunk of req) {
        size += chunk.length;
        if (size > MAX_BODY_BYTES) { res.writeHead(413, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Your conversation is too long.' })); return; }
        chunks.push(chunk);
      }
      const controller = new AbortController();
      res.on('close', () => { if (!res.writableEnded) controller.abort(); });
      const request = new Request(new URL(req.url, `http://${req.headers.host}`), {
        method: req.method, headers: req.headers, signal: controller.signal,
        ...(!['GET', 'HEAD'].includes(req.method) ? { body: Buffer.concat(chunks) } : {})
      });
      const result = await handleChat(request, { ip: req.socket.remoteAddress, local: true });
      res.writeHead(result.status, Object.fromEntries(result.headers));
      res.end(await result.text());
      return;
    }
    // Explicit allowlist: never serve .env, server source, or arbitrary paths.
    const files = { '/': ['index.html', 'text/html; charset=utf-8'], '/index.html': ['index.html', 'text/html; charset=utf-8'], '/resume.pdf': ['Parth_Belwal_AI_Engineer.pdf', 'application/pdf'] };
    const file = files[url.pathname];
    if (!file || !['GET', 'HEAD'].includes(req.method)) { res.writeHead(404); res.end('Not found'); return; }
    const source = await readFile(new URL('../index.html', import.meta.url), 'utf8');
    const data = file[0] === 'index.html' ? normalizeHtml(source) : await readFile(new URL(`../${file[0]}`, import.meta.url));
    res.writeHead(200, { ...securityHeaders(source, { production: false }), 'Content-Type': file[1], 'Cache-Control': 'no-store' });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch { res.writeHead(500); res.end('Unable to complete the request.'); }
});
server.listen(port, '127.0.0.1', () => console.log(`Profile: http://localhost:${port} (loopback only)`));
