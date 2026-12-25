import { describe, expect, it } from 'vitest';

import { dueAfter, masteryOf, retrievability, review } from './memory.js';
import { GRADES } from './study.types.js';

describe('retrievability', () => {
  it('is certain at once and ninety percent after one stability', () => {
    expect(retrievability(5, 0)).toBe(1);
    expect(retrievability(5, 5)).toBeCloseTo(0.9, 10);
    expect(retrievability(80, 80)).toBeCloseTo(0.9, 10);
  });

  it('only ever falls', () => {
    for (let d = 1; d < 100; d++) expect(retrievability(9, d)).toBeLessThan(retrievability(9, d - 1));
  });
});

describe('review', () => {
  it('orders a first meeting by how well it went', () => {
    const s = GRADES.map((g) => review(null, 0, g).stability);
    expect([...s].sort((a, b) => a - b)).toEqual(s);
  });

  it('orders a later review the same way', () => {
    const s = GRADES.map((g) => review({ stability: 10, difficulty: 5 }, 10, g).stability);
    expect([...s].sort((a, b) => a - b)).toEqual(s);
  });

  it('pays more for recalling a word that was nearly gone', () => {
    const word = { stability: 10, difficulty: 5 };
    expect(review(word, 30, 'good').stability).toBeGreaterThan(review(word, 5, 'good').stability);
  });

  it('never makes a missed word stronger', () => {
    for (const stability of [0.2, 1, 10, 200])
      for (const days of [0, 1, 30])
        expect(review({ stability, difficulty: 5 }, days, 'miss').stability).toBeLessThanOrEqual(
          stability,
        );
  });

  it('does not count a second look the same day as a full review', () => {
    const word = { stability: 3, difficulty: 5 };
    expect(review(word, 0.01, 'good').stability).toBeLessThan(review(word, 3, 'good').stability);
  });

  it('stays finite and in range however it is used', () => {
    let m = review(null, 0, 'miss');
    for (let i = 0; i < 300; i++) {
      m = review(m, i % 40, GRADES[i % 4]);
      expect(m.stability).toBeGreaterThan(0);
      expect(m.stability).toBeLessThanOrEqual(365);
      expect(m.difficulty).toBeGreaterThanOrEqual(1);
      expect(m.difficulty).toBeLessThanOrEqual(10);
    }
  });
});

describe('what follows from stability', () => {
  it('is due when recall reaches ninety percent', () => {
    const at = new Date('2026-01-01T00:00:00Z');
    expect(dueAfter(at, 2).toISOString()).toBe('2026-01-03T00:00:00.000Z');
  });

  it('reads the four levels off the memory', () => {
    expect([null, 0.4, 3.2, 21].map(masteryOf)).toEqual([0, 1, 2, 3]);
  });
});
