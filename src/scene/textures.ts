import * as THREE from 'three';
import { mulberry32 } from '../data/property';

export interface ProceduralTextureSet {
  travertine: THREE.CanvasTexture;
  travertineRough: THREE.CanvasTexture;
  herringboneWalnut: THREE.CanvasTexture;
  emeraldOnyx: THREE.CanvasTexture;
  amberOnyx: THREE.CanvasTexture;
  boucle: THREE.CanvasTexture;
  boucleBump: THREE.CanvasTexture;
  teakDeck: THREE.CanvasTexture;
  darkTimberSoffit: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  artworkAmber: THREE.CanvasTexture;
  artworkEmerald: THREE.CanvasTexture;
  interiorAtlas: THREE.CanvasTexture;
  cityWindowAtlas: THREE.CanvasTexture;
  rugNeutral: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function toTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  srgb = true,
  clamp = false,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function valueNoise2D(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const h = (ix: number, iy: number) => {
    let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
    n = (n ^ (n >>> 13)) | 0;
    n = Math.imul(n, 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = h(xi, yi);
  const b = h(xi + 1, yi);
  const c = h(xi, yi + 1);
  const d = h(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number, seed: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2D(x * freq, y * freq, seed + i * 31) * amp;
    freq *= 2.02;
    amp *= 0.5;
  }
  return sum;
}

function buildTravertine(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const [rc, rctx] = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const rimg = rctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const n1 = fbm(x * 0.035, y * 0.018, 11, 4);
      const vein = Math.pow(Math.abs(Math.sin((y * 0.045 + n1 * 4.2) * Math.PI)), 6);
      const grain = fbm(x * 0.14, y * 0.14, 29, 2);
      const base = 216 + (n1 - 0.5) * 24 - vein * 28 + (grain - 0.5) * 10;
      // Subtle tile seams (2x2 large honed slabs)
      const seam = x % 128 < 2 || y % 128 < 2 ? 0.86 : 1.0;

      img.data[idx] = Math.min(255, Math.max(0, base * 1.02 * seam));
      img.data[idx + 1] = Math.min(255, Math.max(0, base * 0.96 * seam));
      img.data[idx + 2] = Math.min(255, Math.max(0, base * 0.86 * seam));
      img.data[idx + 3] = 255;

      const rv = Math.round((56 + vein * 48 + (grain - 0.5) * 20) * (seam < 1 ? 1.8 : 1.0));
      rimg.data[idx] = rv;
      rimg.data[idx + 1] = rv;
      rimg.data[idx + 2] = rv;
      rimg.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  rctx.putImageData(rimg, 0, 0);
  return [toTexture(c, 3, 4, true), toTexture(rc, 3, 4, false)];
}

function buildHerringboneWalnut(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#533522';
  ctx.fillRect(0, 0, size, size);
  const rand = mulberry32(808);
  const plankW = 32;
  const plankH = 8;

  for (let row = -8; row < 48; row++) {
    for (let col = -4; col < 14; col++) {
      const shade = 0.72 + rand() * 0.42;
      const r = Math.min(255, Math.round(98 * shade));
      const g = Math.min(255, Math.round(62 * shade));
      const b = Math.min(255, Math.round(37 * shade));
      ctx.save();
      ctx.translate(col * 32 + (row % 2) * 16, row * 12);
      ctx.rotate((row % 2 === 0 ? 1 : -1) * (Math.PI / 4));
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(0, 0, plankW - 1, plankH - 1);
      // subtle wood streaks
      ctx.fillStyle = 'rgba(25, 14, 7, 0.14)';
      ctx.fillRect(0, 2, plankW - 1, 1);
      ctx.fillRect(0, 5, plankW - 1, 1);
      ctx.restore();
    }
  }
  return toTexture(c, 4, 4, true);
}

function buildEmeraldOnyx(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const w = fbm(x * 0.025, y * 0.025, 44, 5);
      const streak = Math.sin((x * 0.04 + y * 0.025 + w * 5.5) * Math.PI);
      const brightVein = Math.pow(Math.max(0, 1 - Math.abs(streak) * 4.2), 3);
      const goldVein = Math.pow(Math.max(0, 1 - Math.abs(streak + 0.32) * 7.5), 4);
      const depth = 0.45 + w * 0.65;

      const r = 18 * depth + brightVein * 195 + goldVein * 170;
      const g = 74 * depth + brightVein * 205 + goldVein * 145;
      const b = 56 * depth + brightVein * 195 + goldVein * 90;
      img.data[idx] = Math.min(255, r);
      img.data[idx + 1] = Math.min(255, g);
      img.data[idx + 2] = Math.min(255, b);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTexture(c, 1, 1, true);
}

function buildAmberOnyx(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const u = x / size;
      const v = y / size;
      // Soft radial backlight falloff + swirling translucent amber clouds
      const glow = 1.0 - Math.hypot(u - 0.5, v - 0.48) * 0.65;
      const w = fbm(x * 0.028, y * 0.022, 77, 5);
      const vein = Math.pow(Math.abs(Math.sin((u * 3.8 + v * 2.1 + w * 3.4) * Math.PI)), 2.2);
      const intensity = Math.max(0.28, glow) * (0.68 + vein * 0.42);
      img.data[idx] = Math.min(255, 255 * Math.min(1, intensity * 1.15));
      img.data[idx + 1] = Math.min(255, (165 + vein * 75) * Math.min(1, intensity));
      img.data[idx + 2] = Math.min(255, (68 + vein * 130) * Math.min(1, intensity));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTexture(c, 1, 1, true, true);
}

function buildBoucle(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const size = 128;
  const [c, ctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const bimg = bctx.createImageData(size, size);
  const rand = mulberry32(414);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const weave = valueNoise2D(x * 0.65, y * 0.65, 9) * 0.6 + rand() * 0.4;
      const base = 222 + (weave - 0.5) * 26;
      img.data[idx] = Math.min(255, base * 1.01);
      img.data[idx + 1] = Math.min(255, base * 0.96);
      img.data[idx + 2] = Math.min(255, base * 0.88);
      img.data[idx + 3] = 255;
      const bv = Math.round(weave * 255);
      bimg.data[idx] = bv;
      bimg.data[idx + 1] = bv;
      bimg.data[idx + 2] = bv;
      bimg.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  bctx.putImageData(bimg, 0, 0);
  return [toTexture(c, 5, 5, true), toTexture(bc, 5, 5, false)];
}

function buildWoodPlanks(baseHex: [number, number, number], seamAlpha: number, repeatX: number, repeatY: number): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const rand = mulberry32(baseHex[0] * 13 + baseHex[1]);
  const planks = 12;
  const ph = size / planks;
  for (let i = 0; i < planks; i++) {
    const shade = 0.82 + rand() * 0.3;
    const r = Math.min(255, Math.round(baseHex[0] * shade));
    const g = Math.min(255, Math.round(baseHex[1] * shade));
    const b = Math.min(255, Math.round(baseHex[2] * shade));
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, i * ph, size, ph);
    // wood grain lines
    for (let j = 0; j < 7; j++) {
      ctx.fillStyle = `rgba(18, 10, 5, ${(0.06 + rand() * 0.1).toFixed(3)})`;
      ctx.fillRect(0, i * ph + rand() * (ph - 2), size, 1.2);
    }
    // dark plank groove
    ctx.fillStyle = `rgba(12, 8, 5, ${seamAlpha})`;
    ctx.fillRect(0, i * ph, size, 1.8);
  }
  return toTexture(c, repeatX, repeatY, true);
}

function buildAsphalt(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const rand = mulberry32(99);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const macro = fbm(x * 0.04, y * 0.04, 15, 3);
      const grit = rand();
      const v = 54 + (macro - 0.5) * 18 + (grit - 0.5) * 20;
      img.data[idx] = v * 0.98;
      img.data[idx + 1] = v * 0.99;
      img.data[idx + 2] = v * 1.05;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTexture(c, 8, 8, true);
}

function buildArtworkAmber(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 320);
  const g = ctx.createLinearGradient(0, 0, 0, 320);
  g.addColorStop(0, '#c8591c');
  g.addColorStop(0.45, '#e87e22');
  g.addColorStop(0.65, '#8f3011');
  g.addColorStop(1, '#3b1c0e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 320);
  ctx.fillStyle = 'rgba(248, 178, 72, 0.72)';
  ctx.fillRect(24, 34, 208, 128);
  ctx.fillStyle = 'rgba(72, 24, 10, 0.78)';
  ctx.fillRect(24, 184, 208, 42);
  ctx.fillStyle = 'rgba(218, 92, 26, 0.65)';
  ctx.fillRect(24, 232, 208, 62);
  return toTexture(c, 1, 1, true, true);
}

function buildArtworkEmerald(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(320, 256);
  const g = ctx.createLinearGradient(0, 0, 320, 256);
  g.addColorStop(0, '#0d3b2c');
  g.addColorStop(0.55, '#195440');
  g.addColorStop(1, '#08261c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 320, 256);
  // Crisp gold leaf horizon bars matching 12-grand-salon.jpg
  ctx.fillStyle = '#c89b3f';
  ctx.fillRect(108, 98, 140, 26);
  ctx.fillStyle = '#e0bc66';
  ctx.fillRect(146, 120, 128, 18);
  ctx.fillStyle = '#8b6825';
  ctx.fillRect(88, 134, 104, 14);
  return toTexture(c, 1, 1, true, true);
}

function buildRugNeutral(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#9e8f81';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#b4a697';
  ctx.fillRect(26, 26, size - 52, size - 52);
  ctx.fillStyle = '#867668';
  ctx.fillRect(58, 58, size - 116, size - 116);
  ctx.fillStyle = '#c2b6a7';
  ctx.fillRect(82, 82, size - 164, size - 164);
  return toTexture(c, 1, 1, true, true);
}

/**
 * 4x2 atlas of furnished warm luxury rooms sampled by the GLSL ray-box interior-mapping shader
 * behind every tower window. Top row = bright warm evening rooms, bottom row = softer/cooler rooms.
 */
function buildInteriorAtlas(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const [c, ctx] = makeCanvas(w, h);
  const cw = w / 4;
  const ch = h / 2;

  const palettes = [
    // Row 0: warm living / lounge / master / dining
    { wall: '#e8d7be', ceil: '#f6ede0', floor: '#82644a', glow: '#ffd699', accent: '#6d4b31', lamp: '#fff1d2', kind: 'living' },
    { wall: '#dfd0ba', ceil: '#f4ece0', floor: '#61412b', glow: '#ffc97d', accent: '#b87638', lamp: '#ffe7bd', kind: 'bedroom' },
    { wall: '#efe4d3', ceil: '#fbf6ef', floor: '#9c8369', glow: '#ffe1b3', accent: '#1f5a46', lamp: '#fff5e2', kind: 'kitchen' },
    { wall: '#d8c8b3', ceil: '#efe5d6', floor: '#583b28', glow: '#ffd08f', accent: '#3d332c', lamp: '#ffe4b5', kind: 'study' },
    // Row 1: dimmer / cool twilight / subtle occupied variations
    { wall: '#a89a8b', ceil: '#c7baa8', floor: '#4f3a2a', glow: '#ffbf70', accent: '#2f2925', lamp: '#ffdfad', kind: 'living' },
    { wall: '#9a8c7e', ceil: '#b8ab9a', floor: '#3e2c20', glow: '#f5b262', accent: '#193c31', lamp: '#ffcf8f', kind: 'bedroom' },
    { wall: '#b8aa99', ceil: '#d6c8b6', floor: '#5f4938', glow: '#ffd28e', accent: '#5a3d28', lamp: '#ffe7bf', kind: 'kitchen' },
    { wall: '#5c5856', ceil: '#706a65', floor: '#2a2623', glow: '#8e847b', accent: '#1c1a18', lamp: '#ada295', kind: 'dim' },
  ] as const;

  palettes.forEach((p, idx) => {
    const gx = (idx % 4) * cw;
    const gy = Math.floor(idx / 4) * ch;

    // Back wall gradient
    const wg = ctx.createLinearGradient(gx, gy, gx, gy + ch);
    wg.addColorStop(0, p.ceil);
    wg.addColorStop(0.22, p.wall);
    wg.addColorStop(0.76, p.wall);
    wg.addColorStop(1, p.floor);
    ctx.fillStyle = wg;
    ctx.fillRect(gx, gy, cw, ch);

    // Ceiling warm cove glow
    const cg = ctx.createRadialGradient(gx + cw * 0.5, gy + ch * 0.14, 10, gx + cw * 0.5, gy + ch * 0.25, cw * 0.52);
    cg.addColorStop(0, p.lamp);
    cg.addColorStop(0.55, `${p.glow}55`);
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(gx, gy, cw, ch);

    // Subtle recessed downlights
    if (p.kind !== 'dim') {
      ctx.fillStyle = p.lamp;
      ctx.beginPath();
      ctx.arc(gx + cw * 0.3, gy + ch * 0.1, 5, 0, Math.PI * 2);
      ctx.arc(gx + cw * 0.7, gy + ch * 0.1, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Side architectural curtains
    ctx.fillStyle = p.kind === 'dim' ? 'rgba(40,36,34,0.6)' : 'rgba(239,233,223,0.45)';
    ctx.fillRect(gx, gy, 24, ch);
    ctx.fillRect(gx + cw - 24, gy, 24, ch);

    // Furniture silhouette matching real residence rooms
    ctx.fillStyle = p.accent;
    if (p.kind === 'living') {
      // Sunken sofa + warm artwork + pendant
      ctx.fillStyle = '#e6dac8';
      ctx.fillRect(gx + cw * 0.2, gy + ch * 0.62, cw * 0.6, ch * 0.14);
      ctx.fillStyle = p.accent;
      ctx.fillRect(gx + cw * 0.36, gy + ch * 0.3, cw * 0.28, ch * 0.22);
      ctx.fillStyle = '#ffcb74';
      ctx.fillRect(gx + cw * 0.4, gy + ch * 0.33, cw * 0.2, ch * 0.16);
    } else if (p.kind === 'bedroom') {
      // Glowing amber onyx panel behind bed!
      const og = ctx.createRadialGradient(gx + cw * 0.5, gy + ch * 0.44, 8, gx + cw * 0.5, gy + ch * 0.44, cw * 0.28);
      og.addColorStop(0, '#ffeec2');
      og.addColorStop(0.55, '#f0a642');
      og.addColorStop(1, '#5a3319');
      ctx.fillStyle = og;
      ctx.fillRect(gx + cw * 0.3, gy + ch * 0.28, cw * 0.4, ch * 0.34);
      ctx.fillStyle = '#f2eae0';
      ctx.fillRect(gx + cw * 0.28, gy + ch * 0.56, cw * 0.44, ch * 0.18);
      ctx.fillStyle = '#b97b46';
      ctx.fillRect(gx + cw * 0.28, gy + ch * 0.66, cw * 0.44, ch * 0.06);
    } else if (p.kind === 'kitchen') {
      // Emerald island + dark tall cabinets + globes
      ctx.fillStyle = '#33241a';
      ctx.fillRect(gx + cw * 0.15, gy + ch * 0.2, cw * 0.7, ch * 0.48);
      ctx.fillStyle = '#1d624d';
      ctx.fillRect(gx + cw * 0.22, gy + ch * 0.56, cw * 0.56, ch * 0.2);
      ctx.fillStyle = p.lamp;
      ctx.beginPath();
      ctx.arc(gx + cw * 0.38, gy + ch * 0.32, 8, 0, Math.PI * 2);
      ctx.arc(gx + cw * 0.5, gy + ch * 0.32, 8, 0, Math.PI * 2);
      ctx.arc(gx + cw * 0.62, gy + ch * 0.32, 8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(gx + cw * 0.28, gy + ch * 0.48, cw * 0.44, ch * 0.26);
      ctx.fillStyle = p.glow;
      ctx.fillRect(gx + cw * 0.44, gy + ch * 0.36, 16, 14);
    }

    // Warm floor strip & table lamps
    if (p.kind !== 'dim') {
      ctx.fillStyle = '#ffe5b4';
      ctx.beginPath();
      ctx.arc(gx + cw * 0.24, gy + ch * 0.52, 7, 0, Math.PI * 2);
      ctx.arc(gx + cw * 0.76, gy + ch * 0.52, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  return toTexture(c, 1, 1, true, true);
}

/** City building lit window atlas (sampled by instanced skyline shader). */
function buildCityWindowAtlas(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = '#090e16';
  ctx.fillRect(0, 0, 256, 512);
  const rand = mulberry32(2025);
  const cols = 16;
  const rows = 56;
  const cw = 256 / cols;
  const ch = 512 / rows;

  for (let r = 0; r < rows; r++) {
    const floorLitBias = 0.18 + rand() * 0.45;
    for (let col = 0; col < cols; col++) {
      if (rand() < floorLitBias * 0.62) {
        const warm = rand();
        if (warm < 0.78) {
          const bri = 0.42 + rand() * 0.48;
          ctx.fillStyle = `rgb(${Math.round(255 * bri)}, ${Math.round(196 * bri)}, ${Math.round(122 * bri)})`;
        } else {
          const bri = 0.36 + rand() * 0.38;
          ctx.fillStyle = `rgb(${Math.round(170 * bri)}, ${Math.round(195 * bri)}, ${Math.round(228 * bri)})`;
        }
        ctx.fillRect(col * cw + 2.5, r * ch + 2, cw - 5, ch - 4.2);
      }
    }
  }
  return toTexture(c, 1, 1, true);
}

let cachedSet: ProceduralTextureSet | null = null;

export function getProceduralTextures(): ProceduralTextureSet {
  if (cachedSet) return cachedSet;
  const [travertine, travertineRough] = buildTravertine();
  const [boucle, boucleBump] = buildBoucle();
  const set: ProceduralTextureSet = {
    travertine,
    travertineRough,
    herringboneWalnut: buildHerringboneWalnut(),
    emeraldOnyx: buildEmeraldOnyx(),
    amberOnyx: buildAmberOnyx(),
    boucle,
    boucleBump,
    teakDeck: buildWoodPlanks([128, 78, 42], 0.58, 3, 4),
    darkTimberSoffit: buildWoodPlanks([78, 52, 37], 0.65, 6, 4),
    asphalt: buildAsphalt(),
    artworkAmber: buildArtworkAmber(),
    artworkEmerald: buildArtworkEmerald(),
    interiorAtlas: buildInteriorAtlas(),
    cityWindowAtlas: buildCityWindowAtlas(),
    rugNeutral: buildRugNeutral(),
    dispose: () => {
      Object.values(set).forEach((v) => {
        if (v instanceof THREE.Texture) v.dispose();
      });
      cachedSet = null;
    },
  };
  cachedSet = set;
  return set;
}
