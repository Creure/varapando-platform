import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { ErrorNote } from '../../components/ui/EmptyState'
import { Input } from '../../components/ui/Input'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../services/api'

interface Payout { holder_name: string; bank_name: string; account_masked: string }

export function PayoutForm() {
  const { data, error: loadError, loading, reload } = useAsync(() => api.get<Payout | null>('/payments/payout-account/'), [])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setBusy(true)
    setError(null)
    setSaved(false)
    try {
      await api.put('/payments/payout-account/', {
        holder_name: f.get('holder_name'),
        bank_name: f.get('bank_name'),
        account_number: f.get('account_number'),
      })
      setSaved(true)
      e.currentTarget.reset()
      reload()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="max-w-md">
      <h3 className="font-display text-xl font-bold">Cuenta para tus retiros</h3>
      {loadError && <div className="mt-4"><ErrorNote message={loadError} /></div>}
      {loading && <p className="mt-4 text-sm text-muted">Cargando los datos de tu cuenta...</p>}
      <p className="mt-1 text-sm text-muted">Esta información es privada: se guarda cifrada y nunca se muestra en tu perfil.</p>
      {data && (
        <p className="mt-4 rounded-[10px] border border-line px-3 py-2 text-sm">
          Cuenta actual: {data.bank_name} · {data.holder_name} · {data.account_masked}
        </p>
      )}
      <form onSubmit={submit} className="mt-4 space-y-4">
        <Input label="Titular de la cuenta" name="holder_name" required />
        <Input label="Banco" name="bank_name" required />
        <Input label="Número de cuenta" name="account_number" inputMode="numeric" pattern="\d{6,24}" hint="Solo dígitos." required />
        {error && <ErrorNote message={error} />}
        {saved && <p role="status" className="text-sm">Cuenta guardada.</p>}
        <Button type="submit" busy={busy}>{data ? 'Reemplazar cuenta' : 'Guardar cuenta'}</Button>
      </form>
    </div>
  )
}
