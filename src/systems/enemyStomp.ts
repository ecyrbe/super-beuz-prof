export interface EnemyStompContact {
  feet: number;
  prevFeet: number;
  vy: number;
  enemyTop: number;
  prevEnemyTop: number;
  enemyBottom: number;
  enemyHeight: number;
}

export function isEnemyStompContact(contact: EnemyStompContact): boolean {
  const fromAbove = contact.prevFeet <= contact.prevEnemyTop + 2;
  const falling = contact.vy > 20;
  const feetOnEnemyTop = contact.feet <= contact.enemyTop + Math.max(8, contact.enemyHeight * 0.65);
  const feetNotBelowEnemy = contact.feet <= contact.enemyBottom + 0.5;
  return fromAbove || (falling && (feetOnEnemyTop || feetNotBelowEnemy));
}
