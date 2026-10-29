export const formatCredits = (n: number) => n.toLocaleString('es-DO')

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('es-DO', { day: 'numeric', month: 'short', year: 'numeric' })
