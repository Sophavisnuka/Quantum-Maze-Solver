"""Evaluation benchmark: solve several mazes per size and summarise the results.

Run from the backend folder:
    python scripts/evaluate.py            # 10 mazes per size
    python scripts/evaluate.py --mazes 3  # quicker run

Prints a Markdown table and writes every individual solve to scripts/evaluation.csv.
"""

from __future__ import annotations

import argparse
import csv
import statistics as st
import sys
import time
from pathlib import Path

import psutil

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.domain.errors import MazeGenerationError  # noqa: E402
from app.domain.generator import generate_maze  # noqa: E402
from app.services import grover_solver  # noqa: E402

# (label, width, height, default qubit limit) - the rectangle sizes offered in the UI
SIZES = [
    ("Small 12x8", 12, 8, 10),
    ("Medium 16x10", 16, 10, 12),
    ("Large 20x13", 20, 13, 14),
    ("Extra large 24x16", 24, 16, 14),
    ("Giant 30x20", 30, 20, 16),
]
SEED_STEP = 3989  # spreads the seeds out so the mazes differ


def solve_one(width: int, height: int, seed: int, qubits: int) -> dict | None:
    try:
        maze = generate_maze(width, height, seed, qubits)
    except MazeGenerationError:
        return None
    t = time.perf_counter()
    classical_len, _ = maze.dijkstra()
    dijkstra_ms = (time.perf_counter() - t) * 1000

    r = grover_solver.solve(maze)
    measured = [x for x in r["rounds"] if "theory_p" in x]
    return {
        "seed": seed,
        "engine": r["engine"],
        "qubits": r["qubits"],
        "search_space": r["search_space"],
        "valid_routes": r["valid_routes"],
        "rounds": len(r["rounds"]),
        "grover_iterations": sum(x["iterations"] for x in r["rounds"]),
        "p_measured": st.mean(x["p_marked"] for x in measured),
        "p_theory": st.mean(x["theory_p"] for x in measured),
        "verified": r["verified"],
        "quantum_length": r["length"],
        "classical_length": classical_len,
        "time_s": r["elapsed_ms"] / 1000,
        "dijkstra_ms": dijkstra_ms,
        "memory_mb": psutil.Process().memory_info().rss / 2**20,
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--mazes", type=int, default=10, help="mazes per size")
    args = ap.parse_args()

    out = Path(__file__).with_name("evaluation.csv")
    rows: list[dict] = []
    summary: list[str] = []
    for label, w, h, q in SIZES:
        results = []
        for i in range(args.mazes):
            res = solve_one(w, h, i * SEED_STEP, q)
            if res:
                results.append(res)
                rows.append({"size": label, "qubit_limit": q, **res})
            print(f"  {label} maze {i + 1}/{args.mazes}: "
                  + (f"{res['time_s']:.1f}s, verified={res['verified']}" if res else "skipped (no fitting maze)"),
                  file=sys.stderr, flush=True)
        if not results:
            continue
        m = lambda k: st.mean(x[k] for x in results)  # noqa: E731
        ok = sum(x["verified"] for x in results)
        engines = "/".join(sorted({x["engine"] for x in results}))
        summary.append(
            f"| {label} | {engines} | {m('qubits'):.1f} | {m('search_space'):,.0f} | {m('grover_iterations'):.1f} "
            f"| {m('rounds'):.1f} | {m('p_measured'):.1%} | {m('p_theory'):.1%} "
            f"| {ok}/{len(results)} | {m('time_s'):.2f} s | {m('dijkstra_ms'):.3f} ms "
            f"| {max(x['memory_mb'] for x in results):.0f} MB |"
        )

    with out.open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)

    print("| Maze size | Engine | Qubits | Search space (N) | Grover iterations | Rounds | Measured P | Theory P "
          "| Correct | Quantum time | Dijkstra time | Peak memory |")
    print("|---|---|---|---|---|---|---|---|---|---|---|---|")
    print("\n".join(summary))
    print(f"\nPer-maze results: {out}", file=sys.stderr)


if __name__ == "__main__":
    main()
