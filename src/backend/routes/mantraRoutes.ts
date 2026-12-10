import { Router } from 'express';
import mongoose from 'mongoose';
import { MantraSession } from '../models/MantraSession';
import { requireAuth, type AuthRequest } from '../middleware/auth';
import { 
  createSession, 
  getSessions, 
  getSessionById, 
  updateSession 
} from '../controllers/mantraController';

const router = Router();

// Apply authentication middleware to all mantra routes
router.use(requireAuth);

router.use(async (_req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({ error: 'Mantra session storage is unavailable' });
    return;
  }
  try {
    await MantraSession.init();
    next();
  } catch {
    res.status(503).json({ error: 'Could not initialize mantra session storage' });
  }
});

for (const [method, path, handler] of [
  ['post', '/', createSession],
  ['get', '/', getSessions],
  ['get', '/:id', getSessionById],
  ['patch', '/:id', updateSession],
] as const) {
  router[method](path, (req, res) => handler(req as AuthRequest, res));
}

export default router;
