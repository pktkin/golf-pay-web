import apiClient from '@/api/client'
import type { StatisticsSummary } from '@/types/domain'

export function fetchStatistics() {
  return apiClient.get<StatisticsSummary>('/statistics')
}
