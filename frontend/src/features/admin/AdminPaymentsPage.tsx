import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { ErrorNote, Skeleton } from '../../components/ui/EmptyState'
import { useAuth } from '../../context/AuthContext'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../services/api'
import type { LustifyConfigurationStatus } from '../../services/types'

const field = 'mt-1.5 w-full rounded-xl border border-line bg-bg px-3 py-3 text-sm'

export function AdminPaymentsPage() {
  const { user } = useAuth()
  const configuration = useAsync(() => api.get<LustifyConfigurationStatus>('/payments/admin/lustify/'), [user?.id])
  const [apiKey, setApiKey] = useState('')
  const [webhookSecret, setWebhookSecret] = useState('')
  const [enabled, setEnabled] = useState(true)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (configuration.data) setEnabled(configuration.data.enabled)
  }, [configuration.data])

  if (user?.role !== 'admin') return <Navigate to="/" replace />

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await api.put('/payments/admin/lustify/', { api_key: apiKey, webhook_secret: webhookSecret, enabled })
      setApiKey('')
      setWebhookSecret('')
      setNotice('Configuración guardada. Las claves quedaron cifradas y no se volverán a mostrar.')
      configuration.reload()
    } catch (e) { setError((e as Error).message) }
    finally { setBusy(false) }
  }

  const webhookUrl = `${window.location.origin}/api/payments/lustify/webhook/`
  async function copyWebhookUrl() {
    try {
      await navigator.clipboard.writeText(webhookUrl)
      setNotice('URL del webhook copiada.')
      setError('')
    } catch { setError('No se pudo copiar automáticamente. Selecciona y copia la URL.') }
  }

  return <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-8">
    <header>
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Administración · Pagos</p>
      <h1 className="mt-1 font-display text-3xl font-bold">Pasarela de pago</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Configura el checkout alojado de Lustify para las recargas de fans. Los datos se guardan cifrados en el servidor; el navegador nunca recibe las claves.</p>
    </header>

    {(configuration.loading || configuration.error) && <div>{configuration.loading && <Skeleton className="h-20 rounded-2xl" />}{configuration.error && <ErrorNote message={configuration.error} />}</div>}
    {configuration.data && <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold">Estado de la conexión</h2>
          <p className="mt-1 text-sm text-muted">{configuration.data.configured ? 'La API y el webhook están listos para procesar recargas.' : 'Falta configurar la API key y el secreto de firma del webhook.'}</p>
        </div>
        <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${configuration.data.configured && configuration.data.enabled ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400' : 'border-amber-500/30 bg-amber-500/10 text-amber-300'}`}>
          {configuration.data.configured && configuration.data.enabled ? `Activa · ${configuration.data.mode === 'test' ? 'Pruebas' : 'Producción'}` : 'Incompleta o desactivada'}
        </span>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-line bg-bg/50 p-3"><p className="text-xs text-muted">API key</p><p className="mt-1 font-semibold">{configuration.data.api_key_configured ? 'Guardada' : 'Pendiente'}</p></div>
        <div className="rounded-xl border border-line bg-bg/50 p-3"><p className="text-xs text-muted">Firma del webhook</p><p className="mt-1 font-semibold">{configuration.data.webhook_secret_configured ? 'Guardada' : 'Pendiente'}</p></div>
        <div className="rounded-xl border border-line bg-bg/50 p-3"><p className="text-xs text-muted">Origen</p><p className="mt-1 font-semibold">{configuration.data.source === 'admin' ? 'Configuración administrada' : 'Variables de entorno'}</p></div>
      </div>
    </section>}

    {error && <ErrorNote message={error} />}
    {notice && <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">{notice}</p>}

    <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <h2 className="font-display text-xl font-bold">Credenciales de Lustify</h2>
      <p className="mt-1 text-sm leading-6 text-muted">Pega una clave de prueba para validar el flujo. El campo vacío conserva la credencial actual. Para rotarla, introduce la nueva clave aquí.</p>
      <form onSubmit={(event) => void save(event)} className="mt-5 space-y-4">
        <label className="block text-sm font-medium">API key<input type="password" name="lustify-api-key" autoComplete="new-password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder={configuration.data?.api_key_configured ? 'Clave guardada; déjalo vacío para conservarla' : 'sk_test_…'} className={field} /></label>
        <label className="block text-sm font-medium">Secreto de firma del webhook<input type="password" name="lustify-webhook-secret" autoComplete="new-password" value={webhookSecret} onChange={(event) => setWebhookSecret(event.target.value)} placeholder={configuration.data?.webhook_secret_configured ? 'Secreto guardado; déjalo vacío para conservarlo' : 'Pega el secreto generado por Lustify'} className={field} /></label>
        <label className="flex items-start gap-3 rounded-xl border border-line bg-bg/50 p-4 text-sm">
          <input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} className="mt-0.5 size-4 accent-[var(--color-accent)]" />
          <span><strong>Habilitar recargas con tarjeta</strong><span className="mt-1 block text-xs leading-5 text-muted">Al desactivarlo, los fans no verán el checkout. Las claves guardadas se conservan cifradas.</span></span>
        </label>
        <Button type="submit" busy={busy}>Guardar configuración</Button>
      </form>
    </section>

    <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <h2 className="font-display text-xl font-bold">Webhook de pagos</h2>
      <p className="mt-1 text-sm leading-6 text-muted">Registra esta URL en Lustify y suscríbete al evento <code>payment.succeeded</code>. VaRapando acredita los créditos solo después de validar la firma y el importe del evento.</p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input readOnly value={webhookUrl} aria-label="URL del webhook Lustify" className={`${field} mt-0 min-w-0 flex-1 font-mono text-xs`} />
        <Button type="button" variant="quiet" onClick={() => void copyWebhookUrl()}>Copiar URL</Button>
      </div>
    </section>

    <p className="text-xs text-muted">La key y el secreto no se incluyen en respuestas del API, registros del navegador ni campos de lectura. <Link to="/admin/wallet" className="text-accent underline">Volver a saldo y recargas</Link></p>
  </div>
}
