from __future__ import annotations

import logging
import time

import numpy as np
from qiskit import QuantumCircuit
from qiskit.circuit.library import DiagonalGate
from qiskit_aer import AerSimulator

log = logging.getLogger("uvicorn.error")


class QiskitEngine:
    name = "qiskit"

    def __init__(self) -> None:
        self._backend = AerSimulator(method="statevector")

    def run(self, n_qubits: int, marked: np.ndarray, iterations: int, shots: int) -> dict[str, int]:
        size = 1 << n_qubits
        oracle_diag = np.ones(size)
        oracle_diag[marked] = -1
        oracle = DiagonalGate(oracle_diag.tolist())
        qubits = range(n_qubits)

        t0 = time.perf_counter()
        qc = QuantumCircuit(n_qubits)
        qc.h(qubits)
        for _ in range(iterations):
            qc.append(oracle, qubits)
            self._diffuser(qc, n_qubits)
        qc.measure_all()
        t1 = time.perf_counter()
        # No transpile: Aer runs H, X, MCX, DiagonalGate and measure directly, so compiling only added time.
        result = self._backend.run(qc, shots=shots).result()
        t2 = time.perf_counter()
        log.info(
            "[qiskit] build %.0f ms | simulate %.0f ms (%d qubits, %d iterations, %d shots)",
            (t1 - t0) * 1000, (t2 - t1) * 1000, n_qubits, iterations, shots,
        )
        return result.get_counts()

    @staticmethod
    def _diffuser(qc: QuantumCircuit, n: int) -> None:
        """Textbook diffuser (reflection about the mean): H, X, multi-controlled Z, X, H on all qubits.

        Built from standard gates instead of a 2^n-entry DiagonalGate, which Aer simulates much faster.
        Equal to 2|s><s| - I up to a global phase of -1, which measurement cannot see.
        """
        qubits = range(n)
        qc.h(qubits)
        qc.x(qubits)
        if n == 1:
            qc.z(0)
        else:  # multi-controlled Z = H . MCX . H on the last qubit
            qc.h(n - 1)
            qc.mcx(list(range(n - 1)), n - 1)
            qc.h(n - 1)
        qc.x(qubits)
        qc.h(qubits)
