import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { App, ConfigProvider } from "antd";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REPAIR_LOCALE, repairAntdTheme } from "../theme/repairTheme";
import { AfterSalesPage } from "../features/aftersales/AfterSalesPage";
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

describe("售后与冲正前端页面", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("应展示售后单状态、保修标识与负额冲正明细，不裸露英文枚举", async () => {
    vi.spyOn(repairApi, "api").mockImplementation(async (path: string) => {
      if (path.startsWith("/repair/after-sales/orders")) {
        return [
          {
            id: "601",
            type: "RETURN",
            sourceTicketId: "100",
            sourcePurchaseOrderId: "200",
            sourceAssetId: "301",
            status: "CLOSED",
            inWarranty: true,
            reason: "替换设备到货即损申请退货",
            rejectReason: null,
            closeNote: "已完成退货并冲正资产与费用",
            createdBy: "10",
            createdAt: "2026-12-18T08:00:00Z",
            closedAt: "2026-12-19T10:00:00Z",
            version: 3,
            costReversals: [
              {
                id: "1",
                costType: "PURCHASE",
                amount: "-2400.00",
                reason: "售后退货冲正采购费用",
                createdAt: "2026-12-19T10:00:00Z",
              },
            ],
            assetReversals: [
              {
                id: "1",
                assetId: "301",
                fromState: "ACTIVE",
                toState: "RETIRED",
                reason: "RETURNED: 退货冲正",
                createdAt: "2026-12-19T10:00:00Z",
              },
            ],
          },
        ] as never;
      }
      return [] as never;
    });

    render(
      <ConfigProvider locale={REPAIR_LOCALE} theme={repairAntdTheme}>
        <App>
          <AfterSalesPage session={hqSession} />
        </App>
      </ConfigProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/替换设备到货即损申请退货/)).toBeInTheDocument();
    });

    expect(screen.getByText("退货")).toBeInTheDocument();
    expect(screen.getByText("保修期内")).toBeInTheDocument();
    expect(screen.getByText("¥ -2400.00")).toBeInTheDocument();
    expect(screen.getByText(/在用\s*→\s*已退役/)).toBeInTheDocument();
    expect(screen.queryByText(/ACTIVE|RETIRED|RETURN|CLOSED/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /一致性对账/ })).toBeInTheDocument();
  });
});
