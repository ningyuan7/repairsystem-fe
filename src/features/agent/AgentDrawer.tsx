import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  App,
  Button,
  Collapse,
  Descriptions,
  Drawer,
  Empty,
  Input,
  Modal,
  Space,
  Spin,
  Tag,
  Typography,
} from "antd";
import { RobotOutlined, SendOutlined } from "@ant-design/icons";
import { ApiError, errorText, Session } from "../repair/api";
import {
  getConfidenceLevelLabel,
  getProposalTypeLabel,
  getToolLogStatusLabel,
  getToolLogStatusMeta,
} from "../../theme/repairTheme";
import {
  AgentProposalPayload,
  AgentSession,
  AgentToolLogItem,
  closeAgentSession,
  createAgentSession,
  decideAgentProposal,
  sendAgentMessage,
  subscribeAgentEvents,
} from "./api";
import styles from "./agent.module.css";

const { Text, Paragraph } = Typography;

type ChatItem = {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
};

function isProposalExpired(p: AgentProposalPayload): boolean {
  if (p.status === "EXPIRED") return true;
  if (!p.expires_at) return false;
  const ts = Date.parse(p.expires_at);
  return !Number.isNaN(ts) && ts <= Date.now();
}

export function AgentDrawer({
  open,
  ticketId,
  ticketNo,
  session,
  initialPrompt,
  onDecisionApplied,
  onClose,
}: {
  open: boolean;
  ticketId?: string;
  ticketNo?: string;
  session: Session;
  initialPrompt?: string;
  onDecisionApplied?: () => Promise<void> | void;
  onClose: () => void;
}) {
  const { message } = App.useApp();
  const hq = session.role === "HQ_ADMIN";
  const [agentSession, setAgentSession] = useState<AgentSession | null>(null);
  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [proposals, setProposals] = useState<AgentProposalPayload[]>([]);
  const [toolLogs, setToolLogs] = useState<AgentToolLogItem[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [degradedNotice, setDegradedNotice] = useState<{
    type: "info" | "warning";
    title: string;
    description: string;
  } | null>(null);
  const [acceptTarget, setAcceptTarget] = useState<AgentProposalPayload | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AgentProposalPayload | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [deciding, setDeciding] = useState(false);
  const unsubscribeRef = useRef<(() => void) | null>(null);

  const initSession = useCallback(async () => {
    setLoading(true);
    setError("");
    setDegradedNotice(null);
    setAgentSession(null);
    setMessages([]);
    setProposals([]);
    setToolLogs([]);
    try {
      const created = await createAgentSession(ticketId);
      setAgentSession(created);
      unsubscribeRef.current?.();
      unsubscribeRef.current = subscribeAgentEvents(created.id, {
        onEvent: (eventType, data) => {
          if (eventType === "token") {
            const chunk = String(data.text || "");
            if (!chunk) return;
            setMessages((prev) => {
              const last = prev[prev.length - 1];
              if (last && last.role === "ASSISTANT") {
                return [
                  ...prev.slice(0, -1),
                  { ...last, content: last.content + chunk },
                ];
              }
              return [...prev, { id: `asst-${Date.now()}`, role: "ASSISTANT", content: chunk }];
            });
          } else if (eventType === "tool_call") {
            const callId = String(data.call_id || Date.now());
            const tool = String(data.tool || "未知工具");
            setToolLogs((prev) => [
              ...prev,
              { callId, tool, status: "OK", summary: "查询中…" },
            ]);
          } else if (eventType === "tool_result") {
            const callId = String(data.call_id || "");
            const status = String(data.status || "OK");
            const summary = String(data.summary || "");
            const durationMs = Number(data.duration_ms || 0);
            setToolLogs((prev) => {
              const exists = prev.some((i) => i.callId === callId);
              if (!exists) {
                return [...prev, { callId, tool: "业务查询", status, summary, durationMs }];
              }
              return prev.map((i) =>
                i.callId === callId ? { ...i, status, summary, durationMs } : i,
              );
            });
          } else if (eventType === "proposal") {
            const incoming = data as unknown as AgentProposalPayload;
            setProposals((prev) => {
              const exists = prev.some((item) => item.proposal_id === incoming.proposal_id);
              return exists ? prev : [...prev, { ...incoming, status: incoming.status || "PENDING" }];
            });
          } else if (eventType === "done") {
            setSending(false);
          } else if (eventType === "error") {
            setSending(false);
            setError(String(data.message || "助手推理异常"));
          }
        },
        onError: (msg) => {
          setError(msg);
          setSending(false);
        },
      });
      if (initialPrompt && initialPrompt.trim()) {
        const prompt = initialPrompt.trim();
        setSending(true);
        setMessages([{ id: `user-${Date.now()}`, role: "USER", content: prompt }]);
        try {
          await sendAgentMessage(created.id, prompt);
        } catch (sendErr) {
          setError(errorText(sendErr));
          setSending(false);
        }
      }
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 503 || err.code === "AGENT_DISABLED")) {
        setDegradedNotice({
          type: "info",
          title: "AI 运维助手当前未启用或暂不可用",
          description: "后端助手开关已关闭或服务维护中，已自动降级，不影响原有工单与采购流程正常使用。",
        });
      } else if (err instanceof ApiError && err.status === 403) {
        setDegradedNotice({
          type: "warning",
          title: "当前账号暂无该工单的助手访问权限",
          description: "助手严格遵循当前登录账号的数据权限范围，您仍可在工作台继续处理权限内业务。",
        });
      } else {
        setError(errorText(err));
      }
    } finally {
      setLoading(false);
    }
  }, [ticketId, initialPrompt]);

  useEffect(() => {
    if (open) {
      void initSession();
    }
    return () => {
      unsubscribeRef.current?.();
      unsubscribeRef.current = null;
    };
  }, [open, initSession]);

  const handleClose = () => {
    if (agentSession) {
      void closeAgentSession(agentSession.id).catch(() => {});
    }
    unsubscribeRef.current?.();
    unsubscribeRef.current = null;
    onClose();
  };

  const handleSend = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || !agentSession) return;
    setSending(true);
    setError("");
    if (textOverride === undefined) {
      setInput("");
    }
    setMessages((prev) => [
      ...prev,
      { id: `user-${Date.now()}`, role: "USER", content },
    ]);
    try {
      await sendAgentMessage(agentSession.id, content);
    } catch (err) {
      setError(errorText(err));
      setSending(false);
    }
  };

  const submitDecision = async (
    proposal: AgentProposalPayload,
    decision: "ACCEPT" | "REJECT",
    reason?: string,
  ) => {
    setDeciding(true);
    setError("");
    try {
      const res = await decideAgentProposal(proposal.proposal_id, decision, reason);
      setProposals((prev) =>
        prev.map((item) =>
          item.proposal_id === proposal.proposal_id
            ? { ...item, status: decision === "ACCEPT" ? "ACCEPTED" : "REJECTED" }
            : item,
        ),
      );
      setAcceptTarget(null);
      setRejectTarget(null);
      setRejectReason("");
      void message.success(
        decision === "ACCEPT"
          ? `已采纳并执行${res.businessRef ? `（${res.businessRef}）` : ""}`
          : "已拒绝该建议",
      );
      if (decision === "ACCEPT") {
        await onDecisionApplied?.();
      }
    } catch (err) {
      setError(errorText(err));
    } finally {
      setDeciding(false);
    }
  };

  return (
    <Drawer
      title={
        <Space size={8}>
          <RobotOutlined />
          <span>AI 运维助手</span>
          {ticketNo && <Tag color="geekblue">{ticketNo}</Tag>}
        </Space>
      }
      open={open}
      onClose={handleClose}
      width="min(420px, 100vw)"
      destroyOnClose
    >
      <div className={styles.aiCard} style={{ marginBottom: 12 }}>
        <div className={styles.aiHeader}>
          <span className={styles.aiBadge}>只读顾问 · 人工确认</span>
          <Text type="secondary" style={{ fontSize: 12 }}>
            按当前账号权限实时查询
          </Text>
        </div>
        <Text type="secondary" style={{ fontSize: 12 }}>
          助手仅读取您权限范围内的业务数据并提供带证据建议，不会自动修改任何工单或采购记录。
        </Text>
      </div>

      {hq && !degradedNotice && (
        <Space wrap style={{ marginBottom: 12 }}>
          <Button
            size="small"
            className={styles.actionButton}
            disabled={!agentSession || sending}
            onClick={() => void handleSend("请基于历史记录给出当前工单的审核建议")}
          >
            生成审核建议
          </Button>
          <Button
            size="small"
            className={styles.actionButton}
            disabled={!agentSession || sending}
            onClick={() => void handleSend("请结合工程师负载给出派单建议")}
          >
            生成派单建议
          </Button>
          <Button
            size="small"
            className={styles.actionButton}
            disabled={!agentSession || sending}
            onClick={() => void handleSend("检查当前工单物流轨迹是否有异常并给出建议")}
          >
            物流异常排查
          </Button>
          <Button
            size="small"
            className={styles.actionButton}
            disabled={!agentSession || sending}
            onClick={() => void handleSend("请核查保修状态并给出售后建议")}
          >
            售后保修建议
          </Button>
        </Space>
      )}

      {degradedNotice && (
        <Alert
          type={degradedNotice.type}
          showIcon
          message={degradedNotice.title}
          description={degradedNotice.description}
          style={{ marginBottom: 12 }}
        />
      )}

      {error && (
        <Alert type="error" showIcon message={error} style={{ marginBottom: 12 }} />
      )}

      {loading ? (
        <div className="full-state">
          <Spin />
          <p>正在建立安全会话…</p>
        </div>
      ) : degradedNotice ? null : (
        <>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 10,
              minHeight: 220,
              maxHeight: "48vh",
              overflowY: "auto",
              paddingRight: 4,
              marginBottom: 12,
            }}
          >
            {messages.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="可询问工单进度、材料为何未就绪或物流状态"
              />
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  style={{
                    alignSelf: m.role === "USER" ? "flex-end" : "flex-start",
                    maxWidth: "90%",
                    padding: "8px 12px",
                    borderRadius: 8,
                    background:
                      m.role === "USER"
                        ? "var(--rp-primary-soft)"
                        : "var(--rp-ai-bg)",
                    border:
                      m.role === "USER"
                        ? "1px solid var(--rp-primary-border)"
                        : "1px solid var(--rp-ai-border)",
                  }}
                >
                  <Paragraph
                    style={{ margin: 0, whiteSpace: "pre-wrap", wordBreak: "break-word" }}
                  >
                    {m.content}
                  </Paragraph>
                </div>
              ))
            )}
          </div>

          {proposals.map((p) => {
            const expired = isProposalExpired(p);
            const status = expired && p.status !== "ACCEPTED" && p.status !== "REJECTED"
              ? "EXPIRED"
              : (p.status || "PENDING");
            const canDecide = hq && status === "PENDING";

            return (
              <div key={p.proposal_id} className={styles.aiCard} style={{ marginBottom: 12 }}>
                <div className={styles.aiHeader}>
                  <Space size={6} wrap>
                    <span className={styles.aiBadge}>
                      {getProposalTypeLabel(p.kind)}
                    </span>
                    <Tag>{getConfidenceLevelLabel(p.confidence)}</Tag>
                    {status === "ACCEPTED" && <Tag color="green">已采纳</Tag>}
                    {status === "REJECTED" && <Tag color="default">已拒绝</Tag>}
                    {status === "EXPIRED" && <Tag color="orange">已过期</Tag>}
                  </Space>
                </div>
                <Paragraph strong style={{ marginBottom: 6 }}>
                  {p.summary}
                </Paragraph>
                {p.rationale?.map((r, idx) => (
                  <div key={idx} style={{ fontSize: 12, marginBottom: 4 }}>
                    • {r.claim}{" "}
                    <Text type="secondary">
                      （证据：{r.evidence.map((e) => `${e.tool}:${e.ref}`).join("，")}）
                    </Text>
                  </div>
                ))}
                {canDecide && (
                  <div className={styles.actionRow}>
                    <Button
                      type="primary"
                      size="small"
                      className={styles.actionButton}
                      disabled={deciding}
                      onClick={() => setAcceptTarget(p)}
                    >
                      采纳建议
                    </Button>
                    <Button
                      size="small"
                      className={styles.actionButton}
                      disabled={deciding}
                      onClick={() => {
                        setRejectReason("");
                        setRejectTarget(p);
                      }}
                    >
                      拒绝
                    </Button>
                  </div>
                )}
              </div>
            );
          })}

          {toolLogs.length > 0 && (
            <Collapse
              size="small"
              style={{ marginBottom: 12 }}
              items={[
                {
                  key: "logs",
                  label: `工具调用日志（${toolLogs.length}）`,
                  children: (
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      {toolLogs.map((log) => {
                        const meta = getToolLogStatusMeta(log.status);
                        return (
                          <div
                            key={log.callId}
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              gap: 8,
                              fontSize: 12,
                            }}
                          >
                            <span>{log.tool}</span>
                            <Space size={4}>
                              <Tag
                                color={
                                  meta.tone === "success"
                                    ? "green"
                                    : meta.tone === "danger"
                                      ? "red"
                                      : "default"
                                }
                              >
                                {getToolLogStatusLabel(log.status)}
                              </Tag>
                              {log.durationMs !== undefined && (
                                <span className={styles.latencyMetric}>
                                  {log.durationMs}ms
                                </span>
                              )}
                            </Space>
                          </div>
                        );
                      })}
                    </div>
                  ),
                },
              ]}
            />
          )}

          <Space.Compact style={{ width: "100%" }}>
            <Input
              value={input}
              placeholder="输入问题，例如：这单为什么还不能开工？"
              disabled={!agentSession || sending}
              maxLength={2000}
              onChange={(e) => setInput(e.target.value)}
              onPressEnter={() => void handleSend()}
            />
            <Button
              type="primary"
              icon={<SendOutlined />}
              loading={sending}
              disabled={!agentSession || !input.trim()}
              onClick={() => void handleSend()}
            >
              发送
            </Button>
          </Space.Compact>
        </>
      )}

      <Modal
        title="核对并采纳建议"
        open={!!acceptTarget}
        confirmLoading={deciding}
        okText="确认原样执行"
        cancelText="取消"
        onCancel={() => !deciding && setAcceptTarget(null)}
        onOk={() => acceptTarget && void submitDecision(acceptTarget, "ACCEPT")}
      >
        {acceptTarget && (
          <>
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 12 }}
              message="只读核对、原样执行"
              description="采纳后将以您的身份在业务事务中直接执行；如需修改方案或工程师参数，请取消并前往原表单手动处理。"
            />
            <Descriptions
              size="small"
              bordered
              column={1}
              items={[
                { key: "kind", label: "建议类型", children: getProposalTypeLabel(acceptTarget.kind) },
                { key: "summary", label: "建议结论", children: acceptTarget.summary },
                {
                  key: "params",
                  label: "执行参数",
                  children: JSON.stringify(acceptTarget.recommendation),
                },
                {
                  key: "conf",
                  label: "置信度",
                  children: getConfidenceLevelLabel(acceptTarget.confidence),
                },
              ]}
            />
          </>
        )}
      </Modal>

      <Modal
        title="拒绝建议"
        open={!!rejectTarget}
        confirmLoading={deciding}
        okText="确认拒绝"
        cancelText="取消"
        onCancel={() => !deciding && setRejectTarget(null)}
        onOk={() =>
          rejectTarget &&
          void submitDecision(
            rejectTarget,
            "REJECT",
            rejectReason.trim() || undefined,
          )
        }
      >
        <Paragraph type="secondary">
          拒绝原因（选填，将用于后续优化助手策略，不会修改工单状态）：
        </Paragraph>
        <Input.TextArea
          rows={3}
          maxLength={500}
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          placeholder="例如：现场设备老化严重，需直接整机替换"
        />
      </Modal>
    </Drawer>
  );
}
