<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme-banner-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/readme-banner-light.svg">
    <img alt="Wiegand Gate Controller — ESP32-C6 access-control gateway for gates, doors and Home Assistant" src="docs/assets/readme-banner-light.svg" width="840">
  </picture>
</p>

<p align="center">
  <strong>Turn any 12 V Wiegand card/keypad reader into a standalone, Home Assistant–ready gate &amp; door controller.</strong>
</p>

<p align="center">
  <a href="https://github.com/vbartusevicius/wiegand-gate-controller/actions/workflows/ci.yml"><img src="https://github.com/vbartusevicius/wiegand-gate-controller/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
  <img src="https://img.shields.io/badge/Stage-P2%20EVT%20Ready-d97706" alt="Stage: P2 EVT Ready">
  <img src="https://img.shields.io/badge/PCB-1--Sided%2088x60mm%204L-2ea043" alt="Single-sided 88x60mm 4-layer PCB">
  <a href="LICENSE.md"><img src="https://img.shields.io/badge/License-MIT%20%2F%20CERN--OHL--P-0969da" alt="License"></a>
</p>

<p align="center">
  <a href="#try-it-in-60-seconds">Try It</a> ·
  <a href="#how-it-works">How It Works</a> ·
  <a href="#hardware-v1">Hardware</a> ·
  <a href="#web-ui--home-assistant">Web UI</a> ·
  <a href="#terminal-map">Terminals</a> ·
  <a href="#build--verify">Build &amp; Verify</a>
</p>

<p align="center">
  <img src="hardware/releases/v1/enclosure/renders/assembly.png" alt="3D-printed enclosure assembly (92.8 x 64.8 x 27.7 mm) with engraved terminal labels and translucent LED windows" width="760">
</p>

> [!IMPORTANT]
> **Pre-EVT status (`0` physical units built).** Hardware `v1` passes KiCad DRC (`0` errors, `0` unrouted), CP-SAT placement, copper `ngspice` simulation, JLCPCB pin-for-pin checks, CadQuery fit checks, and native/sanitized firmware tests. All ratings below are design targets pending 5-unit EVT bring-up (`product/state.yaml`).

> [!WARNING]
> **Low voltage only, and not a safety device.** Every terminal is for SELV up to 30 V DC; never connect mains. Keep all gate photocells, safety edges and emergency stops wired to the gate controller itself, and do not move a gate remotely without them. The setup Wi-Fi and the Web UI have no login yet: use it only on an isolated or trusted network.

---

## Try It in 60 Seconds

Preview the full embedded Web UI and visual gate-wiring configurator locally — no hardware required:

```bash
python3 firmware/scripts/mock_webui_server.py --port 8769
# Open http://127.0.0.1:8769
```

