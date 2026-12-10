import type { Response } from 'express';
import { isObjectIdOrHexString } from 'mongoose';
import { MantraSession } from '../models/MantraSession';
import type { AuthRequest } from '../middleware/auth';
import { SESSION_STATUSES } from '../../types/mantraSession';

const MAX_DURATION = 86400;

class InvalidSession extends Error {}

function optionalText(value: unknown, field: string, maxLength: number) {
  if (value === undefined) return;
  if (typeof value !== 'string' || value.length > maxLength) {
    throw new InvalidSession(`${field} must be text up to ${maxLength} characters`);
  }
  return value.replace(/\0/g, '').trim();
}

function durationInSeconds(value: unknown, field: string) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > MAX_DURATION) {
    throw new InvalidSession(`${field} must be between 0 and ${MAX_DURATION} seconds`);
  }
  return value;
}

function sessionStatus(value: unknown) {
  const status = SESSION_STATUSES.find(candidate => candidate === value);
  if (!status) throw new InvalidSession('Invalid session status');
  return status;
}

function readSessionChanges(body: Record<string, unknown>) {
  return {
    actualDuration: body.actualDuration === undefined ? undefined : durationInSeconds(body.actualDuration, 'actualDuration'),
    status: body.status === undefined ? undefined : sessionStatus(body.status),
    moodAfter: optionalText(body.moodAfter, 'moodAfter', 100),
    reflection: optionalText(body.reflection, 'reflection', 2000),
  };
}

function handleError(res: Response, error: unknown) {
  if (error instanceof InvalidSession) {
    res.status(400).json({ error: error.message });
  } else if (error instanceof Error && error.name === 'ValidationError') {
    res.status(400).json({ error: 'Invalid session data' });
  } else if (error instanceof Error && error.name === 'VersionError') {
    res.status(409).json({ error: 'Session changed. Reload it and retry.' });
  } else {
    console.error('Mantra session database operation failed', error instanceof Error ? error.name : '');
    res.status(503).json({ error: 'Mantra session storage is temporarily unavailable' });
  }
}

export async function createSession(req: AuthRequest, res: Response) {
  try {
    const body = req.body ?? {};
    const { id: userId } = req.user;
    const sessionId = optionalText(body.sessionId, 'sessionId', 128);
    const mantraId = optionalText(body.mantraId, 'mantraId', 128);
    if (!mantraId) throw new InvalidSession('mantraId is required');

    const changes = readSessionChanges(body);
    const status = sessionStatus(changes.status);
    const timestamp = body.createdAt === undefined ? new Date()
      : typeof body.createdAt === 'string' ? new Date(body.createdAt) : null;
    if (!timestamp || !Number.isFinite(timestamp.getTime())) {
      throw new InvalidSession('createdAt must be a valid date');
    }
    const data = {
      ...changes,
      status,
      userId,
      sessionId,
      mantraId,
      customMantra: optionalText(body.customMantra, 'customMantra', 500),
      duration: durationInSeconds(body.duration, 'duration'),
      audioMode: optionalText(body.audioMode, 'audioMode', 50) || 'silent',
      createdAt: timestamp,
      updatedAt: new Date(),
      completedAt: status === 'completed' ? timestamp : undefined,
    };

    if (sessionId) {
      const ownerAndSession = { userId, sessionId };
      try {
        const result = await MantraSession.findOneAndUpdate(ownerAndSession, { $setOnInsert: data }, {
          upsert: true, new: true, includeResultMetadata: true, runValidators: true,
          timestamps: false,
        });
        res.status(result.lastErrorObject?.updatedExisting ? 200 : 201).json(result.value);
      } catch (error) {
        if (!(error instanceof Error) || !('code' in error) || error.code !== 11000) throw error;
        const existing = await MantraSession.findOne(ownerAndSession).lean();
        if (!existing) throw error;
        res.json(existing);
      }
      return;
    }

    res.status(201).json(await MantraSession.create(data));
  } catch (error) {
    handleError(res, error);
  }
}

function paginationValue(value: unknown, fallback: number, min: number, max: number) {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) throw new InvalidSession('Invalid pagination');
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) throw new InvalidSession('Invalid pagination');
  return parsed;
}

export async function getSessions(req: AuthRequest, res: Response) {
  try {
    const limit = paginationValue(req.query.limit, 20, 1, 100);
    const skip = paginationValue(req.query.skip, 0, 0, Number.MAX_SAFE_INTEGER);
    const filter = { userId: req.user.id };
    const [sessions, total] = await Promise.all([
      MantraSession.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
      MantraSession.countDocuments(filter),
    ]);
    res.json({ sessions, pagination: { total, limit, skip } });
  } catch (error) {
    handleError(res, error);
  }
}

async function findOwnedSession(req: AuthRequest, res: Response) {
  const { id } = req.params;
  if (!isObjectIdOrHexString(id)) throw new InvalidSession('Invalid session ID');
  const session = await MantraSession.findOne({ _id: id, userId: req.user.id });
  if (!session) res.status(404).json({ error: 'Session not found' });
  return session;
}

export async function getSessionById(req: AuthRequest, res: Response) {
  try {
    const session = await findOwnedSession(req, res);
    if (session) res.json(session);
  } catch (error) {
    handleError(res, error);
  }
}

export async function updateSession(req: AuthRequest, res: Response) {
  try {
    const changes = readSessionChanges(req.body ?? {});
    const session = await findOwnedSession(req, res);
    if (!session) return;
    for (const [field, value] of Object.entries(changes)) {
      if (value !== undefined) session.set(field, value);
    }
    if (changes.status === 'completed') session.completedAt ??= new Date();
    else if (changes.status) session.completedAt = undefined;
    res.json(await session.save());
  } catch (error) {
    handleError(res, error);
  }
}
