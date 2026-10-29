import { useEffect, useState } from 'react'
import { getToken } from '../../services/api'

export function ProtectedReceipt({ src, alt = 'Comprobante de transferencia' }: { src: string; alt?: string }) {
  const [visible, setVisible] = useState(false)
  const [imageUrl, setImageUrl] = useState('')
  const [error, setError] = useState(false)
  useEffect(() => {
    if (!visible) return
    let objectUrl = ''
    let active = true
    const token = getToken()
    fetch(src, { headers: token ? { Authorization: `Token ${token}` } : {} })
      .then((response) => { if (!response.ok) throw new Error('No se pudo cargar el comprobante.'); return response.blob() })
      .then((blob) => { objectUrl = URL.createObjectURL(blob); if (active) setImageUrl(objectUrl) })
      .catch(() => { if (active) setError(true) })
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [src, visible])
  if (!visible) return <button type="button" onClick={() => setVisible(true)} className="rounded-lg border border-line px-3 py-2 text-sm font-semibold text-accent transition hover:bg-surface">Mostrar comprobante</button>
  const hide = () => { setVisible(false); setImageUrl(''); setError(false) }
  if (error) return <div className="space-y-2"><p className="text-xs text-accent">No se pudo cargar el comprobante.</p><button type="button" onClick={hide} className="text-sm text-muted underline">Ocultar</button></div>
  if (!imageUrl) return <div className="space-y-2"><p className="text-xs text-muted">Cargando comprobante…</p><button type="button" onClick={hide} className="text-sm text-muted underline">Ocultar</button></div>
  return <div className="space-y-2"><img src={imageUrl} alt={alt} className="max-h-96 max-w-full rounded-xl border border-line object-contain" /><button type="button" onClick={hide} className="block text-sm text-muted underline">Ocultar comprobante</button></div>
}
