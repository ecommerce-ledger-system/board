// backend(api.ledger.com) 응답 모델
// (MemberWebResponse, OrderWebResponse, OrderHistoryWebResponse, PageWebResponse)

export type Member = {
  id: number;
  email: string;
  createdAt: string;
  updatedAt: string;
};

export type PayMethod = "CARD" | "BANK_TRANSFER" | "MOBILE";

export type OrderStatus =
  | "CREATED"
  | "PAID"
  | "PREPARING"
  | "SHIPPING"
  | "DELIVERED"
  | "CONFIRMED"
  | "CANCELLED"
  | "RETURN_REQUESTED"
  | "RETURNED";

export type Order = {
  no: number;
  buyerId: number;
  sellerId: number;
  payMethod: PayMethod;
  /** 수수료를 뺀 금액 (판매자 정산금) */
  amount: number;
  fee: number;
  /** 저장 금액 = 예치금 + 결제 총액 = amount + fee */
  totalAmount: number;
  /** 예치금 사용 금액 (backend 는 저장만 한다) */
  depositAmount: number;
  /** 결제 총액: 결제수단으로 낼 금액 = totalAmount - depositAmount */
  paymentAmount: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
};

export type OrderHistory = {
  id: number;
  orderNo: number;
  /** 생성 이력은 null */
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  changedBy: number;
  reason: string | null;
  createdAt: string;
};

export type Page<T> = {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
};

export type BoardData = {
  members: Page<Member>;
  /** 주문 API 를 부를 수 없으면 null (나머지 칸은 그대로 보여준다) */
  orders: Page<Order> | null;
  histories: Page<OrderHistory> | null;
};

/** Server Action 결과 (useActionState 상태) */
export type ActionState = { ok: boolean; message: string | null; seq: number };
