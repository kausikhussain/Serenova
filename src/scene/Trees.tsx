import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { canPlantTreeAt } from './golfCourseMap';
import { mulberry32 } from '../data/property';
import type { LightingState } from '../data/lighting';

interface TreesProps {
  lightingRef: React.MutableRefObject<LightingState>;
}

/** Smooth organic foliage puff geometry (no flat cones, no sharp geometric facets). */
function buildOrganicCanopyGeo(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 14, 10);
  const pos = geo.attributes.position!;
  const rand = mulberry32(421);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const lump =
      1.0 +
      0.13 * Math.sin(x * 3.4 + y * 2.2) +
      0.11 * Math.cos(z * 3.7 - x * 1.9) +
      0.05 * (rand() - 0.5);
    pos.setXYZ(i, x * lump * 1.12, y * lump * 0.78, z * lump * 1.08);
  }
  geo.computeVertexNormals();
  return geo;
}

const PALM_LOCATIONS: readonly [number, number, number, number][] = [
  [-20.5, 0, 19.5, 1.05],
  [-15.2, 0, 21.8, 0.92],
  [-23.2, 0, 15.8, 1.12],
  [23.5, 0, 20.5, 1.0],
  [26.2, 0, 16.5, 0.95],
  [-12.8, 0, 18.2, 0.88],
  [27.5, 0, 21.0, 0.94],
  [-42, 0, 32, 1.1],
  [-47, 0, 28, 0.95],
  [46, 0, 26, 1.05],
  [-62, 0, -28, 1.0],
  [-68, 0, -25, 0.92],
  [-74, 0, -29, 1.1],
  [68, 0, -18, 0.95],
  [73, 0, -16, 1.08],
];

