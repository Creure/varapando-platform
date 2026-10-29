import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { ErrorNote } from '../../components/ui/EmptyState'
import { Input } from '../../components/ui/Input'
import { APP_NAME } from '../../config'
import { useAuth } from '../../context/AuthContext'

export function LoginPage() {
  const { login, register } = useAuth()
  const nav = useNavigate()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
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
          confirm_password: get('confirm_password'),
          birth_date: get('birth_date'),
        })
      nav('/')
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

      <form onSubmit={submit} className="mt-8 space-y-4">
        <Input label="Usuario" name="username" autoComplete="username" required />
        {mode === 'register' && (
          <>
            <Input label="Correo" name="email" type="email" autoComplete="email" required />
            <Input label="Fecha de nacimiento" name="birth_date" type="date" required />
            <p className="rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-muted">Las cuentas nuevas comienzan como fans. La administración puede habilitar perfiles de creadora.</p>
          </>
        )}
        <Input label="Contraseña" name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required />
        {mode === 'register' && <Input label="Confirmar contraseña" name="confirm_password" type="password" autoComplete="new-password" required />}
        {error && <ErrorNote message={error} />}
        <Button type="submit" busy={busy} className="w-full">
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
