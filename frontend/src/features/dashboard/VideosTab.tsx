import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { EmptyState, ErrorNote } from '../../components/ui/EmptyState'
import { Input } from '../../components/ui/Input'
import { CurrencyMark } from '../../components/ui/CurrencyMark'
import { UploadProgress } from '../../components/ui/UploadProgress'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../services/api'
import type { Album, Paginated, Video } from '../../services/types'
import { formatCredits, formatDate } from '../../utils/format'

export function VideosTab({ handle, defaultVisibility = 'subscribers', defaultPrice = 100 }: { handle: string; defaultVisibility?: Video['visibility']; defaultPrice?: number }) {
  const { data, error: listError, loading, reload } = useAsync(() => api.get<Paginated<Video>>(`/videos/?creator=${handle}`), [handle])
  const albums = useAsync(() => api.get<Paginated<Album>>(`/albums/?creator=${handle}`), [handle])
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [visibility, setVisibility] = useState<Video['visibility']>(defaultVisibility)

  useEffect(() => setVisibility(defaultVisibility), [defaultVisibility])

  async function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const body = new FormData(form)
    if (!(body.get('thumbnail') as File)?.size) body.delete('thumbnail')
    if (!body.get('album')) body.delete('album')
    if (body.get('album')) body.delete('price_credits')
    if (body.get('visibility') !== 'pay_per_view') body.delete('price_credits')
    setBusy(true)
    setProgress(0)
    setError(null)
    try {
      await api.upload('/videos/', body, setProgress)
      form.reset()
      reload()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <form onSubmit={upload} className="space-y-4">
        <h3 className="font-display text-xl font-bold">Subir un video</h3>
        <Input label="Título" name="title" maxLength={120} required />
        <Input label="Archivo de video" name="file" type="file" accept="video/*" required />
        <Input label="Miniatura (opcional)" name="thumbnail" type="file" accept="image/*" />
        <label className="block text-sm font-medium">Álbum (opcional)<select name="album" defaultValue="" className="mt-1.5 w-full rounded-[10px] border border-line bg-surface px-3 py-2.5"><option value="">Sin álbum</option>{albums.data?.results.map(a => <option key={a.id} value={a.id}>{a.title}</option>)}</select><span className="mt-1 block text-xs text-muted">Si eliges un álbum, se aplicará el acceso y precio del álbum.</span></label>
        <label className="block text-sm font-medium">Estado de publicación
          <select name="is_published" defaultValue="true" className="mt-1.5 w-full rounded-[10px] border border-line bg-surface px-3 py-2.5 text-sm"><option value="true">Publicado</option><option value="false">Borrador (solo tú puedes verlo)</option></select>
        </label>
        <label className="block text-sm font-medium">¿Quién puede verlo?
          <select name="visibility" value={visibility} onChange={(event) => setVisibility(event.target.value as Video['visibility'])} className="mt-1.5 w-full rounded-[10px] border border-line bg-surface px-3 py-2.5 text-sm">
            <option value="subscribers">Solo suscriptores</option>
            <option value="public">Todos</option>
            <option value="pay_per_view">Pago por video</option>
          </select>
        </label>
        {visibility === 'pay_per_view' && <label className="block text-sm font-medium">Precio del video
          <span className="mt-1.5 flex items-center gap-2 rounded-[10px] border border-line bg-surface px-3"><CurrencyMark className="size-5" /><input name="price_credits" type="number" min="1" max="1000000" defaultValue={defaultPrice} required className="w-full bg-transparent py-2.5 outline-none" /></span>
          <span className="mt-1 block text-xs text-muted">Cada persona debe comprar este video para verlo.</span>
        </label>}
        <UploadProgress progress={progress} kind="video" />
        {error && <ErrorNote message={error} />}
        <Button type="submit" busy={busy}>Publicar video</Button>
      </form>

      <div>
        <h3 className="font-display text-xl font-bold">Tus videos</h3>
        {loading && <div className="mt-3"><EmptyState title="Cargando videos">Estamos actualizando tu lista.</EmptyState></div>}
        {listError && <div className="mt-3"><ErrorNote message={listError} /></div>}
        {!loading && !listError && data && data.results.length === 0 ? (
          <div className="mt-3"><EmptyState title="Aún no has publicado nada">Sube tu primer video con el formulario.</EmptyState></div>
        ) : !loading && !listError ? (
          <ul className="mt-3 divide-y divide-line">
            {data?.results.map((v) => (
              <li key={v.id} className="flex items-center justify-between py-3 text-sm">
                <span className="truncate font-medium">{v.title}</span>
                <span className="ml-3 shrink-0 text-muted">{v.is_published ? v.visibility === 'public' ? 'Todos' : v.visibility === 'pay_per_view' ? `Pago único · ${formatCredits(v.price_credits)}` : 'Suscriptores' : 'Borrador'} · {formatDate(v.created_at)}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  )
}
