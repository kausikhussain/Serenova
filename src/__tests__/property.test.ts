import { describe, expect, it } from 'vitest';
import {
  ARRIVAL_SPOTS,
  FLOOR_PLANS,
  RESIDENCES,
  computeFloorElevation,
  getResidence,
  getRoomDefinition,
  getRoomHeadingForTower,
  localToWorld,
} from '../data/property';
import { validatePropertyManifest } from '../validation/validatePropertyData';

import { validateAssetManifest } from '../data/assets';

describe('Premier Real Estate single-source property manifest', () => {
  it('passes full runtime schema and asset manifest validation across all 33 units', () => {
    const report = validatePropertyManifest();
    expect(report.valid).toBe(true);
    expect(report.errors).toEqual([]);
    expect(report.residenceCount).toBe(33);
    expect(report.towerACount).toBe(15);
    expect(report.towerBCount).toBe(18);
    const assetReport = validateAssetManifest();
    expect(assetReport.valid).toBe(true);
    expect(assetReport.totalP0Bytes).toBeLessThan(8 * 1024 * 1024);
  });

  it('contains exactly 33 unique residences (15 Tower A, 18 Tower B incl. PH 20)', () => {
    expect(RESIDENCES.length).toBe(33);
    const ids = new Set(RESIDENCES.map((r) => r.id));
    expect(ids.size).toBe(33);
    expect(RESIDENCES.filter((r) => r.tower === 'A').length).toBe(15);
    expect(RESIDENCES.filter((r) => r.tower === 'B').length).toBe(18);
  });

  it('matches documented floor elevations and key unit metrics', () => {
    expect(computeFloorElevation(3)).toBe(12);
    expect(computeFloorElevation(13)).toBe(51);
    expect(computeFloorElevation(20)).toBe(80);

    const u13b = getResidence('13B')!;
    expect(u13b.name).toBe('The Tamarind');
    expect(u13b.interiorArea).toBe(344);
    expect(u13b.terraceArea).toBe(72);
    expect(u13b.elevation).toBe(51);
    expect(u13b.status).toBe('available');

    const u11b = getResidence('11B')!;
    expect(u11b.name).toBe('The Sky Majlis');
    expect(u11b.interiorArea).toBe(344);

    const ph20 = getResidence('PH20')!;
    expect(ph20.displayLevel).toBe('PH 20');
    expect(ph20.name).toBe('The Zenith');
    expect(ph20.interiorArea).toBe(468);
    expect(ph20.terraceArea).toBe(140);
    expect(ph20.elevation).toBe(80);
    expect(ph20.floorPlanId).toBe('penthouse');

    expect(getResidence('18B')?.interiorArea).toBe(402);
    expect(getResidence('19B')?.interiorArea).toBe(402);
    expect(getResidence('19B')?.status).toBe('reserved');
    expect(getResidence('15B')?.status).toBe('sold');
  });

  it('enforces odd=344 and even=352 for standard levels 3-17', () => {
    for (const r of RESIDENCES) {
      if (r.floorNumber <= 17) {
        expect(r.interiorArea).toBe(r.floorNumber % 2 === 1 ? 344 : 352);
        expect(r.terraceArea).toBe(72);
      }
    }
  });

  it('mirrors Tower A coordinates and headings properly across the spine', () => {
    const a13 = getResidence('13A')!;
    const b13 = getResidence('13B')!;
    const living = getRoomDefinition(b13, 'living')!;
    const wa = localToWorld(a13, living.eyeLocal);
    const wb = localToWorld(b13, living.eyeLocal);
    expect(wa[0]).toBeCloseTo(-wb[0], 4);
    expect(wa[1]).toBeCloseTo(wb[1], 4);
    expect(wa[2]).toBeCloseTo(wb[2], 4);

    expect(getRoomHeadingForTower(living, 'B')).toBe(0);
    const master = getRoomDefinition(b13, 'master')!;
    expect(getRoomHeadingForTower(master, 'A')).toBe(360 - master.baseHeadingDeg);
  });

  it('defines valid floor plans, room neighbours, and arrival stops', () => {
    expect(FLOOR_PLANS.residence.rooms.length).toBe(5);
    expect(FLOOR_PLANS.penthouse.rooms.length).toBe(4);
    expect(ARRIVAL_SPOTS.length).toBe(3);

    for (const plan of Object.values(FLOOR_PLANS)) {
      const ids = new Set(plan.rooms.map((r) => r.id));
      for (const room of plan.rooms) {
        for (const n of room.neighbours) {
          expect(ids.has(n)).toBe(true);
        }
      }
    }
  });
});
