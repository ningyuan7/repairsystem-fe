import type { ThemeConfig } from "antd";
import type { Locale } from "antd/es/locale";
import zhCN from "antd/locale/zh_CN";

export const REPAIR_LOCALE: Locale = zhCN;

export const repairAntdTheme: ThemeConfig = {
  token: {
    colorPrimary: "#3158d5",
    colorSuccess: "#15803d",
    colorWarning: "#b45309",
    colorError: "#b42318",
    colorInfo: "#3158d5",
    colorText: "#1f2937",
    colorTextSecondary: "#667085",
    colorBgLayout: "#f4f6fa",
    colorBorderSecondary: "#e5e9f0",
    borderRadius: 8,
    fontSize: 14,
    fontFamily: 'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif',
  },
  components: {
    Table: {
      headerBg: "#f8f9fc",
      cellPaddingBlock: 14,
    },
    Menu: {
      darkItemBg: "#172239",
      darkItemSelectedBg: "#2c4170",
    },
  },
};

export type SemanticTone =
  | "primary"
  | "success"
  | "warning"
  | "danger"
  | "ai"
  | "neutral";

export interface StatusDisplayMeta {
  readonly label: string;
  readonly tone: SemanticTone;
}

export type LogisticsNormalizedStatus =
  | "CREATED"
  | "PICKED_UP"
  | "IN_TRANSIT"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "EXCEPTION"
  | "RETURNED"
  | "UNKNOWN";

export const LOGISTICS_STATUS_META: Readonly<
  Record<LogisticsNormalizedStatus, StatusDisplayMeta>
> = {
  CREATED: { label: "已建单", tone: "neutral" },
  PICKED_UP: { label: "已揽收", tone: "primary" },
  IN_TRANSIT: { label: "运输中", tone: "primary" },
  OUT_FOR_DELIVERY: { label: "派送中", tone: "primary" },
  DELIVERED: { label: "已签收", tone: "success" },
  EXCEPTION: { label: "物流异常", tone: "danger" },
  RETURNED: { label: "已退回", tone: "warning" },
  UNKNOWN: { label: "状态待更新", tone: "neutral" },
};

export const LOGISTICS_STATUS_LABELS: Readonly<
  Record<LogisticsNormalizedStatus, string>
> = {
  CREATED: LOGISTICS_STATUS_META.CREATED.label,
  PICKED_UP: LOGISTICS_STATUS_META.PICKED_UP.label,
  IN_TRANSIT: LOGISTICS_STATUS_META.IN_TRANSIT.label,
  OUT_FOR_DELIVERY: LOGISTICS_STATUS_META.OUT_FOR_DELIVERY.label,
  DELIVERED: LOGISTICS_STATUS_META.DELIVERED.label,
  EXCEPTION: LOGISTICS_STATUS_META.EXCEPTION.label,
  RETURNED: LOGISTICS_STATUS_META.RETURNED.label,
  UNKNOWN: LOGISTICS_STATUS_META.UNKNOWN.label,
};

export function getLogisticsStatusMeta(status?: string | null): StatusDisplayMeta {
  const key = (status ?? "").trim().toUpperCase() as LogisticsNormalizedStatus;
  return LOGISTICS_STATUS_META[key] ?? LOGISTICS_STATUS_META.UNKNOWN;
}

export function getLogisticsStatusLabel(status?: string | null): string {
  return getLogisticsStatusMeta(status).label;
}

export type AgentToolLogStatus =
  | "OK"
  | "TRUNCATED"
  | "DENIED_OR_NOT_FOUND"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "ERROR";

const UNIFIED_INACCESSIBLE_TOOL_META: StatusDisplayMeta = {
  label: "无权限或查不到",
  tone: "neutral",
};

const UNKNOWN_TOOL_LOG_META: StatusDisplayMeta = {
  label: "查询状态未知",
  tone: "neutral",
};

export const TOOL_LOG_STATUS_META: Readonly<
  Record<AgentToolLogStatus, StatusDisplayMeta>
> = {
  OK: { label: "查询正常", tone: "success" },
  TRUNCATED: { label: "结果已截断", tone: "warning" },
  DENIED_OR_NOT_FOUND: UNIFIED_INACCESSIBLE_TOOL_META,
  FORBIDDEN: UNIFIED_INACCESSIBLE_TOOL_META,
  NOT_FOUND: UNIFIED_INACCESSIBLE_TOOL_META,
  ERROR: { label: "查询失败", tone: "danger" },
};

export const TOOL_LOG_STATUS_LABELS: Readonly<
  Record<AgentToolLogStatus, string>
