import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  MailOutlined,
  PhoneOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
  ThunderboltOutlined,
  UserOutlined,
} from "@ant-design/icons";
import {
  Alert,
  Avatar,
  Button,
  Card,
  Col,
  Descriptions,
  Divider,
  Drawer,
  Empty,
  Row,
  Spin,
  Steps,
  Tag,
  Typography,
} from "antd";
import { Link } from "react-router-dom";
import { RichHtmlContent } from "@/components/common/RichHtmlContent";
import type { MembershipPackageDetail, PackageDetailTrainer } from "./packageDetailTypes";

function trainerAvatarSrc(url: string | null | undefined): string | undefined {
  const u = url?.trim();
  if (!u) return undefined;
  if (u.startsWith("http://") || u.startsWith("https://") || u.startsWith("data:image/")) return u;
  return undefined;
}

function TrainerCardAvatar({ t }: { t: PackageDetailTrainer }) {
  const src = trainerAvatarSrc(t.avatarUrl);
  const initial = t.fullName?.trim().charAt(0)?.toUpperCase() || "?";
  if (src) {
    return <Avatar size={64} src={src} style={{ flexShrink: 0 }} />;
  }
  return (
    <Avatar
      size={64}
      style={{
        flexShrink: 0,
        background: "linear-gradient(135deg, #0d9488 0%, #6366f1 100%)",
        fontSize: 22,
        fontWeight: 600,
      }}
    >
      {initial}
    </Avatar>
  );
}

const PT_PROCESS_STEPS = [
  {
    title: "Đánh giá & mục tiêu",
    description: "Trao đổi thể trạng, tiền sử tập luyện và mục tiêu (giảm mỡ, tăng cơ, sức khỏe…) với HLV.",
  },
  {
    title: "Lộ trình cá nhân",
    description: "HLV xây dựng chương trình phù hợp trình độ — tần suất buổi PT và gợi ý tập phòng gym.",
  },
  {
    title: "Buổi tập 1-1",
    description: "Hướng dẫn kỹ thuật, tư thế và tiến độ tải; điều chỉnh realtime để tập an toàn, hiệu quả.",
  },
  {
    title: "Theo dõi & tối ưu",
    description: "Đánh giá định kỳ, cập nhật bài tập theo tiến độ. Check-in buổi PT theo quy định phòng tập.",
  },
];

const PT_VALUE_POINTS = [
  "HLV được phân công / đề xuất theo gói — đồng bộ với lịch phòng gym.",
  "Ưu tiên an toàn: khởi động, tải tập và hồi phục phù hợp thể trạng.",
  "Linh hoạt đặt lịch trong khung giờ còn chỗ (theo chính sách từng cơ sở).",
  "Không thay thế tư vấn y khoa — có vấn đề sức khỏe nên tham khảo bác sĩ.",
];

type Props = {
  open: boolean;
  loading: boolean;
  pkg: MembershipPackageDetail | null;
  onClose: () => void;
  packageTypeLabel: (t: string) => string;
  /** Khi là MEMBER, hiển thị gợi ý bước tiếp theo (lịch lớp / PT). */
  viewerRole?: string | null;
};

