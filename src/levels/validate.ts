import { TILE } from '../config/constants';
import {
  blockContent,
  extraLivesForCollectibles,
  playerScaleForPower,
  powerAfterHit,
  powerAfterItem,
} from '../systems/levelRules';
import { checkCriticalReachability } from './reachability';
import type { LevelDefinition, SublevelDefinition } from './types';
import { LEVEL_CHARS } from './types';

export interface LevelIssue {
  levelId: string;
  message: string;
}

const SOLID_CHARS = new Set(['#', '=', '?', 'C', 'N', 'S', 'R', 'B', 'D', 'w', '1', '2', 'X']);
const BLOCK_CHARS = new Set(['?', 'C', 'N', 'S', 'R', 'B', 'D']);

function isSolidAt(rows: readonly string[], c: number, r: number): boolean {
  if (c < 0 || c >= rows[0].length || r < 0 || r >= rows.length) return true;
  return SOLID_CHARS.has(rows[r][c]);
}

function groundRowAt(rows: readonly string[], c: number, fromRow: number): number {
  for (let r = fromRow; r < rows.length; r++) {
    if (rows[r][c] === '#') return r;
  }
  return -1;
}

// Geometric playability checks for the grown hitbox (14x28) and tiny hitbox:
// computers, platforms, blocks and spikes all reserve enough free space so no
// obstacle can become a ceiling too low for Beuz (even grown).
function checkGeometry(
  rows: readonly string[],
  width: number,
  height: number,
  levelId: string,
  issues: LevelIssue[],
): void {
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const ch = rows[r][c];
      if (ch === 'w' || ch === '1' || ch === '2' || ch === 'X') {
        const g = groundRowAt(rows, c, r + 1);
        if (g < 0) {
          issues.push({ levelId, message: `ordinateur '${ch}' en (${c},${r}) sans sol` });
          continue;
        }
        // Flat ground across the whole approach/landing zone (clamped at the
        // level edges so edge computers are allowed).
        const x0 = Math.max(0, c - 2);
        const x1 = Math.min(width - 1, c + 2);
        for (let x = x0; x <= x1; x++) {
          if (groundRowAt(rows, x, 0) !== g) {
            issues.push({
              levelId,
              message: `ordinateur '${ch}' en (${c},${r}) sans sol plat autour`,
            });
            break;
          }
        }
        // Clear air box above and around the computer.
        for (let x = x0; x <= x1; x++) {
          for (let y = Math.max(0, g - 6); y <= g - 1; y++) {
            if (x === c && y === r) continue;
            if (isSolidAt(rows, x, y)) {
              issues.push({
                levelId,
                message: `ordinateur '${ch}' en (${c},${r}) bloqué par un obstacle en (${x},${y})`,
              });
            }
          }
        }
      } else if (ch === '=') {
        // Two free tiles above a platform for grown Beuz to stand.
        if (isSolidAt(rows, c, r - 1) || isSolidAt(rows, c, r - 2)) {
          issues.push({ levelId, message: `plateforme (${c},${r}) sans dégagement au-dessus` });
        }
        const g = groundRowAt(rows, c, r + 1);
        if (g < 0) {
          issues.push({ levelId, message: `plateforme (${c},${r}) au-dessus d'un vide` });
        } else if (g - r < 2) {
          issues.push({ levelId, message: `plateforme (${c},${r}) trop proche du sol` });
        }
      } else if (BLOCK_CHARS.has(ch)) {
        const g = groundRowAt(rows, c, r + 1);
        if (g < 0) {
          issues.push({ levelId, message: `bloc (${c},${r}) sans sol` });
        } else {
          if (g - r < 3) {
            issues.push({ levelId, message: `bloc (${c},${r}) trop bas pour le passage` });
          }
          for (let y = r + 1; y <= Math.min(2 + r, g - 1); y++) {
            if (isSolidAt(rows, c, y)) {
              issues.push({ levelId, message: `bloc (${c},${r}) au-dessus d'un obstacle` });
            }
          }
        }
      } else if (ch === 'o' || ch === 'm') {
        // Collectibles must be walk-through for tiny Beuz unless they are on a
        // platform, stacked above another collectible, or over a pit/trap.
        const groundG = groundRowAt(rows, c, r + 1);
        if (groundG >= 0) {
          let firstSolid = '';
          for (let y = r + 1; y < height; y++) {
            if (SOLID_CHARS.has(rows[y][c])) {
              firstSolid = rows[y][c];
              break;
            }
          }
          const below = r + 1 < height ? rows[r + 1][c] : '';
          const onPlatform = firstSolid === '=';
          const stacked = below === 'o' || below === 'm';
          const walkable = r === groundG - 1 && !isSolidAt(rows, c, groundG - 2);
          if (!onPlatform && !stacked && !walkable) {
            issues.push({
              levelId,
              message: `collectible (${c},${r}) trop haut : doit être au niveau du sol`,
            });
          }
        }
      } else if (ch === '^') {
        const g = groundRowAt(rows, c, r + 1);
        if (g !== r + 1) {
          issues.push({ levelId, message: `pic (${c},${r}) mal posé` });
          continue;
        }
        for (let x = c - 2; x <= c + 2; x++) {
          for (let y = Math.max(0, g - 6); y <= g - 2; y++) {
            if (x < 0 || x >= width || isSolidAt(rows, x, y)) {
              issues.push({
                levelId,
                message: `pic (${c},${r}) sous un obstacle en (${x},${y})`,
              });
            }
          }
        }
      }
    }
  }
}

