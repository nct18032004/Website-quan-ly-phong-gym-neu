import { CalendarOutlined, CarryOutOutlined, TeamOutlined } from "@ant-design/icons";
import { App, Badge, Calendar, Card, Empty, List, Tag, Typography } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { apiGet, apiGetPaginated } from "@/api/client";
import { PageHeader } from "@/components/layout/PageHeader";
import { getErrorMessage } from "@/lib/error";
import { classScheduleStatusLabelVi, ptBookingStatusLabelVi } from "@/lib/statusLabels";
type ClassMine = {
  id: string;
  roomName: string;
  startTime: string;
  endTime: string;
  status: string;
  groupClass: { name: string };
  enrollments: { id: string; status: string }[];
};

type PtRow = {
  id: string;
  status: string;
  scheduledStart: string;
  scheduledEnd: string;
  member: { user: { fullName: string } };
};

type Unified = {
  key: string;
  kind: "CLASS" | "PT";
  start: Dayjs;
  end: Dayjs;
  title: string;
  detail: string;
  status: string;
  statusLabel: string;
};

function dayKey(d: Dayjs) {
  return d.format("YYYY-MM-DD");
}

export function TrainerSchedulePage() {
  const { message } = App.useApp();
  const [panelMonth, setPanelMonth] = useState(() => dayjs());
  const [selected, setSelected] = useState(() => dayjs());
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState<ClassMine[]>([]);
  const [ptRows, setPtRows] = useState<PtRow[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const from = panelMonth.startOf("month").toISOString();
      const to = panelMonth.endOf("month").toISOString();
      const [sch, ptRes] = await Promise.all([
        apiGet<ClassMine[]>(`/class-schedules/trainer/mine`, { from, to }),
        apiGetPaginated<PtRow>("/pt-bookings", {
          page: 1,
          limit: 500,
          from,
          to,
        }),
      ]);
      setClasses(sch);
      setPtRows(ptRes.data);
    } catch (e) {
      message.error(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [message, panelMonth]);

  useEffect(() => {
    void load();
  }, [load]);

  const unified: Unified[] = useMemo(() => {
    const out: Unified[] = [];
    for (const s of classes) {
      const start = dayjs(s.startTime);
      const end = dayjs(s.endTime);
      out.push({
        key: `c-${s.id}`,
        kind: "CLASS",
        start,
        end,
        title: s.groupClass.name,
        detail: `${s.roomName} · ${s.enrollments?.length ?? 0} HV đăng ký`,
        status: s.status,
        statusLabel: classScheduleStatusLabelVi(s.status),
      });
    }
    for (const p of ptRows) {
      const start = dayjs(p.scheduledStart);
      const end = dayjs(p.scheduledEnd);
      out.push({
        key: `p-${p.id}`,
        kind: "PT",
        start,
        end,
        title: `PT — ${p.member.user.fullName}`,
        detail: "Buổi tập cá nhân",
        status: p.status,
        statusLabel: ptBookingStatusLabelVi(p.status),
      });
    }
    out.sort((a, b) => a.start.valueOf() - b.start.valueOf());
    return out;
  }, [classes, ptRows]);

  const countsByDay = useMemo(() => {
    const m = new Map<string, { cls: number; pt: number }>();
    for (const u of unified) {
      const k = dayKey(u.start);
      const cur = m.get(k) ?? { cls: 0, pt: 0 };
      if (u.kind === "CLASS") cur.cls += 1;
      else cur.pt += 1;
      m.set(k, cur);
    }
    return m;
  }, [unified]);

  const agendaDay = useMemo(() => {
    const k = dayKey(selected);
    return unified.filter((u) => dayKey(u.start) === k);
  }, [unified, selected]);

  return (
    <div>
      <PageHeader
        title="Lịch làm việc"
        description="Tổng hợp trực quan: buổi lớp nhóm bạn phụ trách và buổi PT — chọn ngày trên lịch để xem chi tiết."
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <Link to="/trainer/group-classes">
          <Typography.Link>Chi tiết lớp & check-in</Typography.Link>
        </Link>
        <span className="text-slate-300">|</span>
        <Link to="/pt-bookings">
          <Typography.Link>Quản lý trạng thái lịch PT</Typography.Link>
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card loading={loading} className="!rounded-2xl border-slate-100 shadow-sm" styles={{ body: { padding: 12 } }}>
          <Calendar
            fullscreen={false}
            value={panelMonth}
            onPanelChange={(d) => {
              setPanelMonth(d);
              setSelected(d.date(1));
            }}
            onSelect={(d) => setSelected(d)}
            fullCellRender={(date, info) => {
              if (info.type !== "date") return info.originNode;
              const c = countsByDay.get(dayKey(date));
              return (
                <div
                  className={`ant-picker-cell-inner mx-auto flex min-h-[64px] w-full max-w-[76px] flex-col items-center justify-start gap-0.5 rounded-lg px-0.5 py-1 ${
                    dayKey(date) === dayKey(selected) ? "bg-emerald-50 ring-2 ring-emerald-200" : ""
                  }`}
                >
                  <span className="text-sm font-medium">{date.date()}</span>
                  {c ? (
                    <div className="flex flex-wrap justify-center gap-1">
                      {c.cls > 0 ? (
                        <Badge count={c.cls} size="small" color="#7c3aed" title="Lớp nhóm" />
                      ) : null}
                      {c.pt > 0 ? (
                        <Badge count={c.pt} size="small" color="#059669" title="PT" />
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            }}
          />
        </Card>

        <Card
          title={
            <span className="flex items-center gap-2 text-base">
              <CalendarOutlined className="text-emerald-600" />
              {selected.format("DD/MM/YYYY")}
            </span>
          }
          className="!rounded-2xl border-slate-100 shadow-sm"
        >
          {agendaDay.length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có buổi trong ngày này" />
          ) : (
            <List
              size="small"
              dataSource={agendaDay}
              renderItem={(item) => (
                <List.Item className="!px-0">
                  <List.Item.Meta
                    title={
                      <div className="flex flex-wrap items-center gap-2">
                        {item.kind === "CLASS" ? (
                          <Tag icon={<TeamOutlined />} color="purple">
                            Lớp nhóm
                          </Tag>
                        ) : (
                          <Tag icon={<CarryOutOutlined />} color="green">
                            PT
                          </Tag>
                        )}
                        <span className="font-medium text-slate-800">{item.title}</span>
                        <Tag>{item.statusLabel}</Tag>
                      </div>
                    }
                    description={
                      <div className="text-slate-600">
                        {item.start.format("HH:mm")} – {item.end.format("HH:mm")}
                        {item.detail ? <span className="text-slate-500"> · {item.detail}</span> : null}
                      </div>
                    }
                  />
                </List.Item>
              )}
            />
          )}
        </Card>
      </div>

      <Typography.Paragraph type="secondary" className="!mt-6 !text-xs">
        Gợi ý: badge tím = số buổi lớp nhóm, badge xanh = số buổi PT trong ngày đó. Đổi tháng bằng nút trên lịch để tải dữ liệu theo tháng.
      </Typography.Paragraph>
    </div>
  );
}
