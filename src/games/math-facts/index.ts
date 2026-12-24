/** Math facts game: plays rounds from the learning engine and saves after every answer. */
import type { GameModule } from '../types';
import { h } from '../../ui/dom';
import { sparks } from '../../ui/effects';
import { createNumPad } from '../../ui/numpad';
import { bossSvg, eggSvg } from '../../shell/creatures';
import { bossName, isBossBeaten } from './engine/boss';
import { addPlayed, readData, resetData, type MathFactsData } from './data';
import { localDay } from './engine/progress';
import { startRound, submit, type Round, type RoundEvent } from './engine/round';
import { aroundAnswer, hintFor, type Hint } from './hints';
import { renderParent } from './parent';
import { winFor } from './win';

const BLANK = '\u00a0';
const RIGHT_PAUSE_MS = 700;
const MOVE_ON_PAUSE_MS = 500;

export const mathFacts: GameModule = {
  id: 'math-facts',
  title: 'Math Facts',
  renderParent,
  reset: (saved) => resetData(readData(saved)),
  mount(root, services, finish) {
    const { settings, ...saved } = readData(services.loadData());
    let { progress, played } = saved;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const before = progress;
    let round = startRound(progress, settings, new Date(), Math.random);
    let shownAt = 0;
    let charge = 0;

    const report = () =>
      finish({
        win: winFor(round.turns, before, localDay(new Date()), round.boss),
        goldenEgg: round.boss !== null && isBossBeaten(round.turns),
      });

    const pips = Array.from({ length: settings.roundLength }, () => h('span', { class: 'pip' }));
    const streak = h('div', { class: 'streak' });
    const clock = h('div', { class: 'clock' });
    const tick = settings.showTimer ? setInterval(showClock, 250) : undefined;
    const egg = h('div', { class: 'egg' });
    egg.innerHTML = eggSvg(false);
    const boss = h('div', { class: 'boss' });
    if (round.boss) boss.innerHTML = bossSvg(String(round.boss.n));
    /** What stands where the hint goes, when no hint is needed. */
    const backdrop = round.boss ? [boss] : [];
    const question = h('div', { class: 'question' });
    const answer = h('div', { class: 'answer', 'aria-live': 'polite' }, BLANK);
    const rest = h('div', { class: 'question' });
    const message = h('p', { class: 'message', 'aria-live': 'polite' });
    const hint = h('div', { class: 'hint' });
    // Leaving in the pause after the last answer must not cost him the egg.
    services.onBack(() => (round.done ? report() : finish(null)));

    const pad = createNumPad({
      maxDigits: 3,
      onKey: () => services.sound.play('tap'),
      onChange: (v) => {
        answer.textContent = v || BLANK;
      },
      onSubmit: (v) => answered(Number(v)),
    });

    const screen = h(
      'section',
      { class: 'screen game' },
      h(
        'div',
        { class: 'prompt' },
        h(
          'div',
          { class: 'round-info' },
          egg,
          h('div', { class: 'pips', 'aria-hidden': 'true', style: `--n:${settings.roundLength}` }, ...pips),
          streak,
          settings.showTimer && clock,
        ),
        h('div', { class: 'equation' }, question, answer, rest),
        message,
        hint,
      ),
      pad.el,
    );

    function showQuestion(): void {
      screen.dataset.phase = 'try';
      const { before, after } = aroundAnswer(round.question);
      question.textContent = before;
      rest.textContent = after;
      message.textContent = opener(round);
      hint.replaceChildren(...backdrop);
      pad.clear();
      pad.setEnabled(true);
      shownAt = performance.now();
      showClock();
    }

    /** Counts up, and stops while an answer is celebrated. */
    function showClock(): void {
      if (screen.dataset.phase === 'right' || screen.dataset.phase === 'moving-on') return;
      clock.textContent = `${Math.floor((performance.now() - shownAt) / 1000)}s`;
    }

    function answered(value: number): void {
      const asked = round.question;
      const result = submit(round, progress, value, performance.now() - shownAt, new Date(), Math.random);
      round = result.round;
      progress = result.progress;
      const { event } = result;

      if (event.type === 'hint') {
        services.sound.play('gentle');
        const help = hintFor(asked);
        screen.dataset.phase = 'retry';
        message.textContent = help.text;
        hint.replaceChildren(...drawDots(help));
        pad.clear();
        return;
      }
      if (event.type === 'reveal' || event.type === 'copy-again') {
        services.sound.play('gentle');
        screen.dataset.phase = 'copy';
        message.textContent = `It’s ${event.answer}. Type ${event.answer} to keep going.`;
        pad.clear();
        return;
      }

      // The question is finished: save, celebrate briefly, move on.
      played = addPlayed(played, localDay(new Date()), performance.now() - shownAt);
      services.saveData<MathFactsData>({ progress, settings, played });
      pad.setEnabled(false);
      pips[round.turns.length - 1]?.classList.add('on');
      const right = event.type === 'correct';
      screen.dataset.phase = right ? 'right' : 'moving-on';
      message.textContent = praise(event);
      if (right) celebrate(event);
      else services.sound.play('tap');
      timer = setTimeout(() => (round.done ? report() : showQuestion()), right ? RIGHT_PAUSE_MS : MOVE_ON_PAUSE_MS);
    }

    function celebrate(event: Extract<RoundEvent, { type: 'correct' }>): void {
      charge += 1;
      egg.style.setProperty('--charge', String(charge / settings.roundLength));
      restart(egg, 'bump');
      hint.replaceChildren(...backdrop);
      boss.style.setProperty('--health', String(1 - charge / settings.roundLength));
      restart(boss, 'bump');
      if (event.comeback) services.sound.play('comeback');
      else services.sound.play('correct', event.outcome === 'first' ? climb(round.streak) : 0);

      if (event.outcome !== 'first') return;
      const heat = heatOf(round.streak);
      screen.dataset.heat = String(heat);
      streak.textContent = round.streak >= 2 ? `⚡ ${round.streak}` : '';
      if (heat > 0 || event.comeback) hint.append(sparks(4 + heat * 4));
    }

    root.replaceChildren(screen);
    if (round.boss) services.sound.play('boss');
    showQuestion();

    return () => {
      clearTimeout(timer);
      clearInterval(tick);
      root.replaceChildren();
    };
  },
};

