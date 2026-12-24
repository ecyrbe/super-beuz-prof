# Refactor TODO

Behavior-preserving refactors only. Run `npm run typecheck`, `npm test`, and `npm run build` after each batch.

## Audit snapshot

- 74 source files (~24.2k lines), 23 test files (182 tests).
- Largest files: `LevelScene.ts` (~1.4k lines), `backdrops.ts` (~0.15k) + outdoor/interior split modules, `TitleScene.ts` (~0.6k),
  `WorldMapScene.ts` (~0.8k), `levels/kinds.ts` (~1.1k).
- Strict TypeScript is enabled (`strict`, `noUnusedLocals`, `noUnusedParameters`,
  `noFallthroughCasesInSwitch`). No lint/format script exists.
- Phaser interop casts are limited and reasonable. No correctness red flags found in the audit.

## P1 — High value

- [x] **1. Split `LevelScene.ts` into collaborators.** Keep `LevelScene` as orchestrator.
  - [x] Extract top-bar HUD, boss HUD, prompt and toast into `src/ui/LevelHud.ts`.
  - [x] Extract mechanisms/platform carrying into `src/levels/LevelMechanisms.ts`
    (moving/elevator/rotating platforms, support/carry, platform textures, mechanism clock).
  - [x] Extract vehicle mode into `src/levels/LevelVehicle.ts`
    (traffic/rockets/turning/boost presentation, enter/exit transitions, vehicle prompt).
  - [x] Extract boss arena, combat, gates/intro, projectiles, strikes, minions and hazards into
    `src/levels/LevelBossArena.ts`.
  - [x] Extract blocks, collectibles, power-ups and note shots into `src/levels/LevelPickups.ts`
    (groups, block maps, shooting cooldown, breaking/bumping, collectible/power-up rewards,
    boss power-up spawning/cleanup).
  - [x] Extract stage banner, new-record banner and confetti into `src/ui/LevelBanners.ts`.
- [x] **2. Extract WorldMap scene concerns.**
  - [x] Extract pure route/walker path geometry into `src/worldmap/mapPaths.ts` (+ `tests/mapPaths.test.ts`).
  - [x] Extract animated wave drawing into `src/worldmap/mapWaves.ts`.
  - [x] Extract resting-spot collision placement into `src/worldmap/walkerPlacement.ts` (+ placement tests).
  - [x] Extract stateful `MapWalker` sprite controller (`src/worldmap/MapWalker.ts`).
  - [x] Extract map HUD/info panel into `src/worldmap/MapHud.ts`.
  - [x] Extract marker view creation/refresh/hit zones into `src/worldmap/MapMarkers.ts`.
  - [x] Share dotted-route curve data via `curveSegment` / `dottedCurvePoints` / `quadraticPoint`.
- [x] **3. Boss strategy registry.**
  - [x] Replace attack `if/else` dispatch in `Boss.ts` with an exhaustive `Record<BossId, …>`
    behavior table and per-boss start helpers (`createAttackBehavior`, `startStandardAttack`,
    `startYannickAttack`, `startBlondasseAttack`).
  - [x] Move boss-specific visuals (attack tints, Alex shield flag) into the same behavior descriptors.
- [x] **4. Procedural art organization.**
  - [x] Extract theme metadata and unified outdoor sky config into `src/art/backdropThemes.ts`.
  - [x] Replace far/interior-wall dispatch switches in `backdrops.ts` with exhaustive draw maps.
  - [x] Split backdrop draw functions into `backdropsOutdoor.ts`, `backdropsInterior.ts`,
    and shared `backdropDrawHelpers.ts`; `backdrops.ts` is now a thin registry/orchestrator.
  - [x] Extract shared canvas primitives (`rect`, `pixelCircle`, `pixelText`, `mulberry32`) into
    `src/art/canvasPrimitives.ts`; backdrops, cutscene and title art import them.
  - [x] Share `roundedRectPath` via `canvasPrimitives.ts` (used by preview thumbnails).
- [x] **5. Break up `TitleScene.ts`.**
  - [x] Extract backdrop/petals/logo/flying Gri/lineup + intro animation into `src/ui/TitleStageView.ts`.
  - [x] Extract credits content, mask and scroll into `src/ui/TitleCreditsView.ts`.
  - [x] Extract options overlay + state/actions into `src/ui/TitleOptionsView.ts`.
  - [x] Extract keyboard-binding overlay, capture listener, conflicts, reset and back flow
    into `src/ui/TitleOptionsView.ts`.
  - [x] Share overlay disposal and arcade text styling via `src/ui/titleViewHelpers.ts`.

## P2 — Medium value

- [ ] **6. Share one grid-building toolkit** between `levels/builder.ts` and `levels/kinds.ts`
  (scratch grid, placement, platforms, enemies, collectibles).
- [ ] **7. Centralize presentation constants**: shared `FONT_SANS` (currently duplicated in six
  scenes + `mapArt.ts`), scene key constants, UI colors and depth constants.
- [ ] **8. Centralize input helpers**: shared key-list helpers and `justPressedAny`; keep fixed
  menu keys distinct from remappable gameplay keys.
- [ ] **9. Formalize save schema/versioning** in `SaveSystem.ts`; add per-version migration tests.
- [ ] **10. Extract Cinematics grid/scroll controller** from `CinematicsScene.ts` (mask, row-snapped
  wheel scrolling, pulse tweens, layout).

## Tests / CI

- [ ] **11. Reduce duplicated expected data in tests.** Derive counts/order from
  `CAMPAIGN_NODES`, `STAGE_CONFIGS`, and `listCinematicCards()` where possible instead of
  repeating hardcoded act/boss/cutscene lists across six test files.
- [ ] **12. Add integration tests for scene logic** where possible: map walker path/resting
  placement pure parts now covered; still add boss schedules/HP transitions and cutscene step
  interpreter runtime tests.
- [ ] **13. Add lint/format tooling** (ESLint/Prettier/Biome) and a CI `lint` step.
- [ ] **14. Clean Vite build warning** for the >500 kB Phaser chunk (manualChunks or threshold),
  without changing runtime behavior.

## Low-risk quick wins

- [ ] Replace remaining inline colors/depths with theme tokens.
- [ ] Replace hardcoded scene-name strings with constants.
- [ ] Move remaining `WorldMapScene` helper types/modules out of the scene file.
- [ ] Consolidate test fixture city/act lists with `CITIES` / `CITY_ORDER` / `CAMPAIGN_NODES`.
