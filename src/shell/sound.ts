/**
 * Sound effects synthesized with Web Audio: no audio files to download.
 *
 * Browsers (Chrome and Safari included) only allow audio after a user gesture,
 * so the context is created and resumed on the first tap anywhere.
 */

export type SoundName = 'tap' | 'correct' | 'gentle' | 'fanfare' | 'comeback' | 'crack' | 'hatch' | 'rare' | 'boss';

export interface SoundService {
  /** `semitones` raises the pitch, so a streak can climb. */
  play(name: SoundName, semitones?: number): void;
  readonly muted: boolean;
  setMuted(muted: boolean): void;
  /** True once the browser has let audio start. */
  readonly unlocked: boolean;
}

type Note = { freq: number; start: number; dur: number; type?: OscillatorType; gain?: number };

const SOUNDS: Record<SoundName, Note[]> = {
  tap: [{ freq: 660, start: 0, dur: 0.05, type: 'triangle', gain: 0.15 }],
  correct: [
    { freq: 784, start: 0, dur: 0.1, type: 'triangle' },
    { freq: 1047, start: 0.08, dur: 0.16, type: 'triangle' },
  ],
  // Neutral, not a buzzer: a soft low two-note "hm".
  gentle: [
    { freq: 392, start: 0, dur: 0.12, type: 'sine', gain: 0.2 },
    { freq: 349, start: 0.1, dur: 0.16, type: 'sine', gain: 0.2 },
  ],
  fanfare: [
    { freq: 523, start: 0, dur: 0.12, type: 'triangle' },
    { freq: 659, start: 0.12, dur: 0.12, type: 'triangle' },
    { freq: 784, start: 0.24, dur: 0.12, type: 'triangle' },
    { freq: 1047, start: 0.36, dur: 0.3, type: 'triangle' },
  ],
  comeback: [
    { freq: 523, start: 0, dur: 0.1, type: 'triangle' },
    { freq: 784, start: 0.09, dur: 0.1, type: 'triangle' },
    { freq: 1319, start: 0.18, dur: 0.25, type: 'triangle' },
  ],
  crack: [
    { freq: 1500, start: 0, dur: 0.03, type: 'square', gain: 0.08 },
    { freq: 900, start: 0.04, dur: 0.04, type: 'square', gain: 0.08 },
  ],
  hatch: [
    { freq: 392, start: 0, dur: 0.1, type: 'triangle' },
    { freq: 523, start: 0.1, dur: 0.1, type: 'triangle' },
    { freq: 659, start: 0.2, dur: 0.1, type: 'triangle' },
    { freq: 784, start: 0.3, dur: 0.1, type: 'triangle' },
    { freq: 1047, start: 0.4, dur: 0.35, type: 'triangle' },
    { freq: 1319, start: 0.4, dur: 0.35, type: 'sine', gain: 0.15 },
  ],
  rare: [
    { freq: 523, start: 0, dur: 0.12, type: 'triangle' },
    { freq: 659, start: 0.1, dur: 0.12, type: 'triangle' },
    { freq: 880, start: 0.2, dur: 0.12, type: 'triangle' },
    { freq: 1175, start: 0.3, dur: 0.12, type: 'triangle' },
    { freq: 1568, start: 0.4, dur: 0.5, type: 'triangle' },
    { freq: 1976, start: 0.5, dur: 0.5, type: 'sine', gain: 0.15 },
  ],
  boss: [
    { freq: 196, start: 0, dur: 0.18, type: 'triangle' },
    { freq: 233, start: 0.2, dur: 0.18, type: 'triangle' },
    { freq: 294, start: 0.4, dur: 0.35, type: 'triangle' },
  ],
};

export function createSound(initialMuted: boolean, onMutedChange: (muted: boolean) => void): SoundService {
  let ctx: AudioContext | null = null;
  let muted = initialMuted;
  let unlocked = false;

  function getContext(): AudioContext | null {
    if (ctx) return ctx;
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    return ctx;
  }

  function unlock(): void {
    const c = getContext();
    if (!c) return;
    if (c.state === 'suspended') void c.resume();
    // A silent buffer makes older iOS Safari actually start the context.
    const buffer = c.createBuffer(1, 1, 22050);
    const src = c.createBufferSource();
    src.buffer = buffer;
    src.connect(c.destination);
    src.start(0);
    unlocked = true;
    window.removeEventListener('pointerdown', unlock, true);
    window.removeEventListener('touchend', unlock, true);
  }
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('touchend', unlock, true);

  return {
    play(name, semitones = 0) {
      if (muted) return;
      const c = getContext();
      if (!c || c.state !== 'running') return;
      const t0 = c.currentTime + 0.01;
      for (const note of SOUNDS[name]) {
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = note.type ?? 'sine';
        osc.frequency.value = note.freq * 2 ** (semitones / 12);
        const peak = note.gain ?? 0.25;
        const start = t0 + note.start;
        const end = start + note.dur;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(peak, start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, end);
        osc.connect(gain).connect(c.destination);
        osc.start(start);
        osc.stop(end + 0.02);
      }
    },
    get muted() {
      return muted;
    },
    setMuted(next) {
      muted = next;
      onMutedChange(next);
    },
    get unlocked() {
      return unlocked;
    },
  };
}
