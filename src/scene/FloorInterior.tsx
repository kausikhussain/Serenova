import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  ARCHITECTURE,
  FLOOR_PLANS,
  getTowerCenter,
  type Residence,
} from '../data/property';
import { createRoundedRectShape, sampleRoundedRectPerimeter } from './geometryUtils';
import type { ProceduralTextureSet } from './textures';
import type { LightingState } from '../data/lighting';

interface FloorInteriorProps {
  residence: Residence;
  textures: ProceduralTextureSet;
  lightingRef: React.MutableRefObject<LightingState>;
  openingRef: React.MutableRefObject<{
    activeResId: string | null;
    liftProgress: number;
    glassOpen: number;
    furnitureReveal: number;
  }>;
  showCeiling: boolean;
}

const FLAME_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FLAME_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * vec2(2.0, 1.0) - vec2(1.0, 0.0);
    float sway = sin(uTime * 5.2 + vUv.y * 5.0 + uPhase) * 0.14 * vUv.y;
    p.x += sway;
    float shape = (1.0 - smoothstep(0.0, 0.85 * (1.0 - vUv.y * 0.72), abs(p.x))) * (1.0 - pow(vUv.y, 1.55));
    shape *= smoothstep(0.0, 0.14, vUv.y);
    float flicker = 0.82 + 0.18 * sin(uTime * 11.0 + uPhase * 3.0);
    vec3 col = mix(vec3(1.0, 0.42, 0.08), vec3(1.0, 0.9, 0.55), smoothstep(0.15, 0.75, 1.0 - vUv.y));
    float alpha = clamp(shape * flicker * 1.1, 0.0, 0.92);
    if (alpha < 0.04) discard;
    gl_FragColor = vec4(col * 1.55, alpha);
  }
`;

const SPA_WATER_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SPA_WATER_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    float wave = sin(r * 16.0 - uTime * 2.4) * 0.5 + 0.5;
    float caustic = sin(p.x * 12.0 + uTime * 1.3) * cos(p.y * 11.0 - uTime * 1.1) * 0.5 + 0.5;
    vec3 deep = vec3(0.18, 0.74, 0.80);
    vec3 bright = vec3(0.68, 0.97, 0.98);
    vec3 col = mix(deep, bright, clamp(wave * 0.35 + caustic * 0.32 + (1.0 - r) * 0.25, 0.0, 1.0));
    gl_FragColor = vec4(col, 0.94);
  }
`;

/** Animated fireplace tongues used inside the circular sunken living room lounge. */
function FireplaceFlames() {
  const refs = useRef<(THREE.ShaderMaterial | null)[]>([]);
  const flames = useMemo(
    () => [
      { x: 0, z: 0, h: 0.62, w: 0.34, rot: 0, phase: 0 },
      { x: -0.14, z: 0.08, h: 0.48, w: 0.24, rot: 0.9, phase: 1.4 },
      { x: 0.14, z: -0.06, h: 0.52, w: 0.26, rot: 2.1, phase: 2.7 },
      { x: 0.06, z: 0.13, h: 0.44, w: 0.22, rot: -0.7, phase: 4.1 },
    ],
    [],
  );

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    refs.current.forEach((m, i) => {
      if (m) m.uniforms.uTime!.value = t + i * 0.2;
    });
  });

  return (
    <group position={[0, 0.36, 0]}>
      {flames.map((f, i) => (
        <group key={i} position={[f.x, f.h * 0.45, f.z]} rotation={[0, f.rot, 0]}>
          <mesh>
            <planeGeometry args={[f.w, f.h]} />
            <shaderMaterial
              ref={(el) => { refs.current[i] = el; }}
              vertexShader={FLAME_VERT}
              fragmentShader={FLAME_FRAG}
              uniforms={{ uTime: { value: 0 }, uPhase: { value: f.phase } }}
              transparent
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Smooth floor plate geometry fitting cleanly inside the tower glass perimeter. */
function useInteriorFloorShape(inset = 0.88) {
  return useMemo(() => {
    const s = ARCHITECTURE.slab;
    const shape = createRoundedRectShape(
      s.width - inset * 2,
      s.depth - inset * 2,
      Math.max(1.0, s.cornerRadius - inset),
    );
    const geo = new THREE.ShapeGeometry(shape, 20);
    geo.rotateX(Math.PI * 0.5);
    return geo;
  }, [inset]);
}

/** Small indoor sculptural potted olive/ficus tree matching 07/08/10/12. */
function PottedTree({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.26, 0]} castShadow>
        <cylinderGeometry args={[0.28, 0.2, 0.52, 16]} />
        <meshStandardMaterial color="#e8e0d4" roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.95, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.06, 1.1, 8]} />
        <meshStandardMaterial color="#4e3927" roughness={0.9} />
      </mesh>
      {[
        [0, 1.55, 0, 0.42],
        [-0.24, 1.38, 0.14, 0.3],
        [0.24, 1.4, -0.1, 0.32],
        [0.08, 1.72, 0.12, 0.26],
      ].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x!, y!, z!]} castShadow>
          <icosahedronGeometry args={[r!, 1]} />
          <meshStandardMaterial color={i % 2 === 0 ? '#2f5329' : '#3a6233'} roughness={0.84} />
        </mesh>
      ))}
    </group>
  );
}

