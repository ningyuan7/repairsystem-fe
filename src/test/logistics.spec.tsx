import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { App, ConfigProvider } from "antd";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REPAIR_LOCALE, repairAntdTheme } from "../theme/repairTheme";
import { ArrivalDraftsPage } from "../features/logistics/ArrivalDraftsPage";
import { ShipmentPanel } from "../features/logistics/ShipmentPanel";
import * as repairApi from "../features/repair/api";

const hqSession: repairApi.Session = {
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

describe("物流前端组件：运单详情与到货待确认", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("运单详情应以纯中文展示归一化状态、乱序/迟到标记与异常告警", async () => {
    const apiSpy = vi.spyOn(repairApi, "api");
    apiSpy.mockImplementation(async (path: string) => {
      if (path === "/repair/logistics/purchase-orders/101/shipments") {
        return [
          {
            id: "501",
            direction: "FORWARD",
            purchaseOrderId: "101",
            carrierCode: "CARRIER_B",
            waybillNo: "WB-B-20261217",
            parcelCount: 2,
            state: "IN_TRANSIT",
            projectedState: "IN_TRANSIT",
            eta: "2026-12-19T10:00:00Z",
            lastEventTime: "2026-12-17T09:00:00Z",
            version: 2,
            openAlertCount: 1,
          },
        ] as never;
      }
      if (path === "/repair/logistics/shipments/501") {
        return {
          shipment: {
            id: "501",
            direction: "FORWARD",
            purchaseOrderId: "101",
            carrierCode: "CARRIER_B",
            waybillNo: "WB-B-20261217",
            parcelCount: 2,
            state: "IN_TRANSIT",
            projectedState: "IN_TRANSIT",
            eta: "2026-12-19T10:00:00Z",
            lastEventTime: "2026-12-17T09:00:00Z",
            version: 2,
            openAlertCount: 1,
          },
          parcels: [
            { id: "1", seq: 1, state: "DELIVERED", deliveredAt: "2026-12-17T09:00:00Z", receivedBy: "张店长" },
            { id: "2", seq: 2, state: "IN_TRANSIT", deliveredAt: null, receivedBy: null },
          ],
          events: [
            {
              id: "11",
              parcelSeq: 1,
              carrierCode: "CARRIER_B",
              rawStatus: "B_SIGNED",
              normalizedState: "DELIVERED",
              eventTime: "2026-12-17T09:00:00Z",
              ingestTime: "2026-12-17T16:30:00Z",
              location: "门店前台",
              outOfOrder: true,
              late: true,
              receivedBy: "张店长",
            },
          ],
          overrides: [],
          alerts: [
            {
              id: "21",
              alertType: "ROLLBACK_DETECTED",
              severity: "HIGH",
              message: "包裹#1在终态之后收到非终态事件，已按单调规则忽略回退",
              status: "OPEN",
              createdAt: "2026-12-17T10:00:00Z",
            },
          ],
          arrivalDraft: null,
        } as never;
      }
      return [] as never;
    });

    render(
      <ConfigProvider locale={REPAIR_LOCALE} theme={repairAntdTheme}>
        <App>
          <ShipmentPanel purchaseOrderId="101" session={hqSession} />
        </App>
      </ConfigProvider>,
    );

    await waitFor(() => {
      expect(screen.getAllByText("WB-B-20261217").length).toBeGreaterThan(0);
    });

    expect(screen.getAllByText("运输中").length).toBeGreaterThan(0);
    expect(screen.getByText("乱序到达")).toBeInTheDocument();
    expect(screen.getByText("迟到 >6h")).toBeInTheDocument();
    expect(screen.getByText(/已按单调规则忽略回退/)).toBeInTheDocument();
    expect(screen.queryByText("IN_TRANSIT")).not.toBeInTheDocument();
  });

  it("到货待确认页面应展示草稿并提示不自动改采购状态", async () => {
    const apiSpy = vi.spyOn(repairApi, "api");
    apiSpy.mockImplementation(async (path: string) => {
      if (path.startsWith("/repair/logistics/arrival-drafts")) {
        return [
          {
            id: "801",
            shipmentId: "501",
            purchaseOrderId: "101",
            status: "PENDING",
            deliveredAt: "2026-12-17T12:00:00Z",
            receivedBy: "门店值班经理",
            parcelCount: 2,
            note: "运单 WB-B-20261217 全部包裹已签收，等待人工核对确认到货",
            confirmedReceiptId: null,
            confirmedAt: null,
          },
        ] as never;
      }
      return [] as never;
    });

    render(
      <ConfigProvider locale={REPAIR_LOCALE} theme={repairAntdTheme}>
        <App>
          <ArrivalDraftsPage session={hqSession} />
        </App>
      </ConfigProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/全部包裹已签收/)).toBeInTheDocument();
    });

    expect(screen.getByText("到货待确认")).toBeInTheDocument();
    expect(screen.getByText(/不会自动变更采购状态/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "核对并确认到货" })).toBeInTheDocument();
  });
});
