import { useEffect, useRef, useState } from 'react'
import { Palette } from 'lucide-react'
import { setThemeMode, useTheme, type ThemeMode } from './theme'

type Option = { mode: ThemeMode; label: string; dot: string }
const groups: { title: string; options: Option[] }[] = [
  {
    title: 'Claro',
    options: [
      { mode: 'light', label: 'Azul', dot: '#8FB8DE' },
      { mode: 'rose', label: 'Rosa', dot: '#D98AAA' },
      { mode: 'purple', label: 'Roxo', dot: '#A996D8' },
      { mode: 'green', label: 'Verde', dot: '#86C2A3' },
      { mode: 'yellow', label: 'Amarelo', dot: '#E2C86A' },
    ],
  },
  {
    title: 'Escuro',
    options: [
      { mode: 'dark', label: 'Azul', dot: '#9CC3E8' },
      { mode: 'rose-dark', label: 'Rosa', dot: '#D98AAA' },
      { mode: 'purple-dark', label: 'Roxo', dot: '#A996D8' },
      { mode: 'green-dark', label: 'Verde', dot: '#86C2A3' },
      { mode: 'yellow-dark', label: 'Amarelo', dot: '#E2C86A' },
    ],
  },
]
const all = groups.flatMap(g => g.options)

export function ThemeButton() {
  const mode = useTheme()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onMouse = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('mousedown', onMouse)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onMouse)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const activeDot = all.find(o => o.mode === mode)?.dot ?? '#8FB8DE'

  return (
    <div className="theme-wrap" ref={ref}>
      <button className="icon-btn" aria-label="Tema" title="Tema" onClick={() => setOpen(v => !v)}>
        <Palette size={18} />
      </button>
      <span className="theme-active-dot" style={{ background: activeDot }} aria-hidden="true" />
      {open && (
        <div className="theme-menu">
          {groups.map(g => (
            <div key={g.title}>
              <div className="theme-menu-title">{g.title}</div>
              <div className="theme-options">
                {g.options.map(o => (
                  <button
                    key={o.mode}
                    className={`theme-option ${mode === o.mode ? 'is-active' : ''}`}
                    onClick={() => { setThemeMode(o.mode); setOpen(false) }}
                  >
                    <span className="theme-dot" style={{ background: o.dot }} />
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