/** Baby grand piano matching 08-living-room.jpg (white) & 12-grand-salon.jpg (ebony black). */
function GrandPiano({
  position,
  rotation = [0, 0, 0],
  color,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  color: string;
}) {
  return (
    <group position={position} rotation={rotation}>
      {/* Piano body */}
      <mesh position={[0, 0.85, 0]} castShadow>
        <boxGeometry args={[1.45, 0.28, 1.75]} />
        <meshStandardMaterial color={color} roughness={0.14} metalness={0.18} />
      </mesh>
      <mesh position={[-0.1, 0.85, -0.95]} castShadow>
        <cylinderGeometry args={[0.64, 0.64, 0.28, 18]} />
        <meshStandardMaterial color={color} roughness={0.14} metalness={0.18} />
      </mesh>
      {/* Open lid */}
      <mesh position={[0.25, 1.24, -0.2]} rotation={[0, 0, -0.42]} castShadow>
        <boxGeometry args={[1.38, 0.05, 1.7]} />
        <meshStandardMaterial color={color} roughness={0.12} metalness={0.22} />
      </mesh>
      {/* Keyboard apron */}
      <mesh position={[0, 0.72, 0.94]}>
        <boxGeometry args={[1.36, 0.08, 0.28]} />
        <meshStandardMaterial color="#f5f0e8" roughness={0.4} />
      </mesh>
      {/* Three legs */}
      {[[-0.58, 0.68], [0.58, 0.68], [-0.1, -1.25]].map(([lx, lz], i) => (
        <mesh key={i} position={[lx!, 0.36, lz!]} castShadow>
          <cylinderGeometry args={[0.05, 0.035, 0.72, 8]} />
          <meshStandardMaterial color={color} roughness={0.2} metalness={0.2} />
        </mesh>
      ))}
      {/* Bench */}
      <mesh position={[0, 0.48, 1.48]} castShadow>
        <boxGeometry args={[0.82, 0.08, 0.36]} />
        <meshStandardMaterial color="#2a2420" roughness={0.65} />
      </mesh>
      <mesh position={[-0.32, 0.24, 1.48]}>
        <boxGeometry args={[0.05, 0.48, 0.3]} />
        <meshStandardMaterial color={color} roughness={0.25} />
      </mesh>
      <mesh position={[0.32, 0.24, 1.48]}>
        <boxGeometry args={[0.05, 0.48, 0.3]} />
        <meshStandardMaterial color={color} roughness={0.25} />
      </mesh>
    </group>
  );
}

