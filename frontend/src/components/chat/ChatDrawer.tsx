import {
  CommentOutlined,
  RobotOutlined,
  SendOutlined,
  ThunderboltOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { App, Button, Drawer, FloatButton, Input, Spin, Typography } from "antd";
import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiPost } from "@/api/client";
import { useAuth } from "@/contexts/AuthContext";
import { getErrorMessage } from "@/lib/error";

type ChatLink = { label: string; path: string };

type Turn = { role: "user" | "model"; text: string; links?: ChatLink[] };

const QUICK_ACTIONS: ChatLink[] = [
  { label: "Gói tập", path: "/packages" },
  { label: "Lịch lớp nhóm", path: "/class-schedules" },
  { label: "Đặt PT", path: "/pt-bookings" },
  { label: "HLV", path: "/trainers" },
  { label: "Bài viết", path: "/articles" },
  { label: "Lịch của tôi", path: "/my-schedule" },
];

export function ChatDrawer() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { message } = App.useApp();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<Turn[]>([]);

  const go = useCallback(
    (path: string) => {
      navigate(path);
      setOpen(false);
    },
    [navigate]
  );

  const send = useCallback(async () => {
    const text = input.trim();
    if (!text) return;
    setInput("");
    const nextHist = [...history, { role: "user" as const, text }];
    setHistory(nextHist);
    setLoading(true);
    try {
      const res = await apiPost<{ reply: string; links?: ChatLink[] }>("/chat", {
        message: text,
        history: nextHist.slice(0, -1).map((t) => ({ role: t.role, text: t.text })),
      });
      setHistory((h) => [
        ...h,
        { role: "model", text: res.reply, links: res.links?.length ? res.links : undefined },
      ]);
    } catch (e) {
      message.error(getErrorMessage(e, "Trợ lý không phản hồi"));
      setHistory((h) => h.slice(0, -1));
    } finally {
      setLoading(false);
    }
  }, [history, input, message]);

  if (!user) {
    return null;
  }

  return (
    <>
      <FloatButton
        icon={<CommentOutlined />}
        type="primary"
        shape="circle"
        style={{
          right: 24,
          bottom: 24,
          width: 56,
          height: 56,
          boxShadow: "0 10px 28px -6px rgba(5, 150, 105, 0.55)",
        }}
        tooltip="Trợ lý NEU FitHub"
        onClick={() => setOpen(true)}
      />
      <Drawer
        title={
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md">
              <ThunderboltOutlined />
            </span>
            <div>
              <div className="font-semibold text-slate-800">Trợ lý NEU FitHub</div>
              <div className="text-xs font-normal text-slate-500">Gợi ý nhanh & điều hướng trong app</div>
            </div>
          </div>
        }
        placement="right"
        width={440}
        open={open}
        onClose={() => setOpen(false)}
        classNames={{
          header: "!border-slate-100/90 !py-4",
          body: "!pt-2",
        }}
        className="chat-drawer-neu [&_.ant-drawer-content]:rounded-l-3xl [&_.ant-drawer-content]:shadow-[-12px_0_40px_-12px_rgba(15,23,42,0.18)]"
        styles={{
          body: { display: "flex", flexDirection: "column", paddingBottom: 16 },
        }}
      >
        <div className="mb-3 flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-gradient-to-b from-slate-50/95 via-white to-emerald-50/20 shadow-inner">
          <div className="custom-scrollbar flex flex-1 flex-col gap-3 overflow-y-auto p-4">
            {history.length === 0 && !loading && (
              <div className="flex flex-col gap-3">
                <div className="mr-8 flex gap-2.5 rounded-2xl border border-emerald-100/80 bg-white/95 px-4 py-3.5 shadow-md shadow-emerald-900/5">
                  <RobotOutlined className="mt-0.5 shrink-0 text-lg text-emerald-600" />
                  <div>
                    <Typography.Text className="block text-[15px] leading-relaxed text-slate-800">
                      Xin chào! Mình có thể gợi ý gói tập, lịch lớp, PT và các mục trong app. Bạn muốn bắt đầu từ đâu?
                    </Typography.Text>
                    <Typography.Text type="secondary" className="mt-2 block text-xs">
                      Chọn nhanh bên dưới hoặc nhập câu hỏi.
                    </Typography.Text>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pl-1">
                  {QUICK_ACTIONS.map((a) => (
                    <Button
                      key={a.path + a.label}
                      size="small"
                      type="primary"
                      ghost
                      className="!rounded-full !border-emerald-200 !text-emerald-700 hover:!border-emerald-400 hover:!text-emerald-800"
                      onClick={() => go(a.path)}
                    >
                      {a.label}
                    </Button>
                  ))}
                </div>
              </div>
            )}
            {history.map((t, i) =>
              t.role === "user" ? (
                <div key={i} className="flex justify-end gap-2">
                  <div className="max-w-[90%] rounded-2xl rounded-br-md bg-gradient-to-br from-emerald-600 via-emerald-600 to-teal-700 px-4 py-3 text-[15px] leading-relaxed text-white shadow-lg shadow-emerald-900/20">
                    <div className="flex items-start gap-2">
                      <span className="min-w-0 flex-1 whitespace-pre-wrap">{t.text}</span>
                      <UserOutlined className="mt-0.5 shrink-0 opacity-90" />
                    </div>
                  </div>
                </div>
              ) : (
                <div key={i} className="flex max-w-[95%] flex-col gap-2.5">
                  <div className="rounded-2xl rounded-bl-md border border-slate-100 bg-white px-4 py-3.5 shadow-md shadow-slate-900/[0.06]">
                    <div className="flex items-start gap-2.5">
                      <RobotOutlined className="mt-0.5 shrink-0 text-lg text-emerald-600" />
                      <Typography.Text className="block whitespace-pre-wrap text-[15px] leading-relaxed text-slate-800">
                        {t.text}
                      </Typography.Text>
                    </div>
                  </div>
                  {t.links && t.links.length > 0 ? (
                    <div className="flex flex-wrap gap-2 pl-1">
                      {t.links.map((l) => (
                        <Button
                          key={`${i}-${l.path}-${l.label}`}
                          type="primary"
                          size="small"
                          className="!rounded-full !shadow-sm"
                          onClick={() => go(l.path)}
                        >
                          {l.label}
                        </Button>
                      ))}
                    </div>
                  ) : null}
                </div>
              )
            )}
            {loading && (
              <div className="mr-auto flex items-center gap-3 rounded-2xl border border-slate-100 bg-white px-4 py-3 shadow-sm">
                <Spin size="small" />
                <span className="text-sm text-slate-500">Đang soạn gợi ý…</span>
              </div>
            )}
          </div>
        </div>
        <div className="mt-1 flex gap-2 border-t border-slate-100/90 pt-3">
          <Input.TextArea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Nhập câu hỏi…"
            autoSize={{ minRows: 1, maxRows: 4 }}
            className="!rounded-xl"
            onPressEnter={(e) => {
              if (!e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
          />
          <Button
            type="primary"
            shape="round"
            size="large"
            icon={<SendOutlined />}
            loading={loading}
            className="!flex !h-auto !min-h-[40px] !items-center !justify-center !px-4"
            onClick={() => void send()}
          />
        </div>
      </Drawer>
    </>
  );
}
