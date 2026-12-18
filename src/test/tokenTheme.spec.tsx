import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cleanup, render, screen } from "@testing-library/react";
import { ConfigProvider, Empty } from "antd";
import { afterEach, describe, expect, it } from "vitest";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_ROOT = path.resolve(__dirname, "..");

const readSrcFile = (relativePath: string): string => {
  const fullPath = path.join(SRC_ROOT, relativePath);
  expect(fs.existsSync(fullPath), `缺少文件：src/${relativePath}`).toBe(true);
  return fs.readFileSync(fullPath, "utf8");
};

const loadModule = async <T extends Record<string, unknown>>(
  relativePath: string,
): Promise<T> => {
  const fullPath = path.join(SRC_ROOT, relativePath);
  expect(fs.existsSync(fullPath), `缺少模块文件：src/${relativePath}`).toBe(
    true,
  );
  return (await import(/* @vite-ignore */ `../${relativePath}`)) as T;
};

afterEach(() => {
  cleanup();
});

describe("1. AntD ConfigProvider 主题配置与全中文语言包校验", () => {
  it("应导出符合 UI 规范的 repairAntdTheme 与简体中文 REPAIR_LOCALE", async () => {
    const mod = await loadModule<{
      repairAntdTheme: {
        token?: Record<string, unknown>;
        components?: {
          Table?: Record<string, unknown>;
          Menu?: Record<string, unknown>;
        };
      };
      REPAIR_LOCALE: {
        locale?: string;
        Modal?: { okText?: string; cancelText?: string };
        Table?: { emptyText?: string };
      };
    }>("theme/repairTheme.ts");

    expect(mod.repairAntdTheme).toBeDefined();
    expect(mod.repairAntdTheme.token).toMatchObject({
      colorPrimary: "#3158d5",
      colorSuccess: "#15803d",
      colorWarning: "#b45309",
      colorError: "#b42318",
      colorInfo: "#3158d5",
      colorText: "#1f2937",
      colorTextSecondary: "#667085",
      colorBgLayout: "#f4f6fa",
      colorBorderSecondary: "#e5e9f0",
      borderRadius: 8,
      fontSize: 14,
      fontFamily: 'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif',
    });

    expect(mod.repairAntdTheme.components?.Table).toMatchObject({
      headerBg: "#f8f9fc",
      cellPaddingBlock: 14,
    });
    expect(mod.repairAntdTheme.components?.Menu).toMatchObject({
      darkItemBg: "#172239",
      darkItemSelectedBg: "#2c4170",
    });

    expect(mod.REPAIR_LOCALE).toBeDefined();
    expect(mod.REPAIR_LOCALE.locale).toBe("zh-cn");
    expect(mod.REPAIR_LOCALE.Modal?.okText).toBe("确定");
    expect(mod.REPAIR_LOCALE.Table?.emptyText).toBe("暂无数据");
  });

  it("ConfigProvider 接入 REPAIR_LOCALE 与 repairAntdTheme 后应渲染全中文默认文案，且应用入口已接入", async () => {
    const mod = await loadModule<{
      repairAntdTheme: Record<string, unknown>;
      REPAIR_LOCALE: Record<string, unknown>;
    }>("theme/repairTheme.ts");

    render(
      <ConfigProvider
        locale={mod.REPAIR_LOCALE as never}
        theme={mod.repairAntdTheme as never}
      >
        <Empty />
      </ConfigProvider>,
    );

    expect(
      screen.getByText("暂无数据", { selector: ".ant-empty-description" }),
    ).toBeInTheDocument();

    const appSource = readSrcFile("features/repair/RepairApp.tsx");
    const mainSource = readSrcFile("main.tsx");
    expect(appSource).toContain("repairAntdTheme");
    expect(appSource).toContain("REPAIR_LOCALE");
    expect(
      mainSource.includes("tokens.css") || appSource.includes("tokens.css"),
    ).toBe(true);
  });
});