function checkRectangular(levelId: string, rows: readonly string[], issues: LevelIssue[]): void {
  if (rows.length === 0) {
    issues.push({ levelId, message: 'grille vide' });
    return;
  }
  const width = rows[0].length;
  rows.forEach((row, index) => {
    if (row.length !== width) {
      issues.push({ levelId, message: `ligne ${index} de largeur ${row.length} au lieu de ${width}` });
    }
    for (const ch of row) {
      if (!LEVEL_CHARS.has(ch)) {
        issues.push({ levelId, message: `caractère inconnu "${ch}" ligne ${index}` });
      }
    }
  });
}

function countChar(rows: readonly string[], target: string): number {
  let count = 0;
  for (const row of rows) for (const ch of row) if (ch === target) count += 1;
  return count;
}

function spawnStandable(rows: readonly string[], spawn: { x: number; y: number }): boolean {
  const col = Math.floor(spawn.x / TILE);
  const groundRow = Math.round(spawn.y / TILE);
  if (groundRow < 1 || groundRow >= rows.length) return false;
  if (col < 0 || col >= rows[0].length) return false;
  if (rows[groundRow][col] !== '#') return false;
  if (rows[groundRow - 1][col] !== '.' && rows[groundRow - 1][col] !== 'G') return false;
  return true;
}

