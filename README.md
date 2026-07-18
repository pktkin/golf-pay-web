# golf-pay-web

골프존 라운드 스코어를 불러와 코인 정산을 계산하고, 정산 이력과 통계를 관리하는 웹 프론트엔드입니다.

## 기술 스택

- **Framework**: [Vue 3](https://vuejs.org/) (`<script setup>`, Composition API)
- **언어**: TypeScript
- **빌드 도구**: [Vite](https://vitejs.dev/)
- **라우팅**: [Vue Router](https://router.vuejs.org/)
- **상태 관리**: [Pinia](https://pinia.vuejs.org/)
- **HTTP 클라이언트**: [Axios](https://axios-http.com/)
- **스타일링**: [Tailwind CSS](https://tailwindcss.com/) v4 (`@tailwindcss/vite`)
- **Lint / Format**: ESLint, Prettier
- **타입 체크**: vue-tsc

## 프로젝트 구조

```
src/
├── api/          # 백엔드 API 호출 모듈 (client, rounds, calculate, history, statistics)
├── assets/        # 전역 스타일
├── components/    # 공용 컴포넌트 (layout 등)
├── router/        # Vue Router 설정
├── stores/        # Pinia 스토어 (newGame, history, statistics)
├── types/         # 도메인 타입 정의 (golf-pay-api 계약 미러링)
├── utils/         # 포맷팅, 홀별 코인/정산 계산 유틸
└── views/         # 라우트 단위 페이지 컴포넌트
```

## 주요 화면 (Routes)

| 경로 | 이름 | 설명 |
| --- | --- | --- |
| `/` | game-history | 정산 이력 목록 |
| `/new` | new-game | 신규 라운드 정산 생성 |
| `/history/:id` | history-detail | 정산 이력 상세 |
| `/statistics` | statistics | 플레이어별 통계 |

## 백엔드 연동

- 개발 서버(`vite.config.ts`)에서 `/api` 요청을 `http://localhost:4000`으로 프록시합니다.
- API 베이스 경로는 `.env.development` / `.env.production`의 `VITE_API_BASE_URL`(`/api/v1`)로 설정됩니다.
- 백엔드는 `golf-pay-api` (NestJS)이며, 골프존 스코어 스크래핑, 코인 정산, 이력/통계 조회 기능을 제공합니다.

## 시작하기

```bash
# 의존성 설치
npm install

# 개발 서버 실행
npm run dev

# 타입 체크
npm run type-check

# 프로덕션 빌드
npm run build

# 빌드 미리보기
npm run preview

# 린트
npm run lint

# 포맷팅
npm run format
```
