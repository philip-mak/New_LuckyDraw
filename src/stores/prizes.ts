import { defineStore } from 'pinia'
import { computed } from 'vue'
import type { Prize } from '@/types'
import { useSessionsStore } from './sessions'

export type PrizeDetails = Pick<Prize, 'title' | 'description' | 'quantity' | 'order'>

export function newPrize({ title, description, quantity, order }: PrizeDetails): Prize {
  return { id: crypto.randomUUID(), title: title.trim(), description, quantity, order, remainingQuantity: quantity }
}

export const usePrizesStore = defineStore('prizes', () => {
  const sessionsStore = useSessionsStore()
  const prizes = computed(() => sessionsStore.activeSession?.prizes ?? [])
  const availablePrizes = computed(() => prizes.value.filter(p => p.remainingQuantity > 0).sort((a, b) => a.order - b.order))
  const totalPrizes = computed(() => prizes.value.length)

  const addPrizes = (entries: PrizeDetails[], sessionId = sessionsStore.activeSessionId) =>
    sessionsStore.updateSessionData(session => ({
      participants: session.participants,
      prizes: [...session.prizes, ...entries.map(newPrize)]
    }), sessionId)

  const addPrize = (entry: PrizeDetails) => addPrizes([entry])

  const removePrize = (id: string) => sessionsStore.updateSessionData(session => {
    const prize = session.prizes.find(p => p.id === id)
    if (!prize || prize.remainingQuantity !== prize.quantity) throw new Error('無法刪除獎品。已派發獎品須先重設結果。')
    return { participants: session.participants, prizes: session.prizes.filter(p => p.id !== id) }
  })

  const updatePrize = (id: string, { title, description, quantity, order }: PrizeDetails) =>
    sessionsStore.updateSessionData(session => {
      const original = session.prizes.find(p => p.id === id)
      if (!original) throw new Error('找不到獎品。')
      const issued = original.quantity - original.remainingQuantity
      if (issued && title.trim() !== original.title.trim()) throw new Error('不可更改已派發獎品名稱。')
      if (quantity < issued) throw new Error('獎品數量不得少於已派發數量。')
      return {
        participants: session.participants,
        prizes: session.prizes.map(p => p.id === id
          ? { ...p, title: issued ? original.title : title.trim(), description, quantity, order, remainingQuantity: quantity - issued }
          : p)
      }
    })

  const clearAllPrizes = () => sessionsStore.updateSessionData(session => {
    if (session.winners.length) throw new Error('請先重設抽獎結果，再移除所有獎品。')
    return { participants: session.participants, prizes: [] }
  })

  return { prizes, availablePrizes, totalPrizes, addPrize, addPrizes, removePrize, updatePrize, clearAllPrizes }
})
