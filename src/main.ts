import Phaser from 'phaser';
import { COLORS } from './config/constants';
import { installHiDpiTextFactory, RENDER_H, RENDER_W } from './ui/hiDpi';
import { BootScene } from './scenes/BootScene';
import { CinematicsScene } from './scenes/CinematicsScene';
import { CutsceneReviewScene } from './scenes/CutsceneReviewScene';
import { CutsceneScene } from './scenes/CutsceneScene';
import { LevelScene } from './scenes/LevelScene';
import { PauseScene } from './scenes/PauseScene';
import { SaveSlotsScene } from './scenes/SaveSlotsScene';
import { TestRoomScene } from './scenes/TestRoomScene';
import { TitleScene } from './scenes/TitleScene';
import { TrophyRoomScene } from './scenes/TrophyRoomScene';
import { WorldMapScene } from './scenes/WorldMapScene';
import { isPreviewPath } from './ui/routes';
import './style.css';

function startGame(): void {
  document.body.classList.add('game-body');
  document.getElementById('game')?.classList.add('game-root');

  installHiDpiTextFactory();
  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent: 'game',
    width: RENDER_W,
    height: RENDER_H,
    backgroundColor: COLORS.background,
    pixelArt: true,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    physics: {
      default: 'arcade',
      arcade: {
        gravity: { x: 0, y: 0 },
        debug: false,
      },
    },
    scene: [
      BootScene,
      TitleScene,
      SaveSlotsScene,
      TrophyRoomScene,
      CinematicsScene,
      CutsceneScene,
      CutsceneReviewScene,
      WorldMapScene,
      LevelScene,
      PauseScene,
      TestRoomScene,
    ],
  };

  const game = new Phaser.Game(config);
  if (import.meta.env.DEV) {
    (window as unknown as { __beuzGame?: Phaser.Game }).__beuzGame = game;
  }
}

if (isPreviewPath(window.location.pathname)) {
  void import('./preview/preview').then((mod) => mod.mountPreview());
} else {
  startGame();
}
