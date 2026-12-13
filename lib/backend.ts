import "server-only";
import type { BoardData, Member, Order, OrderHistory, Page } from "./types";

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
  return (await res.json()) as T;
}

export async function getBoardData(): Promise<BoardData> {
  // backend 의 size 상한은 100
  const [members, orders, histories] = await Promise.all([
    call<Page<Member>>("/api/v1/members?page=0&size=100"),
    optional(call<Page<Order>>("/api/v1/admin/orders?page=0&size=100")),
    optional(call<Page<OrderHistory>>("/api/v1/admin/orders/histories?page=0&size=100")),
  ]);
  return { members, orders, histories };
}

/**
 * 주문 API 는 backend 에 나중에 들어왔다. 응답은 오는데 실패하면(예: 주문 API 가 없는 backend) 그 칸만 비우고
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
