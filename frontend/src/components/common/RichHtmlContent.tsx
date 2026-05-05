import { useMemo } from "react";
import { sanitizeRichHtml } from "@/lib/html";

type Props = {
  html: string;
  className?: string;
};

/**
 * Hiển thị HTML từ editor (bài viết, HLV, mô tả gói…). Dùng class `rich-html-content` (global CSS).
 */
export function RichHtmlContent({ html, className }: Props) {
  const safe = useMemo(() => sanitizeRichHtml(html ?? ""), [html]);
  if (!safe.trim()) return null;
  return (
    <div
      className={`rich-html-content ${className ?? ""}`.trim()}
      dangerouslySetInnerHTML={{ __html: safe }}
    />
  );
}
