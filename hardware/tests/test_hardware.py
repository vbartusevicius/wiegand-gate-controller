"""Hardware verification tests (`eda` container)."""

import csv
import json
import subprocess
from pathlib import Path

import pcbnew
import yaml
from shapely.geometry import LineString, Point, Polygon, box

REPO = Path("/work")
SPEC = yaml.safe_load((REPO / "hardware/product/spec.yaml").read_text())
VARIANT = SPEC["active_variant"]

# XIAO antenna all-layer copper keepout (mm, board coordinates y-up; pcbnew y is negated)
XIAO_ANT_MM = {"x0": 21.5, "y0": 21.0, "x1": 23.7, "y1": 33.0}
XIAO_ANT = box(XIAO_ANT_MM["x0"], -XIAO_ANT_MM["y1"], XIAO_ANT_MM["x1"], -XIAO_ANT_MM["y0"])
CU_LAYERS = {pcbnew.F_Cu: "F.Cu", pcbnew.In1_Cu: "In1.Cu", pcbnew.In2_Cu: "In2.Cu", pcbnew.B_Cu: "B.Cu"}

BACK_MAX_HEIGHT_MM = 2.7   # enclosure THT_DROP 3.2 mm minus >= 0.5 mm clearance
UNDER_U3_MAX_HEIGHT_MM = 4.5  # Samtec CES-107 socket height 5.08 mm minus >= 0.5 mm


def _mm(v):
    return pcbnew.ToMM(v)


def _zone_polys(zone, layer):
    ps = zone.GetFilledPolysList(layer)
    polys = []
    for i in range(ps.OutlineCount()):
        ext = ps.Outline(i)
        if ext.PointCount() < 3:
            continue
        shell = [(_mm(ext.CPoint(k).x), _mm(ext.CPoint(k).y)) for k in range(ext.PointCount())]
        holes = [
            [(_mm(hr.CPoint(k).x), _mm(hr.CPoint(k).y)) for k in range(hr.PointCount())]
            for hr in (ps.Hole(i, h) for h in range(ps.HoleCount(i)))
        ]
        polys.append(Polygon(shell, holes))
    return polys


def _zone_outline_polys(zone):
    ps = zone.Outline()
    polys = []
    for i in range(ps.OutlineCount()):
        ext = ps.Outline(i)
        if ext.PointCount() >= 3:
            polys.append(Polygon([(_mm(ext.CPoint(k).x), _mm(ext.CPoint(k).y)) for k in range(ext.PointCount())]))
    return polys


def test_board_routed_and_drc_clean():
    pcb_path = REPO / "hardware/layout" / VARIANT / "main/main.kicad_pcb"
    assert pcb_path.exists()
    board = pcbnew.LoadBoard(str(pcb_path))
    pcbnew.ZONE_FILLER(board).Fill(board.Zones())
    board.BuildConnectivity()
    assert board.GetConnectivity().GetUnconnectedCount(False) == 0

    report = REPO / "hardware/build" / VARIANT / "main/test_drc.json"
    subprocess.run(
        ["kicad-cli", "pcb", "drc", "--format", "json", "--output", str(report), str(pcb_path)],
        check=True,
        capture_output=True,
    )
    drc = json.loads(report.read_text())
    errors = [v for v in drc["violations"] if v["severity"] == "error"]
    assert errors == [], f"DRC errors: {errors}"


def test_release_files_exist():
    rel = REPO / "hardware/releases" / VARIANT
    for f in (
        "order_lcsc.csv",
        "order_elsewhere.csv",
        "assembly_parts.csv",
        "main/main_gerbers.zip",
        "main/main_odb.zip",
        "main/main_bom_jlc.csv",
        "main/main_cpl_jlc.csv",
        "main/main_bom.csv",
        "main/main_cpl.csv",
    ):
        assert (rel / f).exists(), f"missing release artifact {f}"


