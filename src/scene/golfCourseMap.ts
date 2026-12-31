import * as THREE from 'three';

/**
 * Procedural 18-hole golf course SDF map baked ONCE at startup.
 * Encodes fairways, greens, sand bunkers, lakes/water hazards, and cart paths
 * into RGBA channels so the ground shader has razor-sharp edges at any zoom level
 * and the tree instancer shares the exact same exclusion function (no trees on fairways/lakes!).
 */
export const GOLF_WORLD_EXTENT = 720; // covers [-360..+360] m in X and Z

interface EllipseZone {
  x: number;
  z: number;
  rx: number;
  rz: number;
  rot: number;
}

const LAKES: readonly EllipseZone[] = [
  // Prominent left & right dusk-reflecting lakes matching 01-hero.jpg / 03 / 04!
  { x: -125, z: -78, rx: 82, rz: 24, rot: 0.08 },
  { x: 112, z: -64, rx: 74, rz: 21, rot: -0.06 },
  { x: -78, z: -138, rx: 46, rz: 14, rot: 0.14 },
  { x: 165, z: -148, rx: 52, rz: 16, rot: -0.1 },
  { x: -165, z: 68, rx: 42, rz: 18, rot: 0.35 },
  { x: 152, z: 88, rx: 38, rz: 16, rot: -0.24 },
];

const FAIRWAYS: readonly EllipseZone[] = [
  // 18 sweeping organic fairway corridors surrounding the twin towers
  { x: -70, z: -26, rx: 55, rz: 18, rot: 0.32 },
  { x: 76, z: -22, rx: 58, rz: 17, rot: -0.28 },
  { x: -125, z: -32, rx: 48, rz: 15, rot: -0.12 },
  { x: 138, z: -20, rx: 54, rz: 17, rot: 0.22 },
  { x: -42, z: -102, rx: 64, rz: 16, rot: 0.08 },
  { x: 58, z: -108, rx: 62, rz: 15, rot: -0.14 },
  { x: -162, z: -128, rx: 66, rz: 16, rot: 0.26 },
  { x: 16, z: -165, rx: 78, rz: 18, rot: 0.02 },
  { x: -105, z: -185, rx: 62, rz: 16, rot: -0.18 },
  { x: 112, z: -182, rx: 64, rz: 16, rot: 0.16 },
  { x: -84, z: 42, rx: 52, rz: 17, rot: -0.45 },
  { x: 88, z: 46, rx: 54, rz: 17, rot: 0.38 },
  { x: -158, z: 16, rx: 52, rz: 15, rot: 0.15 },
  { x: 168, z: 32, rx: 48, rz: 15, rot: -0.18 },
  { x: -45, z: 112, rx: 62, rz: 16, rot: 0.14 },
  { x: 58, z: 118, rx: 58, rz: 16, rot: -0.12 },
  { x: -132, z: 138, rx: 55, rz: 15, rot: 0.3 },
  { x: 134, z: 148, rx: 58, rz: 15, rot: -0.25 },
];

const GREENS: readonly EllipseZone[] = [
  { x: -64, z: -48, rx: 14, rz: 10, rot: 0.2 },
  { x: 74, z: -46, rx: 15, rz: 10, rot: -0.15 },
  { x: 122, z: -14, rx: 14, rz: 9, rot: 0.3 },
  { x: -132, z: -18, rx: 13, rz: 9, rot: -0.2 },
  { x: 42, z: -96, rx: 15, rz: 10, rot: 0.1 },
  { x: -54, z: -94, rx: 14, rz: 10, rot: -0.1 },
  { x: 95, z: 22, rx: 13, rz: 9, rot: 0.2 },
  { x: -92, z: 28, rx: 13, rz: 9, rot: -0.3 },
  { x: 145, z: -85, rx: 14, rz: 10, rot: 0.05 },
  { x: -156, z: -96, rx: 14, rz: 10, rot: -0.25 },
];

const BUNKERS: readonly EllipseZone[] = [
  { x: 64, z: -32, rx: 9.5, rz: 4.5, rot: 0.25 },
  { x: 88, z: -44, rx: 7.5, rz: 3.8, rot: -0.4 },
  { x: -56, z: -36, rx: 8.5, rz: 4.2, rot: -0.2 },
  { x: -102, z: -22, rx: 7.0, rz: 3.6, rot: 0.18 },
  { x: 52, z: -102, rx: 8.0, rz: 3.8, rot: -0.12 },
  { x: -42, z: -88, rx: 7.5, rz: 3.5, rot: 0.3 },
  { x: 106, z: 16, rx: 8.0, rz: 4.0, rot: -0.35 },
  { x: -82, z: 18, rx: 6.5, rz: 3.5, rot: 0.2 },
  { x: 142, z: -24, rx: 9.0, rz: 4.2, rot: 0.1 },
];

