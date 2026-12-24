import { SCENE_KEYS } from '../config/sceneKeys';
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
import { parseRouteHash } from '../ui/routes';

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
        if (route === 'slots') this.scene.start(SCENE_KEYS.saveSlots);
        else if (route === 'map') this.scene.start(SCENE_KEYS.worldMap);
        else if (route === 'trophies') this.scene.start(SCENE_KEYS.trophyRoom);
        else if (route === 'cutscenes') this.scene.start(SCENE_KEYS.cinematics);
        else this.scene.start(SCENE_KEYS.title);
      }
    })();
  }
}
