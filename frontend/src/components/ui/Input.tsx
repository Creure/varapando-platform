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
        className="w-full rounded-[10px] border border-line bg-surface px-3 py-2.5 text-sm placeholder:text-muted"
      />
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  )
}
