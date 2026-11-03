import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { EmptyState, ErrorNote } from '../../components/ui/EmptyState'
import { Input } from '../../components/ui/Input'
import { UploadProgress } from '../../components/ui/UploadProgress'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../services/api'
import type { Album, Paginated, Photo } from '../../services/types'
import { formatCredits, formatDate } from '../../utils/format'
import { ContentComments } from '../creator-profile/ContentComments'
import { ContentWatermark } from '../creator-profile/ContentWatermark'

export function PhotosTab({ handle }: { handle: string }) {
  const { data, error: listError, loading, reload } = useAsync(() => api.get<Paginated<Photo>>(`/photos/?creator=${handle}`), [handle])
  const albums = useAsync(() => api.get<Paginated<Album>>(`/albums/?creator=${handle}`), [handle])
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [visibility, setVisibility] = useState<Photo['visibility']>('subscribers')

  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const previewUrl = useRef<string | null>(null)

  useEffect(() => () => {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current)
  }, [])

  function chooseImage(file: File | undefined) {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current)
    previewUrl.current = file ? URL.createObjectURL(file) : null
    setImagePreview(previewUrl.current)
  }

  function clearImagePreview() {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current)
    previewUrl.current = null
    setImagePreview(null)
  }

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const body = new FormData(form)
    if (!body.get('album')) body.delete('album')
    if (body.get('visibility') !== 'pay_per_view') body.delete('price_credits')
    setBusy(true)
    setProgress(0)
    setError(null)
    try {
      await api.upload('/photos/', body, setProgress)
      form.reset()
      clearImagePreview()
      setVisibility('subscribers')
      reload()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }

  async function remove(photo: Photo) {
    if (!window.confirm(`Eliminar la foto "${photo.title}"?`)) return
    try {
      await api.delete(`/photos/${photo.id}/`)
      reload()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(260px,360px)_1fr]">
      <form onSubmit={upload} className="space-y-4 self-start rounded-2xl border border-line bg-surface p-5">
        <div>
          <p className="text-sm text-accent">Galería</p>
          <h3 className="font-display text-xl font-bold">Publicar una foto</h3>
          <p className="mt-1 text-sm text-muted">Publica la foto, inclúyela en tu membresía o véndela por separado.</p>
        </div>
        <Input label="Título" name="title" maxLength={120} required />
        <div className="space-y-3 rounded-xl border border-line bg-bg/50 p-3">
          <div className="grid h-64 place-items-center overflow-hidden rounded-lg bg-black sm:h-72">
            {imagePreview ? <img src={imagePreview} alt="Vista previa de la foto" className="size-full object-contain" /> : <p className="px-5 text-center text-sm text-white/60">La imagen completa aparecerá aquí antes de publicarla.</p>}
          </div>
          <label className="block text-sm font-medium">Foto de la publicación
            <input name="image" type="file" accept="image/*" required onChange={event => chooseImage(event.target.files?.[0])} className="mt-1.5 block min-h-12 w-full text-sm text-muted file:mr-3 file:min-h-11 file:rounded-xl file:border-0 file:bg-accent file:px-4 file:py-2 file:font-semibold file:text-on-accent" />
          </label>
          <p className="text-xs leading-5 text-muted">Revisa que la foto se vea completa en el canal. No se recortará al subirla.</p>
        </div>
        <label className="block text-sm font-medium">Álbum (opcional)<select name="album" defaultValue="" className="mt-1.5 w-full rounded-[10px] border border-line bg-bg px-3 py-2.5"><option value="">Sin álbum</option>{albums.data?.results.map(a => <option key={a.id} value={a.id}>{a.title}</option>)}</select><span className="mt-1 block text-xs text-muted">Las fotos del álbum heredan su nivel de acceso.</span></label>
        <label className="block text-sm font-medium">¿Quién puede verla?
          <select name="visibility" value={visibility} onChange={event => setVisibility(event.target.value as Photo['visibility'])} className="mt-1.5 w-full rounded-[10px] border border-line bg-bg px-3 py-2.5 text-sm">
            <option value="subscribers">Solo miembros</option>
            <option value="public">Todos</option>
            <option value="pay_per_view">Pago único por foto</option>
          </select>
        </label>
        {visibility === 'pay_per_view' && <Input label="Precio en monedas" name="price_credits" type="number" min="1" max="1000000" defaultValue="10" required />}
        <UploadProgress progress={progress} kind="foto" />
        {error && <ErrorNote message={error} />}
        <Button type="submit" busy={busy}>Publicar foto</Button>
      </form>

      <section>
        <h3 className="font-display text-xl font-bold">Tus fotos</h3>
        {loading && <div className="mt-3"><EmptyState title="Cargando fotos">Estamos actualizando tu galería.</EmptyState></div>}
        {listError && <div className="mt-3"><ErrorNote message={listError} /></div>}
        {!loading && !listError && data && data.results.length === 0 ? (
          <div className="mt-3"><EmptyState title="Tu galería está vacía">Publica fotos para que aparezcan en tu perfil.</EmptyState></div>
        ) : !loading && !listError ? (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {data?.results.map((photo) => (
              <article key={photo.id} className="overflow-hidden rounded-xl border border-line bg-surface">
                <div className="relative aspect-[4/5] select-none overflow-hidden bg-bg" onContextMenu={(event) => event.preventDefault()}>
                  {photo.image && <img src={photo.image} alt={photo.title} draggable={false} className="h-full w-full bg-black object-contain" loading="lazy" />}
                  {(photo.visibility !== 'public' || photo.album !== null) && <ContentWatermark />}
                </div>
                <ContentComments kind="photo" id={photo.id} />
                <div className="p-3">
                  <p className="truncate text-sm font-medium">{photo.title}</p>
                  <p className="mt-1 text-xs text-muted">{photo.view_count.toLocaleString('es')} vistas</p>
                  <div className="mt-2 flex items-center justify-between gap-1">
                    <span className="text-xs text-muted">{photo.visibility === 'public' ? 'Pública' : photo.visibility === 'pay_per_view' ? `Pago único · ${formatCredits(photo.price_credits)}` : 'Miembros'} · {formatDate(photo.created_at)}</span>
                    <button onClick={() => void remove(photo)} className="shrink-0 text-xs text-accent underline">Eliminar</button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  )
}
