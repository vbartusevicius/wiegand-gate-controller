# BOM Cost-Down Roadmap & Applied Swaps — `wiegand-gateway` (2026-12-07)

Executed via `/hardware-product-os:bom-cost-down --apply` with live JLCPCB API verification (`2026-12-07`) and full Docker `eda` release + `15/15` test verification.

## 1. Quick Wins Applied (Zero Respin — Basic Swaps & Duplicate Feeder Consolidation)

| Designator(s) / Key | Before (Extended) | After (Basic / Consolidated) | Live Stock | Delta |
| --- | --- | --- | ---: | --- |
| `100n 100V 0805` | `C106243` (`CC0805KKX7R0BB104`, YAGEO) | **`C28233`** (`CL21B104KCFNNNE`, Samsung **Basic**) | `3,536,421` | `−$3.00/order` |
| `33n 50V 0805` | `C107150` (`CC0805KRX7R9BB333`, YAGEO) | **`C1739`** (`0805B333K500NT`, FH **Basic**) | `120,949` | `−$3.00/order` |
| `10u 10V 0805` | `C17024` (`CL21A106KPFNNNE`, Samsung) | **`C15850`** (`CL21A106KAYNNNE`, Samsung **`25V` Basic**) | `9,239,590` | `−$3.00/order` + 25V upgrade |
| `D2/D3` (`60V 3A SMA`) | `C94193` (`B360A-13-F`, `$0.088`, stk `7,416`) | **`C16015`** (`SS36`, `$0.038`, ALREADY on board!) | `230,817` | `−$3.00/order` + `−$0.10/u` |

- **Totals Applied:** `Basic` parts **`11 -> 14`**, `Extended` parts **`30 -> 26`** (**`−$12.00/order`** feeder fees + `−$0.10/u` diode BOM; `−EUR 2.30/unit @ qty_5`, `−EUR 0.30/unit @ qty_50`).
- **Verification:** `jlc_parts.py snapshot` + `release.py v1` (all JLC parts pin-for-pin OK) + `hardware/tests` **`15 passed`**.

## 2. Rev-B Volume Cost-Down Roadmap (Deferred — Requires Respin)
1. **Single-sided PCBA (`54` top / `63` bottom -> 1 side):** Eliminates double-sided Standard PCBA setup (`~EUR 34/order`).
2. **WAGO `2086` SMD terminals (`C3309626` ×4 + `C3309718` ×2 = `$10.22/u`, `C3309718` stk `81`) -> `KF2EDGK` 3.5 mm pluggable headers:** Cuts **`~EUR 7.50/u`** (`+7.5 pts` GM at `qty_100`: `53.4% -> ~61%`).
3. **Socketed XIAO ESP32-C6 -> bare `ESP32-C6-MINI-1` SMT:** Cuts `~EUR 3.50/u` + socket hand-fit labor.
4. **Tune TPS54360 UVLO/FB E96 resistors (`10k2/53k6/82k5/130k/140k/511k`) to E24 Basic pairs:** Eliminates up to 6 more Extended feeders (`−$18/order`).
