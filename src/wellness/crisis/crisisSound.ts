export function createCrisisSound(kind: 'rain' | 'pulse', bpm: number | null) {
  const context = new AudioContext();
  const gain = context.createGain();
  gain.gain.value = 0.04;
  gain.connect(context.destination);

  if (kind === 'rain') {
    const buffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1300;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(filter).connect(gain);
    source.start();
  } else {
    const beat = () => {
      if (context.state !== 'running') return;
      const time = context.currentTime;
      const tone = context.createOscillator();
      const envelope = context.createGain();
      tone.frequency.value = 98;
      envelope.gain.setValueAtTime(0, time);
      envelope.gain.linearRampToValueAtTime(1, time + 0.04);
      envelope.gain.exponentialRampToValueAtTime(0.001, time + 0.25);
      tone.connect(envelope).connect(gain);
      tone.start();
      tone.stop(time + 0.26);
    };
    const timer = window.setInterval(beat, 60000 / (bpm ?? 65));
    context.addEventListener('statechange', () => { if (context.state === 'closed') window.clearInterval(timer); });
  }
  void context.resume().catch(() => {});
  return () => { void context.close(); };
}
