# Refactor TODO

Behavior-preserving refactors only. Run `npm run typecheck`, `npm test`, and `npm run build` after each batch.

## Remaining review opportunities

- [~] **1. Scene keys and transitions**
  - [x] Centralize scene keys in `src/config/sceneKeys.ts` and replace hardcoded scene-name strings.
  - [ ] Add a small fade/route transition helper for repeated scene switches.
- [ ] **2. Shared level-grid toolkit**
  - [ ] Extract duplicate scratch grid, placement, solid-set, and row utilities from
    `levels/builder.ts` and `levels/kinds.ts` into a shared toolkit without changing generated levels.
- [ ] **3. Presentation tokens**
  - [x] Centralize `FONT_SANS`, `hexColor`, `justPressedAny`, `isKeyDown`, and `mulberry32`
    (`src/ui/theme.ts`, `src/ui/input.ts`, `src/systems/random.ts`).
  - [ ] Add shared UI color/depth tokens and replace repeated literal colors/depths.
- [x] **4. Save schema/versioning**
  - [x] Add explicit save/slot version migration entry points and version-handling tests while preserving v1 behavior.
- [ ] **5. Cinematics scroll grid**
  - [ ] Extract the gallery layout/mask/row-snapped wheel scroll/pulse/scrollbar controller.
- [ ] **6. SaveSlotsScene**
  - [ ] Split slot-card view rendering, rename/delete modal controller, and slot actions.
- [ ] **7. CutsceneScene**
  - [ ] Separate cutscene script interpreter/dialogue UI from actor/presentation helpers.
- [ ] **8. TrophyRoomScene**
  - [ ] Extract trophy card view rendering and the cheat-sequence detector.
- [ ] **9. Boss attack patterns**
  - [ ] Move per-boss attack implementations out of the monolithic `Boss.ts` into focused modules/descriptors.
- [ ] **10. WorldMapScene**
  - [ ] Extract map camera/background animation and navigation controllers.
