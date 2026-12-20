export function digits(value: string): string {
  return value.replace(/\D/g, '')
}

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function formatCents(cents: number): string {
  return currency.format(cents / 100)
}

// Máscara de valor em R$: digita só números, os dois últimos são os centavos.
// Limite de 7 dígitos = até R$ 99.999,99 digitados (o servidor valida o teto
// do valor inicial). O maxlength do input acompanha o texto mascarado.
export function maskMoney(value: string): string {
  const d = digits(value).slice(0, 7).replace(/^0+(?=\d)/, '')
  if (!d) return ''
  return formatCents(Number(d))
}

export function moneyToCents(value: string): number {
  const d = digits(value)
  return d ? Number(d) : 0
}

export function centsToMask(cents: number): string {
  return cents > 0 ? formatCents(cents) : ''
}

export const WEEKDAY_LABELS = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado'
]

export function formatDateBr(value: string): string {
  const [year, month, day] = value.split('-')
  if (!year || !month || !day) return value
  return `${day}/${month}/${year}`
}

export function todayIso(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

export function validEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
}

export function focusFirstInvalid(): void {
  requestAnimationFrame(() => {
    const el = document.querySelector<HTMLElement>('[aria-invalid="true"]')
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      el.focus({ preventScroll: true })
    }
  })
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}
