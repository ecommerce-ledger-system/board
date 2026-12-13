"use client";

import { useCallback, useEffect, useState } from "react";
import type { BoardData } from "@/lib/types";
import { MemberCard } from "./cards";
import { MemberDetail } from "./details";
import { MemberForm } from "./forms";
import { Modal } from "./Modal";

type ColumnKey = "member" | "orders" | "order_histories" | "ledger_transactions" | "ledger_entries";
type AddableKey = "member";

/** 상세 모달에 띄울 카드 */
type Detail = { kind: "member"; id: number };

/**
 * 칸 구성은 ledger-system dashboard 와 같다. 지금은 member 칸만 backend 에 연결돼 있고,
 * live 가 없는 칸은 자리만 잡아 둔다 (backend 에 API 가 생기면 옮긴다).
 */
const COLUMNS: { key: ColumnKey; color: string; live: boolean; add?: { modalTitle: string; label: string } }[] = [
  { key: "member", color: "bg-nb-yellow", live: true, add: { modalTitle: "회원 추가", label: "회원 추가" } },
  { key: "orders", color: "bg-nb-pink", live: false },
  { key: "order_histories", color: "bg-nb-blue", live: false },
  { key: "ledger_transactions", color: "bg-nb-violet", live: false },
  { key: "ledger_entries", color: "bg-nb-orange", live: false },
];

export function KanbanBoard({ data }: { data: BoardData }) {
  const [modal, setModal] = useState<AddableKey | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const closeDetail = useCallback(() => setDetail(null), []);

  const close = useCallback(() => setModal(null), []);
  const onDone = useCallback((message: string) => {
    setModal(null);
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  const total: Record<ColumnKey, number> = {
    member: data.members.totalElements,
    orders: 0,
    order_histories: 0,
    ledger_transactions: 0,
    ledger_entries: 0,
  };

  const body: Record<ColumnKey, React.ReactNode[]> = {
    member: data.members.content.map((m) => (
      <MemberCard key={m.id} member={m} onOpen={() => setDetail({ kind: "member", id: m.id })} />
    )),
    orders: [],
    order_histories: [],
    ledger_transactions: [],
    ledger_entries: [],
  };

  const current = COLUMNS.find((c) => c.key === modal);
  const member = detail ? data.members.content.find((m) => m.id === detail.id) : undefined;

  return (
    <>
      <div className="grid items-start gap-6 md:grid-cols-[repeat(5,minmax(14rem,1fr))] md:overflow-x-auto md:pr-2 md:pb-2">
        {COLUMNS.map((c) => {
          const shown = body[c.key].length;
          return (
            <section
              key={c.key}
              aria-labelledby={`col-${c.key}`}
              className="nb-box flex max-h-[calc(100vh-14rem)] min-h-64 flex-col bg-nb-paper"
            >
              <header className={`flex items-center gap-2 border-b-[3px] border-nb-ink px-4 py-3 ${c.color}`}>
                <h2 id={`col-${c.key}`} title={c.key} className="min-w-0 truncate font-display text-lg">
                  {c.key}
                </h2>
                {c.add ? (
                  <button
                    type="button"
                    onClick={() => setModal(c.key as AddableKey)}
                    aria-label={c.add.label}
                    title={c.add.label}
                    className="nb-press grid h-7 w-7 place-items-center bg-nb-paper text-xl leading-none font-bold"
                  >
                    +
                  </button>
                ) : (
                  <span
                    title="아직 backend 에 API 가 없어요"
                    className="border-2 border-nb-ink bg-nb-paper px-1.5 text-[11px] font-bold whitespace-nowrap"
                  >
                    준비 중
                  </span>
                )}
                <span
                  className="ml-auto border-2 border-nb-ink bg-nb-paper px-2 font-mono text-sm font-bold"
                  aria-label={`${total[c.key]}건`}
                >
                  {c.live ? total[c.key] : "–"}
                </span>
              </header>
              <div className="flex-1 overflow-y-auto p-4">
                {!c.live ? (
                  <p className="border-[3px] border-dashed border-nb-ink/50 p-6 text-center text-sm font-bold text-nb-ink/60">
                    아직 옮기지 않았어요. backend 에 API 가 생기면 연결돼요.
                  </p>
                ) : shown === 0 ? (
                  <p className="border-[3px] border-dashed border-nb-ink/50 p-6 text-center text-sm font-bold text-nb-ink/60">
                    아직 없어요. + 로 추가하세요.
                  </p>
                ) : (
                  <ul className="flex flex-col gap-3">{body[c.key]}</ul>
                )}
                {total[c.key] > shown && (
                  <p className="mt-3 text-center font-mono text-xs text-nb-ink/60">최근 {shown}건만 표시</p>
                )}
              </div>
            </section>
          );
        })}
      </div>

      <Modal open={modal !== null} onClose={close} title={current?.add?.modalTitle ?? ""} color={current?.color ?? ""}>
        {modal === "member" && <MemberForm onDone={onDone} />}
      </Modal>

      <Modal
        key={detail ? `${detail.kind}-${detail.id}` : "none"}
        open={member !== undefined}
        onClose={closeDetail}
        title={member ? `회원 #${member.id}` : ""}
        color="bg-nb-yellow"
      >
        {member && <MemberDetail member={member} />}
      </Modal>

      <div aria-live="polite" className="pointer-events-none fixed right-4 bottom-4 z-50">
        {toast && <p className="nb-box bg-nb-lime px-4 py-3 font-bold">{toast}</p>}
      </div>
    </>
  );
}
