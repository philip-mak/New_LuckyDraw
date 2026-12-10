import { defineStore } from 'pinia'
import { computed, onScopeDispose, ref, shallowRef } from 'vue'
import { applyRound, planRound } from '@/domain/draw'
import { integrityError, parseBackup, parseStoredSessions, withoutAwards, type DrawSession } from '@/domain/session-data'

export const STORAGE_KEY = 'lucky-draw-sessions'
const ACTIVE_SESSION_KEY = 'lucky-draw-active-session'
const LEGACY_KEYS = ['lucky-draw-participants', 'lucky-draw-prizes']
const DEFAULT_COLOR = '#3b82f6'
const STALE_DATA = '另一個分頁已修改抽獎資料。請重新整理後再操作。'
const UNAVAILABLE = '無法使用安全儲存鎖。請使用支援 Web Locks 的瀏覽器，並以 HTTPS 或 localhost 開啟。'
const BUSY = '抽獎或資料更新進行中。請先完成或取消本輪。'
const STORE_FAILURE = '無法儲存資料。請檢查瀏覽器的儲存權限與可用空間後重試。'

type PlannedRound = ReturnType<typeof planRound>
type Round =
  | { phase: 'idle' }
  | { phase: 'acquiring'; token: symbol }
  | { phase: 'drawing' | 'pending'; token: symbol; sessionId: string; count: number; plan: PlannedRound }

function newSession(name: string, color = DEFAULT_COLOR, id: string = crypto.randomUUID()): DrawSession {
  const now = new Date().toISOString()
  return { id, name, color, createdAt: now, lastModified: now, participants: [], prizes: [], winners: [] }
}