function checkSublevel(sub: SublevelDefinition, issues: LevelIssue[]): void {
  checkRectangular(sub.id, sub.rows, issues);
  if (sub.width < 50) issues.push({ levelId: sub.id, message: 'sous-niveau trop court' });
  if (!spawnStandable(sub.rows, sub.spawn)) {
    issues.push({ levelId: sub.id, message: 'apparition invalide' });
  }
  if (countChar(sub.rows, 'X') !== 2) {
    issues.push({
      levelId: sub.id,
      message: "doit contenir exactement deux ordinateurs de sortie 'X' (un à chaque extrémité)",
    });
  }
  const exitCols: number[] = [];
  for (let r = 0; r < sub.height; r++) {
    for (let c = 0; c < sub.width; c++) {
      if (sub.rows[r][c] === 'X') exitCols.push(c);
    }
  }
  if (exitCols.length === 2) {
    exitCols.sort((a, b) => a - b);
    if (exitCols[0] > 2) {
      issues.push({ levelId: sub.id, message: 'ordinateur d’entrée trop loin du bord gauche' });
    }
    if (exitCols[1] < sub.width - 3) {
      issues.push({ levelId: sub.id, message: 'ordinateur de sortie trop loin du bord droit' });
    }
  }
  for (const forbidden of ['G', '1', '2', 'w', 'u']) {
    if (countChar(sub.rows, forbidden) > 0) {
      issues.push({ levelId: sub.id, message: `caractère interdit '${forbidden}' dans un sous-niveau` });
    }
  }
  const rewardChars = ['R', 'S', 'C', 'N'];
  for (const ch of rewardChars) {
    if (countChar(sub.rows, ch) < 1) {
      issues.push({ levelId: sub.id, message: `récompense manquante '${ch}'` });
    }
  }
  for (let r = 0; r < 3; r++) {
    for (const ch of sub.rows[r]) {
      if (rewardChars.includes(ch)) {
        issues.push({ levelId: sub.id, message: `bloc récompense '${ch}' trop haut pour être frappé` });
      }
    }
  }
  if (countChar(sub.rows, 'o') + countChar(sub.rows, 'm') < 12) {
    issues.push({ levelId: sub.id, message: 'pas assez de collectibles' });
  }
  checkGeometry(sub.rows, sub.width, sub.height, sub.id, issues);
  for (const entry of checkCriticalReachability(sub.rows, sub.width, sub.height, sub.spawn)) {
    issues.push({ levelId: sub.id, message: entry.message });
  }
}

function nodeStandable(
  rows: readonly string[],
  width: number,
  height: number,
  col: number,
  row: number,
): boolean {
  if (col < 0 || col >= width || row < 2 || row >= height) return false;
  if (!SOLID_CHARS.has(rows[row][col])) return false;
  return !isSolidAt(rows, col, row - 1) && !isSolidAt(rows, col, row - 2);
}

