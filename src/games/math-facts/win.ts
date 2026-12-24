/** One specific, true, good thing to say at the end of a round, whatever the score. */
import { bossName, isBossBeaten, type Boss } from './engine/boss';
import { questionFor, tierOf, type FactKey } from './engine/facts';
import { FAST_MS, type Progress } from './engine/progress';
import type { Turn } from './engine/round';
import { ask } from './hints';

const fact = (key: FactKey) => ask(questionFor(key));
const seconds = (ms: number) => Math.max(1, Math.round(ms / 1000));
const plural = (n: number) => `${n} second${n === 1 ? '' : 's'}`;

export function winFor(turns: Turn[], before: Progress, today: string, boss: Boss | null = null): string {
  if (boss && isBossBeaten(turns)) {
    const right = turns.filter((t) => t.outcome === 'first').length;
    return `You beat the boss of ${bossName(boss)}! ${right} of ${turns.length} right on the first try.`;
  }
  const comeback = turns.find((t) => t.comeback && t.outcome === 'first');
  if (comeback) return `Comeback! ${fact(comeback.key)} was tricky, and then you got it.`;

  const faster = biggestSpeedup(turns, before, today);
  if (faster) return faster;

  const first = turns.filter((t) => t.outcome === 'first');
  const hardest = (bucket: Turn['bucket']) =>
    first.filter((t) => t.bucket === bucket).sort((x, y) => tierOf(y.key) - tierOf(x.key))[0];
  const learning = hardest('learning');
  if (learning) return `You got ${fact(learning.key)}, and that’s one you’re still learning.`;
  const fresh = hardest('new');
  if (fresh) return `You got ${fact(fresh.key)} the very first time you saw it here.`;

  const quick = first.filter((t) => t.ms < FAST_MS).sort((x, y) => x.ms - y.ms)[0];
  if (quick) return `You got ${fact(quick.key)} in ${plural(seconds(quick.ms))}.`;
  if (first.length > 0) return `You worked out ${fact(first[first.length - 1]!.key)} on your first try.`;

  const second = turns.find((t) => t.outcome === 'second');
  if (second) return `You stuck with ${fact(second.key)} and figured it out.`;
  return `You practiced ${new Set(turns.map((t) => t.key)).size} tricky facts and finished the whole round.`;
}

/** Compares only with his own time on an earlier day. */
function biggestSpeedup(turns: Turn[], before: Progress, today: string): string | null {
  let best: { key: FactKey; now: number; then: number; day: string } | null = null;
  for (const t of turns) {
    if (t.outcome !== 'first' || t.comeback) continue;
    const old = (before.facts[t.key]?.times ?? []).filter((x) => x.day < today).pop();
    if (!old) continue;
    const [now, then] = [seconds(t.ms), seconds(old.ms)];
    if (then > now && (!best || then - now > best.then - best.now)) best = { key: t.key, now, then, day: old.day };
  }
  return best && `You got ${fact(best.key)} in ${plural(best.now)}. ${when(best.day, today)} it took ${best.then}.`;
}

function when(day: string, today: string): string {
  const days = Math.round((Date.parse(today) - Date.parse(day)) / 86_400_000);
  if (days <= 1) return 'Yesterday';
  if (days < 7) return 'A few days ago';
  if (days < 14) return 'Last week';
  return 'Before';
}
