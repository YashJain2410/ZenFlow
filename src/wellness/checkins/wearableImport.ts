import { dateKey } from '../localData';
import type { CheckIn } from './checkinData';

export type WearableDay = Pick<CheckIn, 'sleepHours' | 'restingBpm' | 'hrvMs'> & { date: string };

const ranges = { sleepHours: [0, 24], restingBpm: [30, 230], hrvMs: [1, 500] } as const;
const maximumRows = 3660;

function addRecord(records: Map<string, WearableDay>, item: Partial<WearableDay>) {
  if (typeof item.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(item.date)) return;
  const date = new Date(item.date + 'T12:00:00');
  if (Number.isNaN(date.getTime()) || dateKey(date) !== item.date) return;
  const day = records.get(item.date) ?? { date: item.date };
  let hasValue = false;
  for (const field of Object.keys(ranges) as (keyof typeof ranges)[]) {
    const value = item[field];
    const [min, max] = ranges[field];
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) continue;
    day[field] = Math.round(value * 10) / 10;
    hasValue = true;
  }
  if (hasValue) records.set(item.date, day);
}

function parseDelimited(text: string) {
  const lines = text.trim().replace(/^\uFEFF/, '').split(/\r?\n/);
  const [head, ...rows] = lines;
  const fields = head.split(',').map(field => field.trim());
  if (!fields.includes('date') || !Object.keys(ranges).some(field => fields.includes(field))) {
    throw new Error('Expected CSV columns date, sleepHours, restingBpm, and hrvMs.');
  }
  return rows.slice(0, maximumRows).map(row => {
    const cells = row.split(',');
    return Object.fromEntries(fields.map((key, i) => {
      const value = cells[i]?.trim();
      return [key, key === 'date' ? value : value ? Number(value) : undefined];
    })) as Partial<WearableDay>;
  });
}

function parseAppleHealth(text: string) {
  // Export records are treated as data. Do not resolve a document type or entities.
  const records = new Map<string, { pulse: number[]; hrv: number[]; asleep: Array<[number, number]> }>();
  const xmlDate = (value: string) => Date.parse(value.replace(' ', 'T').replace(' ', '').replace(/([+-]\d\d)(\d\d)$/, '$1:$2'));

  for (const match of text.matchAll(/<Record\b[^>]*>/g)) {
    const fields: Record<string, string> = {};
    for (const pair of match[0].matchAll(/\b(type|unit|value|startDate|endDate)="([^"]*)"/g)) fields[pair[1]] = pair[2];
    const { type, unit, value, startDate, endDate } = fields;
    const isSleep = type === 'HKCategoryTypeIdentifierSleepAnalysis' && /^HKCategoryValueSleepAnalysisAsleep/.test(value);
    if (!isSleep && type !== 'HKQuantityTypeIdentifierRestingHeartRate' && type !== 'HKQuantityTypeIdentifierHeartRateVariabilitySDNN') continue;
    const start = xmlDate(startDate ?? '');
    const end = xmlDate(endDate ?? '');
    if (!Number.isFinite(start) || (isSleep && (!Number.isFinite(end) || end <= start || end - start > 24 * 3600000))) continue;
    const date = (isSleep ? endDate : startDate).slice(0, 10);
    const bucket = records.get(date) ?? { pulse: [], hrv: [], asleep: [] };
    if (isSleep) bucket.asleep.push([start, end]);
    else if (type === 'HKQuantityTypeIdentifierRestingHeartRate' && unit === 'count/min' && Number(value) >= 30 && Number(value) <= 230) {
      bucket.pulse.push(Number(value));
    } else if (type === 'HKQuantityTypeIdentifierHeartRateVariabilitySDNN' && unit === 'ms' && Number(value) >= 1 && Number(value) <= 500) {
      bucket.hrv.push(Number(value));
    }
    records.set(date, bucket);
  }

  const mean = (data: number[]) => data.length ? data.reduce((sum, value) => sum + value, 0) / data.length : undefined;
  return Array.from(records, ([date, data]) => {
    let previous = 0;
    let asleepMs = 0;
    for (const [start, end] of data.asleep.sort((a, b) => a[0] - b[0])) {
      asleepMs += Math.max(0, end - Math.max(previous, start));
      previous = Math.max(previous, end);
    }
    return { date, sleepHours: asleepMs ? Math.min(24, asleepMs / 3600000) : undefined, restingBpm: mean(data.pulse), hrvMs: mean(data.hrv) };
  });
}

export function parseWearables(text: string): WearableDay[] {
  const source = text.trim();
  const records = new Map<string, WearableDay>();
  let rows: Partial<WearableDay>[];
  if (source.startsWith('<')) rows = parseAppleHealth(source);
  else if (source.startsWith('{') || source.startsWith('[')) {
    const parsed = JSON.parse(source);
    rows = Array.isArray(parsed) ? parsed : parsed.days;
    if (!Array.isArray(rows)) throw new Error('Expected a wearable file containing a days array.');
  } else rows = parseDelimited(source);

  for (const row of rows.slice(-maximumRows)) {
    if (row && typeof row === 'object') addRecord(records, row);
  }
  if (!records.size) throw new Error('No supported sleep, resting heart rate, or HRV records were found.');
  return [...records.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export function mergeWearables(previous: Record<string, CheckIn>, rows: WearableDay[]) {
  const next = { ...previous };
  for (const { date, ...metrics } of rows) next[date] = { ...metrics, ...next[date] };
  return next;
}
