import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { ErrorNote } from '../../components/ui/EmptyState'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../services/api'

export function ProfileSettingsPage() {
  const { user, refresh } = useAuth()
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!file) { setPreview(null); return }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  if (!user) return <section className="mx-auto max-w-xl p-6 sm:p-10"><h1 className="font-display text-3xl font-bold">Mi perfil</h1><p className="mt-3 text-muted">Inicia sesión para editar tu foto de perfil.</p><Link to="/login" className="mt-5 inline-flex rounded-xl bg-accent px-5 py-3 font-semibold text-on-accent">Entrar</Link></section>

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!file) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const payload = new FormData()
      payload.append('profile_image', file)
      await api.patch('/auth/me/', payload)
      await refresh()
      setFile(null)
      setNotice('La foto de perfil se guardó correctamente.')
    } catch (e) { setError((e as Error).message) }
    finally { setBusy(false) }
  }

  const image = preview || user.profile_image
  return <section className="mx-auto max-w-2xl p-4 sm:p-8">
    <p className="text-sm font-semibold uppercase tracking-[0.16em] text-accent">Tu cuenta</p>
    <h1 className="mt-1 font-display text-3xl font-bold">Mi perfil</h1>
    <p className="mt-2 text-sm text-muted">Personaliza cómo aparece tu cuenta en VaRapando.</p>
    <form onSubmit={(event) => void save(event)} className="mt-6 rounded-2xl border border-line bg-surface p-5 sm:p-7">
      <div className="flex flex-wrap items-center gap-5">
        {image ? <img src={image} alt={`Foto de perfil de ${user.username}`} className="size-24 rounded-full border border-line bg-bg object-cover" /> : <div aria-label="Sin foto de perfil" className="grid size-24 place-items-center rounded-full border border-line bg-bg font-display text-3xl font-bold text-accent">{user.username.slice(0, 1).toUpperCase()}</div>}
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{user.username}</p>
          <p className="mt-1 text-sm text-muted">{user.role === 'creator' ? 'Creador de contenido' : user.role === 'admin' ? 'Administrador' : 'Fan'}</p>
        </div>
      </div>
      <label className="mt-6 block text-sm font-medium">Foto de perfil
        <input className="mt-2 block w-full rounded-xl border border-line bg-bg p-3 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-accent file:px-3 file:py-2 file:font-semibold file:text-on-accent" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(event) => { setFile(event.target.files?.[0] ?? null); setNotice(''); setError('') }} />
        <span className="mt-2 block text-xs text-muted">JPG, PNG, WebP o GIF. Máximo 5 MB.</span>
      </label>
      {error && <div className="mt-4"><ErrorNote message={error} /></div>}
      {notice && <p role="status" className="mt-4 text-sm text-emerald-500">{notice}</p>}
      <Button type="submit" busy={busy} disabled={!file} className="mt-5">Guardar foto</Button>
    </form>
  </section>
}
