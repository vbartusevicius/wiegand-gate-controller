"""Render colored 3D enclosure views (base, lid, assembly, exploded) via offscreen VTK (`cad` container)."""

import re
import sys
from pathlib import Path

import cadquery as cq
import vtk
from OCP.BRep import BRep_Tool
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.IFSelect import IFSelect_RetDone
from OCP.STEPCAFControl import STEPCAFControl_Reader
from OCP.TCollection import TCollection_ExtendedString
from OCP.TDF import TDF_LabelSequence
from OCP.TDocStd import TDocStd_Document
from OCP.TopAbs import TopAbs_FACE, TopAbs_REVERSED
from OCP.TopExp import TopExp_Explorer
from OCP.TopLoc import TopLoc_Location
from OCP.TopoDS import TopoDS
from OCP.TopTools import TopTools_IndexedMapOfShape
from OCP.XCAFApp import XCAFApp_Application
from OCP.XCAFDoc import XCAFDoc_DocumentTool
from OCP.XCAFPrs import XCAFPrs, XCAFPrs_IndexedDataMapOfShapeStyle

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / "mechanical/scripts"))
import build_enclosure as be

BUILD = REPO / "mechanical/build/v1"
OUT = BUILD / "renders"

BASE_RGB = (0.28, 0.30, 0.34)
LID_RGB = (0.68, 0.71, 0.75)
LEGEND_RGB = (0.12, 0.13, 0.15)
LED_RGB = (0.22, 0.72, 0.38)
STEEL_RGB = (0.72, 0.74, 0.78)

# How far each layer is lifted in the exploded view, mm
LIFT = {"nuts": -16.0, "base": 0.0, "board": 30.0, "lid": 62.0, "screws": 92.0}

SVG_OPT = {
    "width": 1000,
    "height": 750,
    "marginLeft": 30,
    "marginTop": 30,
    "showAxes": False,
    "projectionDir": (-1.75, 1.1, 5.0),
    "strokeWidth": 0.45,
    "strokeColor": (20, 20, 20),
    "hiddenColor": (180, 180, 180),
    "showHidden": True,
}


def fix_svg_canvas(svg_path: Path) -> None:
    text = svg_path.read_text()
    m_tf = re.search(r'transform="scale\(([^,]+),\s*([^)]+)\)\s*translate\(([^,]+),\s*([^)]+)\)"', text)
    nums = re.findall(r"[ML](-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)", text)
    if m_tf and nums:
        sx, sy, tx, ty = (float(v) for v in m_tf.groups())
        xs = [(float(x) + tx) * sx for x, _ in nums]
        ys = [(float(y) + ty) * sy for _, y in nums]
        x0, x1 = min(xs), max(xs)
        y0, y1 = min(ys), max(ys)
        pad = max(x1 - x0, y1 - y0) * 0.08
        vx, vy, vw, vh = x0 - pad, y0 - pad, (x1 - x0) + 2 * pad, (y1 - y0) + 2 * pad
        text = re.sub(
            r'width="[^"]+"\s*height="[^"]+"',
            f'width="1000" height="750" viewBox="{vx:.2f} {vy:.2f} {vw:.2f} {vh:.2f}"',
            text,
            count=1,
        )
        bg = f'\n  <rect x="{vx:.2f}" y="{vy:.2f}" width="{vw:.2f}" height="{vh:.2f}" fill="#ffffff"/>'
    else:
        bg = '\n  <rect width="100%" height="100%" fill="#ffffff"/>'
    text = re.sub(r"(<svg\b[^>]*>)", r"\1" + bg, text, count=1)
    svg_path.write_text(text)


def make_actor(shape: cq.Workplane, rgb: tuple[float, float, float], opacity: float = 1.0) -> vtk.vtkActor:
    vertices, faces = shape.val().tessellate(0.08, 0.15)
    points = vtk.vtkPoints()
    for v in vertices:
        points.InsertNextPoint(v.x, v.y, v.z)
    polys = vtk.vtkCellArray()
    for face in faces:
        polys.InsertNextCell(3, face)
    data = vtk.vtkPolyData()
    data.SetPoints(points)
    data.SetPolys(polys)
    normals = vtk.vtkPolyDataNormals()
    normals.SetInputData(data)
    normals.SetFeatureAngle(35)
    mapper = vtk.vtkPolyDataMapper()
    mapper.SetInputConnection(normals.GetOutputPort())
    actor = vtk.vtkActor()
    actor.SetMapper(mapper)
    actor.GetProperty().SetColor(*rgb)
    actor.GetProperty().SetOpacity(opacity)
    actor.GetProperty().SetDiffuse(0.78)
    actor.GetProperty().SetSpecular(0.18)
    actor.GetProperty().SetSpecularPower(22)
    return actor


