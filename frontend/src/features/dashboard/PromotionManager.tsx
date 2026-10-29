import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { EmptyState, ErrorNote } from '../../components/ui/EmptyState'
import { Input } from '../../components/ui/Input'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../services/api'
import type { Album, CreatorPromotion, Paginated, Photo, Video } from '../../services/types'

const MAX_PROMOTIONS = 5
type MediaType = CreatorPromotion['media_type']

function isPublicAlbum(albumId: number | null, albums: Album[]) {
  return albumId !== null && albums.some((album) => album.id === albumId && album.is_published && album.visibility === 'public')
}

function PromotionEditor({ promotion, videos, photos, busy, onSave, onRemove }: {
  promotion: CreatorPromotion
  videos: Video[]
  photos: Photo[]
  busy: boolean
  onSave: (event: FormEvent<HTMLFormElement>, promotion: CreatorPromotion) => void
  onRemove: (promotion: CreatorPromotion) => void
}) {
  const [mediaType, setMediaType] = useState<MediaType>(promotion.media_type)
  return <form onSubmit={(event) => onSave(event, promotion)} className="min-w-0 overflow-hidden rounded-2xl border border-line bg-surface">
    {promotion.media_type === 'video' && promotion.media_url ? <video src={promotion.media_url} poster={promotion.poster ?? undefined} muted controls playsInline className="aspect-video w-full bg-black object-contain" /> : promotion.media_url ? <img src={promotion.media_url} alt={`Promoción: ${promotion.title}`} className="aspect-video w-full bg-bg object-cover" /> : null}
    <div className="grid min-w-0 gap-3 p-4 sm:grid-cols-2">
      <input name="title" aria-label="Título de promoción" defaultValue={promotion.title} maxLength={80} required className="min-w-0 rounded-lg border border-line bg-bg px-3 py-2 text-sm" />
      <select name="media_type" value={mediaType} onChange={(event) => setMediaType(event.target.value as MediaType)} aria-label="Tipo de material" className="min-w-0 rounded-lg border border-line bg-bg px-3 py-2 text-sm"><option value="image">Imagen subida</option><option value="video">Video público del canal</option><option value="photo">Foto pública del canal</option></select>
      {mediaType === 'image' && <input name="image" aria-label="Cambiar imagen" type="file" accept="image/*" className="min-w-0 w-full text-xs text-muted file:mr-2 file:rounded-lg file:border-0 file:bg-bg file:px-3 file:py-2 file:text-xs file:text-ink sm:col-span-2" />}
      {mediaType === 'video' && <select name="video" defaultValue={promotion.media_type === 'video' ? String(promotion.video ?? '') : ''} required className="min-w-0 rounded-lg border border-line bg-bg px-3 py-2 text-sm sm:col-span-2"><option value="">Selecciona un video público</option>{videos.map((video) => <option key={video.id} value={video.id}>{video.title}</option>)}</select>}
      {mediaType === 'photo' && <select name="photo" defaultValue={promotion.media_type === 'photo' ? String(promotion.photo ?? '') : ''} required className="min-w-0 rounded-lg border border-line bg-bg px-3 py-2 text-sm sm:col-span-2"><option value="">Selecciona una foto pública</option>{photos.map((photo) => <option key={photo.id} value={photo.id}>{photo.title}</option>)}</select>}
      <textarea name="caption" aria-label="Texto breve" defaultValue={promotion.caption} maxLength={180} rows={2} className="min-w-0 resize-y rounded-lg border border-line bg-bg px-3 py-2 text-sm sm:col-span-2" />
      <label className="flex items-center gap-2 text-sm"><input type="hidden" name="is_active" value="false" /><input name="is_active" type="checkbox" value="true" defaultChecked={promotion.is_active} className="accent-[var(--accent)]" />Visible en el popup</label>
      <label className="flex items-center gap-2 text-sm text-muted">Orden<input type="number" name="position" min="0" max="4" defaultValue={promotion.position} className="w-20 rounded-lg border border-line bg-bg px-2 py-1.5 text-ink" /></label>
      <div className="flex flex-wrap gap-2 sm:col-span-2"><Button type="submit" busy={busy}>Guardar cambios</Button><button type="button" disabled={busy} onClick={() => onRemove(promotion)} className="rounded-xl border border-line px-4 py-2 text-sm text-accent disabled:opacity-50">Eliminar</button></div>
    </div>
  </form>
}

