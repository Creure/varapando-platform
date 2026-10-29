import type { ReactNode } from 'react'

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line px-6 py-10">
      <h3 className="font-display text-lg font-bold">{title}</h3>
      {children && <p className="mt-1 max-w-md text-sm text-muted">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-surface ${className}`} aria-hidden />
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <p role="alert" className="rounded-[10px] border border-accent/50 px-3 py-2 text-sm">
      {message}
    </p>
  )
}
