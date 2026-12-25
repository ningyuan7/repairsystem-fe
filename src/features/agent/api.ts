import { api, tokens } from "../repair/api";

export type AgentSessionStatus = "ACTIVE" | "AWAITING_DECISION" | "EXPIRED" | "CLOSED";

export type AgentSession = {
  id: string;
  ticketId: string | null;
  status: AgentSessionStatus;
  traceId: string;
  createdAt: string;
  lastActiveAt: string;
};

export type AgentMessage = {
  id: string;
  seq: number;
  role: "USER" | "ASSISTANT" | "SYSTEM";
  content: string;
  createdAt: string;
};

export type ProposalEvidence = {
  tool: string;
  ref: string;
};

export type ProposalRationale = {
  claim: string;
  evidence: ProposalEvidence[];
};

export type AgentProposalPayload = {
  proposal_id: string;
  kind: "REVIEW" | "DISPATCH" | "LOGISTICS_EXCEPTION" | "AFTER_SALES";
  ticket_id: string;
  summary: string;
  recommendation: Record<string, unknown>;
  rationale: ProposalRationale[];
  confidence: "LOW" | "MEDIUM" | "HIGH";
  status?: "PENDING" | "ACCEPTED" | "REJECTED" | "EXPIRED";
  expires_at: string;
};

export type AgentSessionDetail = {
  session: AgentSession;
  messages: AgentMessage[];
  proposals: Array<{
    proposal_id: string;
    kind: string;
    ticket_id: string;
    confidence: string;
    status: string;
    expires_at: string;
    payload: AgentProposalPayload;
  }>;
};

export type AgentToolLogItem = {
  callId: string;
  tool: string;
  status: string;
  summary: string;
  durationMs?: number;
};

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || "/api/v1").replace(/\/+$/, "");

export function isAgentUiEnabled(): boolean {
  return String(import.meta.env.VITE_AGENT_ENABLED || "").toLowerCase() === "true";
}

export function createAgentSession(ticketId?: string) {
  return api<AgentSession>("/agent/sessions", {
    method: "POST",
    body: ticketId ? { ticketId: Number(ticketId) } : {},
  });
}

export function getAgentSession(sessionId: string) {
  return api<AgentSessionDetail>(`/agent/sessions/${sessionId}`);
}

export function sendAgentMessage(sessionId: string, content: string) {
  return api<{ messageId: string; traceId: string }>(`/agent/sessions/${sessionId}/messages`, {
    method: "POST",
    body: { content },
  });
}

export function decideAgentProposal(
  proposalId: string,
  decision: "ACCEPT" | "REJECT",
  reason?: string,
) {
  return api<{
    proposalId: string;
    decision: string;
    reason?: string;
    decidedAt: string;
    businessRef?: string;
  }>(`/agent/proposals/${proposalId}/decide`, {
    method: "POST",
    body: { decision, reason: reason || null },
  });
}

export function closeAgentSession(sessionId: string) {
  return api<void>(`/agent/sessions/${sessionId}`, { method: "DELETE" });
}

export type SseHandlers = {
  onEvent: (eventType: string, data: Record<string, unknown>, eventId?: string) => void;
  onError?: (message: string) => void;
};

/**
 * 基于 fetch 的 SSE 订阅器：支持 Bearer 鉴权 + 断线后携带 Last-Event-ID 重连回放。
 */
export function subscribeAgentEvents(
  sessionId: string,
  handlers: SseHandlers,
): () => void {
  let aborted = false;
  let lastEventId = "";
  let currentController: AbortController | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;

  const connect = async () => {
    if (aborted) return;
    currentController = new AbortController();
    const headers: Record<string, string> = { Accept: "text/event-stream" };
    if (tokens()) {
      headers.Authorization = "Bearer " + tokens()!.accessToken;
    }
    if (lastEventId) {
      headers["Last-Event-ID"] = lastEventId;
    }

    try {
      const resp = await fetch(`${apiBaseUrl}/agent/sessions/${sessionId}/events`, {
        method: "GET",
        headers,
        credentials: "include",
        signal: currentController.signal,
      });
      if (!resp.ok || !resp.body) {
        if (!aborted) {
          if (resp.status === 404 || resp.status === 503) {
            handlers.onError?.("AI 助手服务当前未启用或暂不可用，请使用原工作台表单继续操作。");
          } else if (resp.status === 403) {
            handlers.onError?.("当前账号暂无访问该助手会话的权限。");
          } else {
            handlers.onError?.(`助手事件流连接失败（${resp.status}）`);
          }
        }
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";

      while (!aborted) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");

        let splitIdx = buffer.indexOf("\n\n");
        while (splitIdx !== -1) {
          const block = buffer.slice(0, splitIdx);
          buffer = buffer.slice(splitIdx + 2);
          parseSseBlock(block, (evId, evType, payload) => {
            if (evId) lastEventId = evId;
            handlers.onEvent(evType, payload, evId);
          });
          splitIdx = buffer.indexOf("\n\n");
        }
      }

      if (!aborted) {
        retryTimer = setTimeout(() => void connect(), 2000);
      }
    } catch {
      if (!aborted) {
        retryTimer = setTimeout(() => void connect(), 3000);
      }
    }
  };

  void connect();

  return () => {
    aborted = true;
    if (retryTimer) clearTimeout(retryTimer);
    currentController?.abort();
  };
}

function parseSseBlock(
  block: string,
  emit: (eventId: string, eventType: string, payload: Record<string, unknown>) => void,
) {
  let evId = "";
  let evType = "token";
  const dataLines: string[] = [];

  for (const rawLine of block.split(/\r?\n/)) {
    if (rawLine.startsWith("id:")) {
      evId = rawLine.slice(3).trim();
    } else if (rawLine.startsWith("event:")) {
      evType = rawLine.slice(6).trim();
    } else if (rawLine.startsWith("data:")) {
      dataLines.push(rawLine.slice(5).trim());
    }
  }

  if (dataLines.length === 0) return;
  try {
    const parsed = JSON.parse(dataLines.join("\n")) as Record<string, unknown>;
    emit(evId, evType, parsed);
  } catch {
    // 忽略非 JSON 心跳行
  }
}
