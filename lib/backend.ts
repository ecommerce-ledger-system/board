import "server-only";
import type {
  AccountEntry,
  AccountingPeriod,
  AccountLedger,
  BoardData,
  DemoDataResult,
  LedgerAccount,
  LedgerTransaction,
  Member,
  Order,
  OrderHistory,
  Page,
  PeriodTrialBalance,
} from "./types";

// 모든 호출은 backend(api.ledger.com)로 간다. 브라우저는 backend 를 직접 부르지 않는다.
// 인증이 없으므로 주문 쓰기는 요청한 회원을 X-Member-Id 헤더로 알린다.
const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8080";
const MEMBER_ID_HEADER = "X-Member-Id";

export class BackendError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit & { memberId?: number } = {}): Promise<T> {
  const { memberId, headers, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(`${BACKEND_URL}${path}`, {
      ...rest,
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        ...(memberId ? { [MEMBER_ID_HEADER]: String(memberId) } : {}),
        ...headers,
      },
    });
  } catch {
    throw new BackendError(0, `backend(${BACKEND_URL})에 연결할 수 없습니다. backend 에서 ./gradlew bootRun 으로 띄웠는지 확인하세요.`);
  }
  if (!res.ok) {
    // 오류 응답: { status, error, message, fieldErrors? }
    const body = (await res.json().catch(() => null)) as
      | { message?: string; error?: string; fieldErrors?: Record<string, string> }
      | null;
    const field = body?.fieldErrors ? Object.values(body.fieldErrors)[0] : undefined;
    throw new BackendError(res.status, field ?? body?.message ?? body?.error ?? `${res.status} ${res.statusText}`);
  }
  // 204 No Content (예: 데모 데이터 초기화) 는 본문이 없다
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export async function getBoardData(): Promise<BoardData> {
  // backend 의 size 상한은 100
  const [members, orders, histories, ledger] = await Promise.all([
    call<Page<Member>>("/api/v1/members?page=0&size=100"),
    optional(call<Page<Order>>("/api/v1/admin/orders?page=0&size=100")),
    optional(call<Page<OrderHistory>>("/api/v1/admin/orders/histories?page=0&size=100")),
    // 분개는 거래 응답에 들어 있다 (최근 거래 100건)
    optional(call<Page<LedgerTransaction>>("/api/v1/ledger/transactions?page=0&size=100")),
  ]);
  return { members, orders, histories, ledger };
}

/**
 * 주문·원장 API 는 backend 에 나중에 들어왔다. 응답은 오는데 실패하면(예: 그 API 가 없는 backend) 그 칸만 비우고
 * 나머지 칸은 보여준다. backend 에 아예 연결할 수 없으면 보드 전체를 오류로 보여준다.
 */
function optional<T>(request: Promise<T>): Promise<T | null> {
  return request.catch((e: unknown) => {
    if (e instanceof BackendError && e.status !== 0) return null;
    throw e;
  });
}

