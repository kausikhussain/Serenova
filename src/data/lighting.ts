import { TIME_RANGE } from '../config/design-tokens';

export interface LightingState {
  /** Exact minutes in [930, 1320] (3:30 PM .. 10:00 PM). */
  minutes: number;
  /** 0 = 3:30 PM bright afternoon, 1 = 5:40 PM golden, 2 = 7:45 PM dusk, 3 = 9:40 PM+ night. */
  presetCursor: number;
  sunDirection: readonly [number, number, number];
  moonDirection: readonly [number, number, number];
  /** 0..1 daylight factor. */
  daylight: number;
  /** 0..1 golden hour factor. */
  golden: number;
  /** 0..1 dusk twilight factor. */
  dusk: number;
  /** 0..1 deep night factor. */
  night: number;
  /** 0..1 artificial architectural lighting (windows, strips, bollards, city). */
  artificialGlow: number;
  /** True when moon becomes the dominant shadow caster. */
  moonShadowActive: boolean;
  sunColor: string;
  sunIntensity: number;
  moonColor: string;
  moonIntensity: number;
  hemiSkyColor: string;
  hemiGroundColor: string;
  hemiIntensity: number;
  skyZenith: string;
  skyMid: string;
  skyHorizon: string;
  skySunGlow: string;
  cloudColor: string;
  cloudShade: string;
  fogColor: string;
  fogDensity: number;
  exposure: number;
  interiorAmbient: number;
  waterTint: string;
}

interface PresetKeyframe {
  minutes: number;
  sunAzimuthDeg: number; // angle around +Y (0 = +Z front, -90 = west/-X)
  sunElevationDeg: number;
  sunColor: [number, number, number];
  sunIntensity: number;
  moonColor: [number, number, number];
  moonIntensity: number;
  hemiSky: [number, number, number];
  hemiGround: [number, number, number];
  hemiIntensity: number;
  skyZenith: [number, number, number];
  skyMid: [number, number, number];
  skyHorizon: [number, number, number];
  skySunGlow: [number, number, number];
  cloudColor: [number, number, number];
  cloudShade: [number, number, number];
  fogColor: [number, number, number];
  fogDensity: number;
  exposure: number;
  artificialGlow: number;
  interiorAmbient: number;
  waterTint: [number, number, number];
}

