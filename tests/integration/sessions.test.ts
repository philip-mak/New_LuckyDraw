import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { createPinia, disposePinia } from 'pinia'
import { STORAGE_KEY, useSessionsStore } from '../../src/stores/sessions'
import { useParticipantsStore } from '../../src/stores/participants'
import { usePrizesStore } from '../../src/stores/prizes'
import { fixture } from '../fixtures'

class LocalStorage {
  private readonly data = new Map<string, string>()
  deny = false
  writes = 0

  getItem(key: string) { return this.data.get(key) ?? null }
  setItem(key: string, value: string) {
    if (this.deny) throw new DOMException('Test quota', 'QuotaExceededError')
    this.data.set(key, value)
    this.writes++
  }
}

let storage: LocalStorage
let tabStorage: LocalStorage
let lockHeld = false
let pinia: ReturnType<typeof createPinia>
let navigatorBefore: PropertyDescriptor | undefined

beforeEach(() => {
  storage = new LocalStorage()
  tabStorage = new LocalStorage()
  lockHeld = false
  pinia = createPinia()
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true })
  Object.defineProperty(globalThis, 'sessionStorage', { value: tabStorage, configurable: true })
  Object.defineProperty(globalThis, 'window', { value: new EventTarget(), configurable: true })
  navigatorBefore = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { locks: { async request(_key: string, _options: unknown, callback: (lock: object | null) => unknown) {
      if (lockHeld) return callback(null)
      lockHeld = true
      try { return await callback({}) } finally { lockHeld = false }
    } } }
  })
})

afterEach(() => {
  disposePinia(pinia)
  for (const key of ['localStorage', 'sessionStorage', 'window', 'navigator']) Reflect.deleteProperty(globalThis, key)
  if (navigatorBefore) Object.defineProperty(globalThis, 'navigator', navigatorBefore)
})

test('all editing paths are locked and confirmation is one write, with retry after quota failure', async () => {
  storage.setItem(STORAGE_KEY, JSON.stringify([fixture(), { ...fixture(), id: 'other' }]))
  const sessions = useSessionsStore(pinia)
  const participants = useParticipantsStore(pinia)
  const prizes = usePrizesStore(pinia)
  assert.equal(await sessions.startRound(3), true)
  assert.equal(await sessions.startRound(3), false)
  const blocked = [
    sessions.createSession('new'), sessions.setActiveSession('other'), sessions.deleteSession('other'),
    sessions.clearSessionData('test'), sessions.importSession(fixture()), sessions.resetResults(),
    participants.addParticipant({ name: 'new' }), participants.removeParticipant('person-0'),
    participants.updateParticipant('person-0', { name: 'changed' }), participants.clearAllParticipants(),
    prizes.addPrize({ title: 'new', quantity: 1, order: 3 }), prizes.removePrize('prize-1'),
    prizes.updatePrize('prize-1', { title: 'changed', quantity: 1, order: 0 }), prizes.clearAllPrizes()
  ]
  assert.ok((await Promise.all(blocked)).every(result => result === false))
  assert.equal(sessions.confirmRound(), false)
  sessions.revealRound()
  assert.equal(sessions.pendingWinners.length, 3)
  assert.equal(storage.writes, 1)
  storage.deny = true
  assert.equal(sessions.confirmRound(), false)
  assert.equal(sessions.roundPhase, 'pending')
  assert.match(sessions.storageError, /無法儲存/)
  assert.equal(sessions.activeSession?.winners.length, 0)
  assert.equal(sessions.activeSession?.prizes[0].remainingQuantity, 1)
  storage.deny = false
  assert.equal(sessions.confirmRound(), true)
  assert.equal(sessions.confirmRound(), false)
  assert.equal(storage.writes, 2)
  const [result] = JSON.parse(storage.getItem(STORAGE_KEY)!)
  assert.equal(result.winners.length, 3)
  assert.equal(result.prizes[0].remainingQuantity, 0)
  assert.equal(sessions.roundPhase, 'idle')
  await Promise.resolve()
  assert.equal(await sessions.resetResults(), true)
  assert.equal(storage.writes, 3)
  assert.equal(sessions.activeSession?.winners.length, 0)
  assert.equal(sessions.activeSession?.prizes[0].remainingQuantity, 1)
})

