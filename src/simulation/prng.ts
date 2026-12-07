/**
 * Детерминированный генератор псевдослучайных чисел (Mulberry32)
 * с возможностью полного сохранения и восстановления состояния для снимков и ветвей.
 */
export class SeededPRNG {
  private state: number;
  public readonly initialSeed: number;

  constructor(seed: number) {
    const normalized = (Math.floor(seed) >>> 0) || 0x6d2b79f5;
    this.initialSeed = normalized;
    this.state = normalized;
  }

  public getState(): number {
    return this.state >>> 0;
  }

  public setState(state: number): void {
    this.state = state >>> 0;
  }

  public clone(): SeededPRNG {
    const copy = new SeededPRNG(this.initialSeed);
    copy.setState(this.state);
    return copy;
  }

  /** Возвращает число в [0, 1) */
  public next(): number {
    this.state = (this.state + 0x6d2b79f5) | 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  public range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  public int(minInclusive: number, maxInclusive: number): number {
    return Math.floor(this.range(minInclusive, maxInclusive + 1));
  }

  public bernoulli(p: number): boolean {
    return this.next() < p;
  }

  public gaussian(mean = 0, stdDev = 1): number {
    const u1 = Math.max(1e-12, this.next());
    const u2 = this.next();
    const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    return mean + z0 * stdDev;
  }

  public pick<T>(items: readonly T[]): T {
    if (items.length === 0) {
      throw new Error('Невозможно выбрать элемент из пустого массива.');
    }
    return items[this.int(0, items.length - 1)];
  }
}
