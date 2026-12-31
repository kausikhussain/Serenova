# Premier Real Estate — Offline Blender Cycles Pipeline

These scripts automate exporting the metric architecture from `src/data/property.ts`, placing equirectangular 360° cameras at the exact same eye points (`1.55 m` above finished floor), and rendering the **56 interior panoramas** (14 room views × 4 times of day) plus exterior window view plates and tree impostors.

> **Environment status**: Blender was **not installed** in the build workstation where this repository was created. No offline Cycles renders are bundled in `public/assets/panoramas/`. The live web app renders genuine real-time 3D interiors at the exact same camera eye poses so every view, time-of-day change, fire flame, and water ripple runs dynamically without fake images.

## Exact Execution Commands (Run on a GPU machine with Blender 4.2+)

```bash
# 1. Verify Blender version
blender --version

# 2. Build base tower & floor shell .blend files
blender --background --python pipeline/blender/build_towers.py -- --output pipeline/out/towers.blend
blender --background --python pipeline/blender/build_residence.py -- --output pipeline/out/residence_B.blend --tower B
blender --background --python pipeline/blender/build_residence.py -- --output pipeline/out/residence_A.blend --tower A
blender --background --python pipeline/blender/build_penthouse.py -- --output pipeline/out/penthouse_PH20.blend

# 3. Configure calibrated 360° cameras matching src/data/property.ts
blender --background --python pipeline/blender/configure_cameras.py -- --blend pipeline/out/residence_B.blend --plan residence --tower B

# 4. Smoke test ONE room at ONE hour first (recommended!)
blender --background pipeline/out/residence_B.blend --python pipeline/blender/render_panoramas.py -- \
  --room living --tower B --time 19-45 --res 2048x1024 --samples 128 --out public/assets/panoramas

# 5. Full resumable batch (14 room views x 4 hours = 56 masters + 56 previews)
blender --background --python pipeline/blender/render_panoramas.py -- \
  --batch-all --res 4096x2048 --preview-res 1024x512 --samples 256 --resume --out public/assets/panoramas

# 6. Render exterior window-view plates per tower and elevation
blender --background pipeline/out/towers.blend --python pipeline/blender/render_window_views.py -- \
  --heights 24,51,80 --out public/assets/window-views

# 7. Bake directional tree impostor atlases (8 azimuths x 2 elevations x 6 light dirs)
blender --background --python pipeline/blender/create_tree_impostors.py -- --out public/assets/trees
```

## Recommended CC0 Inputs
- **HDR Skies** (`15-30`, `17-40`, `19-45`, `21-40`): https://polyhaven.com/hdris (CC0)
- **PBR Surfaces**: https://ambientcg.com and https://polyhaven.com/textures (CC0)
- **Scanned Trees**: https://polyhaven.com/models (CC0)
