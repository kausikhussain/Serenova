export type TowerId = 'A' | 'B';
export type FloorPlanId = 'residence' | 'penthouse';
export type ResidenceStatus = 'available' | 'reserved' | 'sold';
export type ExperienceView = 'tower' | 'floor' | 'room' | 'arrival';
export type ArrivalSpotId = 'entrance' | 'fountain' | 'porte-cochere';

export type Vec3 = readonly [number, number, number];

export interface RoomDefinition {
  readonly id: string;
  readonly indexLabel: string; // '01'..'05'
  readonly name: string;
  readonly subtitle: string;
  readonly description: string;
  /** Local anchor in metres inside the unmirrored Tower B floor plan (+Y up, floor surface = 0). */
  readonly markerLocal: Vec3;
  /** Eye point in metres inside the unmirrored Tower B floor plan (eye height = 1.55 m). */
  readonly eyeLocal: Vec3;
  /** Default look target inside the unmirrored Tower B floor plan. */
  readonly targetLocal: Vec3;
  /** Horizontal FOV in degrees for natural interior architectural framing. */
  readonly fov: number;
  /** Neighbouring room IDs reachable via doorway markers. */
  readonly neighbours: readonly string[];
  /** Optional intermediate waypoint when moving between rooms so camera stays inside doorways. */
  readonly portalWaypoints?: Readonly<Record<string, Vec3>>;
  /** Suggested heading (0-359 deg) for compass calibration. */
  readonly baseHeadingDeg: number;
}

export interface FloorPlanDefinition {
  readonly id: FloorPlanId;
  readonly label: string;
  readonly slabHeight: number;
  readonly ceilingHeight: number;
  readonly rooms: readonly RoomDefinition[];
}

export interface Residence {
  readonly id: string; // e.g. '13B', 'PH20'
  readonly displayLevel: string; // e.g. '13B', 'PH 20'
  readonly urlSlug: string; // e.g. '13B', 'PH20'
  readonly tower: TowerId;
  readonly floorNumber: number; // 3..20
  readonly name: string;
  readonly interiorArea: number;
  readonly terraceArea: number;
  readonly bedrooms: string;
  readonly elevation: number; // metres above ground y=0
  readonly slabHeight: number; // floor-to-floor height in metres
  readonly status: ResidenceStatus;
  readonly floorPlanId: FloorPlanId;
  readonly isPenthouseGroup: boolean;
  readonly rooms: readonly string[];
  readonly summaryTag: string; // e.g. 'Residence' | 'Penthouse' | 'Sky Residence'
}

export interface ArrivalSpotDefinition {
  readonly id: ArrivalSpotId;
  readonly indexLabel: string; // '1' | '2' | '3'
  readonly name: string;
  readonly subtitle: string;
  readonly description: string;
  readonly markerWorld: Vec3;
  readonly cameraWorld: Vec3;
  readonly targetWorld: Vec3;
  readonly fov: number;
}

/** Single metric architecture specification (+Y up, origin between towers at ground y=0, +Z south/front arrival, -Z north/city skyline). */
export const ARCHITECTURE = {
  towerA: {
    id: 'A' as TowerId,
    centerX: -8.9,
    centerZ: 0,
    minFloor: 3,
    maxFloor: 17,
    roofElevation: 70.5,
    mirrorPlan: true,
  },
  towerB: {
    id: 'B' as TowerId,
    centerX: 8.9,
    centerZ: 0,
    minFloor: 3,
    maxFloor: 20,
    crownBaseElevation: 84.6,
    crownTopElevation: 91.2,
    mirrorPlan: false,
  },
  spine: {
    width: 3.1,
    depth: 9.4,
    baseY: 0,
    topY: 73.2,
  },
  slab: {
    width: 14.8,
    depth: 19.6,
    cornerRadius: 4.9,
    thickness: 0.42,
    balconyOverhang: 1.05,
    glazingInset: 0.85,
    mullionSpacing: 1.65,
    railHeight: 1.12,
  },
  podium: {
    height: 11.4,
    level3Elevation: 12.0,
    width: 56.0,
    depth: 26.5,
    cornerRadius: 3.0,
  },
  standardFloorHeight: 3.9,
  penthouseElevation: 80.0,
  penthouseSlabHeight: 4.6,
  eyeHeight: 1.55,
  fountain: {
    centerX: 0,
    centerZ: 31.5,
    outerRadius: 9.8,
    innerBasinRadius: 8.3,
    plinthRadius: 2.8,
    jetCount: 16,
  },
  lobby: {
    frontZ: 13.25,
    canopyDepth: 8.5,
    canopyHeight: 5.8,
    canopyWidth: 16.5,
  },
} as const;

