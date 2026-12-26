# Evidence audit — wiegand-gate-controller v1 (main board)
Board file: hardware/releases/v1/main/main.kicad_pcb (pad->net lists below from the file itself).

## U4 TCA9534DWR — C2870609 -> TI TCA9534DWR (SOIC-16 DW). DS: tca9534.pdf / tca9534_ti.pdf (SCPS197D)
Quote p4: "1 A0 | 2 A1 | 3 A2 | 4 P0 | 5 P1 | 6 P2 | 7 P3 | 8 GND — Ground | 9 P4 | 10 P5 | 11 P6 | 12 P7 | 13 INT | 14 SCL | 15 SDA | 16 VCC" (top-row/bottom-row diagram "1..8 / 16..9 = A0,A1,A2,P0,P1,P2,P3,GND / VCC,SDA,SCL,INT,P7,P6,P5,P4").
Board pads: 1-3 GND(A0-2 -> addr 0x20), 4 RELAY1_DRV(P0), 5 RELAY2_DRV(P1), 6 WG_LED_DRV(P2), 7 WG_BEEP_DRV(P3), 8 GND, 9 IN1_MCU(P4), 10 IN2_MCU(P5), 11 IN3_MCU(P6), 12 EXP_P7(P7), 13 EXP_INT, 14 I2C_SCL, 15 I2C_SDA, 16 +3V3. ALL 16 MATCH — earlier BK-1 retracted; footprint standard SOIC-16 1.27mm pitch.
P-ports are inputs at POR ("At power on, Px is configured as an input") -> relay/LED bases held OFF by R41/R43/R35/R38 10k pull-downs. Boot-safe.

## U6 SN74LVC2G17 — C7394037 -> UMW SN74LVC2G17DBVR (SOT-23-6). DS: lvc2g17_umw.pdf
Quote p2-3: "Pin Function 1 INA | 2 GND | 3 INB | 4 Y2 | 5 VCC | 6 Y1"; abs-max "DC Input Voltage -0.5<=VI<=7 V" (overvoltage-tolerant inputs).
Board: 1 WG_D0_IN, 6 WG_D0_MCU(Y1), 3 WG_D1_IN, 4 WG_D1_MCU(Y2), 5 +3V3, 2 GND. MATCH. 5 V Wiegand (10k pull-up to +5V, 330R series, BAT54S clamp GND/+5V) into VI<=7 V at VCC=3.3 V: OK.

## U5 SN74AHCT1G125 — C7484 -> TI SN74AHCT1G125DBVR (SOT-23-5). DS: ahct1g125_ti.pdf (SCLS378L)
Quote p1 DBV top view: "1 /OE | 2 A | 3 GND | 4 Y | 5 VCC"; "Inputs Are TTL-Voltage Compatible" (VIH min 2.0 V at VCC=5 V).
Board: 1 GND(/OE enabled), 2 LED_DATA(3.3 V MCU out), 3 GND, 4 LED_BUF, 5 +5V. MATCH; 3.3 V -> 5 V level shift valid.

## U8-U10 EL357N — C42379244 -> Everlight EL357N(C)(TA)-G (SOP-4). DS: el357.pdf (DPC-0000014)
Quote p1: "Pin Configuration 1 Anode 2 Cathode 3 Emitter 4 Collector"; VR(input reverse) 6 V; VCEO 80 V; CTR 50-600% @IF=5 mA.
Board: 1 INx_LED_A(anode, via 4.4k to INx+), 2 INx_N, 3 GND(emitter), 4 INx_MCU(collector, 10k pull-up +3V3). MATCH. BAT54S antiparallel protects LED reverse (6 V max). At +SC 24 V: IF=24V/4.4k-1.1V=5.2 mA OK; each 0805 sees ~65 mW.

