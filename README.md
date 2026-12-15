# board

`ledger-system/dashboard` 를 옮겨 온 로컬 개발용 Next.js 칸반 보드입니다. 디자인(네오브루탈리즘, 5칸 구성)은 그대로이고, 5칸과 제목 옆 버튼이 모두 [backend](../backend)(api.ledger.com)에 연결돼 있습니다.

```bash
# backend 먼저 (http://localhost:8080)
cd ../backend && ./gradlew bootRun

npm install
npm run dev   # http://localhost:3000
```

데이터가 없으면 제목 옆 **데모 데이터** 버튼으로 지난달 1일부터 지금까지의 데이터를 만들 수 있습니다.

- 데이터는 Next.js 서버(Server Component, Server Action)가 backend(`BACKEND_URL`, 기본 `http://localhost:8080`)를 호출해서 가져옵니다. 브라우저는 backend 를 직접 부르지 않습니다.
- member 칸
  - 목록: `GET /api/v1/members?page=0&size=100` (최근 가입 순, 최대 100건 표시)
  - 추가(칸 이름 옆 `+`): 이메일로 `POST /api/v1/members/join`. 중복 이메일(`409`)·검증 실패(`400`) 메시지는 backend 응답 그대로 보여줍니다.
  - 카드를 누르면 회원 상세(id·email·created_at·updated_at)를 보여줍니다.
  - 회원 상세에는 예치금 잔액(`GET /api/v1/ledger/accounts/members/{id}`, 누르면 계정 모달)과 예치금 충전 폼, 그 회원이 구매한 주문·판매한 주문을 보여줍니다 (보드가 불러온 주문 안에서).
  - 예치금 충전: `POST /api/v1/ledger/transactions` (`DEPOSIT_CHARGED`). 모달을 열 때 만든 요청 id 를 `eventId` 로 보내므로 같은 제출이 두 번 가도 한 번만 기록됩니다.
  - 원장 기능 전에 가입한 회원은 예치금 계정이 없어 `0원 (예치금 계정 없음)` 으로 보이고, 처음 충전할 때 계정이 생깁니다.
- orders 칸
  - 목록: `GET /api/v1/admin/orders?page=0&size=100` (최근 주문 순)
  - 추가(`+`): 구매자·판매자·결제수단·결제 금액·예치금을 골라 `POST /api/v1/orders` (`X-Member-Id` = 구매자). 수수료 10%와 판매자 정산금을 미리 보여줍니다. 구매자의 예치금 잔액을 보여 주고, 잔액보다 많이 쓰면 경고합니다 (최종 판단은 backend: 부족하면 `409`, 주문도 만들어지지 않음).
  - 카드를 누르면 주문 상세(금액 내역, 변경 이력 타임라인, 그 주문의 분개)와 그 자리에서 상태를 바꾸는 폼을 보여줍니다.
- order_histories 칸 (= 주문 상태 변경)
  - 목록: `GET /api/v1/admin/orders/histories?page=0&size=100` (최신 순)
  - 추가(`+`): 주문과 바꿀 상태를 고르면 `POST /api/v1/orders/{orderNo}/status`. 상태 선택지는 전이표(`lib/order-rules.ts`)로 거르고, 그 전이의 주체(구매자/판매자)를 `X-Member-Id` 로 보냅니다. 최종 판단은 backend 가 하며, 거절(`403`/`409` 등) 메시지는 그대로 보여줍니다.
  - 카드를 누르면 이력 상세와 해당 주문, 그 이력으로 기록된 원장 거래를 보여줍니다.
  - 주문 API 가 없는 backend 에 붙으면 이 두 칸만 오류로 표시하고 member 칸은 그대로 보여줍니다.
- ledger_transactions · ledger_entries 칸 (읽기 전용, `자동`)
  - 목록: `GET /api/v1/ledger/transactions?page=0&size=100` (최근 거래 순). 분개는 거래 응답에 들어 있어 entries 칸은 그 거래들의 분개를 펼쳐 보여줍니다.
  - 기록은 backend 가 합니다: 예치금 충전, 주문 생성(예치금 예약), 결제완료·취소·구매확정, 결산 정리 분개, PG 정산 입금, 역분개, 기간 마감.
  - 거래·분개·계정을 누르면 상세를 보여줍니다. 계정 모달은 잔액(`GET /api/v1/ledger/accounts/{id}`)과 계정별 원장(`…/entries`, 최근 50건)을 그때 불러옵니다.
  - 거래 상세는 메모, 역분개 관계(원 거래 / 되돌린 거래)를 보여줍니다. 충전·정리 분개·정산 입금 거래는 기준 시각(한국 시간, 비우면 지금)과 메모를 넣어 `POST /api/v1/ledger/transactions/{id}/reverse` 로 역분개할 수 있습니다. 마감된 달이면 `409` 메시지를 그대로 보여줍니다.
  - 원장 API 가 없는 backend 에 붙으면 이 두 칸만 오류로 표시합니다.
