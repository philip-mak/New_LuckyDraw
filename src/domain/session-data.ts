import Ajv, { type AnySchema } from 'ajv'
import type { Participant, Prize } from '../types'

export interface SessionData {
  participants: Participant[]
  prizes: Prize[]
  winners: Participant[]
}

export interface DrawSession extends SessionData {
  id: string
  name: string
  color: string
  createdAt: string
  lastModified: string
}

interface Backup extends SessionData {
  name?: string
  schemaVersion?: 1 | 2
}

const text = { type: 'string' }
const nonblank = { type: 'string', pattern: '\\S' }
const integer = { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER }
const records = {
  participant: {
    type: 'object',
    required: ['id', 'name'],
    properties: {
      id: nonblank, name: nonblank, email: text, position: text, group: text,
      isWinner: { type: 'boolean' }, isSelected: { type: 'boolean' },
      prizeWon: nonblank, prizeId: nonblank, drawOrder: integer
    }
  },
  prize: {
    type: 'object',
    required: ['id', 'title', 'quantity'],
    properties: {
      id: nonblank, title: nonblank, description: text,
      quantity: { ...integer, minimum: 1 },
      remainingQuantity: integer, order: integer
    }
  }
}

const dataFields = {
  participants: { type: 'array', items: { $ref: '#/definitions/participant' } },
  prizes: { type: 'array', items: { $ref: '#/definitions/prize' } },
  // Historical versions maintained this derived index inconsistently.
  winners: { type: 'array', items: { $ref: '#/definitions/participant' } }
}

const sessionFields = { id: nonblank, name: nonblank, color: { type: 'string', pattern: '^#[a-fA-F0-9]{6}$' }, createdAt: text, lastModified: text }
const ajv = new Ajv({ ownProperties: true })

function validate<T>(schema: AnySchema) {
  const check = ajv.compile<T>(schema)
  return (input: unknown): T => {
    if (check(input)) return input as T
    const error = check.errors?.[0]
    throw new Error(`資料格式錯誤（${error?.instancePath || '/'} ${error?.message ?? ''}）`)
  }
}

const readBackup = validate<Backup>({
  type: 'object',
  definitions: records,
  required: ['participants', 'prizes'],
  properties: {
    ...dataFields, name: nonblank, exportDate: text,
    schemaVersion: { type: 'integer', enum: [1, 2] }
  },
  if: { type: 'object', required: ['schemaVersion'], properties: { schemaVersion: { const: 2 } } },
  then: {
    type: 'object',
    required: ['winners'],
    properties: { prizes: { type: 'array', items: { type: 'object', required: ['remainingQuantity', 'order'] } } }
  }
})

const readSessions = validate<DrawSession[]>({
  type: 'array',
  definitions: records,
  items: {
    type: 'object',
    required: ['participants', 'prizes', ...Object.keys(sessionFields)],
    properties: { ...dataFields, ...sessionFields }
  }
})

function normalizeData(data: SessionData): SessionData {
  const participants = data.participants.map(p => p.isSelected ? { ...p, isSelected: false } : p)
  const prizes = data.prizes.map((p, index) => ({
    ...p,
    order: p.order ?? index + 1,
    remainingQuantity: p.remainingQuantity ?? p.quantity
  }))
  return { participants, prizes, winners: participants.filter(p => p.isWinner) }
}

function uniqueIds(rows: { id: string }[]) {
  return new Set(rows.map(row => row.id)).size === rows.length
}

export function integrityError({ participants, prizes }: Pick<SessionData, 'participants' | 'prizes'>): string | null {
  if (!uniqueIds(participants) || !uniqueIds(prizes)) return '參與者或獎品 ID 重複。'

  const prizesById = new Map(prizes.map(prize => [prize.id, prize]))
  const issuedByTitle = new Map<string, number>()
  const attributedById = new Map<string, number>()
  let totalQuantity = 0
  for (const prize of prizes) {
    const { quantity, remainingQuantity, order, title } = prize
    if (!title.trim() || !Number.isSafeInteger(quantity) || quantity < 1 ||
        !Number.isSafeInteger(remainingQuantity) || remainingQuantity < 0 || remainingQuantity > quantity ||
        !Number.isSafeInteger(order) || order < 0) return '獎品名稱、數量或順序無效。'
    totalQuantity += quantity
    if (!Number.isSafeInteger(totalQuantity)) return '獎品總數超出範圍。'
    const issued = (issuedByTitle.get(title) ?? 0) + (quantity - remainingQuantity)
    issuedByTitle.set(title, issued)
  }

  for (const participant of participants) {
    if (!participant.name.trim()) return '參與者姓名為必填。'
    if (!participant.isWinner) continue
    const title = participant.prizeWon
    if (!title || !issuedByTitle.get(title)) return '獲獎者與派發獎品名稱或數量不一致。'
    issuedByTitle.set(title, issuedByTitle.get(title)! - 1)

    if (participant.prizeId) {
      const prize = prizesById.get(participant.prizeId)
      if (!prize || prize.title !== title) return '獲獎紀錄的獎品 ID 或名稱不一致。'
      const count = (attributedById.get(prize.id) ?? 0) + 1
      if (count > prize.quantity - prize.remainingQuantity) return '獎品的獲獎紀錄超過派發數量。'
      attributedById.set(prize.id, count)
    }
  }
  return [...issuedByTitle.values()].some(count => count !== 0) ? '庫存與獲獎紀錄不一致。' : null
}

export function parseBackup(input: unknown) {
  const backup = readBackup(input)
  const data = normalizeData(backup)
  const error = integrityError(data)
  if (error) throw new Error(error)

  if (backup.schemaVersion === 2 || backup.winners?.length) {
    const winnersById = new Map(data.winners.map(p => [p.id, p]))
    const recorded = backup.winners ?? []
    if (!uniqueIds(recorded) || recorded.length !== data.winners.length ||
        recorded.some(p => {
          const winner = winnersById.get(p.id)
          return !winner || winner.prizeWon !== p.prizeWon ||
            (backup.schemaVersion === 2 && (!p.isWinner || winner.prizeId !== p.prizeId))
        })) {
      throw new Error('備份的獲獎清單與參與者紀錄不一致。')
    }
  }
  return { ...data, name: backup.name }
}

export function parseStoredSessions(input: unknown): DrawSession[] {
  const sessions = readSessions(input)
  if (!uniqueIds(sessions)) throw new Error('場次 ID 重複。')
  return sessions.map(session => ({ ...session, ...normalizeData(session) }))
}

export function withoutAwards({ participants, prizes }: SessionData): SessionData {
  return {
    participants: participants.map(p => ({
      ...p, isWinner: false, isSelected: false, prizeWon: undefined, prizeId: undefined, drawOrder: undefined
    })),
    prizes: prizes.map(p => ({ ...p, remainingQuantity: p.quantity })),
    winners: []
  }
}
