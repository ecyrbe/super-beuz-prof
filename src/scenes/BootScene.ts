import { SCENE_KEYS, type SceneKey } from '../config/sceneKeys';
import Phaser from 'phaser';
import weddingPhotoUrl from '../assets/wedding-scene-photo.png';
import { registerAnimations } from '../art/animations';
import { generateBackdropTextures } from '../art/backdrops';
import { generateCutsceneTextures } from '../art/cutsceneArt';
import { generateLevelTilesetTextures } from '../art/levelTiles';
import { generateMapTextures } from '../art/mapArt';
import { generateCharacterTextures } from '../art/textures';
import { generateTileTextures } from '../art/tiles';
import { generateTitleTextures } from '../art/titleArt';
import { getCutscene } from '../cutscenes';
import { fr } from '../i18n/fr';
import { parsePlaytestTarget } from '../ui/playtest';
import { parseRouteHash, type AppRoute } from '../ui/routes';

const ROUTE_SCENES: Readonly<Record<AppRoute, SceneKey>> = {
  menu: SCENE_KEYS.title,
  slots: SCENE_KEYS.saveSlots,
  map: SCENE_KEYS.worldMap,
  trophies: SCENE_KEYS.trophyRoom,
  cutscenes: SCENE_KEYS.cinematics,
  options: SCENE_KEYS.title,
  credits: SCENE_KEYS.title,
};

export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENE_KEYS.boot);
  }

  preload(): void {
    this.load.image('wedding-photo', weddingPhotoUrl);
  }

  create(): void {
    generateTileTextures(this);
    generateBackdropTextures(this);
    generateCutsceneTextures(this, fr.cutscene.mairieSign);
    generateMapTextures(this);
    generateLevelTilesetTextures(this);
    generateTitleTextures(this, fr.titleTagline);
    void (async () => {
      try {
        await generateCharacterTextures(this);
      } catch (error) {
        console.error('Sprite raster loading failed', error);
      }
      registerAnimations(this);
      const params = new URLSearchParams(window.location.search);
      const playtest = parsePlaytestTarget(params);
      if (playtest) {
        this.scene.start(SCENE_KEYS.level, {
          stageId: playtest.stageId,
          fresh: true,
          startAtBoss: playtest.startAtBoss,
        });
        return;
      }
      const cutsceneId = params.get('cutscene');
      if (cutsceneId && getCutscene(cutsceneId)) {
        this.scene.start(SCENE_KEYS.cutscene, {
          cutsceneId,
          nextScene: SCENE_KEYS.cutsceneReview,
          nextSceneData: { focusId: cutsceneId },
        });
      } else if (params.get('review') === 'cutscenes') {
        this.scene.start(SCENE_KEYS.cutsceneReview);
      } else {
        const route = parseRouteHash(window.location.hash);
        this.scene.start(ROUTE_SCENES[route]);
      }
    })();
  }
}
