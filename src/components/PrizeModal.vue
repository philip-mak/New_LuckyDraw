<template>
  <div class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
    <div class="bg-white rounded-lg p-6 w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
      <div class="flex justify-between items-center mb-4">
        <h3 class="text-lg font-semibold text-gray-900">新增獎品</h3>
        <button @click="$emit('close')" class="text-gray-400 hover:text-gray-600">
          <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
          </svg>
        </button>
      </div>

      <div class="space-y-6">
        <!-- Single Prize Form -->
        <div>
          <h4 class="font-medium text-gray-900 mb-3">新增單一獎品</h4>
          <form @submit.prevent="addSinglePrize" class="space-y-4">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">
            獎品名稱 *
          </label>
          <input
            v-model="prizeForm.title"
            type="text"
            required
            placeholder="例如: 第一名獎盃"
            class="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">
            描述 (選填)
          </label>
          <textarea
            v-model="prizeForm.description"
            rows="3"
            placeholder="描述獎品..."
            class="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          ></textarea>
        </div>

        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">
            數量 *
          </label>
          <input
            v-model.number="prizeForm.quantity"
            type="number"
            min="1"
            required
            placeholder="這個獎品有幾個？"
            class="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">
            抽獎順序
          </label>
          <input
            v-model.number="prizeForm.order"
            type="number"
            min="1"
            placeholder="此獎品應被抽中的順序 (1 = 第一個)"
            class="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

            <div class="flex gap-3 pt-4">
              <button type="button" @click="clearForm" class="btn-secondary flex-1">
                清除
              </button>
              <button 
                type="submit" 
                :disabled="sessionsStore.mutationDisabled || !prizeForm.title.trim() || prizeForm.quantity < 1"
                class="btn-primary flex-1"
                :class="{ 'opacity-50 cursor-not-allowed': !prizeForm.title.trim() || prizeForm.quantity < 1 }"
              >
                新增獎品
              </button>
            </div>
          </form>
        </div>

        <!-- CSV Import Section -->
        <div class="border-t pt-4">
          <h4 class="font-medium text-gray-900 mb-3">從 CSV 匯入獎品</h4>
          <div class="space-y-3">
            <div class="text-sm text-gray-600">
              上傳包含以下欄位的 CSV 檔案: 獎品名稱, 描述, 數量, 順序
            </div>
            <input
              type="file"
              :disabled="sessionsStore.mutationDisabled"
              accept=".csv"
              @change="handleCSVUpload"
              class="w-full p-2 border border-gray-300 rounded-md"
            />
            <div class="text-xs text-gray-500">
              CSV 格式範例:<br/>
              獎品名稱,描述,數量,順序<br/>
              第一名獎盃,金色獎盃,1,1<br/>
              第二名獎牌,銀色獎牌,1,2<br/>
              參加獎,精美禮品,10,3
            </div>
          </div>
        </div>

        <!-- Bulk Add Section -->
        <div class="border-t pt-4">
          <h4 class="font-medium text-gray-900 mb-3">批量新增獎品 (一行一個)</h4>
          <textarea
            v-model="bulkPrizes"
            placeholder="請輸入獎品名稱，一行一個...&#10;例如:&#10;第一名獎盃&#10;第二名獎牌&#10;參加獎"
            rows="4"
            class="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          ></textarea>
          <button 
            @click="addBulkPrizes"
            :disabled="sessionsStore.mutationDisabled || !bulkPrizes.trim()"
            class="btn-secondary w-full mt-2"
            :class="{ 'opacity-50 cursor-not-allowed': !bulkPrizes.trim() }"
          >
            新增所有獎品
          </button>
        </div>

        <!-- Close Button -->
        <div class="border-t pt-4">
          <button @click="$emit('close')" class="btn-secondary w-full">
            關閉
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { usePrizesStore } from '@/stores/prizes'

import { useSessionsStore } from '@/stores/sessions'
import { prizesFromCsv } from '@/domain/csv'
import { readImportFile } from '@/domain/files'

const sessionsStore = useSessionsStore()
const prizesStore = usePrizesStore()

defineEmits<{
  close: []
}>()

const nextOrder = () => prizesStore.prizes.reduce((max, prize) => Math.max(max, prize.order), 0) + 1
const blankPrize = () => ({ title: '', description: '', quantity: 1, order: nextOrder() })
const prizeForm = ref(blankPrize())
const bulkPrizes = ref('')

function clearForm() {
  prizeForm.value = blankPrize()
}

async function addSinglePrize() {
  if (prizeForm.value.title.trim() && await prizesStore.addPrize(prizeForm.value)) clearForm()
}

async function addBulkPrizes() {
  const firstOrder = nextOrder()
  const entries = bulkPrizes.value.split('\n').map(name => name.trim()).filter(Boolean)
    .map((title, index) => ({ title, quantity: 1, order: firstOrder + index }))
  if (entries.length && await prizesStore.addPrizes(entries)) bulkPrizes.value = ''
}

async function handleCSVUpload(event: Event) {
  const sessionId = sessionsStore.activeSessionId
  try {
    const text = await readImportFile(event)
    if (text === null) return
    const entries = prizesFromCsv(text, nextOrder())
    if (await prizesStore.addPrizes(entries, sessionId)) alert(`已匯入 ${entries.length} 項獎品。`)
  } catch (error) {
    alert(error instanceof Error ? error.message : '無法讀取 CSV 檔案。')
  }
}
</script>
