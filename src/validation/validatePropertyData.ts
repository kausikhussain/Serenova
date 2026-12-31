import {
  ARRIVAL_SPOTS,
  FLOOR_PLANS,
  RESIDENCES,
  getResidence,
  type Residence,
} from '../data/property';
import { validateAssetManifest } from '../data/assets';

export interface PropertyValidationReport {
  valid: boolean;
  errors: string[];
  residenceCount: number;
  towerACount: number;
  towerBCount: number;
}

/**
 * Runtime schema and consistency validator for the single-source property manifest.
 * Verifies all 33 residences, tower counts, unique IDs/labels, positive metrics,
 * valid floor plan & room links, and arrival stop coordinates before rendering.
 */
export function validatePropertyManifest(
  residences: readonly Residence[] = RESIDENCES,
): PropertyValidationReport {
  const errors: string[] = [];

  if (residences.length !== 33) {
    errors.push(`Expected 33 residences, found ${residences.length}.`);
  }

  const towerA = residences.filter((r) => r.tower === 'A');
  const towerB = residences.filter((r) => r.tower === 'B');
  if (towerA.length !== 15) {
    errors.push(`Expected 15 residences in Tower A, found ${towerA.length}.`);
  }
  if (towerB.length !== 18) {
    errors.push(`Expected 18 residences in Tower B, found ${towerB.length}.`);
  }

  const seenIds = new Set<string>();
  const seenLabels = new Set<string>();

  for (const res of residences) {
    if (seenIds.has(res.id)) {
      errors.push(`Duplicate residence ID: ${res.id}`);
    }
    seenIds.add(res.id);

    if (seenLabels.has(res.displayLevel)) {
      errors.push(`Duplicate displayLevel: ${res.displayLevel}`);
    }
    seenLabels.add(res.displayLevel);

    if (res.interiorArea <= 0 || res.terraceArea <= 0 || res.elevation <= 0 || res.slabHeight <= 0) {
      errors.push(`Non-positive metric on residence ${res.id}`);
    }

    if (!['available', 'reserved', 'sold'].includes(res.status)) {
      errors.push(`Invalid status "${res.status}" on residence ${res.id}`);
    }

    const plan = FLOOR_PLANS[res.floorPlanId];
    if (!plan) {
      errors.push(`Missing floor plan "${res.floorPlanId}" for ${res.id}`);
      continue;
    }

    const planRoomIds = new Set(plan.rooms.map((rm) => rm.id));
    if (res.rooms.length === 0) {
      errors.push(`Residence ${res.id} has no room entries.`);
    }
    for (const rid of res.rooms) {
      if (!planRoomIds.has(rid)) {
        errors.push(`Residence ${res.id} references unknown room "${rid}".`);
      }
    }
  }

  for (const [planId, plan] of Object.entries(FLOOR_PLANS)) {
    const roomIds = new Set(plan.rooms.map((r) => r.id));
    for (const room of plan.rooms) {
      for (const n of room.neighbours) {
        if (!roomIds.has(n)) {
          errors.push(`Floor plan "${planId}" room "${room.id}" references missing neighbour "${n}".`);
        }
      }
      if (room.eyeLocal.some((v) => !Number.isFinite(v)) || room.targetLocal.some((v) => !Number.isFinite(v))) {
        errors.push(`Floor plan "${planId}" room "${room.id}" has non-finite camera coordinates.`);
      }
    }
  }

  if (ARRIVAL_SPOTS.length !== 3) {
    errors.push(`Expected 3 arrival spots, found ${ARRIVAL_SPOTS.length}.`);
  }
  for (const spot of ARRIVAL_SPOTS) {
    if (spot.cameraWorld.some((v) => !Number.isFinite(v)) || spot.targetWorld.some((v) => !Number.isFinite(v))) {
      errors.push(`Arrival spot "${spot.id}" has non-finite camera coordinates.`);
    }
  }

  // Named benchmark checks
  if (getResidence('13B')?.elevation !== 51) errors.push('13B elevation must equal 51 m.');
  if (getResidence('PH20')?.elevation !== 80) errors.push('PH20 elevation must equal 80 m.');

  // Central asset manifest check
  const assetCheck = validateAssetManifest();
  if (!assetCheck.valid) {
    errors.push(...assetCheck.errors);
  }

  return {
    valid: errors.length === 0,
    errors,
    residenceCount: residences.length,
    towerACount: towerA.length,
    towerBCount: towerB.length,
  };
}
