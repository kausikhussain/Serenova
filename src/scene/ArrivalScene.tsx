import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ARCHITECTURE } from '../data/property';
import { getProceduralTextures } from './textures';
import type { LightingState } from '../data/lighting';

interface ArrivalSceneProps {
  lightingRef: React.MutableRefObject<LightingState>;
}

const JET_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** Purely time-driven ballistic droplet breakup shader for the 16 fountain arcs & central plume. */
const JET_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uGlow;
  uniform float uPhase;
  varying vec2 vUv;

  float hash(float n) { return fract(sin(n) * 43758.5453123); }

  void main() {
    // vUv.x travels along the jet from nozzle (0) to splashdown (1)
    float flow = vUv.x * 11.0 - uTime * 4.8 + uPhase;
    float drops = smoothstep(0.25, 0.85, sin(flow * 6.28318) * 0.5 + 0.5);
    float fine = 0.65 + 0.35 * sin(flow * 19.0 + vUv.y * 8.0);
    // Solid glassy core near nozzle, airy mist breakup near arc end
    float breakup = mix(0.95, drops * fine, smoothstep(0.25, 0.92, vUv.x));
    float endFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.9, vUv.x);
    vec3 col = mix(vec3(0.84, 0.91, 0.96), vec3(1.0, 0.88, 0.72), uGlow * 0.55);
    float alpha = breakup * endFade * (0.68 + uGlow * 0.25);
    if (alpha < 0.04) discard;
    gl_FragColor = vec4(col * (1.05 + uGlow * 0.55), alpha);
  }
`;

const POOL_RIPPLE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uGlow;
  uniform vec3 uSkyHorizon;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;
    // Concentric ripple rings radiating from the 16 splash radii + center basin
    float ringCenter = sin(r * 34.0 - uTime * 3.8) * 0.5 + 0.5;
    float ringOuter = sin((r - 0.72) * 52.0 - uTime * 4.2) * exp(-abs(r - 0.72) * 8.0);
    vec3 warmSubmerged = mix(vec3(0.28, 0.32, 0.36), vec3(0.92, 0.66, 0.38), exp(-r * 2.4) * (0.35 + uGlow * 0.75));
    vec3 refl = uSkyHorizon * 0.68;
    vec3 col = mix(warmSubmerged, refl, 0.42 + r * 0.22);
    col += vec3(0.95, 0.88, 0.78) * (ringCenter * 0.08 + max(0.0, ringOuter) * 0.22);
    gl_FragColor = vec4(col, 0.9);
  }
`;

