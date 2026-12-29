"""Bodies of the real size pushed through every opening of the exported parts."""

import json
import re
import sys
from pathlib import Path

import cadquery as cq
import pytest

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / "mechanical/scripts"))
import build_enclosure as be

BUILD = REPO / "mechanical/build" / be.VARIANT
RELEASE = REPO / "hardware/releases" / be.VARIANT / "main"

WIRE_D = 2.8  # 0.75 mm2 (AWG 18), the largest conductor of KF350-3.5, with PVC insulation
RESET_TOOL_D = 2.31  # 2 mm hex key across its corners
# Omron B3U-1000P: height 1.6 +0.15/-0.1 mm, pretravel 0.15 +0.2/-0.1 mm
SWITCH_TOP_MAX, SWITCH_TOP_MIN, SWITCH_TRAVEL_MAX = 1.75, 1.5, 0.35
SWITCH_BUTTON_D = 1.5

LABEL_NETS = {
    "V+": "VIN_RAW", "GND": "GND", "12V": "+12V_RDR_OUT", "+12V": "+12V_RDR_OUT", "D0": "WG_D0_TERM", "D1": "WG_D1_TERM",
    "LED": "WG_LED_TERM", "BEEP": "WG_BEEP_TERM", "IN1+": "IN1_P", "IN1-": "IN1_N", "IN2+": "IN2_P", "IN2-": "IN2_N",
    "IN3+": "IN3_P", "IN3-": "IN3_N",
}


@pytest.fixture(scope="module")
def base():
    return cq.importers.importStep(str(BUILD / "base.step"))


@pytest.fixture(scope="module")
def lid():
    return cq.importers.importStep(str(BUILD / "lid.step"))


def terminal_pins():
    parts = json.loads((RELEASE / "components_main.json").read_text())
    pins = [(c["ref"], str(number), x, y) for c in parts if c["ref"].startswith("J") for x, y, number in c["pads"]]
    assert len(pins) == 22
    return pins


def rod(x, y, z0, z1, diameter):
    return cq.Workplane("XY").workplane(offset=z0).center(x, y).circle(diameter / 2).extrude(z1 - z0)


def overlap(body, part):
    return sum(s.Volume() for s in body.intersect(part).solids().vals())


def test_a_wire_reaches_every_terminal_pin(base, lid):
    blocked = []
    for ref, number, x, y in terminal_pins():
        y0, y1 = (be.Y0 - 2, y) if y < be.PCB_H / 2 else (y, be.Y1 + 2)
        wire = cq.Workplane("XY").box(WIRE_D, y1 - y0, be.Z_SPLIT - be.PCB_T - 0.2, centered=(True, False, False)) \
            .translate((x, y0, be.PCB_T + 0.1))
        if overlap(wire, base) + overlap(wire, lid) > 0.01:
            blocked.append(f"{ref}.{number}")
    assert not blocked, f"wires hit the case at {blocked}"


def test_antenna_plug_passes_its_slot(base, lid):
    plug = cq.Workplane("YZ", origin=(be.PCB_W, be.USB_Y, be.Z_SPLIT - 1.6)).rect(3.0, 3.0).extrude(be.X1 + 2 - be.PCB_W)
    assert overlap(plug, base) + overlap(plug, lid) < 0.01


@pytest.mark.parametrize("led", [be.LED_NET_XY, be.LED_GATE_XY])
def test_led_light_reaches_a_thin_window(lid, led):
    assert overlap(rod(*led, be.PCB_T + 2.5, be.Z_LID_TOP - 0.5, 2.4), lid) < 0.01, "light tube is blocked"
    window = overlap(rod(*led, be.Z_LID_TOP - 0.5, be.Z_LID_TOP, 2.4), lid) / rod(*led, 0, 1, 2.4).val().Volume()
    assert 0.3 <= window <= 0.5, f"window is {window:.2f} mm thick"


def test_reset_button_can_be_pressed_through_the_lid(lid):
    x, y = be.SW1_XY
    lowest = be.PCB_T + SWITCH_TOP_MIN - SWITCH_TRAVEL_MAX
    assert overlap(rod(x, y, lowest, be.Z_LID_TOP + 1, RESET_TOOL_D), lid) < 0.01, "the tool does not reach the switch"
    assert overlap(rod(x, y, be.PCB_T, be.PCB_T + SWITCH_TOP_MAX + 0.1, 3.0), lid) < 0.01, "the lid touches the switch"


def test_reset_tool_cannot_miss_the_switch(lid):
    """Pushed sideways as far as it goes, the tool still covers the middle of the button."""
    x, y = be.SW1_XY
    off = SWITCH_BUTTON_D / 2
    for dx, dy in ((off, 0), (-off, 0), (0, off), (0, -off)):
        assert overlap(rod(x + dx, y + dy, be.PCB_T + SWITCH_TOP_MAX + 0.5, be.Z_LID_TOP, RESET_TOOL_D), lid) > 0.1


def test_lid_labels_name_the_nets_of_the_board():
    text = (RELEASE / "main.kicad_pcb").read_text()
    nets = {}
    for block in re.split(r"\n\t\(footprint ", text)[1:]:
        ref = re.search(r'"Reference" "([^"]+)"', block)[1]
        for number, net in re.findall(r'\(pad "(\d+)".*?\(net (?:\d+ )?"([^"]+)"\)', block, re.DOTALL):
            nets[ref, number] = net
    labels = [(label, x, y) for label, (x, y), _, rot in be.lid_legends() if rot == 90 and label not in ("USB", "ANT")]
    assert len(labels) == 22
    for ref, number, x, y in terminal_pins():
        label = next(name for name, lx, ly in labels if abs(lx - x) < 0.5 and (ly < be.PCB_H / 2) == (y < be.PCB_H / 2))
        relay = {"J3A": "R1", "J3B": "R2"}.get(ref)
        assert nets[ref, number] == (f"{relay}_{label}" if relay else LABEL_NETS[label]), f"{ref}.{number} is labelled {label}"
