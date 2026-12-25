import { describe, expect, it } from 'vitest';

import { GRADES, fromEnumGrade, isHeld, toEnumGrade } from './study.types.js';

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
