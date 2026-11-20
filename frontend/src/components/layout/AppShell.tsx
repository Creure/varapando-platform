import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { APP_NAME } from '../../config'
import { useAuth } from '../../context/AuthContext'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../services/api'
import type { Wallet } from '../../services/types'
import { formatCredits } from '../../utils/format'
import { CurrencyMark } from '../ui/CurrencyMark'
import { PromotedChannelPopup } from '../ads/PromotedChannelPopup'

type Item = { to: string; label: string; end?: boolean; icon: string; featured?: boolean }
type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }> }
type Theme = 'dark' | 'light' | 'ocean' | 'violet'
const THEMES: { id: Theme; label: string; color: string }[] = [
  { id: 'dark', label: 'Noche', color: '#fb4f9a' },
  { id: 'light', label: 'Claro', color: '#cb286e' },
  { id: 'ocean', label: 'Océano', color: '#39c5e8' },
  { id: 'violet', label: 'Violeta', color: '#b18aff' },
]

function NavIcon({ icon, className = 'size-[18px]' }: { icon: string; className?: string }) {
  const paths: Record<string, string> = {
    discover: 'M3 10.8 12 3l9 7.8M5.5 9v11h13V9M9 20v-6h6v6',
    profile: 'M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z',
    members: 'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM20 8v6M23 11h-6',
    wallet: 'M3 6.5A2.5 2.5 0 0 1 5.5 4H21v16H5.5A2.5 2.5 0 0 1 3 17.5v-11ZM3 7h18M16 13h2',
    studio: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z',
    admin: 'M12 3 4 6v5c0 5 3.4 8.5 8 10 4.6-1.5 8-5 8-10V6l-8-3ZM9 12l2 2 4-4',
    feed: 'M5 5.5A1.5 1.5 0 0 1 6.5 4h11A1.5 1.5 0 0 1 19 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5v-13ZM10 8.5l5 3.5-5 3.5v-7Z',
    logout: 'M10 17l5-5-5-5m5 5H3m9-9h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7',
  }
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={`${className} shrink-0`}><path d={paths[icon] ?? paths.discover} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
}