test('failed edits and imports preserve memory and the original stored document', async () => {
  const initial = JSON.stringify([fixture()])
  storage.setItem(STORAGE_KEY, initial)
  const sessions = useSessionsStore(pinia)
  const participants = useParticipantsStore(pinia)
  storage.deny = true
  assert.equal(await participants.addParticipant({ name: 'new' }), false)
  assert.equal(await sessions.clearSessionData('test'), false)
  assert.equal(await sessions.createSession('new'), false)
  assert.equal(await sessions.importSession(fixture()), false)
  assert.equal(storage.getItem(STORAGE_KEY), initial)
  assert.equal(sessions.activeSession?.participants.length, 20)
  assert.equal(sessions.sessionsList.length, 1)
})

test('a second tab cannot write during a draw or overwrite a new revision after the lock is released', async () => {
  storage.setItem(STORAGE_KEY, JSON.stringify([fixture()]))
  const pinia2 = createPinia()
  try {
    const first = useSessionsStore(pinia)
    const second = useSessionsStore(pinia2)
    assert.ok(await first.startRound(1))
    assert.equal(await second.createSession('Concurrent'), false)
    assert.match(second.storageError, /另一個分頁/)
    first.revealRound()
    assert.ok(first.redrawRound())
    first.revealRound()
    assert.ok(first.confirmRound())
    await Promise.resolve()
    assert.equal(await second.createSession('Stale'), false)
    assert.equal(second.storageBlocked, true)
    assert.equal(first.sessionsList.length, 1)
  } finally {
    disposePinia(pinia2)
  }
})

test('legacy single-session keys load and stay intact after the first write', async () => {
  const initial = fixture()
  const participants = JSON.stringify(initial.participants)
  const prizes = JSON.stringify(initial.prizes)
  storage.setItem('lucky-draw-participants', participants)
  storage.setItem('lucky-draw-prizes', prizes)
  const sessions = useSessionsStore(pinia)
  assert.equal(sessions.activeSessionId, 'legacy-session')
  assert.equal(storage.getItem(STORAGE_KEY), null)
  assert.ok(await sessions.importSession({ ...initial, schemaVersion: 1 }, '備份', true))
  assert.match(sessions.activeSession!.name, /還原/)
  assert.equal(sessions.sessionsList.length, 2)
  assert.equal(storage.getItem('lucky-draw-participants'), participants)
  assert.equal(storage.getItem('lucky-draw-prizes'), prizes)
})

test('invalid browser data is protected from initialization and subsequent writes', async () => {
  storage.setItem(STORAGE_KEY, '{"incomplete":')
  const sessions = useSessionsStore(pinia)
  assert.equal(sessions.storageBlocked, true)
  assert.equal(await sessions.createSession('new'), false)
  assert.equal(await sessions.startRound(1), false)
  assert.equal(storage.getItem(STORAGE_KEY), '{"incomplete":')
})

test('editing, deleting and clearing records enforce the award and inventory invariants', async () => {
  storage.setItem(STORAGE_KEY, JSON.stringify([fixture()]))
  const sessions = useSessionsStore(pinia)
  const participants = useParticipantsStore(pinia)
  const prizes = usePrizesStore(pinia)
  await sessions.startRound(1)
  sessions.revealRound()
  const winner = sessions.pendingWinners[0].id
  assert.equal(sessions.confirmRound(), true)
  await Promise.resolve()

  assert.equal(await participants.updateParticipant(winner, { name: 'new' }), false)
  assert.equal(await participants.removeParticipant(winner), false)
  assert.equal(await participants.clearAllParticipants(), false)
  assert.equal(await prizes.clearAllPrizes(), false)
  assert.equal(await prizes.removePrize('prize-1'), false)
  assert.equal(await prizes.updatePrize('prize-1', { title: 'renamed', quantity: 1, order: 0 }), false)
  assert.equal(await prizes.updatePrize('prize-1', { title: '第一獎', quantity: 2, order: 0 }), true)
  assert.equal(prizes.prizes[0].remainingQuantity, 1)
  const added = await sessions.createSession('Other')
  assert.ok(added)
  assert.equal(sessions.activeSessionId, added.id)
  assert.equal(await sessions.setActiveSession('test'), true)
  assert.equal(await sessions.deleteSession(added.id), true)
  assert.equal(await sessions.clearSessionData('test'), true)
  assert.deepEqual(sessions.activeSession?.winners, [])
  assert.deepEqual(sessions.activeSession?.participants, [])
  assert.deepEqual(sessions.activeSession?.prizes, [])
})