describe("2. CSS 变量表与 repair.css 去硬编码校验", () => {
  it("src/theme/tokens.css 应完整定义 --rp-* 变量、等宽数字类与减弱动效降级规则", () => {
    const tokensCss = readSrcFile("theme/tokens.css");

    const requiredTokens = [
      "--rp-primary",
      "--rp-primary-hover",
      "--rp-primary-soft",
      "--rp-primary-border",
      "--rp-focus-ring",
      "--rp-canvas",
      "--rp-surface",
      "--rp-surface-subtle",
      "--rp-sidebar",
      "--rp-sidebar-active",
      "--rp-border",
      "--rp-border-subtle",
      "--rp-text",
      "--rp-text-secondary",
      "--rp-text-muted",
      "--rp-success",
      "--rp-success-bg",
      "--rp-success-border",
      "--rp-warning",
      "--rp-warning-bg",
      "--rp-warning-border",
      "--rp-danger",
      "--rp-danger-bg",
      "--rp-danger-border",
      "--rp-ai-accent",
      "--rp-ai-bg",
      "--rp-ai-border",
      "--rp-ai-badge-bg",
      "--rp-radius",
      "--rp-radius-sm",
      "--rp-shadow-float",
      "--rp-ease",
      "--rp-dur-fast",
      "--rp-dur-panel",
    ];

    expect(tokensCss).toContain(":root");
    for (const token of requiredTokens) {
      expect(tokensCss, `tokens.css 缺少变量 ${token}`).toContain(token);
    }

    expect(tokensCss).toMatch(/\.rp-tnum\s*\{[^}]*font-variant-numeric\s*:\s*tabular-nums/s);
    expect(tokensCss).toMatch(/white-space\s*:\s*nowrap/);
    expect(tokensCss).toMatch(/flex-shrink\s*:\s*0/);
    expect(tokensCss).toMatch(/@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/);
  });

  it("src/features/repair/repair.css 不得再硬编码品牌主色，应改用 var(--rp-primary) 等变量", () => {
    const repairCss = readSrcFile("features/repair/repair.css");

    expect(repairCss).not.toMatch(/#3158d5/i);
    expect(repairCss).not.toMatch(/#2546b5/i);
    expect(repairCss).toContain("var(--rp-primary)");
    expect(repairCss).toContain("var(--rp-canvas)");
    expect(repairCss).toContain("var(--rp-border)");
    expect(repairCss).toContain("var(--rp-sidebar)");
  });
});

describe("3. 全中文界面状态显示映射工具校验", () => {
  const assertPureChineseLabel = (label: string, code: string) => {
    expect(label, `状态 ${code} 返回了空文案`).toBeTruthy();
    expect(label, `状态 ${code} 返回文案包含中文`).toMatch(/[\u4e00-\u9fa5]/);
    expect(label, `状态 ${code} 不得裸露内部英文枚举码`).not.toMatch(
      /[A-Z]{2,}|_/,
    );
    expect(label.toUpperCase()).not.toContain(code.toUpperCase());
  };

  it("物流归一化状态、工具日志状态、建议类型与置信度等级应全部映射为中文且不裸露英文枚举码", async () => {
    const mod = await loadModule<{
      getLogisticsStatusLabel: (status: string) => string;
      getToolLogStatusLabel: (status: string) => string;
      getToolLogStatusMeta: (status: string) => { label: string; tone: string };
      getProposalTypeLabel: (type: string) => string;
      getConfidenceLevelLabel: (level: string) => string;
    }>("theme/repairTheme.ts");

    const logisticsStatuses = [
      "CREATED",
      "PICKED_UP",
      "IN_TRANSIT",
      "OUT_FOR_DELIVERY",
      "DELIVERED",
      "EXCEPTION",
      "RETURNED",
      "UNKNOWN",
    ];
    for (const status of logisticsStatuses) {
      assertPureChineseLabel(mod.getLogisticsStatusLabel(status), status);
    }

    const toolLogStatuses = [
      "OK",
      "TRUNCATED",
      "FORBIDDEN",
      "NOT_FOUND",
      "ERROR",
    ];
    for (const status of toolLogStatuses) {
      assertPureChineseLabel(mod.getToolLogStatusLabel(status), status);
    }

    // 关键安全断言：FORBIDDEN 与 NOT_FOUND 必须映射为完全相同的中文文案与语义等级，防止门店探测
    const forbiddenLabel = mod.getToolLogStatusLabel("FORBIDDEN");
    const notFoundLabel = mod.getToolLogStatusLabel("NOT_FOUND");
    expect(forbiddenLabel).toBe(notFoundLabel);
    expect(forbiddenLabel).toBe("无权限或查不到");
    expect(mod.getToolLogStatusLabel("OK")).toBe("查询正常");
    expect(mod.getToolLogStatusLabel("TRUNCATED")).toBe("结果已截断");
    expect(mod.getToolLogStatusLabel("ERROR")).toBe("查询失败");
    expect(mod.getToolLogStatusMeta("FORBIDDEN")).toEqual(
      mod.getToolLogStatusMeta("NOT_FOUND"),
    );

    expect(mod.getLogisticsStatusLabel("IN_TRANSIT")).toBe("运输中");
    expect(mod.getLogisticsStatusLabel("DELIVERED")).toBe("已签收");

    const proposalTypes = [
      "REVIEW_PLAN",
      "REPAIR_PLAN",
      "DISPATCH_SUGGESTION",
      "PURCHASE_SUGGESTION",
      "AFTERSALES_SUGGESTION",
      "LOGISTICS_FOLLOWUP",
      "MANUAL_REVIEW",
    ];
    for (const proposalType of proposalTypes) {
      assertPureChineseLabel(mod.getProposalTypeLabel(proposalType), proposalType);
    }

    const confidenceLevels = ["LOW", "MEDIUM", "HIGH"];
    for (const level of confidenceLevels) {
      assertPureChineseLabel(mod.getConfidenceLevelLabel(level), level);
    }
    expect(mod.getConfidenceLevelLabel("LOW")).toBe("低置信度");
    expect(mod.getConfidenceLevelLabel("MEDIUM")).toBe("中置信度");
    expect(mod.getConfidenceLevelLabel("HIGH")).toBe("高置信度");

    // 未知值兜底亦不得回显英文枚举码
    assertPureChineseLabel(
      mod.getLogisticsStatusLabel("UNEXPECTED_RAW_ENUM"),
      "UNEXPECTED_RAW_ENUM",
    );
    assertPureChineseLabel(
      mod.getToolLogStatusLabel("UNEXPECTED_TOOL_CODE"),
      "UNEXPECTED_TOOL_CODE",
    );
    assertPureChineseLabel(
      mod.getProposalTypeLabel("UNEXPECTED_PROPOSAL"),
      "UNEXPECTED_PROPOSAL",
    );
    assertPureChineseLabel(
      mod.getConfidenceLevelLabel("UNEXPECTED_CONFIDENCE"),
      "UNEXPECTED_CONFIDENCE",
    );
  });
});

describe("4. 新业务域目录与局部 CSS Module 骨架校验", () => {
  it("logistics、agent、aftersales 三个业务域入口与局部 CSS Module 骨架应存在且可正常导入", async () => {
    const logisticsCss = readSrcFile("features/logistics/logistics.module.css");
    const agentCss = readSrcFile("features/agent/agent.module.css");
    const aftersalesCss = readSrcFile("features/aftersales/aftersales.module.css");

    expect(logisticsCss).toContain("var(--rp-surface)");
    expect(logisticsCss).toContain("var(--rp-border)");
    expect(logisticsCss).toContain("tabular-nums");

    expect(agentCss).toContain("var(--rp-ai-bg)");
    expect(agentCss).toContain("var(--rp-ai-border)");
    expect(agentCss).toContain("var(--rp-ai-accent)");
    expect(agentCss).toMatch(/border-left\s*:\s*3px\s+solid\s+var\(--rp-ai-accent\)/);

    expect(aftersalesCss).toContain("var(--rp-danger)");
    expect(aftersalesCss).toContain("tabular-nums");

    const logisticsMod = await loadModule<{
      logisticsStyles: Record<string, string>;
      LOGISTICS_DOMAIN: { key: string; title: string };
    }>("features/logistics/index.ts");
    const agentMod = await loadModule<{
      agentStyles: Record<string, string>;
      AGENT_DOMAIN: { key: string; title: string; visualIsolation: string };
    }>("features/agent/index.ts");
    const aftersalesMod = await loadModule<{
      aftersalesStyles: Record<string, string>;
      AFTERSALES_DOMAIN: { key: string; title: string };
    }>("features/aftersales/index.ts");

    expect(logisticsMod.logisticsStyles).toBeDefined();
    expect(logisticsMod.logisticsStyles.factCard).toBeTruthy();
    expect(logisticsMod.LOGISTICS_DOMAIN.title).toMatch(/[\u4e00-\u9fa5]/);

    expect(agentMod.agentStyles).toBeDefined();
    expect(agentMod.agentStyles.aiCard).toBeTruthy();
    expect(agentMod.AGENT_DOMAIN.visualIsolation).toBe("ai");
    expect(agentMod.AGENT_DOMAIN.title).toMatch(/[\u4e00-\u9fa5]/);

    expect(aftersalesMod.aftersalesStyles).toBeDefined();
    expect(aftersalesMod.aftersalesStyles.reversalAmount).toBeTruthy();
    expect(aftersalesMod.AFTERSALES_DOMAIN.title).toMatch(/[\u4e00-\u9fa5]/);
  });
});
