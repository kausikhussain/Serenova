import * as THREE from 'three';

/**
 * Shared architectural rounded-rectangle spline builder.
 * Guarantees floor slabs, balconies, glass facades, mullions, handrails,
 * and LED cove strips share the exact same parametric footprint with zero z-fighting.
 */
export function createRoundedRectShape(
  width: number,
  depth: number,
  radius: number,
): THREE.Shape {
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const r = Math.min(radius, hw - 0.01, hd - 0.01);
  const shape = new THREE.Shape();

  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  return shape;
}

/**
 * Sample evenly-spaced perimeter points + outward normals along a rounded rectangle
 * in XZ coordinates (matching Shape rotated into XZ plane).
 */
export interface PerimeterPoint {
  x: number;
  z: number;
  nx: number;
  nz: number;
  angle: number;
  t: number; // 0..1 around perimeter
}

export function sampleRoundedRectPerimeter(
  width: number,
  depth: number,
  radius: number,
  segmentsPerCorner = 10,
  segmentsPerStraight = 6,
): PerimeterPoint[] {
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const r = Math.min(radius, hw - 0.01, hd - 0.01);

  const raw: { x: number; z: number; nx: number; nz: number }[] = [];

  const pushArc = (cx: number, cz: number, startAng: number, endAng: number) => {
    for (let i = 0; i <= segmentsPerCorner; i++) {
      const a = startAng + (endAng - startAng) * (i / segmentsPerCorner);
      const nx = Math.cos(a);
      const nz = Math.sin(a);
      raw.push({ x: cx + nx * r, z: cz + nz * r, nx, nz });
    }
  };

  const pushLine = (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number) => {
    for (let i = 1; i < segmentsPerStraight; i++) {
      const u = i / segmentsPerStraight;
      raw.push({ x: x0 + (x1 - x0) * u, z: z0 + (z1 - z0) * u, nx, nz });
    }
  };

  // Start front-right corner going counter-clockwise in XZ (+Z front)
  pushArc(hw - r, hd - r, 0, Math.PI * 0.5);
  pushLine(hw - r, hd, -hw + r, hd, 0, 1);
  pushArc(-hw + r, hd - r, Math.PI * 0.5, Math.PI);
  pushLine(-hw, hd - r, -hw, -hd + r, -1, 0);
  pushArc(-hw + r, -hd + r, Math.PI, Math.PI * 1.5);
  pushLine(-hw + r, -hd, hw - r, -hd, 0, -1);
  pushArc(hw - r, -hd + r, Math.PI * 1.5, Math.PI * 2);
  pushLine(hw, -hd + r, hw, hd - r, 1, 0);

  return raw.map((pt, i) => ({
    ...pt,
    angle: Math.atan2(pt.nx, pt.nz),
    t: i / raw.length,
  }));
}

/**
 * Create a closed vertical band (extruded ribbon) around the rounded-rect perimeter
 * with clean outward normals and horizontal UVs mapped along arc length.
 */
export function createPerimeterRibbonGeometry(
  width: number,
  depth: number,
  radius: number,
  yBottom: number,
  yTop: number,
  uvRepeatU = 1,
  side: 'both' | 'outer' | 'inner' = 'outer',
  openArcStartT = -1,
  openArcEndT = -1,
): THREE.BufferGeometry {
  const pts = sampleRoundedRectPerimeter(width, depth, radius, 14, 8);
  const n = pts.length;

  // Compute cumulative arc length
  const lens: number[] = [0];
  let total = 0;
  for (let i = 1; i <= n; i++) {
    const a = pts[i - 1]!;
    const b = pts[i % n]!;
    total += Math.hypot(b.x - a.x, b.z - a.z);
    lens.push(total);
  }

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const isSkipped = (tMid: number) => {
    if (openArcStartT < 0 || openArcEndT < 0) return false;
    return tMid >= openArcStartT && tMid <= openArcEndT;
  };

  let vOffset = 0;
  const emitSide = (flip: boolean) => {
    const nSign = flip ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const a = pts[i]!;
      const b = pts[(i + 1) % n]!;
      const tMid = (i + 0.5) / n;
      if (isSkipped(tMid)) continue;

      const u0 = (lens[i]! / total) * uvRepeatU;
      const u1 = (lens[i + 1]! / total) * uvRepeatU;

      positions.push(
        a.x, yBottom, a.z,
        b.x, yBottom, b.z,
        b.x, yTop, b.z,
        a.x, yTop, a.z,
      );
      normals.push(
        a.nx * nSign, 0, a.nz * nSign,
        b.nx * nSign, 0, b.nz * nSign,
        b.nx * nSign, 0, b.nz * nSign,
        a.nx * nSign, 0, a.nz * nSign,
      );
      uvs.push(u0, 0, u1, 0, u1, 1, u0, 1);

      if (!flip) {
        indices.push(
          vOffset, vOffset + 2, vOffset + 1,
          vOffset, vOffset + 3, vOffset + 2,
        );
      } else {
        indices.push(
          vOffset, vOffset + 1, vOffset + 2,
          vOffset, vOffset + 2, vOffset + 3,
        );
      }
      vOffset += 4;
    }
  };

  if (side === 'outer' || side === 'both') emitSide(false);
  if (side === 'inner' || side === 'both') emitSide(true);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Create a horizontal slab geometry (ExtrudeGeometry rotated so +Y is up, bottom at y=0, top at y=thickness).
 */
export function createRoundedSlabGeometry(
  width: number,
  depth: number,
  radius: number,
  thickness: number,
  bevel = 0.04,
): THREE.BufferGeometry {
  const shape = createRoundedRectShape(width - bevel * 2, depth - bevel * 2, Math.max(0.2, radius - bevel));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.05, thickness - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelSegments: 2,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 16,
  });
  geo.rotateX(Math.PI * 0.5);
  // Move so bottom sits at y = 0 and top sits at y = thickness
  geo.computeBoundingBox();
  if (geo.boundingBox) {
    geo.translate(0, -geo.boundingBox.min.y, 0);
  }
  geo.computeVertexNormals();
  return geo;
}
