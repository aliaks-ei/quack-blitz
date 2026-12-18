# Implementation progress
Baseline 38f8f086ac963d796412968fad7fb06e5017f536. Existing untracked brief and review context preserved. Local only. Follow numbered sections and verification tables in quackvasion-implementation.md. Next ID follows each entry. Human/device checks pending throughout.
Appendix A on unchanged code via node --import tsx --test tests/quackvasion-feedback.test.ts reproduced 1 pass and failures 2–4 (payment, lesson, retained effects).
- [x] 01 combat, entities, mission, feedback/combat tests and simulate --passes. Targeted Node suite passed except expected 02 fixture. Default 480 --single-run lost wave 2 at 35s. Contacts 84/107/258/373 without rewards. Kept 3.6, 3.4 fixture only pending blind tilt/device trials. Next 02.
- [x] 02 runtime.takeoff, useGame and mission training expiry. npm test 75 passed, typecheck clean. Synchronous transfer via logical target minus offset. Browser handoff checks grouped with final tutorial. Next 03.
- [x] 03 countdown screen and unified resume path, CSS effects strip and browser waits. npm test 75 passed, typecheck clean. Render and lifecycle checks in integrated browser pass. Next 04.
- [x] 04 src/events, engine signals, runtime input, segment lifecycle and simulator. npm test 76 passed incl fake sink, typecheck clean. --matrix uses Appendix B, row clamp and both policies. No human rates or production calls. Next 05.
Matrix before 05 reached wave 6 in 103/220 original vs 220/220 wing. Deterministic, correlated. 
- [x] 05 combat, mission, battle, audio, guide, tests. npm test 78 passed. Actual gains, combo, bounded feather shots. Opt-in exposed with mode selector. Next 06.
- [x] 06 training, UI, director, renderer. npm test 79 passed after moving first volley delay into begin to preserve explicit crowded-field timers. Campaign starter at wave 2 age 9, utility moved to 4, flyby skips fire on occupied field. Next 07.
- [x] 07 explicit modes, v4 profile, envelope 2, migration, immutable galaxy anchors, Arcade, Hangar and fixtures. Typecheck and bounded Node suite 79 passed after supplying anchors in two old test fixtures. An earlier unbounded test invocation stalled. Next 08.
- [x] 08 mission lethal snapshot, result copy/focus, boss access and loadout. modes.test.ts and typecheck passed. Next 09.
- [x] 09 Daily rotation, Home, results sharing, monotonic dates. modes + combat 23 passed and typecheck clean. Fallback selectable text. Next 10.
- [x] 10 speed presets, fixed carry scaling, sticky assisted status and separate best. Backup + modes 9 passed, typecheck clean. Next 11.
- [x] 11 Rush list, clean transitions, retry and progress. modes 4 passed and typecheck clean. Optional Rush best omitted to avoid mixing lists. Next 12.
- [x] 12 upgrade picker, isolated rolls, duration/charge and primary/beam changes. modes 5 passed and typecheck clean. Next 13.
- [x] 13 manifest, generated icons, versioned worker, update notice, optional media network-only. Build and worker unit test passed. Pinned Chromium Mach access denied and localhost listen EPERM even elevated. Dia offline copy with isolated key prefix verified Flight School, Skip, keyboard selection, P, Resume countdown interruption, Enter resume to Shield HUD and Save & exit → reload → Continue. Original wave 19 left alone. Hosted lifecycle still pending. Next 14.
- [x] 14 replay format q4.1, runtime capture, ghost storage and renderer. Replay fixture passed including deltas, commands, resize and tampering. Typecheck passed. Bounded separate local storage instead of IndexedDB, one Daily + Arcade. Resized tracks verify but aren't shown. Next 15.
- [x] 15 Weekly service, local Vite middleware, opt-in client, seed and fixed arena. npm test 87 passed including idempotency, concurrent last slot, malformed/oversize submissions, ownership, ties and rollover. Local bind EPERM on 5188 even elevated. Volatile server state for this prototype. Next integrated QA.

## Integrated verification

- 480 × 300 coverage completed wave 120 with 37 restarts in 55m36s of game time. 240 × 520 completed with one restart in 54m14s. Both fresh Pulse boss passes finished, with zero and five restarts respectively.
- Original single-run policy lost to egg 743 on wave 2 at 55s (left wing) and egg 15449 on wave 64 at 28m01s (right wing). Those two nonzero exits were expected. Wing-aware 480 finished without restarts in 56m34s. First power 11.95s, first skim 27.28s, ready/use 37.07s, courier 45.02s and pickup 51.38s. Repeating the 440-case matrix after opening changes gave 145/220 and 220/220 at wave 6.
- Matched wing-aware 480 policies with --arcade and --feathers both won. Arcade scored 4,234,400, three observed hearts and 5m25s boss time. Feathers scored 4,175,925, two observed hearts, 45 feather kills and 6m14s boss time. Peak measured objects 108 and 107, engine p95 roughly 0.016ms for both. Pilot inputs diverge with state. No promotion or human balance inference.
- Dia rendered Modern, Retro, buff and seal fixtures. The initial banner still covered entering ducks, so the redundant galaxy title was removed. HUD bounds passed at 320×568, 390×844 and 844×390 after correcting fixture shrink. Node-recorded Daily replay verified in Dia. Runtime tests cover held keys, drag, opposing keys, blur, cancellation and lost capture with a stub renderer.
- Weekly in-process HTTP request/response test exercised guest → current → start → finish → leaderboard. Service worker install and cache exclusion tested with synthetic storage. Real sockets remain blocked.

