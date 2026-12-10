import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { Participant } from '@/types'
import { useSessionsStore } from './sessions'

export type ParticipantDetails = Pick<Participant, 'name' | 'email' | 'position' | 'group'>

export function newParticipant({ name, email, position, group }: ParticipantDetails): Participant {
  return { id: crypto.randomUUID(), name: name.trim(), email, position, group, isSelected: false, isWinner: false }
}

export const useParticipantsStore = defineStore('participants', () => {
  const sessionsStore = useSessionsStore()
  const selectedParticipant = ref<Participant | null>(null)
  const participants = computed(() => sessionsStore.activeSession?.participants ?? [])
  const activeParticipants = computed(() => participants.value.filter(p => !p.isWinner))
  const winners = computed(() => participants.value.filter(p => p.isWinner))
  const totalParticipants = computed(() => participants.value.length)

  const addParticipants = (entries: ParticipantDetails[], sessionId = sessionsStore.activeSessionId) =>
    sessionsStore.updateSessionData(session => ({
      participants: [...session.participants, ...entries.map(newParticipant)],
      prizes: session.prizes
    }), sessionId)

  const addParticipant = (entry: ParticipantDetails) => addParticipants([entry])

  const removeParticipant = (id: string) => sessionsStore.updateSessionData(session => {
    const participant = session.participants.find(p => p.id === id)
    if (!participant || participant.isWinner) throw new Error('無法刪除參與者。已獲獎者須先重設結果。')
    return { participants: session.participants.filter(p => p.id !== id), prizes: session.prizes }
  })

  const updateParticipant = (id: string, { name, email, position, group }: ParticipantDetails) =>
    sessionsStore.updateSessionData(session => {
      const participant = session.participants.find(p => p.id === id)
      if (!participant || participant.isWinner) throw new Error('無法修改參與者。已獲獎者須先重設結果。')
      return {
        participants: session.participants.map(p => p.id === id ? { ...p, name: name.trim(), email, position, group } : p),
        prizes: session.prizes
      }
    })

  const clearAllParticipants = () => sessionsStore.updateSessionData(session => {
    if (session.winners.length) throw new Error('請先重設抽獎結果，再移除所有參與者。')
    return { participants: [], prizes: session.prizes }
  })

  const selectParticipant = (participant: Participant) => { selectedParticipant.value = participant }
  const clearSelection = () => { selectedParticipant.value = null }

  return {
    participants, selectedParticipant, activeParticipants, winners, totalParticipants, addParticipant,
    addParticipants, removeParticipant, updateParticipant, selectParticipant, clearSelection, clearAllParticipants
  }
})
