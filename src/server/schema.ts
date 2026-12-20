import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

export const users = sqliteTable(
  'users',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull().unique(),
    passwordHash: text('password_hash').notNull(),
    lastLoginAt: integer('last_login_at'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull()
  },
  (table) => [index('users_email_idx').on(table.email)]
)

// O id da sessão é o SHA-256 do token opaco enviado no cookie; o token em si
// nunca é guardado no banco, então um vazamento do banco não entrega sessões.
export const sessions = sqliteTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: integer('expires_at').notNull(),
    createdAt: integer('created_at').notNull()
  },
  (table) => [index('sessions_user_idx').on(table.userId), index('sessions_expires_idx').on(table.expiresAt)]
)

export const loginAttempts = sqliteTable(
  'login_attempts',
  {
    id: text('id').primaryKey(),
    email: text('email').notNull(),
    ipAddress: text('ip_address'),
    success: integer('success').notNull().default(0),
    createdAt: integer('created_at').notNull()
  },
  (table) => [
    index('login_attempts_email_created_idx').on(table.email, table.createdAt),
    index('login_attempts_ip_created_idx').on(table.ipAddress, table.createdAt)
  ]
)

export const challenges = sqliteTable(
  'challenges',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').notNull().default('weeks52'),
    name: text('name').notNull(),
    // 52 semanas (null nas caixinhas)
    initialAmountCents: integer('initial_amount_cents'),
    startDate: text('start_date'),
    depositWeekday: integer('deposit_weekday'),
    // Caixinhas (null nas 52 semanas)
    depositCount: integer('deposit_count'),
    notesCents: text('notes_cents'),
    difficulty: text('difficulty'),
    hideCompleted: integer('hide_completed').notNull().default(0),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull()
  },
  (table) => [index('challenges_user_idx').on(table.userId)]
)

export const challengeDeposits = sqliteTable(
  'challenge_deposits',
  {
    id: text('id').primaryKey(),
    challengeId: text('challenge_id')
      .notNull()
      .references(() => challenges.id, { onDelete: 'cascade' }),
    // Posição: semana nas 52 semanas, caixinha nas caixinhas.
    weekNumber: integer('week_number').notNull(),
    amountCents: integer('amount_cents').notNull(),
    dueDate: text('due_date'),
    completedAt: integer('completed_at'),
    createdAt: integer('created_at').notNull()
  },
  (table) => [
    index('challenge_deposits_challenge_idx').on(table.challengeId),
    uniqueIndex('challenge_deposits_challenge_week_idx').on(table.challengeId, table.weekNumber)
  ]
)

// Medalhas conquistadas (recalculadas do estado real dos depósitos;
// sacar pode remover a linha e a medalha volta a bloqueada).
export const userMedals = sqliteTable(
  'user_medals',
  {
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    medalId: text('medal_id').notNull(),
    earnedAt: integer('earned_at').notNull()
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.medalId] }),
    index('user_medals_user_idx').on(table.userId)
  ]
)

// Central de notificações: avisos persistidos por usuário, deduplicados
// pela chave (dedupe_key) para o mesmo evento não virar spam ao abrir
// o app várias vezes. Sem push/e-mail: a central é dentro do app.
export const notifications = sqliteTable(
  'notifications',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    href: text('href').notNull(),
    dedupeKey: text('dedupe_key').notNull(),
    readAt: integer('read_at'),
    createdAt: integer('created_at').notNull()
  },
  (table) => [
    uniqueIndex('notifications_user_dedupe_idx').on(table.userId, table.dedupeKey),
    index('notifications_user_created_idx').on(table.userId, table.createdAt),
    index('notifications_user_read_idx').on(table.userId, table.readAt)
  ]
)
