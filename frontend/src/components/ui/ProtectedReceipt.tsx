import { useEffect, useState } from 'react'
import { getToken } from '../../services/api'

export function ProtectedReceipt({ src, alt = 'Comprobante de transferencia' }: { src: string; alt?: string }) {
  const [imageUrl, setImageUrl] = useState('')
  const [error, setError] = useState(false)
  useEffect(() => {
    let objectUrl = ''
    let active = true
    const token = getToken()
    fetch(src, { headers: token ? { Authorization: `Token ${token}` } : {} })
      .then((response) => { if (!response.ok) throw new Error('No se pudo cargar el comprobante.'); return response.blob() })
      .then((blob) => { objectUrl = URL.createObjectURL(blob); if (active) setImageUrl(objectUrl) })
      .catch(() => { if (active) setError(true) })
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [src])
  if (error) return <p className="text-xs text-accent">No se pudo cargar el comprobante.</p>
  if (!imageUrl) return <p className="text-xs text-muted">Cargando comprobante…</p>
  return <img src={imageUrl} alt={alt} className="max-h-96 max-w-full rounded-xl border border-line object-contain" />
}
