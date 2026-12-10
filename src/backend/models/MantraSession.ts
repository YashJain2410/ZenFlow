import mongoose, { Document, Schema } from 'mongoose';
import { SESSION_STATUSES, type SessionStatus } from '../../types/mantraSession';

export interface IMantraSession extends Document {
  userId: string;
  sessionId?: string;
  mantraId: string;
  customMantra?: string;
  duration: number; // Requested duration in seconds
  actualDuration: number; // Actual completed duration in seconds
  status: SessionStatus;
  moodBefore?: string;
  moodAfter?: string;
  reflection?: string;
  audioMode: string;
  createdAt: Date;
  completedAt?: Date;
}

const mantraSessionSchema = new Schema<IMantraSession>({
  userId: { 
    type: String, 
    required: true, 
    index: true 
  },
  sessionId: { type: String, maxlength: 128 },
  mantraId: { 
    type: String, 
    required: true 
  },
  customMantra: { 
    type: String, 
    trim: true,
    maxlength: 500
  },
  duration: { 
    type: Number, 
    required: true,
    min: 0,
    max: 86400 // Up to 24 hours
  },
  actualDuration: { 
    type: Number, 
    default: 0,
    min: 0
  },
  status: { 
    type: String, 
    enum: SESSION_STATUSES,
    required: true 
  },
  moodBefore: { 
    type: String,
    trim: true,
    maxlength: 100
  },
  moodAfter: { 
    type: String,
    trim: true,
    maxlength: 100
  },
  reflection: { 
    type: String, 
    trim: true,
    maxlength: 2000 // Reasonable length limit
  },
  audioMode: { 
    type: String,
    default: 'silent',
    maxlength: 50
  },
  completedAt: { 
    type: Date 
  }
}, {
  timestamps: true,
  optimisticConcurrency: true,
  bufferCommands: false
});

mantraSessionSchema.index(
  { userId: 1, sessionId: 1 },
  { unique: true, partialFilterExpression: { sessionId: { $type: 'string' } } }
);

// Indexes for performance
// Querying a user's recent sessions
mantraSessionSchema.index({ userId: 1, createdAt: -1 });
// Querying statistics for a specific mantra
mantraSessionSchema.index({ userId: 1, mantraId: 1 });

export const MantraSession = mongoose.model<IMantraSession>('MantraSession', mantraSessionSchema);
