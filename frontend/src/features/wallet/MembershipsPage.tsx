import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { EmptyState, ErrorNote, Skeleton } from '../../components/ui/EmptyState'
import { useAuth } from '../../context/AuthContext'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../services/api'
import type { Paginated, SubscriptionRecord } from '../../services/types'
import { formatDate } from '../../utils/format'

interface PendingRequest {
  id: number
  creator: string
  creator_name: string
  tier_name: string
  status: 'pending' | 'approved' | 'rejected'
  created_at: string
}

export function MembershipsPage() {
  const { user } = useAuth()
  const { data, error, loading, reload } = useAsync(() => api.get<Paginated<SubscriptionRecord>>('/subscriptions/'), [user?.id])
  const requests = useAsync(() => api.get<PendingRequest[]>('/subscriptions/pending/'), [user?.id])
  const [busy, setBusy] = useState<number | null>(null)
  const [actionError, setActionError] = useState('')
  if (!user) return <Navigate to="/login" replace />
  if (user.role === 'creator') return <Navigate to="/studio" replace />
  if (user.role === 'admin') return <Navigate to="/admin/memberships" replace />

  async function cancel(id: number) {
    setBusy(id)
    setActionError('')
    try { await api.post(`/subscriptions/${id}/cancel/`); reload() }
    catch (e) { setActionError((e as Error).message) }
    finally { setBusy(null) }
  }

  return (
    <div className="mx-auto max-w-4xl p-5 sm:p-8 lg:p-10">
      <p className="text-sm font-semibold text-accent">Tu comunidad</p><h1 className="mt-1 font-display text-3xl font-bold sm:text-4xl">Mis membresias</h1>
      <p className="mt-2 text-sm text-muted">Administra tus accesos a contenido exclusivo.</p>
      {loading && <Skeleton className="mt-6 h-36 rounded-2xl" />}
      {error && <div className="mt-5"><ErrorNote message={error} /></div>}
      {actionError && <div className="mt-5"><ErrorNote message={actionError} /></div>}
      {requests.data && requests.data.length > 0 && <section className="mt-6"><h2 className="font-display text-xl font-bold">Solicitudes de acceso</h2><div className="mt-3 space-y-2">{requests.data.filter((request) => request.status !== 'approved').map((request) => <article key={request.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4"><div><p className="font-semibold">{request.creator_name} · {request.tier_name}</p><p className="mt-1 text-xs text-muted">Enviada {formatDate(request.created_at)}</p></div><span className={`rounded-full px-3 py-1 text-xs ${request.status === 'pending' ? 'bg-amber-400/10 text-amber-300' : 'bg-bg text-muted'}`}>{request.status === 'pending' ? 'Esperando confirmación de transferencia' : 'Solicitud rechazada'}</span></article>)}</div></section>}
      {data && data.results.length === 0 && <div className="mt-6"><EmptyState title="Aun no tienes membresias">Explora creadoras y encuentra contenido para ti.<div className="mt-3"><Link to="/" className="font-semibold text-accent underline">Descubrir creadoras</Link></div></EmptyState></div>}
      {data && data.results.length > 0 && <div className="mt-6 space-y-3">{data.results.map((subscription) => (
        <article key={subscription.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-4 sm:p-5">
          <div className="min-w-0"><Link to={`/c/${subscription.creator}`} className="font-display text-lg font-bold hover:text-accent">@{subscription.creator}<span aria-hidden="true"> ↗</span></Link><p className="mt-1 text-sm text-muted">{subscription.tier_name} · Inicio {formatDate(subscription.started_at)}</p><p className="mt-1 text-xs text-muted">{subscription.status === 'active' ? `Acceso hasta ${formatDate(subscription.current_period_end)}` : subscription.status === 'expired' ? `Venció ${formatDate(subscription.current_period_end)}` : `Cancelada; acceso hasta ${formatDate(subscription.current_period_end)}`}</p></div>
          <div className="flex items-center gap-3"><span className={`rounded-full px-3 py-1 text-xs ${subscription.status === 'active' ? 'bg-emerald-400/10 text-emerald-400' : 'bg-bg text-muted'}`}>{subscription.status === 'active' ? 'Activa' : subscription.status === 'expired' ? 'Vencida' : 'Cancelada'}</span>{subscription.status === 'active' && <Button variant="quiet" busy={busy === subscription.id} onClick={() => void cancel(subscription.id)}>Cancelar</Button>}</div>
        </article>
      ))}</div>}
      <p className="mt-6 text-xs text-muted">Las membresías se cobran desde tu saldo. <Link to="/wallet" className="text-accent underline">Ir al monedero</Link></p>
    </div>
  )
}