## Follow-up verification

The numbered ticks above track implementation. The checks below supersede earlier verification notes. Baseline 38f8f08. No release, live analytics or public service.

- [x] 01–03. Added tilted edge tests on both wings at five angles. Dia ran the isolated lesson through a +8 skim, Enter Blitz, clean takeoff and replay back to Pause. Chromium held D and touch across Skip. Offline Chromium exercised multi-touch cancellation, rotation and blur during countdown. All 40 layout combinations passed at 320×568, 390×844, 844×390, 768×1024 and 1440×900, both graphics modes, motion settings and buffed wave 1 and 120 states.
- [x] 04–06. The fake collector observed save, Continue, defeat and retry counts through the UI. No external analytics. See the pilot comparisons above. First-run timings are simulated.
- [x] 07–12. Dia and Chromium ran isolated defeat, focus and retry fixtures for each playable offline mode, rollback to wave 13, replacement cancellation and confirmation, an upgrade, Practice/Rush wins and final save cleanup. Scripted fixtures advance simulation and force end states. Chromium also passed Daily cancellation and fallback, backup migration, quota failure and stale tabs. Fixed Settings clipping and a failed storage read that incorrectly discarded a paused run. Confirmed disabled storage retained the paused game and 70% preference. Hangar now uses the same UTC day as Home.
- [x] 12. Wing-aware 480 single runs with --upgrade=0, 123, 231 and 312 all won without restarts. Scores were 4,222,750, 4,114,150, 4,177,625 and 4,207,475. Boss times were 5m27, 6m09, 5m42 and 6m08. This is diagnostic evidence only.
- [x] 13. Chromium 141 desktop and touch suites passed with SINGLE_PROCESS=1. The routed test blocks workers to avoid serving HTML as a worker. Actual file URL with network disabled passed Play, video, backup export/restore, Continue and controls with no HTTP requests. Separate browser suite verified embedded loops and gallery. Hosted cache logic is unit-tested.
- [x] 14. Full 120-wave Arcade recording replayed to 4,234,400 points. JSON 582,628 bytes, 606,558 position scalars, synchronous Node verification 1.44s. Browser verification yields between slices.
- [x] 15. Chromium ran the opt-in UI through real local middleware via request interception. Dropped the first finish response after verification. Retrying yielded rank 1 with two attempts remaining. Pending state is now reactive. No listening socket was involved.

### Render comparison

Chromium headless single process, same Mac, 1280×800 Modern. Each run warmed up for two game seconds, sampled 240 frames and injected 90 eggs before Blitz. Objects count enemies, projectiles, beams, drops, particles, copies, points, impacts and KO poses. Response is time from synthetic KeyD to observed displacement. These short desktop samples cannot establish phone latency or sustained thermals.

| Wave | Build | Median / p95 ms | Frames over 50 ms | Response ms | Peak objects |
| --- | --- | --- | --- | --- | --- |
| 107 | Original | 16.7 / 16.7 | 0 | 18.0 | 228 |
| 107 | Updated | 16.7 / 16.8 | 0 | 16.9 | 229 |
| 120 | Original | 16.7 / 16.8 | 0 | 16.6 | 207 |
| 120 | Updated | 16.7 / 16.7 | 0 | 16.6 | 207 |

## Local browser follow-up

- [x] 13. Owner-provided Terminal run of `npm run test:pwa` passed offline navigation, saved Continue, a waiting update and interrupted countdown. The test also checks activation after closing the page.
- [x] Owner-provided `TARGETS=firefox,webkit npm run test:browser` passed Firefox 142.0.1 (150/150 wave bar frames) and WebKit 26.0 (76/76). These runs preceded the final Weekly wording correction.
- [x] 15. Dia and native macOS Safari ran the scripted, memory-only acceptance fixture against the actual local Weekly server at 127.0.0.1:5188. The fixture simulated losing the first successful finish response. Four isolated guests each registered one 1,925-point result at 37.1 seconds with one completed wave. All shared rank 1. Confirmed two attempts remained and refresh preserved the board. The temporary fixture was removed. Local QA rows last until server restart.
- [x] Fixed singular wave and attempt labels. Confirmed “1 wave” in Dia and Safari. Extended `npm run test:acceptance` for the displayed leaderboard. Chromium acceptance and 102 Node tests passed. Repeated build checksums matched for root HTML, hosted HTML and worker.

## Remaining verification

- [ ] Device installation and offline launch on iPhone and Android require actual devices and a trusted HTTPS test origin. Close other test tabs, install from the browser, disconnect, launch and save, rotate, reconnect and verify Continue. Keep the downloadable file separate.
- [ ] Blind human tests and retention. Use the procedure in development.md and the brief. Keep 3.6 as default. No participants or live traffic were used.

Final npm test passed 102/102. npm run build passed including typecheck and offline generation. Offline SHA-256 `6ca97d00d97d9545646c57eccf0e7753cc0e291f1dbab2bcaa2379fb4e30cc0f`. Verified 18 clips, 18 posters and six embedded tracks.
