# board

`ledger-system/dashboard` 를 옮겨 온 로컬 개발용 Next.js 칸반 보드입니다. 디자인(네오브루탈리즘, 5칸 구성)은 그대로이고, 지금은 `member`·`orders`·`order_histories` 칸이 [backend](../backend)(api.ledger.com)에 연결돼 있습니다.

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
  - 회원 상세에는 그 회원이 구매한 주문·판매한 주문도 보여줍니다 (보드가 불러온 주문 안에서).
- orders 칸
  - 목록: `GET /api/v1/admin/orders?page=0&size=100` (최근 주문 순)
  - 추가(`+`): 구매자·판매자·결제수단·결제 금액·예치금을 골라 `POST /api/v1/orders` (`X-Member-Id` = 구매자). 수수료 10%와 판매자 정산금을 미리 보여줍니다. 예치금은 backend 가 저장만 합니다.
  - 카드를 누르면 주문 상세(금액 내역, 변경 이력 타임라인)와 그 자리에서 상태를 바꾸는 폼을 보여줍니다.
- order_histories 칸 (= 주문 상태 변경)
  - 목록: `GET /api/v1/admin/orders/histories?page=0&size=100` (최신 순)
  - 추가(`+`): 주문과 바꿀 상태를 고르면 `POST /api/v1/orders/{orderNo}/status`. 상태 선택지는 전이표(`lib/order-rules.ts`)로 거르고, 그 전이의 주체(구매자/판매자)를 `X-Member-Id` 로 보냅니다. 최종 판단은 backend 가 하며, 거절(`403`/`409` 등) 메시지는 그대로 보여줍니다.
  - 카드를 누르면 이력 상세와 해당 주문으로 가는 링크를 보여줍니다.
  - 주문 API 가 없는 backend 에 붙으면 이 두 칸만 오류로 표시하고 member 칸은 그대로 보여줍니다.
- 아직 옮기지 않은 것 (backend 에 API 가 생기면 연결)
  - `ledger_transactions`, `ledger_entries` 칸은 자리만 있고 `준비 중` 으로 표시합니다.
  - 제목 오른쪽 결산 버튼 4개는 비활성입니다.
  - 회원 상세의 예치금·예치금 충전, 주문·이력 상세의 분개.

| 경로 | 내용 |
|---|---|
| `app/page.tsx` | 보드 페이지 (Suspense + `connection()` 으로 요청마다 조회) |
| `app/actions.ts` | Server Action: `addMember`, `addOrder`, `addHistory` |
| `lib/backend.ts` | backend 호출 (server-only) |
| `components/KanbanBoard.tsx` | 칸·모달·토스트 |
| `components/forms.tsx` | 회원 추가, 주문 추가, 주문 상태 변경 폼 |
| `components/cards.tsx` / `details.tsx` | 칸의 카드 / 카드를 누르면 뜨는 상세 |
| `lib/order-rules.ts` | 주문 상태 전이표, 상태·결제수단 표시 이름, 수수료 미리보기 |