- 칸마다 최근 100건까지 불러옵니다. 더 있으면 칸 머리에 `표시/전체` 로 보여줍니다.
  - 주문·이력 상세의 원장 거래는 `GET /api/v1/ledger/transactions?referenceId=order:{no}` 로 따로 불러오므로 최근 100건 밖이어도 보이고, 눌러서 열 수 있습니다.
  - 주문 상세의 변경 이력과 회원 상세의 주문은 보드가 불러온 범위 안에서만 보이고, 그렇다는 안내를 붙입니다 (주문별 이력 조회 API 는 없음).
- 제목 오른쪽 버튼
  - 데모 데이터: `POST /api/v1/admin/demo-data` 로 지난달 1일 ~ 지금의 데이터를 만들고(데이터가 있으면 `409`), `DELETE /api/v1/admin/demo-data` 로 전체 초기화합니다. 초기화는 API 로 넣은 데이터까지 지우므로 확인 칸을 체크하고 한 번 더 묻습니다. 데모 API 를 끈 backend(`404`)에는 설정을 확인하라고 안내합니다.
  - PG 정산 입금: 결제수단·결제일·정산 대상 금액·수수료를 `POST /api/v1/ledger/transactions` (`CREDIT_CARD_` / `BANK_TRANSFER_` / `MOBILE_SETTLEMENT_RECEIVED`, `referenceId` = `settlement:{결제수단}:{결제일}`) 로 기록합니다. 실입금액과 분개, 결제수단별 미수금 잔액을 보여주고, 최근 정산 입금을 목록에서 역분개할 수 있습니다.
  - 시산표 작성 / 수정 후 시산표 작성: `GET /api/v1/ledger/trial-balance?adjusted=false|true`. 기간 구분 없이 지금까지 전체입니다. 차변·대변 합계와 잔액, 균형 여부, 수정 후에는 정리 분개로 바뀐 계정을 표시합니다.
  - 결산 정리 분개: 종류 5가지(미수수익·미지급비용·선급비용·선수수익·대손충당금)와 금액을 `POST /api/v1/ledger/transactions` (`ADJUSTING_ENTRY`) 로 기록합니다. `autoReverse`(다음 달 1일 자동 역분개)는 미수수익·미지급비용에서 기본으로 켜집니다. 기록한 정리 분개와 그 역분개를 함께 보여주고, 되돌리지 않은 것은 바로 역분개할 수 있습니다.
  - 재무제표 작성: 달을 골라 기간 시산표(`GET /api/v1/ledger/periods/{yyyy-MM}/trial-balance`)로 그 달 손익계산서와 그 달 말 재무상태표를 만듭니다. 마감 전 달은 당기순이익(과 앞 달 미마감 손익)을 자본에 따로 더합니다.
  - 기간 마감: 달을 골라 기간 시산표(기초, 기간 차변·대변, 수정 전·후, 마감 후 기말, 정리·마감 분개 몫)를 보고 `POST …/periods/{p}/close` 로 마감, `…/reopen` 으로 마감 취소합니다. 마감한 기간은 `GET /api/v1/ledger/periods`. 끝나지 않은 달의 마감과 가장 최근에 마감하지 않은 달의 취소는 버튼을 막고, 그 밖의 거절은 backend 메시지를 보여줍니다.
- 칸과 상세의 시각은 서버 기준(UTC)이고, 회계 기간은 한국 시간 기준 한 달이라 기간 화면(정리 분개·정산 입금 목록, 기간 시산표)은 한국 시간으로 보여줍니다.

| 경로 | 내용 |
|---|---|
| `app/page.tsx` | 보드 페이지 (Suspense + `connection()` 으로 요청마다 조회) |
| `app/actions.ts` | Server Action: `addMember`, `addOrder`, `addHistory`, `chargeMemberDeposit`, `recordAdjustment`, `recordSettlement`, `reverseLedgerTransaction`, `closeAccountingPeriod`, `reopenAccountingPeriod`, `createDemoData`, `resetAllData`, 모달용 조회(`load*`) |
| `lib/backend.ts` | backend 호출 (server-only) |
| `components/KanbanBoard.tsx` | 칸·모달·토스트 |
| `components/forms.tsx` | 회원 추가, 주문 추가, 주문 상태 변경, 예치금 충전, 결산 정리 분개, PG 정산 입금, 역분개 폼 |
| `components/cards.tsx` / `details.tsx` | 칸의 카드 / 카드를 누르면 뜨는 상세 |
| `lib/order-rules.ts` | 주문 상태 전이표, 상태·결제수단 표시 이름, 수수료 미리보기 |
| `components/ClosingToolbar.tsx` / `Closing.tsx` | 제목 옆 버튼과 시산표 / 결산 정리 분개, 재무제표 |
| `components/Periods.tsx` | 기간 선택, 기간 시산표, 기간 마감·마감 취소 |
| `components/Settlement.tsx` / `DemoData.tsx` | PG 정산 입금 / 데모 데이터 생성·초기화 |
| `lib/ledger-labels.ts` | 원장 이벤트·계정 종류·정리 분개 종류·정산 결제수단 표시 이름, 역분개할 수 있는 이벤트 |
