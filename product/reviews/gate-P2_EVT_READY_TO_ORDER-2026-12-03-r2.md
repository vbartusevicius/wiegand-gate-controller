# Stage-Gate Review (Rev 2, Post-ECO): Wiegand Gate Controller (`v1`)

- **Date:** 2026-12-03 (Revision 2 — independent post-ECO audit closing Rev-1 P2 `CONDITIONAL-FIX` items)
- **Prior Review:** `product/reviews/gate-P2_EVT_READY_TO_ORDER-2026-12-03.md` (`CONDITIONAL-FIX`)
- **Stage Reviewed:** `P2_EVT_READY_TO_ORDER` (Pre-Spend Gate for 5-unit EVT order at JLCPCB + JLC3DP + Mouser/Seeed)
- **Active Variant:** `v1` (`hardware/releases/v1/`)
- **Physical Proof:** 0 units built, 0 units sold (all evidence below is digital-twin / container / supply-chain verification; physical bench checks remain mandatory upon EVT receipt)

---

## Executive Verdict: **`GO` (for 5-Unit EVT Order — 0 FAILs)**

All Rev-1 P2 `CONDITIONAL-FIX` items (**HW-R1**, **HW-R3/R4**, **HW-R7**) and all containerized verification suites (**15/15 EDA**, **0 DRC errors / 0 unconnected**, **2/2 CAD + 0/119 3D component-vs-enclosure solid collisions**, **9/9 + 9/9 FW native & ASan/UBSan**, **0 Python lint issues**) **PASSED** independent verification, and minor compliance documentation pre-work (`NOTICES.md`, Machinery/B70 safety-interlock boundary + trademark disclaimers in `docs/wiring.md`) is closed.

| Review Lens | Verdict | Key Evidence |
| --- | --- | --- |
| **1. Hardware, CAD & Firmware** | **`GO` (0 FAILs)** | `HW-R1` all-4-layer `xiao_ant` copper keepout verified (`0` tracks/vias/fills); `HW-R3/R4` explicit datasheet heights for `119/119` parts (`heights.default` removed, `THT_DROP = 3.2 mm` matched, `0` F.Cu parts under `U3`, **`0/119` 3D solid hits** against `base.step`/`lid.step`); `15/15` EDA, `0` DRC errors, `0` unrouted, `2/2` CAD, `18/18` FW, `ruff` clean. |
| **2. Supply Chain & Procurement** | **`GO` (P2-EVT)** | `HW-R7` closed: `main_assembly_check.csv` populated with live JLCPCB stock (`117/117 OK`; `C3309626` = 667, `C3309718` = 141 [14× for 5u EVT], `C2870609` = 844). `docs/ordering.md` explicitly documents **JLCPCB Standard PCBA (double-sided)** and **Mouser / Seeed direct** for XIAO ESP32-C6 (`102010636`). |
| **3. EU Compliance, Safety & Legal** | **`GO` (P2-EVT) / `CONDITIONAL-FIX` (P4-Sales)** | SELV-only (`<= 32 V DC` supply, relays `<= 30 V DC / 2 A`). `NOTICES.md` created (`MIT` + `CERN-OHL-P-2.0` + Apache-2.0/MIT/BSD firmware notices); Machinery/B70 safety-interlock non-bypass notice & trademark disclaimer added to `docs/wiring.md`. Commercial EU sales (P4) remain gated on `product/compliance/dossier-2026-12-03.md` (RED/EMC, EN 18031-1/-2, RoHS/WEEE/GPSR). |
| **4. Finance, Unit Economics & GTM** | **`GO` (P2-EVT) / `MARGIN_RISK` (P3)** | `product/economics.yaml` reconciled across all 5 tiers (EVT cash outlay ~EUR 520–620 incl. VAT bounded and killable). P3 `>= 55%` GM @ qty 100 remains `53.4%` gross at EUR 89 ex-VAT (track for pricing/v2 cost-down before pilot). |

---

## 1. Independent ECO Audit (Rev-1 P2 Blockers Closed)

