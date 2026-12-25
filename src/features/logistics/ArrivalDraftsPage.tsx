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
  Space,
  Spin,
  Table,
  Tag,
  Typography,
} from "antd";
import { ReloadOutlined } from "@ant-design/icons";
import { errorText, Session } from "../repair/api";
import type { PurchaseOrder } from "../repair/business";
import {
  ArrivalDraft,
  confirmArrivalDraft,
  fetchPurchaseOrder,
  listArrivalDrafts,
} from "./api";
import styles from "./logistics.module.css";

const { Title, Text, Paragraph } = Typography;

function formatTime(value?: string | null): string {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleString("zh-CN", {
      hour12: false,
      timeZone: "Asia/Shanghai",
    });
  } catch {
    return value;
  }
}

export function ArrivalDraftsPage({ session }: { session: Session }) {
  const { message } = App.useApp();
  const [statusFilter, setStatusFilter] = useState<string>("PENDING");
  const [rows, setRows] = useState<ArrivalDraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState<ArrivalDraft | null>(null);
  const [orderDetail, setOrderDetail] = useState<PurchaseOrder | null>(null);
  const [busy, setBusy] = useState(false);
  const [form] = Form.useForm();

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await listArrivalDrafts(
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

  const openConfirmModal = async (draft: ArrivalDraft) => {
    setConfirming(draft);
    setOrderDetail(null);
    setBusy(true);
    setError("");
    try {
      const po = await fetchPurchaseOrder(draft.purchaseOrderId);
      setOrderDetail(po);
      const initialQuantities: Record<string, number> = {};
      for (const item of po.items) {
        if (item.id) {
          const remaining = Math.max(
            0,
            item.quantity - (item.receivedQuantity || 0),
          );
          initialQuantities[item.id] = remaining;
        }
      }
      form.setFieldsValue({
        quantities: initialQuantities,
        note: `依据运单签收草稿 #${draft.id} 人工核对确认到货`,
      });
    } catch (err) {
      setError(errorText(err));
      setConfirming(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">物流签收联动</span>
          <Title level={2}>到货待确认</Title>
          <Text type="secondary">
            运单全部包裹签收后自动生成草稿，不会自动变更采购状态；由具备权限的成员（{session.displayName}）人工核对实收数量后写入正式到货记录。
          </Text>
        </div>
        <Space wrap>
          <Segmented
            value={statusFilter}
            onChange={(val) => setStatusFilter(String(val))}
            options={[
              { label: "待确认", value: "PENDING" },
              { label: "已确认", value: "CONFIRMED" },
              { label: "全部", value: "ALL" },
            ]}
          />
          <Button
            icon={<ReloadOutlined />}
            loading={loading}
            onClick={() => void load()}
          >
            刷新
          </Button>
        </Space>
      </div>

      <section className={`work-panel table-panel ${styles.factCard}`}>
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
          scroll={{ x: 760 }}
          pagination={false}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="暂无到货待确认草稿"
              />
            ),
          }}
          columns={[
            {
              title: "草稿编号",
              dataIndex: "id",
              width: 100,
              render: (v: string) => (
                <span className={styles.trackingCode}>#{v}</span>
              ),
            },
            {
              title: "采购单 / 运单",
              key: "refs",
              width: 170,
              render: (_: unknown, row: ArrivalDraft) => (
                <div>
                  <div className={styles.trackingCode}>
                    采购单 #{row.purchaseOrderId}
                  </div>
                  <div className={styles.timelineMeta}>
                    运单 #{row.shipmentId} · {row.parcelCount} 件包裹
                  </div>
                </div>
              ),
            },
            {
              title: "签收信息",
              key: "sign",
              width: 210,
              render: (_: unknown, row: ArrivalDraft) => (
                <div>
                  <div>{row.receivedBy || "承运商签收"}</div>
                  <div className={styles.timelineMeta}>
                    {formatTime(row.deliveredAt)}
                  </div>
                </div>
              ),
            },
            {
              title: "说明",
              dataIndex: "note",
              ellipsis: true,
            },
            {
              title: "状态",
              dataIndex: "status",
              width: 100,
              render: (v: ArrivalDraft["status"]) => (
                <Tag
                  color={
                    v === "CONFIRMED"
                      ? "green"
                      : v === "DISMISSED"
                        ? "default"
                        : "gold"
                  }
                >
                  {v === "CONFIRMED"
                    ? "已确认"
                    : v === "DISMISSED"
                      ? "已忽略"
                      : "待确认"}
                </Tag>
              ),
            },
            {
              title: "操作",
              key: "action",
              width: 140,
              render: (_: unknown, row: ArrivalDraft) =>
                row.status === "PENDING" ? (
                  <Button
                    type="primary"
                    size="small"
                    onClick={() => void openConfirmModal(row)}
                  >
                    核对并确认到货
                  </Button>
                ) : (
                  <Text type="secondary">
                    收货单 #{row.confirmedReceiptId || "—"}
                  </Text>
                ),
            },
          ]}
        />
      </section>

      <Modal
        title="核对实收数量并确认到货"
        open={!!confirming}
        confirmLoading={busy}
        onCancel={() => !busy && setConfirming(null)}
        onOk={() => form.submit()}
        okText="确认写入到货记录"
      >
        {!orderDetail ? (
          <div className="full-state">
            <Spin />
          </div>
        ) : (
          <>
            <Paragraph type="secondary">
              请按实际开箱核对各采购明细本次到货数量；确认后将调用现有到货登记接口并重新推导材料就绪状态。
            </Paragraph>
            <Form
              form={form}
              layout="vertical"
              onFinish={async (values: {
                quantities: Record<string, number>;
                note: string;
              }) => {
                if (!confirming || !orderDetail) return;
                const items = Object.entries(values.quantities || {})
                  .filter(([, qty]) => Number(qty) > 0)
                  .map(([purchaseItemId, quantity]) => ({
                    purchaseItemId,
                    quantity: Number(quantity),
                  }));
                if (items.length === 0) {
                  setError("请至少填写一项大于 0 的本次实收数量");
                  return;
                }
                setBusy(true);
                setError("");
                try {
                  await confirmArrivalDraft(confirming.id, {
                    receipt: {
                      expectedVersion: orderDetail.version,
                      expectedTicketVersion: orderDetail.ticketVersion,
                      items,
                      note: values.note || "",
                      attachmentIds: [],
                    },
                  });
                  setConfirming(null);
                  await load();
                  void message.success("已写入正式到货记录");
                } catch (err) {
                  setError(errorText(err));
                } finally {
                  setBusy(false);
                }
              }}
            >
              {orderDetail.items.map((item) => {
                const remaining = Math.max(
                  0,
                  item.quantity - (item.receivedQuantity || 0),
                );
                return (
                  <Form.Item
                    key={item.id}
                    name={["quantities", item.id || ""]}
                    label={`${item.name}（待收 ${remaining} / 总计 ${item.quantity}）`}
                  >
                    <InputNumber
                      min={0}
                      max={remaining}
                      precision={0}
                      style={{ width: "100%" }}
                    />
                  </Form.Item>
                );
              })}
              <Form.Item name="note" label="收货备注">
                <Input.TextArea rows={2} maxLength={500} />
              </Form.Item>
            </Form>
          </>
        )}
      </Modal>
    </>
  );
}
export default ArrivalDraftsPage;
