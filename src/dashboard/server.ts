import * as fs from 'fs';
import * as path from 'path';
import * as http from 'http';
import express, { Request, Response } from 'express';
import { loadEffectiveHealthPolicy } from '../config/loader.js';
import { loadInspectionLogs, runInspect } from '../cli/inspect.js';
import { buildDashboardHtml } from './html/builder.js';

// ─────────────────────────────────────────────
// Server startup
// ─────────────────────────────────────────────

export function startDashboardServer(port: number, dataDir: string): http.Server {
  const app = express();

  // GET / : Dashboard HTML
  app.get('/', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(buildDashboardHtml());
  });

  // GET /api/data : Contents of dashboard-data.json
  app.get('/api/data', (_req: Request, res: Response) => {
    const dataPath = path.join(dataDir, 'dashboard-data.json');
    if (!fs.existsSync(dataPath)) {
      res.status(404).json({ error: 'dashboard-data.json not found. Run `epunkine inspect` first.' });
      return;
    }
    try {
      const raw = fs.readFileSync(dataPath, 'utf-8');
      const data = JSON.parse(raw);
      res.json(data);
    } catch {
      res.status(500).json({ error: 'Failed to read dashboard-data.json' });
    }
  });

  // GET /api/policy : Contents of health-policy.md
  app.get('/api/policy', (_req: Request, res: Response) => {
    const policy = loadEffectiveHealthPolicy();
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(policy ?? '');
  });

  // GET /api/logs : Returns InspectionLogEntry[]
  app.get('/api/logs', (_req: Request, res: Response) => {
    try {
      const logs = loadInspectionLogs();
      res.json(logs);
    } catch {
      res.status(500).json({ error: 'Failed to load inspection logs' });
    }
  });

  // POST /api/inspect : Runs inspect and streams logs via SSE
  app.post('/api/inspect', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const send = (msg: string) => {
      res.write(`data: ${msg}\n\n`);
    };

    runInspect({ onProgress: send })
      .then(() => {
        send('DONE');
        res.end();
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        send(`ERROR: ${msg}`);
        res.end();
      });
  });

  const server = app.listen(port);
  return server;
}
