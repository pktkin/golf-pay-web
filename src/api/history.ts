import apiClient from '@/api/client'
import type { HistoryRecord, HistoryRecordDetail, SaveSettlementRequest } from '@/types/domain'

export function fetchHistoryList() {
  return apiClient.get<HistoryRecord[]>('/history')
}

export function fetchHistoryDetail(id: string) {
  return apiClient.get<HistoryRecordDetail>(`/history/${id}`)
}

export function createHistory(payload: SaveSettlementRequest) {
  return apiClient.post<HistoryRecordDetail>('/history', payload)
}

export function deleteHistory(id: string) {
  return apiClient.delete<{ id: string; deleted: boolean }>(`/history/${id}`)
}
