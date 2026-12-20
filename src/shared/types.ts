export interface PublicUser {
  id: string
  name: string
  email: string
  createdAt: number
}

export interface ChallengeDeposit {
  id: string
  weekNumber: number
  amountCents: number
  dueDate: string
  completedAt: number | null
}

export interface ChallengeSummary {
  id: string
  type: 'weeks52'
  name: string
  initialAmountCents: number
  startDate: string
  depositWeekday: number
  totalCents: number
  savedCents: number
  remainingCents: number
  progressPercent: number
  completedCount: number
  nextDeposit: ChallengeDeposit | null
  createdAt: number
  updatedAt: number
}

export interface ChallengeDetail extends ChallengeSummary {
  deposits: ChallengeDeposit[]
}
