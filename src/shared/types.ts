import type { ChallengeType, Difficulty } from './challenge'

export type { ChallengeType, Difficulty }

export interface PublicUser {
  id: string
  name: string
  email: string
  createdAt: number
}

export interface ChallengeDeposit {
  id: string
  /** Posição no desafio: semana (52 semanas) ou caixinha (caixinhas). */
  position: number
  amountCents: number
  /** Data planejada; caixinhas não têm data, é null. */
  dueDate: string | null
  completedAt: number | null
}

export interface ChallengeSummary {
  id: string
  type: ChallengeType
  name: string
  // 52 semanas (null nas caixinhas)
  initialAmountCents: number | null
  startDate: string | null
  depositWeekday: number | null
  // Caixinhas (null nas 52 semanas)
  depositCount: number | null
  notesCents: number[]
  difficulty: Difficulty | null
  /** Ocultar as caixinhas já depositadas (preferência salva por desafio). */
  hideCompleted: boolean
  totalCents: number
  savedCents: number
  remainingCents: number
  progressPercent: number
  completedCount: number
  depositsCount: number
  nextDeposit: ChallengeDeposit | null
  createdAt: number
  updatedAt: number
}

export interface ChallengeDetail extends ChallengeSummary {
  deposits: ChallengeDeposit[]
}

export interface OverviewNextDeposit {
  challengeId: string
  challengeName: string
  type: ChallengeType
  deposit: ChallengeDeposit
}

export interface OverviewRecentDeposit {
  challengeId: string
  challengeName: string
  type: ChallengeType
  position: number
  amountCents: number
  completedAt: number
}

export interface Overview {
  totalSavedCents: number
  totalGoalCents: number
  remainingCents: number
  progressPercent: number
  challenges: ChallengeSummary[]
  nextDeposit: OverviewNextDeposit | null
  recentDeposits: OverviewRecentDeposit[]
  medals: MedalsSummary
}

/** Medalha já conquistada. Bloqueadas nunca atravessam a API:
 *  nome, requisito e progresso ficam só no servidor. */
export interface EarnedMedal {
  id: string
  name: string
  description: string
  icon: string
  earnedAt: number
}

export interface MedalsSummary {
  earnedCount: number
  total: number
  secretCount: number
  currentStreak: number
  bestStreak: number
  recent: EarnedMedal[]
}

export interface MedalsGallery extends MedalsSummary {
  earned: EarnedMedal[]
}
