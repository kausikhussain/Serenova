import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { LightingState } from '../data/lighting';

interface SkyDomeProps {
  lightingRef: React.MutableRefObject<LightingState>;
}

const SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uSunGlow;
  uniform vec3 uCloudColor;
  uniform vec3 uCloudShade;
  uniform vec3 uSunDir;
  uniform vec3 uMoonDir;
  uniform float uNight;
  uniform float uTime;

  varying vec3 vWorldDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = rot * p * 2.05;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, -0.1, 1.0);
    float tMid = smoothstep(0.0, 0.24, max(h, 0.0));
    float tZen = smoothstep(0.18, 0.82, max(h, 0.0));

    vec3 col = mix(uHorizon, uMid, tMid);
    col = mix(col, uZenith, tZen);

    if (dir.y < 0.0) {
      col = mix(uHorizon * 0.55, uZenith * 0.22, clamp(-dir.y * 4.0, 0.0, 1.0));
    }

    vec3 sDir = normalize(uSunDir);
    float sunDot = max(dot(dir, sDir), 0.0);
    float horizonMask = exp(-max(dir.y, 0.0) * 5.0);
    col += uSunGlow * pow(sunDot, 4.5) * 0.36 * (0.45 + 0.55 * horizonMask);
    col += uSunGlow * pow(sunDot, 70.0) * 0.65 * smoothstep(-0.08, 0.08, sDir.y);

    // Subtle wispy twilight clouds
    if (dir.y > 0.015) {
      vec2 cuv = dir.xz / (dir.y + 0.25) * 1.05 + vec2(uTime * 0.0018, uTime * 0.0006);
      float n1 = fbm(cuv * 1.15);
      float n2 = fbm(cuv * 2.5 + vec2(3.1, -1.7));
      float cloud = smoothstep(0.49, 0.82, n1 * 0.72 + n2 * 0.34);
      float cloudFade = smoothstep(0.02, 0.17, dir.y) * smoothstep(0.95, 0.22, dir.y);
      float sunLit = smoothstep(0.25, 0.85, n2 * 0.7 + pow(sunDot, 2.0) * 0.55);
      vec3 cCol = mix(uCloudShade, uCloudColor, sunLit);
      col = mix(col, cCol, cloud * cloudFade * mix(0.62, 0.24, uNight));
    }

    // Fine circular sub-pixel night stars (subtle pinpricks matching 04-night.jpg)
    if (uNight > 0.05 && dir.y > 0.08) {
      vec2 grid = dir.xz / (dir.y + 0.35) * 115.0;
      vec2 cell = floor(grid);
      vec2 local = fract(grid) - 0.5;
      float starRand = hash21(cell);
      vec2 offset = (vec2(hash21(cell + 17.3), hash21(cell + 53.7)) - 0.5) * 0.55;
      float d = length(local - offset);
      float star = step(0.988, starRand) * smoothstep(0.11, 0.015, d) * smoothstep(0.08, 0.28, dir.y);
      float twinkle = 0.65 + 0.35 * sin(uTime * 1.6 + starRand * 90.0);
      col += vec3(0.84, 0.89, 0.98) * star * twinkle * uNight * 0.38;

      float moonDot = max(dot(dir, normalize(uMoonDir)), 0.0);
      col += vec3(0.65, 0.75, 0.96) * pow(moonDot, 160.0) * uNight * 0.55;
      col += vec3(0.22, 0.30, 0.48) * pow(moonDot, 12.0) * uNight * 0.14;
    }

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function SkyDome({ lightingRef }: SkyDomeProps) {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(
    () => ({
      uZenith: { value: new THREE.Color('#3d3a4f') },
      uMid: { value: new THREE.Color('#756d82') },
      uHorizon: { value: new THREE.Color('#ad9ca0') },
      uSunGlow: { value: new THREE.Color('#eba08f') },
      uCloudColor: { value: new THREE.Color('#8a7a8f') },
      uCloudShade: { value: new THREE.Color('#423d54') },
      uSunDir: { value: new THREE.Vector3(-0.98, 0.05, 0.14) },
      uMoonDir: { value: new THREE.Vector3(0.65, 0.55, 0.5) },
      uNight: { value: 0 },
      uTime: { value: 0 },
    }),
    [],
  );

  useFrame((_, delta) => {
    const m = matRef.current;
    if (!m) return;
    const l = lightingRef.current;
    m.uniforms.uZenith!.value.set(l.skyZenith);
    m.uniforms.uMid!.value.set(l.skyMid);
    m.uniforms.uHorizon!.value.set(l.skyHorizon);
    m.uniforms.uSunGlow!.value.set(l.skySunGlow);
    m.uniforms.uCloudColor!.value.set(l.cloudColor);
    m.uniforms.uCloudShade!.value.set(l.cloudShade);
    m.uniforms.uSunDir!.value.set(...l.sunDirection);
    m.uniforms.uMoonDir!.value.set(...l.moonDirection);
    m.uniforms.uNight!.value = l.night;
    m.uniforms.uTime!.value += Math.min(delta, 0.05);
  });

  return (
    <mesh name="premier-sky-dome" frustumCulled={false} renderOrder={-10}>
      <sphereGeometry args={[1250, 48, 28]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={SKY_VERT}
        fragmentShader={SKY_FRAG}
        uniforms={uniforms}
        side={THREE.BackSide}
        depthWrite={false}
      />
    </mesh>
  );
}
