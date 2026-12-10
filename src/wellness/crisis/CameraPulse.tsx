import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/UI';
import { estimatePulse, type PulseSample } from './pulseSignal';

export function CameraPulse({ onReading }: { onReading: (value: number | null) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const camera = useRef<MediaStream>(undefined);
  const generation = useRef(0);
  const [running, setRunning] = useState(false);
  const [estimate, setEstimate] = useState<number | null>(null);
  const [status, setStatus] = useState('');

  function stop() {
    generation.current += 1;
    camera.current?.getTracks().forEach(track => track.stop());
    camera.current = undefined;
    setRunning(false);
  }

  useEffect(() => () => {
    generation.current += 1;
    camera.current?.getTracks().forEach(track => track.stop());
  }, []);

  async function start() {
    const run = ++generation.current;
    setRunning(true);
    setEstimate(null);
    setStatus('Waiting for camera');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 320 }, frameRate: { ideal: 30 } },
      });
      if (generation.current !== run || !video.current) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      camera.current = stream;
      const element = video.current;
      element.srcObject = stream;
      await element.play();

      const track = stream.getVideoTracks()[0];
      track.addEventListener('ended', () => {
        if (generation.current !== run) return;
        stop();
        onReading(null);
        setStatus('The camera stopped. You can continue with breathing or grounding.');
      }, { once: true });
      const capabilities = track.getCapabilities?.() as MediaTrackCapabilities & { torch?: boolean };
      if (capabilities?.torch) {
        await track.applyConstraints({ advanced: [{ torch: true } as MediaTrackConstraintSet] }).catch(() => {});
      }

      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 16;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('Camera sampling is unavailable.');
      const samples: PulseSample[] = [];
      let lastFrame = -1;
      let lastReport = 0;
      let previous: number | null = null;

      function frame(now: number) {
        if (generation.current !== run || !ctx) return;
        if (now - lastFrame >= 28 && element.readyState >= 2) {
          lastFrame = now;
          ctx.drawImage(element, 0, 0, 16, 16);
          const rgba = ctx.getImageData(0, 0, 16, 16).data;
          let red = 0;
          let green = 0;
          let blue = 0;
          for (let i = 0; i < rgba.length; i += 4) {
            red += rgba[i];
            green += rgba[i + 1];
            blue += rgba[i + 2];
          }
          if (red > green * 1.15 && red > blue * 1.15 && red / 256 > 45) {
            samples.push({ seconds: now / 1000, value: green / 256 });
            while (samples[0] && samples[0].seconds < now / 1000 - 10) samples.shift();
          } else {
            samples.length = 0;
            previous = null;
          }
          if (now - lastReport > 1600) {
            lastReport = now;
            const reading = estimatePulse(samples);
            const stable = reading !== null && previous !== null && Math.abs(reading - previous) <= 5;
            const value = stable ? Math.round((reading + previous!) / 2) : null;
            setEstimate(value);
            onReading(value);
            setStatus(stable ? 'Signal stable' : 'Lightly cover the rear lens and hold still.');
            previous = reading;
          }
        }
        requestAnimationFrame(frame);
      }
      setStatus('Lightly cover the rear lens and hold still.');
      requestAnimationFrame(frame);
    } catch {
      if (generation.current !== run) return;
      stop();
      setStatus('Camera unavailable. You can continue with breathing or grounding.');
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm">Optional camera pulse estimate at rest. Readings can be inaccurate and cannot tell you whether you need help. Camera frames stay on this device.</p>
      <video ref={video} muted playsInline className="sr-only" aria-hidden="true" />
      <Button variant="outline" onClick={running ? stop : start}>{running ? 'Stop camera' : 'Start camera'}</Button>
      {running && estimate !== null && <output className="block text-xl font-bold">About {estimate} BPM</output>}
      {status && <p role="status" className="text-sm">{status}</p>}
    </div>
  );
}
