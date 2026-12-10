import { useEffect, useRef, useState } from 'react';
import { Button } from '../components/UI';

export function AudioRecorder({ onSave, maxSeconds = 60 }: { onSave: (blob: Blob) => void; maxSeconds?: number }) {
  const [state, setState] = useState<'ready' | 'requesting' | 'recording'>('ready');
  const [error, setError] = useState('');
  const enabled = useRef(true);
  const active = useRef<{ stream: MediaStream; recorder: MediaRecorder; deadline: number } | null>(null);

  useEffect(() => {
    enabled.current = true;
    return () => {
      enabled.current = false;
      const recording = active.current;
      if (!recording) return;
      window.clearTimeout(recording.deadline);
      recording.recorder.onstop = null;
      recording.stream.getTracks().forEach(track => track.stop());
      active.current = null;
    };
  }, []);

  async function start() {
    setError('');
    setState('requesting');
    let stream: MediaStream | undefined;
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        throw new Error('Microphone recording needs a supported browser and a secure connection.');
      }
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!enabled.current) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      const mic = stream;
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => {
        mic.getTracks().forEach(track => track.stop());
        if (active.current) window.clearTimeout(active.current.deadline);
        active.current = null;
        if (!enabled.current) return;
        const blob = new Blob(chunks, { type: recorder.mimeType || chunks[0]?.type });
        setState('ready');
        if (blob.size) onSave(blob);
        else setError('The recording was empty. Please try again.');
      };
      recorder.onerror = () => {
        chunks.length = 0;
        setError('Recording stopped unexpectedly.');
      };
      recorder.start();
      const deadline = window.setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop();
      }, maxSeconds * 1000);
      active.current = { stream, recorder, deadline };
      setState('recording');
    } catch (cause) {
      stream?.getTracks().forEach(track => track.stop());
      if (!enabled.current) return;
      setState('ready');
      setError(cause instanceof DOMException
        ? 'Microphone input is unavailable. Check your browser permission.'
        : cause instanceof Error ? cause.message : 'Unable to start recording.');
    }
  }

  return (
    <div className="space-y-2">
      <Button variant="outline" disabled={state === 'requesting'}
        onClick={state === 'recording' ? () => {
          const recorder = active.current?.recorder;
          if (recorder?.state === 'recording') recorder.stop();
        } : start}>
        {state === 'recording' ? 'Stop recording' : state === 'requesting' ? 'Waiting for microphone' : 'Record voice'}
      </Button>
      {state === 'recording' && <p role="status" className="text-sm">Recording for up to {maxSeconds} seconds.</p>}
      {error && <p role="alert" className="text-error">{error}</p>}
    </div>
  );
}

export function useMediaUrl(blob?: Blob) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!blob) {
      setUrl('');
      return;
    }
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url;
}
