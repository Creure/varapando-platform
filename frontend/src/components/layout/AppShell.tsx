import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, Navigate, useLocation } from 'react-router-dom'
import { APP_NAME, CURRENCY_NAME } from '../../config'
import { useAuth } from '../../context/AuthContext'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../services/api'
import type { Wallet } from '../../services/types'
import { formatCredits } from '../../utils/format'
import { CurrencyMark } from '../ui/CurrencyMark'
import { PromotedChannelPopup } from '../ads/PromotedChannelPopup'

type Item = { to: string; label: string; end?: boolean; icon: string }
type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }> }

function NavIcon({ icon }: { icon: string }) {
  const paths: Record<string, string> = {
    discover: 'M3 10.8 12 3l9 7.8M5.5 9v11h13V9M9 20v-6h6v6',
    profile: 'M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z',
    members: 'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM20 8v6M23 11h-6',
    wallet: 'M3 6.5A2.5 2.5 0 0 1 5.5 4H21v16H5.5A2.5 2.5 0 0 1 3 17.5v-11ZM3 7h18M16 13h2',
    studio: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z',
    admin: 'M12 3 4 6v5c0 5 3.4 8.5 8 10 4.6-1.5 8-5 8-10V6l-8-3ZM9 12l2 2 4-4',
  }
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-[18px] shrink-0"><path d={paths[icon] ?? paths.discover} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
}

