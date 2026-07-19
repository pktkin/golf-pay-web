# golf-pay-web

## 커밋 메시지 규칙

형식: `type: subject` + 빈 줄 + 설명(간단히)

```
fix: 정산 목록 페이지 금액 표시 오류 수정

음수 정산 금액일 때 부호가 빠져 실제와 다르게 보이는 문제. formatKRW에서 부호 처리 누락.
```

- `type`: `feat`(기능 추가), `fix`(버그 수정), `refactor`(동작 변화 없는 구조 개선), `docs`(문서), `chore`(설정/잡일), `style`(포맷팅), `test`(테스트), `perf`(성능) 중 선택
- `subject`, 설명: 한글로 작성
- 설명은 "무엇을 바꿨는지"보다 "왜 바꿨는지" 위주로 1~3줄

## 브랜치 전략

- `main`: 배포용 (push 시 Vercel이 Production Branch로 인식해 자동 배포)
- `dev`: 개발용, 이 브랜치에서 작업 후 `main`으로 merge (push 시 Vercel Preview 배포 생성)
