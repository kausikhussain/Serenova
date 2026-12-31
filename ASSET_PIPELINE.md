# Asset Pipeline & Procedural Graphics — Premier Real Estate

## 1. Runtime Procedural Textures (Zero External Network Dependencies)
All runtime materials and atlases are synthesized deterministically in [`src/scene/textures.ts`](src/scene/textures.ts) and [`src/scene/golfCourseMap.ts`](src/scene/golfCourseMap.ts):

- **Architectural Surfaces**: Honed travertine slabs (+ matched roughness map), herringbone walnut parquet, emerald-veined onyx waterfall stone, backlit amber onyx feature wall, cream bouclé weave (+ bump map), warm teak decking, dark ribbed timber soffit, asphalt, rugs, and framed gallery artworks.
- **Occupied Tower Window Atlas (`1024×512`)**: 4×2 interior room grid sampled by the GLSL ray-box shader in [`TowerWorld.tsx`](src/scene/TowerWorld.tsx) for parallax interiors behind closed windows without instancing interior furniture across closed floors.
- **Skyline Window Atlas (`256×512`)**: Deterministic lit office/residential patterns sampled by all 420 instanced city towers and stepped setback crowns.
- **18-Hole Golf Course SDF Map (`512×512` `DataTexture`)**: Encodes fairways, greens, bunkers, lakes, and cart paths once at startup, driving crisp zoom-invariant edges and tree planting exclusions.

## 2. Offline Blender Cycles 360° Panorama Pipeline
Because `blender` is not installed in the build workstation, **no pre-rendered 4K Cycles panoramas exist in `public/assets/panoramas/`** and no static screenshot is ever used to fake 360° interiors. Instead:

1. Entering any room flies the camera into the **live real-time 3D interior** at the exact manifest eye height (`1.55 m` / `1.62 m` for penthouse), giving responsive 360° look, dynamic time-of-day updates, animated fire, and live skyline/golf views.
2. All 7 Blender automation scripts live under [`pipeline/blender/`](pipeline/blender/README.md):
   - `build_towers.py` — Exports twin rounded-corner tower shells in metres.
   - `build_residence.py` — Generates Standard Tower B and mirrored Tower A plans with calibrated equirectangular cameras.
   - `build_penthouse.py` — Generates Penthouse PH 20 with calibrated cameras.
   - `configure_cameras.py` — Locks strictly level horizons and longitudinal wrap alignment.
   - `render_panoramas.py` — Resumable batch renderer for the 56 panoramas (14 views × 4 hours) with transparent window glass.
   - `render_window_views.py` — Renders matched exterior plates at `24 m`, `51 m`, and `80 m`.
   - `create_tree_impostors.py` — Bakes 8-azimuth × 2-elevation × 6-directional lit foliage atlases.
3. [`src/panorama/PanoramaManager.ts`](src/panorama/PanoramaManager.ts) provides off-thread `ImageBitmap` decoding, 16-strip progressive WebGL texture upload (one strip per animation frame), and an LRU GPU cache capped at `128 MiB`.

## 3. Reference Screenshot Isolation
All 17 reference images in `screenshots/` remain strictly outside `public/` and `dist/`. Enforced automatically by [`scripts/verify-project.mjs`](scripts/verify-project.mjs).
