import { describe, expect, it } from 'vitest';
import {
  evaluateLighting,
  formatTimeMinutes,
  formatTimeSlug,
  parseTimeSlug,
} from '../data/lighting';

describe('Lighting single-clock interpolation', () => {
  it('interpolates cleanly across afternoon, golden hour, dusk, and night presets', () => {
    const afternoon = evaluateLighting(930);
    const golden = evaluateLighting(1060);
    const dusk = evaluateLighting(1185);
    const night = evaluateLighting(1300);
    const lateNight = evaluateLighting(1320);

    expect(afternoon.daylight).toBeGreaterThan(0.9);
    expect(afternoon.moonShadowActive).toBe(false);
    expect(golden.golden).toBeGreaterThan(0.9);
    expect(dusk.artificialGlow).toBeGreaterThan(0.8);
    expect(night.moonShadowActive).toBe(true);
    expect(night.night).toBeCloseTo(1, 2);
    // 21:40 holds through 22:00
    expect(lateNight.skyZenith).toBe(night.skyZenith);
    expect(lateNight.artificialGlow).toBe(night.artificialGlow);
  });

  it('formats and parses time strings & URL slugs accurately', () => {
    expect(formatTimeMinutes(930)).toBe('3:30 PM');
    expect(formatTimeMinutes(1060)).toBe('5:40 PM');
    expect(formatTimeMinutes(1185)).toBe('7:45 PM');
    expect(formatTimeMinutes(1300)).toBe('9:40 PM');
    expect(formatTimeMinutes(1320)).toBe('10:00 PM');

    expect(formatTimeSlug(1185)).toBe('19-45');
    expect(parseTimeSlug('19-45')).toBe(1185);
    expect(parseTimeSlug('17:40')).toBe(1060);
    expect(parseTimeSlug('03-00')).toBeNull();
    expect(parseTimeSlug('bad')).toBeNull();
  });
});
