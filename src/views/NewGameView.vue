<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useNewGameStore, type AdjustmentCoinKey } from '@/stores/newGame'
import { formatKRW, formatPercent, formatPlayedDate } from '@/utils/format'
import { calculateRoundHoleCoins } from '@/utils/holeCoins'
import type { GolfzoneRound } from '@/types/domain'

const ADJUSTMENT_FIELDS: { key: AdjustmentCoinKey; label: string }[] = [
  { key: 'holdem', label: '홀덤' },
  { key: 'karaoke', label: '노래방' },
  { key: 'billiards', label: '당구' },
  { key: 'etc', label: '기타' },
]

const router = useRouter()
const newGameStore = useNewGameStore()

const isRoundPickerOpen = ref(false)
const isSettingsOpen = ref(false)
const expandedHoleRoundIds = ref<string[]>([])

function isHoleViewExpanded(roundId: string) {
  return expandedHoleRoundIds.value.includes(roundId)
}

function toggleHoleView(roundId: string) {
  const idx = expandedHoleRoundIds.value.indexOf(roundId)
  if (idx === -1) expandedHoleRoundIds.value.push(roundId)
  else expandedHoleRoundIds.value.splice(idx, 1)
}

function roundHoleCoins(round: GolfzoneRound) {
  return calculateRoundHoleCoins(round, {
    baseCoinPerGame: Number(newGameStore.baseCoinPerGame) || 0,
    birdieDouble: newGameStore.birdieDouble,
    doubleParPenalty: newGameStore.doubleParPenalty,
  })
}

// 버디/더블파로 *2가 된 점수는 빨간색, 버디 덕분에 -(마이너스)가 된 코인은 파란색, 나머지는 검은색.
function holeCellClass(coin: number, doubled: boolean) {
  if (coin < 0) return 'text-blue-600'
  if (doubled) return 'text-red-600'
  return 'text-slate-900'
}

function openRoundPicker() {
  isRoundPickerOpen.value = true
  // 모달을 열자마자 바로 불러온다 - 안에서 다시 "라운드 가져오기"를 누르지 않아도 되게.
  if (newGameStore.fetchedRounds.length === 0 && !newGameStore.isFetchingRounds) {
    handleFetchRounds()
  }
}

function closeRoundPicker() {
  isRoundPickerOpen.value = false
}

function openSettings() {
  isSettingsOpen.value = true
}

// 입력창을 비우거나 "-"만 남기고 포커스를 잃으면 숫자가 아닌 값이 그대로 남아
// 이후 +/- 버튼의 덧셈이 문자열 이어붙이기로 깨지므로, 블러 시 0으로 되돌린다.
function normalizeAdjustmentInput(userId: string, key: AdjustmentCoinKey) {
  const current = newGameStore.adjustments[userId]?.[key]
  if (!Number.isFinite(current)) newGameStore.adjustments[userId][key] = 0
}

function selectInputText(event: FocusEvent) {
  ;(event.target as HTMLInputElement).select()
}

// 꾹 누르고 있으면 10씩 증가/감소. LONG_PRESS_DELAY 동안 누르고 있으면 REPEAT_INTERVAL마다
// 10씩 반복 적용되고, 뗄 때 발생하는 click은 longPressFired로 걸러서 중복 적용을 막는다.
const LONG_PRESS_DELAY = 500
const LONG_PRESS_STEP = 10
const REPEAT_INTERVAL = 250

let pressTimer: ReturnType<typeof setTimeout> | null = null
let pressInterval: ReturnType<typeof setInterval> | null = null
let longPressFired = false

function startPress(userId: string, key: AdjustmentCoinKey, direction: 1 | -1) {
  longPressFired = false
  pressTimer = setTimeout(() => {
    longPressFired = true
    newGameStore.adjustCoin(userId, key, direction * LONG_PRESS_STEP)
    pressInterval = setInterval(() => {
      newGameStore.adjustCoin(userId, key, direction * LONG_PRESS_STEP)
    }, REPEAT_INTERVAL)
  }, LONG_PRESS_DELAY)
}

