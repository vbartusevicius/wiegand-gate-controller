# Wiegand Gate Controller — UI/UX & Brand Design System (SSOT)

- **Product:** Wiegand Gate Controller (`v1`)
- **Chosen Architecture:** Split-Screen Live Wiring Studio (5-tab shell + sticky high-legibility terminal map on *Gate & Reader*)
- **Chosen Visual Language:** **Field Instrument** (Dark + Light / Sunlight dual-theme)
- **Embedded Surfaces:** `firmware/data/index.html`, `firmware/data/app.css`, `firmware/data/app.js` → packed via `firmware/scripts/pack_webui.py` into `firmware/src/firmware/WebAssets.hpp`
- **Hard Constraint:** 100% offline-safe, zero external font/icon/JS CDNs, lean gzipped payload (`~23 KB` total vs. `1.75 MB` `ota_0` partition).

---

## 1. Semantic Color Token System (Dark + Light / Sunlight)

Brand/Action CTA (**Signal Orange**), Data/Selection (**Steel Cyan**), and Semantic Status (**Green / Gold-Amber / Red**) are strictly separated so operational alerts never collide with primary action buttons.

| Semantic Role | CSS Token | Dark Mode (Default Workbench) | Light / Sunlight Mode (Outdoor Gate) | Usage |
| --- | --- | --- | --- | --- |
| Canvas | `--bg` | `#0E1113` | `#F3F4F3` | Page backdrop |
| Surface 1 | `--surface` | `#161B1F` | `#FFFFFF` | Cards, sticky topbar, provenance footer |
| Surface 2 | `--surface-2` | `#1E252B` | `#F6F8F7` | Secondary buttons, inactive hover |
| Surface 3 | `--surface-3` | `#252E36` | `#ECEFED` | Recessed switch tracks, hover lifts |
| Well | `--well` | `#0A0C0E` | `#E8EBE9` | Inputs, scenario cards, terminal strip rows, I/O pills |
| Hairline | `--line` | `rgba(255,255,255,0.10)` | `rgba(16,24,28,0.13)` | Card borders, table dividers |
| Strong Border | `--line-strong` | `rgba(255,255,255,0.20)` | `rgba(16,24,28,0.25)` | Inputs, control outlines, scrollbars |
| Primary Ink | `--text` | `#E8ECEF` | `#162024` | Headlines, values, active labels |
| Secondary Ink | `--text-2` | `#C5CFD6` | `#33424A` | Form field labels, terminal names |
| Muted Ink | `--muted` | `#8F9EA8` | `#5A6972` | Hints, pinouts, timestamps, footer |
| **Brand CTA** | `--accent` / `--accent-h` / `--accent-ink` | `#F26B21` / `#DC5B14` / `#120802` | `#D95A11` / `#BD4C0A` / `#FFFFFF` | Primary actions (`Open`, `Save`, `Enroll`), checked switches |
| **Data / Selection** | `--sel` / `--sel-soft` | `#4FA3C4` / `rgba(79,163,196,0.16)` | `#227396` / `rgba(34,115,150,0.12)` | Active nav tab, selected scenario cards, `Opening/Closing` state, `Pedestrian`, learn banner |
| **Status OK** | `--ok` / `--ok-soft` | `#3FA96B` / `rgba(63,169,107,0.15)` | `#1B7F48` / `rgba(27,127,72,0.12)` | `Closed` state, active I/O LEDs, `Granted`, MQTT `Connected` |
| **Status Warn** | `--warn` / `--warn-soft` | `#E0A52E` / `rgba(224,165,46,0.16)` | `#A66C00` / `rgba(166,108,0,0.13)` | `Open` / `Partially Open` state (gold-shifted away from orange CTA) |
| **Status Fault** | `--bad` / `--bad-soft` | `#E05252` / `rgba(224,82,82,0.16)` | `#BD2D2D` / `rgba(189,45,45,0.12)` | `Sensor Fault`, VIN out of `9–32 V` spec, `Denied` events, `Factory Reset` |

- **Theme persistence:** Inline `<head>` script resolves `localStorage["wgc_theme"]` → `prefers-color-scheme` → `dark` before CSS paint (zero FOUC), toggled via `#btn-theme` in the topbar.
- **Native chrome hygiene:** `color-scheme: dark` / `light`, thin theme-matched scrollbars, custom CSS-chevron selects, custom tactile switches wrapping native `<input type="checkbox">`, and custom OTA progress bar.

---

## 2. Information Architecture & Instrument UX Rules

1. **Sticky Context Topbar:** Device name + live `NET` status dot + persistent non-clipping gate state pill (`flex-shrink: 0`) + 5 tabs (`Overview`, `Users & Keys`, `Gate & Reader`, `Network`, `System`) + Dark/Sunlight toggle (supply `VIN` alert badge appears in the topbar *only* when out of the `9–32.5 V DC` spec; normal `VIN` stays tucked cleanly in *Device Health*). On mobile (`<= 720 px`), brand + theme stay on row 1 and tabs wrap cleanly into row 2 with zero horizontal overflow.
2. **Overview Layout:** Top row pairs **Gate Control** (`46 px` touch targets + live LED I/O strip) with compact **Device Health** (`1.35fr 1fr`), above a full-width **Scan & Access History** card supporting the firmware's 64-event ring buffer (`Last 20` default / `All up to 64`, filterable by `All` / `Scans` / `Granted` / `Denied`, with inline `+ Enroll` on denied tags).
3. **Split-Screen Live Wiring Studio (`Gate & Reader`):**
   - **Left column:** 3 cohesive cards where large 2-column **graphical operating-flow & sensor SVG grids** (`height: 104 px`, theme CSS classes `.sv-*`, zero hardcoded dark hexes) sit directly above their own tuning controls.
   - **Right sticky column:** High-legibility vertical **Live Terminal Map** mirroring the engraved enclosure terminals (`RELAY 1`, `RELAY 2`, `SENSORS`, `EXIT / 12V`, `WIEGAND READER`) with large readable labels, live LED status dots, unsaved-changes badge, and the pinned **Save Gate & Reader Settings** CTA.
4. **Instant Key Control (`Users & Keys`):** Inline enable/disable toggle switches directly in the user table (1-tap revoke without opening Edit) + client-side `Export JSON` user backup.
5. **Safe Destructive Controls (`System`) & Provenance Footer:** Two-step inline armed confirmation (5 s timeout) replaces native `confirm()` for Factory Reset. Firmware version, uptime, IP, and the mandatory SELV / non-safety-interlock compliance notice live in `.prov-footer`.

---

## 3. Physical Enclosure CMF Pairing (v1 & Volume v2)

| Variant | Enclosure Body | Accent & Markings | Diffuser LEDs (`NET` / `GATE`) |
| --- | --- | --- | --- |
| **v1 EVT/Pilot (JLC3DP PA12 / ASA)** | Bead-blasted dark graphite PA12 or matte charcoal ASA (`94 × 66 × 29.5 mm`) | Deep recessed engraved terminal legends (`RELAY 1/2`, `SENSORS`, `EXIT/12V`, `PWR`, `WIEGAND`, `RST`, `ANT`) | `0.4 mm` translucent skin tuned for green (`#3FA96B`), steel-cyan (`#4FA3C4`), amber (`#E0A52E`), red (`#E05252`) |
| **v2 Volume (Off-the-shelf IP65 + CNC Faceplate)** | Matte graphite/black IP65 shell + black anodized aluminum faceplate | Crisp white laser-etched terminal diagram + optional Signal Orange (`#F26B21`) anodized ring on `RST` / USB bezel | Flush polycarbonate light pipes matching Web UI status semantics |