function validateMechanisms(level: LevelDefinition, issues: LevelIssue[]): void {
  const width = level.width;
  const height = level.height;
  const worldW = width * TILE;
  const worldH = height * TILE;
  const moving = level.movingPlatforms ?? [];
  const rotating = level.rotatingPlatforms ?? [];
  const elevators = level.elevators ?? [];
  const shooters = level.shooters ?? [];
  const links = level.links ?? [];
  const checkLink = (label: string, from: { col: number; row: number }, to: { col: number; row: number }): void => {
    if (!nodeStandable(level.rows, width, height, from.col, from.row) || !nodeStandable(level.rows, width, height, to.col, to.row)) {
      issues.push({ levelId: level.id, message: `${label}: port de passage introuvable` });
    }
  };

  for (const m of moving) {
    if (m.fromX < 0 || m.toX <= m.fromX || m.toX + m.width > worldW) {
      issues.push({ levelId: level.id, message: `plateforme mobile '${m.id}' hors limites` });
    }
    if (m.y <= 0 || m.y + m.height >= worldH) {
      issues.push({ levelId: level.id, message: `plateforme mobile '${m.id}' hauteur invalide` });
    }
    if (m.width < 48 || m.height < 6 || m.speed <= 0) {
      issues.push({ levelId: level.id, message: `plateforme mobile '${m.id}' dimensions invalides` });
    }
    const c0 = Math.floor(m.fromX / TILE);
    const c1 = Math.floor((m.toX + m.width - 1) / TILE);
    const r0 = Math.floor(m.y / TILE);
    const r1 = Math.floor((m.y + m.height - 1) / TILE);
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        if (c < 0 || c >= width || r < 0 || r >= height || isSolidAt(level.rows, c, r)) {
          issues.push({ levelId: level.id, message: `plateforme mobile '${m.id}' bloquée en (${c},${r})` });
        }
      }
    }
    checkLink(`plateforme mobile '${m.id}'`, m.link.from, m.link.to);
  }

  for (const e of elevators) {
    if (e.x < 0 || e.x + e.width > worldW || e.yTop <= 0 || e.yBottom <= e.yTop || e.yBottom + e.height > worldH) {
      issues.push({ levelId: level.id, message: `ascenseur '${e.id}' hors limites` });
    }
    if (e.width < 48 || e.height < 6 || e.speed <= 0) {
      issues.push({ levelId: level.id, message: `ascenseur '${e.id}' dimensions invalides` });
    }
    const c0 = Math.floor(e.x / TILE);
    const c1 = Math.floor((e.x + e.width - 1) / TILE);
    const r0 = Math.max(0, Math.floor(e.yTop / TILE) - 2);
    const r1 = Math.floor((e.yBottom - 1) / TILE);
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        if (c < 0 || c >= width || r < 0 || r >= height || isSolidAt(level.rows, c, r)) {
          issues.push({ levelId: level.id, message: `ascenseur '${e.id}' bloqué en (${c},${r})` });
        }
      }
    }
    checkLink(`ascenseur '${e.id}'`, e.link.from, e.link.to);
  }

  for (const p of rotating) {
    const reachX = p.length / 2 + p.radius;
    const reachY = p.thickness / 2 + p.radius;
    const left = p.cx - reachX;
    const right = p.cx + reachX;
    const top = p.cy - reachY;
    const bottom = p.cy + reachY;
    if (left < 0 || right > worldW || top < 0 || bottom > worldH) {
      issues.push({ levelId: level.id, message: `plateau rotatif '${p.id}' hors limites` });
    }
    if (p.length < 36 || p.thickness < 6 || p.radius <= 0 || p.speedDeg <= 0) {
      issues.push({ levelId: level.id, message: `plateau rotatif '${p.id}' dimensions invalides` });
    }
    const c0 = Math.max(0, Math.floor((left + 0.01) / TILE));
    const c1 = Math.min(width - 1, Math.floor((right - 0.01) / TILE));
    const r0 = Math.max(0, Math.floor((top + 0.01) / TILE));
    const r1 = Math.min(height - 1, Math.floor((bottom - 0.01) / TILE));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        if (
          isSolidAt(level.rows, c, r) &&
          left < (c + 1) * TILE &&
          right > c * TILE &&
          top < (r + 1) * TILE &&
          bottom > r * TILE
        ) {
          issues.push({ levelId: level.id, message: `plateau rotatif '${p.id}' bloqué en (${c},${r})` });
        }
      }
    }
    checkLink(`plateau rotatif '${p.id}'`, p.link.from, p.link.to);
  }

  for (const sh of shooters) {
    const c = Math.floor(sh.x / TILE);
    const g = Math.round(sh.y / TILE);
    if (c < 1 || c >= width - 1 || g < 3 || g >= height || level.rows[g][c] !== '#') {
      issues.push({ levelId: level.id, message: `tireur '${sh.id}' sans sol` });
      continue;
    }
    if (isSolidAt(level.rows, c, g - 1) || isSolidAt(level.rows, c, g - 2)) {
      issues.push({ levelId: level.id, message: `tireur '${sh.id}' bloqué` });
    }
    let lane = 0;
    for (let k = 1; k <= 4; k++) {
      const x = c + sh.dir * k;
      if (x < 0 || x >= width) break;
      if (!isSolidAt(level.rows, x, g - 1) && !isSolidAt(level.rows, x, g - 2)) lane += 1;
      else break;
    }
    if (lane < 3) {
      issues.push({ levelId: level.id, message: `tireur '${sh.id}' sans ligne de tir` });
    }
    if (sh.intervalMs < 500 || sh.speed <= 0 || sh.range <= 0) {
      issues.push({ levelId: level.id, message: `tireur '${sh.id}' cadence invalide` });
    }
  }

  for (const link of links) checkLink('lien', link.from, link.to);

  if (level.kind === 'machines') {
    if (moving.length < 1 || rotating.length < 1 || elevators.length < 1) {
      issues.push({
        levelId: level.id,
        message: 'un niveau machines doit contenir navette, plateau rotatif et ascenseur',
      });
    }
  }

  if (level.kind === 'highway') {
    const hw = level.highway;
    if (!hw) {
      issues.push({ levelId: level.id, message: 'section highway manquante' });
      return;
    }
    if (hw.driveStartX < 0 || hw.driveEndX <= hw.driveStartX || hw.driveEndX > worldW) {
      issues.push({ levelId: level.id, message: 'section highway hors limites' });
    }
    if (hw.carX <= hw.driveStartX + 24 || hw.carX >= hw.driveEndX - 24) {
      issues.push({ levelId: level.id, message: 'voiture highway hors de la route' });
    }
    if (hw.roadY <= 0 || hw.roadY >= worldH) {
      issues.push({ levelId: level.id, message: 'route highway hors limites' });
    }
    const roadRow = Math.round(hw.roadY / TILE);
    const c0 = Math.max(0, Math.floor(hw.driveStartX / TILE));
    const c1 = Math.min(width - 1, Math.floor((hw.driveEndX - 1) / TILE));
    for (let c = c0; c <= c1; c++) {
      if (roadRow < 0 || roadRow >= height || level.rows[roadRow][c] !== '#') {
        issues.push({ levelId: level.id, message: `route highway interrompue en ${c}` });
        break;
      }
    }
    if (hw.traffic.length < 3) {
      issues.push({ levelId: level.id, message: 'pas assez de véhicules dans les embouteillages' });
    }
    for (const car of hw.traffic) {
      if (
        car.x < hw.driveStartX ||
        car.x > hw.driveEndX ||
        car.y !== hw.roadY ||
        car.width <= 0 ||
        car.height <= 0 ||
        car.hp < 1
      ) {
        issues.push({ levelId: level.id, message: 'véhicule highway invalide' });
      }
    }
  }
}

