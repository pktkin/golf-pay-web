# golf-pay-web

골프존 라운드 스코어를 불러와 코인 정산을 계산하고, 정산 이력과 통계를 관리하는 웹 프론트엔드입니다.
스크린골프 내기 정산 서비스 **"골프페이"**의 클라이언트로, `golf-pay-api`(NestJS) 백엔드와 연동됩니다.

## 기술 스택

- **Framework**: [Vue 3](https://vuejs.org/) (`<script setup>`, Composition API)
- **언어**: TypeScript
- **빌드 도구**: [Vite](https://vitejs.dev/)
- **라우팅**: [Vue Router](https://router.vuejs.org/) v5
- **상태 관리**: [Pinia](https://pinia.vuejs.org/) v3
- **HTTP 클라이언트**: [Axios](https://axios-http.com/)
- **차트**: [Chart.js](https://www.chartjs.org/) (통계 화면 정산 추이 그래프)
- **스타일링**: [Tailwind CSS](https://tailwindcss.com/) v4 (`@tailwindcss/vite`)
- **Lint / Format**: ESLint, Prettier
- **타입 체크**: vue-tsc
- **배포**: [Vercel](https://vercel.com/)

## 프로젝트 구조

```
src/
├── api/          # 백엔드 API 호출 모듈 (client, rounds, calculate, history, statistics)
├── assets/       # 전역 스타일 (main.css)
├── components/   # 공용 컴포넌트 (현재 비어 있음, 화면별 컴포넌트는 views 안에 인라인)
├── router/       # Vue Router 설정
├── stores/       # Pinia 스토어 (newGame, history, statistics)
├── types/        # 도메인 타입 정의 (golf-pay-api 계약 미러링), 에러 타입
├── utils/        # 포맷팅(format), 홀별 코인(holeCoins), 정산 계산(settlement) 유틸
└── views/        # 라우트 단위 페이지 컴포넌트
```

## 주요 화면 (Routes)

| 경로 | 이름 | 설명 |
| --- | --- | --- |
| `/` | game-history | 정산 이력 목록 |
| `/new` | new-game | 신규 라운드 정산 생성 |
| `/history/:id` | history-detail | 정산 이력 상세 |
| `/statistics` | statistics | 참가자별 통계 · 정산 추이 그래프 |
| `/:pathMatch(.*)*` | not-found | 404 페이지 |

## 백엔드 연동

- 백엔드는 `golf-pay-api` (NestJS)이며, 골프존 스코어 스크래핑, 코인 정산, 이력/통계 조회 기능을 제공합니다.
- API 클라이언트(`src/api/client.ts`)의 베이스 URL은 환경 변수 `VITE_API_BASE_URL`로 정하고, 값이 없으면 `/api/v1`로 폴백합니다.
- **개발**: `.env` 파일 없이 폴백(`/api/v1`)을 사용하며, `vite.config.ts`의 dev 서버 프록시가 `/api` 요청을 `http://localhost:4000`으로 전달합니다. (로컬에서 `golf-pay-api`를 4000 포트로 실행해야 함)
- **프로덕션**: Vercel 프로젝트 환경 변수에 `VITE_API_BASE_URL=https://api.golfpay.store/api/v1`이 설정되어 있어 빌드 시 주입됩니다.

### 환경 변수 파일

- 이전에 저장소에 있던 `.env.development` / `.env.production`은 제거되었습니다. (둘 다 `VITE_API_BASE_URL=/api/v1`뿐이라 폴백과 동일했고, `.gitignore`의 `.env*`에도 걸립니다.)
- `.env.local`은 Vercel CLI가 자동 생성하는 파일(`VERCEL_OIDC_TOKEN`)로, 직접 편집할 필요가 없습니다.
- 로컬에서 백엔드 주소를 바꿔 붙이고 싶으면 `.env.local`에 `VITE_API_BASE_URL=...`을 추가하면 됩니다. (`.env*`는 커밋되지 않음)

## 배포 (Vercel)

이 저장소는 Vercel 프로젝트 **`golf-gazua`**에 연결되어 있으며, 배포 URL은 <https://golf-gazua.vercel.app> 입니다.
`main` 브랜치에 push하면 Production으로 자동 배포되고, `dev` 브랜치에 push하면 Preview 배포가 생성됩니다.
빌드 명령은 `npm run build`(`vue-tsc -b && vite build`), 출력 디렉터리는 `dist/`이며, `vercel.json`의 rewrite 규칙이 모든 경로를 `/index.html`로 넘겨 SPA 라우트를 직접 접근하거나 새로고침해도 404가 나지 않도록 합니다. 환경 변수(`VITE_API_BASE_URL`)는 Vercel 대시보드의 Project Settings → Environment Variables에서 관리합니다.

## 시작하기

```bash
# 의존성 설치
npm install

# 개발 서버 실행 (http://localhost:5173)
npm run dev

# 타입 체크
npm run type-check

# 프로덕션 빌드
npm run build

# 빌드 미리보기
npm run preview

# 린트 (--fix 포함)
npm run lint

# 포맷팅 (src/ 대상)
npm run format
```

## 브랜치 전략

- `main`: 배포용. push 시 Vercel이 Production Branch로 인식해 자동 배포합니다.
- `dev`: 개발용. 이 브랜치에서 작업 후 `main`으로 merge하며, push 시 Vercel Preview 배포가 생성됩니다.
