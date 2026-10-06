// finalAmount을 coins 비중만큼 나눠 amount로 환산한다. settlement.service.ts의 계산식과 동일해야
// 어드저스트먼트(홀덤/노래방/당구/기타)를 반영한 실시간 미리보기가 저장 결과와 어긋나지 않는다.
export function distributeAmount<T extends { coins: number }>(
  finalAmount: number,
  players: T[],
): (T & { amount: number })[] {
  const totalCoins = players.reduce((sum, player) => sum + player.coins, 0)

  return players.map((player) => ({
    ...player,
    amount:
      totalCoins === 0 ? 0 : Math.round((finalAmount * player.coins) / totalCoins / 100) * 100,
  }))
}

// 참가자별 코인이 전체 코인 합에서 차지하는 비중(%)을 소수 1자리로 붙인다. API는 이 값을 내려주지 않아서
// 미리보기/목록/상세가 전부 이 함수를 써야 반올림이 서로 어긋나지 않는다.
export function withCoinPercent<T extends { coins: number }>(
  players: T[],
): (T & { coinPercent: number })[] {
  const totalCoins = players.reduce((sum, player) => sum + player.coins, 0)

  return players.map((player) => ({
    ...player,
    coinPercent: totalCoins === 0 ? 0 : Math.round((player.coins / totalCoins) * 1000) / 10,
  }))
}
