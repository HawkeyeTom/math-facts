/** Full screen for browsers that cannot install the game, and Chrome's own install offer when there is one. */

export const isInstalled = (): boolean =>
  matchMedia('(display-mode: standalone)').matches;

export interface FullScreen {
  /** Go full screen as soon as the browser allows it. */
  enter(): void;
  leave(): void;
  /** For a button: switches now. Must be called from a click. */
  toggle(): void;
  /** False where the browser has no full screen, or the game is installed and does not need it. */
  readonly offered: boolean;
}

export function createFullScreen(): FullScreen {
  let wanted = false;
  const offered = () => document.fullscreenEnabled === true && !isInstalled();
  const request = () => {
    document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {
      // Refused: the game plays the same with the address bar showing.
    });
  };

  // Chrome accepts the request when a finger lifts, not when it lands, and buttons here act on landing.
  window.addEventListener(
    'pointerup',
    () => {
      if (!wanted || document.fullscreenElement) return;
      wanted = false;
      request();
    },
    true,
  );

  const leave = () => {
    wanted = false;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  };

  return {
    enter() {
      wanted = offered();
    },
    leave,
    toggle: () => (document.fullscreenElement ? leave() : request()),
    get offered() {
      return offered();
    },
  };
}

/** Chrome's event is not in TypeScript's DOM types. */
interface InstallEvent extends Event {
  prompt(): Promise<unknown>;
}

export interface InstallOffer {
  readonly available: boolean;
  /** Shows Chrome's install dialog. An offer can be used once. */
  accept(): void;
  /** Called when the offer appears or goes away. */
  onChange: (() => void) | null;
}

export function watchInstallOffer(): InstallOffer {
  let event: InstallEvent | null = null;
  const set = (next: InstallEvent | null) => {
    event = next;
    offer.onChange?.();
  };
  const offer: InstallOffer = {
    get available() {
      return event !== null;
    },
    accept() {
      const current = event;
      set(null);
      void current?.prompt().catch(() => {});
    },
    onChange: null,
  };
  window.addEventListener('beforeinstallprompt', (e) => {
    // Keeps Chrome's own banner away from the player; the parent page has the button.
    e.preventDefault();
    set(e as InstallEvent);
  });
  window.addEventListener('appinstalled', () => set(null));
  return offer;
}
