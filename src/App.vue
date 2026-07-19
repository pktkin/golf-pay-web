<script setup lang="ts">
import { onMounted } from 'vue'
import { useNewGameStore } from '@/stores/newGame'

const newGameStore = useNewGameStore()

onMounted(() => {
  // 앱이 열리자마자 골프존 라운드 목록을 미리 불러와 서버(콜드스타트 + 골프존 로그인)를
  // 미리 깨워둔다. "새 정산 만들기"에서 실제로 필요해질 때는 이미 캐시된 결과를 쓰게 된다.
  newGameStore.fetchRounds().catch(() => {})
})
</script>

<template>
  <div class="relative isolate min-h-dvh">
    <div
      aria-hidden="true"
      class="from-primary/15 pointer-events-none absolute inset-x-0 top-0 h-[min(52vh,520px)] bg-gradient-to-b via-transparent to-transparent"
    />

    <svg
      aria-hidden="true"
      viewBox="0 0 340 340"
      fill="none"
      class="text-emerald-900/6 pointer-events-none fixed -right-16 -bottom-16 -z-10 h-[420px] w-[420px] select-none sm:-right-10 sm:-bottom-10"
    >
      <!-- 그린 등고선 -->
      <path
        d="M60 244 Q170 200 320 244"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
      />
      <path
        d="M90 262 Q170 232 290 262"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
      />
      <!-- 홀 -->
      <ellipse cx="250" cy="246" rx="14" ry="5" stroke="currentColor" stroke-width="2" />
      <!-- 깃대 -->
      <line
        x1="250"
        y1="246"
        x2="250"
        y2="70"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
      />
      <!-- 깃발 -->
      <path
        d="M250 76 L306 96 L250 114 Z"
        fill="currentColor"
        stroke="currentColor"
        stroke-width="2"
        stroke-linejoin="round"
      />
      <!-- 볼 궤적 -->
      <path
        d="M24 96 Q64 168 96 262"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-dasharray="1 12"
      />
      <!-- 골프공 -->
      <circle cx="96" cy="278" r="20" stroke="currentColor" stroke-width="2" />
      <circle cx="90" cy="272" r="1.6" fill="currentColor" />
      <circle cx="101" cy="272" r="1.6" fill="currentColor" />
      <circle cx="96" cy="280" r="1.6" fill="currentColor" />
      <circle cx="88" cy="283" r="1.6" fill="currentColor" />
      <circle cx="104" cy="283" r="1.6" fill="currentColor" />
    </svg>

    <RouterView />
  </div>
</template>
