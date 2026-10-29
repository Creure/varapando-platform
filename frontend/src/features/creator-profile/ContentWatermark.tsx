import { useAuth } from '../../context/AuthContext'

export function ContentWatermark({ show = true }: { show?: boolean }) {
  const { user } = useAuth()
  if (!show || !user) return null
  const stamp = `@${user.username} · VA RAPANDO`

  return <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 grid select-none grid-cols-2 place-items-center overflow-hidden opacity-20">
    {[0, 1, 2, 3, 4, 5].map((item) => <span key={item} className="-rotate-12 whitespace-nowrap rounded bg-black/20 px-2 py-1 text-[10px] font-semibold tracking-wide text-white drop-shadow sm:text-xs">{stamp}</span>)}
  </div>
}
