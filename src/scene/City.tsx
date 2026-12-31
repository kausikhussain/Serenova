import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mulberry32 } from '../data/property';
import { getProceduralTextures } from './textures';
import type { LightingState } from '../data/lighting';

interface CityProps {
  lightingRef: React.MutableRefObject<LightingState>;
}

const CITY_COUNT = 420;

const CITY_VERT = /* glsl */ `
  attribute float aSeed;
  attribute float aHeight;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  varying float vSeed;
  varying float vHeight;

  void main() {
    vUv = uv;
    vSeed = aSeed;
    vHeight = aHeight;
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const CITY_FRAG = /* glsl */ `
  uniform sampler2D uWindowAtlas;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uSunIntensity;
  uniform vec3 uSkyHorizon;
  uniform vec3 uSkyZenith;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform float uArtificial;
  uniform float uNight;

  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  varying float vSeed;
  varying float vHeight;

  void main() {
    float isRoof = step(0.75, abs(vNormalW.y));
    float ndl = max(dot(vNormalW, normalize(uSunDir)), 0.0);

    // Subtle cool-slate & warm-limestone tower bodies so skyline keeps shape even at night
    vec3 baseA = vec3(0.18, 0.20, 0.25);
    vec3 baseB = vec3(0.28, 0.26, 0.27);
    vec3 baseC = vec3(0.17, 0.21, 0.28);
    vec3 facade = mix(baseA, mix(baseB, baseC, fract(vSeed * 3.7)), fract(vSeed * 7.3));

    vec3 ambient = mix(uSkyHorizon * 0.58, uSkyZenith * 0.5, 0.42) + vec3(0.03, 0.04, 0.065) * uNight;
    vec3 lit = facade * (ambient * 0.72 + uSunColor * ndl * uSunIntensity * 0.34);

    if (isRoof < 0.5) {
      vec2 wuv = vec2(vUv.x * (1.1 + fract(vSeed * 5.1) * 1.1) + vSeed, vUv.y * clamp(vHeight / 62.0, 0.7, 2.8));
      vec3 winSample = texture2D(uWindowAtlas, wuv).rgb;
      float winMask = smoothstep(0.16, 0.40, dot(winSample, vec3(0.333)));
      vec3 glassDay = mix(uSkyHorizon, uSkyZenith, 0.35) * 0.62;
      lit = mix(lit, glassDay, 0.26 * (1.0 - uNight));

      float dist = length(cameraPosition - vWorldPos);
      float fogFactor = 1.0 - exp(-pow(dist * uFogDensity * 0.92, 1.35));
      lit = mix(lit, uFogColor, clamp(fogFactor * mix(0.84, 0.48, uNight), 0.0, 0.92));

      // Warm city windows shine gently through distance haze at dusk & night matching 01-hero.jpg
      float glowStrength = mix(0.06, 1.32, uArtificial) * winMask;
      lit += winSample * glowStrength * (1.0 - fogFactor * 0.38);
    } else {
      lit *= 0.78;
      float dist = length(cameraPosition - vWorldPos);
      float fogFactor = 1.0 - exp(-pow(dist * uFogDensity * 0.92, 1.35));
      lit = mix(lit, uFogColor, clamp(fogFactor * mix(0.84, 0.48, uNight), 0.0, 0.92));
    }

    gl_FragColor = vec4(lit, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function City({ lightingRef }: CityProps) {
  const towersRef = useRef<THREE.InstancedMesh>(null);
  const crownsRef = useRef<THREE.InstancedMesh>(null);
  const beaconsRef = useRef<THREE.InstancedMesh>(null);
  const beaconMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const textures = useMemo(() => getProceduralTextures(), []);

  const layout = useMemo(() => {
    const rand = mulberry32(1945);
    const items: {
      x: number;
      z: number;
      w: number;
      d: number;
      h: number;
      rot: number;
      seed: number;
      hasCrown: boolean;
      crownH: number;
    }[] = [];

    // Iconic slender skyline landmarks matching 01-hero.jpg / 03 / 04
    items.push({ x: -165, z: -415, w: 18, d: 18, h: 118, rot: 0.14, seed: 0.17, hasCrown: true, crownH: 38 });
    items.push({ x: -235, z: -430, w: 22, d: 20, h: 96, rot: -0.08, seed: 0.41, hasCrown: true, crownH: 20 });
    items.push({ x: 155, z: -435, w: 15, d: 15, h: 106, rot: 0.2, seed: 0.63, hasCrown: true, crownH: 26 });
    items.push({ x: 225, z: -420, w: 24, d: 22, h: 86, rot: -0.15, seed: 0.29, hasCrown: false, crownH: 0 });

    for (let i = items.length; i < CITY_COUNT; i++) {
      const isNorth = i < CITY_COUNT * 0.7;
      const angle = isNorth
        ? -Math.PI + 0.14 + rand() * (Math.PI - 0.28)
        : rand() * Math.PI;

      const dist = 365 + rand() * 340;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      const centerGap = Math.abs(x) < 62 && z < 0;
      const clusterTall =
        (x > -310 && x < -90 && z < -280) || (x > 110 && x < 340 && z < -280);

      const hBase = clusterTall ? 44 + rand() * 64 : centerGap ? 22 + rand() * 28 : 20 + rand() * 52;
      const w = 11 + rand() * 20;
      const d = 11 + rand() * 20;
      const hasCrown = hBase > 62 && rand() > 0.4;
      items.push({
        x,
        z,
        w,
        d,
        h: hBase,
        rot: rand() * Math.PI,
        seed: rand(),
        hasCrown,
        crownH: hasCrown ? 10 + rand() * 22 : 0,
      });
    }
    return items;
  }, []);

  const crownItems = useMemo(() => layout.filter((b) => b.hasCrown), [layout]);

  const towerGeo = useMemo(() => {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.translate(0, 0.5, 0);
    const seeds = new Float32Array(CITY_COUNT);
    const heights = new Float32Array(CITY_COUNT);
    layout.forEach((b, i) => {
      seeds[i] = b.seed;
      heights[i] = b.h;
    });
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
    geo.setAttribute('aHeight', new THREE.InstancedBufferAttribute(heights, 1));
    return geo;
  }, [layout]);

  // Slender stepped setback crowns sharing the exact same shader & atmospheric haze
  const crownGeo = useMemo(() => {
    const geo = new THREE.BoxGeometry(0.48, 1, 0.48);
    geo.translate(0, 0.5, 0);
    const seeds = new Float32Array(crownItems.length);
    const heights = new Float32Array(crownItems.length);
    crownItems.forEach((b, i) => {
      seeds[i] = b.seed;
      heights[i] = b.crownH;
    });
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
    geo.setAttribute('aHeight', new THREE.InstancedBufferAttribute(heights, 1));
    return geo;
  }, [crownItems]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (towersRef.current) {
      layout.forEach((b, i) => {
        dummy.position.set(b.x, -0.5, b.z);
        dummy.rotation.set(0, b.rot, 0);
        dummy.scale.set(b.w, b.h, b.d);
        dummy.updateMatrix();
        towersRef.current!.setMatrixAt(i, dummy.matrix);
      });
      towersRef.current.instanceMatrix.needsUpdate = true;
    }

    if (crownsRef.current) {
      crownItems.forEach((b, i) => {
        dummy.position.set(b.x, b.h - 0.5, b.z);
        dummy.rotation.set(0, b.rot, 0);
        dummy.scale.set(b.w * 0.45, b.crownH, b.d * 0.45);
        dummy.updateMatrix();
        crownsRef.current!.setMatrixAt(i, dummy.matrix);
      });
      crownsRef.current.instanceMatrix.needsUpdate = true;
    }

    if (beaconsRef.current) {
      crownItems.forEach((b, i) => {
        dummy.position.set(b.x, b.h + b.crownH + 0.1, b.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        beaconsRef.current!.setMatrixAt(i, dummy.matrix);
      });
      beaconsRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [layout, crownItems]);

  useEffect(() => () => {
    towerGeo.dispose();
    crownGeo.dispose();
  }, [towerGeo, crownGeo]);

  const cityMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: CITY_VERT,
        fragmentShader: CITY_FRAG,
        uniforms: {
          uWindowAtlas: { value: textures.cityWindowAtlas },
          uSunDir: { value: new THREE.Vector3(-0.9, 0.2, 0.1) },
          uSunColor: { value: new THREE.Color('#ffba80') },
          uSunIntensity: { value: 1.0 },
          uSkyHorizon: { value: new THREE.Color('#ad9ca0') },
          uSkyZenith: { value: new THREE.Color('#3d3a4f') },
          uFogColor: { value: new THREE.Color('#8a808c') },
          uFogDensity: { value: 0.00135 },
          uArtificial: { value: 0.85 },
          uNight: { value: 0.0 },
        },
      }),
    [textures],
  );

  useEffect(() => () => cityMaterial.dispose(), [cityMaterial]);

  useFrame(({ clock }) => {
    const l = lightingRef.current;
    cityMaterial.uniforms.uSunDir!.value.set(...l.sunDirection);
    cityMaterial.uniforms.uSunColor!.value.set(l.sunColor);
    cityMaterial.uniforms.uSunIntensity!.value = l.sunIntensity + l.moonIntensity * 0.4;
    cityMaterial.uniforms.uSkyHorizon!.value.set(l.skyHorizon);
    cityMaterial.uniforms.uSkyZenith!.value.set(l.skyZenith);
    cityMaterial.uniforms.uFogColor!.value.set(l.fogColor);
    cityMaterial.uniforms.uFogDensity!.value = l.fogDensity;
    cityMaterial.uniforms.uArtificial!.value = l.artificialGlow;
    cityMaterial.uniforms.uNight!.value = l.night;
    if (beaconMatRef.current) {
      const pulse = Math.sin(clock.elapsedTime * 2.6) > 0.45 ? 1 : 0.12;
      beaconMatRef.current.opacity = l.artificialGlow * pulse;
    }
  });

  return (
    <group name="premier-city-skyline">
      <instancedMesh
        ref={towersRef}
        args={[towerGeo, cityMaterial, CITY_COUNT]}
        frustumCulled={false}
      />

      <instancedMesh
        ref={crownsRef}
        args={[crownGeo, cityMaterial, crownItems.length]}
        frustumCulled={false}
      />

      <instancedMesh
        ref={beaconsRef}
        args={[undefined, undefined, crownItems.length]}
        frustumCulled={false}
      >
        <sphereGeometry args={[0.75, 6, 6]} />
        <meshBasicMaterial
          ref={beaconMatRef}
          color="#ff4b3a"
          transparent
          opacity={0.9}
          toneMapped={false}
        />
      </instancedMesh>
    </group>
  );
}