const SCALE = [0, 2, 4, 5, 7, 9, 11, 12];
/** Each answer in a streak sounds one note higher, up to an octave. */
const climb = (streak: number) => SCALE[Math.min(streak, SCALE.length) - 1] ?? 0;

/** How excited the screen gets, 0 to 3. */
const heatOf = (streak: number) => (streak >= 9 ? 3 : streak >= 6 ? 2 : streak >= 3 ? 1 : 0);

/** Replay a one-shot CSS animation. */
function restart(el: HTMLElement, name: string): void {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
}

function opener(round: Round): string {
  if (round.isComeback) return 'Comeback chance!';
  if (round.turns.length > 0) return '';
  if (round.boss) return `Boss round: ${bossName(round.boss)}! Every right answer shrinks the boss.`;
  return round.warmup ? 'Warm-up round. Let’s see what you know!' : 'Here we go!';
}

function praise(event: RoundEvent): string {
  if (event.type !== 'correct') return 'Got it. You’ll see that one again.';
  if (event.comeback) return 'Comeback!';
  if (event.outcome === 'second') return 'Yes, you figured it out!';
  return event.fast ? 'Quick!' : 'Yes!';
}

function drawDots({ dots }: Hint): HTMLElement[] {
  if (!dots) return [];
  const { count, perRow, extraFrom } = dots;
  const cells = Array.from({ length: count }, (_, i) => h('span', { class: i < extraFrom ? 'dot' : 'dot extra' }));
  const style = `--cols:${perRow};--rows:${Math.ceil(count / perRow)}`;
  return [h('div', { class: 'dots', style, 'aria-hidden': 'true' }, ...cells)];
}
