import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  App,
  Button,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Segmented,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from "antd";
import { PlusOutlined, ReloadOutlined, SyncOutlined } from "@ant-design/icons";
import { errorText, Session } from "../repair/api";
import { getWarrantyStatusLabel } from "../../theme/repairTheme";
import {
  advanceAfterSalesOrder,
  AFTERSALES_STATUS_LABELS,
  AFTERSALES_TYPE_LABELS,
  AfterSalesOrder,
  AfterSalesType,
  createAfterSalesOrder,
  getAssetLifecycleLabel,
  listAfterSalesOrders,
  reconcileAfterSalesConsistency,
} from "./api";
import styles from "./aftersales.module.css";

const { Title, Text } = Typography;

export function AfterSalesPage({ session }: { session: Session }) {
  const { message } = App.useApp();
  const hq = session.role === "HQ_ADMIN";
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [rows, setRows] = useState<AfterSalesOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm] = Form.useForm();

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await listAfterSalesOrders(
        statusFilter === "ALL" ? undefined : statusFilter,
      );
      setRows(data);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAction = async (
    row: AfterSalesOrder,
    action: "review" | "approve" | "reject" | "start" | "close",
    extra?: { reason?: string; note?: string },
  ) => {
    setBusy(true);
    setError("");
    try {
      await advanceAfterSalesOrder(row.id, action, {
        expectedVersion: row.version,
        ...extra,
      });
      await load();
      void message.success("售后单状态已更新");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const handleReconcile = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await reconcileAfterSalesConsistency();
      if (res.consistent) {
        void message.success("对账通过：资产状态与费用冲正记录完全一致");
      } else {
        void message.warning(
          `发现不一致：异常资产 ${res.inconsistentAssetIds.length} 条，缺费用冲正单 ${res.missingCostReversalOrderIds.length} 条`,
        );
      }
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">验收后闭环</span>
          <Title level={2}>售后与冲正</Title>
          <Text type="secondary">
            终态工单不重开；退换货通过追加负向冲正记录与资产退役流水保持历史可追溯。
          </Text>
        </div>
        <Space wrap>
          <Segmented
            value={statusFilter}
            onChange={(v) => setStatusFilter(String(v))}
            options={[
              { label: "全部", value: "ALL" },
              { label: "待受理", value: "OPEN" },
              { label: "审核中", value: "REVIEWING" },
              { label: "已同意", value: "APPROVED" },
              { label: "已关闭", value: "CLOSED" },
            ]}
          />
          <Button
            icon={<ReloadOutlined />}
            loading={loading}
            onClick={() => void load()}
          >
            刷新
          </Button>
          {hq && (
            <Button
              icon={<SyncOutlined />}
              loading={busy}
              onClick={() => void handleReconcile()}
            >
              一致性对账
            </Button>
          )}
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              createForm.setFieldsValue({ type: "RETURN" });
              setCreateOpen(true);
            }}
          >
            新建售后单
          </Button>
        </Space>
      </div>

      <section className={`work-panel table-panel ${styles.summaryCard}`}>
        {error && (
          <Alert
            type="error"
            showIcon
            message={error}
            style={{ marginBottom: 12 }}
          />
        )}
        <Table
          rowKey="id"
          loading={loading}
          dataSource={rows}
          scroll={{ x: 860 }}
          pagination={false}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="暂无售后记录"
              />
            ),
          }}
          columns={[
            {
              title: "售后单",
              key: "id",
              width: 140,
              render: (_: unknown, row: AfterSalesOrder) => (
                <div>
                  <strong>AS-{row.id}</strong>
                  <div className="secondary">原工单 #{row.sourceTicketId}</div>
                </div>
              ),
            },
            {
              title: "类型 / 保修",
              key: "type",
              width: 150,
              render: (_: unknown, row: AfterSalesOrder) => (
                <Space size={4} wrap>
                  <Tag color={row.type === "RETURN" ? "red" : "blue"}>
                    {AFTERSALES_TYPE_LABELS[row.type]}
                  </Tag>
                  <span
                    className={
                      row.inWarranty ? styles.warrantyActiveBadge : undefined
                    }
                  >
                    {getWarrantyStatusLabel(
                      row.inWarranty ? "IN_WARRANTY" : "EXPIRED",
                    )}
                  </span>
                </Space>
              ),
            },
            {
              title: "原因与说明",
              dataIndex: "reason",
              ellipsis: true,
            },
            {
              title: "状态",
              dataIndex: "status",
              width: 100,
              render: (v: AfterSalesOrder["status"]) => (
                <Tag
                  color={
                    v === "CLOSED"
                      ? "green"
                      : v === "REJECTED"
                        ? "default"
                        : "blue"
                  }
                >
                  {AFTERSALES_STATUS_LABELS[v]}
                </Tag>
              ),
            },
            {
              title: "冲正流水",
              key: "reversals",
              width: 210,
              render: (_: unknown, row: AfterSalesOrder) => (
                <div>
                  {row.costReversals.length === 0 &&
                  row.assetReversals.length === 0 ? (
                    <Text type="secondary">暂无冲正</Text>
                  ) : (
                    <>
                      {row.costReversals.map((c) => (
                        <div key={c.id} className={styles.reversalAmount}>
                          ¥ {c.amount}
                        </div>
                      ))}
                      {row.assetReversals.map((a) => (
                        <div key={a.id} className="secondary">
                          资产 #{a.assetId}：{getAssetLifecycleLabel(a.fromState)} →{" "}
                          {getAssetLifecycleLabel(a.toState)}
                        </div>
                      ))}
                    </>
                  )}
                </div>
              ),
            },
            ...(hq
              ? [
                  {
                    title: "操作",
                    key: "actions",
                    width: 190,
                    render: (_: unknown, row: AfterSalesOrder) => (
                      <Space size={4} wrap>
                        {row.status === "OPEN" && (
                          <Button
                            size="small"
                            disabled={busy}
                            onClick={() => void handleAction(row, "review")}
                          >
                            受理
                          </Button>
                        )}
                        {row.status === "REVIEWING" && (
                          <>
                            <Button
                              size="small"
                              type="primary"
                              disabled={busy}
                              onClick={() => void handleAction(row, "approve")}
                            >
                              同意
                            </Button>
                            <Button
                              size="small"
                              danger
                              disabled={busy}
                              onClick={() =>
                                void handleAction(row, "reject", {
                                  reason: "总部审核不符合售后条件",
                                })
                              }
                            >
                              拒绝
                            </Button>
                          </>
                        )}
                        {row.status === "APPROVED" &&
                          row.type !== "RETURN" && (
                            <Button
                              size="small"
                              disabled={busy}
                              onClick={() => void handleAction(row, "start")}
                            >
                              开始处理
                            </Button>
                          )}
                        {(row.status === "APPROVED" ||
                          row.status === "IN_PROGRESS") && (
                          <Button
                            size="small"
                            type="primary"
                            disabled={busy}
                            onClick={() =>
                              void handleAction(row, "close", {
                                note: "完成售后并执行冲正",
                              })
                            }
                          >
                            完成并冲正
                          </Button>
                        )}
                      </Space>
                    ),
                  },
                ]
              : []),
          ]}
        />
      </section>

      <Modal
        title="发起售后申请"
        open={createOpen}
        confirmLoading={busy}
        onCancel={() => !busy && setCreateOpen(false)}
        onOk={() => createForm.submit()}
      >
        <Form
          form={createForm}
          layout="vertical"
          onFinish={async (values: {
            type: AfterSalesType;
            sourceTicketId: number;
            reason: string;
          }) => {
            setBusy(true);
            setError("");
            try {
              await createAfterSalesOrder(values);
              setCreateOpen(false);
              await load();
              void message.success("售后单已创建");
            } catch (err) {
              setError(errorText(err));
            } finally {
              setBusy(false);
            }
          }}
        >
          <Form.Item
            name="type"
            label="售后类型"
            rules={[{ required: true }]}
          >
            <Select
              options={[
                { value: "RETURN", label: "退货（触发资产与费用冲正）" },
                { value: "EXCHANGE", label: "换货" },
                { value: "REPAIR", label: "保修返修" },
              ]}
            />
          </Form.Item>
          <Form.Item
            name="sourceTicketId"
            label="原验收完成工单 ID"
            rules={[{ required: true, type: "number", min: 1 }]}
          >
            <InputNumber min={1} precision={0} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item
            name="reason"
            label="售后原因"
            rules={[{ required: true, whitespace: true, max: 500 }]}
          >
            <Input.TextArea rows={3} placeholder="说明故障复发或退换货原因" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
export default AfterSalesPage;
