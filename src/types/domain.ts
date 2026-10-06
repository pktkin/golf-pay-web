// golf-pay-api(C:\project\golf-pay-api\src\types\domain.ts)의 실제 계약을 그대로 미러링한다.
// 백엔드 계약이 바뀌면 이 파일을 다시 대조해서 갱신할 것 - 지금까지 이미 두 번 드리프트했다.

export interface GolfzonePlayerScore {
  userId: string
  userName: string
  playScores: number[]
}

export interface GolfzoneRound {
  roundId: string
  courseName: string
  playedAt: string // "YYYY-MM-DD"
  baseScores: number[]
  players: GolfzonePlayerScore[]
}

export interface PlayerAdjustment {
  userId: string
  holdem: number
  karaoke: number
  billiards: number
  etc: number
  etcMemo?: string
}

export interface CalculateRequest {
  finalAmount: number
  baseCoinPerGame: number
  birdieDouble: boolean
  doubleParPenalty: boolean
  rounds: GolfzoneRound[]
}

export interface GolfCoinsResult {
  userId: string
  userName: string
  coins: number
  coinPercent: number // 전체 코인 합 대비 비중(%), 소수 1자리. 미리보기에선 골프 코인만의 비중
  amount: number
}

export interface SaveSettlementRequest extends CalculateRequest {
  adjustments?: PlayerAdjustment[]
  courseNotes?: { courseName: string; note: string }[] // rounds에 없는 courseName이면 에러, 빈 note는 무시
}

// 다음 게임 코스 고를 때 참고하는 코스별 메모 (예: "OB 없어서 재미없음").
export interface CourseNote {
  id: string
  courseName: string
  note: string
  settlementId?: string
  createdAt: string
  updatedAt: string
}

export interface SettlementResult {
  userId: string
  userName: string
  golfCoins: number
  holdem: number
  karaoke: number
  billiards: number
  etc: number
  etcMemo?: string
  coins: number
  coinPercent: number // 최종 코인(조정 포함) 기준 비중(%), 소수 1자리. 저장값이 아니라 조회 시 계산됨
  amount: number
}

export interface HistoryRecord {
  id: string
  finalAmount: number
  baseCoinPerGame: number
  birdieDouble: boolean
  doubleParPenalty: boolean
  roundIds: string[]
  courseNames: string[]
  results: SettlementResult[]
  createdAt: string
}

export interface HistoryRecordDetail extends HistoryRecord {
  rounds: GolfzoneRound[]
}

// GET /history/:id, POST /history 응답 - 그 정산 때 남긴 코스 메모까지 포함.
export interface HistoryRecordDetailWithNotes extends HistoryRecordDetail {
  courseNotes: CourseNote[]
}

export interface StatisticsSummary {
  totalRounds: number
  totalAmountSettled: number
  byPlayer: {
    userId: string
    userName: string
    netAmount: number
    roundCount: number
    holdemTotal: number
    karaokeTotal: number
    billiardsTotal: number
    etcTotal: number
    birdieOrBetterCount: number
    doubleParCount: number
  }[]
  topWinner: { userId: string; userName: string; netAmount: number }
  topLoser: { userId: string; userName: string; netAmount: number }
  // 최근 라운딩 날짜(내림차순) → 코스명 순으로 정렬되어 내려온다.
  topCourses: {
    courseName: string
    count: number
    lastPlayedAt: string | null // "YYYY-MM-DD"
  }[]
  timeline: {
    id: string
    createdAt: string
    results: { userId: string; userName: string; amount: number }[]
  }[]
}
