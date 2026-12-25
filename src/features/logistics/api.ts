import { api } from "../repair/api";
import type { PurchaseOrder } from "../repair/business";

export type CarrierCode = "CARRIER_A" | "CARRIER_B" | "CARRIER_C";

export type ShipmentSummary = {
  id: string;
  direction: "FORWARD" | "REVERSE";
  purchaseOrderId: string | null;
  carrierCode: CarrierCode;
  waybillNo: string;
  parcelCount: number;
  state: string;
  projectedState: string;
  eta: string | null;
  lastEventTime: string | null;
  version: number;
  openAlertCount: number;
};

export type ShipmentParcel = {
  id: string;
  seq: number;
  state: string;
  deliveredAt: string | null;
  receivedBy: string | null;
};

export type ShipmentEvent = {
  id: string;
  parcelSeq: number;
  carrierCode: string;
  rawStatus: string;
  normalizedState: string;
  eventTime: string;
  ingestTime: string;
  location: string;
  outOfOrder: boolean;
  late: boolean;
  receivedBy: string | null;
};

export type ShipmentOverride = {
  id: string;
  targetState: string;
  overriddenProjectedState: string;
  reason: string;
  operatorId: string;
  createdAt: string;
  revokedAt: string | null;
};

export type ShipmentAlert = {
  id: string;
  alertType: string;
  severity: string;
  message: string;
  status: string;
  createdAt: string;
};

export type ArrivalDraft = {
  id: string;
  shipmentId: string;
  purchaseOrderId: string;
  status: "PENDING" | "CONFIRMED" | "DISMISSED";
  deliveredAt: string;
  receivedBy: string;
  parcelCount: number;
  note: string;
  confirmedReceiptId: string | null;
  confirmedAt: string | null;
};

export type ShipmentDetail = {
  shipment: ShipmentSummary;
  parcels: ShipmentParcel[];
  events: ShipmentEvent[];
  overrides: ShipmentOverride[];
  alerts: ShipmentAlert[];
  arrivalDraft: ArrivalDraft | null;
};

export type IngestResult = {
  receivedCount: number;
  insertedCount: number;
  duplicateCount: number;
  effectiveState: string;
  projectedState: string;
  arrivalDraftCreated: boolean;
};

export type ReconcileSummary = {
  scannedShipments: number;
  backfilledEvents: number;
  generatedAlerts: number;
};

export const CARRIER_LABELS: Record<CarrierCode, string> = {
  CARRIER_A: "承运商 A（规范有序）",
  CARRIER_B: "承运商 B（乱序重复）",
  CARRIER_C: "承运商 C（丢事件/回跳）",
};

export const SCENARIO_OPTIONS = [
  { value: "NORMAL", label: "正常全流程签收" },
  { value: "OUT_OF_ORDER_DUPLICATE", label: "注入乱序 + 重复事件" },
  { value: "DROP_AND_ROLLBACK", label: "注入丢事件 + 终态回跳" },
  { value: "PARTIAL_DELIVERY", label: "仅首包裹签收（多包裹部分签收）" },
  { value: "UNKNOWN_CODE", label: "注入未映射未知状态码" },
];

export function listShipmentsForOrder(purchaseOrderId: string) {
  return api<ShipmentSummary[]>(
    `/repair/logistics/purchase-orders/${purchaseOrderId}/shipments`,
  );
}

export function createShipment(
  purchaseOrderId: string,
  body: {
    carrierCode: CarrierCode;
    waybillNo: string;
    parcelCount: number;
    eta: string | null;
  },
) {
  return api<ShipmentDetail>(
    `/repair/logistics/purchase-orders/${purchaseOrderId}/shipments`,
    { method: "POST", body },
  );
}

export function getShipmentDetail(shipmentId: string) {
  return api<ShipmentDetail>(`/repair/logistics/shipments/${shipmentId}`);
}

export function simulateShipmentScenario(shipmentId: string, scenario: string) {
  return api<IngestResult>(`/repair/logistics/shipments/${shipmentId}/simulate`, {
    method: "POST",
    body: { scenario },
  });
}

export function applyShipmentOverride(
  shipmentId: string,
  body: { targetState: string; reason: string },
) {
  return api<ShipmentDetail>(
    `/repair/logistics/shipments/${shipmentId}/overrides`,
    { method: "POST", body },
  );
}

export function revokeShipmentOverride(shipmentId: string, overrideId: string) {
  return api<ShipmentDetail>(
    `/repair/logistics/shipments/${shipmentId}/overrides/${overrideId}/revoke`,
    { method: "POST" },
  );
}

export function runManualReconcile() {
  return api<ReconcileSummary>("/repair/logistics/shipments/reconcile", {
    method: "POST",
  });
}

export function listArrivalDrafts(status?: string) {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  return api<ArrivalDraft[]>(`/repair/logistics/arrival-drafts${qs}`);
}

export function fetchPurchaseOrder(purchaseOrderId: string) {
  return api<PurchaseOrder>(`/repair/purchase-orders/${purchaseOrderId}`);
}

export function confirmArrivalDraft(
  draftId: string,
  body: {
    receipt: {
      expectedVersion: number;
      expectedTicketVersion: number;
      items: Array<{ purchaseItemId: string; quantity: number }>;
      note: string;
      attachmentIds: string[];
    };
  },
) {
  return api(`/repair/logistics/arrival-drafts/${draftId}/confirm`, {
    method: "POST",
    body,
  });
}
