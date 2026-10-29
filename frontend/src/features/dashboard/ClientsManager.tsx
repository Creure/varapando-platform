import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { EmptyState, ErrorNote, Skeleton } from '../../components/ui/EmptyState'
import { api } from '../../services/api'
import { useAsync } from '../../hooks/useAsync'
import { formatDate } from '../../utils/format'

interface Client {
  id: number
  username: string
  tier_name: string
  status: 'active' | 'cancelled' | 'expired'
  started_at: string
  current_period_end: string
}

interface LegacyRequest {
  id: number
  username: string
  tier_name: string
  status: 'pending' | 'approved' | 'rejected'
  transfer_reference: string
  created_at: string
}

export function ClientsManager() {
  const clients = useAsync(() => api.get<Client[]>('/subscriptions/clients/'), [])
  const legacyRequests = useAsync(() => api.get<LegacyRequest[]>('/subscriptions/requests/'), [])
  const [busy, setBusy] = useState<number | null>(null)
  const [error, setError] = useState('')

  async function decide(request: LegacyRequest, decision: 'approve' | 'reject') {
    setBusy(request.id)
    setError('')
    try {
      await api.post(`/subscription-requests/${request.id}/decision/`, { decision })
      legacyRequests.reload()
      clients.reload()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(null)
    }
  }

  return <div className="space-y-8">
    <section>
      <h2 className="font-display text-2xl font-bold">Clientes y vencimientos</h2>
      <p className="mt-1 text-sm text-muted">Consulta el plan y la fecha de vencimiento de cada cliente.</p>
      {clients.loading && <Skeleton className="mt-4 h-28" />}
      {clients.error && <div className="mt-4"><ErrorNote message={clients.error} /></div>}
      {clients.data?.length === 0 && <div className="mt-4"><EmptyState title="Aún no tienes clientes">Los accesos activos y anteriores aparecerán aquí.</EmptyState></div>}
      {clients.data && clients.data.length > 0 && <div className="mt-4 overflow-hidden rounded-2xl border border-line">{clients.data.map(client => <article key={client.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface p-4 last:border-0"><div><p className="font-semibold">{client.username}</p><p className="mt-1 text-sm text-muted">{client.tier_name} · Desde {formatDate(client.started_at)}</p></div><div className="text-right"><span className={`rounded-full px-2.5 py-1 text-xs ${client.status === 'active' ? 'bg-emerald-400/10 text-emerald-400' : 'bg-bg text-muted'}`}>{client.status === 'active' ? 'Activa' : client.status === 'expired' ? 'Caducada' : 'Cancelada'}</span><p className="mt-2 text-xs text-muted">{client.status === 'cancelled' && Date.parse(client.current_period_end) > Date.now() ? 'Acceso hasta' : client.status === 'active' ? 'Caduca' : 'Terminó'} {formatDate(client.current_period_end)}</p></div></article>)}</div>}
    </section>

    {legacyRequests.data?.some(request => request.status === 'pending') && <section>
      <h2 className="font-display text-xl font-bold">Solicitudes anteriores</h2>
      <p className="mt-1 text-sm text-muted">Pendientes creadas antes de quitar las invitaciones.</p>
      {error && <div className="mt-3"><ErrorNote message={error} /></div>}
      {legacyRequests.data.filter(request => request.status === 'pending').map(request => <article key={request.id} className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4"><div><p className="font-semibold">{request.username} · {request.tier_name}</p><p className="mt-1 text-xs text-muted">Referencia: {request.transfer_reference || 'No proporcionada'}</p></div><div className="flex gap-2"><Button busy={busy === request.id} onClick={() => void decide(request, 'approve')}>Activar acceso</Button><Button variant="quiet" disabled={busy === request.id} onClick={() => void decide(request, 'reject')}>Rechazar</Button></div></article>)}
    </section>}
  </div>
}
