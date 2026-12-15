"use client";

import { useEffect, useState } from "react";
import { loadSettlements } from "@/app/actions";
import { SETTLEMENT_METHODS, settlementOf } from "@/lib/ledger-labels";
import type { LedgerTransaction } from "@/lib/types";
import { kstTime, won } from "./format";
import { ReverseButton, SettlementForm } from "./forms";

type Load =
  | { state: "loading" }
  | { state: "error"; message: string }
  | {
      state: "done";
      settlements: LedgerTransaction[];
      reversedBy: Record<number, number>;
      receivables: Record<string, number>;
    };

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p className="border-[3px] border-dashed border-nb-ink/50 p-3 text-sm font-semibold text-nb-ink/60">{children}</p>
  );
}

/** 분개 중 계정 코드의 금액 */
function amountAt(tx: LedgerTransaction, code: string): number {
  return tx.entries.filter((e) => e.accountCode === code).reduce((s, e) => s + e.amount, 0);
}

/**
 * PG 정산 입금: 결제수단별 미수금 잔액, 기록 폼, 최근 정산 입금 (결제수단별 최신 20건씩).
 * 카드·계좌이체·휴대폰 결제는 결제완료 때 미수금으로 잡히고, PG 가 보낸 돈이 들어오면 여기서 미수금을 지운다.
 */
export function Settlements() {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [version, setVersion] = useState(0); // 기록하면 다시 불러온다
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    loadSettlements().then((r) => {
      if (alive) setLoad(r.ok ? { state: "done", ...r } : { state: "error", message: r.message });
    });
    return () => {
      alive = false;
    };
  }, [version]);
  const reload = (message: string) => {
    setNotice(message);
    setVersion((v) => v + 1);
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm font-semibold">
        PG 가 결제 대금에서 수수료를 떼고 보낸 돈이 실제로 들어왔을 때 기록해요. 결제수단 미수금이 정산 대상 금액만큼 줄고, 보통예금에
        실입금액, 지급수수료에 수수료가 잡혀요.
      </p>
      {load.state === "done" && (
        <p className="border-[3px] border-nb-ink bg-nb-bg px-3 py-2 text-sm font-semibold">
          {SETTLEMENT_METHODS.map((m, i) => (
            <span key={m.value}>
              {i > 0 && " · "}
              {m.receivable} <span className="font-mono font-bold">{won(load.receivables[m.value] ?? 0)}</span>
            </span>
          ))}
        </p>
      )}
      <section aria-labelledby="settle-form" className="border-[3px] border-nb-ink bg-nb-bg p-4">
        <h3 id="settle-form" className="mb-3 text-sm font-bold">
          정산 입금 기록
        </h3>
        {notice && (
          <p role="status" className="mb-3 border-[3px] border-nb-ink bg-nb-lime px-3 py-2 text-sm font-bold">
            {notice}
          </p>
        )}
        <SettlementForm receivables={load.state === "done" ? load.receivables : null} onDone={reload} />
      </section>

      <h3 className="text-sm font-bold">최근 정산 입금 {load.state === "done" ? `(${load.settlements.length})` : ""}</h3>
      {load.state === "loading" && <p className="text-sm font-semibold">불러오는 중…</p>}
      {load.state === "error" && <Notice>불러오지 못했어요. {load.message}</Notice>}
      {load.state === "done" &&
        (load.settlements.length === 0 ? (
          <Notice>아직 기록한 정산 입금이 없어요.</Notice>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-[3px] border-nb-ink text-sm [&_td]:px-2 [&_th]:px-2 [&_th]:whitespace-nowrap">
              <thead className="bg-nb-bg">
                <tr className="border-b-[3px] border-nb-ink text-left">
                  <th scope="col" className="py-2">입금 시각</th>
                  <th scope="col" className="py-2">결제수단 · 결제일</th>
                  <th scope="col" className="py-2 text-right">정산 대상</th>
                  <th scope="col" className="py-2 text-right">수수료</th>
                  <th scope="col" className="py-2 text-right">실입금</th>
                  <th scope="col" className="py-2 text-right">역분개</th>
                </tr>
              </thead>
              <tbody>
                {load.settlements.map((t) => {
                  const ref = settlementOf(t.referenceId);
                  const method = SETTLEMENT_METHODS.find((m) => m.value === ref?.method);
                  const target = method ? amountAt(t, method.code) : 0;
                  const fee = amountAt(t, "5100");
                  const reversedBy = load.reversedBy[t.transactionId];
                  return (
                    <tr key={t.transactionId} className={`border-b-2 border-nb-ink ${reversedBy ? "text-nb-ink/50" : ""}`}>
                      <td className="py-1.5 font-mono text-xs whitespace-nowrap">{kstTime(t.effectiveAt, false)}</td>
                      <td className="py-1.5 font-semibold whitespace-nowrap">
                        {method?.label ?? t.eventType} {ref?.paidOn ?? t.referenceId}
                        <span className="ml-1 font-mono text-xs text-nb-ink/60">#{t.transactionId}</span>
                      </td>
                      <td className="py-1.5 text-right font-mono whitespace-nowrap">{won(target)}</td>
                      <td className="py-1.5 text-right font-mono whitespace-nowrap">{won(fee)}</td>
                      <td className="py-1.5 text-right font-mono whitespace-nowrap">{won(amountAt(t, "1100"))}</td>
                      <td className="py-1.5 text-right">
                        {reversedBy ? (
                          <span className="font-mono text-xs">#{reversedBy} 로 되돌림</span>
                        ) : (
                          <ReverseButton transactionId={t.transactionId} onDone={reload} />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ))}
    </div>
  );
}
