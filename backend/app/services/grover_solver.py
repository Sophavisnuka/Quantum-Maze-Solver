from __future__ import annotations

import logging
import math
import time

import numpy as np

from ..core.config import settings
from ..domain.errors import NoRouteError, TooManyQubitsError
from ..domain.maze import Maze
from .engines import GroverEngine, pick_engine

log = logging.getLogger("uvicorn.error")

INF = 1 << 30
TOP_BARS = 12


def search_qubits(maze: Maze) -> int:
    return maze.min_hops_of_shortest() + settings.spare_qubits


def _walk_lengths(maze: Maze, k: int) -> np.ndarray:
    n = 1 << k
    lengths = np.full(n, INF, dtype=np.int64)
    exits = maze.exits
    goal = maze.goal_node
    for idx in range(n):
        node, came, total, ok = maze.start_node, -1, 0, True
        for i in range(k):
            if node == goal:
                if idx >> i:
                    ok = False
                break
            options = [e for e in exits[node] if e.edge_id != came]
            bit = (idx >> i) & 1
            if bit >= len(options):
                ok = False
                break
            ex = options[bit]
            total += ex.length
            came = ex.edge_id
            node = ex.to
        if ok and node == goal:
            lengths[idx] = total
    return lengths


def _decode(maze: Maze, idx: int, k: int) -> list[tuple[int, int]]:
    node, came = maze.start_node, -1
    cells = [maze.start]
    for i in range(k):
        if node == maze.goal_node:
            break
        options = [e for e in maze.exits[node] if e.edge_id != came]
        ex = options[(idx >> i) & 1]
        cells.extend(ex.cells)
        came = ex.edge_id
        node = ex.to
    return cells


def solve(maze: Maze, shots: int | None = None, engine: GroverEngine | None = None) -> dict:
    shots = shots or settings.shots
    k = search_qubits(maze)
    if k > settings.max_qubits:
        raise TooManyQubitsError(f"This maze needs {k} qubits; the limit is {settings.max_qubits}.")
    n = max(k, 1)
    size = 1 << n
    engine = engine or pick_engine(n)

    t_start = time.perf_counter()
    log.info("[grover] start: %d qubits, search space %d, engine=%s", n, size, engine.name)
    lengths = _walk_lengths(maze, n)
    log.info("[grover] classical walk table built in %.0f ms", (time.perf_counter() - t_start) * 1000)

    threshold = INF
    best_idx: int | None = None
    rounds: list[dict] = []
    for round_no in range(1, 50):
        shown_threshold = None if threshold == INF else threshold
        marked = np.flatnonzero(lengths < threshold)
        m = len(marked)
        if m == 0:
            break
        theta = math.asin(math.sqrt(m / size))
        iterations = max(0, int(round(math.pi / (4 * theta) - 0.5)))
        t_round = time.perf_counter()
        counts = engine.run(n, marked, iterations, shots)
        round_ms = (time.perf_counter() - t_round) * 1000
        log.info("[grover] round %d: %d marked, %d iterations, took %.0f ms",
                 round_no, m, iterations, round_ms)

        marked_set = set(marked.tolist())
        hits = {int(b, 2): c for b, c in counts.items() if int(b, 2) in marked_set}
        p_marked = sum(hits.values()) / shots
        if not hits:
            rounds.append({"round": round_no, "threshold": shown_threshold,
                           "marked": m, "iterations": iterations, "p_marked": p_marked,
                           "found_length": None, "time_ms": round_ms})
            continue
        idx = max(hits, key=lambda i: (hits[i], -int(lengths[i])))
        best_idx = idx
        threshold = int(lengths[idx])
        top = sorted(counts.items(), key=lambda kv: -kv[1])[:TOP_BARS]
        curve = [math.sin((2 * j + 1) * theta) ** 2 for j in range(2 * iterations + 2)]
        rounds.append({
            "round": round_no,
            "threshold": shown_threshold,
            "marked": m,
            "iterations": iterations,
            "time_ms": round_ms,
            "theory_p": math.sin((2 * iterations + 1) * theta) ** 2,
            "p_marked": p_marked,
            "found_length": threshold,
            "found_bits": format(idx, f"0{n}b"),
            "shots": shots,
            "distinct_outcomes": len(counts),
            "top": [{"bits": b, "count": c, "marked": int(b, 2) in marked_set,
                     "length": int(lengths[int(b, 2)]) if int(b, 2) in marked_set else None}
                    for b, c in top],
            "curve": curve,
        })

    if best_idx is None:
        raise NoRouteError("No route from start to goal.")

    cells = _decode(maze, best_idx, n)
    classical_len, _ = maze.dijkstra()
    elapsed_ms = (time.perf_counter() - t_start) * 1000
    log.info("[grover] done: %d rounds, shortest %d steps, total %.0f ms",
             len(rounds), int(lengths[best_idx]), elapsed_ms)
    return {
        "qubits": n,
        "engine": engine.name,
        "search_space": size,
        "valid_routes": int(np.sum(lengths < INF)),
        "routes": [
            {"bits": format(int(i), f"0{n}b"), "length": int(lengths[i]),
             "path": [list(c) for c in _decode(maze, int(i), n)]}
            for i in np.flatnonzero(lengths < INF)
        ],
        "rounds": rounds,
        "length": int(lengths[best_idx]),
        "bitstring": format(best_idx, f"0{n}b"),
        "path": [list(c) for c in cells],
        "verified": int(lengths[best_idx]) == classical_len,
        "classical_length": classical_len,
        "elapsed_ms": elapsed_ms,
    }
