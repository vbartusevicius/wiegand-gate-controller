# Gate review: Wiegand Gate Controller v1, 5 EVT boards, 2026-12-28

**Verdict: GO for the 5 boards after the placement preview; enclosure: print one first**

Five independent read-only reviews ran on commit `6eb864f`. Their blocking findings were fixed, and the hardware auditor checked the fixes again on `5f19ec4`.

| Board | Parts & rotation | Schematic rules | Board = design | 3D & heights | Placed before routing | Result |
| --- | --- | --- | --- | --- | --- | --- |
| main | PASS (111/111) | PASS | PASS | PASS | PASS | **PASS** |

`check_project.py --live`, 2026-12-28. No part is `NOT CHECKED`. Live stock covers every line (`product/orders/stock-2026-12-28.csv`).

## FAIL items, all fixed

| Finding | Found by | Fix |
| --- | --- | --- |
| Buck compensation `R15`/`R25` 68 kΩ was about 5 times too large. The stability test passed because it used wrong amplifier gains | Hardware | 10 kΩ. Test uses TI's 350 µA/V and 12 A/V: 68 kΩ fails it. 10 kΩ gives 81–91° phase margin at 100 % and 25 % of the marked output capacitance |
| `D6`/`D7` V3J needed a board cut-out; `F1`/`F2` had no datasheet for the claimed part | Before the review | WS2812B-MINI-V6 and Littelfuse 2920L110/60MR |
| Economic assembly refuses `C52941386` | Supply, finance | Order Standard, top side |
| M3x12 screws ended 10 mm short of the nuts; nut pocket too tight | Enclosure | M3x20, seat 7.5 mm deep, 5.8 mm pocket, tested on the exported parts |
| USB-C opening too low and too small | Hardware, enclosure | 13.5 mm wide, z = 8.2–16.8 mm |
| Cost of 5 units too low (EUR 75) | Finance | EUR 101 per unit, EUR 400–520 cash (est.) |

Also fixed: reset switch could be held down by the lid; board tipped under a screwdriver; relay contacts limited to 0.5 A (0.35 mm tracks); LED timing; Wi-Fi power 16.5 dBm; voltage marking on the lid; part-data credit; bring-up pin error.

## RISK, accepted for prototypes

- Buck layout is loose: input capacitors 11–13 mm from the ICs, 5 V output capacitors 54–58 mm from `L1`. Measure ripple and switching first.
- Surge margin is thin: SMAJ36A clamps at up to 58.1 V, `SS36` is rated 60 V.
- 12 V output needs about 13.5 V input. The 5 V rail may need up to 9.5 V to start.
- The setup Wi-Fi and the Web UI have no login. Isolated network only until fixed.
- `LXW128V` has no datasheet: dry-fit before soldering.
- Reset button: in the worst case of tolerances and board play the lid could still touch the switch. Check the click on the first print.
- Height of the XIAO on its sockets is taken from drawings and Seeed's 3D model, not measured.
- Margin at EUR 89 is negative at 5 units and needs a price or cost change before selling (`MARGIN_RISK`).

## Before paying

1. JLCPCB placement preview: **PASS**, 2026-12-28. All 37 lines matched. The pin-1 or cathode mark of all 31 polarised parts (D, Q, K, U) is nearest to pad 1 of `main.kicad_pcb`. On `D6`/`D7` the white dot is pin 1 (VDD) and the notch is pin 3 (ground), as in the Worldsemi datasheet p. 2.
2. XIAO `102010636` and Samtec sockets in stock somewhere: open (none confirmed in the EU on 2026-12-28).
3. Battery bay of the BH30: not measured, probably too narrow (see below). The owner accepted this on 2026-12-28 and keeps the board as it is.

## Battery bay of the BH30, from Roger's drawing

Source: Roger B71/BC manual, figure 5 (B70/1DC motor). No dimensions are printed. The two 12 V 1.2 Ah batteries in it measure 97 x 42 x 52 mm, the usual size of that battery, so the drawing is to scale. Sizes below are read from it (est., a few mm uncertain).

| Direction | Room (est.) | This product | Result |
| --- | --- | --- | --- |
| Length | about 200 mm | 108.8 mm | Fits |
| Height | at least 43 mm | 28.3 mm | Fits |
| Width, battery pocket (rib to rear wall) | about 56 mm | 64.8 mm | Does not fit |
| Width, whole tray without charger and batteries | about 62-72 mm | 64.8 mm plus wires on both long sides | Probably does not fit |

The terminals face the two long sides, so the wires need extra width where the tray is narrowest.

## After the prototypes

Loop response and load steps, ripple, surge, short circuit, thermal soak, relay contacts at 0.5 A, Wi-Fi in a metal box, long reader cables, live gate, terminal and enclosure fit. Before sale: RED, EN 18031, EMC, RoHS, WEEE, GPSR, Machinery Regulation (applies from 2027-01-20), Cyber Resilience Act.

## Reviewer verdicts on `6eb864f`

Hardware `CONDITIONAL-FIX`, supply `CONDITIONAL-FIX`, enclosure `CONDITIONAL_FIX`, compliance `GO`, finance `VIABLE` for prototypes and `MARGIN_RISK` for sales. Second hardware check on `5f19ec4`: boards `GO` after the placement preview, enclosure `CONDITIONAL` (print one, check the reset-button gap, USB plug and battery bay).
