"use client";

import { useCallback, useEffect, useState } from "react";
import type { BoardData } from "@/lib/types";
import { HistoryCard, MemberCard, OrderCard } from "./cards";
import { HistoryDetail, MemberDetail, OrderDetail } from "./details";
import { HistoryForm, MemberForm, OrderForm } from "./forms";
import { Modal } from "./Modal";

type ColumnKey = "member" | "orders" | "order_histories" | "ledger_transactions" | "ledger_entries";
type AddableKey = "member" | "orders" | "order_histories";

/** 상세 모달에 띄울 카드 */
type Detail = { kind: "member"; id: number } | { kind: "order"; no: number } | { kind: "history"; id: number };

/**
 * 칸 구성은 ledger-system dashboard 와 같다. member·orders·order_histories 는 backend 에 연결돼 있고,
 * live 가 없는 칸(원장)은 자리만 잡아 둔다 (backend 에 API 가 생기면 옮긴다).
 */
const COLUMNS: { key: ColumnKey; color: string; live: boolean; add?: { modalTitle: string; label: string } }[] = [
  { key: "member", color: "bg-nb-yellow", live: true, add: { modalTitle: "회원 추가", label: "회원 추가" } },
  { key: "orders", color: "bg-nb-pink", live: true, add: { modalTitle: "주문 추가", label: "주문 추가" } },
  {
    key: "order_histories",
    color: "bg-nb-blue",
    live: true,
    add: { modalTitle: "주문 상태 변경", label: "주문 상태 변경 (이력 추가)" },
  },
  { key: "ledger_transactions", color: "bg-nb-violet", live: false },
  { key: "ledger_entries", color: "bg-nb-orange", live: false },
];

