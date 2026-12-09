# Wiegand Gate Controller — Web UI Design System

- **Embedded Assets:** `firmware/data/{index.html,app.css,app.js}` → gzip-packed via `firmware/scripts/pack_webui.py` into `firmware/src/firmware/WebAssets.hpp` (`~24 KB` gzipped total, zero external CDNs).
- **Theme:** Dual Dark / Light (Sunlight) via `data-theme`, persisted in `localStorage["wgc_theme"]` with `prefers-color-scheme` fallback before first paint.
- **Data Policy:** All runtime status, device identity, configuration, users, and access events come strictly from the firmware HTTP API (`/api/status`, `/api/config`, `/api/users`, `/api/events`, `/api/action`, `/api/ota`).

## Color Tokens

| Semantic Role | CSS Token | Dark | Light (Sunlight) | Usage |
| --- | --- | --- | --- | --- |
| Canvas | `--bg` | `#0E1113` | `#F3F4F3` | Page backdrop |
| Surface 1 / 2 / 3 | `--surface` / `-2` / `-3` | `#161B1F` / `#1E252B` / `#252E36` | `#FFFFFF` / `#F6F8F7` / `#ECEFED` | Cards, controls, switch tracks |
| Well | `--well` | `#0A0C0E` | `#E8EBE9` | Inputs, scenario cards, terminal rows, I/O pills |
| Ink | `--text` / `--text-2` / `--muted` | `#E8ECEF` / `#C5CFD6` / `#8F9EA8` | `#162024` / `#33424A` / `#5A6972` | Primary copy, field labels, secondary metadata |
| Action CTA | `--accent` / `--accent-ink` | `#F26B21` / `#120802` | `#D95A11` / `#FFFFFF` | Primary actions (`Open`, `Save`, `Enroll`, `Upload`), checked switches |
| Selection | `--sel` | `#4FA3C4` | `#227396` | Active tab, selected flow card, `Opening`/`Closing` state, learn banner |
| OK | `--ok` | `#3FA96B` | `#1B7F48` | `Closed` state, energized I/O pills, `Granted`, MQTT `Connected` |
| Warn | `--warn` | `#E0A52E` | `#A66C00` | `Open` / `Partially Open` state |
| Fault / Danger | `--bad` | `#E05252` | `#BD2D2D` | `Sensor Fault`, out-of-spec `VIN`, `Denied` events, `Factory Reset` |

## Layout & UX Rules

1. **Sticky Topbar:** Live connection dot + device name + single canonical gate state pill + 5 tabs (`Overview`, `Users & Keys`, `Gate & Reader`, `Network`, `System`) + conditional out-of-spec `VIN` warning chip + theme toggle.
2. **Overview:** Mode-accurate control buttons matching `RelayPolicy.cpp` 1:1 (no dead or mismatched relay buttons), active-only live I/O strip, compact `Device Health` card, and filterable `Scan & Access History` (`All` / `Scans` / `Granted` / `Denied`, up to 64 events, inline `+ Enroll` for valid denied Wiegand tags).
3. **Gate & Reader (Split-Screen Studio):** Compact visual flow/sensor/repeat SVG cards (`height: 68 px`, full-width horizontal 5th flow card) with low-level electrical polarity & reader feedback timings tucked into collapsible `<details>` disclosures, paired with a sticky `Live Terminal Map` matching the engraved `v1` enclosure (`92.8 × 64.8 × 27.7 mm`).
4. **Users & Keys:** Inline enable/disable switches, live last-scanned tag button (disabled when no unknown tag is pending), and JSON backup export.
5. **Network & System:** Backend-driven `password_set` placeholders, dimmed MQTT fields when disabled, live `Device Info` (`Firmware`, `Uptime`, `IP`, `MAC`, `Hostname`), drag-and-drop OTA upload, and 2-step armed `Factory Reset`.
