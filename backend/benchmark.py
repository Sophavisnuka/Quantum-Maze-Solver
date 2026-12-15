from statistics import mean, median

from app.domain.generator import generate_maze
from app.services import grover_solver

SIZES = {
    "rectangle": [
        ("Small", 12, 8, 10),
        ("Medium", 16, 10, 12),
        ("Large", 20, 13, 14),
        ("Extra large", 24, 16, 14),
        ("Giant", 30, 20, 16),
    ],
    "star": [
        ("Small", 13, 13, 10),
        ("Medium", 17, 17, 12),
        ("Large", 21, 21, 14),
        ("Extra large", 25, 25, 16),
    ],
    "circle": [
        ("Small", 13, 13, 10),
        ("Medium", 17, 17, 12),
        ("Large", 21, 21, 14),
        ("Extra large", 25, 25, 16),
    ],
    "butterfly": [
        ("Small", 13, 11, 12),
        ("Medium", 17, 14, 14),
        ("Large", 21, 17, 16),
    ],
}
SEEDS = range(1, 11)

grover_solver.solve(generate_maze(12, 8, 1, 10, "rectangle"))

for shape, sizes in SIZES.items():
    print(f"\n{shape}")
    print(f"{'Maze size':<22}{'Qubits':<8}{'Engine':<16}{'Rounds':<8}{'Matches':<9}Median")
    for label, w, h, cap in sizes:
        results = [grover_solver.solve(generate_maze(w, h, seed, cap, shape)) for seed in SEEDS]
        qubits = [r["qubits"] for r in results]
        engines = "/".join(sorted({r["engine"] for r in results}))
        rounds = mean(len(r["rounds"]) for r in results)
        matches = f"{sum(r['verified'] for r in results)}/{len(results)}"
        ms = median(r["elapsed_ms"] for r in results)
        name = f"{label} {w}x{h}"
        span = f"{min(qubits)}-{max(qubits)}"
        print(f"{name:<22}{span:<8}{engines:<16}{rounds:<8.1f}{matches:<9}{ms:.0f} ms", flush=True)
