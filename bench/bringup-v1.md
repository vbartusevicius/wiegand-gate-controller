# EVT Bring-Up & Physical Validation Plan — Wiegand Gate Controller (`v1`)

Generated: 2026-12-03. Scope: first 5–10 EVT boards (`hardware/releases/v1/main/`) + JLC3DP enclosure + Seeed XIAO ESP32-C6 (`Board.hpp`).
All measured results must be logged under `bench/results/<YYYY-MM-DD>-<test>/` (raw data + manifest + PASS/FAIL summary) before advancing `P2_EVT_PROTO` in `product/state.yaml`.

## Equipment Required
- Bench DC PSU with adjustable current limit (`0–32 V`, `0–1 A`)
- Digital multimeter (DMM) + oscilloscope (`>= 50 MHz`, 2-ch)
- USB-C cable (data-capable) + host machine (`HOST_OK=1` allowed for USB serial/esptool on macOS)
- 12 V Wiegand keypad/RFID reader (26-bit or 34-bit test fobs)
- ROGER `BH30/610/HS` (`B70/1DC` controller) or bench dry-contact/24 V pulse simulator
- Molex `1461530200` (`200 mm`) external 2.4 GHz U.FL antenna

---

## Stage 0 — Unpowered Inspection & Resistance Checks (BEFORE Power)

| Step | Check | Pass Criterion | Action on Fail |
| --- | --- | --- | --- |
| 0.1 | Visual inspection (Top) | Verify polarity marks on `D1` (`SMAJ36A`), `D2`/`D3`/`D9` (`SS36`), `D5`/`D14`/`D15` (`SS14`), `D6`/`D7` (`WS2812B`), `D8` (`SMAJ15A`), `U1`/`U2` (`TPS54360`), `U4` (`TCA9534`), `U8–U10` (`EL357N`), `K1`/`K2` (`G6S-2F`), and screw-terminal `J1–J5` orientation (wire entries face the board edge) | Do NOT power; log photo & rework |
| 0.2 | Hand-soldered parts | Solder the seven screw terminals `J1–J5` (KF350-3.5 / LXW128V-3.50) and `2x` Samtec `CES-107-01-G-S` or `-02-G-S` sockets onto `U3` (keep XIAO **unplugged** for Stage 1A). Prepare the XIAO as in `docs/ordering.md`, "XIAO versions" | No solder bridges on adjacent pins; tails `<= 2.5 mm` under the board; XIAO header pins `2.7–4.0 mm` below the plastic; header plastic sits flat on the sockets |
| 0.3 | Rail-to-GND ohmmeter checks (XIAO unplugged) | `VIN_RAW` (`J1.1`), `+12V_READER`, `+5V`, `+3V3` to `GND` all `> 1 kΩ` (after cap charge) | Locate short before powering |
| 0.4 | Mechanical fit dry-run | Check XIAO `U3` header solder tails on `B.Cu` (`0` bottom SMT parts) clear base floor (`THT_DROP = 3.2 mm`); check board drops cleanly onto corner ledges and lid closes with `4x M3x20` | Log caliper deltas vs `build_enclosure.py` |

---

## Stage 1 — Current-Limited Power-Up

### 1A. Baseboard Only (XIAO Unplugged)
Set bench PSU to **`24.0 V`**, current limit **`I_lim = 100 mA`**. Connect to `J1` (`GND`, `VIN+`).

| Measurement | Expected Window | Safety Limit |
| --- | --- | --- |
| Quiescent input current @ 24 V (no reader/XIAO) | `5–25 mA` | Abort immediately if `> 80 mA` |
| `+5V` rail (U1 `TPS54360`) | `4.90–5.15 V` (`5.04 V` nominal, `27k/5k1` FB) | `<= 5.25 V` |
| `+12V_READER` rail (U2 `TPS54360`, `J2A`) | `11.85–12.45 V` (`12.19 V` nominal, `47k/3k3` FB) | `<= 12.6 V` |
| `VIN_ADC` divider node (`U3` `D0/GPIO0` pad) | `2.10–2.25 V` at `24.0 V` (`11:1` ratio) | `<= 3.30 V` |
| Sweep input `32.0 V -> 7.0 V` and back | `+5V` stays in regulation down to shutdown at `~8 V` and restarts at `8.6–9.5 V` (log both); `+12V_READER` regulates from `13.5 V` up | Zero oscillation on scope |
| Load step, supply limit raised to `500 mA`: `+12V_READER` `50 -> 500 mA` and `+5V` `50 -> 500 mA` at `24 V` | Settles without ringing (checks the 10 kΩ compensation) | Overshoot `<= 5 %` |
| Reverse-polarity test (`-24 V` with `I_lim = 50 mA`, `1 s`) | `0 mA` draw (`D2` `SS36` blocks); `+5V`/`+12V` stay `0 V` | Abort if any current flows |

