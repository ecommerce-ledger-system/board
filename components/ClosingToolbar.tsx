// 결산 버튼 4개. 디자인만 옮겼고, 원장 API 가 backend 에 생기기 전까지는 비활성이다.
const BUTTONS: { label: string; color: string }[] = [
  { label: "시산표 작성", color: "bg-nb-lime" },
  { label: "결산 정리 분개", color: "bg-nb-yellow" },
  { label: "수정 후 시산표 작성", color: "bg-nb-blue" },
  { label: "재무제표 작성", color: "bg-nb-violet" },
];

export function ClosingToolbar() {
  return (
    <div className="flex flex-wrap gap-2">
      {BUTTONS.map((b) => (
        <button
          key={b.label}
          type="button"
          disabled
          title="아직 backend 에 원장 API 가 없어요"
          className={`nb-press px-4 py-2 font-bold ${b.color}`}
        >
          {b.label}
        </button>
      ))}
    </div>
  );
}
