import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import * as roundsApi from '@/api/rounds'
import * as calculateApi from '@/api/calculate'
import * as historyApi from '@/api/history'
import { distributeAmount, withCoinPercent } from '@/utils/settlement'
import type { GolfCoinsResult, GolfzoneRound, PlayerAdjustment } from '@/types/domain'
import type { ApiError } from '@/types/error'

// 홀덤/노래방/당구/기타 조정 입력값의 프론트 전용 폼 상태. domain.ts의 PlayerAdjustment와 달리
// etcMemo를 항상 string으로 유지해 입력 바인딩을 단순하게 한다.
interface PlayerAdjustmentForm {
  holdem: number
  karaoke: number
  billiards: number
  etc: number
  etcMemo: string
}

export type AdjustmentCoinKey = 'holdem' | 'karaoke' | 'billiards' | 'etc'

const EMPTY_ADJUSTMENT: PlayerAdjustmentForm = {
  holdem: 0,
  karaoke: 0,
  billiards: 0,
  etc: 0,
  etcMemo: '',
}

const DEFAULT_FINAL_AMOUNT = 100000
const DEFAULT_BASE_COIN_PER_GAME = 5
const DEFAULT_BIRDIE_DOUBLE = true
const DEFAULT_DOUBLE_PAR_PENALTY = true

