import { useEffect, useRef, useState } from 'react'
import type { Video } from '../../services/types'
import { api } from '../../services/api'
import { CurrencyMark } from '../../components/ui/CurrencyMark'
import { formatCredits } from '../../utils/format'
import { ContentComments } from './ContentComments'
import { ContentReactions } from './ContentReactions'
import { ContentWatermark } from './ContentWatermark'

export function VideoTile({ video, large = false, onPurchase, purchasing = false }: { video: Video; large?: boolean; onPurchase?: (video: Video) => void; purchasing?: boolean }) {
  const [viewCount, setViewCount] = useState(video.view_count)
  const recorded = useRef(false)
  useEffect(() => {
    setViewCount(video.view_count)
    recorded.current = false
  }, [video.id, video.view_count])
  async function recordView() {
    if (recorded.current) return
    recorded.current = true
    try {
      const result = await api.post<{ view_count: number }>(`/videos/${video.id}/view/`)
      setViewCount(result.view_count)
    } catch { recorded.current = false }
  }
  const previewBackground = [
    'linear-gradient(135deg, #6D3D67, #E7A86E)',
    'linear-gradient(135deg, #205B57, #9AD6A6)',
    'linear-gradient(135deg, #343E70, #B7A0FF)',
  ][video.id % 3]
  return (
    <article className="min-w-0">
      <div className={`relative overflow-hidden rounded-xl bg-surface ${large ? 'aspect-[16/9]' : 'aspect-video'}`}>
        {!video.is_published && <span className="absolute left-3 top-3 z-10 rounded-full border border-white/20 bg-black/70 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white">Borrador privado</span>}
        {video.locked ? (
          <div className="relative flex h-full flex-col items-start justify-end gap-2 bg-cover bg-center p-3" style={video.thumbnail ? { backgroundImage: `linear-gradient(0deg,#100b18dd,transparent 75%),url(${video.thumbnail})` } : { background: previewBackground }}>
            <span className="rounded-md bg-bg/85 px-2 py-1 text-xs font-medium backdrop-blur">
              {video.visibility === 'pay_per_view' ? 'Compra única' : 'Solo suscriptores'}
            </span>
            {video.visibility === 'pay_per_view' && onPurchase && <button type="button" disabled={purchasing} onClick={() => onPurchase(video)} className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs font-bold text-on-accent disabled:opacity-60"><CurrencyMark className="size-4" />{purchasing ? 'Procesando…' : `Desbloquear · ${formatCredits(video.price_credits)}`}</button>}
          </div>
        ) : video.file ? (
          <video
            controls
            controlsList="nodownload noplaybackrate noremoteplayback"
            disablePictureInPicture
            disableRemotePlayback
            onContextMenu={(event) => event.preventDefault()}
            onDragStart={(event) => event.preventDefault()}
            onPlay={() => void recordView()}
            preload="metadata"
            poster={video.thumbnail ?? undefined}
            src={video.file ?? undefined}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-white" style={{ background: previewBackground }}>
            <span aria-hidden="true" className="grid size-12 place-items-center rounded-full border border-white/60 bg-black/15 text-xl">?</span>
            <span className="rounded-full bg-black/25 px-3 py-1 text-xs font-medium backdrop-blur">Vista previa demo</span>
          </div>
        )}
        {!video.locked && (video.visibility !== 'public' || video.album !== null) && <ContentWatermark />}
      </div>
      <div className="mt-2 flex min-w-0 items-center justify-between gap-2"><h4 className={`truncate font-medium ${large ? 'text-lg' : 'text-sm'}`}>{video.title}</h4><span className="shrink-0 text-xs text-muted">{viewCount.toLocaleString('es')} vistas</span></div>
      {video.description && <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted">{video.description}</p>}
      {!video.locked && <div className="mt-3 rounded-xl border border-line bg-surface"><ContentReactions kind="video" id={video.id} creator={video.creator} initial={video} /><ContentComments kind="video" id={video.id} /></div>}
    </article>
  )
}