export function PromotionManager({ handle }: { handle: string }) {
  const { data, error: loadError, loading, reload } = useAsync(() => api.get<Paginated<CreatorPromotion>>(`/creator-promotions/?creator=${encodeURIComponent(handle)}`), [handle])
  const videosRequest = useAsync(() => api.get<Paginated<Video>>(`/videos/?creator=${encodeURIComponent(handle)}`), [handle])
  const photosRequest = useAsync(() => api.get<Paginated<Photo>>(`/photos/?creator=${encodeURIComponent(handle)}`), [handle])
  const albumsRequest = useAsync(() => api.get<Paginated<Album>>(`/albums/?creator=${encodeURIComponent(handle)}`), [handle])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [mediaType, setMediaType] = useState<MediaType>('image')
  const promotions = data?.results ?? []
  const albums = albumsRequest.data?.results ?? []
  const videos = (videosRequest.data?.results ?? []).filter((video) => video.is_published && (video.album ? isPublicAlbum(video.album, albums) : video.visibility === 'public'))
  const photos = (photosRequest.data?.results ?? []).filter((photo) => (photo.album ? isPublicAlbum(photo.album, albums) : photo.visibility === 'public'))

function prepareMedia(body: FormData, type: MediaType, allowExistingImage = false) {
    const image = body.get('image') as File | null
    if (image?.size && image.size > 10 * 1024 * 1024) throw new Error('La imagen no puede superar 10 MB.')
    body.set('media_type', type)
    if (type !== 'image' || !image?.size) body.delete('image')
    if (type !== 'video') body.delete('video')
    if (type !== 'photo') body.delete('photo')
    if (type === 'image' && !image?.size && !allowExistingImage) throw new Error('Selecciona una imagen para la promoción.')
    if (type === 'video' && !body.get('video')) throw new Error('Selecciona un video público del canal.')
    if (type === 'photo' && !body.get('photo')) throw new Error('Selecciona una foto pública del canal.')
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const body = new FormData(form)
    try { prepareMedia(body, mediaType) } catch (error) { setMessage((error as Error).message); return }
    body.set('position', String(promotions.length))
    setBusy(true)
    setMessage('')
    try { await api.post('/creator-promotions/', body); form.reset(); setMediaType('image'); reload() }
    catch (error) { setMessage((error as Error).message) }
    finally { setBusy(false) }
  }

  async function save(event: FormEvent<HTMLFormElement>, promotion: CreatorPromotion) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    const type = String(values.get('media_type')) as MediaType
    try { prepareMedia(values, type, type === promotion.media_type && type === 'image') } catch (error) { setMessage((error as Error).message); return }
    setBusy(true)
    setMessage('')
    try { await api.patch(`/creator-promotions/${promotion.id}/`, values); reload() }
    catch (error) { setMessage((error as Error).message) }
    finally { setBusy(false) }
  }

  async function remove(promotion: CreatorPromotion) {
    if (!window.confirm(`¿Eliminar la promoción "${promotion.title}"?`)) return
    setBusy(true)
    setMessage('')
    try { await api.delete(`/creator-promotions/${promotion.id}/`); reload() }
    catch (error) { setMessage((error as Error).message) }
    finally { setBusy(false) }
  }

  return <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(260px,360px)_1fr]">
    <form onSubmit={(event) => void create(event)} className="min-w-0 space-y-4 self-start rounded-2xl border border-line bg-surface p-5">
      <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Popup de inicio</p><h2 className="mt-1 font-display text-xl font-bold">Promociona tu canal</h2><p className="mt-2 text-sm leading-6 text-muted">Elige una foto o video público de tu canal, o sube una imagen. El material exclusivo no se puede usar en promociones.</p></div>
      <label className="block text-sm font-medium">Material de promoción<select value={mediaType} onChange={(event) => setMediaType(event.target.value as MediaType)} className="mt-1.5 w-full rounded-[10px] border border-line bg-bg px-3 py-2.5"><option value="image">Subir imagen</option><option value="video">Elegir video público</option><option value="photo">Elegir foto pública</option></select></label>
      {mediaType === 'image' && <Input label="Imagen (máximo 10 MB)" name="image" type="file" accept="image/*" required />}
      {mediaType === 'video' && <label className="block text-sm font-medium">Video<select name="video" required defaultValue="" className="mt-1.5 w-full rounded-[10px] border border-line bg-bg px-3 py-2.5"><option value="">Selecciona un video</option>{videos.map((video) => <option key={video.id} value={video.id}>{video.title}</option>)}</select>{videos.length === 0 && <span className="mt-1 block text-xs text-muted">Publica un video con acceso público para seleccionarlo.</span>}</label>}
      {mediaType === 'photo' && <label className="block text-sm font-medium">Foto<select name="photo" required defaultValue="" className="mt-1.5 w-full rounded-[10px] border border-line bg-bg px-3 py-2.5"><option value="">Selecciona una foto</option>{photos.map((photo) => <option key={photo.id} value={photo.id}>{photo.title}</option>)}</select>{photos.length === 0 && <span className="mt-1 block text-xs text-muted">Publica una foto con acceso público para seleccionarla.</span>}</label>}
      <Input label="Título" name="title" maxLength={80} placeholder="Una vista de mi canal" required />
      <label className="block text-sm font-medium">Texto breve<textarea name="caption" maxLength={180} rows={3} placeholder="Invita a conocer tu contenido" className="mt-1.5 w-full resize-y rounded-[10px] border border-line bg-bg px-3 py-2.5 text-sm" /></label>
      <label className="flex items-start gap-2 text-xs leading-5 text-muted"><input type="hidden" name="is_active" value="false" /><input name="is_active" type="checkbox" value="true" defaultChecked className="mt-0.5 accent-[var(--accent)]" />Mostrar esta promoción al inicio de sesión</label>
      {message && <ErrorNote message={message} />}
      <Button type="submit" busy={busy} disabled={promotions.length >= MAX_PROMOTIONS}>Crear promoción</Button>
      <p className="text-xs text-muted">{promotions.length} de {MAX_PROMOTIONS} promociones</p>
    </form>

    <section className="min-w-0"><h2 className="font-display text-xl font-bold">Tus promociones</h2>
      {loadError && <div className="mt-3"><ErrorNote message={loadError} /></div>}
      {(videosRequest.error || photosRequest.error || albumsRequest.error) && <div className="mt-3"><ErrorNote message="No se pudo cargar el contenido público del canal." /></div>}
      {loading && <p className="mt-3 text-sm text-muted">Cargando promociones…</p>}
      {!loading && promotions.length === 0 && <div className="mt-3"><EmptyState title="Aún no tienes promociones">Elige una foto o video de tu canal para mostrarlo en el popup.</EmptyState></div>}
      <div className="mt-3 space-y-4">{promotions.map((promotion) => <PromotionEditor key={promotion.id} promotion={promotion} videos={videos} photos={photos} busy={busy} onSave={(event, item) => void save(event, item)} onRemove={(item) => void remove(item)} />)}</div>
    </section>
  </div>
}
