import apiClient from '@/api/client'
import type { GolfzoneRound } from '@/types/domain'

// 골프존 계정은 서버(.env)에 등록되어 있어 클라이언트는 page만 넘긴다.
export function fetchGolfzoneRounds({ page }: { page?: number } = {}) {
  return apiClient.get<GolfzoneRound[]>('/rounds', { params: { page } })
}
