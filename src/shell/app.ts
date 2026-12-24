/**
 * The shell: owns navigation, the player's profile, sound and storage,
 * and hands games a narrow set of services.
 */
import type { GameModule, GameServices } from '../games/types';
import { hangman } from '../games/hangman';
import { mathFacts } from '../games/math-facts';
import { holdButton } from '../ui/controls';
import { h, onTap } from '../ui/dom';
import { createNumPad } from '../ui/numpad';
import { CREATURES, creatureSvg, eggSvg } from './creatures';
import { createFullScreen, isInstalled, watchInstallOffer } from './display';
import { renderParentPage } from './parent';
import { showHatch } from './hatch';
import { hatch, stageOf } from './rewards';
import { createSound } from './sound';
import { browserStorage, createStore, requestPersistence } from './storage';

const GAMES: Record<string, GameModule> = { [mathFacts.id]: mathFacts, [hangman.id]: hangman };

type Route = { name: 'home' } | { name: 'parent' } | { name: 'game'; id: string } | { name: 'check' };

function parseRoute(hash: string): Route {
  const path = hash.replace(/^#\/?/, '');
  if (path === 'parent') return { name: 'parent' };
  if (path === 'check') return { name: 'check' };
  const m = /^play\/([\w-]+)$/.exec(path);
  if (m && m[1] && GAMES[m[1]]) return { name: 'game', id: m[1] };
  return { name: 'home' };
}

const icon = (path: string) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const ICON_GROW = icon('M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15');
const ICON_SHRINK = icon('M9 4V9H4M20 9H15V4M15 20V15H20M4 15H9V20');

export function startApp(root: HTMLElement): void {
  const store = createStore(browserStorage());
  store.update((d) => {
    d.profile.launchCount += 1;
    d.profile.lastLaunchAt = new Date().toISOString();
  });

  const fullScreen = createFullScreen();
  const install = watchInstallOffer();

  let persisted: boolean | null = null;
  void requestPersistence().then((p) => {
    persisted = p;
  });

  const sound = createSound(store.get().settings.muted, (muted) => {
    store.update((d) => {
      d.settings.muted = muted;
    });
    renderMute();
  });

  // The top bar: Back, then full screen and mute. It is the only way around once the address bar is hidden.
  const goHome = () => navigate('#/');
  let goBack = goHome;
  const backBtn = h('button', { class: 'back-btn', type: 'button' }, '← Back');
  onTap(backBtn, () => {
    sound.play('tap');
    goBack();
  });

  const screenBtn = h('button', { class: 'icon-btn', type: 'button', hidden: !fullScreen.offered });
  screenBtn.addEventListener('click', () => fullScreen.toggle());
  function renderScreenBtn(): void {
    const on = document.fullscreenElement !== null;
    screenBtn.innerHTML = on ? ICON_SHRINK : ICON_GROW;
    screenBtn.setAttribute('aria-label', on ? 'Leave full screen' : 'Full screen');
  }
  document.addEventListener('fullscreenchange', renderScreenBtn);
  renderScreenBtn();

  const muteBtn = h('button', { class: 'icon-btn', type: 'button' });
  onTap(muteBtn, () => sound.setMuted(!sound.muted));
  function renderMute(): void {
    muteBtn.textContent = sound.muted ? '🔇' : '🔊';
    muteBtn.setAttribute('aria-label', sound.muted ? 'Turn sound on' : 'Turn sound off');
  }
  renderMute();

  const main = h('main', { class: 'main' });
  root.append(
    h('header', { class: 'topbar' }, backBtn, h('span', { class: 'brand' }, 'Math Facts'), h('div', { class: 'topbar-right' }, screenBtn, muteBtn)),
    main,
  );

  let cleanup: (() => void) | null = null;
  /** Only holding the button opens the parent page; the browser's Back and Forward do not. */
  let parentOpen = false;

  function navigate(hash: string): void {
    if (location.hash !== hash) location.hash = hash;
    else render();
  }

  function render(): void {
    cleanup?.();
    cleanup = null;
    install.onChange = null;
    main.replaceChildren();
    main.scrollTop = 0;
    const route = parseRoute(location.hash);
    if (route.name === 'parent' && !parentOpen) return navigate('#/');
    // The tablet check is reached from the parent page and goes back to it.
    if (route.name !== 'parent' && route.name !== 'check') parentOpen = false;
    backBtn.hidden = route.name === 'home';
    goBack = route.name === 'check' && parentOpen ? () => navigate('#/parent') : goHome;
    if (route.name === 'game') cleanup = mountGame(GAMES[route.id]!);
    else if (route.name === 'check') renderCheck();
    else if (route.name === 'parent') {
      renderParentPage(main, { store, sound, games: Object.values(GAMES), services: gameServices, install, onDone: () => navigate('#/') });
    }
    else renderHome();
  }

  function gameServices(game: GameModule): GameServices {
    return {
      sound,
      onBack: (action) => {
        goBack = action;
      },
      companion: () => {
        const owned = store.get().creatures;
        const mine = CREATURES.filter((c) => (owned[c.id] ?? 0) > 0);
        const c = mine[Math.floor(Math.random() * mine.length)];
        return c ? { name: c.name, svg: creatureSvg(c, stageOf(owned[c.id]!)) } : { name: 'your egg', svg: eggSvg(false) };
      },
      loadData: <T>() => store.get().games[game.id] as T | undefined,
      saveData: <T>(data: T) =>
        store.update((d) => {
          d.games[game.id] = data;
        }),
    };
  }

  function mountGame(game: GameModule): () => void {
    return game.mount(main, gameServices(game), (result) => {
      if (!result) return navigate('#/');
      cleanup?.();
      goBack = goHome;
      const { hatched, collection } = hatch(store.get().creatures, result.goldenEgg, Math.random);
      // Saved before the show starts, so closing the tablet now loses nothing.
      store.update((d) => {
        d.creatures = collection;
      });
      cleanup = showHatch(main, { result, hatched, sound, onAgain: render, onDone: () => navigate('#/') });
    });
  }

  function renderHome(): void {
    const open = (game: GameModule, cls: string) => {
      const b = h('button', { class: `btn ${cls}`, type: 'button' }, game.title);
      onTap(b, () => {
        sound.play('tap');
        fullScreen.enter();
        navigate(`#/play/${game.id}`);
      });
      return b;
    };
    const grownUps = holdButton('Grown-ups: press and hold', 1500, () => {
      parentOpen = true;
      fullScreen.leave(); // so Chrome's menu is within reach
      navigate('#/parent');
    });
    main.append(
      h(
        'section',
        { class: 'screen home' },
        renderCollection(),
        h('div', { class: 'home-actions' }, open(mathFacts, 'play'), open(hangman, 'also'), grownUps),
      ),
    );
  }

  function renderCollection(): HTMLElement {
    const owned = store.get().creatures;
    const found = CREATURES.filter((c) => (owned[c.id] ?? 0) > 0).length;
    const title = h('p', { class: 'collection-title' }, `Creatures: ${found} of ${CREATURES.length}`);
    const slots = CREATURES.map((c) => {
      const count = owned[c.id] ?? 0;
      if (count === 0) return h('div', { class: 'slot empty', 'aria-label': 'Not found yet' }, '?');
      const slot = h('button', { class: `slot ${c.rarity}`, type: 'button', 'aria-label': c.name });
      slot.innerHTML = creatureSvg(c, stageOf(count));
      onTap(slot, () => {
        sound.play('tap', CREATURES.indexOf(c) % 12);
        title.textContent = c.name;
      });
      return slot;
    });
    return h('div', { class: 'collection' }, title, h('div', { class: 'slots' }, ...slots));
  }

  function renderCheck(): void {
    const data = store.get();
    const info = h('dl', { class: 'info' });
    const row = (k: string, v: string) => info.append(h('dt', {}, k), h('dd', {}, v));
    const refreshInfo = () => {
      info.replaceChildren();
      row('Build', `${__BUILD_VERSION__} · ${new Date(__BUILD_TIME__).toLocaleString()}`);
      row('Launches', String(data.profile.launchCount));
      row('Save status', store.persistent ? `saved on device (${store.loadStatus})` : 'NOT saving: storage blocked');
      row('Persistent storage', persisted === null ? 'not supported / unknown' : persisted ? 'granted' : 'not granted');
      row('Screen', `${window.innerWidth} × ${window.innerHeight} · ${matchMedia('(orientation: portrait)').matches ? 'portrait' : 'landscape'} · ${window.devicePixelRatio}x`);
      row('Installed', isInstalled() ? 'yes (home screen)' : install.available ? 'no, but Chrome offers it: see the grown-ups page' : 'no, and Chrome is not offering it');
      row('Works offline', navigator.serviceWorker?.controller ? 'yes' : 'not yet: needs the https page, opened once online');
      row('Sound', sound.unlocked ? (sound.muted ? 'muted' : 'on') : 'tap anywhere to enable');
      row('Browser', navigator.userAgent);
    };
    refreshInfo();
    const onResize = () => refreshInfo();
    window.addEventListener('resize', onResize);

    const soundBtn = h('button', { class: 'btn secondary', type: 'button' }, 'Test sound');
    onTap(soundBtn, () => {
      sound.play('fanfare');
      setTimeout(refreshInfo, 50);
    });

    const display = h('div', { class: 'answer' }, '\u00a0');
    const taps = h('p', { class: 'muted' }, 'Tap fast. Every tap should register.');
    let tapCount = 0;
    const pad = createNumPad({
      maxDigits: 6,
      onKey: () => {
        tapCount++;
        taps.textContent = `${tapCount} taps`;
        sound.play('tap');
      },
      onChange: (v) => (display.textContent = v || '\u00a0'),
      onSubmit: () => {
        sound.play('correct');
        pad.clear();
      },
    });

    main.append(
      h(
        'section',
        { class: 'screen check' },
        h('h1', {}, 'Tablet check'),
        info,
        h('div', { class: 'row' }, soundBtn),
        h('div', { class: 'prompt' }, display, taps),
        pad.el,
      ),
    );
    cleanup = () => window.removeEventListener('resize', onResize);
  }

  window.addEventListener('hashchange', render);
  render();
}
