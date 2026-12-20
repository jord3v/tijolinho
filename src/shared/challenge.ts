// Regras do desafio de 52 semanas, compartilhadas entre servidor e cliente.
// Valores sempre em centavos (inteiro). Datas sempre 'YYYY-MM-DD' (UTC, sem fuso).

export const WEEKS = 52
// 1 + 2 + ... + 52
export const WEEKS_MULTIPLIER = (WEEKS * (WEEKS + 1)) / 2 // 1378

export interface Weeks52Preview {
  firstWeekCents: number
  lastWeekCents: number
  totalCents: number
}

export function weeks52Preview(initialAmountCents: number): Weeks52Preview {
  return {
    firstWeekCents: initialAmountCents,
    lastWeekCents: initialAmountCents * WEEKS,
    totalCents: initialAmountCents * WEEKS_MULTIPLIER
  }
}

export function parseDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
  // Rejeita datas impossíveis (ex.: 2027-02-30 vira 2027-03-02).
  if (date.toISOString().slice(0, 10) !== value) return null
  return date
}

export function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setUTCDate(next.getUTCDate() + days)
  return next
}

// Primeira data de depósito: o primeiro dia da semana escolhido a partir da
// data de início (inclusive). weekday: 0 = domingo ... 6 = sábado.
export function firstDueDate(startDate: string, depositWeekday: number): string {
  const start = parseDate(startDate)
  if (!start) throw new Error('Data de início inválida.')
  const offset = (depositWeekday - start.getUTCDay() + 7) % 7
  return formatDate(addDays(start, offset))
}

export interface PlannedDeposit {
  weekNumber: number
  amountCents: number
  dueDate: string
}

export function planWeeks52(
  initialAmountCents: number,
  startDate: string,
  depositWeekday: number
): PlannedDeposit[] {
  const first = parseDate(firstDueDate(startDate, depositWeekday))
  if (!first) throw new Error('Data de início inválida.')
  return Array.from({ length: WEEKS }, (_, index) => {
    const weekNumber = index + 1
    return {
      weekNumber,
      amountCents: initialAmountCents * weekNumber,
      dueDate: formatDate(addDays(first, index * 7))
    }
  })
}
