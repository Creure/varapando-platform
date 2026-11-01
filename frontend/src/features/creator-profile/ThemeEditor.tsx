import { useEffect, useState, type ChangeEvent, type Dispatch, type SetStateAction } from 'react'
import { Button } from '../../components/ui/Button'
import { ErrorNote } from '../../components/ui/EmptyState'
import { api } from '../../services/api'
import type { Creator } from '../../services/types'
import { DEFAULT_THEME, PRESETS, themeStyle, type CreatorTheme, type FontChoice, type Layout } from '../../theme/theme'
import { formatCredits } from '../../utils/format'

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
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [bannerFile, setBannerFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(creator.avatar)
  const [bannerPreview, setBannerPreview] = useState<string | null>(creator.banner)
  const [bannerPositionX, setBannerPositionX] = useState(creator.banner_position_x ?? 50)
  const [bannerPositionY, setBannerPositionY] = useState(creator.banner_position_y ?? 35)
  const [imageError, setImageError] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const set = <K extends keyof CreatorTheme>(k: K, v: CreatorTheme[K]) => setTheme((t) => ({ ...t, [k]: v }))
  const mainTier = creator.tiers[0]

  useEffect(() => {
    if (!avatarFile) { setAvatarPreview(creator.avatar); return }
    const url = URL.createObjectURL(avatarFile)
    setAvatarPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [avatarFile, creator.avatar])

  useEffect(() => {
    if (!bannerFile) { setBannerPreview(creator.banner); return }
    const url = URL.createObjectURL(bannerFile)
    setBannerPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [bannerFile, creator.banner])

  function chooseImage(event: ChangeEvent<HTMLInputElement>, update: Dispatch<SetStateAction<File | null>>) {
    const file = event.target.files?.[0] ?? null
    setImageError('')
    if (file && !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setImageError('Elige una imagen JPG, PNG o WebP.')
      event.target.value = ''
      return
    }
    if (file && file.size > 10 * 1024 * 1024) {
      setImageError('La imagen no puede superar 10 MB.')
      event.target.value = ''
      return
    }
    update(file)
  }

  async function save() {
    setBusy(true)
    setMsg(null)
    try {
      await api.patch(`/creators/${creator.handle}/`, {
        theme, display_name: display, bio,
        banner_position_x: bannerPositionX,
        banner_position_y: bannerPositionY,
      })
      if (avatarFile || bannerFile) {
        const images = new FormData()
        if (avatarFile) images.set('avatar', avatarFile)
        if (bannerFile) images.set('banner', bannerFile)
        await api.upload(`/creators/${creator.handle}/`, images, () => {}, 'PATCH')
        setAvatarFile(null)
        setBannerFile(null)
      }
      setMsg({ ok: true, text: 'Personalización guardada.' })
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

        <section className="space-y-4 rounded-2xl border border-line bg-surface/50 p-4 sm:p-5">
          <div><h3 className="font-display text-lg font-bold">Portada y foto del canal</h3><p className="mt-1 text-sm text-muted">Personaliza la cabecera de tu perfil y la imagen que aparece en Descubrir.</p></div>
          <label className="block text-sm font-medium">Foto de portada
            <div className="relative mt-1.5 aspect-[3/1] overflow-hidden rounded-xl border border-line bg-bg">
              {bannerPreview ? <img src={bannerPreview} alt="Vista previa de la portada" style={{ objectPosition: `${bannerPositionX}% ${bannerPositionY}%` }} className="size-full object-cover" /> : <div className="grid size-full place-items-center bg-gradient-to-r from-accent/30 via-surface to-bg text-sm text-muted">Elige una imagen para la portada</div>}
            </div>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => chooseImage(event, setBannerFile)} className="mt-2 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-bg file:px-3 file:py-2 file:font-semibold" />
            <span className="mt-1 block text-xs text-muted">JPG, PNG o WebP · máximo 10 MB. Se muestra en tu perfil y en las tarjetas de Descubrir.</span>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-medium text-muted">Encuadre horizontal · {bannerPositionX}%<input aria-label="Encuadre horizontal de portada" type="range" min="0" max="100" value={bannerPositionX} onChange={(event) => setBannerPositionX(Number(event.target.value))} className="mt-2 block w-full accent-[var(--accent)]" /></label>
              <label className="block text-xs font-medium text-muted">Encuadre vertical · {bannerPositionY}%<input aria-label="Encuadre vertical de portada" type="range" min="0" max="100" value={bannerPositionY} onChange={(event) => setBannerPositionY(Number(event.target.value))} className="mt-2 block w-full accent-[var(--accent)]" /></label>
            </div>
            <span className="mt-2 block text-xs text-muted">Ajusta el recorte en la vista previa y guarda los cambios.</span>
          </label>
          <label className="flex flex-wrap items-center gap-4 text-sm font-medium">Foto del canal
            <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-bg text-xl font-bold text-accent">{avatarPreview ? <img src={avatarPreview} alt="Vista previa de la foto del canal" className="size-full object-cover" /> : display.slice(0, 1).toUpperCase()}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => chooseImage(event, setAvatarFile)} className="min-w-0 flex-1 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-bg file:px-3 file:py-2 file:font-semibold" />
          </label>
          <p className="text-xs text-muted">JPG, PNG o WebP · máximo 10 MB.</p>
          {imageError && <ErrorNote message={imageError} />}
        </section>

        {msg && (msg.ok ? <p role="status" className="text-sm">{msg.text}</p> : <ErrorNote message={msg.text} />)}
        <Button onClick={save} busy={busy}>Guardar cambios</Button>
      </div>

      {/* Vista previa en vivo: es el mismo estilo que verán tus fans. */}
      <div data-themed style={themeStyle(theme)} className="self-start overflow-hidden rounded-3xl border border-line bg-bg text-ink shadow-xl shadow-black/10">
        <div className="relative h-32 overflow-hidden bg-cover bg-center sm:h-40" style={bannerPreview ? { backgroundImage: `linear-gradient(0deg, var(--bg), transparent 78%), url(${bannerPreview})`, backgroundPosition: `${bannerPositionX}% ${bannerPositionY}%`, backgroundSize: 'cover' } : { background: 'linear-gradient(120deg, var(--accent), var(--surface) 70%)' }}>
          <span className="absolute right-3 top-3 rounded-full border border-white/20 bg-black/45 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur">Vista previa del canal</span>
        </div>
        <div className="p-4 sm:p-5">
          <div className="-mt-12 grid size-16 place-items-center overflow-hidden rounded-full border-4 border-bg bg-accent font-display text-2xl font-bold text-on-accent">
            {avatarPreview ? <img src={avatarPreview} alt="Vista previa del canal" className="size-full object-cover" /> : display.slice(0, 1) || '?'}
          </div>
          <h4 className="mt-3 font-display text-2xl font-bold">{display || 'Tu nombre'}</h4>
          <p className="mt-1 line-clamp-3 text-sm leading-6 text-muted">{bio || 'Tu descripción aparecerá aquí.'}</p>
          <div className="mt-4 rounded-2xl border border-line bg-surface p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Plan principal</p>
            <div className="mt-2 flex items-center justify-between gap-3"><div className="min-w-0"><p className="truncate font-semibold">{mainTier?.name ?? 'Membresía'}</p>{mainTier && <p className="mt-0.5 text-sm text-muted">{formatCredits(mainTier.price_credits)} / {mainTier.duration_days === 30 ? 'mes' : `${mainTier.duration_days / 30} meses`}</p>}</div><span className="shrink-0 rounded-xl bg-accent px-3 py-2 text-sm font-semibold text-on-accent">Suscribirme</span></div>
          </div>
          <div className={`mt-4 gap-3 ${theme.layout === 'classic' ? 'grid' : 'grid grid-cols-2'}`}>
            {[0, 1, 2, 3].slice(0, theme.layout === 'classic' ? 2 : 4).map((i) => (
              <div key={i} className={`relative aspect-video overflow-hidden rounded-xl border border-line ${theme.layout === 'magazine' && i === 0 ? 'col-span-2' : ''}`} style={{ background: `radial-gradient(ellipse at ${35 + i * 10}% ${25 + i * 8}%, color-mix(in srgb, var(--accent) 48%, transparent), transparent 55%), linear-gradient(135deg, var(--surface), var(--bg))` }}>
                <span className="absolute left-2 top-2 rounded-full bg-bg/75 px-2 py-1 text-[10px] font-medium text-ink">{i % 2 === 0 ? 'Foto exclusiva' : 'Video'}</span>
                {i % 2 === 1 && <span className="absolute inset-0 m-auto grid size-9 place-items-center rounded-full border border-white/50 bg-black/25 text-sm text-white">▶</span>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
