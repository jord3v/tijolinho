import { Hono, type Context, type Next } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { and, asc, count, desc, eq, gt, inArray, isNotNull, isNull, lt } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { hashPassword, randomToken, sha256Hex, verifyPassword } from './auth'
import {
  challengeDeposits,
  challenges,
  loginAttempts,
  notifications,
  pushDeliveries,
  pushSubscriptions,
  sessions,
  userMedals,
  users
} from './schema'
import {
  listNotifications,
  notifyChallengeCompleted,
  notifyMedalsUnlocked,
  syncDueNotifications,
  syncStreakRiskNotification
} from './notifications'
import { evaluateMedals, type EarnedMedal, type MedalsEvaluation } from './medals'
import {
  baselineExisting,
  base64UrlByteLength,
  deleteSubscription,
  dispatchPush,
  endpointAllowed,
  ensureVapidKeys,
  pushFailureMessage,
  readVapidKeys,
  sendToSubscription,
  vapidSelfCheck,
  type PushEnv
} from './push'
import {
  challengePreferencesSchema,
  challengeSchema,
  depositBatchSchema,
  depositToggleSchema,
  depositUndoBatchSchema,
  fieldErrors,
  pushEndpointSchema,
  pushSubscriptionSchema,
  loginSchema,
  setupSchema
} from './validation'
import { parseNotesCents, planBoxes, planWeeks52, type Difficulty } from '../shared/challenge'
import type {
  ChallengeDeposit,
  ChallengeDetail,
  ChallengeSummary,
  MedalsGallery,
  MedalsSummary,
  Overview,
  OverviewNextDeposit,
  OverviewRecentDeposit,
  PublicUser
} from '../shared/types'

export interface Env extends PushEnv {
  DB: D1Database
  ASSETS: Fetcher
  APP_NAME?: string
}

type Db = ReturnType<typeof drizzle>
type UserRow = typeof users.$inferSelect
type ChallengeRow = typeof challenges.$inferSelect
type DepositRow = typeof challengeDeposits.$inferSelect
type AppContext = Context<{ Bindings: Env; Variables: { user: UserRow } }>

const SESSION_COOKIE = 'tijolinho_session'
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000
const LOGIN_WINDOW_MS = 15 * 60 * 1000
// Bloqueio temporário: muitas falhas do mesmo e-mail+IP, ou falhas demais
// para o mesmo e-mail vindas de qualquer IP.
const LOGIN_MAX_FAILURES_PAIR = 5
const LOGIN_MAX_FAILURES_EMAIL = 20

function publicUser(row: UserRow): PublicUser {
  return { id: row.id, name: row.name, email: row.email, createdAt: row.createdAt }
}

async function readJson(c: AppContext): Promise<unknown> {
  try {
    return await c.req.json()
  } catch {
    return null
  }
}

function depositFromRow(row: DepositRow): ChallengeDeposit {
  return {
    id: row.id,
    position: row.weekNumber,
    amountCents: row.amountCents,
    dueDate: row.dueDate,
    completedAt: row.completedAt
  }
}

function summarize(challenge: ChallengeRow, deposits: DepositRow[]): ChallengeSummary {
  const totalCents = deposits.reduce((sum, deposit) => sum + deposit.amountCents, 0)
  const completed = deposits.filter((deposit) => deposit.completedAt !== null)
  const savedCents = completed.reduce((sum, deposit) => sum + deposit.amountCents, 0)
  const next = deposits.find((deposit) => deposit.completedAt === null) ?? null
  return {
    id: challenge.id,
    type: challenge.type === 'boxes' ? 'boxes' : 'weeks52',
    name: challenge.name,
    initialAmountCents: challenge.initialAmountCents,
    startDate: challenge.startDate,
    depositWeekday: challenge.depositWeekday,
    depositCount: challenge.depositCount,
    notesCents: parseNotesCents(challenge.notesCents),
    difficulty: (challenge.difficulty as Difficulty | null) ?? null,
    hideCompleted: challenge.hideCompleted === 1,
    totalCents,
    savedCents,
    remainingCents: totalCents - savedCents,
    progressPercent: totalCents === 0 ? 0 : Math.round((savedCents / totalCents) * 1000) / 10,
    completedCount: completed.length,
    depositsCount: deposits.length,
    nextDeposit: next ? depositFromRow(next) : null,
    createdAt: challenge.createdAt,
    updatedAt: challenge.updatedAt
  }
}

