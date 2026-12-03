import { useId, useRef, type ReactNode } from 'react'

const PATHS = {
  logo: 'M12 3a9 4 0 1 0 0 .01M4.2 7.5a9 4 60 1 0 0 .01M19.8 7.5a9 4 -60 1 0 0 .01',
  settings: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4',
  shape: 'M12 3l8 5v8l-8 5-8-5V8z',
  grid: 'M4 4h16v16H4zM4 10h16M4 16h16M10 4v16M16 4v16',
  cpu: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
  refresh: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
  steps: 'M5 19V9M12 19V5M19 19v-7',
  play: 'M8 5l11 7-11 7z',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  check: 'M5 12l5 5L20 7',
  atom: 'M12 11a1 1 0 1 0 0 2a1 1 0 1 0 0-2M12 3c2.5 0 4.5 4 4.5 9s-2 9-4.5 9-4.5-4-4.5-9 2-9 4.5-9M4.2 7.5c1.2-2.2 5.7-1.9 10 .6s6.8 6.3 5.6 8.4-5.7 1.9-10-.6-6.8-6.3-5.6-8.4',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  route: 'M3 18a2 2 0 1 0 4 0a2 2 0 1 0-4 0M17 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0M7 18h7a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h7',
  ruler: 'M3 17L17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2',
  clock: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 7v5l3 2',
  scale: 'M12 4v16M5 8h14M5 8l-3 7h6zM19 8l-3 7h6zM8 20h8',
  circuit: 'M3 7h18M3 12h18M3 17h18M7 5h4v4H7zM13 10h4v9h-4z',
  info: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 11v6M12 7.5v.5',
  close: 'M6 6l12 12M18 6L6 18',
} as const

export type IconName = keyof typeof PATHS

export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}

/** A small "?" button that opens a dialog explaining a setting. */
export function HelpButton({ title, children }: { title: string; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const close = () => dialog.current?.close()
  return (
    <>
      <button type="button" className="help-btn" aria-label={`What is ${title.toLowerCase()}?`}
        onClick={() => dialog.current?.showModal()}>?</button>
      {/* a click that lands on the dialog itself (not its content) is a click on the backdrop */}
      <dialog ref={dialog} className="help-dialog" aria-labelledby={titleId}
        onClick={(e) => { if (e.target === e.currentTarget) close() }}>
        <div className="help-inner">
          <header>
            <h2 id={titleId}>{title}</h2>
            <button type="button" className="icon-btn" aria-label="Close" onClick={close}><Icon name="close" size={18} /></button>
          </header>
          <div className="help-body">{children}</div>
        </div>
      </dialog>
    </>
  )
}

interface CardProps {
  title: ReactNode
  icon?: IconName
  actions?: ReactNode
  className?: string
  children: ReactNode
}

export function Card({ title, icon, actions, className = '', children }: CardProps) {
  return (
    <section className={`card ${className}`}>
      <header className="card-head">
        <h2>{icon && <span className="card-icon"><Icon name={icon} /></span>}{title}</h2>
        {actions && <div className="card-actions">{actions}</div>}
      </header>
      {children}
    </section>
  )
}

interface MetricProps {
  label: ReactNode
  value: ReactNode
  icon?: IconName
  tone?: 'default' | 'accent' | 'ok' | 'bad' | 'grover'
  note?: ReactNode
}

export function Metric({ label, value, icon, tone = 'default', note }: MetricProps) {
  return (
    <div className={`metric tone-${tone}`}>
      {icon && <span className="metric-icon"><Icon name={icon} /></span>}
      <div className="metric-value">{value}</div>
      <div className="metric-label">{label}</div>
      {note && <div className="metric-note">{note}</div>}
    </div>
  )
}
