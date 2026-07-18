export function formatKRW(amount: number): string {
  return `₩${Math.round(amount).toLocaleString('ko-KR')}`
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
