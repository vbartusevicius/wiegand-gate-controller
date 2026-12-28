# Ordering & Assembly Guide (`v1`)

All frozen manufacturing outputs live under `hardware/releases/v1/`.

## 1. PCB Fabrication & SMT Assembly (JLCPCB)

Upload from `hardware/releases/v1/main/`:

1. **Gerbers:** `main_gerbers.zip` (4-layer `1.6 mm` FR-4, `88.0 × 60.0 mm`, **Surface Finish: `ENIG-RoHS`** for outdoor gate-box corrosion resistance).
2. **SMT Assembly BOM & CPL:** `main_bom_jlc.csv` and `main_cpl_jlc.csv`.
   - Select **JLCPCB Standard PCBA, Top side only** (Economic refuses `D6`/`D7`: JLCPCB lists `C52941386` as "Standard Only"). Let JLCPCB add the edge rails and fiducials. All `111` JLCPCB-assembled SMT parts are on `F.Cu` (`0` on `B.Cu`).
   - Every JLC-assembled part in `main_bom_jlc.csv` is verified against JLCPCB/EasyEDA pad geometry and pin names (`hardware/product/jlc_reference.json`), with live stock recorded in `main_assembly_check.csv`.
   - All passives are `0805` or `1206` for easy rework.
   - **Conformal coating (recommended for humid outdoor gate boxes):** after all hand soldering, brush/spray both sides with a non-silicone polyurethane or acrylic conformal coat (`Electrolube APL` / `Kontakt Chemie Plastik 70`) after bench testing; mask `J1`–`J5` screw terminals, the XIAO's U.FL jack, `U3` XIAO sockets, `SW1` button, and USB-C.

## 2. Hand-Fit & Off-Board Parts (`main_hand_fit.csv` / `order_lcsc.csv` / `order_elsewhere.csv`)

Order separately and solder/assemble after PCB arrival:

| Qty | Part | MPN / Source | Notes |
| :---: | :--- | :--- | :--- |
| 1 | Vertical 2-pole 3.5 mm THT screw terminal (`300 V / 10 A`) | `KF350-3.5-2P` (LCSC `C474892`) | Hand-solder onto `J1` (outward wire entry) |
| 4 | Vertical 3-pole 3.5 mm THT screw terminal (`300 V / 10 A`) | `KF350-3.5-3P` (LCSC `C474893`) | Hand-solder onto `J2A`, `J2B`, `J3A`, `J3B` |
| 2 | Vertical 4-pole 3.5 mm THT screw terminal (`300 V / 10 A`) | `LXW128V-3.50-4P` (LCSC `C53447011`) | Hand-solder onto `J4`, `J5` |
| 1 | Seeed Studio XIAO ESP32-C6 (Pre-Soldered) | `102010636` (**Mouser** / **Seeed Studio** direct — avoid Digi-Key when backordered) | Plugs into `U3` sockets |
| 2 | Samtec 1x7 2.54 mm female header (`5.08 mm` tall) | `CES-107-02-G-S` (Mouser `200-CES10702GS` / Digi-Key) | Hand-solder onto `U3` |
| 1 | External 2.4 GHz U.FL adhesive flex antenna *(optional, recommended)* | Molex `1461530100` (`100 mm`, LCSC `C152350` / Digi-Key `WM12218-ND`) or `1461530200` (`200 mm`) | Plugs into XIAO U.FL jack; coax exits via `ANT` enclosure slot to stick outside metal gate boxes |
| 4 | M3 x 20 socket head screws + M3 hex nuts | DIN 912 / DIN 934 stainless | Secures lid to base corner ears |

## 3. 3D-Printed Enclosure (Own FDM / Craftcloud EU / JLC3DP)

Upload `hardware/releases/v1/enclosure/print/enclosure_plate.stl`:

- **Recommended material & finish:** **UV-stabilised `ASA`** (own FDM or Craftcloud EU) OR **MJF/SLS `PA12`** finished with **2 coats of UV-blocking clearcoat** if exposed to direct sunlight (uncoated PA12 chalks/yellows outdoors; never use standard SLA resin outdoors).
- **Dimensions:** `92.8 × 64.8 × 27.7 mm` main body (`108.8 mm` width across corner mounting ears).
- Individual STLs (`base_print.stl`, `lid_print.stl`) and STEPs (`base.step`, `lid.step`, `assembly.step`) are also included in `hardware/releases/v1/enclosure/`.

- **Installation:** inside a closed gate control box only. The enclosure is open at the terminals, USB and antenna slots and has **no IP rating**. Lead cables in from below or with a drip loop, and tie them down beside the box: the enclosure has no strain relief.
- **Fit:** measure your battery bay before ordering prints; the enclosure is `108.8 × 64.8 × 28.3 mm` including lugs and button.

## 4. Initial Firmware Flash

Flash `firmware/build/release/usb-flash-firmware.bin` at offset `0x0` over USB-C before inserting the XIAO ESP32-C6 into the board (or via the `-X` USB-C service cutout):

```bash
python3 firmware/scripts/release_firmware.py
esptool.py --chip esp32c6 write_flash 0x0 firmware/build/release/usb-flash-firmware.bin
```

Subsequent updates can be uploaded directly through the Web UI **System -> Firmware Update (OTA)** tab using `firmware/build/release/firmware.bin`.
