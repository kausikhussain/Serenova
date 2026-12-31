# Known Limitations & Remaining Launch Dependencies

1. **Offline 4K Cycles Room Panoramas Not Rendered in This Environment**
   - `blender` is not installed on this workstation, so the 56 offline `4096 × 2048` Cycles equirectangular renders (`14` room setups × `4` lighting presets) were not rendered.
   - **Honest runtime behaviour**: Instead of faking panoramic photographs or using static reference screenshots, stepping inside any room flies seamlessly into the genuine real-time 3D furnished room at the exact manifest camera pose (`1.55 m` eye height).
   - **Path to final Cycles renders**: Run the batch scripts in [`pipeline/blender/`](pipeline/blender/README.md) on a Blender 4.2+ GPU machine and populate `PANORAMA_MANIFEST` in [`src/panorama/PanoramaManager.ts`](src/panorama/PanoramaManager.ts).

2. **Fictional Concept Property & Preview-Only Booking**
   - *Premier Real Estate*, the twin towers, all 33 residence names/areas, availability statuses (`available`, `reserved`, `sold`), and the Golf Coast site are fictional concept demonstration data.
   - The booking dialog validates fields locally and displays a simulated preview confirmation while clearly disclosing that no real appointment is sent.

3. **Interior Mapping Parallax Approximation on Closed Windows**
   - Closed tower floors use a single-box ray-offset interior shader sampling an 8-cell room atlas rather than building 33 full multi-room interiors simultaneously; extreme grazing corner angles show stylized virtual depth rather than true multi-room refraction, while the actively opened floor replaces proxy glazing with real 3D architecture.

4. **Browser & Physical Hardware Matrix**
   - Automated Playwright verification ran cleanly on Windows Chromium (`ANGLE D3D11` `Intel(R) UHD Graphics`) across desktop viewports (`1920×1080`, `1440×900`, `1366×768`), tablet (`768×1024`), landscape (`844×390`), and mobile portrait (`430×932`, `390×844`, `375×812`, `360×800`).
   - Firefox, WebKit/Safari, and physical mobile device telemetry were not directly executed on this Windows environment.
