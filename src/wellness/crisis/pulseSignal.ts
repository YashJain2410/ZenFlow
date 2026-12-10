export interface PulseSample { seconds: number; value: number }

export function estimatePulse(samples: PulseSample[]) {
  if (samples.length < 120) return null;
  const elapsed = samples.at(-1)!.seconds - samples[0].seconds;
  if (elapsed < 7.5 || elapsed / (samples.length - 1) > 0.09) return null;

  // Resample to a uniform grid and remove slow changes in lighting / finger pressure.
  const sampleRate = 25;
  const size = Math.floor(elapsed * sampleRate);
  const data = new Float64Array(size);
  let right = 1;
  for (let i = 0; i < size; i += 1) {
    const time = samples[0].seconds + i / sampleRate;
    while (right < samples.length - 1 && samples[right].seconds < time) right += 1;
    const left = samples[right - 1];
    const next = samples[right];
    const interval = next.seconds - left.seconds;
    if (interval <= 0 || interval > 0.2) return null;
    data[i] = left.value + (next.value - left.value) * ((time - left.seconds) / interval);
  }
  const mean = data.reduce((total, value) => total + value, 0) / size;
  if (mean < 8 || mean > 247) return null;
  const detrended = data.map((value, i) => {
    const left = Math.max(0, i - 13);
    const right = Math.min(size, i + 14);
    let total = 0;
    for (let j = left; j < right; j += 1) total += data[j];
    return (value - total / (right - left)) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (size - 1)));
  });
  const energy = detrended.reduce((total, value) => total + value * value, 0) / size;
  if (energy < 0.012 || energy > 170) return null;

  const bins = Array.from({ length: 151 }, (_, index) => {
    const bpm = index + 40;
    const frequency = bpm * 2 * Math.PI / (60 * sampleRate);
    let sine = 0;
    let cosine = 0;
    detrended.forEach((point, i) => {
      sine += point * Math.sin(frequency * i);
      cosine += point * Math.cos(frequency * i);
    });
    return { bpm, power: sine ** 2 + cosine ** 2 };
  });
  const strongest = bins.reduce((best, bin) => bin.power > best.power ? bin : best);
  const alternate = Math.max(...bins.filter(bin => Math.abs(bin.bpm - strongest.bpm) >= 10).map(bin => bin.power));
  if (strongest.power < alternate * 2.4 || strongest.power < size * size * energy * 0.17) return null;
  if (strongest.bpm === 40 || strongest.bpm === 190) return null;
  return strongest.bpm;
}
