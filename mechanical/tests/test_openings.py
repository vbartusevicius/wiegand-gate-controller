"""Bodies of the real size pushed through every opening of the exported parts."""

import json
import math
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
STRAIN_MAX = 0.025  # PA12 flexure, repeated use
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


def reset_tab(lid, angle=0.0):
    """The lever over SW1, turned down by angle: an end-loaded cantilever turns about a line 2/3 of its length back."""
    x, y = be.SW1_XY
    tab = be.BUTTON_TAB
    half = tab["pad"] / 2 + tab["slot"] / 2
    root = y - tab["arm_len"]
    lever = lid.intersect(cq.Workplane("XY").box(2 * half, y + half + 3 - root, 30, centered=(True, False, False)).translate((x, root, 0)))
    pivot = (x, y - tab["arm_len"] * 2 / 3, be.Z_LID_TOP - tab["thickness"] / 2)
    return lever.rotate(pivot, (x + 1, *pivot[1:]), -math.degrees(angle))


def reset_tab_limit():
    tab = be.BUTTON_TAB
    return STRAIN_MAX * tab["arm_len"] / tab["thickness"]


def test_a_finger_can_press_the_reset_button(lid):
    x, y = be.SW1_XY
    pressed = rod(x, y, be.PCB_T, be.PCB_T + SWITCH_TOP_MIN - SWITCH_TRAVEL_MAX, SWITCH_BUTTON_D)
    assert overlap(pressed, reset_tab(lid, reset_tab_limit())) > 0.001, "the lever strains too far before the switch closes"


def test_reset_button_is_free_at_rest(lid):
    x, y = be.SW1_XY
    assert overlap(rod(x, y, be.PCB_T, be.PCB_T + SWITCH_TOP_MAX + 0.1, 3.0), lid) < 0.01, "the lid presses the switch"


def test_reset_lever_touches_only_its_switch(lid):
    parts = [c for c in json.loads((RELEASE / "components_main.json").read_text()) if c["ref"] != "SW1"]
    near = [c for c in parts if abs(c["x"] - be.SW1_XY[0]) < 12 and abs(c["y"] - be.SW1_XY[1]) < 12]
    assert near
    for step in range(5):
        lever = reset_tab(lid, reset_tab_limit() * step / 4)
        for c in near:
            b = c["body"]
            body = cq.Workplane("XY").box(b["x1"] - b["x0"], b["y1"] - b["y0"], c["height"], centered=False) \
                .translate((b["x0"], b["y0"], be.PCB_T))
            assert overlap(body, lever) < 0.001, f"the pressed lever hits {c['ref']}"


def test_reset_lever_is_rooted_on_the_bottom_side_only(lid):
    x, y = be.SW1_XY
    tab = be.BUTTON_TAB
    ring = tab["pad"] / 2 + tab["slot"] / 2
    z = be.Z_LID_TOP - tab["thickness"] / 2
    solid = lid.val()
    side = tab["arm"] / 2 + tab["slot"] / 2
    around = [(ring * math.cos(math.radians(a)), ring * math.sin(math.radians(a))) for a in range(0, 181, 15)]
    along = [(s * side, -tab["arm_len"] * part / 5) for s in (-1, 1) for part in range(5)]
    closed = [(dx, dy) for dx, dy in around + along if solid.isInside(cq.Vector(x + dx, y + dy, z))]
    assert not closed, f"the slot is closed at {closed}"
    assert solid.isInside(cq.Vector(x, y - tab["arm_len"] - 0.3, z)), "the lever has no root"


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
