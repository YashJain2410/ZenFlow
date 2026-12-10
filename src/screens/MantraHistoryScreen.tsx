import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Card } from '../components/UI';
import { useAppContext, useZenFlowAuth } from '../context/AppContext';
import { 
  History, 
  Calendar, 
  Clock, 
  Award, 
  Sparkles, 
  ChevronLeft,
  Loader2,
  Wind
} from 'lucide-react';
import { cn } from '../lib/utils';
import { getMantraStats, getMantraTitle, loadMantraHistory, toHistorySession, type HistorySession } from '../services/mantraHistory';

import { loadCloudPractices } from '../services/wellnessProfile';

export const MantraHistoryScreen = ({ onBack }: { onBack: () => void }) => {
  const { accountId } = useAppContext();
  const { firebaseUser } = useZenFlowAuth();
  const [sessions, setSessions] = useState<HistorySession[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    const request = new AbortController();
    void loadMantraHistory(accountId, firebaseUser, request.signal).then(result => {
      if (request.signal.aborted) return;
      setSessions(result.sessions);
      setIsOffline(result.isOffline);
      setLoading(false);

      if (result.isOffline && firebaseUser) {
        void loadCloudPractices(firebaseUser.uid).then(records => {
          if (request.signal.aborted) return;
          const byId = new Map(result.sessions.map(session => [session.sessionId ?? session._id, session]));
          for (const record of records) {
            if (!byId.has(record.id)) byId.set(record.id, toHistorySession(record));
          }
          setSessions([...byId.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
          setIsOffline(false);
        }).catch(() => { /* Device history is already available. */ });
      }
    });
    return () => request.abort();
  }, [accountId, firebaseUser]);

  const stats = getMantraStats(sessions);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <Loader2 size={32} className="animate-spin text-primary" />
        <p className="text-on-surface-variant font-medium">Loading your journey...</p>
      </div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="space-y-8 pb-10"
    >
      <header className="flex items-center gap-4">
        <button 
          aria-label="Back to mantra practice"
          onClick={onBack}
          className="w-10 h-10 flex items-center justify-center rounded-full bg-surface-variant text-on-surface hover:scale-105 transition-transform"
        >
          <ChevronLeft size={20} />
        </button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-on-surface">Practice History</h1>
          <p className="text-sm text-on-surface-variant">Your journey of peaceful moments</p>
        </div>
      </header>

      {isOffline && <p role="status" className="text-sm text-on-surface-variant">Showing practices saved on this device. Cloud history is unavailable.</p>}
      {sessions.length === 0 ? (
        <Card className="flex flex-col items-center justify-center py-16 px-6 text-center border-dashed border-2 border-primary/20 bg-primary/5">
          <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-6 text-primary">
            <Wind size={32} />
          </div>
          <h3 className="text-xl font-bold text-on-surface mb-2">A fresh beginning</h3>
          <p className="text-sm text-on-surface-variant mb-6 max-w-xs mx-auto leading-relaxed">
            Every journey begins with a single breath. Your practice history will appear here once you complete your first session.
          </p>
          <button 
            onClick={onBack}
            className="px-8 py-3 bg-primary text-white rounded-full font-bold text-sm shadow-md hover:scale-105 transition-transform"
          >
            Start a Session
          </button>
        </Card>
      ) : (
        <>
          {/* Gentle Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card className="p-4 flex flex-col justify-center bg-surface/50 border border-primary/10">
                <div className="flex items-center gap-2 text-on-surface-variant mb-2">
                  <History size={16} className="text-primary" />
                  <span className="text-xs font-bold uppercase tracking-widest">Sessions</span>
                </div>
                <span className="text-2xl font-bold text-on-surface">{stats.totalSessions}</span>
              </Card>
              
              <Card className="p-4 flex flex-col justify-center bg-surface/50 border border-secondary/10">
                <div className="flex items-center gap-2 text-on-surface-variant mb-2">
                  <Clock size={16} className="text-secondary" />
                  <span className="text-xs font-bold uppercase tracking-widest">Minutes</span>
                </div>
                <span className="text-2xl font-bold text-on-surface">{stats.totalMinutes}</span>
              </Card>

              <Card className="p-4 flex flex-col justify-center bg-surface/50 border border-tertiary/10">
                <div className="flex items-center gap-2 text-on-surface-variant mb-2">
                  <Award size={16} className="text-tertiary" />
                  <span className="text-xs font-bold uppercase tracking-widest">Streak</span>
                </div>
                <span className="text-2xl font-bold text-on-surface">
                  {stats.streak} {stats.streak === 1 ? 'day' : 'days'}
                </span>
              </Card>

              <Card className="p-4 flex flex-col justify-center bg-surface/50 border border-accent/10">
                <div className="flex items-center gap-2 text-on-surface-variant mb-2">
                  <Sparkles size={16} className="text-accent" />
                  <span className="text-xs font-bold uppercase tracking-widest">Favorite</span>
                </div>
                <span className="text-sm font-bold text-on-surface truncate">{stats.mostUsedMantra}</span>
              </Card>
            </div>

          {/* Session List */}
          <div className="space-y-4">
            <h3 className="text-lg font-bold text-on-surface px-1">Recent Sessions</h3>
            <div className="space-y-3">
              {sessions.map((session) => {
                const isCompleted = session.status === 'completed';
                const mantraTitle = getMantraTitle(session);
                
                return (
                  <Card key={session._id} className="p-4 flex items-center justify-between border border-border/50 hover:bg-surface-variant/20 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center shrink-0",
                        isCompleted ? "bg-primary/15 text-primary" : "bg-surface-variant text-on-surface-variant"
                      )}>
                        {isCompleted ? <Wind size={20} /> : <Clock size={20} />}
                      </div>
                      <div>
                        <h4 className="font-bold text-on-surface text-sm">{mantraTitle}</h4>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-xs text-on-surface-variant flex items-center gap-1">
                            <Calendar size={12} />
                            {new Date(session.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                          </span>
                          <span className="text-xs text-on-surface-variant/50">•</span>
                          <span className="text-xs text-on-surface-variant flex items-center gap-1">
                            <Clock size={12} />
                            {session.actualDuration >= 60 ? `${Math.floor(session.actualDuration / 60)} min` : `${session.actualDuration} sec`}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2">
                      <span className={cn(
                        "text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-md",
                        isCompleted ? "bg-primary/10 text-primary" : "bg-surface-variant text-on-surface-variant"
                      )}>
                        {isCompleted ? 'Completed' : 'Partial'}
                      </span>
                      {session.moodAfter && (
                        <span className="text-xs text-on-surface-variant italic">
                          Felt {session.moodAfter.toLowerCase()}
                        </span>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        </>
      )}
    </motion.div>
  );
};
