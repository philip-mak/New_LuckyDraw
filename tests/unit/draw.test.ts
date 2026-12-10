import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyRound, maxWinners, planRound, randomIndex } from '../../src/domain/draw'
import { fixture } from '../fixtures'

test('Web Crypto index rejects biased tail values before using modulo', () => {
  const values = [2 ** 32 - 1, 5]
  const source = { getRandomValues(buffer: Uint32Array) { buffer[0] = values.shift()!; return buffer } }
  assert.equal(randomIndex(3, source as unknown as Crypto), 2)
  assert.deepEqual(values, [])
  assert.throws(() => randomIndex(0), RangeError)
})

test('plans and confirms exactly the requested number without reusing a confirmed winner', () => {
  const session = fixture()
  const first = planRound(session, 3)
  assert.deepEqual(first.map(p => p.award.prizeId), ['prize-1', 'prize-2', 'prize-2'])
  assert.equal(new Set(first.map(p => p.award.participantId)).size, 3)
  assert.equal(session.prizes[0].remainingQuantity, 1)
  const saved = applyRound(session, first.map(p => p.award))
  assert.equal(saved.winners.length, 3)
  assert.equal(saved.prizes[0].remainingQuantity, 0)
  assert.equal(saved.prizes[1].remainingQuantity, 18)
  assert.equal(maxWinners(saved.participants, saved.prizes), 17)
  assert.ok(planRound(saved, 17).every(p => !saved.winners.some(winner => winner.id === p.award.participantId)))
  assert.throws(() => planRound(saved, 18))
})

test('rejects duplicate awards and unavailable prizes with no change to input', () => {
  const session = fixture()
  const snapshot = structuredClone(session)
  const award = { participantId: 'person-0', prizeId: 'prize-1' }
  assert.throws(() => applyRound(session, [award, award]))
  assert.throws(() => applyRound(session, [award, { ...award, participantId: 'person-1' }]))
  assert.throws(() => applyRound(session, []))
  assert.deepEqual(session, snapshot)
})
