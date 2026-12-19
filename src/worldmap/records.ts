export function formatStageTime(ms: number | undefined | null): string {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) return '--:--';
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatStageCopies(copies: number | undefined | null): string {
  if (typeof copies !== 'number' || !Number.isFinite(copies) || copies < 0) return '--';
  return String(Math.floor(copies));
}

export function formatStageScore(score: number | undefined | null): string {
  if (typeof score !== 'number' || !Number.isFinite(score) || score < 0) return '--';
  return String(Math.floor(score));
}
