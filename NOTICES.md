# Third-Party Open-Source Notices

## Project Licensing (`LICENSE.md`)

- `firmware/`, `docs/`: **MIT License**
- `hardware/`, `mechanical/`: **CERN Open Hardware Licence Version 2 — Permissive (`CERN-OHL-P-2.0`)**

---

## Third-Party Part Data

Part data in `hardware/product/jlc_reference.json`: **JLCEDA/EasyEDA Official Library (嘉立创EDA/EasyEDA官方库)**, <https://lceda.cn/>, <https://easyeda.com>, and the JLCPCB parts catalogue. Copyright belongs to JLCEDA/EasyEDA. It is used here only to check footprints and is not covered by this project's licences; its own notice is in the file.

## Trademarks

ROGER, ZKAccess, Seeed Studio, Home Assistant and other names belong to their owners. This is an independent compatible controller, not affiliated with or endorsed by them.

---

## Third-Party Firmware & Build Components

The following third-party software components are declared in `firmware/dependencies.lock` and `firmware/platformio.ini`. No GPL or AGPL components are linked into the target firmware image.

| Component | Version | Copyright / Author | License | Scope |
| :--- | :--- | :--- | :--- | :--- |
| **ESP-IDF** (`idf`) | `5.5.0` | Espressif Systems (Shanghai) Co., Ltd. and contributors | Apache-2.0 *(with bundled MIT / BSD-3-Clause components including FreeRTOS [MIT], lwIP [BSD-3-Clause], mbedTLS [Apache-2.0], newlib [BSD/MIT])* | Target firmware (`esp32c6`) |
| **espressif/led_strip** | `3.0.3` | Espressif Systems (Shanghai) Co., Ltd. | Apache-2.0 | Target firmware (`esp32c6`) |
| **espressif/cmake_utilities** | `1.1.1` | Espressif Systems (Shanghai) Co., Ltd. | Apache-2.0 | Build system (`esp32c6`) |
| **bblanchon/ArduinoJson** | `7.2.1` | Benoit Blanchon | MIT | Target firmware & native tests |
| **throwtheswitch/Unity** | `2.6.1` | Mike Karlesky, Mark VanderVoord, Greg Williams (ThrowTheSwitch) | MIT | Host unit tests only (not shipped in firmware) |

### Apache License 2.0 Notice

Components licensed under the Apache License, Version 2.0 (`ESP-IDF`, `espressif/led_strip`, `espressif/cmake_utilities`, and `mbedTLS`) are distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See <https://www.apache.org/licenses/LICENSE-2.0> for the full license text and respective upstream `LICENSE` / `NOTICE` files bundled within the ESP-IDF v5.5.0 distribution.