### 1.1 `HW-R1` — XIAO Ceramic Antenna All-Layer Copper Keepout: **`PASS`**
- **Source check:** `hardware/circuits/variants/v1/layout_main.yaml:114` defines `{ name: xiao_ant, side: both, copper: true, x0: 21.5, y0: 21.0, x1: 23.7, y1: 33.0 }`; `hardware/scripts/layout.py:71-88` (`add_copper_keepout`) generates an all-copper-layer KiCad rule area (`tracks`, `vias`, `zone fills` disallowed).
- **Independent `pcbnew` + `shapely` check on `hardware/releases/v1/main/main.kicad_pcb`:**
  - Verified rule area on all 4 copper layers (`F.Cu`, `In1.Cu`, `In2.Cu`, `B.Cu`) spanning `(21.5, -33.0) .. (23.7, -21.0)` in KiCad coordinates (`x: 21.5–23.7, y: 21.0–33.0` board frame) with `DoNotAllowTracks = True`, `DoNotAllowVias = True`, `DoNotAllowZoneFills = True`.
  - Independent geometry scan after `ZONE_FILLER(board).Fill()`: **0 tracks, 0 vias, and 0 filled-zone copper polygons** intersect `xiao_ant` on any layer.
  - Visually confirmed on `hardware/releases/v1/main/renders/in1.png` (`In1.Cu` GND plane has a crisp rectangular cutout with no isolated copper islands) and `bottom.png`.

### 1.2 `HW-R3/R4` — Explicit Datasheet Heights & Enclosure Clearances: **`PASS`**
- **Source check:** `hardware/circuits/variants/v1/layout_main.yaml:50-89` removes `heights.default` (`HAS_HEIGHTS_DEFAULT = False`) and enumerates explicit per-ref `heights` + `footprint_heights` for all 19 footprints (`D_SMA: 2.45`, `C_1206: 1.9`, `TI_TCA9534DWR_SOIC-16: 2.65`, `Everlight_EL357N_SOP-4: 2.0`, etc.). `hardware/scripts/placer.py:582-597` (`part_height`) raises `KeyError` if any footprint lacks an explicit height.
- **Independent PCB & CAD verification:**
  - **119/119** placed footprints resolve explicit datasheet heights (`0` missing).
  - Tallest `B.Cu` parts: `U4` (`TCA9534DWR`, `2.65 mm`) and `D5`/`D14`/`D15` (`SS14` SMA, `2.45 mm`) — all `<= 2.7 mm` (`back_max_height`), clearing `mechanical/scripts/build_enclosure.py:25` `THT_DROP = 3.2 mm` (docstring at line 5 updated to match `-3.2 mm` floor / `27.7 mm` total height) by `>= 0.55 mm` nominal.
  - Under raised `U3` (Samtec `CES-107-02-G-S`, `5.08 mm` tall): **0** `F.Cu` components (`UNDER_U3_FRONT = []`).
  - **Independent 3D CadQuery solid collision audit (`base.step` & `lid.step` vs all 119 component `Fab` + `height` bodies):** **`0` solid collisions (`3D_COMPONENT_SOLID_HITS = 0`)**.
    - *Note on `lid_pin_tl` vs `J3A`:* `J3A` (`(7.2, 46.5)`, `rot = 180°`) has its `F.Fab` plastic body at `x = 1.55–12.85, y = 41.90–55.60` (wire entry protruding past `+Y = 54.0`), so `lid_pin_tl` (`(1.8, 39.0), r = 1.3`, `z = 1.9..20.5 mm`) clears `J3A`'s plastic body by **`1.60 mm`**, `U3` by **`1.75 mm`**, and `J3A.3` (`R1X`) SMD pad by **`0.292 mm`** radially (`0.3 mm` above PCB top). *(An earlier draft mistakenly omitted the `180°` rotation on `J3A` and reported a false-positive collision; verified false via `pcbnew`, `top.png`, and CadQuery 3D boolean intersection.)*

### 1.3 `HW-R7` — Live JLCPCB Stock & Double-Sided Standard PCBA Docs: **`PASS`**
- `hardware/releases/v1/main/main_assembly_check.csv`: **117/117** placements have populated live stock counts and `Result = OK` (`J2A–J3B` `C3309626` = `667`, `J4/J5` `C3309718` = `141` [14× for 5u EVT], `U4` `C2870609` = `844`).
- `docs/ordering.md:11,14,23`: Explicitly specifies **JLCPCB Standard PCBA (double-sided)** (~55 `B.Cu` parts, Economic ineligible), pre-checkout in-cart check for `C3309626`/`C3309718`/`C2870609`, and **Mouser / Seeed Studio direct** for XIAO ESP32-C6 (`102010636`).

### 1.4 Compliance Doc Pre-Work Closed
- Created `NOTICES.md` at repository root covering `LICENSE.md` (`MIT` + `CERN-OHL-P-2.0`) and all third-party components from `firmware/dependencies.lock` and `firmware/platformio.ini` (`ESP-IDF 5.5.0`, `espressif/led_strip 3.0.3`, `espressif/cmake_utilities 1.1.1`, `ArduinoJson 7.2.1`, `Unity 2.6.1`).
- Updated `docs/wiring.md` with explicit Machinery Directive / Regulation (EU) 2023/1230 safety-interlock non-bypass notice (SELV relays `<= 30 V DC / 2 A` only; never bypass photocells/safety edges) and third-party trademark disclaimer (`ROGER`, `ZKAccess`, `WAGO`, `Seeed Studio`, `Home Assistant`).

