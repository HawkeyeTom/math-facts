/**
 * The seam between the shell and a game. Deliberately small: math facts now,
 * hangman later. Not a general plugin system.
 */
import type { SoundService } from '../shell/sound';

export interface GameServices {
  sound: SoundService;
  /** One of the player's own creatures to star in a game, or an egg before any have hatched. */
  companion(): { name: string; svg: string };
  /** What the Back button at the top does from here. Until this is called, it goes home. */
  onBack(action: () => void): void;
  /** Read this game's saved data (undefined on first play). */
  loadData<T>(): T | undefined;
  /** Replace this game's saved data. */
  saveData<T>(data: T): void;
}

/** One finished round that earns an egg. The shell hatches it, whatever the score. */
export interface RoundResult {
  /** One specific good thing to tell the player. */
  win: string;
  /** A golden egg holds a scarcer creature. */
  goldenEgg: boolean;
}

export interface GameModule {
  id: string;
  title: string;
  /**
   * Render into `root`. Call `finish` once, when a round ends,
   * or with null if the player stops early.
   * Returns a cleanup function the shell calls when leaving the game.
   */
  mount(root: HTMLElement, services: GameServices, finish: (result: RoundResult | null) => void): () => void;
  /** Add this game's progress and settings to the parent page, if it has any. */
  renderParent?(root: HTMLElement, services: GameServices): void;
  /** Saved data with progress cleared and settings kept. */
  reset(saved: unknown): unknown;
}
