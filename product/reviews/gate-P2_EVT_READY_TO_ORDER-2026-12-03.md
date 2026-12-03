# Stage-Gate Review: Wiegand Gate Controller (`v1`)

- **Date:** 2026-12-03
- **Stage Reviewed:** `P2_EVT_READY_TO_ORDER` (Pre-Spend Gate for 5–10 unit EVT order at JLCPCB + JLC3DP)
- **Active Variant:** `v1` (`hardware/releases/v1/`)
- **Physical Proof:** 0 units built, 0 units sold
- **Review Method:** Four independent specialist subagents run in parallel (strict separation of powers; read-only adversarial hardware auditor, supply-chain buyer, compliance/legal counsel, finance/GTM analyst)

---

## Executive Verdict: **`CONDITIONAL-FIX`**

| Review Lens | Specialist Agent | Verdict | Key Finding |
| --- | --- | --- | --- |
| **1. Hardware, CAD & Firmware** | `adversarial-hw-auditor` (read-only) | **`CONDITIONAL-FIX`** | All automated suites pass (0 DRC errors, 0 unrouted, 13/13 EDA, 2/2 CAD, 18/18 FW). **No board-killing FAIL**, but `In1.Cu` GND pour + 6 `B.Cu`/`In2.Cu` traces run directly under the XIAO ESP32-C6 ceramic antenna (`R1`), `heights.default = 1.4 mm` masks real `2.2–2.4 mm` bottom `SS14` SMA heights (`R3`), and `main_assembly_check.csv` Stock column is blank (`JLC_LIVE=0`, `R7`). |
| **2. Supply Chain & Procurement** | `supply-chain-buyer` | **`CONDITIONAL-FIX`** | All 41 unique SMT LCSC parts + 5 hand-fit items are Active/RoHS (no EOL/NRND). **Double-sided SMT requires JLCPCB Standard PCBA** (not Economic), **30 unique Extended parts** incur **$90 (~EUR 83)/order** in feeder fees, and **XIAO ESP32-C6 is 0 stock / 4-wk LT at Digi-Key** (490 in stock at Mouser; Seeed direct OK). In-cart JLC stock check needed for WAGO `C3309626`/`C3309718` and `TCA9534DWR` (`C2870609`, 824 pcs). |
| **3. EU Compliance, Safety & Legal** | `compliance-legal` | **`GO` (P2-EVT) / `CONDITIONAL-FIX` (P4-EU Sales)** | SELV-only architecture (9–32 V DC, relays capped at 2 A / 30 V DC, no mains) keeps LVD out of scope and clears internal R&D EVT ordering. OSS licensing (MIT + CERN-OHL-P-2.0, Apache-2.0/MIT firmware deps) is clean. Commercial EU sales (P4) are blocked until **RED 2014/53/EU** (incl. external U.FL antenna EIRP), **RED Cybersecurity EN 18031-1/-2** (mandatory since Aug 2025), **WEEE/GPSR/RoHS** dossier, and Machinery/trademark disclaimers are completed (~EUR 4,000–6,000; 8–14 weeks). |
| **4. Finance, Unit Economics & GTM** | `finance-gtm-analyst` | **`MARGIN_RISK`** | EVT cash outlay (~EUR 480–550 for qty 5) is realistic and product positioning has a strong feature wedge vs EU competitors (EUR 79 ex-VAT is actually underpriced vs Remootio/ismartgate/C3-100). However, **interpolated qty-100 GM (~44–51% at EUR 79) FAILS the P3 gate target (>= 55% GM at qty 100)**, `economics.yaml` omits a `qty_100` tier, understates Extended count (30–31 vs ~25), omits double-sided Standard PCBA premium, and understates Samtec header cost. |

**Bottom line:** Do **not** pay for EVT PCBA yet until the bounded P2 pre-order checklist below is closed (specifically cutting all-layer copper keepout under the XIAO ceramic antenna, auditing real component heights against enclosure clearances, running `JLC_LIVE=1` stock verification, and securing XIAO ESP32-C6 stock from Mouser/Seeed). No architectural redesign is required for EVT, and no regulatory item blocks internal R&D prototyping.

---

## 1. Consolidated FAIL & Gate-Blocking Items

### A. P2-EVT Pre-Order Gate Blockers (must close before paying JLCPCB / JLC3DP)

No unrecoverable electrical/mechanical `FAIL` was found, so the gate is **`CONDITIONAL-FIX`** rather than `NO-GO`. The following bounded items block `GO` for the first EVT order:

