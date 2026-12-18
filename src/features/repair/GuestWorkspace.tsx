import { ReactNode, useEffect, useState } from "react";
import { Alert, Button, Descriptions, Drawer, Empty, Input, Layout, Menu, Modal, Select, Space, Table, Tag, Timeline, Typography } from "antd";
import { ApartmentOutlined, DashboardOutlined, DownloadOutlined, LoginOutlined, PlusOutlined, SafetyCertificateOutlined, ShopOutlined, TeamOutlined, ToolOutlined } from "@ant-design/icons";
import { useLocation, useNavigate } from "react-router-dom";
import { statusColors, statusNames, TicketStatus } from "./business";

const { Title, Text, Paragraph } = Typography;
// Public examples are deliberately separate from authenticated components and APIs.
// Never populate these records with production responses or member information.
type ExampleTicket = {
  id: string; ticketNo: string; title: string; store: string; category: string;
  status: TicketStatus; priority: string; engineer: string; facility: string;
  description: string; updated: string; cost: number; history: string[];
};
const tickets: ExampleTicket[] = [
  { id: "example-001", ticketNo: "DEMO-001", title: "收银区插座接触不良", store: "示例·湖畔店", category: "插座维修", status: "SUBMITTED", priority: "普通", engineer: "待安排", facility: "收银区墙面插座", description: "收银设备插头偶尔松动，已停用该插座并做好标记，申请检查线路及更换面板。", updated: "11-05 09:20", cost: 0, history: ["门店提交报修，等待总部审核。"] },
  { id: "example-002", ticketNo: "DEMO-002", title: "后厨水槽下水管渗漏", store: "示例·中央店", category: "水管维修", status: "WAITING_PROCUREMENT", priority: "紧急", engineer: "待安排", facility: "后厨清洗水槽", description: "下水接口持续渗水，已临时接水并保持地面干燥。需要采购密封圈和连接管。", updated: "11-04 16:10", cost: 86, history: ["门店提交报修。", "总部审核通过，确认需要采购配件。", "采购清单已登记，等待配件到货。"] },
  { id: "example-003", ticketNo: "DEMO-003", title: "营业区空调制冷效果下降", store: "示例·湖畔店", category: "空调检修", status: "READY_FOR_DISPATCH", priority: "普通", engineer: "待安排", facility: "营业区空调 01", description: "营业区空调运行时有风但制冷不足，滤网已清洁，需要工程师进一步检查。", updated: "11-04 14:30", cost: 0, history: ["门店提交故障描述。", "总部审核通过，无需提前采购，等待派单。"] },
  { id: "example-004", ticketNo: "DEMO-004", title: "门头灯箱局部不亮", store: "示例·社区店", category: "灯具维修", status: "IN_PROGRESS", priority: "普通", engineer: "示例工程师 A", facility: "入口门头灯箱", description: "灯箱右侧灯带不亮，工程师已到店检查电源及灯带连接。", updated: "11-05 10:15", cost: 120, history: ["门店提交报修。", "总部审核并安排示例工程师 A。", "工程师接单，到店后开始维修。"] },
  { id: "example-005", ticketNo: "DEMO-005", title: "仓库门锁无法顺畅闭合", store: "示例·中央店", category: "门锁维修", status: "WAITING_ACCEPTANCE", priority: "普通", engineer: "示例工程师 B", facility: "仓库入口门锁", description: "门锁舌与锁扣偏位，已调整锁扣并反复测试，等待门店确认维修结果。", updated: "11-05 11:00", cost: 80, history: ["门店提交报修，总部审核。", "工程师到店调整锁扣。", "工程师提交维修结果，等待门店验收。"] },
  { id: "example-006", ticketNo: "DEMO-006", title: "操作台照明灯闪烁，影响备餐区域使用", store: "示例·社区店", category: "灯具维修", status: "COMPLETED", priority: "普通", engineer: "示例工程师 A", facility: "后厨操作台照明灯", description: "已更换故障灯管，连续通电测试正常，门店已完成验收。", updated: "11-03 17:40", cost: 65, history: ["门店提交报修。", "工程师更换灯管并提交结果。", "门店确认照明恢复正常，验收完成。"] },
];
const stores = [
  { id: "store-a", name: "示例·湖畔店", code: "DEMO-S01", region: "示例片区一", address: "示例路 18 号（演示地址）", status: "营业中" },
  { id: "store-b", name: "示例·中央店", code: "DEMO-S02", region: "示例片区一", address: "示例广场 2 层（演示地址）", status: "营业中" },
  { id: "store-c", name: "示例·社区店", code: "DEMO-S03", region: "示例片区二", address: "示例街 36 号（演示地址）", status: "营业中" },
];
const assets = [
  { id: "asset-a", name: "营业区空调 01", code: "DEMO-A01", store: "示例·湖畔店", zone: "营业区", condition: "待检修", brand: "—", model: "—" },
  { id: "asset-b", name: "后厨清洗水槽", code: "DEMO-A02", store: "示例·中央店", zone: "后厨", condition: "故障中", brand: "示例品牌", model: "示例型号" },
  { id: "asset-c", name: "入口门头灯箱", code: "DEMO-A03", store: "示例·社区店", zone: "门店入口", condition: "维修中", brand: "—", model: "—" },
  { id: "asset-d", name: "后厨操作台照明灯", code: "DEMO-A04", store: "示例·社区店", zone: "后厨", condition: "正常", brand: "示例品牌", model: "示例型号" },
];
const members = [
  { id: "member-a", name: "示例总部管理员", role: "总部管理员", scope: "全部示例门店", state: "正常" },
  { id: "member-b", name: "示例门店负责人", role: "门店管理员", scope: "示例·湖畔店", state: "正常" },
  { id: "member-c", name: "示例工程师 A", role: "维修工程师", scope: "被指派的工单", state: "正常" },
  { id: "member-d", name: "示例工程师 B", role: "维修工程师", scope: "被指派的工单", state: "已停用" },
];
const sections = [
  { key: "/", icon: <DashboardOutlined />, label: "工作台" },
  { key: "/tickets", icon: <ToolOutlined />, label: "工单工作台" },
  { key: "/hq/reports", icon: <DashboardOutlined />, label: "数据汇总" },
  { key: "/assets", icon: <ApartmentOutlined />, label: "设施管理" },
  { key: "/stores", icon: <ShopOutlined />, label: "门店管理" },
  { key: "/hq/members", icon: <TeamOutlined />, label: "成员与权限" },
];
const loginRoutes = ["/login", "/register", "/password/reset", "/tickets/new", "/profile"];
const statusTag = (value: TicketStatus) => <Tag color={statusColors[value]}>{statusNames[value]}</Tag>;

