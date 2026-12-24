import Phaser from 'phaser';
import type { SceneKey } from '../config/sceneKeys';
import { setRoute, type AppRoute } from './routes';

export interface FadeToSceneOptions {
  route?: AppRoute;
  duration?: number;
  data?: object;
}

export function fadeToScene(
  scene: Phaser.Scene,
  key: SceneKey,
  options: FadeToSceneOptions = {},
): void {
  if (options.route) setRoute(options.route);
  scene.cameras.main.fadeOut(options.duration ?? 180, 13, 17, 26);
  scene.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
    if (options.data) scene.scene.start(key, options.data);
    else scene.scene.start(key);
  });
}
