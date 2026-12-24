/** This game's part of the parent page: progress and settings. */
import type { GameServices } from '../types';
import { h } from '../../ui/dom';
import { setting, stepper, toggle } from '../../ui/controls';
import { MIN_SPAN, OPS, RANGE_LIMIT, readData, ROUND_LENGTHS, type GameSettings, type MathFactsData } from './data';
import { questionFor, type FactKey, type Op } from './engine/facts';
import { MAX_LEVEL } from './engine/progress';
import { ask, SYMBOL } from './hints';
import { describeFact, minutesPlayed, trickiest } from './report';

const OP_NAME: Record<Op, string> = { mul: 'Multiplication', div: 'Division', add: 'Addition', sub: 'Subtraction', gap: 'Missing numbers' };

export function renderParent(root: HTMLElement, services: Pick<GameServices, 'loadData' | 'saveData'>): void {
  let data = readData(services.loadData());
  const progress = h('div', { class: 'panels' });

  function change(next: Partial<GameSettings>): void {
    data = { ...data, settings: { ...data.settings, ...next } };
    services.saveData<MathFactsData>(data);
    drawProgress();
    drawSettings();
  }

  function drawProgress(): void {
    const now = new Date();
    const { settings } = data;
    const minutes = minutesPlayed(data.played, now);
    const tile = (label: string, value: number) =>
      h('div', { class: 'stat' }, h('strong', {}, String(value)), h('span', {}, label));
    const tricky = trickiest(data.progress, settings);
    progress.replaceChildren(
      h(
        'section',
        { class: 'panel' },
        h('h2', {}, 'Minutes played'),
        h('div', { class: 'stats' }, tile('today', minutes.today), tile('last 7 days', minutes.week), tile('in all', minutes.total)),
      ),
      ...settings.ops.map((op) => factGrid(op, data, now)),
      h(
        'section',
        { class: 'panel' },
        h('h2', {}, 'Trickiest facts'),
        tricky.length === 0
          ? h('p', { class: 'muted' }, 'None yet. Facts he misses or answers slowly will show up here.')
          : h('ol', { class: 'tricky' }, ...tricky.map((t) => h('li', {}, describeFact(t.key, t.record, now)))),
      ),
    );
  }

  const settingsPanel = h('section', { class: 'panel' });
  function drawSettings(): void {
    const { settings } = data;
    const ops = OPS.map((op) => {
      const on = settings.ops.includes(op);
      const only = on && settings.ops.length === 1;
      return setting(
        OP_NAME[op],
        toggle(OP_NAME[op], on, () => change({ ops: OPS.filter((o) => (o === op ? !on : settings.ops.includes(o))) }), only),
      );
    });
    const length = ROUND_LENGTHS.indexOf(settings.roundLength as (typeof ROUND_LENGTHS)[number]);
    settingsPanel.replaceChildren(
      h('h2', {}, 'Settings'),
      ...ops,
      h('p', { class: 'muted' }, 'Missing numbers, like 7 × ? = 56, start with multiplication facts he already knows. Any other operation you add starts with one warm-up round.'),
      setting(
        'Smallest number',
        stepper('smallest number', settings.min, (by) => change({ min: settings.min + by }), settings.min > 0, settings.max - settings.min > MIN_SPAN),
      ),
      setting(
        'Largest number',
        stepper('largest number', settings.max, (by) => change({ max: settings.max + by }), settings.max - settings.min > MIN_SPAN, settings.max < RANGE_LIMIT),
      ),
      setting(
        'Questions in a round',
        stepper('questions in a round', settings.roundLength, (by) => change({ roundLength: ROUND_LENGTHS[length + by] ?? settings.roundLength }), length > 0, length < ROUND_LENGTHS.length - 1),
      ),
      setting('Show a timer while he answers', toggle('Show a timer', settings.showTimer, () => change({ showTimer: !settings.showTimer }))),
    );
  }

  drawProgress();
  drawSettings();
  root.append(progress, settingsPanel);
}

function factGrid(op: Op, { progress, settings }: MathFactsData, now: Date): HTMLElement {
  const numbers = Array.from({ length: settings.max - settings.min + 1 }, (_, i) => settings.min + i);
  const commutes = op === 'mul' || op === 'add';
  const keyAt = (row: number, col: number): FactKey | null => {
    if ((op === 'div' && col === 0) || (op === 'gap' && row === 0)) return null;
    return commutes ? `${op}:${Math.min(row, col)}:${Math.max(row, col)}` : `${op}:${row}:${col}`;
  };
  const layout = commutes
    ? ''
    : op === 'gap'
      ? 'Rows are the number shown, columns the missing one. '
      : `Rows are the answer, columns the number after ${SYMBOL[op]}. `;
  const start = `${layout}Tap a square for details.`;
  const detail = h('p', { class: 'detail', 'aria-live': 'polite' }, start);

  const cells: HTMLElement[] = [h('span', { class: 'axis' }, SYMBOL[op]), ...numbers.map((n) => h('span', { class: 'axis' }, String(n)))];
  let chosen: HTMLElement | null = null;
  for (const row of numbers) {
    cells.push(h('span', { class: 'axis' }, String(row)));
    for (const col of numbers) {
      const key = keyAt(row, col);
      if (!key) {
        cells.push(h('span', {}));
        continue;
      }
      const record = progress.facts[key];
      const text = describeFact(key, record, now);
      const cell = h('button', { class: `cell ${record ? `l${record.level}` : 'unseen'}`, type: 'button', 'aria-label': text, title: ask(questionFor(key, commutes && row > col)) });
      cell.addEventListener('click', () => {
        chosen?.classList.remove('chosen');
        chosen = cell;
        cell.classList.add('chosen');
        detail.textContent = text;
      });
      cells.push(cell);
    }
  }

  const swatch = (cls: string, label: string) => h('span', { class: 'key-item' }, h('i', { class: `cell ${cls}` }), label);
  return h(
    'section',
    { class: 'panel' },
    h('h2', {}, `${OP_NAME[op]} facts`),
    h(
      'div',
      { class: 'legend' },
      swatch('unseen', 'Not seen'),
      ...Array.from({ length: MAX_LEVEL + 1 }, (_, l) => swatch(`l${l}`, l === 0 ? '0 just starting' : l === 3 ? '3 known' : l === MAX_LEVEL ? '5 mastered' : String(l))),
    ),
    h('div', { class: 'grid', style: `--n:${numbers.length + 1}` }, ...cells),
    detail,
  );
}
