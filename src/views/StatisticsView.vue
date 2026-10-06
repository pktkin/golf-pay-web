<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { Chart } from 'chart.js/auto'
import { useStatisticsStore } from '@/stores/statistics'
import { useHistoryStore } from '@/stores/history'
import { fetchHistoryDetail } from '@/api/history'
import { fetchCourseNotes } from '@/api/courseNotes'
import { formatKRW, formatShortDate } from '@/utils/format'
import type {
  StatisticsSummary,
  HistoryRecordDetail,
  GolfzoneRound,
  CourseNote,
} from '@/types/domain'

const statisticsStore = useStatisticsStore()
const historyStore = useHistoryStore()

// 코스별 통계에 같이 보여줄 코스 메모(최신순). 못 불러와도 통계 자체는 보여야 하므로 실패는 무시한다.
const courseNotes = ref<CourseNote[]>([])
const courseNotesByCourseName = computed(() => {
  const byCourseName = new Map<string, CourseNote[]>()
  for (const courseNote of courseNotes.value) {
    const list = byCourseName.get(courseNote.courseName)
    if (list) list.push(courseNote)
    else byCourseName.set(courseNote.courseName, [courseNote])
  }
  return byCourseName
})

// 코스별 통계 찾기 - 코스가 많아져서 코스명/메모로 걸러 볼 수 있게 한다.
// "동훈힐마루cc"처럼 띄어쓰기/대소문자를 다르게 쳐도 찾아지도록 둘 다 무시하고 비교한다.
const courseSearch = ref('')
const normalizeSearchText = (text: string) => text.replace(/\s+/g, '').toLowerCase()

const filteredCourses = computed(() => {
  const courses = statisticsStore.summary?.topCourses ?? []
  const keyword = normalizeSearchText(courseSearch.value)
  if (!keyword) return courses
  return courses.filter(
    (course) =>
      normalizeSearchText(course.courseName).includes(keyword) ||
      (courseNotesByCourseName.value.get(course.courseName) ?? []).some((courseNote) =>
        normalizeSearchText(courseNote.note).includes(keyword),
      ),
  )
})

onMounted(() => {
  statisticsStore.loadStatistics()
  fetchCourseNotes()
    .then((notes) => (courseNotes.value = notes))
    .catch(() => {})
  // 골프 코인 누적은 통계 API에 없어서 정산내역에서 직접 합산해야 한다.
  if (historyStore.list.length === 0) historyStore.loadHistoryList()
})

type StatKey = 'overview' | 'coinTypes' | 'buddyDoublePar' | 'courses' | 'trend' | 'warehouse2026'

