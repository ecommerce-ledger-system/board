"use client";

import { useActionState, useEffect, useRef } from "react";
import { addMember } from "@/app/actions";
import type { ActionState } from "@/lib/types";

const INITIAL: ActionState = { ok: false, message: null, seq: 0 };

/** 성공하면 onDone 을 부른다 (모달 닫기). */
function useFormAction(
  action: (prev: ActionState, form: FormData) => Promise<ActionState>,
  onDone: (message: string) => void,
) {
  const [state, formAction, pending] = useActionState(action, INITIAL);
  const handled = useRef(0); // 같은 결과(seq)로 onDone 을 두 번 부르지 않는다
  useEffect(() => {
    if (state.ok && state.message && handled.current !== state.seq) {
      handled.current = state.seq;
      onDone(state.message);
    }
  }, [state, onDone]);
  return { state, formAction, pending };
}

function Field({ label, htmlFor, children, hint }: { label: string; htmlFor: string; children: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-bold">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs font-semibold text-nb-ink/70">{hint}</p>}
    </div>
  );
}

function Submit({ pending, color, children }: { pending: boolean; color: string; children: React.ReactNode }) {
  return (
    <button type="submit" disabled={pending} className={`nb-press mt-2 w-full px-4 py-2.5 font-display text-lg ${color}`}>
      {pending ? "처리 중…" : children}
    </button>
  );
}

function ErrorMessage({ state }: { state: ActionState }) {
  if (state.ok || !state.message) return null;
  return (
    <p role="alert" className="border-[3px] border-nb-ink bg-nb-red px-3 py-2 text-sm font-bold">
      {state.message}
    </p>
  );
}

// ── member ─────────────────────────────────────────────

export function MemberForm({ onDone }: { onDone: (message: string) => void }) {
  const { state, formAction, pending } = useFormAction(addMember, onDone);
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <Field label="이메일" htmlFor="m-email">
        <input id="m-email" name="email" type="email" required data-autofocus className="nb-field" placeholder="user@example.com" />
      </Field>
      <ErrorMessage state={state} />
      <Submit pending={pending} color="bg-nb-yellow">
        회원 가입
      </Submit>
    </form>
  );
}
