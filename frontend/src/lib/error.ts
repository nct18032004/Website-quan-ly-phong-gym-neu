import axios from "axios";

export function getErrorMessage(err: unknown, fallback = "Đã có lỗi xảy ra"): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: string } | undefined;
    if (data?.message) return data.message;
    return err.message || fallback;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}
