# Panorama Rendering Pipeline

Offline Blender Cycles automation scripts live under [`../pipeline/blender/`](../pipeline/blender/README.md), paired with runtime progressive loading in [`../src/panorama/PanoramaManager.ts`](../src/panorama/PanoramaManager.ts):

- **Planned 56-Render Matrix**: `5` Tower B rooms + `5` mirrored Tower A rooms + `4` Penthouse rooms (`14` setups) × `4` lighting hours (`15:30`, `17:40`, `19:45`, `21:40`).
- **Validation**: `python pipeline/blender/validate_renders.py` validates file existence, non-empty size, and generates `pipeline/blender/render_manifest.json`.
- **Progressive Upload**: `PanoramaManager.loadInStrips()` decodes images off-thread via `createImageBitmap` and uploads in `16` horizontal strips (`1` per animation frame) with a `128 MiB` LRU GPU eviction cap.
- **Current Environment Status**: Blender is not installed in this build environment, so zero pre-rendered panoramas are shipped; entering a room flies seamlessly into genuine live 3D furnished rooms at the exact manifest eye heights (`1.55 m` / `1.62 m`).
