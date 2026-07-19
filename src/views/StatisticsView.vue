<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { Chart } from 'chart.js/auto'
import { useStatisticsStore } from '@/stores/statistics'
import { useHistoryStore } from '@/stores/history'
import { formatKRW } from '@/utils/format'
import type { StatisticsSummary } from '@/types/domain'

const statisticsStore = useStatisticsStore()
const historyStore = useHistoryStore()

onMounted(() => {
  statisticsStore.loadStatistics()
  // 골프 코인 누적은 통계 API에 없어서 정산내역에서 직접 합산해야 한다.
  if (historyStore.list.length === 0) historyStore.loadHistoryList()
})

type StatKey = 'overview' | 'coinTypes' | 'buddyDoublePar' | 'courses' | 'trend'

const STAT_OPTIONS: { value: StatKey; label: string }[] = [
  { value: 'overview', label: '종합' },
  { value: 'coinTypes', label: '코인 종류별 누적' },
  { value: 'buddyDoublePar', label: '버디/더블파' },
  { value: 'courses', label: '코스별 통계' },
  { value: 'trend', label: '정산 추이' },
]

const selectedStat = ref<StatKey>('overview')

const currentStatLabel = computed(
  () => STAT_OPTIONS.find((opt) => opt.value === selectedStat.value)?.label ?? '',
)

const isStatMenuOpen = ref(false)
const statMenuRef = ref<HTMLElement | null>(null)

function selectStat(value: StatKey) {
  selectedStat.value = value
  isStatMenuOpen.value = false
}

function handleClickOutside(event: MouseEvent) {
  if (statMenuRef.value && !statMenuRef.value.contains(event.target as Node)) {
    isStatMenuOpen.value = false
  }
}

function handleStatMenuKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') isStatMenuOpen.value = false
}

onMounted(() => {
  document.addEventListener('click', handleClickOutside)
  document.addEventListener('keydown', handleStatMenuKeydown)
})
onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside)
  document.removeEventListener('keydown', handleStatMenuKeydown)
})

// 카테고리(참가자 식별) 색상 - 검증된 기본 팔레트의 고정 순서, 색만으로 구분하지 않도록
// 범례/툴팁/표를 항상 같이 제공한다.
const CATEGORICAL_COLORS = [
  '#2a78d6',
  '#008300',
  '#e87ba4',
  '#eda100',
  '#1baf7a',
  '#eb6834',
  '#4a3aa7',
  '#e34948',
]

const MEDALS = ['🥇', '🥈', '🥉']

// 금액이 적은 사람 순으로 정렬하고, 그 순서 그대로 상위 3명에게 메달을 매긴다.
function rankedByPlayer(byPlayer: StatisticsSummary['byPlayer']) {
  return [...byPlayer]
    .sort((a, b) => a.netAmount - b.netAmount)
    .map((player, i) => ({ player, medal: MEDALS[i] }))
}

// 정산내역의 golfCoins(골프 성적으로 얻은 코인)를 참가자별로 합산한다 - 통계 API엔 없는 값.
const golfCoinsByUserId = computed(() => {
  const totals = new Map<string, number>()
  for (const record of historyStore.list) {
    for (const result of record.results) {
      totals.set(result.userId, (totals.get(result.userId) ?? 0) + result.golfCoins)
    }
  }
  return totals
})

const coinTypeTotals = computed(() => {
  const byPlayer = statisticsStore.summary?.byPlayer ?? []
  return [...byPlayer]
    .map((player) => ({ ...player, golfCoins: golfCoinsByUserId.value.get(player.userId) ?? 0 }))
    .sort(
      (a, b) =>
        b.golfCoins + b.holdemTotal + b.karaokeTotal + b.billiardsTotal + b.etcTotal -
        (a.golfCoins + a.holdemTotal + a.karaokeTotal + a.billiardsTotal + a.etcTotal),
    )
})

const buddyDoubleParStats = computed(() => {
  const byPlayer = statisticsStore.summary?.byPlayer ?? []
  return [...byPlayer].sort((a, b) => b.birdieOrBetterCount - a.birdieOrBetterCount)
})

function shortDate(iso: string) {
  const d = new Date(iso)
  return `${d.getMonth() + 1}/${d.getDate()}`
}

// timeline(정산 건별 참가자 금액)을 시간순으로 누적해 참가자별 정산 추이를 만든다.
const trendData = computed(() => {
  const timeline = [...(statisticsStore.summary?.timeline ?? [])].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  )
  const players = statisticsStore.summary?.byPlayer ?? []
  const running = new Map(players.map((p) => [p.userId, 0]))
  const labels: string[] = []
  const seriesByUserId = new Map(players.map((p) => [p.userId, [] as number[]]))

  for (const record of timeline) {
    labels.push(shortDate(record.createdAt))
    for (const player of players) {
      const result = record.results.find((r) => r.userId === player.userId)
      const next = (running.get(player.userId) ?? 0) + (result?.amount ?? 0)
      running.set(player.userId, next)
      seriesByUserId.get(player.userId)?.push(next)
    }
  }

  return {
    labels,
    series: players.map((player, i) => ({
      userId: player.userId,
      userName: player.userName,
      color: CATEGORICAL_COLORS[i % CATEGORICAL_COLORS.length],
      data: seriesByUserId.get(player.userId) ?? [],
    })),
  }
})