/** Standard Residence Floor Plan matching 07-open-floor.jpg, 08, 09, 10! */
function StandardResidenceFurnishing({
  textures,
  showCeiling,
  revealGroupRef,
}: {
  textures: ProceduralTextureSet;
  showCeiling: boolean;
  revealGroupRef: React.RefObject<THREE.Group | null>;
}) {
  const floorGeo = useInteriorFloorShape(0.88);
  useEffect(() => () => floorGeo.dispose(), [floorGeo]);

  return (
    <group>
      {/* Main honed travertine floor slab */}
      <mesh geometry={floorGeo} position={[0, 0.02, 0]} receiveShadow>
        <meshStandardMaterial
          map={textures.travertine}
          roughnessMap={textures.travertineRough}
          roughness={0.34}
          metalness={0.04}
        />
      </mesh>

      {/* Herringbone walnut floor zones: Master Bedroom (+X,+Z) and Guest Suite (-X,+Z) */}
      <mesh position={[3.1, 0.028, 4.9]} rotation={[-Math.PI * 0.5, 0, 0]} receiveShadow>
        <planeGeometry args={[6.8, 7.6]} />
        <meshStandardMaterial map={textures.herringboneWalnut} roughness={0.44} />
      </mesh>
      <mesh position={[-4.55, 0.028, 3.6]} rotation={[-Math.PI * 0.5, 0, 0]} receiveShadow>
        <planeGeometry args={[3.1, 7.2]} />
        <meshStandardMaterial map={textures.herringboneWalnut} roughness={0.44} />
      </mesh>

      {/* Lift Core (upper-left / spine side) with double bronze elevator doors */}
      <group position={[-4.4, 0, -5.2]}>
        <mesh position={[0, 1.55, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.9, 3.1, 4.1]} />
          <meshStandardMaterial color="#1f1714" roughness={0.62} metalness={0.28} />
        </mesh>
        {/* Double bronze elevator door facing +Z */}
        <mesh position={[0.1, 1.2, 2.08]}>
          <boxGeometry args={[1.95, 2.4, 0.06]} />
          <meshStandardMaterial color="#875532" roughness={0.32} metalness={0.82} />
        </mesh>
        <mesh position={[0.1, 1.2, 2.12]}>
          <boxGeometry args={[0.04, 2.4, 0.02]} />
          <meshStandardMaterial color="#211610" roughness={0.5} />
        </mesh>
      </group>

      {/* Staggered revealable walls + furniture */}
      <group ref={revealGroupRef}>
        {/* Interior architectural partition walls */}
        {/* Kitchen feature art wall separating island from entry (sized so camera looks cleanly past its right edge into green onyx island) */}
        <mesh position={[-1.95, 1.68, -2.5]} castShadow receiveShadow>
          <boxGeometry args={[2.35, 3.36, 0.24]} />
          <meshStandardMaterial color="#e8e0d3" roughness={0.78} />
        </mesh>
        {/* Amber Rothko-inspired framed artwork facing +Z & -Z */}
        <mesh position={[-1.95, 1.68, -2.35]}>
          <planeGeometry args={[1.35, 1.85]} />
          <meshStandardMaterial map={textures.artworkAmber} roughness={0.6} />
        </mesh>
        <mesh position={[-1.95, 1.68, -2.65]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[1.35, 1.85]} />
          <meshStandardMaterial map={textures.artworkAmber} roughness={0.6} />
        </mesh>
        {/* Console table under artwork */}
        <mesh position={[-1.95, 0.42, -2.02]} castShadow>
          <boxGeometry args={[1.6, 0.84, 0.44]} />
          <meshStandardMaterial color="#966c48" roughness={0.5} metalness={0.25} />
        </mesh>

        {/* Master bedroom walnut feature wall separating living & master */}
        <mesh position={[3.0, 1.68, 1.2]} castShadow receiveShadow>
          <boxGeometry args={[6.9, 3.36, 0.22]} />
          <meshStandardMaterial color="#422a1b" roughness={0.48} />
        </mesh>
        {/* Spa bath & Master partition */}
        <mesh position={[-0.2, 1.68, 4.9]} castShadow receiveShadow>
          <boxGeometry args={[0.2, 3.36, 7.6]} />
          <meshStandardMaterial color="#dfd4c4" roughness={0.74} />
        </mesh>
        {/* Guest & Bath partition */}
        <mesh position={[-2.9, 1.68, 4.4]} castShadow receiveShadow>
          <boxGeometry args={[0.2, 3.36, 6.8]} />
          <meshStandardMaterial color="#4c3120" roughness={0.52} />
        </mesh>
        {/* Back wall behind guest bed */}
        <mesh position={[-4.5, 1.68, 1.0]} castShadow receiveShadow>
          <boxGeometry args={[3.4, 3.36, 0.2]} />
          <meshStandardMaterial color="#462d1e" roughness={0.52} />
        </mesh>

        {/* 01 LIVING ROOM — Circular Sunken Bouclé Lounge & Fire Pit */}
        <group position={[2.2, 0, -3.55]}>
          {/* Brass perimeter inlay ring */}
          <mesh position={[0, 0.035, 0]} rotation={[-Math.PI * 0.5, 0, 0]}>
            <ringGeometry args={[2.55, 2.75, 40]} />
            <meshStandardMaterial color="#875d39" roughness={0.35} metalness={0.78} />
          </mesh>
          {/* Sunken cream bouclé outer seat backrest (3/4 open toward camera/entry!) */}
          <mesh position={[0, 0.44, 0]} rotation={[Math.PI * 0.5, 0, -Math.PI * 0.35]} castShadow receiveShadow>
            <torusGeometry args={[2.08, 0.42, 16, 42, Math.PI * 1.55]} />
            <meshStandardMaterial
              map={textures.boucle}
              bumpMap={textures.boucleBump}
              bumpScale={0.03}
              roughness={0.94}
            />
          </mesh>
          {/* Plush inner seat cushion ring */}
          <mesh position={[0, 0.22, 0]} rotation={[Math.PI * 0.5, 0, -Math.PI * 0.35]} receiveShadow>
            <torusGeometry args={[1.65, 0.38, 12, 36, Math.PI * 1.55]} />
            <meshStandardMaterial
              color="#ece3d5"
              map={textures.boucle}
              roughness={0.92}
            />
          </mesh>
          {/* Warm accent terracotta throw pillows */}
          {[0.4, 1.2, 2.2, 3.1, 4.0].map((a, i) => (
            <mesh
              key={i}
              position={[Math.cos(a) * 1.82, 0.58, Math.sin(a) * 1.82]}
              rotation={[0.2, -a, 0.15]}
            >
              <boxGeometry args={[0.42, 0.34, 0.14]} />
              <meshStandardMaterial color={i % 2 === 0 ? '#bd5d28' : '#efe7da'} roughness={0.9} />
            </mesh>
          ))}
          {/* Dark bronze circular hearth fire pit */}
          <mesh position={[0, 0.22, 0]} castShadow>
            <cylinderGeometry args={[0.64, 0.72, 0.36, 28]} />
            <meshStandardMaterial color="#2b1e16" roughness={0.38} metalness={0.74} />
          </mesh>
          <mesh position={[0, 0.41, 0]}>
            <cylinderGeometry args={[0.46, 0.46, 0.04, 24]} />
            <meshStandardMaterial color="#18110c" emissive="#ff8b2b" emissiveIntensity={0.65} />
          </mesh>
          <FireplaceFlames />
        </group>

        {/* White Baby Grand Piano overlooking curved skyline window */}
        <GrandPiano position={[4.55, 0, -6.2]} rotation={[0, -0.58, 0]} color="#f4efe7" />

        {/* Pair of cognac leather lounge chairs + marble side table */}
        <group position={[4.6, 0, -1.6]} rotation={[0, -1.1, 0]}>
          <mesh position={[0, 0.38, 0]} castShadow>
            <boxGeometry args={[0.82, 0.22, 0.85]} />
            <meshStandardMaterial color="#7d4423" roughness={0.48} />
          </mesh>
          <mesh position={[0, 0.68, -0.34]} rotation={[-0.22, 0, 0]} castShadow>
            <boxGeometry args={[0.82, 0.56, 0.18]} />
            <meshStandardMaterial color="#6e3a1d" roughness={0.46} />
          </mesh>
        </group>
        <group position={[2.8, 0, -0.2]} rotation={[0, -2.1, 0]}>
          <mesh position={[0, 0.38, 0]} castShadow>
            <boxGeometry args={[0.82, 0.22, 0.85]} />
            <meshStandardMaterial color="#6c3c22" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.68, -0.34]} rotation={[-0.22, 0, 0]} castShadow>
            <boxGeometry args={[0.82, 0.56, 0.18]} />
            <meshStandardMaterial color="#593019" roughness={0.48} />
          </mesh>
        </group>
        {/* Coffee table */}
        <mesh position={[-0.25, 0.22, -4.6]} castShadow>
          <cylinderGeometry args={[0.56, 0.56, 0.06, 22]} />
          <meshStandardMaterial color="#dfd4c4" roughness={0.35} />
        </mesh>
        <mesh position={[-0.25, 0.1, -4.6]}>
          <cylinderGeometry args={[0.24, 0.3, 0.2, 16]} />
          <meshStandardMaterial color="#2e231c" roughness={0.65} />
        </mesh>

        {/* 03 KITCHEN & DINING — Green Onyx Waterfall Island */}
        <group position={[-1.4, 0, -4.9]}>
          <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
            <boxGeometry args={[3.45, 0.96, 1.18]} />
            <meshStandardMaterial
              map={textures.emeraldOnyx}
              roughness={0.18}
              metalness={0.08}
            />
          </mesh>
          {/* Warm under-counter cove strip */}
          <mesh position={[0, 0.06, 0.6]}>
            <boxGeometry args={[3.1, 0.08, 0.02]} />
            <meshBasicMaterial color="#ffd794" toneMapped={false} />
          </mesh>
          {/* Two cognac leather + brass bar stools */}
          {[-0.78, 0.72].map((sx, i) => (
            <group key={i} position={[sx, 0, 0.88]}>
              <mesh position={[0, 0.68, 0]} castShadow>
                <cylinderGeometry args={[0.24, 0.22, 0.09, 18]} />
                <meshStandardMaterial color="#7e4522" roughness={0.5} />
              </mesh>
              <mesh position={[0, 0.34, 0]}>
                <cylinderGeometry args={[0.035, 0.035, 0.66, 10]} />
                <meshStandardMaterial color="#b48a47" roughness={0.28} metalness={0.86} />
              </mesh>
              <mesh position={[0, 0.03, 0]}>
                <cylinderGeometry args={[0.22, 0.24, 0.04, 16]} />
                <meshStandardMaterial color="#b48a47" roughness={0.28} metalness={0.86} />
              </mesh>
            </group>
          ))}
          {/* 3 matte-white pendant globe lamps above island (textured warm glow, no harsh white blob) */}
          {[-0.95, 0, 0.95].map((lx, i) => (
            <group key={i} position={[lx, 2.35, 0]}>
              <mesh position={[0, 0.55, 0]}>
                <cylinderGeometry args={[0.01, 0.01, 1.1, 6]} />
                <meshStandardMaterial color="#30241b" />
              </mesh>
              <mesh>
                <sphereGeometry args={[0.17, 16, 16]} />
                <meshStandardMaterial
                  color="#f6efe3"
                  emissive="#ffdfa3"
                  emissiveIntensity={0.62}
                  roughness={0.45}
                />
              </mesh>
            </group>
          ))}
          {/* Tall dark walnut kitchen cabinetry tucked along left spine wall so north dining + skyline stay open! */}
          <mesh position={[-2.2, 1.45, -0.55]} castShadow>
            <boxGeometry args={[0.72, 2.9, 3.6]} />
            <meshStandardMaterial color="#352216" roughness={0.5} />
          </mesh>
          {/* Recessed oven / bronze appliance niche in cabinetry */}
          <mesh position={[-1.83, 1.45, -0.55]}>
            <boxGeometry args={[0.04, 1.35, 1.3]} />
            <meshStandardMaterial color="#181412" roughness={0.25} metalness={0.65} />
          </mesh>
          {/* Dining table + 6 chairs directly behind green onyx island overlooking north skyline */}
          <group position={[0.35, 0, -2.05]}>
            <mesh position={[0, 0.74, 0]} castShadow>
              <boxGeometry args={[2.35, 0.08, 1.05]} />
              <meshStandardMaterial color="#4a3122" roughness={0.38} />
            </mesh>
            {[-0.78, 0, 0.78].map((cx, idx) => (
              <group key={idx}>
                <mesh position={[cx, 0.44, 0.68]}>
                  <boxGeometry args={[0.44, 0.55, 0.42]} />
                  <meshStandardMaterial color="#3a2f29" roughness={0.8} />
                </mesh>
                <mesh position={[cx, 0.44, -0.68]}>
                  <boxGeometry args={[0.44, 0.55, 0.42]} />
                  <meshStandardMaterial color="#3a2f29" roughness={0.8} />
                </mesh>
              </group>
            ))}
          </group>
          {/* Translucent sheer curtain stack beside kitchen glazing */}
          <mesh position={[-2.4, 1.68, -2.8]}>
            <boxGeometry args={[0.6, 3.34, 0.48]} />
            <meshStandardMaterial color="#ebe4da" transparent opacity={0.78} roughness={0.95} />
          </mesh>
        </group>

        {/* 02 MASTER BEDROOM — Glowing Backlit Amber Onyx Wall */}
        <group position={[2.8, 0, 5.1]}>
          {/* Backlit amber onyx panel behind headboard */}
          <mesh position={[0, 1.68, -3.72]}>
            <planeGeometry args={[3.4, 2.8]} />
            <meshStandardMaterial
              map={textures.amberOnyx}
              emissive="#ffae42"
              emissiveMap={textures.amberOnyx}
              emissiveIntensity={1.08}
              roughness={0.28}
            />
          </mesh>
          {/* Rug */}
          <mesh position={[0, 0.04, -1.2]} rotation={[-Math.PI * 0.5, 0, 0]} receiveShadow>
            <planeGeometry args={[4.4, 3.8]} />
            <meshStandardMaterial map={textures.rugNeutral} roughness={0.96} />
          </mesh>
          {/* King bed with ivory linen & amber throw */}
          <mesh position={[0, 0.34, -2.0]} castShadow>
            <boxGeometry args={[2.1, 0.52, 2.25]} />
            <meshStandardMaterial color="#f0e8dd" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.62, -1.45]} castShadow>
            <boxGeometry args={[2.14, 0.08, 0.95]} />
            <meshStandardMaterial color="#d28d4f" roughness={0.86} />
          </mesh>
          <mesh position={[0, 0.92, -3.12]} castShadow>
            <boxGeometry args={[2.35, 1.24, 0.2]} />
            <meshStandardMaterial color="#6e5e50" roughness={0.86} />
          </mesh>
          {/* Emerald velvet bench at foot of bed */}
          <mesh position={[0, 0.34, -0.42]} castShadow>
            <boxGeometry args={[1.65, 0.32, 0.5]} />
            <meshStandardMaterial color="#136a52" roughness={0.8} />
          </mesh>
          {/* Twin nightstands & warm bedside lamps */}
          {[-1.45, 1.45].map((nx, i) => (
            <group key={i} position={[nx, 0, -2.85]}>
              <mesh position={[0, 0.26, 0]} castShadow>
                <boxGeometry args={[0.56, 0.52, 0.48]} />
                <meshStandardMaterial color="#4e3726" roughness={0.5} />
              </mesh>
              <mesh position={[0, 0.72, 0]}>
                <cylinderGeometry args={[0.16, 0.2, 0.32, 16]} />
                <meshStandardMaterial color="#f4ecdf" emissive="#ffd99a" emissiveIntensity={0.68} roughness={0.6} />
              </mesh>
            </group>
          ))}
          {/* Twin corner leather chairs */}
          {[[-1.8, 1.2], [2.1, -0.4]].map(([cx, cz], i) => (
            <mesh key={i} position={[cx!, 0.42, cz!]} rotation={[0, -0.8 + i * 0.5, 0]} castShadow>
              <boxGeometry args={[0.78, 0.64, 0.78]} />
              <meshStandardMaterial color="#25292e" roughness={0.55} />
            </mesh>
          ))}
          {/* Sheer white floor-to-ceiling curtains flanking master glazing */}
          <mesh position={[3.2, 1.68, -3.2]}>
            <boxGeometry args={[0.55, 3.34, 0.6]} />
            <meshStandardMaterial color="#ede7dd" transparent opacity={0.8} roughness={0.95} />
          </mesh>
        </group>

        {/* 04 GUEST SUITE */}
        <group position={[-4.4, 0, 3.8]}>
          <mesh position={[0, 0.04, 0.4]} rotation={[-Math.PI * 0.5, 0, 0]}>
            <planeGeometry args={[3.4, 3.2]} />
            <meshStandardMaterial color="#dcd2c5" roughness={0.95} />
          </mesh>
          <mesh position={[0, 0.32, -0.4]} castShadow>
            <boxGeometry args={[1.85, 0.48, 2.1]} />
            <meshStandardMaterial color="#eee6dc" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.58, 0.1]} castShadow>
            <boxGeometry args={[1.88, 0.08, 0.78]} />
            <meshStandardMaterial color="#cc7d3f" roughness={0.86} />
          </mesh>
          {/* Deep emerald upholstered headboard */}
          <mesh position={[0, 0.92, -1.48]}>
            <boxGeometry args={[2.0, 1.15, 0.18]} />
            <meshStandardMaterial color="#1d5141" roughness={0.82} />
          </mesh>
          {/* Oak study desk */}
          <mesh position={[-1.4, 0.74, 2.2]} castShadow>
            <boxGeometry args={[1.2, 0.08, 0.6]} />
            <meshStandardMaterial color="#7d5331" roughness={0.48} />
          </mesh>
        </group>

        {/* 05 SPA BATH — Freestanding oval tub + double walnut vanity */}
        <group position={[-1.55, 0, 5.2]}>
          {/* Floating walnut vanity */}
          <mesh position={[0, 0.78, -2.5]} castShadow>
            <boxGeometry args={[2.25, 0.46, 0.58]} />
            <meshStandardMaterial color="#583a26" roughness={0.48} />
          </mesh>
          {/* Backlit vanity mirror */}
          <mesh position={[0, 1.72, -2.76]}>
            <planeGeometry args={[2.1, 1.12]} />
            <meshStandardMaterial
              color="#d4dce0"
              emissive="#ffebd0"
              emissiveIntensity={0.45}
              roughness={0.08}
              metalness={0.85}
            />
          </mesh>
          {/* Double white basins */}
          {[-0.58, 0.58].map((bx, i) => (
            <mesh key={i} position={[bx, 1.04, -2.48]}>
              <cylinderGeometry args={[0.24, 0.18, 0.1, 18]} />
              <meshStandardMaterial color="#f5f1ec" roughness={0.22} />
            </mesh>
          ))}
          {/* Freestanding oval soaking tub near curved glass */}
          <mesh position={[0.1, 0.36, 2.2]} scale={[1.45, 0.78, 0.92]} castShadow>
            <sphereGeometry args={[0.68, 28, 18, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55]} />
            <meshStandardMaterial color="#f7f3ee" roughness={0.18} side={THREE.DoubleSide} />
          </mesh>
        </group>

        {/* Potted greenery matching screenshots */}
        <PottedTree position={[1.4, 0, -7.2]} scale={1.15} />
        <PottedTree position={[5.6, 0, -3.5]} scale={0.95} />
        <PottedTree position={[5.4, 0, 2.4]} scale={0.92} />
        <PottedTree position={[-5.75, 0, 4.9]} scale={0.72} />
      </group>

      {/* Ceiling & glowing halo cove rendered ONLY inside 360° Room view! */}
      {showCeiling && (
        <group position={[0, 3.45, 0]}>
          <mesh geometry={floorGeo} rotation={[Math.PI, 0, 0]}>
            <meshStandardMaterial color="#f2eae0" roughness={0.88} />
          </mesh>
          {/* Iconic glowing circular halo ring over living lounge */}
          <mesh position={[2.2, -0.04, -3.55]} rotation={[Math.PI * 0.5, 0, 0]}>
            <torusGeometry args={[2.85, 0.055, 10, 56]} />
            <meshBasicMaterial color="#fff3dc" toneMapped={false} />
          </mesh>
          {/* Linear recessed kitchen light strips */}
          <mesh position={[-1.4, -0.04, -4.6]}>
            <boxGeometry args={[0.08, 0.02, 5.2]} />
            <meshBasicMaterial color="#fff3dc" toneMapped={false} />
          </mesh>
          <mesh position={[-2.6, -0.04, -4.6]}>
            <boxGeometry args={[0.08, 0.02, 5.2]} />
            <meshBasicMaterial color="#fff3dc" toneMapped={false} />
          </mesh>
          {/* Master bedroom recessed warm ceiling cove */}
          <mesh position={[2.8, -0.04, 1.5]}>
            <boxGeometry args={[6.4, 0.02, 0.09]} />
            <meshBasicMaterial color="#ffebd0" toneMapped={false} />
          </mesh>
        </group>
      )}
    </group>
  );
}

