import { describe, expect, it } from 'vitest';
import { backupReminder } from './backup';
import { defaultSave, parseSave } from './storage';

const start = new Date('2026-12-24T12:00:00Z');
const after = (days: number) => new Date(start.getTime() + days * 86_400_000);
const save = (eggs: number, lastBackup?: { at: string; eggs: number }) => ({ ...defaultSave(start), creatures: { mossle: eggs }, lastBackup });

describe('backup reminder', () => {
  it('waits until there is something to lose', () => {
    expect(backupReminder(save(0), after(30))).toBeNull();
    expect(backupReminder(save(2), after(2))).toBeNull();
  });
  it('asks for a first backup after 3 days', () => {
    expect(backupReminder(save(2), after(3))).toContain('haven’t saved a backup yet');
  });
  it('asks again after 14 days, if he has played', () => {
    const last = { at: start.toISOString(), eggs: 2 };
    expect(backupReminder(save(5, last), after(13))).toBeNull();
    expect(backupReminder(save(2, last), after(40))).toBeNull();
    expect(backupReminder(save(5, last), after(14))).toBe('The last backup was 14 days ago. He has hatched 3 eggs since.');
  });
  it('ignores a damaged backup note instead of rejecting the save', () => {
    const result = parseSave(JSON.stringify({ ...save(1), lastBackup: 'yesterday' }), start);
    expect(result.status).toBe('loaded');
    expect(result.data.lastBackup).toBeUndefined();
  });
});
