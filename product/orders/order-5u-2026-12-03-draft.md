# Procurement Pack — Wiegand Gate Controller (`v1`, Qty 5 EVT)

- **Date updated:** 2026-12-26
- **Hardware release:** `hardware/releases/v1/` (THT screw-terminal revision)
- **Order status:** prepared only; re-run the independent gate review and live stock check immediately before payment.
- **Estimated total cash outlay:** approximately **EUR 450–570** for 5 boards, enclosure prints, hand-fit parts, shipping and VAT (est.; refresh at checkout).

---

## 1. JLCPCB — PCB + Top-Only SMT Assembly (Qty 5)

Upload the three current release files together from `hardware/releases/v1/main/`:

- Gerbers: `main_gerbers.zip`
- BOM: `main_bom_jlc.csv` — **39 consolidated BOM lines**
- CPL: `main_cpl_jlc.csv` — **111 SMT placements: 111 Top / 0 Bottom**

Settings:

- PCB: 4-layer FR-4, **88.0 × 60.0 mm**, 1.6 mm, 1 oz copper, ENIG-RoHS preferred for the humid gate box.
- PCBA: **Top-only SMT** (Economic PCBA if the current extended-part mix is eligible; otherwise Standard Top-only). Do **not** select double-sided assembly: the current CPL has zero Bottom rows.
- Inspect the JLCPCB 3D viewer for polarized diodes/TVS/LEDs, IC pin-1 orientation, relay orientation, and every rotation flagged by `main_assembly_check.csv`.

## 2. Hand-Fit Parts After PCB Separation/Assembly

Counts below are the quantities in the release CSVs **per one controller**; multiply by 5 and add spares as noted.

| Per unit | Release refs | Part | LCSC / source | Suggested order for 5u |
| :---: | :--- | :--- | :--- | :---: |
| 1 | `J1` | `KF350-3.5-2P` vertical 2P THT screw terminal | LCSC `C474892` | 7 |
| 4 | `J2A,J2B,J3A,J3B` | `KF350-3.5-3P` vertical 3P THT screw terminal | LCSC `C474893` | 22 |
| 2 | `J4,J5` | `LXW128V-3.50-4P` vertical 4P THT screw terminal | LCSC `C53447011` | 12 |
| 1 | `U3` | Seeed XIAO ESP32-C6 pre-soldered (`102010636`) | Mouser / Seeed direct | 6 |
| 2 | `U3` sockets | Samtec `CES-107-02-G-S` 1x7 female header, 5.08 mm tall | Mouser `200-CES10702GS` | 12 |
| 1 optional | antenna | Molex `1461530100` / `1461530200` U.FL flex antenna | Mouser / Digi-Key / LCSC `C152350` | 5–6 |
| 4 | enclosure | M3 × 12 DIN 912 screws + M3 DIN 934 nuts | local/TME | 25 sets |

There are **no WAGO 2086 SMD terminals** in the current release. Do not order the old WAGO terminal set.

## 3. JLC3DP / FDM Enclosure

- Upload `hardware/releases/v1/enclosure/print/enclosure_plate.stl` or print `base_print.stl` + `lid_print.stl`.
- Use UV-stabilised ASA for outdoor exposure, or MJF/SLS PA12 with UV-blocking clearcoat.
- Body dimensions: **92.8 × 64.8 × 27.7 mm** (108.8 mm across mounting ears).

## 4. Input-Power Ordering/Installation Note

Use a **24 V nominal SELV supply** (ROGER `B70/1DC` terminals `27/28`). The hardware envelope is 9–32 V, but **9–13 V input is logic-and-relays-only**: the 12 V reader buck needs about `>= 13.5 V` input, and the 1.1 A input PTC makes full reader/aux load margin voltage-dependent. See `docs/wiring.md` for the calculation.

## Receiving Inspection

- [ ] Confirm 5 boards have all **111 Top** placements populated and zero Bottom placements were ordered.
- [ ] Confirm no WAGO parts were supplied; hand-fit the THT screw terminals from section 2.
- [ ] Dry-fit one board, XIAO socket stack, terminals, and enclosure before soldering.
- [ ] Continue with `bench/bringup-v1.md` Stage 0.
