import { describe, expect, it } from 'vitest';

import { GRADES, fromEnumGrade, isHeld, nextMastery, toEnumGrade } from './study.types.js';

/**
 * The mastery ladder decides what the wall on Today says you are carrying, so
 * the rules it encodes are worth pinning down: a miss is not the same as never
 * having met the word, and effort is not the same as progress.
 */
describe('nextMastery', () => {
  it('drops a miss back to learning, never to unseen', () => {
    for (const from of [0, 1, 2, 3]) expect(nextMastery(from, 'miss')).toBe(1);
  });

  it('does not advance on hard, because effort means it is not ready to recede', () => {
    expect(nextMastery(1, 'hard')).toBe(1);
    expect(nextMastery(2, 'hard')).toBe(2);
    expect(nextMastery(3, 'hard')).toBe(3);
  });

  it('lifts an unseen word to learning when it is graded hard', () => {
    expect(nextMastery(0, 'hard')).toBe(1);
  });

  it('advances one step on good and two on easy', () => {
    expect(nextMastery(0, 'good')).toBe(1);
    expect(nextMastery(1, 'good')).toBe(2);
    expect(nextMastery(0, 'easy')).toBe(2);
    expect(nextMastery(1, 'easy')).toBe(3);
  });

  it('never climbs past mastered', () => {
    expect(nextMastery(3, 'good')).toBe(3);
    expect(nextMastery(2, 'easy')).toBe(3);
    expect(nextMastery(3, 'easy')).toBe(3);
  });

  it('stays inside the four levels for every grade and starting point', () => {
    for (const from of [0, 1, 2, 3])
      for (const grade of GRADES) {
        const to = nextMastery(from, grade);
        expect(to).toBeGreaterThanOrEqual(0);
        expect(to).toBeLessThanOrEqual(3);
      }
  });
});

describe('isHeld', () => {
  it('counts got-it and easy as held, missed and hard as slipped', () => {
    expect(isHeld('good')).toBe(true);
    expect(isHeld('easy')).toBe(true);
    expect(isHeld('miss')).toBe(false);
    expect(isHeld('hard')).toBe(false);
  });

  it('partitions the grades, so held and slipped always sum to reviewed', () => {
    const held = GRADES.filter(isHeld).length;
    expect(held + GRADES.filter((g) => !isHeld(g)).length).toBe(GRADES.length);
  });
});

describe('grade encoding', () => {
  it('round-trips every grade through the database enum', () => {
    for (const grade of GRADES) expect(fromEnumGrade(toEnumGrade(grade))).toBe(grade);
  });

  it('reads an ungraded word as null rather than guessing', () => {
    expect(fromEnumGrade(null)).toBeNull();
  });
});