export function createApp() {
  const app = new Hono<{ Bindings: Env; Variables: { user: UserRow } }>()
  const db = (env: Env): Db => drizzle(env.DB)

  // Headers de segurança e cache só na API. O HTML da SPA é servido pelos
  // assets e não recebe esta CSP, para nunca bloquear os scripts do app.
  app.use('/api/*', async (c, next) => {
    if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
      // Corpo com teto: nenhum endpoint daqui precisa de payload grande
      // (o maior é a seleção de 500 IDs). Sem teto, um cliente poderia
      // mandar megabytes para o Worker só para gastar recurso.
      const contentLength = Number(c.req.header('Content-Length') ?? 0)
      if (contentLength > 65_536) {
        return c.json({ error: 'Requisição muito grande.' }, 413)
      }
      // Content-Length nem sempre vem (chunked): mede o corpo de
      // verdade num clone, sem consumir o original da rota.
      const bodyText = await c.req.raw.clone().text().catch(() => '')
      if (bodyText.length > 65_536) {
        return c.json({ error: 'Requisição muito grande.' }, 413)
      }
      // CSRF em camadas: SameSite=Lax no cookie + Origin conferida +
      // Sec-Fetch-Site quando o navegador o envia.
      if (c.req.header('Sec-Fetch-Site') === 'cross-site') {
        return c.json({ error: 'Origem não permitida.' }, 403)
      }
      const origin = c.req.header('Origin')
      if (origin) {
        try {
          if (new URL(origin).host !== new URL(c.req.url).host) {
            return c.json({ error: 'Origem não permitida.' }, 403)
          }
        } catch {
          return c.json({ error: 'Origem não permitida.' }, 403)
        }
      }
    }
    await next()
    c.header('Cache-Control', 'no-store')
    c.header('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")
    c.header('X-Content-Type-Options', 'nosniff')
    c.header('Referrer-Policy', 'no-referrer')
    if (new URL(c.req.url).protocol === 'https:') {
      c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
    }
  })

  async function userCount(database: Db): Promise<number> {
    const rows = await database.select({ value: count() }).from(users)
    return rows[0]?.value ?? 0
  }

  async function currentUser(c: AppContext): Promise<UserRow | null> {
    const token = getCookie(c, SESSION_COOKIE)
    if (!token) return null
    const tokenHash = await sha256Hex(token)
    const rows = await db(c.env)
      .select({ user: users, expiresAt: sessions.expiresAt })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(eq(sessions.id, tokenHash))
      .limit(1)
    const row = rows[0]
    if (!row || row.expiresAt <= Date.now()) return null
    return row.user
  }

  async function startSession(c: AppContext, database: Db, userId: string): Promise<void> {
    const token = randomToken()
    const now = Date.now()
    await database.insert(sessions).values({
      id: await sha256Hex(token),
      userId,
      expiresAt: now + SESSION_TTL_MS,
      createdAt: now
    })
    const url = new URL(c.req.url)
    const isLocalhost = url.hostname === 'localhost' || url.hostname === '127.0.0.1'
    setCookie(c, SESSION_COOKIE, token, {
      httpOnly: true,
      // Secure sempre, exceto em localhost de desenvolvimento (HTTP).
      secure: url.protocol === 'https:' || !isLocalhost,
      sameSite: 'Lax',
      path: '/',
      maxAge: SESSION_TTL_MS / 1000
    })
  }

  // Limpeza oportunista: sessões expiradas e tentativas antigas não
  // ficam acumulando no banco da instância para sempre.
  async function cleanupAuthTables(database: Db): Promise<void> {
    const now = Date.now()
    await database.batch([
      database.delete(sessions).where(lt(sessions.expiresAt, now)),
      database
        .delete(loginAttempts)
        .where(lt(loginAttempts.createdAt, now - 30 * 24 * 60 * 60 * 1000))
    ])
  }

  async function requireUser(c: AppContext, next: Next) {
    const user = await currentUser(c)
    if (!user) return c.json({ error: 'Faça login para continuar.' }, 401)
    c.set('user', user)
    await next()
  }

  async function ownChallenge(
    database: Db,
    userId: string,
    challengeId: string
  ): Promise<ChallengeRow | null> {
    const rows = await database
      .select()
      .from(challenges)
      .where(and(eq(challenges.id, challengeId), eq(challenges.userId, userId)))
      .limit(1)
    return rows[0] ?? null
  }

  async function depositsOf(database: Db, challengeId: string): Promise<DepositRow[]> {
    return database
      .select()
      .from(challengeDeposits)
      .where(eq(challengeDeposits.challengeId, challengeId))
      .orderBy(asc(challengeDeposits.weekNumber))
  }

  // O D1 limita o número de variáveis por statement, então as 52 parcelas
  // entram em lotes pequenos dentro do mesmo batch (transação).
  function depositInserts(database: Db, rows: DepositRow[]) {
    const statements = []
    for (let index = 0; index < rows.length; index += 10) {
      statements.push(
        database.insert(challengeDeposits).values(rows.slice(index, index + 10))
      )
    }
    return statements
  }


  // Medalhas: recalculadas do estado real (sacar pode fazer voltar a
  // secreta, como no Controle) e persistidas para detectar desbloqueio
  // novo. A avaliação fica no servidor; bloqueadas não vazam na API.
  async function syncMedals(
    database: Db,
    userId: string
  ): Promise<{ evaluation: MedalsEvaluation; newly: EarnedMedal[] }> {
    const challengeRows = await database
      .select()
      .from(challenges)
      .where(eq(challenges.userId, userId))
    const depositRows = await database
      .select({ deposit: challengeDeposits })
      .from(challengeDeposits)
      .innerJoin(challenges, eq(challengeDeposits.challengeId, challenges.id))
      .where(eq(challenges.userId, userId))
    const totals = new Map<string, number>()
    for (const { deposit } of depositRows) {
      totals.set(deposit.challengeId, (totals.get(deposit.challengeId) ?? 0) + deposit.amountCents)
    }
    const evaluation = evaluateMedals({
      challenges: challengeRows.map((challenge) => ({
        id: challenge.id,
        type: challenge.type,
        createdAt: challenge.createdAt,
        totalCents: totals.get(challenge.id) ?? 0
      })),
      deposits: depositRows.map(({ deposit }) => ({
        challengeId: deposit.challengeId,
        amountCents: deposit.amountCents,
        dueDate: deposit.dueDate,
        completedAt: deposit.completedAt
      }))
    })
    const stored = await database
      .select()
      .from(userMedals)
      .where(eq(userMedals.userId, userId))
    const storedById = new Map(stored.map((row) => [row.medalId, row]))
    const earnedIds = new Set(evaluation.earned.map((medal) => medal.id))
    const newly = evaluation.earned.filter((medal) => !storedById.has(medal.id))
    const statements = []
    for (const medal of evaluation.earned) {
      const existing = storedById.get(medal.id)
      if (!existing) {
        statements.push(
          database.insert(userMedals).values({ userId, medalId: medal.id, earnedAt: medal.earnedAt })
        )
      } else if (existing.earnedAt !== medal.earnedAt) {
        statements.push(
          database
            .update(userMedals)
            .set({ earnedAt: medal.earnedAt })
            .where(and(eq(userMedals.userId, userId), eq(userMedals.medalId, medal.id)))
        )
      }
    }
    for (const row of stored) {
      if (!earnedIds.has(row.medalId)) {
        statements.push(
          database
            .delete(userMedals)
            .where(and(eq(userMedals.userId, userId), eq(userMedals.medalId, row.medalId)))
        )
      }
    }
    if (statements.length > 0) {
      await database.batch(statements as [(typeof statements)[number], ...typeof statements])
    }
    return { evaluation, newly }
  }

  function medalsSummary(evaluation: MedalsEvaluation): MedalsSummary {
    return {
      earnedCount: evaluation.earned.length,
      total: evaluation.total,
      secretCount: evaluation.secretCount,
      currentStreak: evaluation.currentStreak,
      bestStreak: evaluation.bestStreak,
      recent: [...evaluation.earned].sort((a, b) => b.earnedAt - a.earnedAt).slice(0, 3)
    }
  }

  // Push imediato de medalha/desafio concluído: best-effort em segundo
  // plano (waitUntil), nunca segura nem derruba a resposta do depósito.
  function dispatchImmediatePush(c: AppContext, userId: string): void {
    const task = dispatchPush(db(c.env), c.env, userId, { immediateOnly: true }).catch(() => undefined)
    try {
      c.executionCtx.waitUntil(task)
    } catch {
      void task
    }
  }

  // Sincroniza os avisos derivados (vencimento + sequência em risco).
  // Usado ao consultar a central e pelo cron diário do push.
  async function syncDerivedNotifications(database: Db, userId: string): Promise<void> {
    await syncDueNotifications(database, userId)
    const { evaluation } = await syncMedals(database, userId)
    const lastDeposit = await database
      .select({ completedAt: challengeDeposits.completedAt })
      .from(challengeDeposits)
      .innerJoin(challenges, eq(challengeDeposits.challengeId, challenges.id))
      .where(and(eq(challenges.userId, userId), isNotNull(challengeDeposits.completedAt)))
      .orderBy(desc(challengeDeposits.completedAt))
      .limit(1)
    const now = new Date()
    const sunday = new Date(now)
    sunday.setUTCDate(now.getUTCDate() - now.getUTCDay())
    sunday.setUTCHours(0, 0, 0, 0)
    const hasDepositThisWeek = (lastDeposit[0]?.completedAt ?? 0) >= sunday.getTime()
    await syncStreakRiskNotification(database, userId, evaluation.currentStreak, hasDepositThisWeek)
  }

  app.get('/api/health', (c) => c.json({ ok: true }))

  app.get('/api/bootstrap', async (c) => {
    const database = db(c.env)
    const [total, user] = await Promise.all([userCount(database), currentUser(c)])
    return c.json({ setupRequired: total === 0, user: user ? publicUser(user) : null })
  })

  app.post('/api/setup', async (c) => {
    const parsed = setupSchema.safeParse(await readJson(c))
    if (!parsed.success) {
      return c.json({ error: 'Confira os campos destacados.', fields: fieldErrors(parsed.error) }, 422)
    }
    const database = db(c.env)
    if ((await userCount(database)) > 0) {
      return c.json({ error: 'Esta instância já foi configurada. Faça login para continuar.' }, 409)
    }
    const now = Date.now()
    const userId = crypto.randomUUID()
    const passwordHash = await hashPassword(parsed.data.password)
    // Insert condicional: só o primeiro setup concorrente cria o usuário.
    const inserted = await c.env.DB.prepare(
      `INSERT INTO users (id, name, email, password_hash, created_at, updated_at)
       SELECT ?1, ?2, ?3, ?4, ?5, ?5
       WHERE NOT EXISTS (SELECT 1 FROM users)`
    )
      .bind(userId, parsed.data.name, parsed.data.email, passwordHash, now)
      .run()
    if (!inserted.meta.changes) {
      return c.json({ error: 'Esta instância já foi configurada. Faça login para continuar.' }, 409)
    }
    await startSession(c, database, userId)
    const rows = await database.select().from(users).where(eq(users.id, userId)).limit(1)
    return c.json({ user: publicUser(rows[0]) }, 201)
  })

  // Hash descartável para verificar senha de e-mail inexistente com o mesmo
  // custo de um usuário real, sem revelar pelo tempo de resposta se existe.
  let dummyHash: Promise<string> | null = null

  app.post('/api/auth/login', async (c) => {
    const parsed = loginSchema.safeParse(await readJson(c))
    if (!parsed.success) {
      return c.json({ error: 'Confira os campos destacados.', fields: fieldErrors(parsed.error) }, 422)
    }
    const database = db(c.env)
    await cleanupAuthTables(database)
    if ((await userCount(database)) === 0) {
      return c.json(
        { error: 'Configure sua instância para criar o primeiro usuário.', setupRequired: true },
        409
      )
    }
    const { email, password } = parsed.data
    const ipAddress = c.req.header('CF-Connecting-IP') ?? null
    const since = Date.now() - LOGIN_WINDOW_MS
    const pairCondition = ipAddress
      ? and(
          eq(loginAttempts.email, email),
          eq(loginAttempts.ipAddress, ipAddress),
          eq(loginAttempts.success, 0),
          gt(loginAttempts.createdAt, since)
        )
      : and(
          eq(loginAttempts.email, email),
          eq(loginAttempts.success, 0),
          gt(loginAttempts.createdAt, since)
        )
    const [pairFailures, emailFailures] = await Promise.all([
      database.select({ value: count() }).from(loginAttempts).where(pairCondition),
      database
        .select({ value: count() })
        .from(loginAttempts)
        .where(
          and(
            eq(loginAttempts.email, email),
            eq(loginAttempts.success, 0),
            gt(loginAttempts.createdAt, since)
          )
        )
    ])
    if (
      (pairFailures[0]?.value ?? 0) >= LOGIN_MAX_FAILURES_PAIR ||
      (emailFailures[0]?.value ?? 0) >= LOGIN_MAX_FAILURES_EMAIL
    ) {
      c.header('Retry-After', String(Math.ceil(LOGIN_WINDOW_MS / 1000)))
      return c.json({ error: 'Muitas tentativas. Aguarde alguns minutos e tente de novo.' }, 429)
    }
    const rows = await database.select().from(users).where(eq(users.email, email)).limit(1)
    const user = rows[0]
    if (!dummyHash) dummyHash = hashPassword(randomToken())
    const valid = await verifyPassword(password, user ? user.passwordHash : await dummyHash)
    await database.insert(loginAttempts).values({
      id: crypto.randomUUID(),
      email,
      ipAddress,
      success: valid && user ? 1 : 0,
      createdAt: Date.now()
    })
    if (!valid || !user) {
      return c.json({ error: 'E-mail ou senha inválidos.' }, 401)
    }
    const now = Date.now()
    await database
      .update(users)
      .set({ lastLoginAt: now, updatedAt: now })
      .where(eq(users.id, user.id))
    await startSession(c, database, user.id)
    return c.json({ user: publicUser(user) })
  })

  app.post('/api/auth/logout', async (c) => {
    const token = getCookie(c, SESSION_COOKIE)
    if (token) {
      await db(c.env).delete(sessions).where(eq(sessions.id, await sha256Hex(token)))
    }
    deleteCookie(c, SESSION_COOKIE, { path: '/' })
    return c.json({ ok: true })
  })

  app.get('/api/auth/me', requireUser, (c) => c.json({ user: publicUser(c.get('user')) }))

  app.get('/api/challenges', requireUser, async (c) => {
    const database = db(c.env)
    const rows = await database
      .select()
      .from(challenges)
      .where(eq(challenges.userId, c.get('user').id))
      .orderBy(desc(challenges.createdAt))
    const summaries: ChallengeSummary[] = []
    for (const challenge of rows) {
      summaries.push(summarize(challenge, await depositsOf(database, challenge.id)))
    }
    return c.json({ challenges: summaries })
  })

  // Resumo da Visão geral: agrega só os desafios do próprio usuário.
  app.get('/api/overview', requireUser, async (c) => {
    const database = db(c.env)
    const rows = await database
      .select()
      .from(challenges)
      .where(eq(challenges.userId, c.get('user').id))
      .orderBy(desc(challenges.createdAt))
    const summaries: ChallengeSummary[] = []
    const recent: OverviewRecentDeposit[] = []
    const nextCandidates: OverviewNextDeposit[] = []
    for (const challenge of rows) {
      const deposits = await depositsOf(database, challenge.id)
      const summary = summarize(challenge, deposits)
      summaries.push(summary)
      if (summary.nextDeposit) {
        nextCandidates.push({
          challengeId: challenge.id,
          challengeName: challenge.name,
          type: summary.type,
          deposit: summary.nextDeposit
        })
      }
      for (const deposit of deposits) {
        if (deposit.completedAt !== null) {
          recent.push({
            challengeId: challenge.id,
            challengeName: challenge.name,
            type: summary.type,
            position: deposit.weekNumber,
            amountCents: deposit.amountCents,
            completedAt: deposit.completedAt
          })
        }
      }
    }
    const totalSavedCents = summaries.reduce((sum, item) => sum + item.savedCents, 0)
    const totalGoalCents = summaries.reduce((sum, item) => sum + item.totalCents, 0)
    // Próximo depósito: o de data mais antiga (atrasado primeiro);
    // caixinhas não têm data e só entram se não houver nenhum datado.
    const dated = nextCandidates
      .filter((item) => item.deposit.dueDate !== null)
      .sort((a, b) => (a.deposit.dueDate ?? '').localeCompare(b.deposit.dueDate ?? ''))
    const { evaluation } = await syncMedals(database, c.get('user').id)
    const overview: Overview = {
      totalSavedCents,
      totalGoalCents,
      remainingCents: totalGoalCents - totalSavedCents,
      progressPercent:
        totalGoalCents === 0 ? 0 : Math.round((totalSavedCents / totalGoalCents) * 1000) / 10,
      challenges: summaries,
      nextDeposit: dated[0] ?? nextCandidates[0] ?? null,
      recentDeposits: recent.sort((a, b) => b.completedAt - a.completedAt).slice(0, 5),
      medals: medalsSummary(evaluation)
    }
    return c.json({ overview })
  })

  // Galeria de medalhas: conquistadas com feito e data; bloqueadas
  // só com nome e ícone (cinza na tela). Requisito e progresso nunca
  // atravessam a API (requisitos ocultos, pedido do Jorge).
  app.get('/api/medals', requireUser, async (c) => {
    const { evaluation } = await syncMedals(db(c.env), c.get('user').id)
    const gallery: MedalsGallery = {
      ...medalsSummary(evaluation),
      earned: evaluation.earned,
      locked: evaluation.locked
    }
    return c.json({ medals: gallery })
  })

  // Central de notificações: consultar gera os avisos de vencimento
  // e sequência em risco (deduplicados). Consultar NÃO empurra push:
  // quem empurra é o evento imediato ou o cron da manhã — se o aviso
  // for lido no app antes, ele não chega no celular depois.
  app.get('/api/notifications', requireUser, async (c) => {
    const database = db(c.env)
    const userId = c.get('user').id
    await syncDerivedNotifications(database, userId)
    const onlyUnread = c.req.query('filter') === 'unread'
    const page = await listNotifications(database, userId, onlyUnread, 100)
    return c.json(page)
  })

  app.patch('/api/notifications/:id/read', requireUser, async (c) => {
    const database = db(c.env)
    const updated = await database
      .update(notifications)
      .set({ readAt: Date.now() })
      .where(
        and(
          eq(notifications.id, c.req.param('id') ?? ''),
          eq(notifications.userId, c.get('user').id),
          isNull(notifications.readAt)
        )
      )
      .returning({ id: notifications.id })
    if (updated.length === 0) {
      // Já lida ou de outro usuário: não revela qual dos dois.
      const existing = await database
        .select({ id: notifications.id })
        .from(notifications)
        .where(
          and(
            eq(notifications.id, c.req.param('id') ?? ''),
            eq(notifications.userId, c.get('user').id)
          )
        )
        .limit(1)
      if (existing.length === 0) return c.json({ error: 'Notificação não encontrada.' }, 404)
    }
    const page = await listNotifications(database, c.get('user').id, false, 1)
    return c.json({ ok: true, unreadCount: page.unreadCount })
  })

  app.post('/api/notifications/read-all', requireUser, async (c) => {
    const database = db(c.env)
    await database
      .update(notifications)
      .set({ readAt: Date.now() })
      .where(and(eq(notifications.userId, c.get('user').id), isNull(notifications.readAt)))
    return c.json({ ok: true, unreadCount: 0 })
  })


  // ---------- Web Push (PWA): assinatura por aparelho ----------
  // A chave pública vem da instância: o par VAPID é gerado aqui na
  // primeira ativação e guardado no banco (app_settings). Nenhum
  // segredo para quem faz deploy configurar.
  app.get('/api/push/status', requireUser, async (c) => {
    const database = db(c.env)
    const userId = c.get('user').id
    const keys = await ensureVapidKeys(database, new URL(c.req.url).origin)
    const endpoint = c.req.query('endpoint') ?? ''
    const rows = await database
      .select()
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.userId, userId))
    const mine = endpoint ? rows.find((row) => row.endpoint === endpoint) : undefined
    return c.json({
      configured: true,
      publicKey: keys.publicKey,
      vapidValid: await vapidSelfCheck(keys),
      subscribed: Boolean(mine),
      devices: rows.length,
      device: mine
        ? { subscribedSince: mine.createdAt, lastSentAt: mine.lastSentAt }
        : null
    })
  })

  app.post('/api/push/subscriptions', requireUser, async (c) => {
    const parsed = pushSubscriptionSchema.safeParse(await readJson(c))
    if (!parsed.success) {
      return c.json({ error: 'Confira os campos destacados.', fields: fieldErrors(parsed.error) }, 422)
    }
    if (!endpointAllowed(c.env, parsed.data.endpoint)) {
      return c.json({ error: 'Endereço de notificação não reconhecido.' }, 400)
    }
    if (
      base64UrlByteLength(parsed.data.keys.p256dh) !== 65 ||
      base64UrlByteLength(parsed.data.keys.auth) < 16
    ) {
      return c.json({ error: 'Chaves da assinatura inválidas.' }, 400)
    }
    const database = db(c.env)
    const userId = c.get('user').id
    // Garante o par VAPID da instância antes de aceitar assinatura.
    await ensureVapidKeys(database, new URL(c.req.url).origin)
    const now = Date.now()
    const userAgent = (c.req.header('User-Agent') ?? '').slice(0, 300) || null
    const existing = await database
      .select()
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.endpoint, parsed.data.endpoint))
      .limit(1)
    let subscriptionId: string
    let isNew = false
    if (existing[0]) {
      subscriptionId = existing[0].id
      await database
        .update(pushSubscriptions)
        .set({
          userId,
          p256dh: parsed.data.keys.p256dh,
          auth: parsed.data.keys.auth,
          userAgent,
          updatedAt: now
        })
        .where(eq(pushSubscriptions.id, subscriptionId))
      if (existing[0].userId !== userId) {
        // Trocou de dono no mesmo aparelho: linha de base nova.
        await database
          .delete(pushDeliveries)
          .where(eq(pushDeliveries.subscriptionId, subscriptionId))
        await baselineExisting(database, userId, subscriptionId)
      }
    } else {
      subscriptionId = crypto.randomUUID()
      isNew = true
      await database.insert(pushSubscriptions).values({
        id: subscriptionId,
        userId,
        endpoint: parsed.data.endpoint,
        p256dh: parsed.data.keys.p256dh,
        auth: parsed.data.keys.auth,
        userAgent,
        createdAt: now,
        updatedAt: now,
        lastSentAt: null
      })
      await baselineExisting(database, userId, subscriptionId)
    }
    if (parsed.data.replacesEndpoint && parsed.data.replacesEndpoint !== parsed.data.endpoint) {
      const old = await database
        .select({ id: pushSubscriptions.id })
        .from(pushSubscriptions)
        .where(
          and(
            eq(pushSubscriptions.endpoint, parsed.data.replacesEndpoint),
            eq(pushSubscriptions.userId, userId)
          )
        )
        .limit(1)
      if (old[0]) await deleteSubscription(database, old[0].id)
    }
    const rows = await database
      .select({ value: count() })
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.userId, userId))
    return c.json(
      { ok: true, subscribed: true, devices: rows[0]?.value ?? 0 },
      isNew ? 201 : 200
    )
  })

  app.post('/api/push/subscriptions/delete', requireUser, async (c) => {
    const parsed = pushEndpointSchema.safeParse(await readJson(c))
    if (!parsed.success) {
      return c.json({ error: 'Confira os campos destacados.', fields: fieldErrors(parsed.error) }, 422)
    }
    const database = db(c.env)
    const rows = await database
      .select({ id: pushSubscriptions.id })
      .from(pushSubscriptions)
      .where(
        and(
          eq(pushSubscriptions.endpoint, parsed.data.endpoint),
          eq(pushSubscriptions.userId, c.get('user').id)
        )
      )
      .limit(1)
    if (rows[0]) await deleteSubscription(database, rows[0].id)
    return c.json({ ok: true, subscribed: false })
  })

  // Teste manual: envia na hora para ESTE aparelho, furando horário
  // silencioso, e devolve o resultado real do serviço de push.
  app.post('/api/push/test', requireUser, async (c) => {
    const parsed = pushEndpointSchema.safeParse(await readJson(c))
    if (!parsed.success) {
      return c.json({ error: 'Confira os campos destacados.', fields: fieldErrors(parsed.error) }, 422)
    }
    const database = db(c.env)
    const keys = await readVapidKeys(database)
    if (!keys) {
      return c.json({ error: 'As notificações ainda não foram ativadas nesta instância.' }, 503)
    }
    const rows = await database
      .select()
      .from(pushSubscriptions)
      .where(
        and(
          eq(pushSubscriptions.endpoint, parsed.data.endpoint),
          eq(pushSubscriptions.userId, c.get('user').id)
        )
      )
      .limit(1)
    const sub = rows[0]
    if (!sub) {
      return c.json({ error: 'Este aparelho não está com as notificações ativadas.' }, 404)
    }
    const result = await sendToSubscription(c.env, keys, sub, {
      title: 'Notificações ativadas',
      body: 'É assim que os avisos do Tijolinho vão chegar neste aparelho.',
      url: '/notificacoes',
      tag: 'tijolinho-push-test',
      badgeCount: 0
    })
    if (result.outcome === 'dead') {
      await deleteSubscription(database, sub.id)
      return c.json(
        { error: pushFailureMessage(result), pushStatus: result.status, pushReason: result.reason },
        410
      )
    }
    if (result.outcome !== 'sent') {
      return c.json(
        { error: pushFailureMessage(result), pushStatus: result.status, pushReason: result.reason },
        502
      )
    }
    const sentAt = Date.now()
    await database
      .update(pushSubscriptions)
      .set({ lastSentAt: sentAt, updatedAt: sentAt })
      .where(eq(pushSubscriptions.id, sub.id))
    return c.json({ ok: true, sentAt, pushStatus: result.status })
  })

  app.post('/api/challenges', requireUser, async (c) => {
    const parsed = challengeSchema.safeParse(await readJson(c))
    if (!parsed.success) {
      return c.json({ error: 'Confira os campos destacados.', fields: fieldErrors(parsed.error) }, 422)
    }
    const database = db(c.env)
    const existingCount = await database
      .select({ value: count() })
      .from(challenges)
      .where(eq(challenges.userId, c.get('user').id))
    if ((existingCount[0]?.value ?? 0) >= 100) {
      return c.json({ error: 'Limite de 100 desafios por usuário atingido.' }, 422)
    }
    const now = Date.now()
    const data = parsed.data
    const challenge: ChallengeRow =
      data.type === 'boxes'
        ? {
            id: crypto.randomUUID(),
            userId: c.get('user').id,
            type: 'boxes',
            name: data.name,
            initialAmountCents: null,
            startDate: null,
            depositWeekday: null,
            depositCount: data.depositCount,
            notesCents: JSON.stringify([...data.notesCents].sort((a, b) => a - b)),
            difficulty: data.difficulty,
            hideCompleted: 0,
            createdAt: now,
            updatedAt: now
          }
        : {
            id: crypto.randomUUID(),
            userId: c.get('user').id,
            type: 'weeks52',
            name: data.name,
            initialAmountCents: data.initialAmountCents,
            startDate: data.startDate,
            depositWeekday: data.depositWeekday,
            depositCount: null,
            notesCents: null,
            difficulty: null,
            hideCompleted: 0,
            createdAt: now,
            updatedAt: now
          }
    const planned =
      data.type === 'boxes'
        ? planBoxes(data.depositCount, data.notesCents, data.difficulty).map((deposit) => ({
            position: deposit.position,
            amountCents: deposit.amountCents,
            dueDate: null as string | null
          }))
        : planWeeks52(data.initialAmountCents, data.startDate, data.depositWeekday).map(
            (deposit) => ({
              position: deposit.weekNumber,
              amountCents: deposit.amountCents,
              dueDate: deposit.dueDate as string | null
            })
          )
    const depositRows: DepositRow[] = planned.map((deposit) => ({
      id: crypto.randomUUID(),
      challengeId: challenge.id,
      weekNumber: deposit.position,
      amountCents: deposit.amountCents,
      dueDate: deposit.dueDate,
      completedAt: null,
      createdAt: now
    }))
    await syncMedals(database, c.get('user').id)
    await database.batch([
      database.insert(challenges).values(challenge),
      ...depositInserts(database, depositRows)
    ])
    const { newly: unlockedMedals } = await syncMedals(database, c.get('user').id)
    const createdNotices = await notifyMedalsUnlocked(database, c.get('user').id, unlockedMedals)
    if (createdNotices.length > 0) dispatchImmediatePush(c, c.get('user').id)
    const detail: ChallengeDetail = {
      ...summarize(challenge, depositRows),
      deposits: depositRows.map(depositFromRow)
    }
    return c.json({ challenge: detail, unlockedMedals: unlockedMedals.map((m) => ({ name: m.name })) }, 201)
  })

  app.get('/api/challenges/:id', requireUser, async (c) => {
    const database = db(c.env)
    const challenge = await ownChallenge(database, c.get('user').id, c.req.param('id') ?? '')
    if (!challenge) return c.json({ error: 'Desafio não encontrado.' }, 404)
    const deposits = await depositsOf(database, challenge.id)
    const detail: ChallengeDetail = {
      ...summarize(challenge, deposits),
      deposits: deposits.map(depositFromRow)
    }
    return c.json({ challenge: detail })
  })

  app.put('/api/challenges/:id', requireUser, async (c) => {
    const parsed = challengeSchema.safeParse(await readJson(c))
    if (!parsed.success) {
      return c.json({ error: 'Confira os campos destacados.', fields: fieldErrors(parsed.error) }, 422)
    }
    const database = db(c.env)
    const challenge = await ownChallenge(database, c.get('user').id, c.req.param('id') ?? '')
    if (!challenge) return c.json({ error: 'Desafio não encontrado.' }, 404)
    const data = parsed.data
    if (data.type !== challenge.type) {
      return c.json({ error: 'O tipo do desafio não pode mudar.' }, 422)
    }
    const now = Date.now()
    const existing = await depositsOf(database, challenge.id)
    const anyDone = existing.some((deposit) => deposit.completedAt !== null)

    // Igual ao Controle: depois do primeiro depósito, só o nome muda.
    // Sem depósito feito, mudar a configuração regenera as parcelas.
    let regenerated: DepositRow[] | null = null
    const set: Partial<ChallengeRow> = { name: data.name, updatedAt: now }
    if (data.type === 'weeks52') {
      const changed =
        data.initialAmountCents !== challenge.initialAmountCents ||
        data.startDate !== challenge.startDate ||
        data.depositWeekday !== challenge.depositWeekday
      if (changed) {
        if (anyDone) {
          return c.json(
            { error: 'Este desafio já tem depósitos feitos; o valor inicial e a data não podem mais mudar.' },
            422
          )
        }
        set.initialAmountCents = data.initialAmountCents
        set.startDate = data.startDate
        set.depositWeekday = data.depositWeekday
        regenerated = planWeeks52(data.initialAmountCents, data.startDate, data.depositWeekday).map(
          (deposit) => ({
            id: crypto.randomUUID(),
            challengeId: challenge.id,
            weekNumber: deposit.weekNumber,
            amountCents: deposit.amountCents,
            dueDate: deposit.dueDate,
            completedAt: null,
            createdAt: now
          })
        )
      }
    } else {
      const notes = [...data.notesCents].sort((a, b) => a - b)
      const changed =
        data.depositCount !== challenge.depositCount ||
        JSON.stringify(notes) !== JSON.stringify(parseNotesCents(challenge.notesCents)) ||
        data.difficulty !== challenge.difficulty
      if (changed) {
        if (anyDone) {
          return c.json(
            { error: 'Este desafio já tem depósitos feitos; quantidade, notas e nível não podem mais mudar.' },
            422
          )
        }
        set.depositCount = data.depositCount
        set.notesCents = JSON.stringify(notes)
        set.difficulty = data.difficulty
        regenerated = planBoxes(data.depositCount, notes, data.difficulty).map((deposit) => ({
          id: crypto.randomUUID(),
          challengeId: challenge.id,
          weekNumber: deposit.position,
          amountCents: deposit.amountCents,
          dueDate: null,
          completedAt: null,
          createdAt: now
        }))
      }
    }

    const update = database
      .update(challenges)
      .set(set)
      .where(and(eq(challenges.id, challenge.id), eq(challenges.userId, c.get('user').id)))
    if (regenerated) {
      await database.batch([
        update,
        database.delete(challengeDeposits).where(eq(challengeDeposits.challengeId, challenge.id)),
        ...depositInserts(database, regenerated)
      ])
    } else {
      await update
    }
    await syncMedals(database, c.get('user').id)
    const updated = await ownChallenge(database, c.get('user').id, challenge.id)
    const deposits = await depositsOf(database, challenge.id)
    const detail: ChallengeDetail = {
      ...summarize(updated ?? challenge, deposits),
      deposits: deposits.map(depositFromRow)
    }
    return c.json({ challenge: detail })
  })

  // Preferência "Ocultar as já depositadas", salva por desafio.
  app.patch('/api/challenges/:id/preferences', requireUser, async (c) => {
    const parsed = challengePreferencesSchema.safeParse(await readJson(c))
    if (!parsed.success) {
      return c.json({ error: 'Confira os campos destacados.', fields: fieldErrors(parsed.error) }, 422)
    }
    const database = db(c.env)
    const challenge = await ownChallenge(database, c.get('user').id, c.req.param('id') ?? '')
    if (!challenge) return c.json({ error: 'Desafio não encontrado.' }, 404)
    await database
      .update(challenges)
      .set({ hideCompleted: parsed.data.hideCompleted ? 1 : 0, updatedAt: Date.now() })
      .where(and(eq(challenges.id, challenge.id), eq(challenges.userId, c.get('user').id)))
    // Resposta enxuta: devolver o desafio inteiro (200 depósitos)
    // a cada toque no filtro era parte do delay no celular. O
    // cliente já aplicou a preferência na tela de forma otimista.
    return c.json({ hideCompleted: parsed.data.hideCompleted })
  })

  app.delete('/api/challenges/:id', requireUser, async (c) => {
    const database = db(c.env)
    const challenge = await ownChallenge(database, c.get('user').id, c.req.param('id') ?? '')
    if (!challenge) return c.json({ error: 'Desafio não encontrado.' }, 404)
    await database.batch([
      database.delete(challengeDeposits).where(eq(challengeDeposits.challengeId, challenge.id)),
      database
        .delete(challenges)
        .where(and(eq(challenges.id, challenge.id), eq(challenges.userId, c.get('user').id)))
    ])
    await syncMedals(database, c.get('user').id)
    return c.json({ ok: true })
  })

  // Depósito em lote da seleção múltipla: tudo ou nada. Todos os IDs
  // precisam ser depósitos pendentes deste desafio do próprio usuário;
  // se algum não for, nada é aplicado.
  app.post('/api/challenges/:id/deposits/batch', requireUser, async (c) => {
    const parsed = depositBatchSchema.safeParse(await readJson(c))
    if (!parsed.success) {
      return c.json({ error: 'Confira os campos destacados.', fields: fieldErrors(parsed.error) }, 422)
    }
    const database = db(c.env)
    const challenge = await ownChallenge(database, c.get('user').id, c.req.param('id') ?? '')
    if (!challenge) return c.json({ error: 'Desafio não encontrado.' }, 404)
    const existing = await depositsOf(database, challenge.id)
    const byId = new Map(existing.map((deposit) => [deposit.id, deposit]))
    const selected = parsed.data.depositIds.map((id) => byId.get(id))
    if (selected.some((deposit) => !deposit)) {
      return c.json(
        { error: 'Algum depósito selecionado não pertence a este desafio. Atualize a página e tente de novo.' },
        422
      )
    }
    if (selected.some((deposit) => deposit?.completedAt !== null)) {
      return c.json(
        { error: 'Algum depósito selecionado já foi feito. Atualize a página e tente de novo.' },
        422
      )
    }
    const completedAt = parsed.data.completedDate
      ? Date.parse(`${parsed.data.completedDate}T12:00:00Z`)
      : Date.now()
    // Baseline das medalhas antes de depositar: conquistas antigas
    // (ex.: primeira abertura após a atualização) não viram toast.
    await syncMedals(database, c.get('user').id)
    // Updates condicionais (só pendentes) em lotes de IDs dentro do
    // mesmo batch do D1, que é transacional: ou aplica tudo, ou nada.
    const statements = []
    for (let index = 0; index < parsed.data.depositIds.length; index += 50) {
      statements.push(
        database
          .update(challengeDeposits)
          .set({ completedAt })
          .where(
            and(
              eq(challengeDeposits.challengeId, challenge.id),
              isNull(challengeDeposits.completedAt),
              inArray(challengeDeposits.id, parsed.data.depositIds.slice(index, index + 50))
            )
          )
      )
    }
    const wasComplete = existing.every((deposit) => deposit.completedAt !== null)
    await database.batch(statements as [(typeof statements)[number], ...typeof statements])
    const { newly: unlockedMedals } = await syncMedals(database, c.get('user').id)
    const createdNotices = await notifyMedalsUnlocked(database, c.get('user').id, unlockedMedals)
    const deposits = await depositsOf(database, challenge.id)
    if (!wasComplete && deposits.every((deposit) => deposit.completedAt !== null)) {
      const completedNotice = await notifyChallengeCompleted(
        database,
        c.get('user').id,
        challenge.id,
        challenge.name,
        Math.max(...deposits.map((deposit) => deposit.completedAt as number))
      )
      if (completedNotice) createdNotices.push(completedNotice)
    }
    if (createdNotices.length > 0) dispatchImmediatePush(c, c.get('user').id)
    const detail: ChallengeDetail = {
      ...summarize(challenge, deposits),
      deposits: deposits.map(depositFromRow)
    }
    return c.json({
      challenge: detail,
      deposited: {
        count: selected.length,
        totalCents: selected.reduce((sum, deposit) => sum + (deposit?.amountCents ?? 0), 0)
      },
      unlockedMedals: unlockedMedals.map((medal) => ({ name: medal.name }))
    })
  })

  // Desmarcar em lote (seleção múltipla nas depositadas): tudo ou
  // nada, espelho do depósito em lote. Todos os IDs precisam ser
  // depósitos já feitos deste desafio do próprio usuário; se algum
  // não for, nada é aplicado. Resposta enxuta (sem o desafio
  // inteiro): o cliente já aplicou de forma otimista na tela.
  app.post('/api/challenges/:id/deposits/undo-batch', requireUser, async (c) => {
    const parsed = depositUndoBatchSchema.safeParse(await readJson(c))
    if (!parsed.success) {
      return c.json({ error: 'Confira os campos destacados.', fields: fieldErrors(parsed.error) }, 422)
    }
    const database = db(c.env)
    const challenge = await ownChallenge(database, c.get('user').id, c.req.param('id') ?? '')
    if (!challenge) return c.json({ error: 'Desafio não encontrado.' }, 404)
    const existing = await depositsOf(database, challenge.id)
    const byId = new Map(existing.map((deposit) => [deposit.id, deposit]))
    const selected = parsed.data.depositIds.map((id) => byId.get(id))
    if (selected.some((deposit) => !deposit)) {
      return c.json(
        { error: 'Algum depósito selecionado não pertence a este desafio. Atualize a página e tente de novo.' },
        422
      )
    }
    if (selected.some((deposit) => deposit?.completedAt === null)) {
      return c.json(
        { error: 'Algum depósito selecionado já está pendente. Atualize a página e tente de novo.' },
        422
      )
    }
    // Updates condicionais (só já feitos) em lotes de IDs dentro do
    // mesmo batch do D1, que é transacional: ou aplica tudo, ou nada.
    const statements = []
    for (let index = 0; index < parsed.data.depositIds.length; index += 50) {
      statements.push(
        database
          .update(challengeDeposits)
          .set({ completedAt: null })
          .where(
            and(
              eq(challengeDeposits.challengeId, challenge.id),
              isNotNull(challengeDeposits.completedAt),
              inArray(challengeDeposits.id, parsed.data.depositIds.slice(index, index + 50))
            )
          )
      )
    }
    await database.batch(statements as [(typeof statements)[number], ...typeof statements])
    await syncMedals(database, c.get('user').id)
    return c.json({
      undone: {
        count: selected.length,
        totalCents: selected.reduce((sum, deposit) => sum + (deposit?.amountCents ?? 0), 0)
      }
    })
  })

  app.patch('/api/challenges/:id/deposits/:depositId', requireUser, async (c) => {
    const parsed = depositToggleSchema.safeParse(await readJson(c))
    if (!parsed.success) {
      return c.json({ error: 'Confira os campos destacados.', fields: fieldErrors(parsed.error) }, 422)
    }
    const database = db(c.env)
    const challenge = await ownChallenge(database, c.get('user').id, c.req.param('id') ?? '')
    if (!challenge) return c.json({ error: 'Desafio não encontrado.' }, 404)
    const rows = await database
      .select()
      .from(challengeDeposits)
      .where(
        and(
          eq(challengeDeposits.id, c.req.param('depositId') ?? ''),
          eq(challengeDeposits.challengeId, challenge.id)
        )
      )
      .limit(1)
    if (!rows[0]) return c.json({ error: 'Depósito não encontrado.' }, 404)
    const completedAt = !parsed.data.completed
      ? null
      : parsed.data.completedDate
        ? Date.parse(`${parsed.data.completedDate}T12:00:00Z`)
        : Date.now()
    const before = await depositsOf(database, challenge.id)
    const wasComplete = before.every((deposit) => deposit.completedAt !== null)
    if (parsed.data.completed) await syncMedals(database, c.get('user').id)
    await database
      .update(challengeDeposits)
      .set({ completedAt })
      .where(eq(challengeDeposits.id, rows[0].id))
    const { newly: unlockedMedals } = await syncMedals(database, c.get('user').id)
    const createdNotices = parsed.data.completed
      ? await notifyMedalsUnlocked(database, c.get('user').id, unlockedMedals)
      : []
    const deposits = await depositsOf(database, challenge.id)
    if (
      parsed.data.completed &&
      !wasComplete &&
      deposits.every((deposit) => deposit.completedAt !== null)
    ) {
      const completedNotice = await notifyChallengeCompleted(
        database,
        c.get('user').id,
        challenge.id,
        challenge.name,
        Math.max(...deposits.map((deposit) => deposit.completedAt as number))
      )
      if (completedNotice) createdNotices.push(completedNotice)
    }
    if (createdNotices.length > 0) dispatchImmediatePush(c, c.get('user').id)
    const detail: ChallengeDetail = {
      ...summarize(challenge, deposits),
      deposits: deposits.map(depositFromRow)
    }
    return c.json({
      challenge: detail,
      unlockedMedals: parsed.data.completed
        ? unlockedMedals.map((medal) => ({ name: medal.name }))
        : []
    })
  })

  app.notFound((c) => c.json({ error: 'Rota não encontrada.' }, 404))

  // Cron diário (9h em America/Sao_Paulo): sincroniza vencimento e
  // sequência de quem tem aparelho assinado e empurra o que nasceu,
  // para avisar mesmo com o app fechado. Um usuário com problema não
  // trava os demais.
  ;(app as unknown as {
    runScheduledPush: (env: Env, opts?: { fetchFn?: typeof fetch; now?: Date }) => Promise<unknown>
  }).runScheduledPush = async (env: Env, opts: { fetchFn?: typeof fetch; now?: Date } = {}) => {
      const database = db(env)
      const totals = { users: 0, pushes: 0, notifications: 0, dead: 0, deferred: 0 }
      const rows = await database
        .selectDistinct({ userId: pushSubscriptions.userId })
        .from(pushSubscriptions)
      for (const row of rows) {
        totals.users += 1
        try {
          await syncDerivedNotifications(database, row.userId)
          const stats = await dispatchPush(database, env, row.userId, opts)
          totals.pushes += stats.pushes
          totals.notifications += stats.notifications
          totals.dead += stats.dead
          totals.deferred += stats.deferred
        } catch {
          /* segue para o próximo usuário */
        }
      }
      return totals
    }
  app.onError((error, c) => {
    console.error(error)
    return c.json({ error: 'Erro interno. Tente novamente.' }, 500)
  })

  return app
}

export const app = createApp()

export async function runScheduledPush(
  env: Env,
  opts: { fetchFn?: typeof fetch; now?: Date } = {}
): Promise<unknown> {
  return (
    app as unknown as {
      runScheduledPush: (env: Env, opts?: { fetchFn?: typeof fetch; now?: Date }) => Promise<unknown>
    }
  ).runScheduledPush(env, opts)
}