export default function GuestWorkspace({ login }: { login: ReactNode }) {
  const route = useLocation(), navigate = useNavigate();
  const [loginOpen, setLoginOpen] = useState(loginRoutes.includes(route.pathname));
  const [keyword, setKeyword] = useState("");
  const [assetDetail, setAssetDetail] = useState<typeof assets[number]>();
  const [storeDetail, setStoreDetail] = useState<typeof stores[number]>();
  const section = route.pathname.startsWith("/tickets") || route.pathname.startsWith("/engineer/tasks") ? "/tickets"
    : sections.find(item => item.key !== "/" && route.pathname.startsWith(item.key))?.key || "/";
  const status = new URLSearchParams(route.search).get("status") || "";
  const detailId = route.pathname.match(/^\/tickets\/(example-\d+)$/)?.[1];
  const detail = tickets.find(ticket => ticket.id === detailId);
  const requestLogin = () => setLoginOpen(true);
  const closeLogin = () => {
    setLoginOpen(false);
    if (loginRoutes.includes(route.pathname)) navigate(section === "/tickets" ? "/tickets" : "/", { replace: true });
  };
  useEffect(() => { if (loginRoutes.includes(route.pathname)) setLoginOpen(true); }, [route.pathname]);
  useEffect(() => { setKeyword(""); setAssetDetail(undefined); setStoreDetail(undefined); }, [section]);
  const showTicket = (ticket: ExampleTicket) => navigate("/tickets/" + ticket.id + route.search);
  const filterStatus = (value: string) => navigate("/tickets" + (value ? "?status=" + value : ""));
  const visibleTickets = tickets.filter(ticket => (!status || ticket.status === status)
    && [ticket.title, ticket.ticketNo, ticket.store, ticket.category].some(value => value.includes(keyword.trim())));
  const tableColumns = [
    { title: "工单 / 故障", key: "title", width: 310, render: (_: unknown, ticket: ExampleTicket) => <>
      <Button type="link" className="demo-ticket-link" onClick={() => showTicket(ticket)}>{ticket.title}</Button>
      <div className="secondary">{ticket.ticketNo} · {ticket.category}</div></> },
    { title: "门店", dataIndex: "store", width: 150 },
    { title: "状态", dataIndex: "status", width: 140, render: statusTag },
    { title: "优先级", dataIndex: "priority", width: 90, render: (value: string) => value === "紧急" ? <Tag color="red">紧急</Tag> : value },
    { title: "工程师", dataIndex: "engineer", width: 150 },
    { title: "操作", key: "actions", width: 130, render: (_: unknown, ticket: ExampleTicket) => <Space size={0}>
      <Button type="link" onClick={() => showTicket(ticket)}>查看</Button><Button type="link" onClick={requestLogin}>处理</Button></Space> },
  ];
  const heading = (title: string, description: string, action: string, icon = <PlusOutlined />) => <div className="page-heading">
    <div><span className="eyebrow">访客浏览 · 示例内容</span><Title level={2}>{title}</Title><Text type="secondary">{description}</Text></div>
    <Button type="primary" aria-label={action} icon={icon} onClick={requestLogin}>{action}</Button>
  </div>;
  const ticketTable = (rows: ExampleTicket[]) => <Table rowKey="id" columns={tableColumns} dataSource={rows} scroll={{ x: 970 }}
    pagination={false} locale={{ emptyText: <Empty description="没有符合条件的示例工单" /> }} />;
  return <>
    <Layout className="repair-shell guest-shell">
      <Layout.Sider width={224} className="repair-sidebar" breakpoint="lg" collapsedWidth={0}>
        <div className="brand"><ToolOutlined /><strong>门店设施报修</strong></div>
        <span className="nav-caption">功能预览</span>
        <Menu theme="dark" mode="inline" selectedKeys={[section]} items={sections} onClick={({ key }) => navigate(key)} />
        <div className="sidebar-footer"><SafetyCertificateOutlined /> 访客示例空间</div>
      </Layout.Sider>
      <Layout>
        <header className="repair-header">
          <div className="mobile-brand"><ToolOutlined /> 门店设施报修</div>
          <span className="header-caption">门店设施报修 · 功能预览</span>
          <Space><Tag>访客</Tag><Button aria-label="登录" icon={<LoginOutlined />} onClick={requestLogin}>登录</Button></Space>
        </header>
        <nav className="guest-mobile-nav" aria-label="示例页面导航">
          {sections.map(item => <Button key={item.key} type={section === item.key ? "primary" : "text"} onClick={() => navigate(item.key)}>{item.label}</Button>)}
        </nav>
        <main className="repair-main">
          <Alert className="scope-note" type="info" showIcon message="当前为示例预览，可自由浏览；登录后可处理真实业务。"
            description="下方门店、工单、人员与费用均为虚构示例。新增、修改、上传和导出需先登录。" />
          {section === "/" && <>
            {heading("门店维修工作台", "从故障上报到维修验收，查看各阶段的协作方式。", "提交报修")}
            <div className="metric-grid">
              {(["SUBMITTED", "WAITING_PROCUREMENT", "READY_FOR_DISPATCH", "WAITING_ACCEPTANCE"] as TicketStatus[]).map(value =>
                <button className="metric" key={value} onClick={() => filterStatus(value)}><span>{statusNames[value]}</span>
                  <strong>{tickets.filter(ticket => ticket.status === value).length}</strong><small>查看示例工单 →</small></button>)}
            </div>
            <section className="work-panel table-panel"><div className="table-toolbar"><strong>待协调事项 <span className="count">5</span></strong>
              <Button type="link" onClick={() => navigate("/tickets")}>查看全部工单</Button></div>{ticketTable(tickets.filter(ticket => ticket.status !== "COMPLETED"))}</section>
            <section className="work-panel"><div className="panel-heading"><Title level={4}>维修协作流程</Title>
              <Text type="secondary">浏览任意工单可查看对应阶段和处理记录。</Text></div>
              <div className="panel-body demo-process">门店报修 <span>→</span> 总部审核 <span>→</span> 采购与派单 <span>→</span> 工程师维修 <span>→</span> 门店验收</div></section>
          </>}
          {section === "/tickets" && <>
            {heading("工单工作台", "按状态筛选示例工单，点击故障名称查看详情。", "提交报修")}
            <section className="work-panel table-panel">
              <div className="table-toolbar demo-filters"><Input allowClear aria-label="搜索示例工单" placeholder="搜索工单、门店或维修类别" value={keyword} onChange={event => setKeyword(event.target.value)} />
                <Select aria-label="筛选工单状态" value={status} onChange={filterStatus} options={[{ value: "", label: "全部状态" }, ...Array.from(new Set(tickets.map(ticket => ticket.status))).map(value => ({ value, label: statusNames[value] }))]} />
                <Button onClick={() => { setKeyword(""); filterStatus(""); }}>重置</Button></div>
              {ticketTable(visibleTickets)}<div className="demo-table-note">共 {visibleTickets.length} 条示例工单</div></section>
          </>}
          {section === "/stores" && <>
            {heading("门店管理", "查看门店资料和关联工单，了解多门店协作范围。", "新增门店")}
            <section className="work-panel table-panel"><Table rowKey="id" dataSource={stores} pagination={false} scroll={{ x: 740 }} columns={[
              { title: "门店", key: "name", render: (_, row) => <><Button type="link" className="demo-ticket-link" onClick={() => setStoreDetail(row)}>{row.name}</Button><div className="secondary">{row.code}</div></> },
              { title: "片区", dataIndex: "region" }, { title: "地址", dataIndex: "address" },
              { title: "状态", dataIndex: "status", render: value => <Tag color="green">{value}</Tag> },
              { title: "操作", key: "action", render: (_, row) => <Space size={0}><Button type="link" onClick={() => setStoreDetail(row)}>查看</Button><Button type="link" onClick={requestLogin}>编辑</Button></Space> },
            ]} /></section>
          </>}
          {section === "/assets" && <>
            {heading("设施管理", "查看设施档案、所在区域及使用状态。", "登记设施")}
            <section className="work-panel table-panel"><Table rowKey="id" dataSource={assets} pagination={false} scroll={{ x: 820 }} columns={[
              { title: "设施 / 编号", key: "name", render: (_, row) => <><Button type="link" className="demo-ticket-link" onClick={() => setAssetDetail(row)}>{row.name}</Button><div className="secondary">{row.code}</div></> },
              { title: "所属门店", dataIndex: "store" }, { title: "区域", dataIndex: "zone" },
              { title: "状态", dataIndex: "condition", render: value => <Tag color={value === "正常" ? "green" : "orange"}>{value}</Tag> },
              { title: "操作", key: "action", render: (_, row) => <Space size={0}><Button type="link" onClick={() => setAssetDetail(row)}>档案</Button><Button type="link" onClick={requestLogin}>编辑</Button></Space> },
            ]} /></section>
          </>}
          {section === "/hq/members" && <>
            {heading("成员与权限", "总部、门店管理员和工程师按职责协作。以下为虚构人员。", "添加成员工作邮箱")}
            <section className="work-panel table-panel"><Table rowKey="id" dataSource={members} pagination={false} scroll={{ x: 740 }} columns={[
              { title: "成员", dataIndex: "name" }, { title: "角色", dataIndex: "role" }, { title: "业务范围", dataIndex: "scope" },
              { title: "状态", dataIndex: "state", render: value => <Tag color={value === "正常" ? "green" : undefined}>{value}</Tag> },
              { title: "操作", key: "action", render: (_, row) => <Space size={0}><Button type="link" onClick={requestLogin}>调整权限</Button><Button type="link" onClick={requestLogin}>{row.state === "正常" ? "停用" : "启用"}</Button></Space> },
            ]} /></section>
          </>}
          {section === "/hq/reports" && <>
            {heading("数据汇总", "统计范围为当前 6 条示例工单，费用均为演示数据。", "导出报表", <DownloadOutlined />)}
            <div className="metric-grid">{[
              ["示例工单", tickets.length], ["处理中", tickets.filter(ticket => ticket.status !== "COMPLETED").length],
              ["已完成", tickets.filter(ticket => ticket.status === "COMPLETED").length], ["示例费用（元）", tickets.reduce((sum, ticket) => sum + ticket.cost, 0)],
            ].map(([label, value]) => <div className="metric" key={label}><span>{label}</span><strong>{value}</strong><small>仅统计示例内容</small></div>)}</div>
            <section className="work-panel table-panel"><div className="panel-heading"><Title level={4}>门店维修汇总</Title></div>
              <Table rowKey="id" dataSource={stores.map(store => ({ ...store, count: tickets.filter(ticket => ticket.store === store.name).length,
                completed: tickets.filter(ticket => ticket.store === store.name && ticket.status === "COMPLETED").length,
                cost: tickets.filter(ticket => ticket.store === store.name).reduce((sum, ticket) => sum + ticket.cost, 0) }))} pagination={false} scroll={{ x: 580 }} columns={[
                { title: "门店", dataIndex: "name" }, { title: "工单数", dataIndex: "count" }, { title: "已完成", dataIndex: "completed" },
                { title: "示例费用（元）", dataIndex: "cost", render: value => value.toFixed(2) },
              ]} /></section>
          </>}
        </main>
      </Layout>
    </Layout>
    <Drawer title="示例工单详情" width="min(680px, 100vw)" open={!!detail} onClose={() => navigate("/tickets" + route.search)}>
      {detail && <><Tag color="blue">虚构示例</Tag><Title level={4}>{detail.title}</Title><Paragraph type="secondary">{detail.ticketNo}</Paragraph>
        <Descriptions column={1} size="small" bordered items={[
          { key: "store", label: "报修门店", children: detail.store }, { key: "category", label: "维修类别", children: detail.category },
          { key: "facility", label: "报修设施", children: detail.facility }, { key: "status", label: "当前状态", children: statusTag(detail.status) },
          { key: "priority", label: "优先级", children: detail.priority }, { key: "engineer", label: "工程师", children: detail.engineer },
          { key: "description", label: "故障 / 处理说明", children: detail.description },
          { key: "cost", label: "示例费用", children: detail.cost ? `¥${detail.cost.toFixed(2)}` : "暂未登记" },
          { key: "updated", label: "示例更新时间", children: detail.updated },
        ]} />
        <Title level={5} className="spaced">处理记录</Title><Timeline items={detail.history.map(children => ({ children }))} />
        <Space wrap><Button type="primary" onClick={requestLogin}>{detail.status === "SUBMITTED" ? "审核工单" : detail.status === "READY_FOR_DISPATCH" ? "安排派单" : detail.status === "WAITING_ACCEPTANCE" ? "确认验收" : "处理工单"}</Button>
          <Button onClick={requestLogin}>上传照片</Button><Button onClick={requestLogin}>编辑工单</Button></Space>
      </>}
    </Drawer>
    <Drawer title="示例门店详情" width="min(520px, 100vw)" open={!!storeDetail} onClose={() => setStoreDetail(undefined)}>
      {storeDetail && <><Tag color="blue">虚构示例</Tag><Title level={4}>{storeDetail.name}</Title><Descriptions column={1} items={[
        { key: "code", label: "门店编号", children: storeDetail.code }, { key: "region", label: "片区", children: storeDetail.region },
        { key: "address", label: "地址", children: storeDetail.address },
      ]} /><Title level={5}>关联工单</Title>{tickets.filter(ticket => ticket.store === storeDetail.name).map(ticket =>
        <p key={ticket.id}><Button type="link" className="demo-ticket-link" onClick={() => { setStoreDetail(undefined); showTicket(ticket); }}>{ticket.title}</Button></p>)}
        <Button type="primary" onClick={requestLogin}>编辑门店</Button></>}
    </Drawer>
    <Drawer title="示例设施档案" width="min(520px, 100vw)" open={!!assetDetail} onClose={() => setAssetDetail(undefined)}>
      {assetDetail && <><Tag color="blue">虚构示例</Tag><Title level={4}>{assetDetail.name}</Title><Descriptions column={1} items={[
        { key: "code", label: "设施编号", children: assetDetail.code }, { key: "store", label: "所属门店", children: assetDetail.store },
        { key: "zone", label: "所在区域", children: assetDetail.zone }, { key: "condition", label: "使用状态", children: assetDetail.condition },
        { key: "brand", label: "品牌", children: assetDetail.brand }, { key: "model", label: "型号", children: assetDetail.model },
      ]} /><Space><Button type="primary" onClick={requestLogin}>提交报修</Button><Button onClick={requestLogin}>编辑设施</Button></Space></>}
    </Drawer>
    <Modal title="登录工作台" open={loginOpen} onCancel={closeLogin} footer={null} width={400} zIndex={1200} centered destroyOnClose className="guest-login-modal">
      {login}
    </Modal>
  </>;
}
