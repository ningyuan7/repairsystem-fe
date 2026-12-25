import logisticsStyles from "./logistics.module.css";
import {
  LOGISTICS_STATUS_LABELS,
  LOGISTICS_STATUS_META,
  getLogisticsStatusLabel,
  getLogisticsStatusMeta,
} from "../../theme/repairTheme";

export interface LogisticsDomainDescriptor {
  readonly key: "logistics";
  readonly title: string;
  readonly visualIsolation: "fact";
}

export const LOGISTICS_DOMAIN: LogisticsDomainDescriptor = {
  key: "logistics",
  title: "物流追踪",
  visualIsolation: "fact",
};

export { ShipmentPanel } from "./ShipmentPanel";
export { ArrivalDraftsPage } from "./ArrivalDraftsPage";
export * from "./api";

export {
  logisticsStyles,
  LOGISTICS_STATUS_LABELS,
  LOGISTICS_STATUS_META,
  getLogisticsStatusLabel,
  getLogisticsStatusMeta,
};
