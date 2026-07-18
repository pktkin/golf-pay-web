import { ref } from 'vue'
import { defineStore } from 'pinia'
import * as statisticsApi from '@/api/statistics'
import type { StatisticsSummary } from '@/types/domain'
import type { ApiError } from '@/types/error'

export const useStatisticsStore = defineStore('statistics', () => {
  const summary = ref<StatisticsSummary | null>(null)
  const isLoading = ref(false)
  const error = ref<ApiError | null>(null)

  async function loadStatistics() {
    isLoading.value = true
    error.value = null
    try {
      summary.value = await statisticsApi.fetchStatistics()
    } catch (err) {
      error.value = err as ApiError
    } finally {
      isLoading.value = false
    }
  }

  return { summary, isLoading, error, loadStatistics }
})
