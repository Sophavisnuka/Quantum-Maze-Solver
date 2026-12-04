from __future__ import annotations

import random
from functools import lru_cache

from .errors import MazeGenerationError
from .maze import DIRS, Exit, Maze
from .shapes import Template, template

LOOP_RATIO = 0.1
MIN_ROUTES = 4
MIN_LENGTHS = 3
STRAIGHT_WEIGHT = 0.25
MAX_STRAIGHT = 4
MIN_TURN_SHARE = 0.45
MIN_DETOUR = 1.3
GIANT_CELLS = 600


def _carve(width: int, height: int, shape: Template, rng: random.Random, extra_ratio: float):
    open_cells = [[set() for _ in range(width)] for _ in range(height)]
    visited = [[False] * width for _ in range(height)]
    stack = [shape.start]
    visited[shape.start[0]][shape.start[1]] = True
    arrived: dict[tuple[int, int], int] = {}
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

    walls = []
    for r in range(height):
        for c in range(width):
            if (r, c) not in shape.cells:
                continue
            for d in (1, 2):
                dr, dc = DIRS[d]
                nr, nc = r + dr, c + dc
                if (nr, nc) in shape.cells and d not in open_cells[r][c]:
                    walls.append((r, c, d, nr, nc))
    rng.shuffle(walls)
    extra = max(1, int(len(shape.cells) * extra_ratio))
    for r, c, d, nr, nc in walls:
        if extra == 0:
            break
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
    if attempts is None:
        attempts = max(400, 3 * width * height)
    best: Maze | None = None
    best_score = (1, 1, 1, 1 << 30)
    for i in range(attempts):
        m = _try_generate(width, height, seed + i, shape)
        if len(m.exits[m.start_node]) > 2:
            continue
        if not m.shortest_is_encodable():
            continue
        k = m.qubits_needed()
        if k > max_qubits:
            score = (1, 1, 1, k)
        else:
            winds = _winds_enough(m, template(shape, width, height, m.seed))
            choice = (winds or best_score[:2] != (0, 0)) and _offers_a_choice(m)
            if winds and choice and k >= max_qubits - 3:
                return m
            score = (0, int(not choice), int(not winds), max_qubits - k)
        if score < best_score:
            best, best_score = m, score
    assert best is not None
    return best


@lru_cache(maxsize=16)
def generate_maze(width: int, height: int, seed: int, max_qubits: int, shape: str = "rectangle") -> Maze:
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
