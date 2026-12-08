# Decodify — Echoes of the BlackForest

> **Team:** `Cou_BlackForest` (`DD-2026-5A2BF015`)  
> **Event:** Decode December 2026 Online Preliminary Hackathon  
> **Stack:** Phaser 3, TypeScript, Vite, Vitest, Playwright

**Decodify** has been expanded from the 2-level starter into a cohesive 2-world, 5-stage precision platformer featuring custom movement abilities, original puzzle & combat mechanics, procedural Web Audio SFX/music, theme-matched Canvas pixel art, and non-blocking Track E AI features with deterministic offline fallbacks.

---

## Controls

| Action | Keys / Input |
| :--- | :--- |
| Move | `A` / `D` or `←` / `→` |
| Jump & Double Jump | `Space`, `W`, `Z`, or `↑` (press again mid-air) |
| Air Dash | `Shift`, `X`, or `K` |
| One-Way Drop-Through | `S` or `↓` while standing on thin platforms |
| Pause / Resume | `Esc` or `P` (press `Q` in Pause to quit to select) |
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
1. **`1-1` — First Steps (`meadow`):** Reworked onboarding stage introducing Double Jump, Air Dash, One-Way Drop-Through, Checkpoints, and the first 3 hidden Data Crystals.
2. **`1-2` — The Toolkit (`dusk`):** Expanded with a Terminal Switch + Laser Gate puzzle, mid-air Dash Refill Crystals, and aerial Drone patrols alongside the Moving Platform and Spring.
3. **`1-3` — Canopy Ascent (`cave`):** Vertical-horizontal ascent featuring Crumble Platforms, moving elevators, Drone hazards, and mid-air dash chains.

### World 2 · BlackForest Core
4. **`2-1` — Shadow Pines (`blackforest`):** Custom dark forest theme with pine silhouettes, twinkling stars, drifting fireflies, NPC **Vesper**, lunging **Stalker** enemies, and multi-route puzzle gates.
5. **`2-2` — The Cipher Vault (`vault`):** Neon cyber-vault climax featuring Dash Orb chains, NPC **Cipher**, and a **3-HP Vault Sentinel mini-boss** whose defeat unlocks the final Laser Gate to the exit.

### Track E · AI Cipher Room (`ai-<seed>`)
- Accessible from Level Select (`G` or clicking the **AI Cipher Room** card).

---

## Custom Mechanics, Entities & Starter Bug Fixes

### Original Mechanics & Cast
- **Hero Abilities (`src/entities/Player.ts`, `src/content/player.ts`):** Variable-height Jump, Double Jump (`tryAirJump`), horizontal Air Dash (`Shift`/`X`/`K`) with ghost afterimages, landing dust particles, squash-and-stretch tweens, and micro-hitstop on stomps/hits.
- **Custom Interactive Entities (`src/entities/`):**
  - `Checkpoint` (`checkpoint`) — Mid-level respawn beacon preserving checkpoint progress per run.
  - `DataCrystal` (`crystal`) — 3 collectible bonus crystals per level (`+50` pts, tracked in `SaveManager` v2).
  - `Switch` & `LaserGate` (`switch`, `gate`) — Channel-linked terminal switches that deactivate energy barriers.
  - `CrumblePlatform` (`platform.crumble`) — Shakes when stepped on, collapses after 600 ms, and regenerates.
  - `DashCrystal` (`dash.refill`) — Mid-air energy orb that refreshes Double Jump and Air Dash.
- **Original Enemies (`src/entities/enemies/`):**
  - `Drone` (`enemy.drone`) — Hovering sinusoidal aerial patrol.
  - `Stalker` (`enemy.stalker`) — Shadow prowler that accelerates toward the player on sight.
  - `Sentinel` (`enemy.sentinel`) — 3-HP Vault Mini-Boss cycling between vulnerable and crimson-shielded phases, with a live HUD boss health bar.

### Starter Bugs Fixed
1. **`LevelSelectScene` Stale Card Array:** Cleared `this.cards` in `create()` and redesigned layout into a 2-world responsive grid so `U` unlock, `← → ↑ ↓`, `1-5`, and returning from gameplay never break card highlighting.
2. **Coin/Score Restart Exploit (`GameState`):** Added level-start run snapshots and rollback on `R` / non-checkpoint restarts so repeating `R` cannot farm infinite coins or score.
3. **One-Way Platform Drop-Through:** Wired `input.down` (`S` / `ArrowDown`) to `GameScene`'s `oneways` collision `processCallback`.
4. **Tuning Panel & HUD Overlap:** Repositioned `TuningPanel` below the 54 px HUD top bar (`y >= 62`).
5. **Toast Timer Race & Menu Polish:** Cancelled active toast timers on overwrite, added crisp contrast backdrops across Title/Select/Pause/Result, and added keyboard `↑`/`↓` navigation on menus.
6. **Moving Platform Downward Carry:** Improved `carryRiders()` vertical tolerance so descending platforms carry the player without jitter.

---

## Audio & Art Credits
- **Graphics (`src/core/textures.ts`, `src/core/background.ts`):** 100% procedural HTML5 Canvas 2D pixel art and theme-matched parallax shaders/silhouettes created for this submission. No third-party external image assets required.
- **Audio (`src/core/audio.ts`):** 100% procedural Web Audio API synthesizer generating retro SFX and toggleable ambient BGM with zero external audio files (`M` mute persisted in `localStorage`).

---

## Optional AI Track & Offline Fallback (`src/ai/cipherGenerator.ts`)

`Decodify` uses `src/ai/client.ts` (`/llm/v1` dev proxy or `.env.local`) for three non-blocking features:
1. **Dynamic NPC Dialogue (`generateAiNpcDialogue`):** Rewrites NPC lines dynamically using stage name, theme, remaining lives, and collected crystals via `Npc.setLines()`.
2. **AI Cipher Room (`generateCipherRoom`):** Prompts the model for a `44×13` JSON stage, validates it with `validateLevel()` (retrying once on validation failure), and registers it via `registerLevel()`.
3. **Adaptive Death Hint (`generateAdaptiveHint`):** Requests a short contextual hint after 2+ deaths on the same stage.

### Guaranteed Offline Behavior
- Before any AI call, `probeGatewayFast()` checks `/models` with a 1.4 s abort timeout.
- When the AI gateway is **offline, unreachable, or returns invalid output**, the game never hangs or crashes:
  - NPCs keep their authored fallback lines from level JSON.
  - **AI Cipher Room** falls back instantly to `buildSeededCipherRoom(seed)` — a deterministic procedural level generator verified by `validateLevel()` across seeds — and informs the player via HUD toast.
  - Adaptive hints fall back to theme-specific authored tips.

---

## Verification & Pre-Submission Commands

```bash
npm install
npm run check     # Identity check + secret scan + validate + typecheck + vitest + build
npm run dev       # Local dev server (http://localhost:5173)
npm run test:e2e  # Playwright end-to-end smoke tests
```