export function computeFloorElevation(floorNumber: number): number {
  if (floorNumber === 20) return ARCHITECTURE.penthouseElevation; // 80.0 m exact override
  return Number((ARCHITECTURE.podium.level3Elevation + (floorNumber - 3) * ARCHITECTURE.standardFloorHeight).toFixed(2));
}

export const FLOOR_PLANS: Readonly<Record<FloorPlanId, FloorPlanDefinition>> = {
  residence: {
    id: 'residence',
    label: 'Residence',
    slabHeight: 3.9,
    ceilingHeight: 3.45,
    rooms: [
      {
        id: 'living',
        indexLabel: '01',
        name: 'Living room',
        subtitle: 'Sunken lounge · Skyline view',
        description: 'Circular cream bouclé lounge centered around a recessed hearth, baby grand piano and sweeping skyline glass.',
        markerLocal: [2.2, 1.35, -3.55],
        eyeLocal: [1.55, 1.55, 0.25],
        targetLocal: [2.45, 1.38, -4.15],
        fov: 60,
        neighbours: ['kitchen', 'master', 'guest', 'bath'],
        baseHeadingDeg: 0,
      },
      {
        id: 'master',
        indexLabel: '02',
        name: 'Master bedroom',
        subtitle: 'Backlit amber onyx',
        description: 'Walnut panelling illuminated by a glowing amber onyx feature wall, herringbone parquet and twin corner lounge chairs.',
        markerLocal: [2.8, 1.35, 4.9],
        eyeLocal: [4.75, 1.55, 6.85],
        targetLocal: [2.45, 1.32, 2.25],
        fov: 60,
        neighbours: ['living', 'bath'],
        portalWaypoints: {
          living: [1.2, 1.55, 1.0],
        },
        baseHeadingDeg: 132,
      },
      {
        id: 'kitchen',
        indexLabel: '03',
        name: 'Kitchen & dining',
        subtitle: 'Green onyx island',
        description: 'Emerald-veined onyx waterfall island with brass bar stools, globe pendants and dining table framed by the city.',
        markerLocal: [-1.4, 1.35, -4.9],
        eyeLocal: [0.95, 1.55, -2.0],
        targetLocal: [-1.55, 1.25, -5.05],
        fov: 58,
        neighbours: ['living', 'guest'],
        baseHeadingDeg: 332,
      },
      {
        id: 'guest',
        indexLabel: '04',
        name: 'Guest suite',
        subtitle: 'Layered oak · Private wing',
        description: 'Calm guest bedroom with deep emerald upholstered headboard, warm oak study desk and private garden aspect.',
        markerLocal: [-4.4, 1.35, 3.8],
        eyeLocal: [-4.4, 1.55, 6.75],
        targetLocal: [-4.4, 1.24, 3.1],
        fov: 58,
        neighbours: ['living', 'kitchen', 'bath'],
        baseHeadingDeg: 225,
      },
      {
        id: 'bath',
        indexLabel: '05',
        name: 'Spa bath',
        subtitle: 'Honed stone · Freestanding tub',
        description: 'Double walnut floating vanity, indirect backlit mirror and oval soaking tub resting beside sheer-curtained glass.',
        markerLocal: [-1.55, 1.35, 5.2],
        eyeLocal: [-2.25, 1.58, 8.15],
        targetLocal: [-1.05, 1.02, 4.15],
        fov: 58,
        neighbours: ['master', 'guest', 'living'],
        baseHeadingDeg: 180,
      },
    ],
  },
  penthouse: {
    id: 'penthouse',
    label: 'Penthouse',
    slabHeight: 4.6,
    ceilingHeight: 4.05,
    rooms: [
      {
        id: 'grand-salon',
        indexLabel: '01',
        name: 'Grand salon',
        subtitle: 'Piano lounge · Skyline view',
        description: 'Crescent ivory seating beneath a tiered brass and crystal chandelier, ebony grand piano and panoramic city horizon.',
        markerLocal: [2.3, 1.5, -3.7],
        eyeLocal: [1.65, 1.62, 0.25],
        targetLocal: [2.55, 1.5, -4.3],
        fov: 60,
        neighbours: ['sky-spa', 'dining-gallery', 'master-suite'],
        baseHeadingDeg: 0,
      },
      {
        id: 'sky-spa',
        indexLabel: '02',
        name: 'Sky spa',
        subtitle: 'Jacuzzi above the fairways',
        description: 'Circular heated mosaic pool inset within warm teak decking, loungers, candles and unobstructed fairway horizons.',
        markerLocal: [3.2, 1.35, 4.4],
        eyeLocal: [1.35, 1.62, 2.25],
        targetLocal: [3.45, 1.05, 5.15],
        fov: 58,
        neighbours: ['grand-salon', 'dining-gallery'],
        baseHeadingDeg: 140,
      },
      {
        id: 'dining-gallery',
        indexLabel: '03',
        name: 'Dining gallery',
        subtitle: 'Twelve-seat table · Cocktail bar',
        description: 'Formal twelve-seat gallery table under a suspended linear brass luminaire flanked by an illuminated cocktail bar.',
        markerLocal: [-1.4, 1.45, -0.6],
        eyeLocal: [-4.15, 1.62, -2.0],
        targetLocal: [-0.8, 1.38, -0.5],
        fov: 56,
        neighbours: ['grand-salon', 'sky-spa', 'master-suite'],
        baseHeadingDeg: 78,
      },
      {
        id: 'master-suite',
        indexLabel: '04',
        name: 'Master suite',
        subtitle: 'Corner glazing · Dressing room',
        description: 'Private full-wing sanctuary with dark architectural joinery, walk-in island dressing room and curved fairway glass.',
        markerLocal: [-4.2, 1.35, 4.4],
        eyeLocal: [-4.6, 1.62, 7.1],
        targetLocal: [-4.15, 1.25, 3.6],
        fov: 56,
        neighbours: ['dining-gallery', 'grand-salon'],
        baseHeadingDeg: 215,
      },
    ],
  },
};

