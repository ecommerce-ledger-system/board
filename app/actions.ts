"use server";

import { refresh } from "next/cache";
import {
  BackendError,
  changeOrderStatus,
  chargeDeposit,
  createOrder,
  closePeriod,
  deleteAllData,
  generateDemoData,
  getAccountLedger,
  getClosedPeriods,
  getFirstTransaction,
  getPeriodTrialBalance,
  reopenPeriod,
  getAdjustingEntries,
  getReversals,
  getMemberAccount,
  getOrderTransactions,
  getSettlements,
  postSettlement,
  getAccountBalances,
  joinMember,
  postAdjustingEntry,
  reverseTransaction,
} from "@/lib/backend";
import { kstMonth, nextMonth } from "@/components/format";
import { ADJUSTMENT_TYPES, eventLabel, SETTLEMENT_METHODS } from "@/lib/ledger-labels";
import { STATUS_LABEL } from "@/lib/order-rules";
import type {
  AccountingPeriod,
  AccountLedger,
  ActionState,
  DemoDataResult,
  LedgerAccount,
  LedgerTransaction,
  OrderStatus,
  PeriodTrialBalance,
} from "@/lib/types";

// 로컬 개발용 보드. 인증은 없고, 검증과 구매자/판매자 규칙은 backend 가 판단한다. 여기서는 입력만 확인한다.