/** Sculpted unbranded luxury vehicle built from extruded side-profile silhouette with reflective glass & grounded wheels. */
function SculptedVehicle({
  position,
  rotationY = 0,
  variant = 'suv',
  paintColor = '#ebe7e1',
}: {
  position: [number, number, number];
  rotationY?: number;
  variant?: 'suv' | 'saloon';
  paintColor?: string;
}) {
  const isSuv = variant === 'suv';
  const length = isSuv ? 4.85 : 4.9;
  const width = isSuv ? 2.05 : 1.94;
  const wheelR = isSuv ? 0.42 : 0.37;

  const bodyGeo = useMemo(() => {
    const s = new THREE.Shape();
    if (isSuv) {
      // Smooth modern pearl-white luxury SUV silhouette matching 14-fountain-court.jpg
      s.moveTo(-2.35, 0.32);
      s.lineTo(-2.42, 0.92);
      s.quadraticCurveTo(-2.38, 1.38, -2.05, 1.72);
      s.lineTo(-0.55, 1.78);
      s.quadraticCurveTo(0.2, 1.78, 0.82, 1.24);
      s.lineTo(2.08, 1.15);
      s.quadraticCurveTo(2.42, 1.05, 2.44, 0.56);
      s.lineTo(2.38, 0.3);
      s.lineTo(-2.35, 0.32);
    } else {
      // Sleek low-slung metallic bronze executive saloon matching 15-entrance.jpg
      s.moveTo(-2.38, 0.28);
      s.lineTo(-2.44, 0.78);
      s.quadraticCurveTo(-2.1, 0.96, -1.2, 1.32);
      s.lineTo(0.1, 1.38);
      s.quadraticCurveTo(0.8, 1.34, 1.25, 0.95);
      s.lineTo(2.15, 0.88);
      s.quadraticCurveTo(2.44, 0.78, 2.45, 0.42);
      s.lineTo(2.35, 0.26);
      s.lineTo(-2.38, 0.28);
    }
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: width - 0.16,
      bevelEnabled: true,
      bevelSegments: 4,
      bevelSize: 0.08,
      bevelThickness: 0.08,
    });
    geo.translate(0, 0, -(width - 0.16) * 0.5);
    return geo;
  }, [isSuv, width]);

  const glassGeo = useMemo(() => {
    const s = new THREE.Shape();
    if (isSuv) {
      s.moveTo(-1.95, 1.12);
      s.lineTo(-1.82, 1.62);
      s.lineTo(0.05, 1.66);
      s.lineTo(0.75, 1.16);
      s.closePath();
    } else {
      s.moveTo(-1.45, 0.92);
      s.lineTo(-0.98, 1.27);
      s.lineTo(0.18, 1.3);
      s.lineTo(0.92, 0.94);
      s.closePath();
    }
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: width - 0.08,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.02,
      bevelThickness: 0.02,
    });
    geo.translate(0, 0, -(width - 0.08) * 0.5);
    return geo;
  }, [isSuv, width]);

  useEffect(() => () => {
    bodyGeo.dispose();
    glassGeo.dispose();
  }, [bodyGeo, glassGeo]);

  const wheelPositions: [number, number][] = [
    [1.48, width * 0.46],
    [1.48, -width * 0.46],
    [-1.48, width * 0.46],
    [-1.48, -width * 0.46],
  ];

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Grounded contact shadow */}
      <mesh position={[0, 0.025, 0]} rotation={[-Math.PI * 0.5, 0, 0]}>
        <planeGeometry args={[length + 0.45, width + 0.45]} />
        <meshBasicMaterial color="#070709" transparent opacity={0.48} depthWrite={false} />
      </mesh>
      {/* Clearcoat painted body */}
      <mesh geometry={bodyGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          color={paintColor}
          roughness={0.22}
          metalness={isSuv ? 0.25 : 0.72}
          clearcoat={0.9}
          clearcoatRoughness={0.14}
        />
      </mesh>
      {/* Tinted reflective greenhouse glazing */}
      <mesh geometry={glassGeo}>
        <meshPhysicalMaterial
          color="#10141c"
          roughness={0.08}
          metalness={0.25}
          clearcoat={1.0}
        />
      </mesh>
      {/* Front & rear LED signature light bars */}
      <mesh position={[2.46, isSuv ? 0.96 : 0.72, 0]}>
        <boxGeometry args={[0.04, 0.055, width * 0.82]} />
        <meshBasicMaterial color="#fff8e8" toneMapped={false} />
      </mesh>
      <mesh position={[-2.46, isSuv ? 1.0 : 0.7, 0]}>
        <boxGeometry args={[0.04, 0.055, width * 0.8]} />
        <meshBasicMaterial color="#d8382c" toneMapped={false} />
      </mesh>
      {/* Vertical dark grille slats */}
      <mesh position={[2.46, isSuv ? 0.66 : 0.5, 0]}>
        <boxGeometry args={[0.05, isSuv ? 0.42 : 0.28, width * 0.48]} />
        <meshStandardMaterial color="#181719" roughness={0.35} metalness={0.85} />
      </mesh>
      {/* Grounded multi-spoke wheels */}
      {wheelPositions.map(([wx, wz], i) => (
        <group key={i} position={[wx, wheelR, wz]} rotation={[Math.PI * 0.5, 0, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[wheelR, wheelR, 0.28, 20]} />
            <meshStandardMaterial color="#161618" roughness={0.82} />
          </mesh>
          <mesh>
            <cylinderGeometry args={[wheelR * 0.66, wheelR * 0.66, 0.3, 14]} />
            <meshStandardMaterial color="#b9bcc2" roughness={0.26} metalness={0.88} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function ArrivalScene({ lightingRef }: ArrivalSceneProps) {
  const textures = useMemo(() => getProceduralTextures(), []);
  const jetMatsRef = useRef<(THREE.ShaderMaterial | null)[]>([]);
  const poolMatRef = useRef<THREE.ShaderMaterial>(null);
  const plumeMatRef = useRef<THREE.ShaderMaterial>(null);
  const bollardMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const downlightMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const f = ARCHITECTURE.fountain;

  // Build 16 identical ballistic tube arc geometries (origin relative to fountain center)
  const arcGeo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const rStart = f.innerBasinRadius - 0.55;
    const rEnd = f.plinthRadius - 0.35;
    const peakY = 4.6;
    for (let i = 0; i <= 22; i++) {
      const t = i / 22;
      const r = rStart + (rEnd - rStart) * t;
      const y = 0.55 + Math.sin(t * Math.PI) * peakY + (1 - t) * 0.5;
      pts.push(new THREE.Vector3(r, y, 0));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    return new THREE.TubeGeometry(curve, 24, 0.055, 6, false);
  }, [f]);

  const plumeGeo = useMemo(() => new THREE.CylinderGeometry(0.14, 0.34, 6.2, 12, 16, true), []);

  useEffect(() => () => {
    arcGeo.dispose();
    plumeGeo.dispose();
  }, [arcGeo, plumeGeo]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const l = lightingRef.current;
    jetMatsRef.current.forEach((m) => {
      if (m) {
        m.uniforms.uTime!.value = t;
        m.uniforms.uGlow!.value = l.artificialGlow;
      }
    });
    if (poolMatRef.current) {
      poolMatRef.current.uniforms.uTime!.value = t;
      poolMatRef.current.uniforms.uGlow!.value = l.artificialGlow;
      poolMatRef.current.uniforms.uSkyHorizon!.value.set(l.skyHorizon);
    }
    if (plumeMatRef.current) {
      plumeMatRef.current.uniforms.uTime!.value = t * 1.1;
      plumeMatRef.current.uniforms.uGlow!.value = l.artificialGlow;
    }
    if (bollardMatRef.current) {
      bollardMatRef.current.opacity = 0.25 + l.artificialGlow * 0.75;
    }
    if (downlightMatRef.current) {
      downlightMatRef.current.opacity = 0.3 + l.artificialGlow * 0.7;
    }
  });

  const bollardAngles = useMemo(() => Array.from({ length: 14 }, (_, i) => (i / 14) * Math.PI * 2), []);

  return (
    <group name="premier-arrival-court">
      {/* Circular asphalt drive court surrounding the fountain */}
      <mesh position={[0, 0.015, f.centerZ]} rotation={[-Math.PI * 0.5, 0, 0]} receiveShadow>
        <circleGeometry args={[23.5, 64]} />
        <meshStandardMaterial map={textures.asphalt} roughness={0.86} />
      </mesh>
      {/* Stone curb apron */}
      <mesh position={[0, 0.03, f.centerZ]} rotation={[-Math.PI * 0.5, 0, 0]} receiveShadow>
        <ringGeometry args={[22.8, 24.4, 64]} />
        <meshStandardMaterial color="#8f867b" roughness={0.8} />
      </mesh>
      {/* Connecting driveway wings sweeping across the grounds matching 01-hero.jpg */}
      <mesh position={[0, 0.014, f.centerZ + 4]} rotation={[-Math.PI * 0.5, 0, 0]} receiveShadow>
        <ringGeometry args={[17.5, 22.8, 48]} />
        <meshStandardMaterial color="#30323a" roughness={0.84} />
      </mesh>

      {/* MONUMENTAL FOUNTAIN */}
      <group position={[f.centerX, 0, f.centerZ]} name="arrival-fountain">
        {/* Outer pale honed stone basin rim */}
        <mesh position={[0, 0.32, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[f.outerRadius, f.outerRadius + 0.35, 0.64, 56, 1, true]} />
          <meshStandardMaterial color="#c9beb0" roughness={0.7} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.64, 0]} rotation={[Math.PI * 0.5, 0, 0]}>
          <torusGeometry args={[f.innerBasinRadius + 0.72, 0.72, 10, 56]} />
          <meshStandardMaterial color="#d4c9ba" roughness={0.62} />
        </mesh>
        {/* Inner stepped drum + elevated bowl */}
        <mesh position={[0, 0.9, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[f.plinthRadius, f.plinthRadius + 0.25, 1.8, 36]} />
          <meshStandardMaterial color="#c0b4a4" roughness={0.66} />
        </mesh>
        <mesh position={[0, 2.35, 0]} castShadow>
          <cylinderGeometry args={[2.1, 0.72, 0.85, 32]} />
          <meshStandardMaterial color="#d4c2ac" roughness={0.48} metalness={0.18} />
        </mesh>
        {/* Falling cylindrical water veil */}
        <mesh position={[0, 1.35, 0]}>
          <cylinderGeometry args={[2.02, 2.08, 2.0, 28, 1, true]} />
          <meshBasicMaterial color="#e8eef4" transparent opacity={0.42} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
        {/* Animated ripple water surface */}
        <mesh position={[0, 0.48, 0]} rotation={[-Math.PI * 0.5, 0, 0]}>
          <circleGeometry args={[f.innerBasinRadius + 0.1, 48]} />
          <shaderMaterial
            ref={poolMatRef}
            vertexShader={JET_VERT}
            fragmentShader={POOL_RIPPLE_FRAG}
            uniforms={{
              uTime: { value: 0 },
              uGlow: { value: 0.85 },
              uSkyHorizon: { value: new THREE.Color('#ad9ca0') },
            }}
            transparent
          />
        </mesh>
        {/* Central tall animated plume */}
        <mesh geometry={plumeGeo} position={[0, 5.4, 0]}>
          <shaderMaterial
            ref={plumeMatRef}
            vertexShader={JET_VERT}
            fragmentShader={JET_FRAG}
            uniforms={{ uTime: { value: 0 }, uGlow: { value: 0.85 }, uPhase: { value: 0 } }}
            transparent
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* 16 instanced ballistic arcing jets driven strictly by uTime */}
        {Array.from({ length: f.jetCount }).map((_, i) => {
          const ang = (i / f.jetCount) * Math.PI * 2;
          return (
            <mesh
              key={i}
              geometry={arcGeo}
              rotation={[0, ang, 0]}
            >
              <shaderMaterial
                ref={(el) => { jetMatsRef.current[i] = el; }}
                vertexShader={JET_VERT}
                fragmentShader={JET_FRAG}
                uniforms={{
                  uTime: { value: 0 },
                  uGlow: { value: 0.85 },
                  uPhase: { value: i * 0.7 },
                }}
                transparent
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </mesh>
          );
        })}
      </group>

      {/* Low bronze garden bollard lamps circling the court */}
      {bollardAngles.map((a, i) => (
        <group key={i} position={[Math.cos(a) * 19.6, 0, f.centerZ + Math.sin(a) * 19.6]}>
          <mesh position={[0, 0.45, 0]}>
            <cylinderGeometry args={[0.1, 0.12, 0.9, 10]} />
            <meshStandardMaterial color="#3c2a1e" roughness={0.5} metalness={0.7} />
          </mesh>
          <mesh position={[0, 0.86, 0]}>
            <cylinderGeometry args={[0.095, 0.095, 0.12, 10]} />
            <meshBasicMaterial ref={i === 0 ? bollardMatRef : undefined} color="#ffe0a6" transparent opacity={0.92} toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* MONUMENTAL ENTRANCE & CANTILEVERED BRONZE CANOPY matching 15-entrance.jpg */}
      <group position={[-4.6, 0, ARCHITECTURE.lobby.frontZ]} name="arrival-entrance-canopy">
        {/* Cantilevered bronze fascia + warm dark ribbed timber soffit */}
        <mesh position={[0, ARCHITECTURE.lobby.canopyHeight, 4.2]} castShadow receiveShadow>
          <boxGeometry args={[ARCHITECTURE.lobby.canopyWidth, 0.65, ARCHITECTURE.lobby.canopyDepth]} />
          <meshStandardMaterial color="#874e2c" roughness={0.38} metalness={0.72} />
        </mesh>
        <mesh position={[0, ARCHITECTURE.lobby.canopyHeight - 0.34, 4.2]}>
          <boxGeometry args={[ARCHITECTURE.lobby.canopyWidth - 0.3, 0.08, ARCHITECTURE.lobby.canopyDepth - 0.3]} />
          <meshStandardMaterial map={textures.darkTimberSoffit} roughness={0.68} />
        </mesh>
        {/* Grid of recessed warm downlights under the soffit */}
        {[-6.2, -3.1, 0, 3.1, 6.2].map((dx) =>
          [1.6, 4.2, 6.8].map((dz) => (
            <mesh key={`${dx}-${dz}`} position={[dx, ARCHITECTURE.lobby.canopyHeight - 0.39, dz]}>
              <cylinderGeometry args={[0.14, 0.14, 0.03, 12]} />
              <meshBasicMaterial ref={dx === 0 && dz === 4.2 ? downlightMatRef : undefined} color="#ffebb8" transparent opacity={0.92} toneMapped={false} />
            </mesh>
          )),
        )}
        {/* Revolving bronze & glass entrance door */}
        <group position={[0, 1.85, 0.65]}>
          <mesh>
            <cylinderGeometry args={[1.65, 1.65, 3.7, 24, 1, true]} />
            <meshPhysicalMaterial color="#d8e0e6" transparent opacity={0.32} roughness={0.08} metalness={0.2} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 1.88, 0]}>
            <cylinderGeometry args={[1.76, 1.76, 0.42, 24]} />
            <meshStandardMaterial color="#844c2b" roughness={0.32} metalness={0.82} />
          </mesh>
        </group>
        {/* Pale travertine double-height lobby backdrop + columns + chandelier glow */}
        <mesh position={[0, 3.6, -3.2]}>
          <boxGeometry args={[17.5, 7.2, 0.4]} />
          <meshStandardMaterial map={textures.travertine} roughness={0.48} />
        </mesh>
        {[-5.2, 0, 5.2].map((px) => (
          <mesh key={px} position={[px, 3.5, -0.9]}>
            <cylinderGeometry args={[0.38, 0.38, 7.0, 16]} />
            <meshStandardMaterial color="#e6ddd0" roughness={0.52} />
          </mesh>
        ))}
        {/* Reception desk glow + warm lobby fill light */}
        <mesh position={[0.4, 0.62, -1.6]}>
          <boxGeometry args={[4.4, 1.24, 0.9]} />
          <meshStandardMaterial color="#efe5d8" emissive="#ffd08d" emissiveIntensity={0.62} roughness={0.36} />
        </mesh>
        <pointLight position={[0, 5.2, 3.2]} color="#ffe1b0" intensity={42} distance={24} decay={2} />
        <pointLight position={[0, 4.6, -1.2]} color="#ffd599" intensity={55} distance={22} decay={2} />
        {/* Warm fountain court & foreground SUV architectural fill light */}
        <pointLight position={[-5.5, 6.2, 39.5]} color="#fff0dc" intensity={58} distance={38} decay={2} />
        <pointLight position={[0, 4.5, 31.5]} color="#ffd59b" intensity={34} distance={26} decay={2} />
        {/* Suspended lobby pendant rods */}
        {[-2.4, -1.2, 0, 1.2, 2.4].map((rx, i) => (
          <mesh key={i} position={[rx, 5.1, -0.8]}>
            <cylinderGeometry args={[0.04, 0.04, 1.8, 8]} />
            <meshBasicMaterial color="#ffe9b8" toneMapped={false} />
          </mesh>
        ))}
      </group>

      {/* COVERED PORTE-COCHÈRE on the right side matching 14-fountain-court.jpg */}
      <group position={[16.2, 0, 17.5]} name="arrival-porte-cochere">
        <mesh position={[0, 4.9, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[6.4, 6.4, 0.65, 32]} />
          <meshStandardMaterial color="#875230" roughness={0.38} metalness={0.74} />
        </mesh>
        <mesh position={[0, 4.55, 0]}>
          <cylinderGeometry args={[6.1, 6.1, 0.08, 32]} />
          <meshStandardMaterial map={textures.darkTimberSoffit} roughness={0.68} />
        </mesh>
        {[[-3.8, 3.4], [3.8, 3.4]].map(([cx, cz], i) => (
          <mesh key={i} position={[cx!, 2.35, cz!]} castShadow>
            <cylinderGeometry args={[0.24, 0.24, 4.7, 14]} />
            <meshStandardMaterial color="#8c5a37" roughness={0.32} metalness={0.82} />
          </mesh>
        ))}
        <pointLight position={[0, 4.1, 1.2]} color="#ffe1b0" intensity={34} distance={18} decay={2} />
      </group>

      {/* THREE UNBRANDED SCULPTED LUXURY VEHICLES */}
      {/* Pearl white SUV in foreground matching 14-fountain-court.jpg */}
      <SculptedVehicle
        position={[-7.6, 0, 41.2]}
        rotationY={-0.36}
        variant="suv"
        paintColor="#ece8e2"
      />
      {/* Metallic bronze saloon parked near entrance matching 15-entrance.jpg */}
      <SculptedVehicle
        position={[-13.8, 0, 22.8]}
        rotationY={0.14}
        variant="saloon"
        paintColor="#8f6b4b"
      />
      {/* Obsidian evening saloon waiting under porte-cochère */}
      <SculptedVehicle
        position={[17.2, 0, 18.2]}
        rotationY={-0.45}
        variant="saloon"
        paintColor="#20232b"
      />

      {/* Clipped architectural hedges flanking arrival court */}
      {[-21.5, -17.0, 21.5, 25.0].map((hx, i) => (
        <mesh key={i} position={[hx, 0.65, 22.5 + (i % 2) * 3.8]} castShadow receiveShadow>
          <boxGeometry args={[3.4, 1.3, 1.4]} />
          <meshStandardMaterial color="#213b1c" roughness={0.92} />
        </mesh>
      ))}
    </group>
  );
}
