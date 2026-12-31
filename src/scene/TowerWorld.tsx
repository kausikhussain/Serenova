import { useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import {
  ARCHITECTURE,
  RESIDENCES,
  getResidence,
  getTowerCenter,
  type Residence,
} from '../data/property';
import { useExperienceStore } from '../store/experience-store';
import { createPerimeterRibbonGeometry, createRoundedSlabGeometry } from './geometryUtils';
import { getProceduralTextures } from './textures';
import type { LightingState } from '../data/lighting';
import { FloorInterior } from './FloorInterior';

interface TowerWorldProps {
  lightingRef: React.MutableRefObject<LightingState>;
  /** Shared mutable lift animation progress state for camera/interior coordination. */
  openingRef: React.MutableRefObject<{
    activeResId: string | null;
    liftProgress: number;
    glassOpen: number;
    furnitureReveal: number;
  }>;
}

const WINDOW_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalW;
  varying vec3 vLocalPos;
  void main() {
    vUv = uv;
    vLocalPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

/**
 * Ray-box interior mapping shader for occupied tower glazing.
 * Casts the view ray into a virtual furnished room box behind each bay, selects a room cell
 * deterministically from floor seed + bay index, blends curtains/dark rooms, and mirrors
 * sky/horizon via Fresnel — zero extra furniture geometry needed on closed floors!
 */
const WINDOW_FRAG = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform float uFloorSeed;
  uniform float uArtificial;
  uniform float uDaylight;
  uniform float uNight;
  uniform vec3 uSkyHorizon;
  uniform vec3 uSkyZenith;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uHighlight;
  uniform float uOpenFade;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalW;
  varying vec3 vLocalPos;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    if (uOpenFade < 0.02) discard;

    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndv = max(dot(N, V), 0.0);
    float fresnel = pow(1.0 - ndv, 3.2);

    // Divide perimeter into room bays (~9 around tower perimeter)
    float bayFloat = vUv.x * 9.0;
    float bayIdx = floor(bayFloat);
    vec2 cellUv = vec2(fract(bayFloat), vUv.y);

    float rnd = hash12(vec2(bayIdx + 1.3, uFloorSeed * 17.7 + 0.5));
    float isDarkRoom = step(0.81, rnd);
    float warmBias = mix(0.65, 1.28, fract(rnd * 9.7));

    // Simple ray-box interior parallax offset from view angle relative to outward normal
    vec3 tangent = normalize(cross(vec3(0.0, 1.0, 0.0), N) + vec3(0.0001));
    vec3 bitangent = vec3(0.0, 1.0, 0.0);
    float vx = dot(-V, tangent);
    float vy = dot(-V, bitangent);
    float vz = max(0.28, abs(dot(-V, N)));
    vec2 depthShift = clamp(vec2(vx, vy) / vz * 0.24, -0.32, 0.32);
    vec2 roomUv = clamp(cellUv + depthShift * (1.0 - abs(cellUv - 0.5) * 0.4), 0.04, 0.96);

    // Pick 4x2 atlas cell: row 0 = warm lit, row 1 = cooler/softer/dark
    float col = floor(mod(bayIdx + floor(uFloorSeed * 11.0), 4.0));
    float row = isDarkRoom > 0.5 ? 1.0 : (rnd > 0.52 ? 0.0 : 1.0);
    vec2 atlasUv = vec2((col + roomUv.x) * 0.25, (row + roomUv.y) * 0.5);

    vec3 roomCol = texture2D(uAtlas, atlasUv).rgb;
    // Slight warm tungsten grading + per-room brightness variation
    vec3 interiorLit = roomCol * vec3(1.06, 0.96, 0.84) * warmBias;
    if (isDarkRoom > 0.5) {
      interiorLit *= 0.24;
    }

    // Exterior sky reflection on architectural low-E bronze glass
    vec3 R = reflect(-V, N);
    vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, clamp(R.y * 1.9 + 0.12, 0.0, 1.0));
    float sunGlint = pow(max(dot(R, normalize(uSunDir)), 0.0), 36.0) * uDaylight * 0.62;
    vec3 glassRefl = skyRefl * mix(0.84, 0.42, uNight) + uSunColor * sunGlint;

    // Warm interior visibility vs realistic exterior glass reflection across time of day
    float interiorWeight = mix(0.32, 0.88, uArtificial) * (1.0 - fresnel * 0.64);
    vec3 colOut = mix(glassRefl, interiorLit * mix(0.45, 0.96, uArtificial), interiorWeight);

    // Architectural bronze vertical mullions + floor transoms drawn crisply in-shader across bays
    float bx = fract(bayFloat);
    float subMullion = smoothstep(0.0, 0.045, bx) * smoothstep(1.0, 0.955, bx);
    float midMullion = smoothstep(0.0, 0.032, abs(bx - 0.5));
    float mullionMask = subMullion * midMullion;
    vec3 bronzeMullion = vec3(0.24, 0.15, 0.10) * (0.4 + 0.6 * uDaylight + 0.25 * uArtificial);
    colOut = mix(bronzeMullion, colOut, mullionMask);

    // Selected/hovered floor subtle champagne illumination
    colOut = mix(colOut, colOut + vec3(0.45, 0.34, 0.20), uHighlight * 0.44);

    // Fine tinted dark border transom top/bottom
    float frameMask = smoothstep(0.0, 0.035, cellUv.y) * smoothstep(1.0, 0.965, cellUv.y);
    colOut = mix(bronzeMullion, colOut, frameMask);

    gl_FragColor = vec4(colOut, uOpenFade * mix(0.88, 0.97, interiorWeight));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

interface FloorUnitProps {
  res: Residence;
  slabGeo: THREE.BufferGeometry;
  glassBandGeo: THREE.BufferGeometry;
  railGlassGeo: THREE.BufferGeometry;
  handrailGeo: THREE.BufferGeometry;
  ledStripGeo: THREE.BufferGeometry;
  slabMat: THREE.MeshStandardMaterial;
  bronzeMat: THREE.MeshStandardMaterial;
  railMat: THREE.MeshPhysicalMaterial;
  lightingRef: React.MutableRefObject<LightingState>;
  openingRef: TowerWorldProps['openingRef'];
}

function FloorUnit({
  res,
  slabGeo,
  glassBandGeo,
  railGlassGeo,
  handrailGeo,
  ledStripGeo,
  slabMat,
  bronzeMat,
  railMat,
  lightingRef,
  openingRef,
}: FloorUnitProps) {
  const groupRef = useRef<THREE.Group>(null);
  const glassWrapRef = useRef<THREE.Group>(null);
  const ledMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const hoverRingRef = useRef<THREE.Mesh>(null);
  const pointerDownPos = useRef<{ x: number; y: number } | null>(null);

  const view = useExperienceStore((s) => s.view);
  const hoveredId = useExperienceStore((s) => s.hoveredResidenceId);
  const activeResId = useExperienceStore((s) => s.residenceId);
  const setHoveredResidence = useExperienceStore((s) => s.setHoveredResidence);
  const selectFloor = useExperienceStore((s) => s.selectFloor);

  const isHovered = hoveredId === res.id && view === 'tower';
  const isSelected = activeResId === res.id && (view === 'floor' || view === 'room');
  const floorSeed = useMemo(() => (res.floorNumber * 0.37 + (res.tower === 'B' ? 0.19 : 0.71)) % 1, [res]);

  const winUniforms = useMemo(
    () => ({
      uAtlas: { value: getProceduralTextures().interiorAtlas },
      uFloorSeed: { value: floorSeed },
      uArtificial: { value: 0.85 },
      uDaylight: { value: 0.2 },
      uNight: { value: 0.0 },
      uSkyHorizon: { value: new THREE.Color('#ad9ca0') },
      uSkyZenith: { value: new THREE.Color('#3d3a4f') },
      uSunColor: { value: new THREE.Color('#ffba80') },
      uSunDir: { value: new THREE.Vector3(-0.9, 0.2, 0.1) },
      uHighlight: { value: 0.0 },
      uOpenFade: { value: 1.0 },
    }),
    [floorSeed],
  );

  // Subtle decorative balcony planter positions deterministic per floor
  const planters = useMemo(() => {
    const hw = ARCHITECTURE.slab.width * 0.5 - 0.55;
    const hd = ARCHITECTURE.slab.depth * 0.5 - 0.55;
    const seed = res.floorNumber * 13 + (res.tower === 'B' ? 7 : 3);
    const list: [number, number, number][] = [];
    if (seed % 2 === 0) list.push([hw - 0.4, 0.46, hd - 2.6]);
    if (seed % 3 !== 0) list.push([-hw + 0.4, 0.46, hd - 2.2]);
    if (seed % 2 === 1) list.push([hw - 1.8, 0.46, hd - 0.4]);
    return list;
  }, [res]);

  const winMatRef = useRef<THREE.ShaderMaterial>(null);

  // Animate lift clearance + glass retraction smoothly per floor without touching React state
  useFrame(({ camera, size }) => {
    const grp = groupRef.current;
    if (!grp) return;

    const l = lightingRef.current;
    const openState = openingRef.current;
    const activeRes = openState.activeResId ? getResidence(openState.activeResId) : undefined;

    let liftY = 0;
    if (activeRes && activeRes.tower === res.tower && res.floorNumber > activeRes.floorNumber) {
      const levelsAbove = res.floorNumber - activeRes.floorNumber;
      // Progressive fanning lift so storeys cleanly clear the cutaway camera view
      liftY = openState.liftProgress * (34 + levelsAbove * 3.8);
    }

    grp.position.y = res.elevation + liftY;

    // Retract facade glazing smoothly downward when this residence is opened
    const glassWrap = glassWrapRef.current;
    const openAmount = openState.activeResId === res.id ? openState.glassOpen : 0;
    if (glassWrap) {
      glassWrap.scale.y = Math.max(0.01, 1 - openAmount * 0.88);
      glassWrap.visible = openAmount < 0.96;
    }

    // Update occupied glass shader uniforms
    if (winMatRef.current) {
      winMatRef.current.uniforms.uArtificial!.value = l.artificialGlow;
      winMatRef.current.uniforms.uDaylight!.value = l.daylight;
      winMatRef.current.uniforms.uNight!.value = l.night;
      winMatRef.current.uniforms.uSkyHorizon!.value.set(l.skyHorizon);
      winMatRef.current.uniforms.uSkyZenith!.value.set(l.skyZenith);
      winMatRef.current.uniforms.uSunColor!.value.set(l.sunColor);
      winMatRef.current.uniforms.uSunDir!.value.set(...l.sunDirection);
      winMatRef.current.uniforms.uHighlight!.value = isHovered ? 1.0 : 0.0;
      winMatRef.current.uniforms.uOpenFade!.value = Math.max(0, 1 - openAmount * 1.15);
    }

    // Under-slab warm champagne LED edge glow
    if (ledMatRef.current) {
      const baseOp = 0.25 + l.artificialGlow * 0.72;
      ledMatRef.current.opacity = isHovered ? 1.0 : isSelected ? 0.95 : baseOp;
      ledMatRef.current.color.set(isHovered ? '#fff2cf' : '#ffdca3');
    }

    if (hoverRingRef.current) {
      hoverRingRef.current.visible = isHovered;
    }

    // Keep hover card tracking the slab edge cleanly inside viewport
    if (isHovered) {
      const [cx, cz] = getTowerCenter(res.tower);
      const edgeX = cx + (res.tower === 'B' ? ARCHITECTURE.slab.width * 0.5 + 0.8 : -ARCHITECTURE.slab.width * 0.5 - 0.8);
      const worldPt = new THREE.Vector3(edgeX, res.elevation + res.slabHeight * 0.5, cz);
      worldPt.project(camera);
      const sx = (worldPt.x * 0.5 + 0.5) * size.width;
      const sy = (-worldPt.y * 0.5 + 0.5) * size.height;
      window.dispatchEvent(
        new CustomEvent('premier:hover-pos', {
          detail: {
            x: sx,
            y: sy,
            side: res.tower === 'B' ? 'right' : 'left',
          },
        }),
      );
    }
  });

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const s = useExperienceStore.getState();
    if (s.view !== 'tower' || s.isTransitioning || s.isBookingOpen) return;
    setHoveredResidence(res.id);
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (useExperienceStore.getState().hoveredResidenceId === res.id) {
      setHoveredResidence(null);
      document.body.style.cursor = 'auto';
    }
  };

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    pointerDownPos.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: ThreeEvent<PointerEvent>) => {
    const start = pointerDownPos.current;
    pointerDownPos.current = null;
    if (!start) return;
    // Strict 6px click vs drag guard: dragging to rotate NEVER selects a floor!
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) return;
    const s = useExperienceStore.getState();
    if (s.view !== 'tower' || s.isTransitioning || s.isBookingOpen || s.isFloorListOpen) return;
    e.stopPropagation();
    selectFloor(res.id);
    document.body.style.cursor = 'auto';
  };

  const glassScaleY = res.slabHeight / ARCHITECTURE.standardFloorHeight;

  return (
    <group
      ref={groupRef}
      position={[0, res.elevation, 0]}
      name={`floor-${res.id}`}
    >
      {/* Picking proxy slab */}
      <mesh
        geometry={slabGeo}
        material={slabMat}
        castShadow
        receiveShadow
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
      />

      {/* Warm champagne LED edge glow strip under slab */}
      <mesh geometry={ledStripGeo} position={[0, 0.03, 0]}>
        <meshBasicMaterial
          ref={ledMatRef}
          color="#ffdca3"
          transparent
          opacity={0.78}
          toneMapped={false}
        />
      </mesh>

      {/* Extra crisp warm hover band around hovered floor matching 05-choose-a-floor.jpg */}
      <mesh ref={hoverRingRef} geometry={ledStripGeo} position={[0, ARCHITECTURE.slab.thickness + 0.02, 0]} scale={[1.01, 2.2, 1.01]} visible={false}>
        <meshBasicMaterial color="#fff3d6" toneMapped={false} />
      </mesh>

      {/* Retractable occupied floor-to-ceiling glazing + vertical mullions */}
      <group ref={glassWrapRef} position={[0, ARCHITECTURE.slab.thickness, 0]} scale={[1, glassScaleY, 1]}>
        <mesh
          geometry={glassBandGeo}
          onPointerOver={handlePointerOver}
          onPointerOut={handlePointerOut}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
        >
          <shaderMaterial
            ref={winMatRef}
            vertexShader={WINDOW_VERT}
            fragmentShader={WINDOW_FRAG}
            uniforms={winUniforms}
            transparent
            depthWrite={true}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* Perimeter balcony glass rail + dark bronze top handrail (stays visible on cutaway!) */}
      <mesh geometry={railGlassGeo} material={railMat} position={[0, ARCHITECTURE.slab.thickness, 0]} />
      <mesh geometry={handrailGeo} material={bronzeMat} position={[0, ARCHITECTURE.slab.thickness + ARCHITECTURE.slab.railHeight, 0]} />

      {/* Subtle balcony planters */}
      {!isSelected && planters.map(([px, py, pz], i) => (
        <group key={i} position={[px, py, pz]}>
          <mesh>
            <boxGeometry args={[0.55, 0.34, 0.55]} />
            <meshStandardMaterial color="#3c3027" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.38, 0]}>
            <icosahedronGeometry args={[0.38, 1]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#2f4d28' : '#3a5931'} roughness={0.88} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Open bronze vertical-fin crown atop Tower B matching 01-hero.jpg / 03 / 04. */
function TowerBCrown({
  lightingRef,
  openingRef,
}: {
  lightingRef: React.MutableRefObject<LightingState>;
  openingRef: TowerWorldProps['openingRef'];
}) {
  const crownRef = useRef<THREE.Group>(null);
  const rimMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const finMatrices = useMemo(() => {
    const w = ARCHITECTURE.slab.width - 0.15;
    const d = ARCHITECTURE.slab.depth - 0.15;
    const r = ARCHITECTURE.slab.cornerRadius;
    const hw = w * 0.5;
    const hd = d * 0.5;
    const pts: { x: number; z: number; ang: number }[] = [];

    const addArc = (cx: number, cz: number, s: number, e: number, count: number) => {
      for (let i = 0; i <= count; i++) {
        const a = s + (e - s) * (i / count);
        pts.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, ang: -a });
      }
    };
    const addLine = (x0: number, z0: number, x1: number, z1: number, ang: number, count: number) => {
      for (let i = 1; i < count; i++) {
        const t = i / count;
        pts.push({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, ang });
      }
    };

    addArc(hw - r, hd - r, 0, Math.PI * 0.5, 11);
    addLine(hw - r, hd, -hw + r, hd, Math.PI * 0.5, 6);
    addArc(-hw + r, hd - r, Math.PI * 0.5, Math.PI, 11);
    addLine(-hw, hd - r, -hw, -hd + r, 0, 10);
    addArc(-hw + r, -hd + r, Math.PI, Math.PI * 1.5, 11);
    addLine(-hw + r, -hd, hw - r, -hd, Math.PI * 0.5, 6);
    addArc(hw - r, -hd + r, Math.PI * 1.5, Math.PI * 2, 11);
    addLine(hw, -hd + r, hw, hd - r, 0, 10);
    return pts;
  }, []);

  const topCapGeo = useMemo(
    () => createPerimeterRibbonGeometry(ARCHITECTURE.slab.width, ARCHITECTURE.slab.depth, ARCHITECTURE.slab.cornerRadius, 0, 0.55, 1, 'both'),
    [],
  );
  const topRimGeo = useMemo(
    () => createPerimeterRibbonGeometry(ARCHITECTURE.slab.width - 0.1, ARCHITECTURE.slab.depth - 0.1, ARCHITECTURE.slab.cornerRadius, -0.08, 0.06, 1, 'both'),
    [],
  );
  const finGeo = useMemo(() => new THREE.BoxGeometry(0.14, 6.2, 0.42), []);
  const finMeshRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const mesh = finMeshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    finMatrices.forEach((f, i) => {
      dummy.position.set(f.x, 3.1, f.z);
      dummy.rotation.set(0, f.ang, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [finMatrices]);

  useEffect(() => () => {
    topCapGeo.dispose();
    topRimGeo.dispose();
    finGeo.dispose();
  }, [topCapGeo, topRimGeo, finGeo]);

  useFrame(() => {
    if (!crownRef.current) return;
    const st = openingRef.current;
    const active = st.activeResId ? getResidence(st.activeResId) : undefined;
    // Also lift crown when PH 20 (or any Tower B unit) is opened!
    const liftY = active && active.tower === 'B' ? st.liftProgress * (36 + (21 - active.floorNumber) * 3.8) : 0;
    crownRef.current.position.y = ARCHITECTURE.towerB.crownBaseElevation + liftY;
    if (rimMatRef.current) {
      rimMatRef.current.opacity = 0.28 + lightingRef.current.artificialGlow * 0.72;
    }
  });

  return (
    <group ref={crownRef} position={[0, ARCHITECTURE.towerB.crownBaseElevation, 0]} name="tower-b-crown">
      <instancedMesh ref={finMeshRef} args={[finGeo, undefined, finMatrices.length]} castShadow>
        <meshStandardMaterial color="#8f5934" roughness={0.34} metalness={0.78} />
      </instancedMesh>
      <mesh geometry={topCapGeo} position={[0, 6.1, 0]}>
        <meshStandardMaterial color="#6e4226" roughness={0.38} metalness={0.8} />
      </mesh>
      <mesh geometry={topRimGeo} position={[0, 0.2, 0]}>
        <meshBasicMaterial ref={rimMatRef} color="#ffdfb0" transparent opacity={0.8} toneMapped={false} />
      </mesh>
      {/* Subtle architectural cap slab over penthouse ceiling */}
      <mesh position={[0, 0.1, 0]} rotation={[-Math.PI * 0.5, 0, 0]}>
        <planeGeometry args={[ARCHITECTURE.slab.width - 1.5, ARCHITECTURE.slab.depth - 1.5]} />
        <meshStandardMaterial color="#2a221c" roughness={0.8} />
      </mesh>
    </group>
  );
}

/** Lush roof garden with pergola & glowing aquamarine plunge pool atop Tower A matching 01-hero.jpg & 11-penthouse.jpg. */
function TowerARoofGarden({
  openingRef,
  lightingRef,
}: {
  openingRef: TowerWorldProps['openingRef'];
  lightingRef: React.MutableRefObject<LightingState>;
}) {
  const ref = useRef<THREE.Group>(null);
  const poolMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const deckSlabGeo = useMemo(
    () => createRoundedSlabGeometry(ARCHITECTURE.slab.width, ARCHITECTURE.slab.depth, ARCHITECTURE.slab.cornerRadius, 0.45, 0.04),
    [],
  );
  useEffect(() => () => deckSlabGeo.dispose(), [deckSlabGeo]);

  useFrame(() => {
    if (!ref.current) return;
    const st = openingRef.current;
    const active = st.activeResId ? getResidence(st.activeResId) : undefined;
    const liftY = active && active.tower === 'A' ? st.liftProgress * (36 + (18 - active.floorNumber) * 3.8) : 0;
    ref.current.position.y = ARCHITECTURE.towerA.roofElevation + liftY;
    if (poolMatRef.current) {
      poolMatRef.current.emissiveIntensity = 0.35 + lightingRef.current.artificialGlow * 0.85;
    }
  });

  return (
    <group ref={ref} position={[0, ARCHITECTURE.towerA.roofElevation, 0]} name="tower-a-roof-garden">
      <mesh geometry={deckSlabGeo} receiveShadow>
        <meshStandardMaterial color="#b9aa96" roughness={0.68} />
      </mesh>
      {/* Timber terrace inlay */}
      <mesh position={[0, 0.47, 0]} receiveShadow>
        <boxGeometry args={[12.2, 0.06, 15.8]} />
        <meshStandardMaterial map={getProceduralTextures().teakDeck} roughness={0.76} />
      </mesh>
      {/* Glowing plunge pool visible beside penthouse in 11-penthouse.jpg */}
      <mesh position={[1.2, 0.52, 2.2]}>
        <boxGeometry args={[4.4, 0.08, 7.6]} />
        <meshStandardMaterial
          ref={poolMatRef}
          color="#5ee3e8"
          emissive="#3ac8d4"
          emissiveIntensity={0.9}
          roughness={0.12}
          metalness={0.1}
        />
      </mesh>
      {/* Loungers */}
      {[-2.4, -0.7, 1.0].map((lx, i) => (
        <mesh key={i} position={[lx, 0.65, -3.4]}>
          <boxGeometry args={[0.9, 0.25, 2.2]} />
          <meshStandardMaterial color="#ece5da" roughness={0.8} />
        </mesh>
      ))}
      {/* Timber Pergola */}
      <group position={[2.8, 0.5, -5.2]}>
        {[-2.2, 2.2].map((px) =>
          [-2.0, 2.0].map((pz) => (
            <mesh key={`${px}-${pz}`} position={[px, 1.5, pz]}>
              <boxGeometry args={[0.18, 3.0, 0.18]} />
              <meshStandardMaterial color="#4e3221" roughness={0.65} />
            </mesh>
          )),
        )}
        {Array.from({ length: 8 }).map((_, i) => (
          <mesh key={i} position={[-2.1 + i * 0.6, 3.0, 0]}>
            <boxGeometry args={[0.1, 0.14, 4.4]} />
            <meshStandardMaterial color="#6e442c" roughness={0.65} />
          </mesh>
        ))}
      </group>
      {/* Sculptural roof garden trees */}
      {([[-4.2, -5.4], [3.9, 4.8], [-3.6, 5.2]] as const).map(([tx, tz], i) => (
        <group key={i} position={[tx, 0.5, tz]}>
          <mesh position={[0, 1.0, 0]}>
            <cylinderGeometry args={[0.1, 0.15, 2.0, 6]} />
            <meshStandardMaterial color="#463322" roughness={0.9} />
          </mesh>
          <mesh position={[0, 2.35, 0]}>
            <icosahedronGeometry args={[1.35, 1]} />
            <meshStandardMaterial color="#2f4d27" roughness={0.86} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Shared two-level bronze & glass podium with side pool deck and cabanas matching 01-hero.jpg / 03-golden-hour.jpg. */
function SharedPodium({ lightingRef }: { lightingRef: React.MutableRefObject<LightingState> }) {
  const lobbyGlowRef = useRef<THREE.MeshBasicMaterial>(null);
  const poolMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const p = ARCHITECTURE.podium;

  const podiumGeo = useMemo(
    () => createRoundedSlabGeometry(p.width, p.depth, p.cornerRadius, p.height, 0.18),
    [p],
  );
  const finBandGeo = useMemo(
    () => createPerimeterRibbonGeometry(p.width + 0.08, p.depth + 0.08, p.cornerRadius, 0.4, p.height - 0.5, 1, 'outer'),
    [p],
  );

  useFrame(() => {
    const glow = lightingRef.current.artificialGlow;
    if (lobbyGlowRef.current) {
      lobbyGlowRef.current.color.set(lightingRef.current.daylight > 0.5 ? '#2c2725' : '#9c6233');
      lobbyGlowRef.current.opacity = 0.42 + glow * 0.35;
    }
    if (poolMatRef.current) {
      poolMatRef.current.emissiveIntensity = 0.25 + glow * 0.7;
    }
  });

  useEffect(() => () => {
    podiumGeo.dispose();
    finBandGeo.dispose();
  }, [podiumGeo, finBandGeo]);

  return (
    <group name="premier-podium">
      {/* Main podium structure recessed behind lobby facade so central glazed lobby remains visible */}
      <mesh geometry={podiumGeo} position={[0, 0, -1.8]} castShadow receiveShadow>
        <meshStandardMaterial color="#2c221b" roughness={0.58} metalness={0.35} />
      </mesh>
      {/* Bronze upper fascia rim */}
      <mesh position={[0, p.height - 0.55, 0]} castShadow>
        <boxGeometry args={[p.width + 0.4, 0.9, p.depth + 0.4]} />
        <meshStandardMaterial color="#7d4a2b" roughness={0.36} metalness={0.76} />
      </mesh>
      {/* Repeating vertical bronze facade slats across podium wings + tall bronze lobby mullions */}
      <group>
        {Array.from({ length: 48 }).map((_, i) => {
          const x = -p.width * 0.49 + (i / 47) * (p.width * 0.98);
          const inLobby = Math.abs(x + 4.6) < 8.4;
          return (
            <mesh
              key={i}
              position={[x, p.height * 0.48, p.depth * 0.5 + (inLobby ? 0.04 : 0.14)]}
              castShadow
            >
              <boxGeometry args={[inLobby ? 0.12 : 0.2, p.height - 1.1, inLobby ? 0.22 : 0.42]} />
              <meshStandardMaterial color="#87502d" roughness={0.34} metalness={0.78} />
            </mesh>
          );
        })}
      </group>
      {/* Recessed warm backdrop ONLY on left/right podium wings, leaving center glazed lobby completely open! */}
      <mesh position={[-20.8, p.height * 0.48, p.depth * 0.5 - 0.05]}>
        <planeGeometry args={[14.0, p.height - 1.8]} />
        <meshBasicMaterial ref={lobbyGlowRef} color="#6b4426" transparent opacity={0.52} />
      </mesh>
      <mesh position={[16.2, p.height * 0.48, p.depth * 0.5 - 0.05]}>
        <planeGeometry args={[22.0, p.height - 1.8]} />
        <meshBasicMaterial color="#593a24" transparent opacity={0.48} />
      </mesh>
      {/* Clear glazed curtain wall across central lobby */}
      <mesh position={[-4.6, p.height * 0.45, p.depth * 0.5 - 0.02]}>
        <planeGeometry args={[17.2, p.height - 1.6]} />
        <meshPhysicalMaterial
          color="#d9d2c8"
          transparent
          opacity={0.18}
          roughness={0.08}
          metalness={0.15}
        />
      </mesh>

      {/* Left podium pool deck & white cabanas matching 01-hero.jpg / 03-golden-hour.jpg */}
      <group position={[-20.5, p.height + 0.02, 0]}>
        <mesh receiveShadow>
          <boxGeometry args={[11.2, 0.1, 18.0]} />
          <meshStandardMaterial color="#bdb09e" roughness={0.72} />
        </mesh>
        <mesh position={[0, 0.09, -1.5]}>
          <boxGeometry args={[4.6, 0.06, 9.6]} />
          <meshStandardMaterial
            ref={poolMatRef}
            color="#4fc6d4"
            emissive="#258e9c"
            emissiveIntensity={0.65}
            roughness={0.14}
          />
        </mesh>
        {/* Three sleek dark-framed cabanas */}
        {[-5.2, -1.6, 2.0].map((cz, idx) => (
          <group key={idx} position={[-3.4, 0.05, cz]}>
            <mesh position={[0, 1.35, 0]}>
              <boxGeometry args={[2.1, 2.6, 2.4]} />
              <meshStandardMaterial color="#efe9df" roughness={0.85} />
            </mesh>
            <mesh position={[0, 2.68, 0]}>
              <boxGeometry args={[2.25, 0.16, 2.55]} />
              <meshStandardMaterial color="#2a2420" roughness={0.5} metalness={0.6} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Right podium landscaped roof garden terraces */}
      <group position={[20.5, p.height + 0.04, 0]}>
        <mesh receiveShadow>
          <boxGeometry args={[11.2, 0.12, 17.5]} />
          <meshStandardMaterial color="#3c5230" roughness={0.9} />
        </mesh>
        {[-4.5, 0.5, 5.2].map((pz, i) => (
          <mesh key={i} position={[0, 0.14, pz]} receiveShadow>
            <boxGeometry args={[6.2, 0.18, 2.8]} />
            <meshStandardMaterial color="#2b4222" roughness={0.88} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export function TowerWorld({ lightingRef, openingRef }: TowerWorldProps) {
  const textures = useMemo(() => getProceduralTextures(), []);

  // Shared single-source geometry modules reused across all 33 residences!
  const sharedGeos = useMemo(() => {
    const s = ARCHITECTURE.slab;
    return {
      slabGeo: createRoundedSlabGeometry(s.width, s.depth, s.cornerRadius, s.thickness, 0.04),
      glassBandGeo: createPerimeterRibbonGeometry(
        s.width - s.glazingInset * 2,
        s.depth - s.glazingInset * 2,
        Math.max(1.2, s.cornerRadius - s.glazingInset),
        0,
        ARCHITECTURE.standardFloorHeight - s.thickness,
        1,
        'both',
      ),
      railGlassGeo: createPerimeterRibbonGeometry(
        s.width - 0.14,
        s.depth - 0.14,
        s.cornerRadius - 0.07,
        0,
        s.railHeight,
        1,
        'both',
      ),
      handrailGeo: createPerimeterRibbonGeometry(
        s.width - 0.1,
        s.depth - 0.1,
        s.cornerRadius - 0.05,
        0,
        0.09,
        1,
        'both',
      ),
      ledStripGeo: createPerimeterRibbonGeometry(
        s.width - 0.22,
        s.depth - 0.22,
        s.cornerRadius - 0.11,
        -0.06,
        0.04,
        1,
        'outer',
      ),
    };
  }, []);

  const sharedMats = useMemo(
    () => ({
      slabMat: new THREE.MeshStandardMaterial({
        color: '#cbc0b2',
        roughness: 0.62,
        metalness: 0.08,
      }),
      bronzeMat: new THREE.MeshStandardMaterial({
        color: '#4c3222',
        roughness: 0.36,
        metalness: 0.78,
      }),
      railMat: new THREE.MeshPhysicalMaterial({
        color: '#1f2328',
        transparent: true,
        opacity: 0.36,
        roughness: 0.12,
        metalness: 0.1,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    }),
    [],
  );

  useEffect(() => () => {
    Object.values(sharedGeos).forEach((g) => g.dispose());
    Object.values(sharedMats).forEach((m) => m.dispose());
  }, [sharedGeos, sharedMats]);

  const towerAResidences = useMemo(() => RESIDENCES.filter((r) => r.tower === 'A'), []);
  const towerBResidences = useMemo(() => RESIDENCES.filter((r) => r.tower === 'B'), []);

  const residenceId = useExperienceStore((s) => s.residenceId);
  const view = useExperienceStore((s) => s.view);
  const openRes = residenceId && (view === 'floor' || view === 'room') ? getResidence(residenceId) : undefined;

  return (
    <group name="premier-twin-towers">
      {/* Shared lower podium */}
      <SharedPodium lightingRef={lightingRef} />

      {/* Central dark bronze ribbed structural spine joining Tower A and Tower B */}
      <group position={[0, 0, 0]} name="central-spine">
        <mesh position={[0, ARCHITECTURE.spine.topY * 0.5, 0]} castShadow receiveShadow>
          <boxGeometry
            args={[ARCHITECTURE.spine.width, ARCHITECTURE.spine.topY, ARCHITECTURE.spine.depth]}
          />
          <meshStandardMaterial color="#1f1713" roughness={0.55} metalness={0.58} />
        </mesh>
        {/* Vertical ribs along front & back spine faces matching 01-hero.jpg / 07-open-floor.jpg */}
        {[-1.1, -0.55, 0, 0.55, 1.1].map((rx, i) => (
          <group key={i}>
            <mesh position={[rx, ARCHITECTURE.spine.topY * 0.5, ARCHITECTURE.spine.depth * 0.5 + 0.08]}>
              <boxGeometry args={[0.16, ARCHITECTURE.spine.topY, 0.22]} />
              <meshStandardMaterial color="#422a1c" roughness={0.42} metalness={0.72} />
            </mesh>
            <mesh position={[rx, ARCHITECTURE.spine.topY * 0.5, -ARCHITECTURE.spine.depth * 0.5 - 0.08]}>
              <boxGeometry args={[0.16, ARCHITECTURE.spine.topY, 0.22]} />
              <meshStandardMaterial color="#422a1c" roughness={0.42} metalness={0.72} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Tower A (West / Left, levels 3–17, roof garden) */}
      <group position={[ARCHITECTURE.towerA.centerX, 0, ARCHITECTURE.towerA.centerZ]} name="tower-a">
        {towerAResidences.map((res) => (
          <FloorUnit
            key={res.id}
            res={res}
            slabGeo={sharedGeos.slabGeo}
            glassBandGeo={sharedGeos.glassBandGeo}
            railGlassGeo={sharedGeos.railGlassGeo}
            handrailGeo={sharedGeos.handrailGeo}
            ledStripGeo={sharedGeos.ledStripGeo}
            slabMat={sharedMats.slabMat}
            bronzeMat={sharedMats.bronzeMat}
            railMat={sharedMats.railMat}
            lightingRef={lightingRef}
            openingRef={openingRef}
          />
        ))}
        <TowerARoofGarden openingRef={openingRef} lightingRef={lightingRef} />
      </group>

      {/* Tower B (East / Right, levels 3–19 + PH 20 + open bronze crown) */}
      <group position={[ARCHITECTURE.towerB.centerX, 0, ARCHITECTURE.towerB.centerZ]} name="tower-b">
        {towerBResidences.map((res) => (
          <FloorUnit
            key={res.id}
            res={res}
            slabGeo={sharedGeos.slabGeo}
            glassBandGeo={sharedGeos.glassBandGeo}
            railGlassGeo={sharedGeos.railGlassGeo}
            handrailGeo={sharedGeos.handrailGeo}
            ledStripGeo={sharedGeos.ledStripGeo}
            slabMat={sharedMats.slabMat}
            bronzeMat={sharedMats.bronzeMat}
            railMat={sharedMats.railMat}
            lightingRef={lightingRef}
            openingRef={openingRef}
          />
        ))}
        <TowerBCrown lightingRef={lightingRef} openingRef={openingRef} />
      </group>

      {/* Active furnished interior mounted seamlessly inside the open residence */}
      {openRes && (
        <FloorInterior
          residence={openRes}
          textures={textures}
          lightingRef={lightingRef}
          openingRef={openingRef}
          showCeiling={view === 'room'}
        />
      )}
    </group>
  );
}
