"""Mechanical & JLC3DP print-rule tests (`cad` container)."""

import json
from pathlib import Path

import cadquery as cq
import yaml

REPO = Path("/work")
SPEC = yaml.safe_load((REPO / "hardware/product/spec.yaml").read_text())
BUILD = REPO / "mechanical/build" / SPEC["active_variant"]


def test_enclosure_solids_and_dimensions():
    summary = json.loads((BUILD / "enclosure_summary.json").read_text())
    assert summary["base_solids"] == 1
    assert summary["lid_solids"] == 1
    assert summary["plate_solids"] == 2
    assert summary["pcb_mm"] == [
        SPEC["boards"]["main"]["max_outline"]["width"],
        SPEC["boards"]["main"]["max_outline"]["height"],
        SPEC["boards"]["main"]["thickness"],
    ]
    w, d, h = summary["outer_mm"]
    env = SPEC["envelope"]
    assert w <= env["outer_width"]
    assert d <= env["outer_depth"]
    assert h <= env["outer_height"]


def test_print_plate_meshes_valid():
    base = cq.importers.importStep(str(BUILD / "base.step"))
    bb = base.val().BoundingBox()
    assert 90.0 < bb.xlen <= 112.0
    assert 62.0 < bb.ylen <= 66.0
    assert 14.0 <= bb.zlen <= 16.0
    lid = cq.importers.importStep(str(BUILD / "lid.step"))
    lbb = lid.val().BoundingBox()
    assert len(lid.solids().vals()) == 1
    assert 20.0 <= lbb.zlen <= 22.0
    assert lbb.zmin >= SPEC["boards"]["main"]["thickness"]
    assert (BUILD / "print/enclosure_plate.stl").stat().st_size > 10000
    assert (BUILD / "print/base_print.stl").stat().st_size > 5000
    assert (BUILD / "print/lid_print.stl").stat().st_size > 5000
    assert (BUILD / "assembly.step").stat().st_size > 50000
    for view in ("base", "lid", "assembly"):
        assert (BUILD / f"renders/{view}.svg").stat().st_size > 2000
        assert (BUILD / f"renders/{view}.png").stat().st_size > 2000


def test_tht_terminal_clearances_3d_clashes_and_screwdriver_access():
    """Verify 3.5 mm THT screw terminal Z-clearance, wire-entry cutouts, zero 3D component clashes, and screwdriver access."""
    import sys

    sys.path.insert(0, str(REPO / "mechanical/scripts"))
    import build_enclosure as be

    build_comps = REPO / "hardware/build" / SPEC["active_variant"] / "main/components_main.json"
    release_comps = REPO / "hardware/releases" / SPEC["active_variant"] / "main/components_main.json"
    comps_path = build_comps if build_comps.exists() else release_comps
    assert comps_path.exists(), "Run EDA layout sync or release before CAD tests"
    comps = json.loads(comps_path.read_text())

    base = cq.importers.importStep(str(BUILD / "base.step"))
    lid = cq.importers.importStep(str(BUILD / "lid.step"))

    pcb_t = be.PCB_T
    bottom_refs = {"J1", "J2A", "J2B"}
    top_refs = {"J3A", "J3B", "J4", "J5"}
    all_terms = bottom_refs | top_refs

    # 1. Verify all 7 terminals: THT, front-mounted, Z clearance to lid, wire-entry window, and under-PCB THT pin clearance
    found_terms = {}
    for c in comps:
        ref = c["ref"]
        assert c["side"] == "front", f"Expected 0 B.Cu parts for single-sided SMT, found {ref} on back"
        if ref in all_terms:
            found_terms[ref] = c
            assert c["tht"] is True, f"{ref} must be THT"
            h = float(c["height"])
            z_top = pcb_t + h
            lid_clearance = be.Z_CAVITY_TOP - z_top
            assert lid_clearance >= 8.0, f"{ref} lid Z-clearance {lid_clearance:.2f} mm < 8.0 mm"
            assert z_top <= be.Z_SPLIT, f"{ref} top {z_top:.2f} mm exceeds base/lid split {be.Z_SPLIT:.2f} mm"
            # KF350 / LXW128V THT pin length = 3.5 mm -> 1.9 mm below 1.6 mm PCB
            pin_drop = 3.5 - pcb_t
            assert be.THT_DROP - pin_drop >= 1.0, f"{ref} under-PCB THT pin clearance < 1.0 mm"
            bb = c["bbox"]
            cutouts = be.BOTTOM_CUTOUTS if ref in bottom_refs else be.TOP_CUTOUTS
            assert any(x0 + 0.25 <= bb["x0"] and bb["x1"] <= x1 - 0.25 for x0, x1 in cutouts), (
                f"{ref} bbox X [{bb['x0']}, {bb['x1']}] does not fit cleanly inside wall cutouts {cutouts}"
            )
    assert set(found_terms) == all_terms, f"Missing terminal blocks: {all_terms - set(found_terms)}"

    # 2. True 3D CadQuery clash check: no PCB component envelope intersects base or lid solids
    clashes = []
    for c in comps:
        bb = c["bbox"]
        x0, x1, y0, y1 = bb["x0"], bb["x1"], bb["y0"], bb["y1"]
        h = float(c["height"])
        # Shrink slightly by 0.05 mm inside courtyard margin to test physical body envelope against walls/pins/ledges
        wx = max(0.2, (x1 - x0) - 0.1)
        wy = max(0.2, (y1 - y0) - 0.1)
        box = (
            cq.Workplane("XY")
            .workplane(offset=pcb_t)
            .center((x0 + x1) / 2, (y0 + y1) / 2)
            .rect(wx, wy)
            .extrude(h)
        )
        # Skip button SW1 plunger (0.1 mm air gap above SW1) and LED baffles around D6/D7 (open inner cylinder clears LED)
        for part_name, solid in (("base", base), ("lid", lid)):
            inter = box.intersect(solid)
            vol = sum(s.Volume() for s in inter.solids().vals())
            if vol > 0.05:
                clashes.append(f"{c['ref']} vs {part_name} ({vol:.2f} mm^3)")
    assert clashes == [], f"3D component-to-enclosure clashes detected: {clashes}"

    # 3. Vertical screwdriver access check (with lid removed): Ø 3.5 mm vertical shaft above every M2 screw center
    for ref, c in sorted(found_terms.items()):
        z_start = pcb_t + float(c["height"]) + 0.1
        for px, py, pnum in c["pads"]:
            shaft = (
                cq.Workplane("XY")
                .workplane(offset=z_start)
                .center(px, py)
                .circle(1.75)
                .extrude(30.0)
            )
            inter = shaft.intersect(base)
            vol = sum(s.Volume() for s in inter.solids().vals())
            assert vol < 0.01, f"{ref} pin {pnum} screwdriver shaft collides with base ({vol:.2f} mm^3)"
            # Also ensure no neighboring taller PCB component intrudes into the Ø 3.5 mm vertical screwdriver corridor
            for other in comps:
                if other["ref"] == ref:
                    continue
                ob = other["bbox"]
                if ob["x0"] < px + 1.75 and ob["x1"] > px - 1.75 and ob["y0"] < py + 1.75 and ob["y1"] > py - 1.75:
                    raise AssertionError(f"{ref} pin {pnum} screwdriver access blocked by {other['ref']}")