function ellipseSignedDist(x: number, z: number, e: EllipseZone): number {
  const dx = x - e.x;
  const dz = z - e.z;
  const c = Math.cos(-e.rot);
  const s = Math.sin(-e.rot);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  // Approximate Euclidean distance near boundary
  const k0 = Math.hypot(lx / e.rx, lz / e.rz);
  if (k0 < 1e-4) return -Math.min(e.rx, e.rz);
  const k1 = Math.hypot(lx / (e.rx * e.rx), lz / (e.rz * e.rz));
  return (k0 * (k0 - 1)) / Math.max(1e-4, k1);
}

function minZoneDist(x: number, z: number, zones: readonly EllipseZone[]): number {
  let d = 9999;
  for (let i = 0; i < zones.length; i++) {
    const zd = ellipseSignedDist(x, z, zones[i]!);
    if (zd < d) d = zd;
  }
  return d;
}

/** Shared exclusion check so trees NEVER spawn on fairways, greens, bunkers, lakes, arrival drive, or podium footprint. */
export function canPlantTreeAt(x: number, z: number): boolean {
  // Keep podium, arrival court & circular drive clear
  if (Math.abs(x) < 34 && z > -24 && z < 60) return false;
  // Keep clear front hero sightline to the towers & fountain court
  if (Math.abs(x) < 28 && z >= 60 && z < 165) return false;
  if (minZoneDist(x, z, LAKES) < 4.5) return false;
  if (minZoneDist(x, z, GREENS) < 4.0) return false;
  if (minZoneDist(x, z, BUNKERS) < 2.5) return false;
  if (minZoneDist(x, z, FAIRWAYS) < 1.8) return false;
  return true;
}

export interface GolfCourseMap {
  /** R = fairway mask, G = green/bunker encoded, B = lake mask, A = cart path mask. */
  texture: THREE.DataTexture;
  dispose: () => void;
}

export function generateGolfCourseMap(resolution = 512): GolfCourseMap {
  const data = new Uint8Array(resolution * resolution * 4);
  const half = GOLF_WORLD_EXTENT * 0.5;
  const encodeDist = (d: number, range = 20) =>
    Math.max(0, Math.min(255, Math.round((0.5 - d / (range * 2)) * 255)));

  for (let iy = 0; iy < resolution; iy++) {
    const z = ((iy + 0.5) / resolution) * GOLF_WORLD_EXTENT - half;
    for (let ix = 0; ix < resolution; ix++) {
      const x = ((ix + 0.5) / resolution) * GOLF_WORLD_EXTENT - half;
      const idx = (iy * resolution + ix) * 4;

      const dFair = minZoneDist(x, z, FAIRWAYS);
      const dGreen = minZoneDist(x, z, GREENS);
      const dBunker = minZoneDist(x, z, BUNKERS);
      const dLake = minZoneDist(x, z, LAKES);

      // R: fairway SDF (>128 inside fairway)
      data[idx] = encodeDist(dFair, 14);
      // G: green inside >180, bunker <80, neutral 128
      let gVal = 128;
      if (dGreen < 6) {
        gVal = Math.max(gVal, 128 + Math.round(((6 - dGreen) / 10) * 127));
      }
      if (dBunker < 4) {
        gVal = Math.min(gVal, Math.max(0, Math.round(128 - ((4 - dBunker) / 8) * 128)));
      }
      data[idx + 1] = Math.max(0, Math.min(255, gVal));
      // B: lake SDF (>128 inside water)
      data[idx + 2] = encodeDist(dLake, 12);
      // A: subtle winding cart path ring around property & outer loop
      const rRing = Math.hypot(x, z - 8);
      const dLoop = Math.abs(rRing - 62);
      const dWestPath = Math.abs(z - (Math.sin(x * 0.025) * 18 - 42)) - 1.2;
      const dPath = Math.min(dLoop - 1.1, x < -26 ? dWestPath : 999);
      data[idx + 3] = dPath < 3 ? Math.max(0, Math.min(255, Math.round((3 - dPath) * 60))) : 0;
    }
  }

  const texture = new THREE.DataTexture(data, resolution, resolution, THREE.RGBAFormat);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;

  return {
    texture,
    dispose: () => texture.dispose(),
  };
}
