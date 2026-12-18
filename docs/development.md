# Development

Use Node 20.19 or later and npm. Run these commands from the repository root.

```sh
npm ci
npm run dev
npm run build
npm test
npm run simulate
npm run simulate -- 240
```

The Vite build first type-checks Vue and TypeScript, then writes the web game to `dist/`. Music loads on demand from `dist/music/`. The build embeds all six tracks and 18 muted guide videos with their posters in the standalone `index.html` at the project root. Edit source files under `src/`. The root HTML is generated.

## Layout

| Location | Responsibility |
| --- | --- |
| `src/engine/content.ts` | Campaign, unlocks, gear and save shape |
| `src/engine/director.ts` | Seeded formations, hazards and enemy movement |
| `src/engine/combat.ts` | Swept contacts, weapon and incoming attack rules |
| `src/engine/finales.ts` | Galaxy attacks, modules and phase gates |
| `src/engine/mission.ts` | Pure fixed-step combat, scoring, pickups and checkpoints |
| `src/engine/profile.ts` | Local progress, validation and achievements |
| `src/graphics/` | Reusable procedural art, cached backgrounds and battle rendering |
| `src/runtime.ts` | Frame loop, keyboard and pointer input, visibility and resize |
| `src/ui/` and `src/App.vue` | Vue controls, panels, HUD and session lifecycle |
| `src/audio.js` | Synthesized Web Audio effects and rate limits |
| `src/music.ts` | Track selection, decoding, looping and transitions |

The simulation advances in 1/60-second steps. The renderer uses requestAnimationFrame, caps catch-up after stalls, and leaves moving entities outside Vue reactivity. The HUD refreshes separately. Cached backgrounds and sprites limit repeated drawing. The modern canvas has a 4.7-megapixel budget and pixel mode uses the logical game grid. Effects, loot and sound bursts are bounded.

## Browser checks

After a build, run `sh tests/browser-docker.sh` with Docker and the Playwright image pinned in the script. Alternatively use `npm run test:browser` with matching Playwright browser binaries installed. The Docker suite serves the build on container loopback with networking disabled. It mounts just the build, tests, Playwright library and screenshot folder.

Screenshots go to `.context/`. The suite covers desktop Chromium, Firefox, WebKit and Chromium touch emulation. Later stages are sampled by loading isolated test checkpoints. The separate simulation drives the actual engine with a scripted pilot. It reports game time including retries, completed campaign time, stage coverage and enemy variety. These timings are pacing estimates.

## Continuous integration

Every push to `main` and every pull request runs [CI](../.github/workflows/ci.yml):

1. **Build and test**: type-check, build, check that the committed `index.html` matches the build, unit tests, then the campaign simulation.
2. **Browser tests**: the full browser suite in the pinned Playwright container. The screenshots are uploaded as a `screenshots` artifact.

`main` accepts changes only through pull requests with both checks green. Dependabot opens weekly update PRs for npm packages and GitHub Actions. It skips `playwright-core`. Bump it together with the container image in `ci.yml` and `tests/browser-docker.sh`.

## Production

