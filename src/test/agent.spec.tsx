import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { App, ConfigProvider } from "antd";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REPAIR_LOCALE, repairAntdTheme } from "../theme/repairTheme";
import { AgentDrawer } from "../features/agent/AgentDrawer";
import * as agentApi from "../features/agent/api";
import { ApiError, type Session } from "../features/repair/api";

const storeSession: Session = {
  id: "10",
  displayName: "徐汇店店长",
  email: "store01@repair-seed.example",
  contactPhone: "",
  role: "STORE_MANAGER",
  memberVersion: 1,
  allowedStores: [],
  repairProfileComplete: true,
  permissions: [],
};

const hqSession: Session = {
  id: "1",
  displayName: "总部管理员",
  email: "hq@repair-seed.example",
  contactPhone: "",
  role: "HQ_ADMIN",
  memberVersion: 1,
  allowedStores: [],
  repairProfileComplete: true,
  permissions: [],
};

describe("AI 助手侧栏：只读问答、工具日志、建议卡片与人工确认", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("门店角色仅展示只读问答区，不展示总部建议快捷入口，且合并显示无权限或查不到", async () => {
    vi.spyOn(agentApi, "createAgentSession").mockResolvedValue({
      id: "sess-1",
      ticketId: "100",
      status: "ACTIVE",
      traceId: "trace-1",
      createdAt: "2026-12-20T08:00:00Z",
      lastActiveAt: "2026-12-20T08:00:00Z",
    });
    vi.spyOn(agentApi, "subscribeAgentEvents").mockImplementation((_sid, handlers) => {
      handlers.onEvent("tool_call", {
        seq: 1,
        call_id: "c-1",
        tool: "get_procurement_status",
        args_digest: "abc",
      });
      handlers.onEvent("tool_result", {
        seq: 2,
        call_id: "c-1",
        status: "DENIED_OR_NOT_FOUND",
        summary: "查不到或无权限",
        duration_ms: 18,
      });
      handlers.onEvent("token", { seq: 3, text: "当前账号无法查看采购金额。" });
      handlers.onEvent("done", { seq: 4, finish_reason: "stop" });
      return () => {};
    });

    render(
      <ConfigProvider locale={REPAIR_LOCALE} theme={repairAntdTheme}>
        <App>
          <AgentDrawer open ticketId="100" ticketNo="T-20261220-0100" session={storeSession} onClose={() => {}} />
        </App>
      </ConfigProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/当前账号无法查看采购金额/)).toBeInTheDocument();
    });

    expect(screen.queryByRole("button", { name: "生成审核建议" })).not.toBeInTheDocument();
    const logToggle = screen.getByText(/工具调用日志/);
    fireEvent.click(logToggle);
    expect(screen.getByText("无权限或查不到")).toBeInTheDocument();
  });

  it("总部角色展示建议快捷入口并可发送问题", async () => {
    vi.spyOn(agentApi, "createAgentSession").mockResolvedValue({
      id: "sess-hq",
      ticketId: "100",
      status: "ACTIVE",
      traceId: "trace-hq",
      createdAt: "2026-12-20T08:00:00Z",
      lastActiveAt: "2026-12-20T08:00:00Z",
    });
    vi.spyOn(agentApi, "subscribeAgentEvents").mockReturnValue(() => {});
    const sendSpy = vi.spyOn(agentApi, "sendAgentMessage").mockResolvedValue({
      messageId: "m-1",
      traceId: "t-1",
    });

    render(
      <ConfigProvider locale={REPAIR_LOCALE} theme={repairAntdTheme}>
        <App>
          <AgentDrawer open ticketId="100" ticketNo="T-20261220-0100" session={hqSession} onClose={() => {}} />
        </App>
      </ConfigProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "生成审核建议" })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "生成审核建议" }));
    await waitFor(() => {
      expect(sendSpy).toHaveBeenCalledWith("sess-hq", expect.stringContaining("审核建议"));
    });
  });

  it("建议卡片应支持只读核对弹窗原样采纳，并对已过期建议禁用操作", async () => {
    vi.spyOn(agentApi, "createAgentSession").mockResolvedValue({
      id: "sess-hitl",
      ticketId: "100",
      status: "AWAITING_DECISION",
      traceId: "trace-hitl",
      createdAt: "2026-12-20T08:00:00Z",
      lastActiveAt: "2026-12-20T08:00:00Z",
    });
    vi.spyOn(agentApi, "subscribeAgentEvents").mockImplementation((_sid, handlers) => {
      handlers.onEvent("proposal", {
        proposal_id: "prop-active-1",
        kind: "REVIEW",
        ticket_id: "100",
        summary: "建议采用配件维修（近 12 个月同类故障 4 次）",
        recommendation: { needProcurement: true, plan: "PART_REPAIR" },
        rationale: [
          {
            claim: "同型号 4 次同类故障",
            evidence: [{ tool: "get_asset_history", ref: "WX100" }],
          },
        ],
        confidence: "MEDIUM",
        expires_at: new Date(Date.now() + 20 * 60 * 1000).toISOString(),
      });
      handlers.onEvent("proposal", {
        proposal_id: "prop-expired-1",
        kind: "DISPATCH",
        ticket_id: "100",
        summary: "已过期的派单建议",
        recommendation: { engineerId: "22" },
        rationale: [
          {
            claim: "工程师负载最低",
            evidence: [{ tool: "get_engineer_load", ref: "WX100" }],
          },
        ],
        confidence: "LOW",
        expires_at: "2020-01-01T00:00:00Z",
      });
      return () => {};
    });
    const decideSpy = vi.spyOn(agentApi, "decideAgentProposal").mockResolvedValue({
      proposalId: "prop-active-1",
      decision: "ACCEPT",
      decidedAt: "2026-12-20T08:10:00Z",
      businessRef: "WX100:v4",
    });

    render(
      <ConfigProvider locale={REPAIR_LOCALE} theme={repairAntdTheme}>
        <App>
          <AgentDrawer open ticketId="100" ticketNo="WX100" session={hqSession} onClose={() => {}} />
        </App>
      </ConfigProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/建议采用配件维修/)).toBeInTheDocument();
    });

    expect(screen.getByText("已过期")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "采纳建议" }));

    await waitFor(() => {
      expect(screen.getByText(/只读核对、原样执行/)).toBeInTheDocument();
    });

    // 确认采纳弹窗内不包含任何可编辑输入框（严格只读核对、原样执行）
    const acceptModal = screen.getByText("核对并采纳建议").closest(".ant-modal");
    expect(acceptModal).not.toBeNull();
    expect(acceptModal!.querySelectorAll("input, textarea, select").length).toBe(0);

    fireEvent.click(screen.getByRole("button", { name: "确认原样执行" }));
    await waitFor(() => {
      expect(decideSpy).toHaveBeenCalledWith("prop-active-1", "ACCEPT", undefined);
    });
  });

  it("后端关闭助手开关（404/503）或无权限（403）时应优雅降级提示且不崩溃", async () => {
    vi.spyOn(agentApi, "createAgentSession").mockRejectedValueOnce(
      new ApiError(404, "AGENT_DISABLED", "AI 助手功能未启用"),
    );

    const { rerender } = render(
      <ConfigProvider locale={REPAIR_LOCALE} theme={repairAntdTheme}>
        <App>
          <AgentDrawer open ticketId="100" ticketNo="WX100" session={hqSession} onClose={() => {}} />
        </App>
      </ConfigProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("AI 运维助手当前未启用或暂不可用")).toBeInTheDocument();
    });
    expect(screen.queryByPlaceholderText(/输入问题/)).not.toBeInTheDocument();

    vi.spyOn(agentApi, "createAgentSession").mockRejectedValueOnce(
      new ApiError(403, "FORBIDDEN", "无权限"),
    );

    rerender(
      <ConfigProvider locale={REPAIR_LOCALE} theme={repairAntdTheme}>
        <App>
          <AgentDrawer open ticketId="101" ticketNo="WX101" session={storeSession} onClose={() => {}} />
        </App>
      </ConfigProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("当前账号暂无该工单的助手访问权限")).toBeInTheDocument();
    });
  });

  it("SSE 订阅器在收到带 id 的事件后断线重连应自动携带 Last-Event-ID 请求头", async () => {
    vi.useFakeTimers();
    try {
      const fetchCalls: Array<{ url: string; headers: Record<string, string> }> = [];
      const encoder = new TextEncoder();

      const makeStream = (chunks: string[]) =>
        new ReadableStream<Uint8Array>({
          start(controller) {
            for (const c of chunks) {
              controller.enqueue(encoder.encode(c));
            }
            controller.close();
          },
        });

      const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
        const headers = (init?.headers || {}) as Record<string, string>;
        fetchCalls.push({ url: String(input), headers: { ...headers } });
        if (fetchCalls.length === 1) {
          return new Response(
            makeStream(["id: 42\nevent: token\ndata: {\"seq\":1,\"text\":\"第一段\"}\n\n"]),
            { status: 200, headers: { "Content-Type": "text/event-stream" } },
          );
        }
        return new Response(
          makeStream(["id: 43\nevent: done\ndata: {\"seq\":2,\"finish_reason\":\"stop\"}\n\n"]),
          { status: 200, headers: { "Content-Type": "text/event-stream" } },
        );
      });

      const received: Array<{ eventType: string; eventId?: string }> = [];
      const unsub = agentApi.subscribeAgentEvents("sess-reconnect", {
        onEvent: (eventType, _data, eventId) => {
          received.push({ eventType, eventId });
        },
      });

      await vi.waitFor(() => {
        expect(received.length).toBeGreaterThanOrEqual(1);
      });
      expect(received[0]).toEqual({ eventType: "token", eventId: "42" });
      expect(fetchCalls[0].headers["Last-Event-ID"]).toBeUndefined();

      await vi.advanceTimersByTimeAsync(2100);

      await vi.waitFor(() => {
        expect(fetchCalls.length).toBeGreaterThanOrEqual(2);
      });
      expect(fetchCalls[1].headers["Last-Event-ID"]).toBe("42");

      unsub();
      fetchSpy.mockRestore();
    } finally {
      vi.useRealTimers();
    }
  });
});
