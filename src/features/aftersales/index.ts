import aftersalesStyles from "./aftersales.module.css";
import {
  WARRANTY_STATUS_META,
  getWarrantyStatusLabel,
  getWarrantyStatusMeta,
} from "../../theme/repairTheme";

export interface AftersalesDomainDescriptor {
  readonly key: "aftersales";
  readonly title: string;
  readonly visualIsolation: "fact";
}

export const AFTERSALES_DOMAIN: AftersalesDomainDescriptor = {
  key: "aftersales",
  title: "售后与冲正",
  visualIsolation: "fact",
};

export {
  aftersalesStyles,
  WARRANTY_STATUS_META,
  getWarrantyStatusLabel,
  getWarrantyStatusMeta,
};
