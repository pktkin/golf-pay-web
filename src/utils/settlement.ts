// finalAmount을 coins 비중만큼 나눠 amount로 환산한다. settlement.service.ts의 계산식과 동일해야
// 어드저스트먼트(홀덤/노래방/당구/기타)를 반영한 실시간 미리보기가 저장 결과와 어긋나지 않는다.
// coinPercent도 같은 이유로 여기서 다시 계산한다 - POST /calculate가 주는 값은 골프 코인만의 비중이다.
export function distributeAmount<T extends { coins: number }>(
  finalAmount: number,
  players: T[],
): (T & { amount: number; coinPercent: number })[] {
  const totalCoins = players.reduce((sum, player) => sum + player.coins, 0)

  return players.map((player) => ({
    ...player,
    amount: totalCoins === 0 ? 0 : Math.round((finalAmount * player.coins) / totalCoins / 100) * 100,
    coinPercent: totalCoins === 0 ? 0 : Math.round((player.coins / totalCoins) * 1000) / 10,
  }))
}
