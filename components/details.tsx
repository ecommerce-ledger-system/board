import type { Member } from "@/lib/types";

// 카드 클릭 시 상세 모달 본문. 보드가 이미 받은 데이터만으로 그린다.
// 예치금·구매/판매 주문은 backend 에 원장·주문 API 가 생기면 옮긴다.

/** "2026-12-11T01:18:22.123456" 또는 "...Z" → "2026-12-11 01:18:22" (서버 시각 그대로, 모두 UTC) */
function fullTime(value: string): string {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})/.exec(value);
  return m ? `${m[1]} ${m[2]}` : value;
}

function Rows({ children }: { children: React.ReactNode }) {
  return <dl className="grid grid-cols-[7.5rem_1fr] border-[3px] border-nb-ink text-sm">{children}</dl>;
}

function Row({ label, children, mono }: { label: string; children: React.ReactNode; mono?: boolean }) {
  return (
    <>
      <dt className="border-b-2 border-nb-ink bg-nb-bg px-3 py-2 font-bold [&:nth-last-child(2)]:border-b-0">
        {label}
      </dt>
      <dd
        className={`min-w-0 border-b-2 border-l-[3px] border-nb-ink px-3 py-2 font-semibold break-all last:border-b-0 ${mono ? "font-mono" : ""}`}
      >
        {children}
      </dd>
    </>
  );
}

export function MemberDetail({ member }: { member: Member }) {
  return (
    <Rows>
      <Row label="id" mono>
        {member.id}
      </Row>
      <Row label="email">{member.email}</Row>
      <Row label="created_at" mono>
        {fullTime(member.createdAt)}
      </Row>
      <Row label="updated_at" mono>
        {fullTime(member.updatedAt)}
      </Row>
    </Rows>
  );
}
