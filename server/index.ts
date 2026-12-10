/**
 * Grove — app wiring. `npm start` → http://localhost:4747/lms
 */
// First: the project's .env fills in what the environment does not set, before anything reads it.
import './env';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import cookieParser from 'cookie-parser';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import './db';
import { GroveError } from './events';
import { treesRouter } from './routes/trees';
import { instructorRouter } from './routes/instructor';
import { exportRouter } from './routes/export';
import { aiRouter } from './ai';
import { checkClaude } from './claude';
import { helpRouter } from './help';
import { agentRouter, handoffRouter } from './handoff';
import { ltiRouter } from './lti';
import { lmsRouter } from './lms';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' })); // LTI launches arrive as form posts
app.use(cookieParser());

// Loaded on its own so a problem in the demo data can never stop the server from starting.
try {
  const { seedIfEmpty } = await import('./seed');
  seedIfEmpty();
} catch (err) {
  console.error('[grove] could not plant the demo course:', err);
}

// Routers carry their own full paths (/api/…, /lti/…, /lms/…, /agent/…).
app.use(treesRouter);
app.use(instructorRouter);
app.use(exportRouter);
app.use(ltiRouter);
app.use(lmsRouter);
app.use(agentRouter);

// The built web app, with a fallback so client-side routes (/sheet/…, /orchard/…) survive a reload.
const here = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(here, '..', 'dist', 'web');
const indexHtml = path.join(webDir, 'index.html');
const hasWeb = existsSync(indexHtml);
const SERVER_PREFIXES = ['/api', '/lti', '/lms', '/agent'];
const isServerPath = (p: string) => SERVER_PREFIXES.some((x) => p === x || p.startsWith(x + '/'));

if (hasWeb) app.use(express.static(webDir, { index: false }));
app.use((req: Request, res: Response, next: NextFunction) => {
  if (req.method !== 'GET' || isServerPath(req.path)) return next();
  if (hasWeb) {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(indexHtml);
    return;
  }
  res
    .status(200)
    .type('html')
    .send(
      '<!doctype html><meta charset="utf-8"><title>Grove</title>' +
        '<body style="font-family: Georgia, serif; max-width: 34rem; margin: 4rem auto; line-height: 1.5">' +
        '<p>Grove is running, but the web app has not been built yet.</p>' +
        '<p>Run <code>npm start</code> (builds, then serves here), or <code>npm run dev</code> and open ' +
        '<a href="http://localhost:5173/">localhost:5173</a>. The mock LMS is at <a href="/lms">/lms</a>.</p></body>',
    );
});

app.use(aiRouter);
app.use(helpRouter);
app.use(handoffRouter);

// Nothing matched.
app.use((req: Request, res: Response) => {
  res.status(404).json({ error: `There is nothing at ${req.method} ${req.path}.` });
});

// Errors: GroveError → its status and a plain sentence; anything else → 500.
app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) return next(err);
  const e = err as { status?: unknown; statusCode?: unknown; message?: unknown; type?: unknown } | null;
  if (err instanceof GroveError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  const status = Number(e?.status ?? e?.statusCode);
  if (Number.isInteger(status) && status >= 400 && status < 500) {
    const message =
      e?.type === 'entity.too.large' ? 'That was too much to save in one go.'
      : e?.type === 'entity.parse.failed' ? 'That request could not be read.'
      : typeof e?.message === 'string' && e.message ? e.message : 'That request could not be handled.';
    res.status(status).json({ error: message });
    return;
  }
  console.error('[grove] unexpected error:', err);
  res.status(500).json({ error: typeof e?.message === 'string' && e.message ? `Something went wrong: ${e.message}` : 'Something went wrong.' });
});

const port = Number(process.env.GROVE_PORT ?? 4747);
app.listen(port, () => {
  console.log(`Grove is up. Open http://localhost:${port}/lms and pick a person.`);
  // Which agent answers, said once and truthfully: Claude, or the built-in offline one and why (a key the API
  // refuses is found here, not silently every time a student asks).
  void checkClaude().then((line) => console.log(line));
});

export { app };
