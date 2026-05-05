import { App, Button, Space } from "antd";
import { useCallback, useEffect, useState } from "react";
import { apiGet, apiPost } from "@/api/client";
import { getErrorMessage } from "@/lib/error";

type Props = {
  invoiceId: string;
  /** Nút nhỏ gọn (bảng / thẻ cảnh báo) */
  size?: "small" | "middle";
  onSuccess?: () => void | Promise<void>;
};

/**
 * Thanh toán VNPAY cho một hóa đơn PENDING (cùng luồng với Tài khoản → hóa đơn chờ).
 */
export function PayInvoiceActions({ invoiceId, size = "middle", onSuccess }: Props) {
  const { message } = App.useApp();
  const [vnpayConfigured, setVnpayConfigured] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  const showDevSimulate = import.meta.env.DEV && vnpayConfigured === false;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const st = await apiGet<{ configured: boolean }>("/payments/vnpay/status");
        if (!cancelled) setVnpayConfigured(st.configured);
      } catch {
        if (!cancelled) setVnpayConfigured(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const runAfter = useCallback(async () => {
    await onSuccess?.();
  }, [onSuccess]);

  return (
    <Space wrap size="small">
      {showDevSimulate ? (
        <Button
          size={size}
          loading={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await apiPost("/payments/online-self", { invoiceId });
              message.success("Đã ghi nhận thanh toán (dev, không qua VNPAY).");
              await runAfter();
            } catch (e) {
              message.error(getErrorMessage(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          Ghi nhận thử (dev)
        </Button>
      ) : null}
      <Button
        type="primary"
        size={size}
        loading={busy}
        disabled={vnpayConfigured !== true}
        onClick={async () => {
          setBusy(true);
          try {
            const res = await apiPost<{ paymentUrl: string }>("/payments/vnpay/create", {
              invoiceId,
            });
            window.location.href = res.paymentUrl;
          } catch (e) {
            message.error(
              getErrorMessage(e, "Không tạo được phiên thanh toán. Kiểm tra cấu hình VNPAY trên server.")
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        Thanh toán VNPAY
      </Button>
    </Space>
  );
}
