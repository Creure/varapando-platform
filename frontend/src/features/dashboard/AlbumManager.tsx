import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { ErrorNote } from '../../components/ui/EmptyState'
import { Input } from '../../components/ui/Input'
import { CurrencyMark } from '../../components/ui/CurrencyMark'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../services/api'
import type { Album, Paginated } from '../../services/types'

export function AlbumManager({ handle }: { handle: string }) {
  const { data, loading, error, reload } = useAsync(() => api.get<Paginated<Album>>(`/albums/?creator=${handle}`), [handle])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [visibility, setVisibility] = useState<Album['visibility']>('subscribers')
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const values = new FormData(form)
    const body = { title: values.get('title'), description: values.get('description'), visibility, price_credits: visibility === 'pay_per_view' ? Number(values.get('price_credits')) : 0, is_published: values.get('is_published') === 'true' }
    setBusy(true); setMessage('')
    try { await api.post('/albums/', body); form.reset(); setVisibility('subscribers'); reload() }
    catch (e) { setMessage((e as Error).message) }
    finally { setBusy(false) }
  }
  async function save(event: FormEvent<HTMLFormElement>, album: Album) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const visibility = String(form.get('visibility')) as Album['visibility']
    const body = { title: form.get('title'), description: form.get('description'), visibility, price_credits: visibility === 'pay_per_view' ? Number(form.get('price_credits')) : 0, is_published: form.get('is_published') === 'true' }
    try { await api.patch(`/albums/${album.id}/`, body); reload() }
    catch (e) { setMessage((e as Error).message) }
  }
  async function remove(album: Album) {
    if (!window.confirm(`¿Eliminar el álbum "${album.title}"? Primero mueve o elimina su contenido.`)) return
    try { await api.delete(`/albums/${album.id}/`); reload() }
    catch (e) { setMessage((e as Error).message) }
  }
  return <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(260px,360px)_1fr]">
    <form onSubmit={create} className="min-w-0 space-y-4 rounded-2xl border border-line bg-surface p-5">
      <div><p className="text-xs font-semibold uppercase tracking-widest text-accent">Contenido mixto</p><h2 className="mt-1 font-display text-xl font-bold">Crear álbum</h2><p className="mt-1 text-sm text-muted">Agrupa fotos y videos. Todo el contenido heredará el acceso y precio del álbum.</p></div>
      <Input label="Nombre del álbum" name="title" maxLength={120} required />
      <label className="block text-sm font-medium">Descripción<textarea name="description" maxLength={1000} rows={3} className="mt-1.5 w-full rounded-[10px] border border-line bg-bg px-3 py-2.5" /></label>
      <label className="block text-sm font-medium">Acceso del álbum<select value={visibility} onChange={e => setVisibility(e.target.value as Album['visibility'])} className="mt-1.5 w-full rounded-[10px] border border-line bg-bg px-3 py-2.5"><option value="public">Público</option><option value="subscribers">Solo miembros</option><option value="pay_per_view">Pago único por álbum</option></select></label>
      {visibility === 'pay_per_view' && <label className="block text-sm font-medium">Precio<span className="mt-1.5 flex items-center gap-2 rounded-[10px] border border-line bg-bg px-3"><CurrencyMark className="size-5"/><input name="price_credits" type="number" min="1" max="1000000" defaultValue="500" required className="w-full bg-transparent py-2.5 outline-none" /></span></label>}
      <label className="block text-sm font-medium">Publicación<select name="is_published" defaultValue="true" className="mt-1.5 w-full rounded-[10px] border border-line bg-bg px-3 py-2.5"><option value="true">Publicado</option><option value="false">Borrador</option></select></label>
      {(message || error) && <ErrorNote message={message || error || ''} />}
      <Button type="submit" busy={busy}>Crear álbum</Button>
    </form>
    <section className="min-w-0"><h2 className="font-display text-xl font-bold">Tus álbumes</h2>{loading && <p className="mt-3 text-sm text-muted">Cargando…</p>}{!loading && data?.results.length === 0 && <p className="mt-3 text-sm text-muted">Aún no tienes álbumes.</p>}
      <div className="mt-3 space-y-3">{data?.results.map(album => <form key={album.id} onSubmit={event => void save(event, album)} className="min-w-0 space-y-3 rounded-xl border border-line bg-surface p-4">
        <div className="grid min-w-0 gap-3 sm:grid-cols-2"><input aria-label="Nombre del álbum" name="title" defaultValue={album.title} required maxLength={120} className="min-w-0 rounded-lg border border-line bg-bg px-3 py-2" /><select name="visibility" defaultValue={album.visibility} className="min-w-0 rounded-lg border border-line bg-bg px-3 py-2"><option value="public">Público</option><option value="subscribers">Solo miembros</option><option value="pay_per_view">Pago por álbum</option></select>
          <textarea aria-label="Descripción" name="description" defaultValue={album.description} maxLength={1000} rows={2} className="min-w-0 rounded-lg border border-line bg-bg px-3 py-2 sm:col-span-2" />
          <span className="flex min-w-0 items-center gap-2 rounded-lg border border-line bg-bg px-3"><CurrencyMark className="size-5" /><input aria-label="Precio si es de pago" name="price_credits" type="number" min="1" defaultValue={album.price_credits || 500} className="min-w-0 bg-transparent py-2 outline-none" /></span>
          <select name="is_published" defaultValue={String(album.is_published)} className="min-w-0 rounded-lg border border-line bg-bg px-3 py-2"><option value="true">Publicado</option><option value="false">Borrador</option></select>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-muted">{album.photo_count} fotos · {album.video_count} videos</span><div className="flex gap-2"><Button type="submit">Guardar</Button><button type="button" onClick={() => void remove(album)} className="rounded-lg border border-line px-3 py-2 text-xs text-accent">Eliminar</button></div></div>
      </form>)}</div>
    </section>
  </div>
}