def test_xiao_ant_copper_keepout_all_layers():
    """Zero tracks, zero vias, and zero filled-zone copper may touch the XIAO
    antenna region on any of the 4 copper layers (R1 all-layer RF keepout)."""
    pcb_path = REPO / "hardware/releases" / VARIANT / "main/main.kicad_pcb"
    assert pcb_path.exists(), "run release.py first"
    board = pcbnew.LoadBoard(str(pcb_path))
    pcbnew.ZONE_FILLER(board).Fill(board.Zones())

    # An explicit rule-area zone covering the whole antenna region on all 4 layers must exist
    rule_areas = [z for z in board.Zones() if z.GetIsRuleArea()]
    covering = [
        z for z in rule_areas
        if all(z.IsOnLayer(lyr) for lyr in CU_LAYERS)
        and any(p.covers(XIAO_ANT) for p in _zone_outline_polys(z))
    ]
    assert covering, "no all-copper-layer rule area covering xiao_ant"
    zone = covering[0]
    assert zone.GetDoNotAllowTracks() and zone.GetDoNotAllowVias() and zone.GetDoNotAllowZoneFills()

    violations = []
    for tr in board.GetTracks():
        if tr.GetClass() == "PCB_VIA":
            via = Point(_mm(tr.GetPosition().x), _mm(tr.GetPosition().y)).buffer(_mm(tr.GetWidth(pcbnew.F_Cu)) / 2)
            if via.intersection(XIAO_ANT).area > 0:
                violations.append(f"via {tr.GetNetname()}")
            continue
        lyr = tr.GetLayer()
        if lyr not in CU_LAYERS:
            continue
        seg = LineString(
            [(_mm(tr.GetStart().x), _mm(tr.GetStart().y)), (_mm(tr.GetEnd().x), _mm(tr.GetEnd().y))]
        ).buffer(_mm(tr.GetWidth()) / 2)
        if seg.intersection(XIAO_ANT).area > 0:
            violations.append(f"track {tr.GetNetname()} on {CU_LAYERS[lyr]}")

    for zidx, z in enumerate(board.Zones()):
        if z.GetIsRuleArea():
            continue
        for lyr, name in CU_LAYERS.items():
            if not z.IsOnLayer(lyr):
                continue
            for poly in _zone_polys(z, lyr):
                if poly.intersection(XIAO_ANT).area > 0:
                    violations.append(f"zone {zidx} fill on {name}")
    assert violations == [], f"copper inside xiao_ant: {violations}"


def test_all_components_have_explicit_datasheet_heights():
    """Every placed footprint must resolve to an explicit datasheet height
    (ref override or footprint_heights entry -- no default fallback), every
    B.Cu part must clear the 3.2 mm enclosure base drop by >= 0.5 mm, and every
    F.Cu part under the U3 XIAO module must clear the 5.08 mm sockets."""
    comps_path = REPO / "hardware/build" / VARIANT / "main/components_main.json"
    assert comps_path.exists()
    comps = json.loads(comps_path.read_text())
    assert comps
    for c in comps:
        assert c.get("height") is not None and c["height"] > 0, f"{c['ref']} has no explicit height"
    tall_back = [f"{c['ref']}={c['height']}" for c in comps if c["side"] == "back" and c["height"] > BACK_MAX_HEIGHT_MM]
    assert tall_back == [], f"B.Cu parts exceed {BACK_MAX_HEIGHT_MM} mm: {tall_back}"

    u3 = next(c for c in comps if c["ref"] == "U3")
    u3b = u3["bbox"]
    under_u3 = [
        f"{c['ref']}={c['height']}"
        for c in comps
        if c["ref"] != "U3" and c["side"] == "front"
        and c["bbox"]["x0"] < u3b["x1"] and c["bbox"]["x1"] > u3b["x0"]
        and c["bbox"]["y0"] < u3b["y1"] and c["bbox"]["y1"] > u3b["y0"]
        and c["height"] > UNDER_U3_MAX_HEIGHT_MM
    ]
    assert under_u3 == [], f"F.Cu parts under U3 exceed {UNDER_U3_MAX_HEIGHT_MM} mm: {under_u3}"


def test_both_xiao_versions_are_in_the_parts_list():
    """Either XIAO version may be bought. Both need trimmed pins: the sockets
    take 2.62-4.06 mm (Samtec CES catalogue page F-226)."""
    rows = list(csv.DictReader((REPO / "hardware/releases" / VARIANT / "assembly_parts.csv").open()))
    text = {r[next(iter(r))]: " ".join(r.values()) for r in rows}
    xiao = text["MCU module (socketed)"]
    assert "102010636" in xiao and "113991254" in xiao
    assert "trim the pins to 3.5 mm" in xiao
    assert "CES-107-01" in text["XIAO sockets (hand-soldered)"]