function text(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

function positiveInt(form: FormData, key: string): number | null {
  const n = Number(text(form, key));
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

/** 빈 칸은 0 */
function nonNegativeInt(form: FormData, key: string): number | null {
  const raw = text(form, key);
  if (raw === "") return 0;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n >= 0 ? n : null;
}

function fail(prev: ActionState, message: string): ActionState {
  return { ok: false, message, seq: prev.seq + 1 };
}

function done(prev: ActionState, message: string): ActionState {
  refresh(); // 보드 데이터를 다시 그린다
  return { ok: true, message, seq: prev.seq + 1 };
}

function errorMessage(e: unknown): string {
  if (e instanceof BackendError) return e.message;
  return "알 수 없는 오류가 발생했습니다.";
}

export async function addMember(prev: ActionState, form: FormData): Promise<ActionState> {
  const email = text(form, "email");
  if (!email.includes("@")) return fail(prev, "이메일 형식이 올바르지 않습니다.");
  try {
    const { id } = await joinMember(email);
    return done(prev, `회원 #${id} 가입 완료`);
  } catch (e) {
    return fail(prev, errorMessage(e));
  }
}

export async function addOrder(prev: ActionState, form: FormData): Promise<ActionState> {
  const buyerId = positiveInt(form, "buyerId");
  const sellerId = positiveInt(form, "sellerId");
  const totalAmount = nonNegativeInt(form, "totalAmount");
  const payMethod = text(form, "payMethod");
  const depositAmount = nonNegativeInt(form, "depositAmount");
  if (!buyerId) return fail(prev, "구매자를 선택하세요.");
  if (!sellerId) return fail(prev, "판매자를 선택하세요.");
  if (totalAmount === null || depositAmount === null) return fail(prev, "결제 금액과 예치금은 0원 이상이어야 합니다.");
  if (totalAmount + depositAmount < 1) return fail(prev, "예치금 + 결제 금액은 1원 이상이어야 합니다.");
  try {
    const order = await createOrder(buyerId, { sellerId, payMethod, totalAmount, depositAmount });
    const deposit = order.depositAmount ? `, 예치금 ${order.depositAmount.toLocaleString()}원` : "";
    return done(prev, `주문 #${order.orderNo} 생성 (수수료 ${order.fee.toLocaleString()}원${deposit})`);
  } catch (e) {
    return fail(prev, errorMessage(e));
  }
}

/** 주문 상태 변경 = 변경 이력 한 줄 추가 */
/** 회원 예치금 충전: backend 원장에 DEPOSIT_CHARGED 를 기록한다 */
export async function chargeMemberDeposit(prev: ActionState, form: FormData): Promise<ActionState> {
  const memberId = positiveInt(form, "memberId");
  const amount = positiveInt(form, "amount");
  const requestId = text(form, "requestId");
  if (!memberId) return fail(prev, "회원 id 가 올바르지 않습니다.");
  if (!amount) return fail(prev, "충전 금액은 1원 이상이어야 합니다.");
  if (!/^[0-9a-f-]{36}$/.test(requestId)) return fail(prev, "요청 id 가 올바르지 않습니다. 모달을 다시 열어 주세요.");
  try {
    await chargeDeposit(memberId, amount, requestId);
    return done(prev, `예치금 ${amount.toLocaleString()}원 충전`);
  } catch (e) {
    return fail(prev, errorMessage(e));
  }
}

export async function addHistory(prev: ActionState, form: FormData): Promise<ActionState> {
  const orderNo = positiveInt(form, "orderNo");
  const status = text(form, "status");
  const actorId = positiveInt(form, "actorId");
  const reason = text(form, "reason") || null;
  if (!orderNo) return fail(prev, "주문을 선택하세요.");
  if (!status) return fail(prev, "바꿀 상태를 선택하세요.");
  if (!actorId) return fail(prev, "상태를 바꿀 회원을 알 수 없습니다.");
  if (reason && reason.length > 255) return fail(prev, "사유는 255자 이하입니다.");
  try {
    const result = await changeOrderStatus(actorId, orderNo, status, reason);
    return done(prev, `주문 #${result.orderNo} → ${STATUS_LABEL[result.status as OrderStatus] ?? result.status}`);
  } catch (e) {
    return fail(prev, errorMessage(e));
  }
}

/** 계정 모달: 계정·잔액과 최근 분개. 읽기 전용이라 보드를 다시 그리지 않는다. */
export async function loadAccountLedger(
  accountId: number,
): Promise<{ ok: true; data: AccountLedger } | { ok: false; message: string }> {
  if (!Number.isSafeInteger(accountId) || accountId <= 0) return { ok: false, message: "계정 id 가 올바르지 않습니다." };
  try {
    return { ok: true, data: await getAccountLedger(accountId, ACCOUNT_ENTRIES_SIZE) };
  } catch (e) {
    return { ok: false, message: errorMessage(e) };
  }
}

const ACCOUNT_ENTRIES_SIZE = 50;

/** 회원 모달의 예치금: 회원 예치금 계정(없으면 null) */
export async function loadMemberDeposit(
  memberId: number,
): Promise<{ ok: true; account: LedgerAccount | null } | { ok: false; message: string }> {
  if (!Number.isSafeInteger(memberId) || memberId <= 0) return { ok: false, message: "회원 id 가 올바르지 않습니다." };
  try {
    return { ok: true, account: await getMemberAccount(memberId) };
  } catch (e) {
    return { ok: false, message: errorMessage(e) };
  }
}

/**
 * 결산 정리 분개 모달: 기록한 정리 분개, 그 역분개(자동 역분개 포함)와 미수금 잔액 (대손충당금 금액을 정할 때 본다).
 * 역분개는 최근 역분개 100건 안에서 정리 분개를 되돌린 것만 고른다.
 */
export async function loadAdjustments(): Promise<
  | { ok: true; entries: LedgerTransaction[]; reversals: LedgerTransaction[]; receivables: number; allowance: number }
  | { ok: false; message: string }
> {
  try {
    const [entries, reversals, accounts] = await Promise.all([
      getAdjustingEntries(),
      getReversals(),
      getAccountBalances(),
    ]);
    const adjustingIds = new Set(entries.content.map((t) => t.transactionId));
    const balanceOf = (codes: string[]) =>
      accounts.filter((a) => codes.includes(a.accountCode)).reduce((sum, a) => sum + a.balance, 0);
    return {
      ok: true,
      entries: entries.content,
      reversals: reversals.content.filter((t) => t.reversalOf !== null && adjustingIds.has(t.reversalOf)),
      receivables: balanceOf(["1111", "1120", "1130"]),
      allowance: balanceOf(["1119"]),
    };
  } catch (e) {
    return { ok: false, message: errorMessage(e) };
  }
}

/**
 * 결산할 달("2026-11")의 정리 분개 기준 시각. 지난 달은 그 달 마지막 순간(말일 23:59:59.999 한국 시간),
 * 이번 달은 지금이다 (아직 오지 않은 시각으로 기록하지 않게). 이번 달 이후면 null.
 */
function adjustmentEffectiveAt(period: string, now: Date): string | null {
  const current = kstMonth(now.toISOString());
  if (!current || period > current) return null;
  if (period === current) return now.toISOString();
  const [y, m] = period.split("-").map(Number);
  // 다음 달 1일 00:00 한국 시간(= UTC 전날 15:00) 직전
  return new Date(Date.UTC(y, m, 1) - 9 * 60 * 60 * 1000 - 1).toISOString();
}

/** 결산 정리 분개 기록 (backend ADJUSTING_ENTRY) */
export async function recordAdjustment(prev: ActionState, form: FormData): Promise<ActionState> {
  const adjustmentType = text(form, "adjustmentType");
  const amount = positiveInt(form, "amount");
  const memo = text(form, "memo");
  const requestId = text(form, "requestId");
  const autoReverse = form.get("autoReverse") === "on";
  const period = text(form, "period");
  const type = ADJUSTMENT_TYPES.find((t) => t.value === adjustmentType);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) return fail(prev, "결산할 달을 고르세요.");
  if (!type) return fail(prev, "정리 분개 종류를 고르세요.");
  if (!amount) return fail(prev, "금액은 1원 이상이어야 합니다.");
  if (memo.length > 200) return fail(prev, "메모는 200자까지 쓸 수 있어요.");
  if (!/^[0-9a-f-]{36}$/.test(requestId)) return fail(prev, "요청 id 가 올바르지 않습니다. 모달을 다시 열어 주세요.");
  try {
    const now = new Date();
    const effectiveAt = adjustmentEffectiveAt(period, now);
    if (!effectiveAt) return fail(prev, "이번 달 이후로는 정리 분개를 넣을 수 없어요.");
    await postAdjustingEntry(type.value, amount, memo, requestId, autoReverse, effectiveAt);
    return done(
      prev,
      `${period} ${type.label} ${amount.toLocaleString()}원 기록${autoReverse ? ` (${nextMonth(period)}-01 자동 역분개)` : ""}`,
    );
  } catch (e) {
    return fail(prev, errorMessage(e));
  }
}

/**
 * 화면의 datetime-local 값("2026-12-01T00:00")을 한국 시간으로 보고 ISO 시각으로 바꾼다. 빈 칸은 null (backend 가 지금으로 본다).
 * 형식이 틀리면 undefined.
 */
function kstDateTime(form: FormData, key: string): string | null | undefined {
  const raw = text(form, key);
  if (raw === "") return null;
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(:\d{2})?$/.exec(raw);
  return m ? `${m[1]}T${m[2]}${m[3] ?? ":00"}+09:00` : undefined;
}

/** 역분개 (backend REVERSAL). 한 거래는 한 번만 역분개되므로 다시 보내도 안전하다 */
export async function reverseLedgerTransaction(prev: ActionState, form: FormData): Promise<ActionState> {
  const transactionId = positiveInt(form, "transactionId");
  const effectiveAt = kstDateTime(form, "effectiveAt");
  const memo = text(form, "memo");
  if (!transactionId) return fail(prev, "거래 id 가 올바르지 않습니다.");
  if (effectiveAt === undefined) return fail(prev, "기준 시각 형식이 올바르지 않습니다.");
  if (memo.length > 200) return fail(prev, "메모는 200자까지 쓸 수 있어요.");
  try {
    const reversal = await reverseTransaction(transactionId, effectiveAt, memo);
    return done(prev, `거래 #${transactionId} 역분개 → #${reversal.transactionId} (${eventLabel(reversal.eventType)})`);
  } catch (e) {
    return fail(prev, errorMessage(e));
  }
}

/** PG 정산 입금 모달: 최근 정산 입금과 결제수단별 미수금 잔액 */
export async function loadSettlements(): Promise<
  | { ok: true; settlements: LedgerTransaction[]; reversedBy: Record<number, number>; receivables: Record<string, number> }
  | { ok: false; message: string }
> {
  try {
    const [settlements, reversals, accounts] = await Promise.all([getSettlements(), getReversals(), getAccountBalances()]);
    // 정산 입금 id → 그 역분개 id (최근 역분개 100건 안에서)
    const reversedBy = Object.fromEntries(
      reversals.content.filter((r) => r.reversalOf !== null).map((r) => [r.reversalOf as number, r.transactionId]),
    );
    const receivables = Object.fromEntries(
      SETTLEMENT_METHODS.map((m) => [m.value, accounts.find((a) => a.accountCode === m.code)?.balance ?? 0]),
    );
    settlements.sort((a, b) => b.effectiveAt.localeCompare(a.effectiveAt) || b.transactionId - a.transactionId);
    return { ok: true, settlements, reversedBy, receivables };
  } catch (e) {
    return { ok: false, message: errorMessage(e) };
  }
}

/** PG 정산 입금 기록 (backend *_SETTLEMENT_RECEIVED). requestId 가 같으면 한 번만 기록된다 */
export async function recordSettlement(prev: ActionState, form: FormData): Promise<ActionState> {
  const payMethod = text(form, "payMethod");
  const paidOn = text(form, "paidOn");
  const amount = positiveInt(form, "amount");
  const fee = nonNegativeInt(form, "fee");
  const memo = text(form, "memo");
  const requestId = text(form, "requestId");
  const method = SETTLEMENT_METHODS.find((m) => m.value === payMethod);
  if (!method) return fail(prev, "결제수단을 고르세요.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(paidOn)) return fail(prev, "결제일을 고르세요.");
  if (!amount) return fail(prev, "정산 대상 금액은 1원 이상이어야 합니다.");
  if (fee === null) return fail(prev, "수수료는 0원 이상이어야 합니다.");
  if (fee > amount) return fail(prev, "수수료가 정산 대상 금액보다 클 수 없습니다.");
  if (memo.length > 200) return fail(prev, "메모는 200자까지 쓸 수 있어요.");
  if (!/^[0-9a-f-]{36}$/.test(requestId)) return fail(prev, "요청 id 가 올바르지 않습니다. 모달을 다시 열어 주세요.");
  try {
    await postSettlement(method.value, paidOn, amount, fee, memo, requestId);
    return done(prev, `${method.label} 정산 입금 ${(amount - fee).toLocaleString()}원 기록 (수수료 ${fee.toLocaleString()}원)`);
  } catch (e) {
    return fail(prev, errorMessage(e));
  }
}

type Loaded<T> = { ok: true; data: T } | { ok: false; message: string };

const PERIOD = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * 기간 화면: 마감한 기간과, 처음 기록한 거래의 시각(달 목록을 만든다), 지금 시각.
 * 처음 거래는 처음 "기록한" 거래라 effectiveAt 이 가장 이른 거래와 다를 수 있다 (대개 같다).
 */
export async function loadPeriods(): Promise<
  Loaded<{ closed: AccountingPeriod[]; firstEffectiveAt: string | null; now: string }>
> {
  try {
    const [closed, first] = await Promise.all([getClosedPeriods(), getFirstTransaction()]);
    return { ok: true, data: { closed, firstEffectiveAt: first?.effectiveAt ?? null, now: new Date().toISOString() } };
  } catch (e) {
    return { ok: false, message: errorMessage(e) };
  }
}

export async function loadPeriodTrialBalance(period: string): Promise<Loaded<PeriodTrialBalance>> {
  if (!PERIOD.test(period)) return { ok: false, message: "기간 형식이 올바르지 않습니다 (예: 2026-11)." };
  try {
    return { ok: true, data: await getPeriodTrialBalance(period) };
  } catch (e) {
    return { ok: false, message: errorMessage(e) };
  }
}

/** 기간 마감 (마감 분개 기록). 원장 칸에 마감 분개가 생기므로 보드를 다시 그린다 */
export async function closeAccountingPeriod(period: string): Promise<Loaded<PeriodTrialBalance>> {
  if (!PERIOD.test(period)) return { ok: false, message: "기간 형식이 올바르지 않습니다 (예: 2026-11)." };
  try {
    const data = await closePeriod(period);
    refresh();
    return { ok: true, data };
  } catch (e) {
    return { ok: false, message: errorMessage(e) };
  }
}

/** 기간 마감 취소 (가장 최근에 마감한 기간만). 마감 분개의 역분개가 생기므로 보드를 다시 그린다 */
export async function reopenAccountingPeriod(period: string): Promise<Loaded<PeriodTrialBalance>> {
  if (!PERIOD.test(period)) return { ok: false, message: "기간 형식이 올바르지 않습니다 (예: 2026-11)." };
  try {
    const data = await reopenPeriod(period);
    refresh();
    return { ok: true, data };
  } catch (e) {
    return { ok: false, message: errorMessage(e) };
  }
}

/** 데모 API 를 끈 backend(app.demo-data.enabled=false)는 이 경로가 없어 404 다 */
function demoError(e: unknown): string {
  if (e instanceof BackendError && e.status === 404) {
    return "backend 에 데모 데이터 API 가 없어요. app.demo-data.enabled 가 true 인지, 데모 API 가 들어간 backend 인지 확인하세요.";
  }
  return errorMessage(e);
}

/** 데모 데이터 생성 (지난달 1일 ~ 지금). 데이터가 하나라도 있으면 backend 가 409 로 거절한다 */
export async function createDemoData(): Promise<Loaded<DemoDataResult>> {
  try {
    const data = await generateDemoData();
    refresh();
    return { ok: true, data };
  } catch (e) {
    return { ok: false, message: demoError(e) };
  }
}

/** 전체 초기화: 회원·주문·원장·마감 기간을 모두 지운다 (API 로 넣은 데이터 포함) */
export async function resetAllData(): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    await deleteAllData();
    refresh();
    return { ok: true };
  } catch (e) {
    return { ok: false, message: demoError(e) };
  }
}

/**
 * 한 주문의 원장 거래 (최대 100건). 보드는 최근 거래 100건만 불러오므로 주문·이력 상세는 이것으로 본다.
 * 읽기 전용이라 보드를 다시 그리지 않는다.
 */
export async function loadOrderTransactions(orderNo: number): Promise<Loaded<LedgerTransaction[]>> {
  if (!Number.isSafeInteger(orderNo) || orderNo <= 0) return { ok: false, message: "주문 번호가 올바르지 않습니다." };
  try {
    return { ok: true, data: (await getOrderTransactions(orderNo)).content };
  } catch (e) {
    return { ok: false, message: errorMessage(e) };
  }
}
