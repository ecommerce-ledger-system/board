# board

`ledger-system/dashboard` 를 옮겨 온 로컬 개발용 Next.js 칸반 보드입니다. 디자인(네오브루탈리즘, 5칸 구성)은 그대로이고, 지금은 맨 왼쪽 `member` 칸만 [backend](../backend)(api.ledger.com)에 연결돼 있습니다.

```bash
# backend 먼저 (http://localhost:8080)
cd ../backend && ./gradlew bootRun

npm install
npm run dev   # http://localhost:3000
```

- 데이터는 Next.js 서버(Server Component, Server Action)가 backend(`BACKEND_URL`, 기본 `http://localhost:8080`)를 호출해서 가져옵니다. 브라우저는 backend 를 직접 부르지 않습니다.
- member 칸
  - 목록: `GET /api/v1/members?page=0&size=100` (최근 가입 순, 최대 100건 표시)
  - 추가(칸 이름 옆 `+`): 이메일로 `POST /api/v1/members/join`. 중복 이메일(`409`)·검증 실패(`400`) 메시지는 backend 응답 그대로 보여줍니다.
  - 카드를 누르면 회원 상세(id·email·created_at·updated_at)를 보여줍니다.
- 아직 옮기지 않은 것 (backend 에 API 가 생기면 연결)
  - `orders`, `order_histories`, `ledger_transactions`, `ledger_entries` 칸은 자리만 있고 `준비 중` 으로 표시합니다.
  - 제목 오른쪽 결산 버튼 4개는 비활성입니다.
  - 회원 상세의 예치금·예치금 충전·구매/판매 주문.

| 경로 | 내용 |
|---|---|
| `app/page.tsx` | 보드 페이지 (Suspense + `connection()` 으로 요청마다 조회) |
| `app/actions.ts` | Server Action: `addMember` |
| `lib/backend.ts` | backend 호출 (server-only) |
| `components/KanbanBoard.tsx` | 칸·모달·토스트 |
| `components/forms.tsx` | 회원 추가 폼 |