Cloudflare Workers Builds watches `main` on [GitHub](https://github.com/aliaks-ei/quackvasion). Each push, including a merged pull request, starts a production build. Cloudflare runs `npm run build` and publishes only `dist/` to [quackvasion.win](https://quackvasion.win/). Preview builds are off.

Analytics go to the Quackvasion website in [Umami Cloud](https://cloud.umami.is/analytics/eu/websites) (EU region). `src/main.ts` loads the tracker only on `quackvasion.win`, so dev servers, browser tests and the downloaded `index.html` send nothing.

GitHub Actions runs tests separately. To check a release, open the Quackvasion Worker in Cloudflare and match the build to the commit on `main`. If no build starts, check that the Cloudflare Workers and Pages GitHub App still has access to the repository.

## README media

Run `npx playwright-core install chromium` and install ffmpeg and ImageMagick. Then run `npm run media` from the repository root. Use macOS to match the fonts in the committed images.

The script builds a temporary copy in `docs/media/raw/build/` and hides the score, wave details and other labels for the screenshots and GIF. It leaves the playable `index.html` alone. The production build copies the social card to `dist/social-preview.png` for Open Graph and Twitter. GitHub's social preview uses `docs/media/social-preview.png`. Upload it in the repository settings when the artwork changes.


## Guide recordings

Run `npm run previews` with FFmpeg (libvpx-vp9) and Playwright Chromium installed. The recorder steps the same simulation and renderer at 60 Hz and encodes every third frame. To regenerate individual demonstrations use `npm run previews -- Wisp "Power Up"`. The web version loads the selected clip on demand. The downloadable version reads the selected embedded clip. Rebuild after recording.

Profiles use `quackblitz.career.v4`. Read v3 and then v2 only when newer keys are absent. Leave the old keys untouched. Backup envelope 2 includes speed, both Campaign snapshots, assist history and mode records. Envelope 1 accepts the earlier names and profile formats. A migrated mid-galaxy save uses its original wave as a temporary anchor. Run time is measured in game seconds. Slower play takes more wall time. Elapsed time in Pause, countdown and upgrade choice is excluded.

Run `npm run simulate -- 480 --bosses` or `npm run simulate -- 240 --bosses` for the level-one Pulse practice pass. It starts a fresh Comet at each galaxy finale and never activates Blitz.

The default simulation is a coverage pass. After a loss it restores three hearts at the wave fixture so later encounters still get exercised. Use `npm run simulate -- 480 --single-run` to stop on the first loss. Campaign restores a galaxy snapshot with a three-life floor. Arcade restarts at wave 1.

## Diagnostic runs

Use `npm run simulate -- 480 --single-run --passes` for hazard IDs, candidate, reward and contact ticks. Add `--wing` for Appendix B or `--matrix` for both policies at 220 settings each. Use `--arcade` and `--feathers` with the same width and policy to compare feather damage against the original opening. Tick timings exclude drawing. A nonzero exit on a single-run loss is expected. These policies cannot predict human retention.

Use `node --import tsx tests/layout.mjs` to generate `.context/layout/preview.html` with isolated frozen HUD fixtures and a Node-recorded browser replay. The production build excludes this test. Use `npm run test:pwa` after building for real localhost worker lifecycle checks. Hosted output caches only the inlined shell, manifest and icons. Optional media, range requests and service calls pass through. Close all tabs to activate a waiting upgrade. The downloadable file never registers a worker.

The production tracker accepts bounded events from actual transitions. Segment starts distinguish fresh, continued and retried runs. Compare first Campaign wave 3 entries to first starts and report both counts. Divide readiness by starts, uses by readiness, courier appearances by starts, special pickups by appearances and swaps by pickups. Compare quick same-mode retries to deaths, splitting saves, abandonment, and unknown exits. Group by rule version, mode, assists, steering and viewport. Hidden tabs have no inferred outcome.

## Local Weekly prototype

Run `npm run weekly` on Node 20.19+ and visit `http://127.0.0.1:5188`. The command sets `VITE_WEEKLY=1` for the local Vite server. Open Hangar → Daily → Weekly challenge. Normal builds omit it. No credentials, tables or migrations are required. Guest tokens persist in browser storage, while reservations and results live in one server process. Restarting it resets attempts and may require Refresh to issue a fresh guest. Never expose this test server publicly.

Each UTC Monday rotates a 12-wave galaxy in a fixed 480 × 300 arena. Starts reserve one of three attempts per guest with an idempotency key. Disconnection consumes the issued attempt. Keep the tab open to retry submission until 15 minutes after the week closes. A changed submission cannot replace a result. The server limits replay bytes, tick count, commands and request rate. Ranking uses completed waves, score and active ticks, in that order. The server recomputes all three. Test the fixed December 18 fixture with `node --import tsx --test tests/weekly.test.ts`.

Ghost replays store changed inputs and ordered boundary commands, with periodic and wave state checks. Bump the replay rules identifier for incompatible gameplay. Only Daily and Arcade runs with matching starts show a previous route. Verification is sliced on the browser main thread. The two local slots share a conservative 2.5 million character budget, separate from backups. A quota failure skips the ghost.

Verified replays prove legal game outcomes. They cannot establish that a human played or prevent offline optimization or multiple guest credentials. Hosting needs a durable transaction store with unique reservations, token lifecycle and abuse policy, bounded isolated verification workers, privacy review, retention limits, authenticated transport and platform parity testing.

## Local acceptance checks

Build first. Run `npm run test:standalone` for the network-disabled file and `npm run test:acceptance` for isolated progression and Weekly retry. Use `node --import tsx tests/layout.mjs --check` for the 40 HUD cases. Set `SINGLE_PROCESS=1` for these Chromium tests where process launching is restricted. Real worker checks require a listening localhost server. The game browser suite uses intercepted requests and blocks service workers. Run `npm run test:pwa` separately.

For Dia, open `.context/acceptance/check.html` generated by the acceptance test. It uses in-memory saves and scripted ticks. Check for “QA complete”. Weekly is omitted on file URLs. The automated test routes local requests directly to the Weekly middleware and drops a successful response before retrying.

Use `npm run simulate -- 480 --single-run --wing --upgrade=123` to pick Scrambled Eggs, Overclock and Last Stand in order. Change the digits for alternate orders. Zero skips a pick, as do missing or repeated digits. Use `--upgrade=0` for the control. For a full Arcade replay use `npm run simulate -- 480 --single-run --wing --arcade --record`.

For each tester, run `node --import tsx tests/playtest.mjs` after building. The command replaces the local files in `.context/playtest/` and randomly assigns 3.4 and 3.6 to A.html and B.html with separate fresh save keys. Record results with the corresponding key.txt before regenerating. Show only the HTML games to participants. Alternate the order, keep speed at 100%, and use the observation prompts under Human playtest in quackvasion-implementation.md. Review overlay.html afterward to compare the previous and current centers and swept contact boundaries. Keep the trial files local.