export function joinMember(email: string) {
  return call<{ id: number }>("/api/v1/members/join", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

/** buyerId 가 구매자로 주문한다 */
export function createOrder(
  buyerId: number,
  body: { sellerId: number; payMethod: string; totalAmount: number; depositAmount: number },
) {
  return call<{
    orderNo: number;
    totalAmount: number;
    amount: number;
    fee: number;
    depositAmount: number;
    paymentAmount: number;
  }>("/api/v1/orders", {
    method: "POST",
    memberId: buyerId,
    body: JSON.stringify(body),
  });
}

/** actorId(구매자 또는 판매자)가 상태를 바꾼다. 누가 바꿀 수 있는지는 backend 가 판단한다. */
export function changeOrderStatus(actorId: number, orderNo: number, status: string, reason: string | null) {
  return call<{ orderNo: number; status: string }>(`/api/v1/orders/${orderNo}/status`, {
    method: "POST",
    memberId: actorId,
    body: JSON.stringify({ status, reason }),
  });
}

/** 시산표: 수정 후(adjusted)는 지금 잔액, 수정 전은 결산 정리 분개를 뺀 잔액 */
export function getTrialBalance(adjusted: boolean) {
  return call<LedgerAccount[]>(`/api/v1/ledger/trial-balance?adjusted=${adjusted}`);
}

/** 기록한 결산 정리 분개 (최신순, 최대 100건) */
export function getAdjustingEntries() {
  return call<Page<LedgerTransaction>>("/api/v1/ledger/transactions?eventType=ADJUSTING_ENTRY&page=0&size=100");
}

/** 최근 역분개 (최신순, 최대 100건). reversalOf 로 원 거래를 찾는다 */
export function getReversals() {
  return call<Page<LedgerTransaction>>("/api/v1/ledger/transactions?eventType=REVERSAL&page=0&size=100");
}

/**
 * 결산 정리 분개 기록. requestId 가 같으면 backend 가 한 번만 기록한다.
 * autoReverse 면 다음 달 1일 00:00(한국 시간)자 역분개도 함께 기록한다.
 */
export function postAdjustingEntry(
  adjustmentType: string,
  amount: number,
  memo: string,
  requestId: string,
  autoReverse: boolean,
) {
  return call<LedgerTransaction>("/api/v1/ledger/transactions", {
    method: "POST",
    body: JSON.stringify({
      eventType: "ADJUSTING_ENTRY",
      eventId: `adjustment:${requestId}`,
      referenceId: `adjustment:${adjustmentType}`,
      effectiveAt: new Date().toISOString(),
      amount,
      adjustmentType,
      memo: memo || null,
      autoReverse,
    }),
  });
}

/** 결제수단별 PG 정산 입금 이벤트 */
export const SETTLEMENT_EVENT: Record<string, string> = {
  CARD: "CREDIT_CARD_SETTLEMENT_RECEIVED",
  BANK_TRANSFER: "BANK_TRANSFER_SETTLEMENT_RECEIVED",
  MOBILE: "MOBILE_SETTLEMENT_RECEIVED",
};

/** 최근 PG 정산 입금 (결제수단별 최신 20건씩) */
export async function getSettlements(): Promise<LedgerTransaction[]> {
  const pages = await Promise.all(
    Object.values(SETTLEMENT_EVENT).map((eventType) =>
      call<Page<LedgerTransaction>>(`/api/v1/ledger/transactions?eventType=${eventType}&page=0&size=20`),
    ),
  );
  return pages.flatMap((p) => p.content);
}

/**
 * PG 정산 입금 기록: 결제수단 미수금이 amount 만큼 줄고, 보통예금 amount - fee, 지급수수료 fee.
 * referenceId 는 데모 데이터와 같은 settlement:{결제수단}:{결제일} 형식. requestId 가 같으면 한 번만 기록된다.
 */
export function postSettlement(
  payMethod: string,
  paidOn: string,
  amount: number,
  fee: number,
  memo: string,
  requestId: string,
) {
  return call<LedgerTransaction>("/api/v1/ledger/transactions", {
    method: "POST",
    body: JSON.stringify({
      eventType: SETTLEMENT_EVENT[payMethod],
      eventId: `settlement:${requestId}`,
      referenceId: `settlement:${payMethod}:${paidOn}`,
      effectiveAt: new Date().toISOString(),
      amount,
      fee,
      memo: memo || null,
    }),
  });
}

/**
 * 역분개: 차변·대변을 바꾼 REVERSAL 을 기록한다. 한 거래는 한 번만 역분개되므로 다시 보내도 안전하다.
 * effectiveAt 이 null 이면 지금. 마감된 기간이면 409.
 */
export function reverseTransaction(transactionId: number, effectiveAt: string | null, memo: string) {
  return call<LedgerTransaction>(`/api/v1/ledger/transactions/${transactionId}/reverse`, {
    method: "POST",
    body: JSON.stringify({ effectiveAt, memo: memo || null }),
  });
}

/** 한 주문의 원장 거래 (최신순, 최대 100건). 보드는 최근 거래 100건만 불러오므로 주문 상세는 따로 부른다 */
export function getOrderTransactions(orderNo: number) {
  return call<Page<LedgerTransaction>>(`/api/v1/ledger/transactions?referenceId=order:${orderNo}&page=0&size=100`);
}

/** 처음 기록한 원장 거래 (거래가 없으면 null). 목록이 id 역순이라 마지막 페이지의 한 건이다 */
export async function getFirstTransaction(): Promise<LedgerTransaction | null> {
  const head = await call<Page<LedgerTransaction>>("/api/v1/ledger/transactions?page=0&size=1");
  if (head.totalElements === 0) return null;
  const last = await call<Page<LedgerTransaction>>(`/api/v1/ledger/transactions?page=${head.totalElements - 1}&size=1`);
  return last.content[0] ?? null;
}

/** 마감한 회계 기간 (최신순) */
export function getClosedPeriods() {
  return call<AccountingPeriod[]>("/api/v1/ledger/periods");
}

/** 기간 시산표 (period 예: 2026-11). 마감 전 기간은 지금까지의 분개로 계산한 값 */
export function getPeriodTrialBalance(period: string) {
  return call<PeriodTrialBalance>(`/api/v1/ledger/periods/${period}/trial-balance`);
}

/** 기간 마감 (마감 분개 기록 포함) */
export function closePeriod(period: string) {
  return call<PeriodTrialBalance>(`/api/v1/ledger/periods/${period}/close`, { method: "POST" });
}

/** 기간 마감 취소 (가장 최근에 마감한 기간만) */
export function reopenPeriod(period: string) {
  return call<PeriodTrialBalance>(`/api/v1/ledger/periods/${period}/reopen`, { method: "POST" });
}

/** 데모 데이터 생성 (지난달 1일 ~ 지금). 데이터가 있으면 409, 데모 API 를 끈 backend 는 404 */
export function generateDemoData() {
  return call<DemoDataResult>("/api/v1/admin/demo-data", { method: "POST" });
}

/** 전체 초기화: 회원·주문·원장·마감 기간을 모두 지운다 (API 로 넣은 데이터 포함) */
export function deleteAllData() {
  return call<void>("/api/v1/admin/demo-data", { method: "DELETE" });
}

/**
 * 예치금 충전을 원장에 기록한다 (보통예금 차변 / 회원 예치금 대변).
 * requestId 가 같으면 backend 가 한 번만 기록하므로 재시도해도 안전하다.
 */
export function chargeDeposit(memberId: number, amount: number, requestId: string) {
  return call<LedgerTransaction>("/api/v1/ledger/transactions", {
    method: "POST",
    body: JSON.stringify({
      eventType: "DEPOSIT_CHARGED",
      eventId: `deposit_charge:${requestId}`,
      referenceId: `member:${memberId}`,
      effectiveAt: new Date().toISOString(),
      amount,
      memberId,
    }),
  });
}

/** 회원 예치금 계정과 잔액. 계정이 아직 없으면(원장 기능 전 가입, 아직 안 씀) null */
export function getMemberAccount(memberId: number): Promise<LedgerAccount | null> {
  return call<LedgerAccount>(`/api/v1/ledger/accounts/members/${memberId}`).catch((e: unknown) => {
    if (e instanceof BackendError && e.status === 404) return null;
    throw e;
  });
}

/** 계정과 잔액, 계정별 원장(최신 분개부터 size 건, size 는 최대 100) */
export async function getAccountLedger(accountId: number, size: number): Promise<AccountLedger> {
  const [account, entries] = await Promise.all([
    call<LedgerAccount>(`/api/v1/ledger/accounts/${accountId}`),
    call<Page<AccountEntry>>(`/api/v1/ledger/accounts/${accountId}/entries?page=0&size=${size}`),
  ]);
  return { account, entries };
}