export const useSessionsStore = defineStore('sessions', () => {
  const sessions = shallowRef<DrawSession[]>([])
  const activeSessionId = ref<string | null>(null)
  const round = shallowRef<Round>({ phase: 'idle' })
  const writing = ref(false)
  const storageBlocked = ref(false)
  const storageError = ref('')
  let saved: string | null = null
  let legacy: (string | null)[] = []
  let releaseRound: (() => void) | undefined

  const activeSession = computed(() => sessions.value.find(s => s.id === activeSessionId.value) ?? null)
  const activeSessionIssue = computed(() => activeSession.value ? integrityError(activeSession.value) : null)
  const drawLocked = computed(() => round.value.phase !== 'idle')
  const mutationDisabled = computed(() => drawLocked.value || writing.value || storageBlocked.value)
  const pendingWinners = computed(() => round.value.phase === 'pending' ? round.value.plan.map(p => p.display) : [])
  const roundPhase = computed(() => round.value.phase)

  const sessionsList = computed(() => sessions.value.map(s => {
    const prizesCount = s.prizes.reduce((sum, p) => sum + p.quantity, 0)
    const prizesRemaining = s.prizes.reduce((sum, p) => sum + p.remainingQuantity, 0)
    return {
      id: s.id, name: s.name, color: s.color, participantsCount: s.participants.length,
      winnersCount: s.winners.length, prizesCount, prizesRemaining,
      progress: prizesCount ? Math.round((1 - prizesRemaining / prizesCount) * 100) : 0
    }
  }))

  function report(error: unknown): false {
    storageError.value = error instanceof Error ? error.message : STORE_FAILURE
    return false
  }

  function block(message: string) {
    storageBlocked.value = true
    storageError.value = message
  }

  function assertCurrent() {
    if (storageBlocked.value) throw new Error(storageError.value)
    if (localStorage.getItem(STORAGE_KEY) !== saved ||
        (saved === null && LEGACY_KEYS.some((key, index) => localStorage.getItem(key) !== legacy[index]))) {
      block(STALE_DATA)
      throw new Error(STALE_DATA)
    }
  }

  function onStorage(event: StorageEvent) {
    if (event.storageArea !== localStorage || (event.key !== null && event.key !== STORAGE_KEY &&
        !(saved === null && LEGACY_KEYS.includes(event.key)))) return
    try { assertCurrent() } catch { /* assertCurrent reports stale data. */ }
  }

  function initialize() {
    try {
      saved = localStorage.getItem(STORAGE_KEY)
      legacy = saved === null ? LEGACY_KEYS.map(key => localStorage.getItem(key)) : []
      if (saved !== null) {
        sessions.value = parseStoredSessions(JSON.parse(saved))
      } else if (legacy.some(value => value !== null)) {
        const migrated = {
          ...newSession('舊版抽獎', DEFAULT_COLOR, 'legacy-session'),
          participants: JSON.parse(legacy[0] ?? '[]'),
          prizes: JSON.parse(legacy[1] ?? '[]')
        }
        sessions.value = parseStoredSessions([migrated])
      }
      if (!sessions.value.length) sessions.value = [newSession('預設抽獎', DEFAULT_COLOR, 'default-session')]
      let preferred = localStorage.getItem(ACTIVE_SESSION_KEY)
      try { preferred = sessionStorage.getItem(ACTIVE_SESSION_KEY) ?? preferred } catch { /* optional preference */ }
      activeSessionId.value = sessions.value.find(session => session.id === preferred)?.id ?? sessions.value[0].id
    } catch {
      block('無法讀取原有資料，已停止寫入以保護原始資料。')
    }
    if (!storageBlocked.value && !navigator.locks) block(UNAVAILABLE)
  }

  function persist(next: DrawSession[]) {
    assertCurrent()
    const raw = JSON.stringify(next)
    try { localStorage.setItem(STORAGE_KEY, raw) } catch { throw new Error(STORE_FAILURE) }
    saved = raw
    sessions.value = next
  }

  function rememberActive(id: string) {
    activeSessionId.value = id
    try { sessionStorage.setItem(ACTIVE_SESSION_KEY, id) } catch { /* preference is optional */ }
  }

  async function mutate<T>(action: () => T): Promise<T | false> {
    if (storageBlocked.value) return false
    if (mutationDisabled.value) return report(new Error(BUSY))
    writing.value = true
    storageError.value = ''
    try {
      return await navigator.locks.request(STORAGE_KEY, { ifAvailable: true }, lock => {
        if (!lock) throw new Error('另一個分頁正在抽獎或更新資料。請稍後重試。')
        assertCurrent()
        return action()
      })
    } catch (error) {
      return report(error)
    } finally {
      writing.value = false
    }
  }

  function replaceSession(next: DrawSession) {
    const issue = integrityError(next)
    if (issue) throw new Error(issue)
    persist(sessions.value.map(s => s.id === next.id ? { ...next, lastModified: new Date().toISOString() } : s))
    return true
  }

  const updateSessionData = (update: (session: DrawSession) => Pick<DrawSession, 'participants' | 'prizes'>,
    sessionId = activeSessionId.value) => mutate(() => {
    const session = activeSession.value
    if (!session || session.id !== sessionId) throw new Error('場次已變更，請重新操作。')
    const issue = integrityError(session)
    if (issue) throw new Error(issue)
    const data = update(session)
    return replaceSession({ ...session, ...data, winners: data.participants.filter(p => p.isWinner) })
  })

  const resetResults = () => mutate(() => {
    if (!activeSession.value) return false
    return replaceSession({ ...activeSession.value, ...withoutAwards(activeSession.value) })
  })

  const clearSessionData = (id: string) => mutate(() => {
    const session = sessions.value.find(s => s.id === id)
    if (!session) return false
    return replaceSession({ ...session, participants: [], prizes: [], winners: [] })
  })

  const createSession = (name: string, color = DEFAULT_COLOR) => mutate(() => {
    if (!name.trim()) throw new Error('場次名稱為必填。')
    const session = newSession(name.trim(), color)
    persist([...sessions.value, session])
    rememberActive(session.id)
    return session
  })

  const deleteSession = (id: string) => mutate(() => {
    if (sessions.value.length <= 1 || !sessions.value.some(s => s.id === id)) return false
    const next = sessions.value.filter(s => s.id !== id)
    persist(next)
    if (id === activeSessionId.value) rememberActive(next[0].id)
    return true
  })

  const setActiveSession = (id: string) => mutate(() => {
    if (!sessions.value.some(s => s.id === id)) return false
    rememberActive(id)
    return true
  })

  const exportSession = (id: string) => {
    const session = sessions.value.find(s => s.id === id)
    if (!session) return null
    const { name, participants, prizes, winners } = session
    return { schemaVersion: 2, name, exportDate: new Date().toISOString(), participants, prizes, winners }
  }

  const importSession = (input: unknown, fallbackName = '備份', activate = false) => mutate(() => {
    const { name, ...data } = parseBackup(input)
    const session = { ...newSession(`${name ?? fallbackName}（還原）`), ...data }
    persist([...sessions.value, session])
    if (activate) rememberActive(session.id)
    return session
  })

  function cancelRound() {
    round.value = { phase: 'idle' }
    releaseRound?.()
    releaseRound = undefined
  }

  function startRound(count: number): Promise<boolean> {
    if (storageBlocked.value || mutationDisabled.value || !activeSession.value) return Promise.resolve(false)
    const token = Symbol()
    round.value = { phase: 'acquiring', token }
    storageError.value = ''

    return new Promise(resolve => {
      void navigator.locks.request(STORAGE_KEY, { ifAvailable: true }, lock => {
        if (round.value.phase !== 'acquiring' || round.value.token !== token) {
          resolve(false)
          return
        }
        if (!lock) throw new Error('另一個分頁正在抽獎或更新資料。請稍後重試。')
        assertCurrent()
        const session = activeSession.value!
        const issue = integrityError(session)
        if (issue) throw new Error(issue)
        const plan = planRound(session, count)
        round.value = { phase: 'drawing', token, sessionId: session.id, count, plan }
        return new Promise<void>(release => {
          releaseRound = release
          resolve(true)
        })
      }).catch(error => {
        if (round.value.phase !== 'idle' && round.value.token === token) {
          report(error)
          cancelRound()
        }
        resolve(false)
      })
    })
  }

  function revealRound() {
    if (round.value.phase === 'drawing') round.value = { ...round.value, phase: 'pending' }
  }

  function redrawRound() {
    if (round.value.phase !== 'pending' || !activeSession.value) return false
    try {
      assertCurrent()
      const plan = planRound(activeSession.value, round.value.count)
      round.value = { ...round.value, plan, phase: 'drawing' }
      storageError.value = ''
      return true
    } catch (error) {
      return report(error)
    }
  }

  function confirmRound() {
    if (round.value.phase !== 'pending' || activeSession.value?.id !== round.value.sessionId) return false
    try {
      const session = activeSession.value
      replaceSession({ ...session, ...applyRound(session, round.value.plan.map(p => p.award)) })
      storageError.value = ''
      cancelRound()
      return true
    } catch (error) {
      return report(error)
    }
  }

  initialize()
  window.addEventListener('storage', onStorage)
  onScopeDispose(() => {
    cancelRound()
    window.removeEventListener('storage', onStorage)
  })

  return {
    activeSessionId, activeSession, sessionsList, activeSessionIssue,
    storageBlocked, storageError, mutationDisabled, drawLocked, roundPhase, pendingWinners,
    updateSessionData, resetResults, clearSessionData, createSession, deleteSession, setActiveSession,
    exportSession, importSession, startRound, revealRound, redrawRound, confirmRound, cancelRound
  }
})
