import { describe, expect, it } from 'vitest';
import { addPlayed, readData, resetData } from './data';
import { DEFAULT_SETTINGS } from './engine/facts';
import { emptyProgress, newRecord } from './engine/progress';
import { describeFact, minutesPlayed, trickiest } from './report';

const now = new Date(2026, 11, 30, 16, 0);

describe('reading saved data', () => {
  it('starts empty, with the default settings', () => {
    const fresh = { progress: emptyProgress(), settings: { ...DEFAULT_SETTINGS, showTimer: false }, played: {} };
    for (const junk of [undefined, null, 5, 'x', [], {}, { progress: 7, settings: [], played: 'no' }]) {
      expect(readData(junk)).toEqual(fresh);
    }
  });
  it('keeps progress from saves made before settings existed', () => {
    const facts = { 'mul:7:8': newRecord(3, now) };
    const data = readData({ progress: { facts, recent: [true], warmedUp: ['mul'] } });
    expect(data.progress).toEqual({ facts, recent: [true], warmedUp: ['mul'], bossesBeaten: [], lastBossDay: '' });
  });
  it('returns good data unchanged', () => {
    const data = readData({
      progress: { ...emptyProgress(), facts: { 'div:7:8': { ...newRecord(2, now), attempts: 3, firstTryCorrect: 2, times: [{ ms: 900, day: '2026-12-29' }] } } },
      settings: { ops: ['mul', 'div'], min: 2, max: 9, roundLength: 16, showTimer: true },
      played: { '2026-12-29': 61000 },
    });
    expect(readData(JSON.parse(JSON.stringify(data)))).toEqual(data);
    expect(data.settings).toEqual({ ops: ['mul', 'div'], min: 2, max: 9, roundLength: 16, showTimer: true });
  });
  it('drops damaged facts and settings that would break the game', () => {
    const good = newRecord(1, now);
    const data = readData({
      progress: { facts: { 'mul:1:2': good, 'pow:2:3': good, 'mul:3:4': 'x', 'mul:5:6': { ...good, level: 99, times: [{ ms: 'a' }] } } },
      settings: { ops: ['pow'], min: 9, max: 10, roundLength: 0 },
      played: { yesterday: 5, '2026-12-30': -4 },
    });
    expect(Object.keys(data.progress.facts)).toEqual(['mul:1:2', 'mul:5:6']);
    expect(data.progress.facts['mul:5:6']).toMatchObject({ level: 0, times: [] });
    expect(data.settings).toEqual({ ...DEFAULT_SETTINGS, showTimer: false });
    expect(data.played).toEqual({});
  });
  it('reset clears progress and time but keeps settings', () => {
    const data = readData({ settings: { ops: ['div'], min: 0, max: 12 }, played: { '2026-12-30': 5 }, progress: { warmedUp: ['div'] } });
    const cleared = resetData(data);
    expect(cleared).toEqual({ progress: emptyProgress(), settings: data.settings, played: {} });
  });
});

describe('minutes played', () => {
  it('adds up today, the last 7 days and everything', () => {
    let played = {};
    for (const day of ['2026-12-01', '2026-12-23', '2026-12-24', '2026-12-30']) {
      for (let i = 0; i < 4; i++) played = addPlayed(played, day, 30_000);
    }
    expect(minutesPlayed(played, now)).toEqual({ today: 2, week: 4, total: 8 });
  });
  it('counts a question left open as one minute at most', () => {
    expect(addPlayed({}, '2026-12-30', 3_600_000)).toEqual({ '2026-12-30': 60_000 });
  });
});

describe('trickiest facts', () => {
  const rec = (attempts: number, right: number, level: number) => ({ ...newRecord(level, now), attempts, firstTryCorrect: right });
  it('puts repeated misses first and leaves out facts with no trouble', () => {
    const facts = { 'mul:7:8': rec(6, 1, 0), 'mul:6:7': rec(1, 0, 0), 'mul:2:3': rec(5, 5, 3), 'mul:8:9': rec(9, 4, 5) };
    const keys = trickiest({ ...emptyProgress(), facts }, DEFAULT_SETTINGS).map((t) => t.key);
    expect(keys).toEqual(['mul:7:8', 'mul:6:7']);
  });
  it('lists 10 at most, only from the facts in play', () => {
    const facts = Object.fromEntries(Array.from({ length: 13 }, (_, i) => [`mul:${Math.min(i, 7)}:${Math.max(i, 7)}`, rec(3, 0, 0)]));
    expect(trickiest({ ...emptyProgress(), facts }, DEFAULT_SETTINGS)).toHaveLength(10);
    expect(trickiest({ ...emptyProgress(), facts }, { ...DEFAULT_SETTINGS, ops: ['div'] })).toHaveLength(0);
  });
  it('describes a fact in words', () => {
    const record = { ...rec(4, 3, 2), times: [1000, 9000, 2400].map((ms) => ({ ms, day: '2026-12-29' })), dueDay: '2026-12-31' };
    expect(describeFact('mul:7:8', record, now)).toBe('7 × 8: level 2, 3 of 4 right first try, usually 2.4 seconds, due 2026-12-31');
    expect(describeFact('mul:7:8', undefined, now)).toBe('7 × 8: not seen yet');
  });
});
