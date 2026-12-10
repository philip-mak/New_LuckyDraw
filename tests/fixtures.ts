import type { DrawSession } from '../src/domain/session-data'

export function fixture(size = 20): DrawSession {
  const now = new Date().toISOString()
  return {
    id: 'test', name: '測試活動', color: '#123456', createdAt: now, lastModified: now,
    participants: Array.from({ length: size }, (_, i) => ({ id: 'person-' + i, name: 'Person ' + i })),
    prizes: [{ id: 'prize-1', title: '第一獎', quantity: 1, remainingQuantity: 1, order: 0 },
      { id: 'prize-2', title: '第二獎', quantity: size, remainingQuantity: size, order: 1 }],
    winners: []
  }
}
