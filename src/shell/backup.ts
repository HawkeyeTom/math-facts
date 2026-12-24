/** When to remind a parent to save a backup. Pure. */
import type { SaveData } from './storage';

const FIRST_AFTER_DAYS = 3;
const AGAIN_AFTER_DAYS = 14;
const DAY_MS = 86_400_000;

export interface BackupNote {
  /** ISO time. */
  at: string;
  /** Eggs hatched by then, to tell whether anything has happened since. */
  eggs: number;
}

export const eggsHatched = (data: SaveData): number => Object.values(data.creatures).reduce((n, c) => n + c, 0);

/** What to say, or null when there is nothing new worth saving yet. */
export function backupReminder(data: SaveData, now: Date): string | null {
  const eggs = eggsHatched(data);
  if (eggs === 0) return null;
  const daysSince = (iso: string) => Math.floor((now.getTime() - Date.parse(iso)) / DAY_MS);

  const last = data.lastBackup;
  if (!last) {
    return daysSince(data.createdAt) >= FIRST_AFTER_DAYS ? 'You haven’t saved a backup yet. His progress is only on this tablet.' : null;
  }
  const days = daysSince(last.at);
  if (days < AGAIN_AFTER_DAYS || eggs === last.eggs) return null;
  const more = eggs - last.eggs;
  const news = more > 0 ? ` He has hatched ${more} egg${more === 1 ? '' : 's'} since.` : '';
  return `The last backup was ${days} days ago.${news}`;
}
