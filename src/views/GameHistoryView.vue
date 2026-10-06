<script setup lang="ts">
import { onMounted } from 'vue'
import { useHistoryStore } from '@/stores/history'
import { formatDateTime, formatKRW, formatPercent } from '@/utils/format'
import { withCoinPercent } from '@/utils/settlement'
import type { SettlementResult } from '@/types/domain'

const historyStore = useHistoryStore()

onMounted(() => {
  historyStore.loadHistoryList()
})

async function handleDelete(id: string) {
  if (!window.confirm('이 정산내역을 삭제할까요?')) return
  try {
    await historyStore.removeHistory(id)
  } catch {
    window.alert('삭제에 실패했습니다.')
  }
}

const MEDALS = ['🥇', '🥈', '🥉']

// 금액(코인)이 적은 사람 순으로 정렬하고, 그 순서 그대로 상위 3명에게 메달을 매긴다.
function rankedResults(results: SettlementResult[]) {
  return withCoinPercent(results)
    .sort((a, b) => a.amount - b.amount)
    .map((result, i) => ({ result, medal: MEDALS[i] }))
}
</script>

<template>
  <section class="mx-auto w-full max-w-3xl px-4 py-12 sm:px-8 sm:py-16">
    <div class="mb-10 space-y-4">
      <p class="text-[0.65rem] font-semibold tracking-[0.32em] text-slate-500 uppercase">
        Golf Pay
      </p>
      <h1 class="text-2xl font-extrabold tracking-tight sm:text-3xl">
        <span class="gradient-text">스크린 정산</span>
      </h1>
<!--      <p class="max-w-md text-sm leading-relaxed text-muted-foreground">-->
<!--        골프존 라운드 기록으로 계산한 코인·판돈 정산을 카드로 확인하세요.-->
<!--      </p>-->
      <RouterLink
        to="/new"
        class="btn-gradient inline-flex shrink-0 items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors"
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
          <circle cx="12" cy="12" r="10" />
          <path d="M8 12h8" />
          <path d="M12 8v8" />
        </svg>
        새 정산 만들기
      </RouterLink>
    </div>

    <div
      v-if="historyStore.isLoading"
      class="glass-card flex flex-col items-center justify-center gap-4 py-24"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="text-primary h-9 w-9 animate-spin"
      >
        <path d="M21 12a9 9 0 1 1-6.219-8.56" />
      </svg>
      <p class="text-muted-foreground text-sm">정산내역을 불러오는 중</p>
    </div>

    <div
      v-else-if="historyStore.error"
      class="glass-card py-16 text-center text-sm text-red-600"
    >
      정산내역을 불러오지 못했습니다.
    </div>

    <div
      v-else-if="historyStore.list.length === 0"
      class="glass-card py-24 text-center text-sm text-muted-foreground"
    >
      아직 저장된 정산내역이 없습니다.
    </div>

    <ul v-else class="flex flex-col gap-4">
      <li v-for="record in historyStore.list" :key="record.id" class="glass-card relative px-6 py-6">
        <span class="card-accent" />

        <button
          type="button"
          aria-label="삭제"
          class="text-muted-foreground absolute top-5 right-5 z-10 flex size-8 items-center justify-center rounded-full hover:bg-slate-50 hover:text-red-600"
          @click="handleDelete(record.id)"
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

        <RouterLink
          :to="{ name: 'history-detail', params: { id: record.id } }"
          class="block transition-opacity hover:opacity-90"
        >
          <span class="mb-4 flex items-center gap-3 pr-10">
            <span
              class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-emerald-600"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                class="h-5 w-5"
              >
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path d="M3 10h18" />
                <path d="M8 2v4" />
                <path d="M16 2v4" />
              </svg>
            </span>
            <span class="flex flex-col">
              <span class="text-[0.65rem] font-semibold tracking-wide text-muted-foreground uppercase"
                >Played</span
              >
              <span class="text-sm font-semibold text-slate-800">{{
                formatDateTime(record.createdAt)
              }}</span>
            </span>
          </span>

          <span class="mb-4 block text-3xl font-extrabold tracking-tight text-emerald-600 tabular-nums">
            {{ formatKRW(record.finalAmount) }}
          </span>

          <span class="mb-4 block border-t border-slate-200" />

          <span class="flex flex-wrap items-center gap-2">
            <span
              v-for="courseName in record.courseNames"
              :key="courseName"
              class="text-muted-foreground rounded-full border border-slate-200 px-2 py-1 text-xs font-medium"
              >{{ courseName }}</span
            >
<!--            <span-->
<!--              v-if="record.birdieDouble"-->
<!--              class="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700"-->
<!--              >버디더블</span-->
<!--            >-->
<!--            <span-->
<!--              v-if="record.doubleParPenalty"-->
<!--              class="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700"-->
<!--              >더블파페널티</span-->
<!--            >-->
<!--            <span-->
<!--              class="text-muted-foreground rounded-full border border-slate-200 px-2 py-1 text-xs font-medium"-->
<!--            >-->
<!--              참가자 {{ record.results.length }}명-->
<!--            </span>-->
          </span>

          <span class="mt-4 flex flex-col gap-2">
            <span
              v-for="{ result, medal } in rankedResults(record.results)"
              :key="result.userId"
              class="flex flex-col gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5"
            >
              <span class="flex min-w-0 items-center gap-1.5 text-xs text-slate-600">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  class="h-3.5 w-3.5 shrink-0 text-slate-500"
                >
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
                </svg>
                <span v-if="medal" class="shrink-0">{{ medal }}</span>
                <span class="truncate">{{ result.userName }}</span>
              </span>
              <span class="flex items-center justify-between gap-2">
                <span
                  class="text-xl font-extrabold tabular-nums whitespace-nowrap"
                  :class="result.amount >= 0 ? 'text-emerald-600' : 'text-red-600'"
                >
                  {{ formatKRW(result.amount) }}
                </span>
                <span class="flex shrink-0 items-center gap-1.5">
                  <span
                    class="text-muted-foreground text-[0.7rem] tabular-nums"
                  >
                    {{ formatPercent(result.coinPercent) }}
                  </span>
                  <span
                    class="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-700"
                  >
                    {{ result.coins }} coins
                  </span>
                </span>
              </span>
            </span>
          </span>
        </RouterLink>
      </li>
    </ul>

    <RouterLink
      to="/statistics"
      aria-label="통계"
      class="fixed right-6 bottom-6 z-50 flex size-12 items-center justify-center rounded-full border border-slate-200 bg-card/70 shadow-lg shadow-slate-300/50 backdrop-blur-xl hover:bg-card/90"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="h-5 w-5"
      >
        <path d="M3 3v18h18" />
        <path d="M18 17V9" />
        <path d="M13 17V5" />
        <path d="M8 17v-3" />
      </svg>
    </RouterLink>
  </section>
</template>
