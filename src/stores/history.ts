import { ref } from 'vue'
import { defineStore } from 'pinia'
import * as historyApi from '@/api/history'
import type { HistoryRecord, HistoryRecordDetailWithNotes } from '@/types/domain'
import type { ApiError } from '@/types/error'

export const useHistoryStore = defineStore('history', () => {
  const list = ref<HistoryRecord[]>([])
  const currentDetail = ref<HistoryRecordDetailWithNotes | null>(null)
  const isLoading = ref(false)
  const error = ref<ApiError | null>(null)

  async function loadHistoryList() {
    isLoading.value = true
    error.value = null
    try {
      list.value = await historyApi.fetchHistoryList()
    } catch (err) {
      error.value = err as ApiError
    } finally {
      isLoading.value = false
    }
  }

  async function loadHistoryDetail(id: string) {
    isLoading.value = true
    error.value = null
    try {
      currentDetail.value = await historyApi.fetchHistoryDetail(id)
    } catch (err) {
      error.value = err as ApiError
    } finally {
      isLoading.value = false
    }
  }

  async function removeHistory(id: string) {
    await historyApi.deleteHistory(id)
    list.value = list.value.filter((record) => record.id !== id)
    if (currentDetail.value?.id === id) currentDetail.value = null
  }

  return {
    list,
    currentDetail,
    isLoading,
    error,
    loadHistoryList,
    loadHistoryDetail,
    removeHistory,
  }
})
