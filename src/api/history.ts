import apiClient from '@/api/client'
import type {
  HistoryRecord,
  HistoryRecordDetailWithNotes,
  SaveSettlementRequest,
} from '@/types/domain'

export function fetchHistoryList() {
  return apiClient.get<HistoryRecord[]>('/history')
}

export function fetchHistoryDetail(id: string) {
  return apiClient.get<HistoryRecordDetailWithNotes>(`/history/${id}`)
}

export function createHistory(payload: SaveSettlementRequest) {
  return apiClient.post<HistoryRecordDetailWithNotes>('/history', payload)
}

export function deleteHistory(id: string) {
  return apiClient.delete<{ id: string; deleted: boolean }>(`/history/${id}`)
}
