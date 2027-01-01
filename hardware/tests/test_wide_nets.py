import sys
from collections.abc import Iterator
from pathlib import Path
from types import ModuleType

import pcbnew
import pytest

SCRIPTS = str(Path(__file__).resolve().parents[1] / "scripts")


@pytest.fixture(scope="module")
def layout() -> Iterator[ModuleType]:
    """Unloaded again afterwards: the independent gates must not find generator modules."""
    sys.path.insert(0, SCRIPTS)
    import layout as module

    yield module
    sys.path.remove(SCRIPTS)
    for name, loaded in list(sys.modules.items()):
        if (getattr(loaded, "__file__", None) or "").startswith(SCRIPTS):
            del sys.modules[name]


@pytest.mark.parametrize("end", [(7.3, 0.0), (5.0, -5.0), (1.0, 0.0)])
def test_cutting_a_track_keeps_one_unbroken_line(layout: ModuleType, end: tuple[float, float]) -> None:
    board = pcbnew.BOARD()
    net = pcbnew.NETINFO_ITEM(board, "V")
    board.Add(net)
    track = pcbnew.PCB_TRACK(board)
    track.SetStart(pcbnew.VECTOR2I_MM(0, 0))
    track.SetEnd(pcbnew.VECTOR2I_MM(*end))
    track.SetWidth(pcbnew.FromMM(0.3))
    track.SetNet(net)
    board.Add(track)

    layout.split_tracks(board, "V")

    pieces = {(t.GetStart().x, t.GetStart().y): t for t in board.GetTracks()}
    at, seen = (0, 0), 0
    while at in pieces:
        piece = pieces[at]
        assert pcbnew.ToMM(piece.GetLength()) <= 2.001
        assert (piece.GetWidth(), piece.GetNetname()) == (pcbnew.FromMM(0.3), "V")
        at, seen = (piece.GetEnd().x, piece.GetEnd().y), seen + 1
    assert at == tuple(pcbnew.FromMM(v) for v in end)
    assert seen == len(pieces) == len(board.GetTracks())
