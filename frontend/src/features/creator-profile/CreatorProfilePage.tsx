import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { ErrorNote, Skeleton } from '../../components/ui/EmptyState'
import { useAuth } from '../../context/AuthContext'
import { useAsync } from '../../hooks/useAsync'
import { ApiError, api } from '../../services/api'
import type { Album, Creator, Paginated, Photo, SubscriptionRecord, Tier, Video } from '../../services/types'
import { themeStyle } from '../../theme/theme'
import { formatCredits, formatDate } from '../../utils/format'
import { VideoTile } from './VideoTile'
import { CurrencyMark } from '../../components/ui/CurrencyMark'
import { PhotoGallery } from './PhotoGallery'
import { MobileChannelFeed } from './MobileChannelFeed'

export function CreatorProfilePage() {
  const { handle = '' } = useParams()
  const { user } = useAuth()
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 767px)').matches)
  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)')
    const update = (event: MediaQueryListEvent) => setIsMobile(event.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  const nav = useNavigate()
  const profile = useAsync(() => api.get<Creator>(`/creators/${handle}/`), [handle])
  const videos = useAsync(() => api.get<Paginated<Video>>(`/videos/?creator=${handle}`), [handle, user?.id])
  const photos = useAsync(() => api.get<Paginated<Photo>>(`/photos/?creator=${handle}`), [handle, user?.id])
  const albums = useAsync(() => api.get<Paginated<Album>>(`/albums/?creator=${handle}`), [handle, user?.id])
  const featured = useAsync(() => api.get<Video[]>(`/creators/${handle}/featured/`), [handle, user?.id])
  const canConsume = !user || user.role === 'fan'
  const memberships = useAsync(
    () => canConsume && user ? api.get<Paginated<SubscriptionRecord>>(`/subscriptions/?creator=${encodeURIComponent(handle)}`) : Promise.resolve(null),
    [handle, user?.id, user?.role],
  )
  const [msg, setMsg] = useState<{ ok: boolean; text: string; needsCredits?: boolean } | null>(null)
  const [busyTier, setBusyTier] = useState<number | null>(null)
  const [tipOpen, setTipOpen] = useState(false)
  const [tipBusy, setTipBusy] = useState(false)
  const [tipMessage, setTipMessage] = useState('')
  const [reportOpen, setReportOpen] = useState(false)
  const [reportMessage, setReportMessage] = useState('')
  const [reportBusy, setReportBusy] = useState(false)
  const [purchasingVideo, setPurchasingVideo] = useState<number | null>(null)
  const [purchasingPhoto, setPurchasingPhoto] = useState<number | null>(null)
  const [purchaseError, setPurchaseError] = useState('')
  const [purchasingAlbum, setPurchasingAlbum] = useState<number | null>(null)
  const [appointmentDate, setAppointmentDate] = useState('')
  const [appointmentTime, setAppointmentTime] = useState('')
  const [appointmentNote, setAppointmentNote] = useState('')
  const [appointmentBusy, setAppointmentBusy] = useState(false)
  const [appointmentMessage, setAppointmentMessage] = useState('')
  const [appointmentWhatsApp, setAppointmentWhatsApp] = useState('')

  const c = profile.data
  if (profile.loading) return <Skeleton className="m-6 h-72" />
  if (profile.error || !c) return <div className="p-6"><ErrorNote message={profile.error ?? 'Perfil no encontrado.'} /></div>
  const isOwnProfile = user?.role === 'creator' && user.handle === c.handle

  async function subscribe(tier: Tier) {
    if (user && user.role !== 'fan') return
    if (!user) return nav('/login')
    setBusyTier(tier.id)
    setMsg(null)
    try {
      await api.post('/subscriptions/', { tier: tier.id })
      setMsg({ ok: true, text: `Ya estás suscrito a ${c?.display_name}.` })
      memberships.reload()
      videos.reload()
      featured.reload()
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message, needsCredits: e instanceof ApiError && e.status === 402 })
    } finally {
      setBusyTier(null)
    }
  }

  async function sendTip(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (user && user.role !== 'fan') return
    if (!user) return nav('/login')
    const creator = profile.data
    if (!creator) return
    const amount = Number(new FormData(event.currentTarget).get('amount'))
    setTipBusy(true)
    setTipMessage('')
    try {
      await api.post('/wallet/tip/', { handle: creator.handle, amount })
      setTipMessage('¡Gracias! Tu propina fue enviada.')
    } catch (error) {
      setTipMessage((error as Error).message)
    } finally {
      setTipBusy(false)
    }
  }

  async function reportCreator(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user) return nav('/login')
    const creator = profile.data
    if (!creator) return
    const form = new FormData(event.currentTarget)
    setReportBusy(true)
    setReportMessage('')
    try {
      await api.post('/reports/', { creator: creator.id, reason: form.get('reason'), details: form.get('details') })
      setReportMessage('Reporte enviado. Gracias por ayudarnos a mantener la comunidad segura.')
      event.currentTarget.reset()
    } catch (error) {
      setReportMessage((error as Error).message)
    } finally {
      setReportBusy(false)
    }
  }

  async function purchaseVideo(video: Video) {
    if (user && user.role !== 'fan') return
    if (!user) return nav('/login')
    setPurchasingVideo(video.id)
    setPurchaseError('')
    try {
      await api.post(`/videos/${video.id}/purchase/`)
      videos.reload()
      featured.reload()
    } catch (error) {
      setPurchaseError((error as Error).message)
    } finally {
      setPurchasingVideo(null)
    }
  }

  async function purchasePhoto(photo: Photo) {
    if (user && user.role !== 'fan') return
    if (!user) return nav('/login')
    setPurchasingPhoto(photo.id)
    setPurchaseError('')
    try { await api.post(`/photos/${photo.id}/purchase/`); photos.reload() }
    catch (error) { setPurchaseError((error as Error).message) }
    finally { setPurchasingPhoto(null) }
  }

  async function purchaseAlbum(album: Album) {
    if (user && user.role !== 'fan') return
    if (!user) return nav('/login')
    setPurchasingAlbum(album.id)
    setPurchaseError('')
    try { await api.post(`/albums/${album.id}/purchase/`); albums.reload(); videos.reload(); photos.reload() }
    catch (error) { setPurchaseError((error as Error).message) }
    finally { setPurchasingAlbum(null) }
  }

  async function bookAppointment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (user?.role === 'creator') return
    if (!c) return
    if (!user) return nav('/login')
    if (!appointmentDate || !appointmentTime) return
    setAppointmentBusy(true)
    setAppointmentMessage('')
    try {
      const startsAt = new Date(`${appointmentDate}T${appointmentTime}:00-04:00`).toISOString()
      await api.post('/appointments/', { creator: c.handle, starts_at: startsAt, note: appointmentNote })
      setAppointmentMessage('Solicitud enviada. Contacta a la creadora por WhatsApp para coordinar la confirmación.')
      setAppointmentWhatsApp(c.booking_whatsapp)
    } catch (error) { setAppointmentMessage((error as Error).message) }
    finally { setAppointmentBusy(false) }
  }

  const list = videos.data?.results ?? []
  const visibleStandaloneVideos = list.filter(video => !video.album)
  const visibleStandalonePhotos = (photos.data?.results ?? []).filter(photo => !photo.album)
  const layout = c.theme.layout
  const activeMembership = memberships.data?.results.find((membership) => ['active', 'cancelled'].includes(membership.status) && Date.parse(membership.current_period_end) > Date.now())
  const gridClass =
    layout === 'classic' ? 'grid gap-6' : layout === 'grid' ? 'grid grid-cols-2 gap-4 lg:grid-cols-3' : 'grid grid-cols-2 gap-4'

  return (
    <div data-themed style={themeStyle(c.theme)} className="min-h-full bg-bg text-ink">
      <div className="relative h-44 overflow-hidden bg-cover sm:h-80" style={c.banner ? { backgroundImage: `linear-gradient(0deg, var(--bg), transparent 82%), url(${c.banner})`, backgroundPosition: `${c.banner_position_x}% ${c.banner_position_y}%`, backgroundSize: 'cover' } : { background: 'radial-gradient(ellipse at 75% 20%, color-mix(in oklab, var(--accent) 55%, transparent), transparent 42%), linear-gradient(125deg, var(--surface), var(--bg) 70%)' }}>
        <div className="absolute inset-0 bg-gradient-to-t from-bg/70 via-transparent to-black/10" />
        <Link to="/" className="absolute left-5 top-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/25 px-4 py-2 text-sm text-white backdrop-blur transition hover:bg-black/40">{'\u2190'} Explorar creadoras</Link>
      </div>
      <div className="mx-auto max-w-6xl px-5 pb-16 sm:px-8">
        <section className="relative -mt-14 flex flex-col gap-5 sm:-mt-16 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex min-w-0 items-end gap-4">
            {c.avatar ? <img src={c.avatar} alt={c.display_name} className="size-24 shrink-0 rounded-3xl border-4 border-bg bg-surface object-cover shadow-xl sm:size-28" /> : <div className="grid size-24 shrink-0 place-items-center rounded-3xl border-4 border-bg bg-accent font-display text-4xl font-bold text-on-accent shadow-xl sm:size-28">{c.display_name.slice(0, 1)}</div>}
            <div className="min-w-0 pb-1 sm:pb-2">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Perfil de creadora</p>
              <h1 className="mt-1 truncate font-display text-3xl font-bold sm:text-4xl">{c.display_name}{c.is_verified && <span className="ml-2 align-middle text-lg text-accent" title="Perfil verificado">{'\u2713'}</span>}</h1>
              <p className="mt-1 text-sm text-muted">@{c.handle}</p>
            </div>
          </div>
          {canConsume && c.tiers.length > 0 && <a href="#membership" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-accent px-5 py-3 text-sm font-bold text-on-accent shadow-lg shadow-accent/15 transition hover:brightness-110">Ver membresías <span className="ml-2" aria-hidden="true">{'\u2193'}</span></a>}
        </section>
        <div className="mt-6 flex flex-wrap gap-2">
          <span className="rounded-xl border border-line bg-surface px-4 py-2.5"><strong className="font-display text-lg">{c.view_count.toLocaleString('es')}</strong><span className="ml-2 text-xs text-muted">visitas</span></span>
          <span className="rounded-xl border border-line bg-surface px-4 py-2.5"><strong className="font-display text-lg">{photos.data?.results.length ?? 0}</strong><span className="ml-2 text-xs text-muted">fotos</span></span>
          <span className="rounded-xl border border-line bg-surface px-4 py-2.5"><strong className="font-display text-lg">{videos.data?.results.length ?? 0}</strong><span className="ml-2 text-xs text-muted">videos</span></span>
        </div>
        {c.bio && <p className="mt-5 max-w-3xl text-[15px] leading-7 text-muted">{c.bio}</p>}

        <nav aria-label="Secciones del canal" className="sticky top-0 z-20 -mx-5 mt-6 flex gap-1 overflow-x-auto border-y border-line bg-bg/95 px-5 py-2 backdrop-blur sm:-mx-8 sm:px-8">
          {isMobile ? <a href="#canal-feed" aria-current="location" className="shrink-0 rounded-xl bg-accent/10 px-4 py-2.5 text-sm font-semibold text-accent">Para ti</a> : <>
            <a href="#publicaciones" className="shrink-0 rounded-xl px-4 py-2.5 text-sm font-medium text-muted transition hover:bg-surface hover:text-ink">Videos</a>
            <a href="#fotos" className="shrink-0 rounded-xl px-4 py-2.5 text-sm font-medium text-muted transition hover:bg-surface hover:text-ink">Fotos</a>
          </>}
          {isMobile && canConsume && <a href="#canal-exclusivo" className="shrink-0 rounded-xl px-4 py-2.5 text-sm font-medium text-muted transition hover:bg-surface hover:text-ink">Exclusivo</a>}
          {canConsume && <a href="#membership" className="shrink-0 rounded-xl px-4 py-2.5 text-sm font-medium text-muted transition hover:bg-surface hover:text-ink">Planes</a>}
        </nav>

        {isMobile && <MobileChannelFeed
          handle={c.handle}
          photos={photos.data?.results ?? []}
          videos={list}
          albums={albums.data?.results ?? []}
          canConsume={canConsume}
          loading={photos.loading || videos.loading || albums.loading}
          error={photos.error ?? videos.error ?? albums.error ?? undefined}
          purchasingPhoto={purchasingPhoto}
          purchasingVideo={purchasingVideo}
          purchasingAlbum={purchasingAlbum}
          purchaseError={purchaseError}
          onPurchasePhoto={(photo) => void purchasePhoto(photo)}
          onPurchaseVideo={(video) => void purchaseVideo(video)}
          onPurchaseAlbum={(album) => void purchaseAlbum(album)}
        />}

        {canConsume && c.booking_enabled && <section className="mt-7 max-w-3xl rounded-2xl border border-line bg-surface/70 p-5 sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Agenda</p>
          <h2 className="mt-1 font-display text-2xl font-bold">Reservar una cita</h2>
          <p className="mt-2 text-sm text-muted">Elige fecha y hora (zona horaria de Santo Domingo). La solicitud queda pendiente hasta que la creadora la confirme.</p>
          <form onSubmit={(event) => void bookAppointment(event)} className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium">Fecha<input type="date" required value={appointmentDate} min={new Date().toLocaleDateString('en-CA')} max={new Date(Date.now() + 90 * 86400000).toLocaleDateString('en-CA')} onChange={(event) => setAppointmentDate(event.target.value)} className="mt-1.5 w-full rounded-lg border border-line bg-bg px-3 py-2.5" /></label>
            <label className="text-sm font-medium">Hora<input type="time" required step={1800} value={appointmentTime} onChange={(event) => setAppointmentTime(event.target.value)} className="mt-1.5 w-full rounded-lg border border-line bg-bg px-3 py-2.5" /></label>
            <label className="text-sm font-medium sm:col-span-2">Mensaje para la creadora (opcional)<textarea maxLength={500} rows={3} value={appointmentNote} onChange={(event) => setAppointmentNote(event.target.value)} className="mt-1.5 w-full rounded-lg border border-line bg-bg px-3 py-2.5" /></label>
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2"><Button type="submit" busy={appointmentBusy}>Solicitar cita</Button>{appointmentMessage && <p role="status" className="text-sm text-muted">{appointmentMessage}</p>}</div>
          </form>
          {appointmentWhatsApp && <a className="mt-3 inline-flex rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white" href={`https://wa.me/${appointmentWhatsApp}?text=${encodeURIComponent(`Hola, soy ${user?.username ?? 'un seguidor'}. Envié una solicitud de cita para el ${appointmentDate} a las ${appointmentTime} (hora de Santo Domingo).`)}`} target="_blank" rel="noreferrer">Confirmar por WhatsApp</a>}
        </section>}

        {canConsume && !isOwnProfile && <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" onClick={() => user ? setTipOpen((open) => !open) : nav('/login')} className="rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold hover:border-accent/60">Enviar propina</button>
          <button type="button" onClick={() => user ? setReportOpen((open) => !open) : nav('/login')} className="rounded-xl px-4 py-2.5 text-sm text-muted underline underline-offset-4 hover:text-ink">Reportar perfil</button>
        </div>}
        {canConsume && !isOwnProfile && tipOpen && <form onSubmit={(event) => void sendTip(event)} className="mt-4 flex max-w-xl flex-wrap items-end gap-3 rounded-2xl border border-line bg-surface p-4">
          <label className="min-w-32 flex-1 text-sm font-medium"><span className="inline-flex items-center gap-1.5">Propina <CurrencyMark className="size-4" /></span><input name="amount" type="number" min="1" max="1000000" defaultValue="100" required className="mt-1.5 w-full rounded-lg border border-line bg-bg px-3 py-2.5" /></label>
          <Button type="submit" busy={tipBusy}>Enviar</Button>
          <Link to="/wallet" className="text-sm text-accent underline">Ver saldo</Link>
          {tipMessage && <p role="status" className="w-full text-sm text-muted">{tipMessage}</p>}
        </form>}
        {canConsume && !isOwnProfile && reportOpen && <form onSubmit={(event) => void reportCreator(event)} className="mt-4 max-w-xl space-y-3 rounded-2xl border border-line bg-surface p-4">
          <p className="font-semibold">Reportar este perfil</p>
          <label className="block text-sm font-medium">Motivo<select name="reason" required className="mt-1.5 w-full rounded-lg border border-line bg-bg px-3 py-2.5"><option value="">Selecciona un motivo</option><option value="fraud">Fraude o suplantación</option><option value="underage">Posible menor de edad</option><option value="abuse">Acoso o abuso</option><option value="illegal">Contenido ilegal</option><option value="other">Otro</option></select></label>
          <label className="block text-sm font-medium">Detalles<textarea name="details" maxLength={1000} rows={3} className="mt-1.5 w-full resize-y rounded-lg border border-line bg-bg px-3 py-2.5" placeholder="Cuéntanos qué ocurrió (opcional)" /></label>
          <Button type="submit" busy={reportBusy}>Enviar reporte</Button>
          {reportMessage && <p role="status" className="text-sm text-muted">{reportMessage}</p>}
        </form>}

        {canConsume && user && memberships.loading && <section id="membership" className="mt-9 scroll-mt-6"><Skeleton className="h-32 rounded-2xl" /></section>}
        {canConsume && user && !memberships.loading && memberships.error && <section id="membership" className="mt-9 scroll-mt-6 rounded-2xl border border-line bg-surface/70 p-5 sm:p-6"><ErrorNote message="No pudimos comprobar tu membresía." /><button type="button" onClick={memberships.reload} className="mt-3 text-sm font-semibold text-accent underline">Intentar de nuevo</button></section>}
        {canConsume && activeMembership && <section id="membership" className="mt-9 scroll-mt-6 rounded-2xl border border-accent/30 bg-accent/5 p-5 sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Membresía activa</p>
          <h2 className="mt-1 font-display text-2xl font-bold">Ya tienes acceso a este canal</h2>
          <p className="mt-2 text-sm text-muted">Plan {activeMembership.tier_name} · {activeMembership.status === 'cancelled' ? 'Cancelaste la renovación; mantienes acceso' : 'Acceso vigente'} hasta {formatDate(activeMembership.current_period_end)}.</p>
          <Link to="/memberships" className="mt-4 inline-flex text-sm font-semibold text-accent underline underline-offset-4">Ver mis membresías</Link>
        </section>}
        {canConsume && (!user || (!memberships.loading && !memberships.error && !activeMembership)) && <section id="membership" className="mt-9 scroll-mt-6 rounded-2xl border border-line bg-surface/70 p-5 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Acceso exclusivo</p><h2 className="mt-1 font-display text-2xl font-bold">Elige tu membresia</h2></div>
            <span className="text-xs text-muted">Elige el periodo de acceso</span>
          </div>
          {c.tiers.length === 0 && <p className="mt-2 text-sm text-muted">Esta creadora aun no define sus planes.</p>}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {c.tiers.map((t) => (
              <div key={t.id} className="flex flex-col rounded-xl border border-line bg-bg/50 p-4 transition hover:border-accent/50">
                <p className="font-semibold">{t.name}</p>
                {t.description && <p className="mt-1 min-h-10 text-sm leading-5 text-muted">{t.description}</p>}
                <div className="mt-4 flex items-center gap-1"><CurrencyMark className="size-6" /><span className="font-display text-2xl font-bold">{formatCredits(t.price_credits)}</span><span className="text-xs text-muted">/ {t.duration_days / 30} {t.duration_days === 30 ? 'mes' : 'meses'}</span></div>
                <Button className="mt-4" busy={busyTier === t.id} onClick={() => subscribe(t)}>Unirme a la comunidad</Button>
              </div>
            ))}
          </div>
          {msg && (
            <p role="status" className={`mt-3 text-sm ${msg.ok ? '' : 'text-accent'}`}>
              {msg.text} {msg.needsCredits && <Link to="/wallet" className="underline">Ir al monedero</Link>}
            </p>
          )}
          {purchaseError && <p role="alert" className="mt-3 text-sm text-accent">{purchaseError} <Link to="/wallet" className="underline">Recargar saldo</Link></p>}
        </section>}

        {isOwnProfile && <section className="mt-9 rounded-2xl border border-accent/25 bg-accent/5 p-5 sm:p-6"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Herramientas de creadora</p><h2 className="mt-1 font-display text-xl font-bold">Tu canal y tus planes</h2><p className="mt-2 text-sm text-muted">Administra tus membresías, publicaciones, portada y estadísticas desde Mi estudio.</p><Link to="/studio" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-on-accent">Abrir Mi estudio</Link></section>}

        {!isMobile && featured.data && featured.data.length > 0 && (
          <section className="mt-10">
            <h2 className="font-display text-xl font-bold">Destacados de la semana</h2>
            <div className="mt-3 flex gap-4 overflow-x-auto pb-2">
              {featured.data.map((v) => (
                <div key={v.id} className="w-64 shrink-0"><VideoTile video={v} onPurchase={canConsume ? (video) => void purchaseVideo(video) : undefined} purchasing={purchasingVideo === v.id} /></div>
              ))}
            </div>
          </section>
        )}

        {!isMobile && !!albums.data?.results.length && <section className="mt-10 space-y-4">
          <div><p className="text-sm text-muted">Colecciones mixtas</p><h2 className="font-display text-xl font-bold">Álbumes</h2></div>
          {albums.data.results.map(album => {
            const albumVideos = list.filter(video => video.album === album.id)
            const albumPhotos = (photos.data?.results ?? []).filter(photo => photo.album === album.id)
            return <article key={album.id} className="overflow-hidden rounded-2xl border border-line bg-surface p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-display text-lg font-bold">{album.title}</h3>{album.description && <p className="mt-1 max-w-2xl text-sm text-muted">{album.description}</p>}<p className="mt-2 text-xs text-muted">{album.photo_count} fotos · {album.video_count} videos</p></div>
                {album.locked && <div className="flex flex-wrap items-center gap-2"><span className="inline-flex items-center gap-1.5 rounded-full bg-bg px-3 py-1.5 text-xs text-muted">{album.visibility === 'pay_per_view' ? <>Álbum · <CurrencyMark className="size-4" />{formatCredits(album.price_credits)}</> : 'Solo miembros'}</span>{canConsume && album.visibility === 'pay_per_view' && <Button busy={purchasingAlbum === album.id} onClick={() => void purchaseAlbum(album)}>Desbloquear álbum</Button>}</div>}
              </div>
              {!album.locked && <div className="mt-4 space-y-5">{albumPhotos.length > 0 && <PhotoGallery photos={albumPhotos} handle={c.handle} />}{albumVideos.length > 0 && <div className={gridClass}>{albumVideos.map((video, i) => <div id={`video-${video.id}`} key={video.id}><VideoTile video={video} large={layout !== 'grid' && i === 0} /></div>)}</div>}</div>}
            </article>
          })}
        </section>}

        {!isMobile && <section id="fotos" className="mt-10 scroll-mt-20">
          <div className="flex items-end justify-between gap-3">
            <div><p className="text-sm text-muted">Galería</p><h2 className="font-display text-xl font-bold">Fotos</h2><p className="mt-1 text-xs text-muted">Toca una foto para verla grande; desliza hacia arriba para seguir explorando.</p></div>
            {photos.data?.results.length ? <span className="text-xs text-muted">{photos.data.results.length} publicaciones</span> : null}
          </div>
          {photos.loading && <Skeleton className="mt-3 h-40" />}
          {!photos.loading && photos.data?.results.length === 0 && <p className="mt-2 text-sm text-muted">Todavia no hay fotos publicadas.</p>}
          {visibleStandalonePhotos.length > 0 && <PhotoGallery photos={visibleStandalonePhotos} handle={c.handle} onPurchase={canConsume ? (photo) => void purchasePhoto(photo) : undefined} purchasingPhoto={purchasingPhoto} />}
        </section>}

        {!isMobile && <section id="publicaciones" className="mt-10 scroll-mt-20">
          <h2 className="font-display text-xl font-bold">Videos</h2>
          {videos.loading && <Skeleton className="mt-3 h-40" />}
          {!videos.loading && visibleStandaloneVideos.length === 0 && <p className="mt-2 text-sm text-muted">Todavía no hay videos.</p>}
          <div className={`mt-3 ${gridClass}`}>
            {visibleStandaloneVideos.map((v, i) => (
              <div id={`video-${v.id}`} key={v.id} className={layout === 'magazine' && i === 0 ? 'col-span-2' : ''}>
                <VideoTile video={v} large={layout !== 'grid' && (layout === 'classic' || i === 0)} onPurchase={canConsume ? (video) => void purchaseVideo(video) : undefined} purchasing={purchasingVideo === v.id} />
              </div>
            ))}
          </div>
        </section>}
      </div>
    </div>
  )
}
