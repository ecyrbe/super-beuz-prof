# Super Beuz Prof — Game Design Document

Status: v11.10 — Pastel flag fills for every neighbouring country on the campaign map (experiment)
Engine: Phaser 3.90.0 + TypeScript + Vite 8
Art: SVG masters rasterized to palette binary rasters (PX1) — no pixel-map code
Difficulty: Forgiving indie
Language: French (all in-game text)

> **v11.10 — Pastel flag fills for neighbouring countries.** Extended the map experiment: every
> visible neighbouring country is clipped to its polygons and filled with a pastel version of its
> flag, using per-country visible bounds (offscreen territories ignored): Spain red/yellow/red
> horizontal, Italy green/white/red vertical, Switzerland red with white cross, Germany
> black/red/gold horizontal (pastel slate/pink/gold), Belgium black/yellow/red vertical,
> Luxembourg red/white/light-blue horizontal, United Kingdom pastel Union Jack (blue field,
> white/red diagonals + cross), Ireland green/white/orange vertical, Netherlands red/white/blue
> horizontal, Andorra blue/yellow/red vertical. Borders are stroked in a second pass so outlines
> stay crisp, and rivers/coastline/markers/labels remain unchanged. Runtime-checked on `#map`;
> 20 files / 168 tests pass (typecheck + build). Changes stay isolated in `src/art/mapArt.ts`.
>
> > > **v11.9 — Pastel French flag map fill (experiment).** The France landmass on the campaign map is
> now clipped into three vertical tricolour bands based on its geographic bounding box: pastel blue
> (#c7e5ff→#8fc1ee), warm white (#fffdf6→#efe8da) and pastel red-pink (#ffd1da→#f59fb4), keeping
> the existing rivers, purple coastline, drop shadow and labels. Runtime-checked on `#map`; no
> errors. 20 files / 168 tests pass. Change is isolated to the France fill block in
> `src/art/mapArt.ts` for easy rollback.
>
> > > **v11.8 — Custom keyboard mappings.** New `src/systems/keyBindings.ts` defines the 8
> gameplay actions (left, right, jump, down, run, shoot, interact, pause), their default Phaser
> keyCode lists (preserving arrows/AZERTY/WASD defaults), labels, conflict detection and
> sanitization. `GameSettings.keyBindings` persists partial per-action overrides
> `{ keyCode, label }` (Escape/keyCode 27 is reserved; invalid data is dropped; defaults are used
> when unset). Options gained a « Commandes clavier » row opening a dedicated panel: 8 action rows
> with current/default labels, « Réinitialiser les touches » and « Retour », Entrée starts a key
> capture (native capture-phase listener; Escape cancels), conflicts are refused with a message
> naming the other action, and changes save immediately. LevelScene, TestRoomScene and PauseScene
> resolve their keys through `actionKeyCodes()`; Escape remains fixed for back/pause, and the
> level-start controls banner now reflects custom key labels. Runtime-verified Options layout,
> binding Sauter to C (saved `{keyCode:67,label:'C'}`), conflict with Lancer une note, reset,
> re-binding, and LevelScene reading `jump:[67]` with C actually making Beuz jump; zero errors.
> 20 files / 168 tests pass (typecheck + build).
>
> > > **v11.7 — Wider PV spacing.** Gri's PV throw times moved from 500/1300/2100ms (800ms apart,
> 41.6px spacing at 52px/s) to **500/1700/2900ms (1200ms apart, ~62.4px between sheets)**; the
> attack state now lasts 3900ms so he still becomes vulnerable 1s after launching the third sheet.
> Low/high/low lanes and 4 HP unchanged. 19 files / 163 tests pass.
>
> > > **v11.6 — Gri PV-sheet attack.** Designed a new SVG master `art-src/assets/boss-pv.svg`
> (16×12 logical, 160×120 vector): white French PV form with blue « PV » header, form lines/boxes,
> folded corner, red stamp, signature squiggle and yellow carbon-copy sheet behind it; rasterized
> via `npm run art:build` to `boss-pv.px` (asset SVGs 42→43, raster keys 158→159).
> `BossProjectileKind` gains `'pv'`: `LevelScene` maps it to `boss-pv`, body ratio 0.8, zero
> gravity/bounce, `allowGravity=false`, 6500ms expiry so it flies slowly in a **straight line**
> at 52px/s. Gri now has `maxHp: 4` and a 3100ms attack cycle launching exactly 3 PVs one at a
> time at 500ms / 1300ms / 2100ms: low lane y=groundY−10, high lane y=groundY−36, low lane
> y=groundY−10, then becomes vulnerable for 3000ms (« Cherche son carnet… à découvert ! »).
> Runtime-verified: 3 `boss-pv` spawns one at a time at 278/252/278 (ground 288), vx −52, vy 0,
> gravity 0, allowGravity false, bounce 0; first sheet y stayed 278 while x advanced; boss went
> vulnerable only after the third; hits reduced HP 4→3→2→1→0 with the fourth defeating him; zero
> errors. 19 files / 163 tests pass (typecheck + build).
>
> > > **v11.5 — French finale title.** Renamed the final cinematic card/label/review entry from
> « Ending » to « La fin » (`cardEnding: 'La fin'`, `endingLabel` and `cutsceneReview.ending`:
> « La fin — Le mariage à Bourg-en-Bresse »). The English « The End » printed on the final photo
> prop is unchanged by design. 19 files / 163 tests pass.
>
> > > **v11.4 — Three clean rows in Cinematics.** Compressed the description footer into a 31px
> panel at y=185–216 (title 6px at y=186–194.4, info 5.4px at y=195–202.7, nav hint 5.4px at the
> bottom) and extended the masked card viewport to y=26–182 (156px). Row step is 52px, so the
> viewport shows exactly 3 complete rows (three 46px cards + 2×6px gaps = 150px + margins).
> Scrolling is now row-snapped: max scroll −156px, keyboard selection keeps the selected row
> inside the 3-row window, and mouse-wheel input accumulates then steps by one 52px row, so there
> are never clipped slivers of a fourth row at rest. Runtime-verified 4-column × 3-row layout,
> selected N°20 in the bottom row, footer text ending at 202.7, scrollbar and wheel/keys; zero
> errors. 19 files / 163 tests pass.
>
> > > **v11.3 — Larger, scrollable cinematics cards.** Gallery grid redesigned from 5 tiny columns
> (62×34) to 4 larger columns (84×46, 7px gaps, 74×28 thumbnails, larger order/badge/title text and
> lock icon). Cards live in a clipped viewport y=26–150 using a geometry mask, with a right-edge
> scrollbar (24 cards → 6 rows, content height 306, min scroll −188). Mouse wheel scrolls smoothly
> (0.18× deltaY), keyboard navigation auto-scrolls the selected card into view, and the initial
> selected card is scrolled into view on entry; 2px selection lift retained. Footer moved to its
> own opaque panel from y=152 with title at y=156 and wrapped description at y=166, so descriptions
> never overlap cards; nav hint updated with « Molette Défiler ». Runtime-verified 4-column layout,
> wheel scroll, Down-key auto-scroll (card N°20 selected at y=103–149 above footer), footer text
> bounds ending at 176.5, scrollbar updates; zero errors. 19 files / 163 tests pass.
>
> > > **v11.2 — Train outro exit animation.** Removed Gri's nonsensical final line (`gri2`) from
> `fr.cutscene.outros.train` and the `outro-train` script. After Beuz's apology line, Beuz switches
> to `beuz-side-run-0` / `beuz-run`, runs to x=452 and hides; Gri remains alone on screen before
> fade-out. Runtime-verified: exactly three lines play, Beuz run animation then removal from the
> actor list, Gri still visible; zero errors. 19 files / 163 tests pass.
>
> > > **v11.1 — Boss victory unlocks hero cards immediately.** `LevelScene.onBossDefeated` now calls
> `writeSave(completeStage(loadSave(), this.stageId))` as soon as the boss is defeated, so the
> boss act counts as completed immediately and its hero card unlocks in the Trophées without
> requiring the player to touch the goal flag afterwards (Gri unlocks from `train`; same rule for
> all bosses). The goal sequence still records time/copies/score and can add the stage record later.
> Runtime-verified with `?boss=train`: after forcing Gri's defeat, the saved
> `completedStages` already contains `train`; zero errors. 19 files / 163 tests pass.
>
> > > **v11.0 — Inside-the-TGV act with Gri boss.** Added a 15th playable act `train` (boss Gri) between
> `gare` and `campus`: new interior backdrop theme `train` (`drawTrainWall` with cream TGV coach,
> window ribbon with fields/village/speed streaks, gold curtains, TGV badges; `drawTrainFar` with
> luggage rack, hand straps, blue seats, cream headrests and tables) + matching steel-blue
> `TILESET_PALETTES.train`. Level is mechanical (`kind:'machines'`, width 224, seed 5606): four
> 14-column gaps, 3 horizontal shuttles (cols 58→72, 100→114, 140→154), 3 orbiting platforms
> (cx 476/600/724, radius 16, 48×10 px, 126°/s), 1 elevator to the raised col 186–196 ledge, 7
> enemies, 1 shooter, 1 spike, USB/key blocks and a flat 16-column boss arena. New intro-train
> (`bg-train-sky`): Gri tells Beuz he cannot escape and is under arrest inside the train, Beuz
> refuses and runs off. New outro-train: Gri admits defeat, Beuz apologises, says he must save
> Camille and is getting off at Nantes. Gri added to `BossId/BOSS_IDS/BOSS_DEFS` (3 HP, power
> « Rafale de PV », scale 1.6, accent blue; two lobbed `mail` tickets per cycle then 3s
> vulnerable) with statuses « Envoie des PV ! » / « Cherche son carnet… à découvert ! ». Campaign:
> 15 acts, 6 bosses, 24 cutscenes; Paris city acts bank/datacenter/gare/train; stage numbers shift
> from campus onward; Gri's hero card unlock is now beating train (theme train). Preview counts and
> cinematics/review/gallery card order updated. Runtime-verified on the dev server: train intro backdrop
> `bg-train-sky` + `bg-train-far` with Beuz/Gri; `?level=train` loads theme/backdrop train, width 224,
> boss gri; `?boss=train` starts Gri with 3 HP, attack status « Envoie des PV ! » and lobbed PV
> projectiles; forcing defeat transitions to `outro-train` with Beuz and Gri; zero errors. All 19
> files / 163 tests pass (typecheck + build).
>
> > > **v10.16 — Post-flash pause.** Added an 800ms `wait` step after the double flash and before
> the photo card drops in, so the flash fades fully and the live wedding tableau lingers before
> the print appears. 19 files / 162 tests pass.
>
> > > **v10.15 — Slower photo reveal, input-gated finale.** The printed photo now drops in over 1300ms
> (`Back.easeOut`) instead of 720ms, with a 600ms background dim, 300ms frame fade and captions
> fading from 850ms to 1350ms. After the 1400ms reveal, `CutsceneScene` holds the photo
> indefinitely until any fresh keyboard `keydown` (auto-repeat ignored) or pointer `pointerdown`;
> the ending `photo` step no longer has `holdMs`. While the photo is active, Escape/Backspace do
> not skip the cutscene, and keys are reset on dismissal so the dismissing key cannot trigger a
> stale skip. Runtime-verified: photo remained opaque and CutsceneScene stayed active for 1.8s
> with no input; both a mouse click and pressing `A` dismissed the photo and advanced to the next
> scene; zero errors. 19 files / 162 tests pass.
>
> > > **v10.14 — GitHub Pages /preview fix.** Root cause: static Pages had no `preview` file/fallback,
> and the preview detection/links assumed a domain-root `/preview`. Added `isPreviewPath(pathname)`
> and `appRootPath(pathname)` in `ui/routes.ts` (handles `/preview`, `/super-beuz-prof/preview`,
> trailing slash and `index.html`) plus base-aware `appBaseUrl()`, `previewUrl()` and
> `appQueryUrl()`. Title footer now opens the base-aware preview URL; preview back/level/boss/
> movie/review links stay under the project base. `build` now runs `scripts/build-pages-fallback.mjs`
> to emit `dist/404.html` and `dist/preview/index.html` with `<base href="../">`. Emulated Pages
> under `/super-beuz-prof/`: `/preview` redirected to `/preview/` and rendered (41 cards, 148
> canvases, 0 broken images), all links carried the project base, clicking the in-game preview
> link navigated correctly; zero errors. 19 files / 162 tests pass.
>
> > > **v10.13 — Mayor's formal declaration exception.** The mayor keeps vouvoiement
> (`Je vous déclare uni Beuz et Camille, par les liens du mariage… et du code !`); the
> tutoiement test now exempts exactly this line and asserts its exact text, while all other
> cutscene dialogue stays tutoyé. The outdated narrator3 line remains removed. 19 files / 160
> tests pass.
>
> > > **v10.12 — Ending line cleanup.** Removed narrator3 (`Et tout le monde vécut heureux, avec un
> accès Excel partagé.`) from the ending script and i18n; the vows now go straight from the
> mayor's declaration and celebration hops to the smile/photo line. Restored the mayor's line to
> tutoiement (`Je te déclare uni à Camille…`) to match the project dialogue rule and test.
> 19 files / 160 tests pass.
>
> > **v10.11 — Red-eye-prevention double flash.** The `flash` step now fires two successive pulses
> on the same overlay: a very quick pre-flash (25ms rise, 20ms hold, 70ms fall), an 85ms dark gap,
> then the longer main flash (≤70ms rise, ≤60ms hold, remaining fall; total 420ms). Same skip-safe
> cleanup. Runtime-sampled the ending transition: overlay peaked at 1.0, fell to 0 for ~90ms,
> then peaked again at 1.0 before the white-bordered photo dropped in; zero errors. 19 files /
> 160 tests pass.
>
> > **v10.10 — White-bordered photo print reveal.** The photo step no longer fades a full-screen
> image over a dark band. After the flash, the live scene dims (72% navy overlay) and a classic
> white-bordered print drops in: 332×210 card with 7px white borders, 24px bottom caption margin
> and soft drop shadow; photo area 318×178.97 (linear filtered); caption `The End` (11px plum bold)
> and `Merci d’avoir joué !` (7px muted purple) fade in on the white margin after the card settles.
> Animation: starts 34px above target, scale 0.82, rotation −8°, alpha 0 → 720ms `Back.easeOut`
> drop/settle to centre (y=108), scale 1, rotation 0 with soft bounce; frame fades in 180ms and
> captions fade in with 340ms delay. Runtime-verified starting state, settled card, and the final
> print; zero errors. 19 files / 160 tests pass.
>
> > **v10.9 — Photo flash.** Added a `flash` cutscene step and a CutsceneScene `flash()` helper: a
> warm-white full-screen overlay at depth 130 rises in ≤70ms, holds ≤60ms, then fades out in the
> remaining duration (default/total 420ms). The ending plays it after the 900ms dialogue-free live
> tableau and immediately before the `photo` step, so the photo camera "fires" then reveals The
> End picture. Skip/cancel destroys the overlay cleanly. Runtime-verified the flash reaches alpha 1
> with the photo not yet created, then the wedding photo becomes fully opaque; zero errors. 19
> files / 160 tests pass.
>
> > **v10.8 — Couple pulled back to Alien's level.** Beuz and Camille moved from (121.6,262.4 × y=180,
> scale 3) to y=142.5 and scale 2.4, the same baseline as Alien and a little further back, so
> their whole faces, outfits and shoes fit above the dialogue box during every line while they
> stay the largest figures flanking the mayor. Runtime-verified during La Blondasse's final line:
> all 14 characters remain clearly visible; zero errors. 19 files / 160 tests pass.
>
> > **v10.7 — Ending guest rows unbunched.** Guests are now scale `1` in three 18px-spaced,
> horizontally staggered rows so every guest is fully readable above the dialogue box and no face
> sits behind another guest: left (pierre 15,98 · gri 48,98 · math 31,116 · fredo 64,116 · jojo
> 47,134); right (ana 334,98 · alex 366,98 · yannick 322,116 · blondasse 350,134). Back/mid/front
> depths remain 16/17/18. Runtime-verified with the dialogue box visible during La Blondasse's
> final line: Gri, Math, Fredo, Jojo, Ana, Alex, Yannick and all main cast faces are clearly
> visible, Blondasse still enters last, and the live tableau hands off to The End photo; zero
> errors. 19 files / 160 tests pass.
>
> > **v10.6 — Ending readability and culprit order.** Pulled the ending tableau back from the
> photo's foreground framing so every face stays above the dialogue box top (y=136): Beuz/Camille
> scale 3 at y=180, mayor 2.4 at y=142, Alien 1.02 at y=142.5, guests scale 1.2 in three rows
> (back y=110, mid y=122, front y=134) at the photo's left/right x positions, podium 1.4 at y=154.
> Culprit entrance order is now Alex → Ana → Yannick → **La Blondasse last** (narrator apology
> line plays as Alex arrives; Blondasse's apology closes the sequence before narrator2). Runtime-
> verified via screenshot with the dialogue box visible during La Blondasse's line: all 14 faces
> and every guest row remain visible above the box; Blondasse entered after the other three; zero
> errors. 19 files / 160 tests pass.
>
> > **v10.5 — Ending cast walks straight into the photo layout.** Removed the final gather tweens:
> Beuz, Camille, the mayor, the podium and Alien are placed in their exact wedding-photo poses from
> the first frame; every guest now enters from the nearest edge and walks directly to their final
> photo slot at photo scale/depth. Allies enter from the left one at a time (math, jojo, fredo,
> pierre, gri) and the four culprits enter from the right strictly one by one (blondasse, alex,
> ana, yannick), each speaking after arriving; there is no group entrance and no resizing or
> repositioning afterwards. The dialogue box hides before each entrance so every walk-in is
> visible, and the final photo step still follows a short dialogue-free hold of the exact live
> tableau. Runtime-verified Blondasse's solo entrance, all 14 actor positions in the final lineup,
> and the opaque photo hand-off; zero errors. 19 files / 160 tests pass.
>
> > **v10.4 — Ending live tableau matches the wedding photo.** Added a `hideDialogue` cutscene
> step and a final gather sequence: after the smile line the dialogue box hides, the whole cast
> (plus Alien as front-centre ring bearer) tweens into the exact coordinates and scales used in
> `docs/wedding-scene.svg`, holds the live tableau for 900 ms, then The End photo fades over it.
> Coordinates come straight from the SVG placements: stage = source / 6.25 (`2400→384`),
> sprite scale = SVG scale × 1.6 (e.g. Beuz 760,1265 ×2.2 → 121.6,202.4 ×3.52; Camille
> 1640,1265 ×2.2 → 262.4,202.4 ×3.52; maire 1200,975 ×1.8 → 192,156 ×2.88; alien 1200,1318
> ×1.02 → 192,210.88 ×1.632; guests at 20.8–363.2 ×1.472 in three depth-sorted rows). Runtime-
> verified the live gathered pose and the photo hand-off; zero errors. 19 files / 160 tests pass.
>
> > **v10.3 — Wedding photo “The End” finale.** Copied the generated `docs/wedding-scene-photo.png`
> (1672×941) to `src/assets/wedding-scene-photo.png`, preloaded it in BootScene as texture
> `wedding-photo` and added a new `photo` cutscene step type (`PhotoStep`). CutsceneScene shows it
> full-screen with linear filtering above the actors, together with a bottom dark band, gold
> `The End` title and `Merci d’avoir joué !` subtitle; the dialogue box is hidden. The ending
> script now adds the line `Tout le monde se serre devant l’objectif… Un grand sourire pour la photo !`
> after the narrator's closing line, then runs the photo step for 4.2 s before the final fade-out.
> Runtime-verified the ending cutscene reaches the photo step (texture present, 384×216 logical
> full-screen, photo alpha 1, title/subtitle visible, dialogue hidden) and captured the final card;
> zero errors. Tests assert the smile line and photo step; 19 files / 160 tests pass.
>
> > **v10.2 — Bubbles bounce once before exploding.** Bubbles now carry a `bounces` counter
> (initialized to 0) and the projectile/solids collider only pops them from the second impact
> onward: the first solid contact increments `bounces` to 1 and lets the Arcade bounce
> (increased from 0.35 to 0.5) play; the next solid contact calls `popBubble`. Touching Beuz or
> expiring still pops immediately, and bubble lifetime is 4200 ms to leave time for the bounce.
> Runtime-verified direct rocket boss: a bubble was observed active after its first bounce
> (`bounces=1`, upward velocity −84, no pop yet), then popped on the next floor contact
> (`maxBounceSeen=1`, pops=1) with the burst effect; zero errors. 19 files / 160 tests pass.
>
> > **v10.1 — Alien bubbles instead of exception orbs.** Added `art-src/assets/boss-bubble.svg`
> (12×12, 3 vector poses → raster keys `boss-bubble-0/1/2`, asset total 42, raster total 158)
> and a new `bubble` BossProjectileKind. Alien's attack no longer calls `throwException` and no
> longer spawns a Popup minion: he launches only two gentle bubbles per cycle (like Ana's two
> orbs: at 700 ms and 1550 ms, low/high arcs), then stays vulnerable longer (3.2 s; attack 2.4 s)
> for an easy boss. Bubbles cycle through the 3 frames every 110 ms, use light gravity/bounce,
> and pop with an explosion when touching Beuz, hitting a solid, or expiring: `spawnBubblePop`
> triggers two expanding boss bursts plus six shimmering bubble droplets flying outward. The
> projectile/solids collider now pops bubbles (exceptions/post-its/mail still bounce), and
> `onBossProjectileHit`/`updateBossHazards` route bubbles through `popBubble`. Runtime-verified
> direct rocket boss: all 3 bubble frames animate in flight, only `bubble` spawns (2 per cycle,
> 0 minions), and the bubble pops when touching the floor with the burst effect; zero errors.
> 19 files / 160 tests pass.
>
> > **v10.0 — Preview direct playtest access.** Added `parsePlaytestTarget` (`src/ui/playtest.ts`)
> and two query shortcuts handled by BootScene before the normal title/campaign flow:
> `/?level=<actId>` starts `LevelScene` fresh at any playable act (14 links), and
> `/?boss=<actId>` starts a fresh boss act directly at the boss arena with `startAtBoss: true`
> (5 links: airport, rocket, bloc, city, wc). In `LevelScene`, `startAtBoss` teleports Beuz to
> `arenaLeft + BOSS_RESPAWN_OFFSET`, places the camera on the arena and skips the intro banner;
> the normal smooth boss title/gate transition then triggers on the first update. The
> `/preview` page now opens with two new sections before the character gallery: “Niveaux —
> accès direct (14)” and “Combats de boss — accès direct (5)”, each card linking to the matching
> query in a new tab. Runtime-verified preview shows 14 level + 5 boss links, `?level=rocket`
> boots the rocket level normally without triggering the boss, and `?boss=wc` starts directly
> in the arena and completes the intro into the La Blondasse fight with HUD visible; zero errors.
> Added `tests/playtest.test.ts`; 19 files / 160 tests pass.
>
> > **v9.9 — Map boss identities hidden until beaten.** On the campaign map, a boss act that is
> locked or available now shows only the generic `Boss` badge and the description
> `Un boss mystérieux garde ce niveau. Bats-le pour découvrir qui se cache derrière !`
> instead of naming Ana/Alex/Yannick/La Blondasse/Alien. Once the act is completed, the badge
> becomes `Boss · <name>` and the real description returns. City overview texts no longer mention
> boss names either (Lyon, Châteaubriant, Bourg), and the WC map title is now simply `Le trône`.
> Runtime-verified available rocket boss shows badge `Boss` and the mystery description with no
> `Alien`; city overview text has no boss names; zero errors. 159 tests pass.
>
> > **v9.8 — Locked trophy cards no longer spoil identities.** In `TrophyRoomScene`, locked cards
> hide the character sprite completely (`sprite.setVisible(false)`, lock badge remains), keep
> the name as `???`, and the footer detail shows only `Verrouillé · condition` — no character
> name and no boss name. Boss unlocks now read `À débloquer : bats le boss du niveau « <level title> »`
> (e.g. Aéroport de Lyon, La soute de la fusée) and non-boss unlocks keep `termine l’aventure`.
> Runtime-verified: locked Ana card shows `???` / Aéroport de Lyon without her name or sprite,
> locked Alien card shows the rocket level condition only, unlocked Beuz remains visible; zero
> errors. 159 tests pass.
>
> > **v9.7 — Surprise rocket level + cute Alien boss.** Added a new act `rocket` immediately after
> `launchpad` in Lyon (`cities.lyon.acts` now highway/airport/launchpad/rocket; later stage numbers
> shift by one; 14 playable acts total). It is a boss act with backdrop/theme `rocket` (new
> interior backdrop: space portholes, hull panels, life-support pipes, engine pods/consoles, plus
> a purple/mint tileset palette) and a dedicated `generateRocketStage` layout (width 200, 5 small
> pits, 6 platforms, key row 34, computers 6/42/170, reward blocks 64–69, spike 100, 8 spread
> enemies, 2 shooters restricted before the arena, clean 16-column boss arena + goal col 195,
> 42 main / 59 hidden collectibles). New intro cutscene `intro-rocket` (rocket cabin; Pierre
> explains the engine shut off and the biometric system detected an alien form aboard) and boss
> outro `outro-rocket` (cute alien waves and befriends them; rocket restarts toward Paris);
> both appear in Cinématiques (22 cards / 22 review entries) in campaign order. New character
> `alien` (24×28 SVG masters `alien.svg` / `alien-side.svg`, 155 rasters, idle/side-idle/walk/
> run/jump/fall animations), added to CHARACTERS/roster as a 12th trophy card unlocked by
> `rocket` (BOSS_UNLOCK_STAGE alien→rocket) and usable as a hero, but deliberately kept out of
> the title lineup, credits and ending. New boss `alien` (BOSS_DEFS: 3 HP, 1 phase, scale 1.3,
> “Bulles cosmiques”) with its own attack cycle: hovers, lobs bouncing exception bubbles, drops
> a Popup every other cycle, then becomes vulnerable (`Étourdi… à découvert !`). Runtime-verified:
> rocket boots with backdrop textures, Alien boss/HUD, attack→vulnerable→3 note hits→defeat→
> outro cutscene transition; zero errors. Tests updated for 14 acts, 5 bosses, 22 cutscenes,
> 12 cards, 28 character SVG masters, unique layouts, and 159 passing tests.
>
> > **v9.6 — Refuge narrowed and moved off the wall.** The refuge is now 2 tiles wide
> (`mech-platform-wc-48x8`, 48×8 px) at arena offsets 12–13: left=arenaLeft+288, right=
> arenaLeft+336, top y=214 (unchanged), leaving 48 px of open floor/air between its right edge
> and the arena wall so Beuz can drop/jump to the far right onto La Blondasse. It remains clear
> of the goal flag banner. Runtime-verified: full jump underneath lands at y=214 grounded,
> walking off the right edge lands on the arena floor at x=6467 with 13 px to the wall, and a
> phase-2 charge puts La Blondasse at x=6450 (beyond the platform's right edge, visual top 225 /
> body top 240.8 below platform bottom 222) while Beuz on the refuge keeps super/lives with no
> hurt. 158 tests pass.
>
> > **v9.5 — Higher thin refuge; Blondasse passes underneath.** Replaced the 24 px tile refuge with
> a custom `mech-platform-wc-96x8` thin platform (4 tiles wide, 8 px thick) at top y=214 / bottom
> y=222, still at arena offsets 12–15 (left=arenaLeft+288, right=arenaLeft+384, 12 px right of
> the goal and fully clear of the flag banner). Removed `constrainBlondasseAtRefuge()`: she is
> no longer blocked and her phase-2 charge passes all the way under the platform (runtime x=6450,
> visual top y=225, body top y=240.8, both below the platform bottom y=222). The one-way collider
> still lets Beuz jump through from below and land on top (full jump lands grounded at y=214)
> while her charge does not touch him (super/lives unchanged, no hurt). 158 tests pass.
>
> > **v9.4 — Refuge raised one tile.** The one-way refuge now sits at row 9 (tile centers
> y=228, top surface y=216 — 72 px above the arena floor instead of 48 px), still at offsets
> 12–15 on the far right. A full jump from the ground below passes through and lands on top
> (grounded at y=216); La Blondasse remains clamped at x=arenaLeft+260 with her right edge at
> the platform edge (arenaLeft+288) and a phase-2 charge still leaves Beuz untouchable on the
> refuge. Runtime-verified with the full-jump and phase-2-charge checks; zero errors.
>
> > **v9.3 — Refuge repositioned + solid barrier for La Blondasse.** The one-way platform is now
> 4 tiles wide at arena offsets 12–15 (cols 266–269, tile centers x=arenaLeft+300/324/348/372,
> row 10 → top surface y=240), fully to the right of the goal flag; it was previously at offsets
> 8–10 and hidden behind the flag banner. New `constrainBlondasseAtRefuge()` clamps La Blondasse's
> x after each Boss update to `arenaLeft + 12*TILE - sprite.displayWidth/2` (≈arenaLeft+260 for her
> 56 px sprite) and syncs her body, so her phase-2 charge stops with her right edge exactly at
> the platform's left edge (arenaLeft+288) and she can no longer pass through it. Runtime-verified:
> 4 refuge tiles x=6396/6420/6444/6468 y=252 with one-way colliders, full jump from underneath
> lands at y=240, and a full phase-2 charge leaves her clamped at x=6356 (displayRight=6384 =
> platformLeft) while Beuz on the platform keeps super/lives and no hurt; zero errors. 158 tests
> pass.
>
> > **v9.2 — La Blondasse charge refuge platform.** `setupBossArena` now adds a 3-tile-wide one-way
> platform on the right side of the final boss arena (offsets 8–10 from `arenaLeft`, row 9: tile
> centers y=228, top surface y=216; visual tile `levelTileKey(theme,'platform')`, depth −0.5).
> Its static bodies have `checkCollision.down/left/right = false` and `up = true` with a player
> collider, so Beuz can jump up through it from the ground and land on top, then is 25 px above
> La Blondasse's charge hitbox (boss body top ≈241). It exists only while the boss fight arena
> is set up (returning after victory skips setup). Runtime-verified WC boss arena: tiles at
> x=6300/6324/6348 y=228, full jump from underneath lands at y=216 grounded, and during a
> phase-2 charge (boss x moving to 6213 while player stays at y=216) power/lives/hurt remain
> untouched; zero errors. 18 files / 158 tests pass.
>
> > **v9.1 — Level-kind reassignment + WC machines gauntlet.** Stage kinds now: airport **terraces**
> (boss Ana), city **terraces** (boss Yannick), amphi **classic** (sky 1), castel **classic** (sky 2),
> WC **machines** (boss La Blondasse, width 270, up from 206). `generateTerracesStage` now
> supports boss acts: last 18-column segment is forced flat at row 12 and reserved as the boss
> arena, computers/platforms/spikes avoid it, `collectShooters` accepts a `maxCol` cap (kept
> 7 columns before the arena so lanes never cross the boss room), enemies/collectibles skip the
> arena zone, and the goal sits at row 11 / col width−5. Airport and city both pass clean-arena
> validation and runtime boss-object checks. WC has its own `generateWcStage`: 3 shuttles
> (54→70 at 84 px/s, 102→114 at 76 px/s, 146→154 at 92 px/s), 3 orbiters (cx 476/600/724,
> cy 293/277/261, radius 16, 48×10 px, 120°/s, 16 px altitude steps, phases 0/π/0), a 14-tile
> opening pit with 7 copies, a 13-tile-high throne block at cols 180–192 (top row 8) reached by
> elevator at col 178 (row 12→8, 56 px/s), computers at 6/44/186, key row at 158, reward blocks
> 122–127, platforms 36/84/132/212, spike 222, 7 spread enemies, 2 shooters, and a flat
> 18-column boss arena at cols 252–269 with goal at col 265 row 11. Links = 5. Runtime-verified
> kind/boss boot for airport, amphi, city, castel, wc; WC rotator ride, elevator to row-8 throne
> and walking onto the block; zero errors. Tests lock kinds, WC profile and boss arenas;
> 18 files / 158 tests pass. Current content review: main collectibles 25–47, hidden USB
> sublevels 53–70; only the three machines acts have dynamic mechanisms (launchpad 1/3/1,
> datacenter 2/1/1, wc 3/3/1 for shuttle/orbiter/elevator).
>
> > **v9.0 — Collectible rebalance + mechanism variety.** Main-level collectible density was far
> too high (machines/terraces ~187–219, highway 57); `fillGroundCollectibles` now places ground
> pickups only every 5th eligible column (every 2nd on highway's limited on-foot stretch), stacks
> only every 4th pickup, and puts a collectible on every other platform tile. Classic builder
> ground probability dropped 0.34→0.18 (adjacent 0.35→0.15, stacked 0.28→0.12), one collectible
> per platform, every other pit column; hidden USB sublevels were made richer (ground 0.6→0.85,
> stacked 0.28→0.55). Main totals now 25–48, hidden totals 53–70. Tests assert 25≤main≤50,
> hidden≥50 and hidden>main for every act. Datacenter mechanism composition changed from
> launchpad's (1 shuttle / 3 orbiters / 1 elevator) to 2 shuttles / 1 large orbiter / 1 elevator:
> one 120×10 px orbiter (radius 34 px, 72°/s) crosses pit 18–31, shuttle 1 crosses pit 56–75,
> a second shuttle crosses new pit 120–129 (platform moved to 136), elevator at 174–176 rises
> from row 12 to the row-6 server deck; links now 4. Launchpad stays 3 small orbiters / 1 shuttle /
> 1 elevator (links 3). Tests lock both profiles; 18 files / 158 tests pass.
>
> > **v8.9 — Enemy placement spread + reduced counts.** `placeEnemies` used to fill every
> consecutive free ground column from the first valid one, so launchpad/datacenter/terraces/
> highway dumped all 8–10 enemies in a clump near the start. It now builds the eligible column
> list (free ground, away from edges/shooters) and picks `count` evenly spaced targets across
> the whole level span, preferring at least 6 columns between enemies (relaxing to 4/2/1 only if
> needed), then assigns Bug/Troll/Popup cyclically. Counts reduced to 7 for launchpad, 7 for
> datacenter, 6 for terraces and 6 on-foot for highway (plus its 4 fixed road enemies). Resulting
> main-level enemy columns: launchpad 22,49,74,99,126,152,178; datacenter 17,51,78,106,134,161,189;
> campus 22,52,80,108,136,165; highway 12,20,26,47,77,107,137,165,171,178. Tests assert 6–8
> enemies (highway ≤12) and at least 4 columns between consecutive enemies in every non-classic
> level. 18 files / 157 tests pass.
>
> > **v8.8 — Datacenter rebuilt as its own level + no post-flag collectibles.** `generateMachinesStage`
> previously hard-coded one layout for both launchpad and datacenter; datacenter now uses a
> dedicated `generateDatacenterStage`: start ground 0–17 → 3 orbiting platforms over pit 18–31
> (centres x 480/600/720, cy 293/273/253, radius 16, 130°/s, 20 px altitude steps, length 48)
> → ground 32–55 → 20-tile shuttle pit 56–75 (shuttle 1344→1752, speed 88) → long lower server
> hall 76–119 with a 2-tile gap at 120–121 → 122–175 → elevator at x 4176 (yBottom 288 → yTop
> 144) up to a higher deck starting at col 176 (row 6), goal at col 205 row 5. It has its own
> computers (6, 40, 196), key row at 80, reward blocks 112–117, platforms 48/92/130/184, spike
> 142, 10 enemies, different shooter positions and 7 pit copies at (19,11), (20,11), (22,10),
> (25,9), (27,10), (29,9), (30,9). Launchpad keeps its own 140°/s rotators, 88–103 deck and row-7
> upper gantry. Also fixed `fillGroundCollectibles` and the platform-collectible pass to skip
> columns >= goalCol−1 (machines/terraces), removing unreachable collectibles past the flag.
> Tests assert per-level mechanism coordinates, that all 13 main level row layouts are unique,
> and that no level has `o`/`m` after the flag (nor in the final two columns for non-classic
> kinds). Runtime-verified datacenter boots with after-flag collectibles 0, elevator carries Beuz
> from y288 to y144 (gap 0) and he walks onto the row-6 plateau; 18 files / 157 tests pass.
>
> > **v8.7 — Harmless launcher bodies.** Touching a stationary shooter/turret enemy (the launchpad
> fireball launcher) no longer damages Beuz: `handleShooterContact` now only handles star
> invincibility/stomps and otherwise leaves the player untouched. Launcher projectiles remain
> damaging, as verified in launchpad: overlapping the shooter body left power/lives untouched
> (shooter alive, overlapping true), while a spawned projectile still downgraded super→normal
> with hurt invulnerability; zero runtime errors. 18 files / 157 tests pass.
>
> > **v8.6 — Real moving-platform jitter cause fixed (pixel rounding).** Even with body/sprite sync
> fixed, `camera.startFollow(player, true, 0.14, 0.14)` enabled `camera.roundPixels`, making
> Phaser's MultiPipeline floor each game object's world `x/y` independently and floor the camera
> scroll every frame. A rider standing at a fractional offset from a horizontally moving shuttle
> (e.g. 3.37 px from center) therefore alternated between 3 and 4 logical pixels of separation
> (`floor(playerX) - floor(platformX)` toggled 3↔4) as the platform moved, producing the visible
> back-and-forth 2-render-pixel jiggle. All LevelScene camera follows (player, vehicle car, boss
> restore) and TestRoomScene now pass `roundPixels = false`; the camera keeps fractional scroll
> and world sprites/platforms render sub-pixel with `pixelArt: true` nearest filtering, so the
> relative screen offset stays constant while the camera lerps smoothly. Runtime-verified on the
> horizontal shuttle over 157 rendered frames at offset +3.37 px: `camRound=false`,
> `camRenderRound=false`, relative world offset 3.37 (screen 6.74 at zoom 2) and vertical gap 0
> for every frame, with smooth camera scroll increments; rotator and elevator checks also pass.
>
> > **v8.5 — Clean QA arena + conclusive stomp playtest.** Added `src/levels/testArena.ts`
> (`TEST_ARENA_LEVEL`, reachable only via `getLevel('test-arena')` / dev scene start, not listed
> in the campaign): 40×14 flat ground, no enemies, shooters, projectiles, hazards, mechanisms,
> boss, goal or sublevels. Also routed `handleShooterContact` through `isEnemyStompContact` for
> consistency. Ran real keyboard/physics trials in this clean arena against live moving/hopping
> Bug/Troll/Popup enemies (24 jump-over trials from the right, full jump holds, with enemies
> moving both directions): 12 overlap trials / 12 clean clears; 45 contact events produced 7
> genuine stomps, 5 legit grounded side bumps after landing, **0 airborne false hurts and 0
> unexplained hurts** (earlier contaminated trials had shooters/projectiles and badly timed short
> hops landing into grounded enemies, which caused the inconclusive results). Clean-arena test is
> locked by `tests/levels.test.ts`; 18 files / 157 tests pass.
>
> > **v8.4 — Enemy stomp hitbox fix.** Extracted `isEnemyStompContact` (`src/systems/enemyStomp.ts`)
> and replaced the old `falling && feet <= enemyTop + max(8, 0.65*height)` check. The old rule
> required downward velocity >20 and failed when (a) Beuz came from above while still rising or
> near apex, (b) a fast landing/bounce put his feet at the enemy's lower body/ground level in the
> same physics step, or (c) a hopping Popup/Troll rose into him. A stomp now also triggers when
> his previous-frame feet were above the enemy's previous-frame top (relative body `prev`
> positions) or when he is falling and his feet are not below the enemy's bottom (ground-level
> landings). Grounded side hits and rising hits from below still hurt, and airborne lower-side
> contacts while falling remain damage. Runtime-verified controlled cases for Bug/Troll/Popup
> (above-rising, deep ground landing, edge-deep falling → stomp; grounded side and rising from
> below → hurt), 24 actual drop-landings from right offsets with 0 false hurts, and jump-over
> trials with 0 false hurts. Added `tests/enemyStomp.test.ts`; 18 files / 156 tests pass.
>
> > **v8.3 — Moving-platform ride jitter fix (high-refresh displays).** Arcade Physics runs fixed 60 Hz
> steps, and `World.postUpdate` only syncs body deltas to Game Objects on frames that actually
> stepped. On 120/144 Hz displays, platform images moved every render frame while Beuz's sprite only
> followed on 60 Hz step frames, producing a visible giggle/jitter on shuttles, elevators and
> orbiting platforms. Added `shiftPlayerBody(dx, dy)` used by both `carryPlayer` and
> `applyPlatformSupport`: it moves `body.position`, updates center, shifts the player sprite by the
> same delta and shifts `body.prevFrame` by the same delta so Phaser's step postUpdate neither
> drops the carry on non-step frames nor double-applies it on step frames. Runtime-verified with
> Arcade forced to 30 Hz while rendering at 60 Hz (simulating a higher-refresh mismatch): 85
> elevator frames and 91 orbit frames all had gap 0.000 and constant relative X, and normal 60 Hz
> boarding/riding/drop-landing still passes with zero errors.
>
> > **v8.2 — Pit copies as a risk/reward challenge.** Added 7 student copies (`o`) over the
> machines pit in launchpad and datacenter: (76,11), (77,11), (79,10), (81,9), (83,10), (85,9)
> and (86,9). Two sit along rotator 1's low path, one above rotator 2's orbit top, two above
> rotator 3's highest position, and two float in the gaps between platforms to reward committed
> jumps; they can only be gathered by riding the moving platforms at the right time or jumping
> across the enlarged pit. Validator allows collectibles over pits, and tests assert all seven
> cells; level collectible totals now include them. Runtime-verified all 7 spawn as `collect-copy`
> items at the expected coordinates, riding rotator 2 over its top orbit collects the (81,9)
> copy (copies 1→2, item removed) and zero errors.
>
> > **v8.1 — Wider pit, higher-spaced, larger/faster orbits.** The machines pit is widened from
> cols 75–84 to cols 75–87 (13 tiles = 312 px; right ground now starts at col 88, link
> 74→88, the right-side bonus platform moved to col 90), adding room for real spacing. The three
> platforms keep 48×10 px size but gain a 14 px orbit radius (was 8) and 140°/s angular speed
> (was 90; full orbit 2.57 s). Base altitudes are now 24 px apart (one tile): cy 293, 269, 245
> (top surfaces 288, 264, 240 at their sides); orbit centres sit at cx 1838, 1956, 2074
> (118 px spacing, was 88), with outer swept edges exactly at the ground landings (1800 / 2112).
> Phases remain π, 0, π so adjacent platforms are opposite at top/bottom. Worst-case lower→upper
> climb is 52 px (52+28) and worst side edge gap 98 px; a full running jump clears the 52 px
> climb with ~60 px required center travel vs ~67 px available, while boarding can be done from
> the left ground with a short walk-hop. Runtime-verified geometry (pit 312 px, radius 14,
> speed 140, rotation 0), hopping onto platform 1 from ground (gap 0), and drop-landing on all
> three moving platforms with zero errors; tests lock cx/cy, radius 14, speed 140, worst climb
> 52 and worst edge gap 98. 152 tests pass.
>
> > **v8.0 — Staggered-altitude, faster orbiting platforms.** The three pit platforms now sit at
> different base altitudes: cy = 293 (low), 275 (middle, 18 px higher) and 257 (high, 36 px higher),
> each with a smaller 8 px orbit radius, 48×10 px size and faster 90°/s angular speed. Their phases
> alternate (π, 0, π), so adjacent platforms are opposite in their orbit: when the lower one is at
> the bottom the higher one is at the top. Worst-case adjacent climb is 34 px (296→262) while the
> max jump apex is ~79 px; side-by-side max edge gap is 56 px (40 px when one is at top and the
> other at bottom), keeping the crossing walk/run-jumpable. The outer platforms still flush-align
> with their ground landing at their side extremes (left top 288, right top 252–260 above ground).
> Runtime-verified rotations stay 0, orbit radius 8, distinct altitudes, boarding platform 1,
> riding, and drop-landing on all three moving platforms with zero errors; tests assert counts,
> altitudes, radius 8, speed 90, worst climb 34 and worst edge gap 56. 152 tests pass.
>
> > **v7.9 — Many small orbiting platforms across the pit.** Launchpad/datacenter now have **three**
> small horizontal platforms instead of one full-width bridge: each is 2 tiles wide (48 px) × 10 px,
> orbits a 10 px radius circle at 48°/s, and stays at rotation 0. Orbit centres sit at x = 1834,
> 1920 and 2006 (cy = 293) across the 10-tile pit (x 1800..2040), with phases π, 3π/2 and 0 so
> they are staggered; the left/right outer platforms align flush with the ground landings at
> their side extremes, while the middle one orbits between them. Swept bounding boxes leave
> 18 px between neighbours, so the player must jump across the small moving platforms as a
> timing challenge. All three share the gap reach link and use the same mechanism support/carry
> system; validator minimum platform length is now 36 px and tests assert 3 rotators with
> radius < 24 and length 48. Runtime-verified all three horizontal (rotation 0) at orbit radius
> 10, walking onto platform 1 from the left ground, riding it with gap 0, and drop-landing on
> each of the three moving platforms while alive with zero errors.
>
> > **v7.8 — Horizontal orbiting "rotating" platform + landing fix.** `RotatingPlatformDef` no longer
> tilts a beam: it is now a flat horizontal platform (`length`×`thickness`) whose centre of gravity
> travels around a circle of `radius` centred at `(cx, cy)` at `speedDeg` (starting `phase`
> radians). Launchpad/datacenter use radius 24 px (one tile), length 8 tiles, 42°/s, phase π, so
> at the left/right extremes the 192 px platform top aligns flush with both ground landings
> (col 74 / col 85) and at the top/bottom it sits centred over the pit. The platform is now a real
> `mechanismGroup` Arcade body (origin 0,0, immovable, gravity off), always at rotation 0; the old
> tilted-beam custom rider/collision code was removed. It is handled like the shuttle/elevator:
> `applyPlatformSupport` catches the player from above, `updateMechanisms` carries riders by the
> frame's `(dx, dy)` while keeping the body synced, so jumping onto/off it works and the player no
> longer falls through. Validator checks the swept orbit bounding box for solid overlaps and the
> new `radius` field (removed `amplitudeDeg`). Runtime-verified walk onto the platform from left
> ground, riding 1 s with gap 0 while carried around the 24 px orbit (rotation 0), jumping off,
> landing back on the moving platform, and zero errors. 152 tests pass.
>
> > **v7.7 — Dedicated front + side Beuz crouch sprites.** Added two dedicated chibi-crouch masters:
> `art-src/characters/beuz-crouch.svg` (front, frame key `beuz-crouch-0`, animation
> `beuz-crouch`) and `art-src/characters/beuz-side-crouch.svg` (profile, key
> `beuz-side-crouch-0`, animation `beuz-crouch-side`), both derived from the standing Beuz
> art: legs removed with only shoes peeking out (two shoes front, two offset shoes side), the
> white blouse compressed vertically (coat, folds, pocket and magenta pen retained), head/beard
> slightly compressed and tucked low, arms/hands resting near the ground (both sides front, near
> arm profile). Grown Beuz no longer scales the whole body to 0.62 (which looked like small Beuz):
> the dedicated sprite renders at scale 1 while the hitbox remains 14×16. Crouch idle uses the
> **front** sprite; crouch-walking uses the **profile** sprite mirrored by facing (left/right);
> stopping returns to front. Other heroes keep the scale fallback. Character SVG master count is
> 26 (141 raster keys); tests cover the new masters and animations. Runtime-verified front idle
> (`beuz-crouch-0`), profile walk right/left (`beuz-side-crouch-0`), stop back to front, body
> height 16, scaleY 1, stand-up and zero errors.
>
> **v7.6 — Smoother, longer boss preparation.** The boss sprite is hidden (and its body disabled) from
> arena setup until the preparation sequence ends, so the arena is empty while the camera glides in.
> The title now dims the whole screen behind it, eases/scales in over 280 ms, holds 1650 ms and
> eases back out (about 2.2 s visible); the total intro lock is 2500 ms (was 1650 ms) and the
> camera pan is 900 ms (was 640 ms) with a 560 ms grille rise. Only after the title has faded does
> `boss.begin()` reveal Ana/any boss with an accent burst and a tiny 140 ms camera shake, start
> the boss HUD/coffee drop and resume player control/timer. Retry-after-death still skips the
> title, keeps the grille raised and restarts immediately. Runtime verified boss hidden through
> the title, camera pan interpolation, grille rise, delayed reveal/HUD and zero errors.
>
> > **v7.5 — Smooth boss entrance + rising grille.** Crossing the arena trigger (`arenaLeft + 28`) no
> longer hard-cuts the camera or immediately starts the fight. `startBossFight` now enters
> `bossIntroActive` for 1650 ms: player input/timer are paused, the camera stops following and
> eases from its current logical scroll to the arena over 640 ms (`Sine.easeInOut`, world bounds
> kept until the end), a full-width temporary title fades/slides in (`Prépare-toi au combat`,
> large boss name, power, pink `Boss` tag) and a steel-violet pixel **grille** with gold spikes
> rises out of the ground at `arenaLeft + 10` with five dust puffs over 460 ms. A full-height
> static wall at the grille is enabled immediately, so the player cannot jump or walk back.
> After the title, the camera locks to the arena bounds, `boss.begin()` and the coffee drop start
> normally. Retry after death keeps the grille raised and the arena camera locked, respawns at
> `arenaLeft + 30` and immediately restarts the boss without replaying the title; defeating the
> boss disables the wall and lowers the grille back underground. Runtime verified mid-transition
> states/screenshots, blocked-left position (`arenaLeft + 21`), death/retry and victory lowering,
> with zero errors; 152 tests pass.
> **Boss-note crash fix:** `physics.add.overlap(noteGroup, boss.sprite, …)` passes the single
> sprite first and the group child second to the callback regardless of registration order, so
> `handleBossNote` was receiving the boss sprite as `noteObj` and destroying it on the first
> music-note hit; `Boss.update` then threw in `syncBody` reading `undefined.enable`, freezing the
> scene. The overlap is now registered `(boss.sprite, noteGroup, (_boss, note) => …)`.
> Runtime-verified three music-note hits on Ana: HP 3→2→1→0, normal hit reactions, defeat,
> gate lowering and outro with zero errors.
>
> **v7.4 — Turbo, traffic colors, explosions and vehicle combat.** Holding run (`Maj`) while driving
> in the car's facing direction raises top speed from 150→225 forward (80→125 reverse) with a
> faster accel rate; a run-style presentation leans the car in the direction of travel, adds engine
> rumble, and emits the same `fx-dust` puffs and `fx-streak` speed lines as running Beuz while
> moving >60 px/s. Prompt updated to `←/→ Conduire · Maj : turbo · X : fusée · E : descendre`.
> Runtime verified normal 150 → boost 225 → release 150, car lean, 2 streaks + 6 dust particles.
>
> Added four SVG traffic variants
> rasterized to `traffic-car-blue`, `traffic-car-violet`, `traffic-van-gold` and `traffic-van-pink`
> (41 asset SVGs total); traffic now cycles car colors 0/1/2 and van colors 0/1/2 across 13
> vehicles (including three vans). Rocket impacts on traffic call `spawnVehicleExplosion(x, y,
> big)`: light impacts show a flash/ring/fireball/smoke burst; destroyed vehicles add debris,
> a bigger fireball ring, camera shake and score. Rockets also hit road enemies and call
> `defeatEnemy` with a burst. Highway now places four road enemies (bug/troll/popup) between
> traffic waves; driving the car over any enemy calls `defeatEnemy` only (normal squash/fade
> enemy death, no explosion — explosions on enemies come from rockets). Traffic static bodies
> collide with walking enemies too. Runtime verified five traffic textures
> at boot, run-over kill, rocket + explosion destroying traffic, and rocket killing an enemy.
> 152 tests pass.
>
> **v7.3 — Traffic SVGs + animated U-turn.** Added vector raster assets `traffic-car.svg` (38×20,
> orange compact car) and `traffic-van.svg` (46×26, teal delivery van), rasterized through
> `npm run art:build`; `buildHighwaySection` now uses the `traffic-car`/`traffic-van` rasters and
> the old procedural traffic textures were removed. The hero car now tracks `vehicleFacing`:
> pressing the opposite direction brakes to a stop, then a 320 ms U-turn animation squashes the
> car edge-on (`scaleX = |cos πt|`), lifts it 5 px, flips the SVG at midpoint, hides the driver
> during the spin and emits dust puffs at both wheels; the driver seat mirrors to the correct
> side, and the car then accelerates in the new facing direction (Right 150 px/s, Left -80 px/s).
> Rockets spawn from the facing side and flip with the car. Runtime verified mid-turn state,
> flip/facing, mirrored driver, left/right travel, traffic sprite textures and zero errors. Asset
> count is now 37 SVGs; 152 tests pass.
>
> **v7.2 — Highway level revamp.** The highway is now a real persistent world space, not an
> auto-triggered mode swap: the car (`art-src/assets/car-beuz.svg` → `car-beuz` 48×28 raster SVG
> convertible) is parked in the level from the start and remains where it is parked. Walking near
> it shows `E : monter dans la voiture`; pressing E plays a 340 ms parabolic jump into the seat,
> hides the walking sprite and shows the current hero (e.g. Prof Beuz) as driver behind the body
> with the idle animation. Pressing E while driving stops the car and plays a 380 ms jump-out
> animation to a free side of the car, then returns to on-foot control; the car stays visible,
> solid (invisible static blocker for on-foot collisions) and can be re-entered. Traffic vehicles
> are static solids for on-foot play too. Driving is manual: Right accelerates forward, Left
> brakes then reverses (up to -80 px/s), no input coasts to a stop; the car is clamped within
> driveStartX+24..driveEndX-24 and can reverse along the road. Rockets (X, 360 ms cooldown) clear
> jam vehicles; the car stays active until E. All enemies/shooters/notes/timer continue updating
> while driving. The level now has four road-side platforms two tiles above car clearance
> (row 9, 72 px above the road, car fits under) each carrying collectibles and a bumpable reward
> block (`C`/`N`/`S`/`R`), reachable from the road beside the platform; the start zone holds USB
> computers, key row and blocks, the end zone holds the third computer, bonus blocks and goal.
> Collectibles are never generated at/after the goal column (fixes unreachable copies after the
> flag). Validator checks `carX` inside car bounds; runtime verified parked car, no auto-entry,
> board/exit animation, driver visible (`beuz-idle`), reverse, rocket destruction and re-entry.
> 152 tests pass.
>
> **v7.1 — Gameplay expansion shipped.** Implemented per the v7.0 recipe below.
> `src/levels/types.ts` adds `LevelKind`, `movingPlatforms`, `rotatingPlatforms`, `elevators`,
> `shooters`, `highway` and reachability `links`; `src/levels/kinds.ts` holds dedicated builders
> for machines (launchpad, datacenter: one 3-tile horizontal shuttle over a giant pit, an
> 8-tile horizontal orbiting platform whose centre follows a circle (since v7.8), a 2-tile elevator between base and upper
> plateau), terraces (campus, amphi, castel: 10 heightfield plateaus/ridges, ≤2-tile steps and
> 2-tile gaps, occasional static ledges, 3 USB computers, key row, blocks, spike, shooters) and
> highway (hybrid on-foot start/end + 130-column road with 5 traffic-jam waves / 13 vehicles);
> classic levels keep the existing generator and gain `collectShooters`. Validator checks
> mechanisms (bounds, sweep clearance, standable link ports, shooter lanes, highway road and
> traffic) and reachability BFS traverses links bidirectionally and requires every `=` platform
> to be visited. `LevelScene` adds grown crouch support (Player hitbox 28×14 → 16×14, dedicated
> Beuz crouch sprite since v7.7, slow crouch-walk, no jump, auto-stand only with headroom; Down/S), horizontal/elevator
> platform carrying via body deltas + top support (no double carry), orbiting-platform support
> via the same mechanism carry (since v7.8), telegraphed straight-line shooter enemies/projectiles
> (stomp/note/star kill), and the highway car controller (auto-cruise, brake/boost, X rockets
> with 360 ms cooldown clearing traffic vehicles, auto entry/exit, `highwayCompleted` persisted).
> Runtime verified crouch tunnel pass/auto-stand, shooter fire, shuttle/elevator exact carry,
> rotator attach/jump, all 13 level boot smoke test, car entry/rocket kill/exit; 152 tests pass.
>
> **v7.0 — Gameplay expansion: one level = one recipe.** Static `rows` remain the collision
> terrain layer; dynamic elements become typed `LevelDefinition` layers (`movingPlatforms`,
> `rotatingPlatforms`, `elevators`, `shooters`, `highway`, plus reachability `links`). Dedicated
> builders per `LevelKind` (`classic`, `machines`, `terraces`, `highway`) share a common skeleton
> (dimensions, spawn, goal, key-brick row, USB computers, sublevel portal) and own their terrain
> grammar/mechanisms; a shared validator applies common + kind rules + reachability with dynamic
> ports. Proposed mapping: highway → highway hybrid (on-foot start/end + car traffic-jam/rocket
> section); launchpad/datacenter → machines (horizontal pit shuttles, central-axis rotating beam,
> elevators); campus/amphi/castel → terraces (Super Mario World-style upward landform jumps, ≤2
> tile steps, 1–2 tile gaps); airport/bank/gare/chu/bloc/city/wc → classic with progressive
> straight-line projectile shooters. Global crouch: grown Beuz holds Down/S to shrink his hitbox
> to 14×16, crouch-walks slowly, cannot jump, auto-stands only with two free tiles above, so he
> can use small-Beuz passages. Mechanism rules: horizontal shuttles carry riders, dock flush at
> reachable static landings and reserve their sweep; elevators carry between reachable stops in a
> clear shaft; rotating beams oscillate around a central pivot with riders attached to the surface
> and reserved sweep radius; shooters telegraph and fire horizontal projectiles along clear lanes
> with jump/cover counterplay; highway car auto-cruises, brakes/boosts, fires rockets with a short
> cooldown to clear traffic-jam vehicles blocking the road, and has no bottomless road pits.
> Implementation proceeds in slices: foundation + crouch + shooters, machines, terraces, highway.
>
> **v6.66 — Amphi/Paris dialogue coherence.** In `intro-amphi`, Math now replaces Fredo on stage
> and in the script; he confirms Fredo’s Paris findings (the worm signature is Yannick’s) and
> restates that the student copies were Ana’s paper theft. The Amphi map description credits Math
> with confirming Fredo. Paris intros fixed: bank Beuz no longer claims La Blondasse took his
> copies (she kidnapped Camille and he suspects her of ruining him); datacenter Fredo clarifies
> the copies were Ana’s paper theft while the network worm carries Yannick’s signature; Beuz asks
> why Yannick emptied his account and attacked the network, never “hacked my copies”. New
> scenario tests guard the actor swap and ensure no Paris dialogue links copies to hacking. 151
> tests pass.
>
> **v6.65 — Unreachable sky-platform fix.** Platform clusters are now atomic in the generator:
> stairs stop on the first failed step and towers abort as a chain on the first failed segment, so
> no orphaned high step can float with no way up (bank had a stranded row-5 staircase step).
> Standalone bridges/floating platforms are capped at 2 tiles above ground (`g-2`), stair steps
> use a 4-column stride (1-tile gap, 2-row rise) and towers keep 1-tile gaps so all climbs use
> comfortable 48 px jumps. Reachability BFS is stricter: `dr=3` jumps max 2 columns, `dr=2` max
> 3, and `checkCriticalReachability` now reports every `=` platform tile as unreachable if its
> standing node was not visited. All 13 levels pass `validateLevel` with zero unreachable
> platforms; bank rechecked at runtime (hidden key row `BBDBB` at col 110 row 8 still drops the
> USB key in the middle brick, and its sky climb is 126@10 → 127@8 → 128@6 → 129-130@4). 149 tests
> pass.
>
> **v6.64 — Menu hash routes.** `src/ui/routes.ts` defines `#menu`, `#map`, `#trophies`,
> `#cutscenes`, `#options`, `#credits` (parsed case-insensitively, with optional slash; unknown
> hashes fall back to `#menu`). Title/menu navigation, map entry/back, Trophy Room/Cinematics
> enter/back, and Options/Credits open/close update the URL with `history.replaceState` (no extra
> history entries). Reloading calls BootScene, which routes `#map` → WorldMapScene, `#trophies` →
> TrophyRoomScene, `#cutscenes` → CinematicsScene, and `#options`/`#credits` → TitleScene with
> that overlay opened; `#menu`/unknown → TitleScene. `#test` and dev query routes remain intact.
> New `tests/routes.test.ts`; 149 tests pass.
>
> **v6.63 — Key brick hidden in plain sight.** The `D` tile now renders with the exact same
> `lvl-<theme>-brick` texture as normal `B` bricks; the special cracked-platform art and
> `destructible` tile variant were removed. The builder places a five-brick row `BBDBB` at the
> key location (middle brick is `D`), reserves the approach zone under the whole row, and keeps
> spikes/platforms/blocks/collectibles out of it. Grown Beuz can break any brick; only the middle
> one drops the key. Tests assert normal bricks on both sides of `D`; 147 tests pass.
>
> **v6.62 — Level USB key + one sublevel.** Every stage is capped at **one** teleported archive
> sublevel (`sublevels: 1` in all configs, builder clamps to 1, validator rejects >1). Each main
> level now has three USB-port computers (`1`, at ~25/47/69% of the level) that all accept the
> same level key; no-port decoy computers are no longer generated (`w` forbidden in main levels).
> The key is no longer a visible pickup: exactly one destructible `D` brick per level hides it
> (see v6.63 for its brick-row camouflage). Bumping it while tiny only bumps and shows
> “Grandis pour briser cette plateforme !”, while grown Beuz/Super/Notes breaks it
> (star without growth does not count) and drops floating `item-usb`. Key target depends on seed
> parity: even seeds place `D` after all three computers (≈84%, requiring backtracking), odd
> seeds place it between the 2nd and 3rd computers. `RunState` tracks `usbKeys` (0/1, id
> `<stageId>:usb-key`, HUD “Clé USB”) and `sublevelUsed`: using a key on any USB computer consumes
> it, opens sublevel 0, and marks the sublevel visited for the rest of that level run; later
> computers show “Sous-niveau déjà visité” and refuse even if a key were present. A new level/new
> run resets the key and sublevel state, so keys never carry across levels. Validator and grown-BFS
> reachability include `D` as a bumpable solid with clearance; 147 tests pass.
>
> **v6.61 — Film mode.** The Cinématiques header now has a clickable `▶ Mode film (N)` button (also
> `F`): it plays every unlocked cutscene in scenario order, back-to-back, without returning to the
> gallery. CutsceneScene accepts `filmPlaylist` / `filmIndex`, chains to the next cutscene at
> natural end, shows `Film i/N · Entrée : suite · Échap : quitter` in the dialogue box, and exits
> the film on Échap back to the gallery focused on the current card. Finishing the film returns to
> the gallery focused on the last card. With 0 unlocked cards, the button is muted and shows a
> “Aucune cinématique débloquée pour le film.” toast.
>
> **v6.60 — Cinematics card collection.** New **Cinématiques** entry in the title menu opens
> `CinematicsScene`: 20 landscape cards (62×34, 5×4 grid) ordered chronologically (opening,
> each act intro, boss/launchpad outros immediately after their act, ending). Unlocked cards show
> a generated miniature of the real cutscene backdrop (sky+far crop, mariage hall, rocket cabin)
> with number `N°01`–`N°20`, `PROLOGUE/INTRO/OUTRO/ÉPILOGUE` badge and short title; unseen cards
> show a locked card back. Footer shows the full label + info line (`Acte 2 · Aéroport de Lyon ·
> Avant l’acte` vs `… · Après avoir vaincu Ana`) so two cutscenes in one act are distinct.
> Seeing a cutscene (CutsceneScene create) records its id in `SaveData.seenCutscenes` (preserved
> across New Game, sanitized in saves); legacy saves infer seen scenes from started/completed
> stages on opening the gallery. Entered from the gallery replays and returns focused to the card.
>
> **v6.59 — Clearer cheat toggle feedback.** The header centre badge is now always shown:
> muted `Code secret inactif` when off, gold `Code actif · refais le code pour annuler` when on, so
> reverting is confirmed persistently. Toggle toast moved below the detail line and lasts 3.2 s
> (`Code secret activé — toutes les cartes sont débloquées !` / `Code secret désactivé — retour
> aux déblocages normaux.`). Keyboard keys are reset after toggle to avoid delayed navigation.
>
> **v6.58 — Hero card collection + reversible cheat.** The Trophy Room is now “Cartes de héros”:
> 11 collectible trading cards (6+5 grid), each with a themed border/header band, portrait window,
> card number `N°01`–`N°11`, rarity pips, nameplate, dark silhouette + padlock for missing cards,
> green check badge for the equipped hero, and gold lift/glow/holo-sheen for the selected card.
> Header progress counts cards (`x / 11 cartes`); detail/footer copy and layout retained.
> Cheat sequence `↑↑↓↓←→←→BA` now toggles `cheatUnlockedAll`: ON unlocks every card; OFF restores
> only genuinely earned unlocks (completed stages/ending), keeps earned heroes equipped, resets a
> cheat-only equipped hero to Beuz, and shows a pulsing “Code actif · refais le code pour annuler”
> header badge while active. `unlockAllCharactersWithCheat` is replaced by
> `toggleCheatUnlockAll(save)`.
>
> **v6.57 — New Fredo art wired into the pipeline.** The redesigned `fredo.svg` and
> `fredo-side.svg` restored their raster metadata (`data-id`, 24×28, `data-split-row="22"`, and
> the 5-entry `data-frames` list) and the side master gained `data-pose` variants for the back leg,
> front leg and hand (`idle`, `passing`, `stride-a`, `stride-b`) so the existing `fredo-walk`
> 4-frame cycle animates. Regenerated all 8 Fredo `.px` rasters; Fredo remains selectable and
> playable with idle/walk animations.
>
> **v6.56 — Selected character platform glow.** The platform under the selected hero now emits a
> pulsing aura in that platform’s top colour (`Ellipse` behind the platform, alpha 0.2↔0.55,
> 560 ms yoyo) and its top edge is lit (white highlight + extra top-colour band); moving selection
> moves the glow and restores the previous platform.
>
> **v6.55 — Miniature game platforms under Trophy Room characters.** Each hero now stands on a
> compact 40×10 platform drawn with the exact `drawPlatform` language and `TILESET_PALETTES`
> colours (edge border, platform fill, top highlight, bottom shade, rivets, centre bar, lower
> line), themed per character for distinct colours (Beuz campus, Camille wc, Pierre bank, Fredo
> gare, Math amphi, Jojo castel, Gri city, Alex tower, Ana datacenter, Yannick highway, La
> Blondasse bloc). Replaces the plain shadows; names sit just under the platform.
>
> **v6.54 — Clean, uncluttered Trophy Room.** Reworked the Trophy Room to match the Credits
> backdrop: dimmed campus sky/far scene (72% dim) with no hall wall, bunting, spotlights,
> pedestals, rings, bulbs or boxed cards. Header is floating arcade title/progress with a thin gold
> rule; characters sit in two clean rows with only a soft ground shadow, outlined arcade name, and
> lock icon for locked silhouettes. Selected name gold, equipped green, unlocked cream, locked
> muted blue. Detail/nav text unchanged; unlock/equip/cheat logic unchanged.
>
> **v6.53 — Trophy Room design revamp.** Replaced the flat dark grid with a bright royal-blue
> trophy hall: striped wall, warm spotlights behind both rows, colourful bunting under a navy
> marquee header with arcade bulbs and gold trim, gold-trimmed dark display stage with floor
> lights. Characters stand on individual tiered pedestals (gold unlocked, bright gold selected,
> teal equipped, slate locked) with soft spotlight halos, floor rings, shadows and arcade names;
> lock icons sit on locked silhouettes. Detail and nav text remain arcade outlined.
>
> **v6.52 — Arcade credits and trophy room.** Credits now open over the same dark dim with the
> title logo hidden and no square panel: fixed arcade “Crédits” heading, static single-colour
> outlined Arial Black logo/author/headings/character names/thank-yous, full-width scrolling mask,
> sans body text for roles/notes, and outlined bottom hint. Trophy Room drops its framed card
> boxes: characters stand on shelf rows with shadow ellipses, gold/green selection rings, arcade
> outlined names, rainbow header strip + arcade title/progress, arcade detail/nav text and arcade
> cheat toast. Locked silhouettes (with lock icon), equip logic, navigation and cheat unchanged.
>
> **v6.51 — Arcade-style options menu.** Removed the options panel box, serif heading, divider
> and highlight bar. Options open over a darker full-screen dim with the title logo hidden; heading,
> row labels, `<`/`>` arrows and values use the static single-colour outlined Arial Black arcade
> font (cream default, gold selected row with `>` prompt), with outlined helper/hint text beneath
> and the same navigation/mouse behaviour. Credits overlay unchanged.
>
> **v6.50 — Arcade-style title menu.** Removed the dark square menu panel, yellow highlight bar
> and blinking cursor. The five entries now float directly over the campus scene in the same
> bold outlined Arial Black arcade font as the title (`TITLE_LOGO_FONT`), static and single-colour
> per state (cream default, gold selected with a `>` prompt, muted grey when disabled) with a dark
> shadow. Same navigation, mouse zones and overlays.
>
> **v6.49 — Cleaner France map.** Removed all large coloured terrain ellipses/patches inside
> France (forests, crops, mountains) so city names, badges and routes are no longer cluttered;
> the bright France fill, rivers, coastline, pastel neighbours and colourful map UI remain.
>
> **v6.48 — Colorful map and title-style city names.** Repainted the campaign map background with
> vivid sea, pastel neighbouring countries, sunny France fill, lush forests, golden crops, bright
> rivers and a colorful compass; top bar now has a rainbow strip, routes are bright gold/cyan/
> lavender, and city/act badges use distinct bright per-city/stage colors with gold selection
> rings. In France overview, city names are now animated multicolour outlined `buildTitleLogo`
> lettering (per-city colour offsets + bobbing) instead of plain Text; the city-zoom HUD also shows
> the animated city name logo beside “— Zoom ville”. Bourg-en-Bresse label moved above its badge to
> keep clear of the panel.
>
> **v6.47 — Safer spike placement around pits.** Spike placement now reserves **4 ground tiles**
> from every pit edge and **4 tiles** between groups in the first pass (Datacenter gets the full
> 4-tile clearance: spikes moved away from the hole and the two tight traps are no longer next to
> each other); levels without enough room fall back to 3-tile clearance. Spike jump boxes now
> check actual grid occupancy instead of reserved clear zones while still avoiding computers, sky
> shafts and low-platform approaches. Added a regression test over every level checking
> spike-to-pit and spike-to-spike spacing (4 tiles on Datacenter, 3 elsewhere).
>
> **v6.46 — Guitar overlay for every hero.** Taking a Music Note now shows the guitar overlay
> for all playable characters (previously it was created only for Beuz); it follows facing,
> scale, lean and run state as before.
>
> **v6.45 — Hidden Trophy Room cheat code.** Entering the Konami sequence
> **↑ ↑ ↓ ↓ ← → ← → B A** in `TrophyRoomScene` sets `save.cheatUnlockedAll = true`, unlocks all
> 11 characters immediately (progress 11/11, toast + flash + bounce), and persists in the save
> across reloads and New Game so testers can play any character from a fresh run (selected hero
> is preserved on New Game only when the cheat is active). No UI hint is shown; cheat ignores key
> repeats and briefly suppresses navigation after triggering. Tests cover roster/cheat/save
> parsing and New Game behavior (137 tests).
>
> **v6.44 — Trophy room and playable characters.** New **Trophées** entry in the title menu opens
> `TrophyRoomScene` as a plain full-screen room (not a dialog): header, progress, two shelf rows
> of 11 character cards, locked silhouettes with lock icons, equipped border/detail and footer
> hints. Only **Beuz** is unlocked initially; defeating **Ana/Alex/Yannick/La Blondasse** unlocks
> them (`airport/bloc/city/wc`); finishing the game (ending or all 13 acts) unlocks **all 11**
> characters. Enter equips the selected unlocked character (`save.selectedCharacter`, sanitized;
> locked selections fall back to Beuz, New Game resets to Beuz). Player was generalized to any
> `CharacterId`: per-character texture/anim prefixes, body offsets keeping the 14×28 grown hitbox
> aligned to each sprite’s feet, small form via the existing 0.65× scale, Beuz-only guitar overlay,
> generalized HUD super/name labels and death music/fall pose; added `id-run`, `id-jump`, `id-fall`
> animation definitions for all 10 NPCs using their existing side frames/assets. New roster logic in
> `src/systems/roster.ts`, tests for unlock rules, sanitization, equip restrictions and playable
> animation frames (136 tests). Runtime-verified menu entry, initial 1/11 room, locked selection
> rejection, Ana unlock/equip, gameplay as Ana, Ana death/respawn, finished-game 11/11 room and
> Camille equip.
>
> **v6.43 — Goal flag redesigned as the “Super Beuz Prof” menu title.** The old teal graduation-cap
> flag asset was removed; the goal flag is now a runtime container: a navy-outlined swallowtail
> ribbon with gold trim, sky-blue inner panel, two pole rings, the **exact same multicolour
> outlined lettering** as the title screen (`buildTitleLogo`, 10px scaled to fit) and the
> “Sauvez le mariage” tagline texture. It still slides down the pole and flies above Beuz when
> taken; dimensions updated to 132×46 with matching slide/take anchors. Shared logo builder in
> `src/ui/titleLogo.ts` (also used by TitleScene); asset pipeline now 34 SVG assets / 132 rasters.
>
> **v6.42 — Pr Beuz favicon.** Added `public/favicon.svg` (rounded navy/gold badge with Pr Beuz’s
> bald head, round glasses, beard, smile and white blouse on a blue backdrop), rendered PNG
> fallbacks (`favicon-16x16.png`, `favicon-32x32.png`, `favicon-48x48.png`, `apple-touch-icon.png`)
> and `favicon.ico`; linked in `index.html` with theme-color. Regenerable via
> `npm run favicon:build` (`scripts/build-favicon.mjs`).
>
> **v6.41 — Gri gags: Beuz announces his destination.** The arrest running gag now passes a
> location-specific escape line: opening and Bloc → “Direction Châteaubriant !”, Airport → “Direction
> Paris, en fusée !”, City → “Direction Châteaubriant, chez La Blondasse !”; the Gare Montparnasse
> intro cameo also answers “Direction Nantes !”. All still include “coup monté”/
> “sauver Camille” and tutoiement; tests check each destination.
>
> **v6.40 — Bloc outro conversation restructured.** Jojo asks why Alex joined La Blondasse;
> Alex answers only that question (“Elle m’avait promis une promotion… Pardon, Jojo.”); Beuz then
> asks where Camille is; Alex reveals Châteaubriant/le trône; Jojo forgives her; Alex thanks him;
> Beuz reacts. Test checks the exact line order and that Alex’s first answer does not mention
> Camille or Châteaubriant.
>
> **v6.39 — Beuz asks for Camille in the Bloc outro.** Added Beuz’s line “Alex ! Où est Camille ?
> Dis-moi où elle se trouve !” right before Alex reveals Châteaubriant/le trône. Test checks the
> line exists and precedes Alex’s reveal.
>
> **v6.38 — Jojo forgives Alex in the Bloc outro.** Jojo now walks into the post-Alex scene
> (instead of popping in), confronts Alex, hears her apology, and explicitly forgives her:
> “Je te pardonne, Alex. Tu as fait une grave erreur, mais tu vas m’aider à réparer le CHU.”
> Alex thanks him; then both leave before Gri’s running gag.
>
> **v6.37 — Jojo ending line wording.** “Le CHU est **sauvé** et les serveurs respirent enfin.”
> (replaces “réparé”); test asserts `sauvé`, no `réparé`, no `débranché`.
>
> **v6.35 — Wedding ending dialogues adapted to the scenario changes.** Camille and Beuz mention
> the rocket ride and Beuz’s emptied account; Gri now says Yannick staged the hacker story with
> fake evidence; Jojo reacts to his assistant Yannick’s scheme; Fredo presents the worm evidence
> that drained Beuz’s account; Pierre and Ana reference their airport forgiveness; La Blondasse
> also apologises to Gri; Yannick owns up to the worm, the emptied account and the whole staged
> story; Camille’s vow nods to the rocket launch. All lines keep tutoiement.
>
> **v6.34 — “LaunchPad” translated to French.** All player-facing text now calls Pierre’s launch
> pad the **pas de tir** (map label “Pas de tir”, title “Le pas de tir de Pierre”, intro/airport
> dialogue, backdrop label, and the facade sign in the launchpad artwork now reads “PAS DE TIR”).
> Internal ids (`launchpad`, `outro-launchpad`) are unchanged.
>
> **v6.33 — Gare Montparnasse.** The Paris→Nantes TGV now departs from **Gare Montparnasse**
> instead of Gare de Lyon: worldmap node label/title, Paris city description, intro cutscene
> narrator line, backdrop theme label and the station facade sign (`GARE MONTPARNASSE`) are
> updated; the background theme id remains `gare`.
>
> **v6.32 — Paris bank/datacenter clue chain fixed.** The bank intro/text now says **Beuz’s own
> bank account** was emptied (not “lab funds” moved by Ana); Fredo asks who did it and Beuz
> assumes it was **La Blondasse**. At the Datacenter, Fredo discovers it may not be La Blondasse:
> the **worm** that attacked the network carries **Yannick’s signature**, prompting Beuz to wonder
> why Yannick would empty his account and steal his copies. Worldmap city/act descriptions
> updated to match.
>
> **v6.31 — Scenario rework: LaunchPad level, rocket cutscene, Pierre at the airport, Fredo at the
> bank.** After Ana’s defeat, Pierre joins the airport outro, forgives his wife for following
> La Blondasse, and learns Beuz missed his Paris flight; he offers his **LaunchPad** and rocket
> instead. The airport outro still exits Ana/Pierre before Gri’s running gag. Campaign now has
> **13 playable acts**: a new non-boss `launchpad` level (stage 3, Lyon) with its own procedural
> launchpad backdrop (rocket, gantry, control bunker, fuel tanks), launchpad tileset palette,
> intro cutscene (`intro-launchpad`), and completion cutscene `outro-launchpad` onboard Pierre’s
> rocket (new `bg-rocket-cabin` cutscene art with cockpit window, Eiffel/Paris horizon, consoles
> and crew Beuz + Pierre) before returning to the map. `StageDefinition.outro` drives the
> post-goal cutscene; Paris bank intro now features **Fredo** instead of Pierre. Campaign route,
> city acts (Lyon = highway, airport, launchpad), stage numbers 1–13, cutscene review (20 entries)
> and all tests updated. Runtime-verified intro, level screenshot, completion→rocket cutscene→map,
> bank Fredo intro, airport Pierre sequence, and all 20 cutscenes smoke-tested (130 tests).
>
> **v6.30 — Third scoreboard metric corrected to the level’s displayed Score.** The owner meant
> the HUD **Score** drawn in the level, not enemy-only points. The third record line and new-record
> banner now use `run.score` (includes goal +500, collectibles, blocks, power-ups, enemies, bosses,
> etc.), saved as `bestScore` and labelled `Meilleur score : n` / `Score : n`. Enemy-only tracking
> was removed; beating the previous best score now triggers the `Nouveau record !` confetti too.
> Supersedes the `bestEnemyPoints` metric from v6.29.
>
> **v6.29 — Enemy points record on the scoreboard + record animation.** Each level now tracks
> `bestEnemyPoints` alongside best time and copies: regular enemies add their defeat value
> (`SCORE.enemy.*` / boss minions) and boss hits/defeat add `SCORE.bossHit` / `SCORE.bossDefeat`
> to `run.enemyPoints`. The map records block gains a third line
> `Points ennemis : n`, and beating that best also triggers the "Nouveau record !" confetti +
> banner; the banner now has a second detail line for enemy points and fits the expanded panel.
> Old saves parse with no enemy-point record; tests cover independent max/record detection.
>
> **v6.28 — Vertical death music staff.** Instead of arcing toward the facing side, the five-line
> gold staff now rises straight up (86 px) from Beuz’s mouth as a vertical transparent ribbon.
> The travelling sine wave shifts the lines and riding notes left/right as it grows, keeping the
> mouth anchor fixed; notes are spaced along the vertical staff. Emission, drop, respawn and
> game-over flow are unchanged.
>
> **v6.27 — Wavy transparent music staff.** The death staff is now five separate thin gold
> (`#ffd95e`) curves with **no fill, no white band and no thick under-stroke**, so the game
> background shows through between the lines. A continuous travelling sine wave (`waveAt`)
> undulates the whole ribbon after it leaves Beuz’s mouth, and the notes ride/bob on the waving
> lines instead of sitting still; wave/anim tweens are cleaned up when the score fades during
> Beuz’s drop. Emission timing and drop/respawn/game-over flow are unchanged.
>
> **v6.26 — Music-score-from-the-mouth death animation.** On losing a life, Beuz stays put while
> a five-line curved music staff is progressively drawn out of his mouth over ~820 ms, trailing
> outward/upward with five popping note icons (`power-note` / `note-shot`) placed along it like a
> little score. The score then fades while Beuz switches to the side-fall pose and drops straight
> down out of the level like a pit fall (accelerating tween below the world), after which he
> respawns; on the last life the game-over toast/map transition follows the drop. Physics stays
> frozen during the beat, pit deaths clamp the staff origin into view, pause is disabled, and
> carry-over rules are unchanged. Supersedes the v6.25 spin-and-scatter death.
>
> **v6.24 — Carried lives and powers between levels, with difficulty-based minimum lives.**
> Save data now stores `carryOver: { lives, power, loadout }`: on leaving a level (completion or
> quit to map) the remaining lives, Super/Notes power and Easy-mode layers are saved; the next
> level starts with them. Starting lives use `carriedStartLives(difficulty, carried)` =
> `min(99, max(difficultyStartLives, carried))`: **Easy/Standard minimum 3, Hard minimum 2** (so
> ending with 2 lives starts the next Standard level with 3, Hard with 2; ending with 5 keeps 5).
> Temporary star/hurt timers are not carried. Game over (0 lives) clears carry-over so the next
> level falls back to the difficulty default lives and normal Beuz; New Game also clears it.
> Runtime-verified carry chain (5 lives + Notes → 5 lives + Notes; 2 lives + Super → 3 lives +
> Super on Standard; Hard floor 2; Easy layers kept; game over resets); 127 tests pass.
>
> **v6.23 — "Nouveau record !" confetti when beating a level best.** On completion, the run is
> compared to the previous record before saving (faster time or more copies, first completion
> counts as both). If either improves, the generic finish toast is replaced by a centered
> "Nouveau record !" banner showing `Temps : mm:ss · Nb de copies : xx / total`, with 74 tumbling
> confetti pieces (top rain + two side bursts) above the HUD; map transition holds 2.3 s so the
> celebration is visible. Slower/equal runs keep the normal "Niveau terminé !" toast and 1 s
> transition. Runtime-verified both cases; tests cover the new-record predicate.
>
> **v6.22 — Scoreboard shows gathered copies as "xx / total".** `Nb de copies : 7 / 59` now shows
> the best aggregate against the level's total available paper collectibles. The total
> (`levelCollectibleTotal` in `src/levels/collectibles.ts`) sums static `o`/`m` collectibles +
> question blocks across the main level and all hidden sublevels, plus Hard-mode downgraded
> reward blocks (`C/N/S/R` with odd `col+row`). The total for the run that set the best copy
> record is saved as `bestCopiesTotal`; pre-total records fall back to the level's current
> difficulty total for display. Unplayed levels show `-- / total`.
>
> **v6.21 — Scoreboard label + aggregate of all copy types.** Map label is now **"Nb de copies"**,
> and the recorded best count is `gatheredCopies(run.copies, run.lectures)` — student copies plus
> lecture materials (including block-spawned collectibles and those gathered in sublevels, since
> they all increment the two run counters). USB keys, stars and RTTs are not copies.
>
> **v6.20 — Per-level scoreboard on the campaign map.** Save data now carries
> `stageRecords: { [stageId]: { bestTimeMs?, bestCopies? } }` (old saves parse cleanly with empty
> records; New Game clears them). Completing a level records elapsed main-timer time and final
> `run.copies`, keeping the fastest time and highest copy count independently across replays.
> In the city-zoom level menu, playable acts show a gold records block above the footer:
> "Meilleur temps : mm:ss" and "Meilleures copies : n" (or `--:--` / `--` before any record).
> Added `src/worldmap/records.ts` formatters, sanitization in `parseSave`, and save/map tests
> (121 tests); runtime-verified record keeping on slower/faster replays and map display.
>
> **v6.19 — More translucent pause dialog.** Panel lowered to 48% opacity over a 14% dim layer
> so the frozen level reads clearly through it; menu labels/highlight remain opaque.
>
> **v6.18 — Compact semi-transparent pause dialog.** Shrunk the pause panel from 240×152 to
> 148×88 logical (centered), with 11px title, 8px options, 5px hints, and removed the redundant
> subtitle. The panel is now 72% opaque over a 28% dim layer so the frozen level shows through;
> controls unchanged (Échap/P resume, ↑↓ + Entrée/Espace or mouse).
>
> **v6.17 — Game pause/unpause in levels.** Press **Échap** or **P** during a level to pause
> (`PauseScene` overlay on top of the frozen `LevelScene`). Menu: **Reprendre** /
> **Quitter vers la carte**, navigated with ↑↓ (Z/W/S) and Entrée/Espace or mouse; Échap/P resumes
> immediately. Pausing uses Phaser scene pause, so physics, enemies, boss hazards, timers, tweens
> and the countdown clock all freeze; quitting resumes the parent just long enough to run the
> normal fade-to-map path. Input is reset with a short guard on resume so the overlay cannot
> instantly re-pause. Level controls hint now says "Échap / P Pause". Verified in headless Edge
> (timer frozen for 900 ms while paused, resumes afterwards, menu quit reaches WorldMapScene,
> Enter on Reprendre works, no errors); 118 tests/typecheck/build pass.
>
> **v6.16 — Ana’s stolen copies pop above her in the opening cutscene.** When Ana explains she
> stole Beuz’s student copies and lecture materials, a bouncing pile of four `collect-copy` papers
> and two `collect-lecture` booklets now appears stacked above her head (same floating-prop
> treatment as Alex’s Gantt chart, which hides first), then vanishes before La Blondasse grabs
> Camille. Tests assert the props’ position, count and show/hide timing around Ana’s line.
>
> **v6.15 — Everybody tutoie in all cutscenes.** Removed every vouvoiement from cutscene dialogue:
> Gri and Yannick tutoient Beuz, Alex tutoie Beuz ("Tes petits imprévus… ta défaite"), La Blondasse
> no longer says "votre mariage", Camille tutoie Gri and invites him ("Tu viens avec nous, Gri ?"),
> Beuz tutoie Gri, and the note/Gantt
> lines avoid formal address ("Rends-toi à Châteaubriant !", "On arrête tout !", "Et voici le
> diagramme de Gantt…"). Added a test scanning every cutscene `say` line for vous/votre/vos and
> formal imperative forms.
>
> **v6.14 — Slower cutscene dialogue pacing.** All cutscene lines now type at 26 chars/s (was 34)
> and stay on screen for a length-aware reading hold: `max(2600, 1800 + 20 ms × characters)`,
> capped at 6500 ms (was a flat 1400 ms). Typical story lines therefore get roughly 70–80% more
> on-screen time; Entrée/Espace still fast-forwards typing then advances immediately. Helpers live
> in `src/cutscenes/timing.ts`; covered by tests.
>
> **v6.13 — WC victory cutscene reworked: Gri discovers Yannick’s staged hacker story.** After
> La Blondasse apologizes and walks off the right edge (hidden **before** Gri enters), Gri arrives
> still brandishing the fake evidence poster (`prop-preuve`) and begins his arrest refrain.
> Camille and Beuz then reveal the truth: Yannick revoked La Blondasse’s Excel access and staged
> the whole hacker story to have Beuz arrested. Gri realizes the proof was fake, the poster is
> hidden, he apologizes and clears Beuz ("Tu n’es plus en état d’arrestation !"), then accepts
> the invitation to the wedding. No Beuz arrest-escape in WC. Tests assert boss exit order,
> discovery lines, poster shown before revelation and hidden after (115 tests).
>
> **v6.12 — Gri arrest running gag in boss victory outros.** After the Airport, Bloc and City
> boss victories, the defeated boss walks off the right edge and is hidden **before** Gri enters
> the stage. Gri accuses Beuz ("en état d’arrestation"), Beuz protests it is a set-up and runs
> off to save Camille, and Gri is left confused ("Pourquoi personne ne m’écoute ?!"). WC
> originally shared the gag before its v6.13 truth-reveal rework. Tests assert every boss hides
> before Gri’s show step and the gag plays in the three outros.
>
> **v6.11 — Flag finish animation.** The goal is split into a pole (`lvl-goal`) and a separate
> vector flag cloth (`art-src/assets/goal-flag.svg` → `goal-flag.px`). On touching the goal, Beuz’s
> controls freeze and the flag slides down the pole with sway, then flies above Beuz’s head in a
> front-facing victory pose before the level-complete banner, score and map transition.
>
> **v6.10 — Difficulty option (Options → Difficulté).** Save-backed setting with three modes:
> **Facile** — Grow (Coffee) and Note bonuses stack as protection layers: Coffee adds a Grow layer (Grow x2 stays grown, first hit drops to Grow x1, next to small); Note adds a Note layer plus the classic baseline Grow layer (Note x2: hit → Note x1, hit → Super, hit → small); HUD shows layer counts when >1. **Standard** (default) — unchanged classic rules. **Difficile** — starts with 2 lives instead of 3, reward blocks C/N/S/R are deterministically downgraded to collectibles on half the board cells, and the collectible extra-life threshold is 100 instead of 50. Default remains Standard. 110 tests pass.
>
> **v6.9 — True X2 rendering.** The game canvas is now **768×432** (was 384×216): every scene camera uses zoom 2 with compensated scroll; SVG masters are rasterized at 2× pixel dimensions (Beuz 48×68, copies 24×24, etc.) into 2× `.px` binaries and exposed to the scene at their logical frame size via WebGL texture-density frames (physics/layout unchanged). Phaser Text is created at 2× font size then displayed at 0.5 scale for crisp text; fixed scenes, LevelScene HUD/banners/boss HUD, parallax backdrops and the test room were offset/adapted; procedural canvas art (backdrops, tilesets, title art, map, wedding hall) now renders at 2× resolution as well. Preview uses 2× rasters. 103 tests pass.
>
> **v6.8 — Every sprite asset now has an SVG master; rasterized output is binary.**
> - **SVG masters**: 24 character SVGs in `art-src/characters/` (now carrying
>   `data-split-row` so breathing frames are generated from the SVG too) + 33 asset
>   SVGs in `art-src/assets/` (enemies Bug/Troll/Popup frames + squashed, copies and
>   lecture materials, power-ups coffee/star/note/rtt, USB key, note shot, computers
>   usb/plain/exit, boss exception/post-it/mail/packet/deadline/Gantt, run FX
>   dust/streak, cutscene props Gantt/note/preuve/estrade, flying Gri frames).
>   Asset SVGs are true vector masters: each colour layer is a smooth rounded-corner
>   vector path (`<path>` + quadratic corners, palette fills, no per-pixel `<rect>`
>   grid, no embedded images); rasterizing them reproduces the original 1× pixel
>   sprites byte-for-byte.
> - **Rasterizer**: `npm run art:build` (`scripts/build-art.mjs`) renders every SVG
>   with sharp, majority-downsamples to the SVG's `data-pixel-width/height` palette
>   pixels, synthesizes breathing `-idle-1` frames from `data-split-row`, and writes
>   131 compact binary `.px` files to `src/art/sprites/raster/` (format PX1: 4-byte
>   magic `PX1\0`, uint16 LE width, uint16 LE height, then 1 byte per pixel — 0 =
>   transparent, 1..N = palette index). It also generates a tiny
>   `src/art/sprites/generated/rasterManifest.ts` (asset URL imports + width/height/
>   source SVG metadata) — no pixel arrays live in TS anymore. Stale `.px` files are
>   removed automatically.
> - **Runtime**: `BootScene` fetches all manifest binaries in parallel, decodes them
>   (`src/art/rasterFormat.ts`) and builds Phaser canvas textures before registering
>   animations and starting the title scene. The `/preview` page loads the same binary
>   maps asynchronously. The `/preview` page now also lists all 33 new asset SVGs
>   side by side with their rasterized binary `.px` versions (auto zoom to ~150 px,
>   with dimensions and source→raster captions). Hand-written pixel-map modules (`items.ts`, `levelSprites.ts`,
>   `bossSprites.ts`, `runFx.ts`, `cutscene.ts`, `flyingGri.ts`, `beuz.ts`) and all
>   generated pixel-map TS files were removed — SVGs are the single source of truth.
> - **Not converted yet**: procedural environment/UI canvas art (14 backdrops, level
>   tilesets, map, title art, wedding hall) is still drawn in code.
> - 103 tests pass (new `tests/artPipeline.test.ts` covers PX1 encode/decode lossless
>   round-trip, manifest/disk key equality, binary-only generated output, SVG
>   masters for characters + every sprite asset, and vector-path-only asset SVGs).
>
> **v6.7 — Beuz run kit.** Running (grounded, speed above the run threshold) is now
> visually distinct from walking: heel dust puffs spawned every 110 ms behind Beuz
> (2 puffs, drift back/up, expand & fade), a 4.5° forward lean eased into travel
> direction, subtle speed streaks trailing behind at near-full run speed (every
> 140 ms), and a small dust burst on starting/stopping a run. Walking stays upright
> with no effects. FX sprites `fx-dust` / `fx-streak` are palette pixel maps in
> `src/art/sprites/runFx.ts`; dust/streak scale follows tiny/grown Beuz; reset and
> life reset clear lean and FX timers. Ana first-boss ease-in applied (2 orbs per
> cycle, Bug only on even cycles, 3.2 s vulnerability window).
>
> **v6.6 — Hidden archive rooms: exit computers at both real edges.** Each hidden
> sublevel now has **two** `X` exit computers: one at the far left edge (col 1) beside
> the spawn and one at the far right end (col width−2), so the player never has to
> backtrack after looting the archive. Interacting with either (`E : retourner au
> niveau`) returns to the main level at the saved USB computer. Spawn moved to col 3
> (between them, no prompt on arrival); reward-block fallback stays clear of the right
> computer; the validator requires exactly 2 `X` at the edges and clamps the ±2 computer
> clear-zone box at level borders. 99 tests pass.
>
> **v6.5 — Sky climbs hiding bonus content.** Selected acts (bank, campus, amphi, chu,
> city, castel ×2 climbs) now generate zig-zag sky ladders: three single-tile pads
> climbing rows 10 → 8 → 6, then a 2-tile top platform at row 4 (≈192 px above the
> ground, high enough that the top is off-screen from the ground and the camera
> scrolls up to reveal it, while staying clear of the HUD). Each climb sits in a
> reserved 6-column air shaft on flat ground so later platforms/blocks/spikes never
> block it; low platforms elsewhere reserve clear jump corridors on both sides.
> The top platform hides a cache: a **bonus pickup** (`s` = Star / Titularisation,
> `r` = RTT +1 life, awarded +500, alternating by climb), a walk-through collectible
> and a stacked upper collectible (row 2), plus walk-through copies/cours on each pad
> on the way up. Pickups are rendered with the power-up sprites and stored in the
> collected set; `validateLevel` + the reachability BFS require every hidden bonus to
> sit on a platform node actually reachable with the grown hitbox. 98 tests pass.
>
> **v6.4 — Scenario cutscenes wired into the campaign flow.** Added 18 data-driven
> cutscenes in `src/cutscenes/scenario.ts` (registered in `cutscenes/index.ts`):
> 12 stage intros (`intro-<act>`), 4 post-boss victory outros (`outro-<act>`) and the
> final `ending-wedding`. `CutsceneScene` now forwards `nextSceneData` (so intros land
> directly in `LevelScene` with `{ stageId, fresh: true }`), supports full scenic
> backdrops by composing `bg-<theme>-sky` + `bg-<theme>-far`, shows Camille’s wedding
> portrait only when a script sets `camilleWedding` (opening + ending; outro-wc uses her
> normal sprite), and colours Yannick as a villain.
> - **Stage intros (from the map):** highway (A6 toward Lyon), airport (Ana’s exception
>   threat + stolen copies), bank (Pierre points to Ana’s diverted funds), datacenter
>   (Fredo finds Yannick’s malware signature + the revoked Excel access), gare (TGV to
>   Nantes + Gri arrest gag), campus (Math, hacked systems), amphi (Fredo explains
>   Yannick’s manipulation of La Blondasse), CHU (Jojo warns about Alex; Yannick’s sly
>   offer), bloc (Alex’s Gantt/Bouclier Gantt pre-fight), city (Yannick’s DDoS ciblé
>   pre-fight), castel (Châteaubriant / porcelain throne), wc (La Blondasse learns
>   Yannick revoked his Excel access; Mode Agile pre-fight). Selecting an act on the
>   map launches its intro cutscene before the level (skippable with Échap).
> - **Boss outros:** after a boss is defeated, the goal flag stays locked for the
>   victory beat, then the matching outro plays (airport: Ana + Gri arrest gag; bloc:
>   Alex/Jojo apology and Camille’s location; city: Yannick’s Excel confession and
>   Châteaubriant; wc: La Blondasse’s apology, Camille freed, forced project-management
>   training) and returns to the same level with the boss gone and the goal unlocked.
> - **Ending (`ending-wedding`):** selecting the unlocked return-to-wedding node on
>   the map records the ending and plays the full wedding cutscene at Bourg-en-Bresse
>   (Gri’s apology, the four culprits’ forced apologies + Excel gag, the vows, the
>   mayor’s declaration, closing narration), then returns to the title screen.
> - 97 tests pass (new `tests/scenarioCutscenes.test.ts` validates script structure,
>   sprites/animations, active-actor discipline, scenario keywords and registration).
>
> **v6.3 — Dedicated boss fights on the four boss acts.** Each boss node now has a
> flat 16-column arena (the last screen of its generated level, reserved clear by the
> generator and checked by the validator), an invisible left wall during the fight,
> lock-on arena camera, boss HP/status HUD (name · power, pips, live status), and a
> reset-to-checkpoint rule: dying during a boss fight respawns Beuz at the arena
> entrance, resets the boss to full HP and lets the player retry immediately (the
> main timer is topped up to 120 s at fight start). A **Coffee** power-up drops at the
> arena entrance on every fight start so tiny Beuz can grow before engaging.
> Bosses (3 hits each except the final boss):
> - **Ana — Tempête d’exceptions** (Aéroport de Lyon, act 2): hovers and fires arcing,
>   bouncing `Exception` orbs in bursts plus a Bug minion; she becomes vulnerable
>   (`Compilation… à découvert !`) after each burst cycle. Blocked hits bounce Beuz
>   harmlessly off her.
> - **Alex — Bouclier Gantt & pluie de post-its** (Bloc opératoire, act 9): raises a
>   giant Gantt board shield (blocks all hits/stomps), throws bouncing Post-its in
>   arcs and later a Troll; when she lowers the Gantt (`Réunion terminée… à découvert !`)
>   she is vulnerable for 3 s.
> - **Yannick — DDoS ciblé** (Nantes centre-ville, act 10): semi-transparent, teleports
>   around the arena with his cane and marks Beuz's column with a warning beam before
>   dropping a malware packet (3 targeted strikes per cycle); then his back locks up
>   (`Aïe, mon dos… à découvert !`) and he is vulnerable.
> - **La Blondasse — Mode Agile** (Le trône / WC, act 12, 6 HP, 3 phases, 2 hits per
>   phase): Phase 1 `Mails incendiaires` (bouncing flaming mails + Bug); Phase 2
>   `Deadlines` (telegraphed charges across the arena + falling Deadline blocks);
>   Phase 3 `Furie Agile` (double mail spreads, deadline strikes, Bug + Popup, faster
>   pressure) and a rescue **Star** power-up spawns on entering Phase 3. Each phase ends
>   in a telegraphed vulnerable window.
> Boss hits give +1000, boss defeat +5000; the goal flag stays locked until the boss
> is defeated, then unlocks with victory feedback and camera restore. Boss sprites
> reuse the character side sprites scaled ×1.5 (La Blondasse ×1.75); projectiles and
> the Gantt shield use new palette pixel maps in `src/art/sprites/bossSprites.ts`.
> Headless browser runs verify all four powers, blocked shield hits, phase
> transitions, retry-after-death, defeat and stage completion; tests cover boss rules,
> act mapping, phase math, clean arenas and sprites.

> **v5.39 — Cities at their real positions + city zoom views.** The France overview now
> shows only the five story cities — **Bourg-en-Bresse, Lyon, Paris, Nantes,
> Châteaubriant** — at their real geographic coordinates (real lat/lon stored in the new
> `src/worldmap/cities.ts`, projected onto the Natural Earth France outline at
> (159,118), (154,127), (122,68), (70,99), (73,90)). Compact city dots (completed gold,
> available cream, in-progress with orange centre, locked grey; Bourg gold-brown ring)
> with 6 px labels (`labelSide`); the dotted travel route runs Bourg → Lyon → Paris →
> Nantes → Châteaubriant → back to Bourg for the ending, coloured from the destination
> acts (gold = all done, cream = next unlocked, grey = locked; the return segment opens
> with the ending). Selecting a city and pressing Enter/clicking **zooms the France map
> into that city** (background image scaled ×2.8, centred on the projected city point,
> 420 ms tween + slight dim) and shows that city's acts as full stage nodes along a
> local dotted path: Lyon = Autoroute → Aéroport de Lyon (Boss · Ana); Paris = Banque →
> Datacenter → Gare de Lyon; Nantes = Campus → Amphi → CHU → Bloc opératoire (Boss ·
> Alex) → Centre-ville (Boss · Yannick); Châteaubriant = Château → Le trône (Boss · La
> Blondasse); Bourg-en-Bresse = Le mariage → Retour au mariage. Act node positions are
> local city-view coordinates in `CAMPAIGN_NODES`; labels updated accordingly. Top bar
> title becomes "<Ville> — Zoom ville" in city view; Échap goes back to the France
> overview (Échap again → title); the info panel shows city status + per-act status
> list in overview, and act details in city view. Returning from a placeholder stage
> re-opens that city's zoom focused on the completed act so the next act unlocks in
> place. Helpers in `cities.ts`: `cityOfAct`, `cityActs`, `cityStatus`
> (completed / in_progress / available / locked), `cityIsUnlocked`, `defaultActIndex`,
> `actStatus`, `routeSegmentState`. Tests cover real city coordinates vs the map
> projection and France polygon, act grouping, city statuses/progression, default acts
> and route segment states (78 tests).
>
> **v5.38 — Real France map, whole country visible, smooth rendering.** The campaign map
> background now uses real geography from **Natural Earth 1:50m** country polygons
> (public domain), projected into the 384×216 logical map canvas and stored in
> `src/art/franceGeo.ts`: `GEO_FRANCE` (mainland + Corsica, 391 points) and
> `GEO_NEIGHBOURS` (Spain, Italy, Switzerland, Germany, Belgium, Luxembourg, United
> Kingdom, Ireland, Netherlands, Andorra). The texture is rendered at **4×
> supersampling** (1536×864, `MAP_TEXTURE_SCALE = 4`) and displayed with linear
> filtering, so coastlines, rivers, terrain tints and country/sea labels are smooth and
> anti-aliased instead of blocky pixel art. **No more zoom/pan**: the whole map fits on
> screen at once (camera scrolling removed); the map occupies the left side and a
> vertical info panel the right (`PANEL_X 244`, 134×186) with badge, status, title,
> wrapped description and nav hints; top bar 18 px. Node badges are smaller (r9 outer
> ring + r7 fill, 8 px numbers, 9 px hearts, boss crown, padlock) with 6 px labels and
> configurable `labelSide` (`above/below/left/right`). Node coordinates were placed
> near their real geography (with a small constraint solver to avoid badge/label
> overlaps): Bourg-en-Bresse (160,108), Autoroute (146,132), Aéroport de Lyon (174,144,
> boss Ana), Paris (104,58), Datacenter (142,64), Gare de Lyon (110,88), Campus
> (104,136), Amphi (84,108), CHU (78,158), Bloc opératoire (126,170, boss Alex),
> Nantes (126,118, boss Yannick), Châteaubriant (56,78), Le trône (84,68, boss La
> Blondasse), Le mariage (182,66). Map labels trimmed: Paris, Campus, CHU, Autoroute,
> Le trône. Tests assert every node lies inside the real France polygon (73 tests).
>
> **v5.37 — Campaign map ("Carte de la campagne").** New `WorldMapScene` showing the
> full 14-node journey: **Bourg-en-Bresse** (start ♥) → **1 Autoroute A6** → **2
> Aéroport de Lyon** (Boss · Ana) → **3 Paris — Banque** → **4 Datacenter** → **5 Gare
> de Lyon** → **6 Campus Centrale** → **7 Amphi** → **8 CHU de Nantes** → **9 Bloc
> opératoire** (Boss · Alex) → **10 Nantes** (Boss · Yannick) → **11 Châteaubriant**
> → **12 Le trône (WC)** (Boss · La Blondasse) → **Le mariage** (ending ♥). Data in
> `src/worldmap/campaign.ts` (typed nodes: id, kind stage/boss/start/ending, map
> coords, backdrop theme, boss, stage number) + pure progression helpers
> (`nodeStatus`, `isNodeUnlocked`, `isNodeCompleted`, `defaultFocusIndex`,
> `completedStageCount`, `stageCount`). Map world 720×360 with camera panning/locking
> on the selected node (lerp), procedural illustrated map texture `map-bg` (720×360:
> sea, sandy coast, parchment land, terrain patches, rivers, trees, landmark icons:
> Châteaubriant castle, Eiffel tower, plane, TGV, hospital red cross, campus). Nodes
> are pixel badges (gold = completed, cream pulsing ring = available, grey + padlock =
> locked; boss nodes crimson ring + crown; start/ending gold ❤), with 7 px French
> labels and dotted curved paths (gold = done, cream = next, grey = locked). HUD:
> top bar "Carte de la campagne" + nav hint + progress "X / 12 étapes"; bottom info
> panel with badge (Étape N / Boss · Ana / Départ / Épilogue), status (Terminée /
> Disponible / Verrouillée / Point de départ), stage title and wrapped description
> (locked nodes show "Terminez d’abord : …"). Controls: arrows/ZQSD/WASD select,
> Enter/Space play, Escape back to title, mouse hover/click. Save data gains
> `completedStages` (sanitized unique strings; `completeStage`, `isStageCompleted`);
> old saves load fine. Flow: *Nouvelle partie* → opening cutscene → Campaign map;
> *Continuer* → Campaign map. Selecting an unlocked stage/boss starts
> `TestRoomScene` as a placeholder stage (banner with stage title, backdrop set to
> the node's theme, hint "Échap : terminer l'étape → carte"); pressing Échap there
> records the stage as completed and returns to the map focused on it, unlocking the
> next node. Selecting the unlocked ending node records it and opens the "Fin de la
> campagne" modal (Camille rescued, Gri realizes he was manipulated, wedding at
> Bourg-en-Bresse), then returns to the title. `tests/worldmap.test.ts` covers route
> order, backdrops/bosses/numbers, coordinates, French text and progression; save
> tests cover completed stages (72 tests).
>
> **v5.36 — Journey backdrops (Bourg-en-Bresse → Châteaubriant).** Five new procedural
> backdrops (9 → **14 themes**) in `src/art/backdrops.ts`, previewed on `/preview` and
> cycled in the test room with `B`:
> - `highway` (outdoor): green fields + farmhouse + trees, guardrail, 3-lane road with
>   dashed markings, tiny cars, green gantry "AÉROPORT LYON ↑", blue "A6 / LYON" sign,
>   red/white-barrier péage toll plaza.
> - `airport` (outdoor): Lyon airport — sweeping white bird-wing roof on a glass
>   terminal ("AÉROPORT LYON"), AÉROPORT LYON totem, control tower with red beacon,
>   parked airliner with blue tail fin + wing/gear, distant plane taking off, windsock,
>   yellow taxiway apron, luggage carts.
> - `gare` (outdoor): Gare de Lyon facade with clock tower (clock at 12), arched windows,
>   central entrance, iron/glass platform canopy, departures board, bench + suitcase,
>   "NANTES" sign, "VOIE 7", TGV with sloped nose on the right, tracks + sleepers.
> - `castel` (outdoor): Château de Châteaubriant — tan stone curtain wall with
>   crenellations and arrow slits, round towers with slate roofs + blue/gold flags,
>   central keep with windows and banners, gatehouse with portcullis, moat with
>   reflections, drawbridge, hedges, petals, trees.
> - `wc` (interior): tiled restroom (white tiles + aqua lower band, checkered floor,
>   ceiling lights), mirrors/sinks/soap/dryer, "WC" sign, wet-floor sign, mop & bucket,
>   paper stack, three cubicles (one open), and the centerpiece **"LE TRÔNE"** — a
>   crowned giant porcelain WC bowl on a red-carpeted dais with velvet curtains, gold
>   frame + plaque and golden stanchions.
> `hospital` is relabelled "CHU de Nantes — hôpital". Tests updated for the 14-theme
> list and labels (65). Planned stage journey for the next milestones: Bourg-en-Bresse
> wedding → highway → airport (boss Ana) → Paris bank → datacenter (Fredo) → gare
> (Paris→Nantes) → campus (Math) → amphi (hacked systems; Fredo finds Yannick's
> malware signature; actually Yannick revoked La Blondasse's Excel access) → CHU
> Nantes (`hospital`) → bloc opératoire (Alex) → city Nantes (Yannick) → castel
> Châteaubriant → WC "le trône" (La Blondasse learns it was Yannick's set-up) →
> ending wedding at Bourg-en-Bresse. Running gag: Gri arrives at the end of every
> stage to arrest Beuz ("vous êtes en état d'arrestation"), Beuz always escapes to
> rescue Camille ("désolé, je dois sauver Camille !"); in the ending Camille is
> rescued, Gri understands he was manipulated, and everyone celebrates the wedding.
>
> **v5.35 — Hand-drawn miniature flying Gri.** Replaced the downsampled SVG flyer with a
> hand-crafted pixel map in `src/art/sprites/flyingGri.ts`: **30x16 px**, shown at
> **1x** (roughly half the previous on-screen size), 2 frames `gri-fly-0/1` (8 fps
> `gri-fly` animation) for cape flutter. Chibi proportions that read as a character
> rather than a missile: big glinting eye + smile, blue kepi with gold band and black
> visor, brown hair, white collar, blue jacket with gold buttons, belt + buckle, two
> arms stretched forward with gold cuffs and fists, trailing legs with black boots,
> and a billowing red/crimson cape in two wave variants. Still crosses the whole title
> screen left→right→left (12 s each way, 36 px off-screen margins, gentle bob, flips
> with travel direction); the blue "Gri" label is now 7 px with a 13 px offset.
> `art-src/characters/gri-fly.svg` and its generated file were removed (pixel map
> authored directly, like the cutscene props). Test checks the 30x16 frames/anim
> (65 tests).
>
> **v5.34 — Dedicated flying Gri sprite + full-screen flight path.** Replaces the 2x
> upright cameo with a cutscene-style horizontal **Superman-pose** sprite:
> `art-src/characters/gri-fly.svg` → `generated/gri-fly.ts` (32x18, 2 frames:
> `gri-fly-0` / `gri-fly-1` with flapping red-and-crimson cape; horizontal body,
> kepi, blue gendarme jacket, gold buttons/belt, arm stretched forward with fist,
> legs trailing left in black shoes). Registered in `SPRITES` and animated by
> `gri-fly` (8 fps, 2 frames). On the title screen he is shown at 2x (≈64x20 px of
> visible body), depth 6 behind the menu/logo/lawn, and traverses the **whole screen**
> left → right then right → left in a continuous ping-pong (40 px off-screen margins,
> one way in 12 s, facing direction via `flipX`), with a gentle vertical bob
> (amplitude 7 px, base y=104) and the blue "Gri" name label trailing 18 px below
> (depth 7). Flight starts from the left edge each time the title scene opens
> (`flyingGriOffset`). Test checks the flying sprite size/frames/animation (65 tests).
>
> **v5.33 — Gri is special: flying background cameo + blue name.** Since Gri is only a
> semi-antagonist (tricked by La Blondasse), he is no longer part of the lawn lineup.
> On the title screen he now **flies in the background sky** on the right side: 2x
> `gri-side-idle-0` profile sprite at depth 6, looping an ellipse around (332, 96)
> (rx 26, ry 10, speed 0.8 rad/s), flipping to face his direction of travel, with a
> **blue name "Gri"** (`#4da6ff`, dark shadow, depth 7) floating just below him; he
> fades in with the intro. The lawn lineup is back to 10 characters with generous
> spacing (allies Pierre/Fredo/Math/Jojo – heroes Beuz & Camille – villains
> Alex/Ana/Yannick/La Blondasse). New `semi` name colour `#4da6ff` for Gri; credits
> now use `buildCreditsCast()` (`CREDITS_ORDER`: Beuz, Camille, allies, Gri, villains)
> so Gri still appears in the film credits, with his role and blue name. Tests updated
> for the 10-character lawn, Gri's exclusion from it, the `semi` group and the credits
> order (64 tests).
>
> **v5.32 — New character: Yannick.** Jojo's assistant at the CHU de Nantes, secretly
> a villain. Normal size (24x28), short blond hair (no beard), clean-shaven sly smirk
> and angry brows, anthracite suit with pale blue shirt and gold tie, and a
> **walking stick** (brown shaft, gold crook handle, dark ferrule) because "his back
> always hurts" — he leans on the cane in every pose. New SVG masters
> `art-src/characters/yannick.svg` (face) and `yannick-side.svg` (profile: idle +
> 4-frame limping walk; cane follows the near arm with small swings) → generated
> `yannick*.ts`. Added to `CHARACTERS` (id `yannick`, role "Assistant de Jojo au CHU
> de Nantes — antagoniste"), NPC idle/side/walk animations, `/preview`, the title
> lineup (villain group, pink name) between Ana and La Blondasse, and the credits roll.
> Title layout now tightens name clearance adaptively (4 px → down to 2 px) so 11
> names still fit without clipping (64 tests).
>
> **v5.31 — Dialogue trims.** Ana now has a single line (the stolen-copies reveal);
> her "Les dépendances sont à jour…" line and `anaDeps` key were removed from the
> script and `fr.cutscene.opening`. Beuz's shock line is now "Camille ! … Je vais la
> sauver !" (he will rescue her, not just look for her); his later line already says
> "je dois sauver Camille". Test adds Ana single-line + rescue wording checks
> (64 tests).
>
> **v5.30 — Dialogue polish.** The stolen-copies reveal is now spoken by **Ana**
> (`fr.cutscene.opening.anaCopies`, script step switched from Alex to Ana; Alex keeps
> only the Gantt pitch, Ana follows with the copies line and her dependencies joke).
> **Gri** now explicitly arrests Beuz: "Halte-là, Beuz ! La Blondasse m’a montré les
> preuves : tu es un hacker en fuite ! Tu es en état d’arrestation !". **Beuz** replies
> "Mais c’est un coup monté ! Pardon Gri, je dois sauver Camille !" and runs off. After
> he leaves, **Gri** is confused: "Mais… tu étais en état d’arrestation ! Pourquoi
> personne ne m’écoute ?!" (replaces "Revenez ici !"). Tests updated for speaker
> assignment and story beats (63 tests).
>
> **v5.29 — Opening dialogue reworked (Excel access + stolen copies).** Story motive:
> **La Blondasse is an Excel spreadsheet maniac** whose Excel access Beuz revoked; he
> crashes the wedding — "Arrêtez tout ! Beuz a révoqué mon accès Excel ! Un maniaque
> d’Excel comme moi, privé de tableur ?! Ce mariage n’aura pas lieu !" — and kidnaps
> Camille as leverage to get his access back ("Camille, tu viens avec moi ! Beuz me
> rendra mon accès Excel, ou le mariage n’aura jamais lieu !"). Alex's Gantt pitch now
> says "enlèvement, chantage, fuite… tout est planifié !" and she adds a new line
> announcing that she also stole **Beuz's student exam copies and lecture materials**
> ("Et j’ai aussi subtilisé les copies d’étudiants et les supports de cours de Beuz !
> Il va devoir les récupérer un par un !"). This sets up the coin replacement: the
> classic coin-equivalent collectible becomes copies d’étudiants / supports de cours
> (see §6). Script adds a second Alex `say`; lines in `fr.cutscene.opening`; test
> checks the new story beats (62 tests).
>
> **v5.28 — Mayor on a low dais behind the centered couple.** Beuz (x=164) and
> Camille (x=220) are centred together (midpoint 192) in front at the start, with the
> mayor standing *behind* them on a low wooden dais — small step up, so he is only
> partly visible (head/face peeking between and just above the couple) as requested.
> `prop-estrade` (pixel-map prop, 56x12 → 112x24 at 2x: gold/red carpet top, wood
> front with recessed panel and gold diamond ornament) sits at x=192, bottom y=136
> (top y=112), depth 7; the mayor stands on it at x=192 feet y=112 (22 px above the
> floor, sprite top y=56 vs couple top y=66), depth 8, with the couple at depth 10/11.
> When La Blondasse, Alex and Ana burst in, the couple hops back to the left (Beuz
> 100, Camille 156), revealing the whole dais and the mayor; villains stop at
> 248/304/352, the mocking note lands at x=210, Beuz steps to 176, Gri stops at 56
> and the evidence poster shows at x=116. Test asserts the couple midpoint,
> mayor/dais alignment, heights and depths (61 tests).
>
> **v5.27 — Mayor and town-hall sign (Bourg-en-Bresse).** The wedding cutscene now
> states where the ceremony takes place. A wall plaque at the top of `bg-mariage`
> reads **"Mairie de Bourg-en-Bresse"** (cream 8 px bold on navy, gold pixel frame,
> tricolor accents; drawn by `drawMairieSign` in `cutsceneArt.ts` from
> `fr.cutscene.mairieSign`, passed through `generateCutsceneTextures(scene, signText)`).
> A cutscene-only **French mayor** stands behind and between Beuz and Camille:
> `art-src/characters/maire.svg` → 24x28 generated map (grey receding hair, grey
> mustache, navy suit, tricolor sash clipped to the jacket + tricolor cockade,
> 2-frame `maire-idle` breathing anim). Backdrop geometry adjusted (sign y=11..27,
> windows y=32..92, garland arch re-fitted); cast re-spaced: mayor x=152 depth 8,
> Beuz x=108, Camille x=196, villains stop at 258/314/360, evidence prop x=106. The
> mayor hops in surprise when La Blondasse bursts in. Tests cover the mayor sprite,
> anim and sign string (60 tests).
>
> **v5.26 — Opening cutscene "Le mariage interrompu".** Data-driven cutscene system +
> the 1-1 opening scene: `src/cutscenes/types.ts` (typed steps: `setBackdrop`,
> `fadeIn`/`fadeOut`, `show`, `hide`, `moveTo`, `hop`, `play`, `face`, `swapSprite`,
> `say`, `wait`, `shake`, `parallel`), registry `src/cutscenes/index.ts`
> (`opening-1-1`), script `src/cutscenes/world1.ts`, and `CutsceneScene` (promise-based
> step player; `Échap` skips with a cancel list; `Entrée` completes/advances dialogue;
> auto-advance 1.4 s after typewriter at 34 chars/s; `Entrée : suite · Échap : passer`
> hint). Dialogue box: 372x78 panel at (6,136), framed 2x animated portrait well
> (wedding Camille for her lines), speaker name coloured by camp, wrapped 8 px French
> text. Narrator lines (no speaker) hide the portrait well entirely and use full-width
> text (x=20, wrap 344) so nothing overlaps the portrait frame. Story beats: Beuz & Camille at the altar → vows → shake + La Blondasse bursts
> in with Alex & Ana → Gantt-chart prop pops up while Alex & Ana pitch the kidnapping
> plan → La Blondasse grabs Camille and the three flee (Camille lifted at his shoulder)
> → mocking note flutters down ("Rendez-vous à Châteaubriant !") → Beuz steps forward →
> Gri arrives, brandishes the fake evidence poster (`prop-preuve`) and accuses Beuz →
> Beuz runs off after them while Gri shouts. New art: `camille-wedding.svg` →
> generated 24x34 wedding sprite (dress, veil, tiara, bouquet; `camille-wedding-idle`
> 2 frames), props `prop-gantt` / `prop-note` / `prop-preuve` in
> `src/art/sprites/cutscene.ts`, wedding-hall backdrop `bg-mariage` (arched windows,
> flower-garland arch, altar, candles, pews, red carpet, confetti) in
> `src/art/cutsceneArt.ts`. Title: *Nouvelle partie* plays the cutscene then enters the
> test room (stage 1-1 placeholder); *Continuer* skips it. All lines in
> `fr.cutscene.opening`; `tests/cutscene.test.ts` checks script references, actor
> lifecycle, speakers and art (59 tests total).
>
> **v5.25 — Film-style scrolling credits.** The Crédits overlay is now a 296x184 panel
> at (44,16) with a fixed header ("Crédits") and hint, and a masked viewport
> (geometry mask, x 50..334 / y 45..184) containing a continuously scrolling roll
> (26 px/s, seamless loop, reset when the content bottom leaves the viewport).
> Content, top to bottom: the **title logo** rebuilt with the same per-letter SMW-style
> multicolor lettering (`createLetterLogo` shared with `buildLogo`, 22 px / 3 px
> outline, wave + bobbing) and the **same graffiti tagline texture** as the title
> screen; then "Auteur principal — **Fredo**" (Conception · graphismes ·
> programmation); then *Personnages*: all 10 cast members — Beuz and Camille first
> (via `orderCreditsLineup`), then the other eight in lineup order — each shown as a
> 2x animated idle pixel sprite + short name (group-coloured) + role (wrapped);
> then *Graphismes*, *Moteur*, *Remerciements* ("Merci d’avoir joué !", "À bientôt sur
> le campus…") and footer "Fredo · 2026". Sprites keep animating while scrolling;
> credit logo bob tweens are stored and stopped when the overlay closes. Strings
> restructured in `fr.credits` (the old static `lines` and `subtitle` keys removed).
>
> **v5.24 — Spaced-out lineup with readable character names.** Each of the 10
> characters now has a 9 px bold Verdana name centered under their feet on the dirt
> strip (y=196), cream with a 1 px dark navy drop shadow and **no background plate**:
> Pierre, Fredo, Math, Jojo, Gri, Beuz, Camille, Alex, Ana, La Blondasse. Names come
> from the new `shortName` field on `CharacterDef` (`src/art/sprites/index.ts`) and are
> carried by `LineupSlot.name`; they fade in with their character during the lineup
> pop-in. `buildTitleLineup` (`src/ui/titleLayout.ts`) is now width-aware: it takes a
> `measureName` function (TitleScene passes canvas `measureText` for the real font,
> default is `estimateNameWidth`), computes each gap as
> `max(sprite gap, half name widths + 4 px)`, then spreads the remaining free space
> across the 9 gaps (group boundaries weighted 1.35×) with 6 px side margins. This
> spreads the cast nearly edge-to-edge so every name stays clear of its neighbours.
> Name colours follow the groups: allies cream (`#fff8e8`), heroes Beuz & Camille gold
> (`#ffd95e`), villains pink (`#ff9ab5`). Gri was moved from the ally group to the
> villain side, directly right of Camille, so the order is Pierre, Fredo, Math, Jojo,
> Beuz, Camille, Gri, Alex, Ana, La Blondasse. Tests check short names, uniqueness,
> non-overlapping names, in-screen bounds and Gri's placement.
>
> **v5.23 — Drips removed from the graffiti tagline.** The paint-drip lines hanging
> below "Sauvez le mariage" (they read like tiny arrows) are gone per owner feedback.
> The tagline keeps its jittered per-letter layout, per-word spray cans (yellow/orange,
> teal, pink/magenta), grain + chipped fill, overspray, splatter and ragged ink
> outline; the drip drawing block, word-range layout and colour-mixing helper were
> removed from `src/art/titleArt.ts`.
>
> **v5.22 — Rawer, hand-sprayed graffiti tagline (supersedes the neat v5.21 pass).**
> `drawTagline` in `src/art/titleArt.ts` now lays out every letter individually with an
> independent scale (0.93–1.06), tilt (±~5°), shear, vertical jitter and an upward-
> sloping baseline. One spray can per word: *Sauvez* yellow→orange, *le* teal,
> *mariage* pink→magenta. The letter fill is drawn antialiased on its own layer (keeps
> counters readable) then hand-mottled: vertical sheen, ~260 spray grain specks,
> light/dark horizontal drags, ~34 paint skips (`destination-out`) and randomly chipped
> boundary pixels. Around it: 540 overspray mist dots + 18 paint splatter blobs,
> a thick wobbly ink outline built from 5 jittered stroke passes, an offset deep
> shadow, and up to 9 paint drips of varied length with bulbs, coloured from the
> letter's word palette and painted over the outline. Font is 15 px italic Arial Black;
> texture 34 px tall at (192, 59); logo nudged up 2 px (`titleY 24`) to fit.
>
> **v5.21 — Graffiti tagline.** The subtitle pill is replaced by a procedural graffiti
> tag texture (`TITLE_TEXTURES.tagline`, `drawTagline` in `src/art/titleArt.ts`,
> generated at Boot from `fr.titleTagline`): slanted italic Arial Black bubble letters
> with a spray-paint gradient (yellow → orange → hot pink), thick dark plum outline +
> offset 3D shadow, a top-left sheen, aerosol overspray mist speckles in paint colours,
> and paint drips with bulbs hanging from the letter bottoms (found by scanning the
> rendered glyph pixels). The texture is placed under the logo (centered at y=60) and
> drops in with the logo intro. Menu panel unchanged.
>
> **v5.20 — Super Mario World-style multicolor title.** The gold-on-ribbon logo is
> replaced by chunky per-letter lettering (`TitleScene.buildLogo`): every letter of
> *Super Beuz Prof* is its own `Text` object in bright Arial Black with a distinct
> colour (red, yellow, green, blue, orange, pink, teal, violet), dark navy outline
> (+4 px) and 3D drop shadow (+2/+3 px), laid out along a gentle wave with slight
> alternating tilts and an individual staggered bobbing tween. The navy plaque is
> removed so the letters sit directly on the sky. Subtitle/tagline changed from
> "Un nouveau regard sur Super Mario Bros" to **"Sauvez le mariage"** (also updated
> in Crédits); string change in `i18n/fr.ts`.
>
> **v5.19 — Welcome screen with the full cast + classic menu.** `TitleScene` is now a
> complete title screen at 384x216: campus backdrop with a slow parallax sway
> (`farLayer`), procedural pixel ground with bushes and flowers
> (`src/art/titleArt.ts`), drifting confetti petals, falling/pop-in intro animation,
> a beveled gold-on-navy title ribbon, the tagline, and **all 10 characters** standing
> on the lawn with their idle animations (allies — Beuz & Camille — villains; layout
> computed by `src/ui/titleLayout.ts`). Classic menu (*Nouvelle partie / Continuer /
> Options / Crédits*): keyboard (↑↓ + Entrée, ZQSD/WASD, Échap) and mouse
> hover/click, gold selection bar + blinking pixel cursor; *Continuer* is dimmed and
> skipped until a save exists. **Options** overlay: *Plein écran* (live toggle),
> *Secousse d’écran* (Oui/Non), *Volume* (0–100 % in steps of 10) and *Retour*;
> **Crédits** overlay in French; bottom bar with nav hint, version and `/preview`
> link. Pixel panel/ribbon helpers live in `src/ui/panels.ts`; pure menu navigation
> helper in `src/ui/menuModel.ts`. New **SaveSystem** (`localStorage` key
> `super-beuz-prof-save-v1`, versioned, self-healing parser; persists `started` and
> settings `volume` / `screenShake`; never throws if storage is unavailable).
> *Nouvelle partie* / *Continuer* mark the save and enter the test room until stage
> 1-1 ships. `/#test` still skips the title; pressing Échap in the test room clears
> the hash so the title shows normally. All strings in `i18n/fr.ts`; 51 unit tests.
> Also removed the dead `drawQuestion` helper left in `src/art/tilesets.ts`.
>
> **v5.18 — Fredo's beard is fully grey.** All beard parts (jaw strips, goatee ring,
> mustache, profile jaw line) now use the grey tone (#c2c8d6) as a solid fill — the
> white fill + grey inner shade strokes were removed (they read oddly). Same tone as
> his brows and side tufts.
>
> **v5.17b — Fredo's side beard follows the exact face contour.** The front-view side
> strips are now built with elliptical arcs matching Fredo's head ellipse (slightly
> outside the contour, rx 91 / ry 75) running from the cheeks around the bottom of the
> face to the chin and meeting the goatee, so no skin peeks below the beard anywhere on
> the lower contour. Grey shade lines updated to match.
>
> **v5.16 — Fredo's T-shirt is plain black.** The "IT" print was removed from both the
> front and profile masters (shirt keeps only its subtle fold highlight); character
> description updated accordingly.
>
> **v5.15 — Fredo gets a black borsalino hat.** Added to both front and profile masters:
> rounded crown with a subtle crease highlight, charcoal ribbon band and a wide curved
> brim (brim extends forward in profile), drawn on top of the head; brows, eyes and
> side tufts remain visible below the brim. Hat sits above row 0 so the breathing
> frame stays valid.
>
> **v5.14 — Fredo's beard is now thin on the sides + goatee (bouc).** The full white
> beard is replaced in both front and profile masters by: thin white side strips along
> the cheeks/jaw (front: two tapered crescents with grey shade lines; profile: a thin
> white stroke along the jaw line from below the ear to the chin) and a white goatee
> around the mouth (mustache bumps + chin beard tuft with grey shading; open smile in
> front, closed smile in profile).
>
> **v5.13 — Math front hair fixed.** A continuous fringe base shape was added under the
> curl circles (same approach as Alex): the hairline is now solid with scalloped curl
> bumps, no skin gaps between curls (no semi-bald look) in both SVG and pixel art.
>
> **v5.12 — plain hair for Camille & Ana profiles.** Simplification per owner review: no
> separate locks/gaps/strands. Each profile uses **one plain smooth hair shape**: crown
> ellipse + straight rounded curtain hanging behind the back + nape filler (same color,
> visually a single mass) and a simple swept fringe with a small tip. Body parts are
> drawn over the hair, so the visible silhouette is just plain long hair with a rounded
> bottom. Closed smile/smirk kept; idle and walk frames share the head.
>
> **v5.11 — Camille & Ana profiles rebuilt from scratch (superseded by v5.12).**
>
> **v5.10 — profile polish (owner review).**
> - **Closed mouths on every profile sprite** (all 10 characters): open teeth/tongue/fang
>   shapes are removed from side masters and replaced by a simple closed smile/smirk
>   (skin-tone curve on beards for Beuz/Math/Jojo, dark line otherwise; La Blondasse's
>   closed grin sits below his mustache). Front views keep their open smiles.
> - **Camille & Ana profiles: free-flowing hair** — one continuous back-hair mass with
>   rounded free ends flowing down behind the body (with strand lines), a soft swept
>   fringe merged into the hair cap (same colour, no floating patch), and a loose front
>   lock starting inside the hair and hanging over the shoulder.
> - **Pierre**: hair back to a normal rounded cap (not squared) — the square shape is on
>   his face/cheek (rounded-rect face with flat cheek/jaw), with the swept fringe +
>   temple hair and ear kept; awkward nape blob stays removed.
>
> **v5.9 — targeted SVG fixes (owner review).**
> - **Pierre** (profile): square face (rounded rect, flat jaw/forehead instead of
>   ellipse), squarish grey hair volume (rounded-rect back mass), continuous swept
>   fringe + temple hair connecting the hair to the ear, horizontal brow; removed the
>   awkward dark nape/sideburn blob; neck moved under the jaw.
> - **Gri** (profile): added short brown hair below the kepi — back of head, temple
>   line sweeping around the ear and nape (with darker strand line); ear sits in front
>   of the hair.
> - **Alex** (front): filled the hairline gaps between crown curls and fringe curls
>   with a continuous fringe base shape (no more skin slivers in the hair).
> - **Ana** (front + profile): removed the dark chestnut bangs band that read like a
>   bandana — bangs now use the natural hair color with a subtle part strand; profile
>   redone cleanly (cap + long back hair + swept bangs + side lock, neck aligned under
>   the jaw, no dark inner bang layer).
>
> **v5.8 — proper profile heads.** The profile masters now treat the **hair as the head
> silhouette**: a full crown/back hair mass (big ellipse + bumps, e.g. curly clouds for
> Math/Alex, long hair + cap for Camille/Ana, neat sweep for Jojo, grey sweep for
> Pierre) forms the top/back of the head, and the **face is a smaller skin area on the
> front-right** (ellipse cx≈143, rx 46, ry 50) holding eye, brow, freckles/blush, nose
> bump and mouth. Only a fringe/bangs along the hairline (above the brow), side locks
> in front of the ear, and sideburns are drawn over the face. This keeps the hair
> volume of the front views while leaving the whole face readable (Math, Camille,
> Jojo, Pierre, Alex, Ana). Gri's visor raised with a brow; Blondasse's helmet covers
> the skull; Beuz/Fredo unchanged (almost bald / bald by design). Walk poses share the
> head (only leg + near-arm groups vary), so all frames are fixed.
>
> **v5.7 — profile face layering cleanup.** Four interior environments added to the procedural
> backdrop system (fixed room wall layer + 768 px parallax interior layer, same
> pipeline as the outdoor themes): **Amphi** (lecture theatre: chalkboard with chalk
> doodles, clock, door, poster, tiered wooden benches, stairs aisle), **Bloc opératoire**
> (operating room: tiled walls, X-ray viewer, surgical lamps, operating tables with blue
> drapes, IV stands, monitors, anesthesia machine, instrument tray), **Centre de données**
> (datacenter: glass partition, cable trays, ceiling lights, server racks with LEDs,
> raised floor) and **Salle du trône** (Viking throne room: stone walls, round dusk
> window, torches, pillars, magenta carpet, horned throne on a dais, banners, braziers).
> 9 backdrop themes total. In the test room, the **`B`** key cycles through all
> backdrops in-game; all 9 are previewed in `/preview` → "Décors de fond".
>
> **v5.5 — face at rest, profile in motion, for everyone.** Each character now has **two
> SVG masters**: `<id>.svg` (front-facing "face" view, used only when standing still) and
> `<id>-side.svg` (profile facing right, used for all movement, flipped in-engine for
> left). All 10 characters have profile idle (2 frames, breathing) + a 4-frame profile
> walk cycle (`stride-a`, `passing`, `stride-b`, `passing`) with swinging near arm.
> Beuz's animations are now: `beuz-idle` = front face (2 frames, at rest only),
> `beuz-walk` / `beuz-run` / `beuz-jump` / `beuz-fall` = profile frames
> (`beuz-side-*`). NPC animations: `<id>-idle` (face, at rest), `<id>-side-idle`
> (profile standing), `<id>-walk` (profile walk, 9 fps) — ready for PNJ walks in M2.
> SVG profile masters use two groups sharing the same `data-pose` value: legs (drawn
> behind the torso) and the swinging near arm (drawn on top). `/preview` gained a
> "PNJ — repos (face / profil) et marche (profil)" animation section, and the
> SVG ↔ pixel cards now show both the face and profile masters per character.

> **v5.4 — all characters are SVG-based now.** Every character (Beuz, Math, Camille, Jojo,
> Fredo, Pierre, Gri, Alex, Ana, La Blondasse) is authored as a high-resolution SVG master
> in `art-src/characters/<id>.svg` and converted by `npm run art:build` into generated
> pixel maps in `src/art/sprites/generated/<id>.ts`. The hand-written pixel maps
> (`cast.ts`, old Beuz maps) are removed; `src/art/sprites/beuz.ts` is now a small
> assembler that adds the breathing idle frame. `/preview` shows a "Source vectorielle
> (SVG) → pixel art" card for each character (high-res SVG next to the pixel sprite) so
> improvements can be suggested visually.
> - **Style learned from the first pass**: dark outline strokes on every shape are too
>   heavy at 24×28 / 24×34, so the SVGs use flat no-outline shapes with right-side shade
>   panels and 2–3 tones per material (like the Viking); features are drawn chunky
>   (glasses with a real gap + pupils, noses, mouths/teeth/tongue, hands, 2-px gap between
>   legs/shoes) so they survive majority downsampling.
> - **Beuz animation poses** live in the same SVG: groups tagged `data-pose="..."` and a
>   `data-frames="idle-0=legs-idle;walk-0=legs-passing;..."` attribute; the build script
>   renders each variant with a CSS visibility rule (11 frames generated). Idle-1
>   (breathing) is still derived by `breatheFrame`.
> - Canvas sizes: normal/wide 24×28 (Math, Camille, Jojo, Fredo, Gri, Alex, Ana),
>   tall 24×34 (Beuz, Pierre), La Blondasse 32×36 (Viking). Palette unchanged (50 tones).

> **Art pipeline (v5.3) & answer to "can we draw high-res SVG and map it to pixel art?":**
> Yes — implemented for La Blondasse as the pilot. Character masters can now be hand-drawn
> as **high-resolution SVG** in `art-src/characters/<id>.svg` (viewBox = 10× the target
> pixel grid, e.g. 320x360 for a 32x36 sprite). `npm run art:build`
> (`scripts/build-art.mjs`, devDependency `sharp`) rasterizes the SVG at 10× and
> **downsamples each target pixel by majority vote** onto the fixed palette, then writes a
> typed pixel map to `src/art/sprites/generated/<id>.ts`. Every pixel is an exact palette
> color, so the result stays crisp pixel art while the SVG keeps smooth shapes for
> review / promo art / cutscenes. `/preview` shows the high-res SVG next to the pixel
> result. Characters not migrated yet keep their hand-written pixel maps (both paths
> feed the same `SPRITES` registry).
>
> **La Blondasse is now a Viking** (owner request): horned iron helmet with gold rim,
> long flowing blonde hair, big grin, braided blonde beard with a gold ring, fur mantle
> over a violet gold-trimmed tunic, belt, fur-topped boots and a magenta cape. Sprite
> canvas 32x36 (others: 24x28 / 24x34). Palette grew to 50 tones (iron, horn/bone, fur
> tones added).
>
> Other ideas to keep improving the cast: migrate the remaining 9 characters to SVG one
> by one (review each on `/preview`), give each character 2-3 shades per material as in
> the Viking, add a few idle/emote frames (blink, laugh, taunt) for cutscenes, and
> consider a wider canvas (28-32 px) for characters with big silhouettes (Gri's kepi,
> Alex's curls).

> **Implementation status (v5.2, M0 + M1 incl. owner art feedback):**
> - Stack: Vite 8, TypeScript (strict), **Phaser 3.90.0** (Arcade Physics), **Vitest 5**.
> - Virtual resolution **384x216**, tiles **24x24 px**. Cute chibi proportions after
>   owner feedback (v5.2): **normal/wide 24x28**, **tall 24x34** (bigger heads, shorter
>   legs, brighter palette). Beuz frames face right (flipped in-engine); NPC idle
>   sprites are front-facing.
> - Pixel-art pipeline: palette (`src/config/palette.ts`, 50 tones) + pixel-map strings
>   (hand-written or generated from SVG masters via `npm run art:build`) + pure rasterizer
>   (`src/art/pixelMap.ts`), Phaser textures generated at Boot.
> - **10 characters** implemented (9 pixel maps + **La Blondasse** as a Viking generated
>   from `art-src/characters/blondasse.svg`, 32x36). **Every character has a 2-frame idle
>   animation** (base + breathing frame generated by `breatheFrame`). Beuz also has
>   `walk` (4), `run` (4), `jump`, `fall` animations.
> - **Themed light backdrops** (`src/art/backdrops.ts`): 5 environments — Campus de
>   Centrale Nantes, Ville, Hôpital, Banque et tours, Tour de La Blondasse — each
>   procedurally drawn as a bright sky layer (384x216, with sun and clouds) + a 768 px
>   far layer (buildings, trees, parallax scrollFactor 0.35). The test room uses the
>   campus theme; the title screen too. Tiles are now chalkboard-green blocks + warm
>   wood one-way platforms.
> - **Preview page** for art review: `/preview` (animated idle for all 10 characters,
>   Beuz animations, the 5 backdrops, palette).
> - **Movement prototype**: Title scene + Test room (`/#test` skips the title): run
>   (Maj), variable jump, coyote time (100 ms), jump buffer (130 ms), squash & stretch,
>   one-way platforms, pit respawn, F3 debug overlay (hitboxes, fps, velocity, timers).
> - `i18n/fr.ts` holds all visible strings; French text drafted by the assistant for
>   owner review.
> - Not yet done (planned M2+): tile art per world, level pipeline, blocks/enemies,
>   world map, cutscenes, HUD/results/save, audio, extra poses (hurt, victory, power
>   states), enemy sprites.
>
> **Note (v5):** New owner requirements integrated:
> (a) the **world map between stages has branches**: the player chooses routes and can
> follow the **main quest** or optional **sub quests**;
> (b) **before every stage**, a short **story animation (cutscene)** featuring that
> stage's antagonist plays;
> (c) **Stage 1-1 is special**: it is the prologue where **La Blondasse kidnaps Camille
> right before Beuz and Camille's wedding**.
> These are now part of the design in §2, §8 (new §8.1–§8.4), §9, §10, §12 and §13.
>
> **Note (v4):** The owner confirmed (1) the story, (2) the 4 worlds, (3) the SMB-style
> items/enemies/bosses, and (5) that **Math is an NPC only** (not playable), plus the
> classic SMB rules: timer, 3 lives, 100 credits = 1 extra life. Fredo's origin is
> **Portuguese** and his outfit is **jeans + black "nerd" T-shirt**. All items marked
> *(proposed)* in v3 are now **confirmed** unless noted otherwise. Production order:
> **characters first, world second.**
>
> **Note (v3):** The game is **"a new take on Super Mario Bros, hence the name Super
> Beuz Prof"**; the full cast is recorded verbatim in §17.

---

## 1. Concept

**Super Beuz Prof** is a light-hearted 2D side-scrolling platformer in the spirit of
*Super Mario Bros.*, reimagined around the everyday world of French engineering schools,
hospitals, banks and IT teams.

You play **Professeur Beuz**, a tall, absent-minded but brilliant professor at
**l'École Centrale Nantes**. The story opens on the day of his wedding to **Camille**:
right before the ceremony, **La Blondasse** — a former friend turned bitter antagonist —
bursts in and kidnaps the bride. Beuz sets off from the wedding venue (Stage 1-1) on a
chase from Nantes to Châteaubriant to rescue her.

The classic Mario formula — run, jump, stomp enemies, hit blocks, grab power-ups, reach
the flag — is kept intact and given a "new take": modern, forgiving controls; a cast of
colleagues and friends with distinct roles; a joke-filled IT/academic theme; a
**branching world map** where each world's main quest can be advanced alongside optional
sub quests; and a short **pre-stage story animation** starring the stage's antagonist
before every level.

### Pillars

1. **Classic Mario, modern feel** — the verbs everyone knows (run, jump, stomp, power
   up) with forgiving, snappy controls.
2. **Feel first** — coyote time, jump buffering and variable jump height are mandatory.
3. **Cast you care about** — every character is recognisable at a glance, both in the
   story and in gameplay.
4. **A new take on familiar ideas** — every classic Mario element (coins, ? blocks,
   pipes, Bowser) has a thematic equivalent drawn from the cast's work life.
5. **Your route, your story** — the world map branches: the player chooses between the
   main quest (towards the boss) and optional sub quests, and every stage opens with a
   cartoon scene starring its antagonist.

### Difficulty & Language (confirmed)

- **Forgiving indie**: coyote time + jump buffering, generous checkpointing, lives and
  continues tuned so a casual player always finishes. Hard content is optional
  (hidden bonus stars, S-ranks), never required to progress.
- **French**: every player-facing string (title, menus, HUD, results, pause, hints,
  dialogue, credits) is in French. All text lives in `i18n/fr.ts` from day one; code
  identifiers stay in English. Example terms: *Jouer*, *Reprendre*, *Recommencer*,
  *Quitter*, *Niveau terminé !*, *Appuyez sur une touche*, *Meilleur score*.

---

## 2. Core Loop

```
Choose route on the (branching) world map: main quest node or sub-quest node
     |
     v
Pick a node -> Cutscene with the stage's antagonist -> Stage -> Results
     ^                                                            |
     |                                                            v
     +---- map updated: paths unlocked, quests resolved, rewards <-+
```

Minute-to-minute (the classic Mario loop): run right, jump on enemies, bump **? blocks**,
collect **Crédits**, grab **Café** / **Craie enflammée**, avoid pits and hazards, reach the
**goal flag** before the timer runs out.

Every stage is bookended by story: a short **pre-stage cutscene** with the stage's
antagonist plays first (skippable), then the stage, then results.

Session-to-session: from the world map, pick a branch — follow the **main quest** towards
the world boss, or detour into **sub quests** (optional stages, ally errands, bonus
rooms) for extra lives, power-ups, stars and lore. Clearing a node unlocks the following
paths; the next world opens once the boss stage is beaten.

---

## 3. Character Bible (confirmed — to define first)

All characters are ordinary working people with one exaggerated, instantly readable
silhouette. "Player-facing" look is the owner's description, recorded verbatim in §17.

### 3.1 Overview

| Character | Role in story | Origin | Gender | Alignment | Proposed gameplay role |
|-----------|---------------|--------|--------|-----------|------------------------|
| **Professeur Beuz** | Professor at École Centrale Nantes | Normandie | M | Hero | **Player character** (the "Mario") |
| **Math** | IT assistant of Pr. Beuz at Centrale Nantes | Mayenne (Laval) | M | Good | **Ally NPC only** (not playable); checkpoint/hint helper |
| **Camille** | Anaesthetist doctor at Saint-Nazaire hospital; future wife of Pr. Beuz | Lyon | F | Good | Rescue target (the "Peach"), active in the ending |
| **Jojo** | IT director at CHU Nantes; friend of Pr. Beuz | Normandie | M | Good | Ally NPC; mentor/checkpoint helper (torn by Alex's betrayal) |
| **Yannick** | Assistant of Jojo at CHU Nantes | — | M | Evil (secret) | Villain; short blond hair, no beard, walking stick (chronic back pain) |
| **Fredo** | IT architect at Société Générale; friend of Pr. Beuz | Portuguese | M | Good | Ally NPC; opens vaults and bonus rooms |
| **Pierre** | Physicist; friend of Pr. Beuz; husband of Ana | Savoie | M | Good | Ally NPC; creates/upgrades power-ups |
| **Gri** | Chief gendarme (gendarme en chef) | Angers | M | Semi-antagonist → good | Boss of World 1, tricked by La Blondasse, becomes ally |
| **Alex** | Evil IT Product Manager; wife of Jojo | La Réunion | F | Evil | Boss of World 2 |
| **Ana** | Evil IT developer; wife of Pierre | Lyon | F | Evil | Boss of World 3 |
| **La Blondasse** | IT project manager at CH de Châteaubriant; former friend of Pr. Beuz | Normandie | M | Main antagonist | **Final boss** (the "Bowser") |

Relations at a glance:

```
Beuz ──(future spouses)── Camille          Jojo ──(spouses)── Alex (evil, allied with La Blondasse)
Beuz ──(friends)── Math, Jojo, Fredo, Pierre, (formerly) La Blondasse
Pierre ──(spouses)── Ana (evil, allied with La Blondasse)
La Blondasse ──(tricks)── Gri (semi-antagonist, later redeemed)
```

### 3.2 Profiles

#### Professeur Beuz — the hero
- **Look**: tall; round glasses; black beard; almost bald; white (lab) blouse.
- **Origin**: Normandie.
- **Role**: professor at École Centrale Nantes.
- **Personality**: brilliant, warm, a bit absent-minded, pedantic in a
  lovable way; loves coffee, chalk and a well-posed problem; fiercely loyal to his
  friends and to Camille.
- **Gameplay**: the only playable character in MVP; tall hitbox, classic Mario move
  set. Power states: *Beuz* → *Super Beuz* (Café) → *Craie enflammée*.

#### Math — the loyal IT assistant
- **Look**: normal size; round glasses; black beard; black curly hair; casual IT outfit.
- **Origin**: Mayenne (Laval).
- **Role**: IT assistant of Pr. Beuz at Centrale Nantes.
- **Personality**: calm, resourceful, dryly funny; the one who actually
  reads the error logs and saves the day quietly.
- **Gameplay**: NPC only (confirmed v4, not playable). Appears at checkpoints to
  "save" progress and drop hints; also present in cutscenes and the ending.

#### Camille — the doctor
- **Look**: normal size; long black hair; doctor's white blouse.
- **Origin**: Lyon.
- **Role**: anaesthetist doctor at Saint-Nazaire hospital; future wife of Pr. Beuz.
- **Personality**: sharp, caring, calm under pressure, zero patience for
  nonsense; not a passive prize — she helps from inside and lands the final quip.
- **Gameplay**: the one La Blondasse takes; rescued in the finale. Appears
  in the ending and in optional "postcard" art.

#### Jojo — the IT director
- **Look**: normal size; chestnut hair and chestnut beard; serious suit.
- **Origin**: Normandie.
- **Role**: good IT director at CHU Nantes; friend of Pr. Beuz.
- **Personality**: orderly, dependable, a bit formal; devoted to his
  hospital's systems and his team; heartbroken and conflicted by his wife Alex's
  betrayal.
- **Gameplay**: ally NPC in the hospital world; runs the "sauvegarde"
  stations (save points) and gives information about Alex.

#### Yannick — Jojo's assistant (villain)
- **Look**: normal size; short blond hair; no beard; anthracite suit, pale blue shirt,
  gold tie; always carries a walking stick (brown shaft, gold crook handle) because
  his back always hurts.
- **Role**: assistant of Jojo at the CHU de Nantes; secretly a villain.
- **Personality**: bitter, scheming, quick to smirk; his back pain makes him grumpy
  and he blames everyone else for it.
- **Gameplay**: villain NPC / mini-boss helper to be placed in World 2 (hospital).

#### Fredo — the IT architect
- **Look**: normal size, fat; bald; white beard; jeans and a black "nerd" T-shirt
  (owner's wording: "black neard shirt").
- **Origin**: Portuguese.
- **Role**: good IT architect at Société Générale; friend of Pr. Beuz.
- **Personality**: bon vivant, generous, thinks in clean diagrams; the
  group's gentle giant and the butt of affectionate jokes about "la couche
  d'architecture".
- **Gameplay**: ally NPC in the bank world; opens vaults / bonus rooms
  and draws the "plan" of the level for the player (hint system).

#### Pierre — the physicist
- **Look**: tall; grey hair; no beard; blue scientific blouse.
- **Origin**: Savoie.
- **Role**: good physicist; friend of Pr. Beuz; husband of Ana.
- **Personality**: curious, gentle, rigorous; embarrassed and saddened by
  Ana's role in the plot; helps Beuz because it is the right thing to do.
- **Gameplay**: ally NPC who explains/creates power-ups ("théorie du
  café") and gives access to the bonus laboratory between worlds.

#### Gri — the tricked gendarme
- **Look**: normal size; brown hair; no beard; chief gendarme uniform (proposed:
  gendarmerie blue with kepi).
- **Origin**: Angers.
- **Role**: chief gendarme; semi-antagonist.
- **Personality**: stern, upright, sincere, a bit naive; obsessed with
  doing things "dans les règles"; genuinely believes Beuz is a hacker.
- **Gameplay**: boss of World 1 (the "false villain" fight) — a chase-style
  arena fight (charges, throws procès-verbaux, jumps over obstacles). After he is
  defeated, Math shows him the proof of La Blondasse's manipulation; Gri apologises,
  becomes an ally and returns to help the player in the final world.

#### Alex — the evil product manager
- **Look**: normal size; black curly hair; freckles; tanned complexion.
- **Origin**: La Réunion.
- **Role**: evil IT product manager; wife of Jojo; allied with La Blondasse.
- **Personality**: ambitious, sarcastic, hyper-organised, obsessed with
  "la roadmap" and "les délais"; sees Beuz's team as an obstacle to her promotion.
- **Gameplay**: boss of World 2. Fights from a meeting room: throws
  post-its/user stories, changes the arena layout ("changement de priorités"),
  summons Trolls. Weak point: her giant Gantt chart she hides behind.

#### Ana — the evil developer
- **Look**: normal size, fat; long chestnut hair.
- **Origin**: Lyon.
- **Role**: evil IT developer; wife of Pierre; allied with La Blondasse.
- **Personality**: intense, brilliant, sarcastic; writes the bugs and
  malware that plague the levels; resents always being "the one who fixes prod".
- **Gameplay**: boss of World 3, in a datacenter arena. Attacks by
  spawning Bugs, throwing "exceptions" and sweeping the floor with rotating
  "pare-feu" beams. Vulnerable during compilation.

#### La Blondasse — the main antagonist
- **Look**: tall; handsome; blonde beard; long blonde hair. (Male character; the
  nickname is ironic.) Styled as a **Viking** (v5.3): horned iron helmet with gold rim,
  long flowing blonde hair, big grin, braided blonde beard with a gold ring, fur mantle
  over a violet gold-trimmed tunic, belt, fur-topped boots and a magenta cape.
- **Origin**: Normandie.
- **Role**: IT project manager at CH de Châteaubriant; former friend of Pr. Beuz.
- **Personality**: charismatic, smooth-talking, vain, passive-aggressive;
  all charm and slides; once Beuz's friend, now convinced he was overlooked and
  determined to prove he is "le meilleur chef de projet".
- **Gameplay**: the "Bowser" of the game — appears in the intro, taunts
  the player on the world map, and is the 3-phase final boss of World 4.

### 3.3 Story (confirmed v4)

La Blondasse, former friend of Professeur Beuz, never forgave the school for
recognising Beuz's talent instead of his own. With the help of **Alex** (who wants
Beuz's team out of the way) and **Ana** (who writes the malware that paralyzes the
region's systems), he abducts **Camille**, Beuz's future wife, and barricades himself
in his "Château Agile" at the CH de Châteaubriant. He tricks **Gri**, a straight-laced
chief gendarme from Angers, into believing Beuz is a dangerous hacker on the run.

Beuz sets out to rescue Camille, helped by **Math**, **Jojo**, **Fredo** and
**Pierre**. He defeats Alex in the hospital world, Ana in the bank's datacenter, and
unmasks the trick played on Gri — who joins Beuz's side. In the final tower, Beuz
defeats La Blondasse, frees Camille, and friendship (and love) wins. The three
antagonists get a humorous, non-violent comeuppance (a forced apology and a very long
retrospective meeting).

---

## 4. Controls

| Action        | Keyboard            | Gamepad          |
|---------------|---------------------|------------------|
| Move          | Arrow keys / A, D   | Left stick / D-pad |
| Jump          | Space / Z / Up / W  | A (bottom face)  |
| Run           | Shift / X           | X (left face)    |
| Throw item / Fire | C / Ctrl        | B (right face)   |
| Pause         | Esc / P             | Start            |
| Confirm       | Enter / Space       | A                |

Rules for movement:

- **Variable jump height**: releasing Jump early cuts upward velocity (short hop).
- **Coyote time**: ~100 ms grace after walking off a ledge.
- **Jump buffering**: a jump pressed up to ~120 ms before landing executes on landing.
- **Run button** raises top speed and slightly increases jump distance.
- **Stomp bounce**: holding Jump on a successful stomp gives a higher bounce.
- **One-way platforms** can be dropped through with Down + Jump (if kept).
- Air control retains most ground acceleration so mid-air correction feels responsive.

---

## 5. Player: Professeur Beuz

### Stats (tunable constants, defined in one config file)

| Property              | Starting value (px, seconds)   |
|-----------------------|--------------------------------|
| Walk speed            | 130 px/s                       |
| Run speed            | 220 px/s                       |
| Acceleration (ground) | 1400 px/s²                     |
| Friction (ground)     | 1600 px/s²                     |
| Acceleration (air)    | 900 px/s²                      |
| Jump velocity         | -430 px/s                      |
| Gravity               | 1500 px/s² (variable while rising) |
| Max fall speed        | 700 px/s                       |
| Short-hop cut         | fall speed x0.45 on early release |
| Invulnerability       | 1.5 s after taking damage      |

### Power states (SMB-style, confirmed)

| State | How to get it | Effect | On hit |
|-------|---------------|--------|--------|
| **Beuz** (small/normal) | Start / after hit | Normal Beuz in white blouse (classic SMB "small" state, adapted: Beuz keeps his size but loses his aura) | Lose a life |
| **Super Beuz** | **Café corsé** power-up | Energised: "big" form — breaks brick-blocks from below, takes one hit | Revert to Beuz + knockback |
| **Craie enflammée** | **Craie enflammée** power-up | Can throw bouncing chalk projectiles with the Throw/Fire button | Revert to Beuz (or Super Beuz if hit while Super in a later tuning pass) |

Lives: 3 to start, **1-Up** items and 100 Crédits grant extra lives. Losing a life
respawns at the last checkpoint; losing all lives returns to the world map (forgiving
indie: no full-game over — progress is kept).

### Moveset

- **Jump / Short hop / Run jump** — the core traversal verbs.
- **Stomp** — landing on an enemy's head defeats most enemies and bounces Beuz upward.
- **Block bump** — hitting a block from below activates ? blocks and breaks brick
  blocks depending on the power state.
- **Chalk shot** (Craie enflammée only) — bounces along the ground, defeats enemies,
  breaks weak blocks.
- **Tubes pneumatiques** — some tubes can be entered (Down) to reach hidden rooms or
  warp zones; others are obstacles.
- **Carry & Throw items** — (optional, stretch) picking up and throwing certain objects.

### Movement feel checklist (acceptance criteria for implementation)

- Top speed reached within ~0.15 s; full stop within ~0.12 s.
- Jump apex feels snappy: full jump ≈ 0.55 s up, short hop ≈ 0.2 s up.
- No sticking to walls; no double jumps.
- Visual squash on jump/land, stretch while falling, lean while running.

---

## 6. Collectibles, Items & Scoring (SMB mapping, confirmed)

| Classic SMB element | Super Beuz Prof equivalent | Effect |
|---------------------|----------------------------|--------|
| Coin | **Copie d’étudiant / support de cours** (counts as a Crédit ECTS) | +1 credit, +10 pts; 100 credits = 1 extra life. Story: Ana stole Beuz's student copies and lecture materials in 1-1 (v5.30), so Beuz collects them instead of classic coins |
| ? Block | **Borne** (interactive terminal) | Bump from below: pops a Crédit, a power-up or a star |
| Brick Block | **Classeur / carton d'archives** | Breakable when Super Beuz / hit by chalk; may hide items |
| Super Mushroom | **Café corsé** | Become **Super Beuz** |
| Fire Flower | **Craie enflammée** | Shoot bouncing chalk projectiles |
| Starman | **Titularisation** | Temporary invincibility (sparkling aura, music change) |
| 1-Up Mushroom | **RTT** | Extra life |
| Warp Zone | **Tube pneumatique caché** | Hidden shortcut to a later world / bonus area |
| Flagpole | **Fanion de fin** (goal flag) | Ends the stage; higher grab = bigger bonus |
| Hidden collectible | **Étoile dorée** (Bonux Star, 1–3 per stage) | Completion metric; unlocks bonus stages |

### Scoring & Rank (optional polish)

```
Score = credits * 10 + stars * 100 + time bonus (max 500, decreasing 1/sec)
        + no-hit bonus (300) + flag height bonus (max 200)
Rank thresholds (per stage, % of par score): S >= 95%, A >= 80%, B >= 60%, C otherwise
```

Difficulty is tuned for forgiving indie: all ranks are cosmetic; completion only
needs reaching the goal flag.

---

## 7. Enemies, Hazards & Bosses (confirmed)

### 7.1 Regular enemies — the IT bestiary

| Classic SMB enemy | Super Beuz Prof equivalent | Behavior | Counter | First appears |
|-------------------|----------------------------|----------|---------|---------------|
| Goomba | **Bug** | Patrols, turns at edges/walls | Stomp, chalk | World 1 |
| Koopa Troopa | **Troll** | Patrols; retreats into a shell (coque de terminal) when stomped; shell can be kicked | Stomp, kick, chalk | World 1 |
| Piranha Plant | **Pare-feu** | Pops out of tubes on a timer | Avoid, chalk | World 1 |
| Lakitu / Spiny | **Dronde** (flying drone) | Floats, drops small **Pop-up**s | Chalk, stomp | World 2 |
| Hammer Bro | **Chef de projet** | Jumps and throws post-its / mini-Gantt | Stomp, chalk | World 2 |
| Bullet Bill | **Mail incendiaire** (flaming email) | Flies straight across the screen | Avoid, stomp, chalk | World 3 |
| Thwomp | **Pare-feu lourd / Serveur** | Falls from above when Beuz passes below | Avoid | World 3 |

### 7.2 Hazards & blocks

- **Pits** — falling in loses a life (classic SMB).
- **Spikes / ronces** — damage + knockback (not instant death, for fairness).
- **Weak blocks (cartons fragiles)** — break when hit by chalk or a charging boss.
- **Crumble blocks (cartons mouillés)** — fall shortly after being stood on.
- **Moving platforms (plateformes de chariot / brancards)** — horizontal or vertical.
- **Checkpoints (bornes de sauvegarde / Math)** — save respawn point; also the
  "intermediate point" in longer stages.
- **Timer** — classic SMB countdown; running out loses a life (generous time).

### 7.3 Bosses (one per world, confirmed)

Boss fights are 3-hit, pattern-based, readable and forgiving (telegraphs, safe
windows, checkpoints right before the arena).

| World | Boss | Arena theme | Fight summary |
|-------|------|-------------|--------------------------|
| 1 | **Gri** (tricked gendarme) | Campus courtyard / barrage | Chase-style: Gri charges, jumps and throws PVs; 3 stomps or chalk hits defeat him, then the truth is revealed and he joins Beuz |
| 2 | **Alex** (evil product manager) | Salle de réunion, CHU | Throws post-its/user stories, "change de priorité" (shifts arena platforms), summons Trolls; hit her when her giant Gantt chart lowers |
| 3 | **Ana** (evil developer) | Datacenter, Société Générale | Spawns Bugs, throws "exceptions", sweeps with rotating pare-feu beams; vulnerable during compilation windows |
| 4 | **La Blondasse** (final boss) | Château Agile, CH de Châteaubriant | Phase 1: mails incendiaires + summons Bugs/Trolls. Phase 2: charges + falling "deadline" blocks. Phase 3: faster patterns + weak blocks on his platform — Beuz breaks them and "tire la prise", dropping La Blondasse into the backlog |

---

## 8. World, Map, Quests & Story Structure (confirmed v5 — to define second)

### 8.1 Overview

Proposed structure:

- **4 worlds**, each with a **main quest** of **4 stages + 1 boss stage** (numbered x-1 to
  x-5) -> 20 main stages.
- **Sub quests**: optional **side stages / errands** on map branches (proposed: 2 side
  stages per world -> 8) **+ 2 bonus stages** unlocked by hidden stars.
- Total proposed: **30 playable stages** (20 main + 8 side + 2 bonus). Main-quest count
  is already confirmed; the side/bonus counts are proposals open to tuning.

| World | Theme / real-world echo | Palette hook | New mechanics | Cutscene antagonist(s) | Boss | Ally met |
|-------|-------------------------|--------------|---------------|------------------------|------|----------|
| 1 | **Campus de Centrale Nantes** | Chalkboard green, wood, chalk white | Jump, stomp, blocks, tubes pneumatiques, first warp zone | La Blondasse (1-1, 1-2), Gri (1-3 to 1-5) | Gri | Math |
| 2 | **Hôpital de Saint-Nazaire / CHU de Nantes** | Clean whites, scrubs teal, warm wood | Springs/stretchers, moving platforms, ink/tube hazards, keys & doors | Alex | Alex | Jojo |
| 3 | **Société Générale / tours de La Défense** | Glass blue, gold, server-LED green | Crumble blocks, elevators, mail incendiaries, pare-feu beams | Ana | Ana | Fredo, Pierre |
| 4 | **CH de Châteaubriant — Château Agile** | Deep violet, gold, blonde-yellow accents | Combined hazards, wind, final tower climb | La Blondasse | La Blondasse | Gri (redeemed) |

### 8.2 Stage 1-1 — "Le mariage interrompu" (special prologue, confirmed v5)

The game opens on the day of **Beuz and Camille's wedding**. Stage 1-1 is both the
tutorial and the inciting incident:

- **Opening cutscene** (the longest of the game, ~30-45 s, skippable): the ceremony is
  about to start; **La Blondasse** bursts in with **Alex** and **Ana**, announces his
  ridiculous "plan de kidnapping" (a giant Gantt chart), grabs **Camille** and flees,
  leaving a mocking note pointing to Châteaubriant. **Gri** arrives, is shown staged
  "evidence" by La Blondasse and is convinced Beuz is a hacker on the run. Beuz dashes
  after them.
- **Gameplay**: Beuz runs from the wedding venue towards the campus. Tutorial stage
  (~50-70 s, extra-forgiving): movement, running, jumping, bumping bornes, first
  Crédits, first **Bug**, first **Classeur** block. No boss.
- **Cast visuals in the cutscene**: Camille in a wedding dress (new cutscene-only
  sprite); Beuz in white blouse with a boutonnière/bow tie; Alex, Ana and La Blondasse
  in their normal outfits; Gri in gendarmerie uniform.
- **After 1-1**: the World 1 map opens and branches (main quest + first side quests).
  The story beat "the bride is taken" is now set; La Blondasse's trail leads to campus.

### 8.3 World map with branches (confirmed v5)

Between stages, the player walks Beuz around a **branching world map** (graph of nodes
and paths). This is the hub for the main quest, sub quests and story.

**Node types**

| Node | Purpose | Unlocks |
|------|---------|---------|
| `stage` | Main-quest stage (x-1 to x-4) | Next node(s) on main path |
| `boss` | Boss stage (x-5) | Next world (or ending) |
| `side` | Sub-quest stage (x-A, x-B...) | Its reward + any gated path |
| `hub` | Ally NPC stop: dialogue, quest giver, checkpoint/save, hints | Attaches sub quest(s) |
| `bonus` | Bonus room/stage, gated by stars or a side quest | Reward stage |
| `warp` | Hidden tube pneumatique shortcut | Alternate path/shortcut |

**Rules**

- **Paths** are edges between nodes; a path is drawn solid (main), dashed (side) or
  dotted (secret). A path opens when its source node is completed; optionally it has
  a condition (e.g. `stars >= 2`, `side:1-A done`, `ally:pierre`).
- Hubs and side-stage rewards can also open optional paths or add allies to the final
  battle; they never block the main path.
- **Main quest is always completable without any sub quest.** Sub quests only add
  rewards, shortcuts, lore and optional help (e.g., Gri blocking one attack in the
  final boss if his sub quest is done).
- **Completed nodes** show the earned rank and collected stars; locked nodes are visible
  but dimmed; new nodes pulse.
- **Navigation**: arrows/D-pad or stick to move Beuz along paths, Confirm/click to
  enter; Pause/Settings menu with *Carte / Quêtes / Options*; node info panel shows the
  ally/antagonist, quest type (*Quête principale* / *Quête annexe*) and rewards.
- The map is defined per world as a typed `WorldMapDefinition` (nodes, edges,
  conditions, stage/cutscene links) and validated (all main nodes reachable, no
  dead ends, boss reachable).

**Example: World 1 map (proposed)**

```
                                         ┌─[1-A « Le casier de Math »] (annexe, depuis le hub) → RTT (1-Up)
                                         │
[1-1 Mariage] ── [1-2 Amphi] ── (H) ── [1-3 Couloirs IT] ── [1-4 Bibliothèque] ── [1-5 Boss : Gri]
                      │            │              │
                      │            └─ (annexe) « SOS Helpdesk » → Café corsé + indice
                      │                           │
                      └─ (secret : 2 Étoiles) ────┴─ [Bonus « Laboratoire de Pierre »]
(H) = hub PNJ (Math) : dialogue, sauvegarde, donne les quêtes annexes
```

### 8.4 Quests: main quest & sub quests (confirmed v5; content proposed)

- **Quête principale** (main quest): the stage chain leading to the world boss. Required
  to unlock the next world. Shown as a solid path and a lit icon on the map.
- **Quêtes annexes** (sub quests): optional branches given by allies at hubs or found on
  the map. Each has a short French title, a giver, a goal (side stage, collectible
  errand, or mini-challenge) and a reward. Never required to finish the game.

**Proposed sub-quest examples**

| World | Side quest (proposed) | Giver | Goal | Reward |
|-------|-----------------------|-------|------|--------|
| 1 | *Le casier de Math* | Math | Side stage: find his stolen badge | RTT (1-Up) + lore |
| 1 | *SOS Helpdesk* | Math | Side stage: reboot the lab terminals | Café corsé + hint on Gri |
| 1 | *Le laboratoire de Pierre* | hidden (2 Étoiles) | Bonus stage | Star + Titularisation sample |
| 2 | *La sauvegarde de Jojo* | Jojo | Side stage: save the CHU records before Alex wipes them | Extra checkpoint + lore on Alex |
| 2 | *Le badge de Camille* | Jojo | Side stage: find Camille's staff badge | Étoile + clue on her whereabouts |
| 3 | *L'architecture de Fredo* | Fredo | Side stage: recover his UML diagram | Opens a vault shortcut to 3-4 |
| 3 | *La théorie du café de Pierre* | Pierre | Collect 3 coffee beans across stages | Upgrade: Café corsé lasts one hit longer |
| 4 | *La rédemption de Gri* | Gri | Side stage: help Gri clear his name | Gri blocks one boss attack in 4-5 |
| 4 | *Le Gantt de La Blondasse* | hidden | Find 3 pages of the plan | Hints + Étoile |

Sub-quest state is saved (`SaveSystem`): `questStatus: 'locked' | 'available' |
'in_progress' | 'done'`, per-quest progress counters, rewards granted once.

### 8.5 Pre-stage story animations (cutscenes — confirmed v5)

**Every stage is preceded by a short animated story scene featuring the antagonist of
that level.** It plays automatically when a node is chosen (skippable with Esc/Start,
auto-continues or advances on Confirm), and the stage loads when it ends.

- **Format**: in-engine pixel-art "puppet theatre" cutscene: static/themed backdrop(s),
  1-3 character sprites from the existing cast, simple actions (enter, walk, grab, jump,
  laugh, show item, exit, shake, fade), and a bottom **dialogue box** with speaker name,
  portrait sprite and typewriter text in French. Every string in `i18n/fr.ts`.
- **Antagonist of the level** = the world's antagonist (table in §8.1) or, for World 1
  early stages, La Blondasse who is pulling the strings; boss stages feature the boss
  himself. Side stages get a shorter vignette (5-10 s). Side-quest cutscenes can also
  feature the ally who gave the quest.
- **Length**: regular stages 5-20 s; 1-1 opening 30-45 s. Keep them light: 2-4 dialogue
  lines each.
- **Data-driven**: each cutscene is a typed script in `src/cutscenes/worldX.ts`
  (list of steps: `fadeIn`, `setBackdrop`, `show`, `moveTo`, `playAnim`, `say`, `wait`,
  `sfx`, `shake`, `fadeOut`), referenced by node id. The `CutsceneScene` executes any
  script with the same step player — no bespoke code per scene.
- **Proposed beat sheet** (to be refined with the owner; all French lines go to
  `i18n/fr.ts`):

| Stage | Antagonist(s) | Premise of the scene (proposed) |
|-------|---------------|---------------------------------|
| 1-1 | La Blondasse, Alex, Ana (Gri cameo) | *Le mariage interrompu*: the kidnapping before the wedding |
| 1-2 | La Blondasse | Taunts Beuz from a balcony; leaves a fake "indice" that sends Gri after Beuz |
| 1-3 | Gri | *"Halte-là, monsieur Beuz !"*: Gri starts the chase, convinced by La Blondasse's fake proof |
| 1-4 | Gri (+ La Blondasse hidden) | Gri sets a roadblock; La Blondasse snickers behind a wall |
| 1-5 | Gri (boss) | Confrontation in the campus courtyard; La Blondasse watches, mocking |
| 2-x | Alex | Alex "réorganise" the hospital to cover Camille's trail; Jojo welcomes Beuz and warns him about his wife |
| 3-x | Ana | Ana deploys a wave of Bugs in the bank's systems; Pierre apologises for her |
| 4-x | La Blondasse | Final taunts from his tower; Gri returns to help Beuz |
| Side x-A/x-B | World antagonist or ally | Short gag tied to the quest (e.g., Math's badge, Fredo's diagram) |
| Ending | La Blondasse, Camille, cast | After 4-5: Camille freed, apologies, wedding reprise |

### 8.6 Level design rules

- Introduce each new mechanic in a **safe** moment, then a **practice** room, then a
  **test** room.
- Every stage is completable by a casual player; hidden stars / warp zones are the
  optional skill content.
- Stage length target: 60-100 s for a clean run; classic left-to-right flow with a few
  vertical sections.
- At least one secret or alternate route per stage.
- Levels are authored as typed `LevelDefinition` objects (tile grid as string rows +
  entity spawns + metadata), validated by a dev-only checker.

### 8.7 Checkpoints & pacing

- 1-3 checkpoints per stage, placed before/after major challenge sections.
- Restart from checkpoint is fast (< 2 s) to keep frustration low.

---

## 9. Game Flow & UI

### Scenes (Phaser)

1. **Boot** — pixel scaling config, texture generation, i18n wiring.
2. **Title** (welcome screen implemented v5.19, multicolor SMW-style logo v5.20) —
   per-letter multicolor logo, tagline *Sauvez le mariage*, all 10
   characters idle-animated on the campus lawn, classic menu (*Nouvelle partie /
   Continuer / Options / Crédits*), Options overlay (*Plein écran*, *Secousse d’écran*,
   *Volume*), scrolling film-style Crédits overlay (mini title logo + graffiti
   tagline, author Fredo, all 10 characters with sprites/names/roles), footer hints.
   *Nouvelle partie* plays the 1-1 opening cutscene (`CutsceneScene`) then enters the
   test room (stage 1-1 placeholder); *Continuer* skips the cutscene and goes straight
   to the test room.
3. **World Map** — branching graph of nodes (main stages, boss, side quests, hubs, bonus,
   warp), solid/dashed/dotted paths, best rank & stars per node, Beuz avatar walking the
   paths, node info panel (*Quête principale* / *Quête annexe*, antagonist, rewards),
   map tabs: *Carte / Quêtes / Options*.
4. **Cutscene** — in-engine story animation played before every stage (and for boss
   defeats/ending), dialogue box with typewriter text in French, skippable.
5. **Stage (LevelScene)** — loads a `LevelDefinition` for the selected node, runs
   systems, resolves quest progress/rewards on completion.
6. **HUD** — overlay: credits, lives, timer, power state, stars, quest objective tag
   when a side quest is active.
7. **Pause** — *Reprendre / Recommencer / Quitter*, control hints.
8. **Results** — *Niveau terminé !*, score breakdown, rank stamp, stars, quest updates
   (*Quête annexe terminée !*), newly unlocked paths.
9. **Ending** — after 4-5: rescue of Camille, apologies, wedding reprise, credits.
10. **Bonus lab** — bonus stages and Pierre's power-up room.

### Flow

```
Title -> Map(1) -> [1-1] -> Cutscene(1-1 opening) -> Stage 1-1 -> Results -> Map
   Map -> pick node -> Cutscene(node antagonist) -> Stage -> Results -> Map
                              ^                       |
                              +----- Pause (restart / quit to map)
   Map(main path) -> Boss stage -> Cutscene (boss down) -> next world's Map
   Boss 4-5 -> Cutscene (final) -> Ending -> Title
```

Every stage entry follows the same rule: **node selected -> cutscene with the stage's
antagonist -> stage**. The 1-1 opening is the special wedding-kidnapping scene.

### Saving

- `localStorage` JSON (`super-beuz-prof-save-v1`): per-node completion, best score, rank,
  stars; quest status & counters; unlocked nodes/paths; current world; companion flags
  (e.g. Gri's help); settings (audio volumes, screen-shake toggle). No full-game over:
  progress is never lost.
- Implemented so far (v5.19, `systems/SaveSystem.ts`): versioned `SaveData` with
  `started` and `settings { volume 0–100, screenShake }`; parser sanitizes/clamps
  partial or corrupt data and storage failures are swallowed. Future fields (nodes,
  quests, stars) will be added to the same versioned record.

---

## 10. Art Direction — Procedural Pixel Art

No image files are shipped; every sprite is generated at runtime into Phaser textures.

### Approach

- Author sprites as **string pixel maps** (arrays of strings, one char per pixel, with
  a palette map char -> hex color). A pure rasterizer draws them onto `CanvasTexture`s
  with nearest-neighbor scaling (implemented: `src/art/pixelMap.ts`,
  `src/art/textures.ts`, sprites in `src/art/sprites/beuz.ts` + `cast.ts`).
- Logical tile size **24x24 px**; virtual resolution **384x216** (16:9, 16x9 tiles),
  scaled up with `pixelArt: true`, `roundPixels: true` (confirmed v5.1).
- Three body classes, 24 px wide, cute chibi proportions (owner feedback v5.2:
  tall characters were too tall; heads enlarged, legs shortened, colors brightened):
  **normal** 24x28, **wide** 24x28 (fuller body for Fredo and Ana), **tall** 24x34
  (Beuz, Pierre). **La Blondasse uses a wider 32x36 canvas** (v5.3) to fit his Viking
  helmet horns, fur mantle and cape; `CHARACTERS[].size` declares each sprite's exact
  dimensions. Feet on the bottom row; row 0 stays transparent so the breathing frame can
  shift the upper body down 1 px while the feet stay planted.
- **SVG source pipeline (v5.5)**: each character has **two masters** in
  `art-src/characters/`: `<id>.svg` (front "face" view) and `<id>-side.svg` (profile
  facing right). Masters are 10× logical resolution, pixel-aligned shapes, shared
  palette hexes, plus `data-id`, `data-pixel-width`, `data-pixel-height`. Run
  `npm run art:build` (Node script using `sharp`) to rasterize at high resolution,
  downsample each target pixel by majority vote onto the palette and emit
  `src/art/sprites/generated/<id>.ts`. Edit an SVG and re-run the script to regenerate.
  Animation poses use `data-pose` groups + `data-frames="frame=pose;..."` (the script
  injects `<style>g[data-pose]{display:none}g[data-pose="X"]{display:inline}</style>`
  per variant). In profile masters the same pose value is used by two groups: legs
  (placed before the torso so the hem overlaps them) and the swinging near arm (placed
  after the head, on top).

### Character sprite specs

| Character | Class | Silhouette keys | Palette keys |
|-----------|-------|-----------------|--------------|
| Professeur Beuz | Tall | Round glasses, black beard, almost bald, long white blouse | White blouse, skin, black hair/beard, dark trousers, brown shoes |
| Math | Normal | Round glasses, black curly hair, black beard, casual IT outfit (hoodie/tee + jeans) | Charcoal/blue hoodie, jeans blue |
| Camille | Normal | Long black hair, white doctor blouse, stethoscope accent | White, black hair, skin, teal accent |
| Jojo | Normal | Chestnut hair + beard, serious suit and tie | Dark navy suit, chestnut hair, white shirt |
| Fredo | Normal-wide | Bald, white beard, round belly, jeans + black "nerd" T-shirt | White beard, black T-shirt, jeans blue |
| Pierre | Tall | Grey hair, no beard, blue scientific blouse | Grey hair, light blue blouse, dark trousers |
| Gri | Normal | Brown hair, no beard, gendarmerie blue uniform + kepi | Gendarme blue, gold buttons, black kepi |
| Alex | Normal | Rounded black curly hair, freckles, tanned skin, business blazer | Tanned skin, black hair, burgundy/plum blazer |
| Ana | Normal-wide | Long chestnut hair, hoodie with green "code" motif | Chestnut hair, dark hoodie, terminal-green accent |
| La Blondasse (32x36, SVG) | Tall Viking | Horned iron helmet + gold rim, long blonde hair, braided blonde beard + gold ring, fur mantle, violet gold-trimmed tunic, belt, fur-top boots, magenta cape, big grin | Blonde/gold hair, iron, bone/cream horns, cream fur, violet tunic, gold, magenta cape |

### Palette

A curated master palette of 50 tones (`src/config/palette.ts`; shown with swatches on
`/preview`) keeps the look cohesive and bright: chalk whites, iron and horn/bone tones,
fur tones, warm skin/tan tones,
black/charcoal, navy and jeans blues, bright blue hoodie (Math), indigo hoodie (Ana),
black tee (Fredo), gendarmerie blue, plum blazer (Alex), violet coat (La Blondasse),
chestnut/brown/blonde/grey hair, gold, magenta tie, terminal green, scientific blue,
teal accent and lens glass. Environment theming comes from the backdrop layer (§10
"Backdrops"), so character palettes stay constant and pop on every background.

### Backdrops (implemented v5.2, `src/art/backdrops.ts`)

Backgrounds are **light and environment-themed** so dark features (Beuz's beard,
glasses, outlines) always read clearly. Each theme generates two canvas textures at
Boot: a fixed layer (384x216: sky for outdoors, back wall for interiors) and a 768 px
wide far layer (scrollFactor 0.35 for parallax: skyline/ground outdoors, furniture and
equipment indoors), drawn procedurally with pixel shapes, deterministic RNG and
pixel-circle helpers. All **14 themes (9 outdoor + 5 interior)** are implemented and
previewed on `/preview`; the test room cycles them with the `B` key.

| Theme | Backdrop | Used by |
|-------|----------|---------|
| `campus` (outdoor) | Blue sky, sun, clouds; cream school buildings, clock tower with bell roof and flag, terracotta roofs, trees, lawn | Title + test room default; World 1 exteriors (M2) |
| `city` (outdoor) | Warm evening sky, low sun; pastel skyline with lit windows, antennas | World 1 city stages / transitions (M2) |
| `hospital` (outdoor) | Soft teal sky; white hospital blocks with teal stripes, red cross sign, trees | CHU de Nantes — Jojo/Yannick stage (M2) |
| `bank` (outdoor) | Light blue sky; glass towers with gold mullions + classical bank facade with columns and gold pediment | World 3 exteriors (M2) |
| `tower` (outdoor) | Peach-lavender dusk; violet castle with spire, battlements, gold windows, magenta banners, hills | World 4 exteriors (M2) |
| `amphi` (interior) | Cream wall + wood beams, green chalkboard with chalk doodles, wall clock, door, poster, chalk tray; tiered wooden benches with desks/notebooks and a stair aisle (parallax) | World 1 interiors — lecture theatre (M2) |
| `bloc` (interior) | Mint tiled walls + teal band, X-ray viewer, red cross sign, schedule board, ceiling lights; two surgical stations (lamp, operating table with blue drape, IV stand, monitor cart), anesthesia machine, instrument tray (parallax) | World 2 interiors — operating room (M2) |
| `datacenter` (interior) | Light steel-blue room, glass partition with pale racks, ceiling cable trays + light bars, raised-floor grid; row of server racks with blade rows and colored LEDs, cable tray (parallax) | World 3 interiors — bank datacenter (M2) |
| `trone` (interior) | Lavender stone-block walls, round dusk window with stars and mullions, torches, stone pillars with gold bands; magenta carpet, dais, horned throne with gold frame and emblem, banners, braziers (parallax) | World 4 interiors — La Blondasse's throne room (M2) |
| `highway` (outdoor, v5.36) | Blue sky; green hills/fields, farmhouse, trees, guardrail, 3-lane road with dashed lines + cars, "AÉROPORT LYON ↑" gantry, "A6 LYON" sign, péage toll plaza with barriers | Bourg-en-Bresse → Lyon airport |
| `airport` (outdoor, v5.36) | Lyon airport: white bird-wing roof terminal with glass facade + "AÉROPORT LYON", sign totem, control tower, parked airliner, distant take-off plane, windsock, yellow taxiways, carts | Airport stage (boss Ana) |
| `gare` (outdoor, v5.36) | Gare de Lyon: clock tower, arched facade, platform canopy, departures board, bench + suitcase, "NANTES" sign, TGV on the right, tracks | Paris → Nantes |
| `castel` (outdoor, v5.36) | Château de Châteaubriant: crenellated walls, round towers with slate roofs + flags, keep with banners, gatehouse + portcullis, moat + drawbridge, hedges/lawn | Châteaubriant castle stage |
| `wc` (interior, v5.36) | Tiled restroom: mirrors/sinks/dryer, "WC" sign, wet-floor sign, mop & bucket, cubicles; centerpiece "LE TRÔNE" — crowned giant WC bowl on red-carpeted dais with curtains and gold frame | Châteaubriant final — La Blondasse's "trône" |

### Animation

- **Face idle (all 10 characters)**: 2-frame front-facing "face" idle at 2.5 fps
  (`<id>-idle`), used **only at rest**: base frame + breathing frame produced by
  `breatheFrame`. Characters are never static when standing still.
- **Beuz** (implemented, side-view for movement since v5.5): `beuz-idle` = face view
  at rest; `beuz-walk` (4 frames, 9 fps), `beuz-run` (4 frames, 13 fps), `beuz-jump`,
  `beuz-fall` = profile (facing right, sprite flipped for left); landing/jump squash
  via scale tween. Still planned for M2+: hurt, crouch/slide, fire (Craie enflammée),
  victory poses, power-state visuals.
- **Other characters** (implemented, side views since v5.5): each has `<id>-idle`
  (face, rest), `<id>-side-idle` (profile, 2 frames) and `<id>-walk` (4-frame profile
  walk cycle at 9 fps with arm swing: stride-a / passing / stride-b / passing) — ready
  for walking NPCs. Planned for M2+: talk/emote frames for cutscenes; enemy cycles.
- **Cutscene extras** (planned): Camille in a wedding dress + veil (1-1 and ending);
  Beuz with bow tie/boutonnière (1-1, ending); antagonist poses for cutscenes (taunt,
  laugh, grab, show Gantt chart, flee). World map avatar uses Beuz's walk cycle.
- **Cutscene backdrops** (procedural, 384x216, flat-color pixel scenes): wedding hall,
  campus amphitheatre, hospital corridor, meeting room, datacenter, Château Agile
  throne room. Reuse world tile palettes so they stay cheap to produce.
- **Tiles**: autotiled edges via `tileVariants.ts`; 2-frame animations for liquids,
  LEDs, candles and fans.
- **Juice**: squash-and-stretch, dust puffs on land, particles on collect, brief screen
  shake on damage/block break, score popups.

---

## 11. Audio (later phase)

- **SFX**: synthesized with Web Audio (oscillators / noise buffers): jump chirp, stomp
  thud, credit pip, power-up fanfare, hurt buzz, block break, boss hit. Zero assets.
- **Music**: simple procedural chiptune loop via Web Audio scheduler (per-world
  tempo/key); mute controls in pause/settings.

---

## 12. Technical Architecture

### Stack

- **Vite 8** (vanilla-ts template) for dev server and build.
- **TypeScript 7** strict mode (`npm run typecheck`).
- **Phaser 3.90.0** (pinned latest Phaser 3) with **Arcade Physics**.
- No UI framework; menus and HUD are Phaser scenes; `/preview` is a plain-DOM dev page.
- **Vitest 5** for pure-logic unit tests (`npm test`): pixel-map validation, movement
  math, level grid, animation/sprite consistency (face + profile sprites, walk cycles,
  backdrop themes; 36 tests passing at v5.6).
- **sharp** (devDependency) for the offline art pipeline: `npm run art:build` converts
  `art-src/characters/*.svg` into palette-quantized pixel maps in
  `src/art/sprites/generated/`.

### Source layout (implemented = [x], planned = [ ])

```
src/
  main.ts                 # [x] routes to game or /preview, Phaser.Game config
  config/
    constants.ts          # [x] sizes (TILE 24, 384x216), player tuning, colors
    palette.ts            # [x] master palette + French tone labels
  i18n/
    fr.ts                 # [x] all player-facing strings (French)
  art/
    pixelMap.ts           # [x] PixelMap type, validate/flip/replace/compose/draw helpers
    textures.ts           # [x] generates character canvas textures at Boot
    tiles.ts              # [x] test-room tile textures (chalkboard solid, wood one-way)
    backdrops.ts          # [x] 14 themed light backdrops (9 outdoor + 5 interior; sky/wall + 768px parallax far layer)
    cutsceneArt.ts        # [x] wedding-hall cutscene backdrop `bg-mariage`
    animations.ts         # [x] ALL_ANIMS: Beuz anims + NPC idle/walk anims + camille-wedding-idle
    titleArt.ts           # [x] title screen ground/bushes/flowers/petals + graffiti tagline textures
    tilesets.ts           # [x] level tileset textures (ground, bricks, ? blocks, spikes, goal; M2 WIP, not wired yet)
    tileVariants.ts       # [ ] procedural autotile/variant generation (M2)
    sprites/
      beuz.ts             # [x] assembles BEUZ_FRAMES: face idle + profile frames (+breathing)
      generated/
        beuz.ts           # [x] face idle from beuz.svg (24x34)
        beuz-side.ts      # [x] 11 profile frames (idle/walk/run/jump/fall) from beuz-side.svg
        math.ts ... ana.ts, pierre.ts, blondasse.ts        # [x] face bases
        math-side.ts ... ana-side.ts, pierre-side.ts, blondasse-side.ts  # [x] profile idle + walk (5 frames each)
      index.ts            # [x] CHARACTERS metadata (+size) + SPRITES registry (face/side idle 0/1, side walk)
      cutscene.ts         # [x] cutscene props: prop-gantt, prop-note, prop-preuve
      items.ts            # [x] item / bug pixel maps (M2 WIP, not wired yet)
      enemies.ts ui.ts    # [ ] (M2+)
  ui/
    panels.ts             # [x] pixel panel + ribbon graphics helpers
    titleLayout.ts        # [x] title cast lineup (pure, tested)
    menuModel.ts          # [x] menu navigation (skips disabled, wraps; pure, tested)
    widgets.ts            # [ ] counters, rank stamp, dialogue box (M2)
  preview/
    preview.ts  preview.css  # [x] /preview review page (sprites, animations, palette)
  scenes/
    BootScene.ts          # [x] generates textures + animations
    TitleScene.ts         # [x] welcome screen: logo, cast lineup, menu, options, credits (/ #test skips title)
    CutsceneScene.ts      # [x] data-driven cutscene player + dialogue box (typewriter, portraits, skip)
    TestRoomScene.ts      # [x] movement prototype room + debug overlay
    WorldMapScene.ts  LevelScene.ts  HudScene.ts
    PauseScene.ts  ResultsScene.ts                 # [ ] (M2)
  cutscenes/
    types.ts              # [x] typed cutscene step union + script interface
    index.ts              # [x] registry getCutscene (opening-1-1)
    world1.ts             # [x] OPENING_1_1 "Le mariage interrompu" script
    CutscenePlayer.ts     # (step player lives in CutsceneScene for now)
  entities/
    Player.ts             # [x] Arcade sprite + movement/coyote/buffer/jump/anim logic
    Npc.ts  Enemy.ts  enemies/*.ts  Boss.ts  bosses/*.ts  Projectile.ts  Pickup.ts  # [ ]
  systems/
    movementMath.ts       # [x] pure movement functions (approach, horizontal vel, jump cut, gravity)
    PowerStateSystem.ts   # [ ] Beuz / Super Beuz / Craie enflammée
    CombatSystem.ts       # [ ] stomp/throw/damage resolution
    CollectibleSystem.ts  # [ ] credits, stars, score
    LevelLoader.ts        # [ ] LevelDefinition -> tilemap, objects, colliders
    SaveSystem.ts         # [x] localStorage save (started + settings), sanitizing parser, never throws
    AudioSystem.ts        # [ ] procedural sfx (later)
  worldmap/               # [ ] types, world1Map..world4Map (M2)
  cutscenes/              # [ ] types, CutscenePlayer, world1Scenes..world4Scenes (M2)
  quests/                 # [ ] types, quests definitions (M2)
  levels/
    testRoom.ts           # [x] 60x9 test room grid (solid, one-way, pit)
    types.ts  world1.ts ... world4.ts   # [ ] (M2)
tests/
  sprites.test.ts  pixelMap.test.ts  movementMath.test.ts  levelAndAnims.test.ts  # [x]
  saveSystem.test.ts  titleScreen.test.ts   # [x] SaveSystem, title lineup, menu navigation
  cutscene.test.ts      # [x] opening script references, actor lifecycle, speakers, wedding art
art-src/
  characters/
    beuz.svg  ... blondasse.svg          # [x] face (front, rest) SVG masters, 10 files
    beuz-side.svg                        # [x] profile master, 11 pose variants
    math-side.svg ... blondasse-side.svg # [x] profile masters, idle + walk poses, 9 files
scripts/
  build-art.mjs           # [x] SVG -> palette-quantized pixel maps (`npm run art:build`)
```

### Key technical decisions

- **Physics** (implemented): Arcade Physics on the Player body; world gravity 0 and the
  Player sets its own gravity each frame (lighter while rising and holding jump, heavier
  when falling/released). Pure logic lives in `systems/movementMath.ts`; `entities/Player.ts`
  applies it with coyote time (100 ms), jump buffer (130 ms), variable jump cut
  (clamped to -180 px/s on early release), run/accel/friction, and facing flip.
  One-way platforms = static bodies with `checkCollision.down/left/right = false`.
  Implemented tuning (`config/constants.ts`): walk 110, run 190, ground accel 1200,
  ground friction 1400, air accel 800, air drag 250, jump 470, rise gravity 1400
  (apex ~79 px, clears 3 tiles), fall gravity 2100, max fall 650, jump cut 180.
  Physics body for Beuz: 14x28 px, offset (5, 6) in the 24x34 frame.
- **Welcome screen / title** (implemented v5.19): `TitleScene` is fixed-camera at
  384x216. Layering: `bg-campus-sky` (-20), `bg-campus-far` (-15, tweened x 0 → −384
  over 52 s, yoyo), tinted petals (5, `title-petal` 3x3 cross), `title-ground` (8,
  384x48 with the grass surface at y=184), contact shadows (9), 10 cast sprites (10,
  idle anims, centre-out pop-in), per-letter multicolor logo + graffiti tagline
  texture (15), menu panel
  (20), footer bar (25), modal overlay (30). Menu: 160x72 pixel panel at (112,76), four
  15 px rows; a gold highlight bar + pixel triangle cursor follow the selection
  (disabled *Continuer* is skipped with `moveMenuSelection`). Options overlay: 244x124
  at (70,40), rows *Plein écran / Secousse d’écran / Volume / Retour*, `<`/`>` arrows
   drawn as text, ←/→ or clicking the row halves adjusts, Échap closes. Crédits overlay
  (v5.25): 296x184 at (44,16), masked scrolling roll (26 px/s, looping) with the mini
  multicolor title logo, the title-screen graffiti tagline, author Fredo, all 10
  characters as 2x animated sprites with name + role, tech/thanks sections. Input:
  ↑↓ move, Entrée/Espace confirm, Échap/Retour arrière back,
  ZQSD and WASD mirrors; mouse hover selects, click activates. `startRun()` marks the
  save, fades out 200 ms and starts `TestRoomScene`; `/#test` still jumps straight to
  the test room (Échap clears the hash before returning to the title).
- **SaveSystem** (implemented v5.19): `SAVE_KEY = 'super-beuz-prof-save-v1'`,
  `SAVE_VERSION = 1`, `VOLUME_STEP = 10`. Pure helpers: `createDefaultSave`,
  `parseSave` (JSON parse + per-field sanitize: `started === true`, volume rounded to
  steps and clamped 0..100, booleans type-checked), `loadSave`/`writeSave` (accept a
  `StorageLike`, default `localStorage`, all throws swallowed), `hasProgress`,
  `markStarted`, `updateSettings`, `adjustVolume`. Defaults: volume 80, screen shake on.
- **Test room**: `levels/testRoom.ts` is a 60x9 string grid (`#` solid, `=` one-way,
  `.` empty) built into static images; falling below the room respawns at the start.
  It uses the `campus` backdrop: sky image fixed to the camera + far layer with
  `scrollFactor(0.35, 0)`; tiles are chalkboard-green blocks and warm wood planks.
- **Backdrops** (`art/backdrops.ts`): `generateBackdropTextures(scene)` creates
  `bg-<theme>-sky` (384x216) and `bg-<theme>-far` (768x216) for all 5 themes at Boot,
  using the same drawing functions as `drawBackdropPreview(canvas, theme)` on `/preview`.
- **Collision layers**: tilemap layers `ground`, `oneway`, `hazards`, `decor`; object
  layer `entities`. Entities collide only with solid layers; overlap sensors for
  hazards/pickups.
- **Level data**: typed `LevelDefinition` (string-row tile grid, entity spawns,
  metadata: name, par time, par score, stars). Dev-only validator checks spawn, goal
  and basic reachability.
- **World map & quests**: `WorldMapDefinition` = nodes + edges + optional edge
  conditions (`stars >= n`, `questDone(id)`, `ally(id)`). `QuestSystem` evaluates
  conditions from saved state, marks nodes available/completed, grants rewards once.
  Validator checks: 1-1 reachable, boss reachable on the main path, every side node
  reachable, no orphan edges.
- **Cutscenes**: data-driven `CutsceneScript` (array of steps) executed by a single
  `CutscenePlayer` inside `CutsceneScene`, using the same sprites/animations as the
  game plus cutscene-only poses/backdrops. Every stage node references a script id;
  the script is started before `LevelScene`. Skippable at any time; skipping ends the
  script cleanly. French dialogue keys live in `i18n/fr.ts`.
- **Scene handoff**: map -> (cutscene) -> stage -> results -> map, with data passed via
  a small `RunContext` (selected node id, quest id, retry flags) rather than globals.
- **State**: per-scene light state; persistent data (best scores, unlocks, settings)
  in `SaveSystem`; no heavy state library.
- **Performance**: object pools for projectiles, particles and popups; textures
  generated once at Boot; 60 fps target.
- **Testing**: Vitest for pure functions (scoring, save, validation, movement math);
  debug overlay toggled by key (hitboxes, fps, coordinates).
- **Scaling** (implemented): `Phaser.Scale.FIT` + `CENTER_BOTH`; virtual **384x216**,
  `pixelArt: true`, `roundPixels: true`; 24 px tiles.
- **Localization** (implemented): typed string keys from `i18n/fr.ts`; no hard-coded
  visible strings. Current UI uses system fonts (Georgia for the title, Verdana for
  body, monospace for debug), which already cover French accents. A dedicated pixel
  font remains an optional polish item.
- **Dev routing**: `/` starts the game on the welcome screen; `/preview` renders the
  art review page (plain DOM, no Phaser); `/#test` jumps straight into the test room
  (Échap there clears the hash and returns to the title).
- **Controls** (implemented for AZERTY + QWERTY): move = arrows / A,Q,D (WASD/ZQSD),
  jump = Space / Z / W / Up, run = Shift, debug overlay = F3, respawn = R, back to
  title = Esc, cycle backdrop (test room) = B.

### Risks / resolved / open technical points

- ~~Phaser 3 vs 4~~ -> resolved: **Phaser 3.90.0** (latest Phaser 3; Phaser 4.3 exists
  but 3.x has the mature Arcade Physics API targeted by this design).
- ~~Tile size 16 vs 24~~ -> resolved by owner: **24 px tiles, 384x216** (clearer faces
  and outfits; screenshots validated in Edge headless).
- Level authoring: typed builder vs Tiled JSON — leaning typed builder (in use for the
  test room).
- Font: system fonts work; a pixel font with full French accents is optional polish.
- Feel tuning constants (jump/coyote/buffer/friction) need real playtesting feedback —
  all values are in `config/constants.ts` and covered by unit tests.

---

## 13. Production Order & Milestones

**Order confirmed by the owner: characters first, world second.**

### Phase 0 — Design (done, v5 locked)
- Character bible, story, worlds, power-ups, bosses, enemy equivalents, branching map,
  pre-stage cutscenes and the 1-1 wedding prologue are confirmed (§3, §6–§8).
  Outfits not specified by the owner remain art defaults (§10).

### M0 — Skeleton (done, v5.1)
- Vite 8 + TypeScript strict + Phaser 3.90.0 + Vitest 5; Boot/Title/TestRoom scenes;
  pixel-map pipeline, `i18n/fr.ts`, debug overlay (F3), `/preview` dev page, tests.
- Confirmed during kickoff: 24 px tiles at 384x216, preview page for art review,
  French text drafted by the assistant for owner review.

### M1 — Characters first (done for the idle/animation pass, v5.1)
- [x] **Prof. Beuz**: idle (2), walk (4), run (4), jump, fall frames + Phaser anims.
- [x] **Cast**: idle sprites for Math, Camille, Jojo, Fredo, Pierre, Gri, Alex, Ana,
      La Blondasse; metadata and palette on `/preview`.
- [x] **Movement prototype** in the test room with real Beuz sprites (forgiving
      defaults, unit-tested math), debug hitboxes, squash & stretch.
- [x] **Owner art feedback pass (v5.2)**: light environment-themed backdrops (5 themes,
      sky + parallax far layer) so beard/glasses stay readable; cute proportions (tall
      24x34, normal/wide 24x28, bigger heads, brighter palette); 2-frame idle animation
      for all 10 characters.
- [x] **SVG → pixel pipeline + Viking La Blondasse (v5.3)**: `art-src/` SVG masters,
      `npm run art:build` (sharp, majority-vote downsampling onto the palette), generated
      pixel map, SVG-vs-pixel comparison on `/preview`; La Blondasse redrawn as a Viking
      on a 32x36 canvas (+6 palette tones for iron, horn and fur).
- [x] **All 10 characters migrated to SVG masters (v5.4)**: Beuz SVG includes 11
      animation pose variants (`data-frames`); NPCs redrawn in flat no-outline chunky
      style; `/preview` shows SVG ↔ pixel side by side for every character.
- [x] **Face + profile views for all characters (v5.5)**: face idle used only at rest;
      Beuz walk/run/jump/fall are profile sprites; all NPCs have profile idle + 4-frame
      profile walk with arm swing; `/preview` shows PNJ animations and face+profile SVG
      comparison cards.
- [x] **Interior backdrops (v5.6)**: Amphi, Bloc opératoire, Centre de données, Salle du
      trône added (9 themes total); `B` cycles backdrops in the test room; front Beuz
      legs restored; left-facing movement verified in-engine (sprite `flipX`).
- [ ] Remaining M1 polish after owner review: iterate on SVG art from owner feedback;
      hurt/victory poses, power-state visuals, enemy sprites (Bug, Troll, Pare-feu,
      bosses) — can be done at the start of M2 or in a follow-up M1 pass.
- Goal: every character reads clearly and Beuz feels right before any world art.

### M2 — World second
- [x] **Welcome screen & classic menu (v5.19)**: full-cast animated title scene,
      *Nouvelle partie / Continuer / Options / Crédits*, options overlay (fullscreen,
      screen shake, volume), credits overlay, `SaveSystem` (started + settings),
      pure lineup/menu/save helpers with tests.
- [x] **SMW-style welcome logo (v5.20)**: multicolor per-letter lettering with dark
      outline, 3D shadow, wave baseline and bobbing; subtitle *Sauvez le mariage*.
- [x] **Opening cutscene (v5.26)**: data-driven `CutsceneScene` + typed steps,
      `opening-1-1` "Le mariage interrompu" (wedding, Gantt chart, kidnapping, note,
      Gri's fake evidence, Beuz runs), wedding Camille sprite, props, wedding-hall
      backdrop, dialogue box with portraits/typewriter; *Nouvelle partie* plays it.
- [x] **Real-France campaign map**: Natural Earth France map, five real cities
      (Bourg-en-Bresse, Lyon, Paris, Nantes, Châteaubriant) with real coordinates and
      city zoom, 12 playable acts + ending, save-backed `completedStages` progression.
- [x] **Playable levels for all 12 acts (v6.0)**: procedural `src/levels/*`
      (`builder.ts`, `stages.ts`, `validate.ts`), per-theme colorful tilesets
      (`art/levelTiles.ts`, 13 palettes + archive), `LevelScene` with camera,
      physics, HUD, start banner, prompt/toast:
      - **Enemies**: 3 small IT stompables — Bug (patrol), Troll (patrol + periodic
        hop), Popup (bouncing hop); defeated by stomp (player bounce), note shot or
        star; 100/200/150 pts; squashed frame + fade.
      - **Power loop (v6.1 sizes)**: Beuz starts **tiny** (scale 0.65, hitbox
        9.1×18.2) → Super Beuz (Coffee, grows to his **designed/normal size**:
        scale 1, hitbox 14×28) → Note de musique (Note, designed size + `X` note
        projectile; max 2 live, bounces, 1.8 s); hit downgrades notes → super →
        tiny → loses a life; Star = 8 s invincibility (tinted, kills on contact);
        RTT = +1 life; 50 copies/cours = +1 life. Grown size is the reference
        worst-case hitbox for all level geometry and reachability checks.
      - **Blocks**: `?` terminal blocks give collectibles; C/N/S/R give Coffee/Note/
        Star/RTT; bricks bump when small and break when tall/star (+50); used/broken
        states persist across hidden-room trips.
      - **Sky climbs (v6.5)**: bank/campus/amphi/chu/city (1 climb) and castel (2) hide
        zig-zag platform ladders up to row 4 with a Star or RTT bonus pickup (+500)
        plus stacked copies/cours; validated reachable with the grown hitbox and
        reserved against later obstacle placement.
      - **Collectibles (v6.2 heights)**: student copies + lecture materials replace
        coins (10 pts each); USB keys (`u`) are a separate pickup. Ground items sit
        at foot level (row g-1) so even tiny Beuz collects them by walking; only
        items on platforms, over pits/traps, or the upper item of a vertical stack
        of two may require a jump. Enforced by `validateLevel` for every level and
        sublevel (ground items also require grown standing headroom, so no item is
        hidden under a low platform).
      - **Hidden archives**: USB computers (`1`/`2`) consume a key to enter a hidden
        sublevel; decoy computers (`w`, closed flap) answer "Pas de port USB…";
        **two exit computers (`X`)** sit at the real left/right edges of each hidden
        room (entrance col 1 + far end col width−2); either returns to the main level
        at the saved spot. Sublevels use the
        archive tileset + datacenter backdrop, have their own 120 s timer, and always
        contain R/C/S/N reward blocks + collectibles. Main timer pauses in sublevels;
        `activeRun` (lives, score, copies/cours, keys, power, invincibility/hurt
        timers, collected/used/broken sets, return point) persists across rooms.
      - **Placement & playability (v6.1)**: computers reserve a 5-column × 6-row
        solid-free air box on flat ground (±2 cols) so tiny, grown and powered Beuz can
        always approach and jump over/onto them; keys get a clean 1-column pickup shaft
        (5 rows); platforms/blocks/spikes require flat ground with margins, platform
        landing headroom (2 free tiles), no platform near ground steps/pits, and a
        5-row solid-free jump box above spikes; sublevel reward blocks sit at rows 4/5
        in unique columns with no platform in their column. `validateLevel` +
        `src/levels/reachability.ts` BFS (grown hitbox, jump height, headroom) verify
        goal, every computer, every key, every reward block, and sublevel exits are
        reachable for all 12 levels and all hidden rooms.
      - **Flow**: goal flag → +500, saves `completedStages`, returns to map focused on
        the stage; Esc abandons without completing; 0 lives or timer runs out → lose
        life / back to map without completion; respawn resets timer & power.
      - **Layout**: 12 distinct stage configs (186–210 cols × 14 rows, seeds
        1101–12121, styles bridges/towers/stairs/floating/mixed/hills, varied enemy
        weights, 1–2 sublevels, 1–2 decoys); every level has C/N/S/R reward blocks,
        pits, platforms, spikes, 10–14 enemies and 25+ collectibles; validated by
        tests.
      - **Boss fights (v6.3)**: dedicated arena at the end of each boss act (airport =
        Ana, bloc = Alex, city = Yannick, wc = La Blondasse), 4 distinct powers and
        patterns (`Boss` controller + `bossRules.ts` + `bossSprites.ts`), boss HUD,
        arena camera/wall, vulnerable windows, HP phases for La Blondasse, boss
        checkpoint/retry on death, Coffee drop on fight start, Star rescue in final
        phase, goal locked until defeat. See the v6.3 notes at the top of this document.
      - **Scenario cutscenes (v6.4)**: 12 stage intros, 4 boss victory outros and the
        final wedding ending wired through `WorldMapScene` → `CutsceneScene` →
        `LevelScene` (with `nextSceneData`) and boss defeat → outro → level; scenic
        sky+far backdrops, Yannick villain colour, wedding Camille portrait only in
        opening/ending. See the v6.4 notes at the top.
- [ ] Optional results/pause screens, extra side-stage cutscenes not in the scenario,
      `CutscenePlayer` extraction for reuse, optional extra power-ups from backlog
      (Ventirad slow-fall, Ctrl+Z shield, Overclock speed).
- [ ] Audio (music + SFX cues for cutscenes/bosses), full French playtest, production
      polish.

### M3 — Worlds 2–4, quests & scenes
- Hospital world (Alex), bank world (Ana), final tower (La Blondasse), helpers,
  warp zones, bonus stages, sub-quest chains and their cutscenes.

### M4 — Polish & ship
- Audio (procedural SFX + music), rank/difficulty tuning for forgiving indie,
  juice/particles pass, accessibility (screen-shake toggle), full French playtest,
  production build.

Each milestone ends with a playable build; tuning lives in `config/constants.ts`.

---

## 14. Decisions Log

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | 2D platformer, new take on Super Mario Bros | Owner description (v3) |
| 2 | Phaser 3 (Arcade Physics) | Owner choice; mature platformer tooling |
| 3 | Procedural pixel art via pixel-map strings | No asset pipeline; versionable, cohesive |
| 4 | ~~320x180 virtual resolution, 16px tiles~~ -> superseded by #20 | Initial default; replaced during kickoff |
| 5 | Typed in-code level definitions | Zero external tooling; simple to validate |
| 6 | Forgiving indie difficulty | Owner decision (v2) |
| 7 | French for all in-game text | Owner decision (v2) |
| 8 | Characters designed first, world second | Owner decision (v2) |
| 9 | Cast of 10 named characters per owner description | Owner description (v3); recorded in §17 |
| 10 | 4 worlds x 5 stages + 2 bonus | Confirmed v4; adapts SMB arc to the 4 antagonists |
| 11 | SMB-style power states, items and bestiary | Confirmed v4; "new take on Super Mario Bros" |
| 12 | Story: La Blondasse abducts Camille, tricks Gri, allied with Alex & Ana | Confirmed v4 |
| 13 | Worlds: Centrale Nantes -> Saint-Nazaire/CHU hospital -> Société Générale -> CH de Châteaubriant | Confirmed v4 |
| 14 | Math is an NPC only, not playable | Confirmed v4 |
| 15 | Classic SMB rules: timer, 3 lives, 100 credits = 1 extra life | Confirmed v4 |
| 16 | Fredo: Portuguese origin; jeans + black "nerd" T-shirt | Owner clarification (v4) |
| 17 | World map between stages has branches: main quest + optional sub quests | Owner requirement (v5) |
| 18 | Short story animation with the stage's antagonist before every stage | Owner requirement (v5) |
| 19 | Stage 1-1 is the special prologue: La Blondasse kidnaps Camille right before the wedding | Owner requirement (v5) |
| 20 | 24 px tiles, 384x216 virtual resolution; normal/wide sprites 24x32, tall 24x40 | Owner choice at M1 kickoff (v5.1) |
| 21 | Phaser 3.90.0 pinned (latest Phaser 3) + Vitest 5 | Latest stable Phaser 3 with mature Arcade Physics |
| 22 | First implementation pass = M0 + full M1 (all 10 characters, animated Beuz, test room) | Owner choice (v5.1) |
| 23 | Art review through a browser preview page (`/preview`) | Owner choice (v5.1); checked with headless Edge screenshots |
| 24 | Assistant drafts French text in `i18n/fr.ts`; owner reviews | Owner choice (v5.1) |
| 25 | Lighter environment-themed backdrops: campus, city, hospital, bank, tower (sky + parallax far layer, procedural) | Owner feedback (v5.2): Beuz's beard and glasses were lost on the dark background |
| 26 | Cute chibi proportions: tall 24x34, normal/wide 24x28, bigger heads, shorter legs, brighter palette | Owner feedback (v5.2): Beuz was too tall versus the tiles |
| 27 | Every character has a looping 2-frame idle (breathing) animation | Owner feedback (v5.2): standing characters must feel alive |
| 28 | Art pipeline: high-res SVG masters in `art-src/characters/` rasterized + majority-downsampled onto the pixel palette by `npm run art:build` (sharp) | Owner idea (v5.3); SVG kept for review/promo, output stays crisp palette pixel art |
| 29 | La Blondasse redesigned as a Viking on a 32x36 canvas (horned helmet, braided beard, fur mantle, cape) | Owner feedback (v5.3): should look more like a Viking |
| 30 | SVG migration completed for all 10 characters (v5.4); hand-written pixel maps removed | Owner request to compare SVG vs pixel side by side and suggest improvements |
| 31 | SVG style: flat no-outline shapes, right-side shade panels, chunky features; poses via `data-pose` groups + `data-frames` | First pass with outline strokes was too heavy at 24×28; majority downsampling needs ≥1.5 px features |
| 32 | Face view only at rest; all movement uses profile (side) sprites facing right, flipped for left | Owner feedback (v5.5): Beuz looking at the camera while walking looked wrong |
| 33 | Every NPC gets profile idle + 4-frame profile walk (arm swing) so PNJ walks are ready for M2 | Owner request (v5.5): "same for all characters, nice PNJ walks" |
| 34 | Four interior backdrops added (amphi, bloc opératoire, datacenter, salle du trône); test room `B` key cycles all 9 themes | Owner request (v5.6): interiors of the main environments |
| 35 | Profile SVG masters layered as: back hair → face → hairline fringe / side locks → features; only leg + near-arm groups vary per pose | Owner feedback (v5.7): hair was hiding the face in several side views |
| 36 | Profile heads: hair is the head silhouette (full crown/back volume), face is a smaller front-right skin area (cx≈143, rx 46, ry 50) with fringe above the brow only | Owner feedback (v5.8): first fix left characters looking thin-haired |
| 37 | Pierre square face + squarish hair; Gri hair under kepi; Alex continuous fringe base; Ana natural bangs (bandana-like dark band removed) + cleaner profile | Owner review (v5.9) |
| 38 | All profile sprites use closed mouths (closed smile/smirk); Camille & Ana profiles get free-flowing hair (continuous back mass + merged swept fringe + loose front lock); Pierre hair rounded again, square shape only on face/cheek | Owner review (v5.10) |
| 39 | ~~Camille & Ana profile SVGs: two separate back locks + loose front lock~~ -> superseded by #40 | Owner review (v5.11); too busy |
| 40 | Camille & Ana profile hair kept plain: crown + smooth straight curtain behind the back (rounded bottom) + simple swept fringe; no separate locks/gaps/strands | Owner review (v5.12): simple, plain hair |
| 41 | Front curly hair (Math, Alex) uses a continuous fringe base shape under the curl circles | Owner review (v5.13): curl circles left skin gaps |
| 42 | Fredo: full white beard replaced by thin side beard strips on cheeks/jaw + a goatee (bouc) around the mouth | Owner request (v5.14) |
| 43 | Fredo wears a black borsalino hat (crown + charcoal band + wide brim), front and profile | Owner request (v5.15) |
| 44 | Fredo's T-shirt is plain black (the "IT" print was removed) | Owner request (v5.16) |
| 45 | Fredo's front side-beard strips follow the head-ellipse contour (arc, slightly outside) from cheeks to chin, joining the goatee — no skin below the beard | Owner request (v5.17/v5.17b) |
| 46 | Fredo's beard is fully grey (solid #c2c8d6, no white fill or inner grey shading) | Owner request (v5.18) |
| 47 | Playable levels are generated procedurally from typed `StageConfig`s (12 distinct seeds/configs, 186–210 cols × 14 rows) and checked by `validateLevel` + tests | Cover all 12 acts with varied, non-repetitive layouts without hand-drawing 12 large maps; deterministic per seed |
| 48 | 3 IT-themed stomp enemies: Bug (patrol), Troll (patrol + periodic hop), Popup (continuous bounce), gravity 1300, edge/wall turn via runtime solid lookup; defeated by stomp, note shot or star | Owner request: small IT-themed stompable enemies; classic SMB feel |
| 49 | Power states: tiny start (scale 0.65) → Super Beuz (Coffee, designed size scale 1) → Note de musique (Note, designed size + X projectile); hit: notes → super → tiny → life; Star = 8 s invincible; RTT = +1 life; 50 copies/cours = +1 life | Owner request: classic grow/shrink, invincibility, music-note projectiles, extra lives + proposed extras; owner feedback (v6.1): starting Beuz must be tiny and growth must reach his designed size (not an inflated sprite) |
| 50 | Copies + lecture materials replace coins (10 pts each); `?` blocks alternate copy/lecture; bricks break only when tall or star; max 2 live note shots bouncing for 1.8 s | Owner request: student-copy and lecture-material collectibles |
| 51 | USB computers (`1`/`2`) consume a USB key and enter hidden archive sublevels; decoys (`w`) have no slot; `X` exits to the main level at the saved spot; state persists in module-level `activeRun`, main timer pauses in sublevels | Owner request: USB-key computers teleporting to hidden sublevels, some computers without USB slot |
| 52 | Main levels are 14 rows (2 ground rows) and sublevels 10 rows (2 ground rows) to keep the camera framing balanced (max scrollY 120 / 24) | Camera view previously showed 4 rows of ground (≈44% of screen) |
| 53 | ~~Boss acts use the same goal-flag arena; dedicated boss AI remains backlog~~ -> superseded by #57 | Kept all 12 acts playable before boss fights existed |
| 54 | Computer/key/platform/block/spike placement rules reserve air boxes and flat ground margins; `reachability.ts` BFS with the grown hitbox verifies critical reachability in tests | Owner bug report (v6.1): first highway computer trapped Beuz under a platform/block overhang; levels must be playable for tiny and grown hitboxes |
| 55 | "Nouvelle partie" resets `completedStages` (keeps settings); "Continuer" keeps progression | Owner bug report: new game kept saved progression |
| 56 | Copies/cours ground collectibles sit at foot level (row g-1, walk-through for tiny Beuz, headroom for grown); jumps allowed only on platforms, over pits/traps, or stacked pairs (upper item), enforced by validator | Owner feedback (v6.2): collectibles were too high in shrink/tiny mode |
| 57 | Boss fights implemented on the 4 boss acts with distinct powers: Ana = bouncing Exception orbs + Bug (vulnerable while compiling); Alex = Gantt shield blocking all hits + arcing Post-its/Troll (vulnerable when Gantt lowers); Yannick = teleporting + telegraphed targeted DDoS packet strikes (vulnerable during back pain); La Blondasse = 6 HP / 3 phases (Mails incendiaires → Deadlines charges/falling blocks → Furie Agile + rescue Star) | Owner request: add the boss fights with distinct, epic but manageable powers |
| 58 | Boss arena = flat reserved last 16 columns of each boss level, locked camera + left wall during fight; goal locked until boss defeated; death during boss respawns at arena entrance with boss reset; Coffee drops at fight start; blocked stomps hurtlessly bounce Beuz | Manageable, forgiving indie boss fights with fast retries |
| 59 | Boss projectiles/shield drawn as new palette pixel maps (`boss-exception`, `boss-postit`, `boss-mail`, `boss-packet`, `boss-deadline`, `boss-gantt`); bosses reuse character side sprites scaled ×1.5 (La Blondasse ×1.75) | Consistent procedural pixel art, no new asset pipeline |
| 60 | Scenario cutscenes: 12 stage intros (from map), 4 post-boss outros (after boss defeat, goal locked during victory beat, then returns to level with boss gone), and `ending-wedding` (from unlocked ending node → Title); CutsceneScene forwards `nextSceneData`, composes sky+far backdrops and applies `camilleWedding` only to opening/ending | Owner request: add the cutscenes matching the scenario and wire them into level/map flow |
| 61 | Cutscene scripts stay data-driven in `src/cutscenes/scenario.ts`, texts in `fr.cutscene.intros/outros/ending`; tests validate every script (backdrops, sprites, animations, active-actor discipline, scenario keywords) and registration | Keep cutscenes maintainable and testable without Phaser |
| 62 | Sky climbs (selected acts): zig-zag pads rows 10→8→6 + 2-tile top platform row 4 in a reserved 6-column air shaft over flat ground; top cache = Star (`s`) or RTT (`r`) bonus pickup (+500, alternating) + walk-through collectible + stacked upper collectible; trail collectibles on pads | Owner request: platforms going to the sky hiding content higher up |
| 63 | Low platforms (top 48 px above ground, 24 px underneath) reserve clear jump corridors on the adjacent approach columns; hidden bonus pickups are validated as reachable with the grown hitbox via BFS | RNG-shifted layout exposed a low-platform + block dead-end; guarantees ground path & sky caches stay reachable |
| 64 | Hidden archive rooms have two `X` exit computers at the real level edges (col 1 and col width−2); either returns to the main level; spawn at col 3; validator requires exactly two X at edges and clamps computer clear-zone checks at borders | Owner request: exit computer at the end of sublevels to avoid backtracking, both at real edges instead of middle |
| 65 | Ana (first boss) ease-in tuning: 2 readable Exception orbs per cycle (low bounce at 500 ms, high lob at 1500 ms, slightly slower), Bug only on even cycles (max 1 alive, none on the first cycle), vulnerability window 2.6 s → 3.2 s | Owner playtest (v6.7): Ana was a bit too hard for a first boss; fewer bugs to dodge and a longer opening |
| 66 | Run kit: heel dust puffs (every 110 ms, ground run only), 4.5° forward lean, speed streaks near full run speed (every 140 ms), start/stop dust burst; walking stays upright with no FX; `fx-dust`/`fx-streak` palette pixel maps | Owner request: make running visually distinguishable from walking |
| 67 | Every sprite asset has an SVG master (`art-src/characters` 24 + `art-src/assets` 33); `npm run art:build` rasterizes SVGs directly to binary `.px` (PX1 palette-index format) + URL/metadata-only manifest; runtime fetches binaries and builds textures before animations | Owner request: create SVGs for all assets and a rerunnable rasterization pipeline so future edits happen in SVGs only |
| 68 | Rasterized sprite pixel data is stored in binary `.px` files (4-byte magic + uint16 width/height + 1-byte palette indices), never inline TS arrays; generated TS is limited to the manifest of URLs + dimensions | Owner request: binary rasterized versions instead of in-place code |
| 69 | Removed hand-written pixel-map TS modules and generated pixel-map TS; breathing idle frames are synthesized by the rasterizer from SVG `data-split-row`; procedural backdrops/tiles/map/title/cutscene backgrounds remain code-drawn for now | Single source of truth for sprites; environment canvas art conversion is a separate pass |

---

## 15. Resolved Questions

1. Difficulty target -> **forgiving indie**.
2. Language -> **French** (all player-facing text).
3. Gameplay specifics -> new take on Super Mario Bros with the described cast (§17).
4. Production order -> **characters first, world second**.
5. Story (Camille abducted, Gri tricked, Alex & Ana accomplices) -> **confirmed**.
6. 4 worlds and themes -> **confirmed**.
7. SMB-inspired items/enemies/bosses -> **confirmed**.
8. Fredo origin -> **Portuguese**; outfit -> **jeans + black "nerd" T-shirt**.
9. Math -> **NPC only**.
10. Classic timer, 3 lives, 100 credits = 1 extra life -> **confirmed**.
11. Branching world map with main quest and sub quests -> **confirmed** (§8.3–§8.4).
12. Pre-stage cutscene with the stage's antagonist before every stage -> **confirmed** (§8.5).
13. Stage 1-1 = wedding kidnapping prologue -> **confirmed** (§8.2).
14. First implementation pass -> **M0 + full M1** (foundation, all 10 characters,
    animated Beuz, movement test room, preview page).
15. Sprite detail -> **larger 24 px tiles** at 384x216.
16. Art review workflow -> **browser preview page** at `/preview`.
17. French text -> **assistant drafts in `i18n/fr.ts`, owner reviews**.
18. Backdrops -> **light, environment-themed** (campus, city, hospital, bank, tower)
    generated procedurally with sky + parallax far layer (v5.2).
19. Character proportions -> **cute chibi**: tall 24x34, normal/wide 24x28, brighter
    palette (v5.2).
20. Idle life -> **2-frame breathing idle animation for every character** (v5.2).
21. Better character art -> **high-res SVG masters rasterized to palette pixel art**
    (`art-src/` + `npm run art:build`); all 10 characters migrated (v5.4).
22. Side views -> **face view only at rest; profile sprites for all movement (Beuz and
    every NPC), with profile walk cycles for NPCs** (v5.5).

## 16. Open Questions / Review Items for the Owner

**Next action (M1 review, v5.5 pass):**
- Open `/preview`:
  - "Animations de Beuz": face idle at rest + profile walk/run/jump/fall.
  - "PNJ — repos (face / profil) et marche (profil)": face idle, profile idle and
    profile walk for each of the 9 NPCs.
  - "Source vectorielle (SVG) → pixel art": each character now has **two rows** (face
    master and profile master, SVG next to pixel). Suggest improvements per character;
    edit `art-src/characters/<id>.svg` / `<id>-side.svg` and run `npm run art:build`.
- Play the test room (`npm run dev` → `/#test` or title): Beuz should face the camera
  only when idle and turn to profile when walking/running/jumping; press **B** to cycle
  through the 9 backdrops (5 exteriors + 4 interiors: amphi, bloc opératoire, centre de
  données, salle du trône).
- "Décors de fond" on `/preview` shows all 9 themes (interiors labeled "intérieur").
- Play the test room (`npm run dev` -> *Appuyez sur une touche*, or `/#test`): check
  the lighter campus backdrop, Beuz's readability, idle breathing and the movement feel
  (jump height, run speed, coyote time, jump buffer); F3 shows hitboxes, fps, velocity
  and timers. Movement constants live in `src/config/constants.ts`.

Content defaults chosen for the design and easy to change:

1. Side content count: 2 side stages per world (8) + 2 bonus stages; main quest stays
   4 stages + boss per world (§8.1).
2. The example sub quests and their rewards in §8.4 (titles, givers, rewards).
3. Cutscene lengths and beat sheet in §8.5 (regular 5–20 s, 1-1 opening 30–45 s,
   2–4 dialogue lines per scene).
4. Map navigation: moving Beuz along paths with arrows/stick + Confirm, or direct node
   selection — currently designed as "walk Beuz along paths".
5. Cutscenes replayable from the map info panel: proposed yes (optional).
6. Outfit details not specified by the owner remain art defaults (§10): Gri (gendarme
   uniform), Alex (blazer), Ana (hoodie), La Blondasse (villain coat); personalities in
   §3.2.

---

## 17. Owner's Description (verbatim, v3)

> The game should be a new take on Super Mario Bros, hence the name Super Beuz Prof.
> The characters :
> Professor Beuz: a professor (male) at l'Ecole Centrale Nantes (famous engineering school), origin Normandie
> Math : an IT assistant of Pr. Beuz (male) at ecole centrale nantes, origin Mayenne (Laval)
> Camille : A physician anesthesis caring doctor (girl) at St Nazaire hospital and future wife of Pr Beuz, origin Lyon
> Jojo : A good IT director at CHU Nantes and friend of Pr Beuz (male), origin Normandie
> Fredo: An good IT Architect at Societe Generale Bank and friend of Pr Beuz
> La Blondasse : The antagonist (male), an IT project manager at CH de Châteaubriant, origin Normandie. Was Friend with Pr Beuz
> Gri: A chief gendarme from Angers (male), a semi antagonist because he gets tricked by La Blondasse.
> Alex: An evil IT Product Manager (girl), she's the wife of Jojo but allies with La Blondasse, origin La reunion
> Ana: An evil IT developer (girl), she's the wife of Pierre, origin Lyon
> Pierre: A good Physicist, a friend of Beuz and husband of Ana, origin Savoie.
>
> Pr Beuz is tall and has round glasses, black beard, almost bald, with white blouse
> Math has a normal size, has round glasses, black beard and black curly hear with normal IT outfit
> Camille a normal size for a girl, has long black hair, with doctor white blouse
> Jojo has normal size, chesnut hair with chestnut beard and serious costume
> Fredo has normal size, bald with white beard and fat
> La Blondasse is tall, good looking blonde guy with blonde beard and long hair
> Gri has normal size, is brown hair and no beard
> Alex has normal size, has black curly hair, she has freckles and has tanned complexion.
> Ana has normal size, chestnust long hair, she's fat
> Pierre is tall, grey hair, no beard, has a blue scientific blouse

### Owner's confirmations (verbatim, v4)

> 1. yes
> 2. yes
> 3. yes
> 4. Fredo as origin Portuguese, outfit jeans and Black neard shirt
> 5. Math should be NPC

(Interpretation: "Black neard shirt" = black "nerd" T-shirt.)

### Owner's additions (verbatim, v5)

> I want that between levels the player can go different routes in a map , with branches. this will allow to do the main quest or sub quests. Before each level there should be an animation with a story with the antagonist of the level.
> The first level is special it the one where La Blondasse kidnaps Camille before Beuz the wedding
