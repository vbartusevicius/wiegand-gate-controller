"""The released gerbers must print exactly the board's own silkscreen (no BOM fields such as MPN or LCSC)."""

import re
import shutil
import subprocess
import zipfile
from pathlib import Path

import pytest

RELEASE = Path(__file__).resolve().parents[1] / "releases" / "v1"
BOARDS = sorted(p.parent.name for p in RELEASE.glob("*/*_gerbers.zip"))
STROKE = re.compile(r"X(-?\d+)Y(-?\d+).*?D0[12]\*")


def strokes(gerber: str) -> set[tuple[int, int]]:
    return {(round(int(x) / 5e4), round(int(y) / 5e4)) for x, y in STROKE.findall(gerber)}


def test_release_has_boards():
    assert BOARDS


@pytest.mark.parametrize("board", BOARDS)
def test_released_silkscreen_matches_board(board, tmp_path):
    for source in (RELEASE / board).glob(f"{board}.kicad_*"):
        shutil.copy(source, tmp_path)
    subprocess.run(
        ["kicad-cli", "pcb", "export", "gerbers", "--layers", "F.Silkscreen,B.Silkscreen", "--no-protel-ext",
         "--output", f"{tmp_path}/", str(tmp_path / f"{board}.kicad_pcb")],
        check=True, capture_output=True,
    )
    with zipfile.ZipFile(RELEASE / board / f"{board}_gerbers.zip") as released:
        names = [n for n in released.namelist() if n.endswith("_Silkscreen.gbr")]
        assert names, f"{board}: no silkscreen in the release"
        for name in names:
            extra = strokes(released.read(name).decode()) ^ strokes((tmp_path / name).read_text())
            assert not extra, f"{board}/{name}: {len(extra)} silkscreen points differ from the board file"
