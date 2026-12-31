# Rendering & Environment Pipeline

- **Shared WebGL Pipeline**: Single React Three Fiber `<Canvas>` configured with `THREE.ACESFilmicToneMapping`, dynamic `toneMappingExposure` driven by [`evaluateLighting()`](../src/data/lighting.ts), and `preserveDrawingBuffer: true` for live thumbnail snapshots.
- **Single-Clock Lighting (`930`–`1320` min, default `1185` = `7:45 PM`)**:
  - Linear-light interpolation across 4 keyframe presets (`15:30`, `17:40`, `19:45`, `21:40`, held through `22:00`) with hold plateaus around anchors.
  - Drives procedural atmospheric dome + wispy clouds + sub-pixel stars ([`Sky.tsx`](../src/scene/Sky.tsx)), sun/moon directional lights, exponential horizon haze, occupied facade window glow, 420 city skyscrapers, golf water reflections, and interior point lights.
- **Occupied Tower Windows ([`TowerWorld.tsx`](../src/scene/TowerWorld.tsx))**:
  - Fragment ray-box interior mapping computes parallax depth offsets from camera ray relative to outward wall normal, selects deterministic cells across a 4×2 room atlas ([`textures.ts`](../src/scene/textures.ts)), varies occupied/dark room probability, draws crisp bronze mullions/transoms, and mixes angle-dependent sky Fresnel reflections.
  - *Limitation*: Closed-floor interior mapping models single-room parallax depth; actively opened floors replace proxy glazing with real 3D geometry.
- **Fountain Shader ([`ArrivalScene.tsx`](../src/scene/ArrivalScene.tsx))**:
  - 16 ballistic tube jets, central plume, cylindrical water veil, and concentric basin ripples animated purely from `uTime` in GLSL with zero particle allocation.
- **Adaptive Quality**: Steps DPR down gently during motion if rolling average frame time exceeds `34 ms` and restores full crisp DPR when stationary.
