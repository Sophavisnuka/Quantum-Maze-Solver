from __future__ import annotations

import os
from dataclasses import dataclass, field

LOCAL_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"]


def _int(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, default))
    except ValueError:
        return default


def _origins() -> list[str]:
    extra = [o.strip().rstrip("/") for o in os.getenv("FRONTEND_ORIGINS", "").split(",") if o.strip()]
    return [*LOCAL_ORIGINS, *extra]


@dataclass(frozen=True)
class Settings:
    app_title: str = "Quantum Maze Solver"
    app_description: str = "A FastAPI application for solving mazes using quantum algorithms."
    app_version: str = "1.0.0"

    cors_origins: list[str] = field(default_factory=_origins)

    max_qubits: int = 20
    qiskit_max_qubits: int = field(default_factory=lambda: _int("QISKIT_MAX_QUBITS", 12))
    shots: int = 1024
    spare_qubits: int = field(default_factory=lambda: max(0, _int("SPARE_QUBITS", 2)))

    max_concurrent_solves: int = field(default_factory=lambda: _int("MAX_CONCURRENT_SOLVES", 1))
    solve_wait_seconds: int = 30


settings = Settings()
