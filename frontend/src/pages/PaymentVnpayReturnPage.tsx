import { CheckCircleOutlined, CloseCircleOutlined } from "@ant-design/icons";
import { Button, Card, Result, Typography } from "antd";
import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";

export function PaymentVnpayReturnPage() {
  const [params] = useSearchParams();
  const status = params.get("status");
  const invoice = params.get("invoice");
  const msg = params.get("msg");

  const ok = status === "success";

  const subTitle = useMemo(() => {
    const parts: string[] = [];
    if (invoice) parts.push(`Hóa đơn: ${invoice}`);
    if (msg) parts.push(msg);
    return parts.length ? parts.join(" — ") : undefined;
  }, [invoice, msg]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-4">
      <Card className="w-full max-w-lg !rounded-2xl shadow-sm">
        <Result
          icon={ok ? <CheckCircleOutlined className="text-emerald-500" /> : <CloseCircleOutlined className="text-rose-500" />}
          status={ok ? "success" : "error"}
          title={ok ? "Thanh toán thành công" : "Thanh toán chưa hoàn tất"}
          subTitle={
            subTitle ? (
              <Typography.Paragraph className="!text-slate-600">{subTitle}</Typography.Paragraph>
            ) : null
          }
          extra={
            <div className="flex flex-wrap justify-center gap-2">
              <Link to="/my-payments">
                <Button type="primary">Lịch sử thanh toán</Button>
              </Link>
              <Link to="/account">
                <Button>Tài khoản</Button>
              </Link>
              <Link to="/">
                <Button type="default">Về trang chủ</Button>
              </Link>
            </div>
          }
        />
      </Card>
    </div>
  );
}
