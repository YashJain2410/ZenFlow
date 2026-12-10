import { Router } from 'express';

const router = Router();

router.use(async (req, res) => {
  try {
    const backend = new URL(process.env.PANICANCHOR_API_URL?.trim() || 'http://127.0.0.1:8010');
    const target = new URL(backend.origin);
    // Assign path and query separately so request paths cannot override the configured host.
    const queryIndex = req.url.indexOf('?');
    target.pathname = queryIndex < 0 ? req.url : req.url.slice(0, queryIndex);
    target.search = queryIndex < 0 ? '' : req.url.slice(queryIndex);
    if (!/^\/(?:health|learning|community(?:\/\d+(?:\/report)?)?)$/.test(target.pathname)) {
      res.status(404).json({ detail: 'PanicAnchor API route not found.' });
      return;
    }

    const device = req.get('X-Anchor-Device');
    const body = ['GET', 'HEAD', 'DELETE'].includes(req.method) || req.body === undefined
      ? undefined : JSON.stringify(req.body);
    const reply = await fetch(target, {
      method: req.method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(device ? { 'X-Anchor-Device': device } : {}),
      },
      body,
      redirect: 'manual',
      signal: AbortSignal.timeout(5000),
    });
    if (reply.status >= 300 && reply.status < 400) {
      res.status(502).json({ detail: 'Community service returned an unexpected response.' });
      return;
    }
    res.set('Cache-Control', 'no-store');
    if (reply.status === 204) {
      res.status(204).end();
      return;
    }
    res.status(reply.status).json(await reply.json());
  } catch {
    res.status(503).json({ detail: 'This online feature is currently unavailable.' });
  }
});

export default router;