// Golfzon 계정은 서버(.env)에 등록되어 있어 이 스토어는 자격증명을 다루지 않는다.
export const useNewGameStore = defineStore('newGame', () => {
  const finalAmount = ref(DEFAULT_FINAL_AMOUNT)
  const baseCoinPerGame = ref(DEFAULT_BASE_COIN_PER_GAME)
  const birdieDouble = ref(DEFAULT_BIRDIE_DOUBLE)
  const doubleParPenalty = ref(DEFAULT_DOUBLE_PAR_PENALTY)

  const page = ref(1)
  const fetchedRounds = ref<GolfzoneRound[]>([])
  const selectedRoundIds = ref<string[]>([])
  // 코스명별 메모(다음 게임 때 참고용). 저장할 때 courseNotes로 같이 보낸다.
  const courseNotes = ref<Record<string, string>>({})
  const isFetchingRounds = ref(false)
  const fetchError = ref<ApiError | null>(null)

  const previewResults = ref<GolfCoinsResult[]>([])
  const adjustments = ref<Record<string, PlayerAdjustmentForm>>({})
  const isCalculating = ref(false)
  const calculateError = ref<ApiError | null>(null)

  const isSaving = ref(false)
  const saveError = ref<ApiError | null>(null)

  // 새 정산 화면에 진입할 때마다 호출해서 지난번에 입력했던 값이 남아있지 않게 한다.
  // 골프존에서 가져온 라운드 목록(fetchedRounds)은 여기서 비우지 않는다 - 앱 진입 시
  // 미리 불러와둔(prewarm) 캐시를 새 정산 화면에서도 그대로 재사용하기 위함.
  function resetState() {
    finalAmount.value = DEFAULT_FINAL_AMOUNT
    baseCoinPerGame.value = DEFAULT_BASE_COIN_PER_GAME
    birdieDouble.value = DEFAULT_BIRDIE_DOUBLE
    doubleParPenalty.value = DEFAULT_DOUBLE_PAR_PENALTY

    selectedRoundIds.value = []
    courseNotes.value = {}

    previewResults.value = []
    adjustments.value = {}
    isCalculating.value = false
    calculateError.value = null

    isSaving.value = false
    saveError.value = null
  }

  function isRoundSelected(roundId: string) {
    return selectedRoundIds.value.includes(roundId)
  }

  function toggleRoundSelection(roundId: string) {
    const idx = selectedRoundIds.value.indexOf(roundId)
    if (idx === -1) selectedRoundIds.value.push(roundId)
    else selectedRoundIds.value.splice(idx, 1)
  }

  function clearPreview() {
    previewResults.value = []
    adjustments.value = {}
    calculateError.value = null
  }

  // golf-gazza처럼 +/- 스테퍼로 조정한다. 홀덤/노래방/당구/기타는 음수(잃음)도 유효한 값이라 clamp하지 않는다.
  function adjustCoin(userId: string, key: AdjustmentCoinKey, delta: number) {
    const current = adjustments.value[userId]
    if (!current) return
    current[key] += delta
  }

  const selectedRounds = computed(() =>
    fetchedRounds.value.filter((round) => selectedRoundIds.value.includes(round.roundId)),
  )

  // 같은 코스를 두 번 친 날에도 메모 입력창은 코스당 하나만 보여준다.
  const selectedCourseNames = computed(() => [
    ...new Set(selectedRounds.value.map((round) => round.courseName)),
  ])

  async function fetchRoundsPage() {
    isFetchingRounds.value = true
    fetchError.value = null
    try {
      const rounds = await roundsApi.fetchGolfzoneRounds({ page: page.value })
      const byId = new Map(fetchedRounds.value.map((round) => [round.roundId, round]))
      for (const round of rounds) byId.set(round.roundId, round)
      fetchedRounds.value = Array.from(byId.values()).sort((a, b) =>
        b.playedAt.localeCompare(a.playedAt),
      )
    } catch (err) {
      fetchError.value = err as ApiError
      throw err
    } finally {
      isFetchingRounds.value = false
    }
  }

  function fetchRounds() {
    page.value = 1
    return fetchRoundsPage()
  }

  function fetchMoreRounds() {
    page.value += 1
    return fetchRoundsPage()
  }

  async function calculatePreview() {
    isCalculating.value = true
    calculateError.value = null
    try {
      previewResults.value = await calculateApi.previewCalculate({
        finalAmount: Number(finalAmount.value),
        baseCoinPerGame: Number(baseCoinPerGame.value),
        birdieDouble: birdieDouble.value,
        doubleParPenalty: doubleParPenalty.value,
        rounds: selectedRounds.value,
      })

      const nextAdjustments: Record<string, PlayerAdjustmentForm> = {}
      for (const player of previewResults.value) {
        nextAdjustments[player.userId] = adjustments.value[player.userId] ?? { ...EMPTY_ADJUSTMENT }
      }
      adjustments.value = nextAdjustments
    } catch (err) {
      calculateError.value = err as ApiError
      throw err
    } finally {
      isCalculating.value = false
    }
  }

  // 홀덤/노래방/당구/기타는 서버 없이 프론트에서 golfCoins에 더해 즉시 재분배한다
  // (domain.ts 주석: "단순 덧셈이라 프론트에서 이 결과의 coins에 바로 더해서 쓰면 되고, API로 넘길 필요가 없다").
  // 저장(POST /history) 시점에는 서버가 동일한 계산을 다시 수행해 신뢰하지 않는다.
  const previewWithAdjustments = computed(() => {
    const withAdjustedCoins = previewResults.value.map((player) => {
      const adjustment = adjustments.value[player.userId] ?? EMPTY_ADJUSTMENT
      const adjustmentSum =
        Number(adjustment.holdem || 0) +
        Number(adjustment.karaoke || 0) +
        Number(adjustment.billiards || 0) +
        Number(adjustment.etc || 0)
      return { ...player, golfCoins: player.coins, coins: player.coins + adjustmentSum }
    })
    return withCoinPercent(distributeAmount(Number(finalAmount.value) || 0, withAdjustedCoins))
  })

  async function saveHistory() {
    isSaving.value = true
    saveError.value = null
    try {
      const adjustmentsPayload: PlayerAdjustment[] = previewResults.value.map((player) => {
        const adjustment = adjustments.value[player.userId] ?? EMPTY_ADJUSTMENT
        return {
          userId: player.userId,
          holdem: Number(adjustment.holdem) || 0,
          karaoke: Number(adjustment.karaoke) || 0,
          billiards: Number(adjustment.billiards) || 0,
          etc: Number(adjustment.etc) || 0,
          etcMemo: adjustment.etcMemo || undefined,
        }
      })

      return await historyApi.createHistory({
        finalAmount: Number(finalAmount.value),
        baseCoinPerGame: Number(baseCoinPerGame.value),
        birdieDouble: birdieDouble.value,
        doubleParPenalty: doubleParPenalty.value,
        rounds: selectedRounds.value,
        adjustments: adjustmentsPayload,
        // 선택을 해제한 코스에 적어둔 메모가 남아있을 수 있어 지금 선택된 코스 것만 보낸다.
        courseNotes: selectedCourseNames.value
          .map((courseName) => ({ courseName, note: courseNotes.value[courseName]?.trim() ?? '' }))
          .filter((courseNote) => courseNote.note),
      })
    } catch (err) {
      saveError.value = err as ApiError
      throw err
    } finally {
      isSaving.value = false
    }
  }

  return {
    finalAmount,
    baseCoinPerGame,
    birdieDouble,
    doubleParPenalty,
    page,
    fetchedRounds,
    selectedRoundIds,
    selectedRounds,
    selectedCourseNames,
    courseNotes,
    isFetchingRounds,
    fetchError,
    previewResults,
    previewWithAdjustments,
    adjustments,
    isCalculating,
    calculateError,
    isSaving,
    saveError,
    resetState,
    isRoundSelected,
    toggleRoundSelection,
    clearPreview,
    adjustCoin,
    fetchRounds,
    fetchMoreRounds,
    calculatePreview,
    saveHistory,
  }
})
