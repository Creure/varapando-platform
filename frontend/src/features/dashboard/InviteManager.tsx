import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { EmptyState, ErrorNote, Skeleton } from '../../components/ui/EmptyState'
import { api } from '../../services/api'
import { useAsync } from '../../hooks/useAsync'
import type { Creator } from '../../services/types'
import { formatDate } from '../../utils/format'

interface Client {
  id: number
  username: string
  tier_name: string
  status: 'active' | 'cancelled' | 'expired'
  started_at: string
  current_period_end: string
}
interface InviteRequest {
  id: number
  username: string
  tier_name: string
  status: 'pending' | 'approved' | 'rejected'
  transfer_reference: string
  created_at: string
  current_period_end: string | null
}
interface Invite {
  id: number
  token: string
  tier_name: string
  duration_days: number
  used: boolean
  used_by: string | null
  request_status: InviteRequest['status'] | null
  current_period_end: string | null
  created_at: string
}

export function InviteManager({ creator }: { creator: Creator }) {
  const clients = useAsync(() => api.get<Client[]>('/subscriptions/clients/'), [creator.handle])
  const invites = useAsync(() => api.get<Invite[]>('/subscriptions/invites/'), [creator.handle])
  const requests = useAsync(() => api.get<InviteRequest[]>('/subscriptions/requests/'), [creator.handle])
  const [tier, setTier] = useState(creator.tiers[0]?.id ?? '')
  const [inviteDays, setInviteDays] = useState(30)
  const [days, setDays] = useState<Record<number, number>>({})
  const [busy, setBusy] = useState<number | null>(null)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')
  const [link, setLink] = useState('')
  const [copied, setCopied] = useState(false)
  const [showInvite, setShowInvite] = useState<number | null>(null)

  async function createInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCreating(true)
    setError('')
    setLink('')
    try {
      const result = await api.post<{ token: string }>('/subscriptions/invites/', { tier: Number(tier), duration_days: inviteDays })
      const url = new URL('/login', window.location.origin)
      url.searchParams.set('invite', result.token)
      setLink(url.toString())
      setCopied(false)
      invites.reload()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setCreating(false)
    }
  }

  async function decide(request: InviteRequest, decision: 'approve' | 'reject') {
    setBusy(request.id)
    setError('')
    try {
      await api.post(`/subscription-requests/${request.id}/decision/`, { decision, days: days[request.id] ?? 30 })
      requests.reload()
      clients.reload()
      invites.reload()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch {
      setError('No se pudo copiar automáticamente. Selecciona y copia el enlace.')
    }
  }

  async function deleteInvite(invite: Invite) {
    if (!window.confirm('¿Eliminar este enlace sin usar?')) return
    setError('')
    try {
      await api.delete(`/subscription-invites/${invite.id}/`)
      invites.reload()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function copyInvite(invite: Invite) {
    const url = new URL('/login', window.location.origin)
    url.searchParams.set('invite', invite.token)
    try {
      await navigator.clipboard.writeText(url.toString())
      setCopied(true)
      setShowInvite(invite.id)
    } catch {
      setError('No se pudo copiar automáticamente. Abre el enlace para copiarlo manualmente.')
      setShowInvite(invite.id)
    }
  }

  return <div className="space-y-8">
    <section className="max-w-2xl rounded-2xl border border-line bg-surface/60 p-5 sm:p-7">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Invitaciones privadas</p>
      <h2 className="mt-1 font-display text-2xl font-bold">Crear enlace de un solo uso</h2>
      <p className="mt-2 text-sm leading-6 text-muted">Crea el enlace después de confirmar el pago. Al registrarse, la persona recibe acceso automáticamente durante el plazo elegido.</p>
      {creator.tiers.length === 0 ? <div className="mt-4"><EmptyState title="Primero crea un plan">Configura una membresía en tu canal para poder invitar clientes.</EmptyState></div> : <form onSubmit={(event) => void createInvite(event)} className="mt-5 flex flex-wrap items-end gap-3">
        <label className="min-w-52 flex-1 text-sm font-medium">Plan solicitado<select value={tier} onChange={(event) => setTier(Number(event.target.value))} className="mt-1.5 w-full rounded-xl border border-line bg-bg px-3 py-3">{creator.tiers.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className="text-sm font-medium">Duración del acceso<input type="number" min="1" max="3650" value={inviteDays} onChange={(event) => setInviteDays(Number(event.target.value))} className="mt-1.5 block w-36 rounded-xl border border-line bg-bg px-3 py-3" /></label><span className="pb-3 text-sm text-muted">días</span>
        <Button type="submit" busy={creating}>Crear invitación</Button>
      </form>}
      {error && <div className="mt-4"><ErrorNote message={error} /></div>}
      {link && <div className="mt-4 rounded-xl border border-accent/40 bg-bg p-3"><p className="text-sm font-semibold">Enlace listo</p><div className="mt-2 flex gap-2"><input readOnly value={link} className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 py-2 text-xs" /><Button type="button" variant="quiet" onClick={() => void copyLink()}>{copied ? 'Copiado' : 'Copiar'}</Button></div></div>}
    </section>

    <section>
      <h2 className="font-display text-2xl font-bold">Solicitudes de enlaces anteriores</h2>
      <p className="mt-1 text-sm text-muted">Solo aparecen solicitudes creadas con el flujo anterior. Los enlaces nuevos activan el acceso automáticamente.</p>
      {requests.loading && <Skeleton className="mt-4 h-28" />}
      {requests.error && <div className="mt-4"><ErrorNote message={requests.error} /></div>}
      {error && <div className="mt-4"><ErrorNote message={error} /></div>}
      {requests.data?.filter((request) => request.status === 'pending').length === 0 && <div className="mt-4"><EmptyState title="No hay pagos pendientes">Las solicitudes de los enlaces aparecerán aquí después del registro.</EmptyState></div>}
      {requests.data?.filter((request) => request.status === 'pending').map((request) => <article key={request.id} className="mt-4 rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-semibold">{request.username} · {request.tier_name}</p><p className="mt-1 text-xs text-muted">Solicitud recibida {formatDate(request.created_at)}</p><p className="mt-1 text-sm">Referencia: <span className="text-muted">{request.transfer_reference || 'No proporcionada'}</span></p></div><span className="rounded-full bg-amber-400/10 px-2.5 py-1 text-xs text-amber-300">Pendiente</span></div>
        <div className="mt-4 flex flex-wrap items-end gap-3"><label className="text-sm font-medium">Duración una vez confirmado<input type="number" min="1" max="3650" value={days[request.id] ?? 30} onChange={(event) => setDays((current) => ({ ...current, [request.id]: Number(event.target.value) }))} className="mt-1.5 block w-36 rounded-lg border border-line bg-bg px-3 py-2.5" /></label><span className="pb-2 text-sm text-muted">días</span><Button busy={busy === request.id} onClick={() => void decide(request, 'approve')}>Confirmar pago y activar</Button><Button variant="quiet" disabled={busy === request.id} onClick={() => void decide(request, 'reject')}>Rechazar solicitud</Button></div>
      </article>)}
    </section>

    <section>
      <h2 className="font-display text-2xl font-bold">Clientes y vencimientos</h2>
      <p className="mt-1 text-sm text-muted">Consulta cuándo termina el acceso de cada cliente.</p>
      {clients.loading && <Skeleton className="mt-4 h-28" />}
      {clients.error && <div className="mt-4"><ErrorNote message={clients.error} /></div>}
      {clients.data?.length === 0 && <div className="mt-4"><EmptyState title="Aún no tienes clientes">Las suscripciones activas y anteriores aparecerán aquí.</EmptyState></div>}
      {clients.data && clients.data.length > 0 && <div className="mt-4 overflow-hidden rounded-2xl border border-line">{clients.data.map((client) => <article key={client.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface p-4 last:border-0"><div><p className="font-semibold">{client.username}</p><p className="mt-1 text-sm text-muted">{client.tier_name} · Desde {formatDate(client.started_at)}</p></div><div className="text-right"><span className={`rounded-full px-2.5 py-1 text-xs ${client.status === 'active' ? 'bg-emerald-400/10 text-emerald-400' : 'bg-bg text-muted'}`}>{client.status === 'active' ? 'Activa' : client.status === 'expired' ? 'Caducada' : 'Cancelada'}</span><p className="mt-2 text-xs text-muted">{client.status === 'active' ? 'Caduca' : 'Terminó'} {formatDate(client.current_period_end)}</p></div></article>)}</div>}
    </section>

    <section>
      <h2 className="font-display text-xl font-bold">Enlaces creados</h2>
      {invites.loading && <Skeleton className="mt-3 h-20" />}
      {invites.error && <div className="mt-3"><ErrorNote message={invites.error} /></div>}
      {invites.data?.length === 0 && <p className="mt-2 text-sm text-muted">Todavía no has creado invitaciones.</p>}
      {invites.data && invites.data.length > 0 && <div className="mt-3 divide-y divide-line rounded-2xl border border-line bg-surface">{invites.data.map((invite) => {
        const url = new URL('/login', window.location.origin)
        url.searchParams.set('invite', invite.token)
        return <div key={invite.id} className="p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-semibold">{invite.tier_name} · {invite.duration_days} días</p><p className="mt-1 text-xs text-muted">{invite.used ? `${invite.used_by} · ${invite.current_period_end ? `acceso hasta ${formatDate(invite.current_period_end)}` : invite.request_status === 'pending' ? 'solicitud antigua pendiente' : invite.request_status === 'rejected' ? 'solicitud antigua rechazada' : 'usado'}` : `Creado ${formatDate(invite.created_at)} · Sin usar`}</p></div><div className="flex items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-xs ${invite.used ? 'bg-bg text-muted' : 'bg-accent/10 text-accent'}`}>{invite.used ? 'Usado' : 'Disponible'}</span><Button type="button" variant="quiet" onClick={() => setShowInvite(showInvite === invite.id ? null : invite.id)}>{showInvite === invite.id ? 'Ocultar enlace' : 'Ver enlace'}</Button><Button type="button" variant="quiet" onClick={() => void copyInvite(invite)}>Copiar</Button>{!invite.used && <Button type="button" variant="quiet" onClick={() => void deleteInvite(invite)}>Eliminar</Button>}</div></div>{showInvite === invite.id && <input readOnly value={url.toString()} className="mt-3 w-full rounded-lg border border-line bg-bg px-3 py-2 text-xs" />}</div>
      })}</div>}
    </section>
  </div>
}
