import type { Clock } from '../clock.ts';

export class FixedClock implements Clock {
  #at: Date;

  constructor(at: Date) {
    this.#at = new Date(at.getTime());
  }

  now(): Date {
    return new Date(this.#at.getTime());
  }

  set(at: Date): void {
    this.#at = new Date(at.getTime());
  }

  advanceTo(at: Date): void {
    if (at.getTime() < this.#at.getTime()) {
      throw new Error(
        'the fixed Clock only advances; use set() to move it back',
      );
    }
    this.set(at);
  }
}