def render_colored_png(
    name: str,
    items: list[tuple[cq.Workplane, tuple[float, float, float], float]],
    *,
    extra: list[vtk.vtkActor] = (),
    size: tuple[int, int] = (1200, 900),
    eye: tuple[float, float, float] = (-105, 65, 145),
    up: tuple[float, float, float] = (0, 1, 0),
    zoom: float = 1.18,
) -> None:
    renderer = vtk.vtkRenderer()
    renderer.SetBackground(1.0, 1.0, 1.0)
    for shape, rgb, opacity in items:
        renderer.AddActor(make_actor(shape, rgb, opacity))
    for actor in extra:
        renderer.AddActor(actor)

    light_key = vtk.vtkLight()
    light_key.SetPosition(-120, 80, 180)
    light_key.SetFocalPoint(be.PCB_W / 2, be.PCB_H / 2, 10)
    light_key.SetIntensity(0.85)
    renderer.AddLight(light_key)

    light_fill = vtk.vtkLight()
    light_fill.SetPosition(140, -90, 120)
    light_fill.SetFocalPoint(be.PCB_W / 2, be.PCB_H / 2, 10)
    light_fill.SetIntensity(0.45)
    renderer.AddLight(light_fill)

    win = vtk.vtkRenderWindow()
    win.SetOffScreenRendering(1)
    win.SetMultiSamples(4)
    win.SetSize(*size)
    win.AddRenderer(renderer)

    cam = renderer.GetActiveCamera()
    cx, cy, cz = be.PCB_W / 2, be.PCB_H / 2, 9.0
    cam.SetFocalPoint(cx, cy, cz)
    cam.SetPosition(cx + eye[0], cy + eye[1], cz + eye[2])
    cam.SetViewUp(*up)
    renderer.ResetCamera()
    cam.Zoom(zoom)
    win.Render()

    grab = vtk.vtkWindowToImageFilter()
    grab.SetInput(win)
    grab.Update()
    writer = vtk.vtkPNGWriter()
    writer.SetFileName(str(OUT / f"{name}.png"))
    writer.SetInputConnection(grab.GetOutputPort())
    writer.Write()


def render_svg(shape: cq.Workplane, name: str, *, show_hidden: bool = True) -> None:
    svg_path = OUT / f"{name}.svg"
    opt = dict(SVG_OPT, showHidden=show_hidden)
    cq.exporters.export(shape, str(svg_path), exportType="SVG", opt=opt)
    fix_svg_canvas(svg_path)


def board_model() -> Path:
    """The board with its 3D parts: this build's, else the released one (CI builds the enclosure without KiCad)."""
    for root in (REPO / "hardware/build/v1", REPO / "hardware/releases/v1"):
        path = root / "main/main.step"
        if path.exists():
            return path
    raise FileNotFoundError("No main.step: release the board before rendering the enclosure")


def faces_by_colour(path: Path) -> dict[tuple[float, float, float], list]:
    """Every face of a STEP file under its own colour, else that of the body it belongs to."""
    app = XCAFApp_Application.GetApplication_s()
    document = TDocStd_Document(TCollection_ExtendedString("board"))
    app.InitDocument(document)
    reader = STEPCAFControl_Reader()
    reader.SetColorMode(True)
    if reader.ReadFile(str(path)) != IFSelect_RetDone or not reader.Transfer(document):
        raise ValueError(f"Cannot read {path}")
    roots = TDF_LabelSequence()
    XCAFDoc_DocumentTool.ShapeTool_s(document.Main()).GetFreeShapes(roots)
    styled = []
    for k in range(1, roots.Length() + 1):
        styles = XCAFPrs_IndexedDataMapOfShapeStyle()
        XCAFPrs.CollectStyleSettings_s(roots.Value(k), TopLoc_Location(), styles)
        styled += [(styles.FindKey(n), styles.FindFromIndex(n)) for n in range(1, styles.Extent() + 1)]
    seen, colours = TopTools_IndexedMapOfShape(), {}
    # A face's own style comes before that of its solid or compound
    for shape, style in sorted(styled, key=lambda item: -int(item[0].ShapeType())):
        if not style.IsSetColorSurf():
            continue
        c = style.GetColorSurf()
        BRepMesh_IncrementalMesh(shape, 0.08, False, 0.4, True)
        faces = TopExp_Explorer(shape, TopAbs_FACE)
        while faces.More():
            known = seen.Extent()
            if seen.Add(faces.Current()) > known:
                # OpenCASCADE keeps colours linear; VTK shades in sRGB
                rgb = tuple(round(v ** (1 / 2.2), 2) for v in (c.Red(), c.Green(), c.Blue()))
                colours.setdefault(rgb, []).append(TopoDS.Face_s(faces.Current()))
            faces.Next()
    return colours