Already have an ESP32-C6 board? Download `usb-flash-firmware.bin` from [Releases](https://github.com/vbartusevicius/wiegand-gate-controller/releases) and flash over USB-C:

```bash
esptool.py --chip esp32c6 write_flash 0x0 usb-flash-firmware.bin
```

---

## How It Works

```mermaid
flowchart LR
  R["Wiegand Reader / Keypad<br/>12 V · D0 · D1 · LED · BEEP"] --> G["Wiegand Gate Controller<br/>XIAO ESP32-C6 · Offline Web UI"]
  S["Limits · Status · Exit (REX)<br/>3× Opto Inputs (5–24 V)"] --> G
  G -- "RELAY 1 / RELAY 2<br/>Form-C Dry Contacts" --> C["Gate Controller / Strike / Maglock<br/>e.g. ROGER B70/1DC"]
  G -. "Wi-Fi · MQTT Auto-Discovery<br/>cover · lock · sensors" .-> H["Home Assistant"]
```

1. **Local access control first:** Validates 26/34/37/58-bit Wiegand cards and 4/8-bit keypad PINs locally on flash (up to 500 users) — gates always open even if Wi-Fi or Home Assistant is down.
2. **Isolated gate I/O:** Fires two potential-free Form-C relays (`RELAY 1`, `RELAY 2`) and reads open/closed limits, blinking status, and exit (REX) buttons through 3× opto-isolated inputs.
3. **Zero-cloud management:** Serves a gzip-embedded Web UI directly from the ESP32-C6 with live terminal mapping, one-click last-tag enrollment, MQTT auto-discovery, and drag-and-drop OTA.

---

## Hardware (`v1`)

| 4-Layer Single-Sided PCB — Top (`88.0 × 60.0 mm`) | 4-Layer PCB — Bottom (Clean `0`-Part Side) |
| :---: | :---: |
| ![Main PCB top with components](docs/images/pcb-top.png) | ![Main PCB bottom with copper](docs/images/pcb-bottom.png) |

- **9–30 V DC protected power (`PWR`):** Polyfuse, reverse-polarity `SS36` diode, `SMAJ36A` TVS clamp, supply ADC monitor, and dual `TPS54360` bucks (`+5 V` logic + fused `+12 V` reader supply).
- **Wiegand & isolated I/O:** 5 V-tolerant Schmitt-buffered `D0`/`D1` + open-drain `LED`/`BEEP`; 2× Form-C relays (`0.5 A / 30 V DC` max); 3× opto-isolated inputs (`5–24 V DC` or dry contact).
- **Simple install:** vertical screw terminals (`3.5 mm` pitch), `Seeed XIAO ESP32-C6` (automatic internal vs. external U.FL antenna RSSI selection via the `ANT` slot), dual `WS2812B` LEDs (`NET`, `GATE`), and `RST` button.
- **JLCPCB assembly ready (Standard, top side):** `100%` single-sided `F.Cu` (`111` top / `0` bottom SMT placements, `22` JLCPCB Basic / `15` Extended parts) inside a compact `92.8 × 64.8 × 27.7 mm` PA12/ASA enclosure.

<p align="center">
  <img src="hardware/releases/v1/enclosure/renders/exploded.png" alt="Exploded view: four M3x20 screws, engraved lid, main board with the XIAO module and screw terminals, base, and nuts" width="560">
</p>

Guides: **[Wiring & Controller Integration](docs/wiring.md)** · **[PCB, BOM & Enclosure Ordering](docs/ordering.md)**

---

## Web UI & Home Assistant

| Overview & Live I/O | Visual Gate Setup & Terminal Map |
| :---: | :---: |
| [<img src="docs/images/webui-overview.png" alt="Web UI Overview showing live relay state, inputs and recent Wiegand scans" width="100%">](docs/images/webui-overview.png) | [<img src="docs/images/webui-gate-setup.png" alt="Web UI Visual Gate Setup updating live terminal diagram to match engraved box labels" width="100%">](docs/images/webui-gate-setup.png) |

<details>
<summary><strong>Firmware OTA &amp; System Maintenance UI</strong></summary>

<br>

![Web UI System tab with Wi-Fi, MQTT and drag-and-drop firmware.bin OTA updates](docs/images/webui-system.png)

</details>

---

## Terminal Map

<details>
<summary><strong>Enclosure terminal pinout (matches labels engraved on the box)</strong></summary>

<br>

| Edge | Box Group | Pins | Function |
| :--- | :--- | :--- | :--- |
| Bottom | `PWR` | `V+`, `GND` | 9–30 V DC input |
| Bottom | `WIEGAND` | `12V`, `GND`, `D0`, `D1`, `LED`, `BEEP` | 12 V Wiegand reader &amp; keypad |
| Top | `RELAY 1` | `NC`, `NO`, `COM` | Primary relay dry contact |
| Top | `RELAY 2` | `NC`, `NO`, `COM` | Close (`gate_dual`) or Pedestrian (`gate_pulse`) relay |
| Top | `SENSORS` | `IN2-`, `IN2+`, `IN1-`, `IN1+` | Position / limit / status inputs |
| Top | `EXIT / 12V` | `GND`, `+12V`, `IN3-`, `IN3+` | Exit (REX) input &amp; +12 V wetting supply |
| Left | `USB` | USB-C | Initial flashing &amp; serial console |
| Right | `ANT` | U.FL coax slot | Optional external 2.4 GHz stickable antenna exit |

</details>

---

## Build & Verify

<details>
<summary><strong>Docker-first verification, firmware &amp; release commands</strong></summary>

```bash
# Python lint
docker compose --profile lint run --rm -T lint check .

# Firmware native & sanitized unit tests + ESP32-C6 release image
docker compose --profile lint run --rm -T cpp-lint "pio test -d firmware -e native && pio test -d firmware -e native_sanitized"
python3 firmware/scripts/release_firmware.py

# Hardware PCB DRC/connectivity + JLCPCB release + copper SPICE & pinout tests
docker compose --profile hardware run --rm -T -e JLC_LIVE=0 eda \
  "python3 hardware/scripts/gen_circuits.py && python3 hardware/scripts/layout.py main components && python3 hardware/scripts/release.py v1 && python3 -m pytest hardware/tests -q -p no:cacheprovider"

# Mechanical enclosure build + tests
docker compose --profile mechanical run --rm -T cad "python3 mechanical/scripts/build_enclosure.py && python3 -m pytest mechanical/tests -q -p no:cacheprovider"

# Package GitHub Release bundle (hardware zip + firmware bins + SHA256SUMS.txt)
python3 scripts/package_release.py
```

</details>

| Folder | Contents |
| :--- | :--- |
| [`firmware/`](firmware/) | ESP32-C6 firmware (C++17, PlatformIO), offline Web UI, mock server, native &amp; sanitized tests |
| [`hardware/`](hardware/) | SKiDL circuits, OR-Tools CP-SAT placer, FastRoute layouts, copper SPICE tests, JLCPCB release `v1` |
| [`mechanical/`](mechanical/) | Parametric CadQuery enclosure (`92.8 × 64.8 × 27.7 mm`), JLC3DP print plates &amp; fit tests |
| [`docs/`](docs/) | Controller wiring guide (`ROGER B70/1DC` etc.), ordering guide, UI &amp; PCB images |

---

See [LICENSE.md](LICENSE.md) for per-folder licenses and [AGENTS.md](AGENTS.md) for contributor/agent rules.
