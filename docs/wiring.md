# Wiring & ROGER BH30/610/HS (`B70/1DC`) Guide

> **Safety & Machinery Interlock Notice:** Disconnect mains power from the gate controller before wiring. All gateway terminals (`J1`–`J5`) are SELV/low-voltage (`<= 32 V DC` supply; dry-contact relays rated **`<= 30 V DC / 0.5 A` SELV only**) — never connect AC mains or hazardous voltages to any terminal. This gateway provides convenience access triggering only and is **not a safety component** under Machinery Directive 2006/42/EC / Regulation (EU) 2023/1230: **never bypass, interrupt, or replace gate photocells, safety edges, force limiters, or emergency-stop circuits** (all safety interlocks must remain wired directly to the `B70/1DC` or host gate controller, and relay contact welding is not a safety function).

## Board Terminal Pinout (`v1`)

All field terminals are hand-fitted vertical **3.5 mm pitch THT screw terminals** (`300 V / 10 A`): `KF350-3.5-2P` on `J1`, `KF350-3.5-3P` on `J2A/J2B/J3A/J3B`, and `LXW128V-3.50-4P` on `J4/J5` (`0.5–1.5 mm²` typical wire range; check the terminal datasheet for the exact wire preparation).

### Bottom Edge (`-Y`)

| Box Label | Terminal | Pin | PCB Label | Function |
| :--- | :--- | :--- | :--- | :--- |
| `PWR` | `J1` (2P) | 1 | `VIN+` (`V+`) | 24 V DC nominal supply input (9–32 V hardware envelope; see power-budget note below; 1.1 A PTC fused + reverse-polarity protected) |
| `PWR` | `J1` (2P) | 2 | `GND` | Supply ground |
| `WIEGAND` | `J2A` (3P) | 1 | `12V` | +12 V DC reader supply (1.1 A PTC fused, TVS clamped) |
| `WIEGAND` | `J2A` (3P) | 2 | `GND` | Reader ground |
| `WIEGAND` | `J2A` (3P) | 3 | `D0` | Wiegand Data 0 (5 V pull-up, Schmitt buffered) |
| `WIEGAND` | `J2B` (3P) | 1 | `D1` | Wiegand Data 1 (5 V pull-up, Schmitt buffered) |
| `WIEGAND` | `J2B` (3P) | 2 | `LED` | Reader LED control (open-drain to GND, active-low default) |
| `WIEGAND` | `J2B` (3P) | 3 | `BEEP` | Reader Buzzer control (open-drain to GND, active-low default) |

### Top Edge (`+Y`)

| Box Label | Terminal | Pin | PCB Label | Function |
| :--- | :--- | :--- | :--- | :--- |
| `RELAY 1` | `J3A` (3P) | 1 | `R1C` (`COM`) | Relay 1 Common (potential-free dry contact, 0.5 A / 30 V DC max) |
| `RELAY 1` | `J3A` (3P) | 2 | `R1O` (`NO`) | Relay 1 Normally Open (`R1_NO`) |
| `RELAY 1` | `J3A` (3P) | 3 | `R1X` (`NC`) | Relay 1 Normally Closed (`R1_NC`) |
| `RELAY 2` | `J3B` (3P) | 1 | `R2C` (`COM`) | Relay 2 Common (potential-free dry contact, 0.5 A / 30 V DC max) |
| `RELAY 2` | `J3B` (3P) | 2 | `R2O` (`NO`) | Relay 2 Normally Open (`R2_NO`) |
| `RELAY 2` | `J3B` (3P) | 3 | `R2X` (`NC`) | Relay 2 Normally Closed (`R2_NC`) |
| `SENSORS` | `J4` (4P) | 1 | `IN1+` | Opto Input 1 anode (`+`, 5–24 V DC active or via `+12` pull-up) |
| `SENSORS` | `J4` (4P) | 2 | `IN1-` | Opto Input 1 cathode (`-`) |
| `SENSORS` | `J4` (4P) | 3 | `IN2+` | Opto Input 2 anode (`+`) |
| `SENSORS` | `J4` (4P) | 4 | `IN2-` | Opto Input 2 cathode (`-`) |
| `EXIT / 12V` | `J5` (4P) | 1 | `IN3+` | Opto Input 3 anode (`+`, default REX / exit / pedestrian input) |
| `EXIT / 12V` | `J5` (4P) | 2 | `IN3-` | Opto Input 3 cathode (`-`) |
| `EXIT / 12V` | `J5` (4P) | 3 | `+12` (`+12V`) | +12 V DC auxiliary wetting supply (shared with fused `+12V_RDR_OUT`) |
| `EXIT / 12V` | `J5` (4P) | 4 | `GND` | Auxiliary ground |

## Input Voltage & 12 V Reader Power Budget

Use a **`24 V` nominal SELV supply** (the ROGER `B70/1DC` accessory output is ideal). The protection and buck converters tolerate `9–32 V`, but that is not the full-load operating range:

- The `+12V_RDR` buck runs at about `610 kHz`; with the TPS54360 minimum off-time its practical maximum duty cycle is about `92%`, so `12 V / 0.92 = 13.0 V` before switch, inductor, fuse and copper losses. Allow approximately **`>= 13.5 V` input** for a regulated 12 V reader output.
- Both the input and reader output use `1.1 A` PTCs. A heavily loaded reader output can draw about `12 V × 1.1 A = 13.2 W`; after buck inefficiency plus the 5 V logic/relay loads, the input PTC's `1.1 A` limit makes the full load margin input-voltage dependent. In round numbers the input fuse can supply only `9.9 W` at `9 V`, `14.9 W` at `13.5 V`, `19.8 W` at `18 V`, and `26.4 W` at `24 V` before losses.

