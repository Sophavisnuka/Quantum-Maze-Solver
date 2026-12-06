from __future__ import annotations

from typing import Protocol

import numpy as np


class GroverEngine(Protocol):
    name: str

    def run(self, n_qubits: int, marked: np.ndarray, iterations: int, shots: int) -> dict[str, int]:
        ...