function endPress() {
  if (pressTimer) {
    clearTimeout(pressTimer)
    pressTimer = null
  }
  if (pressInterval) {
    clearInterval(pressInterval)
    pressInterval = null
  }
}

function handleStepClick(userId: string, key: AdjustmentCoinKey, direction: 1 | -1) {
  // 롱프레스가 이미 실행됐다면 뗄 때 따라오는 click 이벤트는 무시한다.
  if (longPressFired) {
    longPressFired = false
    return
  }
  newGameStore.adjustCoin(userId, key, direction)
}

function closeSettings() {
  isSettingsOpen.value = false
  // 게임 옵션이 골프 코인 계산에 영향을 주므로, 이미 선택된 라운드가 있으면 다시 계산한다.
  if (newGameStore.selectedRounds.length > 0) {
    newGameStore.calculatePreview().catch(() => {})
  }
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  if (isRoundPickerOpen.value) closeRoundPicker()
  if (isSettingsOpen.value) closeSettings()
}

onMounted(() => {
  newGameStore.resetState()
  window.addEventListener('keydown', handleKeydown)
  // 앱 진입 시점(App.vue)에 이미 프리워밍을 걸어뒀으므로, 아직 못 받아온 경우에만
  // 여기서 다시 불러온다 (프리워밍 실패/진행 중이었을 때의 재시도 겸 안전장치).
  if (newGameStore.fetchedRounds.length === 0 && !newGameStore.isFetchingRounds) {
    handleFetchRounds()
  }
})
onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
  endPress()
})

function handleFetchRounds() {
  newGameStore.fetchRounds().catch(() => {})
}

function handleFetchMore() {
  newGameStore.fetchMoreRounds().catch(() => {})
}

// golf-gazza처럼 라운드를 선택하는 즉시 미리보기 계산을 실행한다.
function handleToggleRound(roundId: string) {
  newGameStore.toggleRoundSelection(roundId)
  if (newGameStore.selectedRounds.length > 0) {
    newGameStore.calculatePreview().catch(() => {})
  } else {
    newGameStore.clearPreview()
  }
}

async function handleSave() {
  try {
    await newGameStore.saveHistory()
    router.push({ name: 'game-history' })
  } catch {
    // newGameStore.saveError에 표시됨
  }
}
</script>

<template>
  <section class="mx-auto w-full max-w-2xl px-4 py-12 sm:px-8 sm:py-16">
    <div class="glass-card">
      <span class="card-accent" />

      <div class="flex items-center justify-between px-6 py-6">
        <div class="flex items-center gap-2">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="h-5 w-5 text-emerald-600"
          >
            <path d="M4 21V4h13l-2.5 4L17 12H4" />
          </svg>
          <h1 class="text-lg font-bold">새 정산 만들기</h1>
        </div>
        <RouterLink
          to="/"
          aria-label="닫기"
          class="text-muted-foreground flex size-8 items-center justify-center rounded-full hover:bg-slate-50 hover:text-slate-900"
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
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </RouterLink>
      </div>

      <div class="space-y-8 border-t border-slate-200 px-6 py-8">
        <!-- 판돈 -->
        <div class="space-y-4">

          <div class="space-y-2">
            <label for="final-amount" class="text-muted-foreground text-xs">판돈(원)</label>
            <input
              id="final-amount"
              v-model="newGameStore.finalAmount"
              type="number"
              min="0"
              placeholder="예) 300000"
              class="focus:border-primary w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none"
            />
          </div>

          <button
            type="button"
            class="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-left hover:border-slate-300"
            @click="openSettings"
          >
            <span class="text-muted-foreground text-xs leading-relaxed">
              기본코인 {{ newGameStore.baseCoinPerGame }} · 버디더블
              {{ newGameStore.birdieDouble ? 'ON' : 'OFF' }} · 더블파페널티
              {{ newGameStore.doubleParPenalty ? 'ON' : 'OFF' }}
            </span>
            <span class="flex shrink-0 items-center gap-1 text-sm font-semibold text-emerald-600">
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
                <path
                  d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"
                />
                <path
                  d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
                />
              </svg>
            </span>
          </button>
        </div>

        <!-- 골프존 라운드 -->
        <div class="space-y-3">

          <div v-if="newGameStore.selectedRounds.length === 0" class="space-y-3">
            <button
              type="button"
              class="btn-gradient w-full rounded-full py-2.5 text-sm font-semibold"
              @click="openRoundPicker"
            >
              골프존에서 라운드 가져오기
            </button>
          </div>

          <div v-else class="space-y-3">
