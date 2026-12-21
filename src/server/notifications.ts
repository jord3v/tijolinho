// Central de notificações do Tijolinho.
//
// Avisos úteis e sem spam, persistidos por usuário e deduplicados
// pela chave do evento: abrir o app dez vezes não gera dez avisos do
// mesmo depósito atrasado. A central é a fonte do Web Push
// (src/server/push.ts): medalha/desafio concluído empurram na hora;
// vencimento e sequência em risco são sincronizados ao consultar a
// central e pelo cron diário, para avisar com o app fechado.
import { and, asc, count, desc, eq, isNull } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/d1'
import { challengeDeposits, challenges, notifications } from './schema'
import type { EarnedMedal } from './medals'
import type { AppNotification, NotificationType } from '../shared/types'

type Db = ReturnType<typeof drizzle>
type NotificationRow = typeof notifications.$inferSelect
export type { NotificationRow }

export function notificationFromRow(row: NotificationRow): AppNotification {
  return {
    id: row.id,
    type: row.type as NotificationType,
    title: row.title,
    body: row.body,
    href: row.href,
    readAt: row.readAt,
    createdAt: row.createdAt
  }
}

interface NewNotification {
  type: NotificationType
  title: string
  body: string
  href: string
  dedupeKey: string
}

/** Insere se a chave ainda não existe para o usuário (dedupe).
 *  Devolve a linha criada, ou null se já existia — quem chama usa
 *  isso para empurrar só o que acabou de nascer. */
export async function createNotification(
  database: Db,
  userId: string,
  input: NewNotification
): Promise<NotificationRow | null> {
  const inserted = await database
    .insert(notifications)
    .values({
      id: crypto.randomUUID(),
      userId,
      type: input.type,
      title: input.title,
      body: input.body,
      href: input.href,
      dedupeKey: input.dedupeKey,
      readAt: null,
      createdAt: Date.now()
    })
    .onConflictDoNothing()
    .returning()
  return inserted[0] ?? null
}

export async function notifyMedalsUnlocked(
  database: Db,
  userId: string,
  medals: EarnedMedal[]
): Promise<NotificationRow[]> {
  const created: NotificationRow[] = []
  for (const medal of medals) {
    const row = await createNotification(database, userId, {
      type: 'medal_unlocked',
      title: `Medalha desbloqueada: ${medal.name}`,
      body: medal.description,
      href: '/medalhas',
      // A data do feito entra na chave: se sacar e conquistar de novo
      // em outro dia, é um desbloqueio novo e avisa outra vez.
      dedupeKey: `medal:${medal.id}:${medal.earnedAt}`
    })
    if (row) created.push(row)
  }
  return created
}

export async function notifyChallengeCompleted(
  database: Db,
  userId: string,
  challengeId: string,
  challengeName: string,
  completedAt: number
): Promise<NotificationRow | null> {
  return createNotification(database, userId, {
    type: 'challenge_completed',
    title: 'Desafio concluído!',
    body: `Você completou o desafio ${challengeName}.`,
    href: `/desafios/${challengeId}`,
    dedupeKey: `challenge-completed:${challengeId}:${completedAt}`
  })
}

function formatDateBr(isoDate: string): string {
  const [year, month, day] = isoDate.split('-')
  return `${day}/${month}/${year}`
}

/** Hoje no fuso de São Paulo (o app é pt-BR), como AAAA-MM-DD. */
function todaySaoPaulo(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(now)
}

function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/**
 * Avisos de vencimento das 52 semanas, gerados ao consultar a
 * central: só o próximo depósito pendente de cada desafio (o mais
 * antigo), para um desafio muito atrasado não virar dezenas de
 * avisos. Vence hoje/amanhã ou já venceu; caixinhas não têm data.
 */
export async function syncDueNotifications(
  database: Db,
  userId: string
): Promise<NotificationRow[]> {
  const created: NotificationRow[] = []
  const today = todaySaoPaulo()
  const tomorrow = addDays(today, 1)
  const rows = await database
    .select()
    .from(challenges)
    .where(and(eq(challenges.userId, userId), eq(challenges.type, 'weeks52')))
  for (const challenge of rows) {
    const pending = await database
      .select()
      .from(challengeDeposits)
      .where(
        and(
          eq(challengeDeposits.challengeId, challenge.id),
          isNull(challengeDeposits.completedAt)
        )
      )
      .orderBy(asc(challengeDeposits.weekNumber))
      .limit(1)
    const next = pending[0]
    if (!next?.dueDate) continue
    if (next.dueDate < today) {
      const row = await createNotification(database, userId, {
        type: 'deposit_overdue',
        title: 'Depósito atrasado',
        body: `A semana ${next.weekNumber} de ${challenge.name} venceu em ${formatDateBr(next.dueDate)}.`,
        href: `/desafios/${challenge.id}`,
        dedupeKey: `deposit-overdue:${next.id}:${next.dueDate}`
      })
      if (row) created.push(row)
    } else if (next.dueDate === today || next.dueDate === tomorrow) {
      const row = await createNotification(database, userId, {
        type: 'deposit_due',
        title: next.dueDate === today ? 'Depósito vence hoje' : 'Depósito vence amanhã',
        body: `A semana ${next.weekNumber} de ${challenge.name} vence em ${formatDateBr(next.dueDate)}.`,
        href: `/desafios/${challenge.id}`,
        dedupeKey: `deposit-due:${next.id}:${next.dueDate}`
      })
      if (row) created.push(row)
    }
  }
  return created
}

/**
 * Sequência em risco: quem guardou nas semanas anteriores e ainda
 * não guardou nesta semana recebe um aviso (uma vez por semana),
 * gerado ao consultar a central. Regra simples, sem cron.
 */
export async function syncStreakRiskNotification(
  database: Db,
  userId: string,
  currentStreak: number,
  hasDepositThisWeek: boolean
): Promise<NotificationRow | null> {
  if (currentStreak < 2 || hasDepositThisWeek) return null
  const today = todaySaoPaulo()
  const date = new Date(`${today}T12:00:00Z`)
  const sunday = addDays(today, -date.getUTCDay())
  return createNotification(database, userId, {
    type: 'streak_risk',
    title: 'Sua sequência está em risco',
    body: `Você está há ${currentStreak} semanas guardando. Um depósito nesta semana mantém a sequência.`,
    href: '/desafios',
    dedupeKey: `streak-risk:${sunday}`
  })
}

export async function listNotifications(
  database: Db,
  userId: string,
  onlyUnread: boolean,
  limit: number
): Promise<{ notifications: AppNotification[]; unreadCount: number }> {
  const conditions = onlyUnread
    ? and(eq(notifications.userId, userId), isNull(notifications.readAt))
    : eq(notifications.userId, userId)
  const rows = await database
    .select()
    .from(notifications)
    .where(conditions)
    .orderBy(desc(notifications.createdAt))
    .limit(limit)
  const unread = await database
    .select({ value: count() })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)))
  return {
    notifications: rows.map(notificationFromRow),
    unreadCount: unread[0]?.value ?? 0
  }
}
