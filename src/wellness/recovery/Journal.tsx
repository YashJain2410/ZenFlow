import { useEffect, useState, type FormEvent } from 'react';
import { Button, Card } from '../../components/UI';
import { AudioRecorder, useMediaUrl } from '../AudioRecorder';
import { getMedia, storeMedia, deleteMedia } from '../deviceMedia';
import { recordActivity } from '../activity';
import { dateKey, updateDevice, useDeviceData } from '../localData';

export const journalArea = 'anchor-journal';
export interface JournalEntry {
  id: string;
  kind: 'panic' | 'daily';
  date: string;
  title: string;
  thoughts: string;
  trigger: string;
  feelings: string;
  helped: string;
  audio: boolean;
  image: boolean;
}
export const emptyJournal: JournalEntry[] = [];
const allowedImages = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

function SavedMedia({ accountId, entry }: { accountId: string; entry: JournalEntry }) {
  const [audio, setAudio] = useState<Blob>();
  const [image, setImage] = useState<Blob>();
  const [error, setError] = useState(false);
  const audioUrl = useMediaUrl(audio);
  const imageUrl = useMediaUrl(image);

  useEffect(() => {
    let active = true;
    Promise.all([
      entry.audio ? getMedia(accountId, entry.id + ':audio') : undefined,
      entry.image ? getMedia(accountId, entry.id + ':image') : undefined,
    ]).then(([voice, picture]) => {
      if (active) {
        setAudio(voice);
        setImage(picture);
        setError((entry.audio && !voice) || (entry.image && !picture));
      }
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [accountId, entry]);

  return (
    <div className="space-y-2">
      {audioUrl && <audio controls className="w-full" aria-label="Diary voice recording" src={audioUrl} />}
      {imageUrl && <img className="max-h-48 rounded-xl object-contain" alt="Diary attachment" src={imageUrl} />}
      {error && <p className="text-sm text-error">An attachment is unavailable on this device.</p>}
    </div>
  );
}

export function Journal({ accountId }: { accountId: string }) {
  const entries = useDeviceData(accountId, journalArea, emptyJournal);
  const [kind, setKind] = useState<JournalEntry['kind']>('panic');
  const [audio, setAudio] = useState<Blob>();
  const [image, setImage] = useState<File>();
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [showId, setShowId] = useState('');
  const [confirmDelete, setConfirmDelete] = useState('');
  const draftAudio = useMediaUrl(audio);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const text = (key: string) => String(data.get(key) ?? '').trim();
    const entry: JournalEntry = {
      id: crypto.randomUUID(), kind, date: dateKey(), title: text('title'), thoughts: text('thoughts'),
      trigger: text('trigger'), feelings: text('feelings'), helped: text('helped'), audio: !!audio, image: !!image,
    };
    setError('');
    setMessage('');
    if (!entry.thoughts && !entry.trigger && !entry.feelings && !entry.helped && !audio && !image) {
      setError('Add a reflection or an attachment first.');
      return;
    }

    setSaving(true);
    const attachments: string[] = [];
    try {
      for (const [name, blob] of [['audio', audio], ['image', image]] as const) {
        if (!blob) continue;
        const key = entry.id + ':' + name;
        await storeMedia(accountId, key, blob);
        attachments.push(key);
      }
      updateDevice(accountId, journalArea, emptyJournal, current => [entry, ...current]);
      recordActivity(accountId, 'journal', entry.id);
      form.reset();
      setAudio(undefined);
      setImage(undefined);
      setMessage('Journal entry saved on this device.');
    } catch {
      await Promise.allSettled(attachments.map(key => deleteMedia(accountId, key)));
      setError('Could not save this entry. Your draft is still here.');
    } finally {
      setSaving(false);
    }
  }

  async function remove(entry: JournalEntry) {
    setError('');
    try {
      updateDevice(accountId, journalArea, emptyJournal, current => current.filter(item => item.id !== entry.id));
      const cleanup = await Promise.allSettled([
        deleteMedia(accountId, entry.id + ':audio'),
        deleteMedia(accountId, entry.id + ':image'),
      ]);
      setConfirmDelete('');
      if (cleanup.some(result => result.status === 'rejected') && (entry.audio || entry.image)) {
        setError('The entry was removed. The browser could not clear all attachment storage.');
      }
    } catch {
      setError('Could not remove the entry.');
    }
  }

  return (
    <Card className="space-y-4">
      <h2 className="text-xl font-bold">Journal</h2>
      <div className="flex gap-2">
        <Button variant={kind === 'panic' ? 'primary' : 'outline'} onClick={() => setKind('panic')}>Panic diary</Button>
        <Button variant={kind === 'daily' ? 'primary' : 'outline'} onClick={() => setKind('daily')}>Daily reflection</Button>
      </div>
      <form className="space-y-3" onSubmit={save}>
        <label className="block text-sm">Entry title
          <input name="title" maxLength={100} className="mt-1 block w-full rounded-lg border border-border bg-background p-2" />
        </label>
        {kind === 'panic' && <label className="block text-sm">What happened just before?
          <input name="trigger" maxLength={300} className="mt-1 block w-full rounded-lg border border-border bg-background p-2" />
        </label>}
        <label className="block text-sm">How did you feel?
          <select name="feelings" className="mt-1 block w-full rounded-lg border border-border bg-background p-2">
            <option value="">Choose a feeling</option>
            {['Steady', 'Hopeful', 'Tense', 'Overwhelmed', 'Low', 'Mixed'].map(feeling => <option key={feeling}>{feeling}</option>)}
          </select>
        </label>
        <label className="block text-sm">{kind === 'panic' ? 'What thoughts came up?' : 'What stood out about today?'}
          <textarea name="thoughts" rows={3} maxLength={4000} className="mt-1 block w-full rounded-lg border border-border bg-background p-2" />
        </label>
        <label className="block text-sm">{kind === 'panic' ? 'What helped you feel steadier?' : 'What would help tomorrow?'}
          <textarea name="helped" rows={2} maxLength={1000} className="mt-1 block w-full rounded-lg border border-border bg-background p-2" />
        </label>
        {kind === 'panic' && (
          <div className="space-y-2">
            <AudioRecorder onSave={setAudio} />
            {draftAudio && <audio controls src={draftAudio} className="w-full" aria-label="Draft voice recording" />}
            {audio && <Button variant="ghost" onClick={() => setAudio(undefined)}>Remove draft voice</Button>}
            <label className="block text-sm">Attach an image
              <input type="file" accept={allowedImages.join(',')} className="block w-full"
                onChange={event => {
                  const file = event.target.files?.[0];
                  if (!file) { setImage(undefined); return; }
                  if (!allowedImages.includes(file.type) || file.size > 8_000_000) {
                    event.target.value = '';
                    setImage(undefined);
                    setError('Choose a PNG, JPEG, WebP, or GIF under 8 MB.');
                  } else {
                    setError('');
                    setImage(file);
                  }
                }} />
            </label>
          </div>
        )}
        <Button type="submit" disabled={saving}>{saving ? 'Saving entry' : 'Save journal entry'}</Button>
      </form>
      {message && <p role="status" className="text-sm">{message}</p>}
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
      {entries.length > 0 && (
        <ul className="space-y-3">
          {entries.map(entry => (
            <li key={entry.id} className="space-y-2 rounded-lg border border-border p-3">
              <button type="button" className="text-left font-bold" aria-expanded={showId === entry.id}
                onClick={() => { setShowId(showId === entry.id ? '' : entry.id); setConfirmDelete(''); }}>
                {entry.title || (entry.kind === 'panic' ? 'Panic diary entry' : 'Daily reflection')} · {entry.date}
              </button>
              {showId === entry.id && (
                <div className="space-y-2 text-sm">
                  {entry.feelings && <p>Feeling: {entry.feelings}</p>}
                  {entry.trigger && <p>What came before: {entry.trigger}</p>}
                  {entry.thoughts && <p className="whitespace-pre-wrap">{entry.thoughts}</p>}
                  {entry.helped && <p className="whitespace-pre-wrap">{entry.helped}</p>}
                  {(entry.audio || entry.image) && <SavedMedia accountId={accountId} entry={entry} />}
                  {confirmDelete === entry.id
                    ? <><Button variant="danger" onClick={() => void remove(entry)}>Delete this entry</Button><Button variant="ghost" onClick={() => setConfirmDelete('')}>Keep entry</Button></>
                    : <Button variant="ghost" onClick={() => setConfirmDelete(entry.id)}>Remove entry</Button>}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
