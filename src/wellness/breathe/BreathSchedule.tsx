import { useState } from 'react';
import { Button } from '../../components/UI';
import { readDevice, updateDevice } from '../localData';

const days = [
  ['MO', 'Monday'], ['TU', 'Tuesday'], ['WE', 'Wednesday'], ['TH', 'Thursday'],
  ['FR', 'Friday'], ['SA', 'Saturday'], ['SU', 'Sunday'],
];
const initial = { days: ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'], time: '20:00' };
const hours = Array.from({ length: 12 }, (_, index) => index + 1);
const minutes = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, '0'));

export function BreathSchedule({ accountId }: { accountId: string }) {
  const [schedule, setSchedule] = useState(() => readDevice(accountId, 'breathing-schedule', initial));
  const [message, setMessage] = useState('');
  const [hour24, minute] = schedule.time.split(':');
  const hour = Number(hour24) % 12 || 12;
  const period = Number(hour24) >= 12 ? 'PM' : 'AM';

  function setTime(nextHour: number, nextMinute: string, nextPeriod: string) {
    const hour24 = nextHour % 12 + (nextPeriod === 'PM' ? 12 : 0);
    setSchedule(current => ({ ...current, time: `${String(hour24).padStart(2, '0')}:${nextMinute}` }));
    setMessage('');
  }

  function save() {
    try {
      updateDevice(accountId, 'breathing-schedule', initial, () => schedule);
      setMessage('Schedule saved on this device.');
    } catch { setMessage('Could not save your schedule.'); }
  }

  return (
    <form className="grid content-between gap-12 py-8 text-center" onSubmit={event => { event.preventDefault(); save(); }}>
      <div className="space-y-12">
        <div className="flex flex-wrap justify-center gap-2">
          {days.map(([id, label]) => {
            const selected = schedule.days.includes(id);
            return <button key={id} type="button" aria-label={label} aria-pressed={selected}
              className={`size-10 rounded-full text-sm ${selected ? 'zen-accent' : 'bg-white'}`}
              onClick={() => {
                setMessage('');
                setSchedule(previous => ({ ...previous, days: selected
                  ? previous.days.filter(day => day !== id) : [...previous.days, id] }));
              }}>{label.slice(0, 1)}</button>;
          })}
        </div>
        <fieldset className="flex items-center justify-center gap-2">
          <legend className="sr-only">Practice time</legend>
          <select className="zen-time" aria-label="Hour" value={hour} onChange={event => setTime(Number(event.target.value), minute, period)}>
            {hours.map(value => <option key={value} value={value}>{value}</option>)}
          </select>
          <span className="text-2xl font-semibold" aria-hidden="true">:</span>
          <select className="zen-time" aria-label="Minute" value={minute} onChange={event => setTime(hour, event.target.value, period)}>
            {minutes.map(value => <option key={value}>{value}</option>)}
          </select>
          <select className="zen-time" aria-label="AM or PM" value={period} onChange={event => setTime(hour, minute, event.target.value)}>
            <option>AM</option><option>PM</option>
          </select>
        </fieldset>
      </div>
      <div className="space-y-3">
        <Button type="submit" disabled={!schedule.days.length || !schedule.time} className="mx-auto min-w-40">Save</Button>
        {message && <p role="status" className="zen-label">{message}</p>}
      </div>
    </form>
  );
}
