<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useHistoryStore } from '@/stores/history'
import { formatDateTime, formatKRW, formatPercent, formatPlayedDate } from '@/utils/format'
import { calculateRoundHoleCoins } from '@/utils/holeCoins'
import { withCoinPercent } from '@/utils/settlement'
import type { GolfzoneRound, SettlementResult } from '@/types/domain'

const props = defineProps<{ id: string }>()

const router = useRouter()
const historyStore = useHistoryStore()

onMounted(() => {
  historyStore.loadHistoryDetail(props.id)
})

const expandedRoundIds = ref<string[]>([])

function isExpanded(roundId: string) {
  return expandedRoundIds.value.includes(roundId)
}

function toggleExpanded(roundId: string) {
  const idx = expandedRoundIds.value.indexOf(roundId)
  if (idx === -1) expandedRoundIds.value.push(roundId)
  else expandedRoundIds.value.splice(idx, 1)
}

// 버디/더블파로 *2가 된 점수는 빨간색, 버디 덕분에 -(마이너스)가 된 코인은 파란색, 나머지는 검은색.
function holeCellClass(coin: number, doubled: boolean) {
  if (coin < 0) return 'text-blue-600'
  if (doubled) return 'text-red-600'
  return 'text-slate-900'
}

function roundHoleCoins(round: GolfzoneRound) {
  const detail = historyStore.currentDetail
  if (!detail) return calculateRoundHoleCoins(round, { baseCoinPerGame: 0, birdieDouble: false, doubleParPenalty: false })
  return calculateRoundHoleCoins(round, {
    baseCoinPerGame: detail.baseCoinPerGame,
    birdieDouble: detail.birdieDouble,
    doubleParPenalty: detail.doubleParPenalty,
  })
}

// 이 정산을 저장할 때 해당 코스에 남긴 메모.
function courseNotesOf(courseName: string) {
  return (historyStore.currentDetail?.courseNotes ?? []).filter(
    (courseNote) => courseNote.courseName === courseName,
  )
}

const MEDALS =['🥇', '🥈', '🥉']

// 금액(코인)이 적은 사람 순으로 정렬하고, 그 순서 그대로 상위 3명에게 메달을 매긴다.
function rankedResults(results: SettlementResult[]) {
  return withCoinPercent(results)
    .sort((a, b) => a.amount - b.amount)
    .map((result, i) => ({ result, medal: MEDALS[i] }))
}

async function handleDelete() {
  if (!window.confirm('이 정산내역을 삭제할까요?')) return
  try {
    await historyStore.removeHistory(props.id)
    router.push('/')
  } catch {
    window.alert('삭제에 실패했습니다.')
  }
}
</script>