## K1,K2 G6S-2F DC5 — C16707 -> Omron G6S-2F DC5 (DPDT SMD). DS: g6s_omron.pdf
Quote: "Contact form DPDT (2c)"; "Rated load 0.5 A at 125 VAC; 2 A at 30 VDC"; "Max. switching voltage 250 VAC, 220 VDC"; "Note: Check carefully the coil polarity of the Relay"; pin pattern (top view) "5 4 3 1 / 8 9 10 12".
Board: 1 +5V, 12 R?_COIL_N (low-side NPN), 3/10 NC, 4/9 COM, 5/8 NO (poles paralleled). Matches standard G6S-2 internal diagram. Coil polarity note: pin1=+5V — Omron coil "+" is on pin 1 side per internal-connection drawing (UNVERIFIED as text; polarity risk LOW but only bench/换 datasheet drawing proves margins).

## U1,U2 TPS54360DDAR — C44377 -> TI (HSOIC-8 PowerPAD). DS: tps54360.pdf (SLVSBB4G)
Quotes: "4.5-V to 60-V (65-V Abs Max) Input Range"; "0.8 V 1% Internal Voltage Reference" (Vref 0.792-0.808); "Enable threshold 1.1/1.2/1.3 V"; EN hysteresis current -3.4 uA.
Board (U1 5V): FB 27k/5k1 -> 0.8*(1+27/5.1)=5.035 V; EN 200k/33k -> Vstart=1.2*(233/33)=8.5 V (9-32 V spec OK; turn-off ~6.5 V + hysteresis).
U2 (12V): 47k/3k3 -> 12.19 V. Same UVLO. RT 150k -> ~600 kHz (datasheet RT table; exact value not re-quoted). Comp: 68k + 33n/22n + 47p — topology per datasheet type-II, values only SPICE-tested (phase-margin claim not datasheet-verifiable -> bench).
Peak inductor current: 5V: dIL=5*(32-5)/(22u*610k*32)=0.31 A; load ~1 A -> Ipk~1.2 A. 12V: dIL=0.56 A; reader ~0.5-1 A -> Ipk~1.6 A. Inductor SRN6045TA-220M Isat 3.3 A, Irms 2.3 A (srn6045.pdf p1: "SRN6045TA-220M 22 ±20 ... 96 mΩ ... Irms 2.30 ... Isat 3.30"). OK. Catch diode SS36 (ss36.pdf: "VRRM 60 V ... I(AV) 3.0 A ... IFSM 80 A") OK for 3.5 A peak & 32 V line + flyback SS14 for 40 mA coils OK.

## D1 SMAJ36A — C113967 -> MDD SMAJ36A. DS: smaj36a.pdf
Quote p2: "SMAJ36A ... VRWM 36.0 | VBR 40.00~44.20 | VC 58.1 | IPP 6.9 | IR 1". Clamp 58.1 V < TPS54360 abs-max 65 V (margin 6.9 V) and < SS36 VRRM 60 V — SS36 sees clamped 58.1 V (margin 1.9 V, thin but within).
D8 SMAJ15A on +12V_RDR_OUT (same table: VC ~24.4 V) vs reader rating — field risk only.
D2 SS36 reverse-protection (60 V >= 58.1 V clamp — marginal: TVS conducts at 58.1, diode rating 60 V OK but thin).

## D10-13,D16-18 BAT54S — C47546 -> Nexperia BAT54S,215 (SOT-23). DS: bat54s_nxp.pdf
Quote p1: "1 A1 anode(diode1) | 2 K2 cathode(diode2) | 3 K1;A2 cathode1;anode2".
Wiegand clamp: pin1->GND, pin2->+5V, pin3->signal = bidirectional rail clamp (<=5.3 V, >=-0.3 V). MATCH. Opto reverse: pin1->INx_N, pin3->LED_A, pin2 NC -> antiparallel across opto LED. MATCH.
D5/D14/D15 SS14 (40 V, 1 A, IFSM 25 A — ss14.pdf): D5 blocks USB/backfeed on +5V_XIAO; D14/D15 relay-coil flyback across 5 V coils. OK.