export function SculptedPalm({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  const frondGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.55, 1.1),
      new THREE.Vector3(0, 0.35, 2.3),
      new THREE.Vector3(0, -0.45, 3.25),
    ]);
    const geo = new THREE.TubeGeometry(curve, 10, 0.22, 4, false);
    geo.scale(1.2, 0.22, 1.0);
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => () => frondGeo.dispose(), [frondGeo]);

  const fronds = useMemo(
    () => Array.from({ length: 10 }, (_, i) => ({ rotY: (i / 10) * Math.PI * 2 + (i % 2) * 0.12, scale: 0.88 + (i % 3) * 0.1 })),
    [],
  );

  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 2.2, 0]} rotation={[0.04, 0, 0.03]} castShadow>
        <cylinderGeometry args={[0.16, 0.25, 4.4, 7]} />
        <meshStandardMaterial color="#4e3d2d" roughness={0.95} />
      </mesh>
      <mesh position={[0.12, 5.2, 0.14]} rotation={[0.06, 0, -0.02]} castShadow>
        <cylinderGeometry args={[0.11, 0.16, 2.6, 7]} />
        <meshStandardMaterial color="#5c4734" roughness={0.92} />
      </mesh>
      <group position={[0.18, 6.4, 0.22]}>
        {fronds.map((f, i) => (
          <mesh
            key={i}
            geometry={frondGeo}
            rotation={[0, f.rotY, 0]}
            scale={f.scale}
            castShadow
          >
            <meshStandardMaterial color={i % 2 === 0 ? '#2b4922' : '#375c2a'} roughness={0.82} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export function Trees({ lightingRef }: TreesProps) {
  const trunksRef = useRef<THREE.InstancedMesh>(null);
  const crownsRef = useRef<THREE.InstancedMesh>(null);
  const shadowsRef = useRef<THREE.InstancedMesh>(null);
  const crownMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const canopyGeo = useMemo(() => buildOrganicCanopyGeo(), []);

  const treeData = useMemo(() => {
    const rand = mulberry32(7331);
    const trunks: { x: number; z: number; h: number; r: number }[] = [];
    const puffs: { x: number; y: number; z: number; sx: number; sy: number; sz: number; rot: number; tint: THREE.Color }[] = [];

    const curated: [number, number, number][] = [
      [-33, 30, 1.35], [-38, 24, 1.15], [-44, 36, 1.25], [-30, 44, 0.95],
      [34, 26, 1.3], [39, 22, 1.15], [41, 34, 1.4], [32, 38, 1.0],
      [-50, 8, 1.25], [-58, 2, 1.1], [50, 6, 1.3], [58, -4, 1.15],
      [-40, -28, 1.2], [40, -24, 1.2], [-27, -42, 1.05], [28, -40, 1.1],
    ];

    const addTree = (x: number, z: number, scale: number) => {
      const h = (3.4 + rand() * 3.0) * scale;
      const r = (0.2 + rand() * 0.14) * scale;
      trunks.push({ x, z, h, r });

      const puffCount = 4 + Math.floor(rand() * 2);
      const baseGreen = rand();
      for (let p = 0; p < puffCount; p++) {
        const ang = (p / puffCount) * Math.PI * 2 + rand() * 0.8;
        const spread = p === 0 ? 0.15 : (1.05 + rand() * 0.95) * scale;
        const py = h + (p === 0 ? 2.5 : 1.0 + rand() * 1.45) * scale;
        const pr = (p === 0 ? 2.35 : 1.65 + rand() * 0.95) * scale;
        const tint = new THREE.Color().setHSL(
          0.24 + (baseGreen - 0.5) * 0.06 + (rand() - 0.5) * 0.025,
          0.32 + rand() * 0.14,
          0.20 + rand() * 0.10 + (p === 0 ? 0.04 : 0),
        );
        puffs.push({
          x: x + Math.cos(ang) * spread,
          y: py,
          z: z + Math.sin(ang) * spread,
          sx: pr * (0.95 + rand() * 0.35),
          sy: pr * (0.72 + rand() * 0.3),
          sz: pr * (0.95 + rand() * 0.35),
          rot: rand() * Math.PI * 2,
          tint,
        });
      }
    };

    curated.forEach(([x, z, s]) => addTree(x, z, s));

    const groveCenters: [number, number][] = [];
    for (let g = 0; g < 26; g++) {
      const ang = rand() * Math.PI * 2;
      const dist = 58 + rand() * 210;
      groveCenters.push([Math.cos(ang) * dist, Math.sin(ang) * dist]);
    }

    let attempts = 0;
    while (trunks.length < 230 && attempts < 1700) {
      attempts++;
      const gc = groveCenters[Math.floor(rand() * groveCenters.length)]!;
      const x = gc[0] + (rand() - 0.5) * 58;
      const z = gc[1] + (rand() - 0.5) * 58;
      if (!canPlantTreeAt(x, z)) continue;
      addTree(x, z, 0.8 + rand() * 0.72);
    }

    return { trunks, puffs };
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (trunksRef.current) {
      treeData.trunks.forEach((t, i) => {
        dummy.position.set(t.x, t.h * 0.5, t.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(t.r, t.h, t.r);
        dummy.updateMatrix();
        trunksRef.current!.setMatrixAt(i, dummy.matrix);
      });
      trunksRef.current.instanceMatrix.needsUpdate = true;
    }

    if (shadowsRef.current) {
      treeData.trunks.forEach((t, i) => {
        dummy.position.set(t.x, 0.04, t.z);
        dummy.rotation.set(-Math.PI * 0.5, 0, 0);
        dummy.scale.set(t.h * 0.82, t.h * 0.82, 1);
        dummy.updateMatrix();
        shadowsRef.current!.setMatrixAt(i, dummy.matrix);
      });
      shadowsRef.current.instanceMatrix.needsUpdate = true;
    }

    if (crownsRef.current) {
      treeData.puffs.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.rot, 0);
        dummy.scale.set(p.sx, p.sy, p.sz);
        dummy.updateMatrix();
        crownsRef.current!.setMatrixAt(i, dummy.matrix);
        crownsRef.current!.setColorAt(i, p.tint);
      });
      crownsRef.current.instanceMatrix.needsUpdate = true;
      if (crownsRef.current.instanceColor) crownsRef.current.instanceColor.needsUpdate = true;
    }
  }, [treeData]);

  useEffect(() => () => canopyGeo.dispose(), [canopyGeo]);

  useFrame(() => {
    const l = lightingRef.current;
    if (crownMatRef.current) {
      crownMatRef.current.emissive.set(l.golden > 0.35 ? '#4c3a14' : '#1b2612');
      crownMatRef.current.emissiveIntensity = l.daylight * 0.08 + l.golden * 0.22;
    }
  });

  return (
    <group name="premier-trees">
      <instancedMesh
        ref={trunksRef}
        args={[undefined, undefined, treeData.trunks.length]}
        castShadow
      >
        <cylinderGeometry args={[0.55, 1.0, 1, 6]} />
        <meshStandardMaterial color="#3c2f24" roughness={0.94} />
      </instancedMesh>

      <instancedMesh
        ref={crownsRef}
        args={[canopyGeo, undefined, treeData.puffs.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          ref={crownMatRef}
          color="#dce6d1"
          roughness={0.86}
          metalness={0.0}
        />
      </instancedMesh>

      <instancedMesh
        ref={shadowsRef}
        args={[undefined, undefined, treeData.trunks.length]}
      >
        <circleGeometry args={[1, 12]} />
        <meshBasicMaterial color="#090c08" transparent opacity={0.34} depthWrite={false} />
      </instancedMesh>

      {PALM_LOCATIONS.map(([x, y, z, s], i) => (
        <SculptedPalm key={i} position={[x, y, z]} scale={s} />
      ))}
    </group>
  );
}
