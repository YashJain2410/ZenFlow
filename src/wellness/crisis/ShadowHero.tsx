import { useEffect, useState } from 'react';
import { Button, Card } from '../../components/UI';
import { AudioRecorder, useMediaUrl } from '../AudioRecorder';
import { updateDevice, useDeviceData } from '../localData';
import { deleteMedia, getMedia, storeMedia } from '../deviceMedia';

export const shadowRecording = 'shadow-hero-voice';

export function usePersonalVoice(accountId: string) {
  const [recording, setRecording] = useState<Blob>();
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    getMedia(accountId, shadowRecording).then(blob => {
      if (active) setRecording(blob);
    }).catch(() => { if (active) setError('Device recordings could not be opened.'); });
    return () => { active = false; };
  }, [accountId]);
  return { url: useMediaUrl(recording), setRecording, error, setError };
}

export function ShadowHero({ accountId }: { accountId: string }) {
  const { url, setRecording, error, setError } = usePersonalVoice(accountId);
  const [busy, setBusy] = useState(false);
  const autoplay = useDeviceData(accountId, 'shadow-autoplay', false);

  async function change(blob?: Blob) {
    setError('');
    setBusy(true);
    try {
      if (blob) await storeMedia(accountId, shadowRecording, blob);
      else await deleteMedia(accountId, shadowRecording);
      setRecording(blob);
    } catch {
      setError('Could not update your recording on this device.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-5 space-y-3">
      <h2 className="font-bold">Shadow Hero</h2>
      <p className="text-sm">Record a short message in your own calm voice. You can play it in Crisis Mode, including offline.</p>
      <blockquote className="text-sm border-l-2 border-primary pl-3">“Take one gentle breath. Feel the chair beneath you. You can take this one moment at a time.”</blockquote>
      {!busy && <AudioRecorder onSave={blob => void change(blob)} maxSeconds={45} />}
      {url && (
        <div className="space-y-2">
          <audio className="w-full" controls src={url} aria-label="Your saved calm voice" />
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={autoplay} onChange={event => {
              try { updateDevice(accountId, 'shadow-autoplay', false, () => event.target.checked); }
              catch { setError('Could not save this preference.'); }
            }} />
            Start my saved voice when Crisis Mode opens if the browser allows it.
          </label>
          <Button variant="ghost" disabled={busy} onClick={() => void change()}>Remove saved voice</Button>
        </div>
      )}
      {error && <p role="alert" className="text-error">{error}</p>}
    </Card>
  );
}