def board_actors(path: Path, lift: float) -> list[vtk.vtkActor]:
    """The board and its parts, one actor per colour. KiCad's STEP has the enclosure's frame."""
    actors = []
    for (r, g, b), faces in faces_by_colour(path).items():
        points, polys = vtk.vtkPoints(), vtk.vtkCellArray()
        for face in faces:
            at = TopLoc_Location()
            mesh = BRep_Tool.Triangulation_s(face, at)
            if mesh is None:
                continue
            first, move = points.GetNumberOfPoints() - 1, at.Transformation()
            for n in range(1, mesh.NbNodes() + 1):
                v = mesh.Node(n).Transformed(move)
                points.InsertNextPoint(v.X(), v.Y(), v.Z() + lift)
            for n in range(1, mesh.NbTriangles() + 1):
                corners = [first + index for index in mesh.Triangle(n).Get()]
                polys.InsertNextCell(3, corners[::-1] if face.Orientation() == TopAbs_REVERSED else corners)
        data = vtk.vtkPolyData()
        data.SetPoints(points)
        data.SetPolys(polys)
        normals = vtk.vtkPolyDataNormals()
        normals.SetInputData(data)
        normals.SetFeatureAngle(35)
        mapper = vtk.vtkPolyDataMapper()
        mapper.SetInputConnection(normals.GetOutputPort())
        actor = vtk.vtkActor()
        actor.SetMapper(mapper)
        actor.GetProperty().SetColor(r, g, b)
        actor.GetProperty().SetAmbient(0.2)
        actor.GetProperty().SetDiffuse(0.8)
        actors.append(actor)
    return actors


def fasteners() -> tuple[cq.Workplane, cq.Workplane]:
    """The four screws and nuts where they sit in the closed enclosure."""
    screws, nuts = cq.Workplane("XY"), cq.Workplane("XY")
    for ex, ey in be.EARS:
        at = cq.Workplane("XY").workplane(offset=be.Z_SCREW_SEAT).center(ex, ey)
        head = at.circle(be.SCREW_HEAD_D / 2).extrude(be.SCREW_HEAD_H)
        socket = at.workplane(offset=be.SCREW_HEAD_H - 1.5).polygon(6, 2.5, circumscribed=True).extrude(1.6)
        screws = screws.add(head.union(at.circle(1.5).extrude(-be.SCREW_LEN)).cut(socket))
        nut = cq.Workplane("XY").workplane(offset=be.Z_BASE_BOT + be.NUT_POCKET_DEPTH - be.NUT_H).center(ex, ey)
        nuts = nuts.add(nut.polygon(6, be.NUT_AF, circumscribed=True).circle(1.5).extrude(be.NUT_H))
    return tuple(cq.Workplane("XY").newObject([cq.Compound.makeCompound(w.solids().vals())]) for w in (screws, nuts))


def render_exploded(base, lid, legend) -> None:
    screws, nuts = fasteners()
    layers = [
        (nuts, STEEL_RGB, 1.0, "nuts"),
        (base, BASE_RGB, 1.0, "base"),
        (lid, LID_RGB, 1.0, "lid"),
        (screws, STEEL_RGB, 1.0, "screws"),
        *((shape, rgb, opacity, "lid") for shape, rgb, opacity in legend),
    ]
    items = [(shape.translate((0, 0, LIFT[layer])), rgb, opacity) for shape, rgb, opacity, layer in layers]
    render_colored_png(
        "exploded",
        items,
        extra=board_actors(board_model(), LIFT["board"]),
        size=(1200, 1500),
        eye=(-100, -150, 105),
        up=(0, 0, 1),
        zoom=1.25,
    )


def lid_legend_inlay() -> list[tuple[cq.Workplane, tuple[float, float, float], float]]:
    items = [(s, LEGEND_RGB, 1.0) for s in be.make_lid_legend_solids(be.Z_LID_TOP - 0.01, 0.42)]
    for lx, ly in (be.LED_NET_XY, be.LED_GATE_XY):
        glow = cq.Workplane("XY").workplane(offset=be.Z_LID_TOP - 0.15).center(lx, ly).circle(1.3).extrude(0.16)
        items.append((glow, LED_RGB, 0.75))
    return items


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    base_step = BUILD / "base.step"
    lid_step = BUILD / "lid.step"
    if not (base_step.exists() and lid_step.exists()):
        raise FileNotFoundError("Run build_enclosure.py before render_assembly3d.py")

    base_s = cq.importers.importStep(str(base_step))
    lid_s = cq.importers.importStep(str(lid_step))
    legend = lid_legend_inlay()

    render_svg(base_s, "base", show_hidden=True)
    render_colored_png("base", [(base_s, BASE_RGB, 1.0)])

    render_svg(lid_s, "lid", show_hidden=True)
    render_colored_png("lid", [(lid_s, LID_RGB, 1.0)] + legend)

    closed = cq.Workplane("XY").newObject(
        [cq.Compound.makeCompound(list(base_s.solids().vals()) + list(lid_s.solids().vals()))]
    )
    render_svg(closed, "assembly", show_hidden=False)
    render_colored_png("assembly", [(base_s, BASE_RGB, 1.0), (lid_s, LID_RGB, 1.0)] + legend)
    render_exploded(base_s, lid_s, legend)

    print(f"Rendered colored enclosure views -> {OUT.relative_to(REPO)}")


if __name__ == "__main__":
    main()
