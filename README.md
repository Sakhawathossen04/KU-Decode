# Decodify — Echoes of the BlackForest

> **Team:** `Cou_BlackForest` (`DD-2026-5A2BF015`)  
> **Event:** Decode December 2026 Online Preliminary Hackathon  
> **Live Build:** https://ku-decode.vercel.app  
> **Stack:** Phaser 3, TypeScript, Vite, Vitest, Playwright

**Decodify** has been expanded from the 2-level starter into a **3-world, 9-stage precision platformer** (plus procedural Track E AI Cipher Room = **10 playable routes**) featuring Wall-Slide & Wall-Jump, Double Jump, Air Dash, timed **Jowar Ferry** river crossings, puzzle gates, Sentinel bosses, combo popups, S/A/B/C Speedrun Ranks, Pause Assist Accessibility toggles, clean single-channel `.ogg` audio with Web Audio fallback, layered pixel-art backdrops, and guaranteed offline AI fallbacks.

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

### World 2 · Rupsha Twilight
4. **`2-1` — Shadow Pines (`blackforest`):** Custom dark forest theme with pine silhouettes, twinkling stars, drifting fireflies, NPC **Vesper**, lunging **Stalker** enemies, Heart pickup, and multi-route puzzle gates.
5. **`2-2` — The Cipher Vault (`vault`):** Neon cyber-vault arena featuring Dash Orb chains, NPC **Cipher**, Heart pickup, and a **3-HP Vault Sentinel mini-boss** with pulsing crimson shield aura & phase escalation.
6. **`2-3` — Rupsha Crossing (`river`):** Twilight waterfront stage featuring the timed **Jowar Ferry (`ferry.jowar`)** with gold/coral dock lamps and `Down`/`S` dock signaling, NPC **Majhi**, airborne Drone patrols, and pier lock Gate `[R]`.

### World 3 · BlackForest Citadel
7. **`3-1` — Switchyard Tide (`river`):** Dual timed ferry crossings combined with a vertical Wall-Jump tower, Dash Refill chain, crumbling river piers, and Laser Gate `[A]`.
8. **`3-2` — Shattered Spires (`blackforest`):** Precision aerial crumble bridge & moving elevator gauntlet paired with twin security switches (`[1]`, `[2]`), Stalkers, and Dash Refill chains.
9. **`3-3` — Apex Citadel Finale (`vault`):** 3-act campaign climax combining a harbor ferry crossing, Switch `[K]` ascent, and a **4-HP Apex Sentinel boss fight** unlocking the final Liberation Gate.

### Track E · AI Cipher Room (`ai-<seed>`)
- Accessible from Level Select (`G` or clicking the **AI Cipher Room** card).

---

## Custom Mechanics, Polish & Starter Bug Fixes

### Original Mechanics & Polish
- **Hero Abilities (`src/entities/Player.ts`, `src/content/player.ts`):** Variable-height Jump, Wall-Slide & Wall-Jump, Double Jump (`tryAirJump`), horizontal Air Dash (`Shift`/`X`/`K`) with afterimage trails, dust particles, squash-and-stretch tweens, and micro-hitstop.
- **Custom Entities (`src/entities/`):**
  - `JowarFerry` (`ferry.jowar`) with `FerrySchedule` timing (`BOARD` gold lamp -> `LAST CALL` coral warning -> `CROSSING`/`RETURNING`), `Down`/`S` dock signaling, and `+100` Perfect Boarding bonus.
  - `Checkpoint` (`checkpoint`), `DataCrystal` (`crystal`, 3 per stage), `Heart` (`heart`, +1 life), `Switch` & `LaserGate` (`switch`, `gate`), `CrumblePlatform` (`platform.crumble`), and `DashCrystal` (`dash.refill`).
- **Original Enemies (`src/entities/enemies/`):** `Drone` (`enemy.drone`), `Stalker` (`enemy.stalker`), and parameterized `Sentinel` bosses (`3-HP Vault Sentinel` in `2-2` and `4-HP Apex Sentinel` in `3-3`) with live HUD health bar & crimson shield aura.
- **Clean Single-Channel Audio (`src/core/audio.ts`, `src/core/assets.ts`):** Plays one looping `.ogg` music track matched to each world/theme plus rate-limited (`MIN_GAP_MS`) single-instance `.ogg` sound effects (stopping overlapping/duplicate cues cleanly, zero voice clip stacking, clean teardown on death/restart, and automatic Web Audio synth fallback).

### Bug Fixes Applied (Starter & QA Visual Audit)
1. **Sound Toggle Label & State Sync:** Replaced broken `"শব্দ; ♪"` punctuation/desync with crisp clickable `Sound: ON/OFF [M]` (`TitleScene`) and `SFX ON/OFF` pill (`HudScene`), synced with `localStorage`.
2. **Eliminated Overlapping Audio & Death Leak:** Replaced multi-channel/voice overlapping playback with a single music loop handle (`currentMusic`) and rate-limited single-instance SFX channels (`stopSfx()` on death, restart, and quit).
3. **Top-Anchored Non-Obstructive Toasts:** Repositioned HUD hint/event toasts beneath the top bar (`y = 66` / `98` below boss bar) instead of bottom screen so ground hazards and NPC dialogue bubbles are never covered.
4. **Clean Parallax Backdrops Without Mid-Air Clutter:** Layered pixel-art far horizon backdrops cleanly (`bg-village-far.png`, `bg-river-far.png`, `bg-forest-far.png`) with crisp silhouette hills/canopies while excluding noisy mid-air prop overlays.
5. **Responsive 3-World Level Select & Starter Fixes:** Fixed `LevelSelectScene` stale arrays & row wrapping (`moveRow % WORLDS.length`), prevented Coin/Score restart farming (`GameState`), enabled `S`/`↓` one-way drop-through, separated `TuningPanel` from HUD bar, and added `5♥` / `80% Speed` Assist accessibility toggles.

---

## Audio & Art Credits
- **Backdrop Art, Ferry Sprite & `.ogg` Audio (`public/assets/`, `public/audio/`):** Selected clean original generated backdrops (`bg-village-far.png`, `bg-river-far.png`, `bg-forest-far.png`), `ferry.png`, 6 ambient music loops (`music-*.ogg`), and 15 single-cue `.ogg` SFX adopted cleanly from [`Forwork8/Decodify_Starter`](https://github.com/Forwork8/Decodify_Starter).
- **Procedural Sprites & Synth Engine (`src/core/textures.ts`, `src/core/background.ts`, `src/core/audio.ts`):** Custom Canvas 2D tilesets across all themes (including `river`, `blackforest`, `vault`), hero/enemy sprite sheets, parallax silhouettes/fireflies, and Web Audio synthesizer fallback.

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
