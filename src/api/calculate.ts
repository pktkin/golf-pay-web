import apiClient from '@/api/client'
import type { CalculateRequest, GolfCoinsResult } from '@/types/domain'

export function previewCalculate(payload: CalculateRequest) {
  return apiClient.post<GolfCoinsResult[]>('/calculate', payload)
}
