import 'dotenv/config';
import express, { type ErrorRequestHandler } from 'express';
import path from 'node:path';
import mongoose from 'mongoose';
import mantraRoutes from './src/backend/routes/mantraRoutes';
import anchorRoutes from './src/backend/routes/anchorRoutes';
import geminiRoutes from './src/backend/routes/geminiRoutes';

const app = express();
app.disable('x-powered-by');

const api = express.Router();
api.use(express.json({ limit: '32kb' }));
api.use('/mantra/sessions', mantraRoutes);
api.use('/gemini', geminiRoutes);
api.use('/anchor', anchorRoutes);
api.use((_req, res) => res.status(404).json({ error: 'API route not found' }));

const handleApiError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error.status === 413) res.status(413).json({ error: 'Request body is too large' });
  else if (error.status === 400) res.status(400).json({ error: 'Invalid JSON body' });
  else res.status(500).json({ error: 'Internal server error' });
};
api.use(handleApiError);
app.use('/api', api);

async function startServer() {
  const port = Number(process.env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');

  const mongoUri = process.env.MONGODB_URI?.trim();
  if (mongoUri) {
    mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 })
      .then(() => console.log('Connected to MongoDB'))
      .catch(() => console.error('Could not connect to MongoDB. Mantra sessions remain available locally.'));
  }

  if (process.argv.includes('--dev')) {
    const { createServer } = await import('vite');
    const vite = await createServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const clientPath = path.resolve(__dirname, 'client');
    app.use(express.static(clientPath, {
      setHeaders(res, file) {
        if (file.endsWith('sw.js')) res.set('Cache-Control', 'no-cache');
        if (file.includes(path.sep + 'assets' + path.sep)) res.set('Cache-Control', 'public, max-age=31536000, immutable');
      },
    }));
    app.get('*', (req, res, next) => {
      if (path.extname(req.path) || !req.accepts('html')) return next();
      res.sendFile(path.join(clientPath, 'index.html'));
    });
  }

  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`PanicAnchor listening on http://localhost:${port}`);
  });
  server.on('error', error => {
    console.error('Could not start PanicAnchor:', error.message);
    process.exit(1);
  });
}

startServer().catch(error => {
  console.error('Could not start PanicAnchor:', error.message);
  process.exit(1);
});
