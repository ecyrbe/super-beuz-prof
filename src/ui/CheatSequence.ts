export class CheatSequence {
  private readonly sequence: readonly string[];
  private progress = 0;

  constructor(sequence: readonly string[]) {
    this.sequence = sequence;
  }

  reset(): void {
    this.progress = 0;
  }

  feed(rawKey: string): boolean {
    const key = rawKey.length === 1 ? rawKey.toLowerCase() : rawKey;
    if (key === this.sequence[this.progress]) {
      this.progress += 1;
      if (this.progress >= this.sequence.length) {
        this.progress = 0;
        return true;
      }
      return false;
    }
    this.progress = key === this.sequence[0] ? 1 : 0;
    return false;
  }
}
