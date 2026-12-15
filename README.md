<p align="center">
  <img src="docs/media/social-preview.png" alt="Quack Blitz: an arcade shooter with ducks in UFOs" width="100%">
</p>

<p align="center">
  <a href="https://github.com/aliaks-ei/quack-blitz/actions/workflows/ci.yml"><img src="https://github.com/aliaks-ei/quack-blitz/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/runs-offline-6c5ce7" alt="Runs offline">
  <img src="https://img.shields.io/badge/built_with-Vue_3_%2B_Vite-42b883" alt="Built with Vue 3 and Vite">
</p>

# Quack Blitz

A local, single-player arcade shooter. Open the root `index.html` in a modern browser or serve the project locally. The built file contains the game, artwork, Vue runtime and synthesized audio. It needs no external assets, account or network connection.

<p align="center">
  <img src="docs/media/gameplay.gif" alt="Gameplay: the ship sweeps across the arena and shoots a flock of ducks" width="720">
</p>

## Screenshots

| Main menu | Ember Belt, wave 16 |
| --- | --- |
| <img src="docs/media/home.webp" alt="Main menu with the Quack Blitz logo and Play button"> | <img src="docs/media/flight.webp" alt="The ship fires a wide spread at a flock of ducks"> |
| **King Quack boss with Blitz active** | **Duckmother boss** |
| <img src="docs/media/boss-12.webp" alt="Blitz shockwave during the King Quack boss fight"> | <img src="docs/media/boss-36.webp" alt="Duckmother boss fight"> |
| **Pixel graphics mode** | **Hangar** |
| <img src="docs/media/pixel.webp" alt="The same game in pixel-art mode"> | <img src="docs/media/hangar.webp" alt="Hangar with ships, colors and engine trails"> |

<p align="center">
  <img src="docs/media/phone-home.webp" alt="Main menu on a phone" width="240">
  &nbsp;
  <img src="docs/media/phone-flight.webp" alt="Touch play on a phone" width="240">
</p>

<p align="center">
  <img src="docs/media/bosses.png" alt="The five bosses: King Quack, Mecha Duck, Duckmother, Disco Duck and Cosmic Egg" width="100%">
</p>

## Flying

- Move the mouse, use arrows or WASD, or drag anywhere in the arena. Fire is automatic.
- Catch green **3×** tokens. The progression is 1 → 3 → 6 → 9 → 12 → 15. Extra tokens are worth 1,000 points. A shield absorbs one hit. An unshielded hit resets the stack. Switching weapons preserves it.
- Press Space, click in the arena or tap Blitz with a full meter. Fast kills build a multiplier and near misses add charge. A perfect wave earns a larger bonus.
- Use P or Esc to pause and M to toggle audio. The game also pauses when the window loses focus.
- Open **How to play** for pickup symbols, guns and enemy behavior. In **Settings**, choose Modern or Pixel, sound, music and reduced motion. Sound is the master switch.
- **Hangar** contains ships, colors, engine trails, unlocked galaxies, the daily challenge, career totals and achievements. Clear galaxies 1, 3 and 5 for new ships. A new run from the Galaxy tab replaces the campaign checkpoint after confirmation.

## Campaign and saves

Ten galaxies have twelve waves each. Waves 3, 6 and 9 of each galaxy rotate through special rules. Wave 12 is a boss fight. The second half remixes the five bosses with faster attacks and extra projectiles. Regular stages run for 29 seconds, special rounds for 25. Boss duration depends on damage and accuracy.

Continue restores the **start of the saved wave**. Retry restores at least three lives in the campaign. The daily challenge is a separate six-wave run with a UTC date seed and a fixed ship. Its retries start at wave one.

Progress and preferences save automatically in this browser. A standalone file and a web address can have separate saves. Clearing site data removes local progress. If another tab changes your campaign while you play, this tab returns to the main menu with the latest save.

### Transfer a save

1. Open **Settings → Save data** from the main menu or while paused. Choose **Export save** and keep the downloaded JSON file.
2. On the other device or browser, choose **Settings → Save data → Import save** and select that file.
3. Check the incoming wave and best score. **Cancel** keeps your current save. **Replace save** ends any paused run and replaces local progress and settings. Export the current save first if you want to keep both.

The file includes the start of the saved campaign wave, ship choices, unlocks, achievements, scores, daily records and settings. A daily run in progress cannot be resumed. Files stay on the device unless you transfer them yourself.

## Development

Use Node 20.19 or later and npm. Run these commands from this directory.

```sh
npm ci
npm run dev
npm run build
npm test
npm run simulate
npm run simulate -- 240
```

The Vite build first type-checks Vue and TypeScript, then emits a standalone `dist/index.html` and copies it to the project root. Edit source files under `src/`. The root HTML is generated.

### Layout

| Location | Responsibility |
| --- | --- |
| `src/engine/content.ts` | Campaign, unlocks, gear and save shape |
| `src/engine/director.ts` | Seeded formations, hazards, enemy movement and boss patterns |
| `src/engine/mission.ts` | Pure fixed-step combat, scoring, pickups and checkpoints |
| `src/engine/profile.ts` | Local progress, validation and achievements |
| `src/graphics/` | Reusable procedural art, cached backgrounds and battle rendering |
| `src/runtime.ts` | Frame loop, keyboard and pointer input, visibility and resize |
| `src/ui/` and `src/App.vue` | Vue controls, panels, HUD and session lifecycle |
| `src/audio.js` | Web Audio synthesis, beat timing and effect rate limits |

The simulation advances in 1/60-second steps. The renderer uses requestAnimationFrame, caps catch-up after stalls, and leaves moving entities outside Vue reactivity. The HUD refreshes separately. Cached backgrounds and sprites limit repeated drawing. The modern canvas has a 4.7-megapixel budget and pixel mode uses the logical game grid. Effects, loot and sound bursts are bounded.

### Browser checks

After a build, run `sh tests/browser-docker.sh` with Docker and the Playwright image pinned in the script. Alternatively use `npm run test:browser` with matching Playwright browser binaries installed. The Docker suite serves the build on container loopback with networking disabled. It mounts just the build, tests, Playwright library and screenshot folder.

Screenshots go to `.context/`. The suite covers desktop Chromium, Firefox, WebKit and Chromium touch emulation. Later stages are sampled by loading isolated test checkpoints. The separate simulation drives the actual engine with a scripted pilot. It reports game time including retries, completed campaign time, stage coverage and enemy variety. These timings are pacing estimates.

### Continuous integration

Every push to `main` and every pull request runs [CI](.github/workflows/ci.yml):

1. **Build and test**: type-check, build, check that the committed `index.html` matches the build, unit tests, then the campaign simulation.
2. **Browser tests**: the full browser suite in the pinned Playwright container. The screenshots are uploaded as a `screenshots` artifact.

`main` accepts changes only through pull requests with both checks green. Dependabot opens weekly update PRs for npm packages and GitHub Actions. It skips `playwright-core`. Bump it together with the container image in `ci.yml` and `tests/browser-docker.sh`.

### README media

`npm run media` rebuilds the images in `docs/media/` from `dist/index.html`. Run `npm run build` first. It needs ffmpeg, ImageMagick and Playwright Chromium (`npx playwright-core install chromium`). Use macOS for the same font as the committed images. Set `docs/media/social-preview.png` as the social preview image in the repository settings on GitHub.

## License

[MIT](LICENSE)
