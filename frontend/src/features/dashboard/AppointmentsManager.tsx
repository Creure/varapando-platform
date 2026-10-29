import { useEffect, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { api } from '../../services/api'
import type { CreatorAppointment, Paginated } from '../../services/types'

const dateLabel = (value: string) => new Intl.DateTimeFormat('es-DO', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Santo_Domingo' }).format(new Date(value))

export function AppointmentsManager() {
  const [items, setItems] = useState<CreatorAppointment[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<number | null>(null)
  async function load() {
    try { const result = await api.get<Paginated<CreatorAppointment>>('/appointments/?mode=creator'); setItems(result.results); setError('') }
    catch (e) { setError((e as Error).message) }
  }
  useEffect(() => { void load() }, [])
  async function update(item: CreatorAppointment, status: 'confirmed' | 'cancelled') {
    setBusy(item.id); setError('')
    try { await api.patch(`/appointments/${item.id}/`, { status }); await load() }
    catch (e) { setError((e as Error).message) }
    finally { setBusy(null) }
  }
  return <section className="max-w-4xl rounded-2xl border border-line bg-surface/60 p-4 sm:p-6">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Agenda</p><h2 className="mt-1 font-display text-2xl font-bold">Solicitudes de citas</h2></div><Button variant="quiet" onClick={() => void load()}>Actualizar</Button></div>
    <p className="mt-2 text-sm text-muted">Las horas se muestran en la zona horaria de Santo Domingo.</p>
    {error && <p role="alert" className="mt-4 text-sm text-accent">{error}</p>}
    {items.length === 0 ? <p className="mt-5 rounded-xl border border-line p-4 text-sm text-muted">Todavía no tienes solicitudes de citas.</p> : <div className="mt-4 space-y-3">{items.map(item => <article key={item.id} className="rounded-xl border border-line bg-bg/50 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold">{item.fan_name}</h3><p className="mt-1 text-sm text-muted">{dateLabel(item.starts_at)}</p>{item.note && <p className="mt-2 whitespace-pre-wrap text-sm">{item.note}</p>}</div><span className="rounded-full border border-line px-3 py-1 text-xs">{item.status === 'pending' ? 'Pendiente' : item.status === 'confirmed' ? 'Confirmada' : 'Cancelada'}</span></div>
      {item.status !== 'cancelled' && <div className="mt-3 flex flex-wrap gap-2">{item.status === 'pending' && <Button busy={busy === item.id} onClick={() => void update(item, 'confirmed')}>Confirmar</Button>}<Button variant="quiet" disabled={busy === item.id} onClick={() => void update(item, 'cancelled')}>Cancelar cita</Button></div>}
    </article>)}</div>}
  </section>
}