export function AppShell() {
  const { user, loading, logout } = useAuth()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [avatarFailed, setAvatarFailed] = useState(false)
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null)
  const [isInstalled, setIsInstalled] = useState(false)
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try { return localStorage.getItem('varapando-theme') === 'light' ? 'light' : 'dark' }
    catch { return 'dark' }
  })

  useEffect(() => setAvatarFailed(false), [user?.profile_image])
  useEffect(() => {
    setIsInstalled(window.matchMedia('(display-mode: standalone)').matches)
    const beforeInstall = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as InstallPromptEvent)
    }
    const installed = () => { setIsInstalled(true); setInstallPrompt(null) }
    window.addEventListener('beforeinstallprompt', beforeInstall)
    window.addEventListener('appinstalled', installed)
    return () => {
      window.removeEventListener('beforeinstallprompt', beforeInstall)
      window.removeEventListener('appinstalled', installed)
    }
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem('varapando-theme', theme) } catch { /* El tema sigue activo durante esta sesión. */ }
  }, [theme])
  const toggleTheme = () => setTheme((current) => current === 'dark' ? 'light' : 'dark')
  const { data: wallet } = useAsync(() => user ? api.get<Wallet>('/wallet/') : Promise.resolve(null), [user?.id])
  const items: Item[] = [
    { to: '/', label: 'Descubrir', end: true, icon: 'discover' },
    ...(user ? [
      { to: '/profile', label: 'Mi perfil', icon: 'profile' },
      { to: '/memberships', label: 'Mis membresias', icon: 'members' },
      { to: '/wallet', label: 'Monedero', icon: 'wallet' },
    ] : []),
    ...(user?.role === 'creator' ? [{ to: '/studio', label: 'Mi estudio', icon: 'studio' }] : []),
    ...(user?.role === 'admin' ? [
      { to: '/admin/users', label: 'Usuarios', icon: 'admin' },
      { to: '/admin/ads', label: 'Anuncios', icon: 'admin' },
    ] : []),
  ]
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-accent/10 text-accent' : 'text-muted hover:bg-surface hover:text-ink'}`
  const renderLinks = (mobile = false) => items.map((item) => (
    <NavLink key={item.to} to={item.to} end={item.end} onClick={() => mobile && setMenuOpen(false)} className={linkClass}>
      <NavIcon icon={item.icon} />{item.label}
      {item.to === '/wallet' && wallet && <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-bg px-2 py-0.5 text-[10px] font-semibold text-ink"><CurrencyMark className="size-4" />{wallet.balance.toLocaleString('es-DO')}</span>}
    </NavLink>
  ))
  const installApp = async () => {
    if (!installPrompt) return
    await installPrompt.prompt()
    await installPrompt.userChoice
    setInstallPrompt(null)
  }

  if (!user && location.pathname !== '/login') {
    if (loading) return <div className="min-h-screen bg-bg" />
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return (
    <div className="flex min-h-full flex-col md:h-full md:flex-row">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/95 px-4 py-3 backdrop-blur md:hidden">
        <div className="flex items-center justify-between gap-3">
          <Link to="/" onClick={() => setMenuOpen(false)} className="flex items-center gap-2 font-display text-lg font-bold">
            <img src="/brand/varapando-icon.svg" alt="" className="size-10 shrink-0" />
            <span className="bg-gradient-to-r from-[#ff3e9d] to-[#ff9b35] bg-clip-text text-transparent">{APP_NAME}</span>
          </Link>
          <div className="flex items-center gap-2">
            {user && <Link to="/wallet" className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-2 text-xs font-semibold text-accent"><CurrencyMark className="size-4" />{wallet ? formatCredits(wallet.balance) : CURRENCY_NAME}</Link>}
            <button onClick={toggleTheme} aria-label={`Cambiar a tema ${theme === 'dark' ? 'claro' : 'oscuro'}`} className="grid size-10 shrink-0 place-items-center rounded-xl border border-line text-ink">
              {theme === 'dark' ? <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none"><circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.8"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg> : <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none"><path d="M20.5 15.4A8.5 8.5 0 0 1 8.6 3.5 8.5 8.5 0 1 0 20.5 15.4Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/></svg>}
            </button>
            <button onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? 'Cerrar menu' : 'Abrir menu'} aria-expanded={menuOpen} className="grid size-10 place-items-center rounded-xl border border-line text-ink">
              {menuOpen ? <span className="text-xl">×</span> : <span className="text-xl">☰</span>}
            </button>
          </div>
        </div>
        {menuOpen && <div className="border-t border-line pt-3 mt-3">
          <nav aria-label="Navegacion principal" className="grid gap-1">{renderLinks(true)}</nav>
          {!isInstalled && (installPrompt ? <button onClick={() => void installApp()} className="mt-3 w-full rounded-xl border border-accent/50 px-3 py-2.5 text-left text-sm font-semibold text-accent">Instalar VaRapando</button> : <p className="mt-3 px-3 text-xs text-muted">Instala desde el menú del navegador: «Añadir a pantalla de inicio» o «Instalar aplicación».</p>)}
          <div className="mt-3 border-t border-line pt-3">
            {user ? <div className="flex items-center justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{user.username}</p><p className="text-xs text-muted">{user.role === 'creator' ? 'Creadora' : user.role === 'admin' ? 'Administracion' : 'Miembro'}</p></div><button onClick={() => { logout(); setMenuOpen(false) }} className="rounded-lg px-3 py-2 text-sm text-muted hover:bg-surface hover:text-ink">Cerrar sesion</button></div> : <Link to="/login" onClick={() => setMenuOpen(false)} className="block rounded-xl bg-accent px-4 py-3 text-center text-sm font-bold text-on-accent">Entrar o crear cuenta</Link>}
          </div>
        </div>}
      </header>

      <aside className="hidden w-64 shrink-0 border-r border-line bg-bg px-4 py-6 md:flex md:flex-col">
        <Link to="/" className="mb-10 flex items-center gap-3 px-1">
          <img src="/brand/varapando-icon.svg" alt="" className="size-11 shrink-0" />
          <span className="whitespace-nowrap font-display text-[19px] font-bold tracking-tight">{APP_NAME}</span>
        </Link>
        <button onClick={toggleTheme} aria-label={`Cambiar a tema ${theme === 'dark' ? 'claro' : 'oscuro'}`} className="mb-6 flex items-center justify-between rounded-xl border border-line bg-surface px-3 py-2.5 text-sm font-medium text-ink"><span>Apariencia</span><span>{theme === 'dark' ? 'Tema claro' : 'Tema oscuro'}</span></button>
        <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">Menu principal</p>
        <nav aria-label="Navegacion principal" className="grid gap-1">{renderLinks()}</nav>
        {!isInstalled && (installPrompt ? <button onClick={() => void installApp()} className="mt-4 rounded-xl border border-accent/50 px-3 py-2.5 text-left text-sm font-semibold text-accent">Instalar VaRapando</button> : <p className="mt-3 px-3 text-xs leading-5 text-muted">Instala desde el menú del navegador en tu celular o computadora.</p>)}
        <div className="mt-auto">
          {user ? <>
            <Link to="/wallet" className="mb-3 block rounded-2xl border border-line bg-surface p-4 transition hover:border-accent/50">
              <p className="text-xs text-muted">Balance disponible</p><p className="mt-1 inline-flex items-center gap-1.5 font-display text-lg font-bold text-accent"><CurrencyMark className="size-6" />{wallet ? formatCredits(wallet.balance) : CURRENCY_NAME}</p><p className="mt-2 text-[11px] text-muted">Recargar saldo <span aria-hidden="true">→</span></p>
            </Link>
            <div className="flex items-center justify-between gap-2 border-t border-line pt-4">
              <Link to="/profile" className="flex min-w-0 items-center gap-2">
                {user.profile_image && !avatarFailed ? <img src={user.profile_image} alt="" onError={() => setAvatarFailed(true)} className="size-9 shrink-0 rounded-full border border-line object-cover" /> : <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface font-semibold text-accent">{user.username.slice(0, 1).toUpperCase()}</span>}
                <span className="min-w-0"><span className="block truncate text-sm font-semibold">{user.username}</span><span className="block text-xs text-muted">{user.role === 'creator' ? 'Creador' : user.role === 'admin' ? 'Administración' : 'Fan'}</span></span>
              </Link>
              <button onClick={logout} className="rounded-lg px-2 py-2 text-xs text-muted hover:bg-surface hover:text-ink">Salir</button>
            </div>
          </> : <Link to="/login" className="block rounded-xl bg-accent px-4 py-3 text-center text-sm font-bold text-on-accent">Entrar o crear cuenta</Link>}
        </div>
      </aside>
      <main className="min-h-0 flex-1 overflow-y-auto"><Outlet /></main>
      <PromotedChannelPopup />
    </div>
  )
}
