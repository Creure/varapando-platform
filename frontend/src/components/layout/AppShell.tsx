import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { APP_NAME, CURRENCY_NAME } from '../../config'
import { useAuth } from '../../context/AuthContext'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../services/api'
import type { Wallet } from '../../services/types'
import { formatCredits } from '../../utils/format'
import { CurrencyMark } from '../ui/CurrencyMark'
import { PromotedChannelPopup } from '../ads/PromotedChannelPopup'

type Item = { to: string; label: string; end?: boolean; icon: string }

function NavIcon({ icon }: { icon: string }) {
  const paths: Record<string, string> = {
    discover: 'M3 10.8 12 3l9 7.8M5.5 9v11h13V9M9 20v-6h6v6',
    members: 'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM20 8v6M23 11h-6',
    wallet: 'M3 6.5A2.5 2.5 0 0 1 5.5 4H21v16H5.5A2.5 2.5 0 0 1 3 17.5v-11ZM3 7h18M16 13h2',
    studio: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z',
    admin: 'M12 3 4 6v5c0 5 3.4 8.5 8 10 4.6-1.5 8-5 8-10V6l-8-3ZM9 12l2 2 4-4',
  }
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-[18px] shrink-0"><path d={paths[icon] ?? paths.discover} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
}

export function AppShell() {
  const { user, logout } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const { data: wallet } = useAsync(() => user ? api.get<Wallet>('/wallet/') : Promise.resolve(null), [user?.id])
  const items: Item[] = [
    { to: '/', label: 'Descubrir', end: true, icon: 'discover' },
    ...(user ? [
      { to: '/memberships', label: 'Mis membresias', icon: 'members' },
      { to: '/wallet', label: 'Monedero', icon: 'wallet' },
    ] : []),
    ...(user?.role === 'creator' ? [{ to: '/studio', label: 'Mi estudio', icon: 'studio' }] : []),
    ...(user?.role === 'admin' ? [{ to: '/admin/users', label: 'Usuarios', icon: 'admin' }] : []),
  ]
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-accent/10 text-accent' : 'text-muted hover:bg-surface hover:text-ink'}`
  const renderLinks = (mobile = false) => items.map((item) => (
    <NavLink key={item.to} to={item.to} end={item.end} onClick={() => mobile && setMenuOpen(false)} className={linkClass}>
      <NavIcon icon={item.icon} />{item.label}
      {item.to === '/wallet' && wallet && <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-bg px-2 py-0.5 text-[10px] font-semibold text-ink"><CurrencyMark className="size-4" />{wallet.balance.toLocaleString('es-DO')}</span>}
    </NavLink>
  ))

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
            <button onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? 'Cerrar menu' : 'Abrir menu'} aria-expanded={menuOpen} className="grid size-10 place-items-center rounded-xl border border-line text-ink">
              {menuOpen ? <span className="text-xl">×</span> : <span className="text-xl">☰</span>}
            </button>
          </div>
        </div>
        {menuOpen && <div className="border-t border-line pt-3 mt-3">
          <nav aria-label="Navegacion principal" className="grid gap-1">{renderLinks(true)}</nav>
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
        <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">Menu principal</p>
        <nav aria-label="Navegacion principal" className="grid gap-1">{renderLinks()}</nav>
        <div className="mt-auto">
          {user ? <>
            <Link to="/wallet" className="mb-3 block rounded-2xl border border-line bg-surface p-4 transition hover:border-accent/50">
              <p className="text-xs text-muted">Balance disponible</p><p className="mt-1 inline-flex items-center gap-1.5 font-display text-lg font-bold text-accent"><CurrencyMark className="size-6" />{wallet ? formatCredits(wallet.balance) : CURRENCY_NAME}</p><p className="mt-2 text-[11px] text-muted">Recargar saldo <span aria-hidden="true">→</span></p>
            </Link>
            <div className="flex items-center justify-between gap-2 border-t border-line pt-4">
              <div className="min-w-0"><p className="truncate text-sm font-semibold">{user.username}</p><p className="text-xs text-muted">{user.role === 'creator' ? 'Creadora' : user.role === 'admin' ? 'Administracion' : 'Miembro'}</p></div>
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
