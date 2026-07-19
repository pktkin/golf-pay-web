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
  amount: number
}

export interface SaveSettlementRequest extends CalculateRequest {
  adjustments?: PlayerAdjustment[]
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
  topCourses: { courseName: string; count: number }[]
  timeline: {
    id: string
    createdAt: string
    results: { userId: string; userName: string; amount: number }[]
  }[]
}