export function KanbanBoard({ data }: { data: BoardData }) {
  const [modal, setModal] = useState<AddableKey | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const closeDetail = useCallback(() => setDetail(null), []);
  const openOrder = (no: number) => setDetail({ kind: "order", no });
  const openHistory = (id: number) => setDetail({ kind: "history", id });

  const orders = data.orders?.content ?? [];
  const histories = data.histories?.content ?? [];
  const emailById = new Map(data.members.content.map((m) => [m.id, m.email]));
  const emailOf = (id: number) => emailById.get(id) ?? `#${id}`;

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

  /** 주문 API 를 부를 수 없는 칸 */
  const down: Record<ColumnKey, boolean> = {
    member: false,
    orders: data.orders === null,
    order_histories: data.histories === null,
    ledger_transactions: false,
    ledger_entries: false,
  };

  const total: Record<ColumnKey, number> = {
    member: data.members.totalElements,
    orders: data.orders?.totalElements ?? 0,
    order_histories: data.histories?.totalElements ?? 0,
    ledger_transactions: 0,
    ledger_entries: 0,
  };

  const body: Record<ColumnKey, React.ReactNode[]> = {
    member: data.members.content.map((m) => (
      <MemberCard key={m.id} member={m} onOpen={() => setDetail({ kind: "member", id: m.id })} />
    )),
    orders: orders.map((o) => <OrderCard key={o.no} order={o} emailOf={emailOf} onOpen={() => openOrder(o.no)} />),
    order_histories: histories.map((h) => (
      <HistoryCard key={h.id} history={h} emailOf={emailOf} onOpen={() => openHistory(h.id)} />
    )),
    ledger_transactions: [],
    ledger_entries: [],
  };

  const current = COLUMNS.find((c) => c.key === modal);

  return (
    <>
      <div className="grid items-start gap-6 md:grid-cols-[repeat(5,minmax(14rem,1fr))] md:overflow-x-auto md:pr-2 md:pb-2">
        {COLUMNS.map((c) => {
          const shown = body[c.key].length;
          const canAdd = c.add && !down[c.key];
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
                {canAdd ? (
                  <button
                    type="button"
                    onClick={() => setModal(c.key as AddableKey)}
                    aria-label={c.add!.label}
                    title={c.add!.label}
                    className="nb-press grid h-7 w-7 place-items-center bg-nb-paper text-xl leading-none font-bold"
                  >
                    +
                  </button>
                ) : (
                  !c.live && (
                    <span
                      title="아직 backend 에 API 가 없어요"
                      className="border-2 border-nb-ink bg-nb-paper px-1.5 text-[11px] font-bold whitespace-nowrap"
                    >
                      준비 중
                    </span>
                  )
                )}
                <span
                  className="ml-auto border-2 border-nb-ink bg-nb-paper px-2 font-mono text-sm font-bold"
                  aria-label={`${total[c.key]}건`}
                >
                  {c.live && !down[c.key] ? total[c.key] : "–"}
                </span>
              </header>
              <div className="flex-1 overflow-y-auto p-4">
                {!c.live ? (
                  <p className="border-[3px] border-dashed border-nb-ink/50 p-6 text-center text-sm font-bold text-nb-ink/60">
                    아직 옮기지 않았어요. backend 에 API 가 생기면 연결돼요.
                  </p>
                ) : down[c.key] ? (
                  <p role="alert" className="border-[3px] border-nb-ink bg-nb-red p-4 text-sm font-bold">
                    backend 의 주문 API 를 부를 수 없어요. 주문 API 가 들어간 backend 를 띄웠는지 확인하세요.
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
        {modal === "orders" && <OrderForm members={data.members.content} onDone={onDone} />}
        {modal === "order_histories" && <HistoryForm orders={orders} emailOf={emailOf} onDone={onDone} />}
      </Modal>

      <DetailModal
        detail={detail}
        data={data}
        emailOf={emailOf}
        onClose={closeDetail}
        onOpenOrder={openOrder}
        onOpenHistory={openHistory}
        onToast={setToast}
      />

      <div aria-live="polite" className="pointer-events-none fixed right-4 bottom-4 z-50">
        {toast && <p className="nb-box bg-nb-lime px-4 py-3 font-bold">{toast}</p>}
      </div>
    </>
  );
}

function DetailModal({
  detail,
  data,
  emailOf,
  onClose,
  onOpenOrder,
  onOpenHistory,
  onToast,
}: {
  detail: Detail | null;
  data: BoardData;
  emailOf: (id: number) => string;
  onClose: () => void;
  onOpenOrder: (no: number) => void;
  onOpenHistory: (id: number) => void;
  onToast: (message: string) => void;
}) {
  const orders = data.orders?.content ?? [];
  const histories = data.histories?.content ?? [];
  let title = "";
  let color = "";
  let content: React.ReactNode = null;

  if (detail?.kind === "member") {
    const member = data.members.content.find((m) => m.id === detail.id);
    if (member) {
      title = `회원 #${member.id}`;
      color = "bg-nb-yellow";
      content = <MemberDetail member={member} orders={data.orders?.content ?? null} onOpenOrder={onOpenOrder} />;
    }
  } else if (detail?.kind === "order") {
    const order = orders.find((o) => o.no === detail.no);
    if (order) {
      title = `주문 #${order.no}`;
      color = "bg-nb-pink";
      content = (
        <OrderDetail
          order={order}
          histories={histories}
          emailOf={emailOf}
          onStatusChanged={onToast}
          onOpenHistory={onOpenHistory}
        />
      );
    }
  } else if (detail?.kind === "history") {
    const history = histories.find((h) => h.id === detail.id);
    if (history) {
      title = `주문 이력 #${history.id}`;
      color = "bg-nb-blue";
      content = (
        <HistoryDetail
          history={history}
          order={orders.find((o) => o.no === history.orderNo)}
          emailOf={emailOf}
          onOpenOrder={onOpenOrder}
        />
      );
    }
  }

  return (
    // 대상이 바뀌면 key 로 모달을 새로 만든다: 이전 모달은 닫히고 새 모달이 맨 위에서 열린다
    <Modal
      key={detail ? `${detail.kind}-${"id" in detail ? detail.id : detail.no}` : "none"}
      open={content !== null}
      onClose={onClose}
      title={title}
      color={color}
    >
      {content}
    </Modal>
  );
}
