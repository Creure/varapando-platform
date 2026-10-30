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
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold shadow-sm transition duration-200 active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-50 ${look} ${className}`}
    >
      {busy ? 'Un momento…' : children}
    </button>
  )
}
