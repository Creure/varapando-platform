import { useEffect, useState, type ReactNode } from 'react'
import { APP_NAME } from '../../config'

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

const DISMISS_KEY = 'varapando-pwa-prompt-dismissed-at'
const PROMPT_COOLDOWN = 7 * 24 * 60 * 60 * 1000

function isInstalledPwa() {
  const standalone = window.matchMedia('(display-mode: standalone)').matches
    || window.matchMedia('(display-mode: fullscreen)').matches
    || window.matchMedia('(display-mode: minimal-ui)').matches
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
  return standalone || iosStandalone
}

function wasRecentlyDismissed() {
  try {
    const dismissedAt = Number(localStorage.getItem(DISMISS_KEY))
    return Number.isFinite(dismissedAt) && Date.now() - dismissedAt < PROMPT_COOLDOWN
  } catch {
    return false
  }
}

export function PwaInstallGate({ children }: { children: ReactNode }) {
  const [installed, setInstalled] = useState(false)
  const [showPrompt, setShowPrompt] = useState(false)
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null)
  const [showIosSteps, setShowIosSteps] = useState(false)
  const [installing, setInstalling] = useState(false)
  const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

  useEffect(() => {
    if (import.meta.env.DEV) return

    const currentlyInstalled = isInstalledPwa()
    setInstalled(currentlyInstalled)
    if (!currentlyInstalled && !wasRecentlyDismissed()) {
      const timer = window.setTimeout(() => setShowPrompt(true), 1200)
      const onBeforeInstallPrompt = (event: Event) => {
        event.preventDefault()
        setInstallPrompt(event as InstallPromptEvent)
      }
      const onAppInstalled = () => {
        setInstalled(true)
        setShowPrompt(false)
        setInstallPrompt(null)
      }

      window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt)
      window.addEventListener('appinstalled', onAppInstalled)
      return () => {
        window.clearTimeout(timer)
        window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt)
        window.removeEventListener('appinstalled', onAppInstalled)
      }
    }

    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as InstallPromptEvent)
    }
    const onAppInstalled = () => {
      setInstalled(true)
      setShowPrompt(false)
      setInstallPrompt(null)
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt)
    window.addEventListener('appinstalled', onAppInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt)
      window.removeEventListener('appinstalled', onAppInstalled)
    }
  }, [])

  function dismiss() {
    setShowPrompt(false)
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())) } catch { /* Storage may be disabled. */ }
  }

  async function install() {
    if (!installPrompt || installing) return
    setInstalling(true)
    try {
      await installPrompt.prompt()
      await installPrompt.userChoice
      dismiss()
    } catch {
      dismiss()
    } finally {
      setInstallPrompt(null)
      setInstalling(false)
    }
  }

  return <>
    {children}
    {showPrompt && !installed && <div className="fixed inset-0 z-[100] grid place-items-center bg-black/65 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) dismiss() }}>
      <section role="dialog" aria-modal="true" aria-labelledby="pwa-install-title" className="relative w-full max-w-md rounded-3xl border border-line bg-surface p-6 text-ink shadow-2xl sm:p-8">
        <button type="button" onClick={dismiss} aria-label="Seguir usando VaRapando en el navegador" className="absolute right-4 top-4 grid size-9 place-items-center rounded-full text-xl text-muted hover:bg-bg hover:text-ink">×</button>
        <div className="flex items-center gap-3">
          <img src="/brand/varapando-icon.svg" alt="" className="size-11" />
          <span className="font-display text-xl font-bold">{APP_NAME}</span>
        </div>
        <h2 id="pwa-install-title" className="mt-6 font-display text-2xl font-bold">Lleva VaRapando contigo</h2>
        <p className="mt-2 text-sm leading-6 text-muted">Instala la aplicación para abrirla desde tu pantalla de inicio. También puedes seguir usando la página web.</p>

        {installPrompt ? <button type="button" disabled={installing} onClick={() => void install()} className="mt-5 w-full rounded-xl bg-accent px-5 py-3.5 text-sm font-bold text-on-accent transition hover:brightness-110 disabled:opacity-60">{installing ? 'Abriendo instalación…' : 'Instalar VaRapando'}</button> : isIos ? <>
          <button type="button" onClick={() => setShowIosSteps((show) => !show)} aria-expanded={showIosSteps} className="mt-5 w-full rounded-xl bg-accent px-5 py-3.5 text-sm font-bold text-on-accent">{showIosSteps ? 'Ocultar instrucciones' : 'Ver cómo instalar'}</button>
          {showIosSteps && <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-5 text-muted"><li>En Safari, toca el botón Compartir.</li><li>Elige «Añadir a pantalla de inicio».</li><li>Confirma y abre VaRapando desde el nuevo icono.</li></ol>}
        </> : <p className="mt-5 rounded-xl border border-line bg-bg p-3 text-sm leading-5 text-muted">Para instalarla, abre el menú del navegador y elige «Instalar aplicación» o «Añadir a pantalla de inicio».</p>}

        <button type="button" onClick={dismiss} className="mt-3 w-full rounded-xl border border-line px-5 py-3 text-sm font-semibold text-muted transition hover:bg-bg hover:text-ink">Seguir usando la web</button>
      </section>
    </div>}
  </>
}
