import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  App,
  Button,
  Descriptions,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Spin,
  Tag,
  Timeline,
  Typography,
} from "antd";
import {
  ExperimentOutlined,
  PlusOutlined,
  ReloadOutlined,
  SyncOutlined,
} from "@ant-design/icons";
import { errorText, Session } from "../repair/api";
import { shanghaiIso } from "../repair/business";
import {
  getLogisticsStatusLabel,
  getLogisticsStatusMeta,
  SemanticTone,
} from "../../theme/repairTheme";
import {
  applyShipmentOverride,
  CARRIER_LABELS,
  CarrierCode,
  createShipment,
  getShipmentDetail,
  listShipmentsForOrder,
  revokeShipmentOverride,
  runManualReconcile,
  SCENARIO_OPTIONS,
  ShipmentDetail,
  ShipmentSummary,
  simulateShipmentScenario,
} from "./api";
import styles from "./logistics.module.css";

const { Title, Text, Paragraph } = Typography;

function toneToAntColor(tone: SemanticTone): string {
  switch (tone) {
    case "success":
      return "green";
    case "warning":
      return "gold";
    case "danger":
      return "red";
    case "primary":
      return "blue";
    default:
      return "default";
  }
}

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

export function ShipmentPanel({
  purchaseOrderId,
  session,
}: {
  purchaseOrderId: string;
  session: Session;
}) {
  const { message } = App.useApp();
  const hq = session.role === "HQ_ADMIN";
  const [shipments, setShipments] = useState<ShipmentSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ShipmentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [scenario, setScenario] = useState("OUT_OF_ORDER_DUPLICATE");
  const [createForm] = Form.useForm();
  const [overrideForm] = Form.useForm();

  const loadList = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const list = await listShipmentsForOrder(purchaseOrderId);
      setShipments(list);
      if (list.length > 0) {
        const nextId =
          selectedId && list.some((s) => s.id === selectedId)
            ? selectedId
            : list[0].id;
        setSelectedId(nextId);
        const det = await getShipmentDetail(nextId);
        setDetail(det);
      } else {
        setSelectedId(null);
        setDetail(null);
      }
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, [purchaseOrderId, selectedId]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const selectShipment = async (id: string) => {
    setSelectedId(id);
    setBusy(true);
    setError("");
    try {
      setDetail(await getShipmentDetail(id));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSimulate = async () => {
    if (!selectedId) return;
    setBusy(true);
    setError("");
    try {
      const res = await simulateShipmentScenario(selectedId, scenario);
      await loadList();
      void message.success(
        `已注入 ${res.receivedCount} 条事件（新增 ${res.insertedCount}，去重 ${res.duplicateCount}）`,
      );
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
      const res = await runManualReconcile();
      await loadList();
      void message.success(
        `对账完成：扫描 ${res.scannedShipments} 单，补录 ${res.backfilledEvents} 条事件，新增告警 ${res.generatedAlerts} 条`,
      );
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={`work-panel ${styles.factCard}`} style={{ marginTop: 16 }}>
      <div className={styles.cardHeader} style={{ flexWrap: "wrap" }}>
        <div>
          <Title level={4} style={{ margin: 0 }}>
            采购物流与事件收敛
          </Title>
          <Text type="secondary">
            运单状态由不可变轨迹事件实时投影重算；全部包裹签收后仅生成到货待确认草稿，不自动改采购状态。
          </Text>
        </div>
        <Space wrap>
          <Button
            icon={<ReloadOutlined />}
            loading={loading}
            onClick={() => void loadList()}
          >
            刷新
          </Button>
          {hq && (
            <>
              <Button
                icon={<SyncOutlined />}
                loading={busy}
                onClick={() => void handleReconcile()}
              >
                水位线对账
              </Button>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => {
                  createForm.setFieldsValue({
                    carrierCode: "CARRIER_B",
                    parcelCount: 1,
                  });
                  setCreateOpen(true);
                }}
              >
                新增运单
              </Button>
            </>
          )}
        </Space>
      </div>

      {error && (
        <Alert
          type="error"
          showIcon
          message={error}
          style={{ marginBottom: 12 }}
        />
      )}

      {loading && !detail ? (
        <div className="full-state">
          <Spin />
        </div>
      ) : shipments.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="尚未登记发货运单"
        />
      ) : (
        <>
          <Space wrap style={{ marginBottom: 12 }}>
            {shipments.map((s) => {
              const meta = getLogisticsStatusMeta(s.state);
              const active = s.id === selectedId;
              return (
                <Button
                  key={s.id}
                  type={active ? "primary" : "default"}
                  ghost={active}
                  onClick={() => void selectShipment(s.id)}
                >
                  <span className={styles.trackingCode}>{s.waybillNo}</span>
                  <Tag
                    color={toneToAntColor(meta.tone)}
                    style={{ marginLeft: 8, marginRight: 0 }}
                  >
                    {meta.label}
                  </Tag>
                </Button>
              );
            })}
          </Space>

          {detail && (
            <div>
              <Descriptions
                size="small"
                bordered
                column={{ xs: 1, sm: 2, md: 3 }}
                items={[
                  {
                    key: "waybill",
                    label: "运单号",
                    children: (
                      <span className={styles.trackingCode}>
                        {detail.shipment.waybillNo}
                      </span>
                    ),
                  },
                  {
                    key: "carrier",
                    label: "承运商",
                    children:
                      CARRIER_LABELS[detail.shipment.carrierCode] ||
                      detail.shipment.carrierCode,
                  },
                  {
                    key: "state",
                    label: "当前生效状态",
                    children: (
                      <Space size={6} wrap>
                        <Tag
                          color={toneToAntColor(
                            getLogisticsStatusMeta(detail.shipment.state).tone,
                          )}
                        >
                          {getLogisticsStatusLabel(detail.shipment.state)}
                        </Tag>
                        {detail.shipment.state !==
                          detail.shipment.projectedState && (
                          <Text type="secondary">
                            （投影原值：
                            {getLogisticsStatusLabel(
                              detail.shipment.projectedState,
                            )}
                            ）
                          </Text>
                        )}
                      </Space>
                    ),
                  },
                  {
                    key: "parcels",
                    label: "包裹数",
                    children: `${detail.shipment.parcelCount} 件`,
                  },
                  {
                    key: "eta",
                    label: "预计到达",
                    children: formatTime(detail.shipment.eta),
                  },
                  {
                    key: "lastEvent",
                    label: "最新事件时间",
                    children: formatTime(detail.shipment.lastEventTime),
                  },
                ]}
              />

              {detail.alerts.length > 0 && (
                <div style={{ marginTop: 12 }}>
                  {detail.alerts.map((alert) => (
                    <Alert
                      key={alert.id}
                      type={alert.severity === "HIGH" ? "error" : "warning"}
                      showIcon
                      message={alert.message}
                      style={{ marginBottom: 8 }}
                    />
                  ))}
                </div>
              )}

              {detail.arrivalDraft && (
                <Alert
                  type={
                    detail.arrivalDraft.status === "CONFIRMED"
                      ? "success"
                      : "info"
                  }
                  showIcon
                  style={{ marginTop: 12 }}
                  message={
                    detail.arrivalDraft.status === "CONFIRMED"
                      ? "该运单关联的到货草稿已完成人工确认"
                      : "已生成到货待确认草稿，请前往“到货待确认”页面核对实收数量"
                  }
                  description={detail.arrivalDraft.note}
                />
              )}

              <div style={{ marginTop: 16 }}>
                <Text strong>包裹签收进度</Text>
                <Space wrap style={{ display: "flex", marginTop: 8 }}>
                  {detail.parcels.map((p) => {
                    const meta = getLogisticsStatusMeta(p.state);
                    return (
                      <Tag
                        key={p.id}
                        color={toneToAntColor(meta.tone)}
                        style={{ padding: "4px 10px" }}
                      >
                        包裹 #{p.seq}：{meta.label}
                        {p.receivedBy ? `（${p.receivedBy}）` : ""}
                      </Tag>
                    );
                  })}
                </Space>
              </div>

              {hq && (
                <div
                  style={{
                    marginTop: 16,
                    padding: 12,
                    background: "var(--rp-surface-subtle)",
                    borderRadius: "var(--rp-radius-sm)",
                  }}
                >
                  <Space wrap>
                    <Select
                      style={{ minWidth: 220 }}
                      value={scenario}
                      options={SCENARIO_OPTIONS}
                      onChange={setScenario}
                      aria-label="选择模拟承运商场景"
                    />
                    <Button
                      icon={<ExperimentOutlined />}
                      loading={busy}
                      onClick={() => void handleSimulate()}
                    >
                      模拟器推事件
                    </Button>
                    <Button
                      disabled={busy}
                      onClick={() => {
                        overrideForm.resetFields();
                        setOverrideOpen(true);
                      }}
                    >
                      人工覆盖状态
                    </Button>
                    {detail.overrides
                      .filter((o) => !o.revokedAt)
                      .map((o) => (
                        <Button
                          key={o.id}
                          danger
                          size="small"
                          loading={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              setDetail(
                                await revokeShipmentOverride(
                                  detail.shipment.id,
                                  o.id,
                                ),
                              );
                              void message.success("已撤销人工覆盖并恢复投影状态");
                            } catch (err) {
                              setError(errorText(err));
                            } finally {
                              setBusy(false);
                            }
                          }}
                        >
                          撤销覆盖
                        </Button>
                      ))}
                  </Space>
                </div>
              )}

              <div style={{ marginTop: 16 }}>
                <Text strong>轨迹事件流（按事件时间排序，只追加不修改）</Text>
                <div style={{ marginTop: 12 }}>
                  {detail.events.length === 0 ? (
                    <Paragraph type="secondary">暂无轨迹事件</Paragraph>
                  ) : (
                    <Timeline
                      items={detail.events.map((ev) => {
                        const meta = getLogisticsStatusMeta(ev.normalizedState);
                        return {
                          color:
                            meta.tone === "success"
                              ? "green"
                              : meta.tone === "danger"
                                ? "red"
                                : "blue",
                          children: (
                            <div>
                              <Space wrap size={6}>
                                <Tag color={toneToAntColor(meta.tone)}>
                                  {meta.label}
                                </Tag>
                                <Text>包裹 #{ev.parcelSeq}</Text>
                                {ev.location && (
                                  <Text type="secondary">· {ev.location}</Text>
                                )}
                                {ev.outOfOrder && (
                                  <span className={styles.warningBadge}>
                                    乱序到达
                                  </span>
                                )}
                                {ev.late && (
                                  <span className={styles.exceptionBadge}>
                                    迟到 &gt;6h
                                  </span>
                                )}
                              </Space>
                              <div className={styles.timelineMeta}>
                                事件时间：{formatTime(ev.eventTime)} ｜ 入库时间：
                                {formatTime(ev.ingestTime)}
                              </div>
                            </div>
                          ),
                        };
                      })}
                    />
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      <Modal
        title="新增发货运单"
        open={createOpen}
        confirmLoading={busy}
        onCancel={() => !busy && setCreateOpen(false)}
        onOk={() => createForm.submit()}
      >
        <Form
          form={createForm}
          layout="vertical"
          onFinish={async (values: {
            carrierCode: CarrierCode;
            waybillNo: string;
            parcelCount: number;
            eta?: string;
          }) => {
            setBusy(true);
            setError("");
            try {
              await createShipment(purchaseOrderId, {
                carrierCode: values.carrierCode,
                waybillNo: values.waybillNo,
                parcelCount: values.parcelCount,
                eta: values.eta ? shanghaiIso(values.eta) : null,
              });
              setCreateOpen(false);
              await loadList();
              void message.success("运单已创建");
            } catch (err) {
              setError(errorText(err));
            } finally {
              setBusy(false);
            }
          }}
        >
          <Form.Item
            name="carrierCode"
            label="承运商（v1 模拟器）"
            rules={[{ required: true }]}
          >
            <Select
              options={(Object.keys(CARRIER_LABELS) as CarrierCode[]).map(
                (k) => ({ value: k, label: CARRIER_LABELS[k] }),
              )}
            />
          </Form.Item>
          <Form.Item
            name="waybillNo"
            label="运单号"
            rules={[{ required: true, whitespace: true, max: 128 }]}
          >
            <Input placeholder="例如 WB-20261217-001" />
          </Form.Item>
          <Form.Item
            name="parcelCount"
            label="包裹数量"
            rules={[{ required: true, type: "number", min: 1, max: 99 }]}
          >
            <InputNumber min={1} max={99} precision={0} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item name="eta" label="预计到达时间（选填，北京时间）">
            <Input type="datetime-local" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="人工覆盖运单状态"
        open={overrideOpen}
        confirmLoading={busy}
        onCancel={() => !busy && setOverrideOpen(false)}
        onOk={() => overrideForm.submit()}
      >
        <Paragraph type="secondary">
          人工覆盖会保留原始投影值并记录审计原因，后续事件重算时仍以未撤销的覆盖为准。
        </Paragraph>
        <Form
          form={overrideForm}
          layout="vertical"
          onFinish={async (values: { targetState: string; reason: string }) => {
            if (!selectedId) return;
            setBusy(true);
            setError("");
            try {
              const updated = await applyShipmentOverride(selectedId, values);
              setDetail(updated);
              setOverrideOpen(false);
              void message.success("已应用人工覆盖");
            } catch (err) {
              setError(errorText(err));
            } finally {
              setBusy(false);
            }
          }}
        >
          <Form.Item
            name="targetState"
            label="目标状态"
            rules={[{ required: true }]}
          >
            <Select
              options={[
                "CREATED",
                "PICKED_UP",
                "IN_TRANSIT",
                "OUT_FOR_DELIVERY",
                "DELIVERED",
                "EXCEPTION",
                "RETURNED",
              ].map((s) => ({
                value: s,
                label: getLogisticsStatusLabel(s),
              }))}
            />
          </Form.Item>
          <Form.Item
            name="reason"
            label="覆盖原因"
            rules={[{ required: true, whitespace: true, max: 500 }]}
          >
            <Input.TextArea rows={3} placeholder="例如：电话联系门店确认已实际签收" />
          </Form.Item>
        </Form>
      </Modal>
    </section>
  );
}
