import { describe, expect, it } from 'vitest';
import { ALL_ANIMS, findAnim } from '../src/art/animations';
import { BACKDROP_THEMES } from '../src/art/backdrops';
import { CUTSCENE_TEXTURES } from '../src/art/cutsceneArt';
import { CHARACTERS } from '../src/art/sprites';
import { hasSprite } from './helpers/raster';
import {
  BOSS_OUTROS,
  ENDING_CUTSCENE_ID,
  ENDING_WEDDING_CUTSCENE,
  OPENING_CUTSCENE_ID,
  STAGE_INTROS,
  STAGE_OUTROS,
  getCutscene,
  introCutsceneId,
  listCutsceneIds,
  outroCutsceneId,
} from '../src/cutscenes';
import type { CutsceneSpeakerId, CutsceneStep } from '../src/cutscenes/types';
import { STAGE_CONFIGS } from '../src/levels/stages';
import { fr } from '../src/i18n/fr';
import { CAMPAIGN_NODES } from '../src/worldmap/campaign';

const THEME_IDS = new Set(BACKDROP_THEMES.map((theme) => theme.id));
const CHARACTER_IDS = new Set(CHARACTERS.map((character) => character.id));
const STAGE_IDS = CAMPAIGN_NODES.filter(
  (node) => node.kind === 'stage' || node.kind === 'boss',
).map((node) => node.id);
const BOSS_IDS = CAMPAIGN_NODES.filter((node) => node.kind === 'boss').map((node) => node.id);
const STORY_CHARACTER_IDS = new Set([...CHARACTER_IDS].filter((id) => id !== 'alien'));

function flatten(steps: readonly CutsceneStep[]): CutsceneStep[] {
  const out: CutsceneStep[] = [];
  for (const step of steps) {
    if (step.type === 'parallel') out.push(...flatten(step.steps));
    else out.push(step);
  }
  return out;
}

function checkBackdrop(texture: string): boolean {
  if (texture === CUTSCENE_TEXTURES.mariage || texture === CUTSCENE_TEXTURES.rocketCabin) return true;
  const match = /^bg-(.+)-sky$/.exec(texture);
  return !!match && THEME_IDS.has(match[1]);
}

