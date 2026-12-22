import { CUTSCENE_TEXTURES } from '../art/cutsceneArt';
import type { LevelTheme } from '../art/levelTiles';
import { fr } from '../i18n/fr';
import { BOSS_DEFS, type BossId } from '../systems/bossRules';
import { CAMPAIGN_NODES, isPlayableNode } from '../worldmap/campaign';
import {
  ENDING_CUTSCENE_ID,
  OPENING_CUTSCENE_ID,
  STAGE_OUTROS,
  getCutscene,
  introCutsceneId,
  listCutsceneIds,
  outroCutsceneId,
} from './index';

export type CinematicKind = 'opening' | 'intro' | 'outro' | 'ending';

export interface CinematicCard {
  id: string;
  order: number;
  kind: CinematicKind;
  label: string;
  cardTitle: string;
  badge: string;
  actLabel: string;
  location: string;
  timing: string;
  info: string;
  backdrop: string;
  theme: LevelTheme;
}

const NODE_COPY = fr.worldmap.nodes as Record<string, { label: string; title: string }>;

const CARD_TITLE: Readonly<Record<string, string>> = {
  highway: 'Autoroute',
  airport: 'Aéroport',
  launchpad: 'Pas de tir',
  rocket: 'Fusée',
  bank: 'Banque',
  datacenter: 'Datacenter',
  gare: 'Gare',
  train: 'Train',
  campus: 'Campus',
  amphi: 'Amphi',
  chu: 'CHU',
  bloc: 'Bloc',
  city: 'Centre-ville',
  castel: 'Château',
  wc: 'Le trône',
};

function firstBackdrop(cutsceneId: string): string {
  const script = getCutscene(cutsceneId);
  for (const step of script?.steps ?? []) {
    if (step.type === 'setBackdrop') return step.texture;
  }
  return 'bg-campus-sky';
}

function themeForBackdrop(backdrop: string): LevelTheme {
  if (backdrop === CUTSCENE_TEXTURES.mariage) return 'bank';
  if (backdrop === CUTSCENE_TEXTURES.rocketCabin) return 'rocket';
  const match = /^bg-(.+)-sky$/.exec(backdrop);
  return (match ? match[1] : 'campus') as LevelTheme;
}

export function listCinematicCards(): CinematicCard[] {
  const drafts: Omit<CinematicCard, 'order'>[] = [];
  const seen = new Set<string>();
  const add = (
    id: string,
    meta: Omit<CinematicCard, 'id' | 'order' | 'backdrop' | 'theme'>,
  ): void => {
    if (seen.has(id) || !getCutscene(id)) return;
    seen.add(id);
    const backdrop = firstBackdrop(id);
    drafts.push({ id, ...meta, backdrop, theme: themeForBackdrop(backdrop) });
  };

  add(OPENING_CUTSCENE_ID, {
    kind: 'opening',
    label: fr.cinematics.openingLabel,
    cardTitle: fr.cinematics.cardOpening,
    badge: fr.cinematics.badgeOpening,
    actLabel: fr.cinematics.actOpening,
    location: fr.cinematics.locationMairie,
    timing: fr.cinematics.timingOpening,
    info: `${fr.cinematics.actOpening} · ${fr.cinematics.locationMairie} · ${fr.cinematics.timingOpening}`,
  });

  for (const node of CAMPAIGN_NODES) {
    if (!isPlayableNode(node)) continue;
    const copy = NODE_COPY[node.id] ?? { label: node.id, title: node.id };
    const actLabel = fr.cinematics.act(node.stageNumber ?? 0);
    add(introCutsceneId(node.id), {
      kind: 'intro',
      label: fr.cinematics.introLabel(copy.title),
      cardTitle: CARD_TITLE[node.id] ?? copy.label,
      badge: fr.cinematics.badgeIntro,
      actLabel,
      location: copy.title,
      timing: fr.cinematics.timingIntro,
      info: `${actLabel} · ${copy.title} · ${fr.cinematics.timingIntro}`,
    });
    const hasOutro = node.kind === 'boss' || STAGE_OUTROS[node.id] !== undefined;
    if (!hasOutro) continue;
    if (node.kind === 'boss' && node.boss) {
      const bossId = node.boss as BossId;
      const name = BOSS_DEFS[bossId]?.name ?? node.boss;
      const timing = fr.cinematics.timingOutroBoss(name);
      add(outroCutsceneId(node.id), {
        kind: 'outro',
        label: fr.cinematics.outroBossLabel(name),
        cardTitle: name,
        badge: fr.cinematics.badgeOutro,
        actLabel,
        location: copy.title,
        timing,
        info: `${actLabel} · ${copy.title} · ${timing}`,
      });
    } else {
      add(outroCutsceneId(node.id), {
        kind: 'outro',
        label: fr.cinematics.outroStageLabel(copy.title),
        cardTitle:
          node.id === 'launchpad' ? fr.cinematics.cardLaunchpadOutro : copy.label,
        badge: fr.cinematics.badgeOutro,
        actLabel,
        location: fr.cinematics.locationRocket,
        timing: fr.cinematics.timingOutroStage,
        info: `${actLabel} · ${fr.cinematics.locationRocket} · ${fr.cinematics.timingOutroStage}`,
      });
    }
  }

  add(ENDING_CUTSCENE_ID, {
    kind: 'ending',
    label: fr.cinematics.endingLabel,
    cardTitle: fr.cinematics.cardEnding,
    badge: fr.cinematics.badgeEnding,
    actLabel: fr.cinematics.actEnding,
    location: fr.cinematics.locationMairie,
    timing: fr.cinematics.timingEnding,
    info: `${fr.cinematics.actEnding} · ${fr.cinematics.locationMairie} · ${fr.cinematics.timingEnding}`,
  });

  for (const id of listCutsceneIds()) {
    if (seen.has(id)) continue;
    add(id, {
      kind: 'intro',
      label: id,
      cardTitle: 'Bonus',
      badge: fr.cinematics.badgeIntro,
      actLabel: 'Bonus',
      location: id,
      timing: '',
      info: `Bonus · ${id}`,
    });
  }

  return drafts.map((draft, index) => ({ ...draft, order: index + 1 }));
}

export function buildFilmPlaylist(
  cards: readonly CinematicCard[],
  seen: ReadonlySet<string>,
): string[] {
  return cards.filter((card) => seen.has(card.id)).map((card) => card.id);
}

export function inferSeenCutscenesFromProgress(
  started: boolean,
  completedStages: readonly string[],
): string[] {
  const seen = new Set<string>();
  if (started) seen.add(OPENING_CUTSCENE_ID);
  for (const node of CAMPAIGN_NODES) {
    if (!isPlayableNode(node) || !completedStages.includes(node.id)) continue;
    seen.add(introCutsceneId(node.id));
    if (node.kind === 'boss' || STAGE_OUTROS[node.id] !== undefined) {
      seen.add(outroCutsceneId(node.id));
    }
  }
  if (completedStages.includes('ending')) seen.add(ENDING_CUTSCENE_ID);
  return listCinematicCards()
    .map((card) => card.id)
    .filter((id) => seen.has(id));
}