1. **[HW-R1 | Pre-Order Fix] XIAO ESP32-C6 ceramic antenna copper keepout is placement-only**
   - **Evidence:** `hardware/circuits/variants/v1/layout_main.yaml` defines `keepouts: xiao_ant {x: 21.5–23.7, y: 21–33}` for component placement only. Inspection of `hardware/releases/v1/main/main.kicad_pcb` found **6 copper trace segments on `B.Cu`/`In2.Cu`** inside that strip (e.g., `(21.5125, 24.7)` on `B.Cu`, `(23.2404, 25.04)` on `In2.Cu`) and an uncut `In1.Cu` GND pour (`0.5–73.5 × 0.5–53.5`, line 29932) directly beneath the ceramic antenna tip.
   - **Impact:** Violates Seeed XIAO ESP32-C6 all-layer copper-free antenna clearance guidance; will severely detune the default internal antenna, especially inside a metal ROGER gate cabinet. (External U.FL antenna fallback exists, but fixing the PCB pour before EVT is cheap and prevents avoidable RF waste.)
   - **Fix:** Add an all-layer copper `rule_area` / zone cutout covering `xiao_ant` (or shift `U3` so the ceramic antenna overhangs the board edge), re-route via `layout.py`, re-run DRC + `test_pinout_chirality_polarity.py` + `test_copper_spice.py`, and re-freeze `v1`.

