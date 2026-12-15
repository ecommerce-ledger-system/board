"use client";

import { useState } from "react";
import { AdjustingEntries, FinancialStatements } from "./Closing";
import { DemoData } from "./DemoData";
import { HowTo } from "./HowTo";
import { PeriodClosing } from "./Periods";
import { Settlements } from "./Settlement";
import { Modal } from "./Modal";

type Panel = "howto" | "demo" | "settle" | "adjust" | "statements" | "period";

const BUTTONS: { panel: Panel; label: string; title: string; color: string }[] = [
  { panel: "howto", label: "How to", title: "How to · 보드 사용법", color: "bg-nb-paper" },
  { panel: "demo", label: "데모 데이터", title: "데모 데이터", color: "bg-nb-gray" },
  { panel: "settle", label: "PG 정산 입금", title: "PG 정산 입금", color: "bg-nb-pink" },
  { panel: "adjust", label: "결산 정리 분개", title: "결산 정리 분개", color: "bg-nb-yellow" },
  { panel: "statements", label: "재무제표 작성", title: "재무제표", color: "bg-nb-violet" },
  { panel: "period", label: "기간 마감", title: "기간 시산표 · 기간 마감", color: "bg-nb-orange" },
];

/**
 * 보드 제목 오른쪽 버튼: How to(사용법), 데모 데이터(생성·초기화), PG 정산 입금과 결산 버튼(결산 정리 분개 → 재무제표 → 기간 마감).
 * 결산은 모두 달 단위다. 수정 전·후 시산표는 기간 마감 패널의 기간 시산표(수정 전·수정 후 열)에서 본다.
 * 모달은 열 때마다 본문을 새로 그리므로 매번 최신 잔액을 불러온다.
 */
export function ClosingToolbar() {
  const [open, setOpen] = useState<Panel | null>(null);
  const current = BUTTONS.find((b) => b.panel === open);
  return (
    <div className="flex flex-wrap gap-2">
      {BUTTONS.map((b) => (
        <button key={b.panel} type="button" onClick={() => setOpen(b.panel)} className={`nb-press px-4 py-2 font-bold ${b.color}`}>
          {b.label}
        </button>
      ))}
      <Modal
        open={open !== null}
        onClose={() => setOpen(null)}
        title={current?.title ?? ""}
        color={current?.color ?? "bg-nb-lime"}
        wide
      >
        {open === "howto" && <HowTo />}
        {open === "demo" && <DemoData />}
        {open === "settle" && <Settlements />}
        {open === "adjust" && <AdjustingEntries />}
        {open === "statements" && <FinancialStatements />}
        {open === "period" && <PeriodClosing />}
      </Modal>
    </div>
  );
}
