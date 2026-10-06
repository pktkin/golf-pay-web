export function formatKRW(amount: number): string {
  return `₩${Math.round(amount).toLocaleString('ko-KR')}`
}

// 23.2 -> "23.2%"
export function formatPercent(percent: number): string {
  return `${percent.toFixed(1)}%`
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso)
  const datePart = date.toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
  const weekday = date.toLocaleDateString('ko-KR', { weekday: 'short' })
  const timePart = date.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
  return `${datePart} (${weekday}) ${timePart}`
}

// "yy/mm/dd". "YYYY-MM-DD"(playedAt)는 그대로 자르고, ISO 시각(createdAt)은 로컬 날짜로 바꿔서 쓴다.
export function formatShortDate(value: string): string {
  if (value.length === 10) return value.slice(2).replaceAll('-', '/')
  const date = new Date(value)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(date.getFullYear() % 100)}/${pad(date.getMonth() + 1)}/${pad(date.getDate())}`
}

// playedAt은 "YYYY-MM-DD" 형태의 문자열로 내려온다.
export function formatPlayedDate(ymd: string): string {
  const [year, month, day] = ymd.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  const datePart = date.toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
  const weekday = date.toLocaleDateString('ko-KR', { weekday: 'short' })
  return `${datePart} (${weekday})`
}
