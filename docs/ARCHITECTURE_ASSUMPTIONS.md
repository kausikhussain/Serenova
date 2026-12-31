# Architectural Assumptions & Inferred Dimensions

Because full architectural CAD drawings were not supplied with the brief, unstated geometric dimensions were inferred from visual proportions across `screenshots/01-hero.jpg`–`17-phone.jpg` and isolated in [`src/data/property.ts`](../src/data/property.ts):

| Parameter | Documented Value | Inferred / Assumed Value | Basis |
|---|---|---|---|
| Coordinate System | Metres, `+Y` up | Origin `(0, 0, 0)` between towers at ground `y=0`; `+Z` south/arrival; `-Z` north/skyline | Consistent alignment across exterior, interiors, and arrival |
| Tower Center X Offset | Paired twin towers flanking dark spine | Tower A `x = -8.9 m`, Tower B `x = +8.9 m` | Matches narrow spine gap (`3.1 m` wide) and overall `~14.8 m` tower width in `01-hero.jpg` |
| Floor Plate Footprint | Rounded rectangle slab with curved glass | `14.8 m` wide × `19.6 m` deep, corner radius `4.9 m`, slab thickness `0.42 m`, rail height `1.12 m` | Fits 5 connected rooms (`~344–352 m²` gross) and `72 m²` balcony band |
| Floor 18B / 19B Terrace & Beds | `402 m²` interior, penthouse family | `86 m²` terrace, `3 + study` bedrooms, floor-to-floor `3.9 m` (`70.5 m` & `74.4 m` elevations) | Explicit `PH 20` override at `80.0 m` leaves `5.6 m` vertical clearance below `PH 20` |
| PH 20 Slab & Crown | `80 m` height, open bronze crown | `4.6 m` penthouse slab height (`4.05 m` ceiling), bronze vertical screen crown spanning `84.6 m–91.2 m` | Proportions measured against `01-hero.jpg` (`y 165` crown top vs `y 330` Tower A roof) |
| Podium & Arrival Court | Double-height lobby, fountain, porte-cochère | Podium `56.0 m × 26.5 m × 11.4 m`, fountain center `(0, 0, 31.5 m)` (`8.3 m` inner basin), lobby canopy at `z = 13.25 m` | Matches `01-hero.jpg`, `14-fountain-court.jpg`, and `15-entrance.jpg` |
| Camera Eye Height | Human eye height | `1.55 m` above finished slab (`1.62 m` in Penthouse) | Consistent with horizon height through curved glazing in `08`–`13` |
