/** What the parent page says about his progress. Pure. */
import { factKeys, questionFor, type FactKey, type Settings } from './engine/facts';
import { FAST_MS, localDay, MAX_LEVEL, type FactRecord, type Progress } from './engine/progress';
import type { MathFactsData } from './data';
import { ask } from './hints';

export interface Tricky {
  key: FactKey;
  record: FactRecord;
}

/** Facts missed or answered slowly most often, counting less as their level rises. */
export function trickiest(progress: Progress, settings: Settings, limit = 10): Tricky[] {
  const score = ({ attempts, firstTryCorrect, times, level }: FactRecord) => {
    const trouble = attempts - firstTryCorrect + times.filter((t) => t.ms >= FAST_MS).length * 0.5;
    // The +2 keeps one early slip from outranking a fact he misses again and again.
    return (trouble / (attempts + 2)) * (MAX_LEVEL - level);
  };
  return factKeys(settings)
    .flatMap((key) => {
      const record = progress.facts[key];
      return record && score(record) > 0 ? [{ key, record }] : [];
    })
    .sort((x, y) => score(y.record) - score(x.record))
    .slice(0, limit);
}

export function minutesPlayed(played: MathFactsData['played'], now: Date): { today: number; week: number; total: number } {
  const today = localDay(now);
  const weekStart = localDay(now, -6);
  const sum = (keep: (day: string) => boolean) => {
    const ms = Object.entries(played).reduce((n, [day, t]) => (keep(day) ? n + t : n), 0);
    // Never call a short session zero minutes.
    return ms > 0 ? Math.max(1, Math.round(ms / 60_000)) : 0;
  };
  return { today: sum((d) => d === today), week: sum((d) => d >= weekStart && d <= today), total: sum(() => true) };
}

/** His usual time: the median of the recent ones, in milliseconds. */
export function usualTime(record: FactRecord): number | null {
  const times = record.times.map((t) => t.ms).sort((a, b) => a - b);
  return times.length > 0 ? times[Math.floor(times.length / 2)]! : null;
}

export function describeFact(key: FactKey, record: FactRecord | undefined, now: Date): string {
  const name = ask(questionFor(key));
  if (!record) return `${name}: not seen yet`;
  const parts = [`level ${record.level}`];
  if (record.attempts === 0) parts.push('assumed from the warm-up, not asked yet');
  else parts.push(`${record.firstTryCorrect} of ${record.attempts} right first try`);
  const usual = usualTime(record);
  if (usual !== null) parts.push(`usually ${(usual / 1000).toFixed(1)} seconds`);
  parts.push(record.dueDay <= localDay(now) ? 'due now' : `due ${record.dueDay}`);
  return `${name}: ${parts.join(', ')}`;
}
