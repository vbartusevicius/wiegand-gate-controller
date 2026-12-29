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

Order separately and solder/assemble after PCB arrival. `order_lcsc.csv` also lists every part JLCPCB fits: from LCSC buy only the terminals below.

| Qty | Part | MPN / Source | Notes |
| :---: | :--- | :--- | :--- |
| 1 | Vertical 2-pole 3.5 mm THT screw terminal (`300 V / 10 A`) | `KF350-3.5-2P` (LCSC `C474892`) | Hand-solder onto `J1` (outward wire entry) |
| 4 | Vertical 3-pole 3.5 mm THT screw terminal (`300 V / 10 A`) | `KF350-3.5-3P` (LCSC `C474893`) | Hand-solder onto `J2A`, `J2B`, `J3A`, `J3B` |
| 2 | Vertical 4-pole 3.5 mm THT screw terminal (`300 V / 10 A`) | `LXW128V-3.50-4P` (LCSC `C53447011`) | Hand-solder onto `J4`, `J5` |
| 1 | Seeed Studio XIAO ESP32-C6, **either** version | Pre-soldered `102010636`, **or** plain `113991254` (two loose 7-pin headers included) | Plugs into `U3` sockets; see [XIAO versions](#xiao-versions) |
| 2 | Samtec 1x7 2.54 mm female header (`5.08 mm` tall) | `CES-107-01-G-S` (short tails, preferred) or `CES-107-02-G-S` (Mouser `200-CES10702GS`); any plating | Hand-solder onto `U3`. Cut `-02` tails to `2.5 mm` or less under the board: they are `5.66 mm` long and the enclosure leaves `3.2 mm` |
| 1 | External 2.4 GHz U.FL adhesive flex antenna *(optional, recommended)* | Molex `1461530200` (`200 mm`) for a metal gate cabinet; `1461530100` (`100 mm`, LCSC `C152350` / Digi-Key `WM12218-ND`) only for a plastic one | Plugs into XIAO U.FL jack; coax exits via `ANT` enclosure slot to stick outside metal gate boxes |
| 4 | M3 x 20 socket head screws + M3 hex nuts | DIN 912 / DIN 934 stainless | Secures lid to base corner ears |

### XIAO versions

Both versions are the same module with the same pins and firmware. Only the headers differ.

| Step | Pre-soldered `102010636` | Plain `113991254` |
| --- | --- | --- |
| 1. Headers | Already fitted | Put both headers, long pins down, into a breadboard. Lay the XIAO on top with the USB-C connector facing up and solder all 14 pins |
| 2. Trim | Cut the pins to `3.5 mm` (`2.7`–`4.0 mm`) below the black plastic | The same |
| 3. Fit | USB-C towards the board edge marked `USB` | The same |

**Do not skip the trimming.** The socket takes pins of `2.62`–`4.06 mm` (Samtec CES catalogue page F-226). Ordinary header pins are about `6 mm` long: the XIAO would then sit about `2 mm` too high and miss the enclosure's USB opening.

Do not solder the XIAO straight onto the board without the sockets: it would sit about `5 mm` too low for the USB opening. Do not use ordinary `8.5 mm` sockets: they are too tall.

## 3. 3D-Printed Enclosure (Own FDM / Craftcloud EU / JLC3DP)

Upload `hardware/releases/v1/enclosure/print/enclosure_plate.stl`:

- **Recommended material & finish:** **UV-stabilised `ASA`** (own FDM or Craftcloud EU) OR **SLS `PA12`** finished with **2 coats of UV-blocking clearcoat** if exposed to direct sunlight (uncoated PA12 chalks/yellows outdoors; never use standard SLA resin outdoors).
- **Colour:** white. The status lights shine through `0.4 mm` of plastic, and dark parts block them. Do not order MJF: its natural PA12 is grey.
- **Own FDM:** print the lid face down with supports under its whole face, because it stands on the `0.6 mm` RST bump.
- **Thin spots are intended:** `0.4 mm` over the lights and `0.7 mm` in the RST lever. Accept a print shop's warning about them.
- **Print one case first.** Check that RST clicks and always springs back, that the lights show, and that the terminals and USB plug fit; then print the rest.
- **Dimensions:** `92.8 × 64.8 × 27.7 mm` main body (`108.8 mm` width across corner mounting ears, `28.3 mm` high over the RST button).
- Individual STLs (`base_print.stl`, `lid_print.stl`) and STEPs (`base.step`, `lid.step`, `assembly.step`) are also included in `hardware/releases/v1/enclosure/`.

- **Installation:** inside a closed gate control box only. The enclosure is open at the terminals, USB and antenna slots and has **no IP rating**. Lead cables in from below or with a drip loop, and tie them down beside the box: the enclosure has no strain relief.
- **Fit:** measure your battery bay before ordering prints; the enclosure is `108.8 × 64.8 × 28.3 mm` including lugs and the RST button.

## 4. Initial Firmware Flash

Flash `firmware/build/release/usb-flash-firmware.bin` at offset `0x0` over USB-C before inserting the XIAO ESP32-C6 into the board (or via the `-X` USB-C service cutout):

```bash
python3 firmware/scripts/release_firmware.py
esptool.py --chip esp32c6 write_flash 0x0 firmware/build/release/usb-flash-firmware.bin
```

Subsequent updates can be uploaded directly through the Web UI **System -> Firmware Update (OTA)** tab using `firmware/build/release/firmware.bin`.
