"use server";

import { refresh } from "next/cache";
import { BackendError, joinMember } from "@/lib/backend";
import type { ActionState } from "@/lib/types";

// 로컬 개발용 보드. 인증은 없고, 검증은 backend 가 한다. 여기서는 입력만 확인한다.

function text(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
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
