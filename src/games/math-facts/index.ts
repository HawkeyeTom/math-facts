/** Math facts game: plays rounds from the learning engine and saves after every answer. */
import type { GameModule } from '../types';
import { h, onTap } from '../../ui/dom';
import { createNumPad } from '../../ui/numpad';
import { DEFAULT_SETTINGS } from './engine/facts';
import { emptyProgress, localDay, type Progress } from './engine/progress';
import { startRound, submit, type Round, type RoundEvent } from './engine/round';
import { ask, hintFor, type Hint } from './hints';
import { winFor } from './win';

interface MathFactsData {
  progress: Progress;
}

const BLANK = '\u00a0';
const RIGHT_PAUSE_MS = 700;
const MOVE_ON_PAUSE_MS = 500;

export const mathFacts: GameModule = {
  id: 'math-facts',
  title: 'Math Facts',
  mount(root, services, finish) {
    const settings = DEFAULT_SETTINGS;
    // Saves from the step 1 placeholder have no progress in them.
    let progress = services.loadData<Partial<MathFactsData>>()?.progress ?? emptyProgress();
    let roundsFinished = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const leave = () => finish({ roundsFinished, rewardsEarned: 0 });

    function playRound(): void {
      const before = progress;
      let round = startRound(progress, settings, new Date(), Math.random);
      let shownAt = 0;

      const pips = Array.from({ length: settings.roundLength }, () => h('span', { class: 'pip' }));
      const streak = h('div', { class: 'streak' });
      const question = h('div', { class: 'question' });
      const answer = h('div', { class: 'answer', 'aria-live': 'polite' }, BLANK);
      const message = h('p', { class: 'message', 'aria-live': 'polite' });
      const hint = h('div', { class: 'hint' });
      const stop = h('button', { class: 'btn secondary', type: 'button' }, 'Stop');
      onTap(stop, leave);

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
          h('div', { class: 'round-info' }, h('div', { class: 'pips', 'aria-hidden': 'true' }, ...pips), streak),
          h('div', { class: 'equation' }, question, answer),
          message,
          hint,
        ),
        pad.el,
        h('div', { class: 'row' }, stop),
      );

      function showQuestion(): void {
        screen.dataset.phase = 'try';
        question.textContent = `${ask(round.question)} =`;
        message.textContent = opener(round);
        hint.replaceChildren();
        pad.clear();
        pad.setEnabled(true);
        shownAt = performance.now();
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
        services.saveData<MathFactsData>({ progress });
        pad.setEnabled(false);
        pips[round.turns.length - 1]?.classList.add('on');
        streak.textContent = round.streak >= 2 ? `⚡ ${round.streak}` : '';
        screen.dataset.phase = event.type === 'correct' ? 'right' : 'moving-on';
        message.textContent = praise(event);
        services.sound.play(event.type === 'correct' ? 'correct' : 'tap');
        timer = setTimeout(
          () => {
            if (!round.done) return showQuestion();
            roundsFinished += 1;
            showSummary(winFor(round.turns, before, localDay(new Date())));
          },
          event.type === 'correct' ? RIGHT_PAUSE_MS : MOVE_ON_PAUSE_MS,
        );
      }

      root.replaceChildren(screen);
      showQuestion();
    }

    function showSummary(win: string): void {
      services.sound.play('fanfare');
      const again = h('button', { class: 'btn', type: 'button' }, 'Play again');
      onTap(again, playRound);
      const done = h('button', { class: 'btn secondary', type: 'button' }, 'Done');
      onTap(done, leave);
      root.replaceChildren(
        h(
          'section',
          { class: 'screen summary' },
          h('h1', {}, 'Round finished!'),
          h('p', { class: 'win' }, win),
          h('div', { class: 'row' }, again, done),
        ),
      );
    }

    playRound();
    return () => {
      clearTimeout(timer);
      root.replaceChildren();
    };
  },
};

function opener(round: Round): string {
  if (round.isComeback) return 'Comeback chance!';
  if (round.turns.length > 0) return '';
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