export function PackageDetailDrawer({
  open,
  loading,
  pkg,
  onClose,
  packageTypeLabel,
  viewerRole,
}: Props) {
  const p = pkg;
  const priceStr = p ? `${Number(p.price).toLocaleString("vi-VN")} ₫` : "";
  const hasPt = p ? p.ptSessionsIncluded > 0 : false;
  const typeLabel = p ? packageTypeLabel(p.packageType) : "";

  return (
    <Drawer
      title={
        <span className="text-base font-semibold text-slate-800">
          {loading ? "Đang tải…" : p?.name ?? "Chi tiết gói"}
        </span>
      }
      placement="right"
      width={Math.min(520, typeof window !== "undefined" ? window.innerWidth - 24 : 520)}
      open={open}
      onClose={onClose}
      destroyOnClose
      classNames={{ body: "!p-0" }}
    >
      {loading ? (
        <div className="flex justify-center py-24">
          <Spin size="large" />
        </div>
      ) : !p ? (
        <div className="p-6">
          <Empty description="Không tải được chi tiết gói" />
        </div>
      ) : (
        <div className="px-6 pb-8 pt-2">
          <div className="mb-5 rounded-2xl border border-emerald-100/80 bg-gradient-to-br from-emerald-50/90 via-white to-slate-50/80 p-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="text-2xl font-bold tracking-tight text-emerald-800">{priceStr}</div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                  <Tag className="!m-0 border-slate-200 bg-white">{typeLabel}</Tag>
                  <span>
                    <ClockCircleOutlined className="mr-1 opacity-70" />
                    {p.durationDays} ngày
                  </span>
                </div>
              </div>
              {p.isActive ? (
                <Tag color="success" className="!m-0">
                  Đang mở đăng ký
                </Tag>
              ) : (
                <Tag className="!m-0">Tạm ngưng</Tag>
              )}
            </div>
          </div>

          <Typography.Title level={5} className="!mb-2 !mt-0 !text-slate-800">
            Tổng quan gói
          </Typography.Title>
          {p.description?.trim() ? (
            <div className="mb-5">
              <RichHtmlContent html={p.description.trim()} className="!text-slate-600 !leading-relaxed" />
            </div>
          ) : (
            <Typography.Paragraph className="!mb-5 !text-slate-600 !leading-relaxed">
              Phòng gym chưa cập nhật mô tả chi tiết cho gói này. Liên hệ lễ tân để được tư vấn trực tiếp.
            </Typography.Paragraph>
          )}

          <Descriptions column={1} size="small" className="!mb-6" bordered>
            <Descriptions.Item label="Buổi PT kèm">
              <span className="font-medium text-slate-800">{p.ptSessionsIncluded}</span>
            </Descriptions.Item>
            <Descriptions.Item label="Lớp nhóm">
              {p.includesGroupClasses ? (
                <span>
                  <CheckCircleOutlined className="mr-1 text-sky-500" />
                  Có
                  {p.maxGroupClassesPerMonth != null ? (
                    <span className="text-slate-500"> — tối đa ~{p.maxGroupClassesPerMonth} buổi/tháng (theo cấu hình)</span>
                  ) : null}
                </span>
              ) : (
                <span className="text-slate-500">Không bao gồm trong gói</span>
              )}
            </Descriptions.Item>
          </Descriptions>

          {p.includesGroupClasses ? (
            <>
              <Divider className="!my-6" />
              <Typography.Title level={5} className="!mb-3 !flex !items-center !gap-2 !text-slate-800">
                <TeamOutlined className="text-sky-600" />
                Lớp nhóm (Group class)
              </Typography.Title>
              <ul className="mb-2 list-none space-y-2 pl-0 text-sm text-slate-600">
                <li className="flex gap-2">
                  <CheckCircleOutlined className="mt-0.5 shrink-0 text-emerald-500" />
                  Tham gia các lớp theo lịch phòng (Yoga, Aerobic, v.v. — tùy cơ sở).
                </li>
                <li className="flex gap-2">
                  <CheckCircleOutlined className="mt-0.5 shrink-0 text-emerald-500" />
                  Đăng ký / hủy buổi theo quy định trên hệ thống; ưu tiên chỗ còn trống.
                </li>
              </ul>
              {viewerRole === "MEMBER" ? (
                <div className="mt-4 rounded-xl border border-sky-100 bg-sky-50/60 p-3">
                  <Typography.Text className="text-sm text-slate-700">
                    Khi gói đã kích hoạt: vào{" "}
                    <Link to="/my-schedule?section=classes" className="font-medium text-brand-600">
                      Lịch tập → Danh sách lớp nhóm
                    </Link>{" "}
                    để tìm buổi và ghi danh.
                  </Typography.Text>
                  <div className="mt-2">
                    <Link to="/my-schedule?section=classes">
                      <Button type="primary" size="small" icon={<TeamOutlined />}>
                        Mở lịch lớp
                      </Button>
                    </Link>
                  </div>
                </div>
              ) : null}
            </>
          ) : null}

          {hasPt ? (
            <>
              <Divider className="!my-6" />
              <Typography.Title level={5} className="!mb-3 !flex !items-center !gap-2 !text-slate-800">
                <ThunderboltOutlined className="text-amber-500" />
                Personal Training (PT) — {p.ptSessionsIncluded} buổi
              </Typography.Title>

              <Alert
                type="info"
                showIcon
                className="!mb-5 !rounded-xl border-sky-100 bg-sky-50/80"
                message="Chương trình kèm huấn luyện viên cá nhân"
                description={`Gói bao gồm ${p.ptSessionsIncluded} buổi PT 1-1 trong thời hạn vé. Buổi PT giúp bạn tập đúng kỹ thuật, an toàn và đạt mục tiêu nhanh hơn so với tập tự do.`}
              />

              <Typography.Text className="mb-2 block text-sm font-semibold text-slate-700">
                Quy trình chuẩn NEU FitHub
              </Typography.Text>
              <Steps
                direction="vertical"
                size="small"
                current={-1}
                className="package-detail-steps !mb-6"
                items={PT_PROCESS_STEPS.map((s) => ({ title: s.title, description: s.description }))}
              />

              <Typography.Text className="mb-2 block text-sm font-semibold text-slate-700">
                Lợi ích & lưu ý
              </Typography.Text>
              <ul className="mb-6 space-y-2 text-sm text-slate-600">
                {PT_VALUE_POINTS.map((line) => (
                  <li key={line} className="flex gap-2">
                    <SafetyCertificateOutlined className="mt-0.5 shrink-0 text-emerald-600" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>

              {p.ptProgramDescription?.trim() ? (
                <Card
                  size="small"
                  title={
                    <span className="text-slate-800">
                      <UserOutlined className="mr-2 text-violet-600" />
                      Nội dung chương trình PT (theo phòng gym)
                    </span>
                  }
                  className="!mb-6 !rounded-xl !border-violet-100 !bg-violet-50/40"
                >
                  <RichHtmlContent
                    html={p.ptProgramDescription.trim()}
                    className="!text-sm !leading-relaxed !text-slate-700"
                  />
                </Card>
              ) : null}

              <Typography.Title level={5} className="!mb-3 !text-slate-800">
                HLV đồng hành cùng gói
              </Typography.Title>
              {p.assignedTrainers.length === 0 ? (
                <Empty
                  className="my-4"
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="Đang cập nhật danh sách HLV phụ trách. Vui lòng liên hệ quầy để được ghép HLV phù hợp."
                />
              ) : (
                <Row gutter={[12, 12]}>
                  {p.assignedTrainers.map((t) => (
                    <Col xs={24} key={t.trainerId}>
                      <Card
                        size="small"
                        className={`!rounded-xl border-slate-200/90 ${t.isActive ? "" : "opacity-70"}`}
                      >
                        <div className="flex gap-4">
                          <TrainerCardAvatar t={t} />
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-slate-900">{t.fullName}</div>
                            {!t.isActive ? (
                              <Tag className="!mt-1">Tạm nghỉ nhận lớp</Tag>
                            ) : null}
                            <div className="mt-2 space-y-1 text-xs text-slate-600">
                              {t.email ? (
                                <div className="flex min-w-0 items-center gap-1.5">
                                  <MailOutlined className="shrink-0 text-slate-400" />
                                  <Typography.Text copyable ellipsis className="!mb-0 !text-xs">
                                    {t.email}
                                  </Typography.Text>
                                </div>
                              ) : null}
                              {t.phone ? (
                                <div className="flex items-center gap-1.5">
                                  <PhoneOutlined className="shrink-0 text-slate-400" />
                                  <span>{t.phone}</span>
                                </div>
                              ) : null}
                            </div>
                            {t.specialties?.trim() ? (
                              <div className="mt-3 text-xs text-slate-500">
                                <div className="font-medium text-slate-600">Chuyên môn</div>
                                <RichHtmlContent
                                  html={t.specialties.trim()}
                                  className="!text-xs !text-slate-600"
                                />
                              </div>
                            ) : null}
                            {t.bio?.trim() ? (
                              <div className="!mt-2 !text-sm !text-slate-600">
                                <RichHtmlContent html={t.bio.trim()} />
                              </div>
                            ) : null}
                            <div className="mt-3 text-xs text-slate-500">
                              Giá tham khảo buổi lẻ:{" "}
                              <strong className="text-slate-700">
                                {Number(t.pricePerSession).toLocaleString("vi-VN")} ₫
                              </strong>{" "}
                              (áp dụng khi mua lẻ; gói đã bao gồm số buổi PT theo mô tả).
                            </div>
                          </div>
                        </div>
                      </Card>
                    </Col>
                  ))}
                </Row>
              )}
            </>
          ) : null}

          {viewerRole === "MEMBER" && hasPt ? (
            <div className="mb-6 rounded-xl border border-amber-100 bg-amber-50/50 p-4">
              <Typography.Text className="text-sm text-slate-700">
                Sau khi gói kích hoạt: đặt buổi tại{" "}
                <Link to="/pt-bookings" className="font-medium text-brand-600">
                  Đặt lịch PT
                </Link>
                . Các buổi đã xếp hiển thị trong{" "}
                <Link to="/my-schedule" className="font-medium text-brand-600">
                  Lịch tập
                </Link>{" "}
                (mục Dòng thời gian).
              </Typography.Text>
              <div className="mt-2">
                <Link to="/pt-bookings">
                  <Button type="primary" size="small" icon={<ThunderboltOutlined />}>
                    Đặt lịch PT
                  </Button>
                </Link>
              </div>
            </div>
          ) : null}

          <Divider className="!my-8" />
          <Typography.Paragraph type="secondary" className="!mb-0 !text-xs !leading-relaxed">
            Thông tin mang tính giới thiệu; điều khoản cụ thể (hoàn tiền, freeze vé, đặt lịch PT) theo hợp đồng và
            nội quy từng cơ sở. Mã gói: <code className="rounded bg-slate-100 px-1">{p.slug}</code>
          </Typography.Paragraph>
        </div>
      )}
    </Drawer>
  );
}