/** Penthouse PH 20 / 18B / 19B Furnished Plan matching 11-penthouse.jpg, 12-grand-salon.jpg, 13-sky-spa.jpg! */
function PenthouseFurnishing({
  textures,
  showCeiling,
  revealGroupRef,
}: {
  textures: ProceduralTextureSet;
  showCeiling: boolean;
  revealGroupRef: React.RefObject<THREE.Group | null>;
}) {
  const floorGeo = useInteriorFloorShape(0.88);
  const spaMatRef = useRef<THREE.ShaderMaterial>(null);

  useEffect(() => () => floorGeo.dispose(), [floorGeo]);

  useFrame(({ clock }) => {
    if (spaMatRef.current) spaMatRef.current.uniforms.uTime!.value = clock.elapsedTime;
  });

  return (
    <group>
      {/* Honed travertine floor */}
      <mesh geometry={floorGeo} position={[0, 0.02, 0]} receiveShadow>
        <meshStandardMaterial map={textures.travertine} roughness={0.32} />
      </mesh>
      {/* Walnut master suite wing */}
      <mesh position={[-4.2, 0.028, 4.4]} rotation={[-Math.PI * 0.5, 0, 0]} receiveShadow>
        <planeGeometry args={[5.2, 7.6]} />
        <meshStandardMaterial map={textures.herringboneWalnut} roughness={0.44} />
      </mesh>
      {/* Dark lift core + glowing backlit cocktail bar */}
      <group position={[-4.2, 0, -5.0]}>
        <mesh position={[0, 1.85, 0]} castShadow>
          <boxGeometry args={[3.9, 3.7, 4.2]} />
          <meshStandardMaterial color="#1d1512" roughness={0.6} metalness={0.3} />
        </mesh>
        <mesh position={[0.2, 1.3, 2.13]}>
          <boxGeometry args={[1.95, 2.6, 0.06]} />
          <meshStandardMaterial color="#8d5935" roughness={0.3} metalness={0.82} />
        </mesh>
        {/* Illuminated cocktail bar */}
        <mesh position={[2.8, 0.56, 0.2]} castShadow>
          <boxGeometry args={[0.9, 1.12, 3.6]} />
          <meshStandardMaterial color="#2a1d14" emissive="#c47b34" emissiveIntensity={0.45} roughness={0.4} />
        </mesh>
      </group>

      <group ref={revealGroupRef}>
        {/* Divider walls */}
        <mesh position={[3.3, 1.95, 0.9]} castShadow>
          <boxGeometry args={[6.4, 3.9, 0.22]} />
          <meshStandardMaterial color="#4e3422" roughness={0.48} />
        </mesh>
        {/* Emerald & gold gallery artwork facing Grand Salon matching 12-grand-salon.jpg */}
        <mesh position={[3.6, 2.0, 0.76]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[2.1, 1.7]} />
          <meshStandardMaterial map={textures.artworkEmerald} roughness={0.5} />
        </mesh>

        {/* 01 GRAND SALON — Crescent Ivory Sofa, Tiered Crystal Chandelier & Black Piano */}
        <group position={[2.3, 0, -3.7]}>
          <mesh position={[0, 0.04, 0]} rotation={[-Math.PI * 0.5, 0, 0]} receiveShadow>
            <planeGeometry args={[5.8, 4.8]} />
            <meshStandardMaterial map={textures.rugNeutral} roughness={0.96} />
          </mesh>
          <mesh position={[0, 0.44, 0]} rotation={[Math.PI * 0.5, 0, -Math.PI * 0.4]} castShadow>
            <torusGeometry args={[2.18, 0.44, 16, 44, Math.PI * 1.42]} />
            <meshStandardMaterial map={textures.boucle} bumpMap={textures.boucleBump} bumpScale={0.03} roughness={0.92} />
          </mesh>
          <mesh position={[0, 0.26, 0]} castShadow>
            <cylinderGeometry args={[0.92, 0.92, 0.34, 28]} />
            <meshStandardMaterial color="#e6dccf" roughness={0.32} />
          </mesh>
          {/* Tiered brass & crystal ring chandelier */}
          <group position={[0, 2.78, 0]}>
            <mesh rotation={[Math.PI * 0.5, 0, 0]}>
              <torusGeometry args={[1.38, 0.025, 10, 56]} />
              <meshStandardMaterial color="#d4aa5f" emissive="#ffe5a3" emissiveIntensity={0.88} metalness={0.85} roughness={0.2} />
            </mesh>
            <mesh position={[0, -0.2, 0]} rotation={[Math.PI * 0.5, 0, 0]}>
              <torusGeometry args={[0.88, 0.02, 10, 44]} />
              <meshStandardMaterial color="#e0bd78" emissive="#fff0c4" emissiveIntensity={0.88} metalness={0.85} roughness={0.18} />
            </mesh>
          </group>
        </group>

        {/* Ebony Black Grand Piano matching 12-grand-salon.jpg */}
        <GrandPiano position={[4.8, 0, -6.2]} rotation={[0, -0.7, 0]} color="#161414" />

        {/* 02 SKY SPA — Raised Warm Teak Deck + Glowing Circular Jacuzzi Pool (raised cleanly above deck surface to avoid z-fighting) */}
        <group position={[3.2, 0, 4.4]}>
          <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
            <boxGeometry args={[5.8, 0.5, 6.2]} />
            <meshStandardMaterial map={textures.teakDeck} roughness={0.72} />
          </mesh>
          {/* Stone coping ring */}
          <mesh position={[0, 0.60, 0.2]} rotation={[Math.PI * 0.5, 0, 0]}>
            <torusGeometry args={[1.76, 0.14, 14, 48]} />
            <meshStandardMaterial color="#dfd4c4" roughness={0.55} />
          </mesh>
          {/* Animated turquoise glowing mosaic water */}
          <mesh position={[0, 0.59, 0.2]} rotation={[-Math.PI * 0.5, 0, 0]}>
            <circleGeometry args={[1.66, 48]} />
            <shaderMaterial
              ref={spaMatRef}
              vertexShader={SPA_WATER_VERT}
              fragmentShader={SPA_WATER_FRAG}
              uniforms={{ uTime: { value: 0 } }}
            />
          </mesh>
          {/* Twin white spa loungers clear of the pool coping */}
          {[-2.0, -0.9].map((lx, i) => (
            <mesh key={i} position={[lx, 0.64, 2.48]}>
              <boxGeometry args={[0.72, 0.22, 1.25]} />
              <meshStandardMaterial color="#f2ede4" roughness={0.84} />
            </mesh>
          ))}
          {/* Softly glowing spa candles */}
          {[[1.9, -1.9], [2.25, -1.7], [1.7, -2.2], [2.1, -2.25]].map(([cx, cz], i) => (
            <mesh key={i} position={[cx!, 0.66 + (i % 2) * 0.08, cz!]}>
              <cylinderGeometry args={[0.07, 0.07, 0.24 + (i % 2) * 0.14, 10]} />
              <meshStandardMaterial color="#f6ebd6" emissive="#ffc76d" emissiveIntensity={0.85} />
            </mesh>
          ))}
          {/* Folded spa towels & terracotta potted plant */}
          <mesh position={[-1.95, 0.58, -1.65]}>
            <boxGeometry args={[0.55, 0.14, 0.42]} />
            <meshStandardMaterial color="#f4efe8" roughness={0.92} />
          </mesh>
          <PottedTree position={[-1.95, 0.5, -2.35]} scale={0.78} />
        </group>

        {/* 03 DINING GALLERY — Twelve-seat table under linear luminaire */}
        <group position={[-1.4, 0, -0.6]}>
          <mesh position={[0, 0.76, 0]} castShadow>
            <boxGeometry args={[5.2, 0.09, 1.25]} />
            <meshStandardMaterial color="#4a3120" roughness={0.36} />
          </mesh>
          <mesh position={[0, 2.45, 0]}>
            <boxGeometry args={[4.2, 0.07, 0.16]} />
            <meshStandardMaterial color="#b48948" emissive="#ffe5b0" emissiveIntensity={0.85} metalness={0.8} roughness={0.28} />
          </mesh>
          {[-2.0, -1.2, -0.4, 0.4, 1.2, 2.0].map((cx, i) => (
            <group key={i}>
              <mesh position={[cx, 0.44, 0.8]}>
                <boxGeometry args={[0.46, 0.56, 0.44]} />
                <meshStandardMaterial color="#c47d3b" roughness={0.78} />
              </mesh>
              <mesh position={[cx, 0.44, -0.8]}>
                <boxGeometry args={[0.46, 0.56, 0.44]} />
                <meshStandardMaterial color="#c47d3b" roughness={0.78} />
              </mesh>
            </group>
          ))}
        </group>

        {/* 04 MASTER SUITE */}
        <group position={[-4.2, 0, 4.4]}>
          <mesh position={[0, 0.34, 0]} castShadow>
            <boxGeometry args={[2.2, 0.52, 2.25]} />
            <meshStandardMaterial color="#eee6dc" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.62, 0.45]}>
            <boxGeometry args={[2.22, 0.08, 0.9]} />
            <meshStandardMaterial color="#ca7d3e" roughness={0.85} />
          </mesh>
        </group>

        <PottedTree position={[-0.8, 0, -6.5]} scale={1.15} />
        <PottedTree position={[5.6, 0, 1.6]} scale={0.95} />
      </group>

      {showCeiling && (
        <group position={[0, 4.05, 0]}>
          <mesh geometry={floorGeo} rotation={[Math.PI, 0, 0]}>
            <meshStandardMaterial color="#f2eae0" roughness={0.88} />
          </mesh>
          <mesh position={[2.3, -0.05, -3.7]} rotation={[Math.PI * 0.5, 0, 0]}>
            <torusGeometry args={[3.2, 0.06, 10, 56]} />
            <meshBasicMaterial color="#fff3dc" toneMapped={false} />
          </mesh>
          <mesh position={[3.2, -0.05, 4.4]} rotation={[Math.PI * 0.5, 0, 0]}>
            <torusGeometry args={[2.75, 0.055, 10, 48]} />
            <meshBasicMaterial color="#e8fbff" toneMapped={false} />
          </mesh>
        </group>
      )}
    </group>
  );
}

