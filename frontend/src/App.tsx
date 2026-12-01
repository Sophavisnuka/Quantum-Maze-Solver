import './App.css'
import ActionsPanel from './components/ActionsPanel'
import CircuitPanel from './components/CircuitPanel'
import MazeGrid from './components/MazeGrid'
import SettingsPanel from './components/SettingsPanel'
import SolutionPanel from './components/SolutionPanel'
import StepsPanel from './components/StepsPanel'
import { Icon } from './components/ui'
import { useMazeGame } from './hooks/useMazeGame'

export default function App() {
  const game = useMazeGame()
  const { maze, solution } = game

  const controls = (
    <div className="maze-controls">
      <SettingsPanel
        shape={game.shape}
        size={game.size}
        sizeIdx={game.sizeIdx}
        maxQubits={game.maxQubits}
        busy={game.busy}
        loading={game.loadingMaze}
        onShapeChange={game.changeShape}
        onSizeChange={game.changeSize}
        onQubitsChange={game.setMaxQubits}
        onRegenerate={game.regenerate}
      />
      <StepsPanel
        stepsTaken={game.stepsTaken}
        stepsBack={game.stepsBack}
        shortest={solution ? solution.length : null}
      />
      <ActionsPanel
        ready={!!maze && !game.loadingMaze}
        busy={game.busy}
        error={game.error}
        verdict={game.verdict}
        onCheck={game.checkPath}
        onReset={game.resetPath}
      />
    </div>
  )

  return (
    <div className="page">
      <header className="app-header">
        <div className="brand">
          <span className="logo"><Icon name="atom" size={22} /></span>
          <div>
            <h1>Quantum Maze Solver</h1>
            <p className="sub">Explore quantum search algorithms through an interactive maze.</p>
          </div>
        </div>
      </header>

      {maze ? (
        <MazeGrid
          maze={maze}
          userPath={game.path}
          groverPath={game.groverPath}
          loading={game.loadingMaze}
          onCellClick={game.onCellClick}
          controls={controls}
        />
      ) : (
        <section className="card maze-placeholder">
          {controls}
          {game.error
            ? <p className="status bad">{game.error}</p>
            : <p className="loading-first"><span className="spinner" />Generating maze…</p>}
        </section>
      )}

      {solution && maze && <SolutionPanel solution={solution} maze={maze} />}

      {solution && maze && (
        <CircuitPanel solution={solution} roundIdx={game.roundIdx} onRoundChange={game.setRoundIdx} />
      )}
    </div>
  )
}
