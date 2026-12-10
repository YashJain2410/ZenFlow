import { useState } from 'react';
import { Button } from '../../components/UI';
import type { CheckIn } from './checkinData';

const weatherDescriptions: Record<number, string> = {
  0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog',
  48: 'Fog', 51: 'Drizzle', 53: 'Drizzle', 55: 'Drizzle', 61: 'Rain',
  63: 'Rain', 65: 'Rain', 71: 'Snow', 73: 'Snow', 75: 'Snow', 80: 'Showers',
  81: 'Showers', 82: 'Showers', 95: 'Thunderstorm', 96: 'Thunderstorm', 99: 'Thunderstorm',
};

export function EnvironmentalPanel({ onSave }: { onSave: (data: CheckIn) => void }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function requestConditions() {
    setError('');
    setBusy(true);
    try {
      if (!navigator.geolocation) throw new Error('Location is unavailable.');
      const position = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: false, maximumAge: 600_000, timeout: 8000,
        })
      );
      const params = `latitude=${position.coords.latitude.toFixed(1)}&longitude=${position.coords.longitude.toFixed(1)}`;
      const [air, weather] = await Promise.allSettled([
        readForecast(`https://air-quality-api.open-meteo.com/v1/air-quality?${params}&current=us_aqi`),
        readForecast(`https://api.open-meteo.com/v1/forecast?${params}&current=temperature_2m,weather_code`),
      ]);
      const conditions: CheckIn = {};
      if (air.status === 'fulfilled' && Number.isFinite(air.value.us_aqi)) conditions.aqi = air.value.us_aqi;
      if (weather.status === 'fulfilled' && Number.isFinite(weather.value.temperature_2m)) {
        conditions.temperature = weather.value.temperature_2m;
        conditions.weather = weatherDescriptions[weather.value.weather_code] ?? 'Current conditions';
      }
      if (!Object.keys(conditions).length) throw new Error('Conditions are unavailable.');
      onSave(conditions);
    } catch {
      setError('Could not load local conditions. You can still log them manually.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <p className="text-sm text-on-surface-variant">To load conditions, share your approximate location with Open-Meteo. Only the weather and air-quality results are saved.</p>
      <Button variant="outline" disabled={busy} onClick={requestConditions}>{busy ? 'Loading conditions' : 'Use approximate location'}</Button>
      <p className="text-xs text-on-surface-variant">Weather and air quality by <a className="underline" href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>.</p>
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
    </div>
  );
}

async function readForecast(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error('Forecast service is unavailable');
  const payload: { current: Record<string, number> } = await response.json();
  return payload.current;
}
