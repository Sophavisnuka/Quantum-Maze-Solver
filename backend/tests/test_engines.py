import numpy as np
import pytest

from app.domain.generator import generate_maze
from app.services import grover_solver
from app.services.engines import NumpyEngine, QiskitEngine


def test_numpy_engine_amplifies_marked_state():
    marked = np.array([5])
    counts = NumpyEngine().run(4, marked, iterations=3, shots=1000)
    assert counts.get("0101", 0) > 900


def test_engines_agree_on_peak():
    marked = np.array([3, 9])
    q = QiskitEngine().run(4, marked, iterations=2, shots=1000)
    n = NumpyEngine().run(4, marked, iterations=2, shots=1000)
    top = lambda c: {k for k, _ in sorted(c.items(), key=lambda kv: -kv[1])[:2]}
    assert top(q) == top(n) == {"0011", "1001"}


def test_numpy_solver_finds_shortest_route():
    maze = generate_maze(10, 8, seed=3, max_qubits=10)
    result = grover_solver.solve(maze, engine=NumpyEngine())
    assert result["verified"]
    assert result["engine"] == "numpy"


def test_generated_mazes_can_always_encode_their_shortest_route():
    # butterfly mazes often have 4-way junctions, where one bit cannot name every exit
    for seed in range(0, 25 * 3989, 3989):
        maze = generate_maze(13, 11, seed, max_qubits=16, shape="butterfly")
        lengths = grover_solver._walk_lengths(maze, maze.qubits_needed())
        assert lengths.min() == maze.dijkstra()[0]


@pytest.mark.parametrize("width,height,qubits", [(12, 8, 10), (24, 16, 14), (30, 20, 16)])
def test_mazes_offer_several_routes_of_different_lengths(width, height, qubits):
    for seed in range(3):
        maze = generate_maze(width, height, seed * 3989, max_qubits=qubits)
        lengths = maze.route_lengths(maze.qubits_needed())
        assert len(lengths) >= 4
        assert len(set(lengths)) >= 3
        assert min(lengths) == maze.dijkstra()[0]


@pytest.mark.parametrize("shape,width,height,qubits", [
    ("rectangle", 16, 10, 12), ("star", 17, 17, 12), ("circle", 17, 17, 12), ("butterfly", 17, 14, 14),
])
def test_shortest_route_bends_instead_of_running_straight(shape, width, height, qubits):
    for seed in range(3):
        path = generate_maze(width, height, seed * 3989, qubits, shape).shortest_path()
        moves = [(b[0] - a[0], b[1] - a[1]) for a, b in zip(path, path[1:])]
        assert all(len(set(moves[i:i + 5])) > 1 for i in range(len(moves) - 4))  # never 5 the same way
        assert sum(a != b for a, b in zip(moves, moves[1:])) >= 0.45 * (len(moves) - 1)

