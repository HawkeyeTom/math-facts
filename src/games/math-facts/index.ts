/**
 * Math facts game. Step 1 placeholder: one sample question to prove the
 * shell-to-game seam and the number pad. The real round arrives in step 3.
 */
import type { GameModule } from '../types';
import { h, onTap } from '../../ui/dom';
import { createNumPad } from '../../ui/numpad';

interface MathFactsData {
  placeholderAnswers: number;
}

export const mathFacts: GameModule = {
  id: 'math-facts',
  title: 'Math Facts',
  mount(root, services, finish) {
    const a = 3;
    const b = 4;
    const display = h('div', { class: 'answer', 'aria-live': 'polite' }, '\u00a0');
    const message = h('p', { class: 'message' }, 'Try one!');
    const question = h('div', { class: 'question' }, `${a} × ${b} =`);

    const pad = createNumPad({
      maxDigits: 3,
      onKey: () => services.sound.play('tap'),
      onChange: (v) => {
        display.textContent = v || '\u00a0';
      },
      onSubmit: (v) => {
        if (Number(v) === a * b) {
          services.sound.play('correct');
          message.textContent = 'Yes! That’s it.';
          const saved = services.loadData<MathFactsData>() ?? { placeholderAnswers: 0 };
          services.saveData<MathFactsData>({ placeholderAnswers: saved.placeholderAnswers + 1 });
        } else {
          services.sound.play('gentle');
          message.textContent = `Think of ${a} groups of ${b}. Try again!`;
        }
        pad.clear();
      },
    });

    const done = h('button', { class: 'btn secondary', type: 'button' }, 'Done');
    onTap(done, () => finish({ roundsFinished: 0, rewardsEarned: 0 }));

    root.append(
      h(
        'section',
        { class: 'screen game' },
        h('div', { class: 'prompt' }, question, display, message),
        pad.el,
        h('div', { class: 'row' }, done),
      ),
    );
    return () => root.replaceChildren();
  },
};
