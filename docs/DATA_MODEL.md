# Domain Data Model — Premier Real Estate

All architectural coordinates, residence inventory, floor plans, camera poses, and arrival coordinates live in [`src/data/property.ts`](../src/data/property.ts) and are validated at runtime by [`src/validation/validatePropertyData.ts`](../src/validation/validatePropertyData.ts).

- **33 Concept Residences**:
  - **Tower A (`15` units, `x = -8.9 m`)**: `17A` down to `3A`, mirrored standard plan (`mirrorPlan: true`), `12.0 m` (`3A`) to `66.6 m` (`17A`), topped by a roof garden & plunge pool at `70.5 m`.
  - **Tower B (`18` units, `x = +8.9 m`)**: `17B` down to `3B`, plus `18B` (`70.5 m`, `402 m²`), `19B` (`74.4 m`, `402 m²`), and `PH 20` (`80.0 m` override, `468 m²` + `140 m²` terrace, `4 + sky spa`) topped by an open bronze screen crown (`84.6 m–91.2 m`).
- **Named Reference Units**: `11B` (*The Sky Majlis*), `13B` (*The Tamarind*, `51 m`), `18B` (*The Lumière*), `19B` (*The Meridian*, `reserved`), `PH 20` (*The Zenith*).
- **Floor Plans**:
  - `residence` (5 rooms): `01 Living room`, `02 Master bedroom`, `03 Kitchen & dining`, `04 Guest suite`, `05 Spa bath`.
  - `penthouse` (4 rooms): `01 Grand salon`, `02 Sky spa`, `03 Dining gallery`, `04 Master suite`.
- **Arrival Stops (3)**: `1 Entrance`, `2 Fountain court`, `3 Porte-cochère`.