> = {
  OK: TOOL_LOG_STATUS_META.OK.label,
  TRUNCATED: TOOL_LOG_STATUS_META.TRUNCATED.label,
  DENIED_OR_NOT_FOUND: TOOL_LOG_STATUS_META.DENIED_OR_NOT_FOUND.label,
  FORBIDDEN: TOOL_LOG_STATUS_META.FORBIDDEN.label,
  NOT_FOUND: TOOL_LOG_STATUS_META.NOT_FOUND.label,
  ERROR: TOOL_LOG_STATUS_META.ERROR.label,
};

export function getToolLogStatusMeta(status?: string | null): StatusDisplayMeta {
  const key = (status ?? "").trim().toUpperCase() as AgentToolLogStatus;
  return TOOL_LOG_STATUS_META[key] ?? UNKNOWN_TOOL_LOG_META;
}

export function getToolLogStatusLabel(status?: string | null): string {
  return getToolLogStatusMeta(status).label;
}

export type AgentProposalType =
  | "REVIEW"
  | "DISPATCH"
  | "LOGISTICS_EXCEPTION"
  | "AFTER_SALES"
  | "REVIEW_PLAN"
  | "REPAIR_PLAN"
  | "DISPATCH_SUGGESTION"
  | "PURCHASE_SUGGESTION"
  | "AFTERSALES_SUGGESTION"
  | "LOGISTICS_FOLLOWUP"
  | "MANUAL_REVIEW";

export const PROPOSAL_TYPE_LABELS: Readonly<Record<AgentProposalType, string>> = {
  REVIEW: "审核建议",
  DISPATCH: "派单建议",
  LOGISTICS_EXCEPTION: "物流异常建议",
  AFTER_SALES: "售后建议",
  REVIEW_PLAN: "审核方案",
  REPAIR_PLAN: "维修方案",
  DISPATCH_SUGGESTION: "派单建议",
  PURCHASE_SUGGESTION: "采购建议",
  AFTERSALES_SUGGESTION: "售后建议",
  LOGISTICS_FOLLOWUP: "物流跟进建议",
  MANUAL_REVIEW: "转人工核查",
};

export function getProposalTypeLabel(type?: string | null): string {
  const key = (type ?? "").trim().toUpperCase() as AgentProposalType;
  return PROPOSAL_TYPE_LABELS[key] ?? "待人工确认建议";
}

export type AgentConfidenceLevel = "LOW" | "MEDIUM" | "HIGH";

export const CONFIDENCE_LEVEL_META: Readonly<
  Record<AgentConfidenceLevel, StatusDisplayMeta>
> = {
  LOW: { label: "低置信度", tone: "warning" },
  MEDIUM: { label: "中置信度", tone: "ai" },
  HIGH: { label: "高置信度", tone: "success" },
};

export const CONFIDENCE_LEVEL_LABELS: Readonly<
  Record<AgentConfidenceLevel, string>
> = {
  LOW: CONFIDENCE_LEVEL_META.LOW.label,
  MEDIUM: CONFIDENCE_LEVEL_META.MEDIUM.label,
  HIGH: CONFIDENCE_LEVEL_META.HIGH.label,
};

const UNKNOWN_CONFIDENCE_META: StatusDisplayMeta = {
  label: "置信度待评估",
  tone: "neutral",
};

export function getConfidenceLevelMeta(level?: string | null): StatusDisplayMeta {
  const key = (level ?? "").trim().toUpperCase() as AgentConfidenceLevel;
  return CONFIDENCE_LEVEL_META[key] ?? UNKNOWN_CONFIDENCE_META;
}

export function getConfidenceLevelLabel(level?: string | null): string {
  return getConfidenceLevelMeta(level).label;
}

export type WarrantyCoverageStatus = "IN_WARRANTY" | "EXPIRED" | "UNKNOWN";

export const WARRANTY_STATUS_META: Readonly<
  Record<WarrantyCoverageStatus, StatusDisplayMeta>
> = {
  IN_WARRANTY: { label: "保修期内", tone: "success" },
  EXPIRED: { label: "已过保", tone: "neutral" },
  UNKNOWN: { label: "保修状态待确认", tone: "neutral" },
};

export function getWarrantyStatusMeta(status?: string | null): StatusDisplayMeta {
  const key = (status ?? "").trim().toUpperCase() as WarrantyCoverageStatus;
  return WARRANTY_STATUS_META[key] ?? WARRANTY_STATUS_META.UNKNOWN;
}

export function getWarrantyStatusLabel(status?: string | null): string {
  return getWarrantyStatusMeta(status).label;
}
