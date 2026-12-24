# Refactor TODO

Behavior-preserving refactors only. Run `npm run typecheck`, `npm test`, and `npm run build` after each batch.

## Remaining review opportunities

- [x] **1. Scene keys and transitions**
  - [x] Centralize scene keys in `src/config/sceneKeys.ts` and replace hardcoded scene-name strings.
  - [x] Add `src/ui/sceneTransition.ts` and replace straightforward fade/route scene switches.
- [ ] **2. Shared level-grid toolkit**
  - [ ] Extract duplicate scratch grid, placement, solid-set, and row utilities from
    `levels/builder.ts` and `levels/kinds.ts` into a shared toolkit without changing generated levels.
- [~] **3. Presentation tokens**
  - [x] Centralize `FONT_SANS`, `hexColor`, `justPressedAny`, `isKeyDown`, and `mulberry32`
    (`src/ui/theme.ts`, `src/ui/input.ts`, `src/systems/random.ts`).
  - [x] Add full `UI_COLORS` / `UI_TEXT_COLORS` coverage and replace every raw color literal in
    UI/scene/worldmap/level modules (art theme palettes remain in their own modules).
  - [ ] Add shared depth tokens for repeated UI layer depths.
- [x] **4. Save schema/versioning**
  - [x] Add explicit save/slot version migration entry points and version-handling tests while preserving v1 behavior.
- [x] **5. Cinematics scroll grid**
  - [x] Extract grid layout, clipping mask, row-snapped wheel scrolling, position application and
    scrollbar rendering into `src/ui/CardGridScroller.ts`.
- [ ] **6. SaveSlotsScene**
  - [ ] Split slot-card view rendering, rename/delete modal controller, and slot actions.
- [~] **7. CutsceneScene**
  - [x] Extract dialogue box, speaker portrait/name, typewriter, auto-hold and dialogue cancellation
    into `src/ui/CutsceneDialogueView.ts`.
  - [ ] Separate the remaining actor/photo presentation helpers from script execution.
- [x] **8. TrophyRoomScene**
  - [x] Extract trophy card view rendering into `src/ui/TrophyCardView.ts` and the cheat detector into
    `src/ui/CheatSequence.ts` (+ `tests/cheatSequence.test.ts`).
- [ ] **9. Boss attack patterns**
  - [ ] Move per-boss attack implementations out of the monolithic `Boss.ts` into focused modules/descriptors.
- [x] **10. WorldMapScene**
  - [x] Extract background/waves/city zoom animation into `src/worldmap/MapBackground.ts`.
  - [x] Extract selection/mode/navigation state and city adjacency into `src/worldmap/WorldMapNavigation.ts`.

## Map-driven dispatch opportunities

- [x] **11. WorldMap labels/status maps** — replace city/node status → word/color and
  node-kind → badge branches in `WorldMapScene.ts` with exhaustive lookup tables.
- [x] **12. Route/boot dispatch maps** — replace the route `if/else` chain in `BootScene.ts`
  and simple route-to-mode branches in `TitleScene.ts` with `Record<route, handler>` tables.
- [x] **13. Options/control action tables** — in `TitleOptionsView.ts`, move option value
  formatters, option actions and control-row actions into keyed tables instead of `switch/if`
  chains.
- [x] **14. Marker presentation tables** — in `MapMarkers.ts`, map label-side offsets and
  node-kind/status styling branches into lookup tables.
- [x] **15. Cinematics badge metadata maps** — replace `badgeWidth(kind)` / `badgeColor(kind)`
  conditionals in `CinematicsScene.ts` with one kind-keyed metadata map.
- [x] **16. Pickup/HUD lookup tables** — replace collectible-char ternaries in `LevelPickups.ts`
  and power-label ternaries in `LevelHud.ts` with keyed tables.
- [x] **17. Boss arena configuration tables** — in `LevelBossArena.ts`, key projectile/strike
  textures, gravity, bounce and sizes by kind, and replace the `blondasse` setup branch with
  an arena-config map.
- [x] **18. Level character dispatch tables** — in `LevelScene.ts`, key `buildRoom` tile/entity
  branches and computer prompt/action branches by character where behavior is pure selection.
- [x] **19. Banner/badge lookup** — replace node-kind badge branches in `LevelBanners.ts` with a
  node-kind metadata table.
