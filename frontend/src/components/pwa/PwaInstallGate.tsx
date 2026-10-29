import { useEffect, useState, type ReactNode } from 'react'
import { APP_NAME } from '../../config'

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

function isInstalledPwa() {
  const standalone = window.matchMedia('(display-mode: standalone)').matches
    || window.matchMedia('(display-mode: fullscreen)').matches
    || window.matchMedia('(display-mode: minimal-ui)').matches
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
  return standalone || iosStandalone
}

export function PwaInstallGate({ children }: { children: ReactNode }) {
  const [installed, setInstalled] = useState<boolean | null>(() => import.meta.env.DEV ? true : null)
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null)
  const [installCompleted, setInstallCompleted] = useState(false)
  const [installing, setInstalling] = useState(false)
  const [installFeedback, setInstallFeedback] = useState('')
  const [showIosSteps, setShowIosSteps] = useState(false)
  const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

  useEffect(() => {
    if (import.meta.env.DEV) return
    setInstalled(isInstalledPwa())

    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as InstallPromptEvent)
    }
    const onAppInstalled = () => {
      setInstallCompleted(true)
      setInstallFeedback('')
      setInstallPrompt(null)
      // The browser tab stays outside the installed app. Unlock only when the
      // user opens the standalone app and display-mode detection succeeds.
    }

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt)
    window.addEventListener('appinstalled', onAppInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt)
      window.removeEventListener('appinstalled', onAppInstalled)
    }
  }, [])

  async function install() {
    if (!installPrompt || installing) return
    setInstalling(true)
    setInstallFeedback('')
    try {
      await installPrompt.prompt()
      const choice = await installPrompt.userChoice
      if (choice.outcome === 'accepted') {
        setInstallFeedback('Sigue la confirmación del navegador. Después abre VaRapando desde el icono instalado.')
      } else {
        setInstallFeedback('La instalación se canceló. Puedes iniciarla desde el menú del navegador.')
      }
    } catch {
      setInstallFeedback('El navegador no abrió el instalador. Usa el menú del navegador para instalar VaRapando.')
    } finally {
      setInstallPrompt(null)
      setInstalling(false)
    }
  }

  if (installed === null) return <div className="min-h-screen bg-bg" />
  if (installed) return children

  return (
    <main className="grid min-h-screen place-items-center bg-bg px-5 py-10 text-ink">
      <section className="w-full max-w-lg rounded-3xl border border-line bg-surface p-6 shadow-2xl shadow-black/20 sm:p-9">
        <div className="flex items-center gap-3">
          <img src="/brand/varapando-icon.svg" alt="" className="size-11" />
          <span className="font-display text-xl font-bold">{APP_NAME}</span>
        </div>
        <div className="mt-8 grid size-16 place-items-center rounded-2xl border border-accent/25 bg-accent/10 text-accent">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-8"><rect x="5" y="3" width="14" height="18" rx="2.5" stroke="currentColor" strokeWidth="1.7"/><path d="M9 6h6m-4 12h2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg>
        </div>
        <p className="mt-6 text-xs font-semibold uppercase tracking-[0.16em] text-accent">Aplicación requerida</p>
        <h1 className="mt-2 font-display text-3xl font-bold">Instala VaRapando para continuar</h1>
        <p className="mt-3 text-sm leading-6 text-muted">Para usar la plataforma, instálala en este dispositivo y vuelve a abrirla desde su icono.</p>

        {installPrompt ? <button type="button" disabled={installing} onClick={() => void install()} className="mt-6 w-full rounded-xl bg-accent px-5 py-3.5 text-sm font-bold text-on-accent transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60">{installing ? 'Abriendo instalación…' : 'Instalar aplicación'}</button> : isIos && <button type="button" onClick={() => setShowIosSteps((show) => !show)} aria-expanded={showIosSteps} className="mt-6 w-full rounded-xl bg-accent px-5 py-3.5 text-sm font-bold text-on-accent transition hover:brightness-110">{showIosSteps ? 'Ocultar instrucciones' : 'Instalar en iPhone o iPad'}</button>}
        {installFeedback && <p role="status" className="mt-3 rounded-xl border border-line bg-bg p-3 text-sm leading-5 text-muted">{installFeedback}</p>}

        <div className="mt-6 rounded-2xl border border-line bg-bg p-4">
          <h2 className="text-sm font-semibold">{isIos ? 'Instalar desde Safari' : 'Cómo instalar'}</h2>
          {installCompleted && <p role="status" className="mt-2 rounded-lg bg-accent/10 p-3 text-sm text-accent">La instalación terminó. Cierra esta pestaña y abre VaRapando desde el icono nuevo.</p>}
          <ol className={`mt-3 space-y-2 text-sm leading-5 text-muted ${isIos && !showIosSteps ? 'hidden' : ''}`}>
            {isIos ? <>
              <li><span className="font-semibold text-ink">1.</span> En Safari, toca el botón Compartir.</li>
              <li><span className="font-semibold text-ink">2.</span> Elige “Añadir a pantalla de inicio”.</li>
              <li><span className="font-semibold text-ink">3.</span> Confirma y abre VaRapando desde el nuevo icono.</li>
            </> : <>
              <li><span className="font-semibold text-ink">1.</span> Usa el botón Instalar si aparece arriba.</li>
              <li><span className="font-semibold text-ink">2.</span> Si no aparece, abre el menú del navegador y elige “Instalar aplicación” o “Añadir a pantalla de inicio”.</li>
              <li><span className="font-semibold text-ink">3.</span> Abre VaRapando desde el icono instalado.</li>
            </>}
          </ol>
        </div>
        <p className="mt-5 text-center text-xs text-muted">En computadora, instala desde Chrome o Edge. En iPhone y iPad, usa Safari.</p>
      </section>
    </main>
  )
}
