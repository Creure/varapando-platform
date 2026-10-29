import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { ErrorNote } from '../../components/ui/EmptyState'
import { Input } from '../../components/ui/Input'
import { APP_NAME } from '../../config'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../services/api'
import { useAsync } from '../../hooks/useAsync'

interface InviteInfo { creator: string; handle: string; tier: string; payment_instructions: string }

export function LoginPage() {
  const { login, register } = useAuth()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const inviteToken = params.get('invite') ?? ''
  const invite = useAsync(() => inviteToken ? api.get<InviteInfo>(`/subscription-invites/lookup/?token=${encodeURIComponent(inviteToken)}`) : Promise.resolve(null), [inviteToken])
  const [mode, setMode] = useState<'login' | 'register'>(inviteToken ? 'register' : 'login')
  const [role, setRole] = useState<'fan' | 'creator'>('fan')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setMode(inviteToken ? 'register' : 'login')
    setError(null)
  }, [inviteToken])

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (mode === 'register' && inviteToken && (invite.loading || invite.error || !invite.data)) {
      setError('El enlace de invitación no está disponible o ya fue utilizado.')
      return
    }
    const f = new FormData(e.currentTarget)
    const get = (k: string) => String(f.get(k) ?? '')
    setBusy(true)
    setError(null)
    try {
      if (mode === 'login') await login(get('username'), get('password'))
      else
        await register({
          username: get('username'),
          email: get('email'),
          password: get('password'),
          birth_date: get('birth_date'),
          ...(inviteToken ? { invite: inviteToken } : {}),
          ...(inviteToken ? { transfer_reference: get('transfer_reference') } : {}),
        })
      nav(inviteToken ? '/memberships' : '/')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-md px-6 py-14">
      <div className="mb-8 overflow-hidden rounded-2xl border border-line bg-black/80 p-3 shadow-[0_20px_70px_-35px_#ff3e9d99]">
        <img src="/brand/varapando-logo.png" alt="Logo de VaRapando" className="mx-auto block h-44 w-full object-contain" />
      </div>
      <h1 className="font-display text-3xl font-bold">{mode === 'login' ? `Entra a ${APP_NAME}` : 'Crea tu cuenta'}</h1>
      <p className="mt-2 text-sm text-muted">
        {mode === 'login' ? 'Usa tu usuario y contraseña.' : 'Debes ser mayor de 18 años para registrarte.'}
      </p>

      {mode === 'register' && inviteToken && invite.data && <div className="mt-4 rounded-xl border border-accent/40 bg-accent/10 p-4 text-sm"><p>Invitación de <strong>{invite.data.creator}</strong> al plan <strong>{invite.data.tier}</strong>.</p><p className="mt-2">Envía la transferencia según estas instrucciones. La creadora activará tu acceso después de confirmar el pago y te indicará su duración:</p><p className="mt-2 whitespace-pre-wrap rounded-lg bg-bg/60 p-3">{invite.data.payment_instructions || 'Contacta a la creadora para recibir las instrucciones de transferencia.'}</p></div>}
      {mode === 'register' && inviteToken && invite.loading && <p role="status" className="mt-4 rounded-xl border border-line bg-surface p-3 text-sm text-muted">Verificando invitación…</p>}
      {mode === 'register' && inviteToken && invite.error && <div className="mt-4"><ErrorNote message={invite.error} /></div>}
      <form onSubmit={submit} className="mt-8 space-y-4">
        <Input label="Usuario" name="username" autoComplete="username" required />
        {mode === 'register' && (
          <>
            <Input label="Correo" name="email" type="email" autoComplete="email" required />
            <Input label="Fecha de nacimiento" name="birth_date" type="date" required />
            {inviteToken && <Input label="Referencia de transferencia (si ya pagaste)" name="transfer_reference" maxLength={120} hint="Puedes dejarlo vacío y completarlo después con la creadora." />}
            <p className="rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-muted">Las cuentas nuevas comienzan como fans. La administración puede habilitar perfiles de creadora.</p>
            <fieldset className="hidden">
              <legend className="mb-1.5 text-sm font-medium">¿Qué quieres hacer?</legend>
              {(
                [
                  ['fan', 'Seguir creadoras'],
                  ['creator', 'Crear contenido'],
                ] as const
              ).map(([v, label]) => (
                <label
                  key={v}
                  className={`cursor-pointer rounded-[10px] border px-3 py-2.5 text-sm ${role === v ? 'border-accent bg-surface' : 'border-line'}`}
                >
                  <input type="radio" name="role" className="sr-only" checked={role === v} onChange={() => setRole(v)} />
                  {label}
                </label>
              ))}
            </fieldset>
          </>
        )}
        <Input label="Contraseña" name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required />
        {error && <ErrorNote message={error} />}
        <Button type="submit" busy={busy} disabled={mode === 'register' && !!inviteToken && (invite.loading || !!invite.error || !invite.data)} className="w-full">
          {mode === 'login' ? 'Entrar' : 'Crear cuenta'}
        </Button>
      </form>

      <button
        onClick={() => {
          setMode(mode === 'login' ? 'register' : 'login')
          setError(null)
        }}
        className="mt-6 text-sm text-muted underline underline-offset-4 hover:text-ink"
      >
        {mode === 'login' ? '¿No tienes cuenta? Regístrate' : '¿Ya tienes cuenta? Entra'}
      </button>
    </div>
  )
}
