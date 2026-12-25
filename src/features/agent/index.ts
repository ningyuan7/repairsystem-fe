import agentStyles from "./agent.module.css";
import {
  CONFIDENCE_LEVEL_LABELS,
  CONFIDENCE_LEVEL_META,
  PROPOSAL_TYPE_LABELS,
  TOOL_LOG_STATUS_LABELS,
  TOOL_LOG_STATUS_META,
  getConfidenceLevelLabel,
  getConfidenceLevelMeta,
  getProposalTypeLabel,
  getToolLogStatusLabel,
  getToolLogStatusMeta,
} from "../../theme/repairTheme";

export interface AgentDomainDescriptor {
  readonly key: "agent";
  readonly title: string;
  readonly visualIsolation: "ai";
}

export const AGENT_DOMAIN: AgentDomainDescriptor = {
  key: "agent",
  title: "AI 运维助手",
  visualIsolation: "ai",
};

export { AgentDrawer } from "./AgentDrawer";
export * from "./api";

export {
  agentStyles,
  CONFIDENCE_LEVEL_LABELS,
  CONFIDENCE_LEVEL_META,
  PROPOSAL_TYPE_LABELS,
  TOOL_LOG_STATUS_LABELS,
  TOOL_LOG_STATUS_META,
  getConfidenceLevelLabel,
  getConfidenceLevelMeta,
  getProposalTypeLabel,
  getToolLogStatusLabel,
  getToolLogStatusMeta,
};
