import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { Prize } from '@/types'
import { useSessionsStore } from './sessions'

export const usePrizesStore = defineStore('prizes', () => {
  const sessionsStore = useSessionsStore()

  // Get prizes from active session
  const prizes = computed(() => {
    return sessionsStore.activeSession?.prizes || []
  })

  const availablePrizes = computed(() =>
    prizes.value
      .filter(p => p.remainingQuantity > 0)
      .sort((a, b) => a.order - b.order)
  )

  const totalPrizes = computed(() => prizes.value.length)

  const addPrize = (prize: Omit<Prize, 'id'>) => {
    if (!Number.isSafeInteger(prize.quantity) || prize.quantity < 1) { alert('獎品數量必須為正整數'); return }
    if (!sessionsStore.activeSession) return
    
    const newPrize: Prize = {
      ...prize,
      id: crypto.randomUUID(),
      remainingQuantity: prize.remainingQuantity ?? prize.quantity
    }
    
    const updated = [...prizes.value, newPrize]
    sessionsStore.updateSessionData({ prizes: updated })
  }

  const addPrizes = (prizeList: Omit<Prize, 'id'>[]) => {
    if (prizeList.some(p => !Number.isSafeInteger(p.quantity) || p.quantity < 1)) { alert('獎品數量必須為正整數'); return }
    if (!sessionsStore.activeSession) return
    
    const newPrizes = prizeList.map(p => ({
      ...p,
      id: crypto.randomUUID(),
      remainingQuantity: p.remainingQuantity ?? p.quantity
    }))
    
    const updated = [...prizes.value, ...newPrizes]
    sessionsStore.updateSessionData({ prizes: updated })
  }

  const removePrize = (id: string) => {
    if (prizes.value.some(p => p.id === id && p.remainingQuantity !== p.quantity)) { alert('不可刪除已派發的獎品'); return }
    if (!sessionsStore.activeSession) return
    
    const updated = prizes.value.filter(p => p.id !== id)
    sessionsStore.updateSessionData({ prizes: updated })
  }

  const updatePrize = (id: string, updates: Partial<Prize>) => {
    if (!sessionsStore.activeSession) return
    
    const original = prizes.value.find(p => p.id === id)
    if (!original) return
    const issued = original.quantity - original.remainingQuantity
    if (updates.quantity !== undefined && (!Number.isSafeInteger(updates.quantity) || updates.quantity < Math.max(1, issued))) { alert('獎品數量無效'); return }
    if (issued > 0 && updates.title !== undefined && updates.title !== original.title) { alert('不可更改已派發獎品名稱'); return }
    const updated = prizes.value.map(p => {
      if (p.id !== id) return p
      
      const updatedPrize = { ...p, ...updates }
      
      // Ensure remaining quantity doesn't exceed total quantity
      if (updates.quantity !== undefined) {
        updatedPrize.remainingQuantity = updates.quantity - issued
      }
      
      return updatedPrize
    })
    
    sessionsStore.updateSessionData({ prizes: updated })
  }

  const consumePrize = (id: string) => {
    if (!sessionsStore.activeSession) return false
    
    const prize = prizes.value.find(p => p.id === id)
    if (!prize || prize.remainingQuantity <= 0) return false
    
    const updated = prizes.value.map(p =>
      p.id === id ? { ...p, remainingQuantity: p.remainingQuantity - 1 } : p
    )
    
    sessionsStore.updateSessionData({ prizes: updated })
    return true
  }

  const returnPrize = (id: string) => {
    if (!sessionsStore.activeSession) return false
    
    const prize = prizes.value.find(p => p.id === id)
    if (!prize) return false
    
    // Don't return more than the original quantity
    if (prize.remainingQuantity >= prize.quantity) return false
    
    const updated = prizes.value.map(p =>
      p.id === id ? { ...p, remainingQuantity: p.remainingQuantity + 1 } : p
    )
    
    sessionsStore.updateSessionData({ prizes: updated })
    return true
  }

  const resetAllPrizes = () => {
    if (!sessionsStore.activeSession) return
    
    const updated = prizes.value.map(p => ({
      ...p,
      remainingQuantity: p.quantity
    }))
    
    sessionsStore.updateSessionData({ prizes: updated })
  }

  const clearAllPrizes = () => {
    if (!sessionsStore.activeSession) return
    
    sessionsStore.updateSessionData({ prizes: [] })
  }

  const getNextAvailablePrize = (): Prize | null => {
    return availablePrizes.value
      .sort((a, b) => a.order - b.order)[0] || null
  }

  return {
    prizes,
    availablePrizes,
    totalPrizes,
    addPrize,
    addPrizes,
    removePrize,
    updatePrize,
    consumePrize,
    returnPrize,
    resetAllPrizes,
    clearAllPrizes,
    getNextAvailablePrize
  }
})