import type { GolfzoneRound } from '@/types/domain'

// settlement.service.ts의 calculatePlayerRoundCoins를 홀 단위로 그대로 미러링한다 -
// 홀별 코인 조회는 서버 호출 없이 이미 가져온 라운드 데이터로 클라이언트에서 계산한다.
export interface HoleCoinRow {
  hole: number
  par: number
  isBirdieHole: boolean
}

export interface PlayerHoleCoins {
  userId: string
  userName: string
  rawScores: number[]
  holeCoins: number[]
  holeDoubled: boolean[]
  totalCoins: number
}

export interface RoundHoleCoinBreakdown {
  holes: HoleCoinRow[]
  players: PlayerHoleCoins[]
}

interface HoleCoinOptions {
  baseCoinPerGame: number
  birdieDouble: boolean
  doubleParPenalty: boolean
}

export function calculateRoundHoleCoins(
  round: GolfzoneRound,
  options: HoleCoinOptions,
): RoundHoleCoinBreakdown {
  const birdieHoles = round.baseScores.map((_par, hole) =>
    round.players.some((player) => player.playScores[hole] <= -1),
  )

  const holes: HoleCoinRow[] = round.baseScores.map((par, hole) => ({
    hole: hole + 1,
    par,
    isBirdieHole: birdieHoles[hole],
  }))

  const players: PlayerHoleCoins[] = round.players.map((player) => {
    const holeCoins: number[] = []
    const holeDoubled: boolean[] = []
    round.baseScores.forEach((par, hole) => {
      let value = player.playScores[hole]
      let doubled = false
      if (options.doubleParPenalty && value >= par) {
        value *= 2
        doubled = true
      }
      if (options.birdieDouble && birdieHoles[hole]) {
        value *= 2
        doubled = true
      }
      holeCoins.push(value)
      holeDoubled.push(doubled)
    })
    const totalCoins = options.baseCoinPerGame + holeCoins.reduce((sum, v) => sum + v, 0)
    return {
      userId: player.userId,
      userName: player.userName,
      rawScores: player.playScores,
      holeCoins,
      holeDoubled,
      totalCoins,
    }
  })

  return { holes, players }
}
