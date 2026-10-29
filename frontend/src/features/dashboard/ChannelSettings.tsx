import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { ErrorNote } from '../../components/ui/EmptyState'
import { CurrencyMark } from '../../components/ui/CurrencyMark'
import { api } from '../../services/api'
import type { Creator, Tier, Video } from '../../services/types'

type VideoAccess = Video['visibility']
const TIER_DURATIONS = [{ days: 30, label: '1 mes' }, { days: 90, label: '3 meses' }, { days: 180, label: '6 meses' }, { days: 360, label: '12 meses' }]

export function ChannelSettings({ creator, onSaved }: { creator: Creator; onSaved: () => void }) {
  const [visibility, setVisibility] = useState<VideoAccess>(creator.default_video_visibility)
  const [price, setPrice] = useState(creator.default_video_price_credits)
  const [bookingEnabled, setBookingEnabled] = useState(creator.booking_enabled)
  const [bookingWhatsapp, setBookingWhatsapp] = useState(creator.booking_whatsapp)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [tiers, setTiers] = useState<Record<number, { name: string; description: string; price: number; duration: number }>>({})
  const [tierMessage, setTierMessage] = useState('')
  const [tierBusy, setTierBusy] = useState<number | null>(null)

  useEffect(() => setTiers(Object.fromEntries(creator.tiers.map((item) => [item.id, { name: item.name, description: item.description, price: item.price_credits, duration: item.duration_days }]))), [creator.tiers])

  async function save() {
    setBusy(true)
    setMessage(null)
    try {
      await api.patch(`/creators/${creator.handle}/`, {
        default_video_visibility: visibility,
        default_video_price_credits: visibility === 'pay_per_view' ? price : creator.default_video_price_credits,
        booking_enabled: bookingEnabled,
        booking_whatsapp: bookingWhatsapp,
      })
      setMessage({ ok: true, text: 'Los ajustes del canal se guardaron.' })
      onSaved()
    } catch (error) {
      setMessage({ ok: false, text: (error as Error).message })
    } finally {
      setBusy(false)
    }
  }

  async function createTier(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const values = new FormData(form)
    setTierBusy(0)
    setTierMessage('')
    try {
      await api.post('/tiers/', { name: values.get('name'), description: values.get('description'), price_credits: Number(values.get('price_credits')), duration_days: Number(values.get('duration_days')), position: creator.tiers.length })
      form.reset()
      setTierMessage('Plan creado.')
      onSaved()
    } catch (error) {
      setTierMessage((error as Error).message)
    } finally {
      setTierBusy(null)
    }
  }

  async function saveTier(id: number) {
    const item = tiers[id]
    if (!item) return
    setTierBusy(id)
    setTierMessage('')
    try {
      await api.patch(`/tiers/${id}/?creator=${encodeURIComponent(creator.handle)}`, { name: item.name, description: item.description, price_credits: item.price, duration_days: item.duration })
      setTierMessage('Plan actualizado.')
      onSaved()
    } catch (error) {
      setTierMessage((error as Error).message)
    } finally {
      setTierBusy(null)
    }
  }

  async function deleteTier(item: Tier) {
    if (!window.confirm(`¿Eliminar el plan “${item.name}”?`)) return
    setTierBusy(item.id)
    setTierMessage('')
    try {
      await api.delete(`/tiers/${item.id}/?creator=${encodeURIComponent(creator.handle)}`)
      setTierMessage('Plan eliminado.')
      onSaved()
    } catch (error) {
      setTierMessage((error as Error).message)
    } finally {
      setTierBusy(null)
    }
  }

  return <section className="w-full min-w-0 max-w-4xl rounded-2xl border border-line bg-surface/60 p-4 sm:p-6 lg:p-7">
    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Preferencias del canal</p>
    <h2 className="mt-1 font-display text-2xl font-bold">Acceso y monetización</h2>
    <p className="mt-2 text-sm leading-6 text-muted">Estos valores se aplican como predeterminados al publicar videos. Puedes cambiar el acceso y el precio en cada publicación.</p>
    <label className="mt-6 block text-sm font-medium">Acceso predeterminado
      <select value={visibility} onChange={(event) => setVisibility(event.target.value as VideoAccess)} className="mt-1.5 w-full rounded-xl border border-line bg-bg px-3 py-3">
        <option value="public">Público</option>
        <option value="subscribers">Solo miembros</option>
        <option value="pay_per_view">Pago por video</option>
      </select>
    </label>
    {visibility === 'pay_per_view' && <label className="mt-4 block text-sm font-medium">Precio predeterminado por video
      <span className="mt-1.5 flex items-center gap-2 rounded-xl border border-line bg-bg px-3"><CurrencyMark className="size-5" /><input type="number" min="1" max="1000000" value={price} onChange={(event) => setPrice(Number(event.target.value))} required className="w-full bg-transparent py-3 outline-none" /></span>
      <span className="mt-1 block text-xs text-muted">El precio se puede ajustar al subir cada video.</span>
    </label>}
    {visibility === 'public' && <p role="note" className="mt-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3 py-2.5 text-sm text-muted">{'El precio de abajo es solo para membres\u00edas pagadas. El contenido p\u00fablico es gratis; publ\u00edcalo desde Videos o Fotos sin crear un plan.'}</p>}
    <div className="mt-8 border-t border-line pt-6">
      <h3 className="font-display text-xl font-bold">Citas y reservas</h3>
      <p className="mt-1 text-sm text-muted">Permite que tus seguidores soliciten una cita eligiendo fecha y hora. Recibirás la solicitud en la pestaña Citas.</p>
      <label className="mt-4 flex items-center gap-3 text-sm font-medium"><input type="checkbox" checked={bookingEnabled} onChange={(event) => setBookingEnabled(event.target.checked)} className="size-5 accent-[var(--accent)]" />Habilitar reservas de citas</label>
      {bookingEnabled && <label className="mt-4 block text-sm font-medium">WhatsApp para confirmar citas
        <input type="tel" inputMode="tel" autoComplete="tel" value={bookingWhatsapp} onChange={(event) => setBookingWhatsapp(event.target.value)} placeholder="+1 809 555 1234" required className="mt-1.5 w-full rounded-xl border border-line bg-bg px-3 py-3" />
        <span className="mt-1 block text-xs text-muted">Incluye el código de país. Se compartirá cuando alguien reserve.</span>
      </label>}
    </div>
    <div className="mt-8 border-t border-line pt-6">
      <h3 className="font-display text-xl font-bold">{'Planes de membres\u00eda pagados'}</h3>
      <p className="mt-1 text-sm text-muted">{'Cada plan cobra monedas por el periodo que elijas. Para publicar videos o fotos gratis, elige \u201cP\u00fablico\u201d en la pesta\u00f1a Videos o Fotos; no crees un plan para eso.'}</p>
      <form onSubmit={(event) => void createTier(event)} className="mt-4 grid min-w-0 grid-cols-1 gap-3 rounded-xl border border-line bg-bg/60 p-3 sm:grid-cols-2 sm:p-4">
        <input name="name" maxLength={40} required placeholder={'Nombre del plan (ej. B\u00e1sico)'} className="min-w-0 w-full rounded-lg border border-line bg-bg px-3 py-2.5 text-sm" />
        <label className="flex min-w-0 items-center gap-2 rounded-lg border border-line bg-bg px-3"><CurrencyMark className="size-5" /><input name="price_credits" type="number" min="1" max="1000000" required placeholder="Precio mensual" aria-label="Precio mensual del plan" className="min-w-0 w-full bg-transparent py-2.5 text-sm outline-none" /></label>
        <label className="block text-sm font-medium">Duración<select name="duration_days" defaultValue="30" className="mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2.5 text-sm">{TIER_DURATIONS.map((duration) => <option key={duration.days} value={duration.days}>{duration.label}</option>)}</select></label>
        <input name="description" maxLength={200} placeholder={'Descripci\u00f3n (opcional)'} className="min-w-0 w-full rounded-lg border border-line bg-bg px-3 py-2.5 text-sm sm:col-span-2" />
        <Button type="submit" busy={tierBusy === 0} className="w-full sm:col-span-2">{'Crear plan de membres\u00eda'}</Button>
      </form>
      {creator.tiers.map((item) => <div key={item.id} className="mt-3 grid min-w-0 grid-cols-1 gap-2 rounded-xl border border-line bg-bg/40 p-3 sm:grid-cols-2">
        <input aria-label="Nombre del plan" value={tiers[item.id]?.name ?? item.name} onChange={(event) => setTiers((current) => ({ ...current, [item.id]: { ...current[item.id], name: event.target.value } }))} maxLength={40} className="min-w-0 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm" />
        <input aria-label="Descripción del plan" value={tiers[item.id]?.description ?? item.description} onChange={(event) => setTiers((current) => ({ ...current, [item.id]: { ...current[item.id], description: event.target.value } }))} maxLength={200} className="rounded-lg border border-line bg-bg px-3 py-2 text-sm" />
        <select aria-label="Duración del plan" value={tiers[item.id]?.duration ?? item.duration_days} onChange={(event) => setTiers((current) => ({ ...current, [item.id]: { ...current[item.id], duration: Number(event.target.value) } }))} className="w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm">{TIER_DURATIONS.map((duration) => <option key={duration.days} value={duration.days}>{duration.label}</option>)}</select>
        <span className="flex min-w-0 items-center gap-1 rounded-lg border border-line bg-bg px-2"><CurrencyMark className="size-4" /><input aria-label="Precio" type="number" min="1" max="1000000" value={tiers[item.id]?.price ?? item.price_credits} onChange={(event) => setTiers((current) => ({ ...current, [item.id]: { ...current[item.id], price: Number(event.target.value) } }))} className="min-w-0 w-full bg-transparent py-2 text-sm outline-none" /></span>
        <div className="grid min-w-0 grid-cols-2 gap-2">
          <Button type="button" variant="quiet" busy={tierBusy === item.id} onClick={() => void saveTier(item.id)} className="w-full px-2 sm:px-3">Guardar</Button>
          <Button type="button" variant="quiet" disabled={tierBusy === item.id} onClick={() => void deleteTier(item)} className="w-full px-2 text-accent sm:px-3">Eliminar</Button>
        </div>
      </div>)}
      {tierMessage && <p role="status" className="mt-3 text-sm text-muted">{tierMessage}</p>}
    </div>
    {message && (message.ok ? <p role="status" className="mt-4 text-sm text-emerald-400">{message.text}</p> : <div className="mt-4"><ErrorNote message={message.text} /></div>)}
    <Button className="mt-5" busy={busy} onClick={() => void save()}>Guardar ajustes del canal</Button>
  </section>
}