2. **[HW-R3 + HW-R4 | Pre-Order Verification] `heights.default = 1.4 mm` masks real part heights under `U3` and on `B.Cu`**
   - **Evidence:** `hardware/circuits/variants/v1/layout_main.yaml` defaults unlisted parts to `1.4 mm`, while `main.kicad_dru:15-17` (`parts_under_raised_modules`) applies a `-100 mm` courtyard waiver under socketed `U3`. Bottom-face `SS14` SMA diodes (`D5`, `D14`, `D15`, DO-214AC) are physically `2.2–2.4 mm` tall (exceeding the `1.4 mm` assumption, though still within `back_max_height: 2.5 mm` and `mechanical/scripts/build_enclosure.py:25` `THT_DROP = 3.2 mm` — note `build_enclosure.py:5` docstring erroneously says `-2.5 mm` while code sets `-3.2 mm`).
   - **Impact:** Unlisted tall parts under `U3` or on `B.Cu` could escape automated height checks.
   - **Fix:** Replace `heights.default` reliance with explicit datasheet heights for all packages (at minimum all `D_SMA`, `C_1206`, `SOT-23`, and every part placed under `U3`'s Samtec `5.08 mm` header envelope) and verify `THT_DROP = 3.2 mm` vs tallest `B.Cu` part + solder meniscus.

3. **[HW-R7 + SC-F1 + SC-F3 + SC-F5 | Pre-Checkout Procurement Gate] Live stock, Standard double-sided PCBA, and XIAO lead time**
   - **Evidence:** `main_assembly_check.csv` has blank `Stock` cells (`JLC_LIVE=0`). `main_cpl_jlc.csv` places ~55 SMT parts on `Bottom`, mandating **JLCPCB Standard PCBA (double-sided)** (not Economic — undocumented in `docs/ordering.md`). Live checks show **Seeed XIAO ESP32-C6 (`102010636`) is 0 stock / 4-week lead time at Digi-Key** (490 pcs in stock at Mouser @ `$6.38`; Seeed direct OK), `TCA9534DWR` (`C2870609`) at 824 pcs on LCSC, and WAGO `2086-1204` (`C3309718`) at only 214 pcs at Digi-Key.
   - **Fix:** Run `jlc_parts.py` with `JLC_LIVE=1` right before upload, select **Standard PCBA (double-sided)** on JLCPCB and verify in-cart stock for `C3309626`, `C3309718`, and `C2870609`, and buy XIAO ESP32-C6 + Samtec headers + WAGO J1 immediately from Mouser / Seeed (not Digi-Key).

---

### B. P3 / P4 Commercialization Blockers (FAIL / Blocker for EU Sales — do NOT block EVT R&D order)

4. **[FIN-FAIL | P3 Gate Criterion] Direct gross margin at qty 100 fails the >= 55% P3 gate target as-is**
   - **Evidence:** `product/state.yaml` requires `>= 55% direct gross margin at qty 100`. `product/economics.yaml` omits a `qty_100` tier entirely. Re-modeled `qty_100` landed COGS is **EUR 39–42** (Finance) to **EUR 44.50** (Supply Chain), yielding **44–51% GM at EUR 79.00 ex-VAT** — **FAIL** against the 55% target.
   - **Resolution paths (either clears the gate before P3):** (a) Raise assembled SKU retail to **EUR 89–99 ex-VAT** (still below Remootio/ismartgate/ZKAccess C3-100; yields 55–58% GM at qty 100), OR (b) execute a `v2` cost-down (bare SMT `ESP32-C6-MINI-1`, consolidate ~14–20 Extended passives to JLCPCB Basic, switch enclosure to ASA / off-the-shelf IP65 + CNC plate -> ~EUR 29–31 COGS -> ~61% GM at EUR 79).

5. **[COMP-P4-1..4 | P4 EU Market Placement Blockers] EU Regulatory Dossier Not Drafted**
   - **RED 2014/53/EU (Art. 3.1a, 3.1b, 3.2):** Modular certification on Seeed XIAO ESP32-C6 does **not** transfer automatically to the final host product. Requires EN 300 328 (covering **both** internal ceramic and specified external Molex 146153 U.FL antenna EIRP), EN 301 489-1/-17, EN 62311/62479, EU DoC, and Technical Construction File.
   - **RED Delegated Regulation (EU) 2022/30 (EN 18031-1/-2 cybersecurity — mandatory since 1 Aug 2025):** Applies directly to Wi-Fi/MQTT/Web-UI access-control devices handling credentials and OTA. Needs documented conformity assessment (auth/default-cred posture, signed OTA / secure boot posture, TLS/MQTT guidance, AP-portal security).
   - **RoHS 3 (2011/65/EU) + WEEE (2012/19/EU) + GPSR (EU) 2023/988 (mandatory since Dec 2024):** Requires supplier RoHS CoCs (JLCPCB, LCSC, JLC3DP PA12/ASA, Seeed, WAGO), Lithuania WEEE producer registration (plus cross-border EU B2C scheme handling), EU Responsible Person (LT seller), batch/serial traceability marking, GPSR risk assessment, and buyer-language safety manual.
   - **Machinery Dir. 2006/42/EC / Reg. (EU) 2023/1230 (effective Jan 2027) & Trademark notices:** Add explicit statements to `docs/wiring.md` / README that (1) the gateway never replaces or bypasses gate safety interlocks (photocells, safety edges remain wired directly to B70/1DC) and relay contact welding is not a safety function, and (2) ROGER, ZKAccess, WAGO, Seeed XIAO, Home Assistant are trademarks of their respective owners with no affiliation/endorsement.

---

## 2. Consolidated RISK Items

| ID | Lens | Risk | Quantified Impact / Mitigation |
| --- | --- | --- | --- |
| **HW-R2** | Hardware | No TVS/PTC surge protection on `IN1–IN3` (`J4`, `J5`) field sense inputs (`gate_io.py:108-126`) | Only 4.4 kΩ series + BAT54S reverse clamp; 200 V IEC 61000-4-5 spike drives ~45 mA (near `EL357N` 50 mA abs-max). Recommend small TVS (`SMBJ33A`) or PTC before DVT/EMC scan; bench-test in EVT. |
| **HW-R5** | Hardware | Pure-SMD WAGO `2086-12xx` terminal blocks (`J1–J5`) have no THT mechanical anchors | Repeated field wire insertion/pull cycles stress SMD solder fillets. Monitor pad peel during EVT bench cycling. |
| **HW-R6** | Hardware | `VIN_ADC` (`100k`/`10k`) reaches ~5.3 V at `SMAJ36A` 58.1 V clamp (> GPIO0 3.6 V abs-max) | 100 kΩ limits ESD clamp current to ~20 µA (survivable, minor). |
| **SC-F2** | Supply Chain | **30 unique Extended LCSC parts** (out of 41 unique SMT parts across 45 BOM lines) | **$90 (~EUR 83)/order** feeder fees (~EUR 16.6/u @ qty 5). ~14 are passives easily consolidated to JLCPCB Basic (~EUR 39/order savings) in a future BOM cleanup; do not block EVT on it. |
| **SC-F4 / F8** | Supply Chain | `lcsc_store.yaml` has empty `substitutes: {}`; no packaging/EOL jig BOM lines | Populate alternates (Littelfuse PTC, TI `SN74LVC2G17`, Phoenix PTSM/Degson WAGO alts) and add ESD bag/box/label + EOL jig lines before pilot. |
| **COMP-P2-5** | Compliance | Firmware RSSI antenna auto-select has no U.FL hardware detect pin | Must verify in EVT that neither antenna path exceeds 20 dBm EIRP and declare exact approved antenna MPN(s) in TCF (never "any user antenna"). |
| **COMP-CRA** | Compliance | EU Cyber Resilience Act `(EU) 2024/2847` (reporting Sep 2026, main duties Dec 2027) | Networked access-control device likely qualifies as "important product"; plan SBOM, security update lifecycle, and vulnerability disclosure process early. |
| **FIN-R1..3** | Finance | `product/economics.yaml` discrepancies vs actual `v1` release files | Extended count understated (30 SMT / 31 in `jlc_reference.json` vs ~25 claimed), double-sided Standard PCBA fee omitted, bare PCB + PCBA service fee lumped into parts, Samtec `CES-107-02-G-S` headers understated (~EUR 2–5 vs EUR 2.50), JLC3DP PA12 EUR 14 is optimistic for qty 5 (ASA EUR 7–10 more realistic), and accredited EMC lab (+EUR 3,500) pushes break-even from ~60–65 units to ~190–210 units. |

---

## 3. Consolidated PASS Evidence

### Automated Verification Suites (executed fresh in Docker containers, 2026-12-03)

| Suite | Container & Command | Result |
| --- | --- | --- |
| Hardware EDA tests (pinout chirality/polarity, copper-ngspice, hardware checks, placer orientation) | `docker compose --profile hardware run --rm -T -e JLC_LIVE=0 eda "python3 -m pytest hardware/tests -v -p no:cacheprovider"` | **13/13 PASS** (0 `xfail`, 0 `skip`) |
| Fresh KiCad 10 DRC on frozen release PCB | `kicad-cli pcb drc --severity-all` on `hardware/releases/v1/main/main.kicad_pcb` | **0 errors, 0 unconnected, 0 exclusions** (119 `lib_footprint_issues` metadata warnings; exact match to `drc.json`; release PCB byte-identical to `hardware/layout/v1/main/main.kicad_pcb`) |
| `pcbnew` connectivity check | `GetUnconnectedCount()` in `eda` container | **0 unrouted connections** |
| Mechanical CAD tests | `docker compose --profile hardware run --rm -T cad "python3 -m pytest mechanical/tests -v -p no:cacheprovider"` | **2/2 PASS** (watertight single-solid base & lid, 78.8 × 58.8 × 27.7 mm ≤ 80 × 60 × 29.5 mm, print plate ≥ 6 mm spacing) |
| Firmware native + ASan/UBSan Unity tests | `docker compose --profile lint run --rm -T cpp-lint "pio test -d firmware -e native && pio test -d firmware -e native_sanitized"` | **9/9 + 9/9 PASS** |
| Python lint | `docker compose --profile lint run --rm -T lint check .` | **PASS** |
| Release packager tests | `python3 -m unittest discover -s tests -v` | **PASS** |

### Circuit, Firmware & Legal PASS Summary

- **Power architecture (`power_24v.py`):** Dual `TPS54360DDAR` bucks verified (5.004 V & 12.0 V exact FB dividers; UVLO ~8.6 V; 210 ns min on-time @ 32 V / 743 kHz > 135 ns; `Isat` 3.96 A / 3.3 A; `SMAJ36A` `V_C = 58.1 V < 65 V` abs-max; `F1` 1.1 A PTC + `SS36` reverse blocking).
- **XIAO USB-C vs 24 V backfeed (`mcu_xiao.py`):** `D5` (`SS14`) blocks USB host backfeed (`+5V` rail drops to ~4.7 V < VBUS 5 V) and prevents USB from powering board peripherals.
- **ESP32-C6 strapping/USB pins (`mcu_xiao.py`, `Board.hpp`):** Used GPIOs `{0, 1, 2, 18, 20, 21, 22, 23}` avoid all C6 strapping pins (`4, 5, 8, 9, 15`) and USB D± (`12, 13`), enforced via `static_assert`.
- **TCA9534 boot safety (`gate_io.py`, `wiegand_io.py`):** Address `0x20` matches `Board.hpp:39`; POR all-input state + 10 kΩ pull-downs on relay and Wiegand LED/BEEP BJT bases prevent boot chatter; bit map `P0–P6` matches firmware.
- **Wiegand, Opto inputs, Relays, WS2812B:** `SN74LVC2G17` 5.5 V-tolerant @ 3.3 V with `10k` pull-ups / `330R` / `BAT54S` + fused/TVS-clamped 12 V reader output; `EL357N` CTR rank C (200–600%) has >7× collector current margin at 12–24 V; `G6S-2F DC5` paralleled DPDT poles + `SS14` flyback safely drive SELV dry-contact gate inputs; `74AHCT1G125` shifts 3.3 V → 5 V for `WS2812B-MINI-V3J`.
- **OSS Licensing (`LICENSE.md`, `dependencies.lock`):** Clean split — MIT (firmware/docker/docs) + CERN-OHL-P-2.0 (permissive hardware/mechanical, no share-alike trap); all firmware deps are MIT/Apache-2.0/BSD with zero GPL/AGPL contamination. (Add Apache-2.0 `NOTICES` file before commercial sale.)

---

## 4. Reconciled COGS, Gross Margin & Break-Even Table

*Note: Independent estimates from `supply-chain-buyer` and `finance-gtm-analyst` are preserved side-by-side without smoothing over differences (main variance at qty 100/500 is how early the bare `ESP32-C6-MINI-1` SMT migration & off-the-shelf enclosure savings land).*

| Tier | `economics.yaml` (Prior Est.) | Supply Chain Est. (EUR/u) | Finance Est. (EUR/u) | GM % @ EUR 79 ex-VAT (Corrected) | GM % @ EUR 89 ex-VAT (Recommended) | Net Contrib./u @ EUR 79 (after 8% fees, 4% RMA, ~EUR 5 ship) |
| --- | --- | --- | --- | --- | --- | --- |
| **qty 5 (EVT)** | EUR 86.00 (−8.9%) | **EUR 89.00** | **EUR 88–92** | **−12% to −16%** (R&D) | — | ≈ −EUR 25 (R&D) |
| **qty 25 (Pilot)** | EUR 57.00 (27.8%) | **EUR 57.50** | **EUR 59–62** | **21% to 27%** | 30% to 35% | ≈ EUR 5–8 (7–10%) |
| **qty 50** | EUR 47.00 (40.5%) | *~EUR 50* | **EUR 49–52** | **34% to 38%** | 42% to 45% | ≈ EUR 13–15 (17–19%) |
| **qty 100 (P3 Gate)** | *Missing* | **EUR 44.50** | **EUR 39–42** | **44% to 51% (FAIL < 55%)** | **50% to 56%** | ≈ EUR 24–27 (31–34%) |
| **qty 500** | EUR 24.00 (69.6%) | **EUR 33.60*** | **EUR 25–27*** | **57% to 68%** | 62% to 72% | ≈ EUR 38–41 (49–52%) |

*\*Qty-500 figures assume `v2` migration to bare SMT `ESP32-C6-MINI-1` + Extended→Basic consolidation + lower-cost enclosure. Without that migration, Supply Chain estimates qty-500 COGS remains ~EUR 44/unit.*

- **EVT Cash Outlay (qty 5–10):** **EUR 480–550** all-in (JLCPCB Standard double-sided PCBA + $90 Extended feeders + JLC3DP PA12/ASA + Mouser/Seeed hand-fit parts + freight).
- **Break-Even Volume (at qty-100 contribution):**
  - Light NRE (~EUR 1,600: EVT/DVT + pre-compliance scan + EOL jig + LT WEEE): **~60–65 units**.
  - Full EU Compliance NRE (~EUR 5,100–6,000 incl. accredited RED/EMC lab + EN 18031 gap work): **~190–210 units** at EUR 79 (drops to **~140–160 units** at EUR 89–95 ex-VAT).
- **Competitive Pricing Benchmark (EU):** Shelly Plus Uni (EUR 17–18, no Wiegand/opto/access), Meross/Ratgdo (EUR 35–50, single garage relay), Remootio 3 (EUR 105–135 incl. VAT, cloud, no Wiegand), ismartgate LITE (EUR 99 ex-VAT / EUR 119–135 incl., no Wiegand), ZKAccess C3-100 (EUR 105–133 ex-VAT, no Wi-Fi/MQTT/HA, legacy desktop UI). Retail headroom exists at **EUR 89–99 ex-VAT** for assembled units.

---

## 5. Minimal Fix Checklist to Reach `GO`

### To reach **`GO`** for P2 EVT Order (5–10 units, est. EUR 480–550)
- [ ] **HW-1 (`R1`):** Add all-layer copper keepout (`rule_area` / zone cutout) across `xiao_ant` (`x: 21.5–23.7, y: 21–33`) or shift `U3` so the ceramic antenna overhangs board copper; re-route via `layout.py`, re-verify DRC=0 / 0 unrouted / `hardware/tests` (13/13), and refresh `hardware/releases/v1/`.
- [ ] **HW-2 (`R3/R4`):** Replace `heights.default = 1.4` reliance in `layout_main.yaml` with explicit datasheet heights (all `D_SMA`, `C_1206`, `SOT-23`, and all parts under `U3`'s `5.08 mm` socket clearance) and fix the stale `-2.5 mm` docstring in `mechanical/scripts/build_enclosure.py:5` (`THT_DROP = 3.2 mm`).
- [ ] **SC-1 (`R7/F1/F5`):** Run `jlc_parts.py` with `JLC_LIVE=1`; document **JLCPCB Standard PCBA (double-sided)** in `docs/ordering.md`; confirm live in-cart stock for `C3309626`, `C3309718`, and `C2870609` before checkout.
- [ ] **SC-2 (`F3`):** Order 5–8× Seeed XIAO ESP32-C6 (`102010636`) + Samtec `CES-107-02-G-S` + WAGO `2086-1202` from **Mouser / Seeed direct** (avoid Digi-Key 4-wk backorder).
- [ ] **FIN-1:** Refresh `product/economics.yaml` with actual Extended count (30 unique SMT), Standard double-sided PCBA fee, separate PCB/service line, and explicit `qty_100` tier.

### Deferred to P3 / P4 (Do NOT block EVT order; required before commercial EU sales)
- [ ] Add TVS/PTC surge protection on `IN1–IN3` (`HW-R2`) if bench/pre-compliance surge tests warrant it.
- [ ] Decide P3 margin path (`>= 55% GM @ qty 100`): raise assembled retail to **EUR 89–99 ex-VAT** and/or run `/hardware-product-os:bom-cost-down` (`v2` bare `ESP32-C6-MINI-1` + Basic passive consolidation + enclosure cost-down).
- [ ] Run `/hardware-product-os:compliance-dossier`: draft EU DoC + TCF, EN 300 328 (both antenna configs), EN 301 489-1/-17, **EN 18031-1/-2** cyber conformity assessment, RoHS CoCs, LT WEEE registration, GPSR labeling/Responsible Person, Apache-2.0 `NOTICES`, Machinery safety-interlock non-bypass disclaimer, and third-party trademark disclaimer.

---

## 6. Explicit Physical-Bench-Only Verification List

Digital-twin tests, DRC, and SPICE **cannot** prove the following; all must be measured on physical EVT boards and logged under `bench/results/`:

1. **RF / Wi-Fi Link Budget Inside Metal Gate Box:** Real RSSI, packet loss, and EIRP compliance for onboard ceramic antenna (post-R1 copper cutout) vs external Molex 146153 U.FL antenna, plus firmware RSSI auto-select hysteresis inside the actual ROGER BH30 housing.
2. **Real ROGER BH30/610/HS (`B70/1DC`) Integration:** 24 V accessory rail (`27/28`) brownout/UVLO behavior during motor start/stall; relay switching of `AP`/`CH`/`PP`/`PED`/`ORO` (`21–26`); `+SC` (`8–9`) 0 V / pulsing / 24 V decode timing; `COR` (`6–7`) dry-contact state decoding.
3. **Real Wiegand Reader Interop & Outdoor Cable Immunity:** 26/34/37/58-bit + keypad decode on long outdoor cable runs, 12 V reader rail PTC trip/recovery on short circuit, open-drain `LED`/`BEEP` polarity, and ESD/surge survivability on Wiegand and `IN1–IN3` opto lines.
4. **Power Rails, Ripple & Thermals:** `TPS54360` 5 V & 12 V regulation, switching ripple, and package/inductor temperature rise across `9 V` and `32 V` corners under worst-case load (Wi-Fi TX + both relay coils + max reader current + LEDs).
5. **Simultaneous USB-C + 24 V Power:** Verify clean USB-C enumeration/flashing while 24 V input is live with zero backfeed into the USB host.
6. **Physical Mechanical & Assembly Fit:** Real insertion path of PCB + socketed XIAO on `5.08 mm` Samtec headers vs tallest under-module part, `B.Cu` SMA diode clearance to base floor, U.FL coax bend radius through `ANT` slot, USB-C plug clearance, C-spring restart button actuation feel, LED light transmission through `0.4 mm` lid skins, and WAGO 2086 SMD solder-pad peel resistance under repeated wire insertion/pull cycles.