const KEYFRAMES: readonly PresetKeyframe[] = [
  // 15:30 — Bright afternoon
  {
    minutes: 930,
    sunAzimuthDeg: -52,
    sunElevationDeg: 38,
    sunColor: [1.0, 0.96, 0.89],
    sunIntensity: 3.1,
    moonColor: [0.65, 0.74, 0.95],
    moonIntensity: 0.0,
    hemiSky: [0.58, 0.72, 0.92],
    hemiGround: [0.30, 0.32, 0.25],
    hemiIntensity: 1.05,
    skyZenith: [0.22, 0.42, 0.70],
    skyMid: [0.48, 0.65, 0.84],
    skyHorizon: [0.80, 0.84, 0.86],
    skySunGlow: [1.0, 0.95, 0.84],
    cloudColor: [0.96, 0.96, 0.97],
    cloudShade: [0.68, 0.74, 0.82],
    fogColor: [0.76, 0.81, 0.84],
    fogDensity: 0.00105,
    exposure: 1.04,
    artificialGlow: 0.14,
    interiorAmbient: 0.92,
    waterTint: [0.24, 0.39, 0.50],
  },
  // 17:40 — Golden hour (03-golden-hour.jpg)
  {
    minutes: 1060,
    sunAzimuthDeg: -68,
    sunElevationDeg: 13.5,
    sunColor: [1.0, 0.74, 0.49],
    sunIntensity: 2.85,
    moonColor: [0.60, 0.70, 0.92],
    moonIntensity: 0.08,
    hemiSky: [0.48, 0.59, 0.76],
    hemiGround: [0.27, 0.24, 0.18],
    hemiIntensity: 0.88,
    skyZenith: [0.26, 0.41, 0.64],
    skyMid: [0.56, 0.64, 0.76],
    skyHorizon: [0.90, 0.76, 0.65],
    skySunGlow: [1.0, 0.74, 0.46],
    cloudColor: [0.96, 0.84, 0.74],
    cloudShade: [0.55, 0.57, 0.66],
    fogColor: [0.79, 0.73, 0.68],
    fogDensity: 0.00125,
    exposure: 1.06,
    artificialGlow: 0.34,
    interiorAmbient: 0.86,
    waterTint: [0.30, 0.38, 0.45],
  },
  // 19:45 — Dusk (01-hero.jpg default)
  {
    minutes: 1185,
    sunAzimuthDeg: -82,
    sunElevationDeg: -3.2,
    sunColor: [0.98, 0.64, 0.48],
    sunIntensity: 0.72,
    moonColor: [0.56, 0.64, 0.85],
    moonIntensity: 0.52,
    hemiSky: [0.43, 0.40, 0.50],
    hemiGround: [0.15, 0.14, 0.12],
    hemiIntensity: 0.64,
    skyZenith: [0.24, 0.23, 0.31],
    skyMid: [0.46, 0.43, 0.51],
    skyHorizon: [0.68, 0.61, 0.63],
    skySunGlow: [0.92, 0.63, 0.56],
    cloudColor: [0.54, 0.48, 0.56],
    cloudShade: [0.26, 0.24, 0.33],
    fogColor: [0.54, 0.50, 0.55],
    fogDensity: 0.00135,
    exposure: 1.08,
    artificialGlow: 0.88,
    interiorAmbient: 0.72,
    waterTint: [0.26, 0.27, 0.35],
  },
  // 21:40 — Night (04-night.jpg, held through 22:00)
  {
    minutes: 1300,
    sunAzimuthDeg: -95,
    sunElevationDeg: -24,
    sunColor: [0.35, 0.40, 0.60],
    sunIntensity: 0.0,
    moonColor: [0.46, 0.58, 0.86],
    moonIntensity: 0.85,
    hemiSky: [0.10, 0.15, 0.26],
    hemiGround: [0.05, 0.05, 0.05],
    hemiIntensity: 0.36,
    skyZenith: [0.025, 0.048, 0.095],
    skyMid: [0.048, 0.088, 0.155],
    skyHorizon: [0.095, 0.135, 0.205],
    skySunGlow: [0.16, 0.19, 0.28],
    cloudColor: [0.09, 0.12, 0.19],
    cloudShade: [0.03, 0.05, 0.09],
    fogColor: [0.065, 0.092, 0.145],
    fogDensity: 0.0013,
    exposure: 1.12,
    artificialGlow: 1.0,
    interiorAmbient: 0.55,
    waterTint: [0.06, 0.10, 0.17],
  },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Short hold plateau around each preset anchor so resting presets show crisp single looks. */
function applyHoldPlateau(t: number): number {
  if (t < 0.06) return 0;
  if (t > 0.94) return 1;
  return smoothstep((t - 0.06) / 0.88);
}

function lerpRgbToHex(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
): string {
  // Interpolate in linear light space then encode to sRGB hex
  const toLinear = (c: number) => Math.pow(clamp(c, 0, 1), 2.2);
  const toSrgb = (c: number) => Math.round(Math.pow(clamp(c, 0, 1), 1 / 2.2) * 255);
  const r = toSrgb(lerp(toLinear(a[0]), toLinear(b[0]), t));
  const g = toSrgb(lerp(toLinear(a[1]), toLinear(b[1]), t));
  const bl = toSrgb(lerp(toLinear(a[2]), toLinear(b[2]), t));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
}

function dirFromAzEl(azimuthDeg: number, elevationDeg: number): [number, number, number] {
  const az = (azimuthDeg * Math.PI) / 180;
  const el = (elevationDeg * Math.PI) / 180;
  const c = Math.cos(el);
  return [Math.sin(az) * c, Math.sin(el), Math.cos(az) * c];
}

export function evaluateLighting(rawMinutes: number): LightingState {
  const minutes = clamp(rawMinutes, TIME_RANGE.minMinutes, TIME_RANGE.maxMinutes);
  let i0 = 0;
  let i1 = 0;
  let t = 0;

  if (minutes >= KEYFRAMES[KEYFRAMES.length - 1]!.minutes) {
    i0 = KEYFRAMES.length - 1;
    i1 = i0;
    t = 0;
  } else {
    for (let i = 0; i < KEYFRAMES.length - 1; i++) {
      const a = KEYFRAMES[i]!;
      const b = KEYFRAMES[i + 1]!;
      if (minutes >= a.minutes && minutes <= b.minutes) {
        i0 = i;
        i1 = i + 1;
        t = applyHoldPlateau((minutes - a.minutes) / (b.minutes - a.minutes));
        break;
      }
    }
  }

  const k0 = KEYFRAMES[i0]!;
  const k1 = KEYFRAMES[i1]!;
  const presetCursor = i0 + t;

  const sunAz = lerp(k0.sunAzimuthDeg, k1.sunAzimuthDeg, t);
  const sunEl = lerp(k0.sunElevationDeg, k1.sunElevationDeg, t);
  const sunDirection = dirFromAzEl(sunAz, Math.max(sunEl, -20));
  const moonDirection = dirFromAzEl(52, 34);

  const sunIntensity = lerp(k0.sunIntensity, k1.sunIntensity, t);
  const moonIntensity = lerp(k0.moonIntensity, k1.moonIntensity, t);
  const moonShadowActive = moonIntensity >= sunIntensity * 0.65;

  const daylight = clamp(1 - presetCursor / 1.85, 0, 1);
  const golden = clamp(1 - Math.abs(presetCursor - 1.0) / 0.85, 0, 1);
  const dusk = clamp(1 - Math.abs(presetCursor - 2.0) / 0.85, 0, 1);
  const night = clamp((presetCursor - 2.0) / 1.0, 0, 1);

  return {
    minutes,
    presetCursor,
    sunDirection,
    moonDirection,
    daylight,
    golden,
    dusk,
    night,
    artificialGlow: lerp(k0.artificialGlow, k1.artificialGlow, t),
    moonShadowActive,
    sunColor: lerpRgbToHex(k0.sunColor, k1.sunColor, t),
    sunIntensity,
    moonColor: lerpRgbToHex(k0.moonColor, k1.moonColor, t),
    moonIntensity,
    hemiSkyColor: lerpRgbToHex(k0.hemiSky, k1.hemiSky, t),
    hemiGroundColor: lerpRgbToHex(k0.hemiGround, k1.hemiGround, t),
    hemiIntensity: lerp(k0.hemiIntensity, k1.hemiIntensity, t),
    skyZenith: lerpRgbToHex(k0.skyZenith, k1.skyZenith, t),
    skyMid: lerpRgbToHex(k0.skyMid, k1.skyMid, t),
    skyHorizon: lerpRgbToHex(k0.skyHorizon, k1.skyHorizon, t),
    skySunGlow: lerpRgbToHex(k0.skySunGlow, k1.skySunGlow, t),
    cloudColor: lerpRgbToHex(k0.cloudColor, k1.cloudColor, t),
    cloudShade: lerpRgbToHex(k0.cloudShade, k1.cloudShade, t),
    fogColor: lerpRgbToHex(k0.fogColor, k1.fogColor, t),
    fogDensity: lerp(k0.fogDensity, k1.fogDensity, t),
    exposure: lerp(k0.exposure, k1.exposure, t),
    interiorAmbient: lerp(k0.interiorAmbient, k1.interiorAmbient, t),
    waterTint: lerpRgbToHex(k0.waterTint, k1.waterTint, t),
  };
}

export function formatTimeMinutes(minutes: number): string {
  const clamped = Math.round(clamp(minutes, TIME_RANGE.minMinutes, TIME_RANGE.maxMinutes));
  const h24 = Math.floor(clamped / 60);
  const m = clamped % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatTimeSlug(minutes: number): string {
  const clamped = Math.round(clamp(minutes, TIME_RANGE.minMinutes, TIME_RANGE.maxMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}-${String(m).padStart(2, '0')}`;
}

export function parseTimeSlug(slug: string | null | undefined): number | null {
  if (!slug) return null;
  const match = /^(\d{1,2})[:-](\d{2})$/.exec(slug.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || m < 0 || m > 59) return null;
  const total = h * 60 + m;
  if (total < TIME_RANGE.minMinutes || total > TIME_RANGE.maxMinutes) return null;
  return total;
}
