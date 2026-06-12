// Local development server that emulates the Vercel serverless runtime for the
// `api/lead-to-notion` function. This lets us run and exercise the handler
// locally without needing the Vercel CLI or a Vercel account/login.
import http from 'node:http';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import handler from '../api/lead-to-notion.js';

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;
const ROUTE = '/api/lead-to-notion';

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  if (url.pathname !== ROUTE) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Not found', hint: `Use ${ROUTE}` }));
    return;
  }

  // Read and JSON-parse the request body, mirroring Vercel's behaviour.
  let raw = '';
  for await (const chunk of req) raw += chunk;
  let body: unknown;
  if (raw) {
    try {
      body = JSON.parse(raw);
    } catch {
      body = raw;
    }
  }

  // Augment the Node req/res objects with the small subset of the Vercel API
  // that the handler relies on (req.body, req.query, res.status, res.json).
  const vreq = req as unknown as VercelRequest;
  vreq.body = body;
  vreq.query = Object.fromEntries(url.searchParams) as VercelRequest['query'];

  const vres = res as unknown as VercelResponse;
  vres.status = (code: number) => {
    res.statusCode = code;
    return vres;
  };
  vres.json = (data: unknown) => {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(data));
    return vres;
  };
  vres.send = (data: unknown) => {
    res.end(typeof data === 'string' ? data : JSON.stringify(data));
    return vres;
  };

  try {
    await handler(vreq, vres);
  } catch (err) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: (err as Error)?.message || 'Server error' }));
  }
});

server.listen(PORT, () => {
  console.log(`Dev server listening at http://localhost:${PORT}${ROUTE}`);
  console.log(`  GET  ${ROUTE}  → health check`);
  console.log(`  POST ${ROUTE}  → submit a lead (forwards to Notion)`);
});