export function validateLevel(level: LevelDefinition): LevelIssue[] {
  const issues: LevelIssue[] = [];
  const kind = level.kind ?? 'classic';
  checkRectangular(level.id, level.rows, issues);

  if (level.width < 180) issues.push({ levelId: level.id, message: 'niveau trop court' });
  if (level.height !== 14) issues.push({ levelId: level.id, message: 'hauteur inattendue' });

  if (!spawnStandable(level.rows, level.spawn)) {
    issues.push({ levelId: level.id, message: 'apparition invalide' });
  }

  const firstGround = level.rows[12] ?? '';
  let gaps = 0;
  let inGap = false;
  for (let c = 0; c < firstGround.length; c++) {
    const isGap = firstGround[c] !== '#';
    if (isGap && !inGap) gaps += 1;
    inGap = isGap;
  }
  if (kind !== 'highway' && gaps < 3) {
    issues.push({ levelId: level.id, message: 'pas assez de fosses' });
  }

  if (countChar(level.rows, 'G') !== 1) {
    issues.push({ levelId: level.id, message: 'doit contenir exactement un drapeau G' });
  }

  if (level.sublevels.length > 1) {
    issues.push({ levelId: level.id, message: 'au plus un sous-niveau par niveau' });
  }
  const usbPorts = countChar(level.rows, '1');
  const secondUsbPorts = countChar(level.rows, '2');
  const keyPlatforms = countChar(level.rows, 'D');
  const visibleKeys = countChar(level.rows, 'u');
  if (level.sublevels.length === 1) {
    if (usbPorts < 2) {
      issues.push({
        levelId: level.id,
        message: 'il faut au moins deux ordinateurs USB dans le niveau',
      });
    }
    if (secondUsbPorts > 0) {
      issues.push({
        levelId: level.id,
        message: "ordinateur USB '2' sans second sous-niveau",
      });
    }
    if (keyPlatforms !== 1) {
      issues.push({
        levelId: level.id,
        message: 'doit contenir exactement une plateforme cassable D (clé USB)',
      });
    }
    if (visibleKeys > 0) {
      issues.push({
        levelId: level.id,
        message: 'clé USB visible interdite : elle doit être cachée dans une plateforme D',
      });
    }
  } else if (usbPorts + secondUsbPorts + keyPlatforms > 0) {
    issues.push({ levelId: level.id, message: 'ordinateur USB ou clé sans sous-niveau' });
  }
  if (countChar(level.rows, 'w') > 0) {
    issues.push({
      levelId: level.id,
      message: 'ordinateur sans port USB interdit : la clé doit marcher sur tout ordinateur',
    });
  }
  if (countChar(level.rows, 'X') !== 0) {
    issues.push({ levelId: level.id, message: "ordinateur de sortie 'X' dans le niveau principal" });
  }

  const enemies = ['e', 't', 'p'].map((ch) => countChar(level.rows, ch));
  const enemyTotal = enemies.reduce((sum, n) => sum + n, 0);
  if (enemyTotal < 6) issues.push({ levelId: level.id, message: 'pas assez d’ennemis' });
  if (enemies.filter((n) => n > 0).length < 3) {
    issues.push({ levelId: level.id, message: 'les trois types d’ennemis doivent être présents' });
  }

  const collectibles = countChar(level.rows, 'o') + countChar(level.rows, 'm');
  if (collectibles < 25) {
    issues.push({ levelId: level.id, message: `seulement ${collectibles} collectibles` });
  }

  for (const content of ['C', 'N', 'S', 'R']) {
    if (countChar(level.rows, content) < 1) {
      issues.push({ levelId: level.id, message: `bloc récompense manquant '${content}'` });
    }
  }
  if (countChar(level.rows, '?') < 2) {
    issues.push({ levelId: level.id, message: 'pas assez de blocs question' });
  }
  if (countChar(level.rows, 'B') < 2) {
    issues.push({ levelId: level.id, message: 'pas assez de briques cassables' });
  }
  const minPlatforms = kind === 'classic' || kind === 'machines' ? 8 : 4;
  if (countChar(level.rows, '=') < minPlatforms) {
    issues.push({ levelId: level.id, message: 'pas assez de plateformes' });
  }
  if (kind !== 'highway' && countChar(level.rows, '^') < 1) {
    issues.push({ levelId: level.id, message: 'aucun pic' });
  }

  if (level.boss) {
    const arenaStart = level.width - 16;
    for (let c = arenaStart - 2; c < level.width; c++) {
      if (groundRowAt(level.rows, c, 0) !== 12) {
        issues.push({ levelId: level.id, message: `arène du boss non plate en colonne ${c}` });
      }
      for (let r = 0; r < 12; r++) {
        if (isSolidAt(level.rows, c, r)) {
          issues.push({
            levelId: level.id,
            message: `obstacle (${c},${r}) dans l’arène du boss`,
          });
        }
      }
    }
    if (countChar(level.rows, 'G') !== 1) {
      issues.push({ levelId: level.id, message: 'drapeau absent de l’arène du boss' });
    }
  }

  validateMechanisms(level, issues);

  checkGeometry(level.rows, level.width, level.height, level.id, issues);
  for (const entry of checkCriticalReachability(
    level.rows,
    level.width,
    level.height,
    level.spawn,
    level.links ?? [],
  )) {
    issues.push({ levelId: level.id, message: entry.message });
  }

  for (const sub of level.sublevels) checkSublevel(sub, issues);
  return issues;
}

export function validateRulesTable(): boolean {
  const hitNormal = powerAfterHit('normal');
  const hitSuper = powerAfterHit('super');
  const hitNotes = powerAfterHit('notes');
  return (
    hitNormal.lostLife &&
    hitNormal.power === 'normal' &&
    !hitSuper.lostLife &&
    hitSuper.power === 'normal' &&
    !hitNotes.lostLife &&
    hitNotes.power === 'super' &&
    powerAfterItem('normal', 'coffee') === 'super' &&
    powerAfterItem('normal', 'note') === 'notes' &&
    powerAfterItem('notes', 'coffee') === 'notes' &&
    extraLivesForCollectibles(49) === 0 &&
    extraLivesForCollectibles(50) === 1 &&
    blockContent('R') === 'R' &&
    blockContent('x') === null &&
    playerScaleForPower('normal') < 1 &&
    playerScaleForPower('super') === 1 &&
    playerScaleForPower('notes') === 1
  );
}