---

## 2. Docker Verification Suites (Executed Fresh, 2026-12-03)

| Suite | Docker Command | Result |
| --- | --- | --- |
| **EDA pytest** (pinout chirality/polarity, copper-ngspice, `xiao_ant` keepout, explicit heights, placer orientation) | `docker compose --profile hardware run --rm -T -e JLC_LIVE=0 eda "python3 -m pytest hardware/tests -q -p no:cacheprovider"` | **15/15 PASS** (0 fail, 0 skip) |
| **Fresh KiCad 10 DRC** on frozen release PCB | `kicad-cli pcb drc --severity-all` on `hardware/releases/v1/main/main.kicad_pcb` | **0 errors, 0 unconnected, 0 exclusions** (119 `lib_footprint_issues` metadata warnings; byte-identical to `hardware/layout/v1/main/main.kicad_pcb`) |
| **`pcbnew` connectivity** | `board.GetConnectivity().GetUnconnectedCount(False)` in `eda` | **0 unrouted connections** |
| **CAD pytest** + 3D solid collision audit | `docker compose --profile hardware run --rm -T cad "python3 -m pytest mechanical/tests -q -p no:cacheprovider"` + CadQuery 119-part solid intersection | **2/2 PASS** + **0/119 3D collisions** |
| **Firmware native + ASan/UBSan Unity** | `docker compose --profile lint run --rm -T cpp-lint "pio test -d firmware -e native && pio test -d firmware -e native_sanitized"` | **9/9 + 9/9 PASS (18/18)** |
| **Python lint** | `docker compose --profile lint run --rm -T lint check .` | **PASS (0 issues)** |

---

## 3. Non-Blocking Risks & Deferred P3/P4 Items

| ID | Scope | Note / Mitigation |
| --- | --- | --- |
| **PROC-1** | Pre-upload hygiene | Commit and tag the frozen `v1` ECO changes before uploading `hardware/releases/v1/main/*` to JLCPCB / JLC3DP so ordered boards match a git commit hash. |
| **MECH-1** | EVT dry-fit watch | `U4` (`2.65 mm`) floor clearance is `0.55 mm` nominal (`THT_DROP = 3.2 mm`), and `lid_pin_tl` (`(1.8, 39.0), r = 1.3`) sits `0.29 mm` radially from `J3A.3` solder pad (`0.3 mm` above PCB). Inspect both during EVT dry-fit; consider `THT_DROP = 3.5 mm` and shifting `lid_pin_tl` `-0.5 mm` in `Y` on `v1.1`/DVT. |
| **SC-1** | Pilot scaling (P3) | `C3309718` (WAGO 4P = 141 pcs live) covers 5u EVT by 14× but caps JLC SMT at ~70 units for pilot; order XIAO ESP32-C6 from Mouser/Seeed (not Digi-Key). |
| **FIN-1** | P3 Gate | `v1` `qty_100` GM is `53.4%` gross at EUR 89 ex-VAT (< `55%` P3 target); clear before qty 25+ via EUR 93–100 retail or `v2` cost-down (`ESP32-C6-MINI-1` SMT + Extended→Basic consolidation). |
| **COMP-1** | P4 Gate | Commercial EU sales remain blocked on accredited RED/EMC (both antenna configs), EN 18031-1/-2 cybersecurity, RoHS 3 CoCs, LT GPAIS WEEE + GPSR labeling (`product/compliance/dossier-2026-12-03.md`). |

---

## 4. Physical-Bench-Only Verification Required After EVT Arrival (`bench/bringup-v1.md`)

1. Mechanical dry-fit of PCB in JLC3DP ASA/PA12 enclosure (`U4` floor clearance, `lid_pin_tl` vs `J3A.3` fillet, WAGO 2086 wire retention).
2. Real Wi-Fi RSSI/link budget & EIRP of onboard ceramic antenna (post-`xiao_ant` keepout) vs external Molex `1461530100` U.FL dipole inside a metal ROGER BH30 gate cabinet.
3. `TPS54360` SW-node ringing, regulation, ripple, and thermals at `9 V` and `32 V` under worst-case load (Wi-Fi TX + both relays + reader).
4. Real ROGER `B70/1DC` integration (`27/28` 24 V rail under motor start/stall, `AP`/`CH`/`PP`/`PED`/`ORO` relays, `+SC` 0 V/blink/24 V timing, `COR` state).
5. Wiegand reader interop, 12 V PTC short recovery, `IN1–IN3` surge/ESD immunity, and simultaneous USB-C + 24 V enumeration with zero backfeed.
