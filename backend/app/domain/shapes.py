"""Maze templates: which cells of the width x height box belong to the maze, and
where it starts and ends.

A shape's cells must form one 4-connected region. To add a template, write a
`(width, height, seed) -> Template` function and register it in SHAPES. The same
seed must always give the same template, because /api/solve rebuilds the maze.
"""

from __future__ import annotations

import math
import random
from collections.abc import Callable
from dataclasses import dataclass
from functools import lru_cache

Cell = tuple[int, int]  # (row, col)


@dataclass(frozen=True)
class Template:
    cells: frozenset[Cell]
    start: Cell
    goal: Cell
    # shortest route should be at least this many times the straight-line (grid) distance
    min_detour: float = 0.0


def _inside(polygon: list[tuple[float, float]], x: float, y: float) -> bool:
    """Even-odd ray test."""
    inside = False
    for (x1, y1), (x2, y2) in zip(polygon, polygon[1:] + polygon[:1]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            inside = not inside
    return inside


def _rasterise(polygon: list[tuple[float, float]], width: int, height: int) -> frozenset[Cell]:
    """Cells whose centre lies in the polygon, after stretching it over the whole box."""
    xs, ys = [x for x, _ in polygon], [y for _, y in polygon]
    scaled = [
        ((x - min(xs)) / (max(xs) - min(xs)) * width, (y - min(ys)) / (max(ys) - min(ys)) * height)
        for x, y in polygon
    ]
    return frozenset((r, c) for r in range(height) for c in range(width) if _inside(scaled, c + 0.5, r + 0.5))


def _rectangle(width: int, height: int, seed: int) -> Template:
    """Start on one short side, exit mirrored through the centre on the other.

    Using the short sides means the route always has to cross the long way.
    """
    cells = frozenset((r, c) for r in range(height) for c in range(width))
    rng = random.Random(f"rectangle:{seed}")  # separate from the wall-carving random stream
    if width >= height:
        start = (rng.randrange(height), rng.choice((0, width - 1)))
    else:
        start = (rng.choice((0, height - 1)), rng.randrange(width))
    return Template(cells, start, (height - 1 - start[0], width - 1 - start[1]))


@lru_cache(maxsize=64)
def _star_outline(width: int, height: int, turns: int) -> tuple[frozenset[Cell], tuple[Cell, ...]]:
    """Cells and the five tip cells of a star turned `turns` quarter turns clockwise."""
    # draw upright in the box as it will be before turning, then turn the cells
    w, h = (height, width) if turns % 2 else (width, height)
    points = []
    for i in range(10):  # five tips (radius 1) alternating with five inner corners
        angle = -math.pi / 2 + i * math.pi / 5
        radius = 1.0 if i % 2 == 0 else 0.5
        points.append((radius * math.cos(angle), radius * math.sin(angle)))
    cells = _rasterise(points, w, h)

    xs, ys = [x for x, _ in points], [y for _, y in points]
    tips = []
    for x, y in points[::2]:
        tx = (x - min(xs)) / (max(xs) - min(xs)) * w
        ty = (y - min(ys)) / (max(ys) - min(ys)) * h
        tips.append(min(sorted(cells), key=lambda p: (p[1] + 0.5 - tx) ** 2 + (p[0] + 0.5 - ty) ** 2))

    for _ in range(turns):
        cells = frozenset((c, h - 1 - r) for r, c in cells)
        tips = [(c, h - 1 - r) for r, c in tips]
        w, h = h, w
    return cells, tuple(tips)


def _star(width: int, height: int, seed: int) -> Template:
    """A star pointing up, right, down or left, entered and left through two of its tips."""
    rng = random.Random(f"star:{seed}")  # separate from the wall-carving random stream
    cells, tips = _star_outline(width, height, rng.randrange(4))
    first = rng.randrange(5)
    # never a neighbouring tip, so the route has to cross the star
    second = (first + rng.choice((2, 3))) % 5
    return Template(cells, tips[first], tips[second], min_detour=1.4)


def _nearest(cells: frozenset[Cell], x: float, y: float) -> Cell:
    """The cell whose centre is closest to the point (x across, y down)."""
    return min(sorted(cells), key=lambda p: (p[1] + 0.5 - x) ** 2 + (p[0] + 0.5 - y) ** 2)


def _circle(width: int, height: int, seed: int) -> Template:
    """A blocky disc: start anywhere on the rim, finish on the opposite side."""
    rx, ry = width / 2, height / 2
    cells = frozenset(
        (r, c)
        for r in range(height)
        for c in range(width)
        if ((c + 0.5 - rx) / rx) ** 2 + ((r + 0.5 - ry) / ry) ** 2 <= 1
    )
    rng = random.Random(f"circle:{seed}")
    angle = rng.uniform(0, 2 * math.pi)

    def rim(a: float) -> Cell:
        # aim just outside the disc so the nearest cell is always on the rim
        return _nearest(cells, rx + 1.2 * rx * math.cos(a), ry + 1.2 * ry * math.sin(a))

    return Template(cells, rim(angle), rim(angle + math.pi), min_detour=1.2)


# right half of an upright butterfly in a 1 x 1 box, from the top notch down to the bottom notch
_BUTTERFLY_HALF = [
    (0.5, 0.28), (0.7, 0.12), (0.88, 0.0), (1.0, 0.1), (0.97, 0.38),
    (0.8, 0.52), (0.94, 0.62), (0.9, 0.9), (0.7, 1.0), (0.5, 0.76),
]


def _butterfly(width: int, height: int, seed: int) -> Template:
    """Enter on one wing and leave on a wing of the other side."""
    outline = _BUTTERFLY_HALF + [(1 - x, y) for x, y in reversed(_BUTTERFLY_HALF)]
    cells = _rasterise(outline, width, height)
    rng = random.Random(f"butterfly:{seed}")
    # outer points of the upper and lower wings, as fractions of the box (right side)
    wings = [(0.93, 0.07), (0.87, 0.93)]
    side = rng.choice((False, True))  # True: start on the left wing

    def tip(left: bool) -> Cell:
        x, y = rng.choice(wings)
        return _nearest(cells, (1 - x if left else x) * width, y * height)

    return Template(cells, tip(side), tip(not side), min_detour=1.2)


SHAPES: dict[str, Callable[[int, int, int], Template]] = {
    "rectangle": _rectangle,
    "star": _star,
    "circle": _circle,
    "butterfly": _butterfly,
}


def template(shape: str, width: int, height: int, seed: int) -> Template:
    return SHAPES[shape](width, height, seed)
