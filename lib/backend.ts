import "server-only";
import type { BoardData, Member, Page } from "./types";

// 모든 호출은 backend(api.ledger.com)로 간다. 브라우저는 backend 를 직접 부르지 않는다. 인증은 없다.
const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8080";

export class BackendError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { headers, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(`${BACKEND_URL}${path}`, {
      ...rest,
      cache: "no-store",
      headers: { "Content-Type": "application/json", ...headers },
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
  const members = await call<Page<Member>>("/api/v1/members?page=0&size=100");
  return { members };
}

export function joinMember(email: string) {
  return call<{ id: number }>("/api/v1/members/join", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}