const showTrendTable = ref(false)
const trendCanvas = ref<HTMLCanvasElement | null>(null)
let trendChart: Chart | null = null

function renderTrendChart() {
  if (!trendCanvas.value) return
  trendChart?.destroy()
  const { labels, series } = trendData.value
  trendChart = new Chart(trendCanvas.value, {
    type: 'line',
    data: {
      labels,
      datasets: series.map((s) => ({
        label: s.userName,
        data: s.data,
        borderColor: s.color,
        backgroundColor: s.color,
        borderWidth: 2,
        pointRadius: 3,
        pointHoverRadius: 5,
        pointHitRadius: 12,
        tension: 0.15,
      })),
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { position: 'top', labels: { color: '#52514e', usePointStyle: true, boxWidth: 8 } },
        tooltip: {
          callbacks: {
            label: (ctx) => `${ctx.dataset.label}: ${formatKRW(ctx.parsed.y ?? 0)}`,
          },
        },
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: '#898781' } },
        y: {
          grid: { color: '#e1e0d9' },
          ticks: {
            color: '#898781',
            callback: (value) => `${(Number(value) / 10000).toFixed(0)}만`,
          },
        },
      },
    },
  })
}

watch(selectedStat, (stat) => {
  if (stat === 'trend' && !showTrendTable.value) {
    nextTick(() => renderTrendChart())
  }
})
watch(showTrendTable, (show) => {
  if (!show && selectedStat.value === 'trend') {
    nextTick(() => renderTrendChart())
  }
})
watch(trendData, () => {
  if (selectedStat.value === 'trend' && !showTrendTable.value) renderTrendChart()
})
onUnmounted(() => trendChart?.destroy())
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

      <div ref="statMenuRef" class="relative mb-4">
        <button
          type="button"
          class="flex w-full items-center justify-between rounded-full border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700"
          @click="isStatMenuOpen = !isStatMenuOpen"
        >
          <span>{{ currentStatLabel }}</span>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="h-4 w-4 shrink-0 transition-transform duration-200"
            :class="isStatMenuOpen ? 'rotate-180' : ''"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>

        <Transition
          enter-active-class="transition duration-150 ease-out"
          enter-from-class="opacity-0 -translate-y-1 scale-95"
          enter-to-class="opacity-100 translate-y-0 scale-100"
          leave-active-class="transition duration-100 ease-in"
          leave-from-class="opacity-100 translate-y-0 scale-100"
          leave-to-class="opacity-0 -translate-y-1 scale-95"
        >
          <div
            v-if="isStatMenuOpen"
            class="absolute z-20 mt-2 w-full origin-top overflow-hidden rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg shadow-slate-300/40"
          >
            <button
              v-for="opt in STAT_OPTIONS"
              :key="opt.value"
              type="button"
              class="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition-colors"
              :class="
                selectedStat === opt.value
                  ? 'bg-emerald-50 font-semibold text-emerald-700'
                  : 'text-slate-700 hover:bg-slate-50'
              "
              @click="selectStat(opt.value)"
            >
              {{ opt.label }}
              <svg
                v-if="selectedStat === opt.value"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.5"
                stroke-linecap="round"
                stroke-linejoin="round"
                class="h-4 w-4 shrink-0"
              >
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </button>
          </div>
        </Transition>
      </div>

      <!-- 종합 -->
      <div v-if="selectedStat === 'overview'" class="glass-card px-6 py-6">
        <span class="card-accent" />
        <h2 class="mb-4 text-sm font-medium text-slate-700">참가자별 누적 정산</h2>
        <ul v-if="statisticsStore.summary.byPlayer.length" class="flex flex-col gap-2">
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

      <!-- 코인 종류별 누적 -->
      <div v-else-if="selectedStat === 'coinTypes'" class="glass-card px-6 py-6">
        <span class="card-accent" />
        <h2 class="mb-4 text-sm font-medium text-slate-700">참가자별 코인 종류 누적</h2>
        <div v-if="coinTypeTotals.length" class="overflow-x-auto">
          <table class="w-full min-w-100 text-center text-sm tabular-nums">
            <thead>
              <tr class="text-muted-foreground border-b border-slate-200 text-xs">
                <th class="px-2 py-2 text-left">참가자</th>
                <th class="px-2 py-2">골프</th>
                <th class="px-2 py-2">홀덤</th>
                <th class="px-2 py-2">노래방</th>
                <th class="px-2 py-2">당구</th>
                <th class="px-2 py-2">기타</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="player in coinTypeTotals" :key="player.userId" class="border-b border-slate-100">
                <td class="px-2 py-2 text-left font-medium text-slate-900">{{ player.userName }}</td>
                <td class="px-2 py-2 text-slate-900">{{ player.golfCoins }}</td>
                <td class="px-2 py-2" :class="player.holdemTotal >= 0 ? 'text-emerald-600' : 'text-red-600'">
                  {{ player.holdemTotal }}
                </td>
                <td class="px-2 py-2" :class="player.karaokeTotal >= 0 ? 'text-emerald-600' : 'text-red-600'">
                  {{ player.karaokeTotal }}
                </td>
                <td class="px-2 py-2" :class="player.billiardsTotal >= 0 ? 'text-emerald-600' : 'text-red-600'">
                  {{ player.billiardsTotal }}
                </td>
                <td class="px-2 py-2" :class="player.etcTotal >= 0 ? 'text-emerald-600' : 'text-red-600'">
                  {{ player.etcTotal }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else class="text-muted-foreground text-sm">아직 통계 데이터가 없습니다.</p>
      </div>

      <!-- 버디/더블파 -->
      <div v-else-if="selectedStat === 'buddyDoublePar'" class="glass-card px-6 py-6">
        <span class="card-accent" />
        <h2 class="mb-4 text-sm font-medium text-slate-700">참가자별 버디/더블파 발생</h2>
        <ul v-if="buddyDoubleParStats.length" class="flex flex-col gap-2">
          <li
            v-for="player in buddyDoubleParStats"
            :key="player.userId"
            class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
          >
            <span class="min-w-0 truncate font-medium">{{ player.userName }}</span>
            <span class="flex shrink-0 items-center gap-2">
              <span
                class="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700"
              >
                버디 이상 {{ player.birdieOrBetterCount }}
              </span>
              <span
                class="rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700"
              >
                더블파 {{ player.doubleParCount }}
              </span>
            </span>
          </li>
        </ul>
        <p v-else class="text-muted-foreground text-sm">아직 통계 데이터가 없습니다.</p>
      </div>

      <!-- 코스별 통계 -->
      <div v-else-if="selectedStat === 'courses'" class="glass-card px-6 py-6">
        <span class="card-accent" />
        <h2 class="mb-4 text-sm font-medium text-slate-700">코스별 정산 횟수</h2>
        <ul v-if="statisticsStore.summary.topCourses.length" class="flex flex-col gap-2">
          <li
            v-for="course in statisticsStore.summary.topCourses"
            :key="course.courseName"
            class="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
          >
            <span class="min-w-0 truncate font-medium">{{ course.courseName }}</span>
            <span
              class="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700"
            >
              {{ course.count }}회
            </span>
          </li>
        </ul>
        <p v-else class="text-muted-foreground text-sm">아직 통계 데이터가 없습니다.</p>
      </div>

      <!-- 정산 추이 -->
      <div v-else-if="selectedStat === 'trend'" class="glass-card px-6 py-6">
        <span class="card-accent" />
        <div class="mb-4 flex items-center justify-between gap-2">
          <h2 class="text-sm font-medium text-slate-700">참가자별 누적 정산 추이</h2>
          <button
            type="button"
            class="text-xs font-semibold text-emerald-600 hover:text-emerald-700"
            @click="showTrendTable = !showTrendTable"
          >
            {{ showTrendTable ? '그래프로 보기' : '표로 보기' }}
          </button>
        </div>

        <div v-if="trendData.labels.length === 0" class="text-muted-foreground text-sm">
          아직 통계 데이터가 없습니다.
        </div>
        <div v-else-if="showTrendTable" class="overflow-x-auto">
          <table class="w-full min-w-100 text-center text-sm tabular-nums">
            <thead>
              <tr class="text-muted-foreground border-b border-slate-200 text-xs">
                <th class="px-2 py-2 text-left">날짜</th>
                <th v-for="s in trendData.series" :key="s.userId" class="px-2 py-2">
                  {{ s.userName }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(label, i) in trendData.labels" :key="label + i" class="border-b border-slate-100">
                <td class="px-2 py-2 text-left font-medium text-slate-900">{{ label }}</td>
                <td
                  v-for="s in trendData.series"
                  :key="s.userId"
                  class="px-2 py-2"
                  :class="s.data[i] >= 0 ? 'text-emerald-600' : 'text-red-600'"
                >
                  {{ formatKRW(s.data[i]) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else class="h-64">
          <canvas ref="trendCanvas" />
        </div>
      </div>
    </template>
  </section>
</template>
