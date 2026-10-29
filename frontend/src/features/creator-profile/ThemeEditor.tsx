import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { ErrorNote } from '../../components/ui/EmptyState'
import { api } from '../../services/api'
import type { Creator } from '../../services/types'
import { DEFAULT_THEME, PRESETS, themeStyle, type CreatorTheme, type FontChoice, type Layout } from '../../theme/theme'

const COLORS: [keyof CreatorTheme, string][] = [
  ['background', 'Fondo'],
  ['surface', 'Superficie'],
  ['text', 'Texto'],
  ['accent', 'Acento'],
]
const LAYOUTS: [Layout, string][] = [['classic', 'Lista'], ['grid', 'Cuadrícula'], ['magazine', 'Revista']]
const FONTS: [FontChoice, string][] = [['display', 'Moderna'], ['sans', 'Neutra'], ['serif', 'Editorial']]

export function ThemeEditor({ creator, onSaved }: { creator: Creator; onSaved: () => void }) {
  const [theme, setTheme] = useState<CreatorTheme>({ ...DEFAULT_THEME, ...creator.theme })
  const [display, setDisplay] = useState(creator.display_name)
  const [bio, setBio] = useState(creator.bio)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const set = <K extends keyof CreatorTheme>(k: K, v: CreatorTheme[K]) => setTheme((t) => ({ ...t, [k]: v }))

  async function save() {
    setBusy(true)
    setMsg(null)
    try {
      await api.patch(`/creators/${creator.handle}/`, { theme, display_name: display, bio })
      setMsg({ ok: true, text: 'Cambios guardados.' })
      onSaved()
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message })
    } finally {
      setBusy(false)
    }
  }

  const seg = (active: boolean) =>
    `rounded-[10px] border px-3 py-2 text-sm ${active ? 'border-accent bg-surface' : 'border-line hover:bg-surface'}`

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="space-y-6">
        <div>
          <h3 className="mb-2 text-sm font-medium">Paletas</h3>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button key={p.name} onClick={() => setTheme((t) => ({ ...t, ...p.theme }))} className={`${seg(false)} flex items-center gap-2`}>
                <span className="size-4 rounded-full" style={{ background: p.theme.accent }} />
                {p.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {COLORS.map(([k, label]) => (
            <label key={k} className="flex items-center justify-between gap-3 rounded-[10px] border border-line px-3 py-2 text-sm">
              {label}
              <input type="color" value={theme[k]} onChange={(e) => set(k, e.target.value as never)} className="h-7 w-10 cursor-pointer rounded bg-transparent" />
            </label>
          ))}
        </div>

        <div>
          <h3 className="mb-2 text-sm font-medium">Distribución de videos</h3>
          <div className="flex flex-wrap gap-2">
            {LAYOUTS.map(([v, l]) => <button key={v} onClick={() => set('layout', v)} className={seg(theme.layout === v)}>{l}</button>)}
          </div>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-medium">Tipografía de títulos</h3>
          <div className="flex flex-wrap gap-2">
            {FONTS.map(([v, l]) => <button key={v} onClick={() => set('font', v)} className={seg(theme.font === v)}>{l}</button>)}
          </div>
        </div>

        <div className="space-y-3">
          <label className="block text-sm font-medium">Nombre público
            <input value={display} onChange={(e) => setDisplay(e.target.value)} maxLength={60} className="mt-1.5 w-full rounded-[10px] border border-line bg-surface px-3 py-2.5 text-sm" />
          </label>
          <label className="block text-sm font-medium">Descripción
            <textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={500} rows={3} className="mt-1.5 w-full rounded-[10px] border border-line bg-surface px-3 py-2.5 text-sm" />
          </label>
        </div>

        {msg && (msg.ok ? <p role="status" className="text-sm">{msg.text}</p> : <ErrorNote message={msg.text} />)}
        <Button onClick={save} busy={busy}>Guardar cambios</Button>
      </div>

      {/* Vista previa en vivo: es el mismo estilo que verán tus fans. */}
      <div data-themed style={themeStyle(theme)} className="self-start overflow-hidden rounded-[20px] border border-line bg-bg text-ink">
        <div className="h-24" style={{ background: 'linear-gradient(120deg, var(--accent), var(--surface) 70%)' }} />
        <div className="p-5">
          <div className="-mt-12 grid size-16 place-items-center rounded-full border-4 border-bg bg-accent font-display text-2xl font-bold text-on-accent">
            {display.slice(0, 1) || '?'}
          </div>
          <h4 className="mt-3 font-display text-2xl font-bold">{display || 'Tu nombre'}</h4>
          <p className="mt-1 text-sm text-muted">{bio || 'Tu descripción aparecerá aquí.'}</p>
          <div className="mt-4 rounded-2xl border border-line bg-surface p-3">
            <p className="text-sm font-semibold">Plan principal</p>
            <div className="mt-2 inline-block rounded-[10px] bg-accent px-3 py-2 text-sm font-semibold text-on-accent">Suscribirme</div>
          </div>
          <div className={`mt-4 gap-3 ${theme.layout === 'classic' ? 'grid' : 'grid grid-cols-2'}`}>
            {[0, 1, 2, 3].slice(0, theme.layout === 'classic' ? 2 : 4).map((i) => (
              <div key={i} className={`aspect-video rounded-xl bg-surface ${theme.layout === 'magazine' && i === 0 ? 'col-span-2' : ''}`} />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
