import { useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Wind } from 'lucide-react';
import { Button, Card } from '../../components/UI';
import { formatTime } from '../../lib/formatTime';
import { cn } from '../../lib/utils';
import type { AmbientTrackId, MantraSessionRecord, MantraSessionResult } from '../../types/mantraSession';

const feelings = ['Much calmer', 'A little calmer', 'About the same', 'Still unsettled'] as const;
type Feeling = typeof feelings[number];

interface MantraCompletionProps {
  result: MantraSessionResult;
  audioMode: AmbientTrackId;
  onSave: (session: MantraSessionRecord) => void;
  onRelief: () => void;
}

export function MantraCompletion({ result, audioMode, onSave, onRelief }: MantraCompletionProps) {
  const [feeling, setFeeling] = useState<Feeling | null>(null);
  const [reflection, setReflection] = useState('');
  const [saveError, setSaveError] = useState('');

  function save() {
    try {
      onSave({
        id: result.sessionId, mantraId: result.mantraId,
        mantraTitle: result.mantraTitle, mantraText: result.mantraText,
        durationSeconds: result.actualDurationSeconds,
        targetDurationSeconds: result.plannedDurationSeconds,
        status: result.interrupted ? 'interrupted' : 'completed',
        repetitionCount: result.repetitionCount, completedAt: result.completedAt,
        audioMode,
        ...(feeling ? { feelingAfter: feeling } : {}),
        ...(reflection.trim() ? { reflection: reflection.trim() } : {}),
      });
    } catch {
      setSaveError('Could not save this practice to your browser. Please try again.');
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.35 }}
      className="space-y-6 pt-2"
    >
      {/* Completion Hero */}
      <div className="text-center space-y-3">
        <div className="w-16 h-16 rounded-full bg-primary/20 text-primary flex items-center justify-center mx-auto shadow-lg shadow-primary/20">
          <CheckCircle2 size={36} />
        </div>
        <h2 className="text-2xl md:text-3xl font-bold font-headline text-on-surface">
          {result.interrupted ? 'Practice Ended Early' : 'Your Practice is Complete'}
        </h2>
        <p className="text-xs md:text-sm text-on-surface-variant max-w-sm mx-auto">
          {result.interrupted
            ? 'You can stop anytime. Choose whatever feels most comfortable right now. You can save this practice below.'
            : 'Take a quiet moment to absorb the stillness and inner harmony created by this sacred chant.'
          }
        </p>
      </div>

      {/* Practice Summary Pill */}
      <Card className="p-4 bg-surface/70 border-border/60 flex items-center justify-around text-center">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">Mantra</p>
          <p className="text-sm font-bold text-on-surface">{result.mantraTitle}</p>
        </div>
        <div className="h-8 w-px bg-border/50" />
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">Time</p>
          <p className="text-sm font-bold text-on-surface">
            {formatTime(result.actualDurationSeconds)}
          </p>
        </div>
        {result.repetitionCount > 0 && (
          <>
            <div className="h-8 w-px bg-border/50" />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">Chants</p>
              <p className="text-sm font-bold text-primary">{result.repetitionCount}</p>
            </div>
          </>
        )}
      </Card>

      {/* Emotional Check-In */}
      <div className="space-y-3">
        <label className="block text-sm font-bold text-on-surface">
          How do you feel now?
        </label>

        <div className="grid grid-cols-2 gap-2.5">
          {feelings.map((opt) => {
            const isSelected = feeling === opt;
            return (
              <button
                key={opt}
                onClick={() => setFeeling(opt)}
                className={cn(
                  "p-3 rounded-xl border text-sm font-semibold transition-all text-left flex items-center justify-between",
                  isSelected
                    ? "bg-primary text-white border-primary shadow-sm"
                    : "bg-card border-border/60 text-on-surface hover:border-primary/40"
                )}
              >
                <span>{opt}</span>
                {isSelected && <CheckCircle2 size={16} />}
              </button>
            );
        })}
      </div>
    </div>

    {/* Short Reflection Input */}
    <div className="space-y-1.5">
      <label className="block text-xs font-bold text-on-surface uppercase tracking-wider">
        Personal Reflection (Optional)
      </label>
      <textarea
        aria-label="Personal reflection" value={reflection}
        onChange={(e) => setReflection(e.target.value)}
        placeholder="Any sensations, insights, or thoughts you'd like to remember..."
        maxLength={240}
        rows={3}
        className="w-full px-4 py-3 rounded-xl bg-surface border border-border focus:border-primary focus:ring-1 focus:ring-primary outline-none text-sm text-on-surface resize-none leading-relaxed"
      />
    </div>

    {/* Save & Finish Button */}
    <div className="pt-2 space-y-3">
      <Button
        variant="primary"
        size="lg"
        className="w-full py-4 font-bold rounded-2xl shadow-md shadow-primary/20 flex items-center justify-center gap-2"
        onClick={save}

      >
        <span>Save &amp; Return</span>
      </Button>

      {saveError && <p role="alert" className="text-sm text-error">{saveError}</p>}

      {(feeling === 'Still unsettled' || result.interrupted) && (
        <button
          type="button"
          onClick={onRelief}
          className="w-full text-center text-xs font-semibold text-primary hover:text-primary/80 py-2 flex items-center justify-center gap-1.5"
        >
          <Wind size={14} />
          <span>I still need immediate calming relief</span>
        </button>
      )}
    </div>
  </motion.div>
  );
}