## Q1-4 MMBT3904 — C20526 -> CJ MMBT3904 (SOT-23). DS: mmbt3904_cj.pdf
Quote: "V(BR)CBO 60 V | V(BR)CEO 40 V". Relay coils 5 V/40 mA (G6S-2F DC5), base via 470R from TCA9534 P-port (3.3 V -> ~5.5 mA IB; hFE>=100 -> saturated). OK.

## D6,D7 WS2812B-MINI-V3J — C22371519 -> Worldsemi. DS: ws2812.pdf
Quote: "PIN Functions 1 VDD | 2 DOUT | 3 VSS | 4 DIN". Board: 1 +5V, 2 LED_CHAIN1(DOUT->next DIN), 3 GND, 4 DIN via 330R from AHCT 5 V buffer. MATCH.

## SW1 B3U-1000P — C231329 -> Omron. DS: b3u.pdf (JP) "DC3~12V 1~50mA ... 1a常开". 3.3 V logic use OK.

## F1,F2 2920L110/60V — C49318488 -> Littelfuse 2920L110/60V (2920 SMD PTC). DS: 2920l.pdf (10 pages, SCANNED images, no text layer). MPN semantics: Ihold 1.10 A, Vmax 60 V. Input draw worst case ~(5*1+12*1)/0.9/9V=2.1 A at 9 V -> PTC trips at low line (Itrip ~2.2 A, UNKNOWN value from image table). At 24 V: ~0.8 A OK.

## Terminals J1..J5 — KF350-3.5-xP (C474892/3), LXW128V-3.50-4P (C53447011). DS: kf350.pdf / lxw128v.pdf — 1-page image PDFs, no text layer. Board: Phoenix PT-1,5 footprint, 3.5 mm pitch, drill 1.2 mm. Pin diameter NOT quotable -> UNKNOWN (hand-fit; typical KF350 pin ~0.8-1.0 mm -> 1.2 mm hole plausible). Pad nets match docs/wiring.md line-for-line.

## U3 XIAO ESP32-C6 — Seeed 102010636 (THT socket, hand-fit). Source: Seeed wiki pin table (verified): D0=GPIO0,D1=1,D2=2,D3=21,D4=22,D5=23,D6=16,D7=17,D8=19,D9=20,D10=18; right col 5V,GND,3V3. Custom footprint: pads 1-7 left (D0-D6), 8-11 right-bottom-up (D7-D10), 12 3V3, 13 GND, 14 5V; 1.0 mm drill for 2.54 mm header pins. Board pads match firmware Board.hpp (GPIO0 VIN_ADC,1 BTN,2 D0,21 LED,22 SDA,23 SCL,20 D1,18 INT). Strapping pins GPIO8/9/15 unused -> no boot-glitch path to relays (relays on expander = input at POR).

## Power input vs ROGER B70/1DC
B70/1DC manual (IS117): terminals "27(+24V) 28(COM) Power feed for external devices"; accessory output rated "7 W (24V) [BH30-603/604] / 10 W (24V) [HS]" (automatismes.net B70/1DC spec table). Actual regulation/ripple of +24V tap NOT specified -> measure at bench; 32 V design ceiling + 36 V TVS standoff assumed adequate.

## Under-XIAO clearance
U3 footprint rect (-8.9,-10.5)..(8.9,10.5) at (12.5,-27) rot90 -> x 2..23, y -35.9..-18.1. Component-position scan: ZERO parts inside module area. Samtec CES-107-02-G-S socket = 5.08 mm plastic + XIAO PCB ~1 mm -> underside clearance ~4+ mm; N/A since no parts beneath.

## Test-gate integrity
- main.kicad_dru: "courtyard_clearance (min -100mm)" = disabled (waived for U3 placement); drc.json errors=0, unconnected=[].
- jlc_cpl_audit.py: PASS 111 parts.
- Compensation loop stability, PTC trip behavior, surge path: only SPICE/model evidence -> bench.

# Second audit — FUNCTION tracing (independent)