const TOWER_B_META: Record<number, { name: string; status: ResidenceStatus; displayLevel?: string; plan?: FloorPlanId; area?: number; terrace?: number; beds?: string; tag?: string }> = {
  20: {
    name: 'The Zenith',
    status: 'available',
    displayLevel: 'PH 20',
    plan: 'penthouse',
    area: 468,
    terrace: 140,
    beds: '4 + sky spa',
    tag: 'Penthouse',
  },
  19: {
    name: 'The Meridian',
    status: 'reserved',
    plan: 'penthouse',
    area: 402,
    terrace: 86,
    beds: '3 + study',
    tag: 'Penthouse',
  },
  18: {
    name: 'The Lumière',
    status: 'available',
    plan: 'penthouse',
    area: 402,
    terrace: 86,
    beds: '3 + study',
    tag: 'Penthouse',
  },
  17: { name: 'The Sirocco', status: 'reserved' },
  16: { name: 'The Aurora', status: 'available' },
  15: { name: 'The Galleria', status: 'sold' },
  14: { name: 'The Belvedere', status: 'available' },
  13: { name: 'The Tamarind', status: 'available' },
  12: { name: 'The Orchard', status: 'reserved' },
  11: { name: 'The Sky Majlis', status: 'available' },
  10: { name: 'The Mirage', status: 'available' },
  9: { name: 'The Laurel', status: 'available' },
  8: { name: 'The Solarium', status: 'reserved' },
  7: { name: 'The Cypress', status: 'available' },
  6: { name: 'The Veranda', status: 'sold' },
  5: { name: 'The Marigold', status: 'available' },
  4: { name: 'The Arcade', status: 'available' },
  3: { name: 'The Terrace', status: 'reserved' },
};

const TOWER_A_META: Record<number, { name: string; status: ResidenceStatus }> = {
  17: { name: 'The Conservatory', status: 'available' },
  16: { name: 'The Horizon', status: 'reserved' },
  15: { name: 'The Promenade', status: 'available' },
  14: { name: 'The Alabaster', status: 'sold' },
  13: { name: 'The Cedar', status: 'available' },
  12: { name: 'The Atelier', status: 'available' },
  11: { name: 'The Courtyard', status: 'reserved' },
  10: { name: 'The Pavilion', status: 'available' },
  9: { name: 'The Juniper', status: 'available' },
  8: { name: 'The Loggia', status: 'sold' },
  7: { name: 'The Saffron', status: 'available' },
  6: { name: 'The Parterre', status: 'reserved' },
  5: { name: 'The Canopy', status: 'available' },
  4: { name: 'The Briar', status: 'available' },
  3: { name: 'The Arbor', status: 'sold' },
};

