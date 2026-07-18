<script setup lang="ts">
import { onMounted } from 'vue'
import { useStatisticsStore } from '@/stores/statistics'
import { formatKRW } from '@/utils/format'
import type { StatisticsSummary } from '@/types/domain'

const statisticsStore = useStatisticsStore()

onMounted(() => {
  statisticsStore.loadStatistics()
})

const MEDALS = ['🥇', '🥈', '🥉']

// 정산 금액이 적은 사람 순으로 정렬하고, 그 순서 그대로 상위 3명에게 메달을 매긴다.
function rankedByPlayer(byPlayer: StatisticsSummary['byPlayer']) {
  return [...byPlayer]
    .sort((a, b) => a.netAmount - b.netAmount)
    .map((player, i) => ({ player, medal: MEDALS[i] }))
}
</script>

<template>
  <section class="mx-auto w-full max-w-3xl px-4 py-12 sm:px-8 sm:py-16">
    <div class="mb-8 space-y-2">
      <p class="text-[0.65rem] font-semibold tracking-[0.32em] text-slate-500 uppercase">
        Golf Pay
      </p>
      <h1 class="text-2xl font-extrabold tracking-tight">
        <span class="gradient-text">통계</span>
      </h1>
    </div>

    <div
      v-if="statisticsStore.isLoading"
      class="glass-card py-24 text-center text-sm text-muted-foreground"
    >
      불러오는 중...
    </div>

    <div v-else-if="statisticsStore.error" class="glass-card py-16 text-center text-sm text-red-600">
      통계를 불러오지 못했습니다.
    </div>

    <template v-else-if="statisticsStore.summary">
      <div class="mb-6 grid grid-cols-2 gap-4">
        <div class="glass-card px-5 py-5">
          <span class="card-accent" />
          <p class="text-muted-foreground text-xs">총 정산 횟수</p>
          <p class="mt-1 text-xl font-bold text-slate-900">{{ statisticsStore.summary.totalRounds }}회</p>
        </div>
        <div class="glass-card px-5 py-5">
          <span class="card-accent" />
          <p class="text-muted-foreground text-xs">누적 정산 금액</p>
          <p class="mt-1 text-xl font-bold whitespace-nowrap text-slate-900">
            {{ formatKRW(statisticsStore.summary.totalAmountSettled) }}
          </p>
        </div>
      </div>

      <div class="glass-card px-6 py-6">
        <span class="card-accent" />
        <h2 class="mb-4 text-sm font-medium text-slate-700">참가자별 누적 정산</h2>
        <ul
          v-if="statisticsStore.summary.byPlayer.length"
          class="flex flex-col gap-2"
        >
          <li
            v-for="{ player, medal } in rankedByPlayer(statisticsStore.summary.byPlayer)"
            :key="player.userId"
            class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
          >
            <span class="min-w-0 truncate">
              <span v-if="medal" class="mr-1">{{ medal }}</span>
              <span class="font-medium">{{ player.userName }}</span>
              <span class="text-muted-foreground ml-2 text-xs">{{ player.roundCount }}회</span>
            </span>
            <span
              class="text-lg font-extrabold tabular-nums whitespace-nowrap"
              :class="player.netAmount >= 0 ? 'text-emerald-600' : 'text-red-600'"
            >
              {{ formatKRW(player.netAmount) }}
            </span>
          </li>
        </ul>
        <p v-else class="text-muted-foreground text-sm">아직 통계 데이터가 없습니다.</p>
      </div>
    </template>
  </section>
</template>
