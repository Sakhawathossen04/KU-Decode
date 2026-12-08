# Decodify — Echoes of the BlackForest

> **Team:** `Cou_BlackForest` (`DD-2026-5A2BF015`)  
> **Event:** Decode December 2026 Online Preliminary Hackathon  
> **Live Build:** https://ku-decode.vercel.app  
> **Stack:** Phaser 3, TypeScript, Vite, Vitest, Playwright

**Decodify** has been transformed from the 2-level starter into a 2-world, 5-stage precision platformer featuring Wall-Slide & Wall-Jump, Double Jump, Air Dash, original puzzle & combat mechanics, combo popups, S/A/B/C Speedrun Ranks, Pause Assist Accessibility toggles, procedural Web Audio SFX/music, theme-matched Canvas pixel art, and non-blocking Track E AI features with deterministic offline fallbacks.

---

## Controls

| Action | Keys / Input |
| :--- | :--- |
| Move | `A` / `D` or `←` / `→` |
| Jump, Wall-Jump & Double Jump | `Space`, `W`, `Z`, or `↑` |
| Air Dash | `Shift`, `X`, or `K` |
| One-Way Drop-Through | `S` or `↓` while standing on thin platforms |
| Pause / Assist Menu | `Esc` or `P` (`Q` in Pause to quit to select) |
| Restart Current Level | `R` (rolls back level score/coins cleanly) |
| Mute / Unmute Audio | `M` or click `🔊`/`🔇` in HUD |
| Live Physics Tuning Panel | `~` (backtick) |
| Generate AI Cipher Room | `G` on Level Select (or select AI Cipher Room card) |
| Unlock All Levels (Judge Shortcut) | `U` on Level Select |
| Erase Saved Progress | `R` twice on the Title screen |

Touch devices automatically get on-screen Left, Right, Down, Dash (`⚡`), and Jump (`⤒`) controls.

---

## Added Worlds & Levels

### World 1 · Whispering Edge
1. **`1-1` — First Steps (`meadow`):** Reworked onboarding stage introducing Double Jump, Air Dash, One-Way Drop-Through, Checkpoints, and 3 hidden Data Crystals.
2. **`1-2` — The Toolkit (`dusk`):** Expanded with a Terminal Switch + Laser Gate puzzle, mid-air Dash Refill Crystals, and aerial Drone patrols alongside the Moving Platform and Spring.
3. **`1-3` — Canopy Ascent (`cave`):** Vertical-horizontal climb featuring Crumble Platforms, Heart pickup, moving elevators, Drone hazards, Wall-Jump walls, and mid-air dash chains.

### World 2 · BlackForest Core
4. **`2-1` — Shadow Pines (`blackforest`):** Custom dark forest theme with pine silhouettes, twinkling stars, drifting fireflies, NPC **Vesper**, lunging **Stalker** enemies, Heart pickup, and multi-route puzzle gates.
5. **`2-2` — The Cipher Vault (`vault`):** Neon cyber-vault finale featuring Dash Orb chains, NPC **Cipher**, Heart pickup, and a **3-HP Vault Sentinel mini-boss** (with pulsing shield aura & phase escalation) whose defeat drops the final Laser Gate to the victory finale.

### Track E · AI Cipher Room (`ai-<seed>`)
- Accessible from Level Select (`G` or clicking the **AI Cipher Room** card).

---

## Custom Mechanics, Polish & Starter Bug Fixes

### Original Mechanics & Polish
- **Hero Abilities (`src/entities/Player.ts`, `src/content/player.ts`):** Variable-height Jump, Wall-Slide & Wall-Jump, Double Jump (`tryAirJump`), horizontal Air Dash (`Shift`/`X`/`K`) with afterimage trails, dust particles, squash-and-stretch tweens, and micro-hitstop.
- **Custom Entities (`src/entities/`):**
  - `Checkpoint` (`checkpoint`), `DataCrystal` (`crystal`, 3 per stage), `Heart` (`heart`, +1 life), `Switch` & `LaserGate` (`switch`, `gate`), `CrumblePlatform` (`platform.crumble`), and `DashCrystal` (`dash.refill`).
- **Original Enemies (`src/entities/enemies/`):** `Drone` (`enemy.drone`), `Stalker` (`enemy.stalker`), and the 3-HP `Vault Sentinel` mini-boss (`enemy.sentinel`) with live HUD health bar & visual crimson shield aura.
- **Feedback, Ranks & Accessibility (`src/core/popups.ts`, `src/scenes/PauseScene.ts`, `src/scenes/ResultScene.ts`):**
  - Air-stomp combo multipliers (`2x`, `3x`, `4x`) with floating world popups and rising stomp audio pitch.
  - S / A / B / C Clear Rank badges saved per level in `SaveManager` v2 alongside best clear times and crystal counts.
  - Track D **Assist Mode** toggles in Pause (`5 Max Lives` and `80% Practice Speed`) persisted across runs.

### Starter Bugs Fixed
1. **`LevelSelectScene` Stale Card Array & Key Capture Conflict:** Reset `this.cards` in `create()`, removed `InputManager` `preventDefault()` conflict with Phaser menu keys (`addCapture` moved cleanly to `BootScene`), and built a 2-world responsive grid with `← → ↑ ↓` and `W/A/S/D` support.
2. **Coin/Score Restart Exploit (`GameState`):** Added level-start rollback snapshots on `R` / non-checkpoint restarts.
3. **One-Way Platform Drop-Through:** Wired `input.down` (`S` / `↓`) into `GameScene`'s `oneways` `processCallback`.
4. **Tuning Panel & HUD Overlap:** Repositioned `TuningPanel` below the 54 px HUD top bar.
5. **Boss Bar Initialization Sync & Toast Timer Race:** Synced initial `activeBoss` state on `HudScene.create()` and cancelled superseded toast timers.
6. **Moving Platform Downward Carry:** Smoothed vertical rider stickiness in `carryRiders()`.

---

## Audio & Art Credits
- **Graphics (`src/core/textures.ts`, `src/core/background.ts`):** 100% procedural HTML5 Canvas 2D pixel art and theme-matched parallax layers created for this submission. Zero external image dependencies.
- **Audio (`src/core/audio.ts`):** 100% procedural Web Audio API synthesizer generating retro SFX (including combo-pitched stomps) and toggleable ambient BGM with zero external audio files (`M` mute persisted in `localStorage`).

---

## Optional AI Track & Offline Fallback (`src/ai/cipherGenerator.ts`)

1. **Dynamic NPC Dialogue (`generateAiNpcDialogue`):** Non-blocking background `askLines()` updates NPC lines via `Npc.setLines()`.
2. **AI Cipher Room (`generateCipherRoom`):** `ask()` + `validateLevel()` + retry generates playable `44×13` stages via `registerLevel()`.
3. **Adaptive Death Hint (`generateAdaptiveHint`):** Contextual gameplay tip after 2+ deaths on the same stage.

### Guaranteed Offline Behavior
- If no gateway is running or `ask()` fails/times out, the game never hangs or crashes: NPCs use authored lines, hints fall back to theme-specific tips, and **AI Cipher Room** smoothly generates a deterministic `buildSeededCipherRoom(seed)` verified by `validateLevel()`.

---

## Verification & Pre-Submission Commands

```bash
npm install
npm run check     # Identity check + secret scan + validate + typecheck + vitest + build
npm run test:e2e  # Playwright end-to-end tests
npm run dev       # Local dev server (http://localhost:5173)
```
