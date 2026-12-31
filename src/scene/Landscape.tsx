import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GOLF_WORLD_EXTENT, generateGolfCourseMap } from './golfCourseMap';
import type { LightingState } from '../data/lighting';

interface LandscapeProps {
  lightingRef: React.MutableRefObject<LightingState>;
}

const LAND_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec2 vMapUv;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vMapUv = (wp.xz + ${(GOLF_WORLD_EXTENT * 0.5).toFixed(1)}) / ${GOLF_WORLD_EXTENT.toFixed(1)};
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const LAND_FRAG = /* glsl */ `
  uniform sampler2D uCourseMap;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uSunIntensity;
  uniform vec3 uSkyHorizon;
  uniform vec3 uSkyZenith;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform float uNight;
  uniform float uArtificial;
  uniform float uTime;

  varying vec3 vWorldPos;
  varying vec2 vMapUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  void main() {
    vec2 uv = clamp(vMapUv, 0.0, 1.0);
    vec4 sdf = texture2D(uCourseMap, uv);
    float edgeFade = smoothstep(0.0, 0.08, min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y)));

    float fairway = smoothstep(0.49, 0.53, sdf.r) * edgeFade;
    float green = smoothstep(0.54, 0.60, sdf.g) * edgeFade;
    float bunker = smoothstep(0.46, 0.40, sdf.g) * edgeFade;
    float lake = smoothstep(0.495, 0.525, sdf.b) * edgeFade;
    float path = smoothstep(0.18, 0.52, sdf.a) * edgeFade;

    float nMacro = vnoise(vWorldPos.xz * 0.032);
    float nFine = vnoise(vWorldPos.xz * 0.42);
    float stripe = smoothstep(-0.12, 0.12, sin((vWorldPos.x * 0.22 + vWorldPos.z * 0.15) * 3.14159));

    vec3 roughCol = mix(vec3(0.068, 0.122, 0.048), vec3(0.115, 0.188, 0.068), nMacro * 0.65 + nFine * 0.35);
    vec3 fairwayCol = mix(vec3(0.118, 0.215, 0.072), vec3(0.172, 0.285, 0.092), stripe * 0.45 + nFine * 0.25);
    vec3 greenCol = mix(vec3(0.155, 0.285, 0.098), vec3(0.195, 0.335, 0.118), stripe * 0.32 + nFine * 0.2);
    vec3 bunkerCol = mix(vec3(0.64, 0.59, 0.50), vec3(0.76, 0.71, 0.60), nFine);
    vec3 pathCol = mix(vec3(0.32, 0.30, 0.28), vec3(0.38, 0.35, 0.32), nFine);

    vec3 albedo = mix(roughCol, fairwayCol, fairway);
    albedo = mix(albedo, greenCol, green);
    albedo = mix(albedo, bunkerCol, bunker);
    albedo = mix(albedo, pathCol, path * 0.85 * (1.0 - lake));

    float sunWrap = clamp(dot(vec3(0.0, 1.0, 0.0), normalize(uSunDir)) * 0.85 + 0.22, 0.0, 1.0);
    vec3 ambientLight = mix(uSkyHorizon * 0.38, uSkyZenith * 0.32, 0.35) + vec3(0.04, 0.055, 0.055);
    vec3 directLight = uSunColor * (uSunIntensity * 0.42 * sunWrap);

    float distCenter = length(vWorldPos.xz - vec2(0.0, 8.0));
    float towerSpill = exp(-distCenter * 0.025) * uArtificial * 0.28;
    vec3 lit = albedo * (ambientLight + directLight + vec3(0.95, 0.68, 0.38) * towerSpill);

    // Calm glassy lake reflections with subtle natural micro-ripples (no zebra banding!)
    if (lake > 0.005) {
      vec3 V = normalize(cameraPosition - vWorldPos);
      float r1 = vnoise(vWorldPos.xz * 0.38 + vec2(uTime * 0.22, -uTime * 0.16)) - 0.5;
      float r2 = vnoise(vWorldPos.xz * 0.85 - vec2(uTime * 0.3, uTime * 0.19)) - 0.5;
      vec3 wN = normalize(vec3(r1 * 0.024 + r2 * 0.012, 1.0, r2 * 0.024 - r1 * 0.012));
      vec3 R = reflect(-V, wN);
      float fresnel = pow(1.0 - max(dot(V, wN), 0.0), 3.4);
      vec3 skyRefl = mix(uSkyHorizon * 0.9, uSkyZenith * 0.72, clamp(R.y * 2.4, 0.0, 1.0));
      // Vertical soft shimmer of distant lit skyline buildings on the lake surface
      float cityBand = smoothstep(-0.3, 0.85, sin(vWorldPos.x * 0.45 + r1 * 3.5)) *
                       smoothstep(-0.2, 0.9, vnoise(vec2(vWorldPos.x * 0.18, 4.2)));
      vec3 deepWater = mix(vec3(0.032, 0.068, 0.105), vec3(0.018, 0.036, 0.072), uNight);
      vec3 waterCol = mix(deepWater, skyRefl, 0.26 + fresnel * 0.62);
      waterCol += vec3(0.88, 0.70, 0.48) * cityBand * uArtificial * 0.14 * (0.4 + fresnel * 0.6);
      float shore = smoothstep(0.47, 0.515, sdf.b) * (1.0 - lake);
      lit = mix(lit, lit * 0.62, shore);
      lit = mix(lit, waterCol, lake);
    }

    float dist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 1.65));
    lit = mix(lit, uFogColor, clamp(fogFactor, 0.0, 0.92));

    gl_FragColor = vec4(lit, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function Landscape({ lightingRef }: LandscapeProps) {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const golfMap = useMemo(() => generateGolfCourseMap(512), []);
  useEffect(() => () => golfMap.dispose(), [golfMap]);

  const uniforms = useMemo(
    () => ({
      uCourseMap: { value: golfMap.texture },
      uSunDir: { value: new THREE.Vector3(-0.9, 0.2, 0.1) },
      uSunColor: { value: new THREE.Color('#ffba80') },
      uSunIntensity: { value: 1.0 },
      uSkyHorizon: { value: new THREE.Color('#ad9ca0') },
      uSkyZenith: { value: new THREE.Color('#3d3a4f') },
      uFogColor: { value: new THREE.Color('#8a808c') },
      uFogDensity: { value: 0.00135 },
      uNight: { value: 0.0 },
      uArtificial: { value: 0.85 },
      uTime: { value: 0 },
    }),
    [golfMap],
  );

  useFrame((_, delta) => {
    const m = matRef.current;
    if (!m) return;
    const l = lightingRef.current;
    m.uniforms.uSunDir!.value.set(...l.sunDirection);
    m.uniforms.uSunColor!.value.set(l.sunColor);
    m.uniforms.uSunIntensity!.value = l.sunIntensity + l.moonIntensity * 0.4;
    m.uniforms.uSkyHorizon!.value.set(l.skyHorizon);
    m.uniforms.uSkyZenith!.value.set(l.skyZenith);
    m.uniforms.uFogColor!.value.set(l.fogColor);
    m.uniforms.uFogDensity!.value = l.fogDensity;
    m.uniforms.uNight!.value = l.night;
    m.uniforms.uArtificial!.value = l.artificialGlow;
    m.uniforms.uTime!.value += Math.min(delta, 0.05);
  });

  return (
    <group name="premier-golf-landscape">
      <mesh rotation={[-Math.PI * 0.5, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[2200, 2200, 1, 1]} />
        <shaderMaterial
          ref={matRef}
          vertexShader={LAND_VERT}
          fragmentShader={LAND_FRAG}
          uniforms={uniforms}
        />
      </mesh>
    </group>
  );
}
