import apiClient from '@/api/client'
import type { GolfzoneRound } from '@/types/domain'

// 골프존 계정은 서버(.env)에 등록되어 있어 클라이언트는 page만 넘긴다.
// 서버 콜드스타트 직후엔 골프존 로그인부터 새로 해야 해서 몇십 초까지 걸릴 수 있다 -
// 기본 10초 타임아웃(client.ts)보다 넉넉하게 잡아서, 프리워밍 호출이 응답을 기다리는 동안
// 클라이언트가 먼저 포기해버리는 일이 없게 한다.
export function fetchGolfzoneRounds({ page }: { page?: number } = {}) {
  return apiClient.get<GolfzoneRound[]>('/rounds', { params: { page }, timeout: 60000 })
}