export function FloorInterior({
  residence,
  textures,
  lightingRef,
  openingRef,
  showCeiling,
}: FloorInteriorProps) {
  const revealGroupRef = useRef<THREE.Group>(null);
  const lightsRef = useRef<(THREE.PointLight | null)[]>([]);
  const mullionRef = useRef<THREE.InstancedMesh>(null);

  const [cx, cz] = getTowerCenter(residence.tower);
  const baseY = residence.elevation + ARCHITECTURE.slab.thickness;
  const mirrorX = residence.tower === 'A' ? -1 : 1;
  const plan = FLOOR_PLANS[residence.floorPlanId];
  const wallH = plan.ceilingHeight;

  const mullionPoints = useMemo(() => {
    const s = ARCHITECTURE.slab;
    const pts = sampleRoundedRectPerimeter(
      s.width - s.glazingInset * 2,
      s.depth - s.glazingInset * 2,
      Math.max(1.2, s.cornerRadius - s.glazingInset),
      4,
      3,
    );
    return pts;
  }, []);

  useEffect(() => {
    const m = mullionRef.current;
    if (!m) return;
    const dummy = new THREE.Object3D();
    mullionPoints.forEach((p, i) => {
      dummy.position.set(p.x, wallH * 0.5, p.z);
      dummy.rotation.set(0, p.angle, 0);
      dummy.scale.set(1, wallH, 1);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  }, [mullionPoints, wallH]);

  // Fixed pool of 5 interior accent point lights repositioned inside the open floor (zero shader recompilation!)
  const lightPositions = useMemo(
    () =>
      plan.rooms.slice(0, 5).map((r) => [
        r.markerLocal[0],
        2.55,
        r.markerLocal[2],
      ] as [number, number, number]),
    [plan],
  );

  useFrame(() => {
    const rev = openingRef.current.furnitureReveal;
    if (revealGroupRef.current) {
      // Smooth architectural settle from floor pivot as reveal runs 0 -> 1
      const s = 0.001 + Math.pow(rev, 0.72) * 0.999;
      revealGroupRef.current.scale.set(1, s, 1);
      revealGroupRef.current.position.y = (1 - rev) * 0.12;
      revealGroupRef.current.visible = rev > 0.01;
    }

    const amb = lightingRef.current.interiorAmbient;
    lightsRef.current.forEach((pt, idx) => {
      if (!pt) return;
      const base = residence.floorPlanId === 'penthouse' && idx === 1 ? 22 : 28;
      pt.intensity = rev * base * (1.28 - amb * 0.3);
    });
  });

  return (
    <group
      name={`interior-${residence.id}`}
      position={[cx, baseY, cz]}
      scale={[mirrorX, 1, 1]}
    >
      {/* Perimeter slim architectural bronze vertical mullions framing the open floor & 360° room glazing */}
      <instancedMesh ref={mullionRef} args={[undefined, undefined, mullionPoints.length]}>
        <boxGeometry args={[0.075, 1, 0.11]} />
        <meshStandardMaterial color="#3c2618" roughness={0.38} metalness={0.76} />
      </instancedMesh>

      {residence.floorPlanId === 'penthouse' ? (
        <PenthouseFurnishing
          textures={textures}
          showCeiling={showCeiling}
          revealGroupRef={revealGroupRef}
        />
      ) : (
        <StandardResidenceFurnishing
          textures={textures}
          showCeiling={showCeiling}
          revealGroupRef={revealGroupRef}
        />
      )}

      {/* Fixed pool of 5 warm accent point lights (never dynamically mounted/unmounted during floor switches) */}
      {Array.from({ length: 5 }).map((_, i) => {
        const pos = lightPositions[i] ?? [0, 2.6, 0];
        const isSkySpa = residence.floorPlanId === 'penthouse' && i === 1;
        return (
          <pointLight
            key={i}
            ref={(el) => { lightsRef.current[i] = el; }}
            position={pos}
            color={isSkySpa ? '#7aeef4' : '#ffdfb3'}
            distance={14}
            decay={2}
            intensity={0}
          />
        );
      })}
    </group>
  );
}
