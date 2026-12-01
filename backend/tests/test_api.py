import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health():
    r = client.get("/api/test")
    assert r.status_code == 200
    assert r.json()["status"] == "success"


def test_maze_shape():
    r = client.get("/api/maze", params={"width": 8, "height": 6, "seed": 1, "max_qubits": 8})
    assert r.status_code == 200
    body = r.json()
    assert len(body["cells"]) == 6
    assert len(body["cells"][0]) == 8
    (sr, sc), (gr, gc) = body["start"], body["goal"]
    assert sc in (0, 7)  # on a short side
    assert (gr, gc) == (5 - sr, 7 - sc)  # mirrored through the centre
    assert body["qubits"] <= 8


def test_solve_path_is_a_walk_over_open_sides():
    body = client.get("/api/solve", params={"width": 8, "height": 6, "seed": 1, "max_qubits": 8}).json()
    maze = client.get("/api/maze", params={"width": 8, "height": 6, "seed": 1, "max_qubits": 8}).json()
    cells = maze["cells"]
    dirs = {(-1, 0): 1, (0, 1): 2, (1, 0): 4, (0, -1): 8}
    path = body["path"]
    assert path[0] == maze["start"] and path[-1] == maze["goal"]
    assert len(path) - 1 == body["length"]
    for (r, c), (nr, nc) in zip(path, path[1:]):
        assert cells[r][c] & dirs[(nr - r, nc - c)]


def test_solve_matches_classical():
    r = client.get("/api/solve", params={"width": 8, "height": 6, "seed": 1, "max_qubits": 8})
    assert r.status_code == 200
    body = r.json()
    assert body["verified"] is True
    assert body["engine"] == "qiskit"


def test_invalid_params_rejected():
    assert client.get("/api/maze", params={"width": 1}).status_code == 422


def test_solve_lists_every_valid_route_for_the_animation():
    body = client.get("/api/solve", params={"width": 8, "height": 6, "seed": 1, "max_qubits": 8}).json()
    routes = {r["bits"]: r for r in body["routes"]}
    assert len(routes) == body["valid_routes"]
    for r in routes.values():
        assert len(r["path"]) - 1 == r["length"]
    for rd in body["rounds"]:
        if rd["found_length"] is not None:
            assert routes[rd["found_bits"]]["length"] == rd["found_length"]


def test_star_maze_stays_inside_one_connected_shape_and_is_solvable():
    params = {"width": 13, "height": 13, "seed": 1, "max_qubits": 10, "shape": "star"}
    maze = client.get("/api/maze", params=params).json()
    assert maze["shape"] == "star"
    cells = maze["cells"]
    inside = {(r, c) for r in range(13) for c in range(13) if cells[r][c]}
    assert 0 < len(inside) < 13 * 13

    # every cell of the shape is reachable from the start, and no opening leads outside it
    dirs = {1: (-1, 0), 2: (0, 1), 4: (1, 0), 8: (0, -1)}
    start = tuple(maze["start"])
    seen, stack = {start}, [start]
    while stack:
        r, c = stack.pop()
        for bit, (dr, dc) in dirs.items():
            if cells[r][c] & bit:
                nxt = (r + dr, c + dc)
                assert nxt in inside
                if nxt not in seen:
                    seen.add(nxt)
                    stack.append(nxt)
    assert seen == inside

    body = client.get("/api/solve", params=params).json()
    assert body["verified"] is True
    assert body["path"][0] == maze["start"] and body["path"][-1] == maze["goal"]


def test_unknown_shape_rejected():
    assert client.get("/api/maze", params={"shape": "blob"}).status_code == 422


def test_star_regenerate_changes_orientation_and_ends():
    params = {"width": 13, "height": 13, "max_qubits": 10, "shape": "star"}
    outlines, ends = set(), set()
    for seed in range(0, 24000, 1000):
        maze = client.get("/api/maze", params={**params, "seed": seed}).json()
        outlines.add(tuple(bool(m) for row in maze["cells"] for m in row))
        ends.add((tuple(maze["start"]), tuple(maze["goal"])))
    assert len(outlines) == 4  # pointing up, right, down and left
    assert len(ends) > 8


def test_rectangle_regenerate_moves_start_and_exit():
    params = {"width": 12, "height": 8, "max_qubits": 10}
    ends = set()
    for seed in range(0, 24000, 1000):
        maze = client.get("/api/maze", params={**params, "seed": seed}).json()
        ends.add((tuple(maze["start"]), tuple(maze["goal"])))
    assert len(ends) > 6


def test_solve_with_the_same_parameters_walks_the_maze_that_was_shown():
    # 8x6 at 16 qubits cannot reach the qubit window, so the generator falls back to its closest fit
    dirs = {(-1, 0): 1, (0, 1): 2, (1, 0): 4, (0, -1): 8}
    for seed in range(0, 8 * 3989, 3989):
        params = {"width": 8, "height": 6, "seed": seed, "max_qubits": 16}
        maze = client.get("/api/maze", params=params).json()
        path = client.get("/api/solve", params=params).json()["path"]
        assert path[0] == maze["start"] and path[-1] == maze["goal"]
        for (r, c), (nr, nc) in zip(path, path[1:]):
            assert maze["cells"][r][c] & dirs[(nr - r, nc - c)]


@pytest.mark.parametrize("shape,width,height,qubits", [
    ("circle", 13, 13, 10), ("butterfly", 13, 11, 12),
])
def test_template_is_one_connected_region_and_solvable(shape, width, height, qubits):
    dirs = {1: (-1, 0), 2: (0, 1), 4: (1, 0), 8: (0, -1)}
    ends = set()
    for seed in range(6):
        params = {"width": width, "height": height, "seed": seed * 997, "max_qubits": qubits, "shape": shape}
        maze = client.get("/api/maze", params=params).json()
        cells, start, goal = maze["cells"], tuple(maze["start"]), tuple(maze["goal"])
        ends.add((start, goal))
        seen, stack = {start}, [start]
        while stack:
            r, c = stack.pop()
            for bit, (dr, dc) in dirs.items():
                nxt = (r + dr, c + dc)
                if cells[r][c] & bit and nxt not in seen:
                    seen.add(nxt)
                    stack.append(nxt)
        assert seen == {(r, c) for r in range(height) for c in range(width) if cells[r][c]}
        assert goal in seen
        if shape == "circle":  # both ends on the rim, on opposite sides
            assert (start[0] + goal[0] - height + 1) ** 2 + (start[1] + goal[1] - width + 1) ** 2 <= 8
            assert all(0 in cells_around for cells_around in (
                [cells[r + dr][c + dc] if 0 <= r + dr < height and 0 <= c + dc < width else 0
                 for dr, dc in dirs.values()] for r, c in (start, goal)))
    assert len(ends) > 1  # regenerate moves the start and/or exit
    body = client.get("/api/solve", params=params).json()
    assert body["verified"] is True
    assert tuple(body["path"][0]) == start and tuple(body["path"][-1]) == goal