<template>
  <section class="mx-auto w-full max-w-3xl space-y-6 px-4 py-12 sm:px-8 sm:py-16">
    <div
      v-if="historyStore.isLoading && !historyStore.currentDetail"
      class="glass-card py-24 text-center text-sm text-muted-foreground"
    >
      불러오는 중...
    </div>

    <template v-else-if="historyStore.currentDetail">
      <div class="flex items-start justify-between gap-4">
        <div class="space-y-1">
          <h1 class="gradient-text text-lg font-bold">
            {{ historyStore.currentDetail.courseNames.join(', ') }}
          </h1>
          <p class="text-muted-foreground text-xs">
            {{ formatDateTime(historyStore.currentDetail.createdAt) }}
          </p>
          <p class="text-3xl font-extrabold tracking-tight text-emerald-600 tabular-nums">
            {{ formatKRW(historyStore.currentDetail.finalAmount) }}
          </p>
          <div class="flex flex-wrap gap-2 pt-1">
            <span
              v-if="historyStore.currentDetail.birdieDouble"
              class="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700"
              >버디더블</span
            >
            <span
              v-if="historyStore.currentDetail.doubleParPenalty"
              class="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700"
              >더블파페널티</span
            >
          </div>
        </div>
        <button
          type="button"
          aria-label="삭제"
          class="text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-full border border-slate-200 hover:bg-slate-50 hover:text-red-600"
          @click="handleDelete"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="h-4 w-4"
          >
            <path d="M3 6h18" />
            <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
          </svg>
        </button>
      </div>

      <div class="glass-card px-6 py-6">
        <span class="card-accent" />
        <h2 class="mb-4 text-sm font-medium text-slate-700">정산 결과</h2>
        <ul class="flex flex-col gap-2">
          <li
            v-for="{ result, medal } in rankedResults(historyStore.currentDetail.results)"
            :key="result.userId"
            class="rounded-lg border border-slate-200 px-3 py-3 text-sm"
          >
            <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <span class="flex min-w-0 items-center gap-1 font-medium">
                <span v-if="medal" class="shrink-0">{{ medal }}</span>
                <span class="truncate">{{ result.userName }}</span>
              </span>
              <span class="flex items-center gap-2 whitespace-nowrap">
                <span
                  class="font-semibold tabular-nums whitespace-nowrap"
                  :class="result.amount >= 0 ? 'text-emerald-600' : 'text-red-600'"
                >
                  {{ formatKRW(result.amount) }}
                </span>
                <span
                  class="text-muted-foreground text-[0.65rem] tabular-nums"
                >
                  {{ formatPercent(result.coinPercent) }}
                </span>
                <span
                  class="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700"
                >
                  {{ result.coins }} coins
                </span>
              </span>
            </div>
            <p class="text-muted-foreground mt-1 text-xs">
              골프 {{ result.golfCoins }}
              <span v-if="result.holdem">· 홀덤 {{ result.holdem }}</span>
              <span v-if="result.karaoke">· 노래방 {{ result.karaoke }}</span>
              <span v-if="result.billiards">· 당구 {{ result.billiards }}</span>
              <span v-if="result.etc"
                >· 기타 {{ result.etc }}{{ result.etcMemo ? ` (${result.etcMemo})` : '' }}</span
              >
            </p>
          </li>
        </ul>
      </div>

      <div class="glass-card px-6 py-6">
        <span class="card-accent" />
        <h2 class="mb-4 text-sm font-medium text-slate-700">라운드별 홀 코인</h2>
        <p
          v-if="historyStore.currentDetail.rounds.length === 0"
          class="text-muted-foreground text-sm"
        >
          홀별 스코어 데이터가 없습니다.
        </p>
        <div v-else class="flex flex-col gap-3">
          <div
            v-for="round in historyStore.currentDetail.rounds"
            :key="round.roundId"
            class="rounded-lg border border-slate-200"
          >
            <button
              type="button"
              class="flex w-full items-center justify-between px-4 py-3 text-left text-sm"
              @click="toggleExpanded(round.roundId)"
            >
              <span>
                <span class="font-medium">{{ round.courseName }}</span>
                <span class="text-muted-foreground ml-2 text-xs">{{
                  formatPlayedDate(round.playedAt)
                }}</span>
                <span
                  v-for="courseNote in courseNotesOf(round.courseName)"
                  :key="courseNote.id"
                  class="text-muted-foreground mt-1 block text-xs"
                >
                  📝 {{ courseNote.note }}
                </span>
              </span>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                class="text-muted-foreground h-4 w-4 shrink-0 transition-transform"
                :class="isExpanded(round.roundId) ? 'rotate-180' : ''"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>

            <div
              v-if="isExpanded(round.roundId)"
              class="overflow-x-auto border-t border-slate-200 px-4 py-3"
            >
              <table class="w-full min-w-160 text-center text-xs tabular-nums">
                <thead>
                  <tr class="bg-[#629f2b] text-white">
                    <th class="px-1 py-1 text-left">홀</th>
                    <th
                      v-for="hole in roundHoleCoins(round).holes"
                      :key="hole.hole"
                      class="px-1.5 py-1"
                    >
                      {{ hole.hole }}
                    </th>
                    <th class="px-1.5 py-1">합계</th>
                  </tr>
                </thead>
                <tbody>
                  <tr class="border-t border-slate-200 bg-[#75b43a] text-white">
                    <td class="px-1.5 py-1 text-left">Par</td>
                    <td
                      v-for="hole in roundHoleCoins(round).holes"
                      :key="hole.hole"
                      class="px-1.5 py-1"
                    >
                      {{ hole.par }}
                    </td>
                    <td class="px-1.5 py-1" />
                  </tr>
                  <tr
                    v-for="player in roundHoleCoins(round).players"
                    :key="player.userId"
                    class="border-t border-slate-200"
                  >
                    <td class="px-1.5 py-1 text-left font-medium text-slate-900">
                      {{ player.userName }}
                    </td>
                    <td
                      v-for="(coin, i) in player.holeCoins"
                      :key="i"
                      class="px-1.5 py-1"
                      :class="holeCellClass(coin, player.holeDoubled[i])"
                    >
                      {{ coin > 0 ? `+${coin}` : coin }}
                    </td>
                    <td class="px-1.5 py-1 font-semibold text-slate-900">
                      {{ player.totalCoins }}
                    </td>
                  </tr>
                </tbody>
              </table>
              <p class="text-muted-foreground mt-2 text-[0.7rem]">
                합계 = 기본코인 {{ historyStore.currentDetail.baseCoinPerGame }} + 홀별 코인 합
              </p>
            </div>
          </div>
        </div>
      </div>
    </template>

    <div v-else class="glass-card py-24 text-center text-sm text-muted-foreground">
      정산내역을 찾을 수 없습니다.
    </div>
  </section>
</template>