### 1B. Flash XIAO & Populate Board
1. Power down baseboard. Flash XIAO ESP32-C6 standalone over USB-C (`HOST_OK=1 esptool.py --chip esp32c6 write_flash 0x0 firmware/build/release/usb-flash-firmware.bin`).
2. Verify USB-C backfeed protection (`D5` `SS14`): plug XIAO into baseboard, connect USB-C ONLY (no 24 V) -> confirm `+5V` baseboard rail does NOT power relays/12 V buck, and with both 24 V + USB-C connected confirm no current feeds back into USB VBUS.
3. Power baseboard at **`24.0 V`**, **`I_lim = 350 mA`** with XIAO seated. Confirm clean boot, `+3V3` rail `3.23–3.37 V`, and `WS2812B` status LEDs (`D6`/`D7`) illuminate with correct RGB order.

---

## Stage 2 — Functional Peripheral & I/O Validation

| Test ID | Subsystem | Procedure | Pass Criterion |
| --- | --- | --- | --- |
| `EVT-I2C` | `TCA9534` (`0x20`) | Verify boot log detects `0x20` at `400 kHz`; confirm relays & Wiegand LED/BEEP do NOT chatter during power-on/reset | Clean init, zero relay glitch on scope |
| `EVT-RLY` | Relays `K1`/`K2` (`J3A`/`J3B`) | Toggle Relay 1 & Relay 2 via Web UI & MQTT (`10x` cycles); measure contact resistance and coil flyback spike across `D14`/`D15` | `R_on < 0.2 Ω`, flyback clamped `< 5.8 V`, `<= 30 V DC / 0.5 A` SELV load |
| `EVT-WG` | Wiegand Reader (`J2A`/`J2B`) | Connect 12 V reader; scan 26-bit & 34-bit cards + PIN keypad; capture `D0`/`D1` at `U6` (`SN74LVC2G17`) output; toggle `WG_LED` & `WG_BEEP` | 100% card/PIN decode across 20 scans; `3.3 V` clean logic edges; open-drain LED/BEEP works |
| `EVT-OPT` | Opto Inputs `IN1–IN3` (`J4`/`J5`) | Test (a) dry-contact closure and (b) `12 V` and `24 V` DC active signal + `1 Hz` blinking pulse (simulating B70/1DC `+SC`) | Crisp `TCA9534` `/INT` (`GPIO18`) interrupts; no false triggers |
| `EVT-BTN` | `SW1` (`GPIO1`) | With the lid on, press the `RST` button with a finger and feel it click, also at the edge of the pad; press it slowly 50 times and confirm that it always springs back (a stuck lever counts as a 10 s hold: factory reset); verify short tap / AP setup / factory reset timings match firmware | Clean debounce, expected state transitions |
| `EVT-TERM` | Screw terminal strength | Clamp and release `0.25 mm²` and `0.75 mm²` wire (at most `0.2 N·m`) `10x` in each terminal type (`KF350-3.5-2P`, `KF350-3.5-3P`, `LXW128V-3.50-4P`), then pull each wire by hand | Wire stays clamped; no cracked solder joints or moving terminals under magnification |

---

## Stage 3 — RF Antenna & ROGER `B70/1DC` Real-World Integration

1. **Antenna Comparison (`HW-R1` & `COMP-P2-5`):**
   - Measure Wi-Fi RSSI (dBm) and packet loss at 10 m and 25 m from AP in two configurations: (a) internal XIAO ceramic antenna (after all-layer copper keepout fix), and (b) external Molex `1461530200` U.FL flex antenna routed through the `ANT` slot outside a closed metal gate cabinet.
   - Verify firmware auto-antenna selection (`GPIO3`/`GPIO14`) picks the stronger path and confirm TX power stays within EU `20 dBm` EIRP limit (`wifi_max_tx_power_quarter_dbm` audit).
2. **ROGER `BH30/610/HS` (`B70/1DC`) Live Bench/Gate Test:**
   - Terminal numbers here are those of `docs/wiring.md`; go by the printed names and measure `24 V` between `+24V` and `COM` first.
   - Power from `27 (+24V)` – `28 (COM)` (confirm `<= 2 W` steady draw without a reader; with reader and photocells the output must stay below `10 W` / `400 mA`).
   - Wire `K1` to `25 (PP)` – `21 (COM)` (or `K1`/`K2` to `23 (AP)` / `24 (CH)`).
   - Wire `IN1` to `8 (+SC)` – `9 (COM)` and verify Closed (`0 V`), Moving (pulsing `24 V`), and Open (steady `24 V`) state transitions in Web UI + Home Assistant `cover` entity.
   - Confirm all existing B70 safety photocells and safety edges remain wired directly to B70/1DC and still halt gate motion independently of the gateway.
3. **24 h Thermal & Stability Soak:**
   - Closed enclosure at `24 V` (and `30 V` worst case) with reader powered and continuous Wi-Fi + MQTT telemetry; record case/regulator temperatures (`TPS54360`, XIAO, `G6S-2F` coils < `70 °C` at `25 °C` ambient) and zero watchdog reboots.

## Logging Evidence
Commit captured CSVs, scope screenshots, serial logs, and pass/fail summary under:
`bench/results/<YYYY-MM-DD>-evt-v1/{manifest.yaml, summary.md, ...}`
and run `/hardware-product-os:bench-bringup ingest bench/results/<YYYY-MM-DD>-evt-v1`.