const STAT_OPTIONS: { value: StatKey; label: string }[] = [
  { value: 'overview', label: '종합' },
  { value: 'coinTypes', label: '코인 종류별 누적' },
  { value: 'buddyDoublePar', label: '버디/더블파' },
  { value: 'courses', label: '코스별 통계' },
  { value: 'trend', label: '정산 추이' },
  { value: 'warehouse2026', label: '2026창고통계' },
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

// 2026창고통계: 동훈힐마루CC 라운드부터 "개별 코스" 기준 10라운드 동안 더블파가 많은 순 랭킹.
// 동훈힐마루CC가 포함된 정산일엔 보통 그날 2개 코스를 묶어 치는데, 같이 친 다른 코스는 세지 않고
// 동훈힐마루CC 라운드 자체만 1라운드로 센 뒤, 그다음 정산부터는 정산에 묶인 코스 전부를 그대로 센다.
const WAREHOUSE_2026_START_COURSE = '동훈힐마루 CC'
const WAREHOUSE_2026_ROUND_TARGET = 10

interface WarehousePlayerStat {
  userId: string
  userName: string
  doubleParCount: number
}

interface WarehouseRoundEntry {
  recordId: string
  round: GolfzoneRound
}

// 정산내역 목록(historyStore.list)은 최신순이라 시작 라운드를 찾으려면 오래된 순으로 뒤집는다.
// 동훈힐마루CC가 포함된 정산부터 끝까지가 후보 - 여기서 실제로 쓸 라운드 10개를 상세 데이터로 추려낸다.
const warehouseCandidateRecords = computed(() => {
  const chronological = [...historyStore.list].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const startIndex = chronological.findIndex((record) =>
    record.courseNames.includes(WAREHOUSE_2026_START_COURSE),
  )
  if (startIndex === -1) return []
  return chronological.slice(startIndex)
})

const warehouseDetailCache = new Map<string, HistoryRecordDetail>()
const warehouseRounds = ref<WarehouseRoundEntry[]>([])
const warehouseStats = ref<WarehousePlayerStat[]>([])
const isLoadingWarehouse = ref(false)
const warehouseError = ref(false)

// 더블파 판정은 통계 API(statistics.controller.ts)의 기준과 동일하게 playScore >= 그 홀의 par로 센다.
// 목록 응답엔 홀별 스코어(rounds)가 없어서, 후보 정산만 상세로 따로 가져온다.
async function loadWarehouseStats() {
  const candidates = warehouseCandidateRecords.value
  if (candidates.length === 0) {
    warehouseRounds.value = []
    warehouseStats.value = []
    return
  }
  isLoadingWarehouse.value = true
  warehouseError.value = false
  try {
    const details = await Promise.all(
      candidates.map(async (record) => {
        const cached = warehouseDetailCache.get(record.id)
        if (cached) return cached
        const detail = await fetchHistoryDetail(record.id)
        warehouseDetailCache.set(record.id, detail)
        return detail
      }),
    )

    const entries: WarehouseRoundEntry[] = []
    details.forEach((detail, i) => {
      if (i === 0) {
        const startRound = detail.rounds.find((round) => round.courseName === WAREHOUSE_2026_START_COURSE)
        if (startRound) entries.push({ recordId: detail.id, round: startRound })
      } else {
        for (const round of detail.rounds) entries.push({ recordId: detail.id, round })
      }
    })

    warehouseRounds.value = entries.slice(0, WAREHOUSE_2026_ROUND_TARGET)

    const totals = new Map<string, WarehousePlayerStat>()
    for (const { round } of warehouseRounds.value) {
      for (const player of round.players) {
        const doubleParHoles = player.playScores.filter(
          (score, hole) => score >= round.baseScores[hole],
        ).length
        const existing = totals.get(player.userId)
        if (existing) existing.doubleParCount += doubleParHoles
        else
          totals.set(player.userId, {
            userId: player.userId,
            userName: player.userName,
            doubleParCount: doubleParHoles,
          })
      }
    }
    warehouseStats.value = [...totals.values()].sort((a, b) => b.doubleParCount - a.doubleParCount)
  } catch {
    warehouseError.value = true
  } finally {
    isLoadingWarehouse.value = false
  }
}

watch([selectedStat, () => historyStore.list.length], ([stat]) => {
  if (stat === 'warehouse2026') loadWarehouseStats()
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

      <!-- 2026창고통계 -->
      <div v-else-if="selectedStat === 'warehouse2026'" class="glass-card px-6 py-6">
        <span class="card-accent" />
        <h2 class="mb-1 text-sm font-medium text-slate-700">2026창고통계</h2>
        <p class="text-muted-foreground mb-4 text-xs">
          {{ WAREHOUSE_2026_START_COURSE }}부터 {{ WAREHOUSE_2026_ROUND_TARGET }}라운드 동안 더블파가
          많은 순 랭킹
        </p>

        <div v-if="isLoadingWarehouse" class="text-muted-foreground py-8 text-center text-sm">
          불러오는 중...
        </div>
        <div v-else-if="warehouseError" class="py-8 text-center text-sm text-red-600">
          통계를 불러오지 못했습니다.
        </div>
        <div
          v-else-if="warehouseCandidateRecords.length === 0"
          class="text-muted-foreground py-8 text-center text-sm"
        >
          아직 {{ WAREHOUSE_2026_START_COURSE }} 라운드가 없습니다.
        </div>
        <template v-else>
          <p class="mb-4 text-xs font-semibold text-emerald-700">
            진행 {{ warehouseRounds.length }} / {{ WAREHOUSE_2026_ROUND_TARGET }}라운드
          </p>
          <ul v-if="warehouseStats.length" class="flex flex-col gap-2">
            <li
              v-for="(player, i) in warehouseStats"
              :key="player.userId"
              class="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
            >
              <span class="min-w-0 truncate font-medium">
                <span v-if="MEDALS[i]" class="mr-1">{{ MEDALS[i] }}</span>
                {{ player.userName }}
              </span>
              <span
                class="shrink-0 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700"
              >
                더블파 {{ player.doubleParCount }}
              </span>
            </li>
          </ul>
          <p v-else class="text-muted-foreground text-sm">참가자 데이터가 없습니다.</p>
        </template>
      </div>

      <!-- 코스별 통계 -->
      <div v-else-if="selectedStat === 'courses'" class="glass-card px-6 py-6">
        <span class="card-accent" />
        <h2 class="mb-4 text-sm font-medium text-slate-700">코스별 정산 횟수</h2>
        <div v-if="statisticsStore.summary.topCourses.length" class="mb-3 space-y-1.5">
          <input
            v-model="courseSearch"
            type="search"
            aria-label="코스 찾기"
            placeholder="코스명 또는 메모로 찾기"
            class="focus:border-primary w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none"
          />
          <p v-if="courseSearch.trim()" class="text-muted-foreground text-xs">
            {{ filteredCourses.length }} / {{ statisticsStore.summary.topCourses.length }}개 코스
          </p>
        </div>
        <ul v-if="filteredCourses.length" class="flex flex-col gap-2">
          <li
            v-for="course in filteredCourses"
            :key="course.courseName"
            class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="flex min-w-0 items-baseline gap-2">
                <span
                  v-if="course.lastPlayedAt"
                  class="text-muted-foreground shrink-0 text-xs tabular-nums"
                >
                  {{ formatShortDate(course.lastPlayedAt) }}
                </span>
                <span class="truncate font-medium">{{ course.courseName }}</span>
              </span>
              <span
                class="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700"
              >
                {{ course.count }}회
              </span>
            </div>
            <ul
              v-if="courseNotesByCourseName.get(course.courseName)"
              class="text-muted-foreground mt-1.5 space-y-0.5 text-xs"
            >
              <li v-for="courseNote in courseNotesByCourseName.get(course.courseName)" :key="courseNote.id">
                📝 {{ courseNote.note }}
                <span class="tabular-nums">({{ formatShortDate(courseNote.createdAt) }})</span>
              </li>
            </ul>
          </li>
        </ul>
        <p
          v-else-if="statisticsStore.summary.topCourses.length"
          class="text-muted-foreground text-sm"
        >
          찾는 코스가 없습니다.
        </p>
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
