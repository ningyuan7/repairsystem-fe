import { useEffect, useState } from "react";
import { Alert, Button, Form, Input, Modal, Result, Typography } from "antd";
import { api, errorText, LoginResult, saveTokens } from "./api";

export default function Registration({ onClose, onLogin, onUseEmail }: {
  onClose: () => void;
  onLogin: () => void;
  onUseEmail: (email: string) => void;
}) {
  const [form] = Form.useForm();
  const [busy, setBusy] = useState(false), [sending, setSending] = useState(false);
  const [wait, setWait] = useState(0), [error, setError] = useState("");
  const [sentTo, setSentTo] = useState(""), [registeredEmail, setRegisteredEmail] = useState("");
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(value => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  return <Modal open title="注册工作账号" footer={null}
    closable={!busy && !sending} maskClosable={!busy && !sending} keyboard={!busy && !sending}
    onCancel={() => !busy && !sending && onClose()}>
    {registeredEmail ? <Result status="success" title="账号已注册"
      subTitle="自动登录暂未完成，请返回登录页使用刚设置的密码。"
      extra={<Button type="primary" onClick={() => onUseEmail(registeredEmail)}>前往登录</Button>}>
      {error && <Alert type="warning" showIcon message={error} />}
    </Result> : <>
      <Typography.Paragraph type="secondary">
        使用总部已添加的工作邮箱注册，无需邀请码。角色和负责门店由总部分配。
      </Typography.Paragraph>
      {error && <Alert className="form-alert" showIcon type="error" message={error} />}
      {sentTo && <Alert className="form-alert" showIcon type="success"
        message={`验证码已发送至 ${sentTo}，请检查收件箱或垃圾邮件。`} />}
      <Form form={form} name="repair-registration" layout="vertical" requiredMark={false}
        disabled={busy} onValuesChange={changed => {
          if ("email" in changed) { setSentTo(""); form.setFieldValue("code", ""); }
        }}
        onFinish={async values => {
          const email = values.email.trim().toLowerCase();
          setBusy(true); setError("");
          let registered = false;
          try {
            await api("/auth/register", { method: "POST", anonymous: true,
              body: { email, code: values.code, displayName: values.displayName.trim(), password: values.password } });
            registered = true;
            const result = await api<LoginResult>("/auth/login", { method: "POST", anonymous: true,
              body: { identifierType: "EMAIL", identifier: email, password: values.password } });
            saveTokens(result.token);
            onLogin();
          } catch (err) {
            if (registered) setRegisteredEmail(email);
            setError(errorText(err));
          } finally { setBusy(false); }
        }}>
        <Form.Item name="email" label="工作邮箱" rules={[
          { required: true, type: "email", max: 128, whitespace: true, message: "请输入总部添加的工作邮箱" },
        ]}>
          <Input autoComplete="email" autoFocus placeholder="请输入总部添加的邮箱" disabled={sending || busy} />
        </Form.Item>
        <Form.Item name="code" label="邮箱验证码" rules={[
          { required: true, pattern: /^[0-9]{6}$/, message: "请输入邮箱收到的6位验证码" },
        ]}>
          <Input inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="6位数字"
            suffix={<Button type="link" size="small" loading={sending} disabled={busy || wait > 0}
              onClick={async () => {
                setError("");
                try {
                  const values = await form.validateFields(["email"]);
                  const email = values.email.trim().toLowerCase();
                  setSending(true);
                  const result = await api<{ resendAfterSeconds: number }>("/auth/send-code", {
                    method: "POST", anonymous: true,
                    body: { identifierType: "EMAIL", identifier: email, scene: "REGISTER" },
                  });
                  setSentTo(email);
                  setWait(Math.max(1, result.resendAfterSeconds || 60));
                } catch (err) { if (err instanceof Error) setError(errorText(err)); }
                finally { setSending(false); }
              }}>{wait ? `${wait}秒后重发` : "发送验证码"}</Button>} />
        </Form.Item>
        <Form.Item name="displayName" label="显示姓名" rules={[
          { required: true, whitespace: true, max: 64, message: "请输入姓名，不超过64字" },
        ]}>
          <Input autoComplete="name" placeholder="用于报修、派单和操作记录" />
        </Form.Item>
        <Form.Item name="password" label="设置密码" extra="至少8位，包含字母和数字，最多72个UTF-8字节。"
          rules={[{ required: true, pattern: /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/, message: "密码至少8位，包含字母和数字" },
            { validator: (_, value) => !value || new TextEncoder().encode(value).length <= 72
              ? Promise.resolve() : Promise.reject(new Error("密码最多72个UTF-8字节")) }]}>
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Form.Item name="confirmation" label="确认密码" dependencies={["password"]} rules={[
          { required: true, message: "请再次输入密码" },
          ({ getFieldValue }) => ({ validator: (_, value) => !value || value === getFieldValue("password")
            ? Promise.resolve() : Promise.reject(new Error("两次输入的密码不同")) }),
        ]}>
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Button type="primary" block htmlType="submit" loading={busy} disabled={sending}>注册并登录</Button>
      </Form>
      <Typography.Paragraph type="secondary" className="spaced">
        邮箱尚未添加或注册资格已过期？请联系总部管理员重新添加，有效期为72小时。
      </Typography.Paragraph>
      <Button type="link" disabled={busy || sending} onClick={onClose}>已有账号，返回登录</Button>
    </>}
  </Modal>;
}
