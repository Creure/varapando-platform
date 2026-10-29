import { useEffect, useState } from 'react'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../services/api'
import type { Advertisement, Paginated } from '../../services/types'

export function AdCarousel() {
  const { data } = useAsync(() => api.get<Paginated<Advertisement>>('/advertisements/'), [])
  const ads = data?.results ?? []
  const [active, setActive] = useState(0)

  useEffect(() => {
    if (ads.length < 2) return
    const timer = window.setInterval(() => setActive((current) => (current + 1) % ads.length), 9000)
    return () => window.clearInterval(timer)
  }, [ads.length])

  useEffect(() => { if (active >= ads.length) setActive(0) }, [active, ads.length])

  if (!ads.length) {
    return (
      <aside aria-label="Espacio publicitario" className="mx-auto max-w-6xl px-5 pt-6 sm:px-8">
        <div className="flex min-h-24 items-center justify-between gap-4 overflow-hidden rounded-2xl border border-dashed border-line bg-surface/40 px-5 py-4 sm:px-7">
          <div><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">Publicidad</p><p className="mt-1 font-display text-lg font-semibold">Espacio para anuncios</p><p className="mt-1 text-xs text-muted">Los anuncios activos de imagen y video se reproducen aqui en bucle.</p></div>
          <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-xl border border-line text-xl text-muted">✦</span>
        </div>
      </aside>
    )
  }

  const ad = ads[active]
  const content = (
    <div className="relative aspect-[16/6] min-h-32 overflow-hidden rounded-2xl bg-surface sm:aspect-[16/4.5] sm:min-h-48">
      {ad.media_type === 'video' ? (
        <video key={ad.id} src={ad.media_url} autoPlay muted loop playsInline className="absolute inset-0 size-full object-cover" aria-label={ad.title} />
      ) : (
        <img key={ad.id} src={ad.media_url} alt={ad.title} className="absolute inset-0 size-full object-cover" />
      )}
      <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/30 to-transparent" />
      <div className="absolute inset-0 flex flex-col items-start justify-end p-5 text-white sm:p-8">
        <span className="rounded-full border border-white/25 bg-black/20 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] backdrop-blur">Publicidad</span>
        <h2 className="mt-3 max-w-xl font-display text-xl font-bold sm:text-3xl">{ad.title}</h2>
        {ad.target_url && <span className="mt-3 text-sm font-semibold">Descubrir <span aria-hidden="true">→</span></span>}
      </div>
    </div>
  )

  return (
    <section aria-label="Anuncios" className="mx-auto max-w-6xl px-5 pt-6 sm:px-8">
      <div className="relative">
        {ad.target_url ? <a href={ad.target_url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-2xl focus-visible:outline-accent">{content}</a> : content}
        {ads.length > 1 && <div className="absolute bottom-4 right-4 flex items-center gap-2 rounded-full bg-black/35 px-2.5 py-1.5 backdrop-blur sm:bottom-6 sm:right-6">
          <button aria-label="Anuncio anterior" onClick={() => setActive((current) => (current - 1 + ads.length) % ads.length)} className="grid size-7 place-items-center rounded-full text-white hover:bg-white/15">‹</button>
          <span className="min-w-8 text-center text-[11px] tabular-nums text-white">{active + 1}/{ads.length}</span>
          <button aria-label="Anuncio siguiente" onClick={() => setActive((current) => (current + 1) % ads.length)} className="grid size-7 place-items-center rounded-full text-white hover:bg-white/15">›</button>
        </div>}
      </div>
    </section>
  )
}