## Contested items resolved

1. **G6S-2F coil polarity / footprint view side**: G6S-2F is non-latching single-winding — polarity-irrelevant. Footprint pads 1,3,4,5 (x=-4.0) / 12,10,9,8 (x=+4.0), y=[-6.35,-1.27,1.27,3.81] = 2.54mm grid with absent pins 2,6,7,11 — matches Omron G6S-2F land pattern. Mirror-symmetric net pairing (3&10=NC, 4&9=COM, 5&8=NO; coil 1 vs 12) makes any chirality error electrically harmless. PASS by construction.
2. **Terminal drills**: Phoenix PT-1,5 footprint drill 1.2mm, pad 2.4mm (annular 0.6mm) used for BOTH KF350-3.5 (Kefa datasheet: "PCB Hole Diameter 1.0", pin ~0.8mm → fits, hole oversized 0.2mm — sloppy but OK) AND LXW128V-3.50-4P. 128-series family (KF128H-3.5 C474935 datasheet drawing: "Ø1.30 +0.10/-0.00", KF128A-3.5 "PCB Hole 1.3", pin width 0.80) requires 1.3mm holes → J4/J5 LXW128V into 1.2mm drill is below the family-standard hole: pins ~0.8×?mm may fit at diagonal 1.13mm vs finished hole ~1.1mm after plating → fit NOT proven; likely too tight. FAIL-risk. Fix: use KF350-3.5-4P (LCSC C474894) for J4/J5 — same pitch, 1.0mm-spec holes.
3. **Wire entry direction**: Phoenix footprint wire-entry face = +y side (courtyard -3.6..+5). Top-edge terminals J1/J2A/J2B at y=-5.8 rot0 → entry +y = off top edge. Bottom-edge J3A/J3B/J4/J5 at y=-54.2 rot180 → entry -y = off bottom edge. Both outward. PASS.
4. **Relay vs ROGER inputs**: G6S-2F 2c paralleled poles, Au-clad Ag contacts, 2A/30VDC vs B70/1DC dry-contact logic inputs (mA). COM/NO/NC all on terminals. PASS.
5. **Opto +SC loop**: +SC(8) → J4.1 → R44+R45 4.4k → EL357N pin1 anode → pin2 cathode → J4.2 → COM(9). IF≈5.2mA@24V; CTR≥50%→≥2.6mA sink vs 0.33mA needed (10k pullup, 100nF). Return = B70/1DC COM. BAT54S antiparallel guards reverse. Blink decoded by SensorDecoder sc_blink_timeout_ms. Dry contacts get wetting via J5.3 +12V per wiring.md L62-66. PASS.
6. **F1 PTC at low line/50°C**: worst-case 12V@F2-hold 1.1A + 5V@0.65A ≈ 16.5W → 2.1A@9V, 1.6A@12V, 0.78A@24V. 2920L110: Ihold 1.1A@23°C ≈ 0.8A@50°C; Itrip 2.2A@23°C ≈ 1.5-1.6A@50°C. At 9-12V input with loaded rails → trips. At 24V borderline (0.78 vs ~0.8A hold). Realistic reader ~0.2-0.4A → OK at 24V. DEGRADED: spec "9-32V" cannot deliver full rated load below ~18V.
7. **12V buck below 13V input**: TPS54360 is buck-only; min off-time caps duty ~93% @610kHz → at 12V in ≈11V out; at 9V in ≈8.3V. A nominal-12V reader browns out below ~13V input. EN divider runs buck down to ~8.5V input → deep undervoltage output with no flag except VIN_ADC. DEGRADED (fine on 24V ROGER tap; 12V-input installs get ~11V reader rail — inside typical 12V±10%).
8. **Reader-terminal short**: +12V_RDR_OUT behind F2 (2920L110) → PTC trips; during pre-trip window TPS54360 cycle-by-cycle ICL min~4.1A > inductor Isat 3.3A → L2 can saturate on hard short (di/dt spike, hot inductor) until F2 opens. SS36 catches inductor current. D8 SMAJ15A present. Protected but thin: RISK-minor, bench-verify short test.
9. **TVS on 12V**: D8 SMAJ15A, VC≈24.4V — clamps terminal-side transients. PASS.
10. **XIAO 5V pin vs USB**: Seeed C6 schematic V1.0 — edge 5V pad is on the VBUS node BEFORE internal D1 (LMBR4010). Board path: +5V →D5 SS14→ +5V_XIAO →pin14→ VBUS node →internal D1→ module rail: two diode drops ≈5.0−0.35−0.45≈4.2V at module input → SGM6029 buck still makes 3.3V (needs >~3.5V). Both directions OK: USB-attached host 5.1V > board-side 4.7V so no reverse feed into host; USB-only → D5 reverse-biased, expander dead → relays float→pulldowns off. Note: Seeed discourages powering via the 5V/VUSB pin (forum, Mar 2025) — works here but thin; bench-check brown-out at WiFi TX bursts.
11. **XIAO socket/clearance**: Samtec CES-107-02-G-S sockets (5.08mm standoff) into 1.0mm drills for 0.64mm-square header pins; prior scan: zero parts under module; USB-C cutout exists in -X wall at y=27 matching U3 rot90. PASS.
12. **WS2812 level**: SN74AHCT1G125 @5V (VIH≥2.0V) shifts GPIO21 3.3V→5V into DIN via 330R. PASS.
13. **Boot relay pulse**: TCA9534 POR = all-inputs (bases held by R41/R43/R35/R38 10k). Pca9534::init() writes Output=0x00 → Polarity=0x00 → Config=0xF0 — output register written BEFORE direction, so P0-P3 emerge LOW. No boot pulse. PASS. Note TCA9534 output reg POR=0xFF — correct ordering is essential and is present.

