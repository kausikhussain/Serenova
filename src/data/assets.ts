export type AssetPriority = 'P0' | 'P1' | 'P2' | 'P3';
export type AssetKind = 'procedural-texture' | 'sdf-map' | 'font-subset' | 'shader' | 'panorama-slot';

export interface AssetDescriptor {
  readonly id: string;
  readonly location: string;
  readonly kind: AssetKind;
  readonly resolution: string;
  readonly estimatedMemoryBytes: number;
  readonly priority: AssetPriority;
  readonly deviceVariant: 'all' | 'desktop-full-mobile-half' | 'desktop-only';
  readonly format: 'canvas-rgba' | 'data-rgba8' | 'woff2' | 'glsl' | 'avif-ktx2-planned';
  readonly dependencies: readonly string[];
}

const RES_1024 = 1024 * 512 * 4;
const RES_256 = 256 * 256 * 4;
const RES_512 = 512 * 512 * 4;
const RES_4K_PANO = 4096 * 2048 * 4; // 32 MiB RGBA8 uncompressed GPU footprint

export const ASSET_MANIFEST: readonly AssetDescriptor[] = [
  {
    id: 'font-cormorant-latin',
    location: '@fontsource/cormorant-garamond/latin-400..600.woff2',
    kind: 'font-subset',
    resolution: 'vector',
    estimatedMemoryBytes: 118_000,
    priority: 'P0',
    deviceVariant: 'all',
    format: 'woff2',
    dependencies: [],
  },
  {
    id: 'font-inter-latin',
    location: '@fontsource/inter/latin-400..600.woff2',
    kind: 'font-subset',
    resolution: 'vector',
    estimatedMemoryBytes: 73_000,
    priority: 'P0',
    deviceVariant: 'all',
    format: 'woff2',
    dependencies: [],
  },
  {
    id: 'tex-interior-atlas',
    location: 'procedural:src/scene/textures.ts#buildInteriorAtlas',
    kind: 'procedural-texture',
    resolution: '1024x512',
    estimatedMemoryBytes: RES_1024,
    priority: 'P0',
    deviceVariant: 'all',
    format: 'canvas-rgba',
    dependencies: [],
  },
  {
    id: 'tex-city-window-atlas',
    location: 'procedural:src/scene/textures.ts#buildCityWindowAtlas',
    kind: 'procedural-texture',
    resolution: '256x512',
    estimatedMemoryBytes: 256 * 512 * 4,
    priority: 'P0',
    deviceVariant: 'all',
    format: 'canvas-rgba',
    dependencies: [],
  },
  {
    id: 'sdf-golf-course',
    location: 'procedural:src/scene/golfCourseMap.ts#generateGolfCourseMap',
    kind: 'sdf-map',
    resolution: '512x512',
    estimatedMemoryBytes: RES_512,
    priority: 'P0',
    deviceVariant: 'all',
    format: 'data-rgba8',
    dependencies: [],
  },
  {
    id: 'tex-travertine',
    location: 'procedural:src/scene/textures.ts#buildTravertine',
    kind: 'procedural-texture',
    resolution: '256x256',
    estimatedMemoryBytes: RES_256 * 2,
    priority: 'P1',
    deviceVariant: 'desktop-full-mobile-half',
    format: 'canvas-rgba',
    dependencies: [],
  },
  {
    id: 'tex-herringbone-walnut',
    location: 'procedural:src/scene/textures.ts#buildHerringboneWalnut',
    kind: 'procedural-texture',
    resolution: '256x256',
    estimatedMemoryBytes: RES_256,
    priority: 'P1',
    deviceVariant: 'desktop-full-mobile-half',
    format: 'canvas-rgba',
    dependencies: [],
  },
  {
    id: 'tex-emerald-onyx',
    location: 'procedural:src/scene/textures.ts#buildEmeraldOnyx',
    kind: 'procedural-texture',
    resolution: '256x256',
    estimatedMemoryBytes: RES_256,
    priority: 'P1',
    deviceVariant: 'all',
    format: 'canvas-rgba',
    dependencies: [],
  },
  {
    id: 'tex-amber-onyx',
    location: 'procedural:src/scene/textures.ts#buildAmberOnyx',
    kind: 'procedural-texture',
    resolution: '256x256',
    estimatedMemoryBytes: RES_256,
    priority: 'P1',
    deviceVariant: 'all',
    format: 'canvas-rgba',
    dependencies: [],
  },
  {
    id: 'tex-boucle',
    location: 'procedural:src/scene/textures.ts#buildBoucle',
    kind: 'procedural-texture',
    resolution: '128x128',
    estimatedMemoryBytes: 128 * 128 * 4 * 2,
    priority: 'P1',
    deviceVariant: 'all',
    format: 'canvas-rgba',
    dependencies: [],
  },
  {
    id: 'tex-teak-and-soffit',
    location: 'procedural:src/scene/textures.ts#buildWoodPlanks',
    kind: 'procedural-texture',
    resolution: '256x256',
    estimatedMemoryBytes: RES_256 * 2,
    priority: 'P2',
    deviceVariant: 'all',
    format: 'canvas-rgba',
    dependencies: [],
  },
  {
    id: 'tex-asphalt',
    location: 'procedural:src/scene/textures.ts#buildAsphalt',
    kind: 'procedural-texture',
    resolution: '256x256',
    estimatedMemoryBytes: RES_256,
    priority: 'P2',
    deviceVariant: 'all',
    format: 'canvas-rgba',
    dependencies: [],
  },
  {
    id: 'pano-cycles-batch-slot',
    location: 'pipeline/blender/render_panoramas.py -> public/assets/panoramas/{tower}-{room}-{time}.avif',
    kind: 'panorama-slot',
    resolution: '4096x2048 (1024x512 preview)',
    estimatedMemoryBytes: RES_4K_PANO,
    priority: 'P3',
    deviceVariant: 'desktop-full-mobile-half',
    format: 'avif-ktx2-planned',
    dependencies: ['tex-travertine', 'tex-herringbone-walnut', 'tex-emerald-onyx', 'tex-amber-onyx'],
  },
];

export function validateAssetManifest(): { valid: boolean; errors: string[]; totalP0Bytes: number } {
  const errors: string[] = [];
  const ids = new Set<string>();
  let totalP0Bytes = 0;

  for (const item of ASSET_MANIFEST) {
    if (ids.has(item.id)) errors.push(`Duplicate asset id: ${item.id}`);
    ids.add(item.id);
    if (item.estimatedMemoryBytes <= 0) errors.push(`Invalid memory estimate for ${item.id}`);
    if (item.priority === 'P0') totalP0Bytes += item.estimatedMemoryBytes;
  }

  for (const item of ASSET_MANIFEST) {
    for (const dep of item.dependencies) {
      if (!ids.has(dep)) errors.push(`Asset ${item.id} depends on missing asset ${dep}`);
    }
  }

  return { valid: errors.length === 0, errors, totalP0Bytes };
}
