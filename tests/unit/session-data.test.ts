import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyRound } from '../../src/domain/draw'
import { integrityError, parseBackup, parseStoredSessions, withoutAwards } from '../../src/domain/session-data'
import { fixture } from '../fixtures'

test('unversioned and v1 backups normalize missing legacy fields and preserve zero stock', () => {
  const base = fixture()
  const saved = applyRound(base, [{ participantId: 'person-0', prizeId: 'prize-1' }])
  const legacy = {
    ...saved, winners: undefined,
    participants: saved.participants.map(p => ({ ...p, isSelected: true, prizeId: undefined })),
    prizes: [saved.prizes[0], { id: 'prize-2', title: '第二獎', quantity: 20 }]
  }
  for (const schemaVersion of [undefined, 1]) {
    const result = parseBackup({ ...legacy, schemaVersion })
    assert.equal(result.winners.length, 1)
    assert.equal(result.winners[0].isSelected, false)
    assert.equal(result.prizes[0].remainingQuantity, 0)
    assert.equal(result.prizes[1].remainingQuantity, 20)
    assert.equal(integrityError(result), null)
  }
})

test('rejects malformed fields, quantities, duplicate IDs, unknown schema and conflicting winner index', () => {
  const base = fixture()
  const cases = [
    null, [],
    { ...base, schemaVersion: 99 },
    { ...base, participants: [{ ...base.participants[0], name: ' ' }] },
    { ...base, participants: [{ ...base.participants[0], isWinner: 'true' }] },
    { ...base, participants: [base.participants[0], base.participants[0]] },
    { ...base, prizes: [{ ...base.prizes[0], order: -1 }] },
    { ...base, prizes: [{ ...base.prizes[0], remainingQuantity: 9 }] },
    { ...base, winners: [base.participants[0]] },
    { ...base, prizes: [base.prizes[0], base.prizes[0]] }
  ]
  for (const value of cases) assert.throws(() => parseBackup(value))
  assert.throws(() => parseStoredSessions([base, base]))
})

test('identical aggregate totals with wrong titles or prize IDs are rejected', () => {
  const base = fixture()
  const saved = applyRound(base, [{ participantId: 'person-0', prizeId: 'prize-1' }])
  assert.throws(() => parseBackup({ ...saved, participants: [{ ...saved.participants[0], prizeWon: '第二獎' }] }))
  assert.throws(() => parseBackup({ ...saved, participants: [{ ...saved.participants[0], prizeId: 'prize-2' }] }))
  assert.deepEqual(withoutAwards(saved).winners, [])
  assert.equal(withoutAwards(saved).prizes[0].remainingQuantity, 1)
})

test('stored sessions derive the old winners index and expose inconsistency without changing stock', () => {
  const base = fixture()
  const prize = { ...base.prizes[0], remainingQuantity: 0 }
  const [loaded] = parseStoredSessions([{ ...base, prizes: [prize] }])
  assert.ok(integrityError(loaded))
  assert.equal(loaded.prizes[0].remainingQuantity, 0)
})

test('v2 requires a complete inventory and a current winners index', () => {
  const base = fixture()
  const result = applyRound(base, [{ participantId: 'person-0', prizeId: 'prize-1' }])
  const backup = { schemaVersion: 2, ...result }
  assert.deepEqual(parseBackup(backup).winners, result.winners)
  assert.throws(() => parseBackup({ ...backup, winners: undefined }))
  assert.throws(() => parseBackup({ ...backup, winners: [] }))
  assert.throws(() => parseBackup({ ...backup, prizes: [{ ...result.prizes[0], remainingQuantity: undefined }] }))
})
