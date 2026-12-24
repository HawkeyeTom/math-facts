/**
 * The seam between the shell and a game. Deliberately small: math facts now,
 * hangman later. Not a general plugin system.
 */
import type { SoundService } from '../shell/sound';

export interface GameServices {
  sound: SoundService;
  /** Read this game's saved data (undefined on first play). */
  loadData<T>(): T | undefined;
  /** Replace this game's saved data. */
  saveData<T>(data: T): void;
}

export interface GameResult {
  roundsFinished: number;
  /** Egg hatches earned this session. Rewards arrive in step 4. */
  rewardsEarned: number;
}

export interface GameModule {
  id: string;
  title: string;
  /**
   * Render into `root`. Call `finish` when the player is done.
   * Returns a cleanup function the shell calls when leaving the game.
   */
  mount(root: HTMLElement, services: GameServices, finish: (result: GameResult) => void): () => void;
}
