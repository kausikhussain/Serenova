import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  ARRIVAL_SPOTS,
  FLOOR_PLANS,
  getArrivalSpot,
  getResidence,
  getRoomDefinition,
  getTowerCenter,
  localToWorld,
  type ArrivalSpotId,
} from '../data/property';
import { evaluateLighting, type LightingState } from '../data/lighting';
import { useExperienceStore } from '../store/experience-store';
import { SkyDome } from './Sky';
import { Landscape } from './Landscape';
import { City } from './City';
import { Trees } from './Trees';
import { TowerWorld } from './TowerWorld';
import { ArrivalScene } from './ArrivalScene';

export interface ProjectedHotspot {
  id: string;
  label: string;
  sublabel?: string;
  indexLabel: string;
  x: number;
  y: number;
  visible: boolean;
  kind: 'floor-room' | 'doorway' | 'arrival';
  active?: boolean;
}

interface OpeningAnimState {
  activeResId: string | null;
  liftProgress: number;
  glassOpen: number;
  furnitureReveal: number;
}

function damp(cur: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(cur, target, 1 - Math.exp(-lambda * dt));
}

function shortestAngleDiff(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

interface SceneRigProps {
  onHotspots: (items: ProjectedHotspot[]) => void;
  onWebGLContextLost: () => void;
}

/**
 * Single scene director owning:
 * - Damped lighting clock (15:30–22:00)
 * - Floor lift / glass retraction / furniture reveal choreography
 * - Non-jumping curved camera flights with live user orbit/look/zoom offsets
 * - Adaptive DPR scaling during motion
 * - Live WebGL thumbnail snapshot capture for Arrival & Booking modal
 * - Projected DOM hotspot coordinates
 */
function SceneRig({ onHotspots, onWebGLContextLost }: SceneRigProps) {
  const { camera, gl, scene, size } = useThree();

  const lightingRef = useRef<LightingState>(
    evaluateLighting(useExperienceStore.getState().timeMinutes),
  );
  const clockMinutesRef = useRef<number>(useExperienceStore.getState().timeMinutes);
  const sunLightRef = useRef<THREE.DirectionalLight>(null);
  const moonLightRef = useRef<THREE.DirectionalLight>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight>(null);
  const fogRef = useRef<THREE.FogExp2>(null);

  const openingRef = useRef<OpeningAnimState>({
    activeResId: null,
    liftProgress: 0,
    glassOpen: 0,
    furnitureReveal: 0,
  });
  const openingClockRef = useRef({ elapsed: 0, phase: 'idle' as 'idle' | 'opening' | 'closing', nextResId: null as string | null });

  // Camera state (kept completely outside React state for 60fps smooth motion)
  const orbitRef = useRef({
    yaw: 0,
    pitch: 0.14,
    dist: 196,
    targetYaw: 0,
    targetPitch: 0.14,
    targetDist: 196,
    velYaw: 0,
    velPitch: 0,
  });

  const roomLookRef = useRef({
    yaw: 0,
    pitch: 0.02,
    fov: 58,
    targetYaw: 0,
    targetPitch: 0.02,
    targetFov: 58,
    velYaw: 0,
    velPitch: 0,
    lastInputTime: 0,
  });

  const flightRef = useRef({
    active: false,
    progress: 1,
    duration: 1.15,
    fromPos: new THREE.Vector3(0, 44, 196),
    fromTarget: new THREE.Vector3(0, 45, 0),
    fromFov: 36,
    toPos: new THREE.Vector3(0, 44, 196),
    toTarget: new THREE.Vector3(0, 45, 0),
    toFov: 36,
    arcLift: 0,
  });

  const isDraggingRef = useRef(false);
  const lastPointerRef = useRef({ x: 0, y: 0, t: 0 });
  const pinchDistRef = useRef<number | null>(null);
  const lastReqSeqRef = useRef(-1);
  const lastFrameTimeRef = useRef(performance.now());
  const fpsWindowRef = useRef<number[]>([]);
  const dprStateRef = useRef({ current: Math.min(window.devicePixelRatio || 1, 2), cooldown: 0 });
  const hotspotThrottleRef = useRef(0);
  const lastBookingOpenRef = useRef(false);
  const lastViewRef = useRef(useExperienceStore.getState().view);
  const snapshotCooldownRef = useRef(0);

  // Register context loss & preloader shader warmup
  useEffect(() => {
    const dom = gl.domElement;
    const handleLost = (e: Event) => {
      e.preventDefault();
      onWebGLContextLost();
    };
    dom.addEventListener('webglcontextlost', handleLost);

    // Pre-compile scene shaders behind preloader & signal ready
    const t = window.setTimeout(() => {
      try {
        gl.compile(scene, camera);
      } catch {
        // Non-fatal compile warning
      }
      useExperienceStore.getState().setLoaded(true);
    }, 180);

    return () => {
      window.clearTimeout(t);
      dom.removeEventListener('webglcontextlost', handleLost);
    };
  }, [gl, scene, camera, onWebGLContextLost]);

  // Pointer drag, inertia, wheel zoom, pinch zoom, keyboard look
  useEffect(() => {
    const dom = gl.domElement;

    const onPointerDown = (e: PointerEvent) => {
      const s = useExperienceStore.getState();
      if (s.isBookingOpen || s.isFloorListOpen) return;
      isDraggingRef.current = true;
      lastPointerRef.current = { x: e.clientX, y: e.clientY, t: performance.now() };
      orbitRef.current.velYaw = 0;
      orbitRef.current.velPitch = 0;
      roomLookRef.current.velYaw = 0;
      roomLookRef.current.velPitch = 0;
      roomLookRef.current.lastInputTime = performance.now();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDraggingRef.current) return;
      const now = performance.now();
      const dx = e.clientX - lastPointerRef.current.x;
      const dy = e.clientY - lastPointerRef.current.y;
      const dtMs = Math.max(8, now - lastPointerRef.current.t);
      lastPointerRef.current = { x: e.clientX, y: e.clientY, t: now };

      const view = useExperienceStore.getState().view;
      if (view === 'room') {
        const sens = (roomLookRef.current.fov / 60) * 0.0042;
        roomLookRef.current.targetYaw -= dx * sens;
        roomLookRef.current.targetPitch = THREE.MathUtils.clamp(
          roomLookRef.current.targetPitch - dy * sens * 0.85,
          -0.68,
          0.62,
        );
        roomLookRef.current.velYaw = (-dx * sens) / (dtMs * 0.001);
        roomLookRef.current.velPitch = (-dy * sens * 0.85) / (dtMs * 0.001);
        roomLookRef.current.lastInputTime = now;
      } else {
        const sensYaw = view === 'floor' ? 0.0046 : 0.0052;
        const sensPitch = 0.0038;
        orbitRef.current.targetYaw -= dx * sensYaw;
        orbitRef.current.targetPitch = THREE.MathUtils.clamp(
          orbitRef.current.targetPitch + dy * sensPitch,
          view === 'floor' ? 0.25 : view === 'arrival' ? 0.01 : 0.01,
          view === 'floor' ? 1.2 : view === 'arrival' ? 0.42 : 0.72,
        );
        orbitRef.current.velYaw = (-dx * sensYaw) / (dtMs * 0.001);
        orbitRef.current.velPitch = (dy * sensPitch) / (dtMs * 0.001);
      }
    };

    const onPointerUp = () => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      // Discard inertia if visitor paused before releasing
      const sinceMove = performance.now() - lastPointerRef.current.t;
      if (sinceMove > 90) {
        orbitRef.current.velYaw = 0;
        orbitRef.current.velPitch = 0;
        roomLookRef.current.velYaw = 0;
        roomLookRef.current.velPitch = 0;
      }
    };

    const onWheel = (e: WheelEvent) => {
      const s = useExperienceStore.getState();
      if (s.isBookingOpen || s.isFloorListOpen) return;
      e.preventDefault();
      if (s.view === 'room') {
        roomLookRef.current.targetFov = THREE.MathUtils.clamp(
          roomLookRef.current.targetFov + e.deltaY * 0.032,
          34,
          74,
        );
        roomLookRef.current.lastInputTime = performance.now();
      } else {
        const scale = s.view === 'floor' ? 0.04 : 0.14;
        const minD = s.view === 'floor' ? 20 : s.view === 'arrival' ? 12 : 92;
        const maxD = s.view === 'floor' ? 68 : s.view === 'arrival' ? 56 : 295;
        orbitRef.current.targetDist = THREE.MathUtils.clamp(
          orbitRef.current.targetDist + e.deltaY * scale,
          minD,
          maxD,
        );
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 2) {
        pinchDistRef.current = null;
        return;
      }
      const dx = e.touches[0]!.clientX - e.touches[1]!.clientX;
      const dy = e.touches[0]!.clientY - e.touches[1]!.clientY;
      const dist = Math.hypot(dx, dy);
      if (pinchDistRef.current !== null) {
        const delta = pinchDistRef.current - dist;
        const s = useExperienceStore.getState();
        if (s.view === 'room') {
          roomLookRef.current.targetFov = THREE.MathUtils.clamp(
            roomLookRef.current.targetFov + delta * 0.08,
            34,
            74,
          );
        } else {
          const minD = s.view === 'floor' ? 20 : s.view === 'arrival' ? 12 : 92;
          const maxD = s.view === 'floor' ? 68 : s.view === 'arrival' ? 56 : 295;
          orbitRef.current.targetDist = THREE.MathUtils.clamp(
            orbitRef.current.targetDist + delta * 0.35,
            minD,
            maxD,
          );
        }
      }
      pinchDistRef.current = dist;
    };

    const onTouchEnd = () => {
      pinchDistRef.current = null;
    };

    const onDoubleClick = () => {
      const s = useExperienceStore.getState();
      if (s.view === 'room') {
        roomLookRef.current.targetFov = roomLookRef.current.targetFov < 48 ? 58 : 42;
        roomLookRef.current.lastInputTime = performance.now();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      const s = useExperienceStore.getState();

      if (e.key === 'Escape') {
        s.handleEscape();
        return;
      }
      if (s.isBookingOpen) return;

      if (s.view === 'room') {
        if (e.key === 'ArrowLeft') {
          roomLookRef.current.targetYaw += 0.14;
          roomLookRef.current.lastInputTime = performance.now();
        } else if (e.key === 'ArrowRight') {
          roomLookRef.current.targetYaw -= 0.14;
          roomLookRef.current.lastInputTime = performance.now();
        } else if (e.key === 'ArrowUp') {
          roomLookRef.current.targetPitch = Math.min(0.62, roomLookRef.current.targetPitch + 0.08);
        } else if (e.key === 'ArrowDown') {
          roomLookRef.current.targetPitch = Math.max(-0.68, roomLookRef.current.targetPitch - 0.08);
        } else if (['1', '2', '3', '4', '5'].includes(e.key)) {
          const res = getResidence(s.residenceId);
          const idx = Number(e.key) - 1;
          const nextRoom = res?.rooms[idx];
          if (nextRoom) s.enterRoom(nextRoom, res?.id);
        }
      } else if (s.view === 'tower' || s.view === 'floor') {
        if (e.key === 'ArrowLeft') orbitRef.current.targetYaw += 0.16;
        if (e.key === 'ArrowRight') orbitRef.current.targetYaw -= 0.16;
      }
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    dom.addEventListener('touchmove', onTouchMove, { passive: true });
    dom.addEventListener('touchend', onTouchEnd);
    dom.addEventListener('dblclick', onDoubleClick);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('touchmove', onTouchMove);
      dom.removeEventListener('touchend', onTouchEnd);
      dom.removeEventListener('dblclick', onDoubleClick);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [gl]);

  // Expose lightweight read/jump debug handle for automated Playwright visual verification
  useEffect(() => {
    (window as unknown as Record<string, unknown>).__PREMIER_DEBUG__ = {
      setOrbit: (yaw: number, pitch: number, dist: number) => {
        orbitRef.current.yaw = yaw;
        orbitRef.current.targetYaw = yaw;
        orbitRef.current.pitch = pitch;
        orbitRef.current.targetPitch = pitch;
        orbitRef.current.dist = dist;
        orbitRef.current.targetDist = dist;
      },
      setTime: (minutes: number) => {
        clockMinutesRef.current = minutes;
        useExperienceStore.getState().setTimeMinutes(minutes);
      },
      setReducedMotion: (v: boolean) => {
        useExperienceStore.getState().setReducedMotion(v);
      },
      snapOpening: (resId: string) => {
        openingRef.current.activeResId = resId;
        openingRef.current.liftProgress = 1;
        openingRef.current.glassOpen = 1;
        openingRef.current.furnitureReveal = 1;
        openingClockRef.current.phase = 'idle';
      },
      getCamera: () => ({
        pos: camera.position.toArray().map((n) => Number(n.toFixed(2))),
        fov: (camera as THREE.PerspectiveCamera).fov,
      }),
      getOpening: () => ({ ...openingRef.current }),
      getState: () => {
        const s = useExperienceStore.getState();
        return {
          view: s.view,
          residenceId: s.residenceId,
          roomId: s.roomId,
          arrivalSpot: s.arrivalSpot,
          timeMinutes: s.timeMinutes,
          isPreloaderDone: s.isPreloaderDone,
          isBookingOpen: s.isBookingOpen,
        };
      },
      actions: {
        selectFloor: (id: string) => useExperienceStore.getState().selectFloor(id),
        enterRoom: (roomId: string, resId?: string) => useExperienceStore.getState().enterRoom(roomId, resId),
        enterArrival: (spot?: ArrivalSpotId) => useExperienceStore.getState().enterArrival(spot),
        selectTowerOverview: () => useExperienceStore.getState().selectTowerOverview(),
        openBooking: (id?: string) => useExperienceStore.getState().openBooking(id),
        closeBooking: () => useExperienceStore.getState().closeBooking(),
        setFloorListOpen: (open: boolean) => useExperienceStore.getState().setFloorListOpen(open),
        setHovered: (id: string | null) => useExperienceStore.getState().setHoveredResidence(id),
      },
    };
  }, [camera]);

  // Temp vectors (allocated ONCE outside render loop — zero per-frame GC!)
  const tmpVec = useMemo(() => new THREE.Vector3(), []);
  const tmpTarget = useMemo(() => new THREE.Vector3(), []);
  const tmpPos = useMemo(() => new THREE.Vector3(), []);
  const tmpDir = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const state = useExperienceStore.getState();
    const isPortrait = size.height > size.width * 1.1;

    // 1. Damped single lighting clock
    const targetMin = state.timeMinutes;
    clockMinutesRef.current = state.reducedMotion
      ? targetMin
      : damp(clockMinutesRef.current, targetMin, 5.2, dt);
    const light = evaluateLighting(clockMinutesRef.current);
    lightingRef.current = light;

    if (sunLightRef.current) {
      sunLightRef.current.position.set(
        light.sunDirection[0] * 180,
        Math.max(12, light.sunDirection[1] * 180),
        light.sunDirection[2] * 180,
      );
      sunLightRef.current.color.set(light.sunColor);
      sunLightRef.current.intensity = light.sunIntensity;
    }
    if (moonLightRef.current) {
      moonLightRef.current.position.set(
        light.moonDirection[0] * 180,
        light.moonDirection[1] * 180,
        light.moonDirection[2] * 180,
      );
      moonLightRef.current.color.set(light.moonColor);
      moonLightRef.current.intensity = light.moonIntensity;
    }
    if (hemiLightRef.current) {
      hemiLightRef.current.color.set(light.hemiSkyColor);
      hemiLightRef.current.groundColor.set(light.hemiGroundColor);
      hemiLightRef.current.intensity = light.hemiIntensity;
    }
    if (fogRef.current) {
      fogRef.current.color.set(light.fogColor);
      fogRef.current.density = state.view === 'room' ? light.fogDensity * 0.72 : light.fogDensity;
    }
    gl.toneMappingExposure = light.exposure;

    // 2. Capture state changes (requestSeq) → launch curved camera flight + floor opening sequence
    if (state.requestSeq !== lastReqSeqRef.current) {
      lastReqSeqRef.current = state.requestSeq;
      const fl = flightRef.current;
      fl.fromPos.copy(camera.position);
      fl.fromFov = (camera as THREE.PerspectiveCamera).fov;
      fl.progress = state.reducedMotion ? 1 : 0;
      fl.active = !state.reducedMotion;

      if (state.view === 'tower') {
        fl.duration = 1.05;
        fl.arcLift = 8;
        fl.toTarget.set(0, isPortrait ? 43 : 45.5, 0);
        const heroDist = isPortrait ? 278 : 216;
        orbitRef.current.targetDist = heroDist;
        orbitRef.current.targetPitch = 0.035;
        orbitRef.current.dist = state.reducedMotion ? heroDist : orbitRef.current.dist;
        fl.toPos.set(
          Math.sin(orbitRef.current.targetYaw) * heroDist,
          44 + Math.sin(orbitRef.current.targetPitch) * heroDist * 0.35,
          Math.cos(orbitRef.current.targetYaw) * heroDist,
        );
        fl.toFov = isPortrait ? 40 : 34;

        // Safely close any open floor
        if (openingRef.current.activeResId) {
          openingClockRef.current = { elapsed: 0, phase: 'closing', nextResId: null };
        }
      } else if (state.view === 'floor' && state.residenceId) {
        const res = getResidence(state.residenceId);
        if (res) {
          const [cx, cz] = getTowerCenter(res.tower);
          // On portrait phones, aim slightly below the slab so the cutaway sits cleanly in the upper clear viewport above the bottom sheet!
          const floorY = res.elevation + (isPortrait ? -4.2 : 1.0);
          fl.duration = 1.28;
          fl.arcLift = lastViewRef.current === 'room' ? 6 : 22;
          const mirrorSign = res.tower === 'A' ? -1 : 1;
          orbitRef.current.targetYaw = mirrorSign * 0.28;
          orbitRef.current.targetPitch = isPortrait ? 0.72 : 0.64;
          orbitRef.current.targetDist = isPortrait ? 44 : 33;
          fl.toTarget.set(cx, floorY, cz);
          fl.toFov = isPortrait ? 48 : 42;
          fl.toPos.set(
            cx + Math.sin(orbitRef.current.targetYaw) * orbitRef.current.targetDist * Math.cos(orbitRef.current.targetPitch),
            floorY + Math.sin(orbitRef.current.targetPitch) * orbitRef.current.targetDist,
            cz + Math.cos(orbitRef.current.targetYaw) * orbitRef.current.targetDist * Math.cos(orbitRef.current.targetPitch),
          );

          // Choreograph close-first when switching between different residences!
          if (openingRef.current.activeResId && openingRef.current.activeResId !== res.id) {
            openingClockRef.current = { elapsed: 0, phase: 'closing', nextResId: res.id };
          } else if (openingRef.current.activeResId !== res.id) {
            openingRef.current.activeResId = res.id;
            openingRef.current.liftProgress = state.reducedMotion ? 1 : 0;
            openingRef.current.glassOpen = state.reducedMotion ? 1 : 0;
            openingRef.current.furnitureReveal = state.reducedMotion ? 1 : 0;
            openingClockRef.current = {
              elapsed: state.reducedMotion ? 3 : 0,
              phase: state.reducedMotion ? 'idle' : 'opening',
              nextResId: null,
            };
          } else {
            openingRef.current.liftProgress = 1;
            openingRef.current.glassOpen = 1;
            openingRef.current.furnitureReveal = 1;
            openingClockRef.current.phase = 'idle';
          }
        }
      } else if (state.view === 'room' && state.residenceId && state.roomId) {
        const res = getResidence(state.residenceId);
        const room = res ? getRoomDefinition(res, state.roomId) : undefined;
        if (res && room) {
          openingRef.current.activeResId = res.id;
          openingRef.current.liftProgress = 1;
          openingRef.current.glassOpen = 1;
          openingRef.current.furnitureReveal = 1;
          openingClockRef.current.phase = 'idle';

          const eye = localToWorld(res, room.eyeLocal);
          const tgt = localToWorld(res, room.targetLocal);
          const dx = tgt[0] - eye[0];
          const dy = tgt[1] - eye[1];
          const dz = tgt[2] - eye[2];
          const horiz = Math.max(0.01, Math.hypot(dx, dz));
          const targetYaw = Math.atan2(dx, dz);
          const targetPitch = Math.atan2(dy, horiz);

          roomLookRef.current.targetYaw = targetYaw;
          roomLookRef.current.targetPitch = targetPitch;
          roomLookRef.current.targetFov = isPortrait ? room.fov + 12 : room.fov;
          roomLookRef.current.velYaw = 0;
          roomLookRef.current.velPitch = 0;
          roomLookRef.current.lastInputTime = performance.now();

          if (state.reducedMotion) {
            roomLookRef.current.yaw = targetYaw;
            roomLookRef.current.pitch = targetPitch;
            roomLookRef.current.fov = roomLookRef.current.targetFov;
          }

          fl.duration = lastViewRef.current === 'room' ? 0.72 : 1.05;
          fl.arcLift = lastViewRef.current === 'room' ? 0.15 : 8.5;
          fl.toPos.set(eye[0], eye[1], eye[2]);
          fl.toTarget.set(tgt[0], tgt[1], tgt[2]);
          fl.toFov = roomLookRef.current.targetFov;
        }
      } else if (state.view === 'arrival') {
        const spot = getArrivalSpot(state.arrivalSpot);
        fl.duration = 1.05;
        fl.arcLift = lastViewRef.current === 'arrival' ? 2.5 : 16;
        fl.toPos.set(...spot.cameraWorld);
        fl.toTarget.set(...spot.targetWorld);
        fl.toFov = isPortrait ? spot.fov + 12 : spot.fov;
        orbitRef.current.targetDist = fl.toPos.distanceTo(fl.toTarget);
        const off = tmpVec.copy(fl.toPos).sub(fl.toTarget);
        orbitRef.current.targetYaw = Math.atan2(off.x, off.z);
        orbitRef.current.targetPitch = Math.asin(THREE.MathUtils.clamp(off.y / Math.max(1, orbitRef.current.targetDist), -0.9, 0.9));
        if (openingRef.current.activeResId) {
          openingClockRef.current = { elapsed: 0, phase: 'closing', nextResId: null };
        }
      }

      lastViewRef.current = state.view;
      if (state.reducedMotion) {
        camera.position.copy(fl.toPos);
        camera.lookAt(fl.toTarget);
        (camera as THREE.PerspectiveCamera).fov = fl.toFov;
        (camera as THREE.PerspectiveCamera).updateProjectionMatrix();
        state.setIsTransitioning(false);
      }
    }

    // 3. Drive floor opening / closing sequence
    const oc = openingClockRef.current;
    if (oc.phase === 'closing') {
      oc.elapsed += dt * 1.9;
      const p = Math.min(1, oc.elapsed / 0.55);
      openingRef.current.furnitureReveal = Math.max(0, 1 - p * 1.8);
      openingRef.current.glassOpen = Math.max(0, 1 - Math.max(0, (p - 0.15) / 0.5));
      openingRef.current.liftProgress = Math.max(0, 1 - Math.max(0, (p - 0.25) / 0.75));
      if (p >= 1) {
        if (oc.nextResId) {
          openingRef.current.activeResId = oc.nextResId;
          oc.nextResId = null;
          oc.elapsed = 0;
          oc.phase = 'opening';
        } else {
          openingRef.current.activeResId = null;
          oc.phase = 'idle';
        }
      }
    } else if (oc.phase === 'opening') {
      oc.elapsed += dt;
      const t = oc.elapsed;
      // Lift first (0.08..1.0s), then slide glass (0.38..0.95s), then grow/settle furniture (0.55..1.35s)
      const easeIO = (x: number) => {
        const c = Math.max(0, Math.min(1, x));
        return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
      };
      openingRef.current.liftProgress = easeIO((t - 0.06) / 0.92);
      openingRef.current.glassOpen = easeIO((t - 0.34) / 0.6);
      openingRef.current.furnitureReveal = easeIO((t - 0.5) / 0.85);
      if (t >= 1.45) {
        openingRef.current.liftProgress = 1;
        openingRef.current.glassOpen = 1;
        openingRef.current.furnitureReveal = 1;
        oc.phase = 'idle';
      }
    }

    // 4. Advance camera flight OR free orbit / 360° room look (with inertia + gentle idle drift)
    const fl = flightRef.current;
    if (fl.active) {
      fl.progress = Math.min(1, fl.progress + dt / fl.duration);
      const k = 1 - Math.pow(1 - fl.progress, 3); // smooth ease-out

      // Compose live target for exterior orbit so user dragging mid-flight NEVER snaps on landing!
      if (state.view === 'tower' || state.view === 'floor' || state.view === 'arrival') {
        orbitRef.current.yaw = damp(orbitRef.current.yaw, orbitRef.current.targetYaw, 8, dt);
        orbitRef.current.pitch = damp(orbitRef.current.pitch, orbitRef.current.targetPitch, 8, dt);
        orbitRef.current.dist = damp(orbitRef.current.dist, orbitRef.current.targetDist, 8, dt);
      }

      tmpPos.lerpVectors(fl.fromPos, fl.toPos, k);
      tmpPos.y += Math.sin(k * Math.PI) * fl.arcLift;
      tmpTarget.lerpVectors(fl.fromTarget, fl.toTarget, k);

      camera.position.copy(tmpPos);
      camera.lookAt(tmpTarget);
      const pCam = camera as THREE.PerspectiveCamera;
      pCam.fov = THREE.MathUtils.lerp(fl.fromFov, fl.toFov, k);
      pCam.updateProjectionMatrix();

      if (fl.progress >= 1) {
        fl.active = false;
        useExperienceStore.getState().setIsTransitioning(false);
        if (state.view === 'room') {
          roomLookRef.current.yaw = roomLookRef.current.targetYaw;
          roomLookRef.current.pitch = roomLookRef.current.targetPitch;
        }
      }
    } else if (state.view === 'room' && state.residenceId && state.roomId) {
      const res = getResidence(state.residenceId);
      const room = res ? getRoomDefinition(res, state.roomId) : undefined;
      if (res && room) {
        const rl = roomLookRef.current;
        if (!isDraggingRef.current) {
          rl.targetYaw += rl.velYaw * dt;
          rl.targetPitch = THREE.MathUtils.clamp(rl.targetPitch + rl.velPitch * dt, -0.68, 0.62);
          rl.velYaw *= Math.exp(-5.2 * dt);
          rl.velPitch *= Math.exp(-5.2 * dt);

          // Gentle idle drift after 6 seconds without interaction (respects reduced motion)
          if (!state.reducedMotion && performance.now() - rl.lastInputTime > 6000) {
            rl.targetYaw += dt * 0.032;
          }
        }
        rl.yaw += shortestAngleDiff(rl.yaw, rl.targetYaw) * (1 - Math.exp(-12 * dt));
        rl.pitch = damp(rl.pitch, rl.targetPitch, 12, dt);
        rl.fov = damp(rl.fov, rl.targetFov, 10, dt);

        const eye = localToWorld(res, room.eyeLocal);
        camera.position.set(eye[0], eye[1], eye[2]);
        const cPitch = Math.cos(rl.pitch);
        tmpDir.set(Math.sin(rl.yaw) * cPitch, Math.sin(rl.pitch), Math.cos(rl.yaw) * cPitch);
        tmpTarget.copy(camera.position).add(tmpDir);
        camera.lookAt(tmpTarget);
        const pCam = camera as THREE.PerspectiveCamera;
        if (Math.abs(pCam.fov - rl.fov) > 0.05) {
          pCam.fov = rl.fov;
          pCam.updateProjectionMatrix();
        }
      }
    } else {
      // Exterior orbit (tower / floor / arrival) with silky inertia
      const orb = orbitRef.current;
      if (!isDraggingRef.current) {
        orb.targetYaw += orb.velYaw * dt;
        orb.targetPitch = THREE.MathUtils.clamp(
          orb.targetPitch + orb.velPitch * dt,
          state.view === 'floor' ? 0.25 : 0.01,
          state.view === 'floor' ? 1.2 : state.view === 'arrival' ? 0.42 : 0.72,
        );
        orb.velYaw *= Math.exp(-5.0 * dt);
        orb.velPitch *= Math.exp(-5.0 * dt);
      }

      orb.yaw = damp(orb.yaw, orb.targetYaw, 8.5, dt);
      orb.pitch = damp(orb.pitch, orb.targetPitch, 8.5, dt);
      orb.dist = damp(orb.dist, orb.targetDist, 8.5, dt);

      if (state.view === 'tower') {
        tmpTarget.set(0, isPortrait ? 43 : 45, 0);
        camera.position.set(
          tmpTarget.x + Math.sin(orb.yaw) * Math.cos(orb.pitch) * orb.dist,
          tmpTarget.y + Math.sin(orb.pitch) * orb.dist * 0.65,
          tmpTarget.z + Math.cos(orb.yaw) * Math.cos(orb.pitch) * orb.dist,
        );
        camera.lookAt(tmpTarget);
      } else if (state.view === 'floor' && state.residenceId) {
        const res = getResidence(state.residenceId);
        if (res) {
          const [cx, cz] = getTowerCenter(res.tower);
          tmpTarget.set(cx, res.elevation + (isPortrait ? -4.2 : 1.0), cz);
          camera.position.set(
            tmpTarget.x + Math.sin(orb.yaw) * Math.cos(orb.pitch) * orb.dist,
            tmpTarget.y + Math.sin(orb.pitch) * orb.dist,
            tmpTarget.z + Math.cos(orb.yaw) * Math.cos(orb.pitch) * orb.dist,
          );
          camera.lookAt(tmpTarget);
        }
      } else if (state.view === 'arrival') {
        const spot = getArrivalSpot(state.arrivalSpot);
        tmpTarget.set(...spot.targetWorld);
        camera.position.set(
          tmpTarget.x + Math.sin(orb.yaw) * Math.cos(orb.pitch) * orb.dist,
          Math.max(1.6, tmpTarget.y + Math.sin(orb.pitch) * orb.dist),
          tmpTarget.z + Math.cos(orb.yaw) * Math.cos(orb.pitch) * orb.dist,
        );
        camera.lookAt(tmpTarget);
      }
    }

    // 5. Capture live WebGL snapshot for Booking modal & Arrival thumbnails (zero fake screenshots!)
    snapshotCooldownRef.current = Math.max(0, snapshotCooldownRef.current - dt);
    if (state.isBookingOpen && !lastBookingOpenRef.current) {
      try {
        const url = gl.domElement.toDataURL('image/jpeg', 0.82);
        const key = state.residenceId ? `booking-${state.residenceId}` : 'booking-latest';
        state.setLiveSnapshot('booking-latest', url);
        state.setLiveSnapshot(key, url);
      } catch {
        // Ignore tainted canvas errors if any
      }
    }
    lastBookingOpenRef.current = state.isBookingOpen;

    if (
      state.view === 'arrival' &&
      !fl.active &&
      camera.position.y < 14 &&
      camera.position.z > 14 &&
      snapshotCooldownRef.current === 0 &&
      !state.liveSnapshots[`arrival-${state.arrivalSpot}`]
    ) {
      snapshotCooldownRef.current = 0.8;
      try {
        const url = gl.domElement.toDataURL('image/jpeg', 0.72);
        state.setLiveSnapshot(`arrival-${state.arrivalSpot}`, url);
      } catch {
        // Ignore
      }
    }

    // 6. Emit compass heading & projected DOM hotspots (throttled cleanly)
    hotspotThrottleRef.current += dt;
    if (hotspotThrottleRef.current >= 0.032) {
      hotspotThrottleRef.current = 0;

      if (state.view === 'room') {
        const headingDeg = (((roomLookRef.current.yaw * 180) / Math.PI) % 360 + 360) % 360;
        window.dispatchEvent(new CustomEvent('premier:room-heading', { detail: headingDeg }));
      }

      const items: ProjectedHotspot[] = [];
      const projectPt = (pt: readonly [number, number, number]) => {
        tmpVec.set(pt[0], pt[1], pt[2]);
        tmpVec.project(camera);
        const inFront = tmpVec.z >= -1 && tmpVec.z <= 1;
        return {
          x: (tmpVec.x * 0.5 + 0.5) * size.width,
          y: (-tmpVec.y * 0.5 + 0.5) * size.height,
          visible: inFront && tmpVec.x >= -0.96 && tmpVec.x <= 0.96 && tmpVec.y >= -0.9 && tmpVec.y <= 0.88,
        };
      };

      if (state.view === 'floor' && state.residenceId && openingRef.current.furnitureReveal > 0.45) {
        const res = getResidence(state.residenceId);
        if (res) {
          const plan = FLOOR_PLANS[res.floorPlanId];
          plan.rooms.forEach((rm) => {
            const wPt = localToWorld(res, rm.markerLocal);
            const pr = projectPt(wPt);
            items.push({
              id: rm.id,
              indexLabel: rm.indexLabel,
              label: rm.name,
              sublabel: rm.subtitle,
              x: pr.x,
              y: pr.y,
              visible: pr.visible,
              kind: 'floor-room',
            });
          });
        }
      } else if (state.view === 'room' && state.residenceId && state.roomId && !fl.active) {
        const res = getResidence(state.residenceId);
        const curRoom = res ? getRoomDefinition(res, state.roomId) : undefined;
        if (res && curRoom) {
          curRoom.neighbours.forEach((nid) => {
            const nr = getRoomDefinition(res, nid);
            if (!nr) return;
            const wPt = localToWorld(res, nr.markerLocal);
            const pr = projectPt(wPt);
            items.push({
              id: nr.id,
              indexLabel: nr.indexLabel,
              label: nr.name,
              x: pr.x,
              y: pr.y,
              visible: pr.visible && pr.x > 64 && pr.x < size.width - 64 && pr.y > 100 && pr.y < size.height - 130,
              kind: 'doorway',
            });
          });
        }
      } else if (state.view === 'arrival') {
        ARRIVAL_SPOTS.forEach((spot) => {
          const pr = projectPt(spot.markerWorld);
          items.push({
            id: spot.id,
            indexLabel: spot.indexLabel,
            label: spot.name.toUpperCase(),
            x: pr.x,
            y: pr.y,
            visible: pr.visible && pr.y > 110 && pr.y < size.height - 150,
            kind: 'arrival',
            active: spot.id === state.arrivalSpot,
          });
        });
      }

      onHotspots(items);
    }

    // 7. Adaptive DPR: crisp full resolution at rest, step gently down only if motion frame times suffer
    const now = performance.now();
    const frameMs = now - lastFrameTimeRef.current;
    lastFrameTimeRef.current = now;
    const isMoving = fl.active || isDraggingRef.current || Math.abs(orbitRef.current.velYaw) > 0.02;
    const ds = dprStateRef.current;
    ds.cooldown = Math.max(0, ds.cooldown - dt);

    if (frameMs > 0 && frameMs < 150) {
      fpsWindowRef.current.push(frameMs);
      if (fpsWindowRef.current.length > 24) fpsWindowRef.current.shift();
    }
    const maxDpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!isMoving && ds.current < maxDpr && ds.cooldown === 0) {
      ds.current = maxDpr;
      gl.setPixelRatio(ds.current);
      ds.cooldown = 0.6;
    } else if (isMoving && fpsWindowRef.current.length >= 18 && ds.cooldown === 0) {
      const avg = fpsWindowRef.current.reduce((a, b) => a + b, 0) / fpsWindowRef.current.length;
      if (avg > 34 && ds.current > 1.0) {
        ds.current = Math.max(1.0, ds.current - 0.25);
        gl.setPixelRatio(ds.current);
        ds.cooldown = 1.0;
      } else if (avg < 19 && ds.current < maxDpr) {
        ds.current = Math.min(maxDpr, ds.current + 0.25);
        gl.setPixelRatio(ds.current);
        ds.cooldown = 1.0;
      }
    }

    void clock;
  });

  return (
    <>
      <fogExp2 ref={fogRef} attach="fog" args={['#887e8a', 0.00135]} />
      <hemisphereLight ref={hemiLightRef} args={['#6e6680', '#24201c', 0.64]} />
      <directionalLight
        ref={sunLightRef}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-90}
        shadow-camera-right={90}
        shadow-camera-top={110}
        shadow-camera-bottom={-40}
        shadow-camera-near={20}
        shadow-camera-far={420}
        shadow-bias={-0.0005}
      />
      <directionalLight ref={moonLightRef} color="#7590c8" intensity={0.5} />

      <SkyDome lightingRef={lightingRef} />
      <Landscape lightingRef={lightingRef} />
      <City lightingRef={lightingRef} />
      <Trees lightingRef={lightingRef} />
      <TowerWorld lightingRef={lightingRef} openingRef={openingRef} />
      <ArrivalScene lightingRef={lightingRef} />
    </>
  );
}

