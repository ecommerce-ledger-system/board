// backend(api.ledger.com) 응답 모델 (MemberWebResponse, PageWebResponse)

export type Member = {
  id: number;
  email: string;
  createdAt: string;
  updatedAt: string;
};

export type Page<T> = {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
};

export type BoardData = {
  members: Page<Member>;
};

/** Server Action 결과 (useActionState 상태) */
export type ActionState = { ok: boolean; message: string | null; seq: number };
