# Camera System & Motion Design

Implemented in `SceneRig` inside [`src/scene/ExperienceCanvas.tsx`](../src/scene/ExperienceCanvas.tsx).

- **Single Camera Owner**: One perspective camera managed imperatively inside `useFrame` (zero per-frame React state updates).
- **Non-Jumping Curved Flights**:
  - State transitions capture the live rendered pose (`fromPos`, `fromFov`) and fly along a smoothly eased arc (`1 - (1 - t)^3`) with scene-appropriate clearance lift (`arcLift` up to `22 m` above the midpoint).
  - Exterior orbit offsets (`targetYaw`, `targetPitch`, `targetDist`) update live during flight so dragging mid-flight never snaps on landing.
- **360° Room Control**:
  - Drag sensitivity scales proportionally with current horizontal FOV (`34°–74°`).
  - Release inertia preserves angular velocity unless the pointer paused `> 90 ms` before lifting.
  - Gentle idle drift engages after `6 s` of inactivity (disabled immediately on manual input or `prefers-reduced-motion`).
  - Emits wrapped `0°–359°` heading events to [`RoomOverlay`](../src/ui/RoomOverlay.tsx).
- **Click vs. Drag Guard**: Floor selection ignores any pointer gesture moving `> 6 CSS px` between `pointerdown` and `pointerup`.
