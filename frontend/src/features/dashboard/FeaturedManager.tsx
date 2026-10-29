import { useEffect, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { EmptyState, ErrorNote } from '../../components/ui/EmptyState'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../services/api'
import type { Paginated, Video } from '../../services/types'

const MAX = 10

export function FeaturedManager({ handle }: { handle: string }) {
  const videos = useAsync(() => api.get<Paginated<Video>>(`/videos/?creator=${handle}`), [handle])
  const current = useAsync(() => api.get<Video[]>(`/creators/${handle}/featured/`), [handle])
  const [ids, setIds] = useState<number[]>([])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    if (current.data) setIds(current.data.map((v) => v.id))
  }, [current.data])

  const all = (videos.data?.results ?? []).filter((video) => video.is_published && !video.album)
  const byId = new Map(all.map((v) => [v.id, v]))

  const toggle = (id: number) =>
    setIds((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length < MAX ? [...s, id] : s))
  const move = (i: number, d: -1 | 1) =>
    setIds((s) => {
      const j = i + d
      if (j < 0 || j >= s.length) return s
      const n = [...s]
      ;[n[i], n[j]] = [n[j], n[i]]
      return n
    })

  async function save() {
    setBusy(true)
    setMsg(null)
    try {
      await api.put('/featured/', { video_ids: ids })
      setMsg({ ok: true, text: ids.length ? 'Destacados de esta semana guardados.' : 'Quitaste los destacados: la sección no se mostrará.' })
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message })
    } finally {
      setBusy(false)
    }
  }

  if (videos.data && all.length === 0)
    return <EmptyState title="Primero sube un video">Podrás destacar hasta {MAX} de tus videos cada semana.</EmptyState>

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div>
        <h3 className="font-display text-xl font-bold">Elige tus videos</h3>
        <p className="mt-1 text-sm text-muted">Es opcional. Si no eliges ninguno, la sección no aparece en tu perfil.</p>
        <ul className="mt-4 divide-y divide-line">
          {all.map((v) => (
            <li key={v.id}>
              <label className="flex cursor-pointer items-center gap-3 py-3 text-sm">
                <input type="checkbox" checked={ids.includes(v.id)} onChange={() => toggle(v.id)} disabled={!ids.includes(v.id) && ids.length >= MAX} className="size-4 accent-[var(--accent)]" />
                <span className="truncate">{v.title}</span>
              </label>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h3 className="font-display text-xl font-bold">Orden · {ids.length} de {MAX}</h3>
        <ol className="mt-4 space-y-2">
          {ids.map((id, i) => (
            <li key={id} className="flex items-center gap-2 rounded-[10px] border border-line px-3 py-2 text-sm">
              <span className="w-5 tabular-nums text-muted">{i + 1}</span>
              <span className="flex-1 truncate">{byId.get(id)?.title}</span>
              <button aria-label="Subir" onClick={() => move(i, -1)} className="px-1.5 text-muted hover:text-ink">↑</button>
              <button aria-label="Bajar" onClick={() => move(i, 1)} className="px-1.5 text-muted hover:text-ink">↓</button>
            </li>
          ))}
          {ids.length === 0 && <li className="text-sm text-muted">Marca videos a la izquierda para armar tu lista.</li>}
        </ol>
        {msg && <div className="mt-4">{msg.ok ? <p role="status" className="text-sm">{msg.text}</p> : <ErrorNote message={msg.text} />}</div>}
        <Button className="mt-4" onClick={save} busy={busy}>Guardar destacados</Button>
      </div>
    </div>
  )
}
