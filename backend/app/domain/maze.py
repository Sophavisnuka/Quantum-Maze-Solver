from __future__ import annotations

import heapq
from collections.abc import Callable
from dataclasses import dataclass, field

DIRS = [(-1, 0), (0, 1), (1, 0), (0, -1)]


@dataclass
class Exit:
    edge_id: int
    to: int
    length: int
    cells: list[tuple[int, int]]


@dataclass
class Maze:
    width: int
    height: int
    seed: int
    open_cells: list[list[set[int]]]
    start: tuple[int, int] = (0, 0)
    goal: tuple[int, int] = (0, 0)
    nodes: list[tuple[int, int]] = field(default_factory=list)
    exits: list[list[Exit]] = field(default_factory=list)
    start_node: int = 0
    goal_node: int = 0
    shape: str = "rectangle"

    def open_masks(self) -> list[list[int]]:
        return [
            [sum(1 << d for d in self.open_cells[r][c]) for c in range(self.width)]
            for r in range(self.height)
        ]

    def dijkstra(self) -> tuple[int, list[int]]:
        dist = {self.start_node: 0}
        prev: dict[int, int] = {}
        heap = [(0, self.start_node)]
        while heap:
            d, u = heapq.heappop(heap)
            if d > dist.get(u, 1 << 30):
                continue
            for ex in self.exits[u]:
                nd = d + ex.length
                if nd < dist.get(ex.to, 1 << 30):
                    dist[ex.to] = nd
                    prev[ex.to] = u
                    heapq.heappush(heap, (nd, ex.to))
        seq = [self.goal_node]
        while seq[-1] != self.start_node:
            seq.append(prev[seq[-1]])
        seq.reverse()
        return dist[self.goal_node], seq

    def route_lengths(self, bits: int, enough: Callable[[list[int]], bool] | None = None) -> list[int]:
        found: list[int] = []
        stack = [(self.start_node, -1, 0, 0, frozenset([self.start_node]))]
        while stack:
            node, came, made, steps, seen = stack.pop()
            if node == self.goal_node:
                found.append(steps)
                if enough and enough(found):
                    break
            elif made < bits:
                options = [e for e in self.exits[node] if e.edge_id != came][:2]
                stack.extend(
                    (e.to, e.edge_id, made + 1, steps + e.length, seen | {e.to}) for e in options if e.to not in seen
                )
        return found

    def shortest_path(self) -> list[tuple[int, int]]:
        _, seq = self.dijkstra()
        cells = [self.start]
        for node, nxt in zip(seq, seq[1:]):
            cells.extend(min((e for e in self.exits[node] if e.to == nxt), key=lambda e: e.length).cells)
        return cells

    def shortest_is_encodable(self) -> bool:
        length, seq = self.dijkstra()
        came, total = -1, 0
        for node, nxt in zip(seq, seq[1:]):
            options = [e for e in self.exits[node] if e.edge_id != came][:2]
            onward = [e for e in options if e.to == nxt]
            if not onward:
                return False
            ex = min(onward, key=lambda e: e.length)
            came = ex.edge_id
            total += ex.length
        return total == length

    def min_hops_of_shortest(self) -> int:
        _, seq = self.dijkstra()
        return len(seq) - 1

    def qubits_needed(self) -> int:
        return self.min_hops_of_shortest() + 2
