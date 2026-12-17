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

Profiles use `quackblitz.career.v3`. On first use the game reads the previous `quackblitz.career` record if present. Older tabs keep writing their original key. A v2 backup still imports through the Save data panel.

Run `npm run simulate -- 480 --bosses` or `npm run simulate -- 240 --bosses` for the level-one Pulse practice pass. It starts a fresh Comet at each galaxy finale and never activates Blitz.

The default simulation is a coverage pass. After a loss it restores three hearts at the wave fixture so later encounters still get exercised. Use `npm run simulate -- 480 --single-run` to stop on the first loss. Players always start a fresh run after defeat.
