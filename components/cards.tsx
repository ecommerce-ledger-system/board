import type { Member } from "@/lib/types";
import { shortTime } from "./format";

function Card({
  children,
  accent,
  label,
  onOpen,
}: {
  children: React.ReactNode;
  accent: string;
  label: string;
  onOpen: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        aria-haspopup="dialog"
        aria-label={`${label} 상세 보기`}
        className="nb-press relative block w-full cursor-pointer bg-nb-paper p-3 text-left focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-nb-ink"
      >
        <span aria-hidden className={`absolute top-0 left-0 h-full w-1.5 border-r-2 border-nb-ink ${accent}`} />
        <div className="pl-3">{children}</div>
      </button>
    </li>
  );
}

function Id({ children }: { children: React.ReactNode }) {
  return <span className="font-mono text-sm font-bold">{children}</span>;
}

export function MemberCard({ member, onOpen }: { member: Member; onOpen: () => void }) {
  return (
    <Card accent="bg-nb-yellow" label={`회원 #${member.id}`} onOpen={onOpen}>
      <div className="flex items-center justify-between gap-2">
        <Id>#{member.id}</Id>
      </div>
      <p className="mt-1 truncate font-bold" title={member.email}>
        {member.email}
      </p>
      <p className="mt-1 font-mono text-xs text-nb-ink/60">가입 {shortTime(member.createdAt)}</p>
    </Card>
  );
}
