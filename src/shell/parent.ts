/** The parent page: each game's own panel, then sound, backup and reset. */
import type { GameModule, GameServices } from '../games/types';
import { button, setting, toggle } from '../ui/controls';
import { h } from '../ui/dom';
import { localDay } from '../day';
import { backupReminder, eggsHatched } from './backup';
import type { InstallOffer } from './display';
import type { SoundService } from './sound';
import { parseSave, type SaveData, type Store } from './storage';

export interface ParentOptions {
  store: Store;
  sound: SoundService;
  games: GameModule[];
  services: (game: GameModule) => GameServices;
  install: InstallOffer;
  onDone: () => void;
}

export function renderParentPage(root: HTMLElement, options: ParentOptions): void {
  const { store, sound, games, services, install, onDone } = options;
  const redraw = () => {
    root.replaceChildren();
    renderParentPage(root, options);
  };

  const page = h('section', { class: 'parent' }, h('div', { class: 'parent-head' }, h('h1', {}, 'For grown-ups'), button('Done', onDone)));

  const reminder = h('div', { class: 'reminder' });
  const lastBackup = h('p', { class: 'muted' });
  function drawBackupState(): void {
    const data = store.get();
    const text = backupReminder(data, new Date());
    reminder.replaceChildren(...(text ? [h('p', {}, text), button('Back up now', saveBackup)] : []));
    lastBackup.textContent = data.lastBackup ? `Last backup: ${new Date(data.lastBackup.at).toLocaleDateString()}` : 'No backup saved yet.';
  }
  function saveBackup(): void {
    // Noted first, so the file itself records when it was made.
    store.update((d) => {
      d.lastBackup = { at: new Date().toISOString(), eggs: eggsHatched(d) };
    });
    download(store.get());
    drawBackupState();
    status.textContent = 'Backup saved to this tablet’s downloads. Copy it somewhere else too, in case the tablet is lost.';
  }
  page.append(reminder);
  for (const game of games) game.renderParent?.(page, services(game));

  const soundRow = h('div');
  const drawSound = () =>
    soundRow.replaceChildren(
      setting('Sound', toggle('Sound', !sound.muted, () => {
        sound.setMuted(!sound.muted);
        drawSound();
      })),
    );
  drawSound();

  /** Empty unless Chrome is offering to install the game. */
  const installSlot = h('div', { class: 'install' });
  const drawInstall = () =>
    installSlot.replaceChildren(
      ...(install.available
        ? [
            h(
              'section',
              { class: 'panel' },
              h('h2', {}, 'Install'),
              h('p', { class: 'muted' }, 'Puts the game on the home screen, without the address bar. Progress stays.'),
              button('Install the game', () => install.accept()),
            ),
          ]
        : []),
    );
  install.onChange = drawInstall;
  drawInstall();

  const status = h('p', { class: 'status', role: 'status' });
  const confirmBox = h('div');

  /** Ask before anything that replaces progress. */
  function confirm(question: string, yes: string, action: () => void): void {
    status.textContent = '';
    confirmBox.replaceChildren(
      h(
        'div',
        { class: 'confirm' },
        h('p', {}, question),
        h('div', { class: 'row' }, button('Cancel', () => confirmBox.replaceChildren()), button(yes, action, 'btn danger small')),
      ),
    );
    confirmBox.scrollIntoView({ block: 'nearest' });
  }

  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
  file.addEventListener('change', () => {
    const chosen = file.files?.[0];
    file.value = '';
    if (!chosen) return;
    void chosen.text().then(
      (text) => {
        const result = parseSave(text, new Date());
        if (result.status !== 'loaded' && result.status !== 'migrated') {
          confirmBox.replaceChildren();
          status.textContent = 'That file isn’t a Math Facts backup, so nothing was changed.';
          return;
        }
        const { data } = result;
        confirm(
          `This backup was last played on ${localDay(new Date(data.profile.lastLaunchAt))} and has ${creatureCount(data)}. It will replace everything on this tablet.`,
          'Replace',
          () => {
            store.replace(data);
            sound.setMuted(data.settings.muted);
            redraw();
          },
        );
      },
      () => {
        status.textContent = 'That file could not be read, so nothing was changed.';
      },
    );
  });

  page.append(
    installSlot,
    h('section', { class: 'panel' }, h('h2', {}, 'Sound'), soundRow),
    h(
      'section',
      { class: 'panel' },
      h('h2', {}, 'Backup and reset'),
      h('p', { class: 'muted' }, 'Progress lives only on this tablet. A backup file can restore it or move it to another one.'),
      lastBackup,
      h(
        'div',
        { class: 'row' },
        button('Save a backup', saveBackup),
        button('Restore a backup', () => file.click()),
        button('Reset progress', () =>
          confirm(
            `This erases ${creatureCount(store.get())}, every fact level and the minutes played. Settings stay. It can’t be undone unless you save a backup first.`,
            'Erase progress',
            () => {
              store.update((d) => {
                d.creatures = {};
                d.createdAt = new Date().toISOString();
                delete d.lastBackup;
                for (const game of games) d.games[game.id] = game.reset(d.games[game.id]);
              });
              redraw();
            },
          ),
        ),
      ),
      status,
      confirmBox,
      file,
    ),
    h('a', { class: 'small-link', href: '#/check' }, 'Tablet check'),
  );
  drawBackupState();
  root.append(page);
}

function creatureCount(data: SaveData): string {
  const n = Object.values(data.creatures).filter((c) => c > 0).length;
  return `${n} creature${n === 1 ? '' : 's'}`;
}

function download(data: SaveData): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const link = h('a', { href: url, download: `math-facts-${localDay(new Date())}.json` });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
