export const SCENE_KEYS = {
  boot: 'BootScene',
  title: 'TitleScene',
  saveSlots: 'SaveSlotsScene',
  trophyRoom: 'TrophyRoomScene',
  cinematics: 'CinematicsScene',
  cutscene: 'CutsceneScene',
  cutsceneReview: 'CutsceneReviewScene',
  worldMap: 'WorldMapScene',
  level: 'LevelScene',
  pause: 'PauseScene',
  testRoom: 'TestRoomScene',
} as const;

export type SceneKey = (typeof SCENE_KEYS)[keyof typeof SCENE_KEYS];