export function AppShell() {
  const { user, loading, logout } = useAuth()
  const location = useLocation()
  const isForYouRoute = location.pathname === '/for-you'
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchText, setSearchText] = useState(() => new URLSearchParams(location.search).get('q') ?? '')
  const [avatarFailed, setAvatarFailed] = useState(false)
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null)
  const [isInstalled, setIsInstalled] = useState(false)
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      const saved = localStorage.getItem('varapando-theme')
      return THEMES.some(option => option.id === saved) ? saved as Theme : 'dark'
    } catch { return 'dark' }
  })

  useEffect(() => setAvatarFailed(false), [user?.profile_image])
  useEffect(() => setSearchText(new URLSearchParams(location.search).get('q') ?? ''), [location.search])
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
    const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (themeColor) themeColor.content = theme === 'light' ? '#f5f6f8' : theme === 'ocean' ? '#0c1521' : theme === 'violet' ? '#130f1e' : '#111113'
    try { localStorage.setItem('varapando-theme', theme) } catch { /* El tema sigue activo durante esta sesión. */ }
  }, [theme])
  const cycleTheme = () => setTheme(current => THEMES[(THEMES.findIndex(option => option.id === current) + 1) % THEMES.length].id)
  const { data: wallet } = useAsync(() => user ? api.get<Wallet>('/wallet/') : Promise.resolve(null), [user?.id])
  const items: Item[] = [
    ...(user ? (user.role !== 'admin' ? [{ to: '/for-you', label: 'Para ti', icon: 'feed' }] : []) : [{ to: '/for-you', label: 'Para ti', icon: 'feed' }]),
    ...(user ? [{ to: '/', label: 'Descubrir', end: true, icon: 'discover' }] : []),
    ...(user ? [
      { to: '/profile', label: 'Mi perfil', icon: 'profile' },
      ...(user.role === 'fan' ? [{ to: '/memberships', label: 'Mis membresias', icon: 'members' }] : []),
      { to: '/wallet', label: user.role === 'creator' ? 'Ingresos' : user.role === 'admin' ? 'Tesorería' : 'Monedero', icon: 'wallet' },
    ] : []),
    ...(user?.role === 'creator' ? [{ to: '/studio', label: 'Mi estudio', icon: 'studio' }] : []),
    ...(user?.role === 'admin' ? [
      { to: '/admin/users', label: 'Usuarios', icon: 'admin' },
      { to: '/admin/login-history', label: 'Inicios de sesión', icon: 'admin' },
      { to: '/admin/memberships', label: 'Membresías', icon: 'members' },
      { to: '/admin/ads', label: 'Anuncios', icon: 'admin' },
      { to: '/admin/wallet', label: 'Administrar saldo', icon: 'wallet' },
      { to: '/admin/payments', label: 'Pasarela de pago', icon: 'wallet' },
    ] : []),
  ]
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-accent/10 text-accent' : 'text-muted hover:bg-surface hover:text-ink'}`
  const quickNavItems: Item[] = user?.role === 'admin' ? [
    { to: '/', label: 'Inicio', icon: 'discover', end: true },
    { to: '/wallet', label: 'Tesorería', icon: 'wallet' },
    { to: '/admin/users', label: 'Usuarios', icon: 'admin' },
    { to: '/admin/login-history', label: 'Accesos', icon: 'admin' },
    { to: '/admin/memberships', label: 'Membresías', icon: 'members' },
  ] : user?.role === 'creator' ? [
    { to: '/', label: 'Inicio', icon: 'discover', end: true },
    { to: '/wallet', label: 'Ingresos', icon: 'wallet' },
    { to: '/for-you', label: 'Para ti', icon: 'feed', featured: true },
    { to: '/studio', label: 'Estudio', icon: 'studio' },
    { to: user.handle ? `/c/${user.handle}` : '/profile', label: 'Canal', icon: 'profile' },
  ] : user ? [
    { to: '/', label: 'Inicio', icon: 'discover', end: true },
    { to: '/memberships', label: 'Membresías', icon: 'members' },
    { to: '/for-you', label: 'Para ti', icon: 'feed', featured: true },
    { to: '/wallet', label: 'Monedero', icon: 'wallet' },
    { to: '/profile', label: 'Perfil', icon: 'profile' },
  ] : [
    { to: '/login', label: 'Entrar', icon: 'profile' },
    { to: '/for-you', label: 'Para ti', icon: 'feed', featured: true },
    { to: '/login?mode=register', label: 'Crear cuenta', icon: 'members' },
  ]
  const renderLinks = (mobile = false) => items.map((item) => (
    <NavLink key={`${item.to}-${item.label}`} to={item.to} end={item.end} onClick={() => mobile && setMenuOpen(false)} className={linkClass}>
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

  function signOut() {
    logout()
    setMenuOpen(false)
    navigate('/for-you', { replace: true })
  }

  function searchCreators(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const query = searchText.trim()
    navigate(query ? `/?q=${encodeURIComponent(query)}` : '/')
  }

  if (!user && location.pathname !== '/login') {
    if (loading) return <div className="min-h-screen bg-bg" />
    if (!isForYouRoute) return <Navigate to="/for-you" replace />
  }

  return (
    <div className={`${isForYouRoute ? 'flex h-dvh min-h-0 flex-col md:h-full' : 'flex min-h-full flex-col md:h-full'}`}>
      <header className="sticky top-0 z-40 hidden h-[72px] items-center gap-6 border-b border-line bg-bg/90 px-6 backdrop-blur-xl md:flex">
        <Link to={user ? '/' : '/for-you'} className="flex w-56 shrink-0 items-center gap-3">
          <img src="/brand/varapando-icon.svg" alt="" className="size-10" />
          <span className="font-display text-lg font-bold tracking-tight">{APP_NAME}</span>
        </Link>
        {user && <form onSubmit={searchCreators} className="mx-auto flex h-12 w-full max-w-2xl overflow-hidden rounded-2xl border border-line bg-surface/80 shadow-sm transition focus-within:border-accent/70 focus-within:ring-2 focus-within:ring-accent/15">
          <input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Buscar creadoras y canales" aria-label="Buscar creadoras y canales" className="min-w-0 flex-1 bg-transparent px-5 text-sm outline-none placeholder:text-muted" />
          <button aria-label="Buscar" className="grid w-14 shrink-0 place-items-center border-l border-line bg-white/5 text-muted transition hover:text-accent"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5"><circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" strokeWidth="1.7"/><path d="m16 16 4.2 4.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg></button>
        </form>}
        <div className="flex w-56 shrink-0 items-center justify-end gap-3">
          {user ? <><Link to="/wallet" aria-label={`Saldo: ${wallet ? formatCredits(wallet.balance) : 'cargando'}`} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-2 text-xs font-semibold text-accent"><CurrencyMark className="size-4" />{wallet ? formatCredits(wallet.balance) : '—'}</Link><Link to="/profile" aria-label="Mi perfil" className="grid size-10 place-items-center overflow-hidden rounded-full border border-line bg-surface font-semibold text-accent">{user.profile_image && !avatarFailed ? <img src={user.profile_image} alt="" onError={() => setAvatarFailed(true)} className="size-full object-cover" /> : user.username.slice(0, 1).toUpperCase()}</Link><button type="button" onClick={signOut} title="Cerrar sesión" className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-xs font-semibold text-muted transition hover:bg-surface hover:text-accent"><NavIcon icon="logout" />Salir</button></> : <Link to="/login" className="rounded-full bg-accent px-4 py-2 text-sm font-bold text-on-accent">Entrar</Link>}
        </div>
      </header>
      <header className={`${isForYouRoute ? 'hidden' : 'sticky top-0 z-40 border-b border-line bg-bg/90 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur-xl'} md:hidden`}>
        <div className="flex items-center justify-between gap-3">
          <Link to={user ? '/' : '/for-you'} onClick={() => setMenuOpen(false)} className="flex items-center gap-2 font-display text-lg font-bold">
            <img src="/brand/varapando-icon.svg" alt="" className="size-10 shrink-0" />
            <span className="bg-gradient-to-r from-[#ff3e9d] to-[#ff9b35] bg-clip-text text-transparent">{APP_NAME}</span>
          </Link>
          <div className="flex items-center gap-2">
            {user && <Link to="/wallet" aria-label={`Saldo: ${wallet ? formatCredits(wallet.balance) : 'cargando'}`} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-2 text-xs font-semibold text-accent"><CurrencyMark className="size-4" />{wallet ? formatCredits(wallet.balance) : '—'}</Link>}
            <button onClick={cycleTheme} title={`Tema ${THEMES.find(option => option.id === theme)?.label}. Pulsa para cambiar`} aria-label={`Tema ${THEMES.find(option => option.id === theme)?.label}. Pulsa para cambiar`} className="grid size-11 shrink-0 place-items-center rounded-xl border border-line bg-surface text-ink">
              {theme === 'dark' ? <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none"><circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.8"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg> : <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none"><path d="M20.5 15.4A8.5 8.5 0 0 1 8.6 3.5 8.5 8.5 0 1 0 20.5 15.4Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/></svg>}
            </button>
            <button onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? 'Cerrar menu' : 'Abrir menu'} aria-expanded={menuOpen} className="grid size-10 place-items-center rounded-xl border border-line text-ink">
              {menuOpen ? <span className="text-xl">×</span> : <span className="text-xl">☰</span>}
            </button>
          </div>
        </div>
        {user && <form onSubmit={searchCreators} className="mt-3 flex h-10 overflow-hidden rounded-full border border-line bg-surface">
          <input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Buscar creadoras y canales" aria-label="Buscar creadoras y canales" className="min-w-0 flex-1 bg-transparent px-4 text-sm outline-none placeholder:text-muted" />
          <button aria-label="Buscar" className="grid w-12 place-items-center border-l border-line text-muted"><span aria-hidden="true">⌕</span></button>
        </form>}
        {menuOpen && <div className="border-t border-line pt-3 mt-3">
          <nav aria-label="Navegacion principal" className="grid gap-1">{renderLinks(true)}</nav>
          <div className="mt-3 rounded-2xl border border-line bg-surface/60 p-3"><p className="mb-2 text-xs font-semibold text-muted">Color de la aplicación</p><div className="grid grid-cols-4 gap-2">{THEMES.map(option => <button key={option.id} type="button" aria-label={`Tema ${option.label}`} aria-pressed={theme === option.id} onClick={() => setTheme(option.id)} className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl border text-[10px] ${theme === option.id ? 'border-accent bg-accent/10 text-ink' : 'border-line text-muted'}`}><span className="size-4 rounded-full" style={{ background: option.color }} /><span>{option.label}</span></button>)}</div></div>
          {!isInstalled && (installPrompt ? <button onClick={() => void installApp()} className="mt-3 w-full rounded-xl border border-accent/50 px-3 py-2.5 text-left text-sm font-semibold text-accent">Instalar VaRapando</button> : <p className="mt-3 px-3 text-xs text-muted">Instala desde el menú del navegador: «Añadir a pantalla de inicio» o «Instalar aplicación».</p>)}
          <div className="mt-3 border-t border-line pt-3">
            {user ? <div className="flex items-center justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{user.username}</p><p className="text-xs text-muted">{user.role === 'creator' ? 'Creadora' : user.role === 'admin' ? 'Administracion' : 'Miembro'}</p></div><button type="button" onClick={signOut} className="rounded-lg px-3 py-2 text-sm text-muted hover:bg-surface hover:text-ink">Cerrar sesión</button></div> : <Link to="/login" onClick={() => setMenuOpen(false)} className="block rounded-xl bg-accent px-4 py-3 text-center text-sm font-bold text-on-accent">Entrar o crear cuenta</Link>}
          </div>
        </div>}
      </header>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      <aside className="sticky top-[68px] hidden h-[calc(100vh-68px)] w-60 shrink-0 flex-col border-r border-line bg-bg px-3 py-5 lg:w-64 md:flex">
        <div className="mb-6 rounded-2xl border border-line bg-surface/60 p-3"><p className="mb-2 px-1 text-xs font-semibold text-muted">Color de la aplicación</p><div className="grid grid-cols-4 gap-2">{THEMES.map(option => <button key={option.id} type="button" title={option.label} aria-label={`Tema ${option.label}`} aria-pressed={theme === option.id} onClick={() => setTheme(option.id)} className={`grid min-h-10 place-items-center rounded-xl border ${theme === option.id ? 'border-accent bg-accent/10' : 'border-transparent hover:bg-bg'}`}><span className="size-4 rounded-full ring-2 ring-white/10" style={{ background: option.color }} /></button>)}</div></div>
        <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">Menu principal</p>
        <nav aria-label="Navegacion principal" className="grid gap-1">{renderLinks()}</nav>
        {!isInstalled && (installPrompt ? <button onClick={() => void installApp()} className="mt-4 rounded-xl border border-accent/50 px-3 py-2.5 text-left text-sm font-semibold text-accent">Instalar VaRapando</button> : <p className="mt-3 px-3 text-xs leading-5 text-muted">Instala desde el menú del navegador en tu celular o computadora.</p>)}
        <div className="mt-auto">
          {user ? <>
            <Link to="/wallet" className="mb-3 block rounded-2xl border border-line bg-surface p-4 transition hover:border-accent/50">
              <p className="text-xs text-muted">{user.role === 'creator' ? 'Ganancias disponibles' : user.role === 'admin' ? 'Ingresos de plataforma' : 'Balance disponible'}</p><p className="mt-1 inline-flex items-center gap-1.5 font-display text-lg font-bold text-accent"><CurrencyMark className="size-6" />{wallet ? formatCredits(wallet.balance) : '—'}</p><p className="mt-2 text-[11px] text-muted">{user.role === 'creator' ? 'Ver ingresos' : user.role === 'admin' ? 'Ver tesorería' : 'Recargar saldo'} <span aria-hidden="true">→</span></p>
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
      <main className={`${isForYouRoute ? 'min-h-0 flex-1 overflow-hidden pb-[calc(4.25rem+env(safe-area-inset-bottom))] md:overflow-y-auto md:pb-0' : 'min-h-0 flex-1 overflow-y-auto pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-0'}`}><Outlet /></main>
      </div>
      {(user || isForYouRoute) && location.pathname !== '/login' && <nav aria-label="Navegación rápida" className={`fixed inset-x-0 bottom-0 z-40 grid ${user ? 'grid-cols-5' : 'grid-cols-3'} items-end gap-1 border-t px-2 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-2xl md:hidden ${isForYouRoute ? 'border-white/10 bg-black/90 shadow-[0_-12px_36px_rgba(0,0,0,.42)]' : 'border-line/80 bg-bg/95 shadow-[0_-12px_36px_rgba(0,0,0,.22)]'}`}>
        {quickNavItems.map(item => <NavLink key={`${item.to}-${item.label}`} to={item.to} end={item.end} className={({ isActive }) => item.featured
          ? `relative -mt-5 flex min-h-[4.2rem] flex-col items-center justify-end gap-0.5 px-1 pb-0.5 text-[10px] font-bold transition ${isActive ? 'text-accent' : 'text-muted hover:text-ink'}`
          : `relative flex min-h-[3.35rem] flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-semibold transition ${isActive ? 'text-accent' : 'text-muted hover:bg-surface hover:text-ink'}`}>
          {item.featured
            ? <span className="grid size-[3.35rem] place-items-center rounded-full border-[3px] border-bg bg-gradient-to-br from-accent via-[#f73591] to-[#c91f77] text-white shadow-[0_5px_18px_rgba(245,45,142,.4)] ring-1 ring-accent/40 transition-transform active:scale-95"><NavIcon icon={item.icon} className="size-7" /></span>
            : <NavIcon icon={item.icon} />}
          <span className="max-w-full truncate">{item.label}</span>
        </NavLink>)}
      </nav>}
      <PromotedChannelPopup />
    </div>
  )
}
