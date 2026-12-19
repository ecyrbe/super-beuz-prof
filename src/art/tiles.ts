import type Phaser from 'phaser';
import { createLogicalCanvasTexture } from './canvasHiDpi';
import { TILE } from '../config/constants';

export const TILE_TEXTURES = {
  solid: 'tile-solid',
  oneway: 'tile-oneway',
} as const;

export const ONEWAY_HEIGHT = 10;

export function generateTileTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists(TILE_TEXTURES.solid)) {
    createLogicalCanvasTexture(scene, TILE_TEXTURES.solid, TILE, TILE, (ctx) => {
      ctx.fillStyle = '#2f6b55';
      ctx.fillRect(0, 0, TILE, TILE);
      ctx.fillStyle = '#2a604c';
      ctx.fillRect(0, 12, 12, 12);
      ctx.fillRect(12, 0, 12, 12);
      ctx.fillStyle = '#63b892';
      ctx.fillRect(0, 0, TILE, 3);
      ctx.fillStyle = '#9be0c0';
      ctx.fillRect(0, 0, TILE, 1);
      ctx.fillStyle = '#1c4336';
      ctx.fillRect(0, TILE - 2, TILE, 2);
      ctx.fillStyle = '#224d3f';
      ctx.fillRect(4, 5, 2, 2);
      ctx.fillRect(18, 5, 2, 2);
      ctx.fillRect(4, 18, 2, 2);
      ctx.fillRect(18, 18, 2, 2);
    });
  }

  if (!scene.textures.exists(TILE_TEXTURES.oneway)) {
    createLogicalCanvasTexture(scene, TILE_TEXTURES.oneway, TILE, ONEWAY_HEIGHT, (ctx) => {
      ctx.fillStyle = '#c98a4b';
      ctx.fillRect(0, 0, TILE, ONEWAY_HEIGHT);
      ctx.fillStyle = '#edc07a';
      ctx.fillRect(0, 0, TILE, 3);
      ctx.fillStyle = '#ffe1a8';
      ctx.fillRect(0, 0, TILE, 1);
      ctx.fillStyle = '#8f5a2c';
      ctx.fillRect(0, ONEWAY_HEIGHT - 2, TILE, 2);
      ctx.fillRect(7, 3, 1, ONEWAY_HEIGHT - 5);
      ctx.fillRect(16, 3, 1, ONEWAY_HEIGHT - 5);
    });
  }
}
