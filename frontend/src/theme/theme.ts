import type { CSSProperties } from 'react'

export type Layout = 'classic' | 'grid' | 'magazine'
export type FontChoice = 'display' | 'sans' | 'serif'

export interface CreatorTheme {
  background: string
  surface: string
  text: string
  accent: string
  layout: Layout
  font: FontChoice
}

export const DEFAULT_THEME: CreatorTheme = {
  background: '#100B18',
  surface: '#1D1327',
  text: '#FFF4F7',
  accent: '#FF3E9D',
  layout: 'classic',
  font: 'display',
}

export const FONT_STACKS: Record<FontChoice, string> = {
  display: '"Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif',
  sans: '"Instrument Sans", ui-sans-serif, system-ui, sans-serif',
  serif: '"Newsreader", Georgia, serif',
}

export const PRESETS: { name: string; theme: Omit<CreatorTheme, 'layout' | 'font'> }[] = [
  { name: 'VaRapando', theme: { background: '#100B18', surface: '#1D1327', text: '#FFF4F7', accent: '#FF3E9D' } },
  { name: 'Ciruela', theme: { background: '#1E1226', surface: '#2C1B38', text: '#F3E9F7', accent: '#F2D45C' } },
  { name: 'Mango', theme: { background: '#1B1208', surface: '#2A1D0E', text: '#FBEFD9', accent: '#FFA630' } },
  { name: 'Hielo', theme: { background: '#EEF3F6', surface: '#FFFFFF', text: '#14212B', accent: '#0A7CFF' } },
]

function luminance(hex: string) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const [r, g, b] = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Convierte un tema en variables CSS para un contenedor con data-themed. */
export function themeStyle(t: Partial<CreatorTheme> = {}): CSSProperties {
  const theme = { ...DEFAULT_THEME, ...t }
  return {
    '--bg': theme.background,
    '--surface': theme.surface,
    '--ink': theme.text,
    '--accent': theme.accent,
    '--on-accent': luminance(theme.accent) > 0.4 ? '#0B1418' : '#FFFFFF',
    '--heading': FONT_STACKS[theme.font],
  } as CSSProperties
}
