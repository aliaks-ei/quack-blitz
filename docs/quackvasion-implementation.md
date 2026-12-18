# Quackvasion implementation brief

Teach players in the first 90 seconds how to skim an egg, earn Blitz and choose when to spend it. Make each successful dodge easy to recognize. Give players a reason to return after a loss, whether they have three minutes or an hour.

| Project | Reference |
| --- | --- |
| Repository | [aliaks-ei/quackvasion](https://github.com/aliaks-ei/quackvasion) |
| Reviewed baseline | [38f8f08](https://github.com/aliaks-ei/quackvasion/tree/38f8f086ac963d796412968fad7fb06e5017f536) on `main`, checked 18 December 2026 |
| Player experience | [quackvasion.win](https://quackvasion.win/) |
| Deliverable | Working changes in the local checkout, regression tests, updated player and developer documentation, and reproducible web and offline builds |

## Instructions for the coding agent

You are implementing the approved game design review in an existing TypeScript and Vue game. Work in the checkout. Read the local instructions, inspect the current code, reproduce the findings, make the changes and run the checks. A plan alone is insufficient.

1. Read this introduction, the evidence and the project map. Use the numbered work list below to pick the next incomplete item. If the owner explicitly selects a subset, follow it and include its actual dependencies.
2. Start with **01–03**. Make small, reviewable changes in dependency order. Keep the correctness fixes, balance changes and new modes independently testable. Continue through the remaining items within the requested scope. Do not start by restructuring the engine.
3. Before editing, run `git status --short` and `git rev-parse HEAD`. Preserve unrelated work. If the checkout has moved on, locate the current symbols, test for the behavior and skip any part that is already correct. Do not reset the checkout to the reviewed SHA.
4. Use this file as the source of product intent. **Findings** are observations from the reviewed build or engine. **Proposed defaults** are starting decisions for unspecified details. Use them to make progress, then report any changes and the evidence behind them. Treat each **Acceptance** list as a set of checks to perform.
5. The experimental features are in scope. All new numeric tuning, economy choices, release defaults and infrastructure details are proposals unless identified as reviewed behavior. Build them in isolation so their balance can be tested without changing established scores. Complete the local implementation and tests of online features even if hosted infrastructure is unavailable. Leave live credentials, provisioning, public leaderboards, pushes and deployments to a separately authorized release.
6. After each item, record its ID, code changed, commands and results, any remaining risk and the next item. If context is limited, use the continuation note at the end. Keep this brief available between sessions. No separate conversation, screenshot or attachment is needed.

### How to work with a small context window

Keep this file available to the coding agent and read it in sections. The section headings are stable identifiers. Start with the introduction, E1, the project map, item 01 and Appendix A. Read each later item when its dependencies are ready. Keep the continuation note at the end of each session. To print a single item from the repository root when this file is there, change the ID in the command below.

```sh
awk -v id=01 '/^## / {active = ($2 == id ".")} active' quackvasion-implementation.md
```

### Work list

| ID | Outcome | Depends on |
| --- | --- | --- |
| 01 | A close call and a hit cannot both resolve on the same pass. Flight School agrees with combat. | Baseline and Appendix A |
| 02 | Tutorial effects disappear and held input survives takeoff. | 01 |
| 03 | Portrait feedback stays legible. Paused runs resume safely. | 02 |
| 04 | Measure real player behavior and improve the simulator as a diagnostic. | 01–03 |
| 05 | Give confirmed skims, combos and Blitz clear feedback. Prototype golden feathers. | 01, 04 |
| 06 | Teach Blitz through play and redesign the first 90 seconds. | 02, 03, 05 |
| 07 | Separate Campaign and Arcade. Migrate saves and preserve previous achievements. | 04, 06 |
| 08 | Explain defeats, show personal progress and offer immediate boss practice. | 07 |
| 09 | Put Daily on Home, support sharing and rotate deterministic challenge rules. | 05, 07, 08 |
| 10 | Add adjustable speed for Campaign and Practice. | 03, 07 |
| 11 | Add Boss Rush for unlocked bosses. | 07, 08 |
| 12 | Prototype post-boss upgrades in a separate run. | 05, 07 |
| 13 | Make the web build installable and playable offline after caching. | Independent after the baseline |
| 14 | Record and replay a local personal-best ghost. | 07, 09, 10 |
| 15 | Implement a shared weekly campaign with limited, verified attempts. | 07, 14 |

### Preserve these strengths

- Automatic fire makes movement carry both aiming and dodging. Keep immediate Play, a skippable hands-on lesson, mouse, arrows, WASD, relative touch drag and the ability to change steering from Pause.
- Keep the expressive duck artwork, readable projectile silhouettes, Modern and Retro graphics, separate music/effects controls, reduced motion and keyboard access. Extend the existing visual language and synthesized audio.
- Keep 120 waves, ten galaxy bosses, four distinct ships, the five existing guns, the option to pass on a gun, and the Pulse/special swap. Keep the current no-account experience for solo play.
- Retain the fixed-step simulation, swept collisions, bounded visual effects, cached art, input/render separation, local saves, cross-tab checks, import/export and the single-file offline game. No engine rewrite or dependency overhaul is needed.

## Evidence and how to interpret it

The live review covered Home, Flight School, early combat, Pause, defeat, Hangar, Daily information and Galaxy Practice. One desktop mouse run ended on wave 2 after 40 seconds with 6,725 points and 22 kills. Input was intermittent during inspection. Portrait layout was checked at **390 × 844 CSS pixels** using a resized browser. Physical touch feel, real-device battery life, player retention, sound quality and human completion rates remain unmeasured.

The following engine observations are reproducible against the pinned commit. The tests used isolated copies of the gameplay sources. The original 68 engine and save tests passed. Appendix A adds four tests, of which one passed and three failed on that revision.

### E1. The game can praise a dodge and then punish it

In the default 480 × 300 single-run simulation the ship lost its shield, then three hearts. Every one of those four contacts came from an egg for which the engine had already awarded a close call. Match the projectile ID to `Impact.source` to distinguish contacts from different eggs.

| Egg ID | Reward tick | Contact tick | Elapsed at 60 Hz | Outcome |
| --- | ---: | ---: | ---: | --- |
| 84 | 763 | 769 | 100 ms | Shield lost |
| 107 | 921 | 926 | 83 ms | Heart lost |
| 258 | 1511 | 1518 | 117 ms | Heart lost |
| 500 | 2632 | 2638 | 100 ms | Fatal right-wing hit |

For egg 500, the game recorded a seventh close call, added 125 points and raised charge from 20.65 to 28.65. The pilot then moved right into the egg while the wing could still touch it. A simpler stationary fixture also reproduces the problem. Place a slow egg 18 game units to the side of a level Comet. It grants the reward and costs a heart. At 19 units it passes cleanly in combat, while the tutorial makes the player try again.

**Why it matters.** A player can only learn precision if the same movement has the same meaning every time. Fix the rule before making the wings more forgiving or tuning enemy speed.

### E2. Flight School and takeoff

- After the first kill, the defeated duck and impact were still visible while collecting and dodging. A lesson trace retained `koPoses[0].snap` and `impacts[0].life` at 0.16 seconds for hundreds of ticks. `Mission.tick` returns into `train` before their ordinary expiry code.
- An isolated runtime test reproduced held touch and keyboard movement stopping across the launch sequence. In a portrait arena the new ship stayed at x = 120 after ten ticks of continued input. A fresh press or drag moved it to about 151.7. Mouse motion continued. This was an input test with rendering stubbed out. Verify the complete path on real devices.
- The lesson teaches lining up, catching a star, taking an arrow and avoiding an egg. It does not show why the ringed ducks matter, demonstrate the value of a near miss, or require spending Blitz. The guide contains information that players can miss by going straight to Play.

### E3. Pacing and progression

A normal Flock lasts 29 seconds. Galaxy 1 opens with two Flocks and a 25-second Asteroids wave. Its first ordinary courier is eligible 12 seconds into wave 4, around **95 seconds** after takeoff, and needs space to spawn. Eight Flocks and three 25-second specials precede King Quack, about **307 seconds** plus field cleanup and the entrance. The game already has convincing variety. Its most distinctive encounters arrive relatively late.

| Scripted check | Result at the reviewed revision |
| --- | --- |
| 240 × 520, default pilot, stop on first loss | Won wave 120 in 54m 10s of campaign time |
| 480 × 300, default pilot, stop on first loss | Lost on wave 2 after about 44s |
| 480 × 300, default coverage harness | Reached the end using 52 wave restarts |
| 480 × 300, same rules, pilot also predicts trailing wing contact | Won wave 120 in 55m 23s without a restart |

The last comparison changed only pilot prediction. It is strong evidence that the bot is sensitive to collision geometry. The relative difficulty for human players remains unknown. The default coverage harness restores three lives on the failed wave so that later encounters get exercised. Never present that result as a player finishing in one run.

The reviewed campaign restarts at wave 1 on death. A successful scripted run takes roughly 55 minutes. A player can use Save & exit to restart their current wave later, but defeat clears that option. Preserve the stakes for people who choose them and offer a way to make progress over shorter sessions.

### E4. Menus and web behavior

- In portrait Practice, the initial Shield label crossed the Violet Reach banner and the banner covered the first marked ducks. The compact effects row starts at 3.3rem and the announcement at 3.7rem.
- Game over shows the score, kills, perfect waves, time and a clear retry. It gives no cause of death, comparison with the previous best, unlock target or direct boss retry.
- Daily is a six-wave seeded Comet run under Hangar. Practice starts at the beginning of a galaxy. Both are useful foundations for short sessions.
- The live site loads Umami. The reviewed source contains no gameplay event instrumentation. The downloadable game embeds the music and guide media. The live build loads them on demand.

## Project map

Paths are relative to the repository root. Start with the named functions and follow their callers. Line numbers in links refer only to the baseline.

| File | Relevant responsibilities |
| --- | --- |
| `src/engine/content.ts` | `fresh`, `Checkpoint`, `levelInfo`, `utcDay`, `guns`, `milestone`, galaxy and ship definitions |
| `src/engine/entities.ts` | `Hazard`, `Impact`, `Input`, `sweep`, `targetable` and squared `distance` |
| `src/engine/combat.ts` | `hull`, `incoming`, shield and defense order, `fire`, sustained Laser, `moveShot`, contact resolution |
| `src/engine/mission.ts` | `Mission.tick`, `train`, `begin`, `finish`, `damage`, `charge`, `kill`, `activate`, drops, scoring and state transitions |
| `src/engine/director.ts`, `finales.ts` | Formation admission, `squad`, `encounters`, `direct`, boss warnings, parts, HP gates and patterns |
| `src/engine/profile.ts` | Strict profile/backup validation, migration, settings and awards |
| `src/runtime.ts` | Frame accumulator, pointer capture, relative drag, steering lock, pressed keys, visibility and resize |
| `src/ui/useGame.ts` | `launch`, `finishLesson`, `show`, `remember`, `retry`, `synchronize`, focus, shortcuts and audio transitions |
| `src/App.vue`, `src/ui/` | HUD, panels, `Hangar.vue`, `Guide.vue`, `SavePanel.vue`, `Preview.vue`, `library.ts` and `style.css` |
| `src/graphics/battle.js`, `src/audio.js`, `src/music.ts` | Rendered feedback, interpolation, impact poses, sounds and music transitions |
| `src/main.ts`, `src/index.html`, `vite.config.ts`, `scripts/` | Web entry, analytics, bundling, media and generated offline file |
| `tests/`, `docs/development.md`, `.github/workflows/ci.yml` | Existing assertions, simulation, browser fixtures, build and deployment expectations |

### Engineering rules for this checkout

- Prefer small TypeScript changes and existing Vue patterns. Existing drawing and effects files are JavaScript. Keep edits there focused. Avoid converting unrelated modules.
- Resolve gameplay on fixed 1/60-second simulation steps. Keep the renderer and Vue from owning authoritative combat state. The HUD refreshes less often than the simulation. Events shorter than a HUD refresh need to be recorded when they occur.
- Use deterministic gameplay randomness. A particle, sound, analytic event or ghost must never consume the mission's random sequence or change entity IDs that affect movement. Avoid wall-clock or viewport reads inside the engine.
- Respect the difference between CSS pixels and logical arena units, the width cap on `span`, ship tilt, `top`/`bottom`, active modifiers and portrait limits. Existing hazards and pickups can survive wave boundaries.
- Keep the standalone root `index.html` generated. Edit sources and run the build. The hosted shell is `dist/index.html`. The root file is the downloadable build. Do not hand-edit either.
- Keep changes local. Tests should use isolated saves and fake analytics. Never overwrite an owner's actual browser profile, record, or live leaderboard to test a feature.

## 01. Make a close call mean the egg missed

**Finding E1.** Start in [combat.ts](https://github.com/aliaks-ei/quackvasion/blob/38f8f086ac963d796412968fad7fb06e5017f536/src/engine/combat.ts#L276-L383) and `Mission.train`. At zero tilt a Comet wing center is at (±10.8, +6). The combined wing and egg radius is 3.6 + 4 = 7.6. A stationary egg path can therefore hit at a horizontal offset up to 18.4. The current reward check starts when the center of the egg is just 3 units below the cockpit. The wing is still in its path. Delaying a popup alone would leave the score and charge bug in place.

### Resolve contact before paying a reward

1. Copy Appendix A into `tests/quackvasion-feedback.test.ts`. Run it on the untouched baseline. Preserve that evidence in your notes. Keep the fixtures deterministic.
2. Share a small, pure contact calculation between combat and the dodge lesson. Use the actual previous and current ship position, previous and current tilt, the projectile segment, and all three circles from `hull`. Check how `fly` caches the previous pose in each path. A finite `sweep` time means contact, including when a fast egg crosses completely within one step. Return the earliest contact and hull part when known. Keep bubble and Halo interception, immunity and Wisp behavior in combat.
3. For an ordinary egg (`!kind` or `kind === 'egg'`), distinguish **candidate**, **confirmed** and **ineligible**. This can be a couple of fields on the live hazard. Keep the current close-distance envelope, `part.radius + 13`, using a swept test so a fast pass is measurable. Record a candidate while the egg travels close enough. Passing the cockpit alone cannot confirm a clean dodge.
4. For a descending egg, confirm once it clears the rearmost collision extent of the entire tilted hull and is separating. A conservative threshold uses the largest of the current/previous cockpit y + 10 and each current/previous wing y + 7.6. Handle lateral exits and relative motion explicitly. A swept inward crossing always wins on that step. A wide miss pays nothing. Measure it with the same coordinates used by `incoming`. Do not add a fixed timer or wait for the egg to leave the screen.
5. On contact, interception, reflection, absorption, transformation, removal or a protected pass, void the candidate. A blink or immunity that overlaps the close pass cannot become a reward merely by ending before clearance. Clear pending eligibility on terminal state. Keep a confirmed marker on a surviving egg across a resize or wave boundary. A player chasing an already cleared egg later cannot get a second reward. Do not make such eggs harmless.
6. Apply all consequences in one place at confirmation. Increment `near` once, award 125 points via `award` and request 8 charge via `charge`. Keep the Volt third-skim spark rule and the existing 100 cap, active-Blitz exclusion and per-wave kill-charge accounting. Keep cue, score and analytics on that same event. Do not attempt to subtract a provisional award after damage. A provisional award can already have crossed a score threshold or fired Blitz.
7. For lesson 5 remove the separate `abs(dx) < 20 && abs(dy) < 16` rectangle. A contact restarts the exercise with a new egg and no penalty. Any genuine dodge, including an ample one, succeeds. Let a clean skim produce the same feedback in the isolated lesson. Keep the distinction between practice and a real score.

### Test a slightly more forgiving wing separately

After the above passes, try **3.4** in place of **3.6** for the Comet's outer wing against ordinary eggs only. This is a proposed playtest variant. It changes the outer edge from 18.4 to 18.2 at zero tilt. Verify with a fixture at 18.3, the same visual overlay at several tilts and short human tests. Keep the baseline as the shipping value until evidence supports a change. Avoid changing the universal hull used by rocks, beams, bosses or every other ship. Keep the lesson and the selected rule in agreement. A debug-only overlay showing both previous/current circles and the sweep is useful here.

**Acceptance**

- The first three tests in Appendix A pass with the original radii. Test ±18, ±19, a distant pass, a moving turn into the trailing wing and a fast diagonal crossing at both logical widths. Assert the exact absence of charge, score, combo refresh, spark and cue on a hit.
- Cover shield loss, immunity, bubble, Wisp, Halo, Volt, an egg erased by Blitz, an egg carried across waves and a resize during a pending pass. Include one clean skim followed by another 120 ticks. It pays exactly once.
- In `tests/combat.test.ts` revisit the test titled “Wisp reverses through eggs, Halo returns one, Volt earns its third spark”. It may expect immediate Volt credit. Advance its eligible eggs until clear and preserve the 3 × 8 + 25 = 49 charge assertion. A test that pays for an unfinished dodge should change its timing, never lose the assertion.
- Run the default single-run diagnostic and log candidate, contact and reward ticks per hazard. The exact pilot path may change once the old rewards disappear. Assert the rule on each pass, not a particular final score.

## 02. Clean up Flight School and keep steering through takeoff

**Finding E2.** There are two separate failures. Short-lived visuals survive for entire lessons. A held key or touch gesture can stop moving the ship when the real run begins. Both hurt the player's first impression of the controls.

### Expire visuals in every active lesson

- In `Mission.tick` move the common expiry of `koPoses` and `impacts` ahead of the lesson return or call one shared function on both paths. Decrement once per active simulation step. Preserve the normal defeat and finale behavior. Check the existing `moveParticles` call before moving any other timers.
- Audit `snap`, hit flashes, upgrade text, pickups, trails and hit particles during transitions. Allow useful feedback to finish. Clear stale effects at a step boundary only where they cannot still be meaningful. Avoid driving the normal enemy director, scoring, medal logic or combat clocks in the lesson.
- Preserve Skip and replaying Flight School from Pause. A suspended mission must return to the same paused state, including wave, loadout, position, charge and steering preference.

### Hand off live movement once

Follow `runtime.start → reset`, `useGame.show → host.reset` and `finishLesson → launch → host.steer`. The last call resets input again. Restoring the steering mode alone loses the actual pressed keys, touch ID and offset. Repeated keydown events are intentionally ignored.

1. Before leaving the first lesson, capture just the active movement keys, steering mode and active gameplay touch/pen contact, including its ID and latest logical position. Keep the last pointer position up to date through resize. Only include contacts still held. Retain the current behavior for mouse steering and the small movement threshold that chooses a device.
2. After **all** launch and UI resets, restore eligible movement exactly once. Rebase relative drag as `newShipPosition − latestPointerPosition`. Keep pointer capture on the gameplay surface. Moving the same finger now moves the ship without teleporting it to the old lesson position.
3. Keep the transition synchronous when possible. If deferred, respect intervening keyup, pointerup, pointercancel, lost capture, blur and visibility changes. Clear invalid movement. Do not transfer a menu tap, Skip activation, secondary touch, held Space, Q or an old accumulator.
4. Apply this to first takeoff, including a deliberate Skip while a separate movement control is held. Continue clearing all transient input on ordinary pause, retry, steering change, Home and return from a manually replayed lesson.

**Acceptance**

- Appendix A's fourth test passes. Confirm the defeated duck and impact are gone after 30 ticks in lesson 2. Verify active-run effects still expire at the original rate.
- Hold Right or D during the final lesson. Cross the transition without another keydown. After ten active ticks the new ship has moved right. Keyup stops it. Repeat with a release immediately before transition and with two opposing keys.
- Use the existing Playwright touch harness or a real `touchStart`, then `touchMove` with the same identifier across takeoff. Confirm no jump, no extra finger required and no accidental Blitz. Repeat with cancel, blur, a different pointer, a mouse and keyboard lock. A pair of new taps would miss this bug.
- Replay from Pause and exit. Confirm no replacement save, extra life, charge, score, time or unlock from the lesson.

## 03. Protect the portrait playfield and make Resume safe

**Finding E4.** In `src/ui/style.css` a 1.35rem effects row beginning at 3.3rem overlaps a banner starting at 3.7rem. Raising one element's z-index only changes which message is hidden. In a shooter the player also needs a clear view of the first target.

### HUD and announcements

- Lay out the top HUD, effects and announcement in a compact shared flow at narrow widths. Include safe-area insets, the boss seal count and long names. Give active threats, hearts, charge and warnings priority. Shorten chips or defer a low-priority galaxy title if vertical space is tight. Keep the field visible where the first formation appears.
- Give effects a stable location so that Shield expiring cannot make a banner jump into combat. Keep a readable shape or label alongside color. Avoid rendering several persistent lines of instructions over approaching eggs.
- Preserve pointer pass-through for passive feedback. Keep Pause and Blitz touch controls reachable and clear of system gestures. Aim for at least 44 × 44 CSS pixels per primary touch target. Do not move the player's hitbox to compensate for a layout problem.

### Resume countdown

- Route all explicit ways to resume through one path in `useGame.ts`. Start with **3, 2, 1 at 400 ms each** as a tuning proposal. Draw the frozen arena behind it. Leave fresh Play and instant Retry immediate. Returning to the browser must stay paused until the player chooses Resume.
- While counting down, keep the mission, effects, projectiles, pilot time, wave time, slow motion, buffs and music progression frozen. Use foreground real time for the countdown. Clear stale input and reset the runtime timestamp and carry before the next simulation step. Consume the activating event so it cannot also spend Blitz or swap guns.
- On blur, tab hide or a second pause, cancel the countdown and show Pause. Avoid stacked timers. Under reduced motion show static changing numerals. Respect sound preferences. Make the state visible to a keyboard or screen-reader user without announcing every game tick.

**Acceptance**

- Start Violet Reach in Practice with Shield active at 390 × 844 and 320 × 568. Also check landscape, a wide desktop, long titles, both art modes, multiple buffs, `.seal-count` and safe-area padding. Assert no intersection of visible HUD text bounds, then inspect the first marked ducks in a screenshot.
- Pause just before impact. Wait longer than the countdown without pressing Resume. No progress. Resume by keyboard and touch, interrupt midway by hiding the page, then resume again. No catch-up damage, accidental activation or skipped countdown.
- Update `tests/browser.mjs` where a Resume click is immediately followed by input. Wait for the actual interactive play state. Avoid fixed sleeps and avoid using the presence of the canvas as evidence that combat resumed.

## 04. Learn where people struggle

**Findings E2–E4.** A lost run can mean unclear controls, a missed reward, an invisible hit or good difficulty. The current simulator cannot distinguish those. Add measurement before changing pacing. Keep the existing pilot as a historical comparison.

### Minimal gameplay events

`src/main.ts` only injects Umami for `quackvasion.win`. Keep this boundary. Use the existing tracker with a small typed wrapper and a fake sink for tests. Record events from actual transitions, including a confirmed close call and a successful activation. Do not poll HUD text, count button clicks as successful actions or infer a new run from each `remember` call.

Proposed event names and properties follow. Include a short ruleset version, mode and coarse viewport bucket (portrait or landscape). Include actual steering (keyboard, mouse, touch or unknown) where known. Touch can still leave the runtime in `auto`. Record the input that actually moved the ship. Use bounded numbers, enums and booleans. Keep numbers in seconds or wave numbers with documented units.

| Event | When it fires | Additional properties |
| --- | --- | --- |
| `lesson_end` | Once per lesson exit | completed or skipped, last step, replay |
| `run_start` | Once on entering a playable run after Flight School | fresh, retry, galaxy retry or continue, start wave, first attempt on this installation, assisted |
| `wave_enter` | Once per real wave entry, including launch | wave, elapsed active seconds, current lives, first-attempt flag |
| `first_power`, `first_skim` | Once each per attempt on actual collection or confirmation | wave, elapsed seconds |
| `blitz_ready`, `blitz_used` | First ready and first successful activation per attempt | wave, elapsed seconds, number of eggs cleared on use |
| `courier_seen`, `special_taken`, `weapon_swap` | First actual spawn, first special collected, first successful swap | wave, elapsed seconds, gun where appropriate |
| `run_end` | Exactly once on loss, victory, explicit abandon or Save & exit | outcome, wave, cause if known, elapsed, first attempt, used Blitz, took special, assisted |
| `retry` | On starting again from results | prior mode, prior wave, retry type, within 10 seconds |

- Decide how to identify a first attempt without a persistent identity. Proposed definition is the first fresh Campaign start on that browser installation, recorded with one local boolean. Exclude lesson replay, Practice, a restored save and Daily. A migrated profile with prior progress is returning. Keep the cohort flag on subsequent events for that attempt. A cleared browser profile is a new installation. A trained flag alone cannot distinguish a real attempt from a skipped lesson.
- Use an in-memory once-per-attempt guard. A single terminal event should survive duplicate callbacks during explosion, victory, persistence and page hide. A loaded checkpoint starts a continued segment tagged as such. Avoid comparing continued segments with fresh attempts. If the tracker loads late, allow a small bounded in-memory queue, then discard unavailable events. Tracking failure must never stall Play.
- A hidden tab means **unknown**. A deliberate Save & exit is a separate outcome. A new game replacing a previous save is a separate deliberate action. Do not label every pause, browser close or interrupted session a quit.
- No raw input paths, replay files, player names, persistent player IDs, save contents, free-form text or exact screen dimensions. No calls from dev, browser tests, the downloadable file or offline queues. No per-frame events.

### Answer these questions

| Question | Calculation |
| --- | --- |
| Do newcomers get to wave 3? | First fresh Campaign attempts that entered wave 3 divided by first fresh Campaign starts. Report the sample size. |
| Do they discover and use Blitz? | Report first readiness per start and first use per ready attempt. Compare time to each action. Late readiness and a missed cue need different fixes. |
| Do they get to choose a different weapon? | Count first courier appearances per start, then special pickups per appearance and swaps per pickup. Passing on a weapon is valid. |
| Does defeat invite another run? | Same-mode retries begun within 10 real seconds of results becoming interactive divided by eligible deaths. Report boss practice separately. |
| Which waves lose people? | By wave, compare explicit abandons, saves, deaths and entries. Keep unobserved endings separate. Split by viewport, steering, assists and ruleset when the sample permits. |

Use event counts with the specified guards or verify funnel semantics before interpreting a dashboard. Several attempts can occur within one analytics visit. Track early results before and after each feature change. No baseline human percentages are known. Investigate a lower completion rate alongside reports of fairness and replay interest before reducing difficulty.

### Improve the diagnostic pilot

In `tests/simulate.ts` add an opt-in wing-aware policy. Keep the original one selectable and print the policy and whether restarts are enabled. The old policy predicts danger around the cockpit row but can move sideways into an egg still crossing the wings. In portrait it can also target `height − 46` where the legal bottom is `height − 58`. Clamp prediction to the mission's actual bounds.

- Appendix B gives the exact cost adjustment used during review. It is an approximation inside the bot. Use it to compare results. For a durable policy predict the endpoint of the chosen move, include the trailing wings for several subsequent ticks and use real ship dimensions. Keep gameplay code independent of pilot choices.
- Repeat an early-game matrix with fixed game seeds, five logical arenas (480 × 300, 533 × 300, 620 × 300, 240 × 520 and 240 × 427), 11 target rows (`m.bottom` minus 0 through 50 by 5) and decisions every 4, 6, 9 or 12 ticks. Stop on death or entry to wave 6. This is 220 scripted cases. The original pilot reached wave 6 in 105 of 220 cases. The extra prediction cost reached it in 220 of 220. These are correlated deterministic scenarios. Human completion rates remain unknown.
- Record arena, ship, stage, admitted formations, first pickup, first Blitz, first gun, hits by cause, last reward and projectile ID, wave reached and restarts. Keep coverage and single-run outputs separate. Compare the same pilot and ruleset across changes. Do not ship slower eggs or a smaller ship simply to improve this metric.

**Acceptance**

Use a fake collector. Check Skip → Play → Pause → Resume → death → Retry, Save & exit → Continue, victory, an unavailable tracker and a hidden tab. Exactly one start per segment, one ending per observed outcome and no unintended production traffic. Verify both pilot policies, report restarts and keep seeds reproducible. Schedule the human checks in the final QA section when willing testers are available.

## 05. Make a skillful dodge worth doing

**Finding E1.** A normal kill contributes up to 1.15 charge. A clean skim grants 8, roughly seven ordinary kills. The small “Close!” label hides this relationship. It is a useful reason to move toward danger, especially in an auto-fire game. Teach that payoff through the game itself.

### Feedback and combo

1. On a confirmed skim, draw a brief cyan trail near the actual point of closest approach, play a short rising cue and show the gain, for example `+8 Blitz`. Store a compact point when a candidate gets close. Skip the moving trail under reduced motion and retain a short readable static cue. Keep the signal visible with sound off and distinct without relying only on cyan.
2. Compute the displayed gain from the actual difference in charge. A rise from 97 to 100 grants 3. At 100 or while active, do not claim new charge. Show “Close!” or the score where useful. Preserve the existing Blitz-ready cue and make a third Volt spark understandable without drawing three overlapping labels. Allow decimals when meaningful, and avoid displaying a rounded zero gain.
3. Proposed starting values are a 180 ms trail, at most one rising sound every 90 ms and merging nearby labels within 150 ms. Preserve credit for every qualifying egg. Use existing particle and label budgets. Keep damage and warnings audible. The audio and visuals may coalesce independently of scoring.
4. Refresh the **remaining time** of an existing kill chain to its normal 1.75 seconds on confirmation. Keep its current multiplier, with the existing ×5 cap. An expired chain stays expired. A skim cannot create a chain, increment the multiplier or revive one after a hit. If a different egg costs a heart on the same tick, the damage still breaks the chain. Retain the current shield behavior.
5. Explain the behavior in the guide with one sentence, for example “Skim an egg to charge Blitz and keep your combo alive.” In combat give the player a brief visual link between a skim and the meter. Avoid permanent extra HUD text.

### Prototype golden feathers on Blitz

The current `Mission.activate` clears hazards and beams, awards 50 points per ordinary egg, grants at least one second of immunity, sets a 0.62-second ring and provides 3.2 seconds of boosted fire. Preserve the minimum tier 3 during Blitz and the existing 0.63 reload multiplier. The proposed change makes the cleared field visibly strike back. Compare it independently from the combo change.

- Capture eligible ordinary eggs and their positions before they become inert `copies`. Keep the original clear and the 50 points exactly once. Beams, bolts, mines and shards stay cleared without becoming damage sources. Never run collision a second time on `copies` or `echoes`.
- **Prototype defaults.** Turn up to 12 of the eligible eggs into damaging golden feathers. Choose them in a deterministic order, for example nearest the ship then ID. Each seeks a living, targetable ordinary duck within 96 logical units. Use stable distance and ID tie-breaking. Travel briefly, deal 1 damage once on contact and expire after 0.45 seconds. Limit to two feather hits per target per activation. Unused feathers fade. No target is a valid outcome.
- Reuse the normal shot contact and defense path, including intervening armor, escorts, shields and target validity. Check `contacts`, `blocked`, `strike` and `guarded` before calling `Mission.hit`. A direct HP subtraction bypasses those rules. Exclude bosses and boss modules from the first experiment. Never pierce a phase gate. Cancel on mission end. Do not let a dead target or reused ID be hit again.
- Pay normal kill/drop rewards once through the established path. No second egg-clear payment, new feather chain or active Blitz refill. Keep the damaging simulation independent from the number of rendered effects. Avoid random target selection or a full sort of every entity each tick.
- Keep the experiment in an explicitly selectable unranked ruleset until measurements support promotion. Record kills due to feathers, score per wave, extra hearts, frame time and boss duration. A bonus that crosses `milestone` more frequently can make an hour-long run much easier.

**Acceptance**

Test +8, a partial top-up, a full meter, active Blitz, Volt's third spark, expired and live chains, cap ×5, damage and multiple same-tick skims. For feathers test zero eggs, more than 12, mixed hazards, a shielded target, disappearing targets, an empty arena, a boss entrance and a phase boundary. Compare identical inputs with effects enabled, muted and reduced. The gameplay outcome must match for the same ruleset.

## 06. Redesign the first 90 seconds

**Findings E2 and E3.** A player can die before seeing a weapon choice or understanding why an egg matters. Show the distinctive decisions early while keeping the main campaign intact. Give each introduction room to be seen and acted on.

### Add a hands-on Blitz step to Flight School

- Retain line-up, star, Power Up and dodge. Mark the relevant training target with the same green ring as real formations. Connect the last marked kill and the falling arrow. Suggested copy is “Clear the green rings for a power-up.” Keep prompts short and switch them with the current input device.
- In the dodge step, seed the **lesson only** near a full meter, for example 92. A legitimate skim fills it. Explain “Close dodges charge Blitz.” A safe wide dodge also succeeds. If the meter remains short, show a brief assisted fill so precision is optional. Repeated contact restarts a safe exercise. Keep Skip available throughout.
- Set up a small harmless fan of eggs. Wait for the player to activate Blitz. Show the real charge gauge and the relevant action, Space, mouse click or a touch button. A player already dragging can use a second touch. Let the real clear, ring and accelerated fire play visibly before takeoff. No forced activation in a live run.
- `activate` currently refuses any lesson, the normal HUD is hidden in training and `useGame` auto-finishes lesson 6 after 0.75 seconds. Update the guard, step routing, canvas/UI handlers and the tutorial tick path together. Only the dedicated ready step may activate. Distinguish “waiting for Blitz” from “demonstration complete”. Make sure the ring and firing timers actually advance while `train` owns the tick. Preserve the intent of Appendix A if step numbers change.
- Lesson actions must leave the subsequent mission's score, lives, weapons, charge, RNG, campaign checkpoint, achievements and gameplay analytics unchanged. A replay invoked from Pause must restore the suspended mission. A first launch must keep the requested mode and movement through the handoff.

### Schedule the opening in Campaign

Times below are **active simulation time after takeoff**, excluding Flight School, pauses and menu time. Use wave-local logic so a checkpoint restart produces the same event once per attempt at that wave. Allow for transitions and cleanup. The player retains control throughout.

| Target time | What the player sees and does | Implementation and fallback |
| --- | --- | --- |
| 0–10 s | Line up and pop an easy formation. Read the green rings. | Keep an inviting group near the firing lane. Delay overlapping threats long enough to see the first kill. Keep auto-fire. Reuse marked targets and suppress redundant banners. |
| 10–20 s | A guaranteed first Power Up opportunity. Catch the arrow and see fire improve. | Let an early successful clear drop normally. If the marked group escaped, ensure a reachable opportunity by the end of the window. If the first arrow escaped, offer a single recovery path. Never grant two upgrades from this promise. |
| 20–35 s | See slow, well-spaced eggs with a clear escape lane. Discover the charge gain. | Shape a small readable pattern across late wave 1 and early wave 2. Allow broad dodges. Let the player choose the riskier route. Avoid simultaneous new text, a large squad and a dense fan. |
| 35–45 s | Earn and spend a first live Blitz with enough eggs on screen to see its value. | Tune encounter and charge opportunities for a typical engaged player. If needed, grant a clearly signaled, once-only Campaign starter bonus to reach readiness. Never penalize early use or award a second free Blitz. |
| 45–60 s | Meet a weapon courier and its escorts. Decide whether to take the gun. | Reserve three slots in wave 2. Signal its cargo and how to switch back with Q or the existing touch control. Let the drop pass without a penalty or modal. |
| 60–90 s | King Quack appears, telegraphs a recognizable attack and retreats. | Give the crown and one safe-gap pattern a short appearance. Clear a corridor in Asteroids. This is a preview. The real boss, full health, phases and payoff remain at wave 12. |

### Implementation traps

- Use `director.squad`, `encounters`, `Mission.kill`, `collect` and drop expiry. Track first-arrow eligibility by source and whether a qualifying arrow is already in flight, caught or missed. Invalidate the rescue when the original is collected. Do not let a later power loss start the gift over. Preserve normal recovery in later waves.
- `killCharge` has a 78-point per-wave cap. Check real first-ready times with and without skims before choosing a starter bonus. A starter bonus must use `charge` and respect the cap at 100 and active Blitz. Keep the early assistance state in wave snapshots when it must survive Continue. A repeated attempt cannot carry farmed rewards forward.
- In galaxy 1 Campaign, **move** the wave 4 courier to local wave 2 at roughly age 16 seconds (29 + 16 = 45). Reserve space before then so `room(m, 3)` can succeed without despawning threats. Preserve the conditional clean wave 8 courier and the wave 11 courier. Resolve the local-2 utility drop at age 18 explicitly. The current `!sentCourier` condition would suppress it. Proposed default is to defer that utility until the courier encounter ends or move it to the vacated wave 4 slot. Avoid four-courier medal exploits. Leave Daily waves 2 and 5 alone.
- Wave 3 starts around 58 seconds and lasts 25. For the flyby try wave age 8–14 seconds. Reserve a safe area early, including rocks already in flight. Telegraph one gap before the attack and keep it reachable on both arena shapes. If the lane is unsafe, show only the entrance and retreat. Reuse art and warning language. No `Boss` death, health bar, boss music transition, record, unlock, victory condition or boss-practice entitlement from the flyby.
- Scope the above opening to the first galaxy of Campaign. During the staged implementation, confine it to the normal non-Daily, non-Practice path, then narrow the condition as soon as Arcade exists. Keep the same gameplay opportunities on repeats. Shorten already learned text. Do not alter unrelated seeded runs.

**Acceptance**

Trace an engaged pilot, a player who misses every offer, a player who clears the marked group early and a player who presses Blitz as soon as it lights up. Include a full field at the scheduled courier time, death during the flyby and Continue at waves 2, 3 and 4. Log actual offer and use times separately. Confirm there is a readable, winnable route in portrait and landscape, one first-courier slot, still exactly ten real galaxy bosses and no automatic use of Blitz or collection on behalf of the player.

## 07. Split Campaign and Arcade without losing a save

**Finding E3.** A full run took about 55 minutes in two successful simulations. A death late in the current game can erase almost that entire run. Some players enjoy that risk. Others want to learn one galaxy at a time. Make the choice explicit and the cost of failure predictable.

### Mode contract

Use one explicit run mode at launch and derive termination, retry, save and score eligibility from it. Avoid adding more positional booleans to `launch(checkpoint, galaxy, daily, training)`. Keep a small discriminated TypeScript union or equivalent. Keep Flight School outside scored modes. The table defines intended behavior, including later items.

| Mode | Entry | On loss or retry | Writes allowed |
| --- | --- | --- | --- |
| Campaign, primary Play | Wave 1, saved wave or earned galaxy start | Retry current galaxy | Campaign snapshots and best, assists label, career progress, ships, cosmetics and existing medals |
| Arcade | Wave 1, one continuous 120-wave run at full speed | Start again at 1 | Own best, highest wave and exclusive medals. No Campaign save writes |
| Daily | Six waves, UTC seed, Comet | Today's challenge | Dated Daily result and existing Daily achievements. Preserve existing intentional career credit once. No Campaign save writes |
| Galaxy Practice | Start of a selected unlocked galaxy | Same galaxy | No career, save or records |
| Boss Practice | Selected encountered boss | Same boss | No career, save or records |
| Boss Rush | Sequence of unlocked bosses | First boss of the sequence | Separate Rush record if enabled |
| Upgrade experiment | Fresh standalone run | Start over with no traits | No established records or unlocks |
| Weekly | Server-issued rules and attempt | New attempt only when available | Server-verified Weekly result only |

Keep Home simple. Play or Continue stays the default. Show the Campaign checkpoint and what Retry will do. Give Arcade an explicit choice with “120 waves. One run. No checkpoints.” Put extra modes under the existing secondary navigation. Make starting Arcade, Daily or Practice safe with an active Campaign save. Explicitly replacing a saved Campaign should retain the existing confirmation pattern.

### Two distinct Campaign snapshots

1. **Continue** retains the existing start-of-current-wave semantics. `Mission.begin` updates `m.checkpoint` after assigning the level, shield and galaxy bookkeeping. Save & exit on wave 17 returns to the start of 17. Use the existing checkpoint data, never reconstruct a new ship from the current wave number alone.
2. **Galaxy retry** is an independent immutable copy of the wave-entry snapshot at 1, 13, 25, …, 109. For wave `w` the normal start is `1 + floor((w − 1) / 12) × 12`. Capture on genuine galaxy entry after the preceding boss bonus. Launching another wave via Continue cannot move the anchor. Never mutate the anchor while the player is flying.
3. On fatal damage, atomically replace the stale current-wave continuation with the retry state and keep the result for display. If the tab closes during the explosion, reopening must offer the same galaxy retry as the results button. Keep the anchor usable across repeated losses. On final victory clear both resumable states exactly once. Do not construct wave 121.
4. Proposed retry policy restores the entry score, gun tier, current weapon and reserve, charge, recovery, courier count, magnet flag, elapsed game time and run statistics. Restore the entry shield and at least three lives, capped at five. Reset transient hazards, attacks, immunity, combo and effects as on a normal launch. Keep the player's chosen unlocked ship and cosmetics consistent with the existing Continue behavior. Lock competitive loadouts separately.
5. Roll back **run** totals to the snapshot. **Career** totals, earned cosmetics, unlocks and personal bests remain monotonic. Rebase the delta-tracking `baseline` on the restored pilot before any `remember`. A retried section can earn new lifetime kills through new play. Restoring a snapshot may never pay for old kills, bosses, points or hearts twice. Verify the 50,000-point heart threshold on both sides of a rollback.
6. Keep existing cosmetics accessible and existing medals earned. For new rewards, a proposed minimal set is a crown trail earned for a first Campaign galaxy clear and separate Arcade medals for clearing galaxy 1, reaching galaxy 5 and completing all 120 in one run. Use the existing Hangar preview and make requirements visible. Keep new medal data separate from the current three-bit mastery mask. Never lock a previously available color.

Example. Enter wave 13 with 180,000 points, Laser, tier 3 and two hearts. Save during wave 17. Continue resumes the original wave-17 entry. Lose there and Retry returns to wave 13 with 180,000 points, Laser, tier 3 and three hearts under the proposed floor. A saved best above 180,000 stays intact. A Daily or Arcade loss never replaces this Campaign checkpoint.

### Persistence and migration

- Audit `src/engine/profile.ts`, `progress` in `useGame.ts`, `latestCareer`, `synchronize`, `persist`, `remember`, `retry`, `SavePanel.vue`, `tests/backup.test.ts` and `tests/saves.mjs`. The latter uses explicit storage keys. `Mission.finish`, `finale`, `onWave` and end music currently infer outcomes from `day` and `practice`. Replace those inferences where they no longer describe the selected mode. A mode must be known before its first wave is initialized.
- The reviewed profile is v3 in `quackblitz.career.v3`. The strict validators derive keys from factories. Adding a key before handling old data can make every good save look corrupt. Proposed migration is v2 → validated v3 → validated v4. Read the new `career.v4` first and retain fallback reads of `career.v3` and `career` when the newer key is absent. The storage helpers already prepend `quackblitz.`. Keep legacy data intact. Avoid silently substituting older progress when a current record is damaged.
- Validate a copy of the old shape, migrate with defaults only for genuinely absent fields, validate the entire result, then persist in a single write. Keep unknown future versions, invalid fields, impossible ship/weapon combinations, out-of-range values and non-finite numbers rejected. Report failure without replacing valid data. Check version, current-wave/anchor relationship and `day === 0` for Campaign data. Do not weaken `exactKeys`.
- Preserve a legacy checkpoint exactly. An old wave-17 save has no wave-13 snapshot. Use a labeled one-time legacy fallback at 17 until the player reaches wave 25. Never invent the earlier score or push the owner back four waves. Preserve the previous best as a visible legacy best. Do not silently classify it as a new verified Arcade score.
- Preserve both accepted backup format names, `quackvasion` and `quack-blitz`, envelope version 1 for old imports, and the 64 KiB limit. Version any incompatible new exports. Include settings, new unlock state, both Campaign snapshots and separate record fields. Keep bulky ghost recordings out of save backups. Test import/export in the web and downloaded builds.
- Update the `storage` event listener in `useGame.ts` to recognize `quackblitz.career.v4` as well as the existing keys. Include new progression fields in stale-write detection. Keep cosmetic-only edits distinct. Re-read the latest storage before writing. A newer save imported in another tab must win over the paused older session. Verify quota failure, disabled storage, interrupted migration and stale tab after an app update. Keep play available in memory and make unsaved progress visible when storage fails.

**Acceptance**

Use fixtures for 1, 12 → 13, 17, 24 → 25, 109 and 120, including death during a callback, refresh during defeat, boss bonus, Continue, several retries and final victory. Test a valid v2 save, v3 with reserve, v3 with no checkpoint, malformed and future backups, settings-only changes, two tabs and failed writes. Round-trip a new backup. Compare Campaign snapshots and records before and after every other mode. Verify Arcade death restarts at 1 and Arcade Pause offers no persistent continuation.

## 08. Give a useful result and one-press retry

**Finding E4.** A total score is useful after a good run. After an unexpected death the player also needs a concrete reason to try again. Keep the existing fast restart.

1. In `Mission.damage` capture a small immutable lethal-hit record after all defenses and only when lives actually reach zero. Save cause, wave, tick, source and the actual hull part if known **before** `onWave` or the defeat sequence. `Impact` expires after about 0.16 seconds, while the explosion lasts about 1.85 seconds. `wingHit` can describe an earlier hit. Neither is reliable on the result screen.
2. Translate causes into short human language. Examples include “An egg clipped your right wing”, “Caught in a beam” and “Hit an asteroid”. Cover egg, rock, bolt, mine, beam, body, shard and an unknown fallback. Only name a wing when the collision calculation identified it. Do not guess from the last flash.
3. Snapshot the appropriate previous personal best **before** any save updates it. Compare against the same mode, assist status and challenge day or rules. Show a new best and gain, a tie or the gap to beat it. Avoid comparing a first attempt with a fictitious old score. Show current wave, score, kills, perfect waves and time without pushing Retry off a small screen.
4. Add one relevant next goal. Derive it from `ships[].unlock`, real galaxy completions and the next boss. Halo requires galaxy 1, Wisp 3 and Volt 5. For a death on wave 11, “Beat King Quack on wave 12 to unlock Halo” is more useful than a generic progress bar. Suppress stale unlocks for owners who already have them.
5. Default focus and Enter/Space go to “Retry galaxy 2”, “Retry Arcade” or the appropriate mode. Let focused secondary actions work normally. Prevent held Space from spending Blitz and immediately retrying through the explosion. Keep Home available.
6. Add “Practice King Quack” or the corresponding last real boss when eligible. Track a boss encounter when its actual fight starts in Campaign or Arcade. The preview flyby and Practice do not count. Offer the same selection in Hangar next to Galaxy Practice. Previously cleared bosses can be inferred from completed progress. Do not infer an unplayed boss just from a galaxy unlock.
7. Boss Practice launches directly at `(galaxyIndex + 1) × 12` with a fresh, disclosed loadout. Proposed start is the selected unlocked ship, three hearts, normal entrance shield, Pulse tier 3 (`gun = guns[2]`) and no free Blitz. Start with the normal telegraph and all phases. Preserve the existing full-galaxy option. Practice Again repeats that boss. Returning Home leaves the Campaign save unchanged.

**Acceptance**

Test shield then lethal center hit, armor/reflection, each cause, a real wing collision followed by another cause, first score, tie and new record. Test one-button retry, a focused practice action, an unavailable boss and the tenth boss. An example result for the E1 trace may say “An egg clipped your right wing”. The separate 6,725-point live run has no verified lethal source. Do not combine those observations.

## 09. Bring Daily to Home and make it worth sharing

**Finding E4.** Daily already offers a short seeded six-wave run with a fixed ship. Its location makes it easy to miss. Preserve the one-action main game and give the short option a clear place on Home.

- Add a secondary “Daily · 6 waves” action with today's rule and best, accessible with touch and keyboard. Start in one action. Keep Hangar as an alternate entry. Keep Continue and Daily visually distinct. Do not turn Home into a list of every proposed mode.
- Derive the UTC day once at launch. Use the same rule and Comet loadout on retries that day. Refresh an idle Home at the date boundary or on return. A run crossing midnight keeps its original day and rule. Label a new start as today's challenge if the day changed. An older finishing run cannot overwrite a newer daily record. Retain the lifetime Daily win achievement.
- Choose one modifier deterministically per day from a versioned rotation. Make the rule visible before launch and in Pause and results. Use **normal** as a control. Keep the same seed and deterministic outcomes for identical rule, arena and input. Different arena dimensions can affect play. Avoid promising a globally fair ranking from a date seed alone.

| Proposed modifier | Rule to implement | Guardrail |
| --- | --- | --- |
| Double eggs | Pair eligible ordinary egg emissions with a visibly separated second lane. | Keep center gaps reachable on 240-wide arenas. Respect projectile caps and warning patterns. Exclude scripted boss walls and non-egg hazards until validated. |
| Permanent Ricochet | Grant Ricochet at launch and retain it across hits, drops and swaps. Gun-tier changes still work. | Replace incompatible courier rewards with a useful existing pickup. Hide misleading swap hints and keep the special-weapon rules scoped to this day. |
| Blitz-only scoring | Score the activation’s egg clear and eligible scoring events while Blitz is active. | Keep kills, collection, charge and dodging functional outside Blitz. Tag score sources so spending the meter still scores the clear. Define the treatment of wave bonuses explicitly. Proposed default excludes automatic wave bonuses. Test that the rule offers scoring opportunities before the final fight. |

Implement scoring at the award boundary. Track the effect on score-based extra lives. Test all ten possible Daily bosses, both arena shapes and each modifier. The normal day should reproduce the reference behavior after shared correctness fixes.

### Share only when requested

Add a result action that formats compact plain text such as `Quackvasion · Daily 2026-12-18 · Double eggs · Wave 5/6 · 42,700 · https://quackvasion.win/`. This is sample copy. Use the run's actual recorded day, modifier and result. Use the system share sheet when available from a direct gesture, then a Copy option or selectable text if unsupported. Treat a canceled share as a cancellation. Never auto-post or silently copy. Only generate a challenge deep link if the app can route it correctly on a later day.

**Acceptance**

Test direct launch with a saved Campaign, same-day determinism, UTC rollover, a suspended tab, old results, no prior daily score, unsupported sharing, denied clipboard and cancel. Confirm no loss of normal records and no accidental retry from Share.

## 10. Let players slow Campaign and Practice

**Reason.** The player may understand the dodge and still need more time to execute it. Reduced motion addresses distracting visuals. A speed control addresses reaction time. Keep these settings independent.

- Offer 100%, 85% and 70% as proposed presets in Settings and eligible Pause screens. Explain the effect. Apply to Campaign, Galaxy Practice and Boss Practice. Keep Arcade, Daily, Boss Rush and verified Weekly at 100%. Preserve the preference while in an ineligible mode. Keep Flight School accessible without affecting a ranked start.
- Scale the foreground elapsed time added to `carry` in `runtime.ts` by the selected factor. Keep the fixed `STEP` and the cap on catch-up work. Continue sampling input and rendering every frame. Preserve the engine's own slow-motion sequence. Keep music pitch, menus and resume countdown on real time. Ensure animation interpolation and wave progress use the new carry.
- Track an assisted Campaign attempt if speed ever drops below 100%. Persist that status across Save & exit and galaxy retries for that run. Switching back to full speed cannot relabel a score. Keep assisted bests separate and allow ordinary Campaign unlocks. Document game-time vs real-time reporting. Preserve strict settings migrations and current keyboard access.

**Acceptance**

At 60 rendered frames per second for 10 foreground seconds, expect about 600, 510 and 420 simulation ticks respectively, within rounding. Test high refresh rates, slow frames, hidden tabs, changing speed while paused, full-speed competitive launches and restoring the saved preference. With identical per-tick inputs, the same number of simulated ticks should produce the same combat outcome.

## 11. Add Boss Rush

**Reason.** Once someone learns a boss, reaching the next one normally takes several minutes of regular waves. A sequence of familiar bosses offers a compact test of pattern knowledge, defense and Blitz timing. It reuses encounters that already have dedicated art, music and phases.

- Use the encounter list from 08. Enable Rush after the first real boss is unlocked. Show how many of ten are available and which boss is next. A single unlocked fight is acceptable. Capture the ordered list once at the start. Never include a boss merely because its galaxy is selectable.
- Proposed rules are one selected unlocked ship, three lives, Pulse tier 3, initial shield, zero charge and full speed. Carry lives, weapon, gun tier, reserve and unused charge. Use the usual boss-entry shield. Clear transient hazards, shots, pending drops, stale visual objects, active Blitz, combo, temporary buffs and timers between fights. Reset ship ability cooldowns consistently at each entrance. Keep the score, earned hearts and cumulative active time.
- In `Mission.finish` route the end of each Rush boss to the next actual boss wave. Reuse normal boss initialization, warning timings, gates and music. Do not step through intervening Flocks, issue Campaign bonuses for skipped levels or trigger a Campaign ending. Provide a short safe transition, for example 1.5 seconds, and a visible count such as “Boss 3 of 6”. Avoid carrying part IDs or old beams into the new encounter.
- Results show bosses beaten, time and score. Retry from the first boss with the original starting rules. Keep a separate optional best only for equivalent lists and rules. No galaxy checkpoint, progression or achievement writes. Practice access remains available without affecting Rush.

**Acceptance**

Test one, several, nonconsecutive and all ten unlocked bosses. Validate Disco Duck's timing, multi-part fights, the final boss's seals and phase gates, a death at the transition, a pause, one final win and a clean retry. Verify all boss music and entrances. Compare Campaign and Daily state before and after the entire session.

## 12. Try one meaningful choice after a boss

**Reason.** Longer runs can benefit from decisions that change how the next galaxy is played. First try three legible effects. More power can also remove the need to dodge. Keep this experiment distinct from baseline Campaign and Arcade.

### Proposed prototype

Start a separate fresh unranked run using existing waves. At the first three eligible galaxy completions offer one previously unchosen trait or Skip. Freeze combat and audio transitions while choosing. Apply the result once before the next wave begins. Do not show the picker when the final boss ends the run. Make each effect, tradeoff and duration readable before selection. Use keyboard focus and touch. No duplicate trait or stacking. All choices expire on a fresh run.

| Trait | Initial numbers to test | Required behavior |
| --- | --- | --- |
| Scrambled Eggs | 15% chance per ordinary egg destroyed by Blitz to drop a Star, maximum 3 per activation | Use a separate deterministic roll keyed by run, activation and egg. Use normal pickup admission and collection. Beams, natural exits, blocked eggs and cosmetic copies cannot pay. |
| Overclock | Blitz lasts 4.2s instead of 3.2s. Charge gains are multiplied by 0.8. | Apply once at the gain boundary, including close calls and Volt. Keep cap, active-Blitz exclusion and actual-gain UI. No interaction with the teaching meter. |
| Last Stand | At one remaining heart, double the primary fire rate. | Halve the effective reload interval once. For a sustained Laser apply equivalent damage per second instead of spawning overlapping beams. Preserve ordinary wingman/helper behavior where possible. Restore normal rate immediately after healing. |

Store choices on the run, away from the permanent profile. Resolve choices deterministically and handle device interruptions without granting a second selection. Explicitly test Last Stand plus Blitz and Overclock. Avoid multiplying both shot damage and cadence for the same weapon. Extra stars can generate extra lives. Track hearts, pickup volume, kill times and deaths with the same pilot and scenario. If intentionally losing lives becomes the best tactic in most fights, retune Last Stand.

**Acceptance**

Test all three alone, in combination and with Skip. Test zero and many eggs, RNG isolation from normal drops, damage on the final heart, a new heart mid-beam and no choices after victory. No effect survives Retry, Home or entry into a scored mode. Expose a local way to play the experiment and document how to compare with the baseline.

## 13. Make the hosted game installable and preserve the downloadable build

**Finding E4.** There are already two useful distribution paths. The site inlines core scripts and styles and loads heavy music and clips on demand. The root `index.html` embeds the media for offline use. Improve repeat mobile access while preserving both paths.

### Hosted build

1. Add a web app manifest, a short name, start URL and scope, standalone display, game colors and valid 192 × 192 and 512 × 512 icons using existing Quackvasion artwork. Include a properly padded maskable icon if available. Keep both orientations. Check safe areas and standalone launch. Use the production output paths and correct content types.
2. Register a same-origin service worker only on the hosted secure build or an explicit local secure test origin. Guard unsupported browsers, `file:` and failed registration. Loading Play must never wait for the worker. Use a deterministic build version based on the actual hosted output, without a clock-based change to the downloadable HTML.
3. Cache the minimum playable shell, icons and required game resources after a successful load. Serve a working cached game on offline navigation. Pin related resources to a consistent build. Keep visited optional media bounded and on demand. Handle partial-content media requests correctly or let them pass through. Do not treat a partial response as a complete track. Unavailable audio or guide clips should fall back gracefully to silent play and text/posters.
4. Only cache known successful game resources. Exclude analytics, attempt creation, leaderboard APIs, identity traffic and cross-origin responses. Avoid a blanket HTML response for missing assets. Clean up only caches belonging to this app. Browser storage eviction is possible. Keep the self-contained download available for reliable offline ownership.
5. On update, keep the current run on its current build. Announce an available version at a safe menu boundary. Coordinate activation and reload so no active tab loses a run. Avoid unconditional `skipWaiting`, forced mid-run refreshes and partial mixed-version caches. A failed new install leaves the working version intact.

### Standalone file

Read `vite.config.ts`, `scripts/shell.mjs` and `scripts/offline.mjs` first. The same inlined shell feeds two outputs. Keep manifest references, service worker requests and required external icons out of the `file:` copy. Maintain the existing 18 guide clips with posters and the six embedded soundtrack files. Do not turn a repeat visit into a mandatory full-media download.

**Acceptance**

Run a hosted build on an actual local secure origin or localhost with real static response types. The existing `tests/browser.mjs` fixture fulfills many unknown requests with HTML and cannot by itself prove a worker is installed. Exercise first visit, verified control, offline refresh, play, Pause, local save, reload, unavailable media, reconnect and version A → B with a live session. Open the generated root file under `file:` with the network disabled and test Play, music, guide clips and backup export/import. No attempted worker registration or analytics from the file. Verify install behavior on actual supported devices when available.

## 14. Add an optional local personal-best ghost

**Reason.** A visible past route gives a returning player a concrete way to improve. The engine already advances in fixed steps and resets its seed per wave. A replay also gives the later online mode something that can be verified. First prove determinism on a short, repeatable run.

### Recording and verification

- Start with a complete Daily run for the same UTC day, modifier and arena. Then support other uninterrupted matching starts such as Arcade. A continued Campaign segment is only comparable when its initial gameplay snapshot and rules match exactly. Hide incompatible ghosts and preserve numerical bests. Only replace a valid replay on a better eligible score after verification.
- Record an explicit format version, ruleset/build identifier, mode, seed/day, modifier, initial loadout and game state, logical arena dimensions, defined speed rules, simulation tick count and terminal result. Use in-game coordinates. Include deterministic resize events and every action that changes the simulation.
- Store the **actual input consumed** per fixed tick after pointer conversion, clamping, steering lock and keyboard normalization. Record changed input and tick deltas to bound storage. Preserve precision. If coordinates are quantized, the original simulation must consume that same quantized input. Avoid storing DOM events, wall-clock frame times or screen pixels.
- Audit `activate` and weapon swap. They can occur between simulation ticks. Record the tick boundary and order of all such commands, including two actions delivered before the same next tick. Treat pause/resume input resets and resizes deterministically. Keep the current responsive feel. An input queue is optional if exact ordering is already reproducible.
- Use the same engine in isolation to replay, without audio, tracking, UI effects, saves or achievements. Compare canonical gameplay state at wave boundaries and regular intervals, for example every 300 ticks, then compare final state. Include entity IDs, RNG, lives, weapons, charge and score. Exclude purely cosmetic render state. Report the first divergent tick. Check that the Node and browser implementations agree before reusing this for competition.
- For rendering, derive a compact position/tilt track from a verified replay. Draw a faint original ship silhouette behind hazards with a separate hide toggle. Follow the player's simulation tick. The ghost cannot shoot into the live world, affect aiming, collect pickups or create sounds. Stop it at the recorded end or on an incompatible resize. Avoid a second full live simulation on each frame if a recorded track suffices.
- Store locally, for example in IndexedDB with an explicit size and count limit. Proposed first budget is the best replay per supported category and 5 MiB total, evicting older incompatible tracks first. A quota error, private mode or invalid replay must never break Play or erase a score. Keep blobs separate from the career backup. Provide a clear-local-ghost action.

**Acceptance**

Use a golden input fixture with keyboard changes, drag, rapid swap and Blitz, pause/resume and resize. Replay it under different render cadences. Verify checkpoints and final result. Test an altered event, a truncated replay, incompatible build, storage refusal and a worse score. Compare live runs with ghost visible and hidden. They must match. Profile long runs for allocations, frame time and replay size.

## 15. Build a shared weekly campaign with limited attempts

**Reason.** A common challenge lets players compare routes and ask how someone survived the same encounter. A leaderboard only works if it enforces the same rules and attempt budget for everyone. The reviewed game has local saves and a static hosted client. It has no authoritative score service.

Treat this as a separate online feature. Implement and test a local TypeScript service and a disabled-by-default web integration. Reuse the headless engine and replay work from 14. Keep solo modes fully functional when the service is absent. Never deploy a public score endpoint or collect production credentials as part of this brief.

### Proposed first rules

- A challenge lasts from Monday 00:00 UTC to the next Monday. Derive a server-owned week ID, seed, fixed ship, modifiers, allowed arena, start wave and end wave once. First try one 12-wave galaxy with its boss, rotated weekly, to bound run length and verification cost. This length is a prototype decision. Display the exact rules before a player spends an attempt.
- Give each participating identity three attempts per week. The local prototype can issue anonymous guest identities. Explain that this limits a guest credential. A person using multiple devices can still have multiple credentials. A public release needs a deliberate identity and abuse-handling decision. Avoid device fingerprinting or requiring accounts for Campaign.
- Use a single logical competition arena with consistent mapping and clearly visible boundaries, or split incompatible arenas into separate boards. Keep normal input methods, full speed and cosmetic options. Never rank mixed rules, arbitrary starting checkpoints, enabled assists or upgraded runs together. Use a true weekly seed input in the director. Setting `pilot.day` to a week number accidentally selects the six-wave Daily rules.
- Rank by furthest completed wave, then verified score, then fewer active ticks. Equal results share a rank. Show the player's best verified run and remaining attempts. Use generated aliases for the local prototype. Keep personal details and replay payloads out of public results.

### Minimal service contract

| Operation | Behavior |
| --- | --- |
| `GET /weekly/current` | Return authoritative rules, ID, expiry, server time and authenticated remaining attempts. No attempt consumed. |
| `POST /weekly/attempts` | Require a deliberate Start. Atomically claim one available attempt for that identity and week. Accept an idempotency key and return the same issued attempt on a network retry. |
| `POST /weekly/attempts/{id}/finish` | Accept a bounded versioned replay for the issued attempt. Verify ownership and rules. Re-simulate from the server-defined start. Save one immutable verified outcome or a specific rejection. A retried identical submission returns its existing result. |
| `GET /weekly/leaderboard` | Return a bounded page for the requested week and ruleset plus the player's own result. Publish only verified outcomes. |

- Define disconnection policy before coding. Proposed default consumes the attempt on successful issuance. A failed request with the same key can recover the same attempt. An interrupted submission can retry until a documented expiry, for example 15 minutes after that week's cutoff for attempts issued before cutoff. A player cannot silently start a second run with the same attempt. Keep the UI clear about pending, used and remaining.
- Avoid trusting a client score, asserted elapsed time, PRNG state, arena change or client-only replay checksum. Validate shape, ownership, version, tick ordering, action counts, legal ranges, replay size and total simulation work before accepting. Enforce the issued rules on replay. Use bounded execution, rate limits, atomic reservations and unique attempt/result keys. Retryable server failures should not cost an extra attempt.
- Deterministic verification validates game rules. It does not prove a human played or prevent a player optimizing offline. Document this limit and keep competitive claims modest. Default to local-only tests, generated names and short retention. Keep credentials and replay contents out of logs. Do not cache these calls in the service worker.
- Provide local launch/test instructions, the required configuration names, migration/storage setup, a reproducible challenge fixture and the steps still required for hosting. A disconnected web build should show an unavailable online mode or omit the entry. Never fabricate a live leaderboard.

**Acceptance**

Test simultaneous starts at the last remaining slot, duplicate requests, exhausted attempts, week rollover, old or unsupported versions, unauthorized submission, an invalid event stream, excessive payload, duplicate finish, score mismatch, a verified tie, delayed verification and an offline client. A normal Campaign must launch with the service entirely absent. Confirm the local board only reflects server-replayed outcomes. Keep public release separate from local completion.

## Verification and delivery

### Run the existing checks

Use Node 20.19 or later and the repository lockfile. Install dependencies with `npm ci` in a clean checkout when needed. Run the smallest relevant test after each change. For the complete pass use the following commands at the repository root. Run diagnostics separately so that a deliberately observed loss does not skip later checks.

```sh
npm run typecheck
npm test
npm run build
npm run simulate
npm run simulate -- 240
npm run simulate -- 480 --single-run
npm run simulate -- 240 --single-run
npm run simulate -- 480 --bosses
npm run simulate -- 240 --bosses
npm run test:browser
```

- On the reviewed revision, `npm test` matches `tests/*.test.ts`. A targeted alternative after installing dependencies is `node --import tsx --test tests/quackvasion-feedback.test.ts`. Appendix A initially exposes three bugs. The baseline 68 tests were run independently of that fixture. Check the current counts yourself.
- `--single-run` returns a nonzero exit code when the pilot loses. Record the wave, cause, active time and pilot policy. Distinguish this outcome from a thrown invariant, timeout, failure to compile or harness crash. The ordinary coverage simulation still needs to finish. `--bosses` is a fresh level-one Pulse Comet diagnostic without Blitz. Keep it separate from the player-facing Boss Practice and Rush modes.
- Use the pinned Playwright Chromium version. If needed, install Chromium with `npx playwright-core install chromium` or use the existing `sh tests/browser-docker.sh` where Docker is available. The PWA and local Weekly service also need their own integration tests. Keep long comparative balance runs separate from the fast CI tests.
- `npm run build` writes the tracked root `index.html` and the hosted `dist/`. Check for local edits before regeneration. Keep the regenerated tracked output consistent with code changes. A second identical build should reproduce the same root file checksum. CI uses `git diff --exit-code --stat -- index.html` against the committed version. A legitimate generated change in an uncommitted working tree will show a diff. Do not discard it to make the check pass.
- Update the existing README, in-game guide, contextual controls and `docs/development.md` when they describe changed behavior. Remove obsolete claims about restarting at wave 1, every run sharing a record, and teaching only the original steps. Update relevant gallery or preview material if it demonstrates superseded rules. Respect the offline asset count and the release process.

### Browser and device checklist

| Area | Minimum verification |
| --- | --- |
| First visit | Empty storage, direct Play, complete and Skip, tutorial replay from Pause, held input through launch, a clean skim and first Blitz |
| Layout | 320 × 568, 390 × 844, phone landscape, tablet and desktop. Repeat with Modern, Retro, reduced motion and active effects. Distinguish CSS sizes from engine widths. |
| Controls | Keyboard only, arrows and WASD, mouse lock, touch drag, secondary finger, touch buttons, Q, Enter, Escape, activation while focused on controls, cancel and release |
| Browser lifecycle | Resize and rotate during play, pause/countdown, blur, hidden tab, reload, settings, interrupted music unlock, volume off and missing audio |
| Progress | Old and new backup formats, malformed data, storage disabled, two tabs, victory, defeat, save/continue, each retry type and no cross-mode overwrite |
| Performance | Compare the same crowded encounter before/after, including a dense Blitz and the final boss. Record median and 95th-percentile frame times, long stalls, input response and peak active objects on the same hardware. Investigate sustained regressions and unbounded growth. |
| Distribution | Built hosted shell, controlled offline reload, update while paused, no connection to the competitive service, standalone root HTML with no network |

### Human playtest

Use a small first round, for example five people unfamiliar with the game and two experienced shooter players. Include at least one actual iPhone and one mid-range Android phone when available. Run first on the current version and then on a comparable candidate, using different newcomers or counterbalancing the order. The sample is useful for finding repeatable problems. It cannot establish a reliable population retention rate.

1. Give a newcomer the link and ask them to play without explaining the controls. Observe the first 90 seconds of live play and whether tutorial progress stalls. Record when the first Power Up, near miss, Blitz and weapon choice happen. Note any help you had to give.
2. Afterward ask “What do the green rings mean?”, “How did you fill Blitz?”, “What happened when you pressed it?” and “What hit you?” Record their words before explaining the rules. Check whether they can intentionally repeat a skim and identify a real wing collision.
3. At defeat, see whether they voluntarily retry, start Practice, try Daily or leave. Ask where they expect to resume. After saving, ask what they think happens if they lose. Confusion between wave and galaxy recovery calls for clearer UI.
4. For experienced players, compare the two wing-radius variants without naming them. Watch whether they choose close dodges over a safe route, whether the new firepower erases boss patterns and whether Arcade remains attractive. Record which change was active. Avoid changing enemy speed in the same comparison.
5. Where a physical device, real analytics, a public host or testers are unavailable, mark the check unverified and give the exact remaining procedure. Do not invent results or leave independently testable code unfinished.

### Continuation note for the next local session

Keep the handoff short. Copy this structure into the agent's response after each meaningful batch. In a small context window read the introduction and map, the current numbered section, its referenced evidence and dependencies, then the relevant verification steps. Appendix A is needed for 01–02. Appendix B is needed for 04. Later feature specifications can be loaded on demand.

```text
Baseline SHA and current local changes
Completed IDs and player-visible changes
Files changed and why
Tests run, results, original failure and new behavior
Tuning choices, measurements and unverified assumptions
Save, score and offline compatibility checks
Next incomplete ID, dependencies and first concrete action
```

## Appendix A. Four regression tests from the review

Create `tests/quackvasion-feedback.test.ts` with the following content. This block is self-contained against the reviewed checkout. The first test protects a working reward. The second catches an erroneous payment, the third the lesson disagreement and the fourth the retained effects. Run it before changing the implementation. If later adding a lesson changes the step identifiers, assert the equivalent semantic transition.

| Fixture | Observed on 38f8f08 | Required after 01–02 |
| --- | --- | --- |
| Clean pass at 19 | 3 lives, 1 skim, 125 points, 8 charge | Same result |
| Contact at 18 | 2 lives, 1 skim, 125 points, 8 charge | 2 lives, no skim, 0 points, 0 charge |
| Lesson dodge at 19 | Stays in step 5 | Advances to the success step |
| Effects 30 ticks after first kill | 1 duck pose, 1 impact | Both lists empty |

```ts
// Copy into tests/ in Quackvasion, then run npm test.
// On 38f8f08 the first test passes and the other three expose feedback issues.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Mission } from '../src/engine/mission'
import { fresh } from '../src/engine/content'
import { idle } from '../src/engine/entities'

const comet = () => new Mission(fresh({ ship: 0, skin: 0, trail: 0 }), 480, 300)

// Isolate a straight, slow egg in the dodge lesson or in live combat.
// Leave the ship stationary, level and unshielded in both cases.
function passEgg(offset: number, lesson = false) {
  const m = comet()
  if (lesson) m.lesson = 5
  m.nextSpawn = m.nextEgg = 10
  m.p.immune = 0
  m.pilot.shield = false
  m.eggs.push({
    kind: 'egg',
    x: m.p.x + offset,
    y: m.p.y - 25,
    vx: 0,
    vy: m.height * 0.19,
    angle: 0,
    near: false,
    odd: false
  })
  for (let tick = 0; tick < 60; tick++) m.tick(idle())
  return m
}

test('a clean skim rewards the Comet exactly once', () => {
  const m = passEgg(19)
  assert.equal(m.pilot.lives, 3)
  assert.equal(m.pilot.near, 1)
  assert.equal(m.pilot.score, 125)
  assert.equal(m.pilot.charge, 8)
})

test('a single egg that clips the wing cannot also award a close call', () => {
  const m = passEgg(18)
  assert.equal(m.pilot.lives, 2)
  assert.deepEqual(
    { near: m.pilot.near, score: m.pilot.score, charge: m.pilot.charge },
    { near: 0, score: 0, charge: 0 }
  )
})

test('Flight School accepts the same clean skim as combat', () => {
  const combat = passEgg(19)
  const lesson = passEgg(19, true)
  assert.equal(combat.pilot.lives, 3)
  assert.equal(lesson.lesson, 6, 'The egg passed the entire ship safely')
})

test('the first duck and hit effects disappear during the star lesson', () => {
  const m = comet()
  m.startLesson()
  for (let i = 0; i < 180 && m.lesson === 1; i++) {
    m.tick({ ...idle(), target: { x: m.enemies[0].x, y: m.p.y } })
  }
  assert.equal(m.lesson, 2)
  for (let i = 0; i < 30; i++) m.tick(idle())
  assert.deepEqual(
    { ducks: m.koPoses.length, impacts: m.impacts.length },
    { ducks: 0, impacts: 0 }
  )
})
```

## Appendix B. Reproduce the pilot sensitivity check

In a comparison copy or a selectable branch of `tests/simulate.ts`, add the following just before `avoid(at, eta, 24)` in the egg cost calculation. Use the existing `eta`, `pos`, `reach`, `row`, `p`, `egg` and `cost` variables. Do not change the default pilot, row, controls or engine for this one comparison. This code estimates clearance and is intentionally conservative. Its numbers belong in the test pilot only.

```ts
// Check the space behind the cockpit too, until the egg clears the back of the wings.
if (eta <= 0.1 && p.immune<=0) {
  for (let t = 0; t <= .27; t += 1/60) {
    const px = p.x + Math.sign(pos-p.x)*Math.min(Math.abs(pos-p.x), reach*t)
    const separation = Math.hypot((egg.x+egg.vx*t-px)/20, (egg.y+egg.vy*t-row-5)/13)
    cost += Math.max(0,1.12-separation)*1600
  }
}
```

For the specific 480 × 300 comparison in E3, use the baseline row and cadence and stop on first loss. For the 220-case matrix in 04, vary row and cadence for **both** pilots. Keep Comet, fresh wave 1, no retries, the same formation and hazard logic, and the same eligible activation behavior. The exact before-and-after scores are historical evidence. Do not hard-code them as requirements once the game changes.

## References and scope

The repository and traces above establish Quackvasion's current behavior. The following references supply design and implementation context. None determines the proposed numerical tuning. Everything required to start work is in this document and the checkout.

- [Reviewed source tree](https://github.com/aliaks-ei/quackvasion/tree/38f8f086ac963d796412968fad7fb06e5017f536) and [development guide](https://github.com/aliaks-ei/quackvasion/blob/38f8f086ac963d796412968fad7fb06e5017f536/docs/development.md) for the architecture, tests and two distributions.
- [Cave developer interviews](https://shmuplations.com/cave15th/) for shooter design and player perception of difficulty.
- [George Fan's GDC tutorial design talk, reported by Game Developer](https://www.gamedeveloper.com/design/gdc-2012-10-tutorial-tips-from-i-plants-vs-zombies-i-creator-george-fan) for introducing an action through play.
- [Xbox Accessibility Guideline 108](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/108) for difficulty and player control over challenge.
- [Umami event data](https://docs.umami.is/docs/event-data) and [funnels](https://docs.umami.is/docs/funnel) for measurement and interpreting sequences.
- [MDN on installability](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable), [service workers](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers) and [Web Share](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share) for the browser-specific paths.
