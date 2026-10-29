export function UploadProgress({ progress, kind }: { progress: number | null; kind: 'foto' | 'video' }) {
  if (progress === null) return null
  const processing = progress >= 100
  return <div className="rounded-xl border border-line bg-bg p-3" role="status" aria-live="polite">
    <div className="mb-2 flex items-center justify-between gap-3 text-sm">
      <span>{processing ? `Archivo enviado; procesando ${kind}…` : `Subiendo ${kind}…`}</span>
      <span className="shrink-0 tabular-nums text-muted">{progress}%</span>
    </div>
    <div className="h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-label={`Progreso de carga del ${kind}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
      <div className="h-full rounded-full bg-accent transition-[width] duration-200" style={{ width: `${progress}%` }} />
    </div>
  </div>
}
