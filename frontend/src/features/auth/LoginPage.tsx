import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { ErrorNote } from '../../components/ui/EmptyState'
import { Input } from '../../components/ui/Input'
import { APP_NAME } from '../../config'
import { useAuth } from '../../context/AuthContext'

export function LoginPage() {
  const { login, register } = useAuth()
  const nav = useNavigate()
  const location = useLocation()
  const [mode, setMode] = useState<'login' | 'register'>(() => new URLSearchParams(location.search).get('mode') === 'register' ? 'register' : 'login')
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
      const from = (location.state as { from?: { pathname?: string; search?: string; hash?: string } } | null)?.from
      nav(from?.pathname ? { pathname: from.pathname, search: from.search, hash: from.hash } : '/for-you', { replace: true })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-bg px-4 py-5 text-ink sm:px-8 sm:py-8">
      <header className="mx-auto flex max-w-7xl items-center gap-3">
        <img src="/brand/varapando-icon.svg" alt="" className="size-10" />
        <span className="font-display text-lg font-bold">{APP_NAME}</span>
        <span className="ml-auto rounded-full border border-line px-3 py-1.5 text-xs text-muted">18+ · Comunidad para fans</span>
      </header>
      <main className="mx-auto grid max-w-7xl items-stretch gap-5 py-7 md:grid-cols-[1.1fr_.9fr] md:py-12">
        <section className="relative flex min-h-72 flex-col justify-between overflow-hidden rounded-3xl border border-line bg-[radial-gradient(ellipse_at_85%_15%,color-mix(in_oklab,var(--accent)_32%,transparent),transparent_40%),linear-gradient(135deg,#171317,#111112_70%)] p-7 sm:p-10 md:min-h-[620px]">
          <div><span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/80"><span className="size-1.5 rounded-full bg-accent" /> CONTENIDO Y COMUNIDAD</span><h1 className="mt-6 max-w-xl font-display text-4xl font-bold leading-tight tracking-tight sm:text-5xl">Sigue a tus creadoras. Apoya lo que te gusta.</h1><p className="mt-4 max-w-lg text-base leading-7 text-white/60">Un solo lugar para descubrir canales, ver contenido exclusivo y conectar con cada comunidad.</p></div>
          <div className="mt-10 grid grid-cols-2 gap-3 sm:max-w-md"><div className="rounded-2xl border border-white/10 bg-black/20 p-4"><p className="text-lg font-bold text-white">Tu feed</p><p className="mt-1 text-xs text-white/55">Perfiles y publicaciones en un solo sitio</p></div><div className="rounded-2xl border border-white/10 bg-black/20 p-4"><p className="text-lg font-bold text-white">Tu apoyo</p><p className="mt-1 text-xs text-white/55">Membresías y propinas para creadoras</p></div></div>
        </section>
        <section className="rounded-3xl border border-line bg-surface p-5 sm:p-8 md:p-10">
          <div className="mb-7"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Bienvenido a {APP_NAME}</p><h2 className="mt-2 font-display text-3xl font-bold">{mode === 'login' ? 'Entra a tu cuenta' : 'Crea tu cuenta'}</h2><p className="mt-2 text-sm text-muted">{mode === 'login' ? 'Continúa donde lo dejaste.' : 'Regístrate gratis para empezar.'}</p></div>
          <div className="mb-6 grid grid-cols-2 rounded-xl bg-bg p-1">
            <button type="button" onClick={() => { setMode('login'); setError(null) }} className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition ${mode === 'login' ? 'bg-surface text-ink shadow' : 'text-muted'}`}>Entrar</button>
            <button type="button" onClick={() => { setMode('register'); setError(null) }} className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition ${mode === 'register' ? 'bg-surface text-ink shadow' : 'text-muted'}`}>Crear cuenta</button>
          </div>
          <form onSubmit={submit} className="space-y-4">
            <Input label="Usuario" name="username" autoComplete="username" required />
            {mode === 'register' && <><Input label="Correo" name="email" type="email" autoComplete="email" required /><Input label="Fecha de nacimiento" name="birth_date" type="date" required /><p className="rounded-xl border border-line bg-bg px-3 py-2.5 text-xs leading-5 text-muted">Debes tener al menos 18 años. Las cuentas nuevas comienzan como fans.</p></>}
            <Input label="Contraseña" name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required />
            {mode === 'register' && <Input label="Confirma tu contraseña" name="confirm_password" type="password" autoComplete="new-password" required />}
            {error && <ErrorNote message={error} />}
            <Button type="submit" busy={busy} className="w-full">{mode === 'login' ? 'Entrar' : 'Crear cuenta'}</Button>
          </form>
          <p className="mt-6 text-center text-xs leading-5 text-muted">Al continuar aceptas los términos de uso y la política de privacidad de VaRapando.</p>
        </section>
      </main>
      <footer className="mx-auto max-w-7xl border-t border-line pt-4 text-xs text-muted">VaRapando · Contenido exclusivo y comunidades de creadoras</footer>
    </div>
  )
}
