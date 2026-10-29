export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const TOKEN_KEY = 'token'
const VIEWER_KEY = 'varapando-viewer-id'
export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (t: string | null) =>
  t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY)

function getViewerId() {
  try {
    const saved = localStorage.getItem(VIEWER_KEY)
    if (saved) return saved
    const created = crypto.randomUUID()
    localStorage.setItem(VIEWER_KEY, created)
    return created
  } catch { return '' }
}

function messageFrom(data: unknown): string {
  if (data && typeof data === 'object') {
    const d = data as Record<string, unknown>
    if (typeof d.detail === 'string') return d.detail
    const first = Object.values(d)[0]
    if (Array.isArray(first) && typeof first[0] === 'string') return first[0]
    if (typeof first === 'string') return first
  }
  return 'Algo salió mal. Inténtalo de nuevo.'
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {}
  const token = getToken()
  if (token) headers.Authorization = `Token ${token}`
  const viewerId = getViewerId()
  if (viewerId) headers['X-Viewer-ID'] = viewerId
  let payload: BodyInit | undefined
  if (body instanceof FormData) payload = body
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  const res = await fetch(`/api${path}`, { method, headers, body: payload })
  const data = res.status === 204 ? null : await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, messageFrom(data))
  return data as T
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  delete: <T>(path: string) => request<T>('DELETE', path),
  upload: <T>(path: string, body: FormData, onProgress: (percent: number) => void, method: 'POST' | 'PATCH' = 'POST') =>
    new Promise<T>((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open(method, `/api${path}`)
      const token = getToken()
      if (token) xhr.setRequestHeader('Authorization', `Token ${token}`)
      xhr.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable) onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)))
      })
      xhr.addEventListener('load', () => {
        const data = xhr.responseText ? (() => { try { return JSON.parse(xhr.responseText) as unknown } catch { return null } })() : null
        if (xhr.status < 200 || xhr.status >= 300) {
          reject(new ApiError(xhr.status, messageFrom(data)))
          return
        }
        resolve(data as T)
      })
      xhr.addEventListener('error', () => reject(new ApiError(0, 'No se pudo completar la carga. Revisa tu conexión e inténtalo otra vez.')))
      xhr.addEventListener('abort', () => reject(new ApiError(0, 'La carga se canceló.')))
      xhr.send(body)
    }),
}
