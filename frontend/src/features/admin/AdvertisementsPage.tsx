import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { EmptyState, ErrorNote, Skeleton } from '../../components/ui/EmptyState'
import { UploadProgress } from '../../components/ui/UploadProgress'
import { useAuth } from '../../context/AuthContext'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../services/api'

interface Advertisement {
  id: number
  title: string
  target_url: string
  media_type: 'image' | 'video'
  media_url: string
  is_active: boolean
  position: number
  created_at: string
}

export function AdvertisementsPage() {
  const { user } = useAuth()
  const { data, error: listError, loading, reload } = useAsync(() => api.get<Advertisement[] | { results: Advertisement[] }>('/advertisements/'), [user?.id])
  const advertisements = Array.isArray(data) ? data : data?.results ?? []
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image')
  const [busy, setBusy] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  if (user?.role !== 'admin') return <section className="p-6"><ErrorNote message="No tienes acceso a esta sección." /></section>

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const payload = new FormData(form)
    payload.delete('media_type')
    setBusy(true)
    setError('')
    setNotice('')
    setUploadProgress(0)
    try {
      await api.upload('/advertisements/', payload, setUploadProgress)
      form.reset()
      setNotice('Anuncio creado.')
      reload()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
      setUploadProgress(null)
    }
  }

  async function configure(event: FormEvent<HTMLFormElement>, ad: Advertisement) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    setBusyId(ad.id)
    setError('')
    setNotice('')
    try {
      await api.patch(`/advertisements/${ad.id}/`, {
        title: fields.get('title'),
        target_url: fields.get('target_url'),
        position: Number(fields.get('position')),
        is_active: fields.get('is_active') === 'on',
      })
      setNotice('Configuración actualizada.')
      reload()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusyId(null)
    }
  }

  async function remove(ad: Advertisement) {
    if (!window.confirm(`¿Eliminar el anuncio “${ad.title}”?`)) return
    setBusyId(ad.id)
    setError('')
    setNotice('')
    try {
      await api.delete(`/advertisements/${ad.id}/`)
      setNotice('Anuncio eliminado.')
      reload()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusyId(null)
    }
  }

  return <section className="mx-auto max-w-5xl p-4 sm:p-8">
    <p className="text-sm font-semibold uppercase tracking-[0.16em] text-accent">Administración</p>
    <h1 className="mt-1 font-display text-3xl font-bold">Anuncios</h1>
    <p className="mt-2 text-sm text-muted">Agrega anuncios, cambia su enlace y orden, o desactívalos. Solo los activos aparecen en Descubrir.</p>

    <form onSubmit={(event) => void create(event)} className="mt-6 space-y-4 rounded-2xl border border-line bg-surface p-5 sm:p-7">
      <h2 className="font-display text-xl font-bold">Agregar anuncio</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">Título<input name="title" maxLength={120} required className="mt-1.5 w-full rounded-xl border border-line bg-bg px-4 py-3" /></label>
        <label className="text-sm font-medium">Tipo de medio<select value={mediaType} onChange={(event) => setMediaType(event.target.value as 'image' | 'video')} className="mt-1.5 w-full rounded-xl border border-line bg-bg px-4 py-3"><option value="image">Imagen</option><option value="video">Video</option></select></label>
        <label className="text-sm font-medium">{mediaType === 'image' ? 'Archivo de imagen' : 'Archivo de video'}<input key={mediaType} name={mediaType === 'image' ? 'image_file' : 'video_file'} type="file" accept={mediaType === 'image' ? 'image/*' : 'video/mp4,video/webm,video/quicktime,x-m4v'} required className="mt-1.5 block w-full rounded-xl border border-line bg-bg p-3 text-sm" /></label>
        <label className="text-sm font-medium">Enlace de destino (opcional)<input name="target_url" type="url" className="mt-1.5 w-full rounded-xl border border-line bg-bg px-4 py-3" placeholder="https://…" /></label>
        <label className="text-sm font-medium">Orden<input name="position" type="number" min="0" defaultValue="0" className="mt-1.5 w-full rounded-xl border border-line bg-bg px-4 py-3" /></label>
      </div>
      <UploadProgress progress={uploadProgress} kind={mediaType === 'image' ? 'foto' : 'video'} />
      {error && <ErrorNote message={error} />}
      <Button type="submit" busy={busy}>Agregar anuncio</Button>
    </form>

    {notice && <p role="status" className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">{notice}</p>}
    {error && <div className="mt-4"><ErrorNote message={error} /></div>}
    <h2 className="mt-8 font-display text-xl font-bold">Anuncios configurados</h2>
    {loading && <Skeleton className="mt-4 h-36" />}
    {listError && <div className="mt-4"><ErrorNote message={listError} /></div>}
    {!loading && advertisements.length === 0 && <div className="mt-4"><EmptyState title="No hay anuncios">Agrega el primero con el formulario.</EmptyState></div>}
    <div className="mt-4 grid gap-4 lg:grid-cols-2">
      {advertisements.map(ad => <article key={ad.id} className="overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="aspect-video bg-bg">
          {ad.media_type === 'video' ? <video src={ad.media_url} muted controls className="h-full w-full object-contain" /> : <img src={ad.media_url} alt={ad.title} className="h-full w-full object-contain" />}
        </div>
        <form onSubmit={(event) => void configure(event, ad)} className="space-y-3 p-4">
          <label className="block text-sm font-medium">Título<input name="title" maxLength={120} required defaultValue={ad.title} className="mt-1.5 w-full rounded-lg border border-line bg-bg px-3 py-2" /></label>
          <label className="block text-sm font-medium">Enlace de destino<input name="target_url" type="url" defaultValue={ad.target_url} className="mt-1.5 w-full rounded-lg border border-line bg-bg px-3 py-2" placeholder="Sin enlace" /></label>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="text-sm font-medium">Orden<input name="position" type="number" min="0" defaultValue={ad.position} className="ml-2 w-20 rounded-lg border border-line bg-bg px-2 py-2" /></label>
            <label className="flex items-center gap-2 text-sm"><input name="is_active" type="checkbox" defaultChecked={ad.is_active} className="accent-accent" />Activo</label>
            <span className="text-xs text-muted">{ad.media_type === 'video' ? 'Video' : 'Imagen'}</span>
          </div>
          <div className="flex justify-between gap-2"><Button type="submit" busy={busyId === ad.id}>Guardar cambios</Button><Button type="button" variant="quiet" disabled={busyId === ad.id} onClick={() => void remove(ad)}>Eliminar</Button></div>
        </form>
      </article>)}
    </div>
  </section>
}
