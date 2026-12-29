"""Raytraced 3D views of the main board for the README.

    python3 hardware/scripts/readme_board_renders.py      (eda container)

Writes docs/images/pcb-{top,bottom}.png.
"""

import pcbnew
from boardkit import project

BOARD = "main"
PX_PER_MM = 18
MARGIN_MM = 8  # connectors overhang the board edge
ZOOM = 1.3


def render(side: str) -> None:
    source = project.layout_path(BOARD)
    box = pcbnew.LoadBoard(str(source)).GetBoardEdgesBoundingBox()
    width, height = (round((pcbnew.ToMM(size) + MARGIN_MM) * PX_PER_MM) for size in (box.GetWidth(), box.GetHeight()))
    out = project.REPO / "docs/images" / f"pcb-{side}.png"
    project.run("kicad-cli", "pcb", "render", "--output", str(out), "--side", side, "--background", "transparent",
                "--quality", "high", "--zoom", str(ZOOM), "--width", str(width), "--height", str(height), str(source))
    print(f"wrote {out.relative_to(project.REPO)}")


def main() -> None:
    for side in ("top", "bottom"):
        render(side)


if __name__ == "__main__":
    main()