function buildResidences(): Residence[] {
  const list: Residence[] = [];

  // Tower B descending (PH 20 -> 3B)
  for (let floor = 20; floor >= 3; floor--) {
    const meta = TOWER_B_META[floor]!;
    const floorPlanId: FloorPlanId = meta.plan ?? 'residence';
    const isOdd = floor % 2 === 1;
    const isPenthouseGroup = floor >= 18;
    const id = floor === 20 ? 'PH20' : `${floor}B`;
    list.push({
      id,
      displayLevel: meta.displayLevel ?? `${floor}B`,
      urlSlug: id,
      tower: 'B',
      floorNumber: floor,
      name: meta.name,
      interiorArea: meta.area ?? (isOdd ? 344 : 352),
      terraceArea: meta.terrace ?? 72,
      bedrooms: meta.beds ?? '2 + study',
      elevation: computeFloorElevation(floor),
      slabHeight: floor === 20 ? ARCHITECTURE.penthouseSlabHeight : ARCHITECTURE.standardFloorHeight,
      status: meta.status,
      floorPlanId,
      isPenthouseGroup,
      rooms: FLOOR_PLANS[floorPlanId].rooms.map((r) => r.id),
      summaryTag: meta.tag ?? 'Residence',
    });
  }

  // Tower A descending (17A -> 3A)
  for (let floor = 17; floor >= 3; floor--) {
    const meta = TOWER_A_META[floor]!;
    const isOdd = floor % 2 === 1;
    const id = `${floor}A`;
    list.push({
      id,
      displayLevel: id,
      urlSlug: id,
      tower: 'A',
      floorNumber: floor,
      name: meta.name,
      interiorArea: isOdd ? 344 : 352,
      terraceArea: 72,
      bedrooms: '2 + study',
      elevation: computeFloorElevation(floor),
      slabHeight: ARCHITECTURE.standardFloorHeight,
      status: meta.status,
      floorPlanId: 'residence',
      isPenthouseGroup: false,
      rooms: FLOOR_PLANS.residence.rooms.map((r) => r.id),
      summaryTag: 'Residence',
    });
  }

  return list;
}

export const RESIDENCES: readonly Residence[] = buildResidences();

export const RESIDENCE_BY_ID: ReadonlyMap<string, Residence> = new Map(
  RESIDENCES.map((r) => [r.id.toUpperCase(), r]),
);

export const INITIAL_SUGGESTED_RESIDENCE_ID = '11B';
export const DEFAULT_PENTHOUSE_ID = 'PH20';

export function getResidence(id: string | null | undefined): Residence | undefined {
  if (!id) return undefined;
  const normalized = id.replace(/\s+/g, '').toUpperCase();
  return RESIDENCE_BY_ID.get(normalized);
}

export function getTowerCenter(tower: TowerId): readonly [number, number] {
  return tower === 'A'
    ? [ARCHITECTURE.towerA.centerX, ARCHITECTURE.towerA.centerZ]
    : [ARCHITECTURE.towerB.centerX, ARCHITECTURE.towerB.centerZ];
}

/** Transform a local floor-plan point (unmirrored Tower B coordinates) into world space for a residence. */
export function localToWorld(residence: Residence, local: Vec3): Vec3 {
  const [cx, cz] = getTowerCenter(residence.tower);
  const mirrorX = residence.tower === 'A' ? -1 : 1;
  return [
    cx + local[0] * mirrorX,
    residence.elevation + ARCHITECTURE.slab.thickness + local[1],
    cz + local[2],
  ];
}

export function getRoomDefinition(residence: Residence, roomId: string): RoomDefinition | undefined {
  return FLOOR_PLANS[residence.floorPlanId].rooms.find((r) => r.id === roomId);
}

export function getRoomHeadingForTower(room: RoomDefinition, tower: TowerId): number {
  if (tower === 'B') return room.baseHeadingDeg;
  // Mirror heading across the N-S axis for Tower A
  return ((360 - room.baseHeadingDeg) % 360 + 360) % 360;
}

export const ARRIVAL_SPOTS: readonly ArrivalSpotDefinition[] = [
  {
    id: 'entrance',
    indexLabel: '1',
    name: 'Entrance',
    subtitle: 'Double-height lobby',
    description: 'Beneath the deep cantilevered bronze canopy and timber soffit into the sunlit marble lobby.',
    markerWorld: [-7.2, 5.2, 17.5],
    cameraWorld: [-10.8, 2.55, 29.8],
    targetWorld: [-4.6, 3.3, 12.2],
    fov: 48,
  },
  {
    id: 'fountain',
    indexLabel: '2',
    name: 'Fountain court',
    subtitle: 'Drop-off by the water',
    description: 'Concentric stone basin framed by 16 arcing jets, reflective water veil and warm dusk illumination.',
    markerWorld: [0.0, 4.9, 31.5],
    cameraWorld: [-14.5, 5.6, 54.5],
    targetWorld: [0.6, 3.8, 25.0],
    fov: 46,
  },
  {
    id: 'porte-cochere',
    indexLabel: '3',
    name: 'Porte-cochère',
    subtitle: 'Private drive-in',
    description: 'Sheltered curved arrival pavilion for residents, surrounded by clipped hedges, palms and garden bollards.',
    markerWorld: [16.5, 4.6, 17.5],
    cameraWorld: [29.5, 3.4, 34.0],
    targetWorld: [12.8, 3.1, 15.0],
    fov: 46,
  },
];

export function getArrivalSpot(id: ArrivalSpotId): ArrivalSpotDefinition {
  return ARRIVAL_SPOTS.find((s) => s.id === id) ?? ARRIVAL_SPOTS[1]!;
}

/** Deterministic PRNG helper (mulberry32) used across windows, skyline, trees, and furnishings. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
