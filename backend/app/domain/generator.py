"""Random maze generation (DFS carve + extra loops) and junction-graph build."""

from __future__ import annotations

import random
from functools import lru_cache

from .errors import MazeGenerationError
from .maze import DIRS, Exit, Maze
from .shapes import Template, template

# Walls knocked out after carving, as a share of the cells: these are the shortcuts
# that give the player several ways to the exit.
LOOP_RATIO = 0.1
# The game compares the player's route with the shortest one, so there must be a choice:
MIN_ROUTES = 4  # routes to the exit that never cross themselves
MIN_LENGTHS = 3  # different step counts among them
# A shortest route with long straight runs can be picked out by eye, so it has to bend:
STRAIGHT_WEIGHT = 0.25  # how likely the carver is to go straight on, compared with turning
MAX_STRAIGHT = 4  # most steps in one direction on the shortest route
MIN_TURN_SHARE = 0.45  # share of its steps that change direction
MIN_DETOUR = 1.3  # its length compared with the straight-line (grid) distance
# From this many cells (the Giant 30x20 rectangle) a maze is hard enough already, and
# searching for a bending route is too slow, so the four rules above are not applied.
GIANT_CELLS = 600


def _carve(width: int, height: int, shape: Template, rng: random.Random, extra_ratio: float):
    """Open walls between cells of the shape; cells outside it stay closed."""
    open_cells = [[set() for _ in range(width)] for _ in range(height)]
    visited = [[False] * width for _ in range(height)]
    stack = [shape.start]
    visited[shape.start[0]][shape.start[1]] = True
    arrived: dict[tuple[int, int], int] = {}  # direction each cell was entered with
    while stack:
        r, c = stack[-1]
        options = []
        for d, (dr, dc) in enumerate(DIRS):
            nr, nc = r + dr, c + dc
            if (nr, nc) in shape.cells and not visited[nr][nc]:
                options.append((d, nr, nc))
        if not options:
            stack.pop()
            continue
        if len(shape.cells) < GIANT_CELLS:
            weights = [STRAIGHT_WEIGHT if d == arrived.get((r, c)) else 1.0 for d, _, _ in options]
            d, nr, nc = rng.choices(options, weights)[0]
        else:
            d, nr, nc = rng.choice(options)
        arrived[(nr, nc)] = d
        open_cells[r][c].add(d)
        open_cells[nr][nc].add((d + 2) % 4)
        visited[nr][nc] = True
        stack.append((nr, nc))

    # knock out some walls to create loops, so several routes exist
    walls = []
    for r in range(height):
        for c in range(width):
            if (r, c) not in shape.cells:
                continue
            for d in (1, 2):  # E, S only - each wall once
                dr, dc = DIRS[d]
                nr, nc = r + dr, c + dc
                if (nr, nc) in shape.cells and d not in open_cells[r][c]:
                    walls.append((r, c, d, nr, nc))
    rng.shuffle(walls)
    extra = max(1, int(len(shape.cells) * extra_ratio))
    for r, c, d, nr, nc in walls:
        if extra == 0:
            break
        # keep every cell at degree <= 3 so each decision needs only one qubit
        if len(open_cells[r][c]) >= 3 or len(open_cells[nr][nc]) >= 3:
            continue
        open_cells[r][c].add(d)
        open_cells[nr][nc].add((d + 2) % 4)
        extra -= 1
    return open_cells


def _build_graph(m: Maze) -> None:
    h, w = m.height, m.width
    is_node = [[False] * w for _ in range(h)]
    for r in range(h):
        for c in range(w):
            deg = len(m.open_cells[r][c])
            # deg 0 = outside the shape (every cell of the maze itself is connected)
            if deg not in (0, 2) or (r, c) in (m.start, m.goal):
                is_node[r][c] = True
    index: dict[tuple[int, int], int] = {}
    for r in range(h):
        for c in range(w):
            if is_node[r][c]:
                index[(r, c)] = len(m.nodes)
                m.nodes.append((r, c))
    m.exits = [[] for _ in m.nodes]

    edge_ids: dict[tuple, int] = {}
    for (r, c), ni in index.items():
        for d in sorted(m.open_cells[r][c]):
            cells: list[tuple[int, int]] = []
            cr, cc, cd = r, c, d
            while True:
                dr, dc = DIRS[cd]
                cr, cc = cr + dr, cc + dc
                cells.append((cr, cc))
                if is_node[cr][cc]:
                    break
                back = (cd + 2) % 4
                cd = next(x for x in m.open_cells[cr][cc] if x != back)
            arrive_dir = (cd + 2) % 4
            key = min(((r, c, d), (cr, cc, arrive_dir)))
            eid = edge_ids.setdefault(key, len(edge_ids))
            m.exits[ni].append(Exit(eid, index[(cr, cc)], len(cells), cells))
    m.start_node = index[m.start]
    m.goal_node = index[m.goal]


