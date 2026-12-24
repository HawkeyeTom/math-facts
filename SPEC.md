# Math Facts Game: v1 Spec

## Goal
A web game that helps a 9-year-old get fast and accurate at math facts in
5-minute sessions he chooses to play. One player, on a tablet in Chrome.

## Scope
**v1:** math facts game, rewards, parent page.
**After v1:** hangman (see below).
**Out:** accounts, backend, ads, analytics, leaderboards, chat.

## Tech
- Vite + TypeScript static site, installable as a PWA, works offline
- Hosted on GitHub Pages; push to main deploys
- Progress in localStorage with a schema version number
- Must run smoothly in Chrome on a low-end tablet: prefer CSS animation,
  keep assets small, no heavy game engine
- Portrait and landscape; touch targets at least 64px
- Built-in number pad; never open the system keyboard
- Sound effects with a mute button

## Core loop
1. Home screen: his creature collection and a big button for each game
2. A round is 12 questions, about 2 minutes
3. Correct answers power up an egg
4. The egg ALWAYS hatches when the round is finished, whatever the score
5. Show the new creature and one specific win, then "Play again" or "Done"

## What makes it fun
- Around 24 original creatures to collect, some rarer than others.
  No existing characters or brands.
- Duplicates evolve the creature he already has, so no round is wasted
- Streaks of correct answers build visual effects and sound
- "Boss round" when a fact family is nearly mastered (e.g. the 7s)
- He beats his own past times only, never another person's
- Praise is specific: "You got 7 x 8 in 2 seconds. Last week it took 6."

## Handling wrong answers
- No lives, no game over, no red X, no buzzer, no lost points or creatures
- First miss: a neutral sound, a visual hint (array or a nearby known fact,
  such as "7 x 7 = 49, add one more 7"), then another try
- Second miss: show the answer, have him type it, move on
- The missed fact returns 3-4 questions later; getting it then earns a
  "Comeback" bonus
- A miss pauses the streak instead of resetting it to zero
- After 2 missed facts in a row, serve 2 facts he knows well
- Always open and close a round with a fact he knows

## Learning engine
- Operations: multiplication on by default; division, addition and
  subtraction can be switched on by a parent
- Missing numbers (7 x ? = 56) can be switched on too. Each has its own level
  and appears only once he knows the multiplication fact behind it
- Range: 0-12, adjustable
- Track per fact: attempts, first-try correct, recent response times,
  level (0-5), next due date
- 7 x 8 and 8 x 7 share a level but both orders are shown
- First-try correct in under about 4 seconds: up a level, but only when the
  fact is due, so a level means it was remembered over time
- Correct but slow, or correct after a hint: level stays the same
- Missed twice: down one level
- Higher levels come back less often (same day, 1, 3, 7, 14 days)
- Round mix: about 70% known, 20% in progress, 10% new
- Aim for 80-90% correct; ease off or push harder to stay in that range
- First launch: a short warm-up finds his starting point, framed as play
- Response time is measured quietly. No visible countdown by default.
- Keep this logic in pure functions with unit tests, separate from the UI

## Parent page
- Behind a press-and-hold button
- Grid of all facts colored by level, trickiest 10 facts, minutes played
- Settings: operations, range, round length, sound, optional visible timer
- Export and import progress as a file; reset with confirmation
- A reminder to save a backup: after 3 days if there is none, then every 14 days
  if he has played since

## Structure
- A small shell owns navigation, player profile, rewards, sound and storage
- Each game is a module in /games/<name> that receives the shell's services
  and reports results back (rounds finished, rewards earned)
- Math facts is the first module. Add only the seams hangman needs; do not
  build a general plugin system.

## Hangman (after v1)
Just for fun: no eggs, always open.

- The picture is balloons, not a gallows. One of his own creatures hangs from
  7 balloons and each wrong letter pops one. When they are gone it lands softly,
  the phrase is shown, and he moves on.
- One player: 312 phrases in 11 categories, including Big Ten, SEC and Big 12
  schools, NFL teams and MLB teams. None repeats until its category has been
  used up. "Surprise me!" gives every category an equal chance.
- Hints: the first is a free clue. After that a hint reveals a letter and pops a
  balloon, but never the last one.
- Two players: one types a phrase of up to 24 characters, hides it and passes the
  tablet, and the other guesses. There is no clue, so every hint is a letter for
  a balloon. Typed phrases are not saved.

## Backlog (not started; roughly in order)
1. **Weekly goal** (small): a parent sets a goal, such as 5 rounds, and a
   real-life reward. The home screen shows progress. A missed day costs nothing.
2. **Spelling** (large): a parent types in the weekly list. He hears a word,
   types it from memory and is corrected right away; missed words come back
   later, as in math. Open question: whose voice. The tablet's own may be poor
   or need a network; a parent could record the words.
3. **Practice sheet** (small): print the 10 trickiest facts.
4. **Creature home** (medium): each round earns one decoration. No coins, no shop.
5. **Fix the sentence** (medium): find the grammar or punctuation mistake.
6. **Creature adventure** (large): creatures travel a map and face bosses. Every
   move is a math answer, and creatures grow stronger with use. Save it for when
   hatching eggs wears off.

Not planned: coins, shops, chat, or streaks that punish a missed day.

## Build order
1. Shell, deployment and a "hello" page. STOP so I can test it on the tablet.
2. Learning engine with tests
3. Playable round with number pad and wrong-answer flow
4. Creatures, hatching and sound
5. Parent page
6. Offline support and polish

## Done when
- He can open it on the tablet and finish a round without help
- A round played with every answer wrong still ends on a positive note
- Progress survives closing the browser and restarting the tablet
- It works in airplane mode after the first load
- Learning engine tests pass
