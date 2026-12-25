import { api } from "../repair/api";

export type AfterSalesType = "REPAIR" | "EXCHANGE" | "RETURN";
export type AfterSalesStatus =
  | "OPEN"
  | "REVIEWING"
  | "APPROVED"
  | "REJECTED"
  | "IN_PROGRESS"
  | "CLOSED";

export type CostReversal = {
  id: string;
  costType: "PURCHASE" | "LABOR";
  amount: string;
  reason: string;
  createdAt: string;
};

export type AssetReversal = {
  id: string;
  assetId: string;
  fromState: string;
  toState: string;
  reason: string;
  createdAt: string;
};

export type AfterSalesOrder = {
  id: string;
  type: AfterSalesType;
  sourceTicketId: string;
  sourcePurchaseOrderId: string | null;
  sourceAssetId: string | null;
  status: AfterSalesStatus;
  inWarranty: boolean;
  reason: string;
  rejectReason: string | null;
  closeNote: string | null;
  createdBy: string;
  createdAt: string;
  closedAt: string | null;
  version: number;
  costReversals: CostReversal[];
  assetReversals: AssetReversal[];
};

export type ReconcileConsistencyReport = {
  consistent: boolean;
  inconsistentAssetIds: string[];
  missingCostReversalOrderIds: string[];
};

export const AFTERSALES_TYPE_LABELS: Record<AfterSalesType, string> = {
  REPAIR: "返修",
  EXCHANGE: "换货",
  RETURN: "退货",
};

export const AFTERSALES_STATUS_LABELS: Record<AfterSalesStatus, string> = {
  OPEN: "待受理",
  REVIEWING: "审核中",
  APPROVED: "已同意",
  REJECTED: "已拒绝",
  IN_PROGRESS: "处理中",
  CLOSED: "已关闭",
};

export const ASSET_LIFECYCLE_LABELS: Record<string, string> = {
  ACTIVE: "在用",
  RETIRED: "已退役",
  DISABLED: "已停用",
  RETURNED: "已退货",
  SCRAPPED: "已报废",
};

export function getAssetLifecycleLabel(state?: string | null): string {
  const key = (state ?? "").trim().toUpperCase();
  return ASSET_LIFECYCLE_LABELS[key] ?? "状态已更新";
}

export function listAfterSalesOrders(status?: string) {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  return api<AfterSalesOrder[]>(`/repair/after-sales/orders${qs}`);
}

export function createAfterSalesOrder(body: {
  type: AfterSalesType;
  sourceTicketId: number;
  reason: string;
}) {
  return api<AfterSalesOrder>("/repair/after-sales/orders", {
    method: "POST",
    body,
  });
}

export function advanceAfterSalesOrder(
  id: string,
  action: "review" | "approve" | "reject" | "start" | "close",
  body: { expectedVersion: number; reason?: string; note?: string },
) {
  return api<AfterSalesOrder>(`/repair/after-sales/orders/${id}/${action}`, {
    method: "POST",
    body,
  });
}

export function reconcileAfterSalesConsistency() {
  return api<ReconcileConsistencyReport>("/repair/after-sales/reconcile", {
    method: "POST",
  });
}