- Heat lowers what a PTC carries (Littelfuse 2920L110/60): `1.10 A` at 20 °C, `0.91 A` at 40 °C, `0.73 A` at 60 °C. In a gate box in the sun, plan for at most `0.7 A` on the 12 V output.

Therefore: **`24 V nominal; 9–13 V input: logic and relays only`** (the 12 V reader/aux output may be absent or current-limited). Do not power a reader, or use `J5.3 (+12)` as a wetting supply for power-hungry external devices, below approximately `13.5–18 V` depending on load; use the 24 V nominal input for the rated full load.

## ROGER BH30/610/HS (`B70/1DC`) Wiring

### Recommended Mode: `gate_dual` + `roger_b70`

| Gateway Terminal | ROGER `B70/1DC` Terminal | Notes |
| :--- | :--- | :--- |
| `J1.1 (VIN+)` | `27 (+24V)` | 24 V DC accessory output (F2 2 A protected) |
| `J1.2 (GND)` | `28 (COM)` | Accessory ground |
| `J3A.1 (R1C)` | `21 (COM)` | Common reference for control inputs |
| `J3A.2 (R1O)` | `23 (AP)` | Open command (or `25 (PP)` in `gate_pulse` mode) |
| `J3B.1 (R2C)` | `21 (COM)` | Bridge from `J3A.1` (`21 COM`) |
| `J3B.2 (R2O)` | `24 (CH)` | Close command (or `26 (PED)` in `gate_pulse` mode) |
| `J4.1 (IN1+)` | `8 (+SC)` | 24 V gate indicator: 0 V = closed, blinking = moving, 24 V = open |
| `J4.2 (IN1-)` | `9 (COM)` | `+SC` return |
| `J4.3 (IN2+)` | `J5.3 (+12)` | Wetting voltage for optional `COR` dry contact |
| `J4.4 (IN2-)` | `6 (COR)` | Optional Management System confirm; bridge `7 (COR)` -> `J5.4 (GND)` |

- **B70/1DC parameters:** Ensure standby/low-power mode does not turn off `+SC`, and `+SC` is configured as Gate Open Indicator rather than photocell test. To use `COR` on `IN2`, set `B70/1DC` `par. 20 != 00`.

## Dry-Contact Switches (Reed, Dual Limits, REX Button)

Because `IN1`–`IN3` are isolated `EL357N` optocoupler inputs (`4.4 kΩ` series resistance), dry contacts simply switch `+12V` from `J5.3 (+12)` into `INx+` with `INx-` tied to `J5.4 (GND)` (or switch the ground side with `INx+` tied to `+12` and `INx-` switched to `GND`):

- **Single reed (`single_reed`)**: `J5.3 (+12)` -> reed switch -> `J4.1 (IN1+)`, and `J4.2 (IN1-)` -> `J5.4 (GND)`.
- **Dual limit switches (`dual_limit`)**: Closed limit on `IN1`, Open limit on `IN2`, wired the same way.
- **REX / Exit / Pedestrian button (`IN3`)**: `J5.3 (+12)` -> N.O. pushbutton -> `J5.1 (IN3+)`, and `J5.2 (IN3-)` -> `J5.4 (GND)`.

## XIAO ESP32-C6 & Antenna Setup

- **Optional external antenna (`ANT` slot on `+X` wall):** For installations inside a metal gate cabinet, connect the adhesive **Molex `1461530100`** (`100 mm`) or **`1461530200`** (`200 mm`) U.FL flex antenna to the XIAO ESP32-C6 U.FL jack, route its `1.13 mm` coax out through the **`ANT`** notch on the right wall, and stick it onto a non-metallic surface outside the cabinet.
- **Automatic antenna selection:** Because the XIAO ESP32-C6 U.FL socket has no electrical presence-detect pin, firmware defaults to **Auto** mode — during Wi-Fi connection it compares scan RSSI between the internal ceramic antenna (`GPIO14=LOW`) and the external U.FL port (`GPIO14=HIGH`) and picks the stronger path (configurable in **Network -> Wi-Fi Connection**).
- **USB-C flashing (`-X` wall cutout):** `D5` blocks USB-C 5 V from back-feeding the 5 V rail, so USB-C flashing is safe while disconnected or powered. Avoid plugging USB-C into an ungrounded laptop while the gate controller is live if earth-loop currents are possible.
- **Restart / Recovery button (`SW1`):**
  - Short tap: Restart ESP32-C6
  - Hold 5 s: Launch Wi-Fi AP setup portal (`Wiegand-Gate-Controller-XXXX`)
  - Hold 10 s: Factory reset stored config & users

---

## Trademark Disclaimer

**ROGER** (`BH30/610/HS`, `B70/1DC`), **ZKAccess** (`C3-100`), **Seeed Studio** (`XIAO`), and **Home Assistant** are trademarks or registered trademarks of their respective owners. This project is an independent, compatible access-control gateway with no affiliation with, sponsorship by, or endorsement from any of those trademark holders.