export function ExperienceCanvas({ onWebGLContextLost }: { onWebGLContextLost: () => void }) {
  const [hotspots, setHotspots] = useState<ProjectedHotspot[]>([]);
  const view = useExperienceStore((s) => s.view);
  const enterRoom = useExperienceStore((s) => s.enterRoom);
  const enterArrival = useExperienceStore((s) => s.enterArrival);
  const isBookingOpen = useExperienceStore((s) => s.isBookingOpen);
  const isFloorListOpen = useExperienceStore((s) => s.isFloorListOpen);

  return (
    <div className="fixed inset-0 z-0">
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ fov: 34, near: 0.25, far: 1600, position: [0, 44, 210] }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
          preserveDrawingBuffer: true, // needed for live booking/arrival thumbnail snapshots
        }}
      >
        <SceneRig onHotspots={setHotspots} onWebGLContextLost={onWebGLContextLost} />
      </Canvas>

      {/* Projected 3D hotspots (room numbers, doorway links, arrival stops) */}
      {!isBookingOpen && !isFloorListOpen && (
        <div className="fixed inset-0 z-20 pointer-events-none overflow-hidden">
          {hotspots.map((hs) => {
            if (!hs.visible) return null;

            if (hs.kind === 'floor-room') {
              return (
                <button
                  key={hs.id}
                  type="button"
                  onClick={() => enterRoom(hs.id)}
                  aria-label={`Enter room ${hs.indexLabel} ${hs.label}`}
                  className="pointer-events-auto cursor-pointer absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center w-[34px] h-[34px] rounded-full text-[11.5px] font-semibold transition-transform hover:scale-110"
                  style={{
                    left: `${hs.x}px`,
                    top: `${hs.y}px`,
                    background: 'rgba(20, 17, 14, 0.84)',
                    border: '1.5px solid rgba(239, 233, 223, 0.5)',
                    color: 'var(--cream)',
                    backdropFilter: 'blur(8px)',
                    boxShadow: '0 6px 18px rgba(0,0,0,0.4)',
                  }}
                >
                  {hs.indexLabel}
                </button>
              );
            }

            if (hs.kind === 'doorway') {
              return (
                <button
                  key={hs.id}
                  type="button"
                  onClick={() => enterRoom(hs.id)}
                  aria-label={`Walk to ${hs.label}`}
                  className="pointer-events-auto cursor-pointer absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-2 rounded-full px-3.5 h-[36px] text-[12px] font-medium transition-transform hover:scale-105"
                  style={{
                    left: `${hs.x}px`,
                    top: `${hs.y}px`,
                    background: 'rgba(13, 11, 9, 0.72)',
                    border: '1px solid rgba(239, 233, 223, 0.35)',
                    color: 'var(--cream)',
                    backdropFilter: 'blur(12px)',
                  }}
                >
                  <span className="w-[7px] h-[7px] rounded-full" style={{ background: 'var(--cream)' }} />
                  <span>{hs.label}</span>
                </button>
              );
            }

            // Arrival hotspot pin
            return (
              <button
                key={hs.id}
                type="button"
                onClick={() => enterArrival(hs.id as ArrivalSpotId)}
                aria-label={`View arrival stop ${hs.indexLabel}: ${hs.label}`}
                className="pointer-events-auto cursor-pointer absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-2 rounded-full pr-3.5 pl-1 py-1 transition-transform hover:scale-105"
                style={{
                  left: `${hs.x}px`,
                  top: `${hs.y}px`,
                  background: hs.active ? 'rgba(20, 17, 14, 0.86)' : 'rgba(13, 11, 9, 0.68)',
                  border: hs.active
                    ? '1px solid rgba(216, 185, 138, 0.8)'
                    : '1px solid rgba(239, 233, 223, 0.25)',
                  backdropFilter: 'blur(10px)',
                }}
              >
                <span
                  className="relative w-[30px] h-[30px] rounded-full flex items-center justify-center text-[12px] font-semibold"
                  style={{
                    background: hs.active ? 'var(--cream)' : 'rgba(13, 11, 9, 0.7)',
                    color: hs.active ? '#16120e' : 'var(--cream)',
                  }}
                >
                  {hs.active && (
                    <span
                      aria-hidden="true"
                      className="hotspot-pulse-ring absolute inset-0 rounded-full border"
                      style={{ borderColor: 'var(--cream)' }}
                    />
                  )}
                  {hs.indexLabel}
                </span>
                <span className="label-tracked" style={{ color: 'var(--cream)', fontSize: '9.5px' }}>
                  {hs.label}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Subtle corner brand attribution matching 01-hero.jpg / 07-open-floor.jpg */}
      {view !== 'room' && (
        <div
          aria-hidden="true"
          className="fixed right-5 bottom-3.5 z-20 pointer-events-none hidden md:block label-tracked"
          style={{ color: 'rgba(239, 233, 223, 0.42)', fontSize: '9px' }}
        >
          PREMIER REAL ESTATE
        </div>
      )}
    </div>
  );
}
