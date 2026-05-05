import { CheckCircleOutlined, LoginOutlined } from "@ant-design/icons";
import { App, Alert, Button, Input, Table, Typography } from "antd";
import dayjs from "dayjs";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiGet, apiGetPaginated, apiPost } from "@/api/client";
import type { ColumnsType } from "antd/es/table";
import { checkInSourceLabel } from "@/lib/checkInLabels";
import { getErrorMessage } from "@/lib/error";

interface MyCheckInRow {
  id: string;
  checkedInAt: string;
  checkedOutAt?: string | null;
  source: string;
  note?: string | null;
}

interface MemberOverviewSlice {
  activeSubscriptions: Array<{ id: string; status: string; package: { name: string } }>;
}

export function MemberGymCheckInPage() {
  const { message } = App.useApp();
  const [loading, setLoading] = useState(true);
  const [ovLoading, setOvLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [rows, setRows] = useState<MyCheckInRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(15);
  const [note, setNote] = useState("");
  const [memberOv, setMemberOv] = useState<MemberOverviewSlice | null>(null);

  const canSelfCheckIn =
    memberOv?.activeSubscriptions.some((s) => s.status === "ACTIVE") ?? false;

  const fetchOverview = useCallback(async () => {
    setOvLoading(true);
    try {
      const d = await apiGet<MemberOverviewSlice>("/reports/member-overview");
      setMemberOv(d);
    } catch {
      setMemberOv(null);
    } finally {
      setOvLoading(false);
    }
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGetPaginated<MyCheckInRow>("/check-ins/me", { page, limit });
      setRows(res.data);
      setTotal(res.meta.total);
    } finally {
      setLoading(false);
    }
  }, [page, limit]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const columns: ColumnsType<MyCheckInRow> = [
    {
      title: "Thời điểm vào",
      key: "in",
      render: (_, r) => dayjs(r.checkedInAt).format("DD/MM/YYYY HH:mm"),
    },
    {
      title: "Ra",
      key: "out",
      render: (_, r) =>
        r.checkedOutAt ? dayjs(r.checkedOutAt).format("DD/MM/YYYY HH:mm") : "—",
    },
    {
      title: "Loại",
      key: "src",
      render: (_, r) => checkInSourceLabel(r.source),
    },
  ];

  return (
    <div>
      <Typography.Title level={4} className="!mb-2 !mt-0">
        Check-in phòng gym
      </Typography.Title>
      <Typography.Paragraph type="secondary" className="!mb-4">
        <strong>Buổi lớp nhóm:</strong> vào <Typography.Link href="/my-schedule">Lịch của tôi</Typography.Link>{" "}
        và gửi <strong>yêu cầu check-in</strong> để huấn luyện viên buổi đó xác nhận.
      </Typography.Paragraph>
      <Typography.Paragraph type="secondary" className="!mb-4">
        <strong>Chỉ vào tập phòng</strong> (không gắn buổi lớp): nếu bạn có{" "}
        <strong>gói đang ACTIVE còn hạn</strong>, có thể tự xác nhận có mặt tối đa một lần mỗi ngày. Đây là{" "}
        <strong>tự khai báo lên hệ thống</strong>, không có bước duyệt riêng; lễ tân vẫn có thể ghi nhận
        check-in tại quầy khi cần.
      </Typography.Paragraph>

      <Alert
        type="info"
        showIcon
        className="mb-4"
        message="Buổi PT"
        description="Check-in buổi PT do huấn luyện viên xác nhận trong mục đặt lịch / thông báo, không dùng nút này."
      />

      {!ovLoading && !canSelfCheckIn ? (
        <Alert
          type="warning"
          showIcon
          className="mb-4"
          message="Chưa có gói tập phù hợp"
          description={
            <>
              Cần ít nhất một gói trạng thái <strong>ACTIVE</strong> còn hạn mới dùng được xác nhận đến tập
              tại đây.{" "}
              <Link to="/packages" className="text-brand-600">
                Đăng ký / xem gói tập
              </Link>
              .
            </>
          }
        />
      ) : null}

      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <Typography.Text strong className="mb-3 block">
          Xác nhận đã đến tập hôm nay
        </Typography.Text>
        <Input.TextArea
          className="mb-3"
          rows={2}
          maxLength={255}
          showCount
          placeholder="Ghi chú (tuỳ chọn)"
          value={note}
          disabled={ovLoading || !canSelfCheckIn}
          onChange={(e) => setNote(e.target.value)}
        />
        <Button
          type="primary"
          size="large"
          icon={<LoginOutlined />}
          loading={submitting}
          disabled={ovLoading || !canSelfCheckIn}
          onClick={async () => {
            setSubmitting(true);
            try {
              await apiPost("/check-ins/me", { note: note.trim() || undefined });
              message.success("Đã xác nhận đến tập phòng hôm nay");
              setNote("");
              fetchData();
              fetchOverview();
            } catch (e) {
              message.error(getErrorMessage(e));
            } finally {
              setSubmitting(false);
            }
          }}
        >
          Xác nhận đến tập
        </Button>
      </div>

      <Typography.Title level={5} className="!mb-3 flex items-center gap-2 !mt-8">
        <CheckCircleOutlined /> Lịch sử ra vào của bạn
      </Typography.Title>
      <Table<MyCheckInRow>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={{
          current: page,
          pageSize: limit,
          total,
          showSizeChanger: false,
          onChange: (p) => setPage(p),
        }}
      />
    </div>
  );
}