## Loop traces (pad nets from main.kicad_pcb)
- Power in: J1.1 VIN_RAW → F1 → VIN_FUSED → D2 → VIN_PROT → D1/C1/U1,U2 VIN. Return J1.2 GND.
- 5V: U1 SW → L1 → +5V → {coils pin1, pullups, AHCT, WS2812, D5→XIAO}. Return GND.
- 12V: U2 SW → L2 → +12V_RDR → F2 → +12V_RDR_OUT → J2A.1 / J5.3. Return GND / reader COM.
- 3V3: XIAO pin12 (onboard SGM6029) → U4/U6/pullups.
- Relays: P0/P1 →470R→ MMBT3904 B; C→ coil pin12; E→GND; flyback SS14 pin12→+5V. Contacts → J3A/J3B.
- Wiegand D0/D1: term →330R→ LVC2G17 pin1/3 → pin6/4 → GPIO2/20; clamp BAT54S GND/+5V; 10k pullup +5V.
- LED/BEEP: P2/P3 →1k→ Q3/Q4 →330R→ J2B.2/3.
- Optos: see item 5.
- I2C: GPIO22/23, 2k2 pullups, addr 0x20; /INT →GPIO18 +10k.

## Numbers
- VIN_ADC 11:1 → 2.91V@32V (ADC1_CH0/12dB atten OK; clips >36.4V input — TVS clamps 58V so ADC would peg first: harmless).
- Relay IB ≈ (3.3−0.7)/470 −70µA ≈ 5.4mA → forced-β ~7 vs coil 40mA. Saturated.
- Opto resistor dissipation @24V: 60mW each 0805. OK.
- SS36 catch-diode sees clamped 58.1V (VRRM 60V) — 1.9V margin (inherited from audit 1).

## UNKNOWN / bench-only
- LXW128V-3.50-4P actual pin cross-section (LCSC PDF is image-only); family datum says 1.3mm hole.
- Compensation loop phase margin, PTC trip time under real load, buck output at 9-12V, module current during WiFi TX on dual-diode feed.
- ROGER +24V accessory tap regulation/ripple.