def _try_generate(width: int, height: int, seed: int, shape: str) -> Maze:
    rng = random.Random(seed)
    t = template(shape, width, height, seed)
    open_cells = _carve(width, height, t, rng, extra_ratio=LOOP_RATIO)
    m = Maze(width, height, seed, open_cells, start=t.start, goal=t.goal, shape=shape)
    _build_graph(m)
    return m


def _offers_a_choice(m: Maze) -> bool:
    lengths = m.route_lengths(m.qubits_needed(), enough=lambda found: _is_choice(found))
    return _is_choice(lengths)


def _is_choice(lengths: list[int]) -> bool:
    return len(lengths) >= MIN_ROUTES and len(set(lengths)) >= MIN_LENGTHS


def _winds_enough(m: Maze, shape: Template) -> bool:
    """Whether the shortest route is long and bendy enough not to be obvious."""
    direct = abs(m.start[0] - m.goal[0]) + abs(m.start[1] - m.goal[1])
    if len(shape.cells) >= GIANT_CELLS:
        return m.dijkstra()[0] >= shape.min_detour * direct
    path = m.shortest_path()
    moves = [(b[0] - a[0], b[1] - a[1]) for a, b in zip(path, path[1:])]
    turns, run, longest = 0, 1, 1
    for before, after in zip(moves, moves[1:]):
        turns += before != after
        run = run + 1 if before == after else 1
        longest = max(longest, run)
    return (
        len(moves) >= max(shape.min_detour, MIN_DETOUR) * direct
        and longest <= MAX_STRAIGHT
        and turns >= MIN_TURN_SHARE * (len(moves) - 1)
    )


def _search_seeds(
    width: int, height: int, seed: int, max_qubits: int, shape: str, attempts: int | None = None
) -> Maze:
    """Generate a maze whose shortest route needs about `max_qubits` decisions.

    Tries seed, seed+1, ... and returns the first maze needing between
    max_qubits-3 and max_qubits qubits (so the puzzle is not trivial) that offers
    a choice of routes and whose shortest route winds enough. If none does, the
    closest fit at or below the cap is used; if even that is missing the smallest
    maze found is returned and the caller can reject it.
    """
    if attempts is None:
        # big mazes rarely have a short shortest route, so search more seeds (~3 per cell)
        attempts = max(400, 3 * width * height)
    best: Maze | None = None
    best_score = (1, 1, 1, 1 << 30)  # (over cap?, no choice of routes?, too straight?, distance below cap)
    for i in range(attempts):
        m = _try_generate(width, height, seed + i, shape)
        # start must offer at most two exits so one bit is enough there too
        if len(m.exits[m.start_node]) > 2:
            continue
        # otherwise Grover could not find the true shortest route
        if not m.shortest_is_encodable():
            continue
        k = m.qubits_needed()
        if k > max_qubits:
            score = (1, 1, 1, k)
        else:
            winds = _winds_enough(m, template(shape, width, height, m.seed))
            # counting routes is the slow part: skip it for a straight maze once the
            # fallback already offers a choice, as this one could not replace it
            choice = (winds or best_score[:2] != (0, 0)) and _offers_a_choice(m)
            if winds and choice and k >= max_qubits - 3:
                return m
            score = (0, int(not choice), int(not winds), max_qubits - k)
        if score < best_score:
            best, best_score = m, score
    assert best is not None
    return best


@lru_cache(maxsize=16)  # /api/solve asks for the maze /api/maze just built
def generate_maze(width: int, height: int, seed: int, max_qubits: int, shape: str = "rectangle") -> Maze:
    """Generate a maze needing at most `max_qubits` qubits, or raise MazeGenerationError.

    Big mazes occasionally miss the cap in one seed sweep. If we were close, sweep
    a fresh seed range. The result depends only on the arguments, so /api/solve
    must be given the same ones as /api/maze to get the same maze (the returned
    Maze's own seed does not always lead back to it).
    """
    maze = _search_seeds(width, height, seed, max_qubits, shape)
    k = maze.qubits_needed()
    for retry in range(1, 3):
        if k <= max_qubits or k > max_qubits + 2:
            break
        maze = _search_seeds(width, height, seed + retry * 1_000_000, max_qubits, shape)
        k = maze.qubits_needed()
    if k > max_qubits:
        raise MazeGenerationError(
            f"Could not find a {width}x{height} {shape} maze solvable with {max_qubits} qubits "
            f"(best needs {k}). Raise the qubit limit or pick a smaller maze."
        )
    return maze
