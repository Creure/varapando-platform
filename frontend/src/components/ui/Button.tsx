import type { ButtonHTMLAttributes } from 'react'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'quiet'; busy?: boolean }

export function Button({ variant = 'primary', busy, className = '', children, disabled, ...rest }: Props) {
  const look =
    variant === 'primary'
      ? 'bg-accent text-on-accent hover:brightness-110'
      : 'border border-line text-ink hover:bg-surface'
  return (
    <button
      {...rest}
      disabled={disabled || busy}
      className={`inline-flex items-center justify-center gap-2 rounded-[10px] px-4 py-2.5 text-sm font-semibold transition disabled:opacity-50 ${look} ${className}`}
    >
      {busy ? 'Un momento…' : children}
    </button>
  )
}
