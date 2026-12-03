# Procurement Pack (READY_TO_ORDER) — Wiegand Gate Controller (`v1`, Qty 5 EVT)

- **Date:** 2026-12-03
- **Order Status:** **`READY_TO_ORDER`** *(commit & tag frozen `v1` snapshot before uploading to JLCPCB / JLC3DP)*
- **Gate Basis:** `product/reviews/gate-P2_EVT_READY_TO_ORDER-2026-12-03-r2.md` (**`GO`** — 0 FAILs)
- **Estimated Total Cash Outlay (Qty 5 EVT + spares + shipping + 21% LT VAT):** **~EUR 520–620**

---

## Pre-Checkout Gate (Closed in Rev-2 Post-ECO Audit)

- [x] **[HW-R1]** All-layer copper keepout (`F.Cu`/`In1.Cu`/`In2.Cu`/`B.Cu`) cut across `xiao_ant` (`x: 21.5–23.7, y: 21–33`), re-routed, verified `0` DRC errors / `0` unrouted / `0` copper hits / `15/15` EDA tests, and refreshed in `hardware/releases/v1/`.
- [x] **[HW-R3/R4]** `heights.default` removed from `layout_main.yaml` (`119/119` explicit datasheet heights), `THT_DROP = 3.2 mm` matched in `build_enclosure.py`, `2/2` CAD tests + `0/119` 3D solid collision check verified.
- [x] **[HW-R7]** `main_assembly_check.csv` populated via `JLC_LIVE=1` (`117/117 OK`: `C3309626` = 667, `C3309718` = 141, `C2870609` = 844); Standard double-sided PCBA documented in `docs/ordering.md`. *(Re-confirm live in-cart stock at checkout.)*

*Note: You CAN order the **hand-fit Mouser/Seeed parts immediately** (especially XIAO ESP32-C6, which is 0-stock / 4-wk LT at Digi-Key) so they arrive in parallel with JLCPCB.*

---

## Vendor Split

### 1. JLCPCB — PCB Fabrication + Standard Double-Sided SMT Assembly (Qty 5)
- **Upload files** (from `hardware/releases/v1/main/` AFTER closing HW-R1/R3/R4/R7):
  - Gerbers: `main_gerbers.zip`
  - BOM: `main_bom_jlc.csv`
  - CPL: `main_cpl_jlc.csv`
- **PCB Settings:** 4-layer FR-4, `74.0 × 54.0 mm`, `1.6 mm` thickness, 1 oz Cu, Lead-Free HASL (or ENIG), solder mask matte black/green.
- **PCBA Settings:** **Standard PCBA — Assemble BOTH sides (Top + Bottom)** *(Economic PCBA is NOT eligible due to ~55 bottom-side placements)*.
- **Mandatory Visual DFM Rotation Check (before checkout):** Inspect JLCPCB 3D placement viewer for:
  - Polarized diodes/TVS: `D1` (`SMAJ36A`), `D2` (`SS36`), `D3`/`D9` (`B360A`), `D5`/`D14`/`D15` (`SS14`), `D8` (`SMAJ15A`)
  - LEDs: `D6`, `D7` (`WS2812B-MINI-V3J`)
  - ICs: `U1`/`U2` (`TPS54360DDAR`), `U4` (`TCA9534DWR`), `U5`, `U6`, `U8–U10` (`EL357N`), `K1`/`K2` (`G6S-2F`)
  - SMD Terminals: `J2A`, `J2B`, `J3A`, `J3B` (`C3309626`) and `J4`, `J5` (`C3309718`) — verify wire-entry faces point OUTWARD toward board edges!
- **Estimated JLCPCB Cost (5 assembled boards + Standard setup + ~30 Extended feeders + DHL):** **~EUR 240–290** *(ex-VAT)*.

### 2. Mouser / Seeed Studio — Hand-Fit Parts (Qty 6–7 to include 1–2 EVT spares)
*(Avoid Digi-Key for XIAO — 0 stock / 4-wk LT as of 2026-12-03.)*

| Qty (incl. spares) | Part | MPN | Preferred Supplier | Est. Subtotal (EUR) |
| :---: | :--- | :--- | :--- | ---: |
| 6 | Seeed Studio XIAO ESP32-C6 (Pre-Soldered) | `102010636` | **Mouser** (in stock) or Seeed Direct | 38.00 |
| 14 | Samtec 1x7 2.54 mm female header (`5.08 mm` tall) | `CES-107-02-G-S` | Mouser (`200-CES10702GS`) | 28.00 |
| 7 | WAGO 2086 2-pole 3.5 mm SMD push-in terminal (`J1`) | `2086-1202/700-000/997-604` | Mouser / Digi-Key | 12.00 |
| 6 | Molex 2.4 GHz U.FL flex antenna (`100 mm` or `200 mm`) | `1461530100` / `1461530200` | Mouser / Digi-Key / LCSC `C152350` | 17.00 |
| 25 | M3 x 12 DIN 912 stainless screws + M3 DIN 934 hex nuts | Standard stainless | Local hardware / TME | 4.00 |
| — | Shipping | — | Free > EUR 50 at Mouser | 0–15.00 |

### 3. JLC3DP — 3D-Printed Enclosures (Qty 5 sets)
- **Upload file:** `hardware/releases/v1/enclosure/print/enclosure_plate.stl` (or individual `base_print.stl` + `lid_print.stl`).
- **Recommended Material for EVT:** **UV-stabilised ASA** (~EUR 8–11/set, outdoor-suitable, cheaper than PA12) or **MJF PA12** (~EUR 14–18/set).
- **Estimated Cost (5 sets + shipping):** **~EUR 55–95**.

---

## Receiving Inspection Checklist
- [ ] Confirm JLCPCB shipped 5 assembled boards with zero missing/tombstoned SMDs and correct WAGO outward orientation.
- [ ] Confirm XIAO ESP32-C6 modules arrived with pre-soldered headers and intact U.FL connectors.
- [ ] Dry-fit 1 PCB + 1 enclosure set with `4x M3x12` screws before soldering `J1` and `U3` headers.
- [ ] Proceed to `bench/bringup-v1.md` Stage 0.
