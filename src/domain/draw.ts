import type { Participant, Prize } from '../types'
import type { SessionData } from './session-data'

export interface Award {
  participantId: string
  prizeId: string
}

export const ROUND_LIMIT = 20

export function maxWinners(participants: readonly Participant[], prizes: readonly Prize[]) {
  const eligible = participants.filter(p => !p.isWinner).length
  const stock = prizes.reduce((total, prize) => Math.min(ROUND_LIMIT, total + prize.remainingQuantity), 0)
  return Math.min(eligible, stock)
}

export function randomIndex(length: number, source: Pick<Crypto, 'getRandomValues'> = crypto) {
  const range = 2 ** 32
  if (!Number.isSafeInteger(length) || length < 1 || length > range) throw new RangeError('Invalid draw pool size')
  const limit = Math.floor(range / length) * length
  const buffer = new Uint32Array(1)
  do { source.getRandomValues(buffer) } while (buffer[0] >= limit)
  return buffer[0] % length
}

export function planRound({ participants, prizes }: Pick<SessionData, 'participants' | 'prizes'>, count: number) {
  if (!Number.isInteger(count) || count < 1 || count > maxWinners(participants, prizes)) {
    throw new Error('抽取人數超過可用人數或庫存。')
  }

  const pool = participants.filter(p => !p.isWinner)
  const stock = prizes.filter(p => p.remainingQuantity > 0).sort((a, b) => a.order - b.order)
  let prizeIndex = 0
  let remaining = stock[0].remainingQuantity
  return Array.from({ length: count }, () => {
    const index = randomIndex(pool.length)
    const winner = pool[index]
    pool[index] = pool[pool.length - 1]
    pool.pop()

    const prize = stock[prizeIndex]
    if (--remaining === 0) remaining = stock[++prizeIndex]?.remainingQuantity ?? 0
    return {
      award: { participantId: winner.id, prizeId: prize.id },
      display: { ...winner, isWinner: true, prizeWon: prize.title }
    }
  })
}

export function applyRound(session: SessionData, awards: readonly Award[]): SessionData {
  if (!awards.length || awards.length > ROUND_LIMIT) throw new Error('本輪結果無效。')
  const participants = session.participants.map(p => ({ ...p, isSelected: false }))
  const prizes = session.prizes.map(p => ({ ...p }))
  const people = new Map(participants.map(p => [p.id, p]))
  const stock = new Map(prizes.map(p => [p.id, p]))
  let order = participants.reduce((next, p) => p.isWinner ? Math.max(next, (p.drawOrder ?? -1) + 1) : next, 0)

  for (const { participantId, prizeId } of awards) {
    const participant = people.get(participantId)
    const prize = stock.get(prizeId)
    if (!participant || participant.isWinner || !prize || prize.remainingQuantity < 1 || !Number.isSafeInteger(order)) {
      throw new Error('本輪結果與參與者或獎品庫存不一致。')
    }
    participant.isWinner = true
    participant.prizeWon = prize.title
    participant.prizeId = prize.id
    participant.drawOrder = order++
    prize.remainingQuantity--
  }
  return { participants, prizes, winners: participants.filter(p => p.isWinner) }
}
