# Asset Manifest & Memory Budget

Defined and validated in [`../src/data/assets.ts`](../src/data/assets.ts):

- **P0 (Critical Startup)**: `font-cormorant-latin`, `font-inter-latin`, `tex-interior-atlas` (`1024×512`), `tex-city-window-atlas` (`256×512`), `sdf-golf-course` (`512×512` `DataTexture`). Total P0 GPU + font budget `< 4 MiB` (verified `< 8 MiB` in Vitest).
- **P1 (Floor Opening / Interiors)**: `tex-travertine` + roughness, `tex-herringbone-walnut`, `tex-emerald-onyx`, `tex-amber-onyx`, `tex-boucle` + bump.
- **P2 (Arrival & Decks)**: `tex-teak-and-soffit`, `tex-asphalt`.
- **P3 (Optional Cycles Upgrade)**: `pano-cycles-batch-slot` (`4096×2048` master / `1024×512` preview, lazy-loaded per room/hour).
