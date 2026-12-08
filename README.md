# Quantum Maze Solver

A web app that solves mazes with **Grover's search algorithm**. It generates a maze, encodes candidate paths as qubit states, and uses quantum amplitude amplification to find the shortest route from start to exit. The result is visualized in the browser.

Built as a Quantum Computing course project (CADT, Year 4).

## How it works

1. The maze is modeled as a graph of nodes and edges.
2. A path is encoded as a bit string of `k` qubits. Each bit picks a branch at the next junction.
3. Every bit string is classically walked to compute its path length, which marks the valid paths that reach the exit.
4. Grover's algorithm amplifies the marked states, so measuring the circuit returns a short valid path with high probability.
5. The backend returns the solution along with the measurement distribution, and the frontend draws the path.

Two simulation engines are available, chosen by qubit count:

- **Qiskit** (Aer simulator) for small circuits, up to `qiskit_max_qubits`.
- **NumPy** statevector engine for larger circuits.

## Project structure

```
backend/    FastAPI service (Python)
  app/api/        routes and request/response schemas
  app/domain/     maze model, generator, shapes, errors
  app/services/   Grover solver and simulation engines
  tests/          pytest suite
  benchmark.py    engine benchmarks
frontend/   React + TypeScript + Vite UI
```

## Getting started

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The dev server proxies `/api` to `http://127.0.0.1:8000`. For a deployed backend, set `VITE_API_URL` to its base URL.

### Tests

```bash
cd backend
pytest
```

## Tech stack

Python, FastAPI, Qiskit, NumPy, React 19, TypeScript, Vite.
