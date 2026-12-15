/** "2026-12-11T00:44:14.123456" (LocalDateTime) → "12-11 00:44". 시간대 변환을 하지 않아 서버·클라이언트 결과가 같다. */
export function shortTime(value: string): string {
  const m = /^\d{4}-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  return m ? `${m[1]}-${m[2]} ${m[3]}:${m[4]}` : value;
}

export function won(n: number): string {
  return `${n.toLocaleString("ko-KR")}원`;
}

const KST_PARTS = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

/**
 * Instant("…Z") → 한국 시간 "2026-12-01 00:00:00 KST". 회계 기간은 한국 시간 기준 한 달이라 기간 화면은 이것으로 보여준다.
 * 시간대가 고정이라 서버·클라이언트 결과가 같다. 읽을 수 없으면 그대로 돌려준다.
 */
export function kstTime(value: string, withSeconds = true): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const p = Object.fromEntries(KST_PARTS.formatToParts(date).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}${withSeconds ? `:${p.second}` : ""} KST`;
}

/** Instant → 그 시각이 속한 회계 기간 (한국 시간 기준 "2026-11") */
export function kstMonth(value: string): string | null {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const p = Object.fromEntries(KST_PARTS.formatToParts(date).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}`;
}

/** Instant → 한국 시간 날짜 "2026-12-15" (date 입력칸 기본값용) */
export function kstDate(value: Date): string {
  const p = Object.fromEntries(KST_PARTS.formatToParts(value).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