<!--            <div class="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">-->
<!--              <div-->
<!--                v-for="round in newGameStore.selectedRounds"-->
<!--                :key="round.roundId"-->
<!--                class="rounded-lg bg-slate-50 px-3 py-2 text-sm"-->
<!--              >-->
<!--                <p class="font-medium text-slate-900">{{ round.courseName }}</p>-->
<!--                <p class="text-muted-foreground text-xs">-->
<!--                  {{ formatPlayedDate(round.playedAt) }} ·-->
<!--                  {{ round.players.map((p) => p.userName).join(', ') }}-->
<!--                </p>-->
<!--              </div>-->
<!--            </div>-->
            <button
              type="button"
              class="w-full rounded-full border border-emerald-300 bg-emerald-50 py-2.5 text-sm font-semibold text-emerald-700"
              @click="openRoundPicker"
            >
              라운드 변경 ({{ newGameStore.selectedRounds.length }}개 선택됨)
            </button>
          </div>
        </div>

        <!-- 정산 미리보기 -->
        <div v-if="newGameStore.selectedRounds.length > 0" class="space-y-3">

          <div
            v-if="newGameStore.isCalculating && newGameStore.previewWithAdjustments.length === 0"
            class="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 py-8"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="text-primary h-5 w-5 animate-spin"
            >
              <path d="M21 12a9 9 0 1 1-6.219-8.56" />
            </svg>
            <span class="text-muted-foreground text-sm">계산 중...</span>
          </div>

          <div v-if="newGameStore.calculateError" class="space-y-2">
            <p class="text-xs text-red-600">
              {{ newGameStore.calculateError.message || '계산에 실패했습니다.' }}
            </p>
            <button
              type="button"
              class="text-sm font-semibold text-emerald-600 hover:text-emerald-700"
              @click="newGameStore.calculatePreview().catch(() => {})"
            >
              다시 계산
            </button>
          </div>

          <div v-if="newGameStore.previewWithAdjustments.length > 0" class="grid grid-cols-2 gap-2">
            <div
              v-for="player in newGameStore.previewWithAdjustments"
              :key="player.userId"
              class="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5"
            >
              <div class="flex items-center justify-between gap-1">
                <span class="min-w-0 truncate text-xs font-semibold text-slate-900">{{
                  player.userName
                }}</span>
                <span
                  class="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[0.6rem] font-medium text-emerald-700"
                >
                  {{ player.coins }} coins
                </span>
              </div>
              <div class="flex items-center justify-between gap-1">
                <span
                  class="text-muted-foreground shrink-0 text-[0.6rem] tabular-nums"
                >
                  {{ formatPercent(player.coinPercent) }}
                </span>
                <p
                  class="text-right text-sm font-semibold tabular-nums"
                  :class="player.amount >= 0 ? 'text-emerald-600' : 'text-red-600'"
                >
                  {{ formatKRW(player.amount) }}
                </p>
              </div>

              <div class="space-y-1 border-t border-slate-200 pt-2">
                <div
                  v-for="field in ADJUSTMENT_FIELDS"
                  :key="field.key"
                  class="flex items-center justify-between gap-1 py-1"
                >
                  <span class="text-muted-foreground shrink-0 text-[0.65rem]">{{ field.label }}</span>
                  <div class="flex shrink-0 items-center">
                    <button
                      type="button"
                      :aria-label="`${field.label} 감소`"
                      class="flex size-5 shrink-0 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-600 transition-colors hover:bg-emerald-100 active:bg-emerald-200"
                      @pointerdown="startPress(player.userId, field.key, -1)"
                      @pointerup="endPress"
                      @pointerleave="endPress"
                      @pointercancel="endPress"
                      @click="handleStepClick(player.userId, field.key, -1)"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2.5"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        class="h-3.5 w-3.5"
                      >
                        <path d="M5 12h14" />
                      </svg>
                    </button>
                    <input
                      v-model.number="newGameStore.adjustments[player.userId][field.key]"
                      type="number"
                      inputmode="numeric"
                      class="w-8.5 shrink-0 rounded border-none bg-transparent text-center text-xs font-semibold tabular-nums text-slate-900 outline-none [appearance:textfield] focus:ring-1 focus:ring-emerald-300 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                      @focus="selectInputText"
                      @blur="normalizeAdjustmentInput(player.userId, field.key)"
                    />
                    <button
                      type="button"
                      :aria-label="`${field.label} 증가`"
                      class="flex size-5 shrink-0 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-600 transition-colors hover:bg-emerald-100 active:bg-emerald-200"
                      @pointerdown="startPress(player.userId, field.key, 1)"
                      @pointerup="endPress"
                      @pointerleave="endPress"
                      @pointercancel="endPress"
                      @click="handleStepClick(player.userId, field.key, 1)"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2.5"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        class="h-3.5 w-3.5"
                      >
                        <path d="M12 5v14M5 12h14" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
              <input
                v-model="newGameStore.adjustments[player.userId].etcMemo"
                type="text"
                placeholder="기타 메모 (선택)"
                class="focus:border-primary w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[0.7rem] outline-none"
              />
            </div>
          </div>
        </div>

        <!-- 라운드/홀별 코인수 -->
        <div v-if="newGameStore.selectedRounds.length > 0" class="space-y-3">
          <h2 class="text-sm font-semibold text-slate-900">라운드별 홀 코인</h2>

          <div class="flex flex-col gap-3">
            <div
              v-for="round in newGameStore.selectedRounds"
              :key="round.roundId"
              class="rounded-lg border border-slate-200"
            >
              <button
                type="button"
                class="flex w-full items-center justify-between px-4 py-3 text-left text-sm"
                @click="toggleHoleView(round.roundId)"
              >
                <span>
                  <span class="font-medium text-slate-900">{{ round.courseName }}</span>
                  <span class="text-muted-foreground ml-2 text-xs">{{
                    formatPlayedDate(round.playedAt)
                  }}</span>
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
                  :class="isHoleViewExpanded(round.roundId) ? 'rotate-180' : ''"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>

              <div
                v-if="isHoleViewExpanded(round.roundId)"
                class="overflow-x-auto border-t border-slate-200 px-4 py-3"
              >
                <table class="w-full min-w-160 text-center text-xs tabular-nums">
                  <thead>
                    <tr class="bg-[#629f2b] text-white">
                      <th class="px-1.5 py-1 text-left">홀</th>
                      <th v-for="hole in roundHoleCoins(round).holes" :key="hole.hole" class="px-1.5 py-1">
                        {{ hole.hole }}
                      </th>
                      <th class="px-1.5 py-1">합계</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr class="border-t border-slate-100 bg-[#75b43a] text-white">
                      <td class="px-1.5 py-1 text-left">Par</td>
                      <td v-for="hole in roundHoleCoins(round).holes" :key="hole.hole" class="px-1.5 py-1">
                        {{ hole.par }}
                      </td>
                      <td class="px-1.5 py-1" />
                    </tr>
                    <tr
                      v-for="player in roundHoleCoins(round).players"
                      :key="player.userId"
                      class="border-t border-slate-100"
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
                  합계 = 기본코인 {{ newGameStore.baseCoinPerGame }} + 홀별 코인 합
                </p>
              </div>
            </div>
          </div>
        </div>

        <!-- 코스 메모 -->
        <div v-if="newGameStore.selectedRounds.length > 0" class="space-y-3">
          <h2 class="text-sm font-semibold text-slate-900">
            코스 메모
            <span class="text-muted-foreground ml-1 text-xs font-normal">참고용</span>
          </h2>

          <div class="flex flex-col gap-3">
            <div
              v-for="(courseName, i) in newGameStore.selectedCourseNames"
              :key="courseName"
              class="space-y-2"
            >
              <label :for="`course-note-${i}`" class="text-muted-foreground block text-xs">
                {{ courseName }}
              </label>
              <input
                :id="`course-note-${i}`"
                v-model="newGameStore.courseNotes[courseName]"
                type="text"
                maxlength="500"
                placeholder=""
                class="focus:border-primary w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none"
              />
            </div>
          </div>
        </div>

        <!-- 저장 -->
        <div v-if="newGameStore.previewWithAdjustments.length > 0" class="space-y-2">
          <p v-if="newGameStore.saveError" class="text-xs text-red-600">
            {{ newGameStore.saveError.message || '저장에 실패했습니다.' }}
          </p>
          <button
            type="button"
            class="btn-gradient w-full rounded-full py-3 text-sm font-semibold disabled:opacity-50"
            :disabled="newGameStore.isSaving"
            @click="handleSave"
          >
            {{ newGameStore.isSaving ? '저장 중...' : '정산 저장하기' }}
          </button>
        </div>
      </div>
    </div>
  </section>

  <Teleport to="body">
    <div
      v-if="isRoundPickerOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      @click.self="closeRoundPicker"
    >
      <div class="glass-card flex max-h-[85vh] w-full max-w-lg flex-col">
        <span class="card-accent" />

        <div class="flex items-center justify-between border-b border-slate-200 px-6 py-5">
          <h2 class="text-base font-bold">골프존 라운드 가져오기</h2>
          <button
            type="button"
            aria-label="닫기"
            class="text-muted-foreground flex size-8 items-center justify-center rounded-full hover:bg-slate-50 hover:text-slate-900"
            @click="closeRoundPicker"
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
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        <div class="flex-1 space-y-6 overflow-y-auto px-6 py-6">
          <!-- 라운드 가져오기 -->
          <div class="space-y-3">
            <p class="text-muted-foreground text-xs leading-relaxed">
              서버에 등록된 골프존 계정으로 최근 라운드를 가져옵니다.
            </p>

            <p v-if="newGameStore.fetchError" class="text-xs text-red-600">
              {{ newGameStore.fetchError.message || '라운드를 가져오지 못했습니다.' }}
            </p>

            <button
              type="button"
              class="btn-gradient w-full rounded-full py-2.5 text-sm font-semibold disabled:opacity-50"
              :disabled="newGameStore.isFetchingRounds"
              @click="handleFetchRounds"
            >
              {{ newGameStore.isFetchingRounds ? '골프존에서 가져오는 중...' : '라운드 가져오기' }}
            </button>
          </div>

          <!-- 라운드 선택 -->
          <div v-if="newGameStore.fetchedRounds.length > 0" class="space-y-3">
            <h3 class="text-sm font-semibold text-slate-900">
              라운드 선택
              <span class="text-muted-foreground font-normal"
                >({{ newGameStore.selectedRoundIds.length }}개 선택됨)</span
              >
            </h3>

            <div class="flex flex-col gap-2">
              <button
                v-for="round in newGameStore.fetchedRounds"
                :key="round.roundId"
                type="button"
                role="checkbox"
                :aria-checked="newGameStore.isRoundSelected(round.roundId)"
                class="flex items-start gap-3 rounded-xl border px-4 py-3 text-left transition-colors"
                :class="
                  newGameStore.isRoundSelected(round.roundId)
                    ? 'border-emerald-300 bg-emerald-50'
                    : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                "
                @click="handleToggleRound(round.roundId)"
              >
                <span
                  class="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border"
                  :class="
                    newGameStore.isRoundSelected(round.roundId)
                      ? 'border-emerald-400 bg-emerald-500 text-white'
                      : 'border-slate-300 text-transparent'
                  "
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="3"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    class="h-3 w-3"
                  >
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                </span>
                <span class="flex-1 space-y-1">
                  <span class="block text-sm font-semibold text-slate-900">{{
                    round.courseName
                  }}</span>
                  <span class="text-muted-foreground block text-xs">{{
                    formatPlayedDate(round.playedAt)
                  }}</span>
                  <span class="text-muted-foreground block text-xs"
                    >{{ round.players.map((p) => p.userName).join(', ') }}</span
                  >
                </span>
              </button>
            </div>

            <button
              type="button"
              class="text-sm font-semibold text-emerald-600 hover:text-emerald-700 disabled:opacity-50"
              :disabled="newGameStore.isFetchingRounds"
              @click="handleFetchMore"
            >
              {{ newGameStore.isFetchingRounds ? '가져오는 중...' : '다음 페이지 가져오기' }}
            </button>
          </div>
        </div>

        <div class="border-t border-slate-200 px-6 py-4">
          <button
            type="button"
            class="btn-gradient w-full rounded-full py-2.5 text-sm font-semibold"
            @click="closeRoundPicker"
          >
            확인 ({{ newGameStore.selectedRoundIds.length }}개 선택됨)
          </button>
        </div>
      </div>
    </div>
  </Teleport>

  <Teleport to="body">
    <div
      v-if="isSettingsOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      @click.self="closeSettings"
    >
      <div class="glass-card w-full max-w-md">
        <span class="card-accent" />

        <div class="flex items-center justify-between border-b border-slate-200 px-6 py-5">
          <h2 class="text-base font-bold">게임 옵션</h2>
          <button
            type="button"
            aria-label="닫기"
            class="text-muted-foreground flex size-8 items-center justify-center rounded-full hover:bg-slate-50 hover:text-slate-900"
            @click="closeSettings"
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
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        <div class="space-y-4 px-6 py-6">
          <div class="space-y-2">
            <label for="base-coin" class="text-muted-foreground text-xs"
              >기본코인 (라운드 참가 코인)</label
            >
            <input
              id="base-coin"
              v-model="newGameStore.baseCoinPerGame"
              type="number"
              placeholder="예) 10"
              class="focus:border-primary w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none"
            />
          </div>

          <div class="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <div>
              <p class="text-sm font-medium text-slate-900">버디더블</p>
              <p class="text-muted-foreground text-xs">버디 이상 전원 스코어 x2</p>
            </div>
            <button
              type="button"
              role="switch"
              :aria-checked="newGameStore.birdieDouble"
              class="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors"
              :class="newGameStore.birdieDouble ? 'bg-emerald-500' : 'bg-slate-200'"
              @click="newGameStore.birdieDouble = !newGameStore.birdieDouble"
            >
              <span
                class="inline-block size-5 transform rounded-full bg-white transition-transform"
                :class="newGameStore.birdieDouble ? 'translate-x-5' : 'translate-x-0.5'"
              />
            </button>
          </div>

          <div class="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <div>
              <p class="text-sm font-medium text-slate-900">더블파페널티</p>
              <p class="text-muted-foreground text-xs">더블파 본인 스코어 x2</p>
            </div>
            <button
              type="button"
              role="switch"
              :aria-checked="newGameStore.doubleParPenalty"
              class="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors"
              :class="newGameStore.doubleParPenalty ? 'bg-emerald-500' : 'bg-slate-200'"
              @click="newGameStore.doubleParPenalty = !newGameStore.doubleParPenalty"
            >
              <span
                class="inline-block size-5 transform rounded-full bg-white transition-transform"
                :class="newGameStore.doubleParPenalty ? 'translate-x-5' : 'translate-x-0.5'"
              />
            </button>
          </div>
        </div>

        <div class="border-t border-slate-200 px-6 py-4">
          <button
            type="button"
            class="btn-gradient w-full rounded-full py-2.5 text-sm font-semibold"
            @click="closeSettings"
          >
            확인
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
