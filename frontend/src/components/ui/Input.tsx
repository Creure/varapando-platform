import type { InputHTMLAttributes } from 'react'

type Props = InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }

export function Input({ label, hint, id, className = '', ...rest }: Props) {
  const key = id ?? `f-${label}`
  return (
    <div className={className}>
      <label htmlFor={key} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <input
        id={key}
        {...rest}
        className="min-h-12 w-full rounded-xl border border-line bg-surface px-4 py-3 text-base placeholder:text-muted transition focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 sm:text-sm"
      />
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  )
}
