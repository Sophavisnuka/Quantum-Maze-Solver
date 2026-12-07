import { useState } from 'react'
import './App.css'
import ActionsPanel from './components/ActionsPanel'
import CircuitPanel from './components/CircuitPanel'
import MazeGrid from './components/MazeGrid'
import SettingsPanel from './components/SettingsPanel'
import SolutionPanel from './components/SolutionPanel'
import StepsPanel from './components/StepsPanel'
import { Icon, type IconName } from './components/ui'
import { useMazeGame } from './hooks/useMazeGame'
import type { Solution } from './types'

type Tab = 'play' | 'result' | 'circuit'
const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'play', label: 'Play', icon: 'route' },
  { id: 'result', label: 'Grover result', icon: 'atom' },
  { id: 'circuit', label: 'Circuit', icon: 'circuit' },
]

export default function App() {
  const game = useMazeGame()
  const { maze, solution } = game
  const [tab, setTab] = useState<Tab>('play')
  const [seen, setSeen] = useState<Solution | null>(null)

  const active: Tab = solution ? tab : 'play'
  const open = (t: Tab) => {
    setTab(t)
    if (t !== 'play' && solution) setSeen(solution)
  }

  const won = game.atGoal && !!game.verdict?.ok

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <span className="logo"><Icon name="atom" size={22} /></span>
          <div>
            <h1>Quantum Maze Solver</h1>
            <p className="sub">Explore quantum search algorithms through an interactive maze.</p>
          </div>
        </div>
        <div className="legend">
          <span><i className="dot start" />Start</span>
          <span><i className="dot exit" />Exit</span>
          <span><i className="line user" />Your path</span>
          <span><i className="line grover" />Grover's shortest path</span>
        </div>
      </header>

      <div className="workspace">
        <main className="maze-col">
          {maze ? (
            <MazeGrid
              maze={maze}
              userPath={game.path}
              groverPath={game.groverPath}
              runs={game.runs}
              loading={game.loadingMaze}
              won={won}
              onCellClick={game.onCellClick}
              onDragStart={game.startDrag}
              onDragCells={game.dragThrough}
            />
          ) : (
            <div className="maze-stage placeholder">
              {game.error
                ? <p className="status bad">{game.error}</p>
                : <p className="loading-first"><span className="spinner" />Generating maze…</p>}
            </div>
          )}
        </main>

        <aside className="side">
          <nav className="tabs" role="tablist">
            {TABS.map((t) => {
              const locked = t.id !== 'play' && !solution
              return (
                <button
                  key={t.id}
                  role="tab"
                  aria-selected={active === t.id}
                  className={`tab${active === t.id ? ' active' : ''}`}
                  disabled={locked}
                  title={locked ? 'Check your path or solve with Grover first' : undefined}
                  onClick={() => open(t.id)}
                >
                  <Icon name={t.icon} size={14} />{t.label}
                  {t.id === 'result' && solution && solution !== seen && <i className="new-dot" aria-label="new" />}
                </button>
              )
            })}
          </nav>

          <div className="tab-body">
            {active === 'play' && (
              <div className="play">
                <section>
                  <h2 className="side-title">Maze</h2>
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
                </section>
                <section>
                  <h2 className="side-title">Your run</h2>
                  <StepsPanel
                    stepsTaken={game.stepsTaken}
                    stepsBack={game.stepsBack}
                    shortest={solution ? solution.length : null}
                    startedAt={game.startedAt}
                    endedAt={game.endedAt}
                  />
                </section>
                <section>
                  <ActionsPanel
                    ready={!!maze && !game.loadingMaze}
                    busy={game.busy}
                    canUndo={game.canUndo}
                    canReset={game.canReset}
                    solved={!!solution}
                    error={game.error}
                    verdict={game.verdict}
                    onCheck={() => void game.checkPath()}
                    onSolve={() => void game.solve()}
                    onUndo={game.undo}
                    onReset={game.resetPath}
                    onShowResult={() => open('result')}
                  />
                </section>
                <section className="howto">
                  <h2 className="side-title">How to move</h2>
                  <ul>
                    <li>Click any <b>blue dot</b> in a straight line to jump there. Every cell you pass is one step.</li>
                    <li><kbd>←</kbd><kbd>↑</kbd><kbd>→</kbd><kbd>↓</kbd> moves one step; hold <kbd>Shift</kbd> to run to the end of the corridor.</li>
                    <li>Click a dot on your path, or press <kbd>Z</kbd>, to go back. Going back still counts as steps.</li>
                  </ul>
                </section>
              </div>
            )}
            {active === 'result' && solution && maze && <SolutionPanel solution={solution} maze={maze} selectedBits={game.selectedBits ?? solution.bitstring} onSelectRoute={game.selectRoute} />}
            {active === 'circuit' && solution && (
              <CircuitPanel solution={solution} roundIdx={game.roundIdx} onRoundChange={game.setRoundIdx} />
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}