describe('scenario cutscenes', () => {
  it('registers the opening, 15 stage intros, 6 boss outros, the rocket outro and the ending', () => {
    const ids = listCutsceneIds();
    expect(ids).toContain(OPENING_CUTSCENE_ID);
    expect(ids).toContain(ENDING_CUTSCENE_ID);
    for (const stageId of STAGE_IDS) {
      expect(getCutscene(introCutsceneId(stageId)), `intro-${stageId}`).toBeDefined();
    }
    for (const stageId of BOSS_IDS) {
      expect(getCutscene(outroCutsceneId(stageId)), `outro-${stageId}`).toBeDefined();
    }
    for (const stageId of Object.keys(STAGE_OUTROS)) {
      expect(getCutscene(outroCutsceneId(stageId)), `outro-${stageId}`).toBeDefined();
    }
    expect(Object.keys(STAGE_INTROS).sort()).toEqual([...STAGE_IDS].sort());
    expect(Object.keys(BOSS_OUTROS).sort()).toEqual([...BOSS_IDS].sort());
    expect(Object.keys(STAGE_OUTROS)).toEqual(['launchpad']);
    expect(ids.length).toBe(1 + 15 + 6 + 1 + 1);
    expect(ENDING_WEDDING_CUTSCENE.camilleWedding).toBe(true);
    expect(getCutscene(OPENING_CUTSCENE_ID)?.camilleWedding).toBe(true);
    for (const stageId of [...BOSS_IDS, ...Object.keys(STAGE_OUTROS)]) {
      expect(getCutscene(outroCutsceneId(stageId))?.camilleWedding).toBeUndefined();
    }
  });

  it('tutoie everywhere in cutscene dialogue (no vouvoiement)', () => {
    const forbiddenPronouns = /\b(vous|votre|vos|Vous|Votre|Vos)\b/;
    const formalForms =
      /\b(arrêtez|admirez|rendez-vous|veuillez|soyez|ayez|faites|dites|venez|restez|regardez|laissez|avouez|prenez|donnez|montrez|expliquez|répondez|accompagnez)\b/i;
    const texts: string[] = [];
    for (const id of listCutsceneIds()) {
      const script = getCutscene(id);
      if (!script) continue;
      for (const step of flatten(script.steps)) {
        if (step.type === 'say') texts.push(step.text);
      }
    }
    expect(texts.length).toBeGreaterThan(50);
    for (const text of texts) {
      if (text === fr.cutscene.ending.maire) continue;
      expect(text, text).not.toMatch(forbiddenPronouns);
      expect(text, text).not.toMatch(formalForms);
    }
    expect(fr.cutscene.opening.noteText).toContain('Rends-toi à Châteaubriant');
    expect(fr.cutscene.ending.maire).toBe(
      'Je vous déclare uni Beuz et Camille, par les liens du mariage… et du code !',
    );
  });

  it('every script uses valid backdrops, sprites, animations and active actors only', () => {
    const ids = listCutsceneIds();
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      const script = getCutscene(id);
      if (!script) continue;
      const steps = flatten(script.steps);
      expect(steps[0]?.type, id).toBe('setBackdrop');
      if (steps[0]?.type === 'setBackdrop') {
        expect(checkBackdrop(steps[0].texture), `${id}: ${steps[0].texture}`).toBe(true);
      }
      expect(steps.some((s) => s.type === 'fadeIn'), id).toBe(true);
      expect(steps.some((s) => s.type === 'fadeOut'), id).toBe(true);

      const active = new Set<string>();
      let says = 0;
      for (const step of steps) {
        if (step.type === 'show') {
          expect(active.has(step.actor), `${id}: double show ${step.actor}`).toBe(false);
          active.add(step.actor);
          expect(hasSprite(step.sprite), `${id}: sprite ${step.sprite}`).toBe(true);
          if (step.anim) expect(findAnim(step.anim), `${id}: anim ${step.anim}`).toBeDefined();
        } else if (step.type === 'hide') {
          expect(active.has(step.actor), `${id}: hide unknown ${step.actor}`).toBe(true);
          active.delete(step.actor);
        } else if (
          step.type === 'moveTo' ||
          step.type === 'resize' ||
          step.type === 'hop' ||
          step.type === 'play' ||
          step.type === 'face' ||
          step.type === 'swapSprite'
        ) {
          expect(active.has(step.actor), `${id}: ${step.type} on missing ${step.actor}`).toBe(true);
          if (step.type === 'swapSprite') {
            expect(hasSprite(step.sprite), `${id}: sprite ${step.sprite}`).toBe(true);
            if (step.anim) expect(findAnim(step.anim), `${id}: anim ${step.anim}`).toBeDefined();
          }
          if (step.type === 'play') {
            expect(findAnim(step.anim), `${id}: anim ${step.anim}`).toBeDefined();
          }
          if (step.type === 'moveTo' && step.walkAnim) {
            expect(findAnim(step.walkAnim), `${id}: anim ${step.walkAnim}`).toBeDefined();
          }
        } else if (step.type === 'say') {
          says += 1;
          expect(step.text.trim().length, `${id}: ${step.speaker}`).toBeGreaterThan(0);
          if (step.speaker !== 'narrator') {
            expect(CHARACTER_IDS.has(step.speaker), `${id}: ${step.speaker}`).toBe(true);
          }
        }
      }
      expect(says, id).toBeGreaterThan(0);
    }
    expect(ALL_ANIMS.some((anim) => anim.key === 'yannick-side-idle')).toBe(true);
  });

  it('all 15 act intros match the scenario beats', () => {
    const i = fr.cutscene.intros;
    expect(i.highway.beuz).toContain('autoroute');
    expect(i.airport.ana2).toContain('Tempête d’exceptions');
    expect(i.airport.beuz).toContain('copies');
    expect(i.launchpad.narrator).toContain('pas de tir');
    expect(i.launchpad.narrator).toContain('Paris');
    expect(i.launchpad.pierre).toContain('pas de tir');
    expect(i.launchpad.beuz).toContain('Paris');
    expect(i.rocket.narrator).toContain('fusée');
    expect(i.rocket.pierre1).toContain('moteur');
    expect(i.rocket.pierre2).toContain('biométrique');
    expect(i.rocket.pierre2).toContain('alien');
    expect(i.rocket.beuz2).toContain('alien');
    expect(i.bank.narrator).toContain('compte');
    expect(i.bank.narrator).toContain('vidé');
    expect(i.bank.fredo).toContain('compte');
    expect(i.bank.beuz).toContain('La Blondasse');
    expect(i.bank.beuz).toContain('soupçonne');
    expect((i.bank as Record<string, string>).pierre).toBeUndefined();
    expect(i.datacenter.narrator).toContain('virement');
    expect(i.datacenter.fredo1).toContain('La Blondasse');
    expect(i.datacenter.fredo1).toContain('signature');
    expect(i.datacenter.fredo1).toContain('Yannick');
    expect(i.datacenter.beuz).toContain('compte');
    expect(i.datacenter.beuz).toContain('Yannick');
    expect(i.gare.narrator).toContain('Montparnasse');
    expect(fr.worldmap.nodes.gare.label).toContain('Montparnasse');
    expect(fr.worldmap.nodes.gare.title).toContain('Montparnasse');
    expect(i.gare.gri).toContain('en état d’arrestation');
    expect(i.gare.beuz2).toContain('sauver Camille');
    expect(i.train.narrator).toContain('TGV');
    expect(i.train.gri1).toContain('train');
    expect(i.train.gri1).toContain('en état d’arrestation');
    expect(i.train.beuz1).toContain('sauver Camille');
    expect(i.train.gri2).toContain('Nantes');
    expect(i.campus.math).toContain('hacké');
    expect(i.amphi.beuz).toContain('accès Excel');
    expect(i.amphi.beuz).toContain('La Blondasse');
    expect(i.amphi.math1).toContain('Fredo avait raison');
    expect(i.amphi.math1).toContain('Yannick');
    expect(i.amphi.math2).toContain('La Blondasse');
    expect((i.amphi as Record<string, string>).fredo1).toBeUndefined();
    expect((i.amphi as Record<string, string>).fredo2).toBeUndefined();
    expect(i.chu.jojo).toContain('Alex');
    expect(i.chu.yannick.length).toBeGreaterThan(10);
    expect(i.bloc.alex2).toContain('Bouclier Gantt');
    expect(i.city.yannick).toContain('DDoS ciblé');
    expect(i.city.beuz1).toContain('accès Excel');
    expect(i.castel.narrator2).toContain('trône');
    expect(i.wc.blondasse1).toContain('Yannick');
    expect(i.wc.blondasse1).toContain('accès Excel');
    for (const stageId of STAGE_IDS) {
      const intro = STAGE_INTROS[stageId];
      expect(intro, stageId).toBeDefined();
      if (!intro) continue;
      expect(intro.id).toBe(`intro-${stageId}`);
      const texts = flatten(intro.steps)
        .filter((step) => step.type === 'say')
        .map((step) => (step.type === 'say' ? step.text : ''));
      expect(texts.length, stageId).toBeGreaterThanOrEqual(2);
    }
  });

  it('has Math confirm Fredo’s Paris findings at the amphitheatre', () => {
    const steps = flatten(STAGE_INTROS.amphi.steps);
    const actors = new Set(
      steps.filter((s) => s.type === 'show').map((s) => (s.type === 'show' ? s.actor : '')),
    );
    expect(actors.has('math')).toBe(true);
    expect(actors.has('fredo')).toBe(false);
    const speakers = steps
      .filter((s) => s.type === 'say')
      .map((s) => (s.type === 'say' ? s.speaker : ''));
    expect(speakers).toContain('math');
    expect(speakers).not.toContain('fredo');
  });

  it('keeps the Paris paper copy theft separate from the network hack', () => {
    const { bank, datacenter, gare } = fr.cutscene.intros;
    const parisTexts = [
      bank.narrator,
      bank.fredo,
      bank.beuz,
      datacenter.narrator,
      datacenter.fredo1,
      datacenter.beuz,
      datacenter.fredo2,
      gare.narrator,
      gare.beuz1,
      gare.gri,
      gare.beuz2,
    ];
    for (const text of parisTexts) {
      expect(text, text).not.toMatch(/copies?[^.]*(pirat|hack)/i);
      expect(text, text).not.toMatch(/(pirat|hack)[^.]*copies?/i);
    }
    expect(datacenter.beuz).toContain('compte');
    expect(datacenter.beuz).toContain('réseau');
    expect(datacenter.beuz).not.toContain('copies');
    expect(bank.beuz).not.toContain('copies');
  });

  it('every boss victory outro has the boss walk off and hide before Gri enters', () => {
    const bossActors: Record<string, string> = {
      airport: 'ana',
      bloc: 'alex',
      city: 'yannick',
      wc: 'blondasse',
    };
    expect(BOSS_IDS).toContain('rocket');
    expect(BOSS_IDS).toContain('train');
    for (const stageId of BOSS_IDS) {
      const bossActor = bossActors[stageId];
      if (stageId === 'rocket' || stageId === 'train') continue;
      expect(bossActor, stageId).toBeDefined();
      if (!bossActor) continue;
      const steps = flatten(BOSS_OUTROS[stageId].steps);
      const hideBossIdx = steps.findIndex((s) => s.type === 'hide' && s.actor === bossActor);
      const showGriIdx = steps.findIndex((s) => s.type === 'show' && s.actor === 'gri');
      expect(hideBossIdx, `${stageId}: ${bossActor} must walk off and hide`).toBeGreaterThanOrEqual(0);
      expect(showGriIdx, `${stageId}: Gri must enter`).toBeGreaterThan(hideBossIdx);
      const bossExit = steps
        .slice(0, hideBossIdx)
        .reverse()
        .find((s) => s.type === 'moveTo' && s.actor === bossActor);
      expect(bossExit, `${stageId}: ${bossActor} must walk out before hiding`).toBeDefined();
      if (bossExit?.type === 'moveTo') {
        expect(bossExit.x, `${stageId}: ${bossActor} exits past the right edge`).toBeGreaterThanOrEqual(430);
      }
    }
  });

  it('airport, bloc and city outros play the Gri arrest running gag with Beuz’s destination', () => {
    const opening = fr.cutscene.opening;
    const o = fr.cutscene.outros;
    const escapes: Record<string, string> = {
      airport: o.airport.griEscape,
      bloc: o.bloc.griEscape,
      city: o.city.griEscape,
    };
    expect(o.airport.griEscape).toContain('Paris');
    expect(o.airport.griEscape).toContain('fusée');
    expect(o.bloc.griEscape).toContain('Châteaubriant');
    expect(o.city.griEscape).toContain('Châteaubriant');
    for (const line of [opening.beuzComplot, ...Object.values(escapes)]) {
      expect(line).toContain('sauver Camille');
      expect(line).toMatch(/Direction (Paris|Châteaubriant)/);
    }
    expect(opening.beuzComplot).toContain('Châteaubriant');
    expect(fr.cutscene.intros.gare.beuz2).toContain('Nantes');
    for (const stageId of ['airport', 'bloc', 'city']) {
      const steps = flatten(BOSS_OUTROS[stageId].steps);
      const griTexts = steps
        .filter((s) => s.type === 'say' && s.speaker === 'gri')
        .map((s) => (s.type === 'say' ? s.text : ''));
      expect(griTexts, stageId).toEqual([opening.griAccuse, opening.griReturn]);
      const beuzTexts = steps
        .filter((s) => s.type === 'say' && s.speaker === 'beuz')
        .map((s) => (s.type === 'say' ? s.text : ''));
      expect(beuzTexts, stageId).toContain(escapes[stageId]);
      expect(
        steps.some((s) => s.type === 'swapSprite' && s.actor === 'beuz' && s.sprite === 'beuz-side-run-0'),
        `${stageId}: Beuz runs off`,
      ).toBe(true);
      expect(
        steps.some((s) => s.type === 'moveTo' && s.actor === 'beuz' && s.x > 430),
        `${stageId}: Beuz escapes off-screen`,
      ).toBe(true);
    }
    expect(opening.griReturn).toContain('Pourquoi personne ne m’écoute');
  });

  it('WC outro has Gri discover Yannick staged the hacker story and clear Beuz', () => {
    const opening = fr.cutscene.opening;
    const o = fr.cutscene.outros;
    expect(o.wc.camilleVerite).toContain('Yannick');
    expect(o.wc.camilleVerite).toContain('histoire du hacker');
    expect(o.wc.camilleVerite).toContain('monté');
    expect(o.wc.beuzVerite).toContain('avoué');
    expect(o.wc.griDecouverte).toContain('histoire du hacker');
    expect(o.wc.griDecouverte).toContain('montée par Yannick');
    expect(o.wc.griExcuses).toContain('Pardon');
    expect(o.wc.griExcuses).toContain('arrestation');
    expect(o.wc.camilleInvite).toContain('Gri');
    expect(o.wc.griInvite).toContain('invité');
    const steps = flatten(BOSS_OUTROS.wc.steps);
    const griTexts = steps
      .filter((s) => s.type === 'say' && s.speaker === 'gri')
      .map((s) => (s.type === 'say' ? s.text : ''));
    expect(griTexts).toEqual([opening.griAccuse, o.wc.griDecouverte, o.wc.griExcuses, o.wc.griInvite]);
    const beuzTexts = steps
      .filter((s) => s.type === 'say' && s.speaker === 'beuz')
      .map((s) => (s.type === 'say' ? s.text : ''));
    expect(beuzTexts).toContain(o.wc.beuzVerite);
    expect(beuzTexts).toContain(o.wc.beuz);
    expect(beuzTexts).not.toContain(opening.beuzComplot);
    expect(
      steps.some((s) => s.type === 'swapSprite' && s.actor === 'beuz' && s.sprite === 'beuz-side-run-0'),
      'Beuz does not flee in the WC resolution',
    ).toBe(false);
    const showPreuveIdx = steps.findIndex((s) => s.type === 'show' && s.actor === 'preuve');
    const hidePreuveIdx = steps.findIndex((s) => s.type === 'hide' && s.actor === 'preuve');
    const discoverIdx = steps.findIndex(
      (s) => s.type === 'say' && s.speaker === 'gri' && s.text === o.wc.griDecouverte,
    );
    expect(showPreuveIdx).toBeGreaterThanOrEqual(0);
    expect(hidePreuveIdx).toBeGreaterThan(discoverIdx);
    expect(discoverIdx).toBeGreaterThan(showPreuveIdx);
  });

  it('boss outros resolve each fight and point toward Châteaubriant / the wedding', () => {
    const o = fr.cutscene.outros;
    expect(o.airport.ana).toContain('copies');
    expect(o.airport.ana).toContain('France');
    expect(o.airport.ana).toContain('détachées');
    expect(o.airport.beuz1).toContain('récupérer');
    expect(o.airport.beuz1).toContain('niveaux');
    expect(o.airport.pierre1).toContain('La Blondasse');
    expect(o.airport.pierre1).toContain('pardonne');
    expect(o.airport.beuzLate).toContain('retard');
    expect(o.airport.beuzLate).toContain('avion');
    expect(o.airport.pierre2).toContain('pas de tir');
    expect(o.airport.pierre2).toContain('fusée');
    expect(o.airport.pierre2).toContain('Paris');
    const airportSteps = flatten(BOSS_OUTROS.airport.steps);
    const pierreShow = airportSteps.findIndex((s) => s.type === 'show' && s.actor === 'pierre');
    const pierreHide = airportSteps.findIndex((s) => s.type === 'hide' && s.actor === 'pierre');
    const anaHide = airportSteps.findIndex((s) => s.type === 'hide' && s.actor === 'ana');
    const griShow = airportSteps.findIndex((s) => s.type === 'show' && s.actor === 'gri');
    expect(pierreShow).toBeGreaterThanOrEqual(0);
    expect(pierreHide).toBeGreaterThan(pierreShow);
    expect(anaHide).toBeLessThan(pierreHide);
    expect(pierreHide).toBeLessThan(griShow);
    const airportSpeakers = airportSteps
      .filter((s) => s.type === 'say' && s.speaker !== 'narrator')
      .map((s) => (s.type === 'say' ? s.speaker : ''));
    expect(airportSpeakers).toContain('pierre');
    expect(o.bloc.alexReponse).toContain('Pardon, Jojo');
    expect(o.bloc.alexReponse).not.toContain('Camille');
    expect(o.bloc.alexReponse).not.toContain('Châteaubriant');
    expect(o.bloc.alexLieu).toContain('Camille');
    expect(o.bloc.alexLieu).toContain('Châteaubriant');
    expect(o.bloc.alexLieu).toContain('trône');
    expect(o.bloc.beuzDemande).toContain('Camille');
    expect(o.bloc.beuzDemande).toContain('Où');
    expect(o.bloc.jojo).toContain('Alex');
    const blocTexts = flatten(BOSS_OUTROS.bloc.steps)
      .filter((s) => s.type === 'say')
      .map((s) => (s.type === 'say' ? s.text : ''));
    const order = [
      o.bloc.jojo,
      o.bloc.alexReponse,
      o.bloc.beuzDemande,
      o.bloc.alexLieu,
      o.bloc.jojoPardon,
      o.bloc.alexMerci,
      o.bloc.beuz,
    ].map((line) => blocTexts.indexOf(line));
    for (const idx of order) expect(idx).toBeGreaterThanOrEqual(0);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(o.bloc.jojoPardon).toContain('pardonne');
    expect(o.bloc.jojoPardon).toContain('Alex');
    expect(o.bloc.jojoPardon).toContain('CHU');
    expect(o.bloc.alexMerci).toContain('Merci Jojo');
    const blocSteps = flatten(BOSS_OUTROS.bloc.steps);
    const jojoShow = blocSteps.findIndex((s) => s.type === 'show' && s.actor === 'jojo');
    const jojoHide = blocSteps.findIndex((s) => s.type === 'hide' && s.actor === 'jojo');
    const blocGriShow = blocSteps.findIndex((s) => s.type === 'show' && s.actor === 'gri');
    expect(jojoShow).toBeGreaterThanOrEqual(0);
    expect(jojoHide).toBeGreaterThan(jojoShow);
    expect(jojoHide).toBeLessThan(blocGriShow);
    const blocSpeakers = blocSteps
      .filter((s) => s.type === 'say' && s.speaker !== 'narrator')
      .map((s) => (s.type === 'say' ? s.speaker : ''));
    expect(blocSpeakers).toContain('jojo');
    expect(blocSpeakers).toContain('alex');
    expect(blocSpeakers).toContain('beuz');
    expect(o.city.yannick2).toContain('accès Excel');
    expect(o.city.beuz2).toContain('Châteaubriant');
    expect(o.wc.blondasse1).toContain('Pardon');
    expect(o.wc.camille).toContain('marier');
    expect(o.wc.blondasse2).toContain('gestion de projet');
    expect(o.wc.beuz).toContain('mariage');
    expect(o.wc.griDecouverte).toContain('Yannick');
    for (const stageId of BOSS_IDS) {
      const outro = BOSS_OUTROS[stageId];
      expect(outro, stageId).toBeDefined();
      if (!outro) continue;
      expect(outro.id).toBe(`outro-${stageId}`);
      const speakerIds = flatten(outro.steps)
        .filter((step) => step.type === 'say' && step.speaker !== 'narrator')
        .map((step) => (step.type === 'say' ? step.speaker : ''));
      expect(speakerIds).toContain('beuz');
      expect(speakerIds.length).toBeGreaterThanOrEqual(2);
    }
    const outroWc = BOSS_OUTROS.wc;
    if (outroWc) {
      const texts = flatten(outroWc.steps)
        .filter((step) => step.type === 'say')
        .map((step) => (step.type === 'say' ? step.text : ''));
      expect(texts).toContain(o.wc.camille);
      expect(texts).toContain(o.wc.griDecouverte);
    }
  });

  it('train level has Gri arresting Beuz in the TGV and a Nantes-bound Beuz outro', () => {
    const i = fr.cutscene.intros.train;
    const o = fr.cutscene.outros.train;
    const introSteps = flatten(STAGE_INTROS.train.steps);
    expect(introSteps[0]).toEqual({ type: 'setBackdrop', texture: 'bg-train-sky' });
    const introSpeakers = new Set(
      introSteps.filter((step) => step.type === 'say').map((step) => (step.type === 'say' ? step.speaker : '')),
    );
    expect(introSpeakers.has('gri')).toBe(true);
    expect(introSpeakers.has('beuz')).toBe(true);
    expect(i.gri1).toContain('train');
    expect(i.gri1).toContain('en état d’arrestation');
    expect(i.beuz1).toContain('sauver Camille');
    expect(
      introSteps.some((step) => step.type === 'swapSprite' && step.actor === 'beuz' && step.sprite === 'beuz-side-run-0'),
    ).toBe(true);
    expect(introSteps.some((step) => step.type === 'moveTo' && step.actor === 'beuz' && step.x > 430)).toBe(true);

    expect(BOSS_OUTROS.train.id).toBe('outro-train');
    const outroSteps = flatten(BOSS_OUTROS.train.steps);
    expect(outroSteps[0]).toEqual({ type: 'setBackdrop', texture: 'bg-train-sky' });
    expect(o.beuz).toContain('Pardon');
    expect(o.beuz).toContain('sauver Camille');
    expect(o.beuz).toContain('Nantes');
    const outroSpeakers = new Set(
      outroSteps.filter((step) => step.type === 'say').map((step) => (step.type === 'say' ? step.speaker : '')),
    );
    expect(outroSpeakers.has('beuz')).toBe(true);
    expect(outroSpeakers.has('gri')).toBe(true);
    expect((o as Record<string, unknown>).gri2).toBeUndefined();
    expect(
      outroSteps.some((step) => step.type === 'swapSprite' && step.actor === 'beuz' && step.sprite === 'beuz-side-run-0'),
    ).toBe(true);
    expect(outroSteps.some((step) => step.type === 'moveTo' && step.actor === 'beuz' && step.x > 430)).toBe(true);
    const hideBeuz = outroSteps.findIndex((step) => step.type === 'hide' && step.actor === 'beuz');
    expect(hideBeuz).toBeGreaterThanOrEqual(0);
    expect(hideBeuz, 'Beuz leaves after speaking').toBeGreaterThan(
      outroSteps.findIndex((step) => step.type === 'say' && step.speaker === 'beuz'),
    );
  });

  it('rocket alien surprise level has an intro with Pierre warning and a cute alien outro', () => {
    const i = fr.cutscene.intros.rocket;
    expect(i.pierre1).toContain('moteur');
    expect(i.pierre2).toContain('biométrique');
    expect(i.pierre2).toContain('alien');
    const introSteps = flatten(STAGE_INTROS.rocket.steps);
    expect(introSteps[0]).toEqual({ type: 'setBackdrop', texture: CUTSCENE_TEXTURES.rocketCabin });
    const introSpeakers = new Set(
      introSteps.filter((step) => step.type === 'say').map((step) => (step.type === 'say' ? step.speaker : '')),
    );
    expect(introSpeakers.has('pierre')).toBe(true);
    expect(introSpeakers.has('beuz')).toBe(true);
    const o = fr.cutscene.outros.rocket;
    expect(o.alien).toContain('Terriens');
    const outroSteps = flatten(BOSS_OUTROS.rocket.steps);
    const shown = new Set(outroSteps.filter((step) => step.type === 'show').map((step) => (step.type === 'show' ? step.actor : '')));
    expect(shown.has('alien')).toBe(true);
    expect(shown.has('gri')).toBe(false);
    expect(shown.has('beuz')).toBe(true);
    expect(shown.has('pierre')).toBe(true);
    const texts = outroSteps.filter((step) => step.type === 'say').map((step) => (step.type === 'say' ? step.text : ''));
    for (const line of [o.narrator, o.alien, o.pierre1, o.beuz, o.pierre2]) {
      expect(texts).toContain(line);
    }
  });

  it('launchpad rocket cutscene has Beuz and Pierre onboard heading to Paris', () => {
    const o = fr.cutscene.outros.launchpad;
    expect(o.narrator).toContain('fusée');
    expect(o.narrator).toContain('Paris');
    expect(o.pierre1).toContain('décollage');
    expect(o.beuz).toContain('Paris');
    expect(o.pierre2).toContain('Paris');
    const script = STAGE_OUTROS.launchpad;
    expect(script).toBeDefined();
    if (!script) return;
    expect(script.id).toBe('outro-launchpad');
    const steps = flatten(script.steps);
    expect(steps[0]).toEqual({ type: 'setBackdrop', texture: CUTSCENE_TEXTURES.rocketCabin });
    const actors = new Set(
      steps.filter((s) => s.type === 'show').map((s) => (s.type === 'show' ? s.actor : '')),
    );
    expect(actors.has('beuz')).toBe(true);
    expect(actors.has('pierre')).toBe(true);
    const speakers = new Set(
      steps
        .filter((s) => s.type === 'say' && s.speaker !== 'narrator')
        .map((s) => (s.type === 'say' ? s.speaker : '')),
    );
    expect(speakers.has('beuz')).toBe(true);
    expect(speakers.has('pierre')).toBe(true);
    expect(steps.some((s) => s.type === 'shake')).toBe(true);
    const texts = steps
      .filter((s) => s.type === 'say')
      .map((s) => (s.type === 'say' ? s.text : ''));
    for (const line of [o.narrator, o.pierre1, o.beuz, o.pierre2]) {
      expect(texts).toContain(line);
    }
  });

  it('ending cutscene delivers the rescue, apologies, vows and Excel gag', () => {
    const e = fr.cutscene.ending;
    expect(e.narrator1).toContain('fusée');
    expect(e.camille1).toContain('sauver');
    expect(e.camille1).toContain('fusée');
    expect(e.beuz1).toContain('compte vidé');
    expect(e.beuz1).toContain('fusée');
    expect(e.gri).toContain('Yannick');
    expect(e.gri).toContain('fausses preuves');
    expect(e.gri).toContain('plus en état d’arrestation');
    expect(e.blondasse).toContain('Pardon');
    expect(e.blondasse).toContain('Gri');
    expect(e.blondasse).toContain('gestion de projet');
    expect(e.yannick).toContain('accès Excel');
    expect(e.yannick).toContain('virus');
    expect(e.yannick).toContain('compte vidé');
    expect(e.camille2).toContain('réunion de projet');
    expect(e.camille2).toContain('fusée');
    expect(e.beuz3).toContain('épouser');
    expect(e.maire).toContain('mariage');
    expect(e.math).toContain('serveurs');
    expect(e.jojo).toContain('CHU');
    expect(e.jojo).toContain('sauvé');
    expect(e.jojo).not.toContain('réparé');
    expect(e.jojo).not.toContain('débranché');
    expect(e.jojo).toContain('Yannick');
    expect(e.fredo).toContain('preuves');
    expect(e.fredo).toContain('virus');
    expect(e.fredo).toContain('compte');
    expect(e.pierre).toContain('Ana');
    expect(e.pierre).toContain('aéroport');
    expect(e.pierre).toContain('pardonné');
    expect(e.ana).toContain('Pierre');
    expect(e.ana).toContain('aéroport');
    expect(e.smile).toContain('sourire');
    expect(e.smile).toContain('photo');
    const steps = flatten(ENDING_WEDDING_CUTSCENE.steps);
    const textsAll = steps
      .filter((step) => step.type === 'say')
      .map((step) => (step.type === 'say' ? step.text : ''));
    expect(textsAll).toContain(e.smile);
    expect(textsAll.some((text) => text.includes('Et tout le monde vécut heureux'))).toBe(false);
    const photoStep = steps.find((step) => step.type === 'photo');
    expect(photoStep).toMatchObject({
      type: 'photo',
      texture: 'wedding-photo',
      title: 'The End',
      subtitle: 'Merci d’avoir joué !',
    });
    expect(photoStep).not.toHaveProperty('holdMs');
    const speakers = new Set(
      steps.filter((s) => s.type === 'say' && s.speaker !== 'narrator').map((s) => (s.type === 'say' ? s.speaker : '')),
    );
    for (const speaker of STORY_CHARACTER_IDS) {
      expect(speakers.has(speaker), speaker).toBe(true);
    }
    expect(speakers.has('alien')).toBe(false);
    const showed = new Set(steps.filter((s) => s.type === 'show').map((s) => (s.type === 'show' ? s.actor : '')));
    for (const actor of [
      'estrade',
      'maire',
      'beuz',
      'camille',
      'gri',
      'blondasse',
      'alex',
      'ana',
      'yannick',
      'math',
      'jojo',
      'fredo',
      'pierre',
    ]) {
      expect(showed.has(actor), actor).toBe(true);
    }
    // Nobody disappears: every character stays on stage in the background lineup.
    expect(steps.some((s) => s.type === 'hide' && CHARACTER_IDS.has(s.actor))).toBe(false);
    const active = new Set<string>();
    for (const step of steps) {
      if (step.type === 'show') active.add(step.actor);
      else if (step.type === 'hide') active.delete(step.actor);
    }
    for (const actor of [...STORY_CHARACTER_IDS, 'maire', 'alien']) {
      expect(active.has(actor), `${actor} should remain visible`).toBe(true);
    }
    // Ending tableau keeps the photo composition, pulled back into staggered rows so
    // every face clears the dialogue box (top y = 136) and no guest covers another.
    const photoPose: Record<string, { x: number; y: number; scale: number; depth: number }> = {
      beuz: { x: 121.6, y: 142.5, scale: 2.4, depth: 20 },
      camille: { x: 262.4, y: 142.5, scale: 2.4, depth: 21 },
      alien: { x: 192, y: 142.5, scale: 1.02, depth: 22 },
      maire: { x: 192, y: 142, scale: 2.4, depth: 19 },
      estrade: { x: 192, y: 154, scale: 1.4, depth: 15 },
      pierre: { x: 15, y: 98, scale: 1, depth: 16 },
      gri: { x: 48, y: 98, scale: 1, depth: 16 },
      ana: { x: 334, y: 98, scale: 1, depth: 16 },
      alex: { x: 366, y: 98, scale: 1, depth: 16 },
      math: { x: 31, y: 116, scale: 1, depth: 17 },
      fredo: { x: 64, y: 116, scale: 1, depth: 17 },
      yannick: { x: 322, y: 116, scale: 1, depth: 17 },
      jojo: { x: 47, y: 134, scale: 1, depth: 18 },
      blondasse: { x: 350, y: 134, scale: 1, depth: 18 },
    };
    const shownSteps = new Map<string, { step: Extract<CutsceneStep, { type: 'show' }>; index: number }>();
    const lastMove = new Map<string, { x: number; y?: number }>();
    steps.forEach((step, index) => {
      if (step.type === 'show' && !shownSteps.has(step.actor)) shownSteps.set(step.actor, { step, index });
      if (step.type === 'moveTo') lastMove.set(step.actor, { x: step.x, y: step.y });
    });
    expect(steps.some((s) => s.type === 'resize')).toBe(false);
    const staticActors = ['estrade', 'maire', 'beuz', 'camille', 'alien'];
    const firstSayAt = steps.findIndex((s) => s.type === 'say');
    for (const actor of staticActors) {
      const pose = photoPose[actor];
      const shown = shownSteps.get(actor);
      expect(pose && shown, `${actor} already on stage`).toBeTruthy();
      if (!pose || !shown) continue;
      expect(shown.index, `${actor} is placed before dialogue`).toBeLessThan(firstSayAt);
      expect(shown.step.x, `${actor} x`).toBeCloseTo(pose.x, 2);
      expect(shown.step.y, `${actor} y`).toBeCloseTo(pose.y, 2);
      expect(shown.step.scale, `${actor} scale`).toBeCloseTo(pose.scale, 2);
      expect(shown.step.depth, `${actor} depth`).toBe(pose.depth);
      expect(lastMove.has(actor), `${actor} never moves`).toBe(false);
    }
    const guests = ['pierre', 'gri', 'math', 'fredo', 'jojo', 'alex', 'ana', 'yannick', 'blondasse'];
    for (const actor of guests) {
      const pose = photoPose[actor];
      const shown = shownSteps.get(actor);
      expect(pose && shown, `${actor} enters`).toBeTruthy();
      if (!pose || !shown) continue;
      expect(shown.step.y, `${actor} enters at stage height`).toBeCloseTo(pose.y, 2);
      expect(shown.step.scale, `${actor} enters at stage scale`).toBeCloseTo(pose.scale, 2);
      expect(shown.step.depth, `${actor} enters at stage depth`).toBe(pose.depth);
      expect(lastMove.get(actor)?.x, `${actor} walks directly to stage x`).toBeCloseTo(pose.x, 2);
      expect(lastMove.get(actor)?.y, `${actor} walks directly to stage y`).toBeCloseTo(pose.y, 2);
    }
    expect(
      steps.filter((s) => s.type === 'show' && guests.includes(s.actor)).map((s) => (s.type === 'show' ? s.actor : '')),
    ).toEqual(['math', 'jojo', 'fredo', 'pierre', 'gri', 'alex', 'ana', 'yannick', 'blondasse']);
    const showAt = (actor: string): number =>
      steps.findIndex((s) => s.type === 'show' && s.actor === actor);
    const sayAt = (speaker: CutsceneSpeakerId): number =>
      steps.findIndex((s) => s.type === 'say' && s.speaker === speaker);
    expect(showAt('alex')).toBeLessThan(sayAt('alex'));
    expect(sayAt('alex')).toBeLessThan(showAt('ana'));
    expect(showAt('ana')).toBeLessThan(sayAt('ana'));
    expect(sayAt('ana')).toBeLessThan(showAt('yannick'));
    expect(showAt('yannick')).toBeLessThan(sayAt('yannick'));
    expect(sayAt('yannick')).toBeLessThan(showAt('blondasse'));
    expect(showAt('blondasse')).toBeLessThan(sayAt('blondasse'));
    expect(ENDING_WEDDING_CUTSCENE.steps.some((s) => s.type === 'parallel')).toBe(false);
    const lastHideDialogueAt = steps.reduce(
      (last, step, index) => (step.type === 'hideDialogue' ? index : last),
      -1,
    );
    const photoAt = steps.findIndex((s) => s.type === 'photo');
    expect(lastHideDialogueAt).toBeGreaterThan(0);
    expect(lastHideDialogueAt).toBeLessThan(photoAt);
    const flashAt = steps.findIndex((s) => s.type === 'flash');
    expect(flashAt).toBeGreaterThan(lastHideDialogueAt);
    expect(flashAt).toBeLessThan(photoAt);
    const flashStep = steps[flashAt];
    if (flashStep?.type === 'flash') expect(flashStep.duration).toBe(420);
    expect(e.camille).toBeUndefined();
  });

  it('every boss act has an intro and an outro, and the pas de tir has its rocket outro', () => {
    for (const stageId of STAGE_IDS) {
      expect(getCutscene(`intro-${stageId}`), stageId).toBeDefined();
    }
    for (const cfg of STAGE_CONFIGS) {
      const node = CAMPAIGN_NODES.find((entry) => entry.id === cfg.id);
      expect(node).toBeDefined();
      if (node?.kind === 'boss') {
        expect(getCutscene(`intro-${cfg.id}`), cfg.id).toBeDefined();
        expect(getCutscene(`outro-${cfg.id}`), cfg.id).toBeDefined();
      }
    }
    const launchpadCfg = STAGE_CONFIGS.find((cfg) => cfg.id === 'launchpad');
    expect(launchpadCfg?.boss).toBeUndefined();
    expect(launchpadCfg?.outro).toBe('outro-launchpad');
    expect(getCutscene('outro-launchpad')).toBeDefined();
    expect(CAMPAIGN_NODES.find((node) => node.id === 'launchpad')?.kind).toBe('stage');
  });
});
